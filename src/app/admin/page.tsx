"use client";

import Invite from "./invite";
import Link from "next/link";
import styles from "./dashboard.module.css";
import SellerOrders from "../nguoi-ban/orders";
import AdminVerify from "./verify";
import Categories, { type Category } from "./categories";
import { useEffect, useState } from "react";

export default function AdminPage() {
  const [tab, setTab] = useState("home");
  const [query, search] = useState("");
  const [filter, choose] = useState("");
  const [page, go] = useState(0);
  function switchTab(id: string, status = "") {
    setTab(id);
    search("");
    choose(status);
    go(0);
    setMessage("");
  }
  const [managed, setManaged] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [shops, setShops] = useState<
    {
      id: number;
      name: string;
      status: string;
      revenue: string;
      slug: string;
      email: string;
      description: string;
      mail_sent_at: string | null;
    }[]
  >([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<
    { id: number; name: string; shop_name: string; status: string }[]
  >([]);
  const [message, setMessage] = useState("");

  async function load(signal?: AbortSignal) {
    const [shopsRes, categoriesRes, productsRes] = await Promise.all([
      fetch("/api/admin/shops", { signal }),
      fetch("/api/admin/categories", { signal }),
      fetch("/api/admin/products", { signal }),
    ]);
    const shopsData = await shopsRes.json();
    const categoriesData = await categoriesRes.json();
    const productsData = await productsRes.json();
    setAllowed(shopsRes.ok);
    setManaged(shopsData.managed === true);
    if (shopsRes.ok) setShops(shopsData.shops ?? []);
    if (categoriesRes.ok) setCategories(categoriesData.categories ?? []);
    if (productsRes.ok) setProducts(productsData.products ?? []);
    if (!shopsRes.ok) setMessage(shopsData.error);
  }

  useEffect(() => {
    const sync = () => switchTab(location.hash.slice(1) || "home");
    sync();
    window.addEventListener("hashchange", sync);
    const controller = new AbortController();
    async function initialize() {
      try {
        await load(controller.signal);
      } catch {
        if (!controller.signal.aborted)
          setMessage("Không tải được dữ liệu. Vui lòng thử lại.");
      }
    }
    void initialize();
    return () => {
      controller.abort();
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  async function updateShop(shopId: number, status: string) {
    const response = await fetch("/api/admin/shops", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopId, status }),
    });
    const data = await response.json();
    setMessage(
      data.error ??
        (data.sent === false
          ? "Đã duyệt nhưng chưa gửi được email. Thử gửi lại sau một phút."
          : data.sent
            ? "Đã duyệt và gửi email cho shop."
            : "Đã cập nhật shop."),
    );
    await load();
  }

  async function updateProduct(productId: number, status: string) {
    const response = await fetch(`/api/admin/products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setMessage((await response.json()).error ?? "Đã cập nhật sản phẩm.");
    await load();
  }

  if (!allowed) return <AdminVerify message={message} />;
  const sections: Record<string, string> = {
    home: "Tổng quan",
    shops: "Gian hàng",
    products: "Sản phẩm",
    categories: "Danh mục",
    ...(managed ? { orders: "Đơn hàng" } : {}),
  };
  const current = Object.hasOwn(sections, tab) ? tab : "home";
  const status: Record<string, string> =
    current === "shops"
      ? { pending: "Chờ duyệt", approved: "Đã duyệt", suspended: "Tạm khóa" }
      : {
          active: "Đang bán",
          hidden: "Đã ẩn",
          draft: "Bản nháp",
          banned: "Đã khóa",
        };
  function navigate(id: string, f = "") {
    window.history.replaceState(null, "", "#" + id);
    switchTab(id, f);
  }
  const pending = shops.filter((s) => s.status === "pending");
  const matches = (text: string, state: string) =>
    (!filter || state === filter) &&
    text.toLowerCase().includes(query.trim().toLowerCase());
  const stores = shops.filter((s) =>
    matches(s.name + " " + (s.email || ""), s.status),
  );
  const goods = products.filter((p) =>
    matches(p.name + " " + p.shop_name, p.status),
  );
  const count = current === "shops" ? stores.length : goods.length;
  const pages = Math.max(1, Math.ceil(count / 10));
  const index = Math.min(page, pages - 1);
  const start = index * 10;
  const cards: [string, number, string, string][] = [
    ["Gian hàng", shops.length, "shops", ""],
    ["Chờ duyệt", pending.length, "shops", "pending"],
    [
      "Đang bán",
      products.filter((p) => p.status === "active").length,
      "products",
      "active",
    ],
    ["Danh mục", categories.length, "categories", ""],
  ];
  return (
    <main data-dashboard className={styles.dashboard}>
      <aside>
        <Link href="/" className={styles.brand}>
          ShopSell
        </Link>
        <small>QUẢN TRỊ</small>
        <nav>
          {Object.entries(sections).map(([id, label]) => (
            <button
              key={id}
              aria-current={current === id ? "page" : undefined}
              onClick={() => navigate(id)}
            >
              {label}
              {id === "shops" && pending.length > 0 && <b>{pending.length}</b>}
            </button>
          ))}
        </nav>
        <Link href="/">← Về cửa hàng</Link>
      </aside>
      <div className={styles.content}>
        <header>
          <h1>{sections[current]}</h1>
          <button
            onClick={() =>
              load().catch(() => setMessage("Không thể tải lại dữ liệu."))
            }
          >
            ↻ Làm mới
          </button>
        </header>
        {message && (
          <p role="status" className="mb-4 text-blue-800">
            {message}
          </p>
        )}
        {current === "home" && (
          <>
            <p className="mb-4 rounded-xl bg-blue-700 p-5 text-white">
              Doanh thu đơn hoàn tất toàn hệ thống{" "}
              <strong className="block text-2xl">
                {shops
                  .reduce((n, s) => n + Number(s.revenue), 0)
                  .toLocaleString("vi-VN")}{" "}
                ₫
              </strong>
            </p>
            <div className={styles.cards}>
              {cards.map(([label, n, id, f]) => (
                <button key={label} onClick={() => navigate(id, f)}>
                  {label}
                  <strong>{n}</strong>
                </button>
              ))}
            </div>
            <div className={styles.panels}>
              <section>
                <h2>Yêu cầu mở shop</h2>
                {pending.slice(0, 5).map((s) => (
                  <p key={s.id}>{s.name}</p>
                ))}
                {!pending.length && <p>Không có yêu cầu chờ duyệt.</p>}
                <button onClick={() => navigate("shops", "pending")}>
                  Xem yêu cầu →
                </button>
              </section>
              <section>
                <h2>Trạng thái sản phẩm</h2>
                {Object.entries(status).map(([key, label]) => {
                  const n = products.filter((p) => p.status === key).length;
                  return (
                    <button key={key} onClick={() => navigate("products", key)}>
                      {label}
                      <progress max={products.length || 1} value={n} />
                      <strong>{n}</strong>
                    </button>
                  );
                })}
              </section>
            </div>
          </>
        )}
        {current === "orders" && <SellerOrders managed />}
        {current === "categories" && (
          <Categories items={categories} update={setCategories} />
        )}
        {(current === "products" || current === "shops") && (
          <section className={styles.list}>
            {current === "shops" && <Invite />}
            <div className={styles.tools}>
              <input
                type="search"
                placeholder={
                  current === "shops"
                    ? "Tìm shop hoặc email"
                    : "Tìm sản phẩm hoặc shop"
                }
                aria-label="Tìm kiếm"
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  go(0);
                }}
              />
              <select
                aria-label="Trạng thái"
                value={filter}
                onChange={(e) => {
                  choose(e.target.value);
                  go(0);
                }}
              >
                <option value="">Tất cả trạng thái</option>
                {Object.entries(status).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            {!count && <p className="py-6">Không có kết quả phù hợp.</p>}
            {current === "shops"
              ? stores.slice(start, start + 10).map((shop) => (
                  <div
                    key={shop.id}
                    className="mt-2 flex flex-wrap items-center gap-3 rounded-lg border p-3"
                  >
                    <div className="flex-1 min-w-48 wrap-anywhere">
                      <strong>{shop.name}</strong> ·{" "}
                      {shop.status === "approved"
                        ? "Đã duyệt"
                        : shop.status === "pending"
                          ? "Chờ duyệt"
                          : "Tạm khóa"}
                      <p>{shop.email}</p>
                      <p>
                        Doanh thu hoàn tất ·{" "}
                        {Number(shop.revenue).toLocaleString("vi-VN")} ₫
                      </p>
                      <Link
                        href={"/shop/" + shop.slug}
                        className="text-blue-700"
                      >
                        /shop/{shop.slug}
                      </Link>
                      <p className="text-sm">{shop.description}</p>
                    </div>
                    {(shop.status !== "approved" || !shop.mail_sent_at) && (
                      <button
                        onClick={() => updateShop(shop.id, "approved")}
                        className="rounded-lg bg-black text-white px-3 py-2"
                      >
                        {shop.status === "approved" ? "Gửi lại email" : "Duyệt"}
                      </button>
                    )}
                    <button
                      onClick={() => updateShop(shop.id, "suspended")}
                      className="rounded-lg border px-3 py-1"
                    >
                      Tạm khóa
                    </button>
                  </div>
                ))
              : goods.slice(start, start + 10).map((product) => (
                  <div
                    key={product.id}
                    className="mt-2 flex flex-wrap items-center gap-3 rounded-lg border p-3"
                  >
                    <span className="flex-1">
                      <strong>{product.name}</strong>
                      <small className="block text-slate-500">
                        {product.shop_name} · {status[product.status]}
                      </small>
                    </span>
                    {product.status === "banned" ? (
                      <button
                        onClick={() => updateProduct(product.id, "hidden")}
                        className="rounded-lg border px-3 py-1"
                      >
                        Bỏ cấm
                      </button>
                    ) : (
                      <button
                        onClick={() => updateProduct(product.id, "banned")}
                        className="rounded-lg border px-3 py-1"
                      >
                        Khóa vi phạm
                      </button>
                    )}
                  </div>
                ))}
            <div className={styles.pager}>
              <span>{count} kết quả</span>
              <button disabled={!index} onClick={() => go(index - 1)}>
                Trước
              </button>
              {index + 1} / {pages}
              <button
                disabled={index + 1 >= pages}
                onClick={() => go(index + 1)}
              >
                Sau
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
