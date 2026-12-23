"use client";

import Link from "next/link";
import { SessionProvider, signOut, useSession } from "next-auth/react";
import type { ReactNode } from "react";

function AccountLink({ children }: { children: ReactNode }) {
  const { data, status } = useSession();
  if (status === "loading") {
    return <div className="login" aria-label="Đang kiểm tra phiên">{children}</div>;
  }
  if (!data?.user?.id) {
    return <Link href="/dang-nhap" className="login">{children}Đăng nhập</Link>;
  }
  const name = data.user.name || data.user.email || "Tài khoản";
  return (
    <Link href="/ho-so" className="login" aria-label={`Hồ sơ của ${name}`}>
      {children}
      <strong className="max-w-[24vw] truncate md:max-w-36">{name}</strong>
    </Link>
  );
}

export default function Account({ children }: { children: ReactNode }) {
  return <SessionProvider><AccountLink>{children}</AccountLink></SessionProvider>;
}

export function Logout() {
  return (
    <button className="rounded-lg border px-4 py-2 text-blue-700"
      onClick={() => signOut({ redirectTo: "/" })}>
      Đăng xuất
    </button>
  );
}
