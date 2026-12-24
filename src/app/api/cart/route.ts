import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";

async function authenticatedSql() {
  const session = await auth();
  const userId = session?.user?.id;
  const url = process.env.DATABASE_URL;
  if (!userId)
    return {
      error: "Bạn cần đăng nhập.",
      status: 401,
      sql: null,
      userId: null,
    } as const;
  if (!url)
    return {
      error: "DATABASE_URL chưa được cấu hình.",
      status: 500,
      sql: null,
      userId,
    } as const;
  return {
    error: null,
    status: 200,
    sql: neon(url),
    userId: Number(userId),
  } as const;
}

async function ensureCart(
  sql: ReturnType<typeof neon<false, false>>,
  userId: number,
) {
  await sql`
    INSERT INTO carts (user_id) VALUES (${userId})
    ON CONFLICT (user_id) DO UPDATE SET updated_at = now()
  `;
  const [cart] = await sql`SELECT id FROM carts WHERE user_id = ${userId}`;
  return cart;
}

const addSchema = z.object({
  variantId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().positive().max(100),
});

export async function GET(request: Request) {
  const authResult = await authenticatedSql();
  if (authResult.error || !authResult.sql)
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status },
    );
  if (new URL(request.url).searchParams.has("count")) {
    const [row] =
      await authResult.sql`SELECT coalesce(sum(ci.quantity),0) AS count FROM cart_items ci JOIN carts c ON ci.cart_id=c.id JOIN product_variants v ON v.id=ci.variant_id JOIN products p ON p.id=v.product_id WHERE p.shop_id=account_shop(c.user_id) AND c.user_id=${authResult.userId}`;
    return Response.json({ count: Number(row.count) });
  }
  const [cart] =
    await authResult.sql`SELECT id FROM carts WHERE user_id=${authResult.userId}`;
  const items = cart
    ? await authResult.sql`
    SELECT ci.variant_id, ci.quantity, v.color, v.size, v.price, v.stock, v.is_active,
      p.id AS product_id, p.name AS product_name, p.status AS product_status,
      s.status AS shop_status,
      (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY i.sort_order LIMIT 1) AS image_url
    FROM cart_items ci
    JOIN product_variants v ON v.id = ci.variant_id
    JOIN products p ON p.id = v.product_id
    JOIN shops s ON s.id = p.shop_id
    WHERE s.id=account_shop(${authResult.userId}) AND ci.cart_id = ${cart.id}
  `
    : [];
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const authResult = await authenticatedSql();
  if (authResult.error || !authResult.sql)
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status },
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
  const parsed = addSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message },
      { status: 400 },
    );

  const [variant] = await authResult.sql`
    SELECT v.id, v.stock, v.is_active, p.status AS product_status, s.status AS shop_status
    FROM product_variants v
    JOIN products p ON p.id = v.product_id
    JOIN shops s ON s.id = p.shop_id
    WHERE s.id=account_shop(${authResult.userId}) AND v.id = ${parsed.data.variantId}
  `;
  if (
    !variant ||
    !variant.is_active ||
    variant.product_status !== "active" ||
    variant.shop_status !== "approved"
  ) {
    return NextResponse.json(
      { error: "Biến thể không còn được bán." },
      { status: 404 },
    );
  }
  const cart = await ensureCart(authResult.sql, authResult.userId);
  const [added] = await authResult.sql`
    INSERT INTO cart_items(cart_id,variant_id,quantity)
    SELECT ${cart.id},id,${parsed.data.quantity} FROM product_variants WHERE id=${variant.id} AND stock>=${parsed.data.quantity}
    ON CONFLICT (cart_id,variant_id) DO UPDATE SET quantity=cart_items.quantity+EXCLUDED.quantity
    WHERE cart_items.quantity+EXCLUDED.quantity <= LEAST(100,${variant.stock}::int)
    RETURNING quantity`;
  if (!added)
    return NextResponse.json(
      { error: "Số lượng vượt tồn kho hoặc giới hạn 100 sản phẩm." },
      { status: 409 },
    );
  const quantity = added.quantity;
  await authResult.sql`UPDATE carts SET updated_at = now() WHERE id = ${cart.id}`;
  return NextResponse.json({ ok: true, quantity });
}

const updateSchema = z.object({
  variantId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().min(0).max(100),
});

export async function PATCH(request: Request) {
  const authResult = await authenticatedSql();
  if (authResult.error || !authResult.sql)
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status },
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
  const cart = await ensureCart(authResult.sql, authResult.userId);
  if (parsed.data.quantity === 0) {
    await authResult.sql`DELETE FROM cart_items WHERE cart_id = ${cart.id} AND variant_id = ${parsed.data.variantId}`;
  } else {
    const [variant] =
      await authResult.sql`SELECT stock FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.shop_id=account_shop(${authResult.userId}) AND v.id = ${parsed.data.variantId}`;
    if (!variant || parsed.data.quantity > variant.stock)
      return NextResponse.json(
        { error: "Số lượng vượt quá tồn kho." },
        { status: 409 },
      );
    await authResult.sql`
      UPDATE cart_items SET quantity = ${parsed.data.quantity}
      WHERE cart_id = ${cart.id} AND variant_id = ${parsed.data.variantId}
    `;
  }
  await authResult.sql`UPDATE carts SET updated_at = now() WHERE id = ${cart.id}`;
  return NextResponse.json({ ok: true });
}
