"use client";
import { useState } from "react";
export default function Invite() {
  const [message, set] = useState("");
  const [busy, lock] = useState(false);
  return (
    <details className="mb-4 rounded-xl border bg-white p-4">
      <summary className="cursor-pointer font-bold text-blue-700">
        + Tạo chi nhánh
      </summary>
      <form
        className="mt-4 grid gap-3 md:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          lock(true);
          try {
            const r = await fetch("/api/admin/branches", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(Object.fromEntries(new FormData(form))),
            });
            const d = await r.json();
            set(
              d.error ||
                (d.sent
                  ? "Đã gửi email. Chi nhánh sẽ hoạt động khi chủ shop kích hoạt trong 48 giờ."
                  : "Email chưa gửi được. Gửi lại cùng đường dẫn để thay lời mời."),
            );
            if (d.sent) form.reset();
          } catch {
            set("Không gửi được lời mời.");
          } finally {
            lock(false);
          }
        }}
      >
        <input
          className="rounded-lg border p-3"
          required
          name="name"
          placeholder="Tên chi nhánh"
          minLength={2}
        />
        <input
          className="rounded-lg border p-3"
          required
          type="email"
          name="email"
          placeholder="Email chủ chi nhánh"
        />
        <input
          className="rounded-lg border p-3"
          required
          name="slug"
          placeholder="Đường dẫn, ví dụ may-studio"
          minLength={2}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
        />
        <button
          disabled={busy}
          className="rounded-lg bg-blue-700 p-3 text-white"
        >
          Gửi lời mời kích hoạt
        </button>
      </form>
      <p role="status">{message}</p>
    </details>
  );
}
