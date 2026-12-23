import ProductDetail from "./product-detail";
import { Suspense } from "react";

async function ProductDetailFromParams({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ProductDetail key={slug} slug={slug} />;
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<main className="p-8">Đang tải...</main>}>
      <ProductDetailFromParams params={params} />
    </Suspense>
  );
}
