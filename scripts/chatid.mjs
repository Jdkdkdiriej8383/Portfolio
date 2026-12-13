// Показать chat id: запусти бота, отправь ему /start, потом выполни npm run chatid.
// Скрипт забирает последнее сообщение из Telegram и печатает chat id.
// После этого впиши значение в .env.local (TELEGRAM_CHAT_ID=...).

const token = process.env.TELEGRAM_BOT_TOKEN;

if (!token) {
  console.error("\n[ошибка] Нет TELEGRAM_BOT_TOKEN в .env.local\n");
  process.exit(1);
}

const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates`);
const data = await res.json();

if (!data.ok) {
  console.error(`\n[ошибка] ${data.description}\n`);
  process.exit(1);
}

const updates = data.result ?? [];
if (updates.length === 0) {
  console.log("\nСообщений нет. Открой бота в Telegram, нажми Start, потом запусти снова.\n");
  process.exit(0);
}

const last = updates[updates.length - 1];
const chat = last.message?.chat ?? last.callback_query?.message?.chat;
if (!chat) {
  console.log("\nНе нашёл chat. Отправь боту любое сообщение и запусти снова.\n");
  process.exit(0);
}

console.log(`\nchat id: ${chat.id}`);
if (chat.username) console.log(`ник: @${chat.username}`);
console.log(`\nВпиши в .env.local: TELEGRAM_CHAT_ID=${chat.id}\n`);
