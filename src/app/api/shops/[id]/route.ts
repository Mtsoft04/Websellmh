import { auth } from "@/auth";
import { neon } from "@neondatabase/serverless";
import { z } from "zod";
type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const key = (await params).id;
  const bySlug = new URL(_request.url).searchParams.get("by") === "slug";
  if (
    bySlug
      ? !/^[a-z0-9-]{1,180}$/.test(key)
      : !Number.isSafeInteger(Number(key))
  )
    return new Response(null, { status: 400 });
  const uid = (await auth())?.user?.id ?? null;
  const sql = neon(process.env.DATABASE_URL!);
  const [shop] =
    await sql`SELECT id::text AS id,owner_id IS NOT DISTINCT FROM ${uid} AND owner_id IS NOT NULL AS mine,appearance,slug,name,description,logo_url,cover_url,created_at,shop_eligible(id,${uid},'followers') AS following,
 (SELECT count(*) FROM shop_followers WHERE shop_id=s.id) AS followers
 FROM shops s WHERE (CASE WHEN ${bySlug} THEN slug=${String(key)} ELSE id=${bySlug ? null : key} END) AND (${uid}::bigint IS NULL OR s.id=account_shop(${uid})) AND status='approved'`;
  if (!shop)
    return Response.json({ error: "Shop không hoạt động." }, { status: 404 });
  const vouchers =
    await sql`SELECT id,CASE WHEN shop_eligible(shop_id,${uid},audience) THEN code END AS code,percent,minimum,expires_at,audience,shop_eligible(shop_id,${uid},audience) AS eligible
 FROM shop_vouchers v WHERE shop_id=${shop.id} AND active AND expires_at>now()
 AND NOT EXISTS(SELECT FROM voucher_uses WHERE voucher_id=v.id AND user_id=${uid}) ORDER BY percent DESC`;
  return Response.json(
    { shop, vouchers, signedIn: !!uid },
    { headers: { "Cache-Control": "private,no-store" } },
  );
}

export async function PUT(request: Request, { params }: Context) {
  const uid = (await auth())?.user?.id;
  if (!uid)
    return Response.json(
      { error: "Bạn cần đăng nhập để theo dõi." },
      { status: 401 },
    );
  const id = Number((await params).id);
  const parsed = z
    .object({ follow: z.boolean() })
    .safeParse(await request.json().catch(() => null));
  if (!Number.isSafeInteger(id) || !parsed.success)
    return new Response(null, { status: 400 });
  const sql = neon(process.env.DATABASE_URL!);
  const [allowed] =
    await sql`SELECT id FROM shops WHERE id=${id} AND id=account_shop(${uid}) AND status='approved'`;
  if (!allowed)
    return Response.json(
      { error: "Không có quyền truy cập." },
      { status: 403 },
    );
  if (parsed.data.follow)
    await sql`INSERT INTO shop_followers(shop_id,user_id) SELECT id,${uid} FROM shops WHERE id=${id} AND status='approved' ON CONFLICT DO NOTHING`;
  else
    await sql`DELETE FROM shop_followers WHERE shop_id=${id} AND user_id=${uid}`;
  return Response.json({ ok: true });
}
