import Link from "next/link";
import Image from "next/image";
import Banner from "./banner";
import Catalog from "./san-pham/catalog";

const groups = [
  ["d84.webp", "Áo thun"],
  ["d83.webp", "Áo sơ mi"],
  ["d162.webp", "Váy xòe"],
  ["f3.png", "Áo khoác"],
  ["f19.png", "Áo thể thao"],
  ["d177.webp", "Đầm hoa"],
];

export default function Home() {
  return (
    <main className="wrap home">
      <Banner />
      <section>
        <div className="heading">
          <h2>Danh mục nổi bật</h2>
          <Link href="/san-pham">Xem tất cả →</Link>
        </div>
        <div className="groups">
          {groups.map(([image, label]) => (
            <Link
              key={image}
              href={{ pathname: "/san-pham", query: { category: label } }}
            >
              <Image
                src={`/fashion/${image}`}
                alt=""
                width={480}
                height={480}
                unoptimized
              />
              {label}
            </Link>
          ))}
        </div>
      </section>
      <section>
        <div className="heading">
          <h2>Sản phẩm mới nhất</h2>
          <Link href="/san-pham">Xem tất cả →</Link>
        </div>
        <Catalog preview />
      </section>
    </main>
  );
}
