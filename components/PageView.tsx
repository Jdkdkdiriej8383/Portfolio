"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { db, firebaseReady } from "@/lib/firebase";
import { Project, SitePage, pageTypeLabels } from "@/lib/types";
import { site } from "@/content/site";
import Portfolio from "./Portfolio";

type State = "loading" | "ready" | "missing" | "error";

export default function PageView({ slug: fixedSlug }: { slug?: string }) {
  const [slug, setSlug] = useState(fixedSlug ?? "");
  const [page, setPage] = useState<SitePage | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState("");

  // Имя страницы берём из адреса: /about/ -> about.
  // Если адрес служебный (/p/), смотрим строку запроса: ?slug=...
  useEffect(() => {
    if (fixedSlug) {
      setSlug(fixedSlug);
      return;
    }
    const path = window.location.pathname.split("/").filter(Boolean);
    if (path.length === 0) {
      setSlug("");
      return;
    }
    // Роут /sites/<slug>/ — второй сегмент — это slug сайта.
    if (path[0] === "sites") {
      setSlug(decodeURIComponent(path[1] ?? ""));
      return;
    }
    setSlug(decodeURIComponent(path[0]));
  }, [fixedSlug]);

  useEffect(() => {
    if (!slug) {
      setState("loading");
      return;
    }
    if (!firebaseReady) {
      setState("missing");
      return;
    }
    let alive = true;
    setState("loading");
    getDoc(doc(db, "pages", slug))
      .then((snap) => {
        if (!alive) return;
        const data = snap.data();
        if (!snap.exists() || !data?.published) {
          // Портфолио показываем и без записи в базе: иначе после первого деплоя
          // страница выглядела бы сломанной. Запись в базе может её выключить.
          if (slug === "portfolio") {
            setPage({
              slug: "portfolio",
              title: "Портфолио",
              type: "portfolio",
              body: "",
              published: true,
              order: 10,
            });
            setState("ready");
            return;
          }
          setState("missing");
          return;
        }
        setPage({ id: snap.id, ...data } as SitePage);
        setState("ready");
      })
      .catch((e: Error) => {
        if (!alive) return;
        setError(e.message);
        setState("error");
      });
    return () => {
      alive = false;
    };
  }, [slug]);

  // Для страницы аналитики нужны проекты и их просмотры.
  useEffect(() => {
    if (state !== "ready" || page?.type !== "analytics" || !firebaseReady) return;
    getDocs(query(collection(db, "projects"), where("published", "==", true)))
      .then((snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Project);
        list.sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || (a.order ?? 999) - (b.order ?? 999));
        setProjects(list);
      })
      .catch(() => {});
  }, [state, page?.type]);

  const totalViews = useMemo(
    () => projects.reduce((sum, p) => sum + (p.views ?? 0), 0),
    [projects]
  );
  const maxViews = useMemo(
    () => projects.reduce((max, p) => Math.max(max, p.views ?? 0), 0),
    [projects]
  );

  if (state === "loading") {
    return (
      <div className="page">
        <div className="mono">Страница</div>
        <div className="skeleton" style={{ height: 180, marginTop: 16 }} />
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="page">
        <div className="mono">Страница</div>
        <h1 style={{ fontSize: 36 }}>Не удалось загрузить</h1>
        <div className="notice">{error}</div>
        <Link href="/">← На главную</Link>
      </div>
    );
  }

  if (state === "missing" || !page) {
    return (
      <div className="page">
        <div className="mono">Страница</div>
        <h1 style={{ fontSize: 36 }}>Страница не найдена</h1>
        <p className="muted">Возможно, её выключили или ещё не создали.</p>
        <Link href="/">← На главную</Link>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="mono">{pageTypeLabels[page.type] ?? "Страница"}</div>
      <h1 style={{ marginTop: 8 }}>{page.title || page.slug}</h1>

      {page.type === "portfolio" ? (
        <>
          {page.body ? (
            <p className="article" style={{ maxWidth: 620 }}>
              {page.body}
            </p>
          ) : null}
          <Portfolio />
        </>
      ) : null}

      {page.type === "about" ? (
        <div className="text article">{page.body}</div>
      ) : null}

      {page.type === "custom" ? (
        <div className="text article">{page.body}</div>
      ) : null}

      {page.type === "contacts" ? (
        <div className="contacts">
          {(() => {
            const items: { label: string; value: string; href: string }[] = [];
            const email = page.email?.trim() || site.links.email;
            const telegram = page.telegram?.trim() || site.links.telegram;
            const github = page.github?.trim() || site.links.github;
            if (email) items.push({ label: "Почта", value: email, href: `mailto:${email}` });
            if (telegram) {
              const href = telegram.startsWith("http")
                ? telegram
                : `https://t.me/${telegram.replace(/^@/, "")}`;
              items.push({ label: "Telegram", value: telegram, href });
            }
            if (github) {
              const href = github.startsWith("http") ? github : `https://github.com/${github}`;
              items.push({ label: "GitHub", value: github.replace(/^https?:\/\//, ""), href });
            }
            if (!items.length) {
              return <p className="muted">Контакты пока не заполнены.</p>;
            }
            return items.map((it) => (
              <a key={it.label} className="contact-row" href={it.href} target="_blank">
                <span className="mono">{it.label}</span>
                <span>{it.value}</span>
                <span className="arrow">↗</span>
              </a>
            ));
          })()}
          {page.body ? <div className="text article" style={{ marginTop: 24 }}>{page.body}</div> : null}
        </div>
      ) : null}

      {page.type === "analytics" ? (
        <>
          {page.body ? <div className="text article" style={{ marginBottom: 8 }}>{page.body}</div> : null}
          <div className="stats-bar">
            <div>
              <b>{projects.length}</b>
              <span>проектов</span>
            </div>
            <div>
              <b>{totalViews}</b>
              <span>просмотров</span>
            </div>
            <div>
              <b>{projects.length ? Math.round(totalViews / projects.length) : 0}</b>
              <span>в среднем на проект</span>
            </div>
          </div>

          <div className="section-title">
            <h2>Просмотры по проектам</h2>
            <span className="rule" />
          </div>

          {projects.length === 0 ? (
            <p className="muted">Пока нет опубликованных проектов.</p>
          ) : (
            <div className="bars">
              {projects.map((p) => (
                <div className="bar-row" key={p.id}>
                  <div className="bar-head">
                    <span>{p.title}</span>
                    <span className="muted">{p.views ?? 0}</span>
                  </div>
                  <div className="bar">
                    <i
                      style={{
                        width: `${maxViews ? Math.max(2, ((p.views ?? 0) / maxViews) * 100) : 0}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : null}

      <footer className="footer">
        <Link href="/">← На главную</Link>
        <span>
          {site.name} · {new Date().getFullYear()}
        </span>
      </footer>
    </div>
  );
}
