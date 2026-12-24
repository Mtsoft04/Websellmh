import { auth } from "@/auth";
import { neon } from "@neondatabase/serverless";
import { deliverNotice } from "@/lib/payment-notices";
export async function GET() {
  const uid = (await auth())?.user?.id;
  if (!uid) return new Response(null, { status: 401 });
  const sql = neon(process.env.DATABASE_URL!);
  const notices =
    await sql`SELECT n.id::text,n.title,n.message,n.kind,n.read_at,n.created_at,p.order_id::text AS order_id,n.sent_at,s.order_manager_id=n.user_id AS managed
 FROM payment_notifications n JOIN payments p ON p.id=n.payment_id JOIN shop_orders so ON so.id=p.shop_order_id JOIN shops s ON s.id=so.shop_id WHERE (s.id=account_shop(n.user_id) OR s.order_manager_id=n.user_id) AND n.user_id=${uid} ORDER BY n.id DESC LIMIT 40`;
  return Response.json(
    { notices },
    { headers: { "Cache-Control": "private,no-store" } },
  );
}
export async function PATCH(req: Request) {
  const uid = (await auth())?.user?.id;
  if (!uid) return new Response(null, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!/^\d{1,18}$/.test(body?.id)) return new Response(null, { status: 400 });
  const sql = neon(process.env.DATABASE_URL!);
  const [row] =
    await sql`UPDATE payment_notifications SET read_at=coalesce(read_at,now()) WHERE user_id=${uid} AND id=${body.id}
    AND EXISTS (SELECT FROM payments p JOIN shop_orders so ON so.id=p.shop_order_id JOIN shops s ON s.id=so.shop_id WHERE p.id=payment_notifications.payment_id AND (s.id=account_shop(${uid}) OR s.order_manager_id=${uid}))
    RETURNING id,sent_at`;
  if (!row) return new Response(null, { status: 404 });
  if (!row.sent_at) await deliverNotice(row.id);
  return Response.json({ ok: true });
}
