import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";

const categorySchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  parentId: z.coerce.number().int().positive().nullable().optional(),
});

export async function GET() {
  const result = await requireAdmin();
  if (result.error || !result.sql)
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  const categories =
    await result.sql`SELECT id::text, parent_id::text, name, slug,(SELECT count(*)::int FROM products WHERE category_id=c.id) AS products FROM categories c WHERE c.shop_id IS NULL ORDER BY name`;
  return NextResponse.json({ categories });
}

export async function POST(request: Request) {
  const result = await requireAdmin();
  if (result.error || !result.sql)
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu không hợp lệ." },
      { status: 400 },
    );
  }
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message },
      { status: 400 },
    );
  if (
    parsed.data.parentId &&
    !(
      await result.sql`SELECT id FROM categories WHERE id=${parsed.data.parentId} AND shop_id IS NULL`
    ).length
  )
    return Response.json(
      { error: "Danh mục cha không hợp lệ." },
      { status: 400 },
    );
  try {
    const [category] = await result.sql`
      INSERT INTO categories (parent_id, name, slug)
      VALUES (${parsed.data.parentId ?? null}, ${parsed.data.name}, ${parsed.data.slug})
      RETURNING id::text, parent_id::text, name, slug
    `;
    return NextResponse.json({ ok: true, category }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/duplicate|unique/i.test(message))
      return NextResponse.json(
        { error: "Slug danh mục đã tồn tại." },
        { status: 409 },
      );
    return NextResponse.json(
      { error: "Không thể tạo danh mục." },
      { status: 500 },
    );
  }
}
