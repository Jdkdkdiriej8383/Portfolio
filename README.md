# Портфолио с админкой

Сайт портфолио: тёмный минимализм, проекты в Firebase, админка в браузере,
вход через терминал + Telegram, помощник ИИ (бесплатно).

## Что внутри

- **Сайт** (`/`) — карточки проектов, фильтры по типу и тегам, счётчик просмотров.
- **Админка** (`/admin/`) — добавить, изменить, скрыть, удалить проект, статистика.
- **Вход** (`/enter/`) — принимает одноразовую ссылку из терминала.
- **Терминал** (`npm run admin`) — просит подтверждение в Telegram и печатает ссылку.
- **ИИ** — пишет описание и теги, исправляет ошибки, делает обложку.

## Настройка (один раз)

### 1. Firebase

1. Открой https://console.firebase.google.com и создай проект. План Spark (бесплатный) подходит.
2. **Создай базу**: Build → Firestore Database → Create database → *Production mode* → регион (например `europe-west3`).
3. **Включи вход**: Build → Authentication → Get started → во вкладке Sign-in method активируй **Anonymous** (нужен для внутренней работы, пользователей это не видно).
4. **Добавь веб-приложение**: Настройки проекта (шестерёнка) → Твои приложения → иконка `</>`.
   Скопируй значения в `.env.local`:

```
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

5. **Скачай ключ сервисного аккаунта**: Настройки проекта → Сервисные аккаунты → Создать новый закрытый ключ.
   Положи файл как `service-account.json` в корень проекта. Никому не давай: файл в `.gitignore`.

### 2. Telegram-бот

1. Напиши `@BotFather` в Telegram → `/newbot` → получи токен.
2. Запиши токен в `.env.local` в `TELEGRAM_BOT_TOKEN`.
3. Напиши своему боту `/start`.
4. Выполни `npm run chatid` — скрипт напечатает chat id.
5. Запиши этот id в `.env.local`:

```
TELEGRAM_BOT_TOKEN=123456:ABC...
TELEGRAM_CHAT_ID=123456789
SITE_URL=https://твой-сайт.web.app
```

`SITE_URL` — адрес сайта после деплоя. Для локальной проверки: `http://localhost:3000`.

### 3. Проект Firebase для деплоя

В `.firebaserc` уже записан проект `lastcode887`. Если id другой — замени его там же.
Включи Hosting: Build → Hosting → Get started.

## Запуск локально

```bash
npm install
npm run dev
```

Открой http://localhost:3000.

## Вход в админку

```bash
padmin
```

Работает в любой папке: команда сама переходит в папку проекта.
Если `padmin` не найден, запусти из папки проекта `npm run padmin`.

1. В терминале появится рамка и уйдёт запрос в Telegram.
2. Нажми в Telegram кнопку «Это я, войти».
3. Ссылка появится в терминале — открой её (она же приходит в Telegram).
4. Сессия останется в этом браузере.

Ссылка ведёт на `https://lastcode887.web.app/enter/`. Живёт 1 час. Ключ сервисного аккаунта и токен бота остаются на твоём компьютере.

## ИИ

В админке открой «Ключ ИИ и провайдер» и вставь бесплатный ключ:

- **Groq** — https://console.groq.com/keys (30 запросов в минуту, 1000 в день).
- **Google Gemini** — https://aistudio.google.com/apikey (лимиты показаны в AI Studio).

Ключ хранится только в твоём браузере (`localStorage`), в код не попадает.
Если один провайдер не отвечает (например, ошибка Cross-Origin), переключись на второй.

Обложка рисуется через бесплатный сервис Pollinations (без ключа). Если картинка не
загрузилась — вставь любую свою ссылку в поле «Ссылка на картинку-обложку».

## Публикация

```bash
npm install -g firebase-tools   # один раз
firebase login                  # один раз
npm run deploy
```

`npm run deploy` собирает сайт и загружает его вместе с правилами базы.
Сайт откроется на `https://lastcode887.web.app`.

## Авто-деплой из GitHub

Файл `.github/workflows/deploy.yml` собирает сайт и выкладывает его на Firebase
при каждом `git push` в ветку `main`. Работает на бесплатном плане.

Один раз добавь ключи в GitHub: репозиторий → Settings → Secrets and variables →
Actions → New repository secret.

| Имя секрета | Что положить |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | из консоли Firebase (веб-приложение) |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `lastcode887.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `lastcode887` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | из консоли Firebase (веб-приложение) |
| `FIREBASE_SERVICE_ACCOUNT` | **всё содержимое** файла `service-account.json` |

Проверить: вкладка Actions в GitHub → workflow «Deploy to Firebase».

## Что менять

- **Текст о себе, имя, ссылки** — `content/site.ts`.
- **Внешний вид** — `app/globals.css`.
- **Права доступа** — `firestore.rules`.
- **Проекты** — только через админку.

## Если что-то не работает

- «Не удалось загрузить проекты» — проверь `.env.local` и что база создана.
- «Нет прав» — ключ выдаётся только через `npm run admin`.
- Ссылка не открылась — сделай новую: `npm run admin`.
- `firebase: not found` — установи `firebase-tools` или используй `npx firebase-tools`.
