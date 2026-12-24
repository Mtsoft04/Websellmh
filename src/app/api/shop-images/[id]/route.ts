import { auth } from "@/auth";
import { neon } from "@neondatabase/serverless";
import { z } from "zod";
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  const uid = (await auth())?.user?.id ?? null;
  const sql = neon(process.env.DATABASE_URL!);
  const [row] =
    await sql`SELECT encode(picture,'base64') AS data FROM shop_profile_images i JOIN shops s ON s.id=i.shop_id WHERE i.id=${id} AND s.status='approved' AND (${uid}::bigint IS NULL OR s.id=account_shop(${uid}))`;
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(Buffer.from(row.data, "base64")), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private,no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
