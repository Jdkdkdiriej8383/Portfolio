"use client";

import { useState } from "react";
import { PageType, SitePage, pageTypeLabels } from "@/lib/types";
import { pageHref, slugify } from "@/lib/pages";

type Props = {
  initial: SitePage;
  saving: boolean;
  onSave: (p: SitePage) => Promise<void>;
  onCancel: () => void;
};

export default function PageForm({ initial, saving, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<SitePage>(initial);
  const [slugText, setSlugText] = useState(initial.slug);
  const [error, setError] = useState("");

  function set<K extends keyof SitePage>(field: K, value: SitePage[K]) {
    setDraft((d) => ({ ...d, [field]: value }));
  }

  const slug = slugify(slugText || draft.title);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.title.trim()) {
      setError("Нужно название страницы.");
      return;
    }
    if (!slug) {
      setError("Нужен адрес страницы латинскими буквами.");
      return;
    }
    setError("");
    await onSave({ ...draft, slug });
  }

  return (
    <form onSubmit={submit}>
      <div className="panel">
        <div className="spread" style={{ marginBottom: 16 }}>
          <h2 style={{ margin: 0 }}>{draft.id ? "Изменить страницу" : "Новая страница"}</h2>
          <button type="button" className="btn ghost small" onClick={onCancel}>
            Отмена
          </button>
        </div>

        <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
          <div className="field" style={{ flex: "1 1 260px" }}>
            <label>Название</label>
            <input
              value={draft.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="Обо мне"
            />
          </div>
          <div className="field" style={{ flex: "1 1 200px" }}>
            <label>Адрес</label>
            <input
              value={slugText}
              onChange={(e) => setSlugText(e.target.value)}
              placeholder="about"
            />
            <span className="muted" style={{ fontSize: 12 }}>
              Пусто — сделаю из названия. Ссылка: {slug ? pageHref(slug) : "—"}
            </span>
          </div>
        </div>

        <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
          <div className="field" style={{ flex: "1 1 220px" }}>
            <label>Тип страницы</label>
            <select
              value={draft.type}
              onChange={(e) => set("type", e.target.value as PageType)}
            >
              {Object.entries(pageTypeLabels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ flex: "1 1 120px" }}>
            <label>Порядок в меню</label>
            <input
              type="number"
              value={draft.order ?? 100}
              onChange={(e) => set("order", Number(e.target.value))}
            />
          </div>
        </div>

        {draft.type === "contacts" ? (
          <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
            <div className="field" style={{ flex: "1 1 220px" }}>
              <label>Почта</label>
              <input
                value={draft.email ?? ""}
                onChange={(e) => set("email", e.target.value.trim())}
                placeholder="me@example.com"
              />
            </div>
            <div className="field" style={{ flex: "1 1 220px" }}>
              <label>Telegram</label>
              <input
                value={draft.telegram ?? ""}
                onChange={(e) => set("telegram", e.target.value.trim())}
                placeholder="@nick или ссылка"
              />
            </div>
            <div className="field" style={{ flex: "1 1 220px" }}>
              <label>GitHub</label>
              <input
                value={draft.github ?? ""}
                onChange={(e) => set("github", e.target.value.trim())}
                placeholder="nick или ссылка"
              />
            </div>
          </div>
        ) : null}

        <div className="field">
          <label>
            {draft.type === "portfolio"
              ? "Вступление (не обязательно)"
              : draft.type === "analytics"
                ? "Заметка (не обязательно)"
                : "Текст страницы"}
          </label>
          <textarea
            rows={draft.type === "about" || draft.type === "custom" ? 12 : 4}
            value={draft.body}
            onChange={(e) => set("body", e.target.value)}
          />
        </div>

        <label className="row" style={{ gap: 8, fontSize: 14, marginBottom: 16 }}>
          <input
            type="checkbox"
            checked={draft.published}
            onChange={(e) => set("published", e.target.checked)}
            style={{ width: 18, height: 18 }}
          />
          Показывать эту страницу на сайте
        </label>

        {error ? <div className="notice">{error}</div> : null}

        <button className="btn" type="submit" disabled={saving}>
          {saving ? "Сохраняю…" : "Сохранить"}
        </button>
      </div>
    </form>
  );
}
