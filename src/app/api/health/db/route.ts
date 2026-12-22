import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";

export async function GET() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    return NextResponse.json(
      { ok: false, error: "DATABASE_URL chưa được cấu hình." },
      { status: 500 },
    );
  }

  try {
    const sql = neon(databaseUrl);
    const [result] = await sql`SELECT 1 AS ok`;
    return NextResponse.json({ ok: result.ok === 1 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Không thể kết nối Neon.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
