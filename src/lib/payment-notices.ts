import { neon } from "@neondatabase/serverless";
import { sendMail } from "@/lib/mail";

export async function deliverNotice(id: string) {
  try {
    const sql = neon(process.env.DATABASE_URL!);
    const [row] =
      await sql`UPDATE payment_notifications SET attempted_at=now() WHERE id=${id}
 AND sent_at IS NULL AND (attempted_at IS NULL OR attempted_at<now()-interval '2 minutes')
 RETURNING title,message,email`;
    if (!row || !(await sendMail(row.email, row.title, row.message)))
      return false;
    await sql`UPDATE payment_notifications SET sent_at=now() WHERE id=${id}`;
    return true;
  } catch {
    return false;
  }
}
