import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";

const reviewSchema = z.object({
  orderItemId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 }); }
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const url = process.env.DATABASE_URL;
  if (!url) return NextResponse.json({ error: "DATABASE_URL chưa được cấu hình." }, { status: 500 });
  const sql = neon(url);
  const [eligible] = await sql`
    SELECT oi.id
    FROM order_items oi
    JOIN shop_orders so ON so.id = oi.shop_order_id
    JOIN orders o ON o.id = so.order_id
    LEFT JOIN reviews r ON r.order_item_id = oi.id
    WHERE oi.id = ${parsed.data.orderItemId}
      AND so.shop_id=account_shop(o.user_id) AND o.user_id = ${Number(userId)}
      AND so.status = 'completed'
      AND r.id IS NULL
  `;
  if (!eligible) return NextResponse.json({ error: "Món không đủ điều kiện đánh giá hoặc đã được đánh giá." }, { status: 409 });

  try {
    const [review] = await sql`
      INSERT INTO reviews (order_item_id, rating, comment)
      VALUES (${parsed.data.orderItemId}, ${parsed.data.rating}, ${parsed.data.comment ?? null})
      RETURNING id, order_item_id, rating, comment, created_at
    `;
    return NextResponse.json({ ok: true, review }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/duplicate|unique/i.test(message)) return NextResponse.json({ error: "Món này đã được đánh giá." }, { status: 409 });
    return NextResponse.json({ error: "Không thể lưu đánh giá." }, { status: 500 });
  }
}
