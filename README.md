# 記得鴨 🐤

繁體中文、手機優先的代辦／打卡／備忘錄 PWA。

## 使用與部署

- 正式網站：https://duck1119.github.io/remember-duck/
- 使用 Google 帳號登入；不提供本機訪客試用模式，也不自動新增範例資料。
- GitHub Pages 由 `main` 分支根目錄部署。iPhone Safari 可透過分享選單「加入主畫面」。
- 本機開發：在專案根目錄執行 `python3 -m http.server 8000`，開啟 http://localhost:8000/。Google 登入需要已授權的測試網域；不得為測試任意修改正式 Firebase 設定。

## Firebase 與資料

- Firebase Google Authentication；Firestore 路徑為 `users/{uid}/data/{todos|habits|memos|profile}`。
- 保留既有 `v` 資料欄位；交易合併單筆資料或欄位的差異。新增的 `syncOps`、`syncRevision` 為同步去重與版本輔助欄位。
- 不將暫時讀不到的雲端文件初始化為空白，不以文字內容清除範例資料。
- 離線變更依 UID 保存在本機待同步佇列，恢復連線後重試。首次登入或沒有可用快取時須連線；離線可用性仍受瀏覽器儲存空間與登入狀態影響。
- 不同項目與不同欄位的修改以交易合併；同一欄位同時修改仍以最後成功交易為準，已刪除項目不由舊編輯復活。舊版客戶端仍可能整份覆寫，因此建議先更新所有裝置。
- 舊版本機資料鍵保持原樣，不自動將可能不完整的舊快取覆寫至雲端。
- 頭像提供鴨鴨女孩、預設鴨鴨、印章及上傳照片；背景圖片不是頭像選項。上傳的自訂頭像可在鴨鴨中心點右上角 × 並確認後移除。
- 使用者中心提供 JSON 備份與還原。還原會在確認後替換目前已載入的資料，並以差異同步；其他裝置尚未載入的新增資料不會被盲目清除。還原前請先備份。
- 不提交服務帳號私鑰；Firebase 設定與 Firestore Rules 未經明確需求不得修改。

## PWA 與開發測試

- Service Worker 快取版本：`remember-duck-v9`；每次修改部署用前端資源時調升版本。
- 靜態資源為網路優先，固定版本 Firebase SDK 可快取；Google 首次登入仍需網路。
- Node.js 18+：在專案根目錄執行 `node tests/regression.cjs`。涵蓋 JavaScript 語法、資料合併、交易重試、登入與表單狀態、DOM 表單命名衝突、離線操作、刪除確認及 PWA 模擬測試。
- 模擬測試不等同真實 Google 登入、正式 Firestore、iPhone Safari 或跨裝置的實際驗證。
- 開發規範詳見 `AGENTS.md`。

## 響應式版面
手機保留底部導覽；700px 起平板使用多欄卡片與置中視窗；1024px 起使用左側導覽。所有尺寸使用相同網址、Google 帳號與資料同步機制。
