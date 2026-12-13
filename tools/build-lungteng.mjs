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
// 若剩下的中文以全形括號開頭（「（與某人）一起出去」），把括號移到後面，
// 否則生成器會把「（」當成英文的一部分。
const stripPos = def => {
  let s = (def || "").replace(/^(?:\s*\([^)]*\))+\s*/, "").trim() || def;
  s = s.replace(/^（([^）]*)）\s*(.+)$/, "$2（$1）");
  return s;
};

// 與生成器 parseWords 相同的切分規則，用來驗證每個字能被正確解析
const PARSE = /^([^一-鿿぀-ヿ]+?)[\s,，、:：\t]*([一-鿿぀-ヿ].*)$/;
const parsesAs = (en, zh) => {
  const m = `${en} ${zh}`.match(PARSE);
  return m ? m[1].replace(/[\s,，、:：]+$/, "").trim() : null;
};

// 詞性標籤：取開頭第一組 (…)，例如 "(n. [C, U]) 學說" -> "n. [C, U]"；片語沒有詞性 -> "phr."
// 生成器學測模式用它挑同詞性誘答。
const posLabel = (en, def) => {
  const m = String(def || "").match(/^\s*\(([^)]*)\)/);
  return m ? m[1].trim() : (/\s|\.\.\.|…/.test(en) ? "phr." : "");
};

// 輸出 [英文, 詞性, 中文]：與英語貓咪島 gloss 同格式
const books = (raw.books || []).map(b => ({
  name: b.name,
  lessons: (b.lessons || []).map(l => ({
    name: l.name,
    words: (l.pairs || [])
      .map(([en, def]) => [String(en).trim(), posLabel(String(en).trim(), def), stripPos(def)])
      .filter(([en, , zh]) => en && zh)
  }))
}));

// 驗證：每個字經生成器解析後英文必須完全一致
const bad = [];
books.forEach(b => b.lessons.forEach(l => l.words.forEach(([en, , zh]) => {
  if (parsesAs(en, zh) !== en) bad.push(`${b.name} ${l.name}: "${en}" → 解析成 "${parsesAs(en, zh)}"（中文：${zh}）`);
})));
if (bad.length) { console.error("解析驗證失敗：\n" + bad.join("\n")); process.exit(1); }

const out = { publisher: "龍騰", source: raw.source || "", books };
writeFileSync(join(root, "lessons/lungteng.json"), JSON.stringify(out, null, 2) + "\n");

const nL = books.reduce((s, b) => s + b.lessons.length, 0);
const nW = books.reduce((s, b) => s + b.lessons.reduce((t, l) => t + l.words.length, 0), 0);
console.log(`lungteng.json 產生完成：${books.length} 冊、${nL} 課、${nW} 個單字`);
