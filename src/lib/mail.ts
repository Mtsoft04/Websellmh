import nodemailer from "nodemailer";
import type { NeonQueryFunction } from "@neondatabase/serverless";

export const primaryEmail = "mtsoft2026@gmail.com";

function page(path: string) {
  const origin =
    process.env.APP_URL ||
    process.env.AUTH_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
      : "http://localhost:3000");
  return new URL(path, origin).href;
}

export async function sendMail(to: string, subject: string, text: string) {
  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASS: pass } = process.env;
  if (!host || !user || !pass) return false;
  const port = Number(process.env.SMTP_PORT || 587);
  try {
    const transport = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      requireTLS: true,
      auth: { user, pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 12000,
    });
    const result = await transport.sendMail({
      from: { name: "ShopSell", address: user },
      to: { name: "", address: to },
      subject,
      text,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    return result.accepted.length > 0;
  } catch {
    return false;
  }
}

export async function notifyShop(
  sql: NeonQueryFunction<false, false>,
  id: string,
  status: "pending" | "approved",
) {
  const [row] = await sql`
 UPDATE shops s SET mail_attempt_at=now() FROM users u
 WHERE s.id=${id} AND s.owner_id=u.id AND s.status=${status} AND s.mail_sent_at IS NULL
 AND (s.mail_attempt_at IS NULL OR s.mail_attempt_at<now()-interval '1 minute')
 RETURNING s.name,s.slug,coalesce(s.contact_email,u.email::text) AS email,s.mail_attempt_at::text AS attempt`;
  if (!row) return false;
  const name = String(row.name).replace(/[\r\n]/g, " ");
  const sent =
    status === "pending"
      ? await sendMail(
          primaryEmail,
          "ShopSell • Có yêu cầu mở shop mới",
          `Shop: ${name}\nMã shop: ${id} • ${row.slug}\nLiên hệ: ${row.email}\n\nĐăng nhập để duyệt hoặc tạm khóa shop:\n${page("/admin")}`,
        )
      : Boolean(row.email) &&
        (await sendMail(
          row.email,
          "ShopSell • Shop đã được duyệt",
          `Chúc mừng! Shop ${name} đã được duyệt thành công. Bạn có thể đăng sản phẩm và tạo voucher tại ${page("/nguoi-ban")}`,
        ));
  if (sent)
    await sql`UPDATE shops SET mail_sent_at=now() WHERE id=${id} AND status=${status} AND mail_attempt_at=${row.attempt}::timestamptz`;
  return sent;
}
