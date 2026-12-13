// Бесплатные ИИ-провайдеры. Оба работают без карты.
// groq   — ключ: https://console.groq.com/keys
// gemini — ключ: https://aistudio.google.com/apikey
export type Provider = "groq" | "gemini";

export type Draft = {
  summary: string;
  description: string;
  tags: string[];
  coverPrompt: string;
};

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "openai/gpt-oss-120b";
const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";
const GEMINI_MODEL = "gemini-2.5-flash";

async function ask(provider: Provider, key: string, system: string, user: string): Promise<string> {
  if (provider === "groq") {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0.6,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Groq: ${res.status} ${await res.text()}`);
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? "";
  }

  const res = await fetch(`${GEMINI_URL}?key=${encodeURIComponent(key)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { temperature: 0.6 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini: ${res.status} ${await res.text()}`);
  const data = await res.json();
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  return parts.map((p: { text?: string }) => p.text ?? "").join("");
}

function readJson(text: string): Draft {
  const clean = text.replace(/```json/gi, "").replace(/```/g, "").trim();
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("ИИ вернул текст без JSON: " + clean.slice(0, 200));
  const raw = JSON.parse(clean.slice(start, end + 1));
  return {
    summary: String(raw.summary ?? "").trim(),
    description: String(raw.description ?? "").trim(),
    tags: Array.isArray(raw.tags) ? raw.tags.map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 8) : [],
    coverPrompt: String(raw.coverPrompt ?? "").trim(),
  };
}

export async function draftProject(provider: Provider, key: string, input: string): Promise<Draft> {
  const system =
    "Ты помощник разработчика, который ведёт портфолио. Пиши по-русски, коротко и по делу. " +
    "Ответь только JSON без пояснений: " +
    '{"summary": "...", "description": "...", "tags": ["..."], "coverPrompt": "..."}. ' +
    "summary — одно предложение до 140 знаков. description — 2–4 абзаца на 600–900 знаков, " +
    "что за проект, какие задачи решает, какие технологии. tags — 3–6 коротких тегов в нижнем регистре. " +
    "coverPrompt — короткое описание обложки на английском, без текста на картинке. " +
    "Не выдумывай факты, которых нет во входных данных.";
  const user = `Данные о проекте (ссылка, заметки или текст):\n${input}`;
  return readJson(await ask(provider, key, system, user));
}

export async function fixText(provider: Provider, key: string, text: string): Promise<string> {
  const system =
    "Ты редактор. Исправь орфографию, пунктуацию и грамматику. Сохрани смысл, стиль и язык. " +
    "Верни только исправленный текст, без пояснений.";
  return (await ask(provider, key, system, text)).trim();
}

export function coverUrl(prompt: string): string {
  const seed = Math.floor(Math.random() * 1_000_000);
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(
    prompt + ", abstract minimal cover, dark background, no text"
  )}?width=1200&height=630&nologo=true&seed=${seed}`;
}
