"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Avatar, Cover } from "../shop/branding";
type Profile = {
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  cover_url: string | null;
};

function usePreview(file: File | null | undefined, original: string | null) {
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const frame = requestAnimationFrame(() => setPreview(url));
    return () => {
      cancelAnimationFrame(frame);
      URL.revokeObjectURL(url);
    };
  }, [file]);
  return file ? preview : file === null ? null : original;
}

export default function ProfileForm({
  shop,
  onSave,
}: {
  shop: Profile;
  onSave: (p: Profile) => void;
}) {
  const [name, setName] = useState(shop.name);
  const [description, setDescription] = useState(shop.description ?? "");
  const [files, setFiles] = useState<Record<string, File | null | undefined>>(
    {},
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [version, setVersion] = useState(0);
  const avatar = usePreview(files.avatar, shop.logo_url);
  const cover = usePreview(files.cover, shop.cover_url);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const form = new FormData();
      form.set("name", name);
      form.set("description", description);
      let size = 0;
      for (const kind of ["avatar", "cover"]) {
        const file = files[kind];
        if (file) {
          size += file.size;
          form.set(kind, file);
        }
        if (file === null)
          form.set(kind === "avatar" ? "removeAvatar" : "removeCover", "true");
      }
      if (size > 4000000) {
        setMessage("Tổng dung lượng hai ảnh tối đa 4 MB.");
        return;
      }
      const response = await fetch("/api/seller/profile", {
        method: "PUT",
        body: form,
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error);
        return;
      }
      onSave(data.shop);
      setFiles({});
      setVersion((n) => n + 1);
      setName(data.shop.name);
      setDescription(data.shop.description);
      setMessage("Đã lưu hồ sơ shop.");
    } catch {
      setMessage("Chưa lưu được hồ sơ. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save}>
      <div className="flex flex-wrap justify-between gap-3">
        <h2>Hồ sơ shop</h2>
        <Link href={"/shop/" + shop.slug}>Xem gian hàng →</Link>
      </div>
      <div className="rounded-2xl border">
        <Cover url={cover} />
        <div className="flex items-center gap-4 px-4 pb-4">
          <div className="-mt-12">
            <Avatar url={avatar} name={name} />
          </div>
          <strong className="mt-3 text-lg wrap-anywhere">{name}</strong>
        </div>
      </div>
      <p>
        Chọn ảnh JPG, PNG hoặc WebP, tổng tối đa 4 MB. Ảnh đại diện nên vuông,
        ảnh bìa nên có tỷ lệ 10:3.
      </p>
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        {["avatar", "cover"].map((kind) => (
          <div key={kind} className="grid gap-2">
            <label>
              {kind === "avatar" ? "Ảnh đại diện" : "Ảnh bìa"}
              <input
                key={version}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setFiles((old) => ({ ...old, [kind]: file }));
                  e.target.value = "";
                }}
              />
            </label>
            <button
              type="button"
              onClick={() =>
                setFiles((old) => ({
                  ...old,
                  [kind]: old[kind] === null ? undefined : null,
                }))
              }
            >
              {files[kind] === null ? "Hoàn tác xóa" : "Xóa ảnh"}
            </button>
          </div>
        ))}
      </fieldset>
      <label>
        Tên shop
        <input
          value={name}
          required
          minLength={2}
          maxLength={150}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        Giới thiệu công khai
        <textarea
          rows={5}
          maxLength={5000}
          value={description}
          placeholder="Giới thiệu sản phẩm, phong cách và chính sách của shop…"
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <button disabled={busy}>{busy ? "Đang lưu…" : "Lưu hồ sơ"}</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
