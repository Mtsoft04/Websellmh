"use client";

import {
  Overview,
  Design,
  BranchCategories,
  defaults,
  type Theme,
} from "./branch";
import { Inventory, Staff } from "./inventory";
import ProfileForm from "./profile";
import PaymentSettings from "./payment-settings";
import SellerOrders from "./orders";
import Link from "next/link";
import Image from "next/image";
import { useState, useEffect, type FormEvent } from "react";
import styles from "./seller.module.css";

type Shop = {
  appearance: Theme;
  description: string | null;
  logo_url: string | null;
  cover_url: string | null;
  name: string;
  slug: string;
  status: string;
  followers: string;
  contact_email: string;
  mail_sent_at: string | null;
};
type Product = {
  id: string;
  slug: string;
  name: string;
  status: string;
  price: string | null;
  stock: string | null;
};
type Category = { id: string; name: string };
const audiences = {
  all: "Tất cả khách hàng",
  followers: "Người theo dõi shop",
  buyers: "Khách đã đặt hàng",
};
type Voucher = {
  id: string;
  code: string;
  audience: keyof typeof audiences;
  percent: number;
  minimum: string;
  expires_at: string;
  active: boolean;
  used: string;
};
const money = (value: string) => Number(value).toLocaleString("vi-VN") + " ₫";
function slug(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
async function api(path: string, options: RequestInit = {}) {
  const response = await fetch("/api/seller/" + path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw Error(
      data?.error || "Không kết nối được kênh bán hàng. Vui lòng thử lại.",
    );
  return data;
}
function write(path: string, data: object, method = "POST") {
  return api(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}
async function compress(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 10000000
  )
    throw Error("Chọn ảnh JPG, PNG hoặc WebP dưới 10 MB.");
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(Error("Không đọc được ảnh."))),
      "image/webp",
      0.8,
    ),
  );
}
export default function SellerPage() {
  const [shop, setShop] = useState<Shop | null>();
  const [email, setEmail] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [tab, setTab] = useState("Tổng quan");
  useEffect(() => {
    function sync() {
      if (location.hash === "#orders") setTab("Đơn hàng");
    }
    const show = () => setTab("Đơn hàng");
    window.addEventListener("seller-orders", show);
    window.addEventListener("hashchange", sync);
    const frame = requestAnimationFrame(sync);
    return () => {
      window.removeEventListener("seller-orders", show);
      window.removeEventListener("hashchange", sync);
      cancelAnimationFrame(frame);
    };
  }, []);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [keys, setKeys] = useState([0]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [guest, setGuest] = useState(false);
  useEffect(
    () => () => photos.forEach((url) => URL.revokeObjectURL(url)),
    [photos],
  );

  async function load(signal?: AbortSignal) {
    const response = await fetch("/api/seller/shop", { signal });
    if (response.status === 403) {
      window.location.replace("/");
      return;
    }
    if (response.status === 401) {
      setGuest(true);
      return;
    }
    if (!response.ok) throw Error("Chưa tải được dữ liệu shop.");
    const data = await response.json();
    setEmail(data.email ?? "");
    setShop(data.shop);
    if (data.shop?.status === "approved") {
      const [catalog, offers] = await Promise.all([
        api("products", { signal }),
        api("vouchers", { signal }),
      ]);
      setCategories(catalog.categories);
      setProducts(catalog.products);
      setVouchers(offers.vouchers);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    async function initialLoad() {
      await load(controller.signal);
    }
    void initialLoad().catch(() => {
      if (!controller.signal.aborted)
        setMessage("Chưa tải được dữ liệu shop. Vui lòng thử lại.");
    });
    return () => controller.abort();
  }, []);
  async function run(action: () => Promise<string>) {
    setBusy(true);
    setMessage("");
    try {
      const result = await action();
      setMessage(result);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Có lỗi xảy ra.");
    } finally {
      setBusy(false);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const values = Object.fromEntries(fields);
    const name = String(values.name ?? "");
    void run(async () => {
      if (!shop) {
        const result = await write("shop", {
          ...values,
          slug:
            values.slug ||
            slug(name) ||
            "shop-" + crypto.randomUUID().slice(0, 8),
        });
        return result.sent
          ? "Đã gửi yêu cầu tới quản trị viên."
          : "Đã lưu yêu cầu. Chưa gửi được email.";
      }
      if (tab === "Voucher") {
        await write("vouchers", values);
        form.reset();
        return "Đã tạo voucher.";
      }
      const files = fields.getAll("photos") as File[];
      if (!files.length || files.length > 5)
        throw Error("Chọn từ 1 đến 5 ảnh.");
      const payload = new FormData();
      let size = 0;
      for (const file of files) {
        const photo = await compress(file);
        size += photo.size;
        if (size > 4000000)
          throw Error("Tổng ảnh sau nén vượt 4 MB. Hãy chọn ít ảnh hơn.");
        payload.append("photos", photo, "product.webp");
      }
      const variants = keys.map((key) => ({
        color: values["color" + key],
        size: values["size" + key],
        price: values["price" + key],
        stock: values["stock" + key],
      }));
      payload.set(
        "product",
        JSON.stringify({
          name,
          categoryId: values.categoryId,
          description: values.description,
          material: values.material,
          gender: values.gender,
          status: values.status,
          slug:
            (slug(name) || "san-pham") + "-" + crypto.randomUUID().slice(0, 8),
          variants,
        }),
      );
      await api("products", { method: "POST", body: payload });
      setKeys([0]);
      setPhotos([]);
      setTab("Sản phẩm");
      return values.status === "active"
        ? "Đã đăng sản phẩm."
        : "Đã lưu bản nháp.";
    });
  }
  return (
    <main data-dashboard className={styles.workspace}>
      <Link href="/ho-so">← Tài khoản</Link>
      <header>
        <div>
          <small>SHOPSELL / KÊNH NGƯỜI BÁN</small>
          <h1>{shop?.name ?? "Mở gian hàng"}</h1>
        </div>
        {shop && (
          <div>
            {shop.followers} người theo dõi
            {shop.status === "approved" && (
              <>
                <button
                  className="bg-white! text-blue-800!"
                  onClick={async () => {
                    const link = new URL(
                      "/shop/" + shop.slug,
                      window.location.origin,
                    ).href;
                    try {
                      await navigator.clipboard.writeText(link);
                      setMessage("Đã sao chép liên kết shop để gửi cho khách.");
                    } catch {
                      setMessage("Liên kết gửi khách: " + link);
                    }
                  }}
                >
                  Sao chép link shop
                </button>
                <Link
                  className="block text-white! underline"
                  href={"/shop/" + shop.slug}
                >
                  Xem gian hàng →
                </Link>
              </>
            )}
          </div>
        )}
      </header>
      {message && (
        <p role="status" className={styles.notice}>
          {message}
        </p>
      )}
      {guest ? (
        <section>
          <Link href="/dang-nhap">Đăng nhập để đăng ký và quản lý shop →</Link>
        </section>
      ) : shop === undefined ? (
        <section>
          {message ? (
            <button onClick={() => run(async () => "")}>Tải lại</button>
          ) : (
            "Đang tải gian hàng…"
          )}
        </section>
      ) : shop === null ? (
        <form onSubmit={submit}>
          <h2>Đăng ký shop</h2>
          <p>
            Quản trị viên sẽ xem xét yêu cầu. Khi shop được duyệt, bạn sẽ nhận
            thông báo tại đây và qua email.
          </p>
          <div className={styles.fields}>
            <label>
              Tên shop
              <input
                name="name"
                required
                minLength={2}
                maxLength={150}
                placeholder="Nhập tên cửa hàng"
              />
            </label>
            <label>
              Email nhận thông báo
              <input
                name="email"
                type="email"
                required
                defaultValue={email}
                maxLength={255}
              />
            </label>
          </div>
          <label>
            Mã shop (tự tạo nếu bỏ trống)
            <input
              name="slug"
              minLength={2}
              maxLength={180}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              placeholder="vi-du-shop"
            />
          </label>
          <label>
            Giới thiệu shop
            <textarea
              rows={4}
              name="description"
              required
              maxLength={5000}
              placeholder="Mặt hàng kinh doanh, thương hiệu, thông tin liên hệ…"
            />
          </label>
          <button disabled={busy}>Gửi yêu cầu mở shop</button>
        </form>
      ) : shop.status !== "approved" ? (
        <section>
          <h2>
            {shop.status === "pending"
              ? "Đang chờ duyệt"
              : "Shop đang tạm khóa"}
          </h2>
          {shop.status === "pending" && (
            <>
              <p>
                Thông báo duyệt sẽ được gửi tới {shop.contact_email || email}.
              </p>
              {!shop.mail_sent_at && (
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () =>
                      (await write("shop", {}, "PATCH")).sent
                        ? "Đã gửi email."
                        : "Chưa gửi được. Hãy thử lại sau một phút.",
                    )
                  }
                >
                  Gửi lại yêu cầu qua email
                </button>
              )}
            </>
          )}
          <button disabled={busy} onClick={() => run(async () => "")}>
            Kiểm tra trạng thái
          </button>
        </section>
      ) : (
        <div className={styles.dashboard}>
          <nav className={styles.sidebar} aria-label="Quản trị shop">
            {[
              ["Kinh doanh", "Tổng quan", "Đơn hàng", "Khách hàng", "Voucher"],
              ["Hàng hóa", "Sản phẩm", "Đăng sản phẩm", "Danh mục", "Kho hàng"],
              [
                "Thiết lập",
                "Hồ sơ shop",
                "Giao diện",
                "Thanh toán",
                "Nhân viên",
              ],
            ].map(([group, ...labels]) => (
              <div key={group}>
                <small>{group}</small>
                {labels.map((label) => (
                  <button
                    key={label}
                    aria-pressed={label === tab}
                    disabled={busy}
                    onClick={() => {
                      if (tab !== label) {
                        setTab(label);
                        setMessage("");
                        setPhotos([]);
                        setKeys([0]);
                      }
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ))}
            <Link href={"/shop/" + shop.slug + "/admin"}>
              Quản lý chi nhánh ↗
            </Link>
          </nav>
          <div className={styles.content}>
            <h2>{tab}</h2>
            {tab === "Tổng quan" && (
              <div className={styles.actions}>
                {["Đăng sản phẩm", "Đơn hàng", "Kho hàng"].map((action, i) => (
                  <button
                    key={action}
                    disabled={busy}
                    onClick={() => setTab(action)}
                  >
                    {["+ Đăng sản phẩm", "Xử lý đơn hàng", "Kiểm tra kho"][i]}
                  </button>
                ))}
              </div>
            )}
            {tab === "Kho hàng" ? (
              <Inventory slug={shop.slug} />
            ) : tab === "Nhân viên" ? (
              <Staff slug={shop.slug} />
            ) : tab === "Tổng quan" || tab === "Khách hàng" ? (
              <Overview clients={tab === "Khách hàng"} />
            ) : tab === "Danh mục" ? (
              <BranchCategories reload={() => void load()} />
            ) : tab === "Giao diện" ? (
              <Design
                value={{ ...defaults, ...shop.appearance }}
                saved={(appearance) => setShop({ ...shop, appearance })}
              />
            ) : tab === "Hồ sơ shop" ? (
              <ProfileForm
                shop={shop}
                onSave={(profile) => setShop({ ...shop, ...profile })}
              />
            ) : tab === "Thanh toán" ? (
              <PaymentSettings />
            ) : tab === "Đơn hàng" ? (
              <SellerOrders />
            ) : tab === "Sản phẩm" ? (
              <section>
                <h2>Danh sách sản phẩm ({products.length})</h2>
                {!products.length && (
                  <p>
                    Bạn chưa đăng sản phẩm nào. Chọn “Đăng sản phẩm” để bắt đầu.
                  </p>
                )}
                {products.map((p) => (
                  <article key={p.id}>
                    <div>
                      {p.status === "active" ? (
                        <Link href={"/san-pham/" + p.slug}>{p.name} ↗</Link>
                      ) : (
                        <strong>{p.name}</strong>
                      )}
                      <p>
                        {p.price ? money(p.price) : "Chưa có giá"} · Kho{" "}
                        {p.stock ?? 0} ·{" "}
                        {
                          (
                            {
                              active: "Đang bán",
                              hidden: "Đã ẩn",
                              draft: "Bản nháp",
                              banned: "Bị khóa",
                            } as Record<string, string>
                          )[p.status]
                        }
                      </p>
                    </div>
                    {p.status !== "banned" && (
                      <button
                        disabled={busy || !p.price}
                        onClick={() =>
                          run(async () => {
                            await write(
                              "products/" + p.id,
                              {
                                status:
                                  p.status === "active" ? "hidden" : "active",
                              },
                              "PATCH",
                            );
                            return "Đã cập nhật trạng thái.";
                          })
                        }
                      >
                        {p.status === "active" ? "Ẩn sản phẩm" : "Đăng bán"}
                      </button>
                    )}
                  </article>
                ))}
              </section>
            ) : tab === "Đăng sản phẩm" ? (
              <form onSubmit={submit} key="product">
                <h2>Thông tin sản phẩm</h2>
                <label>
                  Ảnh sản phẩm · 1–5 ảnh, ảnh đầu làm bìa
                  <input
                    type="file"
                    accept="image/jpeg,image/webp,image/png"
                    name="photos"
                    multiple
                    required
                    onChange={(e) =>
                      setPhotos(
                        Array.from(e.target.files ?? [])
                          .slice(0, 5)
                          .map((f) => URL.createObjectURL(f)),
                      )
                    }
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  {photos.map((src, i) => (
                    <Image
                      key={src}
                      alt={"Ảnh " + (i + 1)}
                      width={88}
                      height={88}
                      className="rounded-lg object-cover h-22"
                      unoptimized
                      src={src}
                    />
                  ))}
                </div>
                <div className={styles.fields}>
                  <label>
                    Tên sản phẩm
                    <input name="name" required minLength={2} maxLength={255} />
                  </label>
                  <label>
                    Danh mục
                    <select name="categoryId" required defaultValue="">
                      <option value="">
                        {categories.length
                          ? "Chọn danh mục"
                          : "Liên hệ quản trị để thêm danh mục"}
                      </option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Chất liệu
                    <input name="material" maxLength={100} />
                  </label>
                  <label>
                    Đối tượng
                    <select name="gender">
                      <option value="unisex">Unisex</option>
                      <option value="male">Nam</option>
                      <option value="female">Nữ</option>
                      <option value="kids">Trẻ em</option>
                    </select>
                  </label>
                </div>
                <label>
                  Mô tả
                  <textarea
                    name="description"
                    rows={4}
                    required
                    maxLength={10000}
                  />
                </label>
                <h2>Phân loại, giá và tồn kho</h2>
                {keys.map((k) => (
                  <fieldset key={k} className={styles.variants}>
                    <label>
                      Màu
                      <input required name={"color" + k} maxLength={50} />
                    </label>
                    <label>
                      Kích cỡ
                      <input required name={"size" + k} maxLength={20} />
                    </label>
                    <label>
                      Giá bán (₫)
                      <input
                        type="number"
                        required
                        name={"price" + k}
                        min={1}
                        max={999999999999}
                      />
                    </label>
                    <label>
                      Tồn kho
                      <input
                        type="number"
                        required
                        name={"stock" + k}
                        min={0}
                      />
                    </label>
                    {keys.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setKeys(keys.filter((i) => i !== k))}
                      >
                        Xóa
                      </button>
                    )}
                  </fieldset>
                ))}
                <button
                  type="button"
                  disabled={keys.length >= 30}
                  onClick={() => setKeys([...keys, Math.max(...keys) + 1])}
                >
                  + Thêm phân loại
                </button>
                <label>
                  Trạng thái
                  <select name="status">
                    <option value="active">Đăng bán ngay</option>
                    <option value="draft">Lưu bản nháp</option>
                  </select>
                </label>
                <button disabled={busy}>
                  {busy ? "Đang lưu…" : "Lưu sản phẩm"}
                </button>
              </form>
            ) : (
              <>
                <form onSubmit={submit} key="voucher">
                  <h2>Tạo voucher</h2>
                  <p>
                    Mỗi khách dùng một lần. Mức giảm chỉ áp dụng cho sản phẩm
                    của shop bạn.
                  </p>
                  <div className={styles.fields}>
                    <label>
                      Mã voucher
                      <input
                        name="code"
                        required
                        placeholder="SHOP10"
                        pattern="[a-zA-Z0-9_\-]{3,24}"
                        maxLength={24}
                      />
                    </label>
                    <label>
                      Khách được dùng
                      <select name="audience">
                        {Object.entries(audiences).map(([k, l]) => (
                          <option key={k} value={k}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Mức giảm (%)
                      <input
                        type="number"
                        name="percent"
                        min={1}
                        max={100}
                        required
                      />
                    </label>
                    <label>
                      Đơn tối thiểu (₫)
                      <input
                        type="number"
                        name="minimum"
                        min={0}
                        defaultValue="0"
                        required
                      />
                    </label>
                    <label>
                      Hiệu lực (ngày)
                      <input
                        name="days"
                        type="number"
                        min={1}
                        max={365}
                        defaultValue="30"
                        required
                      />
                    </label>
                  </div>
                  <button disabled={busy}>Tạo voucher</button>
                </form>
                <section>
                  <h2>Voucher của shop ({vouchers.length})</h2>
                  {vouchers.map((v) => (
                    <article key={v.id}>
                      <div>
                        <strong>
                          {v.code} · Giảm {v.percent}%
                        </strong>
                        <p>
                          {audiences[v.audience]} · Từ {money(v.minimum)} · Đã
                          dùng {v.used} lần
                        </p>
                        <p>
                          Hết hạn{" "}
                          {new Date(v.expires_at).toLocaleString("vi-VN")}
                        </p>
                      </div>
                      {v.active && new Date(v.expires_at) > new Date() ? (
                        <button
                          disabled={busy}
                          onClick={() =>
                            run(async () => {
                              await write("vouchers", { id: v.id }, "PATCH");
                              return "Đã ngừng voucher.";
                            })
                          }
                        >
                          Ngừng áp dụng
                        </button>
                      ) : (
                        "Đã ngừng"
                      )}
                    </article>
                  ))}
                </section>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
