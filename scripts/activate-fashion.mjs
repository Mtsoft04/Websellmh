// Run via tsx with the authorized recipient provided through environment variables.
import { readFileSync } from "node:fs";
import { Pool, neonConfig } from "@neondatabase/serverless";
import WebSocket from "ws";
import env from "@next/env";
import assert from "node:assert/strict";
import sharp from "sharp";
import jsQR from "jsqr";
import { vietPNG, vietPayload } from "../src/lib/vietqr.ts";
import { primaryEmail } from "../src/lib/mail.ts";
env.loadEnvConfig(process.cwd());
neonConfig.webSocketConstructor = WebSocket;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const sql = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const account = process.env.LAUNCH_ACCOUNT;
const holder = process.env.LAUNCH_HOLDER;
async function launch() {
  if (!account || !holder || !process.env.DATABASE_URL)
    throw Error("Missing launch settings");
  const qr = await vietPNG("VietinBank", account);
  const { data, info } = await sharp(qr)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const payload = jsQR(
    new Uint8ClampedArray(data),
    info.width,
    info.height,
  )?.data;
  if (
    !payload?.includes("0006970415") ||
    payload !== vietPayload("VietinBank", account)
  )
    throw Error("QR mismatch");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(sql("../migrations/008-order-manager.sql"));
    const {
      rows: [counts],
    } = await client.query(sql("activate-fashion.sql"), [
      primaryEmail,
      account,
      holder,
      qr.toString("base64"),
    ]);
    assert.deepEqual(counts, { accounts: 20, stocked: 1200, added: 800 });
    const { rows } = await client.query(
      `SELECT v.size,count(distinct p.id)::int AS products,count(distinct s.id)::int AS shops,sum(v.stock)::int AS stock
 FROM shopsell_demo.storefronts f JOIN shops s ON s.id=f.shop_id JOIN users m ON m.id=s.order_manager_id
 JOIN products p ON p.shop_id=s.id JOIN product_variants v ON v.product_id=p.id
 JOIN shop_payment_accounts a ON a.shop_id=s.id AND a.active
 WHERE m.email=$1 AND s.contact_email=$1 AND a.account_number=$2 AND a.holder=$3 AND a.qr=decode($4,'base64') AND a.provider='VietinBank' AND v.stock=100
 GROUP BY v.size ORDER BY v.size`,
      [primaryEmail, account, holder, qr.toString("base64")],
    );
    assert.equal(rows.length, 5);
    for (const row of rows)
      assert.ok(
        row.products === 400 && row.shops === 20 && row.stock === 40000,
      );
    await client.query("COMMIT");
    console.log("Verified", counts, rows);
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
try {
  await launch();
} catch (e) {
  console.error(e.name, e.code || "Launch check failed");
  process.exitCode = 1;
} finally {
  await pool.end();
}
