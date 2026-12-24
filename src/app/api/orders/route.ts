import { sendMail } from "@/lib/mail";
import { Pool } from "@/lib/neon-pool";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";

const checkoutSchema = z.object({
  choices: z
    .record(
      z.string().regex(/^\d+$/),
      z.string().regex(/^(cod|[1-9]\d{0,17})$/),
    )
    .default({}),
  buyerEmail: z.string().trim().email().max(255).optional(),
  direct: z
    .object({
      variantId: z.number().int().positive(),
      quantity: z.number().int().min(1).max(100),
    })
    .optional(),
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
      `SELECT o.id::text AS id,
              (SELECT CASE WHEN count(DISTINCT method)>1 THEN 'mixed' ELSE min(method) END FROM payments WHERE order_id=o.id) AS method,
              (SELECT CASE WHEN count(DISTINCT status)>1 THEN 'partial' WHEN bool_or(reported_at IS NOT NULL AND status='pending') THEN 'reported' ELSE min(status) END FROM payments WHERE order_id=o.id) AS payment_status,
              o.recipient_name, o.recipient_phone, o.shipping_address, o.total_amount, o.created_at, (SELECT discount FROM voucher_uses WHERE order_id=o.id) AS discount,
              COALESCE(json_agg(json_build_object(
                'shopOrderId', so.id::text, 'shopName', s.name, 'shopId', so.shop_id, 'status', so.status,
                'shippingFee', so.shipping_fee,
                'payment',(SELECT json_build_object('id',p.id::text,'method',p.method,'amount',p.amount,'status',p.status,
                 'reported',p.reported_at IS NOT NULL,'note',p.review_note,'accountId',a.id::text,'provider',a.provider,
                 'holder',a.holder,'number',a.account_number,'reference','SS'||o.id||'S'||so.id)
                 FROM payments p LEFT JOIN shop_payment_accounts a ON a.id=p.account_id WHERE p.shop_order_id=so.id),
                'items', (SELECT COALESCE(json_agg(json_build_object(
                  'productName', oi.product_name, 'color', oi.color, 'size', oi.size,
                  'unitPrice', oi.unit_price, 'quantity', oi.quantity
                ) ORDER BY oi.id), '[]'::json)
                FROM order_items oi WHERE oi.shop_order_id = so.id)
              ) ORDER BY so.id), '[]'::json) AS shop_orders
       FROM orders o
       JOIN shop_orders so ON so.order_id = o.id
       JOIN shops s ON s.id=so.shop_id
       WHERE o.user_id = $1 AND so.shop_id=account_shop($1)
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
          direct: (body as { direct?: unknown })?.direct,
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

    const direct = parsed.data.direct;
    const cartResult = direct
      ? {
          rows: [{ variant_id: direct.variantId, quantity: direct.quantity }],
          rowCount: 1,
        }
      : await client.query(
          `SELECT ci.variant_id, ci.quantity
       FROM cart_items ci
       JOIN carts c ON c.id = ci.cart_id
       JOIN product_variants v ON v.id=ci.variant_id JOIN products p ON p.id=v.product_id
       WHERE c.user_id = $1 AND p.shop_id=account_shop($1)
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

    const shops = new Map<
      number,
      { name: string; own: boolean; managed: boolean; email: string | null }
    >();
    for (const cartItem of cartResult.rows) {
      const variantResult = await client.query(
        `SELECT v.id, v.price, v.stock, v.color, v.size,
                p.name AS product_name, p.status AS product_status, p.shop_id,
                s.order_manager_id,coalesce(s.order_manager_id,s.owner_id) AS owner_id,s.status AS shop_status,s.name AS shop_name,coalesce(nullif(s.contact_email,''),u.email::text) AS contact
         FROM product_variants v
         JOIN products p ON p.id = v.product_id
         JOIN shops s ON s.id = p.shop_id
         JOIN users u ON u.id=s.owner_id
         WHERE v.id = $1 AND s.id=account_shop($2) AND v.is_active = TRUE
         FOR UPDATE OF v`,
        [cartItem.variant_id,userId],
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
      shops.set(Number(variant.shop_id), {
        name: variant.shop_name,
        managed: !!variant.order_manager_id,
        own: String(variant.owner_id) === String(userId),
        email: variant.contact,
      });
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
    let discountedShop: number | undefined;
    let voucherId: string | undefined;
    if (parsed.data.voucher) {
      const {
        rows: [v],
      } = await client.query(
        `SELECT id,shop_id,minimum,percent,shop_eligible(shop_id,$2,audience) AS eligible
         FROM shop_vouchers v WHERE shop_id=account_shop($2) AND code=$1 AND active AND expires_at>now()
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
      discountedShop = Number(v.shop_id);
      voucherId = v.id;
    }
    const total = subtotal - discount;
    const shopIds = [...shops.keys()];
    const { rows: accounts } = await client.query(
      `SELECT a.id::text AS id,a.method,a.provider,a.shop_id FROM shop_payment_accounts a
      JOIN shops s ON s.id=a.shop_id JOIN users u ON u.id=s.owner_id
      WHERE a.shop_id=ANY($1::bigint[]) AND a.active AND coalesce(s.order_manager_id,s.owner_id)<>$2 AND coalesce(nullif(s.contact_email,''),u.email::text) IS NOT NULL`,
      [shopIds, userId],
    );
    const groups = shopIds.map((shopId) => {
      const amount =
        lines
          .filter((l) => l.shopId === shopId)
          .reduce((sum, l) => sum + l.price * l.quantity, 0) -
        (shopId === discountedShop ? discount : 0);
      const options =
        amount > 0 ? accounts.filter((a) => Number(a.shop_id) === shopId) : [];
      return {
        shopId,
        name: shops.get(shopId)!.name,
        own: shops.get(shopId)!.own,
        amount,
        options,
      };
    });
    const choices = parsed.data.choices;
    const selected = groups.map((group) => ({
      ...group,
      account: group.options.find((a) => a.id === choices[group.shopId]),
    }));
    const hasQr = selected.some((g) => g.account);
    const buyerEmail = parsed.data.buyerEmail || session.user.email;
    if (
      Object.keys(choices).some((id) => !shops.has(Number(id))) ||
      selected.some(
        (g) => choices[g.shopId] && choices[g.shopId] !== "cod" && !g.account,
      )
    )
      throw Error(
        "Tài khoản nhận tiền đã thay đổi. Vui lòng tải lại để chọn lại.",
      );
    if (hasQr && !buyerEmail)
      throw Error("Hãy nhập email nhận xác nhận thanh toán.");
    if (preview) {
      const { rows: offers } = await client.query(
        `SELECT v.shop_id,s.name AS shop_name,v.code,v.percent,v.minimum
        FROM shop_vouchers v JOIN shops s ON s.id=v.shop_id
        WHERE v.shop_id=ANY($1::bigint[]) AND v.active AND v.expires_at>now()
        AND shop_eligible(v.shop_id,$2,v.audience)
        AND NOT EXISTS(SELECT FROM voucher_uses u WHERE u.voucher_id=v.id AND u.user_id=$2)
        ORDER BY v.percent DESC`,
        [shopIds, userId],
      );
      const vouchers = offers.filter(
        (v) =>
          lines
            .filter((l) => l.shopId === Number(v.shop_id))
            .reduce((sum, l) => sum + l.price * l.quantity, 0) >=
          Number(v.minimum),
      );
      await client.query("ROLLBACK");
      return Response.json({
        subtotal,
        total,
        discount,
        lines,
        groups,
        vouchers,
        buyerEmail: session.user.email ?? "",
      });
    }
    const orderResult = await client.query(
      `INSERT INTO orders (user_id, recipient_name, recipient_phone, shipping_address, total_amount)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id,created_at`,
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

    if (hasQr) {
      for (const g of selected) {
        await client.query(
          `INSERT INTO payments(order_id,shop_order_id,account_id,method,amount,status,buyer_email)
          VALUES($1,$2,$3,$4,$5,'pending',$6)`,
          [
            orderId,
            shopOrderIds.get(g.shopId),
            g.account?.id ?? null,
            g.account?.method ?? "cod",
            g.amount,
            buyerEmail,
          ],
        );
      }
    } else
      await client.query(
        `INSERT INTO payments (order_id, method, amount, status)
       VALUES ($1, 'cod', $2, 'pending')`,
        [orderId, total],
      );
    if (!direct)
      await client.query(
        `DELETE FROM cart_items WHERE cart_id = (SELECT id FROM carts WHERE user_id = $1)`,
        [Number(userId)],
      );
    await client.query("COMMIT");
    // SMTP failure must never turn a committed order into a failed checkout.
    const notifications = await Promise.allSettled(
      shopIds.map(async (shopId) => {
        const shop = shops.get(shopId);
        if (!shop?.email) return false;
        const items = lines.filter((item) => item.shopId === shopId);
        const amount = items.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0,
        );
        const reduction = discountedShop === shopId ? discount : 0;
        const money = (value: number) => value.toLocaleString("vi-VN") + " ₫";
        const text = [
          "Bạn có đơn hàng từ ShopSell",
          shop.name +
            " · Đơn #" +
            orderId +
            " · Mã đơn shop #" +
            shopOrderIds.get(shopId),
          new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }),
          "",
          "THÔNG TIN GIAO HÀNG",
          "Người nhận: " + parsed.data.recipientName,
          "Điện thoại: " + parsed.data.recipientPhone,
          "Địa chỉ: " + parsed.data.shippingAddress,
          "",
          "SẢN PHẨM",
          ...items.map(
            (i) =>
              i.productName +
              " (" +
              i.color +
              " / " +
              i.size +
              ") — " +
              i.quantity +
              " × " +
              money(i.price) +
              " = " +
              money(i.price * i.quantity),
          ),
          "",
          "Tiền hàng: " + money(amount),
          "Giảm giá: " + money(reduction),
          (selected.find((g) => g.shopId === shopId)?.account
            ? "Chờ thanh toán QR, chưa gửi hàng: "
            : "Cần thu khi giao hàng (COD): ") + money(amount - reduction),
          "",
          shop.managed
            ? "Xem chi tiết trong Quản trị → Đơn hàng trực tiếp."
            : "Xem chi tiết trong Kênh người bán → Đơn hàng.",
        ].join("\n");
        return sendMail(
          shop.email,
          "Bạn có đơn hàng từ ShopSell #" + orderId,
          text,
        );
      }),
    );
    if (notifications.some((r) => r.status === "rejected" || !r.value))
      console.warn("Chưa gửi đủ thông báo cho đơn", orderId);
    return NextResponse.json({
      ok: true,
      orderId,
      total,
      discount,
      hasQr,
      createdAt: orderResult.rows[0].created_at,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    const message =
      error instanceof Error ? error.message : "Không thể đặt hàng.";
    const known = [
      "Tài khoản nhận tiền đã thay đổi. Vui lòng tải lại để chọn lại.",
      "Hãy nhập email nhận xác nhận thanh toán.",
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
