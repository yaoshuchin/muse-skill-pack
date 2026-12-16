# PROJECT_NOTES 專案開發筆記

## 目前進度
- [x] 建立專案規範與基礎文件（`ANTIGRAVITY.md`、`.gitignore`、`README.md`）
- [x] 實作 Web Crypto API 門禁驗證模組與全域暖色編輯風樣式
- [x] 建立課程主入口頁（含互動計時島嶼小工具、課前準備、四大篇單元卡片與資源區）
- [x] 建立雙欄式互動簡報平臺（`/deck/`）與加密課程資料酬載
- [x] 建立 GAS 腳本與提示詞生成器（`/gen.html`）
- [x] 本機伺服器測試所有頁面、手機版響應式排版與門禁流程（全數通過）

## 架構筆記
- **門禁設計**：`assets/gate.js` 負責檢查 `sessionStorage`，若未通過驗證則顯示全螢幕磨砂玻璃通行驗證遮罩；輸入正確通行金鑰後以 SHA-256 校驗並使用 PBKDF2 + AES-256-GCM 解密 `assets/data/course-bundle.js` 內的課程資料酬載。
- **靜態資源**：所有圖示、卡片插圖與互動式 3D 等角島嶼計時器均以內嵌 SVG / HTML5 Canvas / Web Audio API 實作，不依賴外部套件 CDN，可於 GitHub Pages 零後端部署。

## 下一步
- 等待使用者本機預覽確認內容後，依需求建立或推送至 GitHub Repository 並啟用 GitHub Pages。
