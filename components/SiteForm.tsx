"use client";

import { useState } from "react";
import { Site, emptySite } from "@/lib/types";
import { validateSlug } from "@/lib/sites";

type Props = {
  initial: Site;
  saving: boolean;
  onSave: (s: Site) => Promise<void>;
  onCancel: () => void;
};

const urlRe = /^https?:\/\/.+/;

export default function SiteForm({ initial, saving, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<Site>(initial);
  const [error, setError] = useState("");

  function set<K extends keyof Site>(field: K, value: Site[K]) {
    setDraft((d) => ({ ...d, [field]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!draft.title.trim()) {
      setError("Нужно название сайта.");
      return;
    }
    if (!draft.slug.trim()) {
      setError("Нужен адрес сайта (slug).");
      return;
    }
    const v = validateSlug(draft.slug);
    if (!v.ok) {
      setError(v.error ?? "");
      return;
    }
    if (!draft.repoUrl.trim()) {
      setError("Нужен адрес репозитория.");
      return;
    }
    if (!urlRe.test(draft.repoUrl.trim())) {
      setError("Укажите полную ссылку, например https://github.com/user/repo.");
      return;
    }

    await onSave({ ...draft, slug: draft.slug.trim().toLowerCase(), repoUrl: draft.repoUrl.trim() });
  }

  return (
    <form onSubmit={submit}>
      <div className="panel">
        <div className="spread" style={{ marginBottom: 16 }}>
          <h2 style={{ margin: 0 }}>{draft.id ? "Изменить сайт" : "Добавить сайт"}</h2>
          <button type="button" className="btn ghost small" onClick={onCancel}>
            Отмена
          </button>
        </div>

        <div className="field">
          <label>Название сайта</label>
          <input
            value={draft.title}
            onChange={(e) => set("title", e.target.value ?? "")}
            placeholder="Мой сайт"
          />
        </div>

        <div className="field">
          <label>Адрес (slug)</label>
          <input
            value={draft.slug}
            onChange={(e) => set("slug", e.target.value ?? "")}
            placeholder="my-site"
          />
          <span className="muted" style={{ fontSize: 12 }}>
            Сайт будет доступен по адресу /sites/{draft.slug || "slug"}/. Только латиница,
            цифры и дефис.
          </span>
        </div>

        <div className="field">
          <label>Ссылка на GitHub-репозиторий</label>
          <input
            value={draft.repoUrl}
            onChange={(e) => set("repoUrl", e.target.value)}
            placeholder="https://github.com/user/repo"
          />
        </div>

        {error ? <div className="notice">{error}</div> : null}

        <div className="row" style={{ gap: 8, marginTop: 8 }}>
          <button className="btn" type="submit" disabled={saving}>
            {saving ? "Сохраняю…" : draft.id ? "Сохранить" : "Добавить"}
          </button>
          <button type="button" className="btn ghost small" onClick={onCancel}>
            Отмена
          </button>
        </div>
      </div>
    </form>
  );
}
