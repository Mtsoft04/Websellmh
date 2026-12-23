"use client";
import { useEffect, useState } from "react";
import Categories, { type Category } from "../admin/categories";
export const defaults = {
  accent: "#105acb",
  background: "#f6f9ff",
  wallpaper: "",
  banner: "",
  favicon: "",
  lookbook: "",
  menu: "",
  phone: "",
  facebook: "",
  zalo: "",
  slogan: "",
  footer: "",
  policy: "",
  greeting: "",
};
const labels = {
  accent: "Màu thương hiệu",
  background: "Màu nền",
  wallpaper: "Ảnh nền (https://…)",
  banner: "Banner · mỗi dòng một URL ảnh HTTPS, tối đa 5 ảnh",
  favicon: "Biểu tượng tab (HTTPS, mặc định dùng logo)",
  lookbook: "Lookbook · mỗi dòng một URL ảnh HTTPS, tối đa 6 ảnh",
  menu: "Menu danh mục · nhập tên danh mục, cách nhau bằng dấu phẩy",
  phone: "Điện thoại",
  facebook: "Tên trang Facebook (ví dụ mtsoft25)",
  zalo: "Số Zalo",
  slogan: "Khẩu hiệu",
  footer: "Chân trang",
  policy: "Giao hàng và đổi trả",
  greeting: "Lời chào chatbot",
};
export type Theme = typeof defaults;
export function Design({
  value,
  saved,
}: {
  value: Theme;
  saved: (v: Theme) => void;
}) {
  const [msg, set] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(e.currentTarget));
        try {
          const r = await fetch("/api/seller/branch", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          if (r.ok) saved(body as Theme);
          set(r.ok ? "Đã cập nhật website." : (await r.json()).error);
        } catch {
          set("Không lưu được.");
        }
      }}
    >
      <h2>Giao diện và liên hệ</h2>
      <p>Đổi logo và ảnh bìa trong Hồ sơ shop.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {(Object.keys(defaults) as (keyof Theme)[]).map((k) => (
          <label key={k}>
            {labels[k]}
            {[
              "policy",
              "footer",
              "greeting",
              "banner",
              "lookbook",
              "menu",
            ].includes(k) ? (
              <textarea name={k} defaultValue={value[k]} />
            ) : (
              <input
                name={k}
                type={
                  ["accent", "background"].includes(k)
                    ? "color"
                    : ["wallpaper", "favicon"].includes(k)
                      ? "url"
                      : "text"
                }
                style={{ height: 48 }}
                defaultValue={value[k]}
              />
            )}
          </label>
        ))}
      </div>
      <button>Lưu giao diện</button>
      <p role="status">{msg}</p>
    </form>
  );
}
export function BranchCategories({ reload }: { reload: () => void }) {
  const [items, set] = useState<Category[]>([]);
  const [failed, fail] = useState(false);
  useEffect(() => {
    fetch("/api/seller/categories")
      .then(async (r) => {
        if (!r.ok) throw Error();
        set((await r.json()).categories);
      })
      .catch(() => fail(true));
  }, []);
  return failed ? (
    <p>Không tải được danh mục.</p>
  ) : (
    <Categories
      branch
      items={items}
      update={(list) => {
        set(list);
        reload();
      }}
    />
  );
}
type Stats = {
  summary: {
    orders: number;
    pending: number;
    customers: number;
    revenue: string;
  };
  customers: {
    recipient_name: string;
    recipient_phone: string;
    orders: number;
  }[];
};
export function Overview({ clients }: { clients: boolean }) {
  const [data, set] = useState<Stats>();
  const [error, fail] = useState(false);
  useEffect(() => {
    fetch("/api/seller/branch")
      .then(async (r) => {
        if (!r.ok) throw Error();
        set(await r.json());
      })
      .catch(() => fail(true));
  }, []);
  if (!data) return <p>{error ? "Không tải được báo cáo." : "Đang tải…"}</p>;
  const s = data.summary;
  return clients ? (
    <section>
      <h2>Khách hàng theo thông tin nhận hàng</h2>
      {!data.customers.length && "Chưa có khách hàng."}
      {data.customers.map((c, i) => (
        <article key={i}>
          <strong>{c.recipient_name}</strong>
          <a href={"tel:" + c.recipient_phone}>{c.recipient_phone}</a>
          {c.orders} đơn
        </article>
      ))}
    </section>
  ) : (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {[
        [
          "Doanh thu hoàn tất",
          Number(s.revenue).toLocaleString("vi-VN") + " ₫",
        ],
        ["Đơn hàng", s.orders],
        ["Chờ xác nhận", s.pending],
        ["Khách đã mua", s.customers],
      ].map(([k, v]) => (
        <section key={k}>
          <span>{k}</span>
          <strong className="text-xl text-blue-700">{v}</strong>
        </section>
      ))}
    </div>
  );
}
