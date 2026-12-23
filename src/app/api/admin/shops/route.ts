import { auth } from "@/auth";
import { notifyShop } from "@/lib/mail";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";

export async function GET() {
  const result = await requireAdmin();
  if (result.error || !result.sql)
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  const shops = await result.sql`
    SELECT (SELECT coalesce(sum((SELECT sum(quantity*unit_price) FROM order_items WHERE shop_order_id=so.id)+so.shipping_fee-coalesce((SELECT sum(vu.discount) FROM voucher_uses vu JOIN shop_vouchers v ON vu.voucher_id=v.id WHERE vu.order_id=so.order_id AND v.shop_id=so.shop_id),0)),0) FROM shop_orders so WHERE so.shop_id=s.id AND so.status='completed') AS revenue,s.id,s.owner_id,s.name,s.slug,s.description,s.status,s.created_at,s.mail_sent_at,coalesce(s.contact_email,u.email::text) AS email FROM shops s JOIN users u ON u.id=s.owner_id ORDER BY (s.status='pending') DESC,s.created_at DESC
  `;
  return NextResponse.json({
    shops,
    managed: (await auth())?.primaryAdmin === true,
  });
}

const updateSchema = z.object({
  shopId: z.coerce.number().int().positive(),
  status: z.enum(["pending", "approved", "suspended"]),
});

export async function PATCH(request: Request) {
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
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message },
      { status: 400 },
    );
  const [shop] = await result.sql`
    UPDATE shops SET status = ${parsed.data.status},
    mail_attempt_at=CASE WHEN status=${parsed.data.status} THEN mail_attempt_at END,
    mail_sent_at=CASE WHEN status=${parsed.data.status} THEN mail_sent_at END WHERE id = ${parsed.data.shopId}
    RETURNING id, name, slug, status,mail_sent_at
  `;
  if (!shop)
    return NextResponse.json(
      { error: "Không tìm thấy shop." },
      { status: 404 },
    );
  const sent =
    shop.status === "approved"
      ? Boolean(shop.mail_sent_at) ||
        (await notifyShop(result.sql, shop.id, "approved").catch(() => false))
      : null;
  return NextResponse.json({ ok: true, shop, sent });
}
