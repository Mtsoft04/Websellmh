"use client";
import { useEffect, useState } from "react";

export default function Identity({
  name,
  icon,
  images,
}: {
  name: string;
  icon: string | null;
  images: string;
}) {
  const slides = images
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const [index, select] = useState(0);
  const [paused, pause] = useState(false);
  useEffect(() => {
    const title = document.title;
    document.title = name;
    const link = document.createElement("link");
    if (icon) {
      link.rel = "icon";
      link.href = icon;
      document.head.append(link);
    }
    return () => {
      link.remove();
      if (document.title === name) document.title = title;
    };
  }, [name, icon]);
  useEffect(() => {
    if (
      paused ||
      slides.length < 2 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = setInterval(
      () => select((i) => (i + 1) % slides.length),
      6000,
    );
    return () => clearInterval(timer);
  }, [slides.length, paused]);
  if (!slides.length) return null;
  return (
    <section
      aria-label="Bộ sưu tập"
      className="relative mb-5 aspect-[3/1] overflow-hidden rounded-xl bg-cover bg-center"
      style={{
        backgroundImage:
          "url(" + JSON.stringify(slides[index % slides.length]) + ")",
      }}
    >
      {slides.length > 1 && (
        <div className="absolute inset-x-0 bottom-2 flex justify-center gap-2">
          {slides.map((_, i) => (
            <button
              key={i}
              className="rounded-full bg-white px-3 py-1 text-sm aria-pressed:bg-blue-700 aria-pressed:text-white"
              aria-pressed={i === index}
              onClick={() => select(i)}
            >
              {i + 1}
            </button>
          ))}
          <button
            className="rounded-full bg-white px-3 text-sm"
            onClick={() => pause(!paused)}
          >
            {paused ? "Phát" : "Tạm dừng"}
          </button>
        </div>
      )}
    </section>
  );
}
