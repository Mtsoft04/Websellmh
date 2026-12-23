import Link from "next/link";
import Image from "next/image";
import Banner from "./banner";
import Catalog from "./san-pham/catalog";

const groups = [
  ["tee", "Áo thun"],
  ["jacket", "Áo khoác"],
  ["jeans", "Quần jeans"],
  ["shoe", "Giày"],
  ["bag", "Balo"],
  ["watch", "Đồng hồ"],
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
                src={`/${image}.webp`}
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
        <Link className="mt-6 inline-block text-blue-700" href="/demo">
          Khám phá 20 gian hàng mẫu →
        </Link>
      </section>
    </main>
  );
}
