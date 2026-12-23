"use client";

import Image from "next/image";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function CartPage() {
  const [items, setItems] = useState<
    {
      variant_id: number;
      quantity: number;
      stock: number;
      price: string;
      product_status: string;
      shop_status: string;
      is_active: boolean;
      image_url: string | null;
      product_name: string;
      color: string;
      size: string;
    }[]
  >([]);
  const [message, setMessage] = useState("");

  async function load(signal?: AbortSignal) {
    const response = await fetch("/api/cart", { signal });
    const data = await response.json();
    setItems(data.items ?? []);
    if (!response.ok) setMessage(data.error);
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

  async function update(variantId: number, quantity: number) {
    const response = await fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variantId, quantity }),
    });
    if (!response.ok) setMessage((await response.json()).error);
    window.dispatchEvent(new Event("cart-change"));
    await load();
  }

  const total = items.reduce(
    (sum, item) =>
      sum +
      (item.is_active &&
      item.product_status === "active" &&
      item.shop_status === "approved"
        ? Number(item.price) * item.quantity
        : 0),
    0,
  );
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Giỏ hàng</h1>
      {items.map((item) => (
        <div
          key={item.variant_id}
          className="mt-4 flex items-center gap-3 rounded-xl border p-3"
        >
          {item.image_url && (
            <Image
              unoptimized
              width={800}
              height={800}
              src={item.image_url}
              alt=""
              className="h-20 w-20 rounded-lg object-cover"
            />
          )}
          <div className="flex-1">
            <p className="font-semibold">{item.product_name}</p>
            <p className="text-sm">
              {item.color} / {item.size}
            </p>
            <p className="text-sm">
              {Number(item.price).toLocaleString("vi-VN")}₫
            </p>
          </div>
          <input
            type="number"
            min={0}
            max={item.stock}
            className="w-20 rounded-lg border px-2 py-2"
            defaultValue={item.quantity}
            onBlur={(e) => update(item.variant_id, Number(e.target.value))}
          />
        </div>
      ))}
      <p className="mt-6 text-lg font-bold">
        Tổng: {total.toLocaleString("vi-VN")}₫
      </p>
      <div className="mt-5 flex flex-wrap gap-4 items-center">
        <Link href="/san-pham">Tiếp tục mua sắm</Link>
        {items.length > 0 && (
          <Link
            className="rounded-lg bg-black px-5 py-3 text-white hover:text-white!"
            href="/don-hang?checkout=1"
          >
            Tiến hành đặt hàng
          </Link>
        )}
      </div>
      {message && (
        <p role="status" className="mt-3">
          {message}
        </p>
      )}
    </main>
  );
}
