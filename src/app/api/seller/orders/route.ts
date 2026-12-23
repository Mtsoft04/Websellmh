import { requireSeller } from "@/lib/seller";

import { auth } from "@/auth";
import { requireAdmin } from "@/lib/admin";
async function scope(request: Request) {
  if (new URL(request.url).searchParams.get("managed") !== "1") {
    const seller = await requireSeller();
    return { ...seller, managerId: null };
  }
  const session = await auth();
  const admin = await requireAdmin();
  if (!session?.primaryAdmin || !session.user?.id)
    return {
      sql: null,
      status: 403,
      error: "Cần xác minh admin chính.",
      managerId: null,
      shopId: null,
    };
  return { ...admin, managerId: session.user.id, shopId: null };
}
export async function GET(request: Request) {
  const result = await scope(request);
  if (result.error || !result.sql)
    return Response.json({ error: result.error }, { status: result.status });
  const orders = await result.sql`
 SELECT s.name AS shop_name,o.id,o.created_at,so.id::text AS shop_order_id,
 (SELECT json_build_object('id',p.id::text,'amount',p.amount,'method',p.method,'status',p.status,'reported',p.reported_at IS NOT NULL,'note',p.review_note,
 'provider',a.provider,'holder',a.holder,'number',a.account_number,'reference','SS'||o.id||'S'||so.id)
 FROM payments p LEFT JOIN shop_payment_accounts a ON a.id=p.account_id WHERE p.shop_order_id=so.id) AS payment,o.recipient_name,o.recipient_phone,o.shipping_address,so.status,
   sum(i.unit_price*i.quantity)+so.shipping_fee-coalesce(max(d.discount),0) AS total,
   coalesce(max(d.discount),0) AS discount,
   json_agg(json_build_object('name',i.product_name,'color',i.color,'size',i.size,'price',i.unit_price,'quantity',i.quantity) ORDER BY i.id) AS items
 FROM shop_orders so JOIN shops s ON s.id=so.shop_id JOIN orders o ON o.id=so.order_id
 JOIN order_items i ON i.shop_order_id=so.id
 LEFT JOIN (SELECT vu.order_id,vu.discount,v.shop_id FROM voucher_uses vu JOIN shop_vouchers v ON v.id=vu.voucher_id) d
 ON d.order_id=o.id AND d.shop_id=so.shop_id
 WHERE (so.shop_id=${result.shopId ?? null} OR s.order_manager_id=${result.managerId})
 GROUP BY o.id,so.id,s.name ORDER BY o.created_at DESC`;
  return Response.json(
    { orders },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function PATCH(request: Request) {
  const r = await scope(request);
  if (r.error || !r.sql)
    return Response.json({ error: r.error }, { status: r.status });
  const body = await request.json().catch(() => null);
  const id = body?.shopOrderId;
  const action = body?.action ?? "confirmed";
  if (!["confirmed", "shipping", "completed"].includes(action))
    return Response.json(
      { error: "Trạng thái không hợp lệ." },
      { status: 400 },
    );
  const previous =
    action === "shipping"
      ? "confirmed"
      : action === "completed"
        ? "shipping"
        : "pending";
  if (typeof id !== "string" || !/^\d{1,18}$/.test(id))
    return Response.json({ error: "Mã đơn không hợp lệ." }, { status: 400 });
  const [updated] = await r.sql`
 WITH changed AS (UPDATE shop_orders so SET status=${action}
 WHERE so.id=${id} AND (so.shop_id=${r.shopId ?? null} OR EXISTS(SELECT FROM shops s WHERE s.id=so.shop_id AND s.order_manager_id=${r.managerId})) AND so.status=${previous}
 AND (${action}::text<>'confirmed' OR EXISTS(SELECT FROM payments p WHERE p.order_id=so.order_id
 AND (p.shop_order_id=so.id OR p.shop_order_id IS NULL)
 AND p.method='cod' AND p.status='pending'))
 RETURNING so.id,so.order_id), collected AS (
 UPDATE payments p SET status='paid',paid_at=now() FROM changed c WHERE ${action}::text='completed' AND p.method='cod' AND p.status='pending' AND p.order_id=c.order_id
 AND (p.shop_order_id=c.id OR (p.shop_order_id IS NULL AND NOT EXISTS(SELECT FROM shop_orders o WHERE o.order_id=c.order_id AND o.id<>c.id AND o.status<>'completed'))))
 SELECT id FROM changed`;
  return updated
    ? Response.json({ ok: true })
    : Response.json(
        {
          error:
            "Không thể xác nhận. Kiểm tra lại trạng thái đơn và thanh toán.",
        },
        { status: 409 },
      );
}
