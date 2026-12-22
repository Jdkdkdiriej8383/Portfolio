#!/usr/bin/env node
// ============================================================================
// Сборка внешних сайтов из GitHub-репозиториев и копирование в out/sites/<slug>/
//
// Запуск:  node scripts/build-sites.mjs
// Требует: FIREBASE_SERVICE_ACCOUNT (JSON сервисного аккаунта Firebase)
//          GITHUB_TOKEN            (опционально, PAT с правом public_repo)
// Переменные подхватываются из .env.local автоматически.
// ============================================================================

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

// Подхватываем переменные из .env.local (чтобы скрипт работал локально без export)
const envFile = join(process.cwd(), ".env.local");
if (existsSync(envFile)) {
  try {
    const lines = readFileSync(envFile, "utf8").split("\n");
    for (const line of lines) {
      const match = line.match(/^([^#\s][^=]*)=(.*)$/);
      if (match) {
        const [, key, value] = match;
        if (!(key in process.env)) {
          process.env[key] = value.replace(/^"(.*)"$/, "$1");
        }
      }
    }
  } catch {
    // игнорируем ошибки чтения .env.local
  }
}

import { cert, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { execSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  copyFileSync,
  rmSync,
  readFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";

const SA_JSON = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!SA_JSON) {
  console.error("[ошибка] FIREBASE_SERVICE_ACCOUNT не задан в переменных окружения");
  process.exit(1);
}

let serviceAccount;
try {
  serviceAccount = JSON.parse(SA_JSON);
} catch (e) {
  console.error("[ошибка] FIREBASE_SERVICE_ACCOUNT некорректный JSON:", e.message);
  process.exit(1);
}

if (!serviceAccount.project_id) {
  console.error("[ошибка] В сервисном аккаунте нет project_id");
  process.exit(1);
}

initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || "";

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, "out");
const SITES_OUT_DIR = join(OUT_DIR, "sites");

function log(msg) {
  const now = new Date().toISOString();
  console.log(`[${now}] ${msg}`);
}

// ------------------------------------------------------------ GitHub API ---
function ghHeaders() {
  const h = { Accept: "application/vnd.github+json" };
  if (GITHUB_TOKEN) h.Authorization = `Bearer ${GITHUB_TOKEN}`;
  return h;
}

async function ghRequest(path) {
  const res = await fetch(`https://api.github.com${path}`, { headers: ghHeaders() });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`GitHub API ${res.status}: ${text}`);
  }
  return res.json();
}

function extractOwnerRepo(repoUrl) {
  const m = repoUrl.match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?$/);
  if (!m) throw new Error(`Не удалось извлечь owner/repo из: ${repoUrl}`);
  return { owner: m[1], repo: m[2] };
}

// Последний коммит ветки по умолчанию (main/master). API first, git ls-remote как фолбэк.
async function getLatestCommit(repoUrl) {
  const { owner, repo } = extractOwnerRepo(repoUrl);
  for (const branch of ["main", "master"]) {
    try {
      const data = await ghRequest(`/repos/${owner}/${repo}/commits/${branch}`);
      return data.sha;
    } catch {
      // ветки нет или API недоступен — пробуем следующую
    }
  }
  // Фолбэк: git ls-remote (работает без токена для публичных репозиториев)
  try {
    const out = execSync(`git ls-remote ${repoUrl} refs/heads/main refs/heads/master`, {
      encoding: "utf8",
      timeout: 30000,
    });
    const lines = out.trim().split("\n").filter(Boolean);
    if (lines.length === 0) throw new Error("Репозиторий пуст или недоступен");
    const entries = lines.map((line) => {
      const [sha, ref] = line.split("\t");
      return { sha, branch: ref.replace("refs/heads/", "") };
    });
    return (entries.find((e) => e.branch === "main") ?? entries[0]).sha;
  } catch (e) {
    throw new Error(`Не удалось получить последний коммит: ${e.message}`);
  }
}

// ------------------------------------------------------------ Сборка -------
function detectAndBuild(cloneDir) {
  const pkgPath = join(cloneDir, "package.json");
  if (existsSync(pkgPath)) {
    let pkg;
    try {
      pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
    } catch {
      throw new Error("package.json некорректный JSON");
    }
    const scripts = pkg.scripts || {};
    if (scripts.build) {
      log("  → package.json со скриптом build: npm ci + npm run build");
      execSync("npm ci", {
        cwd: cloneDir,
        stdio: "pipe",
        timeout: 600000,
        env: { ...process.env, CI: "true" },
      });
      execSync("npm run build", {
        cwd: cloneDir,
        stdio: "pipe",
        timeout: 600000,
        env: { ...process.env, CI: "true" },
      });
      for (const candidate of ["dist", "build", "out"]) {
        const p = join(cloneDir, candidate);
        if (existsSync(p) && statSync(p).isDirectory()) return p;
      }
      throw new Error("Сборка прошла, но выходная папка dist/build/out не найдена");
    }
  }
  // Статический сайт без сборки — корень репозитория и есть результат
  return cloneDir;
}

function copyRecursive(src, dest) {
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const s = join(src, entry.name);
    const d = join(dest, entry.name);
    if (entry.isDirectory()) {
      copyRecursive(s, d);
    } else {
      copyFileSync(s, d);
    }
  }
}

// ---------------------------------------------------------------- Main -----
async function main() {
  mkdirSync(SITES_OUT_DIR, { recursive: true });

  const snap = await db.collection("settings").doc("sites").get();
  const data = snap.exists ? snap.data() : {};
  const sites = Array.isArray(data?.sites) ? data.sites : [];
  if (sites.length === 0) {
    log("Список сайтов пуст (settings/sites). Нечего собирать.");
    return;
  }

  log(`Найдено сайтов: ${sites.length}`);

  for (const site of sites) {
    const slug = site.slug;
    const repoUrl = site.repoUrl;
    const title = site.title || slug;
    const siteOutDir = join(SITES_OUT_DIR, slug);

    log(`\n=== ${title} (${slug}) ===`);

    try {
      const latestCommit = await getLatestCommit(repoUrl);
      if (latestCommit === site.lastCommit && site.status === "ready") {
        log(`  Коммит не изменился (${latestCommit.slice(0, 7)}), пропускаю.`);
        continue;
      }

      const cloneDir = join(tmpdir(), `build-site-${randomUUID()}`);
      log(`  Клонирую ${repoUrl} ...`);
      execSync(`git clone --depth 1 "${repoUrl}" "${cloneDir}"`, {
        stdio: "pipe",
        timeout: 300000,
      });

      const buildOut = detectAndBuild(cloneDir);

      rmSync(siteOutDir, { recursive: true, force: true });
      copyRecursive(buildOut, siteOutDir);

      await db
        .collection("settings")
        .doc("sites")
        .set(
          {
            sites: sites.map((s) => {
              const isSame = s.slug === slug || s.id === site.id;
              if (!isSame) return s;
              return {
                ...s,
                status: "ready",
                lastCommit: latestCommit,
                lastError: null,
                lastLog: `Сборка успешна: ${new Date().toISOString()}`,
                builtAt: new Date().toISOString(),
              };
            }),
          },
          { merge: true }
        );
      log(`  ✓ Готово: out/sites/${slug}/`);
    } catch (e) {
      const errMsg = e.message || String(e);
      log(`  ✗ Ошибка: ${errMsg}`);

      // Не роняем общий деплой — записываем ошибку в карточку сайта
      await db
        .collection("settings")
        .doc("sites")
        .set(
          {
            sites: sites.map((s) => {
              const isSame = s.slug === slug || s.id === site.id;
              if (!isSame) return s;
              return {
                ...s,
                status: "error",
                lastError: errMsg.slice(0, 1000),
                lastLog: `Ошибка ${new Date().toISOString()}:\n${errMsg.slice(0, 2000)}`,
              };
            }),
          },
          { merge: true }
        );
    }
  }

  log("\nВсе сайты обработаны.");
}

main().catch((e) => {
  console.error("[фатальная ошибка]", e);
  process.exit(1);
});
