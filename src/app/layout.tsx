import Support from "./support";
import { Suspense } from "react";
import Activity from "./san-pham/activity";
import Link from "next/link";
import { HeaderSession } from "./account";
import Footer from "./footer";
import "./globals.css";

export const metadata = {
  title: "ShopSell | Thời trang trực tuyến",
  description: "Khám phá các bộ sưu tập thời trang từ nhiều cửa hàng.",
};

function Icon({ path }: { path: string }) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi">
      <body>
        <header className="border-b bg-white">
          <div className="wrap mast">
            <Link href="/" className="brand">
              <svg
                width="36"
                height="40"
                viewBox="0 0 36 40"
                aria-hidden="true"
              >
                <path
                  fill="currentColor"
                  d="M4 10h28l3 24q0 5-5 5H6q-5 0-5-5Z"
                />
                <path
                  stroke="currentColor"
                  strokeWidth="3"
                  fill="none"
                  d="M11 12V9a7 7 0 0114 0v3"
                />
                <path
                  stroke="white"
                  strokeWidth="3"
                  strokeLinecap="round"
                  fill="none"
                  d="M23 18c-8-5-16 4-5 6s3 11-5 6"
                />
              </svg>
              ShopSell
            </Link>
            <form action="/san-pham" className="search">
              <input
                name="q"
                aria-label="Tìm sản phẩm"
                maxLength={100}
                placeholder="Tìm kiếm sản phẩm..."
              />
              <button aria-label="Tìm kiếm">
                <Icon path="M17 10a7 7 0 11-14 0 7 7 0 0114 0m-2 5 6 6" />
              </button>
            </form>
            <Link href="/don-hang" className="orders">
              Đơn hàng
            </Link>
            <HeaderSession>
              <Icon path="M2 3h3l3 13h11l3-9H6 M10 20a1 1 0 11-2 0 1 1 0 012 0m10 0a1 1 0 11-2 0 1 1 0 012 0" />
              <span>Giỏ hàng</span>
            </HeaderSession>
          </div>
          <nav className="fashionNav" aria-label="Bộ sưu tập thời trang">
            <div className="wrap">
              <Link href="/?shops=all">Tất cả shop</Link>
              <Link href="/san-pham">Hàng mới về</Link>
              {[
                "Áo sơ mi",
                "Áo thun",
                "Đầm",
                "Váy",
                "Áo khoác",
                "Thể thao",
              ].map((q) => (
                <Link key={q} href={{ pathname: "/san-pham", query: { q } }}>
                  {q}
                </Link>
              ))}
            </div>
          </nav>
        </header>
        {children}
        <div className="border-t bg-white">
          <nav
            aria-label="ShopSell"
            className="wrap flex flex-wrap gap-5 py-7 text-sm"
          >
            <strong>ShopSell</strong>
            <Suspense fallback={null}>
              <Activity />
            </Suspense>
            <Link href="/san-pham">Sản phẩm</Link>
            <Link href="/don-hang">Đơn hàng</Link>
            <Link href="/dang-ky">Đăng ký</Link>
            <Link href="/nguoi-ban">Kênh người bán</Link>
          </nav>
        </div>
        <Footer />
        <Support />
      </body>
    </html>
  );
}
