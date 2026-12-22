import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";

export async function GET() {
  const result = await requireAdmin();
  if (result.error || !result.sql) return NextResponse.json({ error: result.error }, { status: result.status });
  const shops = await result.sql`
    SELECT id, owner_id, name, slug, status, created_at FROM shops ORDER BY created_at DESC
  `;
  return NextResponse.json({ shops });
}

const updateSchema = z.object({
  shopId: z.coerce.number().int().positive(),
  status: z.enum(["pending", "approved", "suspended"]),
});

export async function PATCH(request: Request) {
  const result = await requireAdmin();
  if (result.error || !result.sql) return NextResponse.json({ error: result.error }, { status: result.status });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 }); }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const [shop] = await result.sql`
    UPDATE shops SET status = ${parsed.data.status} WHERE id = ${parsed.data.shopId}
    RETURNING id, name, slug, status
  `;
  if (!shop) return NextResponse.json({ error: "Không tìm thấy shop." }, { status: 404 });
  return NextResponse.json({ ok: true, shop });
}
