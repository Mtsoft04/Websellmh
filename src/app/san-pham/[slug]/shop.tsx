"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
type Offers = {
  shop: { following: boolean; followers: string };
  vouchers: {
    code: string;
    eligible: boolean;
    audience: string;
    minimum: string;
    percent: number;
    expires_at: string;
  }[];
};
export default function Shop({ id, name }: { id: string; name: string }) {
  const [data, setData] = useState<Offers>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const url = "/api/shops/" + id;
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then(async (r) => {
        if (r.ok) setData(await r.json());
        else setMessage("Chưa tải được ưu đãi.");
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage("Không thể tải shop.");
      });
    return () => controller.abort();
  }, [url]);
  async function follow() {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ follow: !data?.shop.following }),
      });
      if (!r.ok) {
        setMessage((await r.json()).error);
        return;
      }
      const result = await fetch(url);
      if (!result.ok) throw Error();
      setData(await result.json());
    } catch {
      setMessage("Chưa cập nhật được lượt theo dõi.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mt-4 rounded-xl border p-4">
      <div className="flex items-center gap-3 flex-wrap">
        <strong>{name}</strong>
        {data && (
          <>
            <small>{data.shop.followers} người theo dõi</small>
            <button
              disabled={busy}
              onClick={follow}
              className="ml-auto rounded-lg border text-blue-700 px-3 py-2"
            >
              {data.shop.following ? "Bỏ theo dõi" : "+ Theo dõi shop"}
            </button>
          </>
        )}
      </div>
      {data?.vouchers.map((v) => (
        <div key={v.code} className="mt-3 rounded-lg bg-blue-50 p-3 text-sm">
          <strong className="text-blue-800">
            {v.code} · Giảm {v.percent}%
          </strong>{" "}
          từ {Number(v.minimum).toLocaleString("vi-VN")} ₫ · Hết hạn{" "}
          {new Date(v.expires_at).toLocaleString("vi-VN")}
          <p>
            {v.eligible ? (
              <button
                className="underline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(v.code);
                    setMessage("Đã sao chép. Dán mã khi đặt hàng.");
                  } catch {
                    setMessage("Nhập mã " + v.code + " khi đặt hàng.");
                  }
                }}
              >
                Sao chép mã
              </button>
            ) : v.audience === "followers" ? (
              "Theo dõi shop để sử dụng"
            ) : (
              "Dành cho khách đã đặt hàng tại shop"
            )}
          </p>
        </div>
      ))}
      {message && (
        <p role="status">
          {message}{" "}
          {message.includes("đăng nhập") && (
            <Link href="/dang-nhap" className="underline">
              Đăng nhập
            </Link>
          )}
        </p>
      )}
    </section>
  );
}
