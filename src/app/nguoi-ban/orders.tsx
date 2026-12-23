"use client";
import { PaymentPanel, type Payment } from "../payment";
import { useState, useEffect } from "react";
type Order = {
  id: string;
  payment: Payment | null;
  created_at: string;
  status: string;
  recipient_name: string;
  recipient_phone: string;
  shipping_address: string;
  total: string;
  discount: string;
  items: {
    name: string;
    color: string;
    size: string;
    price: number;
    quantity: number;
  }[];
};
const states: Record<string, string> = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
  returned: "Đã trả hàng",
};
export default function SellerOrders() {
  const [revision, revise] = useState(0);
  const [orders, setOrders] = useState<Order[]>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/seller/orders", { signal: c.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        setOrders((await r.json()).orders);
      })
      .catch(() => {
        if (!c.signal.aborted) setError(true);
      });
    return () => c.abort();
  }, [revision]);
  useEffect(() => {
    const refresh = () => revise((n) => n + 1);
    window.addEventListener("payment-update", refresh);
    return () => window.removeEventListener("payment-update", refresh);
  }, []);
  return (
    <section>
      <h2>Đơn hàng của shop</h2>
      <button onClick={() => revise((n) => n + 1)}>Tải lại</button>
      {error
        ? "Không tải được đơn hàng."
        : !orders
          ? "Đang tải…"
          : !orders.length
            ? "Chưa có đơn hàng."
            : orders.map((o) => (
                <article key={o.id}>
                  <div className="w-full">
                    <strong>
                      Đơn #{o.id} · {states[o.status]}
                    </strong>
                    <p>{new Date(o.created_at).toLocaleString("vi-VN")}</p>
                    <p>
                      {o.recipient_name} ·{" "}
                      <a href={"tel:" + o.recipient_phone}>
                        {o.recipient_phone}
                      </a>{" "}
                      · {o.shipping_address}
                    </p>
                    <ul className="my-3">
                      {o.items.map((i, n) => (
                        <li key={n}>
                          {i.name} · {i.color} / {i.size} · {i.quantity} ×{" "}
                          {i.price.toLocaleString("vi-VN")} ₫
                        </li>
                      ))}
                    </ul>
                    {Number(o.discount) > 0 && (
                      <p>Giảm {Number(o.discount).toLocaleString("vi-VN")} ₫</p>
                    )}
                    {o.payment && o.status !== "cancelled" ? (
                      <PaymentPanel
                        seller
                        payment={o.payment}
                        refresh={() => revise((n) => n + 1)}
                      />
                    ) : (
                      <strong>
                        {o.status === "cancelled"
                          ? "Đã hủy · Không thu tiền"
                          : "Tổng COD " +
                            Number(o.total).toLocaleString("vi-VN") +
                            " ₫"}
                      </strong>
                    )}
                  </div>
                </article>
              ))}
    </section>
  );
}
