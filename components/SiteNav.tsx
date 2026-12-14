"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db, firebaseReady } from "@/lib/firebase";
import { SitePage } from "@/lib/types";
import { pageHref } from "@/lib/pages";
import { site } from "@/content/site";

export default function SiteNav() {
  const [pages, setPages] = useState<SitePage[]>([]);
  const pathname = usePathname();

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

  // Пока страницы не созданы, в меню есть хотя бы портфолио.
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
    <nav className="nav">
      <div className="nav-inner">
        <Link href="/" className="brand">
          {site.name}
        </Link>
        <div className="nav-links">
          <Link href="/" className={pathname === "/" ? "on" : ""}>
            Главная
          </Link>
          {list.map((p) => {
            const href = pageHref(p.slug);
            const on = pathname === `/${p.slug}/` || pathname === `/p`;
            return (
              <Link key={p.id ?? p.slug} href={href} className={on ? "on" : ""}>
                {p.title || p.slug}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
