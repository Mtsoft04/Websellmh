"use client";

import History, { Success, type Receipt } from "./history";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

export default function OrdersPage() {
  return (
    <Suspense fallback="Đang tải…">
      <OrderContent />
    </Suspense>
  );
}
function OrderContent() {
  const params = useSearchParams();
  const [receipt, setReceipt] = useState<Receipt>();
  const [initialId, setInitialId] = useState<string>();
  if (receipt)
    return (
      <Success
        receipt={receipt}
        show={(id) => {
          setInitialId(id);
          setReceipt(undefined);
          window.scrollTo(0, 0);
        }}
      />
    );
  if (!params.has("variant") && params.get("checkout") !== "1")
    return (
      <History
        key={params.get("order")}
        initialId={params.get("order") ?? initialId}
      />
    );
  return (
    <Checkout
      key={params.toString()}
      onSuccess={(r) => {
        window.history.replaceState(null, "", "/don-hang");
        setReceipt(r);
      }}
    />
  );
}
function Checkout({ onSuccess }: { onSuccess: (r: Receipt) => void }) {
  const params = useSearchParams();
  const variantId = params.get("variant");
  const quantity = params.get("qty");
  const direct =
    variantId !== null
      ? { variantId: Number(variantId), quantity: Number(quantity) }
      : undefined;
  const [guest, setGuest] = useState(false);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [buyerEmail, setBuyerEmail] = useState("");
  const [voucher, setVoucher] = useState("");
  const [offers, setOffers] = useState<
    { code: string; shop_name: string; percent: number }[]
  >([]);
  const [quote, setQuote] = useState<{
    groups: {
      shopId: number;
      name: string;
      amount: number;
      options: { id: string; provider: string; method: string }[];
    }[];
    buyerEmail: string;
    lines: {
      variantId: number;
      productName: string;
      color: string;
      size: string;
      quantity: number;
      price: number;
    }[];
    subtotal: number;
    total: number;
    discount: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const direct =
      variantId !== null
        ? { variantId: Number(variantId), quantity: Number(quantity) }
        : undefined;
    fetch("/api/orders?preview=1", {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ direct }),
    })
      .then(async (r) => {
        const data = await r.json();
        if (controller.signal.aborted) return;
        if (r.status === 401) setGuest(true);
        else if (r.ok) {
          setQuote(data);
          setBuyerEmail(data.buyerEmail);
          setOffers(data.vouchers ?? []);
        } else setMessage(data.error);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setMessage("Không tải được tổng đơn hàng.");
      });
    return () => controller.abort();
  }, [variantId, quantity]);

  const hasQr = quote?.groups.some((g) =>
    g.options.some((a) => a.id === choices[g.shopId]),
  );
  async function checkout(preview = false, selectedCode = voucher) {
    setMessage("");
    setBusy(true);
    try {
      const response = await fetch(
        preview ? "/api/orders?preview=1" : "/api/orders",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            choices,
            buyerEmail: hasQr ? buyerEmail : undefined,
            direct,
            recipientName,
            recipientPhone,
            shippingAddress,
            voucher: selectedCode,
          }),
        },
      );
      const data = await response.json();
      if (!response.ok) {
        if (preview || response.status === 409) setQuote(null);
        setMessage(data.error);
        return;
      }
      if (preview) {
        setQuote(data);
        setOffers(data.vouchers ?? []);
        return;
      }
      if (!direct) window.dispatchEvent(new Event("cart-change"));
      onSuccess(data);
    } catch {
      setMessage(
        "Không nhận được phản hồi. Kiểm tra đơn hàng trước khi thử lại.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (guest)
    return (
      <main className="wrap py-12">
        <Link className="text-blue-700 underline" href="/dang-nhap">
          Đăng nhập để đặt hàng
        </Link>
      </main>
    );
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Đơn hàng</h1>
      <section className="mt-5 grid gap-3 rounded-xl border p-4">
        <h2 className="font-semibold">
          {direct ? "Mua ngay" : "Thông tin giao hàng"}
        </h2>
        {quote?.lines.map((i) => (
          <p key={i.variantId}>
            {i.productName} · {i.color} / {i.size} · {i.quantity} ×{" "}
            {i.price.toLocaleString("vi-VN")} ₫
          </p>
        ))}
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
        {offers.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {offers.map((v) => (
              <button
                key={v.code}
                type="button"
                disabled={busy}
                aria-pressed={voucher === v.code}
                className="rounded-lg border border-dashed border-blue-300 px-3 py-2 text-sm text-blue-800 aria-pressed:bg-blue-100"
                onClick={() => {
                  const code = voucher === v.code ? "" : v.code;
                  setVoucher(code);
                  void checkout(true, code);
                }}
              >
                {v.shop_name} · {v.code} −{v.percent}%
              </button>
            ))}
          </div>
        )}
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
        {quote && (
          <fieldset className="grid gap-3 border-t pt-3" disabled={busy}>
            <legend className="font-semibold">Phương thức thanh toán</legend>
            {quote.groups.map((g) => (
              <label key={g.shopId} className="grid gap-2">
                {g.name} · {g.amount.toLocaleString("vi-VN")} ₫
                <select
                  className="rounded-lg border p-3"
                  value={choices[g.shopId] ?? "cod"}
                  onChange={(e) =>
                    setChoices({ ...choices, [g.shopId]: e.target.value })
                  }
                >
                  <option value="cod">Thanh toán khi nhận hàng (COD)</option>
                  {g.options.map((a) => (
                    <option key={a.id} value={a.id}>
                      QR {a.provider}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {hasQr && (
              <>
                <p className="text-sm">
                  Mã QR của từng shop hiện sau khi đặt hàng. Sau khi chuyển
                  tiền, chọn “Tôi đã chuyển tiền” để shop kiểm tra.
                </p>
                <label className="grid gap-2">
                  Email nhận xác nhận thanh toán
                  <input
                    type="email"
                    required
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    className="rounded-lg border p-3"
                  />
                </label>
              </>
            )}
          </fieldset>
        )}
        <button
          disabled={busy || !quote || Boolean(hasQr && !buyerEmail.trim())}
          onClick={() => checkout()}
          className="rounded-lg bg-black px-4 py-3 text-white disabled:opacity-50"
        >
          {busy
            ? "Đang xử lý…"
            : hasQr
              ? "Đặt hàng và xem mã QR"
              : "Đặt hàng COD"}
        </button>
      </section>
      {message && (
        <p role="status" className="mt-4">
          {message}
        </p>
      )}
      <Link href="/don-hang" className="mt-5 inline-block text-blue-700">
        Xem đơn hàng của tôi →
      </Link>
    </main>
  );
}
