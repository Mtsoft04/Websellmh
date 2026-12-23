import { Suspense } from "react";
import Shop from "../../../../san-pham/[slug]/shop";
import Product from "../../../../san-pham/[slug]/product-detail";
type Props = { params: Promise<{ slug: string; product: string }> };
async function View({ params }: Props) {
  const { slug, product } = await params;
  return (
    <Shop key={slug} id={slug} full detail>
      <Product key={product} slug={product} branch={slug} />
    </Shop>
  );
}
export default function Page(props: Props) {
  return (
    <div data-store>
      <Suspense fallback="Đang tải sản phẩm…">
        <View {...props} />
      </Suspense>
    </div>
  );
}
