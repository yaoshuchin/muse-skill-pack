# ANTIGRAVITY 專案規範

## 專案概述
- **專案名稱**：Google × AI Agent 校務自動化互動教學網站（原創範本版）
- **專案目錄**：`C:\antigravity\1151216亮亮-技能`
- **技術架構**：純前端靜態網站（HTML5 / CSS3 / Vanilla ES Modules），支援 GitHub Pages 零伺服器部署。

## 資安與門禁規範
1. **原始碼零明文原則**：任何 HTML（含 `placeholder`、`label`、`title`、註解）、JS、CSS、JSON、Markdown 文件與 Git 提交紀錄中，嚴禁出現通行金鑰明文或相關提示詞。
2. **通行驗證機制**：採用瀏覽器原生 **Web Crypto API**（PBKDF2 衍生金鑰＋AES-256-GCM 加密酬載，並以 SHA-256 雜湊驗證通行金鑰），僅於單一分頁 `sessionStorage` 保留該次通行狀態。
3. **統一專業術語**：所有介面與文件一律使用「通行金鑰」、「存取金鑰」、「內部資源門禁保護」、「通行驗證」等中立專業語彙。
4. **靜態與隱私原則**：不收集、不上傳任何個人資料或金鑰至第三方伺服器；生成器中的外部 AI API Key 僅存於使用者瀏覽器本機儲存空間。
