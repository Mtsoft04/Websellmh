"use client";

import { FormEvent, useEffect, useState } from "react";

export default function SellerPage() {
  const [shop, setShop] = useState<{name:string;status:string}|null>(null);
  const [products, setProducts] = useState<{id:number;name:string;status:string}[]>([]);
  const [message, setMessage] = useState("");

  async function load(signal?: AbortSignal) {
    const shopRes = await fetch("/api/seller/shop", {signal});
    const shopData = await shopRes.json();
    setShop(shopData.shop ?? null);
    if (shopRes.ok) {
      const productRes = await fetch("/api/seller/products", {signal});
      setProducts((await productRes.json()).products ?? []);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    async function initialize() {
      try {
        await load(controller.signal);
      } catch {
        if (!controller.signal.aborted) setMessage("Không tải được dữ liệu. Vui lòng thử lại.");
      }
    }
    void initialize();
    return () => controller.abort();
  }, []);

  async function createShop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/seller/shop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        slug: form.get("slug"),
        description: form.get("description"),
      }),
    });
    const data = await response.json();
    setMessage(response.ok ? "Đã gửi đăng ký shop." : data.error);
    await load();
  }

  async function createProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/seller/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId: Number(form.get("categoryId")),
        name: form.get("name"),
        slug: form.get("slug"),
        status: form.get("status"),
      }),
    });
    const data = await response.json();
    setMessage(response.ok ? "Đã tạo sản phẩm." : data.error);
    await load();
  }

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Kênh người bán</h1>
      {shop ? (
        <>
          <section className="mt-6 rounded-xl border p-4">
            <h2 className="font-semibold">{shop.name}</h2>
            <p className="text-sm">Trạng thái: {shop.status}</p>
          </section>
          <form onSubmit={createProduct} className="mt-6 grid gap-3 rounded-xl border p-4">
            <h2 className="font-semibold">Thêm sản phẩm</h2>
            <input name="name" className="rounded-lg border px-3 py-2" placeholder="Tên sản phẩm" required />
            <input name="slug" className="rounded-lg border px-3 py-2" placeholder="slug-san-pham" required />
            <input name="categoryId" type="number" className="rounded-lg border px-3 py-2" placeholder="Category ID" required />
            <select name="status" className="rounded-lg border px-3 py-2">
              <option value="draft">Bản nháp</option>
              <option value="active">Đang bán</option>
              <option value="hidden">Ẩn</option>
            </select>
            <button className="rounded-lg bg-black px-4 py-2 text-white">Tạo sản phẩm</button>
          </form>
          <section className="mt-6">
            <h2 className="font-semibold">Sản phẩm</h2>
            {products.map((product) => <div key={product.id} className="mt-2 rounded-lg border p-3">{product.name} — {product.status}</div>)}
          </section>
        </>
      ) : (
        <form onSubmit={createShop} className="mt-6 grid gap-3 rounded-xl border p-4">
          <h2 className="font-semibold">Đăng ký shop</h2>
          <input name="name" className="rounded-lg border px-3 py-2" placeholder="Tên shop" required />
          <input name="slug" className="rounded-lg border px-3 py-2" placeholder="slug-shop" required />
          <textarea name="description" className="rounded-lg border px-3 py-2" placeholder="Mô tả" />
          <button className="rounded-lg bg-black px-4 py-2 text-white">Đăng ký</button>
        </form>
      )}
      {message && <p role="status" className="mt-4">{message}</p>}
    </main>
  );
}
