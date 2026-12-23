"use client";
import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Inventory } from "../../../nguoi-ban/inventory";
import styles from "../../../nguoi-ban/seller.module.css";
import Seller from "../../../nguoi-ban/page";
export default function Page() {
  return (
    <Suspense>
      <Access />
    </Suspense>
  );
}
function Access() {
  const { slug } = useParams<{ slug: string }>();
  const [state, set] = useState("Đang kiểm tra quyền…");
  const [allowed, grant] = useState("");
  const [staff, allowStock] = useState("");
  const [token, remember] = useState("");
  useEffect(() => {
    const c = new AbortController();
    const key = "branch-invite-" + slug;
    const code = new URLSearchParams(location.hash.slice(1)).get("invite");
    if (code) {
      sessionStorage.setItem(key, code);
      history.replaceState(null, "", location.pathname);
    }
    fetch("/api/seller/shop", { signal: c.signal })
      .then(async (r) => {
        const d = await r.json();
        if (c.signal.aborted) return;
        if (d.shop?.slug === slug && d.shop.status === "approved") {
          grant(slug);
          sessionStorage.removeItem(key);
          return;
        }
        if (r.ok && !sessionStorage.getItem(key)) {
          const check = await fetch(
            "/api/seller/inventory?shop=" + encodeURIComponent(slug),
            { signal: c.signal },
          );
          if (check.ok) {
            allowStock(slug);
            return;
          }
        }
        if (r.ok) remember(sessionStorage.getItem(key) || "");
        set(
          r.ok
            ? "Cần quyền quản lý chi nhánh này."
            : "Đăng nhập bằng email được mời, sau đó mở lại trang này.",
        );
      })
      .catch(() => {
        if (!c.signal.aborted) set("Chưa kiểm tra được quyền.");
      });
    return () => c.abort();
  }, [slug]);
  if (staff === slug)
    return (
      <main data-dashboard className={styles.workspace}>
        <Link href={"/shop/" + slug}>Xem cửa hàng</Link>
        <Inventory slug={slug} />
      </main>
    );
  if (allowed === slug) return <Seller />;
  return (
    <main data-dashboard className="mx-auto max-w-lg p-8">
      <h1 className="text-2xl font-bold">Quản trị chi nhánh</h1>
      <p className="my-4">{state}</p>
      {token && (
        <button
          className="mr-4 rounded-xl bg-blue-700 p-3 text-white"
          onClick={async () => {
            try {
              const r = await fetch("/api/seller/activate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ slug, token }),
              });
              if (r.ok) location.reload();
              else set((await r.json()).error);
            } catch {
              set("Chưa kích hoạt được.");
            }
          }}
        >
          Kích hoạt chi nhánh
        </button>
      )}
      <Link href="/dang-nhap" target="_blank" className="text-blue-700">
        Đăng nhập
      </Link>{" "}
      · <Link href="/">Trang chủ</Link>
    </main>
  );
}
