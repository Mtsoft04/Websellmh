import { requireSeller } from "@/lib/seller";
import { z } from "zod";

const schema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,24}$/),
  percent: z.coerce.number().int().min(1).max(100),
  minimum: z.coerce.number().int().min(0).max(999999999999),
  audience: z.enum(["all", "followers", "buyers"]),
  days: z.coerce.number().int().min(1).max(365),
});
export async function GET() {
  const r = await requireSeller();
  if (!r.sql || r.error)
    return Response.json({ error: r.error }, { status: r.status });
  const vouchers =
    await r.sql`SELECT v.*, (SELECT count(*) FROM voucher_uses u WHERE u.voucher_id=v.id) AS used FROM shop_vouchers v WHERE shop_id=${r.shopId} ORDER BY id DESC`;
  return Response.json({ vouchers });
}
export async function POST(request: Request) {
  const r = await requireSeller();
  if (!r.sql || r.error)
    return Response.json({ error: r.error }, { status: r.status });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { error: "Kiểm tra mã voucher, mức giảm và thời hạn." },
      { status: 400 },
    );
  const v = parsed.data;
  const [created] =
    await r.sql`INSERT INTO shop_vouchers(shop_id,code,percent,minimum,audience,expires_at)
 VALUES(${r.shopId},${v.code},${v.percent},${v.minimum},${v.audience},now()+make_interval(days=>${v.days}))
 ON CONFLICT(code) DO NOTHING RETURNING id`;
  return created
    ? Response.json(created, { status: 201 })
    : Response.json(
        { error: "Mã đã tồn tại. Hãy chọn mã khác." },
        { status: 409 },
      );
}
export async function PATCH(request: Request) {
  const r = await requireSeller();
  if (!r.sql || r.error)
    return Response.json({ error: r.error }, { status: r.status });
  const id = z.coerce
    .number()
    .int()
    .positive()
    .safeParse((await request.json().catch(() => null))?.id);
  if (!id.success) return new Response(null, { status: 400 });
  const [row] =
    await r.sql`UPDATE shop_vouchers SET active=false WHERE id=${id.data} AND shop_id=${r.shopId} RETURNING id`;
  return row
    ? Response.json(row)
    : Response.json({ error: "Không tìm thấy mã." }, { status: 404 });
}
