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
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { Project, emptyProject, kindLabels } from "@/lib/types";
import ProjectForm from "@/components/ProjectForm";

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [checked, setChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [editing, setEditing] = useState<Project | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, "projects"));
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Project);
      list.sort(
        (a, b) =>
          (a.order ?? 999) - (b.order ?? 999) ||
          (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)
      );
      setProjects(list);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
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
          <h1 style={{ fontSize: 36, margin: "8px 0 0" }}>Проекты</h1>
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

      {error ? <div className="notice">{error}</div> : null}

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
    </div>
  );
}
