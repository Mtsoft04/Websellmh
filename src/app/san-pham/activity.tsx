"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const intervalMs = 20_000;
const visibleMs = 6_200;
type Item = {
  sold: number;
  followers: number;
  slug: string;
  name: string;
  shop_name: string;
  shop_slug: string;
  image_url: string | null;
};
export default function Activity() {
  const path = usePathname();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    try {
      active = sessionStorage.getItem("hide-examples") !== "1";
    } catch {}
    const timer = setTimeout(() => setEnabled(active), 0);
    return () => clearTimeout(timer);
  }, []);
  function toggle() {
    try {
      if (enabled) sessionStorage.setItem("hide-examples", "1");
      else sessionStorage.removeItem("hide-examples");
    } catch {}
    setEnabled(!enabled);
  }
  const shopping =
    path === "/" ||
    path === "/san-pham" ||
    path.startsWith("/san-pham/") ||
    path.startsWith("/shop/");
  if (!shopping || enabled === null) return null;
  return (
    <>
      <button
        type="button"
        className="text-blue-700 underline underline-offset-4"
        onClick={toggle}
      >
        {enabled ? "Tắt" : "Bật"} thông báo mua sắm
      </button>
      {enabled ? (
        <Feed />
      ) : (
        <button
          type="button"
          onClick={toggle}
          className="fixed bottom-4 left-4 z-30 rounded-full border bg-white px-3 py-2 text-xs shadow-md"
        >
          Bật lại thông báo
        </button>
      )}
    </>
  );
}
function Feed() {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const res = await fetch("/api/activity", { signal: controller.signal });
        if (!res.ok) throw Error();
        const data = await res.json();
        if (controller.signal.aborted) return;
        setItems(data.items);
        retry = setTimeout(load, 120000);
      } catch {
        if (!controller.signal.aborted) retry = setTimeout(load, intervalMs);
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(retry);
    };
  }, []);
  return items.length ? <Rotation items={items} /> : null;
}
function Rotation({ items }: { items: Item[] }) {
  const [i, next] = useState(-1);
  const [hidden, hide] = useState(-1);
  const [paused, pause] = useState(false);
  useEffect(() => {
    const timer = setTimeout(
      () => next((n) => n + 1),
      i < 0 ? 1800 : intervalMs,
    );
    return () => clearTimeout(timer);
  }, [i]);
  useEffect(() => {
    if (paused || i < 0) return;
    const dismiss = setTimeout(() => hide(i), visibleMs);
    return () => clearTimeout(dismiss);
  }, [i, paused]);
  if (i < 0 || hidden === i) return null;
  const item = items[i % items.length];
  const product = item.name.replace(" · " + item.shop_name, "");
  const kind = i % 3;
  return (
    <aside
      className="activity"
      aria-label="Thông báo mua sắm"
      onMouseEnter={() => pause(true)}
      onMouseLeave={() => pause(false)}
      onFocus={() => pause(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) pause(false);
      }}
    >
      <Link
        onClick={() => {
          hide(i);
          pause(false);
        }}
        prefetch={false}
        href={kind === 1 ? "/shop/" + item.shop_slug : "/san-pham/" + item.slug}
      >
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
          <small>
            {kind === 1
              ? "Theo dõi shop"
              : kind === 0 && item.sold
                ? "Đã bán " + item.sold + " sản phẩm"
                : "Gợi ý mua sắm"}
          </small>
          <p>
            {kind === 1 ? (
              <>
                <strong>{item.shop_name}</strong>
                {item.followers
                  ? " có " + item.followers + " người theo dõi."
                  : ". Theo dõi để xem các mẫu mới."}
              </>
            ) : (
              <>
                {kind === 2 ? "Thêm vào giỏ hàng" : "Khám phá"}{" "}
                <strong>{product}</strong> của {item.shop_name}.
              </>
            )}
          </p>
        </div>
      </Link>
      <button
        type="button"
        aria-label="Đóng thông báo này"
        onClick={() => {
          hide(i);
          pause(false);
        }}
      >
        ×
      </button>
    </aside>
  );
}
