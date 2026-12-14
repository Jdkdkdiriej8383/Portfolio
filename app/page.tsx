"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { collection, doc, getDocs, increment, query, updateDoc, where } from "firebase/firestore";
import { db, firebaseReady } from "@/lib/firebase";
import { Project, kindLabels } from "@/lib/types";
import { site } from "@/content/site";

type Filter = "all" | "site" | "bot" | "repo";

export default function Home() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [tag, setTag] = useState<string | null>(null);
  const [open, setOpen] = useState<Project | null>(null);

  useEffect(() => {
    if (!firebaseReady) {
      setLoading(false);
      return;
    }
    const q = query(collection(db, "projects"), where("published", "==", true));
    getDocs(q)
      .then((snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Project);
        list.sort(
          (a, b) =>
            (a.order ?? 999) - (b.order ?? 999) ||
            (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)
        );
        setProjects(list);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const tags = useMemo(() => {
    const set = new Set<string>();
    projects.forEach((p) => p.tags?.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [projects]);

  const visible = projects.filter(
    (p) => (filter === "all" || p.kind === filter) && (!tag || p.tags?.includes(tag))
  );

  function review(p: Project) {
    setOpen(p);
    if (!p.id) return;
    updateDoc(doc(db, "projects", p.id), { views: increment(1) }).catch(() => {});
  }

  return (
    <div className="page">
      <header className="hero">
        <div className="mono">{site.role}</div>
        <h1>{site.name}</h1>
        <div className="status">
          <i />
          {site.status}
        </div>
        <p className="about" style={{ marginTop: 20 }}>
          {site.about}
        </p>
        <div className="links">
          {site.links.telegram ? <a href={site.links.telegram} target="_blank">Telegram</a> : null}
          {site.links.github ? <a href={site.links.github} target="_blank">GitHub</a> : null}
          {site.links.email ? <a href={`mailto:${site.links.email}`}>{site.links.email}</a> : null}
        </div>
      </header>

      {firebaseReady ? (
        <div className="stats-bar">
          <div>
            <b>{projects.length}</b>
            <span>проектов</span>
          </div>
          <div>
            <b>{projects.reduce((sum, p) => sum + (p.views ?? 0), 0)}</b>
            <span>просмотров</span>
          </div>
          <div>
            <b>{tags.length}</b>
            <span>тегов</span>
          </div>
        </div>
      ) : null}

      <div className="section-title">
        <h2>Проекты</h2>
        <span className="count">{visible.length ? `${visible.length} шт.` : ""}</span>
        <span className="rule" />
      </div>

      <div className="filters">
        {(
          [
            ["all", "Все"],
            ["site", "Сайты"],
            ["bot", "Боты"],
            ["repo", "Код"],
          ] as [Filter, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            className={`chip ${filter === id && !tag ? "on" : ""}`}
            onClick={() => {
              setFilter(id);
              setTag(null);
            }}
          >
            {label}
          </button>
        ))}
        {tags.map((t) => (
          <button
            key={t}
            className={`chip ${tag === t ? "on" : ""}`}
            onClick={() => {
              setTag(tag === t ? null : t);
              setFilter("all");
            }}
          >
            #{t}
          </button>
        ))}
      </div>

      {!firebaseReady ? (
        <div className="notice">
          База ещё не подключена. Открой админку — там пошаговая настройка.
        </div>
      ) : null}

      {error ? (
        <div className="notice">
          Не удалось загрузить проекты: {error}
          <br />
          Проверь файл <code>.env.local</code> и правила базы.
        </div>
      ) : null}

      {!firebaseReady ? null : loading ? (
        <div className="grid">
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      ) : visible.length === 0 ? (
        <p className="muted">Пока пусто. Добавь проекты в админке.</p>
      ) : (
        <div className="grid">
          {visible.map((p, i) => (
            <button
              key={p.id}
              className="card"
              onClick={() => review(p)}
              style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}
            >
              {p.cover ? (
                <img className="cover" src={p.cover} alt="" loading="lazy" />
              ) : (
                <div className="cover-fallback">{(p.title || "?").slice(0, 1)}</div>
              )}
              <div className="body">
                <div className="row spread">
                  <h3>{p.title}</h3>
                </div>
                <p className="summary">{p.summary}</p>
                <div className="tags">
                  {p.tags?.slice(0, 4).map((t) => (
                    <span key={t} className="tag">
                      {t}
                    </span>
                  ))}
                </div>
                <div className="meta">
                  <span>{kindLabels[p.kind] ?? p.kind}</span>
                  <span>{p.views ?? 0} просм.</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      <footer className="footer">
        <span>
          {site.name} · {new Date().getFullYear()}
        </span>
        <Link href="/admin/">Админка</Link>
      </footer>

      {open ? (
        <div className="overlay" onClick={() => setOpen(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="spread" style={{ marginBottom: 16 }}>
              <span className="mono">{kindLabels[open.kind] ?? open.kind}</span>
              <button className="close" onClick={() => setOpen(null)}>
                Закрыть
              </button>
            </div>
            {open.cover ? <img className="cover" src={open.cover} alt="" /> : null}
            <h1 style={{ fontSize: 34, marginBottom: 16 }}>{open.title}</h1>
            <div className="text">{open.description || open.summary}</div>
            <div className="tags" style={{ marginTop: 20 }}>
              {open.tags?.map((t) => (
                <span key={t} className="tag">
                  {t}
                </span>
              ))}
            </div>
            <div className="links" style={{ marginTop: 24 }}>
              {open.liveUrl ? (
                <a href={open.liveUrl} target="_blank">
                  Открыть сайт ↗
                </a>
              ) : null}
              {open.repoUrl ? (
                <a href={open.repoUrl} target="_blank">
                  Код на GitHub ↗
                </a>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
