import { auth } from "@/auth";
import { neon } from "@neondatabase/serverless";
import { z } from "zod";
async function handle(req: Request) {
  const uid = (await auth())?.user?.id;
  const slug = new URL(req.url).searchParams.get("shop");
  if (!uid || !slug)
    return Response.json({ error: "Cần đăng nhập." }, { status: 401 });
  const sql = neon(process.env.DATABASE_URL!);
  const [shop] =
    await sql`SELECT s.id FROM shops s JOIN users u ON u.id=${uid} AND u.status='active' WHERE s.slug=${slug} AND s.status='approved' AND (account_shop(u.id) IS NULL OR account_shop(u.id)=s.id) AND (s.owner_id=u.id OR EXISTS(SELECT FROM shop_stock_staff a WHERE a.shop_id=s.id AND a.user_id=u.id))`;
  if (!shop)
    return Response.json(
      { error: "Không có quyền truy cập kho." },
      { status: 403 },
    );
  if (req.method === "GET") {
    const items =
      await sql`SELECT v.id::text,p.name,v.color,v.size,v.stock FROM product_variants v JOIN products p ON v.product_id=p.id WHERE p.shop_id=${shop.id} ORDER BY p.name,v.id`;
    return Response.json({ items });
  }
  const parsed = z
    .object({
      id: z.string().regex(/^\d{1,18}$/),
      stock: z.number().int().min(0).max(2147483647),
      previous: z.number().int(),
    })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "Số lượng không hợp lệ." }, { status: 400 });
  const { id, stock, previous } = parsed.data;
  const [row] =
    await sql`UPDATE product_variants v SET stock=${stock} FROM products p WHERE p.id=v.product_id AND p.shop_id=${shop.id} AND v.id=${id} AND v.stock=${previous} RETURNING v.stock`;
  return row
    ? Response.json(row)
    : Response.json(
        {
          error:
            "Tồn kho đã thay đổi hoặc bạn không có quyền. Tải lại để kiểm tra.",
        },
        { status: 409 },
      );
}
export { handle as GET, handle as PATCH };
