"use client";

import { PaymentPanel, type Payment } from "../payment";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Order = {
  id: string;
  created_at: string;
  recipient_name: string;
  recipient_phone: string;
  shipping_address: string;
  total_amount: string;
  discount: string | null;
  method: string;
  payment_status: string;
  shop_orders: {
    shopOrderId: string;
    payment: Payment | null;
    shopName: string;
    status: string;
    shippingFee: number;
    items: {
      productName: string;
      quantity: number;
      color: string;
      size: string;
      unitPrice: number;
    }[];
  }[];
};
export type Receipt = {
  hasQr: boolean;
  orderId: string;
  createdAt: string;
  total: number;
  discount: number;
};
const states: Record<string, string> = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
  returned: "Đã trả hàng",
};
const methods: Record<string, string> = {
  mixed: "Theo từng shop",
  cod: "Thanh toán khi nhận hàng (COD)",
  bank_transfer: "Chuyển khoản",
  momo: "MoMo",
  vnpay: "VNPay",
};
const payments: Record<string, string> = {
  reported: "Chờ shop đối chiếu",
  partial: "Đã thanh toán một phần",
  pending: "Chưa thanh toán",
  paid: "Đã thanh toán",
  cancelled: "Đã hủy · Không thu tiền",
  failed: "Thanh toán thất bại",
  refunded: "Đã hoàn tiền",
};
const money = (n: string | number) => Number(n).toLocaleString("vi-VN") + " ₫";
const date = (s: string) =>
  new Date(s).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    dateStyle: "short",
    timeStyle: "short",
  });
const primary =
  "rounded-xl bg-blue-700 px-5 py-3 text-center font-semibold text-white hover:bg-blue-800 hover:text-white! disabled:opacity-50";
const outline =
  "rounded-xl border bg-white px-4 py-3 text-center font-semibold text-blue-700 hover:bg-blue-50";
function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-3">
      <dt className="text-slate-600">{label}</dt>
      <dd className="ml-auto text-right font-semibold">{value}</dd>
    </div>
  );
}

export function Success({
  receipt,
  show,
}: {
  receipt: Receipt;
  show: (id?: string) => void;
}) {
  const [placed, setPlaced] = useState<Order>();
  const [revision, refresh] = useState(0);
  useEffect(() => {
    if (!receipt.hasQr) return;
    const c = new AbortController();
    fetch("/api/orders", { cache: "no-store", signal: c.signal })
      .then((r) => r.json())
      .then((data) => {
        if (!c.signal.aborted)
          setPlaced(
            data.orders.find((o: Order) => o.id === String(receipt.orderId)),
          );
      })
      .catch(() => {});
    return () => c.abort();
  }, [receipt.hasQr, receipt.orderId, revision]);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
    window.scrollTo(0, 0);
  }, []);
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <section className="rounded-3xl border bg-white p-6 text-center shadow-sm sm:p-10">
        <svg aria-hidden="true" viewBox="0 0 80 80" className="mx-auto size-20">
          <circle cx="40" cy="40" r="40" fill="#58b638" />
          <path
            d="m21 41 13 13 25-27"
            stroke="white"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="9"
            fill="none"
          />
        </svg>
        <h1
          tabIndex={-1}
          ref={title}
          className="mt-6 text-2xl font-bold text-green-700 outline-none!"
        >
          Đặt hàng thành công!
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {receipt.hasQr
            ? "Kiểm tra số tiền và người nhận trước khi chuyển khoản cho từng shop."
            : "ShopSell đã nhận đơn và đang chờ shop xác nhận."}
        </p>
        <h2 className="mt-8 font-semibold uppercase tracking-wide">
          Thông tin đơn hàng
        </h2>
        <dl className="my-5 divide-y border-y text-left text-sm">
          <Row label="Mã đơn hàng" value={"#" + receipt.orderId} />
          <Row label="Thời gian đặt" value={date(receipt.createdAt)} />
          <Row
            label="Thanh toán"
            value={receipt.hasQr ? "Theo từng shop" : "Khi nhận hàng (COD)"}
          />
          {receipt.discount > 0 && (
            <Row label="Đã giảm" value={money(receipt.discount)} />
          )}
          <div className="text-base text-blue-700">
            <Row label="Số tiền cần trả" value={money(receipt.total)} />
          </div>
        </dl>
        {placed?.shop_orders.map((s) =>
          s.payment &&
          s.payment.method !== "cod" &&
          s.status !== "cancelled" ? (
            <div className="mb-5 text-left" key={s.shopOrderId}>
              <h3 className="font-bold">{s.shopName}</h3>
              <PaymentPanel
                payment={s.payment}
                refresh={() => refresh((n) => n + 1)}
              />
            </div>
          ) : null,
        )}
        <div className="grid gap-3">
          <button
            className={primary}
            onClick={() => show(String(receipt.orderId))}
          >
            {receipt.hasQr && !placed
              ? "Xem mã QR và thanh toán"
              : "Xem chi tiết đơn hàng"}
          </button>
          <button className={outline} onClick={() => show()}>
            Danh sách đơn hàng
          </button>
          <Link className="mt-2 text-sm text-blue-700" href="/san-pham">
            Tiếp tục mua sắm →
          </Link>
        </div>
      </section>
    </main>
  );
}

function Details({ order, refresh }: { order: Order; refresh: () => void }) {
  const shipping = order.shop_orders.reduce(
    (sum, s) => sum + Number(s.shippingFee ?? 0),
    0,
  );
  return (
    <div className="mt-4 border-t pt-4 text-sm">
      <h3 className="font-bold">Thông tin nhận hàng</h3>
      <p className="mt-2">
        {order.recipient_name} · {order.recipient_phone}
      </p>
      <p>{order.shipping_address}</p>
      {order.shop_orders.map((shop) => (
        <section
          key={shop.shopOrderId}
          className="mt-4 rounded-xl bg-slate-50 p-4"
        >
          <div className="flex flex-wrap justify-between gap-2">
            <strong>{shop.shopName}</strong>
            <span>{states[shop.status]}</span>
          </div>
          {shop.items.map((i, n) => (
            <div
              key={n}
              className="mt-3 flex flex-wrap justify-between gap-2 border-t pt-3"
            >
              <div>
                <strong>{i.productName}</strong>
                <p className="text-slate-600">
                  {i.color} / {i.size} · {i.quantity} × {money(i.unitPrice)}
                </p>
              </div>
              <strong>{money(i.quantity * i.unitPrice)}</strong>
            </div>
          ))}
          {shop.payment && (
            <PaymentPanel payment={shop.payment} refresh={refresh} />
          )}
        </section>
      ))}
      <dl className="mt-3 divide-y">
        <Row
          label="Phương thức"
          value={methods[order.method] ?? order.method}
        />
        <Row
          label="Trạng thái thanh toán"
          value={payments[order.payment_status] ?? "Chưa có thông tin"}
        />
        <Row
          label="Tiền hàng"
          value={money(
            order.shop_orders
              .flatMap((shop) => shop.items)
              .reduce(
                (sum, item) => sum + Number(item.unitPrice) * item.quantity,
                0,
              ),
          )}
        />
        <Row label="Phí vận chuyển" value={money(shipping)} />
        {Number(order.discount) > 0 && (
          <Row label="Giảm giá" value={"−" + money(Number(order.discount))} />
        )}
        <Row label="Tổng giá trị đơn" value={money(order.total_amount)} />
      </dl>
    </div>
  );
}

export default function History({ initialId }: { initialId?: string }) {
  const [orders, setOrders] = useState<Order[]>();
  const [open, setOpen] = useState(initialId);
  const [selected, setSelected] = useState<Order>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [guest, setGuest] = useState(false);
  const [revision, setRevision] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/orders", { signal: c.signal, cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          setGuest(true);
          return;
        }
        if (!response.ok) throw Error();
        const result = await response.json();
        if (!c.signal.aborted) setOrders(result.orders);
      })
      .catch(() => {
        if (!c.signal.aborted) setNotice("Không tải được danh sách đơn hàng.");
      });
    return () => c.abort();
  }, [revision]);
  useEffect(() => {
    const refresh = () => setRevision((n) => n + 1);
    window.addEventListener("payment-update", refresh);
    return () => window.removeEventListener("payment-update", refresh);
  }, []);
  async function cancel() {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/orders/" + selected.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      const result = await response.json();
      if (!response.ok) {
        setNotice(result.error);
        return;
      }
      setNotice(
        "Đã hủy đơn #" + selected.id + ". Bạn không cần thanh toán đơn này.",
      );
      setOrders((old) =>
        old?.map((o) =>
          o.id === selected.id
            ? {
                ...o,
                payment_status: "cancelled",
                shop_orders: o.shop_orders.map((s) => ({
                  ...s,
                  status: "cancelled",
                })),
              }
            : o,
        ),
      );
    } catch {
      setNotice(
        "Chưa xác nhận được kết quả. Vui lòng kiểm tra lại trạng thái đơn.",
      );
    } finally {
      dialog.current?.close();
      setBusy(false);
      setRevision((n) => n + 1);
      window.scrollTo(0, 0);
    }
  }
  if (guest)
    return (
      <main className="wrap py-12">
        <Link href="/dang-nhap" className="text-blue-700">
          Đăng nhập để xem đơn hàng →
        </Link>
      </main>
    );
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Đơn hàng của tôi</h1>
        <button
          className="text-sm text-blue-700"
          onClick={() => {
            setNotice("");
            setRevision((n) => n + 1);
          }}
        >
          Tải lại
        </button>
      </div>
      {notice && (
        <p role="status" className="my-4 rounded-xl bg-blue-50 p-4">
          {notice}
        </p>
      )}
      {!orders && !notice && <p className="mt-6">Đang tải đơn hàng…</p>}
      {orders?.length === 0 && (
        <p className="mt-6">
          Bạn chưa có đơn hàng.{" "}
          <Link className="text-blue-700" href="/san-pham">
            Mua sắm ngay →
          </Link>
        </p>
      )}
      {orders?.map((o) => {
        const statuses = [...new Set(o.shop_orders.map((s) => s.status))];
        const canCancel =
          statuses.length === 1 &&
          statuses[0] === "pending" &&
          o.payment_status === "pending";
        const expanded = o.id === open;
        const items = o.shop_orders.flatMap((s) => s.items);
        return (
          <article
            key={o.id}
            className="mt-5 rounded-2xl border bg-white p-5 shadow-sm wrap-anywhere"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Đơn #{o.id}</h2>
              <span
                className={
                  "rounded-full px-3 py-1 text-sm font-semibold " +
                  (statuses[0] === "cancelled"
                    ? "bg-slate-100 text-slate-600"
                    : "bg-blue-50 text-blue-700")
                }
              >
                {statuses.map((s) => states[s]).join(" · ")}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {date(o.created_at)} ·{" "}
              {items.reduce((sum, i) => sum + i.quantity, 0)} sản phẩm
            </p>
            <div className="mt-4 flex flex-wrap justify-between gap-2">
              <span>
                {items[0]?.productName}
                {items.length > 1
                  ? " và " + (items.length - 1) + " mặt hàng khác"
                  : ""}
              </span>
              <strong>{money(o.total_amount)}</strong>
            </div>
            {o.method !== "cod" && (
              <p className="mt-3 text-sm text-blue-700">
                {payments[o.payment_status]}
              </p>
            )}
            {expanded && (
              <Details order={o} refresh={() => setRevision((n) => n + 1)} />
            )}
            <div className="mt-4 flex flex-wrap gap-3 text-sm">
              <button
                className={outline}
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? undefined : o.id)}
              >
                {expanded
                  ? "Thu gọn"
                  : o.shop_orders.some(
                        (s) =>
                          s.payment &&
                          s.payment.method !== "cod" &&
                          s.payment.status === "pending" &&
                          !s.payment.reported,
                      )
                    ? "Xem mã QR và chi tiết"
                    : "Xem chi tiết"}
              </button>
              {canCancel && (
                <button
                  className="rounded-xl border border-red-200 px-4 py-3 font-semibold text-red-700 hover:bg-red-50"
                  disabled={busy}
                  onClick={() => {
                    setSelected(o);
                    dialog.current?.showModal();
                  }}
                >
                  Hủy đơn
                </button>
              )}
            </div>
          </article>
        );
      })}
      <dialog
        ref={dialog}
        aria-labelledby="cancel-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        className="m-auto w-[92%] max-w-md rounded-2xl bg-white p-6 shadow-xl backdrop:bg-slate-950/45"
      >
        <h2 id="cancel-title" className="text-xl font-bold">
          Hủy đơn #{selected?.id}?
        </h2>
        <p className="my-4">
          Tất cả sản phẩm trong đơn này sẽ bị hủy. Bạn không thể hoàn tác sau
          khi xác nhận.
        </p>
        {selected?.method !== "cod" && (
          <p className="mb-4 text-red-700">
            Không hủy nếu bạn đã chuyển tiền. Hãy báo cho shop đối chiếu.
          </p>
        )}
        {Number(selected?.discount) > 0 && (
          <p className="mb-4 text-sm">
            Voucher đã sử dụng sẽ không được hoàn lại.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button
            className={outline}
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Giữ đơn
          </button>
          <button
            disabled={busy}
            onClick={cancel}
            className="rounded-xl bg-red-700 px-4 py-3 font-semibold text-white"
          >
            {busy ? "Đang hủy…" : "Xác nhận hủy"}
          </button>
        </div>
      </dialog>
    </main>
  );
}
