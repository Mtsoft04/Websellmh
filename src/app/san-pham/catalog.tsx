"use client";

import Activity from "./activity";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

type Product = {
  id: number;
  name: string;
  slug: string;
  image_url: string | null;
  min_price: string;
  max_price: string | null;
  variant_id: string;
  shop_name: string;
  shop_slug: string;
  rating: string | null;
  sold: string;
  stock: string;
};

export function SearchCatalog() {
  const params = useSearchParams();
  const label = params.get("category") || params.get("q") || "Hàng mới về";
  return (
    <>
      <header className="collectionTitle">
        <Link href="/">Trang chủ</Link> / <Link href="/san-pham">Sản phẩm</Link>
        <h1>{label}</h1>
      </header>
      <Catalog key={params.toString()} query={params.toString()} />
    </>
  );
}

export default function Catalog({
  preview = false,
  query = "",
  shop = "",
  similar = "",
}) {
  const [products, setProducts] = useState<Product[]>();
  const [categories, setCategories] = useState<string[]>([]);
  const [limit, setLimit] = useState(24);
  const [dense, setDense] = useState(false);
  const [sort, setSort] = useState("new");
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const params = new URLSearchParams(query);
  const path = shop ? "/shop/" + encodeURIComponent(shop) : "/san-pham";
  const filters = new URLSearchParams(params);
  if (similar) filters.set("similar", similar);
  if (shop) filters.set("shop", shop);
  const apiQuery = filters.toString();
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/products?" + apiQuery, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!controller.signal.aborted) {
          setProducts(data.products);
          setCategories(data.categories);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [apiQuery, retry]);

  const ordered = products?.slice();
  if (sort === "sold") ordered?.sort((a, b) => Number(b.sold) - Number(a.sold));
  if (sort === "low" || sort === "high")
    ordered?.sort(
      (a, b) =>
        (Number(a.min_price) - Number(b.min_price)) * (sort === "low" ? 1 : -1),
    );
  function categoryLink(name: string) {
    const next = new URLSearchParams(query);
    next.delete("categoryId");
    next.delete("q");
    if (name) next.set("category", name);
    else next.delete("category");
    return path + "?" + next;
  }
  return (
    <>
      {products?.length ? <Activity items={products} /> : null}
      {!preview && (
        <>
          <nav
            aria-label="Danh mục sản phẩm"
            className="mb-5 flex gap-2 overflow-auto pb-1"
          >
            {["", ...categories].map((name) => (
              <Link
                key={name}
                href={categoryLink(name)}
                className={
                  "shrink-0 rounded-full border px-5 py-2 text-sm font-semibold " +
                  ((params.get("category") || "") === name
                    ? "bg-blue-700 text-white hover:text-white!"
                    : "bg-white")
                }
              >
                {name || "Tất cả"}
              </Link>
            ))}
          </nav>
          <details
            className="filters"
            open={["size", "color", "minPrice", "maxPrice"].some((k) =>
              params.has(k),
            )}
          >
            <summary>Bộ lọc sản phẩm</summary>
            <form
              action={path}
              className="grid grid-cols-2 gap-3 rounded-2xl bg-white p-4 md:grid-cols-3"
            >
              {params.get("category") && (
                <input
                  type="hidden"
                  name="category"
                  value={params.get("category") ?? ""}
                />
              )}
              {(
                [
                  ["q", "Tìm tên sản phẩm", 100],
                  ["color", "Màu sắc", 50],
                  ["size", "Kích cỡ", 20],
                  ["minPrice", "Giá từ (₫)", 12],
                  ["maxPrice", "Giá đến (₫)", 12],
                ] as const
              ).map(([key, label, max]) => (
                <input
                  key={key}
                  name={key}
                  type={key.endsWith("Price") ? "number" : "text"}
                  min={key.endsWith("Price") ? 0 : undefined}
                  maxLength={max}
                  aria-label={label}
                  defaultValue={params.get(key) ?? ""}
                  placeholder={label}
                  className="rounded-xl bg-slate-50 border px-4 py-3 text-sm"
                />
              ))}
              <button className="rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white">
                Áp dụng
              </button>
            </form>
            <Link className="text-sm text-blue-700 underline" href={path}>
              Xóa bộ lọc
            </Link>
          </details>
          <div className="my-5 flex flex-wrap items-center justify-between gap-3">
            <strong>
              {products ? products.length + " sản phẩm" : "Kết quả"}
            </strong>
            <button
              className="ml-auto rounded-lg border bg-white px-3 py-2 text-sm"
              aria-pressed={dense}
              onClick={() => setDense(!dense)}
            >
              {dense ? "Ảnh lớn" : "Xem thu gọn"}
            </button>
            <select
              className="rounded-lg border bg-white px-3 py-2 text-sm"
              aria-label="Sắp xếp"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="new">Mới nhất</option>
              <option value="sold">Bán chạy</option>
              <option value="low">Giá thấp đến cao</option>
              <option value="high">Giá cao đến thấp</option>
            </select>
          </div>
        </>
      )}
      {error ? (
        <p role="alert">
          Chưa tải được sản phẩm.{" "}
          <button
            className="underline"
            onClick={() => {
              setError(false);
              setRetry(retry + 1);
            }}
          >
            Thử lại
          </button>
        </p>
      ) : !products ? (
        <p role="status">Đang tải sản phẩm…</p>
      ) : !products.length ? (
        <p className="rounded-xl bg-white p-6 text-center text-slate-600">
          {similar ? (
            "Chưa có sản phẩm tương tự."
          ) : query ? (
            <>
              Không tìm thấy sản phẩm phù hợp.{" "}
              <Link className="underline" href={path}>
                Bỏ bộ lọc
              </Link>
            </>
          ) : shop ? (
            "Shop chưa đăng sản phẩm nào."
          ) : (
            "Chưa có sản phẩm đang bán."
          )}
        </p>
      ) : (
        <div className={"fashionGrid " + (dense ? "compact" : "")}>
          {ordered?.slice(0, preview ? 8 : limit).map((p) => (
            <article
              className="group relative overflow-hidden rounded-2xl bg-white border transition-shadow hover:shadow-lg"
              key={p.id}
            >
              <div className="fashionPhoto relative aspect-square grid place-items-center bg-blue-50 text-slate-500">
                {p.image_url ? (
                  <Image
                    src={p.image_url}
                    alt=""
                    fill
                    unoptimized
                    className="bg-white object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  "Chưa có ảnh"
                )}
              </div>
              <div className="p-3 sm:p-4">
                {!shop && (
                  <Link
                    href={"/shop/" + p.shop_slug}
                    className="relative z-10 block w-fit max-w-full truncate text-xs text-slate-600"
                  >
                    {p.shop_name} ›
                  </Link>
                )}
                <h3 className="my-1 line-clamp-2 min-h-10 text-sm font-semibold wrap-anywhere">
                  <Link
                    className="after:absolute after:inset-0"
                    href={`/san-pham/${p.slug}?variant=${p.variant_id}`}
                  >
                    {p.name.replace(" · " + p.shop_name, "")}
                  </Link>
                </h3>
                <strong className="text-lg text-blue-700">
                  {Number(p.max_price) > Number(p.min_price) ? "Từ " : ""}
                  {Number(p.min_price).toLocaleString("vi-VN")} ₫
                </strong>
                <p className="mt-2 flex flex-wrap gap-2 text-xs text-slate-600">
                  {p.rating && <b className="text-amber-700">★ {p.rating}</b>}
                  <span>
                    {Number(p.stock) === 0
                      ? p.image_url?.startsWith("/fashion/")
                        ? "Chưa mở bán"
                        : "Hết hàng"
                      : Number(p.sold) > 0
                        ? "Đã bán " + p.sold
                        : "Còn hàng"}
                  </span>
                </p>
                {Number(p.sold) > 0 && (
                  <p className="mt-2 text-xs text-blue-700">
                    Khách **** đã mua hàng
                  </p>
                )}
              </div>
            </article>
          ))}
          {!preview && products.length > limit && (
            <button
              className="col-span-full mx-auto my-5 rounded-xl border bg-white px-6 py-3 font-semibold text-blue-700"
              onClick={() => setLimit((n) => n + 24)}
            >
              Xem thêm sản phẩm
            </button>
          )}
        </div>
      )}
    </>
  );
}
