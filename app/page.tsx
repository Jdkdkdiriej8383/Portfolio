import Link from "next/link";
import PageLinks from "@/components/PageLinks";
import { site } from "@/content/site";

export default function Home() {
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
          {site.links.telegram ? (
            <a href={site.links.telegram} target="_blank">
              Telegram
            </a>
          ) : null}
          {site.links.github ? (
            <a href={site.links.github} target="_blank">
              GitHub
            </a>
          ) : null}
          {site.links.email ? <a href={`mailto:${site.links.email}`}>{site.links.email}</a> : null}
        </div>
      </header>

      <div className="section-title">
        <h2>Разделы</h2>
        <span className="rule" />
      </div>

      <PageLinks />

      <footer className="footer">
        <span>
          {site.name} · {new Date().getFullYear()}
        </span>
        <Link href="/admin/">Админка</Link>
      </footer>
    </div>
  );
}
