import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSeller } from "@/lib/seller";

const variantSchema = z.object({
  productId: z.coerce.number().int().positive(),
  sku: z.string().trim().max(64).optional(),
  color: z.string().trim().min(1).max(50),
  size: z.string().trim().min(1).max(20),
  price: z.coerce.number().int().min(0),
  stock: z.coerce.number().int().min(0),
  isActive: z.boolean().default(true),
});

export async function POST(request: Request) {
  const result = await requireSeller();
  if (result.error || !result.sql) return NextResponse.json({ error: result.error }, { status: result.status });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 }); }
  const parsed = variantSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const [owned] = await result.sql`
    SELECT p.id FROM products p JOIN shops s ON s.id = p.shop_id
    WHERE p.id = ${parsed.data.productId} AND s.owner_id = ${Number(result.userId)}
  `;
  if (!owned) return NextResponse.json({ error: "Không tìm thấy sản phẩm." }, { status: 404 });

  try {
    const [variant] = await result.sql`
      INSERT INTO product_variants (product_id, sku, color, size, price, stock, is_active)
      VALUES (${parsed.data.productId}, ${parsed.data.sku ?? null}, ${parsed.data.color}, ${parsed.data.size},
              ${parsed.data.price}, ${parsed.data.stock}, ${parsed.data.isActive})
      RETURNING id, product_id, sku, color, size, price, stock, is_active
    `;
    return NextResponse.json({ ok: true, variant }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/duplicate|unique/i.test(message)) return NextResponse.json({ error: "Tổ hợp màu/size hoặc SKU đã tồn tại." }, { status: 409 });
    return NextResponse.json({ error: "Không thể tạo biến thể." }, { status: 500 });
  }
}
