# PROJECT_NOTES 專案開發筆記

## 目前進度（2026-12-16）
- [x] 建立專案規範與基礎文件（`ANTIGRAVITY.md`、`.gitignore`、`README.md`）
- [x] 實作 Web Crypto API 門禁驗證模組與全域暖色編輯風樣式
- [x] 建立課程主入口頁（含互動計時島嶼小工具、課前準備、四大篇單元卡片與資源區）
- [x] 建立雙欄式互動簡報平臺（`/deck/`）與加密課程資料酬載
- [x] 建立 GAS 腳本與提示詞生成器（`/gen.html`）
- [x] 本機伺服器測試所有頁面、手機版響應式排版與門禁流程（全數通過）
- [x] 專案名稱與頁面標題更新為「muse技能包-來自亮亮」，建立公開儲存庫 `yaoshuchin/muse-skill-pack`
- [x] 啟用 GitHub Pages 並完成線上實測驗證（https://yaoshuchin.github.io/muse-skill-pack/）
- [x] 新增「gas-agent 教學網站」分頁（`gas-agent.html`）並整合至全站導覽列

## 架構與踩坑筆記
- **門禁設計**：`assets/gate.js` 負責檢查 `sessionStorage`，若未通過驗證則顯示全螢幕磨砂玻璃通行驗證遮罩；輸入正確通行金鑰後以 SHA-256 校驗並使用 PBKDF2 + AES-256-GCM 解密 `assets/data/course-bundle.js` 內的課程資料酬載。
- **靜態資源**：所有圖示、卡片插圖與互動式 3D 等角島嶼計時器均以內嵌 SVG / HTML5 Canvas / Web Audio API 實作，不依賴外部套件 CDN，可於 GitHub Pages 零後端部署。
- **GitHub 推送隱私信箱阻擋（GH007）**：因帳號啟用信箱隱私保護，本機儲存庫需設定 GitHub noreply 信箱（`217601902+yaoshuchin@users.noreply.github.com`）作為 commit author 方可順利推送。
- **手機版介面細節**：固定浮動狀態列在窄螢幕容易遮擋輸入框，已調整為 `<= 900px` 時改回文件流底部顯示，並為導覽列徽章加上 `flex-shrink: 0`。

## 下一步
- 可依實際教學單元補充 `course-bundle.js` 教材內容（重新加密產出即可）。
- 若要更換存取金鑰，僅需重新執行加密打包產生新的 `assets/data/course-bundle.js` 並推送更新。
