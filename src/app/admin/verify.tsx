"use client";
import { signIn } from "next-auth/react";
import { useState } from "react";

export default function AdminVerify({ message }: { message: string }) {
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function verify(code?: string) {
    setBusy(true);
    try {
      if (!code) {
        const r = await fetch("/api/admin/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        setNotice(
          r.ok ? "Đã gửi mã tới hộp thư quản trị." : (await r.json()).error,
        );
      } else {
        const r = await signIn("primary-admin", { code, redirect: false });
        if (r?.ok && !r.error) {
          window.location.reload();
          setNotice("Đã xác minh.");
        } else setNotice("Mã không đúng hoặc đã hết hạn.");
      }
    } catch {
      setNotice("Không kết nối được máy chủ.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="max-w-md mx-auto py-12 px-4">
      <form
        className="grid gap-4 bg-white rounded-xl border p-6"
        onSubmit={(e) => {
          e.preventDefault();
          void verify(String(new FormData(e.currentTarget).get("code")));
        }}
      >
        <h1 className="text-xl font-bold">Quản trị ShopSell</h1>
        <p className="text-sm text-slate-600">
          Nhập email quản trị để nhận mã duyệt shop. Mã có hiệu lực 10 phút.
        </p>
        <label className="grid gap-2">
          Email quản trị
          <input
            type="email"
            autoComplete="email"
            className="border rounded-lg p-3"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <button
          type="button"
          disabled={busy || !email.trim()}
          className="rounded-lg border p-2"
          onClick={() => verify()}
        >
          Gửi mã qua email
        </button>
        <input
          className="border rounded-lg p-3"
          name="code"
          inputMode="numeric"
          pattern="[0-9]{8}"
          autoComplete="one-time-code"
          placeholder="Mã gồm 8 chữ số"
          required
        />
        <button disabled={busy} className="rounded-lg bg-black p-3 text-white">
          Xác minh và vào quản trị
        </button>
        <p role="status">
          {notice || (message.includes("dữ liệu") ? message : "")}
        </p>
      </form>
    </main>
  );
}
