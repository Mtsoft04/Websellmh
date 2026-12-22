"use client";

import { useEffect, useState } from "react";

export default function ProductDetail({ slug }: { slug: string }) {
  const [data, setData] = useState<any>(null);
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch(`/api/products/${slug}`).then((r) => r.json()).then(setData);
  }, [slug]);

  async function addToCart() {
    setMessage("");
    const response = await fetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variantId: Number(variantId), quantity }),
    });
    const result = await response.json();
    setMessage(response.ok ? "Đã thêm vào giỏ." : result.error);
  }

  if (!data?.product) return <main className="p-8">Đang tải...</main>;
  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold">{data.product.name}</h1>
      <p className="mt-2 text-sm text-gray-600">Shop: {data.product.shop_name}</p>
      {data.images[0] && <img src={data.images[0].url} alt="" className="mt-5 max-h-96 w-full rounded-xl object-cover" />}
      <p className="mt-5">{data.product.description}</p>
      <div className="mt-6 grid gap-3 rounded-xl border p-4">
        <select className="rounded-lg border px-3 py-2" value={variantId} onChange={(e) => setVariantId(e.target.value)}>
          <option value="">Chọn màu và size</option>
          {data.variants.map((variant: any) => (
            <option key={variant.id} value={variant.id} disabled={variant.stock <= 0}>
              {variant.color} / {variant.size} — {Number(variant.price).toLocaleString("vi-VN")}₫ (còn {variant.stock})
            </option>
          ))}
        </select>
        <input type="number" min={1} max={100} className="rounded-lg border px-3 py-2" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
        <button onClick={addToCart} disabled={!variantId} className="rounded-lg bg-black px-4 py-3 text-white disabled:opacity-50">Thêm vào giỏ</button>
      </div>
      {message && <p role="status" className="mt-4">{message}</p>}
    </main>
  );
}
