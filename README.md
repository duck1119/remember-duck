# 記得鴨 🐤

繁體中文、手機優先的待辦／打卡／備忘錄 PWA。

## 立即試用

把檔案全部放進同一個資料夾，經由 HTTP 網頁伺服器開啟 `index.html`。未設定 Firebase 時，可以點「先試用看看」；資料保存在這台裝置的瀏覽器 `localStorage`。

## 部署 GitHub Pages

1. 建立 GitHub repository，將本資料夾內的**所有檔案**上傳到 repository 根目錄。
2. Settings → Pages → Build and deployment → Deploy from a branch，選擇 `main` 與 `/ (root)`，儲存。
3. 等 GitHub Pages 網址發布後，使用該 HTTPS 網址開啟網站。
4. 手機 Safari 或 Chrome 可透過分享／瀏覽器選單「加入主畫面」。

## 啟用 Firebase

1. 建立 Firebase 專案並新增 Web App。
2. Firebase Authentication → Sign-in method → 啟用 **Google** 登入。
3. Authentication → Settings → Authorized domains → 加入你的 `帳號.github.io` （依實際使用的網域設定）。
4. Firestore Database → 建立資料庫，在「Rules」貼入 `firestore.rules` 的內容並發布。
5. 把 Firebase 專案提供的 `firebaseConfig` 值填入 `firebase-config.js` 內對應的欄位。
6. 重新部署；登入後使用 Firestore `users/{uid}/data/{todos|habits|memos|profile}` 同步。

Firebase CDN JS 模組在首次載入時需要網路；離線快取為網路優先，Google 登入仍須連線。Firestore 的 `persistentLocalCache` 會嘗試啟用持久化快取，無法啟用時會退回一般快取。

## 圖片替換

- `bg.svg` 是目前的**示意池塘背景**。若有你的正式 `bg.jpg`，直接放在同一資料夾，網頁會自動優先使用它。
- `stamp.png` 是示意打卡鴨印章，可用你的正式檔案直接覆蓋。
- 頭像目前有預設 SVG、印章圖、池塘背景及上傳自己的照片；「鴨鴨女孩」線稿原圖尚未提供，可在 HTML 的頭像選項替換。
- `icon-192.png`、`icon-512.png`、`apple-touch-icon.png` 是預設 PWA 圖示。

## 備份與注意

鴨鴨中心可匯出 JSON，或匯入 JSON 取代現有資料。首次登入 Firestore 若尚無資料會初始化範例資料。請先做好備份再還原。請勿將私密 API 密鑰或服務帳號私鑰放入前端；Firebase 網頁應用的 public config 是一般客戶端設定，資料存取由 Firestore Rules 保護。
