// Вход в админку из терминала.
// Запуск: npm run admin  (нужен .env.local)
//
// Схема: терминал -> кнопка в Telegram -> одноразовая ссылка -> браузер.
// Ссылка содержит ключ Firebase (custom token) с меткой admin: true.

import { randomUUID } from "node:crypto";
import fs from "node:fs";
import admin from "firebase-admin";

const {
  TELEGRAM_BOT_TOKEN: BOT_TOKEN,
  TELEGRAM_CHAT_ID: CHAT_ID,
  SITE_URL = "http://localhost:3000",
  ADMIN_UID = "owner",
  FIREBASE_SERVICE_ACCOUNT = "./service-account.json",
} = process.env;

function fail(message) {
  console.error(`\n[ошибка] ${message}\n`);
  process.exit(1);
}

if (!BOT_TOKEN) fail("Нет TELEGRAM_BOT_TOKEN в .env.local");
if (!CHAT_ID) fail("Нет TELEGRAM_CHAT_ID в .env.local");
if (!fs.existsSync(FIREBASE_SERVICE_ACCOUNT)) {
  fail(`Нет файла ключа: ${FIREBASE_SERVICE_ACCOUNT}. Скачай его в Firebase: Настройки проекта -> Сервисные аккаунты.`);
}

admin.initializeApp({
  credential: admin.credential.cert(JSON.parse(fs.readFileSync(FIREBASE_SERVICE_ACCOUNT, "utf8"))),
});

const pending = new Map(); // nonce -> время создания
const TTL = 5 * 60 * 1000;

async function tg(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`${method}: ${data.description ?? res.status}`);
  return data.result;
}

async function askConfirm() {
  for (const [nonce, at] of pending) if (Date.now() - at > TTL) pending.delete(nonce);
  const nonce = randomUUID();
  pending.set(nonce, Date.now());
  await tg("sendMessage", {
    chat_id: CHAT_ID,
    text:
      "🔐 Запрос входа в админку портфолио.\n\n" +
      "Если это ты — нажми кнопку ниже. Ссылка придёт сюда же и будет работать 1 час.",
    reply_markup: {
      inline_keyboard: [[{ text: "✅ Это я, войти", callback_data: `ok:${nonce}` }]],
    },
  });
  console.log("→ Запрос отправлен в Telegram. Подтверди на телефоне.");
}

async function approve(nonce) {
  if (!pending.has(nonce)) return false;
  const at = pending.get(nonce);
  pending.delete(nonce);
  if (Date.now() - at > TTL) return false;

  const token = await admin.auth().createCustomToken(ADMIN_UID, { admin: true });
  const link = `${SITE_URL.replace(/\/$/, "")}/enter/?t=${encodeURIComponent(token)}`;

  await tg("sendMessage", {
    chat_id: CHAT_ID,
    text: `Готово. Ссылка действует 1 час:\n\n${link}`,
    disable_web_page_preview: true,
    reply_markup: { inline_keyboard: [[{ text: "Открыть админку", url: link }]] },
  });
  console.log("\n✅ Вход разрешён. Ссылка отправлена в Telegram и напечатана ниже:\n");
  console.log(link + "\n");
  return true;
}

async function handle(update) {
  if (update.callback_query) {
    const cq = update.callback_query;
    const fromAllowed = String(cq.message?.chat?.id) === String(CHAT_ID);
    const data = String(cq.data ?? "");
    if (!fromAllowed) {
      await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Нет доступа" });
      return;
    }
    if (data.startsWith("ok:")) {
      const ok = await approve(data.slice(3));
      await tg("answerCallbackQuery", {
        callback_query_id: cq.id,
        text: ok ? "Вход разрешён" : "Ссылка запроса устарела",
      });
    }
    return;
  }

  const msg = update.message;
  if (!msg) return;
  if (String(msg.chat.id) !== String(CHAT_ID)) {
    await tg("sendMessage", { chat_id: msg.chat.id, text: "Это личный бот." });
    return;
  }
  const text = String(msg.text ?? "");
  if (text.startsWith("/start") || text.startsWith("/admin")) await askConfirm();
  else if (text.startsWith("/id")) await tg("sendMessage", { chat_id: CHAT_ID, text: `chat id: ${msg.chat.id}` });
}

async function loop() {
  let offset = 0;
  console.log(`\nБот готов. Адрес сайта: ${SITE_URL}`);
  console.log("Открой Telegram и отправь боту /admin (или /start). Жду…\n");
  for (;;) {
    try {
      const updates = await tg("getUpdates", {
        offset,
        timeout: 30,
        allowed_updates: ["message", "callback_query"],
      });
      for (const u of updates) {
        offset = u.update_id + 1;
        try {
          await handle(u);
        } catch (e) {
          console.error("[обновление]", e.message);
        }
      }
    } catch (e) {
      console.error(`[сеть] ${e.message}. Повтор через 3 с.`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

loop();
