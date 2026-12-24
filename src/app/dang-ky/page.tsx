"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { FormEvent, useState } from "react";

export default function RegisterPage() {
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
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [message, setMessage] = useState("");

  async function register(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shop: shop || undefined,
        username,
        email,
        password,
        fullName: fullName.trim() || undefined,
      }),
    });
    const data = await response.json();
    if (response.ok) window.location.replace("/dang-nhap" + suffix);
    else setMessage(data.error);
  }

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 py-10">
      <h1 className="mb-6 text-2xl font-bold">
        {shop ? "Đăng ký khách hàng · " + shop : "Đăng ký tài khoản mở shop"}
      </h1>
      <p className="mb-4">
        {shop
          ? "Tài khoản chỉ dùng tại shop này. Bạn có thể dùng lại email đã đăng ký tại shop khác."
          : "Sau khi đăng nhập, chọn Đăng ký mở shop. Nếu bạn muốn mua hàng, hãy đăng ký từ liên kết của shop."}
      </p>
      <form onSubmit={register} className="space-y-3 rounded-xl border p-4">
        <input
          className="w-full rounded-lg border px-3 py-2"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Họ và tên"
        />
        <input
          className="w-full rounded-lg border px-3 py-2"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Tên đăng nhập"
          required
        />
        <input
          className="w-full rounded-lg border px-3 py-2"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          required
        />
        <input
          className="w-full rounded-lg border px-3 py-2"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mật khẩu (tối thiểu 8 ký tự)"
          required
        />
        <button className="w-full rounded-lg bg-black px-4 py-2 text-white">
          Tạo tài khoản
        </button>
      </form>
      <Link className="block mt-4 text-blue-700" href={"/dang-nhap" + suffix}>
        Đăng nhập
      </Link>
      {message && (
        <p role="status" className="mt-4 text-sm">
          {message}
        </p>
      )}
    </main>
  );
}
