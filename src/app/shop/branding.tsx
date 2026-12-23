import Image from "next/image";

export function Cover({ url }: { url?: string | null }) {
  return (
    <div className="relative w-full aspect-[10/3] max-h-80 min-h-36 overflow-hidden rounded-t-2xl bg-linear-to-br from-blue-900 via-blue-600 to-sky-400">
      {url ? (
        <Image
          src={url}
          fill
          unoptimized
          alt="Ảnh bìa shop"
          className="object-cover"
        />
      ) : (
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 1200 360"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          fill="none"
          stroke="white"
        >
          <circle cx="990" cy="20" r="255" strokeWidth="110" opacity=".08" />
          <path
            d="M-100 310Q260 25 610 255T1300 160"
            strokeWidth="140"
            opacity=".08"
          />
          <path
            d="M-80 350Q200 90 540 250T1300 80"
            strokeWidth="2"
            opacity=".2"
          />
        </svg>
      )}
    </div>
  );
}
export function Avatar({
  url,
  name,
  compact = false,
}: {
  url?: string | null;
  name: string;
  compact?: boolean;
}) {
  return (
    <div
      className={
        "relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-blue-100 font-bold text-blue-800 ring-white " +
        (compact
          ? "size-12 text-lg"
          : "size-24 text-3xl ring-4 sm:size-32 sm:ring-6")
      }
    >
      {url ? (
        <Image
          src={url}
          fill
          unoptimized
          alt={"Ảnh đại diện " + name}
          className="object-cover"
        />
      ) : (
        name.trim().slice(0, 1).toUpperCase()
      )}
    </div>
  );
}
