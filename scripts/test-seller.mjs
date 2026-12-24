import QRCode from "qrcode";
import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import { runInThisContext } from "node:vm";

const db = new PGlite({ extensions: { citext } });
const read = (file) => readFileSync(file, "utf8");
await db.exec(read("schema.sql"));
for (let i = 0; i < 2; i++) await db.exec(read("migrations/001-seller.sql"));
await db.exec(read("migrations/002-order-cancellation.sql"));
await db.exec(read("migrations/003-shop-payments.sql"));
await db.exec(read("migrations/004-shop-profile.sql"));
await db.exec(read("migrations/005-multiple-banks.sql"));
await db.exec(read("migrations/008-order-manager.sql"));
await db.exec(read("migrations/009-branches.sql"));
await db.exec(read("migrations/010-shop-access.sql"));
const inbox = [];
let rejectMail = false;
let session = { user: { id: "1", email: "seller@example.com" } };
Object.assign(process.env, {
  DATABASE_URL: "offline",
  SMTP_HOST: "offline",
  SMTP_USER: "offline",
  SMTP_PASS: "offline",
});
async function query(text, values = []) {
  try {
    const result = await db.query(text, values);
    return { ...result, rowCount: result.affectedRows || result.rows.length };
  } catch (e) {
    console.error(e.message);
    throw e;
  }
}
const sql = async (parts, ...values) =>
  (
    await query(
      parts.reduce((str, p, i) => str + (i ? "$" + i : "") + p, ""),
      values,
    )
  ).rows;
sql.transaction = async (build) => {
  await db.exec("BEGIN");
  try {
    const result = [];
    for (const run of build(
      (parts, ...values) =>
        () =>
          sql(parts, ...values),
    ))
      result.push(await run());
    await db.exec("COMMIT");
    return result;
  } catch (e) {
    await db.exec("ROLLBACK");
    throw e;
  }
};
class Pool {
  query = query;
  async connect() {
    return { query, release() {} };
  }
  async end() {}
}
const dependencies = {
  "@/auth": { auth: async () => session },
  "@neondatabase/serverless": { neon: () => sql, neonConfig: {}, Pool },
  nodemailer: {
    createTransport: () => ({
      sendMail: async (msg) => {
        if (rejectMail) throw Error("Offline");
        inbox.push(msg);
        return { accepted: [msg.to.address] };
      },
    }),
  },
};
const nativeRequire = createRequire(import.meta.url);
function load(name) {
  if (name in dependencies) return dependencies[name];
  if (!name.startsWith("@/")) return nativeRequire(name);
  const file =
    name === "@/auth-config"
      ? "src/auth.ts"
      : name.replace("@/", "src/") + ".ts";
  const source = ts.transpile(read(file), {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  });
  const exports = {};
  runInThisContext("(function(require,exports){" + source + "\n})", {
    filename: file,
  })(load, exports);
  dependencies[name] = exports;
  return exports;
}
async function call(
  path,
  method,
  body,
  status = 200,
  params = {},
  suffix = "",
) {
  const req = new Request("http://localhost/api/" + path + suffix, {
    method,
    body: body instanceof FormData ? body : JSON.stringify(body),
    headers:
      body instanceof FormData ? {} : { "Content-Type": "application/json" },
  });
  const res = await load("@/app/api/" + path + "/route")[method](req, {
    params: Promise.resolve(params),
  });
  assert.equal(res.status, status, path + " " + res.status);
  return res.headers.get("content-type")?.startsWith("image")
    ? res.arrayBuffer()
    : res.json();
}
await db.exec(read("migrations/006-demo.sql"));
await db.exec(read("migrations/006-demo.sql"));
assert.equal((await call("demo", "GET")).length, 400);
assert.equal(
  (await db.query("SELECT count(*)::int total FROM shopsell_demo.users"))
    .rows[0].total,
  10000,
);
await db.exec(`INSERT INTO users(email) VALUES ('seller@example.com'),('mtsoft2026@gmail.com'),('buyer@example.com'),('other@example.com');
INSERT INTO categories(name,slug) VALUES ('Áo','ao');`);
const shop = {
  name: "Test shop",
  slug: "test-shop",
  email: session.user.email,
};
await call("seller/shop", "POST", shop, 201);
assert.equal(inbox[0].to.address, "mtsoft2026@gmail.com");
await call("seller/products", "GET", undefined, 403);
await call("admin/categories", "GET", undefined, 403);
const approval = { shopId: 1, status: "approved" };
await call("admin/shops", "PATCH", approval, 403);
session = { user: { id: "2", email: "mtsoft2026@gmail.com" } };
await call("admin/shops", "PATCH", approval, 403);
session = null;
await call("admin/verify", "POST", { email: "other@example.com" }, 403);
await call("admin/verify", "POST", { email: "mtsoft2026@gmail.com" });
await call("admin/verify", "POST", { email: "mtsoft2026@gmail.com" }, 429);
session = { user: { id: "2", email: "mtsoft2026@gmail.com" } };
assert.match(inbox[1].text, /\d{8}/);
let config;
dependencies["next-auth"] = (options) => {
  config = options;
  return {};
};
dependencies["next-auth/providers/google"] = {};
dependencies["next-auth/providers/credentials"] = (options) => options;
load("@/auth-config");
const provider = config.providers.find((p) => p.id === "primary-admin");
const code = inbox[1].text.match(/\d{8}/)[0];
const admin = await provider.authorize({ code });
assert.equal(admin.email, session.user.email);
assert.equal(await provider.authorize({ code }), null);
const token = await config.callbacks.jwt({
  token: {},
  user: admin,
  account: { provider: provider.id },
});
session = await config.callbacks.session({ session, token });
assert.equal(session.primaryAdmin, true);
const adminSession = session;
const catPath = "admin/categories";
const sampleCat = { name: "Áo len", slug: "ao-len" };
const createCat = async (data) =>
  (await call(catPath, "POST", data, 201)).category;
const parent = await createCat(sampleCat);
await call(catPath, "POST", sampleCat, 409);
const child = await createCat({
  name: "Áo ấm",
  slug: "ao-am",
  parentId: parent.id,
});
const mutateCat = (categoryId, method, data, status = 200) =>
  call(catPath + "/[categoryId]", method, data, status, { categoryId });
await mutateCat(parent.id, "PATCH", { ...sampleCat, parentId: child.id }, 409);
await mutateCat(parent.id, "DELETE", undefined, 409);
await mutateCat(parent.id, "PATCH", { ...sampleCat, name: "Áo len nữ" });
assert.equal(
  (await call(catPath, "GET")).categories.find((c) => c.id === parent.id).name,
  "Áo len nữ",
);
await mutateCat(child.id, "DELETE");
await mutateCat(parent.id, "DELETE");
await call("admin/shops", "PATCH", approval);
await call("admin/shops", "PATCH", approval);
assert.equal(inbox.length, 3);
assert.equal(inbox[2].to.address, shop.email);
session = { user: { id: "1" } };
const profile = new FormData();
profile.set("name", "Test shop");
profile.set("description", "Giới thiệu");
for (const kind of ["avatar", "cover"])
  profile.set(
    kind,
    new Blob([readFileSync("public/tee.webp")], { type: "image/webp" }),
    "image.webp",
  );
const edited = await call("seller/profile", "PUT", profile);
for (const url of [edited.shop.logo_url, edited.shop.cover_url])
  assert.ok(
    (
      await call("shop-images/[id]", "GET", undefined, 200, {
        id: url.split("/").pop(),
      })
    ).byteLength,
  );
profile.delete("avatar");
profile.delete("cover");
profile.set("removeAvatar", "true");
const changed = await call("seller/profile", "PUT", profile);
assert.equal(changed.shop.logo_url, null);
assert.equal(changed.shop.cover_url, edited.shop.cover_url);
const form = new FormData();
form.set(
  "product",
  JSON.stringify({
    name: "Áo thun",
    slug: "ao-thun",
    categoryId: 1,
    status: "active",
    variants: [{ color: "Đỏ", size: "M", stock: 10, price: 100000 }],
  }),
);
form.set(
  "photos",
  new Blob([readFileSync("public/tee.webp")], { type: "image/webp" }),
  "test.webp",
);
await call("seller/products", "POST", form, 201);
assert.equal(
  (await call("products", "GET", undefined, 200, {}, "?category=Áo%20thun"))
    .products.length,
  1,
);
assert.equal(
  (await call("products", "GET", undefined, 200, {}, "?category=Balo")).products
    .length,
  0,
);
const [image] = await sql`select url from product_images`;
assert.ok(
  (
    await call("media/[id]", "GET", undefined, 200, {
      id: image.url.split("/").pop(),
    })
  ).byteLength,
);
for (const audience of ["followers", "buyers", "all"]) {
  await call(
    "seller/vouchers",
    "POST",
    { audience, code: audience, percent: 15, minimum: 90000, days: 10 },
    201,
  );
}
await db.exec(`INSERT INTO shops(owner_id,name,slug,status) VALUES(4,'Other','other','approved');
INSERT INTO products(shop_id,category_id,name,slug,status) VALUES(2,1,'Other','other','active');
INSERT INTO product_variants(product_id,color,size,price,stock) VALUES(2,'Red','L',50000,4);`);
await call("shops/[id]", "GET", undefined, 404, { id: 2 });
await call("products/[slug]", "GET", undefined, 404, { slug: "other" });
session = null;
assert.equal(
  (await call("products", "GET", undefined, 200, {}, "?shop=other")).products
    .length,
  1,
);
await call("cart", "POST", { variantId: 2, quantity: 1 }, 401);
const signup = {
  username: "same",
  email: "seller@example.com",
  password: "example123",
  shop: "test-shop",
};
await call("auth/register", "POST", signup, 201);
await call("auth/register", "POST", signup, 409);
await call(
  "auth/register",
  "POST",
  { ...signup, shop: "other", password: "different123" },
  201,
);
const passwordProvider = config.providers.find((p) => p.id === "password");
const credentials = {
  identifier: signup.email,
  password: signup.password,
  shop: signup.shop,
};
const firstCustomer = await passwordProvider.authorize(credentials);
assert.ok(firstCustomer);
assert.equal(
  await passwordProvider.authorize({ ...credentials, shop: "other" }),
  null,
);
const secondCustomer = await passwordProvider.authorize({
  ...credentials,
  shop: "other",
  password: "different123",
});
assert.ok(secondCustomer);
assert.notEqual(firstCustomer.id, secondCustomer.id);
assert.equal(
  (
    await config.callbacks.jwt({
      token: {},
      user: firstCustomer,
      account: { provider: "password" },
    })
  ).userId,
  firstCustomer.id,
);
session = { user: firstCustomer };
await call("shops/[id]", "GET", undefined, 404, { id: 2 });
await call("shops/[id]", "PUT", { follow: true }, 403, { id: 2 });
await call("seller/shop", "POST", { ...shop, slug: "blocked" }, 403);
await sql`UPDATE users SET customer_shop_id=1 WHERE id=3`;
session = { user: { id: "3" } };
const order = {
  recipientName: "Test",
  recipientPhone: "0900000000",
  shippingAddress: "Test address",
  voucher: "followers",
};
const add = (variantId) => call("cart", "POST", { variantId, quantity: 1 });
const count = async () =>
  (await call("cart", "GET", undefined, 200, {}, "?count=1")).count;
assert.equal(await count(), 0);
const details = await call("products/[slug]", "GET", undefined, 200, {
  slug: "ao-thun",
});
assert.equal(details.variants.length, 1);
assert.equal(details.reviews.length, 0);
await add(1);
await add(1);
await call("cart", "POST", { variantId: 2, quantity: 1 }, 404);
assert.equal(await count(), 2);
await call("cart", "PATCH", { variantId: 1, quantity: 1 });
assert.equal(await count(), 1);
await call("orders", "POST", order, 409);
await call("orders", "POST", { ...order, voucher: "buyers" }, 409);
await call("seller/profile", "PUT", profile, 403);
const storefront = await call(
  "shops/[id]",
  "GET",
  undefined,
  200,
  { id: "test-shop" },
  "?by=slug",
);
assert.equal(storefront.shop.description, "Giới thiệu");
assert.equal(storefront.shop.email, undefined);
assert.equal(
  storefront.vouchers.find((v) => v.audience === "followers").code,
  null,
);
const related = await call(
  "products",
  "GET",
  undefined,
  200,
  {},
  "?similar=ao-thun",
);
assert.deepEqual(
  related.products.map((p) => p.slug),
  [],
);
const scoped = await call(
  "products",
  "GET",
  undefined,
  200,
  {},
  "?shop=test-shop",
);
assert.deepEqual(
  scoped.products.map((p) => p.shop_slug),
  ["test-shop"],
);
const follow = (follow) =>
  call("shops/[id]", "PUT", { follow }, 200, { id: 1 });
await follow(true);
await follow(true);
const result = await call("shops/[id]", "GET", undefined, 200, { id: 1 });
assert.equal(Number(result.shop.followers), 1);
assert.equal(
  result.vouchers.find((v) => v.audience === "followers").code,
  "FOLLOWERS",
);
const quote = await call("orders", "POST", order, 200, {}, "?preview=1");
assert.ok(quote.vouchers.some((v) => v.code === "FOLLOWERS"));
assert.equal(
  (await call("orders", "POST", order, 200, {}, "?preview=1")).total,
  85000,
);
assert.equal(inbox.length, 3);
await follow(false);
await call("orders", "POST", order, 409);
await follow(true);
assert.equal((await call("orders", "POST", order)).discount, 15000);
assert.equal(await count(), 0);
assert.equal(inbox.length, 4);
const ours = inbox.slice(3).find((m) => m.to.address === "seller@example.com");
const theirs = inbox.slice(3).find((m) => m.to.address === "other@example.com");
assert.match(ours.subject, /Bạn có đơn hàng từ ShopSell/);
assert.match(ours.text, /Áo thun/);
assert.match(ours.text, /85.000/);
assert.doesNotMatch(ours.text, /Other/);
assert.equal(theirs, undefined);
session = { user: { id: "1" } };
const sellerOrders = (await call("seller/orders", "GET")).orders;
assert.equal(sellerOrders.length, 1);
assert.equal(Number(sellerOrders[0].total), 85000);
assert.equal(sellerOrders[0].items.length, 1);
session = { user: { id: "3" } };
await call("seller/orders", "GET", undefined, 403);
assert.equal(Number((await sql`SELECT amount FROM payments`)[0].amount), 85000);
await add(1);
await call("orders", "POST", order, 409);
assert.equal(
  (await call("orders", "POST", { ...order, voucher: "buyers" })).total,
  85000,
);
assert.equal((await call("orders", "GET")).orders.length, 2);
await add(1);
const direct = { ...order, voucher: "", direct: { variantId: 2, quantity: 2 } };
await call("orders", "POST", direct, 409);
assert.equal(await count(), 1);
await call("cart", "PATCH", { variantId: 1, quantity: 0 });
assert.equal(await count(), 0);
const history = (await call("orders", "GET")).orders;
const multi = history.at(-1);
const single = history.find((o) => o.shop_orders.length === 1);
assert.equal(multi.method, "cod");
assert.equal(multi.shop_orders[0].shopName, "Test shop");
const cancel = (id, status) =>
  call("orders/[id]", "PATCH", { action: "cancel" }, status, { id });
const stocks = async () =>
  (await sql`SELECT stock FROM product_variants ORDER BY id`).map(
    (i) => i.stock,
  );
const before = await stocks();
session = { user: { id: "1" } };
await cancel(multi.id, 404);
session = { user: { id: "3" } };
const acceptOrder = { shopOrderId: sellerOrders[0].shop_order_id };
await call("seller/orders", "PATCH", acceptOrder, 403);
session = { user: { id: "1" } };
await call("seller/orders", "PATCH", acceptOrder);
await call("seller/orders", "PATCH", acceptOrder, 409);
session = { user: { id: "3" } };
await cancel(multi.id, 409);
await sql`UPDATE shop_orders SET status='pending' WHERE order_id=${multi.id}`;
await sql`UPDATE payments SET status='paid' WHERE order_id=${single.id}`;
await cancel(single.id, 409);
assert.deepEqual(await stocks(), before);
await cancel(multi.id, 200);
await cancel(multi.id, 409);
assert.deepEqual(
  await stocks(),
  before.map((n, i) => (i === 0 ? n + 1 : n)),
);
const cancelled = (await call("orders", "GET")).orders.find(
  (o) => o.id === multi.id,
);
assert.equal(cancelled.payment_status, "cancelled");
assert.ok(cancelled.shop_orders.every((s) => s.status === "cancelled"));
assert.equal(Number(cancelled.discount), 15000);

// Manual QR payments: isolated accounts, immutable QR, no bank or email traffic.
const seller = { user: { id: "1", email: "seller@example.com" } };
const buyer = { user: { id: "3", email: "buyer@example.com" } };
const other = { user: { id: "4", email: "other@example.com" } };
await sql`INSERT INTO user_roles(user_id,role) VALUES(4,'seller')`;
const configure = async (method, num, provider = "Vietcombank") => {
  const fields = new FormData();
  fields.set("method", method);
  fields.set("provider", "Test Bank");
  fields.set("holder", "Test Shop");
  fields.set("number", num);
  fields.set(
    "qr",
    new Blob([readFileSync("public/tee.webp")], { type: "image/webp" }),
    "test.webp",
  );
  await call("seller/payment-accounts", "POST", fields, 400);
  if (method === "bank_transfer") {
    fields.set("provider", provider);
    fields.delete("qr");
  } else
    fields.set(
      "qr",
      new Blob([await QRCode.toBuffer("TEST ONLY " + num, { width: 360 })], {
        type: "image/png",
      }),
      "qr.png",
    );
  await call("seller/payment-accounts", "POST", fields);
  return (await call("seller/payment-accounts", "GET")).accounts.find(
    (a) =>
      a.method === method && (method === "momo" || a.provider === provider),
  ).id;
};
session = seller;
const bank = await configure("bank_transfer", "0011223344");
const secondBank = await configure("bank_transfer", "0099123456", "ACB");
assert.equal((await call("seller/payment-accounts", "GET")).accounts.length, 2);
await call("seller/payment-accounts", "DELETE", { id: secondBank });
const pngBuffer = await call("qr/[id]", "GET", undefined, 200, { id: bank });
const { data: pixels, info } = await nativeRequire("sharp")(
  Buffer.from(pngBuffer),
)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const payload = nativeRequire("jsqr")(
  new Uint8ClampedArray(pixels),
  info.width,
  info.height,
).data;
assert.match(
  payload,
  /0006970436011000112233440208QRIBFTTA53037045802VN6304[A-F0-9]{4}$/,
);
session = other;
const wallet = await configure("momo", "0900000000");
session = buyer;
await add(1);
session = { user: secondCustomer };
assert.equal(await count(), 0);
await add(2);
const otherPlaced = await call("orders", "POST", {
  ...order,
  voucher: "",
  choices: { 2: wallet },
});
const otherOrder = (await call("orders", "GET")).orders[0];
assert.equal(String(otherOrder.id), String(otherPlaced.orderId));
session = buyer;
const preview = await call("orders", "POST", {}, 200, {}, "?preview=1");
assert.equal(preview.groups.length, 1);
assert.equal(preview.groups.find((g) => g.shopId === 1).options[0].id, bank);
await call(
  "orders",
  "POST",
  { ...order, voucher: "", choices: { 1: wallet } },
  409,
);
const placed = await call("orders", "POST", {
  ...order,
  voucher: "all",
  choices: { 1: bank },
});
assert.equal(placed.hasQr, true);
const current = async () =>
  (await call("orders", "GET")).orders.find(
    (o) => String(o.id) === String(placed.orderId),
  );
const qrOrder = await current();
const first = qrOrder.shop_orders[0].payment;
const second = otherOrder.shop_orders[0].payment;
assert.equal(first.amount, 85000);
assert.equal(second.amount, 50000);
assert.equal(first.status, "pending");
const act = (id, action, status = 200) =>
  call(
    "payments/[id]",
    "PATCH",
    { action, note: "Chưa thấy giao dịch" },
    status,
    { id },
  );
session = seller;
await call(
  "seller/orders",
  "PATCH",
  { shopOrderId: qrOrder.shop_orders[0].shopOrderId },
  409,
);
await call(
  "seller/orders",
  "PATCH",
  { shopOrderId: otherOrder.shop_orders[0].shopOrderId },
  409,
);
await configure("bank_transfer", "5566778899");
await act(first.id, "confirm", 409);
session = buyer;
assert.equal(
  (await current()).shop_orders.find((s) => Number(s.shopId) === 1).payment
    .number,
  "0011223344",
);
assert.ok(
  (await call("qr/[id]", "GET", undefined, 200, { id: bank })).byteLength,
);
await act(first.id, "confirm", 404);
assert.equal((await act(first.id, "report")).sent, true);
assert.equal(inbox.at(-1).to.address, seller.user.email);
await cancel(String(placed.orderId), 409);
await act(first.id, "report", 409);
session = other;
await act(first.id, "confirm", 404);
assert.equal((await call("notifications", "GET")).notices.length, 0);
session = seller;
assert.equal(
  (await call("seller/orders", "GET")).orders.find(
    (o) => String(o.id) === String(placed.orderId),
  ).payment.reported,
  true,
);
const [notify] = (await call("notifications", "GET")).notices;
assert.equal(notify.kind, "reported");
await call("notifications", "PATCH", { id: notify.id });
rejectMail = true;
assert.equal((await act(first.id, "check")).sent, false);
rejectMail = false;
session = buyer;
assert.equal((await call("notifications", "GET")).notices[0].kind, "check");
await act(first.id, "report");
await act(second.id, "report", 404);
session = { user: secondCustomer };
await act(second.id, "report");
session = seller;
await act(first.id, "confirm");
await act(first.id, "confirm", 409);
assert.equal(inbox.at(-1).to.address, buyer.user.email);
session = buyer;
assert.equal((await current()).payment_status, "paid");
session = other;
await act(second.id, "confirm");
session = buyer;
assert.equal((await current()).payment_status, "paid");
assert.ok((await current()).shop_orders.every((s) => s.status === "confirmed"));
assert.equal(
  (await call("notifications", "GET")).notices.filter(
    (n) => n.kind === "confirmed",
  ).length,
  1,
);
session = { user: secondCustomer };
const unpaid = await call("orders", "POST", {
  ...direct,
  direct: { variantId: 2, quantity: 1 },
  choices: { 2: wallet },
});
await cancel(String(unpaid.orderId), 200);
const stopped = (await call("orders", "GET")).orders.find(
  (o) => o.id === String(unpaid.orderId),
);
await act(stopped.shop_orders[0].payment.id, "report", 409);
console.log(
  "QR checkout, review, notifications, shop isolation, confirmation and cancellation passed",
);
for (let i = 0; i < 2; i++) await db.exec(read("migrations/007-fashion.sql"));
session = null;
const showcase = await call(
  "products",
  "GET",
  undefined,
  200,
  {},
  "?shop=bo-suu-tap-1",
);
assert.equal(showcase.products.length, 20);
assert.ok(
  showcase.products.every(
    (p) =>
      Number(p.stock) === 0 && readFileSync("public" + p.image_url).length > 0,
  ),
);
assert.equal(
  (
    await db.query(
      "SELECT count(*)::int n FROM products WHERE slug LIKE 'bst-%'",
    )
  ).rows[0].n,
  400,
);
session = adminSession;
await mutateCat("1", "DELETE", undefined, 409);
const launch = () =>
  db.query(read("scripts/activate-fashion.sql"), [
    "mtsoft2026@gmail.com",
    "0001234567",
    "Test",
    "AAAA",
  ]);
assert.deepEqual((await launch()).rows[0], {
  accounts: 20,
  stocked: 1200,
  added: 800,
});
assert.deepEqual((await launch()).rows[0], {
  accounts: 0,
  stocked: 0,
  added: 0,
});
const [variant] =
  await sql`SELECT v.id,p.shop_id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.size='XXL' AND p.slug='bst-1-ao-so-mi-1' ORDER BY v.id LIMIT 1`;
const [fashionUser] =
  await sql`INSERT INTO users(username,customer_shop_id,email) VALUES('fashion_test',${variant.shop_id},'fashion@example.com') RETURNING id`;
const fashionSession = {
  user: { id: String(fashionUser.id), email: "fashion@example.com" },
};
session = fashionSession;
assert.equal(
  (
    await call("products/[slug]", "GET", undefined, 200, {
      slug: "bst-1-ao-so-mi-1",
    })
  ).product.qr_providers,
  "VietinBank",
);
const fashionOrder = {
  ...order,
  voucher: "",
  direct: { variantId: Number(variant.id), quantity: 1 },
};
const group = (
  await call("orders", "POST", fashionOrder, 200, {}, "?preview=1")
).groups[0];
assert.equal(group.options[0].provider, "VietinBank");
const fashionReceipt = await call("orders", "POST", {
  ...fashionOrder,
  choices: { [group.shopId]: group.options[0].id },
});
assert.equal(fashionReceipt.hasQr, true);
const fashionPayment = (await call("orders", "GET")).orders.find(
  (o) => o.id === String(fashionReceipt.orderId),
).shop_orders[0].payment;
await act(fashionPayment.id, "report");
assert.equal(inbox.at(-1).to.address, "mtsoft2026@gmail.com");
const managed = (status = 200) =>
  call("seller/orders", "GET", undefined, status, {}, "?managed=1");
await managed(403);
session = seller;
await act(fashionPayment.id, "confirm", 404);
session = adminSession;
assert.equal((await managed()).orders.length, 1);
assert.ok((await call("notifications", "GET")).notices.some((n) => n.managed));
await act(fashionPayment.id, "confirm");
assert.equal((await managed()).orders[0].status, "confirmed");
session = fashionSession;
await call("orders", "POST", fashionOrder);
session = adminSession;
const cod = (await managed()).orders.find((o) => o.status === "pending");
await call(
  "seller/orders",
  "PATCH",
  { shopOrderId: cod.shop_order_id },
  200,
  {},
  "?managed=1",
);
assert.ok((await managed()).orders.every((o) => o.status === "confirmed"));
session = fashionSession;
const feed = (await call("activity", "GET")).items;
assert.ok(
  feed.length && feed.every((item) => item.shop_slug === "bo-suu-tap-1"),
);
assert.ok(
  feed.every(
    (item) => item.shop_slug && item.slug && item.shop_name && item.name,
  ),
);
assert.deepEqual(Object.keys(feed[0]).sort(), [
  "followers",
  "image_url",
  "name",
  "shop_name",
  "shop_slug",
  "slug",
  "sold",
]);
session = adminSession;
const invitation = {
  slug: "new-shop",
  name: "Branch",
  email: "branch@example.com",
};
const [owner] =
  await sql`INSERT INTO users(email) VALUES('branch@example.com') RETURNING id`;
await call("admin/branches", "POST", invitation);
const token2 = inbox.at(-1).text.match(/invite=([a-f0-9]+)/)[1];
const activate = { slug: invitation.slug, token: token2 };
session = buyer;
await call("seller/activate", "POST", activate, 403);
await call("admin/branches", "POST", invitation, 403);
session = { user: { id: String(owner.id) } };
await call("seller/activate", "POST", activate);
await call("seller/activate", "POST", activate, 403);
const privateCat = (await call("seller/categories", "POST", sampleCat))
  .category;
assert.equal((await call("seller/branch", "GET")).summary.orders, 0);
const theme = {
  accent: "#125abc",
  background: "#ffffff",
  wallpaper: "",
  banner: "",
  phone: "0900000000",
  zalo: "",
  facebook: "branch",
  slogan: "Test",
  footer: "",
  policy: "",
  greeting: "",
};
await call("seller/branch", "PUT", theme);
assert.equal(
  (
    await call(
      "shops/[id]",
      "GET",
      undefined,
      200,
      { id: "new-shop" },
      "?by=slug",
    )
  ).shop.appearance.phone,
  theme.phone,
);
session = seller;
assert.equal((await call("seller/categories", "GET")).categories.length, 0);
await call(
  "seller/categories",
  "DELETE",
  undefined,
  409,
  {},
  "?id=" + privateCat.id,
);
await call(
  "seller/categories",
  "POST",
  { ...sampleCat, parentId: privateCat.id },
  409,
);
await call(
  "seller/products/[productId]",
  "PATCH",
  { categoryId: privateCat.id },
  403,
  { productId: 1 },
);
await call("seller/categories", "POST", sampleCat);
assert.ok(
  !(await call("seller/products", "GET")).categories.some(
    (c) => String(c.id) === privateCat.id,
  ),
);
await sql`UPDATE users SET email_verified_at=now() WHERE id=3`;
const staffEmail = { email: "buyer@example.com" };
await call("seller/staff", "POST", staffEmail);
const stockUrl = "?shop=test-shop";
session = buyer;
const inventory = (
  await call("seller/inventory", "GET", undefined, 200, {}, stockUrl)
).items;
assert.ok(inventory.length);
await call("seller/inventory", "GET", undefined, 403, {}, "?shop=other");
await call(
  "seller/inventory",
  "PATCH",
  { id: "2", previous: 1, stock: 4 },
  409,
  {},
  stockUrl,
);
await call(
  "seller/inventory",
  "PATCH",
  { id: inventory[0].id, previous: inventory[0].stock, stock: 8 },
  200,
  {},
  stockUrl,
);
await call("seller/branch", "GET", undefined, 403);
session = seller;
await call("seller/staff", "DELETE", staffEmail);
session = buyer;
await call("seller/inventory", "GET", undefined, 403, {}, stockUrl);
session = adminSession;
for (const action of ["shipping", "completed"])
  await call(
    "seller/orders",
    "PATCH",
    { shopOrderId: cod.shop_order_id, action },
    200,
    {},
    "?managed=1",
  );
assert.ok(
  (await call("admin/shops", "GET")).shops.some((s) => Number(s.revenue) > 0),
);
await db.close();
console.log(
  "Seller workflow passed • PostgreSQL in memory • mocked sessions and SMTP",
);
