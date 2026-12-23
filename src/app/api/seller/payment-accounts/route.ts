import jsQR from "jsqr";
import sharp from "sharp";
import { z } from "zod";
import { requireSeller } from "@/lib/seller";

const method = z.enum(["bank_transfer", "momo"]);
const settings = z.object({
  method,
  provider: z.string().trim().min(2).max(80),
  number: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9]{5,34}$/),
  holder: z.string().trim().min(2).max(120),
});
export async function GET() {
  const r = await requireSeller();
  if (r.error || !r.sql)
    return Response.json({ error: r.error }, { status: r.status });
  const accounts =
    await r.sql`SELECT id::text,method,provider,account_number,holder FROM shop_payment_accounts WHERE shop_id=${r.shopId} AND active ORDER BY method`;
  return Response.json(
    { accounts },
    { headers: { "Cache-Control": "private,no-store" } },
  );
}

export async function POST(req: Request) {
  const r = await requireSeller();
  if (r.error || !r.sql)
    return Response.json({ error: r.error }, { status: r.status });
  const form = await req.formData().catch(() => null);
  const parsed = settings.safeParse(form && Object.fromEntries(form));
  const file = form?.get("qr");
  if (
    !parsed.success ||
    !(file instanceof File) ||
    !file.size ||
    file.size > 3000000
  )
    return Response.json(
      { error: "Kiểm tra thông tin và ảnh QR tối đa 3 MB." },
      { status: 400 },
    );
  const a = parsed.data;
  let png;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 16000000,
    });
    const meta = await image.metadata();
    if (
      !["png", "jpeg", "webp"].includes(meta.format) ||
      Math.min(meta.width, meta.height) < 120
    )
      throw Error();
    if (a.method === "momo" && !/^0[0-9]{9}$/.test(a.number))
      return Response.json(
        { error: "Số điện thoại MoMo không hợp lệ." },
        { status: 400 },
      );
    png = await image
      .rotate()
      .flatten({ background: "white" })
      .resize(1000, 1000, { fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer();
    const { data, info } = await sharp(png)
      .toColourspace("srgb")
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    if (!jsQR(new Uint8ClampedArray(data), info.width, info.height))
      return Response.json(
        { error: "Không đọc được mã QR. Hãy tải ảnh chỉ chứa một mã rõ nét." },
        { status: 400 },
      );
  } catch {
    return Response.json(
      { error: "Chọn ảnh QR rõ nét dạng PNG, JPG hoặc WebP." },
      { status: 400 },
    );
  }
  try {
    const sql = r.sql;
    await sql.transaction((tx) => [
      tx`UPDATE shop_payment_accounts SET active=false WHERE shop_id=${r.shopId} AND method=${a.method} AND active`,
      tx`INSERT INTO shop_payment_accounts(shop_id,method,provider,account_number,holder,qr)
 VALUES(${r.shopId},${a.method},${a.method === "momo" ? "MoMo" : a.provider},${a.number},${a.holder},decode(${png.toString("base64")},'base64'))`,
    ]);
    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { error: "Không lưu được tài khoản. Hãy thử lại." },
      { status: 409 },
    );
  }
}
export async function DELETE(req: Request) {
  const r = await requireSeller();
  if (r.error || !r.sql)
    return Response.json({ error: r.error }, { status: r.status });
  const parsed = method.safeParse((await req.json().catch(() => null))?.method);
  if (!parsed.success) return new Response(null, { status: 400 });
  await r.sql`UPDATE shop_payment_accounts SET active=false WHERE shop_id=${r.shopId} AND method=${parsed.data} AND active`;
  return Response.json({ ok: true });
}
