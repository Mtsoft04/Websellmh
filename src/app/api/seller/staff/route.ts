import { requireSeller } from "@/lib/seller";
import { z } from "zod";
export async function GET() {
  const r = await requireSeller();
  if (!r.sql || r.error)
    return Response.json({ error: r.error }, { status: r.status });
  const staff =
    await r.sql`SELECT u.email FROM shop_stock_staff a JOIN users u ON u.id=a.user_id WHERE a.shop_id=${r.shopId}`;
  return Response.json({ staff });
}
async function change(req: Request) {
  const r = await requireSeller();
  if (!r.sql || r.error)
    return Response.json({ error: r.error }, { status: r.status });
  const email = z
    .string()
    .trim()
    .email()
    .safeParse((await req.json().catch(() => null))?.email);
  if (!email.success)
    return Response.json({ error: "Email không hợp lệ." }, { status: 400 });
  const [row] =
    req.method === "DELETE"
      ? await r.sql`DELETE FROM shop_stock_staff a USING users u WHERE a.user_id=u.id AND a.shop_id=${r.shopId} AND u.email=${email.data} RETURNING a.user_id`
      : await r.sql`INSERT INTO shop_stock_staff(shop_id,user_id) SELECT ${r.shopId},id FROM users WHERE (account_shop(id) IS NULL OR account_shop(id)=${r.shopId}) AND email=${email.data} AND email_verified_at IS NOT NULL AND status='active' AND id<>${r.userId} ON CONFLICT DO NOTHING RETURNING user_id`;
  return row
    ? Response.json({ ok: true })
    : Response.json(
        { error: "Kiểm tra email đã xác minh và quyền hiện tại." },
        { status: 409 },
      );
}
export { change as POST, change as DELETE };
