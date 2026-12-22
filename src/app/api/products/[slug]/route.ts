import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const url = process.env.DATABASE_URL;
  if (!url) return NextResponse.json({ error: "DATABASE_URL chưa được cấu hình." }, { status: 500 });
  const { slug } = await params;
  const sql = neon(url);
  const [product] = await sql`
    SELECT p.id, p.name, p.slug, p.description, p.material, p.gender,
      s.id AS shop_id, s.name AS shop_name
    FROM products p
    JOIN shops s ON s.id = p.shop_id
    WHERE p.slug = ${slug} AND p.status = 'active' AND s.status = 'approved'
  `;
  if (!product) return NextResponse.json({ error: "Không tìm thấy sản phẩm." }, { status: 404 });
  const variants = await sql`
    SELECT id, sku, color, size, price, stock, is_active
    FROM product_variants WHERE product_id = ${product.id} AND is_active = TRUE
    ORDER BY color, size
  `;
  const images = await sql`
    SELECT id, color, url, sort_order FROM product_images
    WHERE product_id = ${product.id} ORDER BY sort_order
  `;
  return NextResponse.json({ product, variants, images });
}
