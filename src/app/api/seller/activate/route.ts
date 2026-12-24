import { auth } from "@/auth";
import { neon } from "@neondatabase/serverless";
import { createHash } from "node:crypto";
export async function POST(req: Request) {
  const uid = (await auth())?.user?.id;
  if (!uid)
    return Response.json(
      { error: "Vui lòng đăng nhập bằng email được mời." },
      { status: 401 },
    );
  const b = await req.json().catch(() => null);
  if (
    typeof b?.slug !== "string" ||
    typeof b.token !== "string" ||
    !/^\w{64}$/.test(b.token)
  )
    return Response.json({ error: "Liên kết không hợp lệ." }, { status: 400 });
  const sql = neon(process.env.DATABASE_URL!);
  try {
    const [shop] = await sql`WITH accepted AS (
 DELETE FROM branch_invites i USING users u WHERE u.customer_shop_id IS NULL AND u.id=${uid} AND u.status='active' AND u.email=i.email AND i.slug=${b.slug} AND i.expires_at>now() AND i.token_hash=${createHash("sha256").update(b.token).digest("hex")} RETURNING i.*),
 grant_role AS (INSERT INTO user_roles(user_id,role) SELECT ${uid},'seller' FROM accepted ON CONFLICT DO NOTHING)
 INSERT INTO shops(owner_id,name,slug,contact_email,status,mail_sent_at) SELECT ${uid},name,slug,email,'approved',now() FROM accepted RETURNING slug`;
    if (shop) return Response.json({ shop });
  } catch {
    return Response.json(
      { error: "Tài khoản hoặc đường dẫn đã có shop." },
      { status: 409 },
    );
  }
  return Response.json(
    { error: "Lời mời đã hết hạn, đã dùng hoặc không đúng tài khoản." },
    { status: 403 },
  );
}
