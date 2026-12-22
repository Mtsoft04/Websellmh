import bcrypt from "bcryptjs";
import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { z } from "zod";

const registerSchema = z.object({
  username: z.string().trim().min(3).max(50).regex(/^[a-zA-Z0-9_.-]+$/),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(72),
  fullName: z.string().trim().min(1).max(150).optional(),
});

export async function POST(request: Request) {
  const url = process.env.DATABASE_URL;
  if (!url) return NextResponse.json({ error: "DATABASE_URL chưa được cấu hình." }, { status: 500 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const sql = neon(url);
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  try {
    const [user] = await sql`
      INSERT INTO users (username, email, password_hash, full_name)
      VALUES (${parsed.data.username}, ${parsed.data.email}, ${passwordHash}, ${parsed.data.fullName ?? null})
      RETURNING id
    `;
    await sql`INSERT INTO user_roles (user_id, role) VALUES (${user.id}, 'customer') ON CONFLICT DO NOTHING`;
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/duplicate|unique/i.test(message)) {
      return NextResponse.json({ error: "Tên đăng nhập hoặc email đã tồn tại." }, { status: 409 });
    }
    return NextResponse.json({ error: "Không thể tạo tài khoản." }, { status: 500 });
  }
}
