import { Pool } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";

const checkoutSchema = z.object({
  voucher: z.string().trim().toUpperCase().max(24).optional(),
  recipientName: z.string().trim().min(1).max(150),
  recipientPhone: z
    .string()
    .trim()
    .regex(/^(?:0\d{9,10}|\+?[1-9]\d{7,14})$/)
    .max(20),
  shippingAddress: z.string().trim().min(5).max(1000),
});

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId)
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  const url = process.env.DATABASE_URL;
  if (!url)
    return NextResponse.json(
      { error: "DATABASE_URL chưa được cấu hình." },
      { status: 500 },
    );
  const pool = new Pool({ connectionString: url });
  try {
    const result = await pool.query(
      `SELECT o.id, o.recipient_name, o.recipient_phone, o.shipping_address, o.total_amount, o.created_at, (SELECT discount FROM voucher_uses WHERE order_id=o.id) AS discount,
              COALESCE(json_agg(json_build_object(
                'shopOrderId', so.id, 'shopId', so.shop_id, 'status', so.status,
                'shippingFee', so.shipping_fee,
                'items', (SELECT COALESCE(json_agg(json_build_object(
                  'productName', oi.product_name, 'color', oi.color, 'size', oi.size,
                  'unitPrice', oi.unit_price, 'quantity', oi.quantity
                ) ORDER BY oi.id), '[]'::json)
                FROM order_items oi WHERE oi.shop_order_id = so.id)
              ) ORDER BY so.id), '[]'::json) AS shop_orders
       FROM orders o
       LEFT JOIN shop_orders so ON so.order_id = o.id
       WHERE o.user_id = $1
       GROUP BY o.id
       ORDER BY o.created_at DESC`,
      [Number(userId)],
    );
    return NextResponse.json({ orders: result.rows });
  } finally {
    await pool.end();
  }
}

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId)
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu không hợp lệ." },
      { status: 400 },
    );
  }
  const preview = new URL(request.url).searchParams.get("preview") === "1";
  const parsed = checkoutSchema.safeParse(
    preview
      ? {
          voucher: (body as { voucher?: unknown })?.voucher,
          recipientName: "preview",
          recipientPhone: "0000000000",
          shippingAddress: "preview",
        }
      : body,
  );
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message },
      { status: 400 },
    );

  const url = process.env.DATABASE_URL;
  if (!url)
    return NextResponse.json(
      { error: "DATABASE_URL chưa được cấu hình." },
      { status: 500 },
    );
  const pool = new Pool({ connectionString: url });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");

    const cartResult = await client.query(
      `SELECT ci.variant_id, ci.quantity
       FROM cart_items ci
       JOIN carts c ON c.id = ci.cart_id
       WHERE c.user_id = $1
       FOR SHARE OF ci`,
      [Number(userId)],
    );
    if (cartResult.rowCount === 0) throw new Error("Giỏ hàng trống.");

    const lines: Array<{
      variantId: number;
      quantity: number;
      price: number;
      stock: number;
      productName: string;
      color: string;
      size: string;
      shopId: number;
    }> = [];

    for (const cartItem of cartResult.rows) {
      const variantResult = await client.query(
        `SELECT v.id, v.price, v.stock, v.color, v.size,
                p.name AS product_name, p.status AS product_status, p.shop_id,
                s.status AS shop_status
         FROM product_variants v
         JOIN products p ON p.id = v.product_id
         JOIN shops s ON s.id = p.shop_id
         WHERE v.id = $1 AND v.is_active = TRUE
         FOR UPDATE OF v`,
        [cartItem.variant_id],
      );
      const variant = variantResult.rows[0];
      if (
        !variant ||
        variant.product_status !== "active" ||
        variant.shop_status !== "approved"
      ) {
        throw new Error("Sản phẩm hoặc shop không còn được bán.");
      }
      if (Number(cartItem.quantity) > Number(variant.stock))
        throw new Error("Tồn kho không đủ.");
      lines.push({
        variantId: Number(variant.id),
        quantity: Number(cartItem.quantity),
        price: Number(variant.price),
        stock: Number(variant.stock),
        productName: variant.product_name,
        color: variant.color,
        size: variant.size,
        shopId: Number(variant.shop_id),
      });
    }

    const subtotal = lines.reduce(
      (sum, line) => sum + line.price * line.quantity,
      0,
    );
    let discount = 0;
    let voucherId: string | undefined;
    if (parsed.data.voucher) {
      const {
        rows: [v],
      } = await client.query(
        `SELECT id,shop_id,minimum,percent,shop_eligible(shop_id,$2,audience) AS eligible
         FROM shop_vouchers v WHERE code=$1 AND active AND expires_at>now()
         AND NOT EXISTS (SELECT FROM voucher_uses WHERE voucher_id=v.id AND user_id=$2)
         FOR SHARE OF v`,
        [parsed.data.voucher, userId],
      );
      if (!v || !v.eligible)
        throw new Error("Mã không hợp lệ, đã dùng hoặc chưa đủ điều kiện.");
      const shopTotal = lines
        .filter((line) => line.shopId === Number(v.shop_id))
        .reduce((sum, line) => sum + line.price * line.quantity, 0);
      if (!shopTotal || shopTotal < Number(v.minimum))
        throw new Error("Chưa đạt giá trị tối thiểu tại shop phát hành mã.");
      discount =
        Math.floor(shopTotal / 100) * Number(v.percent) +
        Math.floor(((shopTotal % 100) * Number(v.percent)) / 100);
      if (discount < 1) throw new Error("Mức giảm dưới 1 đồng.");
      voucherId = v.id;
    }
    const total = subtotal - discount;
    if (preview) {
      await client.query("ROLLBACK");
      return Response.json({ subtotal, total, discount });
    }
    const orderResult = await client.query(
      `INSERT INTO orders (user_id, recipient_name, recipient_phone, shipping_address, total_amount)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [
        Number(userId),
        parsed.data.recipientName,
        parsed.data.recipientPhone,
        parsed.data.shippingAddress,
        total,
      ],
    );
    const orderId = orderResult.rows[0].id;

    if (voucherId) {
      const used = await client.query(
        `INSERT INTO voucher_uses(voucher_id,user_id,order_id,discount) VALUES($1,$2,$3,$4)
      ON CONFLICT DO NOTHING`,
        [voucherId, userId, orderId, discount],
      );
      if (!used.rowCount) throw Error("Mã đã sử dụng.");
    }
    const shopIds = [...new Set(lines.map((line) => line.shopId))];
    const shopOrderIds = new Map<number, number>();
    for (const shopId of shopIds) {
      const shopOrderResult = await client.query(
        `INSERT INTO shop_orders (order_id, shop_id, shipping_fee, status)
         VALUES ($1, $2, 0, 'pending')
         RETURNING id`,
        [orderId, shopId],
      );
      shopOrderIds.set(shopId, shopOrderResult.rows[0].id);
    }

    for (const line of lines) {
      await client.query(
        `INSERT INTO order_items (shop_order_id, variant_id, product_name, color, size, unit_price, quantity)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          shopOrderIds.get(line.shopId),
          line.variantId,
          line.productName,
          line.color,
          line.size,
          line.price,
          line.quantity,
        ],
      );
      const stockUpdate = await client.query(
        `UPDATE product_variants SET stock = stock - $1
         WHERE id = $2 AND stock >= $1`,
        [line.quantity, line.variantId],
      );
      if (stockUpdate.rowCount === 0) throw new Error("Tồn kho không đủ.");
    }

    await client.query(
      `INSERT INTO payments (order_id, method, amount, status)
       VALUES ($1, 'cod', $2, 'pending')`,
      [orderId, total],
    );
    await client.query(
      `DELETE FROM cart_items WHERE cart_id = (SELECT id FROM carts WHERE user_id = $1)`,
      [Number(userId)],
    );
    await client.query("COMMIT");
    return NextResponse.json({ ok: true, orderId, total, discount });
  } catch (error) {
    await client.query("ROLLBACK");
    const message =
      error instanceof Error ? error.message : "Không thể đặt hàng.";
    const known = [
      "Mức giảm dưới 1 đồng.",
      "Mã đã sử dụng.",
      "Chưa đạt giá trị tối thiểu tại shop phát hành mã.",
      "Mã không hợp lệ, đã dùng hoặc chưa đủ điều kiện.",
      "Giỏ hàng trống.",
      "Sản phẩm hoặc shop không còn được bán.",
      "Tồn kho không đủ.",
    ];
    return NextResponse.json(
      { error: known.includes(message) ? message : "Không thể đặt hàng." },
      { status: known.includes(message) ? 409 : 500 },
    );
  } finally {
    client.release();
    await pool.end();
  }
}
