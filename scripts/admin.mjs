// Вход в админку из терминала.
// Запуск: npm run admin  (нужен .env.local)
//
// Схема: терминал -> кнопка в Telegram -> одноразовая ссылка -> браузер.
// Ссылка содержит ключ Firebase (custom token) с меткой admin: true.
//
// Бот работает и без ключа сервисного аккаунта: тогда он отвечает на /start,
// /id и /admin подсказкой, чего не хватает. Ссылку входа он выдаёт только
// когда service-account.json на месте.

import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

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
if (!CHAT_ID) {
  fail(
    "Нет TELEGRAM_CHAT_ID в .env.local. Отправь боту /start и запусти: npm run chatid"
  );
}

const hasKey = fs.existsSync(FIREBASE_SERVICE_ACCOUNT);
if (hasKey) {
  initializeApp({
    credential: cert(JSON.parse(fs.readFileSync(FIREBASE_SERVICE_ACCOUNT, "utf8"))),
  });
}

const KEY_HELP =
  `Ключ Firebase не найден: ${FIREBASE_SERVICE_ACCOUNT}\n\n` +
  "Как получить:\n" +
  "1. console.firebase.google.com -> твой проект\n" +
  "2. Настройки проекта -> Сервисные аккаунты\n" +
  "3. «Создать новый закрытый ключ»\n" +
  "4. Положи файл в папку проекта как service-account.json\n" +
  "5. Перезапусти npm run admin";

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
  if (!hasKey) {
    await tg("sendMessage", { chat_id: CHAT_ID, text: KEY_HELP });
    return;
  }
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

  const token = await getAuth().createCustomToken(ADMIN_UID, { admin: true });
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
      const ok = hasKey ? await approve(data.slice(3)) : false;
      await tg("answerCallbackQuery", {
        callback_query_id: cq.id,
        text: ok ? "Вход разрешён" : hasKey ? "Ссылка запроса устарела" : "Нет ключа Firebase",
      });
    }
    return;
  }

  const msg = update.message;
  if (!msg) return;
  if (String(msg.chat.id) !== String(CHAT_ID)) {
    await tg("sendMessage", {
      chat_id: msg.chat.id,
      text: `Это личный бот. Твой chat id: ${msg.chat.id}`,
    });
    return;
  }

  const text = String(msg.text ?? "");

  if (text.startsWith("/start") || text.startsWith("/help")) {
    if (!hasKey) {
      await tg("sendMessage", { chat_id: CHAT_ID, text: KEY_HELP });
      return;
    }
    await tg("sendMessage", {
      chat_id: CHAT_ID,
      text: "Я бот портфолио. Отправь /admin — пришлю кнопку входа в админку.",
    });
    return;
  }
  if (text.startsWith("/admin")) await askConfirm();
  else if (text.startsWith("/id")) {
    await tg("sendMessage", { chat_id: CHAT_ID, text: `chat id: ${msg.chat.id}` });
  } else {
    await tg("sendMessage", {
      chat_id: CHAT_ID,
      text: "Команды: /admin — вход в админку, /id — chat id, /help — помощь.",
    });
  }
}

async function loop() {
  try {
    await tg("setMyCommands", {
      commands: [
        { command: "admin", description: "Вход в админку" },
        { command: "id", description: "Показать chat id" },
        { command: "help", description: "Помощь" },
      ],
    });
  } catch (e) {
    console.error("[меню]", e.message);
  }

  console.log(`\nБот на связи. Адрес сайта: ${SITE_URL}`);
  if (!hasKey) console.log(`[внимание] нет файла ${FIREBASE_SERVICE_ACCOUNT} — ссылку входа бот не выдаст`);
  console.log("Открой Telegram и отправь боту /admin. Жду…\n");

  let offset = 0;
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
