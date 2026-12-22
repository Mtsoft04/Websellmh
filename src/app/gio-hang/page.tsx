"use client";

import { useEffect, useState } from "react";

export default function CartPage() {
  const [items, setItems] = useState<any[]>([]);
  const [message, setMessage] = useState("");

  async function load() {
    const response = await fetch("/api/cart");
    const data = await response.json();
    setItems(data.items ?? []);
    if (!response.ok) setMessage(data.error);
  }

  useEffect(() => { void load(); }, []);

  async function update(variantId: number, quantity: number) {
    const response = await fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variantId, quantity }),
    });
    if (!response.ok) setMessage((await response.json()).error);
    await load();
  }

  const total = items.reduce((sum, item) => sum + (item.product_status === "active" && item.shop_status === "approved" ? Number(item.price) * item.quantity : 0), 0);
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Giỏ hàng</h1>
      {items.map((item) => (
        <div key={item.variant_id} className="mt-4 flex items-center gap-3 rounded-xl border p-3">
          {item.image_url && <img src={item.image_url} alt="" className="h-20 w-20 rounded-lg object-cover" />}
          <div className="flex-1">
            <p className="font-semibold">{item.product_name}</p>
            <p className="text-sm">{item.color} / {item.size}</p>
            <p className="text-sm">{Number(item.price).toLocaleString("vi-VN")}₫</p>
          </div>
          <input type="number" min={0} max={item.stock} className="w-20 rounded-lg border px-2 py-2" defaultValue={item.quantity} onBlur={(e) => update(item.variant_id, Number(e.target.value))} />
        </div>
      ))}
      <p className="mt-6 text-lg font-bold">Tổng: {total.toLocaleString("vi-VN")}₫</p>
      {message && <p role="status" className="mt-3">{message}</p>}
    </main>
  );
}
