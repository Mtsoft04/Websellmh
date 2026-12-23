"use client";

import Notifications from "./notifications";
import Link from "next/link";
import { SessionProvider, signOut, useSession } from "next-auth/react";
import { useEffect, useState, type ReactNode } from "react";

function AccountLink({ children }: { children: ReactNode }) {
  const { data, status } = useSession();
  if (status === "loading") {
    return (
      <div className="login" aria-label="Đang kiểm tra phiên">
        {children}
      </div>
    );
  }
  if (!data?.user?.id) {
    return (
      <Link href="/dang-nhap" className="login">
        {children}Đăng nhập
      </Link>
    );
  }
  const name = data.user.name || data.user.email || "Tài khoản";
  return (
    <Link href="/ho-so" className="login" aria-label={`Hồ sơ của ${name}`}>
      {children}
      <strong className="max-w-[24vw] truncate md:max-w-36">{name}</strong>
    </Link>
  );
}

export function HeaderSession({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <Notifications />
      <CartLink>{children}</CartLink>
      <AccountLink>
        <svg
          aria-hidden="true"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M16 7a4 4 0 11-8 0 4 4 0 018 0M4 21a8 7 0 0116 0" />
        </svg>
      </AccountLink>
    </SessionProvider>
  );
}

function CartLink({ children }: { children: ReactNode }) {
  const { data } = useSession();
  return (
    <Link href="/gio-hang" aria-label="Giỏ hàng" className="relative">
      {children}
      {data?.user?.id && <CartCount key={data.user.id} />}
    </Link>
  );
}

function CartCount() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let controller: AbortController;
    function refresh() {
      controller?.abort();
      controller = new AbortController();
      fetch("/api/cart?count=1", {
        signal: controller.signal,
        cache: "no-store",
      })
        .then(async (r) => {
          if (r.ok) setCount((await r.json()).count);
          else if (r.status === 401) setCount(0);
        })
        .catch(() => {});
    }
    refresh();
    window.addEventListener("cart-change", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      controller.abort();
      window.removeEventListener("cart-change", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);
  if (!count) return null;
  return (
    <output
      className="absolute -top-3 -left-2 rounded-full bg-blue-700 px-1.5 text-xs leading-5 text-white ring-2 ring-white"
      aria-label="Số lượng trong giỏ"
    >
      {count || null}
    </output>
  );
}

export function Logout() {
  return (
    <button
      className="rounded-lg border px-4 py-2 text-blue-700"
      onClick={() => signOut({ redirectTo: "/" })}
    >
      Đăng xuất
    </button>
  );
}
