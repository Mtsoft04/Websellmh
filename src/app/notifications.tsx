"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";

type Notice = {
  id: string;
  kind: string;
  managed: boolean;
  message: string;
  title: string;
  created_at: string;
  read_at: string | null;
  order_id: string;
};
export default function Notifications() {
  const { data } = useSession();
  return data?.user?.id ? <Bell key={data.user.id} /> : null;
}
function Bell() {
  const [items, setItems] = useState<Notice[]>([]);
  const [error, setError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    let loading = false;
    async function check() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const r = await fetch("/api/notifications", {
          signal: c.signal,
          cache: "no-store",
        });
        if (!r.ok) throw Error();
        const data = await r.json();
        if (c.signal.aborted) return;
        setItems((old) =>
          old[0]?.id === data.notices[0]?.id &&
          old.length === data.notices.length &&
          old.every((n, i) => n.read_at === data.notices[i].read_at)
            ? old
            : data.notices,
        );
        setError(false);
      } catch {
        if (!c.signal.aborted) setError(true);
      } finally {
        loading = false;
      }
    }
    void check();
    const timer = setInterval(check, 30000);
    document.addEventListener("visibilitychange", check);
    return () => {
      c.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [revision]);
  const newest = items[0]?.id;
  useEffect(() => {
    if (newest) window.dispatchEvent(new Event("payment-update"));
  }, [newest]);
  async function open(n: Notice) {
    dialog.current?.close();
    if (n.kind === "reported") window.dispatchEvent(new Event("seller-orders"));
    const r = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: n.id }),
    }).catch(() => null);
    if (r?.ok) refresh((v) => v + 1);
  }
  const count = items.filter((i) => !i.read_at).length;
  return (
    <>
      <button
        type="button"
        className="relative shrink-0 text-blue-700"
        aria-label={"Thông báo thanh toán, " + count + " chưa đọc"}
        onClick={() => {
          refresh((v) => v + 1);
          dialog.current?.showModal();
        }}
      >
        <svg
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M5 9a7 7 0 0114 0v5l2 3H3l2-3ZM9 20q3 4 6 0" />
        </svg>
        {count > 0 && (
          <b className="absolute -top-3 -right-2 rounded-full bg-red-600 px-1.5 text-xs text-white">
            {count}
          </b>
        )}
      </button>
      <dialog
        className="m-auto max-h-[80dvh] w-[92%] max-w-lg rounded-2xl bg-white p-5 text-slate-800 backdrop:bg-slate-950/40"
        ref={dialog}
        aria-label="Thông báo thanh toán"
      >
        <div className="flex justify-between items-center pb-3">
          <h2 className="text-lg font-bold">Thông báo thanh toán</h2>
          <button
            className="text-blue-700 p-2"
            onClick={() => dialog.current?.close()}
          >
            Đóng
          </button>
        </div>
        {error
          ? "Chưa tải được thông báo."
          : items.length === 0
            ? "Chưa có thông báo."
            : items.map((n) => (
                <Link
                  className={
                    "block! whitespace-normal! rounded-xl p-3 mb-2 " +
                    (!n.read_at ? "bg-blue-50" : "bg-slate-50")
                  }
                  key={n.id}
                  href={
                    n.kind === "reported"
                      ? n.managed
                        ? "/admin#orders"
                        : "/nguoi-ban#orders"
                      : "/don-hang?order=" + n.order_id
                  }
                  onClick={() => open(n)}
                >
                  <strong>{n.title}</strong>
                  <p className="font-normal my-2 wrap-anywhere">{n.message}</p>
                  <small>
                    {new Date(n.created_at).toLocaleString("vi-VN")}
                  </small>
                </Link>
              ))}
      </dialog>
    </>
  );
}
