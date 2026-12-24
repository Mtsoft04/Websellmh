import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { neon } from "@neondatabase/serverless";
import { Avatar, Cover } from "./shop/branding";

async function Directory({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const query =
    typeof params.shop === "string" ? params.shop.trim().slice(0, 100) : "";
  const uid = (await auth())?.user?.id;
  if (!process.env.DATABASE_URL) return <p>Chưa cấu hình dữ liệu gian hàng.</p>;
  const sql = neon(process.env.DATABASE_URL);
  if (uid) {
    const [mine] =
      await sql`SELECT slug,status,owner_id=${uid} AS owner FROM shops WHERE id=account_shop(${uid})`;
    if (mine?.status === "approved") redirect("/shop/" + mine.slug);
    if (mine?.owner) redirect("/nguoi-ban");
    return (
      <section className="mx-auto max-w-lg space-y-4 rounded-xl border bg-white p-7">
        <h1 className="text-2xl font-bold">
          {mine ? "Shop tạm ngừng hoạt động" : "Tài khoản ShopSell"}
        </h1>
        {!mine && (
          <Link className="block text-blue-700" href="/nguoi-ban">
            Đăng ký mở shop →
          </Link>
        )}
        <p>
          Để mua hàng, hãy đăng xuất rồi mở liên kết do shop gửi và đăng nhập
          bằng tài khoản khách của shop đó.
        </p>
        <Link href="/ho-so" className="block text-blue-700">
          Hồ sơ và đăng xuất
        </Link>
      </section>
    );
  }
  const shops =
    await sql`SELECT s.name,s.slug,s.description,s.logo_url,s.cover_url,
 (SELECT count(*) FROM shop_followers f WHERE f.shop_id=s.id) followers
 FROM shops s WHERE s.status='approved' AND strpos(lower(s.name||' '||s.slug),lower(${query}))>0
 ORDER BY followers DESC,s.name,s.id`.catch(() => null);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5 border-b border-slate-200 pb-6">
        <div>
          <p className="mb-2 text-xs font-bold tracking-widest text-blue-700">
            SHOPSELL / GIAN HÀNG
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Khám phá các shop
          </h1>
        </div>
        <form
          action="/"
          className="flex w-full rounded-xl border border-slate-300 bg-white p-1 sm:w-96"
        >
          <input type="hidden" name="shops" value="all" />
          <input
            key={query}
            name="shop"
            defaultValue={query}
            maxLength={100}
            className="min-w-0 flex-1 px-3"
            aria-label="Tên shop"
            placeholder="Nhập tên shop…"
          />
          <button className="rounded-lg bg-blue-700 px-5 py-2 font-semibold text-white">
            Tìm
          </button>
        </form>
      </div>
      <div
        className="my-5 flex justify-between text-sm text-slate-600"
        role="status"
      >
        {shops === null
          ? "Không tải được danh sách shop. Vui lòng thử lại."
          : shops.length
            ? shops.length + " gian hàng"
            : query
              ? "Không tìm thấy shop phù hợp."
              : "Chưa có gian hàng nào."}
        {query && (
          <Link href="/?shops=all" className="text-blue-700">
            Xem tất cả
          </Link>
        )}
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {shops?.map((s) => (
          <Link
            key={s.slug}
            href={"/shop/" + s.slug}
            className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-blue-400 hover:shadow-lg"
          >
            <Cover url={s.cover_url} />
            <div className="flex flex-1 flex-col gap-3 p-5">
              <div className="flex items-center gap-3">
                <Avatar compact name={s.name} url={s.logo_url} />
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-bold">{s.name}</h2>
                  <p className="text-sm text-slate-500">
                    {s.followers} người theo dõi
                  </p>
                </div>
              </div>
              <p className="line-clamp-2 wrap-anywhere text-sm text-slate-600">
                {s.description}
              </p>
              <span className="mt-auto border-t border-slate-100 pt-3 font-semibold text-blue-700">
                Vào shop →
              </span>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
export default function Home(props: PageProps<"/">) {
  return (
    <main className="wrap min-h-[60vh] py-10">
      <Suspense fallback={<p>Đang tải gian hàng…</p>}>
        <Directory {...props} />
      </Suspense>
    </main>
  );
}
