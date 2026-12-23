import { Suspense } from "react";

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
    <main data-store>
      <Suspense fallback={<p>Đang tải gian hàng…</p>}>
        <Profile params={params} />
      </Suspense>
    </main>
  );
}
