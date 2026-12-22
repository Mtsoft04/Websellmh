"use client";

import { useEffect, useState } from "react";

export default function OrdersPage() {
  const [orders, setOrders] = useState<{id:number;recipient_name:string;recipient_phone:string;shipping_address:string;total_amount:string}[]>([]);
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [message, setMessage] = useState("");

  async function load(signal?: AbortSignal) {
    const response = await fetch("/api/orders", {signal});
    const data = await response.json();
    if (response.ok) setOrders(data.orders ?? []);
    else setMessage(data.error);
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

  async function checkout() {
    setMessage("");
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipientName, recipientPhone, shippingAddress }),
    });
    const data = await response.json();
    setMessage(response.ok ? `Đặt hàng thành công. Đơn #${data.orderId}` : data.error);
    if (response.ok) await load();
  }

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Đơn hàng</h1>
      <section className="mt-5 grid gap-3 rounded-xl border p-4">
        <h2 className="font-semibold">Đặt hàng COD</h2>
        <input className="rounded-lg border px-3 py-2" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Tên người nhận" />
        <input className="rounded-lg border px-3 py-2" value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} placeholder="+84..." />
        <textarea className="rounded-lg border px-3 py-2" value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} placeholder="Địa chỉ giao hàng" />
        <button onClick={checkout} className="rounded-lg bg-black px-4 py-3 text-white">Đặt hàng COD</button>
      </section>
      {message && <p role="status" className="mt-4">{message}</p>}
      <section className="mt-8 space-y-3">
        {orders.map((order) => (
          <article key={order.id} className="rounded-xl border p-4">
            <div className="flex justify-between gap-3">
              <strong>Đơn #{order.id}</strong>
              <span>{Number(order.total_amount).toLocaleString("vi-VN")}₫</span>
            </div>
            <p className="mt-2 text-sm">{order.recipient_name} • {order.recipient_phone}</p>
            <p className="text-sm">{order.shipping_address}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
