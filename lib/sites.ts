// Работа с карточками сайтов (добавленные GitHub-репозитории).
// В текущей архитектуре (статический экспорт Next.js, нет бэкенд-сервера)
// эти функции пока только формируют данные для Firestore.
// Фактическая сборка/раздача требует отдельного бэкенда — см. блок «Архитектура» в结论е аудита.

import { doc, getDoc, setDoc, deleteDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { Site, emptySite } from "./types";

// Допускаются латиница, цифры, дефисы; не начинается/не заканчивается на дефис, длина до 60.
const slugRe = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

export function validateSlug(slug: string): { ok: boolean; error?: string } {
  const s = slug.trim().toLowerCase();
  if (!s) return { ok: false, error: "Нужен адрес страницы." };
  if (s.length > 60) return { ok: false, error: "Адрес слишком длинный (до 60 символов)." };
  if (!slugRe.test(s)) {
    return {
      ok: false,
      error: "Только латиница, цифры и дефис. Не может начинаться или заканчиваться на дефис.",
    };
  }
  const reserved = ["admin", "enter", "p", "portfolio", "about", "contacts", "analytics", "_not-found"];
  if (reserved.includes(s)) {
    return { ok: false, error: "Этот адрес зарезервирован системой." };
  }
  return { ok: true };
}

export function siteUrl(site: Site, base: string): string {
  const b = base.replace(/\/$/, "");
  return `${b}/sites/${site.slug}/`;
}

export async function loadSites(): Promise<Site[]> {
  const snap = await getDoc(doc(db, "settings", "sites"));
  if (!snap.exists()) return [];
  const data = snap.data() as { sites?: Site[] };
  const list = (data.sites ?? []).map((s) => ({ ...emptySite, ...s }) as Site);
  list.sort(
    (a, b) =>
      (Number((b.updatedAt as { seconds?: number } | undefined)?.seconds) ?? 0) -
      (Number((a.updatedAt as { seconds?: number } | undefined)?.seconds) ?? 0)
  );
  return list;
}

export async function saveSite(site: Site): Promise<void> {
  const snap = await getDoc(doc(db, "settings", "sites"));
  const existing = snap.exists() ? (snap.data() as { sites?: Site[] }).sites ?? [] : [];
  const idx = existing.findIndex((s) => s.id === site.id || s.slug === site.slug);
  const payload = { ...site, updatedAt: serverTimestamp() };
  if (idx === -1) {
    existing.push({ ...payload, createdAt: serverTimestamp() });
  } else {
    existing[idx] = { ...existing[idx], ...payload };
  }
  await setDoc(doc(db, "settings", "sites"), { sites: existing });
}

export async function deleteSite(site: Site): Promise<void> {
  if (!site.id) return;
  const snap = await getDoc(doc(db, "settings", "sites"));
  if (!snap.exists()) return;
  const existing = (snap.data() as { sites?: Site[] }).sites ?? [];
  await setDoc(doc(db, "settings", "sites"), {
    sites: existing.filter((s) => s.id !== site.id),
  });
}

export async function setSiteStatus(site: Site, patch: Partial<Site>): Promise<void> {
  const snap = await getDoc(doc(db, "settings", "sites"));
  if (!snap.exists()) return;
  const existing = (snap.data() as { sites?: Site[] }).sites ?? [];
  const idx = existing.findIndex((s) => s.id === site.id);
  if (idx === -1) return;
  existing[idx] = { ...existing[idx], ...patch, updatedAt: serverTimestamp() };
  await setDoc(doc(db, "settings", "sites"), { sites: existing });
}
