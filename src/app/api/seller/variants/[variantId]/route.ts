import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSeller } from "@/lib/seller";

const updateSchema = z.object({
  sku: z.string().trim().max(64).nullable().optional(),
  color: z.string().trim().min(1).max(50).optional(),
  size: z.string().trim().min(1).max(20).optional(),
  price: z.coerce.number().int().min(0).optional(),
  stock: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ variantId: string }> }) {
  const result = await requireSeller();
  if (result.error || !result.sql) return NextResponse.json({ error: result.error }, { status: result.status });
  const { variantId } = await params;
  const id = Number(variantId);
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "Biến thể không hợp lệ." }, { status: 400 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 }); }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const [owned] = await result.sql`
    SELECT v.id FROM product_variants v
    JOIN products p ON p.id = v.product_id JOIN shops s ON s.id = p.shop_id
    WHERE v.id = ${id} AND s.owner_id = ${Number(result.userId)}
  `;
  if (!owned) return NextResponse.json({ error: "Không tìm thấy biến thể." }, { status: 404 });

  try {
    const [variant] = await result.sql`
      UPDATE product_variants
      SET sku = COALESCE(${parsed.data.sku ?? null}, sku),
          color = COALESCE(${parsed.data.color ?? null}, color),
          size = COALESCE(${parsed.data.size ?? null}, size),
          price = COALESCE(${parsed.data.price ?? null}, price),
          stock = COALESCE(${parsed.data.stock ?? null}, stock),
          is_active = COALESCE(${parsed.data.isActive ?? null}, is_active)
      WHERE id = ${id}
      RETURNING id, product_id, sku, color, size, price, stock, is_active
    `;
    return NextResponse.json({ ok: true, variant });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/duplicate|unique/i.test(message)) return NextResponse.json({ error: "Tổ hợp màu/size hoặc SKU đã tồn tại." }, { status: 409 });
    return NextResponse.json({ error: "Không thể cập nhật biến thể." }, { status: 500 });
  }
}
