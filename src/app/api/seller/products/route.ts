import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSeller } from "@/lib/seller";

const productSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  brandId: z.coerce.number().int().positive().nullable().optional(),
  name: z.string().trim().min(2).max(255),
  slug: z.string().trim().min(2).max(280).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().max(10000).optional(),
  material: z.string().trim().max(100).optional(),
  gender: z.enum(["male", "female", "unisex", "kids"]).optional(),
  status: z.enum(["draft", "active", "hidden"]).default("draft"),
});

export async function GET() {
  const result = await requireSeller();
  if (result.error || !result.sql) return NextResponse.json({ error: result.error }, { status: result.status });
  const products = await result.sql`
    SELECT p.id, p.name, p.slug, p.status, p.category_id, p.updated_at
    FROM products p JOIN shops s ON s.id = p.shop_id
    WHERE s.owner_id = ${Number(result.userId)}
    ORDER BY p.updated_at DESC
  `;
  return NextResponse.json({ products });
}

export async function POST(request: Request) {
  const result = await requireSeller();
  if (result.error || !result.sql) return NextResponse.json({ error: result.error }, { status: result.status });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 }); }
  const parsed = productSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const [shop] = await result.sql`
    SELECT id, status FROM shops WHERE owner_id = ${Number(result.userId)}
  `;
  if (!shop) return NextResponse.json({ error: "Bạn chưa có shop." }, { status: 404 });
  if (parsed.data.status === "active" && shop.status !== "approved") {
    return NextResponse.json({ error: "Shop phải được duyệt trước khi bán sản phẩm." }, { status: 403 });
  }

  try {
    const [product] = await result.sql`
      INSERT INTO products (shop_id, category_id, brand_id, name, slug, description, material, gender, status)
      VALUES (
        ${shop.id}, ${parsed.data.categoryId}, ${parsed.data.brandId ?? null},
        ${parsed.data.name}, ${parsed.data.slug}, ${parsed.data.description ?? null},
        ${parsed.data.material ?? null}, ${parsed.data.gender ?? null}, ${parsed.data.status}
      )
      RETURNING id, name, slug, status
    `;
    return NextResponse.json({ ok: true, product }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/duplicate|unique/i.test(message)) return NextResponse.json({ error: "Slug sản phẩm đã tồn tại." }, { status: 409 });
    return NextResponse.json({ error: "Không thể tạo sản phẩm." }, { status: 500 });
  }
}
