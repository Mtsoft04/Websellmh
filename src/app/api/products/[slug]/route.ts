import { auth } from "@/auth";
import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const url = process.env.DATABASE_URL;
  if (!url)
    return NextResponse.json(
      { error: "DATABASE_URL chưa được cấu hình." },
      { status: 500 },
    );
  const { slug } = await params;
  const uid = (await auth())?.user?.id ?? null;
  const sql = neon(url);
  const [product] = await sql`
    SELECT p.id, p.name, p.slug, p.description, p.material, p.gender,
      (SELECT string_agg(a.provider,', ' ORDER BY a.provider) FROM shop_payment_accounts a WHERE a.shop_id=s.id AND a.active) AS qr_providers,
      s.id AS shop_id, s.name AS shop_name,s.slug AS shop_slug,c.name AS category,
      (SELECT coalesce(sum(oi.quantity),0) FROM order_items oi JOIN product_variants pv ON pv.id=oi.variant_id
      JOIN shop_orders so ON so.id=oi.shop_order_id WHERE pv.product_id=p.id AND so.status='completed') AS sold
    FROM products p
    JOIN categories c ON c.id=p.category_id
    JOIN shops s ON s.id = p.shop_id
    WHERE p.slug = ${slug} AND p.status = 'active' AND s.status='approved' AND (${uid}::bigint IS NULL OR s.id=account_shop(${uid}))
  `;
  if (!product)
    return NextResponse.json(
      { error: "Không tìm thấy sản phẩm." },
      { status: 404 },
    );
  const [variants, images, reviews] = await Promise.all([
    sql`
    SELECT id, sku, color, size, price, stock, is_active
    FROM product_variants WHERE product_id = ${product.id} AND is_active = TRUE
    ORDER BY (stock>0) DESC,price,id
  `,
    sql`
    SELECT id, color, url, sort_order FROM product_images
    WHERE product_id = ${product.id} ORDER BY sort_order,id
  `,
    sql`SELECT r.id,r.rating,r.comment,r.created_at,oi.color,oi.size
    FROM reviews r JOIN order_items oi ON oi.id=r.order_item_id
    JOIN shop_orders so ON so.id=oi.shop_order_id AND so.status='completed'
    JOIN product_variants pv ON pv.id=oi.variant_id
    WHERE pv.product_id=${product.id} ORDER BY r.created_at DESC`,
  ]);
  return NextResponse.json({ product, variants, images, reviews, signedIn: !!uid });
}
