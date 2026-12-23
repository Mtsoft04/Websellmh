import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { z } from "zod";

const querySchema = z.object({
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
  const parsed = querySchema.safeParse(Object.fromEntries(searchParams));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Bộ lọc không hợp lệ." },
      { status: 400 },
    );
  const { q, category, categoryId, size, color, minPrice, maxPrice } =
    parsed.data;
  try {
    const sql = neon(url);
    const products = await sql`
      SELECT p.id, p.name, p.slug, p.created_at,
        MIN(v.price) AS min_price,
        (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY i.sort_order LIMIT 1) AS image_url
      FROM products p
      JOIN categories c ON c.id=p.category_id
      JOIN shops s ON s.id = p.shop_id
      JOIN product_variants v ON v.product_id = p.id
      WHERE p.status = 'active' AND s.status = 'approved' AND v.is_active = TRUE
        AND (${q ?? null}::text IS NULL OR p.name ILIKE '%' || ${q ?? ""} || '%')
        AND (${category ?? null}::text IS NULL OR c.name=${category ?? null})
        AND (${categoryId ?? null}::bigint IS NULL OR p.category_id = ${categoryId ?? null})
        AND (${size ?? null}::text IS NULL OR v.size = ${size ?? null})
        AND (${color ?? null}::text IS NULL OR v.color = ${color ?? null})
        AND (${minPrice ?? null}::numeric IS NULL OR v.price >= ${minPrice ?? null})
        AND (${maxPrice ?? null}::numeric IS NULL OR v.price <= ${maxPrice ?? null})
      GROUP BY p.id, p.name, p.slug, p.created_at
      ORDER BY p.created_at DESC, p.id DESC
    `;
    return NextResponse.json({ products });
  } catch {
    return NextResponse.json(
      { error: "Chưa thể tải sản phẩm. Vui lòng thử lại sau." },
      { status: 503 },
    );
  }
}
