"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
type Item = {
  id: number;
  name: string;
  price: number;
  shop: string;
  category: string;
  image: string;
  buyer: string;
};
export default function Demo() {
  const [items, setItems] = useState<Item[]>();
  const [shop, setShop] = useState("");
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState(20);
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/demo", { signal: c.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        setItems(await r.json());
      })
      .catch(() => {
        if (!c.signal.aborted) setItems([]);
      });
    return () => c.abort();
  }, []);
  const visible = items?.filter(
    (i) => (!shop || shop === i.shop) && (!category || category === i.category),
  );
  return (
    <main className="wrap py-8">
      <Link className="text-blue-700" href="/">
        ← Về ShopSell
      </Link>
      <h1 className="mt-6 text-3xl font-bold">Gian hàng mẫu</h1>
      <p className="my-4 rounded-xl bg-blue-50 p-4 text-blue-900">
        Các shop, sản phẩm và lượt mua dưới đây đều là dữ liệu mô phỏng. Khu vực
        này không nhận đơn hàng.
      </p>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        {(["shop", "category"] as const).map((k) => (
          <select
            className="rounded-xl border bg-white p-3"
            key={k}
            aria-label={k === "shop" ? "Shop" : "Danh mục"}
            value={k === "shop" ? shop : category}
            onChange={(e) => {
              (k === "shop" ? setShop : setCategory)(e.target.value);
              setLimit(20);
            }}
          >
            <option value="">
              {k === "shop" ? "Tất cả shop" : "Tất cả danh mục"}
            </option>
            {Array.from(new Set(items?.map((i) => i[k])))
              .sort()
              .map((n) => (
                <option key={n}>{n}</option>
              ))}
          </select>
        ))}
        {!items
          ? "Đang tải…"
          : items.length
            ? visible?.length + " sản phẩm"
            : "Chưa tải được dữ liệu mẫu."}
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {visible?.slice(0, limit).map((i) => (
          <article
            className="overflow-hidden rounded-2xl border bg-white"
            key={i.id}
          >
            <Image
              alt={i.category}
              width={420}
              height={420}
              unoptimized
              className="aspect-square w-full object-cover"
              src={"/" + i.image + ".webp"}
            />
            <div className="p-3">
              <button
                className="text-sm text-blue-700"
                onClick={() => {
                  setShop(i.shop);
                  setLimit(20);
                  window.scrollTo(0, 0);
                }}
              >
                {i.shop} ›
              </button>
              <h2 className="my-2 font-semibold">{i.name}</h2>
              <strong className="text-blue-700">
                {i.price.toLocaleString("vi-VN")} ₫
              </strong>
              <p className="mt-2 text-xs text-slate-600">
                {i.buyer} đã mua hàng · Mô phỏng
              </p>
            </div>
          </article>
        ))}
      </div>
      {visible && visible.length > limit && (
        <button
          className="mx-auto mt-6 block rounded-xl bg-blue-700 px-6 py-3 text-white"
          onClick={() => setLimit(limit + 20)}
        >
          Xem thêm
        </button>
      )}
    </main>
  );
}
