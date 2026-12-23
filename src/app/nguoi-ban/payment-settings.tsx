"use client";
import { useState, useEffect, type FormEvent } from "react";
import Image from "next/image";

type Account = {
  id: string;
  method: string;
  provider: string;
  account_number: string;
  holder: string;
};
export default function PaymentSettings() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [method, setMethod] = useState("bank_transfer");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState("");
  const [version, setVersion] = useState(0);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/seller/payment-accounts", { signal: c.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        setAccounts((await r.json()).accounts);
      })
      .catch(() => {
        if (!c.signal.aborted) setNotice("Chưa tải được tài khoản.");
      });
    return () => c.abort();
  }, [version]);
  async function change(form?: FormEvent<HTMLFormElement>, remove?: string) {
    form?.preventDefault();
    const element = form?.currentTarget;
    if (remove && !confirm("Tắt phương thức này cho các đơn mới?")) return;
    if (
      element &&
      accounts.some((a) => a.method === method) &&
      !confirm("Thay tài khoản và mã QR cho các đơn mới?")
    )
      return;
    setBusy(true);
    setNotice("");
    try {
      const r = await fetch(
        "/api/seller/payment-accounts",
        element
          ? { method: "POST", body: new FormData(element) }
          : {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ method: remove }),
            },
      );
      const data = await r.json();
      if (!r.ok) {
        setNotice(data.error);
        return;
      }
      element?.reset();
      setPreview("");
      setVersion((n) => n + 1);
      setNotice(
        remove
          ? "Đã tắt phương thức cho đơn mới."
          : "Đã lưu tài khoản nhận tiền.",
      );
    } catch {
      setNotice("Không cập nhật được phương thức.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section>
        <h2>Tài khoản nhận tiền</h2>
        <p>
          Shop luôn hỗ trợ COD. Thêm mã QR ngân hàng hoặc MoMo để khách chuyển
          tiền trực tiếp. Thay đổi chỉ áp dụng cho đơn mới.
        </p>
        {accounts.map((a) => (
          <article key={a.id}>
            <Image
              src={"/api/qr/" + a.id}
              unoptimized
              alt={"QR " + a.provider}
              width={112}
              height={112}
              className="object-contain"
            />
            <div>
              <strong>
                {a.provider} · {a.account_number}
              </strong>
              <p>{a.holder}</p>
            </div>
            <button disabled={busy} onClick={() => change(undefined, a.method)}>
              Tắt phương thức
            </button>
          </article>
        ))}
      </section>
      <form onSubmit={change}>
        <h2>Thêm hoặc thay đổi mã QR</h2>
        <label>
          Phương thức
          <select
            name="method"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          >
            <option value="bank_transfer">Chuyển khoản ngân hàng</option>
            <option value="momo">Ví MoMo</option>
          </select>
        </label>
        {method === "bank_transfer" ? (
          <label>
            Ngân hàng
            <input required name="provider" minLength={2} maxLength={80} />
          </label>
        ) : (
          <input type="hidden" name="provider" value="MoMo" />
        )}
        <label>
          {method === "momo" ? "Số điện thoại MoMo" : "Số tài khoản"}
          <input
            name="number"
            required
            pattern={method === "momo" ? "0[0-9]{9}" : "[a-zA-Z0-9]{5,34}"}
          />
        </label>
        <label>
          Tên người nhận
          <input name="holder" required minLength={2} maxLength={120} />
        </label>
        <label>
          Ảnh mã QR nhận tiền (PNG, JPG hoặc WebP, tối đa 3 MB)
          <input
            name="qr"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            required
            onChange={(e) => {
              const f = e.target.files?.[0];
              setPreview(f ? URL.createObjectURL(f) : "");
            }}
          />
        </label>
        {preview && (
          <Image
            src={preview}
            alt="Xem trước mã QR"
            width={220}
            height={220}
            unoptimized
          />
        )}
        <p>
          Dùng mã nhận tiền không cố định số tiền. Quét thử và kiểm tra đúng tài
          khoản trước khi lưu. ShopSell không tự kiểm tra người nhận trong ảnh.
        </p>
        <button disabled={busy}>Lưu tài khoản</button>
        {notice && <p role="status">{notice}</p>}
      </form>
    </>
  );
}
