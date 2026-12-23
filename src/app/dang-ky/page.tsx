"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

export default function RegisterPage() {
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
        username,
        email,
        password,
        fullName: fullName.trim() || undefined,
      }),
    });
    const data = await response.json();
    setMessage(response.ok ? "Tạo tài khoản thành công." : data.error);
  }

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 py-10">
      <h1 className="mb-6 text-2xl font-bold">Đăng ký</h1>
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
      <Link className="block mt-4 text-blue-700" href="/dang-nhap">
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
