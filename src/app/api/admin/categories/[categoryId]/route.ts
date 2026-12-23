import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";

const updateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  parentId: z.coerce.number().int().positive().nullable().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ categoryId: string }> },
) {
  const result = await requireAdmin();
  if (result.error || !result.sql)
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  const { categoryId } = await params;
  const id = Number(categoryId);
  if (!Number.isSafeInteger(id) || id <= 0)
    return NextResponse.json(
      { error: "Danh mục không hợp lệ." },
      { status: 400 },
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
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message },
      { status: 400 },
    );
  if (parsed.data.parentId === id)
    return NextResponse.json(
      { error: "Danh mục không thể là cha của chính nó." },
      { status: 400 },
    );
  try {
    const [category] = await result.sql`
      WITH RECURSIVE descendants AS (
        SELECT id FROM categories WHERE id=${id}
        UNION SELECT c.id FROM categories c JOIN descendants d ON c.parent_id=d.id
      )
      UPDATE categories SET parent_id = ${parsed.data.parentId ?? null}, name = ${parsed.data.name}, slug = ${parsed.data.slug}
      WHERE shop_id IS NULL AND id = ${id} AND (${parsed.data.parentId ?? null}::bigint IS NULL OR EXISTS(SELECT FROM categories WHERE id=${parsed.data.parentId ?? null} AND shop_id IS NULL)) AND NOT EXISTS (SELECT FROM descendants WHERE id=${parsed.data.parentId ?? null}) RETURNING id::text, parent_id::text, name, slug
    `;
    if (!category && parsed.data.parentId) {
      const [exists] =
        await result.sql`SELECT id FROM categories WHERE id=${id}`;
      if (exists)
        return NextResponse.json(
          { error: "Không thể chọn danh mục con làm danh mục cha." },
          { status: 409 },
        );
    }
    if (!category)
      return NextResponse.json(
        { error: "Không tìm thấy danh mục." },
        { status: 404 },
      );
    return NextResponse.json({ ok: true, category });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/duplicate|unique/i.test(message))
      return NextResponse.json(
        { error: "Slug danh mục đã tồn tại." },
        { status: 409 },
      );
    return NextResponse.json(
      { error: "Không thể cập nhật danh mục." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ categoryId: string }> },
) {
  const result = await requireAdmin();
  if (result.error || !result.sql)
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  const { categoryId } = await params;
  const id = Number(categoryId);
  if (!Number.isSafeInteger(id) || id <= 0)
    return NextResponse.json(
      { error: "Danh mục không hợp lệ." },
      { status: 400 },
    );
  const [reference] = await result.sql`
    SELECT EXISTS (
      SELECT 1 FROM categories WHERE parent_id = ${id}
      UNION ALL
      SELECT 1 FROM products WHERE category_id = ${id}
    ) AS in_use
  `;
  if (reference?.in_use)
    return NextResponse.json(
      { error: "Không thể xóa danh mục đang được sử dụng." },
      { status: 409 },
    );
  const [category] =
    await result.sql`DELETE FROM categories WHERE shop_id IS NULL AND id = ${id} RETURNING id`;
  if (!category)
    return NextResponse.json(
      { error: "Không tìm thấy danh mục." },
      { status: 404 },
    );
  return NextResponse.json({ ok: true });
}
