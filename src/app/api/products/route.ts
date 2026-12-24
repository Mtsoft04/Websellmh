import { auth } from "@/auth";
import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { z } from "zod";

const querySchema = z.object({
  similar: z.string().max(255).optional(),
  shop: z
    .string()
    .regex(/^[a-z0-9-]{1,180}$/)
    .optional(),
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  size: z.string().trim().max(20).optional(),
  color: z.string().trim().max(50).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
});

export async function GET(request: Request) {
  const url = process.env.DATABASE_URL;
  if (!url)
    return NextResponse.json(
      { error: "DATABASE_URL chưa được cấu hình." },
      { status: 500 },
    );
  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse(
    Object.fromEntries([...searchParams].filter(([, value]) => value.trim())),
  );
  if (!parsed.success)
    return NextResponse.json(
      { error: "Bộ lọc không hợp lệ." },
      { status: 400 },
    );
  const { shop, q, category, categoryId, size, color, minPrice, maxPrice } =
    parsed.data;
  try {
    const uid = (await auth())?.user?.id ?? null;
    const sql = neon(url);
    const similar = parsed.data.similar ?? null;
    const products = await sql`
      WITH origin AS (SELECT category_id,shop_id FROM products WHERE (shop_id=account_shop(${uid}) OR (${uid}::bigint IS NULL AND shop_id=(SELECT id FROM shops WHERE slug=${shop ?? null}))) AND slug=${similar} AND status='active')
      SELECT p.id, p.name, p.slug, p.created_at,
        s.name AS shop_name,s.slug AS shop_slug, coalesce(min(v.price) FILTER (WHERE v.stock>0),min(v.price)) AS min_price,
        max(v.price) FILTER (WHERE v.stock>0) AS max_price,
        (array_agg(v.id ORDER BY (v.stock>0) DESC, v.price, v.id))[1] AS variant_id,
        sum(v.stock) AS stock,stats.rating,stats.sold,
        (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY i.sort_order LIMIT 1) AS image_url
      FROM products p
      JOIN categories c ON c.id=p.category_id
      JOIN shops s ON s.id = p.shop_id
      JOIN product_variants v ON v.product_id = p.id
      LEFT JOIN LATERAL (
        SELECT round(avg(r.rating),1) AS rating,coalesce(sum(oi.quantity),0) AS sold
        FROM product_variants pv JOIN order_items oi ON oi.variant_id=pv.id
        JOIN shop_orders so ON so.id=oi.shop_order_id AND so.status='completed'
        LEFT JOIN reviews r ON r.order_item_id=oi.id WHERE pv.product_id=p.id
      ) stats ON true
      WHERE c.slug NOT IN ('giay','balo','dong-ho') AND p.status = 'active' AND (${uid}::bigint IS NULL OR s.id=account_shop(${uid})) AND s.status = 'approved' AND v.is_active = TRUE
        AND (${similar}::text IS NULL OR (p.slug<>${similar} AND (p.category_id IN (SELECT category_id FROM origin) OR p.shop_id IN (SELECT shop_id FROM origin))))
        AND (${shop ?? null}::text IS NULL OR s.slug=${shop ?? null})
        AND (${q ?? null}::text IS NULL OR p.name ILIKE '%' || ${q ?? ""} || '%')
        AND (${category ?? null}::text IS NULL OR c.name=${category ?? null})
        AND (${categoryId ?? null}::bigint IS NULL OR p.category_id = ${categoryId ?? null})
        AND (${size ?? null}::text IS NULL OR v.size = ${size ?? null})
        AND (${color ?? null}::text IS NULL OR v.color = ${color ?? null})
        AND (${minPrice ?? null}::numeric IS NULL OR v.price >= ${minPrice ?? null})
        AND (${maxPrice ?? null}::numeric IS NULL OR v.price <= ${maxPrice ?? null})
      GROUP BY p.id, p.name, p.slug, p.created_at,s.name,s.slug,stats.rating,stats.sold
      ORDER BY (p.category_id IN (SELECT category_id FROM origin)) DESC,(sum(v.stock)>0) DESC,p.created_at DESC, p.id DESC LIMIT ${similar ? 8 : null}
    `;
    const categories = similar
      ? []
      : shop
        ? await sql`SELECT DISTINCT c.name FROM categories c JOIN products p ON p.category_id=c.id JOIN shops s ON s.id=p.shop_id WHERE c.slug NOT IN ('giay','balo','dong-ho') AND s.slug=${shop} AND s.status='approved' AND (${uid}::bigint IS NULL OR s.id=account_shop(${uid})) AND p.status='active' AND EXISTS(SELECT FROM product_variants v WHERE v.product_id=p.id AND v.is_active) ORDER BY c.name`
        : await sql`SELECT DISTINCT name FROM categories c WHERE (EXISTS(SELECT FROM products p JOIN shops s ON s.id=p.shop_id WHERE p.category_id=c.id AND p.status='active' AND s.status='approved' AND (${uid}::bigint IS NULL OR s.id=account_shop(${uid})))) AND slug NOT IN ('giay','balo','dong-ho') ORDER BY name`;
    return NextResponse.json({
      products,
      categories: categories.map((c) => c.name),
    });
  } catch {
    return NextResponse.json(
      { error: "Chưa thể tải sản phẩm. Vui lòng thử lại sau." },
      { status: 503 },
    );
  }
}
