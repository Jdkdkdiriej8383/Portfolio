"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db, firebaseReady } from "@/lib/firebase";
import { SitePage, pageTypeLabels } from "@/lib/types";
import { pageHref } from "@/lib/pages";

const hints: Record<string, string> = {
  portfolio: "Сайты, боты и код",
  about: "Кто я и что делаю",
  contacts: "Как со мной связаться",
  analytics: "Просмотры проектов",
  custom: "Дополнительная страница",
};

export default function PageLinks() {
  const [pages, setPages] = useState<SitePage[]>([]);

  useEffect(() => {
    if (!firebaseReady) return;
    getDocs(query(collection(db, "pages"), where("published", "==", true)))
      .then((snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SitePage);
        list.sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
        setPages(list);
      })
      .catch(() => {});
  }, []);

  // Пока страницы не созданы, показываем хотя бы портфолио.
  const list: SitePage[] = pages.length
    ? pages
    : [
        {
          slug: "portfolio",
          title: "Портфолио",
          type: "portfolio",
          body: "",
          published: true,
          order: 10,
        },
      ];

  return (
    <div className="grid">
      {list.map((p) => (
        <Link key={p.id ?? p.slug} href={pageHref(p.slug)} className="card">
          <div className="body">
            <span className="mono">{pageTypeLabels[p.type] ?? "Страница"}</span>
            <h3>{p.title || p.slug}</h3>
            <p className="summary">{hints[p.type] ?? hints.custom}</p>
            <div className="meta">
              <span>{pageHref(p.slug)}</span>
              <span className="arrow">→</span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
