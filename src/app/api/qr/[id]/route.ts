import { auth } from "@/auth";
import { neon } from "@neondatabase/serverless";
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const uid = (await auth())?.user?.id;
  if (!uid) return new Response(null, { status: 401 });
  const { id } = await params;
  if (!/^\d{1,18}$/.test(id)) return new Response(null, { status: 400 });
  const sql = neon(process.env.DATABASE_URL!);
  const [row] =
    await sql`SELECT encode(a.qr,'base64') AS data FROM shop_payment_accounts a JOIN shops s ON s.id=a.shop_id
 WHERE a.id=${id} AND (s.owner_id=${uid} OR EXISTS(SELECT FROM payments p JOIN orders o ON o.id=p.order_id
 WHERE p.account_id=a.id AND s.id=account_shop(o.user_id) AND o.user_id=${uid} AND p.status='pending' AND p.reported_at IS NULL))`;
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(Buffer.from(row.data, "base64")), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private,no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
