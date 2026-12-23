"use client";
import { useRef, useState } from "react";

export type Category = {
  id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  products: number;
};
function slugify(name: string) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
export default function Categories({
  items,
  branch = false,
  update,
}: {
  branch?: boolean;
  items: Category[];
  update: (items: Category[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Category>();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [custom, setCustom] = useState(false);
  const byId = new Map(items.map((c) => [c.id, c]));
  const filtered = items.filter((c) =>
    (slugify(c.name) + " " + c.slug).includes(slugify(query)),
  );
  function eligible(c: Category) {
    const seen = new Set([draft?.id]);
    let current: Category | undefined = c;
    while (current) {
      if (seen.has(current.id)) return false;
      seen.add(current.id);
      current = byId.get(current.parent_id ?? "");
    }
    return true;
  }
  function edit(item?: Category) {
    setDraft(
      item ?? { name: "", slug: "", parent_id: null, id: "", products: 0 },
    );
    setCustom(Boolean(item));
    setError("");
    setNotice("");
    dialog.current?.showModal();
  }
  async function save(item: Category, remove = false) {
    if (remove && !confirm("Xóa danh mục “" + item.name + "”?")) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const r = await fetch(
        branch
          ? "/api/seller/categories" + (item.id ? "?id=" + item.id : "")
          : "/api/admin/categories" + (item.id ? "/" + item.id : ""),
        {
          method: remove ? "DELETE" : item.id ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: remove
            ? undefined
            : JSON.stringify({
                name: item.name,
                slug: item.slug,
                parentId: item.parent_id,
              }),
        },
      );
      const data = await r.json();
      if (!r.ok) {
        (remove ? setNotice : setError)(data.error);
        return;
      }
      const next = items.filter((c) => c.id !== item.id);
      if (!remove) {
        next.push({ ...item, ...data.category });
        setQuery("");
        dialog.current?.close();
      }
      update(next.sort((a, b) => a.name.localeCompare(b.name, "vi")));
      setNotice(
        (remove ? "Đã xóa " : item.id ? "Đã cập nhật " : "Đã thêm ") +
          item.name +
          ".",
      );
    } catch {
      (remove ? setNotice : setError)(
        "Không nhận được phản hồi. Tải lại trang để kiểm tra danh mục.",
      );
    } finally {
      setBusy(false);
    }
  }
  const field = "w-full rounded-lg border bg-white px-3 py-2";
  const primary =
    "rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50";
  return (
    <section className="mt-8 rounded-2xl border bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Danh mục ({items.length})</h2>
        <button className={primary} disabled={busy} onClick={() => edit()}>
          + Thêm danh mục
        </button>
      </div>
      <input
        className={field + " my-3"}
        type="search"
        aria-label="Tìm danh mục"
        placeholder="Tìm tên hoặc đường dẫn danh mục"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <p role="status" className="text-sm font-medium text-blue-800">
        {notice}
      </p>
      <div className="max-h-[32rem] divide-y overflow-auto">
        {filtered.map((c) => {
          const children = items.filter((i) => i.parent_id === c.id).length;
          return (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3"
            >
              <div className="min-w-0 wrap-anywhere">
                <strong>{c.name}</strong>
                <p className="text-sm text-slate-600">
                  {c.slug} · {c.products} sản phẩm
                  {children > 0 && " · " + children + " mục con"}
                  {c.parent_id && " · Thuộc " + byId.get(c.parent_id)?.name}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  disabled={busy}
                  className="rounded-lg bg-blue-50 px-3 py-2 text-blue-800"
                  onClick={() => edit(c)}
                >
                  Sửa
                </button>
                <button
                  disabled={busy}
                  className="rounded-lg px-3 py-2 text-red-700"
                  onClick={() => {
                    if (c.products || children)
                      setNotice(
                        "Hãy chuyển sản phẩm và danh mục con khỏi “" +
                          c.name +
                          "” trước khi xóa.",
                      );
                    else void save(c, true);
                  }}
                >
                  Xóa
                </button>
              </div>
            </div>
          );
        })}
        {!filtered.length && <p className="py-4">Không có danh mục phù hợp.</p>}
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="category-title"
        className="m-auto w-[min(92vw,460px)] rounded-2xl p-6 backdrop:bg-slate-900/40"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        {draft && (
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void save(draft);
            }}
          >
            <h2 id="category-title" className="text-xl font-bold">
              {draft.id ? "Sửa danh mục" : "Thêm danh mục"}
            </h2>
            <label>
              Tên danh mục
              <input
                className={field}
                required
                maxLength={100}
                value={draft.name}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    name: e.target.value,
                    slug: custom ? draft.slug : slugify(e.target.value),
                  })
                }
              />
            </label>
            <label>
              Đường dẫn
              <input
                className={field}
                required
                maxLength={120}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                title="Dùng chữ thường không dấu, số và dấu gạch ngang"
                value={draft.slug}
                onChange={(e) => {
                  setCustom(true);
                  setDraft({ ...draft, slug: e.target.value });
                }}
              />
            </label>
            <label>
              Danh mục cha
              <select
                className={field}
                value={draft.parent_id ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, parent_id: e.target.value || null })
                }
              >
                <option value="">Không có</option>
                {items.filter(eligible).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            {error && (
              <p role="alert" className="text-red-700">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => dialog.current?.close()}
              >
                Hủy
              </button>
              <button className={primary} disabled={busy || !draft.name.trim()}>
                {busy ? "Đang lưu…" : "Lưu danh mục"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </section>
  );
}
