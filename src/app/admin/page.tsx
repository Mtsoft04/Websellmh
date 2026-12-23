"use client";

import AdminVerify from "./verify";
import { FormEvent, useEffect, useState } from "react";

export default function AdminPage() {
  const [allowed, setAllowed] = useState(false);
  const [shops, setShops] = useState<
    {
      id: number;
      name: string;
      status: string;
      email: string;
      description: string;
      mail_sent_at: string | null;
    }[]
  >([]);
  const [categories, setCategories] = useState<
    { id: number; name: string; slug: string }[]
  >([]);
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
    if (shopsRes.ok) setShops(shopsData.shops ?? []);
    if (categoriesRes.ok) setCategories(categoriesData.categories ?? []);
    if (productsRes.ok) setProducts(productsData.products ?? []);
    if (!shopsRes.ok) setMessage(shopsData.error);
  }

  useEffect(() => {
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
    return () => controller.abort();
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

  async function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        slug: form.get("slug"),
        parentId: form.get("parentId") ? Number(form.get("parentId")) : null,
      }),
    });
    const data = await response.json();
    setMessage(response.ok ? "Đã tạo danh mục." : data.error);
    if (response.ok) await load();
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
  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold">Quản trị</h1>
      {message && (
        <p role="status" className="mt-3">
          {message}
        </p>
      )}
      <section className="mt-6">
        <h2 className="text-xl font-semibold">
          Duyệt shop ·{" "}
          {shops.filter((shop) => shop.status === "pending").length} yêu cầu
          đang chờ
        </h2>
        {!shops.length && <p className="mt-3">Chưa có shop đăng ký.</p>}
        {shops.map((shop) => (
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
        ))}
      </section>
      <section className="mt-8">
        <h2 className="font-semibold">Danh mục</h2>
        <form
          onSubmit={createCategory}
          className="mt-3 grid gap-3 rounded-xl border p-4 sm:grid-cols-3"
        >
          <input
            name="name"
            className="rounded-lg border px-3 py-2"
            placeholder="Tên danh mục"
            required
          />
          <input
            name="slug"
            className="rounded-lg border px-3 py-2"
            placeholder="slug-danh-muc"
            required
          />
          <input
            name="parentId"
            type="number"
            className="rounded-lg border px-3 py-2"
            placeholder="Danh mục cha ID"
          />
          <button className="rounded-lg bg-black px-4 py-2 text-white sm:col-span-3">
            Tạo danh mục
          </button>
        </form>
        {categories.map((category) => (
          <div key={category.id} className="mt-2 rounded-lg border p-3">
            {category.name} ({category.slug})
          </div>
        ))}
      </section>
      <section className="mt-8">
        <h2 className="font-semibold">Sản phẩm</h2>
        {products.map((product) => (
          <div
            key={product.id}
            className="mt-2 flex items-center gap-3 rounded-lg border p-3"
          >
            <span className="flex-1">
              {product.name} — {product.status} ({product.shop_name})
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
      </section>
    </main>
  );
}
