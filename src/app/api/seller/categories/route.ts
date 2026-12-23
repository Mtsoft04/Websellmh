import { requireSeller } from "@/lib/seller";
import { z } from "zod";
export async function GET() {
  const r = await requireSeller();
  if (!r.sql || r.error)
    return Response.json({ error: r.error }, { status: r.status });
  const categories =
    await r.sql`SELECT id::text,parent_id::text,name,substr(slug,length('shop-'||shop_id||'-')+1) slug,(SELECT count(*)::int FROM products p WHERE p.category_id=c.id) products FROM categories c WHERE shop_id=${r.shopId} ORDER BY name`;
  return Response.json({ categories });
}
async function change(req: Request) {
  const r = await requireSeller();
  if (!r.sql || r.error)
    return Response.json({ error: r.error }, { status: r.status });
  const id = Number(new URL(req.url).searchParams.get("id"));
  const sid = r.shopId;
  const fail = (error: string) => Response.json({ error }, { status: 409 });
  if (req.method !== "POST" && (!Number.isSafeInteger(id) || id < 1))
    return fail("Danh mục không hợp lệ.");
  try {
    if (req.method === "DELETE") {
      const [row] =
        await r.sql`DELETE FROM categories WHERE id=${id} AND shop_id=${sid} RETURNING id`;
      return row
        ? Response.json({ ok: true })
        : fail("Không tìm thấy danh mục.");
    }
    const data = z
      .object({
        name: z.string().trim().min(1).max(100),
        slug: z
          .string()
          .max(94)
          .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
        parentId: z.coerce.number().int().positive().nullish(),
      })
      .safeParse(await req.json().catch(() => null));
    if (!data.success) return fail("Kiểm tra tên và đường dẫn danh mục.");
    const { name, slug, parentId } = data.data;
    const key = "shop-" + sid + "-" + slug;
    const [row] =
      req.method === "POST"
        ? await r.sql`INSERT INTO categories(shop_id,parent_id,name,slug) SELECT ${sid},${parentId ?? null},${name},${key} WHERE ${parentId ?? null}::bigint IS NULL OR EXISTS(SELECT FROM categories WHERE id=${parentId ?? null} AND shop_id=${sid}) RETURNING id::text,parent_id::text,name`
        : await r.sql`WITH RECURSIVE tree AS (SELECT id FROM categories WHERE id=${id} AND shop_id=${sid} UNION SELECT c.id FROM categories c JOIN tree t ON c.parent_id=t.id)
 UPDATE categories SET name=${name},slug=${key},parent_id=${parentId ?? null} WHERE shop_id=${sid} AND id=${id} AND (${parentId ?? null}::bigint IS NULL OR EXISTS(SELECT FROM categories WHERE id=${parentId ?? null} AND shop_id=${sid} AND id NOT IN (SELECT id FROM tree))) RETURNING id::text,parent_id::text,name`;
    return row
      ? Response.json({ category: { ...row, slug } })
      : fail("Danh mục hoặc danh mục cha không hợp lệ.");
  } catch {
    return fail("Danh mục đã được dùng hoặc trùng đường dẫn.");
  }
}
export { change as POST, change as PATCH, change as DELETE };
