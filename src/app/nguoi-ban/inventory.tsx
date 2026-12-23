"use client";
import { useEffect, useState } from "react";
type Item = {
  id: string;
  name: string;
  color: string;
  size: string;
  stock: number;
};
export function Inventory({ slug }: { slug: string }) {
  const url = "/api/seller/inventory?shop=" + encodeURIComponent(slug);
  const [items, set] = useState<Item[]>([]);
  const [msg, show] = useState("Đang tải…");
  const [q, search] = useState("");
  useEffect(() => {
    const c = new AbortController();
    fetch(url, { signal: c.signal })
      .then((r) => r.json())
      .then((d) => {
        if (c.signal.aborted) return;
        set(d.items || []);
        show(d.error || (!d.items.length ? "Kho trống." : ""));
      })
      .catch(() => {
        if (!c.signal.aborted) show("Không tải được kho.");
      });
    return () => c.abort();
  }, [url]);
  return (
    <section>
      <h2>Kho hàng · {slug}</h2>
      <input
        placeholder="Tìm sản phẩm"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      <p role="status">{msg}</p>
      {items
        .filter((i) => i.name.toLowerCase().includes(q.toLowerCase()))
        .map((i) => (
          <form
            key={i.id}
            onSubmit={async (e) => {
              e.preventDefault();
              const stock = Number(new FormData(e.currentTarget).get("stock"));
              try {
                const r = await fetch(url, {
                  method: "PATCH",
                  body: JSON.stringify({ id: i.id, previous: i.stock, stock }),
                });
                if (!r.ok) {
                  show((await r.json()).error);
                  return;
                }
                set((list) =>
                  list.map((t) => (t.id === i.id ? { ...i, stock } : t)),
                );
                show("Đã lưu " + i.name);
              } catch {
                show("Không lưu được.");
              }
            }}
          >
            <label>
              {i.name} · {i.color} / {i.size} · còn {i.stock}
              <input
                type="number"
                required
                min="0"
                name="stock"
                defaultValue={i.stock}
              />
            </label>
            <button>Lưu tồn kho</button>
          </form>
        ))}
    </section>
  );
}
export function Staff({ slug }: { slug: string }) {
  const [staff, set] = useState<{ email: string }[]>([]);
  const [msg, show] = useState("");
  const [version, bump] = useState(0);
  useEffect(() => {
    fetch("/api/seller/staff")
      .then((r) => r.json())
      .then((d) => set(d.staff || []))
      .catch(() => show("Chưa tải được nhân viên."));
  }, [version]);
  async function change(email: string, method: string) {
    try {
      const r = await fetch("/api/seller/staff", {
        method,
        body: JSON.stringify({ email }),
      });
      show((await r.json()).error || "Đã cập nhật quyền.");
      bump((n) => n + 1);
    } catch {
      show("Không cập nhật được.");
    }
  }
  return (
    <section>
      <h2>Nhân viên kho</h2>
      <p>
        Nhân viên dùng tài khoản đã xác minh email để xem và cập nhật tồn kho
        tại /shop/{slug}/admin.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void change(
            String(new FormData(e.currentTarget).get("email")),
            "POST",
          );
        }}
      >
        <input
          required
          type="email"
          name="email"
          placeholder="Email nhân viên"
        />
        <button>Cấp quyền kho</button>
      </form>
      <p role="status">{msg}</p>
      {staff.map((s) => (
        <article key={s.email}>
          {s.email}
          <button onClick={() => change(s.email, "DELETE")}>
            Thu hồi quyền
          </button>
        </article>
      ))}
    </section>
  );
}
