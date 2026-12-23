"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import styles from "./support.module.css";

type Contact = {
  phone: string;
  zalo: string;
  facebook: string;
  greeting: string;
  name: string;
  path: string;
};
const base = {
  phone: "0982899620",
  zalo: "0982899620",
  facebook: "mtsoft25",
  greeting: "",
  name: "ShopSell",
  path: "/san-pham",
};
const topics = [
  "Tìm sản phẩm",
  "Đơn hàng",
  "Thanh toán QR",
  "Dùng voucher",
  "Liên hệ",
];
type Answer = { text: string; href: string; label: string };
function answer(input: string, c: Contact): Answer {
  const contact = c.zalo
    ? { label: "Nhắn Zalo", href: "https://zalo.me/" + c.zalo }
    : c.phone
      ? { label: "Gọi điện", href: "tel:" + c.phone }
      : c.facebook
        ? { label: "Facebook", href: "https://facebook.com/" + c.facebook }
        : { label: "Xem cửa hàng", href: c.path };
  const q = input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
  const orders = { href: "/don-hang", label: "Xem đơn hàng" };
  if (/huy don/.test(q))
    return {
      ...orders,
      text: "Mở đơn hàng rồi chọn Hủy đơn. Bạn chỉ có thể tự hủy khi tất cả shop còn chờ xác nhận và bạn chưa thanh toán hoặc báo chuyển tiền.",
    };
  if (/thanh toan|chuyen khoan|chuyen tien|vietqr|qr|cod/.test(q))
    return {
      ...orders,
      text: "Bạn có thể chọn COD hoặc thanh toán online nếu shop hỗ trợ. Đặt hàng xong, quét mã QR của từng shop, kiểm tra người nhận và số tiền, rồi chọn “Tôi đã chuyển tiền”. Nếu đã bị trừ tiền, đừng chuyển thêm khi chờ shop xác nhận.",
    };
  if (/voucher|giam gia|khuyen mai|theo doi/.test(q))
    return {
      text: "Vào trang shop và chọn Theo dõi để mở mã dành cho người theo dõi. Khi đặt hàng, chọn mã phù hợp với giá trị đơn của shop đó.",
      href: c.path,
      label: "Khám phá các shop",
    };
  if (/don hang|giao hang|van chuyen|tra cuu/.test(q))
    return {
      ...orders,
      text: "Vào Đơn hàng và chọn Xem chi tiết để kiểm tra sản phẩm, trạng thái giao hàng và thanh toán của từng shop.",
    };
  if (/lien he|hotline|zalo|nhan vien|tu van|doi tra|hoan tien/.test(q))
    return {
      text:
        "Thông tin liên hệ của " + c.name + (c.phone ? " · " + c.phone : ""),
      ...contact,
    };
  if (/gio hang|dat hang|cach mua/.test(q))
    return {
      text: "Chọn màu, kích cỡ và số lượng trên trang sản phẩm. Bấm Mua ngay hoặc thêm vào giỏ rồi chọn các sản phẩm muốn đặt.",
      href: "/gio-hang",
      label: "Mở giỏ hàng",
    };
  if (/^(xin chao|chao|hi|hello)\b/.test(q))
    return {
      text: "Chào bạn! Bạn muốn tìm trang phục nào? Hãy nhập tên sản phẩm, chẳng hạn “áo sơ mi”.",
      href: c.path,
      label: "Xem sản phẩm",
    };
  const search = input
    .replace(/^(?:tôi muốn tìm|mình muốn tìm|tìm giúp tôi|tìm|mua)\s+/i, "")
    .trim();
  if (
    /\b(ao|quan|dam|vay|jeans|vest|hoodie|polo|thun)\b/.test(q) ||
    q.startsWith("tim ")
  )
    return {
      text: "Bạn có thể xem kết quả rồi lọc thêm theo màu, kích cỡ và giá.",
      href:
        search === "sản phẩm"
          ? c.path
          : c.path + "?q=" + encodeURIComponent(search.slice(0, 100)),
      label:
        search === "sản phẩm"
          ? "Xem sản phẩm"
          : "Tìm “" + search.slice(0, 60) + "”",
    };
  return {
    text: "Mình chưa hiểu câu hỏi này. Bạn có thể chọn một chủ đề bên dưới hoặc nhắn người hỗ trợ.",
    ...contact,
  };
}
export default function Support({ contact = base }: { contact?: Contact }) {
  const [compact, setCompact] = useState(false);
  const [messages, setMessages] = useState<
    { question: string; reply: Answer }[]
  >([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const history = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (history.current)
      history.current.scrollTop = history.current.scrollHeight;
  }, [messages]);
  function ask(value: string) {
    const question = value.trim();
    if (!question) return;
    setMessages((old) => [
      ...old.slice(-29),
      { question, reply: answer(question, contact) },
    ]);
    if (field.current) field.current.value = "";
  }
  return (
    <>
      <aside className={styles.rail} aria-label="Liên hệ ShopSell">
        <button
          className={styles.fold}
          type="button"
          aria-expanded={!compact}
          aria-label={compact ? "Mở các kênh liên hệ" : "Thu gọn liên hệ"}
          onClick={() => setCompact(!compact)}
        >
          {compact ? "+" : "−"}
        </button>
        {!compact && (
          <>
            {contact.zalo && (
              <a
                className={styles.zalo}
                aria-label="Nhắn Zalo"
                title="Nhắn Zalo"
                href={"https://zalo.me/" + contact.zalo}
                target="_blank"
                rel="noopener noreferrer"
              >
                Zalo
              </a>
            )}
            {contact.facebook && (
              <a
                className={styles.facebook}
                aria-label="Facebook"
                title="Facebook"
                href={"https://www.facebook.com/" + contact.facebook}
                target="_blank"
                rel="noopener noreferrer"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M14 24V13h3.7l.6-4.2H14V6.2c0-1.2.4-2 2.2-2H18V.4C17.3.2 16.2 0 14.8 0 11.3 0 9 2 9 5.9v2.9H5.5V13H9v11Z"
                  />
                </svg>
              </a>
            )}
            {contact.phone && (
              <a
                className={styles.phone}
                aria-label={"Gọi " + contact.phone}
                title={"Gọi " + contact.phone}
                href={"tel:" + contact.phone}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M6 2H3.5C2.6 2 2 2.7 2 3.6 2 13.7 10.3 22 20.4 22c.9 0 1.6-.6 1.6-1.5V17c0-.7-.5-1.3-1.2-1.5l-4.1-1c-.5-.1-1 0-1.4.4l-2.1 2.2a17 17 0 0 1-6.3-6.3l2.2-2.1c.4-.4.5-.9.4-1.4l-1-4.1A1.6 1.6 0 0 0 7 2Z"
                  />
                </svg>
              </a>
            )}
          </>
        )}
        <button
          type="button"
          className={styles.bot}
          title="Chat với bot"
          aria-label="Chat với bot"
          aria-haspopup="dialog"
          onClick={() => dialog.current?.showModal()}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M12 3v3M2 12v3m20-3v3" />
            <rect x="4" y="6" width="16" height="14" rx="5" />
            <path d="M9 11v1m6-1v1m-5 4h4" />
          </svg>
        </button>
      </aside>
      <dialog
        ref={dialog}
        className={styles.panel}
        aria-labelledby="support-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className={styles.shell}>
          <header>
            <div>
              <strong id="support-title">Trợ lý {contact.name}</strong>
              <small>Trả lời tự động</small>
            </div>
            <button
              aria-label="Đóng chat"
              onClick={() => dialog.current?.close()}
            >
              ×
            </button>
          </header>
          <div
            ref={history}
            className={styles.history}
            role="log"
            aria-label="Tin nhắn"
          >
            <p>
              {contact.greeting ||
                "Chào bạn! Mình có thể giúp bạn tìm quần áo, dùng voucher hoặc xem cách thanh toán."}
            </p>
            {messages.map(({ question, reply }, i) => (
              <div key={i}>
                <p className={styles.question}>{question}</p>
                <p>
                  {reply.text}
                  <Link
                    href={reply.href}
                    onClick={() => dialog.current?.close()}
                  >
                    {reply.label} →
                  </Link>
                </p>
              </div>
            ))}
          </div>
          <div className={styles.topics}>
            {topics.map((t) => (
              <button key={t} onClick={() => ask(t)}>
                {t}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(field.current?.value ?? "");
            }}
          >
            <input
              ref={field}
              aria-label="Nhập câu hỏi"
              placeholder="Nhập câu hỏi…"
              maxLength={250}
              autoComplete="off"
            />
            <button>Gửi</button>
          </form>
        </div>
      </dialog>
    </>
  );
}
