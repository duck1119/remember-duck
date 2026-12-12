# AGENTS.md — 記得鴨開發指南

## 專案基本資訊
- 名稱：記得鴨（Remember Duck）
- Repository：`duck1119/remember-duck`
- 開發基礎：GitHub `main` 分支，修改前先讀取最新版。
- 技術：原生 HTML、CSS、JavaScript（主要位於 `index.html`，目前未使用建置框架）。
- 部署：GitHub Pages，從 `main` 分支根目錄部署。
- 登入：Firebase Authentication（Google 登入）。
- 資料庫：Cloud Firestore；結構 `users/{uid}/data/{todos|habits|memos|profile}`，各文件以 `v` 欄位保存資料。
- PWA：`manifest.webmanifest`、`sw.js`，支援離線快取、手機主畫面安裝。
- 介面語言：繁體中文（zh-TW）。

## 主要功能
1. 首頁：每日一句、日曆、代辦連動、今日統計。
2. 代辦：日期切換、重要程度、整天與 24 小時制時間。
3. 習慣打卡：每日打卡、補打卡、完成度統計。
4. 備忘錄：分類、搜尋、卡片顏色、置頂。
5. 使用者中心：名稱、頭像、個人統計、JSON 備份與還原。

## 開發規範
1. 保留既有可愛鴨鴨風格、黃色與粉色主題，不擅自更換 UI。
2. 採手機優先設計，特別檢查 iPhone Safari 的登入、表單、日期時間輸入、視窗、離線及 PWA 行為。
3. 未獲明確需求不得更動 `firebase-config.js`、`firestore.rules` 或 Firebase 專案設定；不得清除、重設、覆蓋真實使用者資料。
4. 所有刪除與清空操作必須二次確認；備份還原（覆蓋資料）也必須先清楚告知並確認。
5. 每次修改影響部署的前端資源時，調升 `sw.js` 的快取版本，檢查快取更新及舊快取清理。
6. 僅修改與本次需求相關的程式；避免不必要的重構，並維持既有資料結構相容性。
7. 修改後至少執行 HTML/JavaScript 語法檢查與相關功能測試；未實際驗證的瀏覽器／Firebase 行為須明確標示。
8. 使用繁體中文撰寫使用者介面、提示與主要開發說明。
9. 先閱讀當前 `main` 分支，確認沒有其他未合併的變更，再開始實作。
10. 對登入、同步、備份／還原或刪除功能的修改，優先採取不破壞既有資料、可回復及可驗證的方式。

## 專案檔案
- `index.html`：主要 UI、樣式、畫面渲染、表單事件、登入初始化與 Firestore 同步。
- `sync-core.js`：資料差異、交易合併與去重。
- `tests/regression.cjs`：語法及模擬回歸測試。
- `firebase-config.js`：Firebase 前端設定；禁止任意變更。
- `firestore.rules`：各使用者資料的存取規則；禁止任意變更。
- `sw.js`：PWA Service Worker、快取版本與快取策略。
- `manifest.webmanifest`：PWA 安裝資訊。
- `README.md`：原有專案說明；若行為變更，需同步檢查內容是否過時。

## 同步與安全注意事項（v5 起，v6 修正表單）
- `sync-core.js` 負責單筆／欄位差異、合併及 Firestore 交易；維持既有 `v` 欄位，新增 `syncOps`（有界操作去重記錄）及 `syncRevision` 輔助欄位。
- 未確認不存在的文件不得自動初始化為空；讀取失敗不得清空使用者資料。
- 未同步操作依 UID 隔離保存及重試；不得依文字內容自動清除範例資料。
- 同一欄位並行修改仍以最後成功交易為準；舊版客戶端應更新，避免整份覆寫。
- 舊版本機快取保持原樣，不應自動覆寫雲端。
- `tests/regression.cjs` 提供語法與模擬回歸測試，執行 `node tests/regression.cjs`。
- v6 修正表單 DOM 命名衝突：隱藏欄位不得使用會遮蔽 HTMLFormElement 屬性的名稱（如 id、submit、action、method）；提交事件應以 getAttribute('id') 辨識表單，並在處理資料前 preventDefault()。代辦、習慣、備忘均須測試新增及編輯。
- Chromium 已重現舊版表單 ID 遮蔽，驗證屬性取值與攔截提交；iPhone Safari、正式 Firestore 與跨裝置實測仍需另外完成。

## 建議測試清單
- Google 登入／登出、重新整理後登入保留、Safari Popup/Redirect。
- 新增／編輯／完成／刪除代辦，整天、24 小時設定、跨日期變更。
- 快速連續新增及編輯，跨裝置同步，離線修改後恢復連線。
- 習慣補打卡、備忘錄搜尋與置頂、個人中心設定。
- JSON 備份與還原前的明確確認，避免意外覆蓋。
- GitHub Pages 子路徑及 iPhone Safari 的 PWA 安裝、更新、離線快取。
