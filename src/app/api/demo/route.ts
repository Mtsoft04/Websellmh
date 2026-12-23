import { neon } from "@neondatabase/serverless";
export async function GET() {
  const sql = neon(process.env.DATABASE_URL!);
  const products =
    await sql`SELECT p.id,p.name,p.price,s.name AS shop,c.name AS category,c.image,
 left(max(u.nickname),1)||'****' AS buyer FROM shopsell_demo.products p JOIN shopsell_demo.shops s ON s.id=p.shop_id
 JOIN shopsell_demo.categories c ON c.id=p.category_id
 JOIN shopsell_demo.purchases b ON b.product_id=p.id JOIN shopsell_demo.users u ON u.id=b.user_id
 GROUP BY p.id,s.name,c.name,c.image ORDER BY (p.id*43)%401`;
  return Response.json(products, {
    headers: { "Cache-Control": "public,max-age=300" },
  });
}
