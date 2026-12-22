import { neon } from "@neondatabase/serverless";
import { auth } from "@/auth";

export async function requireSeller() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { session: null, userId: null, sql: null, error: "Bạn cần đăng nhập.", status: 401 } as const;

  const url = process.env.DATABASE_URL;
  if (!url) return { session, userId, sql: null, error: "DATABASE_URL chưa được cấu hình.", status: 500 } as const;
  const sql = neon(url);
  const [role] = await sql`
    SELECT 1 FROM user_roles WHERE user_id = ${Number(userId)} AND role = 'seller'
  `;
  if (!role) return { session, userId, sql, error: "Tài khoản chưa có quyền người bán.", status: 403 } as const;
  return { session, userId, sql, error: null, status: 200 } as const;
}
