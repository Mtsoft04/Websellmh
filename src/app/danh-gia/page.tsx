"use client";

import { FormEvent, useState } from "react";

export default function ReviewPage() {
  const [orderItemId, setOrderItemId] = useState("");
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderItemId: Number(orderItemId), rating: Number(rating), comment }),
    });
    const data = await response.json();
    setMessage(response.ok ? "Đã gửi đánh giá." : data.error);
  }

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 py-8">
      <h1 className="text-2xl font-bold">Đánh giá sản phẩm</h1>
      <form onSubmit={submit} className="mt-5 grid gap-3 rounded-xl border p-4">
        <input type="number" className="rounded-lg border px-3 py-2" value={orderItemId} onChange={(e) => setOrderItemId(e.target.value)} placeholder="Order item ID" required />
        <select className="rounded-lg border px-3 py-2" value={rating} onChange={(e) => setRating(e.target.value)}>
          {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} sao</option>)}
        </select>
        <textarea className="rounded-lg border px-3 py-2" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Nhận xét" />
        <button className="rounded-lg bg-black px-4 py-2 text-white">Gửi đánh giá</button>
      </form>
      {message && <p role="status" className="mt-4">{message}</p>}
    </main>
  );
}
