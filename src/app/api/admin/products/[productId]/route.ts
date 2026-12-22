import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";

const updateSchema = z.object({
  status: z.enum(["draft", "active", "hidden", "banned"]),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ productId: string }> }) {
  const result = await requireAdmin();
  if (result.error || !result.sql) return NextResponse.json({ error: result.error }, { status: result.status });
  const { productId } = await params;
  const id = Number(productId);
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "Sản phẩm không hợp lệ." }, { status: 400 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 }); }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const [product] = await result.sql`
    UPDATE products SET status = ${parsed.data.status}, updated_at = now()
    WHERE id = ${id} RETURNING id, name, status
  `;
  if (!product) return NextResponse.json({ error: "Không tìm thấy sản phẩm." }, { status: 404 });
  return NextResponse.json({ ok: true, product });
}
