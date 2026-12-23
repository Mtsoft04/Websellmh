import { randomInt } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";

import { primaryEmail, sendMail } from "@/lib/mail";

export async function POST(request: Request) {
  if (request.headers.get("content-type") !== "application/json")
    return new Response(null, { status: 415 });
  const body = await request.json().catch(() => null);
  if (
    typeof body?.email !== "string" ||
    body.email.trim().toLowerCase() !== primaryEmail
  )
    return Response.json(
      { error: "Email không có quyền quản trị." },
      { status: 403 },
    );
  const code = String(randomInt(10000000, 100000000));
  const sql = neon(process.env.DATABASE_URL!);
  await sql`INSERT INTO users(email,full_name) VALUES(${primaryEmail},'Quản trị ShopSell') ON CONFLICT(email) DO NOTHING`;
  const [challenge] = await sql`INSERT INTO admin_challenges(user_id,code_hash)
 SELECT id,${await bcrypt.hash(code, 10)} FROM users WHERE email=${primaryEmail} AND status='active'
 ON CONFLICT(user_id) DO UPDATE SET code_hash=excluded.code_hash,attempts=0,issued_at=now()
 WHERE admin_challenges.issued_at<now()-interval '1 minute' RETURNING user_id`;
  if (!challenge)
    return Response.json(
      { error: "Vui lòng chờ một phút để gửi lại." },
      { status: 429 },
    );
  const ok = await sendMail(
    primaryEmail,
    "ShopSell • Xác minh quản trị",
    `Mã xác minh của bạn: ${code}. Hiệu lực 10 phút. Không chia sẻ mã này.`,
  );
  return ok
    ? Response.json({ ok })
    : Response.json(
        { error: "Không gửi được mã. Kiểm tra SMTP." },
        { status: 503 },
      );
}
