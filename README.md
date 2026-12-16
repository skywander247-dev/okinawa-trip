# 沖繩行程助手 v2.0（GitHub Pages / Cloudflare Pages 多檔部署版）

## 檔案結構
- `index.html`：主頁面骨架（已移除笨重內嵌 Base64 套件，改用輕量開源 Leaflet + OpenStreetMap）
- `style.css`：蠟筆手繪風樣式表（含 iOS 16px 輸入框防放大、頂部單行版本與更新鈕）
- `app.js`：核心邏輯（行程連鎖推算、三層定位狀態機、記帳匯率免稅試算、清單與相簿、ZIP/JSON 備份還原、模擬演練）
- `map.js`：OpenStreetMap 互動地圖模組（離線自動降級顯示 `assets/okinawa-map.png`）
- `itinerary.json`：獨立行程資料檔（日後可直接用手機 GitHub App 修改景點文字、時間、MapCode 或電話）
- `manifest.webmanifest`：PWA 設定檔（修正 `start_url` 與 `scope` 為 `./`）
- `sw.js`：根目錄實體 Service Worker（支援離線開啟與網路優先更新）
- `assets/`：App 圖示與 5 張資訊／備援圖卡（`funpass-map.png`、`hospitals.png`、`symptoms.png`、`ots-route.jpg`、`okinawa-map.png`）
- `assets/photos/`：選配景點示意圖資料夾（若尚未放入對應 `.jpg`，頁面會自動隱藏不顯示破圖）

## 部署到 GitHub Pages 步驟
1. 在 GitHub 建立獨立 Repository（例如 `okinawa-trip`），將本資料夾內**所有檔案與子資料夾**上傳至根目錄（`main` 分支）。
2. 到 Repository 的 **Settings → Pages → Build and deployment**：Source 選 `Deploy from a branch`，Branch 選 `main` / `/ (root)` → Save。
3. 等待約 1–2 分鐘取得網址 `https://<你的帳號>.github.io/<專案名稱>/`。
4. 在 iPhone 14 用 **Safari** 開啟該網址 → 點下方「分享」→「加入主畫面」。
5. 日後改完 `itinerary.json` 或程式碼上傳覆蓋後，只要點 App 頂部綠色的 **「🔄 更新版本」**，即可穿透快取無縫更新，**100% 保留手機內的記帳、清單與照片**。

## 重要注意事項
- 請務必透過網址（GitHub Pages / Cloudflare Pages / 本地 HTTP Server）開啟，不要直接雙擊本機 `index.html`（瀏覽器 `file://` 安全限制會阻擋 `fetch('./itinerary.json')`）。
- 鎖定儲存鍵值 `LS_KEY = "okinawa-github-v1"`，與先前 GitHub 版完全向下相容，既有本機資料與備份檔皆可直接沿用。
