# 日日手帳 — 模組化拆檔與 PWA 上線規格 (SPEC.md)

## 1. 任務目標
打造一款「日日手帳」長期日記與簡單記帳整合的模組化靜態網頁應用程式，並補齊完整 PWA（Progressive Web App）設定，使其可直接部署於 GitHub Pages（子路徑託管），並在 Android 與 iOS 手機安裝至主畫面、離線正常使用。

## 2. 技術與架構限制
- **零建置工具**：維持原生 HTML / CSS / JavaScript（使用 ES Modules `<script type="module">`），不引入 Webpack / Vite / React 等框架，確保根目錄直接即可部署。
- **向下相容**：維持穩定的 `localStorage` 鍵名與資料格式，既有日記、帳目、自訂分類、預算設定與示範資料皆不可失效。
- **子路徑相容（極重要）**：所有 CSS、JS、Icon、`manifest.json` 與 `sw.js` 內的路徑一律使用**相對路徑 `./`**（禁止寫成根目錄 `/`），避免部署於 `https://使用者.github.io/專案名稱/` 時出現 404。
- **視覺風格維持**：溫暖米白手帳配色、圓形粉彩馬卡龍 SVG 圖示與響應式排版，涵蓋完整功能（今日整合視圖、計算機鍵盤、回憶輪播、年月折疊／按月小卡滑動切換、月／年統計、點擊分類展開明細、日／月趨勢圖、心情×消費洞察、年度熱力圖、隱私模糊開關、JSON／CSV／Markdown 匯出）。

## 3. 目錄結構
```text
/
├── index.html            # 語意化頁面骨架與 PWA / iOS meta 標籤
├── manifest.json         # PWA 應用程式清單
├── sw.js                 # Service Worker（離線快取與版本更新）
├── AGENTS.md             # 專案開發規範
├── SPEC.md               # 本規格文件
├── README.md             # 使用與 GitHub Pages 部署說明
├── assets/
│   └── icons/
│       ├── icon.svg              # 向量原始檔（手帳＋記帳意象，米白粉彩風）
│       ├── icon-192.png          # Android / PWA 標準圖示 (192x192)
│       ├── icon-512.png          # 啟動畫面與高解析圖示 (512x512)
│       └── apple-touch-icon.png  # iOS 主畫面圖示 (180x180，無透明底)
├── css/
│   ├── tokens.css        # 色彩變數、字型、圓角與間距
│   ├── base.css          # Reset、共用元件、隱私模糊與 iOS 安全區域適配
│   └── views.css         # 各分頁版面、輪播卡片、計算機鍵盤與統計圖表樣式
└── js/
    ├── main.js           # 應用程式入口、路由切換、全域事件與 SW 註冊
    ├── store.js          # localStorage 讀寫、預設示範資料、JSON/CSV/MD 匯出匯入
    ├── categories.js     # 16 支出＋6 收入分類定義與圓形粉彩 SVG 圖示庫
    ├── utils.js          # 日期處理、金額格式化、安全計算機算式求值
    ├── views/
    │   ├── today.js      # 今日日記與當日記帳渲染與互動
    │   ├── timeline.js   # 回憶輪播、列表／按月小卡模式切換、搜尋篩選
    │   ├── stats.js      # 月／年統計、甜甜圈圖、分類展開明細、趨勢圖與年度熱力圖
    │   └── settings.js   # 預算、自訂分類管理、備份還原與匯出
    └── components/
        └── calculator.js # 底部彈出式計算機記帳鍵盤
```

## 4. PWA 與手機原生手感規格
- `manifest.json`：
  - `name`: `"日日手帳 — 日記與記帳"`、`short_name`: `"日日手帳"`
  - `start_url`: `"./index.html"`、`scope`: `"./"`
  - `display`: `"standalone"`、`orientation`: `"portrait"`
  - `background_color` 與 `theme_color` 對齊米白背景色 `#FAF6F0`，避免啟動閃白。
  - 宣告 `192x192` 與 `512x512` 圖示（含 `any` 與 `maskable` 支援）。
- iOS Safari 適配（於 `index.html` 的 `<head>` 補齊）：
  - `viewport` 加入 `viewport-fit=cover`。
  - 加入 `apple-mobile-web-app-capable`、`apple-mobile-web-app-status-bar-style`、`apple-mobile-web-app-title` 與 `apple-touch-icon`。
  - 底部導覽列與計算機鍵盤加上 `env(safe-area-inset-bottom)` 內距，避免被 iPhone 底部橫條遮擋。
- Service Worker (`sw.js`)：
  - 定義明確的版本常數（`const CACHE_NAME = 'daily-journal-v1'`）。
  - `install` 階段預先快取核心靜態檔案並執行 `skipWaiting()`。
  - `activate` 階段自動清除舊版快取並執行 `clients.claim()`。
  - `fetch` 階段採用 Stale-While-Revalidate / Network-First 離線降級，確保斷網可完整開啟並寫日記、記帳。

## 5. 驗收標準
- 透過本地 HTTP 伺服器開啟測試（不可用 `file://`）。
- Console 零報錯、Network 無 404 資源。
- 手機寬度（390x844）與桌面寬度排版正常，底部導覽無遮擋。
- 實測計算機算式 `85+40` 入帳、切換時間軸「按月小卡模式」、點擊統計頁分類展開明細皆正常運作。
- Manifest 解析正確、圖示載入正常、Service Worker 處於 `activated` 狀態。
