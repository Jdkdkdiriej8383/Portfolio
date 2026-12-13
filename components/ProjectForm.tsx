"use client";

import { useState } from "react";
import { Kind, Project, kindLabels } from "@/lib/types";
import AiTools from "./AiTools";

type Props = {
  initial: Project;
  saving: boolean;
  onSave: (p: Project) => Promise<void>;
  onCancel: () => void;
};

export default function ProjectForm({ initial, saving, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<Project>(initial);
  const [tagText, setTagText] = useState((initial.tags ?? []).join(", "));
  const [error, setError] = useState("");

  function set<K extends keyof Project>(field: K, value: Project[K]) {
    setDraft((d) => ({ ...d, [field]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.title.trim()) {
      setError("Нужно название проекта.");
      return;
    }
    const tags = tagText
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    setError("");
    await onSave({ ...draft, tags });
  }

  return (
    <form onSubmit={submit}>
      <div className="panel">
        <div className="spread" style={{ marginBottom: 16 }}>
          <h2 style={{ margin: 0 }}>{draft.id ? "Изменить проект" : "Новый проект"}</h2>
          <button type="button" className="btn ghost small" onClick={onCancel}>
            Отмена
          </button>
        </div>

        <div className="field">
          <label>Название</label>
          <input value={draft.title} onChange={(e) => set("title", e.target.value)} placeholder="Сайт для заказа тортов" />
        </div>

        <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
          <div className="field" style={{ flex: "1 1 160px" }}>
            <label>Тип</label>
            <select value={draft.kind} onChange={(e) => set("kind", e.target.value as Kind)}>
              {Object.entries(kindLabels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ flex: "1 1 120px" }}>
            <label>Порядок</label>
            <input
              type="number"
              value={draft.order ?? 100}
              onChange={(e) => set("order", Number(e.target.value))}
            />
          </div>
        </div>

        <div className="field">
          <label>Короткое описание (для карточки)</label>
          <textarea rows={2} value={draft.summary} onChange={(e) => set("summary", e.target.value)} />
        </div>

        <div className="field">
          <label>Полный текст</label>
          <textarea rows={12} value={draft.description} onChange={(e) => set("description", e.target.value)} />
        </div>

        <div className="field">
          <label>Теги (через запятую)</label>
          <input value={tagText} onChange={(e) => setTagText(e.target.value)} placeholder="react, firebase, бот" />
        </div>

        <div className="field">
          <label>Ссылка на картинку-обложку</label>
          <input value={draft.cover ?? ""} onChange={(e) => set("cover", e.target.value.trim())} placeholder="https://…" />
        </div>

        {draft.cover ? (
          <img
            src={draft.cover}
            alt=""
            style={{ width: 240, borderRadius: 10, border: "1px solid var(--line)", marginBottom: 16 }}
          />
        ) : null}

        <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
          <div className="field" style={{ flex: "1 1 220px" }}>
            <label>Ссылка на сайт</label>
            <input value={draft.liveUrl ?? ""} onChange={(e) => set("liveUrl", e.target.value.trim())} />
          </div>
          <div className="field" style={{ flex: "1 1 220px" }}>
            <label>Ссылка на код</label>
            <input value={draft.repoUrl ?? ""} onChange={(e) => set("repoUrl", e.target.value.trim())} />
          </div>
        </div>

        <label className="row" style={{ gap: 8, fontSize: 14, marginBottom: 16 }}>
          <input
            type="checkbox"
            checked={draft.published}
            onChange={(e) => set("published", e.target.checked)}
            style={{ width: 18, height: 18 }}
          />
          Опубликовать на сайте
        </label>

        {error ? <div className="notice">{error}</div> : null}

        <button className="btn" type="submit" disabled={saving}>
          {saving ? "Сохраняю…" : "Сохранить"}
        </button>
      </div>

      <AiTools
        title={draft.title}
        liveUrl={draft.liveUrl ?? ""}
        repoUrl={draft.repoUrl ?? ""}
        summary={draft.summary}
        description={draft.description}
        tags={draft.tags ?? []}
        onApply={(patch) => {
          if (patch.tags) setTagText(patch.tags.join(", "));
          setDraft((d) => ({
            ...d,
            ...patch,
            tags: patch.tags ?? d.tags,
          }));
        }}
      />
    </form>
  );
}
