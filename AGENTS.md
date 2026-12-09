# 日日手帳開發規範 (AGENTS.md)

- 對話與介面文字一律使用繁體中文（台灣慣用語）。
- 維持溫暖米白手帳配色與圓形粉彩 SVG 圖示風格，不隨意替換成過於生硬的預設 UI。
- 修改功能時必須維持既有 `localStorage` 資料結構向下相容，不可破壞使用者原本儲存的日記與帳目資料。
- 所有靜態資源路徑（HTML、CSS、JS、`manifest.json`、`sw.js`）一律使用相對路徑 `./`，確保相容於 GitHub Pages 子路徑託管。
- 零建置工具限制：維持原生 HTML / CSS / ES Modules，不引入需要打包建置的框架。
- 涉及架構調整或新增模組時，先產出 Implementation Plan 讓使用者確認再動手修改。
