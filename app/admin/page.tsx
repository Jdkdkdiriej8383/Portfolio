"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { User, onAuthStateChanged, signOut } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import {
  Project,
  SitePage,
  emptyPage,
  emptyProject,
  kindLabels,
  pageTypeLabels,
} from "@/lib/types";
import { pageHref } from "@/lib/pages";
import ProjectForm from "@/components/ProjectForm";
import PageForm from "@/components/PageForm";
import { site } from "@/content/site";

type Tab = "projects" | "pages";

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [checked, setChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [tab, setTab] = useState<Tab>("projects");
  const [projects, setProjects] = useState<Project[]>([]);
  const [pages, setPages] = useState<SitePage[]>([]);
  const [editing, setEditing] = useState<Project | null>(null);
  const [editingPage, setEditingPage] = useState<SitePage | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    let problem = "";

    // Проекты и страницы грузим по отдельности: ошибка в одной части
    // не должна скрывать другую.
    try {
      const projectSnap = await getDocs(collection(db, "projects"));
      const list = projectSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Project);
      list.sort(
        (a, b) =>
          (a.order ?? 999) - (b.order ?? 999) ||
          (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)
      );
      setProjects(list);
    } catch (e) {
      problem = `Проекты не загрузились: ${(e as Error).message}`;
    }

    try {
      const pageSnap = await getDocs(collection(db, "pages"));
      const pageList = pageSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as SitePage);
      pageList.sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
      setPages(pageList);
    } catch (e) {
      const msg = (e as Error).message;
      problem = problem
        ? `${problem}. Страницы не загрузились: ${msg}`
        : `Страницы не загрузились: ${msg}. Если тут про права — обнови правила базы: npm run deploy или firebase deploy --only firestore:rules`;
    }

    setError(problem);
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setChecked(true);
      if (!u) {
        setIsAdmin(false);
        return;
      }
      const token = await u.getIdTokenResult(true);
      const ok = token.claims.admin === true;
      setIsAdmin(ok);
      if (ok) void load();
    });
  }, [load]);

  async function save(p: Project) {
    setSaving(true);
    try {
      const { id, createdAt, ...rest } = p;
      const payload = {
        ...rest,
        tags: p.tags ?? [],
        views: p.views ?? 0,
        updatedAt: serverTimestamp(),
      };
      if (id) await updateDoc(doc(db, "projects", id), payload);
      else await addDoc(collection(db, "projects"), { ...payload, createdAt: serverTimestamp() });
      setEditing(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function toggle(p: Project) {
    if (!p.id) return;
    try {
      await updateDoc(doc(db, "projects", p.id), { published: !p.published });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function remove(p: Project) {
    if (!p.id) return;
    if (!window.confirm(`Удалить «${p.title}»? Это навсегда.`)) return;
    try {
      await deleteDoc(doc(db, "projects", p.id));
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function pagePayload(p: SitePage, createdAt: unknown) {
    return {
      slug: p.slug,
      title: p.title,
      type: p.type,
      body: p.body ?? "",
      email: p.email ?? "",
      telegram: p.telegram ?? "",
      github: p.github ?? "",
      published: p.published,
      order: p.order ?? 100,
      createdAt,
      updatedAt: serverTimestamp(),
    };
  }

  async function savePage(p: SitePage) {
    setSaving(true);
    try {
      await setDoc(
        doc(db, "pages", p.slug),
        pagePayload(p, p.createdAt ?? serverTimestamp())
      );
      if (p.id && p.id !== p.slug) await deleteDoc(doc(db, "pages", p.id));
      setEditingPage(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function togglePage(p: SitePage) {
    if (!p.id) return;
    try {
      await updateDoc(doc(db, "pages", p.id), { published: !p.published });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function removePage(p: SitePage) {
    if (!p.id) return;
    if (!window.confirm(`Удалить страницу «${p.title}»? Это навсегда.`)) return;
    try {
      await deleteDoc(doc(db, "pages", p.id));
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function seedPages() {
    const defaults: SitePage[] = [
      { slug: "portfolio", title: "Портфолио", type: "portfolio", body: "", published: true, order: 10 },
      {
        slug: "about",
        title: "Обо мне",
        type: "about",
        body: site.about,
        published: true,
        order: 20,
      },
      {
        slug: "contacts",
        title: "Контакты",
        type: "contacts",
        body: "",
        email: site.links.email,
        telegram: site.links.telegram,
        github: site.links.github,
        published: true,
        order: 30,
      },
      {
        slug: "analytics",
        title: "Аналитика",
        type: "analytics",
        body: "",
        published: true,
        order: 40,
      },
    ];
    setSaving(true);
    try {
      for (const p of defaults) {
        if (pages.some((x) => x.id === p.slug)) continue;
        await setDoc(doc(db, "pages", p.slug), pagePayload(p, serverTimestamp()));
      }
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (!checked) return <div className="page">Проверяю вход…</div>;

  if (!user) {
    return (
      <div className="page">
        <div className="mono">Админка</div>
        <h1 style={{ fontSize: 40 }}>Нужен вход</h1>
        <div className="notice">
          <b>1.</b> Открой терминал в папке проекта.
          <br />
          <b>2.</b> Запусти <code>npm run admin</code>.
          <br />
          <b>3.</b> Нажми кнопку подтверждения в Telegram-боте.
          <br />
          <b>4.</b> Открой новую ссылку, которую пришлёт бот.
        </div>
        <p className="muted">
          Ссылка одноразовая и живёт 1 час. После входа сессия остаётся в этом браузере.
        </p>
        <Link href="/">← На сайт</Link>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="page">
        <h1 style={{ fontSize: 36 }}>Нет прав</h1>
        <p className="muted">Эта учётная запись не владелец. Сделай новую ссылку: npm run admin.</p>
        <button className="btn ghost" onClick={() => signOut(auth)}>
          Выйти
        </button>
      </div>
    );
  }

  const views = projects.reduce((sum, p) => sum + (p.views ?? 0), 0);
  const live = projects.filter((p) => p.published).length;

  return (
    <div className="page wide">
      <div className="spread" style={{ marginBottom: 20 }}>
        <div>
          <div className="mono">Админка</div>
          <h1 style={{ fontSize: 36, margin: "8px 0 0" }}>
            {tab === "projects" ? "Проекты" : "Страницы"}
          </h1>
        </div>
        <div className="row">
          <Link href="/" className="btn ghost small">
            На сайт ↗
          </Link>
          <button className="btn ghost small" onClick={() => signOut(auth)}>
            Выйти
          </button>
        </div>
      </div>

      <div className="row" style={{ marginBottom: 16 }}>
        <button
          className={`chip ${tab === "projects" ? "on" : ""}`}
          onClick={() => setTab("projects")}
        >
          Проекты
        </button>
        <button className={`chip ${tab === "pages" ? "on" : ""}`} onClick={() => setTab("pages")}>
          Страницы
        </button>
      </div>

      {error ? <div className="notice">{error}</div> : null}

      {tab === "projects" ? (
        <>
          <div className="panel">
            <div className="stats">
              <div className="stat">
                <b>{projects.length}</b>
                <span>всего проектов</span>
              </div>
              <div className="stat">
                <b>{live}</b>
                <span>на сайте</span>
              </div>
              <div className="stat">
                <b>{views}</b>
                <span>просмотров</span>
              </div>
            </div>
          </div>

          {editing ? (
            <ProjectForm
              initial={editing}
              saving={saving}
              onSave={save}
              onCancel={() => setEditing(null)}
            />
          ) : (
            <>
              <div className="row" style={{ marginBottom: 16 }}>
                <button className="btn" onClick={() => setEditing({ ...emptyProject })}>
                  + Новый проект
                </button>
              </div>

              <div className="panel">
                {projects.length === 0 ? (
                  <p className="muted" style={{ margin: 0 }}>
                    Пока нет проектов.
                  </p>
                ) : (
                  projects.map((p) => (
                    <div className="list-row" key={p.id}>
                      <div className="row" style={{ minWidth: 0 }}>
                        {p.cover ? (
                          <img className="thumbs" src={p.cover} alt="" />
                        ) : (
                          <div className="thumbs blank">—</div>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 500 }}>{p.title}</div>
                          <div className="muted" style={{ fontSize: 12 }}>
                            {kindLabels[p.kind] ?? p.kind} · {p.views ?? 0} просм. ·{" "}
                            {p.published ? "на сайте" : "скрыт"}
                          </div>
                        </div>
                      </div>
                      <div className="row">
                        <button className="btn ghost small" onClick={() => toggle(p)}>
                          {p.published ? "Скрыть" : "Опубликовать"}
                        </button>
                        <button className="btn ghost small" onClick={() => setEditing(p)}>
                          Изменить
                        </button>
                        <button className="btn danger small" onClick={() => remove(p)}>
                          Удалить
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </>
      ) : editingPage ? (
        <PageForm
          initial={editingPage}
          saving={saving}
          onSave={savePage}
          onCancel={() => setEditingPage(null)}
        />
      ) : (
        <>
          <div className="row" style={{ marginBottom: 16, flexWrap: "wrap" }}>
            <button className="btn" onClick={() => setEditingPage({ ...emptyPage })}>
              + Новая страница
            </button>
            <button className="btn ghost" onClick={seedPages} disabled={saving}>
              Добавить стандартные
            </button>
          </div>

          <p className="muted" style={{ fontSize: 13 }}>
            Выключенная страница пропадает из меню и открывается как «Страница не найдена».
            Главная страница (/) работает всегда.
          </p>

          <div className="panel">
            {pages.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                Пока нет страниц. Нажми «Добавить стандартные»: появятся портфолио, обо мне,
                контакты и аналитика.
              </p>
            ) : (
              pages.map((p) => (
                <div className="list-row" key={p.id}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 500 }}>{p.title || p.slug}</div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {pageTypeLabels[p.type] ?? p.type} · {pageHref(p.slug)} ·{" "}
                      {p.published ? "на сайте" : "скрыта"}
                    </div>
                  </div>
                  <div className="row">
                    <button className="btn ghost small" onClick={() => togglePage(p)}>
                      {p.published ? "Скрыть" : "Опубликовать"}
                    </button>
                    <button className="btn ghost small" onClick={() => setEditingPage(p)}>
                      Изменить
                    </button>
                    <button className="btn danger small" onClick={() => removePage(p)}>
                      Удалить
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
