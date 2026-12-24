import { Pool } from "@/lib/neon-pool";
import { auth } from "@/auth";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const userId = (await auth())?.user?.id;
  if (!userId)
    return Response.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (
    !/^[1-9]\d{0,18}$/.test(id) ||
    BigInt(id) > BigInt("9223372036854775807") ||
    body?.action !== "cancel"
  )
    return Response.json(
      { error: "Yêu cầu hủy đơn không hợp lệ." },
      { status: 400 },
    );
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Lock the parent first so two concurrent cancellations cannot restore stock twice.
      const owned = await client.query(
        "SELECT id FROM orders WHERE id=$1 AND user_id=$2 AND NOT EXISTS(SELECT FROM shop_orders WHERE order_id=$1 AND shop_id IS DISTINCT FROM account_shop($2)) FOR UPDATE",
        [id, userId],
      );
      if (!owned.rowCount) {
        await client.query("ROLLBACK");
        return Response.json(
          { error: "Không tìm thấy đơn hàng." },
          { status: 404 },
        );
      }
      const shops = await client.query(
        "SELECT status FROM shop_orders WHERE order_id=$1 ORDER BY id FOR UPDATE",
        [id],
      );
      const payment = await client.query(
        "SELECT method,status,reported_at FROM payments WHERE order_id=$1 FOR UPDATE",
        [id],
      );
      if (
        !shops.rowCount ||
        shops.rows.some((s) => s.status !== "pending") ||
        !payment.rowCount ||
        payment.rows.some(
          (p) =>
            p.status !== "pending" ||
            p.reported_at ||
            !["cod", "bank_transfer", "momo"].includes(p.method),
        )
      ) {
        await client.query("ROLLBACK");
        return Response.json(
          {
            error:
              "Đơn đã thay đổi trạng thái. Chỉ có thể hủy khi tất cả shop đang chờ xác nhận và đơn chưa thanh toán.",
          },
          { status: 409 },
        );
      }
      await client.query(
        `UPDATE product_variants v SET stock=v.stock+items.qty FROM (
 SELECT i.variant_id,sum(i.quantity)::integer AS qty FROM order_items i
 JOIN shop_orders so ON so.id=i.shop_order_id WHERE so.order_id=$1 GROUP BY i.variant_id
 ) items WHERE v.id=items.variant_id`,
        [id],
      );
      await client.query(
        "UPDATE shop_orders SET status='cancelled' WHERE order_id=$1",
        [id],
      );
      await client.query(
        "UPDATE payments SET status='cancelled' WHERE order_id=$1",
        [id],
      );
      await client.query("COMMIT");
      return Response.json({ ok: true, orderId: id });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch {
    return Response.json(
      { error: "Chưa xác nhận được kết quả. Vui lòng kiểm tra lại đơn hàng." },
      { status: 500 },
    );
  } finally {
    await pool.end();
  }
}
