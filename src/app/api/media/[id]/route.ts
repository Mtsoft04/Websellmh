import { neon } from "@neondatabase/serverless";
import { z } from "zod";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  const sql = neon(process.env.DATABASE_URL!);
  const [row] =
    await sql`SELECT encode(m.picture,'base64') AS data FROM shop_media m JOIN products p ON p.id=m.product_id JOIN shops s ON s.id=p.shop_id WHERE m.id=${id} AND p.status='active' AND s.status='approved'`;
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(Buffer.from(row.data, "base64")), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public,max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
