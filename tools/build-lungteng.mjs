#!/usr/bin/env node
// 由 lessons/lungteng-raw.json 產生 lessons/lungteng.json
// 清理：把定義開頭的詞性標記（如「(adj.) 」「(n. [C, U]) 」）去掉，
// 讓生成器把英文單字正確斷在中文之前（詞性在英文/中文邊界會干擾解析）。
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const raw = JSON.parse(readFileSync(join(root, "lessons/lungteng-raw.json"), "utf8"));

// 去掉開頭連續的 (…) 詞性群，例如 "(vi. vt.) 回答" -> "回答"
const stripPos = def => (def || "").replace(/^(?:\s*\([^)]*\))+\s*/, "").trim() || def;

const books = (raw.books || []).map(b => ({
  name: b.name,
  lessons: (b.lessons || []).map(l => ({
    name: l.name,
    words: (l.pairs || [])
      .map(([en, def]) => [String(en).trim(), stripPos(def)])
      .filter(([en, zh]) => en && zh)
  }))
}));

const out = { publisher: "龍騰", source: raw.source || "", books };
writeFileSync(join(root, "lessons/lungteng.json"), JSON.stringify(out, null, 2) + "\n");

const nL = books.reduce((s, b) => s + b.lessons.length, 0);
const nW = books.reduce((s, b) => s + b.lessons.reduce((t, l) => t + l.words.length, 0), 0);
console.log(`lungteng.json 產生完成：${books.length} 冊、${nL} 課、${nW} 個單字`);
