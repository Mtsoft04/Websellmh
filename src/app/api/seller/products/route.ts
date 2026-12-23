import sharp from "sharp";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSeller } from "@/lib/seller";

const productSchema = z.object({
  variants: z
    .array(
      z.object({
        color: z.string().trim().min(1).max(50),
        size: z.string().trim().min(1).max(20),
        price: z.coerce.number().int().positive().max(999999999999),
        stock: z.coerce.number().int().min(0).max(2147483647),
      }),
    )
    .min(1)
    .max(30)
    .optional(),
  categoryId: z.coerce.number().int().positive(),
  brandId: z.coerce.number().int().positive().nullable().optional(),
  name: z.string().trim().min(2).max(255),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(280)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().max(10000).optional(),
  material: z.string().trim().max(100).optional(),
  gender: z.enum(["male", "female", "unisex", "kids"]).optional(),
  status: z.enum(["draft", "active", "hidden"]).default("draft"),
});

export async function GET() {
  const result = await requireSeller();
  if (result.error || !result.sql)
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  const products = await result.sql`
    SELECT p.id, p.name, p.slug, p.status, p.category_id, p.updated_at,
    (SELECT min(price) FROM product_variants WHERE product_id=p.id AND is_active) AS price,
    (SELECT sum(stock) FROM product_variants WHERE product_id=p.id AND is_active) AS stock
    FROM products p JOIN shops s ON s.id = p.shop_id
    WHERE s.owner_id = ${Number(result.userId)}
    ORDER BY p.updated_at DESC
  `;
  const categories =
    await result.sql`SELECT id,name FROM categories WHERE (shop_id IS NULL OR shop_id=${result.shopId}) AND slug NOT IN ('giay','balo','dong-ho') ORDER BY name`;
  return NextResponse.json({ products, categories });
}

export async function POST(request: Request) {
  const result = await requireSeller();
  if (result.error || !result.sql)
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  let body: unknown;
  const pictures: { id: string; data: string }[] = [];
  try {
    if (
      request.headers.get("content-type")?.startsWith("multipart/form-data")
    ) {
      const form = await request.formData();
      body = JSON.parse(String(form.get("product")));
      const files = form.getAll("photos");
      if (!files.length || files.length > 5) throw Error();
      for (const file of files) {
        if (
          !(file instanceof File) ||
          file.size > 4000000 ||
          !["image/png", "image/jpeg", "image/webp"].includes(file.type)
        )
          throw Error();
        const image = sharp(Buffer.from(await file.arrayBuffer()), {
          limitInputPixels: 25000000,
        });
        if (!["jpeg", "png", "webp"].includes((await image.metadata()).format))
          throw Error();
        const buffer = await image
          .rotate()
          .resize(1280, 1280, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer();
        pictures.push({
          id: crypto.randomUUID(),
          data: buffer.toString("base64"),
        });
      }
    } else body = await request.json();
  } catch {
    return Response.json(
      { error: "Cần 1–5 ảnh JPG, PNG hoặc WebP hợp lệ, tối đa 4 MB mỗi ảnh." },
      { status: 400 },
    );
  }
  const parsed = productSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message },
      { status: 400 },
    );

  if (
    !(
      await result.sql`SELECT id FROM categories WHERE id=${parsed.data.categoryId} AND (shop_id IS NULL OR shop_id=${result.shopId})`
    ).length
  )
    return Response.json(
      { error: "Danh mục không thuộc chi nhánh." },
      { status: 403 },
    );
  const [shop] = await result.sql`
    SELECT id, status FROM shops WHERE owner_id = ${Number(result.userId)}
  `;
  if (!shop)
    return NextResponse.json({ error: "Bạn chưa có shop." }, { status: 404 });
  if (parsed.data.status === "active" && shop.status !== "approved") {
    return NextResponse.json(
      { error: "Shop phải được duyệt trước khi bán sản phẩm." },
      { status: 403 },
    );
  }

  try {
    const [product] = await result.sql`
      WITH product AS (INSERT INTO products (shop_id, category_id, brand_id, name, slug, description, material, gender, status)
      VALUES (
        ${shop.id}, ${parsed.data.categoryId}, ${parsed.data.brandId ?? null},
        ${parsed.data.name}, ${parsed.data.slug}, ${parsed.data.description ?? null},
        ${parsed.data.material ?? null}, ${parsed.data.gender ?? null}, ${parsed.data.status}
      )
      RETURNING id, name, slug, status),
      variants AS (
        INSERT INTO product_variants(product_id,color,size,price,stock)
        SELECT product.id,v.color,v.size,v.price,v.stock FROM product CROSS JOIN
        jsonb_to_recordset(${JSON.stringify(parsed.data.variants ?? [])}::jsonb) AS v(color text,size text,price bigint,stock integer)
      ), media AS (
        INSERT INTO shop_media(id,product_id,picture)
        SELECT (img->>'id')::uuid,product.id,decode(img->>'data','base64')
        FROM product CROSS JOIN jsonb_array_elements(${JSON.stringify(pictures)}::jsonb) img
      ), photos AS (
        INSERT INTO product_images(product_id,url,sort_order)
        SELECT product.id,'/api/media/'||(img->>'id'),idx::smallint FROM product CROSS JOIN
        jsonb_array_elements(${JSON.stringify(pictures.map(({ id }) => ({ id })))}::jsonb) WITH ORDINALITY AS x(img,idx)
      ) SELECT * FROM product
    `;
    return NextResponse.json({ ok: true, product }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/duplicate|unique/i.test(message))
      return NextResponse.json(
        { error: "Trùng đường dẫn hoặc tổ hợp màu và kích cỡ." },
        { status: 409 },
      );
    return NextResponse.json(
      { error: "Không thể tạo sản phẩm." },
      { status: 500 },
    );
  }
}
