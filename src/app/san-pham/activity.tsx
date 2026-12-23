"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

const intervalMs = 20_000;
const visibleMs = 6_200;
const names = [
  "Mai Anh",
  "Minh Khang",
  "Hà My",
  "An Nhiên",
  "Quang Huy",
  "Thanh Vy",
  "Gia Bảo",
  "Ngọc Hân",
];
type Item = {
  slug: string;
  name: string;
  shop_name: string;
  image_url: string | null;
};
export default function Activity({ items }: { items: Item[] }) {
  const [step, setStep] = useState(-1);
  const [paused, pause] = useState(false);
  const [closed, close] = useState(false);
  useEffect(() => {
    if (closed || paused) return;
    try {
      if (sessionStorage.getItem("hide-examples")) return;
    } catch {}
    const timer = setTimeout(
      () => setStep((s) => s + 1),
      step < 0
        ? intervalMs
        : step % 2 === 0
          ? visibleMs
          : intervalMs - visibleMs,
    );
    return () => clearTimeout(timer);
  }, [step, closed, paused]);
  if (step < 0 || step % 2 || closed || !items.length) return null;
  const i = step / 2;
  const item = items[i % items.length];
  const product = item.name.replace(" · " + item.shop_name, "");
  return (
    <aside
      className="activity"
      aria-label="Minh họa hoạt động mua sắm"
      onMouseEnter={() => pause(true)}
      onMouseLeave={() => pause(false)}
      onFocus={() => pause(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) pause(false);
      }}
    >
      <Link href={"/san-pham/" + item.slug}>
        {item.image_url && (
          <Image
            src={item.image_url}
            alt=""
            width={64}
            height={76}
            unoptimized
          />
        )}
        <div>
          <small>Minh họa · {i % 2 ? "Mua hàng" : "Giỏ hàng"}</small>
          <p>
            <strong>{names[i % names.length]}</strong>{" "}
            {i % 2 ? "đã mua" : "đã thêm"} <b>{product}</b> của {item.shop_name}
            {i % 2 ? "" : " vào giỏ hàng"}.
          </p>
        </div>
      </Link>
      <button
        type="button"
        aria-label="Tắt thông báo minh họa trong phiên này"
        onClick={() => {
          close(true);
          try {
            sessionStorage.setItem("hide-examples", "1");
          } catch {}
        }}
      >
        ×
      </button>
    </aside>
  );
}
