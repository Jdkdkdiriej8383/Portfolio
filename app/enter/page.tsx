"use client";

import { useEffect, useState } from "react";
import { signInWithCustomToken } from "firebase/auth";
import { auth } from "@/lib/firebase";

export default function EnterPage() {
  const [msg, setMsg] = useState("Проверяю ссылку…");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("t");
    if (!token) {
      setMsg("В ссылке нет ключа. Запусти npm run admin и открой новую ссылку из Telegram.");
      return;
    }
    signInWithCustomToken(auth, token)
      .then(() => window.location.replace("/admin/"))
      .catch((e: Error) => {
        setMsg(`Ссылка не сработала или устарела: ${e.message}. Сделай новую: npm run admin.`);
      });
  }, []);

  return (
    <div className="page">
      <div className="mono">Вход в админку</div>
      <h1 style={{ fontSize: 36 }}>Проверка ключа</h1>
      <p className="muted">{msg}</p>
    </div>
  );
}
