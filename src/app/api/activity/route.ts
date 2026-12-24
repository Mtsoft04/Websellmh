import { auth } from "@/auth";
import { neon } from "@neondatabase/serverless";

// Publish aggregate counts only.
export async function GET() {
  const uid = (await auth())?.user?.id ?? null;
  const sql = neon(process.env.DATABASE_URL!);
  const items = await sql`
 SELECT p.name,p.slug,s.name AS shop_name,s.slug AS shop_slug,
 (SELECT count(*)::int FROM shop_followers f WHERE f.shop_id=s.id) AS followers,
 (SELECT coalesce(sum(i.quantity),0)::int FROM order_items i JOIN shop_orders o ON o.id=i.shop_order_id JOIN product_variants v ON v.id=i.variant_id WHERE v.product_id=p.id AND o.status='completed') AS sold,
 (SELECT url FROM product_images WHERE product_id=p.id ORDER BY sort_order,id LIMIT 1) AS image_url
 FROM shops s
 CROSS JOIN LATERAL (
 SELECT p.id,p.name,p.slug,p.created_at FROM products p
 JOIN categories c ON c.id=p.category_id
 WHERE p.shop_id=s.id AND p.status='active' AND c.slug NOT IN ('giay','balo','dong-ho')
 AND EXISTS (SELECT FROM product_variants v WHERE v.product_id=p.id AND v.is_active AND v.stock>0)
 ORDER BY p.created_at DESC,p.id DESC LIMIT 3
 ) p WHERE s.status='approved' AND s.id=account_shop(${uid})
 ORDER BY p.created_at DESC,p.id DESC LIMIT 48`;
  return Response.json(
    { items },
    { headers: { "Cache-Control": "private,no-store" } },
  );
}
