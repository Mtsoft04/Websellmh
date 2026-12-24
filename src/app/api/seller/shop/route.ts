import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { notifyShop } from "@/lib/mail";
import { neon } from "@neondatabase/serverless";

const createSchema = z.object({
  name: z.string().trim().min(2).max(150),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(180)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  email: z.string().trim().email().max(255),
  description: z.string().trim().max(5000).optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId)
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu không hợp lệ." },
      { status: 400 },
    );
  }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message },
      { status: 400 },
    );

  const url = process.env.DATABASE_URL;
  if (!url)
    return NextResponse.json(
      { error: "DATABASE_URL chưa được cấu hình." },
      { status: 500 },
    );
  const sql = neon(url);
  try {
    const [shop] = await sql`
      WITH created AS (
      INSERT INTO shops(owner_id,name,slug,description,contact_email)
      SELECT id,${parsed.data.name},${parsed.data.slug},${parsed.data.description ?? null},${parsed.data.email}
      FROM users WHERE customer_shop_id IS NULL AND id=${userId} AND status='active' AND NOT EXISTS(SELECT FROM branch_invites WHERE slug=${parsed.data.slug} AND expires_at>now())
      RETURNING id,owner_id,name,slug,status
      ), granted AS (INSERT INTO user_roles(user_id,role) SELECT owner_id,'seller' FROM created ON CONFLICT DO NOTHING)
      SELECT * FROM created`;
    if (!shop)
      return Response.json(
        { error: "Tài khoản chưa hoạt động." },
        { status: 403 },
      );
    const sent = await notifyShop(sql, shop.id, "pending").catch(() => false);
    return NextResponse.json({ ok: true, shop, sent }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/duplicate|unique/i.test(message))
      return NextResponse.json(
        { error: "Slug hoặc shop của tài khoản đã tồn tại." },
        { status: 409 },
      );
    return NextResponse.json({ error: "Không thể tạo shop." }, { status: 500 });
  }
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id)
    return Response.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  const sql = neon(process.env.DATABASE_URL!);
  const [customer] =
    await sql`SELECT customer_shop_id FROM users WHERE id=${session.user.id} AND customer_shop_id IS NOT NULL`;
  if (customer)
    return Response.json(
      { error: "Tài khoản khách không có quyền quản lý shop." },
      { status: 403 },
    );
  const [shop] =
    await sql`SELECT s.appearance,s.id,s.name,s.slug,s.description,s.status,s.logo_url,s.cover_url,s.created_at,s.contact_email,s.mail_sent_at,
 (SELECT count(*) FROM shop_followers f WHERE f.shop_id=s.id) AS followers
 FROM shops s WHERE owner_id=${session.user.id}`;
  return Response.json({ shop: shop ?? null, email: session.user.email });
}

export async function PATCH() {
  const session = await auth();
  if (!session?.user?.id) return new Response(null, { status: 401 });
  const sql = neon(process.env.DATABASE_URL!);
  const [shop] =
    await sql`SELECT id FROM shops WHERE owner_id=${session.user.id} AND status='pending'`;
  if (!shop)
    return Response.json(
      { error: "Không có yêu cầu đang chờ." },
      { status: 404 },
    );
  return Response.json({ sent: await notifyShop(sql, shop.id, "pending") });
}
