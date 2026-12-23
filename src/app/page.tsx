import Link from "next/link";
import Image from "next/image";
import Banner from "./banner";
import Catalog from "./san-pham/catalog";

import { Suspense } from "react";
import { connection } from "next/server";
import { neon } from "@neondatabase/serverless";

async function Featured() {
  await connection();
  if (!process.env.DATABASE_URL) return null;
  const sql = neon(process.env.DATABASE_URL);
  const groups = await sql`
 SELECT c.id,c.name,photo.url FROM categories c
 CROSS JOIN LATERAL (
   SELECT i.url FROM products p JOIN shops s ON s.id=p.shop_id
   JOIN product_images i ON i.product_id=p.id
   WHERE p.category_id=c.id AND p.status='active' AND s.status='approved'
   AND EXISTS (SELECT FROM product_variants v WHERE v.product_id=p.id AND v.is_active)
   ORDER BY p.created_at DESC,i.sort_order,i.id LIMIT 1
 ) photo
 WHERE c.slug NOT IN ('giay','balo','dong-ho')
 ORDER BY array_position(ARRAY['ao-thun','ao-so-mi','vay-xoe','ao-khoac','ao-the-thao','dam-hoa'],c.slug::text),c.name LIMIT 6
 `.catch(() => []);
  if (!groups.length) return null;
  return (
    <section>
      <div className="heading">
        <h2>Danh mục nổi bật</h2>
        <Link href="/san-pham">Xem tất cả →</Link>
      </div>
      <div className="groups">
        {groups.map(({ id, url, name }) => (
          <Link
            key={id}
            href={{ pathname: "/san-pham", query: { category: name } }}
          >
            <Image src={url} alt="" width={480} height={480} unoptimized />
            {name}
          </Link>
        ))}
      </div>
    </section>
  );
}
export default function Home() {
  return (
    <main className="wrap home">
      <Banner />
      <Suspense
        fallback={
          <div className="mt-8 h-44 animate-pulse rounded-xl bg-blue-50" />
        }
      >
        <Featured />
      </Suspense>
      <section>
        <div className="heading">
          <h2>Sản phẩm mới nhất</h2>
          <Link href="/san-pham">Xem tất cả →</Link>
        </div>
        <Catalog preview />
      </section>
      <section id="lookbook" className="mt-12">
        <div className="heading">
          <h2>Lookbook</h2>
          <Link href="/san-pham">Xem bộ sưu tập →</Link>
        </div>
        <div className="looks">
          {[
            ["style", "01", "Lớp áo xuống phố", "Áo khoác"],
            ["sport", "02", "Nhịp sống năng động", "Thể thao"],
          ].map(([image, index, title, q]) => (
            <Link key={image} href={{ pathname: "/san-pham", query: { q } }}>
              <Image src={"/" + image + ".webp"} alt="" fill unoptimized />
              <div>
                <small>SHOPSELL / {index}</small>
                <h3>{title}</h3>
                <span>Khám phá →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
