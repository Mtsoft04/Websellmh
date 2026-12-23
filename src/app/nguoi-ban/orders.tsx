"use client";
import { PaymentPanel, type Payment } from "../payment";
import { useState, useEffect } from "react";
type Order = {
  id: string;
  shop_order_id: string;
  shop_name: string;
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
export default function SellerOrders({
  managed = false,
}: {
  managed?: boolean;
}) {
  const endpoint = "/api/seller/orders" + (managed ? "?managed=1" : "");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  async function accept(order: Order) {
    const action =
      order.status === "confirmed"
        ? "shipping"
        : order.status === "shipping"
          ? "completed"
          : "confirmed";
    if (
      !confirm(
        (action === "completed"
          ? "Xác nhận đã giao hàng và thu đủ tiền đơn #"
          : states[action] + " · Đơn #") +
          order.id +
          "?",
      )
    )
      return;
    setSaving(true);
    setNotice("");
    try {
      const r = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopOrderId: order.shop_order_id, action }),
      });
      if (!r.ok) throw Error();
      setNotice("Đã xác nhận đơn #" + order.id);
      setOrders((list) =>
        list?.map((item) =>
          item.shop_order_id === order.shop_order_id
            ? { ...item, status: action }
            : item,
        ),
      );
    } catch {
      setNotice("Chưa thể xác nhận. Hãy tải lại đơn hàng.");
    } finally {
      setSaving(false);
      revise((n) => n + 1);
    }
  }
  const [revision, revise] = useState(0);
  const [orders, setOrders] = useState<Order[]>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    fetch(endpoint, { signal: c.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        setOrders((await r.json()).orders);
      })
      .catch(() => {
        if (!c.signal.aborted) setError(true);
      });
    return () => c.abort();
  }, [revision, endpoint]);
  useEffect(() => {
    const refresh = () => revise((n) => n + 1);
    window.addEventListener("payment-update", refresh);
    return () => window.removeEventListener("payment-update", refresh);
  }, []);
  return (
    <section
      id={managed ? "orders" : undefined}
      className={
        managed
          ? "mt-6 rounded-xl border bg-white p-4 [&_article]:border-t [&_article]:py-4 [&_button]:rounded-lg [&_button]:bg-blue-700 [&_button]:px-3 [&_button]:py-2 [&_button]:text-white"
          : undefined
      }
    >
      <h2 className="mb-3 text-xl font-semibold">
        {managed ? "Đơn hàng trực tiếp" : "Đơn hàng của shop"}
      </h2>
      <button onClick={() => revise((n) => n + 1)}>Tải lại</button>
      {notice && <p role="status">{notice}</p>}
      {error
        ? "Không tải được đơn hàng."
        : !orders
          ? "Đang tải…"
          : !orders.length
            ? "Chưa có đơn hàng."
            : orders.map((o) => (
                <article key={o.shop_order_id}>
                  <div className="w-full">
                    <strong>
                      {managed && o.shop_name + " · "}Đơn #{o.id} ·{" "}
                      {states[o.status]}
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
                    <div className="mt-4 flex flex-wrap gap-3">
                      {["confirmed", "shipping"].includes(o.status) && (
                        <button disabled={saving} onClick={() => accept(o)}>
                          {o.status === "confirmed"
                            ? "Bắt đầu giao hàng"
                            : "Xác nhận hoàn tất"}
                        </button>
                      )}
                      {o.status === "pending" &&
                        (!o.payment || o.payment.method === "cod") && (
                          <button disabled={saving} onClick={() => accept(o)}>
                            Xác nhận đơn hàng
                          </button>
                        )}
                      <a
                        className="inline-flex items-center rounded-xl border border-blue-600 px-4 py-2 font-semibold text-blue-700"
                        href={
                          "tel:" + o.recipient_phone.replace(/[^0-9+]/g, "")
                        }
                      >
                        Gọi khách hàng
                      </a>
                    </div>
                  </div>
                </article>
              ))}
    </section>
  );
}
