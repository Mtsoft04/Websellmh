import { requireAdmin } from "@/lib/admin";
import { sendMail } from "@/lib/mail";
import { randomBytes, createHash } from "node:crypto";
import { z } from "zod";
export async function POST(req: Request) {
  const r = await requireAdmin();
  if (!r.sql || r.error)
    return Response.json({ error: r.error }, { status: r.status });
  const data = z
    .object({
      name: z.string().trim().min(2).max(150),
      slug: z
        .string()
        .min(2)
        .max(180)
        .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
      email: z.string().trim().email().max(255),
    })
    .safeParse(await req.json().catch(() => null));
  if (!data.success)
    return Response.json(
      { error: "Kiểm tra tên, email và đường dẫn." },
      { status: 400 },
    );
  const { name, slug, email } = data.data;
  const token = randomBytes(32).toString("hex");
  const [invite] =
    await r.sql`INSERT INTO branch_invites(slug,name,email,token_hash,expires_at)
 SELECT ${slug},${name},${email},${createHash("sha256").update(token).digest("hex")},now()+interval '48 hours'
 WHERE NOT EXISTS(SELECT FROM shops s JOIN users u ON s.owner_id=u.id WHERE s.slug=${slug} OR u.email=${email})
 ON CONFLICT(slug) DO UPDATE SET name=excluded.name,email=excluded.email,token_hash=excluded.token_hash,expires_at=excluded.expires_at RETURNING slug`;
  if (!invite)
    return Response.json(
      { error: "Tên đường dẫn hoặc chủ shop đã có chi nhánh." },
      { status: 409 },
    );
  const base =
    (process.env.VERCEL_ENV === "production" &&
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
      : undefined) ||
    process.env.APP_URL ||
    process.env.AUTH_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
      : "http://localhost:3000");
  const sent = await sendMail(
    email,
    "ShopSell · Kích hoạt " + name,
    "Đăng nhập ShopSell bằng " +
      email +
      " rồi mở liên kết sau trong 48 giờ để nhận quyền quản lý chi nhánh " +
      name +
      ". Không chia sẻ liên kết này.\n" +
      new URL("/shop/" + slug + "/admin#invite=" + token, base),
  );
  return Response.json({ sent, slug });
}
