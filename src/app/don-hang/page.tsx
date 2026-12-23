"use client";

import { useEffect, useState } from "react";

export default function OrdersPage() {
  const [orders, setOrders] = useState<
    {
      id: number;
      recipient_name: string;
      recipient_phone: string;
      shipping_address: string;
      total_amount: string;
      discount: string | null;
    }[]
  >([]);
  const [voucher, setVoucher] = useState("");
  const [quote, setQuote] = useState<{
    subtotal: number;
    total: number;
    discount: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [message, setMessage] = useState("");

  async function load(signal?: AbortSignal) {
    const response = await fetch("/api/orders", { signal });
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
        if (!controller.signal.aborted)
          setMessage("Không tải được dữ liệu. Vui lòng thử lại.");
      }
    }
    void initialize();
    return () => controller.abort();
  }, []);

  async function checkout(preview = false) {
    setMessage("");
    setBusy(true);
    try {
      const response = await fetch(
        preview ? "/api/orders?preview=1" : "/api/orders",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recipientName,
            recipientPhone,
            shippingAddress,
            voucher,
          }),
        },
      );
      const data = await response.json();
      if (!response.ok) {
        setQuote(null);
        setMessage(data.error);
        return;
      }
      if (preview) {
        setQuote(data);
        return;
      }
      setMessage(
        `Đặt hàng thành công. Đơn #${data.orderId} • ${data.total.toLocaleString("vi-VN")} ₫`,
      );
      setVoucher("");
      setQuote(null);
      await load();
    } catch {
      setMessage(
        "Không nhận được phản hồi. Kiểm tra đơn hàng trước khi thử lại.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Đơn hàng</h1>
      <section className="mt-5 grid gap-3 rounded-xl border p-4">
        <h2 className="font-semibold">Đặt hàng COD</h2>
        <input
          className="rounded-lg border px-3 py-2"
          value={recipientName}
          onChange={(e) => setRecipientName(e.target.value)}
          placeholder="Tên người nhận"
        />
        <input
          className="rounded-lg border px-3 py-2"
          value={recipientPhone}
          onChange={(e) => setRecipientPhone(e.target.value)}
          placeholder="+84..."
        />
        <textarea
          className="rounded-lg border px-3 py-2"
          value={shippingAddress}
          onChange={(e) => setShippingAddress(e.target.value)}
          placeholder="Địa chỉ giao hàng"
        />
        <label htmlFor="voucher">Mã giảm giá của shop</label>
        <div className="flex gap-2">
          <input
            id="voucher"
            disabled={busy}
            maxLength={24}
            placeholder="Nhập mã nếu có"
            className="flex-1 rounded-lg border px-3"
            value={voucher}
            onChange={(e) => {
              setVoucher(e.target.value.toUpperCase());
              setQuote(null);
            }}
          />
          <button
            disabled={busy}
            className="rounded-lg border p-3 text-blue-700"
            onClick={() => checkout(true)}
          >
            Tính tổng
          </button>
        </div>
        {quote && (
          <p role="status">
            Tạm tính {quote.subtotal.toLocaleString("vi-VN")} ₫ · Giảm{" "}
            {quote.discount.toLocaleString("vi-VN")} ₫ ·{" "}
            <strong>Cần trả {quote.total.toLocaleString("vi-VN")} ₫</strong>
          </p>
        )}
        <button
          disabled={busy}
          onClick={() => checkout()}
          className="rounded-lg bg-black px-4 py-3 text-white"
        >
          Đặt hàng COD
        </button>
      </section>
      {message && (
        <p role="status" className="mt-4">
          {message}
        </p>
      )}
      <section className="mt-8 space-y-3">
        {orders.map((order) => (
          <article key={order.id} className="rounded-xl border p-4">
            <div className="flex justify-between gap-3">
              <strong>Đơn #{order.id}</strong>
              <span>{Number(order.total_amount).toLocaleString("vi-VN")}₫</span>
            </div>
            {Number(order.discount) > 0 && (
              <p>Đã giảm {Number(order.discount).toLocaleString("vi-VN")} ₫</p>
            )}
            <p className="mt-2 text-sm">
              {order.recipient_name} • {order.recipient_phone}
            </p>
            <p className="text-sm">{order.shipping_address}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
