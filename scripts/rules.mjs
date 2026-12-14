// Публикует firestore.rules в Firebase через Rules API.
// Нужен, когда `firebase deploy --only firestore:rules` падает на проверке прав.
// Запуск: npm run rules

import { readFileSync } from "node:fs";
import { GoogleAuth } from "google-auth-library";

const project = "lastcode887";
const key = JSON.parse(readFileSync("service-account.json", "utf8"));
const rules = readFileSync("firestore.rules", "utf8");

const auth = new GoogleAuth({
  credentials: key,
  scopes: ["https://www.googleapis.com/auth/cloud-platform"],
});
const client = await auth.getClient();
const { token } = await client.getAccessToken();
const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

const created = await fetch(`https://firebaserules.googleapis.com/v1/projects/${project}/rulesets`, {
  method: "POST",
  headers,
  body: JSON.stringify({
    source: { files: [{ name: "firestore.rules", content: rules }] },
  }),
});
const createdBody = await created.json().catch(() => ({}));
if (!created.ok) {
  console.error("Не удалось создать набор правил:", created.status, JSON.stringify(createdBody));
  process.exit(1);
}

const release = await fetch(
  `https://firebaserules.googleapis.com/v1/projects/${project}/releases/cloud.firestore`,
  {
    method: "PATCH",
    headers,
    body: JSON.stringify({
      release: {
        name: `projects/${project}/releases/cloud.firestore`,
        rulesetName: createdBody.name,
      },
    }),
  }
);
const releaseBody = await release.json().catch(() => ({}));
if (!release.ok) {
  console.error("Не удалось включить правила:", release.status, JSON.stringify(releaseBody));
  process.exit(1);
}

console.log("Правила выложены:", releaseBody.rulesetName ?? createdBody.name);
console.log("Они применяются в течение нескольких минут.");
