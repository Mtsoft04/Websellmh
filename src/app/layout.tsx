import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ShopSell - Mua sắm nhiều người bán",
  description: "Nền tảng mua sắm quần áo nhiều người bán",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <header className="border-b bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
            <a href="/" className="font-bold text-lg">ShopSell</a>
            <nav className="flex items-center gap-2 text-sm">
              <a href="/san-pham" className="px-2 py-2">Sản phẩm</a>
              <a href="/gio-hang" className="px-2 py-2">Giỏ hàng</a>
              <a href="/dang-nhap" className="rounded-lg bg-black px-3 py-2 text-white">Đăng nhập</a>
            </nav>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
