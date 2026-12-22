import { neon } from "@neondatabase/serverless";
import { auth } from "@/auth";

export async function requireAdmin() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { error: "Bạn cần đăng nhập.", status: 401, sql: null } as const;
  const url = process.env.DATABASE_URL;
  if (!url) return { error: "DATABASE_URL chưa được cấu hình.", status: 500, sql: null } as const;
  const sql = neon(url);
  const [role] = await sql`
    SELECT 1 FROM user_roles WHERE user_id = ${Number(userId)} AND role = 'admin'
  `;
  if (!role) return { error: "Không có quyền quản trị.", status: 403, sql: null } as const;
  return { error: null, status: 200, sql } as const;
}
