"use client";
import { useState, useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Avatar, Cover } from "../../shop/branding";
import Catalog from "../catalog";

type Offers = {
  shop: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    logo_url: string | null;
    cover_url: string | null;
    following: boolean;
    followers: string;
    created_at: string;
  };
  vouchers: {
    id: string;
    code: string | null;
    eligible: boolean;
    audience: string;
    minimum: string;
    percent: number;
    expires_at: string;
  }[];
};

export function Storefront({ slug }: { slug: string }) {
  const params = useSearchParams();
  return (
    <Shop id={slug} full>
      <h2 className="mb-4 mt-8 text-2xl font-bold">Sản phẩm của shop</h2>
      <Catalog shop={slug} key={params.toString()} query={params.toString()} />
    </Shop>
  );
}

export default function Shop({
  id,
  name,
  full = false,
  children,
}: {
  id: string;
  name?: string;
  full?: boolean;
  children?: ReactNode;
}) {
  const [data, setData] = useState<Offers>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const url = "/api/shops/" + encodeURIComponent(id) + (full ? "?by=slug" : "");
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal, cache: "no-store" })
      .then(async (r) => {
        if (r.ok) setData(await r.json());
        else
          setMessage(
            r.status === 404
              ? "Shop hiện không hoạt động."
              : "Không tải được thông tin shop.",
          );
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage("Không thể tải shop.");
      });
    return () => controller.abort();
  }, [url]);
  async function follow() {
    if (!data || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const following = !data.shop.following;
      const r = await fetch("/api/shops/" + data.shop.id, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ follow: following }),
      });
      if (!r.ok) {
        setMessage((await r.json()).error);
        return;
      }
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw Error();
      const next: Offers = await response.json();
      setData(next);
      const unlocked = next.vouchers.filter(
        (v) => v.audience === "followers" && v.eligible,
      ).length;
      setMessage(
        !following
          ? "Đã bỏ theo dõi shop."
          : unlocked
            ? "Đã nhận " +
              unlocked +
              " voucher dành cho người theo dõi. Bạn có thể chọn mã khi đặt hàng."
            : "Bạn đang theo dõi shop.",
      );
    } catch {
      setMessage("Chưa cập nhật được lượt theo dõi. Vui lòng tải lại.");
    } finally {
      setBusy(false);
    }
  }
  if (!data)
    return (
      <p className="my-4 text-sm" role="status">
        {message || "Đang tải " + (name ?? "gian hàng") + "…"}
      </p>
    );
  const { shop, vouchers } = data;
  const followButton = (
    <button
      disabled={busy}
      aria-pressed={shop.following}
      onClick={follow}
      className={
        "rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-60 " +
        (shop.following
          ? "border text-blue-700"
          : "bg-blue-700 text-white hover:bg-blue-800")
      }
    >
      {shop.following ? "Bỏ theo dõi" : "+ Theo dõi shop"}
    </button>
  );
  return (
    <>
      <section
        className={
          full
            ? "rounded-2xl border bg-white shadow-sm"
            : "mt-4 rounded-xl border p-4"
        }
      >
        {full && <Cover url={shop.cover_url} />}
        <div
          className={
            "flex flex-wrap items-center gap-4 " +
            (full ? "px-5 py-5 md:px-8" : "")
          }
        >
          <div className={full ? "-mt-14 sm:-mt-20" : ""}>
            <Avatar compact={!full} url={shop.logo_url} name={shop.name} />
          </div>
          <div className="min-w-0 flex-1 wrap-anywhere">
            {full ? (
              <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
                {shop.name}
              </h1>
            ) : (
              <Link
                href={"/shop/" + shop.slug}
                className="font-bold text-blue-700"
              >
                {shop.name} ›
              </Link>
            )}
            <p className="text-sm text-slate-600">
              {shop.followers} người theo dõi
              {full &&
                " · Tham gia " +
                  new Date(shop.created_at).toLocaleDateString("vi-VN", {
                    month: "2-digit",
                    year: "numeric",
                  })}
            </p>
          </div>
          {followButton}
        </div>
        {full && shop.description && (
          <p className="whitespace-pre-line wrap-anywhere px-5 pb-6 text-slate-600 md:px-8">
            {shop.description}
          </p>
        )}
      </section>
      {message && (
        <p
          className="mt-3 rounded-xl bg-blue-50 p-3 text-sm text-blue-800"
          role="status"
        >
          {message}{" "}
          {message.includes("đăng nhập") && (
            <Link href="/dang-nhap" className="underline">
              Đăng nhập
            </Link>
          )}
        </p>
      )}
      {vouchers.length > 0 && (
        <section className="mt-5">
          {full && <h2 className="mb-3 text-xl font-bold">Voucher của shop</h2>}
          <div
            className={
              full ? "grid gap-3 md:grid-cols-2 lg:grid-cols-3" : "grid gap-3"
            }
          >
            {vouchers.map((v) => (
              <article
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-white p-4 text-sm"
              >
                <div>
                  <strong className="text-lg text-blue-700">
                    Giảm {v.percent}%
                  </strong>
                  <p>Từ {Number(v.minimum).toLocaleString("vi-VN")} ₫</p>
                  <p className="text-xs text-slate-500">
                    Hết hạn {new Date(v.expires_at).toLocaleString("vi-VN")}
                  </p>
                </div>
                {v.code ? (
                  <button
                    className="max-w-full rounded-lg border border-dashed border-blue-300 bg-blue-50 px-3 py-2 text-blue-800 wrap-anywhere"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(v.code!);
                        setMessage("Đã sao chép mã " + v.code + ".");
                      } catch {
                        setMessage("Nhập mã " + v.code + " khi đặt hàng.");
                      }
                    }}
                  >
                    <strong>{v.code}</strong>
                    <br />
                    Sao chép mã
                  </button>
                ) : v.audience === "followers" ? (
                  <button
                    disabled={busy}
                    className="rounded-full bg-blue-700 px-4 py-2 font-semibold text-white"
                    onClick={follow}
                  >
                    Theo dõi để nhận
                  </button>
                ) : (
                  <span className="text-slate-600">Dành cho khách đã mua</span>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
      {children}
    </>
  );
}
