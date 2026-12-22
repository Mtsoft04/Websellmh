import Link from "next/link";

export default function Home() {
  return (
    <main className="flex-1 bg-zinc-50">
      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-16 md:grid-cols-2 md:items-center">
        <div>
          <p className="mb-3 text-sm font-semibold text-orange-600">Mua sắm mọi phong cách</p>
          <h1 className="text-4xl font-bold leading-tight md:text-5xl">Thời trang từ nhiều cửa hàng, một nơi.</h1>
          <p className="mt-5 max-w-xl text-lg text-zinc-600">
            Khám phá sản phẩm, chọn màu và size, thêm vào giỏ và đặt hàng COD.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/san-pham" className="rounded-lg bg-black px-5 py-3 font-semibold text-white">Xem sản phẩm</Link>
            <Link href="/dang-nhap" className="rounded-lg border px-5 py-3 font-semibold">Đăng nhập</Link>
          </div>
        </div>
        <div className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">Chọn cách đăng nhập</h2>
          <div className="mt-5 grid gap-3">
            <Link href="/dang-nhap" className="rounded-xl border px-4 py-3 text-center font-semibold">Google</Link>
            <Link href="/dang-nhap" className="rounded-xl border px-4 py-3 text-center font-semibold">Tài khoản / email + mật khẩu</Link>
            <Link href="/dang-nhap" className="rounded-xl border px-4 py-3 text-center font-semibold">Số điện thoại + OTP</Link>
          </div>
          <p className="mt-4 text-sm text-zinc-500">Chưa có tài khoản? <Link href="/dang-ky" className="font-semibold text-black underline">Đăng ký</Link></p>
        </div>
      </section>
    </main>
  );
}
