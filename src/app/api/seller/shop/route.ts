import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSeller } from "@/lib/seller";
import { neon } from "@neondatabase/serverless";

const createSchema = z.object({
  name: z.string().trim().min(2).max(150),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().max(5000).optional(),
});

export async function POST(request: Request) {
  const session = await (await import("@/auth")).auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 }); }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const url = process.env.DATABASE_URL;
  if (!url) return NextResponse.json({ error: "DATABASE_URL chưa được cấu hình." }, { status: 500 });
  const sql = neon(url);
  try {
    await sql`INSERT INTO user_roles (user_id, role) VALUES (${Number(userId)}, 'seller') ON CONFLICT DO NOTHING`;
    const [shop] = await sql`
      INSERT INTO shops (owner_id, name, slug, description)
      VALUES (${Number(userId)}, ${parsed.data.name}, ${parsed.data.slug}, ${parsed.data.description ?? null})
      RETURNING id, name, slug, status
    `;
    return NextResponse.json({ ok: true, shop }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/duplicate|unique/i.test(message)) return NextResponse.json({ error: "Slug hoặc shop của tài khoản đã tồn tại." }, { status: 409 });
    return NextResponse.json({ error: "Không thể tạo shop." }, { status: 500 });
  }
}

export async function GET() {
  const result = await requireSeller();
  if (result.error || !result.sql) return NextResponse.json({ error: result.error }, { status: result.status });
  const [shop] = await result.sql`
    SELECT id, name, slug, description, logo_url, status, created_at
    FROM shops WHERE owner_id = ${Number(result.userId)}
  `;
  return NextResponse.json({ shop: shop ?? null });
}
