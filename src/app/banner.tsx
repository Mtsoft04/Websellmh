"use client";

import { useState } from "react";
import Link from "next/link";

const slides = [
  [
    "sport",
    "Năng động",
    "mỗi ngày",
    "Khám phá thời trang thể thao và phong cách đường phố.",
    "thể thao",
  ],
  [
    "style",
    "Cá tính",
    "của bạn",
    "Phối áo khoác cho những ngày xuống phố.",
    "áo khoác",
  ],
  [
    "shopping",
    "Tự tin",
    "xuống phố",
    "Tìm những món đồ mới cho tủ đồ của bạn.",
    "",
  ],
];

export default function Banner() {
  const [index, setIndex] = useState(0);
  const [image, title, line, description, q] = slides[index];
  return (
    <section className={`hero ${image}`} aria-label="Bộ sưu tập">
      <div
        className="model"
        style={{ backgroundImage: `url(/${image}.webp)` }}
      />
      <div className="copy" aria-live="polite">
        <b>ShopSell Collection / 0{index + 1}</b>
        <h1>
          {title}
          <br />
          <em>{line}</em>
        </h1>
        <p>{description}</p>
        <Link href={{ pathname: "/san-pham", query: { q } }}>
          Khám phá <span>→</span>
        </Link>
      </div>
      <div className="dots">
        {slides.map(([key], i) => (
          <button
            key={key}
            aria-label={`Bộ sưu tập ${i + 1}`}
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
          />
        ))}
      </div>
      <div className="arrows">
        {[-1, 1].map((d) => (
          <button
            key={d}
            aria-label={d < 0 ? "Ảnh trước" : "Ảnh sau"}
            onClick={() =>
              setIndex((index + d + slides.length) % slides.length)
            }
          >
            {d < 0 ? "‹" : "›"}
          </button>
        ))}
      </div>
    </section>
  );
}
