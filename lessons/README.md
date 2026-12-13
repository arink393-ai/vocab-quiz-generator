# 課程單字匯入

考卷生成器的「📚 從課程匯入單字」有兩個來源：

## 1. 英語貓咪島（閱讀課）— 自動、免設定
直接讀取同站 grammarpath 的 `readings/<YYYY-MM>.json`，把每篇每個程度（A/B/C）的 `gloss` 當單字表。
不需要在本專案放任何檔案；只要 grammarpath 有新文章，這裡自動就有，**但需連網路**。

## 2. 龍騰課本 B1–B5（54 課、1,841 字）
- `lungteng-raw.json`：原始資料（英文 + 課本原文詞性與中文）。**要改單字就改這份。**
- `node tools/build-lungteng.mjs`：去掉開頭詞性、處理全形括號，並用生成器同款規則驗證每個字都能正確解析，產生 `lungteng.json`。
- 資料來源：各課課本 PDF 的 Vocabulary & Phrases（Words for Production + Idioms and Phrases；R 單元為頁邊字表與片語），
  不含 Words for Recognition。B1 L1–L2 已與龍騰官方 Quizlet 逐字比對一致。
- `lungteng-quizlet-links.md`：54 課官方 Quizlet 連結（對照與學生自學用）。

新增或修正某課：改 `lungteng-raw.json` → 跑 builder → `./update.sh`。
