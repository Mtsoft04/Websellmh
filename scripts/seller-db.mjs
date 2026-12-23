import { readFileSync } from "node:fs";
import { Pool } from "@neondatabase/serverless";
import env from "@next/env";
env.loadEnvConfig(process.cwd());
if (!process.env.DATABASE_URL) throw Error("Thiếu DATABASE_URL");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  await pool.query(
    readFileSync(
      new URL("../migrations/001-seller.sql", import.meta.url),
      "utf8",
    ),
  );
  console.log("Đã cập nhật cơ sở dữ liệu người bán.");
} catch (e) {
  console.error(
    "Không thể cập nhật cơ sở dữ liệu.",
    e.code || "Kiểm tra kết nối Neon.",
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
