import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { requireSeller } from "@/lib/seller";

export async function POST(request: Request, { params }: { params: Promise<{ productId: string }> }) {
  const result = await requireSeller();
  if (result.error || !result.sql) return NextResponse.json({ error: result.error }, { status: result.status });
  const { productId } = await params;
  const id = Number(productId);
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "Product không hợp lệ." }, { status: 400 });

  const [owned] = await result.sql`
    SELECT p.id FROM products p JOIN shops s ON s.id = p.shop_id
    WHERE p.id = ${id} AND s.owner_id = ${Number(result.userId)}
  `;
  if (!owned) return NextResponse.json({ error: "Không tìm thấy sản phẩm." }, { status: 404 });

  const form = await request.formData();
  const file = form.get("file");
  const color = form.get("color");
  if (!(file instanceof File)) return NextResponse.json({ error: "Thiếu file ảnh." }, { status: 400 });
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return NextResponse.json({ error: "Chỉ hỗ trợ JPEG, PNG, WebP hoặc GIF." }, { status: 400 });
  if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: "Ảnh tối đa 5MB." }, { status: 400 });

  const blob = await put(`products/${id}/${crypto.randomUUID()}-${file.name}`, file, {
    access: "public",
    addRandomSuffix: false,
  });
  const [image] = await result.sql`
    INSERT INTO product_images (product_id, color, url)
    VALUES (${id}, ${typeof color === "string" && color ? color : null}, ${blob.url})
    RETURNING id, product_id, color, url, sort_order
  `;
  return NextResponse.json({ ok: true, image }, { status: 201 });
}
