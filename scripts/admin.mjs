// Вход в админку: padmin (терминал) -> кнопка в Telegram -> ссылка в терминале.
//
// Запуск: padmin  (алиас на npm run admin)
// Бот работает на этом же процессе: слушает Telegram, пока терминал запущен.
// Статичный хостинг Firebase не держит такой бот — он живёт в терминале,
// а в браузере открывается ссылка на живой сайт.

// Ссылка по умолчанию — на сайт на Firebase, а не на localhost (иначе 404 без dev).
// Если в .env.local вдруг остался localhost — игнорируем его и берём сайт на Firebase.
const rawSite = (process.env.SITE_URL ?? "").trim();
const SITE_URL = (rawSite.startsWith("http") && !/localhost|127\.0\.0\.1/.test(rawSite) ? rawSite : "https://lastcode887.web.app").replace(/\/$/, "");

import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const {
  TELEGRAM_BOT_TOKEN: BOT_TOKEN,
  TELEGRAM_CHAT_ID: CHAT_ID,
  ADMIN_UID = "owner",
  FIREBASE_SERVICE_ACCOUNT = "./service-account.json",
} = process.env;

function fail(message) {
  console.error(`\n[ошибка] ${message}\n`);
  process.exit(1);
}

if (!BOT_TOKEN) fail("Нет TELEGRAM_BOT_TOKEN в .env.local");
if (!CHAT_ID) fail("Нет TELEGRAM_CHAT_ID в .env.local (npm run chatid)");

const hasKey = fs.existsSync(FIREBASE_SERVICE_ACCOUNT);
if (hasKey) {
  initializeApp({
    credential: cert(JSON.parse(fs.readFileSync(FIREBASE_SERVICE_ACCOUNT, "utf8"))),
  });
} else {
  fail(`Нет файла ${FIREBASE_SERVICE_ACCOUNT}. Скачай ключ в Firebase: Настройки проекта -> Сервисные аккаунты.`);
}

const pending = new Map(); // nonce -> время создания
const TTL = 5 * 60 * 1000; // кнопка в Telegram живёт 5 минут

const line = "─".repeat(56);
function banner() {
  console.log("╔" + line + "╗");
  console.log("║  ПОРТФОЛИО · ВХОД В АДМИНКУ" + " ".repeat(26) + "║");
  console.log("╠" + line + "╣");
  console.log("║  Сайт:      " + SITE_URL + " ".repeat(Math.max(0, 44 - SITE_URL.length)) + "║");
  console.log("║  Шаг:       Подтверди вход в Telegram (кнопка)         ║");
  console.log("║  Срок:      Ссылка входа — 1 час                        ║");
  console.log("╚" + line + "╝\n");
  console.log("→ Отправляю запрос в Telegram… жму кнопку на телефоне.\n");
}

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
      "Если это ты — нажми кнопку ниже. Ссылка придёт в терминал и будет работать 1 час.",
    reply_markup: {
      inline_keyboard: [[{ text: "✅ Это я, войти", callback_data: `ok:${nonce}` }]],
    },
  });
  console.log("✓ Запрос ушёл в Telegram. Жду подтверждение… (5 минут)");
}

async function approve(nonce) {
  if (!pending.has(nonce)) return false;
  const at = pending.get(nonce);
  pending.delete(nonce);
  if (Date.now() - at > TTL) return false;

  const token = await getAuth().createCustomToken(ADMIN_UID, { admin: true });
  const link = `${SITE_URL}/enter/?t=${encodeURIComponent(token)}`;

  await tg("sendMessage", {
    chat_id: CHAT_ID,
    text: "Готово. Ссылка также напечатана в терминале, действует 1 час.",
    disable_web_page_preview: true,
    reply_markup: { inline_keyboard: [[{ text: "Открыть админку", url: link }]] },
  });

  console.log("\n╔" + line + "╗");
  console.log("║  ✅ ВХОД ПОДТВЕРЖДЁН" + " ".repeat(34) + "║");
  console.log("╚" + line + "╝");
  console.log("Ссылка в админку (работает 1 час):");
  console.log(link + "\n");
  console.log("Нажми ссылку — попадёшь в /admin/. Окно терминала можно закрыть.\n");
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
    await tg("sendMessage", {
      chat_id: msg.chat.id,
      text: `Это личный бот. Твой chat id: ${msg.chat.id}`,
    });
    return;
  }
  const text = String(msg.text ?? "");
  if (text.startsWith("/admin")) {
    console.log("→ /admin в Telegram: повторяю запрос подтверждения.");
    await askConfirm();
  } else if (text.startsWith("/id")) {
    await tg("sendMessage", { chat_id: CHAT_ID, text: `chat id: ${msg.chat.id}` });
  } else if (text.startsWith("/start") || text.startsWith("/help")) {
    await tg("sendMessage", {
      chat_id: CHAT_ID,
      text: "Команды: /admin — новый запрос входа, /id — chat id, /help — помощь.",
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

  banner();
  await askConfirm().catch((e) => console.error("[telegram]", e.message));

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
