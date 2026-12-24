import { Pool } from "@/lib/neon-pool";
import { z } from "zod";
import { auth } from "@/auth";
import { deliverNotice } from "@/lib/payment-notices";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("report") }),
  z.object({ action: z.literal("confirm") }),
  z.object({
    action: z.literal("check"),
    note: z.string().trim().min(3).max(250),
  }),
]);
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const uid = session?.user?.id;
  if (!uid)
    return Response.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  const { id } = await params;
  const parsed = actionSchema.safeParse(await req.json().catch(() => null));
  if (!/^\d{1,18}$/.test(id) || !parsed.success)
    return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  const action = parsed.data.action;
  const report = action === "report";
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  let noticeId: string;
  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const {
        rows: [p],
      } = await client.query(
        `
 SELECT p.*,so.status AS shop_status,so.shop_id,o.user_id,s.order_manager_id,coalesce(s.order_manager_id,s.owner_id) AS owner_id,s.name,coalesce(nullif(s.contact_email,''),u.email::text) AS seller_email
 FROM payments p JOIN orders o ON p.order_id=o.id
 JOIN shop_orders so ON so.id=p.shop_order_id AND so.order_id=o.id
 JOIN shops s ON s.id=so.shop_id JOIN users u ON u.id=s.owner_id
 JOIN users actor ON actor.id=$2 AND actor.status='active'
 WHERE p.id=$1 AND p.account_id IS NOT NULL AND s.status='approved'
 AND CASE WHEN $3::boolean THEN s.id=account_shop(actor.id) AND o.user_id=actor.id WHEN s.order_manager_id IS NOT NULL THEN $4::boolean AND s.order_manager_id=actor.id ELSE s.owner_id=actor.id AND EXISTS(SELECT FROM user_roles WHERE user_id=actor.id AND role='seller') END
 FOR UPDATE OF o,so,p`,
        [id, uid, report, session?.primaryAdmin === true],
      );
      if (!p) {
        await client.query("ROLLBACK");
        return Response.json(
          { error: "Không tìm thấy khoản thanh toán." },
          { status: 404 },
        );
      }
      if (
        p.status !== "pending" ||
        p.shop_status !== "pending" ||
        Boolean(p.reported_at) === report ||
        String(p.owner_id) === String(p.user_id)
      ) {
        await client.query("ROLLBACK");
        return Response.json(
          { error: "Trạng thái không còn phù hợp. Vui lòng tải lại đơn." },
          { status: 409 },
        );
      }
      const reference = "SS" + p.order_id + "S" + p.shop_order_id;
      const summary =
        p.name +
        " · Đơn #" +
        p.order_id +
        " · " +
        Number(p.amount).toLocaleString("vi-VN") +
        " ₫ · " +
        reference;
      let title, message, kind;
      if (report) {
        await client.query(
          "UPDATE payments SET reported_at=now(),review_note=NULL WHERE id=$1",
          [id],
        );
        kind = "reported";
        title = "ShopSell · Khách báo đã chuyển tiền cho đơn #" + p.order_id;
        message =
          summary +
          ". Khách đã báo chuyển tiền. Vui lòng đối chiếu số tiền và nội dung trên tài khoản nhận trước khi xác nhận trong " +
          (p.order_manager_id
            ? "Quản trị → Đơn hàng trực tiếp."
            : "Kênh người bán → Đơn hàng.");
      } else if (parsed.data.action === "confirm") {
        await client.query(
          "UPDATE payments SET status='paid',paid_at=now() WHERE id=$1",
          [id],
        );
        await client.query(
          "UPDATE shop_orders SET status='confirmed' WHERE id=$1",
          [p.shop_order_id],
        );
        kind = "confirmed";
        title = "ShopSell · Shop đã xác nhận thanh toán đơn #" + p.order_id;
        message =
          summary +
          ". Shop đã xác nhận thanh toán thành công. Đơn hàng của bạn sẽ được shop chuẩn bị và gửi đi.";
      } else {
        const note = parsed.data.action === "check" ? parsed.data.note : "";
        await client.query(
          "UPDATE payments SET reported_at=NULL,review_note=$2 WHERE id=$1",
          [id, note],
        );
        kind = "check";
        title = "ShopSell · Cần đối chiếu thanh toán đơn #" + p.order_id;
        message =
          summary +
          ". Shop chưa xác nhận nhận tiền. Lý do: " +
          note +
          ". Hãy kiểm tra giao dịch trước khi báo lại. Không chuyển tiền lần nữa nếu đã bị trừ tiền.";
      }
      const {
        rows: [notice],
      } = await client.query(
        `INSERT INTO payment_notifications(payment_id,user_id,kind,title,message,email) VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
        [
          id,
          report ? p.owner_id : p.user_id,
          kind,
          title,
          message,
          report ? p.seller_email : p.buyer_email,
        ],
      );
      noticeId = notice.id;
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  } catch {
    return Response.json(
      { error: "Chưa xác nhận được kết quả. Vui lòng kiểm tra lại đơn." },
      { status: 500 },
    );
  } finally {
    await pool.end();
  }
  return Response.json({ ok: true, sent: await deliverNotice(noticeId) });
}
