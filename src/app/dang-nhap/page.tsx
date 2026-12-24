"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

import { getSession, signIn } from "next-auth/react";
import { FormEvent, useState } from "react";

export default function LoginPage() {
  return (
    <Suspense fallback={<p>Đang tải…</p>}>
      <AccountForm />
    </Suspense>
  );
}
function AccountForm() {
  const params = useSearchParams();
  const shop = params.get("shop") || "";
  const variant = params.get("variant") || "";
  const qty = params.get("qty") || "1";
  const checkout =
    /^[1-9]\d{0,17}$/.test(variant) && /^[1-9]\d{0,2}$/.test(qty)
      ? "&variant=" + variant + "&qty=" + qty
      : "";
  const suffix = shop ? "?shop=" + encodeURIComponent(shop) + checkout : "";
  function finishLogin() {
    window.location.replace(
      shop && /^[a-z0-9-]{1,180}$/.test(shop)
        ? checkout
          ? "/don-hang?" + checkout.slice(1)
          : "/shop/" + shop
        : "/",
    );
  }
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function passwordLogin(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const result = await signIn("password", {
      identifier,
      password,
      ...(shop ? { shop } : {}),
      redirect: false,
    });
    if (result?.ok && !result.error && (await getSession())?.user?.id) {
      finishLogin();
      return;
    }
    setMessage("Đăng nhập thất bại.");
    setBusy(false);
  }

  async function sendOtp() {
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/auth/otp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, purpose: "login" }),
    });
    const data = await response.json();
    setMessage(
      response.ok
        ? "Đã gửi OTP. Khi phát triển, mã được in ở terminal."
        : data.error,
    );
    setBusy(false);
  }

  async function otpLogin(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const result = await signIn("otp", { phone, code, redirect: false });
    if (result?.ok && !result.error && (await getSession())?.user?.id) {
      finishLogin();
      return;
    }
    setMessage("OTP không hợp lệ.");
    setBusy(false);
  }

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 py-10">
      <h1 className="mb-6 text-2xl font-bold">
        Đăng nhập {shop ? "· " + shop : "ShopSell"}
      </h1>
      {shop ? (
        <p className="mb-5">
          Dùng tài khoản khách đã đăng ký tại shop này.{" "}
          <Link className="text-blue-700" href="/dang-nhap">
            Đăng nhập dành cho chủ shop
          </Link>
        </p>
      ) : (
        <p className="mb-5">
          Khách mua hàng vui lòng{" "}
          <Link href="/" className="text-blue-700">
            chọn shop
          </Link>{" "}
          hoặc mở liên kết do shop gửi để đăng nhập.
        </p>
      )}
      {!shop && (
        <button
          type="button"
          onClick={() => signIn("google", { callbackUrl: "/" })}
          className="mb-6 w-full rounded-xl border px-4 py-3 font-semibold"
        >
          Tiếp tục với Google
        </button>
      )}

      <form
        onSubmit={passwordLogin}
        className="space-y-3 rounded-xl border p-4"
      >
        <h2 className="font-semibold">Tài khoản hoặc email</h2>
        <input
          className="w-full rounded-lg border px-3 py-2"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="Username hoặc email"
          required
        />
        <input
          className="w-full rounded-lg border px-3 py-2"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mật khẩu"
          required
        />
        <button
          disabled={busy}
          className="w-full rounded-lg bg-black px-4 py-2 text-white"
        >
          Đăng nhập
        </button>
      </form>

      {!shop && (
        <form
          onSubmit={otpLogin}
          className="mt-6 space-y-3 rounded-xl border p-4"
        >
          <h2 className="font-semibold">Đăng nhập bằng số điện thoại</h2>
          <input
            className="w-full rounded-lg border px-3 py-2"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+84..."
            required
          />
          <button
            type="button"
            disabled={busy}
            onClick={sendOtp}
            className="w-full rounded-lg border px-4 py-2"
          >
            Gửi OTP
          </button>
          <input
            className="w-full rounded-lg border px-3 py-2"
            inputMode="numeric"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Mã OTP"
            required
          />
          <button
            disabled={busy}
            className="w-full rounded-lg bg-black px-4 py-2 text-white"
          >
            Xác nhận OTP
          </button>
        </form>
      )}
      <Link href={"/dang-ky" + suffix} className="mt-5 block text-blue-700">
        {shop
          ? "Đăng ký tài khoản khách tại shop này"
          : "Đăng ký tài khoản mở shop"}
      </Link>
      {message && (
        <p role="status" className="mt-4 text-sm">
          {message}
        </p>
      )}
    </main>
  );
}
