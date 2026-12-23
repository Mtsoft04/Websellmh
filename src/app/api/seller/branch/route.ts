import { requireSeller } from "@/lib/seller";
import { z } from "zod";
export async function GET() {
  const r = await requireSeller();
  if (!r.sql || r.error)
    return Response.json({ error: r.error }, { status: r.status });
  const [summary] =
    await r.sql`SELECT count(*)::int orders,count(*) FILTER(WHERE so.status='pending')::int pending,count(distinct o.user_id)::int customers,
 coalesce(sum((SELECT sum(quantity*unit_price) FROM order_items WHERE shop_order_id=so.id)+so.shipping_fee-coalesce((SELECT sum(vu.discount) FROM voucher_uses vu JOIN shop_vouchers v ON vu.voucher_id=v.id WHERE vu.order_id=o.id AND v.shop_id=so.shop_id),0)) FILTER(WHERE so.status='completed'),0) revenue FROM shop_orders so JOIN orders o ON o.id=so.order_id WHERE so.shop_id=${r.shopId}`;
  const customers =
    await r.sql`SELECT o.recipient_name,o.recipient_phone,count(*)::int orders FROM orders o JOIN shop_orders so ON so.order_id=o.id WHERE so.shop_id=${r.shopId} GROUP BY o.recipient_name,o.recipient_phone ORDER BY max(o.created_at) DESC`;
  return Response.json({ summary, customers });
}
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const phone = z.string().regex(/^(\+?\d{9,15})?$/);
const image = z
  .string()
  .max(1000)
  .regex(/^(https:\/\/[^\s]+)?$/);
export async function PUT(req: Request) {
  const r = await requireSeller();
  if (!r.sql || r.error)
    return Response.json({ error: r.error }, { status: r.status });
  const parsed = z
    .object({
      accent: color,
      background: color,
      wallpaper: image,
      favicon: image.default(""),
      banner: z
        .string()
        .max(5000)
        .refine(
          (s) =>
            s.split("\n").length <= 5 &&
            s.split("\n").every((u) => image.safeParse(u.trim()).success),
        ),
      menu: z.string().max(500).default(""),
      lookbook: z
        .string()
        .max(6000)
        .refine(
          (s) =>
            s.split("\n").length <= 6 &&
            s.split("\n").every((u) => image.safeParse(u.trim()).success),
        )
        .default(""),
      phone,
      zalo: phone,
      facebook: z.string().regex(/^[a-z0-9.]{0,100}$/i),
      slogan: z.string().max(120),
      footer: z.string().max(2000),
      policy: z.string().max(4000),
      greeting: z.string().max(300),
    })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { error: "Kiểm tra số điện thoại, tên Facebook và liên kết ảnh HTTPS." },
      { status: 400 },
    );
  await r.sql`UPDATE shops SET appearance=${JSON.stringify(parsed.data)}::jsonb WHERE id=${r.shopId} AND owner_id=${r.userId}`;
  return Response.json({ ok: true });
}
