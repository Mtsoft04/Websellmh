import { readFileSync } from "node:fs";
import WebSocket from "ws";
import { Pool, neonConfig } from "@neondatabase/serverless";
import env from "@next/env";
neonConfig.webSocketConstructor = WebSocket;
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
  await pool.query(
    readFileSync(
      new URL("../migrations/003-shop-payments.sql", import.meta.url),
      "utf8",
    ),
  );
  await pool.query(
    readFileSync(
      new URL("../migrations/004-shop-profile.sql", import.meta.url),
      "utf8",
    ),
  );
  await pool.query(
    readFileSync(
      new URL("../migrations/005-multiple-banks.sql", import.meta.url),
      "utf8",
    ),
  );
  await pool.query(
    readFileSync(
      new URL("../migrations/008-order-manager.sql", import.meta.url),
      "utf8",
    ),
  );
  if (process.argv.includes("--demo"))
    await pool.query(
      readFileSync(
        new URL("../migrations/006-demo.sql", import.meta.url),
        "utf8",
      ),
    );
  if (process.argv.includes("--demo"))
    await pool.query(
      readFileSync(
        new URL("../migrations/007-fashion.sql", import.meta.url),
        "utf8",
      ),
    );
  await pool.query(
    readFileSync(
      new URL("../migrations/009-branches.sql", import.meta.url),
      "utf8",
    ),
  );
  await pool.query(
    readFileSync(
      new URL("../migrations/010-shop-access.sql", import.meta.url),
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
