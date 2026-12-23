"use client";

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
};

export function SearchCatalog() {
  const params = useSearchParams();
  return <Catalog key={params.toString()} query={params.toString()} />;
}

export default function Catalog({ preview = false, query = "" }) {
  const [products, setProducts] = useState<Product[]>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const params = new URLSearchParams(query);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/products?" + query, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!controller.signal.aborted) setProducts(data.products);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [query, retry]);

  return (
    <>
      {params.get("category") && (
        <p className="mb-4">
          {params.get("category")} ·{" "}
          <Link className="text-blue-700" href="/san-pham">
            Tất cả danh mục
          </Link>
        </p>
      )}
      {!preview && (
        <form
          action="/san-pham"
          className="mb-6 grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-4"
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
              ["q", "Tên sản phẩm", 100],
              ["size", "Kích cỡ", 20],
              ["color", "Màu sắc", 50],
            ] as const
          ).map(([name, label, max]) => (
            <input
              key={name}
              name={name}
              maxLength={max}
              aria-label={label}
              placeholder={label}
              defaultValue={params.get(name) ?? ""}
              className="min-w-0 rounded-lg border px-3 py-2"
            />
          ))}
          <button className="rounded-lg bg-black text-white py-2">
            Lọc sản phẩm
          </button>
        </form>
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
          {query ? (
            <>
              Không tìm thấy sản phẩm phù hợp.{" "}
              <Link className="underline" href="/san-pham">
                Bỏ bộ lọc
              </Link>
            </>
          ) : (
            "Chưa có sản phẩm đang bán."
          )}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {products.slice(0, preview ? 8 : undefined).map((p) => (
            <Link
              className="overflow-hidden rounded-xl bg-white border"
              key={p.id}
              href={`/san-pham/${p.slug}`}
            >
              <div className="relative aspect-square grid place-items-center bg-blue-50 text-slate-500">
                {p.image_url ? (
                  <Image
                    src={p.image_url}
                    alt=""
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  "Chưa có ảnh"
                )}
              </div>
              <div className="p-4">
                <h3 className="font-semibold">{p.name}</h3>
                <strong className="text-blue-700">
                  {Number(p.min_price).toLocaleString("vi-VN")} ₫
                </strong>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
