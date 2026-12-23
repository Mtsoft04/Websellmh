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
const inbox = [];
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
class Pool {
  query = query;
  async connect() {
    return { query, release() {} };
  }
  async end() {}
}
const dependencies = {
  "@/auth": { auth: async () => session },
  "@neondatabase/serverless": { neon: () => sql, Pool },
  nodemailer: {
    createTransport: () => ({
      sendMail: async (msg) => {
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
await call("admin/shops", "PATCH", approval);
await call("admin/shops", "PATCH", approval);
assert.equal(inbox.length, 3);
assert.equal(inbox[2].to.address, shop.email);
session = { user: { id: "1" } };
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
session = { user: { id: "3" } };
const order = {
  recipientName: "Test",
  recipientPhone: "0900000000",
  shippingAddress: "Test address",
  voucher: "followers",
};
const add = (variantId) => call("cart", "POST", { variantId, quantity: 1 });
await add(1);
await add(2);
await call("orders", "POST", order, 409);
await call("orders", "POST", { ...order, voucher: "buyers" }, 409);
const follow = (follow) =>
  call("shops/[id]", "PUT", { follow }, 200, { id: 1 });
await follow(true);
await follow(true);
const result = await call("shops/[id]", "GET", undefined, 200, { id: 1 });
assert.equal(Number(result.shop.followers), 1);
assert.equal(
  (await call("orders", "POST", order, 200, {}, "?preview=1")).total,
  135000,
);
await follow(false);
await call("orders", "POST", order, 409);
await follow(true);
assert.equal((await call("orders", "POST", order)).discount, 15000);
assert.equal(
  Number((await sql`SELECT amount FROM payments`)[0].amount),
  135000,
);
await add(1);
await call("orders", "POST", order, 409);
assert.equal(
  (await call("orders", "POST", { ...order, voucher: "buyers" })).total,
  85000,
);
assert.equal((await call("orders", "GET")).orders.length, 2);
await db.close();
console.log(
  "Seller workflow passed • PostgreSQL in memory • mocked sessions and SMTP",
);
