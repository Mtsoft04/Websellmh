import sharp from "sharp";
import { z } from "zod";
import { requireSeller } from "@/lib/seller";

const fields = z.object({
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(5000),
});

async function picture(form: FormData, kind: "avatar" | "cover") {
  const file = form.get(kind);
  if (!(file instanceof File) || !file.size) return null;
  if (file.size > 4000000) throw Error();
  const image = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 25000000,
  });
  if (!["jpeg", "webp", "png"].includes((await image.metadata()).format))
    throw Error();
  const width = kind === "avatar" ? 512 : 1600;
  const height = kind === "avatar" ? 512 : 480;
  const data = await image
    .rotate()
    .resize(width, height, { fit: "cover", withoutEnlargement: true })
    .webp({ quality: 86 })
    .toBuffer();
  const id = crypto.randomUUID();
  return {
    id,
    kind,
    data: data.toString("base64"),
    url: "/api/shop-images/" + id,
  };
}

export async function PUT(req: Request) {
  const r = await requireSeller();
  if (!r.sql || r.error)
    return Response.json({ error: r.error }, { status: r.status });
  const form = await req.formData().catch(() => null);
  const result = fields.safeParse(form && Object.fromEntries(form));
  if (!form || !result.success)
    return Response.json(
      { error: "Tên shop cần 2–150 ký tự, giới thiệu tối đa 5.000 ký tự." },
      { status: 400 },
    );
  let avatar, cover;
  try {
    avatar = await picture(form, "avatar");
    cover = await picture(form, "cover");
  } catch {
    return Response.json(
      { error: "Ảnh không hợp lệ. Chọn JPG, PNG hoặc WebP tối đa 4 MB." },
      { status: 400 },
    );
  }
  const removeAvatar = form.get("removeAvatar") === "true";
  const removeCover = form.get("removeCover") === "true";
  const images = [avatar, cover].filter(Boolean);
  const [shop] = await r.sql`
 WITH updated AS (
 UPDATE shops SET name=${result.data.name},description=${result.data.description},
 logo_url=CASE WHEN ${removeAvatar} THEN NULL ELSE coalesce(${avatar?.url ?? null}::text,logo_url) END,
 cover_url=CASE WHEN ${removeCover} THEN NULL ELSE coalesce(${cover?.url ?? null}::text,cover_url) END
 WHERE id=${r.shopId} AND owner_id=${r.userId} AND status='approved'
 RETURNING id,slug,name,description,logo_url,cover_url
 ), removed AS (
 DELETE FROM shop_profile_images WHERE shop_id IN (SELECT id FROM updated)
 AND ((kind='avatar' AND ${removeAvatar}) OR (kind='cover' AND ${removeCover}))
 ), saved AS (
 INSERT INTO shop_profile_images(shop_id,kind,id,picture)
 SELECT u.id,i.kind,i.id,decode(i.data,'base64') FROM updated u CROSS JOIN
 jsonb_to_recordset(${JSON.stringify(images)}::jsonb) AS i(kind text,id uuid,data text)
 WHERE NOT ((i.kind='avatar' AND ${removeAvatar}) OR (i.kind='cover' AND ${removeCover}))
 ON CONFLICT(shop_id,kind) DO UPDATE SET id=excluded.id,picture=excluded.picture
 ) SELECT * FROM updated`;
  return shop
    ? Response.json({ shop })
    : Response.json({ error: "Shop chưa được duyệt." }, { status: 403 });
}
