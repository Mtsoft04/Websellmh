import bcrypt from "bcryptjs";
import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { z } from "zod";

const sendSchema = z.object({
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/),
  purpose: z.enum(["register", "login", "reset_password"]).default("login"),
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
  const parsed = sendSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Số điện thoại không hợp lệ." }, { status: 400 });

  const sql = neon(url);
  const [recent] = await sql`
    SELECT COUNT(*)::int AS count
    FROM otp_codes
    WHERE phone = ${parsed.data.phone} AND created_at > now() - interval '10 minutes'
  `;
  if ((recent?.count ?? 0) >= 5) {
    return NextResponse.json({ error: "Bạn đã gửi OTP quá nhiều lần. Vui lòng thử lại sau." }, { status: 429 });
  }

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const codeHash = await bcrypt.hash(code, 10);
  await sql`
    INSERT INTO otp_codes (phone, code_hash, purpose, expires_at)
    VALUES (${parsed.data.phone}, ${codeHash}, ${parsed.data.purpose}, now() + interval '5 minutes')
  `;
  if (process.env.NODE_ENV !== "production") {
    console.log(`[OTP DEV] ${parsed.data.phone}: ${code}`);
  }
  return NextResponse.json({ ok: true });
}
