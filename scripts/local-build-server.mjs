#!/usr/bin/env node
// ============================================================================
// Локальный сервер сборки внешних сайтов.
//
// Запуск:  npm run build:server
// После этого админка может вызывать http://localhost:3001/build-sites
// и сборка пойдёт на этом компьютере, а не в GitHub Actions.
// ============================================================================

import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Подхватываем .env.local (как в build-sites.mjs)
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
  } catch {}
}

const PORT = 3001;
let lastLog = "";
let isBuilding = false;

function appendLog(text) {
  lastLog += text + "\n";
  process.stdout.write(text + "\n");
}

function runBuild() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["scripts/build-sites.mjs"], {
      cwd: process.cwd(),
      stdio: ["pipe", "pipe", "pipe"],
      env: process.env,
    });

    child.stdout.on("data", (d) => appendLog(d.toString()));
    child.stderr.on("data", (d) => appendLog(d.toString()));

    child.on("close", (code) => {
      appendLog(code === 0 ? "\n[сборка завершена успешно]" : `\n[сборка завершена с кодом ${code}]`);
      isBuilding = false;
      if (code === 0) resolve();
      else reject(new Error(`сборка завершена с кодом ${code}`));
    });

    child.on("error", (e) => {
      appendLog(`[ошибка запуска] ${e.message}`);
      isBuilding = false;
      reject(e);
    });
  });
}

const server = createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://localhost:${PORT}`);

  if (url.pathname === "/build-sites" && req.method === "POST") {
    if (isBuilding) {
      res.writeHead(409);
      res.end(JSON.stringify({ ok: false, error: "Сборка уже идёт" }));
      return;
    }
    isBuilding = true;
    lastLog = "";
    appendLog("[запуск сборки по запросу из админки]");
    try {
      await runBuild();
      res.writeHead(200);
      res.end(JSON.stringify({ ok: true, message: "Сборка завершена" }));
    } catch (e) {
      res.writeHead(500);
      res.end(JSON.stringify({ ok: false, error: e.message }));
    }
    return;
  }

  if (url.pathname === "/build-status" && req.method === "GET") {
    res.writeHead(200);
    res.end(
      JSON.stringify({
        ok: true,
        building: isBuilding,
        log: lastLog,
      })
    );
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ ok: false, error: "не найдено" }));
});

server.listen(PORT, () => {
  console.log(`Локальный сервер сборки запущен: http://localhost:${PORT}`);
  console.log("POST http://localhost:3001/build-sites — запустить сборку");
  console.log("GET  http://localhost:3001/build-status — статус сборки");
});
