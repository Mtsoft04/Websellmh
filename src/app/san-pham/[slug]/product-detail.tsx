"use client";

import Catalog from "../catalog";
import Shop from "./shop";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import styles from "./detail.module.css";

type Variant = {
  id: string;
  stock: number;
  color: string;
  size: string;
  price: string;
};
type Detail = {
  signedIn: boolean;
  product: {
    name: string;
    qr_providers: string | null;
    shop_name: string;
    shop_slug: string;
    shop_id: string;
    material: string | null;
    description: string | null;
    category: string;
    sold: string;
  };
  images: { url: string; color: string | null }[];
  variants: Variant[];
  reviews: {
    id: string;
    rating: number;
    comment: string;
    created_at: string;
    color: string;
    size: string;
  }[];
};
const price = (value: number) => value.toLocaleString("vi-VN") + " ₫";

export default function ProductDetail({
  slug,
  branch = "",
}: {
  slug: string;
  branch?: string;
}) {
  const base = branch ? "/shop/" + branch : "/san-pham";
  const router = useRouter();
  const preferred = useSearchParams().get("variant");
  const [data, setData] = useState<Detail>();
  const [selected, setSelected] = useState<Variant>();
  const [index, setIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [login, setLogin] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    const c = new AbortController();
    fetch("/api/products/" + encodeURIComponent(slug), { signal: c.signal })
      .then(async (r) => {
        const result = await r.json();
        if (c.signal.aborted) return;
        if (!r.ok) {
          setMessage(result.error);
          return;
        }
        const item: Detail = result;
        if (branch && item.product.shop_slug !== branch) {
          setMessage("Sản phẩm không thuộc cửa hàng này.");
          return;
        }
        setData(item);
        const first =
          item.variants.find(
            (v) => String(v.id) === preferred && v.stock > 0,
          ) ??
          item.variants.find((v) => v.stock > 0) ??
          item.variants[0];
        setQuantity(1);
        setSelected(first);
        setIndex(
          Math.max(
            0,
            item.images.findIndex((i) => i.color === first?.color),
          ),
        );
      })
      .catch(() => {
        if (!c.signal.aborted) setMessage("Không tải được sản phẩm.");
      });
    return () => c.abort();
  }, [slug, preferred, branch]);

  if (!data)
    return (
      <main className="wrap py-12">
        <p role="status">{message || "Đang tải sản phẩm…"}</p>
        <Link className="text-blue-700" href={base}>
          Xem tất cả sản phẩm
        </Link>
      </main>
    );
  const { product, images, variants, reviews } = data;
  const colors = [...new Set(variants.map((v) => v.color))];
  const sizes = [...new Set(variants.map((v) => v.size))];
  const limit = Math.min(100, selected?.stock ?? 0);
  const rating = reviews.length
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(
        1,
      )
    : null;
  const photo = images[index];
  function select(v: Variant) {
    setSelected(v);
    setQuantity(1);
    setMessage("");
    setAdded(false);
    const photoIndex = images.findIndex((i) => i.color === v.color);
    if (photoIndex >= 0) setIndex(photoIndex);
  }
  async function add() {
    if (!selected || busy) return;
    setBusy(true);
    setMessage("");
    setAdded(false);
    try {
      const r = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: Number(selected.id), quantity }),
      });
      const result = await r.json();
      setLogin(r.status === 401);
      if (!r.ok) {
        setMessage(result.error);
        return;
      }
      window.dispatchEvent(new Event("cart-change"));
      setMessage("Đã thêm " + quantity + " sản phẩm vào giỏ.");
      setAdded(true);
    } catch {
      setMessage("Không nhận được phản hồi. Kiểm tra giỏ trước khi thử lại.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className={"wrap " + styles.page}>
      <nav aria-label="Đường dẫn">
        <Link href={branch ? base : "/"}>
          {branch ? product.shop_name : "ShopSell"}
        </Link>{" "}
        › <Link href={base}>Sản phẩm</Link> ›{" "}
        <Link
          href={{
            pathname: base,
            query: { category: product.category },
          }}
        >
          {product.category}
        </Link>{" "}
        › <span>{product.name}</span>
      </nav>
      <div className={styles.panel}>
        <div className={styles.gallery}>
          <div className={styles.mainImage}>
            {photo ? (
              <Image
                unoptimized
                loading="eager"
                src={photo.url}
                alt={product.name}
                fill
                className="object-contain"
              />
            ) : (
              "Chưa có ảnh"
            )}
            {images.length > 1 && (
              <>
                <button
                  aria-label="Ảnh trước"
                  onClick={() =>
                    setIndex((index + images.length - 1) % images.length)
                  }
                >
                  ‹
                </button>
                <button
                  aria-label="Ảnh sau"
                  onClick={() => setIndex((index + 1) % images.length)}
                >
                  ›
                </button>
                <small>
                  {index + 1} / {images.length}
                </small>
              </>
            )}
          </div>
          {images.length > 1 && (
            <div className={styles.thumbs}>
              {images.map((img, n) => (
                <button
                  key={img.url}
                  aria-pressed={index === n}
                  aria-label={"Xem ảnh " + (n + 1)}
                  onClick={() => setIndex(n)}
                >
                  <Image
                    unoptimized
                    src={img.url}
                    alt=""
                    width={80}
                    height={80}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className={styles.info}>
          <Link
            href={"/shop/" + product.shop_slug}
            className="text-sm text-slate-600"
          >
            Bán bởi{" "}
            <strong className="text-blue-700">{product.shop_name}</strong> ›
          </Link>
          <h1>{product.name}</h1>
          <div className={styles.price}>
            {selected ? price(Number(selected.price)) : "Chưa có giá"}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
            <a href="#reviews">
              {rating ? (
                <>
                  <b className="text-amber-700">★ {rating}</b> ({reviews.length}{" "}
                  đánh giá)
                </>
              ) : (
                "Chưa có đánh giá"
              )}
            </a>
            <span>·</span>
            <span>Đã bán {product.sold}</span>
          </div>
          <div className={styles.shipping}>
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <path d="M2 17V5h13v12H9m6-9h4l4 5v4h-2M2 17h2m11 0h2" />
              <circle cx="6.5" cy="17" r="2.5" />
              <circle cx="19" cy="17" r="2.5" />
            </svg>
            {product.qr_providers
              ? "Thanh toán khi nhận hàng (COD) hoặc QR · " +
                product.qr_providers
              : "Thanh toán khi nhận hàng (COD)"}
          </div>
          <fieldset disabled={busy}>
            <legend>
              Màu sắc <span>{selected?.color}</span>
            </legend>
            <div className={styles.options}>
              {colors.map((color) => {
                const available = variants.filter(
                  (v) => v.color === color && v.stock > 0,
                );
                const img = images.find((i) => i.color === color);
                return (
                  <button
                    key={color}
                    aria-pressed={color === selected?.color}
                    disabled={!available.length}
                    onClick={() =>
                      select(
                        available.find((v) => v.size === selected?.size) ??
                          available[0],
                      )
                    }
                  >
                    {img && (
                      <Image
                        src={img.url}
                        alt=""
                        unoptimized
                        width={48}
                        height={48}
                        className="mx-auto mb-1 rounded-md object-cover h-12"
                      />
                    )}
                    {color}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <fieldset disabled={busy}>
            <legend>
              Kích cỡ <span>{selected?.size}</span>
            </legend>
            <div className={styles.options}>
              {sizes.map((size) => {
                const variant = variants.find(
                  (v) => v.color === selected?.color && v.size === size,
                );
                return (
                  <button
                    key={size}
                    disabled={!variant?.stock}
                    aria-pressed={size === selected?.size}
                    onClick={() => variant && select(variant)}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </fieldset>
          {!limit && images[0]?.url.startsWith("/fashion/") ? (
            <div className="rounded-xl bg-blue-50 p-4">
              <strong>Chưa mở bán</strong>
              <p className="mt-1 text-sm">
                Bạn có thể xem thêm các thiết kế khác trong bộ sưu tập.
              </p>
              <Link
                href={"/shop/" + product.shop_slug}
                className="mt-3 inline-block font-semibold text-blue-700"
              >
                Xem bộ sưu tập của {product.shop_name} →
              </Link>
            </div>
          ) : (
            <>
              <div className={styles.quantity}>
                <strong>Số lượng</strong>
                <div>
                  <button
                    disabled={busy || quantity <= 1}
                    aria-label="Giảm số lượng"
                    onClick={() => setQuantity(quantity - 1)}
                  >
                    −
                  </button>
                  <input
                    aria-label="Số lượng"
                    type="number"
                    min={1}
                    max={limit}
                    disabled={busy || !limit}
                    value={limit ? quantity : 0}
                    onChange={(e) =>
                      setQuantity(
                        Math.max(
                          1,
                          Math.min(
                            limit,
                            Math.floor(Number(e.target.value) || 1),
                          ),
                        ),
                      )
                    }
                  />
                  <button
                    disabled={busy || quantity >= limit}
                    aria-label="Tăng số lượng"
                    onClick={() => setQuantity(quantity + 1)}
                  >
                    +
                  </button>
                </div>
                <small>
                  {limit ? "Còn " + selected?.stock + " sản phẩm" : "Hết hàng"}
                </small>
              </div>
              {quantity > 1 && selected && (
                <p>
                  Tạm tính{" "}
                  <strong>{price(Number(selected.price) * quantity)}</strong>
                </p>
              )}
              <div className={styles.actions} data-purchase-actions>
                <button disabled={!limit || busy} onClick={add}>
                  {busy ? "Đang thêm…" : "Thêm vào giỏ"}
                </button>
                <button
                  disabled={!limit || busy}
                  onClick={() =>
                    router.push(
                      (data.signedIn
                        ? "/don-hang?variant="
                        : "/dang-nhap?shop=" +
                          product.shop_slug +
                          "&variant=") +
                        selected?.id +
                        "&qty=" +
                        quantity,
                    )
                  }
                >
                  Mua ngay
                </button>
              </div>
            </>
          )}
          {message && (
            <p role="status" className="text-sm">
              {message}{" "}
              {login && (
                <Link
                  className="underline"
                  href={"/dang-nhap?shop=" + product.shop_slug}
                >
                  Đăng nhập
                </Link>
              )}
              {added && (
                <Link className="underline" href="/gio-hang">
                  Xem giỏ hàng
                </Link>
              )}
            </p>
          )}
          <div id="shop">
            <Shop id={product.shop_id} name={product.shop_name} />
          </div>
        </div>
      </div>
      <section className={styles.block}>
        <h2>Thông tin sản phẩm</h2>
        <p>Danh mục · {product.category}</p>
        {product.material && <p>Chất liệu · {product.material}</p>}
        {product.description && (
          <>
            <h3>Mô tả sản phẩm</h3>
            <p className="whitespace-pre-line">{product.description}</p>
          </>
        )}
      </section>
      <section id="reviews" className={styles.block}>
        <h2>Đánh giá ({reviews.length})</h2>
        {reviews.length ? (
          reviews.map((r) => (
            <article className="border-t py-4" key={r.id}>
              <strong className="text-amber-700">{"★".repeat(r.rating)}</strong>{" "}
              · {r.color} / {r.size} ·{" "}
              {new Date(r.created_at).toLocaleDateString("vi-VN")}
              <p>{r.comment}</p>
            </article>
          ))
        ) : (
          <p>Sản phẩm chưa có đánh giá.</p>
        )}
      </section>
      <section className="mt-8">
        <h2 className="mb-4 text-xl font-bold">Sản phẩm tương tự</h2>
        <Catalog key={slug} preview similar={slug} shop={branch} />
      </section>
    </main>
  );
}
