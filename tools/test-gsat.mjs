#!/usr/bin/env node
// 學測題型核心測試：直接抽出 index.html 裡的 <script id="gsat-core"> 執行。
//   node tools/test-gsat.mjs                     離線檢查（詞性、詞形、洗牌、配分）
//   node tools/test-gsat.mjs --live [--out f]   另外用 GEMINI_API_KEY 實際生成各題型並驗證
//   node tools/test-gsat.mjs --mock              用 tools/gsat-mock.js 的模擬回應跑完整驗證流程（不需金鑰）
//   node tools/test-gsat.mjs --bank              檢查 lessons/gsat/ 全部預製題庫（格式、題數、用字都在該課單字表）
//   --model gemini-2.5-flash-lite  換模型；--lesson "B3 L7" 換課
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "index.html"), "utf8");
const src = html.match(/<script id="gsat-core">([\s\S]*?)<\/script>/)[1];
const ctx = { window: {} };
vm.runInNewContext(src, ctx);
const G = ctx.window.GSAT;
// vm 內建立的陣列原型不同，比較內容用 JSON
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };

// 取龍騰某課當測資（[en, pos, zh]）
const lt = JSON.parse(readFileSync(join(root, "lessons/lungteng.json"), "utf8"));
const want = (arg("--lesson") || "B3 L7").split(" ");
const book = lt.books.find(b => b.name.startsWith(want[0]));
const les = book.lessons.find(l => l.name.startsWith(want[1] + " "));
const words = les.words.map(([en, pos, zh]) => ({ en, zh, pos: G.guessPos(en, zh, pos) }));
const topic = les.name.replace(/^\S+\s+/, "");

/* ---------- 離線檢查 ---------- */
assert.equal(G.posMain("n. [C, U]"), "n");
assert.equal(G.posMain("vt. vi."), "v");
assert.equal(G.posMain("phr."), "phr");
assert.equal(G.guessPos("fortunately", "幸運地", ""), "adv");
assert.equal(G.guessPos("family", "家庭", ""), "");
assert.equal(G.guessPos("make sure", "確保", ""), "phr");
assert.equal(G.inflect("observe", "ed"), "observed");
assert.equal(G.inflect("track", "ed"), "tracked");
assert.equal(G.inflect("theory", "s"), "theories");
assert.equal(G.inflect("glance", "ing"), "glancing");
assert.equal(G.formOf("observed", "observe"), "ed");
assert.equal(G.formOf("theories", "theory"), "s");
assert.equal(G.formOf("make sure", "make sure"), "base");
const untagged = words.filter(w => !w.pos).map(w => w.en);
assert.equal(untagged.length, 0, "龍騰資料應每個字都有詞性：" + untagged.join(", "));

// 例句庫詞彙題：同詞性誘答、答案在選項中
const bank = { observe: { sentence: "Scientists ________ the birds every morning.", answer: "observe" },
  stiff: { sentence: "My neck felt ________ after the long flight.", answer: "stiff" },
  glance: { sentence: "She ________ at the clock and left.", answer: "glanced" } };
const vb = G.vocabFromBank(words.filter(w => bank[w.en]), words, bank);
assert.equal(vb.length, 3);
vb.forEach(it => { assert.equal(it.options.length, 4); assert.ok(it.ans >= 0); });
const glanceItem = vb.find(it => it.options.includes("glanced"));
assert.ok(glanceItem.options.every(o => /ed$/.test(o)), "過去式答案的誘答也要是過去式：" + glanceItem.options);

// 洗牌後每卷答案仍對應同一內容
const content = {
  vocab: [G.toItem("A ______ b.", "x", ["y", "z", "w"])],
  cloze: { passage: "a [[1]] b", blanks: [{ options: ["p", "q", "r", "s"], ans: 2 }] },
  fill: { passage: "[[1]] [[2]]", forms: ["alpha", "beta"] },
  struct: { passage: "[[1]][[2]][[3]][[4]]", sentences: ["S1", "S2", "S3", "S4"] },
  read: { passage: "t", questions: [{ q: "?", options: ["a", "b", "c", "d"], ans: 3 }] },
  mixed: { title: "", text: "t", multi: { q: "?", options: ["m0", "m1", "m2", "m3", "m4"], answers: [1, 3] }, fill: { items: [] }, short: { q: "?", answer: "a" } },
  trans: [{ zh: "中", en: "x", keys: [] }],
};
for (let k = 0; k < 30; k++) {
  const v = G.buildVersion(content);
  assert.equal(v.vocab[0].options[v.vocab[0].ans], "x");
  assert.equal(v.cloze.blanks[0].options[v.cloze.blanks[0].ans], "r");
  same(v.fill.ans.map(i => v.fill.options[i]), ["alpha", "beta"]);
  same(v.struct.ans.map(i => v.struct.options[i]), ["S1", "S2", "S3", "S4"]);
  assert.equal(v.read.questions[0].options[v.read.questions[0].ans], "d");
  same(v.mixed.multi.ans.map(i => v.mixed.multi.options[i]).sort(), ["m1", "m3"]);
}
// 配分：預設題數 → 恰好 100 且每區塊題目同分
const full = { vocab: Array(10).fill(0), cloze: { blanks: Array(5) }, fill: { ans: Array(10) }, struct: {}, read: { questions: Array(4) },
  mixed: { fill: { items: Array(3) } }, trans: Array(2) };
const ws = G.itemWeights(full).map(x => x.w), pts = G.allocWeighted(100, ws);
assert.equal(pts.reduce((s, x) => s + x, 0), 100);
same(pts.slice(0, 10), Array(10).fill(2));
assert.equal(G.allocWeighted(37, [2, 2, 3, 8]).reduce((s, x) => s + x, 0), 37);
console.log(`離線檢查通過（${les.name}，${words.length} 字，詞性全數有標記）`);

/* ---------- 預製題庫檢查（--bank） ---------- */
if (process.argv.includes("--bank")) {
  const dir = join(root, "lessons/gsat");
  const files = readdirSync(dir).filter(f => /^B\d-[LR]\d+\.json$/.test(f)).sort();
  const index = JSON.parse(readFileSync(join(dir, "index.json"), "utf8"));
  const ids = index.lessons.map(l => l.id).sort();
  same(ids, files.map(f => f.replace(".json", "")), "index.json 與題庫檔案不一致");
  const FULL = { vocab: 10, cloze: 5, fill: 10, struct: 4, read: 4, mixed: 3, trans: 2 };
  const stem = w => w.toLowerCase().replace(/(e|y)$/, "");
  const wc = t => String(t).replace(/\[\[\d+\]\]/g, "x").split(/\s+/).filter(Boolean).length;
  let errors = 0;
  for (const f of files) {
    const [bk, un] = f.replace(".json", "").split("-");
    const L = lt.books.find(b => b.name.startsWith(bk)).lessons.find(l => l.name.startsWith(un + " "));
    const lw = new Set(L.words.map(w => w[0].toLowerCase()));
    const b = JSON.parse(readFileSync(join(dir, f), "utf8"));
    const err = [], warn = [];
    let r;
    try { r = G.fromBank(b, FULL); } catch (e) { err.push(e.message); }
    if (r) {
      const c = r.content;
      Object.entries(FULL).forEach(([k, n]) => { if (!c[k]) err.push("缺 " + k); });
      if (c.vocab && c.vocab.length !== 10) err.push(`詞彙題 ${c.vocab.length} 題`);
      if (c.cloze && c.cloze.blanks.length !== 5) err.push(`綜合測驗 ${c.cloze.blanks.length} 格`);
      if (c.fill && c.fill.forms.length !== 10) err.push(`文意選填 ${c.fill.forms.length} 格`);
      if (c.read && c.read.questions.length !== 4) err.push(`閱讀 ${c.read.questions.length} 題`);
      if (r.notes.length) err.push(r.notes.join("；"));
    }
    const vw = (b.vocab || []).map(v => String(v.word).toLowerCase());
    if (new Set(vw).size !== vw.length) err.push("詞彙題目標字重複");
    (b.vocab || []).forEach(v => {
      if (!lw.has(String(v.word).toLowerCase())) err.push(`詞彙題 ${v.word} 不在本課單字表`);
      if (!String(v.answer).toLowerCase().startsWith(stem(v.word).slice(0, 4))) warn.push(`詞彙題 ${v.word}→${v.answer} 詞形請確認`);
      const out = v.distractors.filter(d => !lw.has(d.toLowerCase()) && ![...lw].some(w => d.toLowerCase().startsWith(stem(w).slice(0, 5))));
      if (out.length) warn.push(`詞彙題 ${v.word} 誘答非本課字：${out.join(",")}`);
    });
    (b.fill ? b.fill.blanks : []).forEach(x => { if (!lw.has(String(x.word).toLowerCase())) err.push(`文意選填 ${x.word} 不在本課單字表`); });
    const fw = (b.fill ? b.fill.blanks : []).map(x => String(x.word).toLowerCase());
    if (new Set(fw).size !== fw.length) err.push("文意選填用字重複");
    (b.trans || []).forEach(t => t.keys.forEach(k => { if (!lw.has(k.toLowerCase())) warn.push(`中譯英重點 ${k} 不在本課單字表`); }));
    const lens = ["cloze", "fill", "struct", "read"].map(k => b[k] ? `${k}${wc(b[k].passage)}` : "").join(" ") + (b.mixed ? ` mixed${wc(b.mixed.text)}` : "");
    errors += err.length;
    console.log(`${err.length ? "✗" : "✓"} ${f.padEnd(11)} 字數 ${lens}${err.length ? "\n    錯誤：" + err.join("；") : ""}${warn.length ? "\n    提醒：" + warn.join("；") : ""}`);
  }
  console.log(`題庫 ${files.length} 課，錯誤 ${errors} 項`);
  process.exit(errors ? 1 : 0);
}

/* ---------- 實際呼叫 Gemini（--live）或模擬回應（--mock） ---------- */
const MOCK = process.argv.includes("--mock");
if (!process.argv.includes("--live") && !MOCK) process.exit(0);
const key = process.env.GEMINI_API_KEY;
if (!MOCK && !key) { console.error("沒有 GEMINI_API_KEY，略過 --live"); process.exit(1); }
const model = MOCK ? "mock" : (arg("--model") || "gemini-2.5-flash");
const level = "senior high school";
const mockCtx = {};
vm.runInNewContext(readFileSync(join(root, "tools/gsat-mock.js"), "utf8"), { window: mockCtx });

async function gemini(prompt) {
  if (MOCK) return mockCtx.mockGemini(prompt);
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 16384, responseMimeType: "application/json" } }) });
  const d = await res.json();
  if (!res.ok) throw new Error((d.error && d.error.message) || "API " + res.status);
  const c = d.candidates && d.candidates[0];
  const t = c && c.content && c.content.parts ? c.content.parts.map(p => p.text || "").join("") : "";
  if (!t) throw new Error("沒有回傳內容 " + (c && c.finishReason));
  return t;
}
const pick = (arr, n) => G.shuffle(arr).slice(0, n);
const single = words.filter(w => w.pos !== "phr");
const jobs = {
  vocab: () => { const t = pick(words, 10); return [G.prompts.vocab(t, words, level), d => G.validate.vocab(d, t)]; },
  cloze: () => [G.prompts.cloze(5, words, level, topic), d => G.validate.cloze(d, 5)],
  fill: () => { const t = pick(single, 10); return [G.prompts.fill(t, level, topic), d => G.validate.fill(d, t)]; },
  struct: () => [G.prompts.struct(words, level, topic), d => G.validate.struct(d)],
  read: () => [G.prompts.read(4, words, level, topic), d => G.validate.read(d, 4)],
  mixed: () => [G.prompts.mixed(words, level, topic), d => G.validate.mixed(d)],
  trans: () => [G.prompts.trans(2, words, level), d => G.validate.trans(d, 2)],
};
const out = {}, t0 = Date.now();
await Promise.all(Object.entries(jobs).map(async ([k, mk]) => {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const [p, v] = mk(); const s = Date.now();
    try { out[k] = v(G.parseJson(await gemini(p))); console.log(`✓ ${k}（第 ${attempt} 次，${((Date.now() - s) / 1000).toFixed(1)}s）`); return; }
    catch (e) { console.log(`✗ ${k} 第 ${attempt} 次：${e.message}`); }
  }
}));
console.log(`完成 ${Object.keys(out).length}/7 種，共 ${((Date.now() - t0) / 1000).toFixed(1)}s（${model}）`);
const f = arg("--out");
if (f) { writeFileSync(f, JSON.stringify(out, null, 1)); console.log("已存：" + f); }
