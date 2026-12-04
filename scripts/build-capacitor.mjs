#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";

const root = process.cwd();
const viteBin = resolve(root, "node_modules/.bin/vite");
const distClient = resolve(root, "dist/client");
const capWww = resolve(root, "capacitor-www");

const res = spawnSync(
  process.execPath,
  [resolve(root, "scripts/with-app-env.mjs"), viteBin, "build"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      CAP_SPA_BUILD: "1",
    },
  },
);

if (res.status !== 0) {
  process.exit(res.status ?? 1);
}

if (!existsSync(distClient)) {
  console.error("[build-capacitor] Missing dist/client output");
  process.exit(1);
}

rmSync(capWww, { recursive: true, force: true });
mkdirSync(capWww, { recursive: true });

for (const entry of readdirSync(distClient)) {
  if (entry === "__grok" || entry === "sw.js" || entry === "_shell.html") continue;
  cpSync(join(distClient, entry), join(capWww, entry), { recursive: true });
}

const shellHtmlPath = join(distClient, "_shell.html");
const indexHtmlPath = join(distClient, "index.html");
const sourceHtml = existsSync(shellHtmlPath) ? shellHtmlPath : indexHtmlPath;

if (!existsSync(sourceHtml)) {
  console.error("[build-capacitor] Missing _shell.html or index.html in dist/client");
  process.exit(1);
}

const html = readFileSync(sourceHtml, "utf8");
writeFileSync(join(capWww, "index.html"), html, "utf8");
console.log("[build-capacitor] Offline SPA bundle ready at capacitor-www/");
