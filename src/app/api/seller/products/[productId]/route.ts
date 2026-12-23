import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSeller } from "@/lib/seller";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(255).optional(),
  description: z.string().trim().max(10000).nullable().optional(),
  material: z.string().trim().max(100).nullable().optional(),
  gender: z.enum(["male", "female", "unisex", "kids"]).nullable().optional(),
  status: z.enum(["draft", "active", "hidden"]).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  brandId: z.coerce.number().int().positive().nullable().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ productId: string }> },
) {
  const result = await requireSeller();
  if (result.error || !result.sql)
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  const { productId } = await params;
  const id = Number(productId);
  if (!Number.isSafeInteger(id) || id <= 0)
    return NextResponse.json(
      { error: "Product không hợp lệ." },
      { status: 400 },
    );
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu không hợp lệ." },
      { status: 400 },
    );
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message },
      { status: 400 },
    );

  const [owned] = await result.sql`
    SELECT p.id, s.status AS shop_status
    FROM products p JOIN shops s ON s.id = p.shop_id
    WHERE p.id = ${id} AND s.owner_id = ${Number(result.userId)}
  `;
  if (!owned)
    return NextResponse.json(
      { error: "Không tìm thấy sản phẩm." },
      { status: 404 },
    );
  if (parsed.data.status === "active" && owned.shop_status !== "approved") {
    return NextResponse.json(
      { error: "Shop phải được duyệt trước khi bán sản phẩm." },
      { status: 403 },
    );
  }

  const [product] = await result.sql`
    UPDATE products
    SET
      name = COALESCE(${parsed.data.name ?? null}, name),
      description = COALESCE(${parsed.data.description ?? null}, description),
      material = COALESCE(${parsed.data.material ?? null}, material),
      gender = COALESCE(${parsed.data.gender ?? null}, gender),
      status = COALESCE(${parsed.data.status ?? null}, status),
      category_id = COALESCE(${parsed.data.categoryId ?? null}, category_id),
      brand_id = COALESCE(${parsed.data.brandId ?? null}, brand_id),
      updated_at = now()
    WHERE (${parsed.data.categoryId ?? null}::bigint IS NULL OR EXISTS(SELECT FROM categories WHERE id=${parsed.data.categoryId ?? null} AND (shop_id IS NULL OR shop_id=${result.shopId}))) AND id = ${id} AND status <> 'banned' AND shop_id=${result.shopId}
    RETURNING id, name, status, updated_at
  `;
  if (!product)
    return Response.json({ error: "Sản phẩm đã bị khóa." }, { status: 403 });
  return NextResponse.json({ ok: true, product });
}
