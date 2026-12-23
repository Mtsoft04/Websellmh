import { Suspense } from "react";
import Link from "next/link";
import { Storefront } from "../../san-pham/[slug]/shop";

async function Profile({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <Storefront key={slug} slug={slug} />;
}
export default function ShopPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <main className="wrap pb-14">
      <nav className="flex gap-3 py-5 text-sm text-slate-600">
        <Link href="/">ShopSell</Link> › <Link href="/san-pham">Sản phẩm</Link>{" "}
        › Gian hàng
      </nav>
      <Suspense fallback={<p>Đang tải gian hàng…</p>}>
        <Profile params={params} />
      </Suspense>
    </main>
  );
}
