"use client";

import Shop from "./shop";
import Image from "next/image";

import { useEffect, useState } from "react";

export default function ProductDetail({ slug }: { slug: string }) {
  const [data, setData] = useState<{
    product: {
      name: string;
      shop_name: string;
      shop_id: string;
      material: string;
      description: string;
    };
    images: { url: string }[];
    variants: {
      id: number;
      stock: number;
      color: string;
      size: string;
      price: string;
    }[];
  } | null>(null);
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/products/${encodeURIComponent(slug)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = await response.json();
        if (response.ok) setData(result);
        else setMessage(result.error);
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage("Không tải được sản phẩm.");
      });
    return () => controller.abort();
  }, [slug]);

  async function addToCart() {
    setMessage("");
    const response = await fetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variantId: Number(variantId), quantity }),
    });
    const result = await response.json();
    setMessage(response.ok ? "Đã thêm vào giỏ." : result.error);
  }

  if (!data?.product)
    return <main className="p-8">{message || "Đang tải..."}</main>;
  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold">{data.product.name}</h1>
      <Shop id={data.product.shop_id} name={data.product.shop_name} />
      {data.images.map((image) => (
        <Image
          key={image.url}
          unoptimized
          width={800}
          height={800}
          src={image.url}
          alt=""
          className="mt-5 max-h-96 w-full rounded-xl object-contain"
        />
      ))}
      <p className="mt-5 whitespace-pre-line">{data.product.description}</p>
      {data.product.material && <p>Chất liệu: {data.product.material}</p>}
      <div className="mt-6 grid gap-3 rounded-xl border p-4">
        <select
          className="rounded-lg border px-3 py-2"
          value={variantId}
          onChange={(e) => setVariantId(e.target.value)}
        >
          <option value="">Chọn màu và size</option>
          {data.variants.map((variant) => (
            <option
              key={variant.id}
              value={variant.id}
              disabled={variant.stock <= 0}
            >
              {variant.color} / {variant.size} —{" "}
              {Number(variant.price).toLocaleString("vi-VN")}₫ (còn{" "}
              {variant.stock})
            </option>
          ))}
        </select>
        <input
          type="number"
          min={1}
          max={100}
          className="rounded-lg border px-3 py-2"
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
        <button
          onClick={addToCart}
          disabled={
            !variantId ||
            !Number.isInteger(quantity) ||
            quantity < 1 ||
            quantity > 100 ||
            quantity >
              Number(
                data.variants.find((v) => String(v.id) === variantId)?.stock,
              )
          }
          className="rounded-lg bg-black px-4 py-3 text-white disabled:opacity-50"
        >
          Thêm vào giỏ
        </button>
      </div>
      {message && (
        <p role="status" className="mt-4">
          {message}
        </p>
      )}
    </main>
  );
}
