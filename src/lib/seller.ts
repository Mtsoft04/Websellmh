import { neon } from "@neondatabase/serverless";
import { auth } from "@/auth";

export async function requireSeller() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId)
    return {
      session: null,
      userId: null,
      sql: null,
      error: "Bạn cần đăng nhập.",
      status: 401,
    } as const;

  const url = process.env.DATABASE_URL;
  if (!url)
    return {
      session,
      userId,
      sql: null,
      error: "DATABASE_URL chưa được cấu hình.",
      status: 500,
    } as const;
  const sql = neon(url);
  const [role] = await sql`
    SELECT s.id FROM shops s JOIN users u ON u.id=s.owner_id JOIN user_roles r ON r.user_id=u.id
    WHERE u.id=${Number(userId)} AND u.status='active' AND r.role='seller' AND s.status='approved'
  `;
  if (!role)
    return {
      session,
      userId,
      sql,
      error: "Shop chưa được duyệt hoặc đã bị khóa.",
      status: 403,
    } as const;
  return {
    session,
    userId,
    sql,
    shopId: role.id,
    error: null,
    status: 200,
  } as const;
}
