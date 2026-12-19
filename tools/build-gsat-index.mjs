#!/usr/bin/env node
// 依 lessons/gsat/ 的題庫檔產生 index.json（生成器用它判斷哪一課有預製題庫）
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "lessons/gsat");
const lt = JSON.parse(readFileSync(join(root, "lessons/lungteng.json"), "utf8"));
const order = id => { const [b, u] = id.split("-"); const L = lt.books.find(x => x.name.startsWith(b)); return [b, L.lessons.findIndex(l => l.name.startsWith(u + " "))]; };
const lessons = readdirSync(dir).filter(f => /^B\d-[LR]\d+\.json$/.test(f)).map(f => f.replace(".json", ""))
  .sort((a, b) => { const [x, i] = order(a), [y, j] = order(b); return x === y ? i - j : x.localeCompare(y); })
  .map(id => { const [b, u] = id.split("-"); const L = lt.books.find(x => x.name.startsWith(b)).lessons.find(l => l.name.startsWith(u + " ")); return { id, name: `${b} ${L.name}` }; });
writeFileSync(join(dir, "index.json"), JSON.stringify({ lessons }, null, 1) + "\n");
console.log(`index.json：${lessons.length} 課`);
