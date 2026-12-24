import { neon } from "@neondatabase/serverless";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { auth } from "@/auth";
import { primaryEmail } from "@/lib/mail";
import { Logout } from "../account";

async function Profile() {
  const session = await auth();
  if (!session?.user?.id) redirect("/dang-nhap");
  const sql = neon(process.env.DATABASE_URL!);
  const [customer] =
    await sql`SELECT s.slug,s.name FROM users u JOIN shops s ON s.id=u.customer_shop_id WHERE u.id=${session.user.id}`;
  const { name, email } = session.user;

  return (
    <section className="mt-5 rounded-xl border p-6">
      <dl className="space-y-4 wrap-anywhere">
        <div>
          <dt className="text-sm text-slate-600">Tên hiển thị</dt>
          <dd className="font-semibold">{name || "Người dùng"}</dd>
        </div>
        {email && (
          <div>
            <dt className="text-sm text-slate-600">Email</dt>
            <dd>{email}</dd>
          </div>
        )}
      </dl>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t pt-5">
        <Link href="/don-hang" className="text-blue-700">
          Đơn hàng của tôi
        </Link>
        {customer ? (
          <Link href={"/shop/" + customer.slug} className="text-blue-700">
            Khách hàng của {customer.name} →
          </Link>
        ) : (
          <Link href="/nguoi-ban" className="text-blue-700">
            Kênh người bán
          </Link>
        )}
        {!customer && email?.toLowerCase() === primaryEmail && (
          <Link href="/admin" className="text-blue-700">
            Duyệt shop
          </Link>
        )}
        <Logout />
      </div>
    </section>
  );
}

export default function ProfilePage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-2xl font-bold">Hồ sơ của tôi</h1>
      <Suspense fallback={<p>Đang tải hồ sơ…</p>}>
        <Profile />
      </Suspense>
    </main>
  );
}
