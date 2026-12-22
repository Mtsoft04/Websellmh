import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";

export async function GET() {
  const result = await requireAdmin();
  if (result.error || !result.sql) return NextResponse.json({ error: result.error }, { status: result.status });
  const products = await result.sql`
    SELECT p.id, p.name, p.slug, p.status, s.name AS shop_name
    FROM products p JOIN shops s ON s.id = p.shop_id
    ORDER BY p.updated_at DESC
  `;
  return NextResponse.json({ products });
}
