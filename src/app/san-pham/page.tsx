"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function ProductsPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");

  async function load() {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (size) params.set("size", size);
    if (color) params.set("color", color);
    const response = await fetch(`/api/products?${params}`);
    const data = await response.json();
    setProducts(data.products ?? []);
  }

  useEffect(() => { void load(); }, []);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold">Sản phẩm</h1>
      <div className="mt-5 grid gap-3 rounded-xl border p-4 sm:grid-cols-4">
        <input className="rounded-lg border px-3 py-2" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm sản phẩm" />
        <input className="rounded-lg border px-3 py-2" value={size} onChange={(e) => setSize(e.target.value)} placeholder="Size" />
        <input className="rounded-lg border px-3 py-2" value={color} onChange={(e) => setColor(e.target.value)} placeholder="Màu" />
        <button onClick={load} className="rounded-lg bg-black px-4 py-2 text-white">Lọc</button>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {products.map((product) => (
          <Link key={product.id} href={`/san-pham/${product.slug}`} className="overflow-hidden rounded-xl border">
            {product.image_url && <img src={product.image_url} alt="" className="h-44 w-full object-cover" />}
            <div className="p-3">
              <h2 className="font-semibold">{product.name}</h2>
              <p className="mt-1 text-sm">{Number(product.min_price).toLocaleString("vi-VN")}₫</p>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
