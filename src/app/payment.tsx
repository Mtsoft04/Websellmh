"use client";
import { useState } from "react";
import Image from "next/image";

export type Payment = {
  id: string;
  amount: number;
  method: string;
  status: string;
  reported: boolean;
  note: string | null;
  accountId: string;
  provider: string;
  number: string;
  holder: string;
  reference: string;
};
export function PaymentPanel({
  payment: p,
  seller = false,
  refresh,
}: {
  payment: Payment;
  seller?: boolean;
  refresh: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");
  const [checking, setChecking] = useState(false);
  const amount = Number(p.amount).toLocaleString("vi-VN") + " ₫";
  async function act(action: "confirm" | "report" | "check") {
    if (
      action === "confirm" &&
      !confirm(
        "Bạn đã kiểm tra tài khoản và thực sự nhận đủ " +
          amount +
          " cho " +
          p.reference +
          "?",
      )
    )
      return;
    if (
      action === "report" &&
      !confirm(
        "Bạn đã chuyển " +
          amount +
          " tới " +
          p.holder +
          " với nội dung " +
          p.reference +
          "?",
      )
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/payments/" + p.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error);
        return;
      }
      setChecking(false);
      setNote("");
      setMessage(
        data.sent
          ? "Đã gửi thông báo trong ứng dụng và qua email."
          : "Đã lưu thông báo trong ứng dụng. Email chưa gửi được.",
      );
    } catch {
      setMessage(
        "Chưa nhận được phản hồi. Kiểm tra lại trạng thái trước khi thao tác tiếp.",
      );
    } finally {
      setBusy(false);
      refresh();
    }
  }
  if (p.status === "cancelled") return null;
  if (p.method === "cod")
    return <p className="mt-3 font-semibold">Khi nhận hàng (COD) · {amount}</p>;
  const button =
    "rounded-xl bg-blue-700 px-4 py-3 text-white font-semibold disabled:opacity-50";
  return (
    <div className="mt-4 space-y-3 rounded-xl border border-blue-100 bg-white p-4 text-sm wrap-anywhere">
      <strong className="text-lg text-blue-700">
        {p.provider} · {amount}
      </strong>
      {p.status === "paid" ? (
        <p role="status" className="font-semibold text-green-700">
          {seller
            ? "Đã xác nhận nhận đủ tiền. Hãy chuẩn bị gửi hàng."
            : "Shop đã xác nhận thanh toán thành công. Đơn hàng của bạn sẽ được chuẩn bị và gửi đi."}
        </p>
      ) : (
        <>
          <p>
            {p.holder} · {p.number}
          </p>
          <p>
            Nội dung chuyển tiền <strong>{p.reference}</strong>
          </p>
          {p.note && (
            <p className="text-amber-800">
              Cần đối chiếu · {p.note}. Nếu đã bị trừ tiền, không chuyển lại.
            </p>
          )}
          {seller ? (
            p.reported ? (
              <>
                <p>
                  Khách báo đã chuyển tiền. Hãy kiểm tra giao dịch trong tài
                  khoản nhận trước khi xác nhận.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    className={button}
                    disabled={busy}
                    onClick={() => act("confirm")}
                  >
                    Xác nhận đã nhận đủ tiền và nhận đơn
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => setChecking(!checking)}
                  >
                    Chưa nhận được
                  </button>
                </div>
                {checking && (
                  <div className="grid gap-3">
                    <label>
                      Lý do cần kiểm tra
                      <input
                        value={note}
                        maxLength={250}
                        onChange={(e) => setNote(e.target.value)}
                      />
                    </label>
                    <button
                      disabled={busy || note.trim().length < 3}
                      onClick={() => act("check")}
                    >
                      Gửi yêu cầu kiểm tra
                    </button>
                  </div>
                )}
              </>
            ) : (
              <p>Đang chờ khách báo chuyển tiền. Chưa gửi hàng.</p>
            )
          ) : p.reported ? (
            <p className="font-semibold text-blue-700">
              Đã báo chuyển tiền. Chờ shop đối chiếu, không chuyển thêm.
            </p>
          ) : (
            <>
              <Image
                unoptimized
                src={"/api/qr/" + p.accountId}
                width={252}
                height={252}
                alt={"Mã nhận tiền " + p.provider}
                className="mx-auto max-h-72 w-auto max-w-full object-contain"
              />
              <p>
                Quét hoặc lưu mã để mở trong ứng dụng thanh toán. Kiểm tra người
                nhận, nhập đúng số tiền và nội dung phía trên.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <a
                  href={"/api/qr/" + p.accountId}
                  download={p.reference + ".png"}
                  className="text-blue-700 underline"
                >
                  Lưu mã QR
                </a>
                <button
                  className={button}
                  disabled={busy}
                  onClick={() => act("report")}
                >
                  {p.note ? "Báo lại sau khi kiểm tra" : "Tôi đã chuyển tiền"}
                </button>
              </div>
            </>
          )}
        </>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
