"use client";

import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db, firebaseReady } from "@/lib/firebase";
import { Provider, coverUrl, draftProject, fixText } from "@/lib/ai";

type Props = {
  title: string;
  liveUrl: string;
  repoUrl: string;
  summary: string;
  description: string;
  tags: string[];
  onApply: (patch: {
    summary?: string;
    description?: string;
    tags?: string[];
    cover?: string;
  }) => void;
};

export default function AiTools(props: Props) {
  const [provider, setProvider] = useState<Provider>("groq");
  const [key, setKey] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [coverPrompt, setCoverPrompt] = useState("");

  useEffect(() => {
    const p = localStorage.getItem("aiProvider");
    if (p === "groq" || p === "gemini") setProvider(p);
    const local = localStorage.getItem("aiKey") ?? "";
    if (local) {
      setKey(local);
      return;
    }
    if (!firebaseReady) return;
    // Ключа нет в этом браузере — берём тот, что сохранён в базе.
    // База отдаёт его только вошедшему админу.
    void (async () => {
      try {
        const snap = await getDoc(doc(db, "settings", "ai"));
        if (!snap.exists()) return;
        const data = snap.data() as { groqKey?: string; geminiKey?: string };
        const stored = p === "gemini" ? data.geminiKey : data.groqKey;
        if (stored) {
          setKey(stored);
          localStorage.setItem("aiKey", stored);
        }
      } catch {
        // нет прав или нет сети — просто ждём ключ из поля ниже
      }
    })();
  }, []);

  function saveKey(value: string, nextProvider: Provider) {
    setKey(value);
    setProvider(nextProvider);
    localStorage.setItem("aiKey", value);
    localStorage.setItem("aiProvider", nextProvider);
  }

  // В базу пишем не на каждую букву, а когда поле теряет фокус.
  function saveKeyToDb(value: string, nextProvider: Provider) {
    if (!firebaseReady || !value.trim()) return;
    const patch = nextProvider === "gemini" ? { geminiKey: value, provider: "gemini" } : { groqKey: value, provider: "groq" };
    void setDoc(doc(db, "settings", "ai"), patch, { merge: true }).catch(() => {});
  }

  async function run(label: string, job: () => Promise<void>) {
    if (!key.trim()) {
      setError("Сначала вставь ключ ИИ ниже.");
      return;
    }
    setBusy(label);
    setError("");
    try {
      await job();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  function writeDraft() {
    void run("text", async () => {
      const input = [
        notes,
        props.title && `Название: ${props.title}`,
        props.liveUrl && `Сайт: ${props.liveUrl}`,
        props.repoUrl && `Код: ${props.repoUrl}`,
      ]
        .filter(Boolean)
        .join("\n");
      if (input.length < 3) throw new Error("Вставь ссылку или пару слов о проекте.");
      const draft = await draftProject(provider, key, input);
      setCoverPrompt(draft.coverPrompt);
      props.onApply({
        summary: draft.summary,
        description: draft.description,
        tags: draft.tags,
      });
    });
  }

  function fix() {
    void run("fix", async () => {
      const text = [props.summary, props.description].filter(Boolean).join("\n\n");
      if (!text.trim()) throw new Error("Текст пустой — сначала сгенерируй или напиши его.");
      const fixed = await fixText(provider, key, text);
      const parts = fixed.split("\n\n");
      props.onApply({
        summary: parts.length > 1 ? parts[0].trim() : props.summary,
        description: parts.length > 1 ? parts.slice(1).join("\n\n").trim() : fixed.trim(),
      });
    });
  }

  function makeCover() {
    void run("cover", async () => {
      const prompt =
        coverPrompt || [props.title, ...props.tags].filter(Boolean).join(", ") || "developer portfolio";
      const url = coverUrl(prompt);
      props.onApply({ cover: url });
    });
  }

  return (
    <div className="panel">
      <div className="spread" style={{ marginBottom: 14 }}>
        <h2 style={{ margin: 0 }}>Помощник ИИ</h2>
        <span className="mono">бесплатно</span>
      </div>

      <div className="field">
        <label>Ссылка или заметки о проекте</label>
        <textarea
          rows={3}
          placeholder="Например: https://мой-сайт.ru — сайт для заказа тортов, админка, корзина"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div className="row" style={{ flexWrap: "wrap", marginBottom: 16 }}>
        <button className="btn" onClick={writeDraft} disabled={!!busy}>
          {busy === "text" ? "Пишу…" : "Написать текст и теги"}
        </button>
        <button className="btn ghost" onClick={fix} disabled={!!busy}>
          {busy === "fix" ? "Правлю…" : "Исправить ошибки"}
        </button>
        <button className="btn ghost" onClick={makeCover} disabled={!!busy}>
          {busy === "cover" ? "Рисую…" : "Сделать обложку"}
        </button>
      </div>

      {error ? <div className="notice">{error}</div> : null}

      <details>
        <summary className="muted" style={{ cursor: "pointer", fontSize: 13 }}>
          Ключ ИИ и провайдер {key ? "· ключ сохранён" : "· ключ не задан"}
        </summary>
        <div className="field" style={{ marginTop: 12 }}>
          <label>Провайдер</label>
          <select
            value={provider}
            onChange={(e) => saveKey(key, e.target.value as Provider)}
            style={{ maxWidth: 240 }}
          >
            <option value="groq">Groq (console.groq.com/keys)</option>
            <option value="gemini">Google Gemini (aistudio.google.com/apikey)</option>
          </select>
        </div>
        <div className="field">
          <label>Ключ API</label>
          <input
            type="password"
            placeholder="gsk_… или AIza…"
            value={key}
            onChange={(e) => saveKey(e.target.value, provider)}
            onBlur={(e) => saveKeyToDb(e.target.value, provider)}
          />
        </div>
        <p className="muted" style={{ fontSize: 12 }}>
          Ключ хранится в базе и открывается только вошедшему админу. В коде сайта его нет.
        </p>
      </details>
    </div>
  );
}
