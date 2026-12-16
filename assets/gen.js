/**
 * GAS 生成器邏輯控制器
 */
(function () {
  const SERVICE_LABELS = {
    menu: '試算表自訂選單（onOpen）',
    gmail: 'Gmail 自動寄信',
    docPdf: 'Google 文件範本轉 PDF',
    webapp: '網頁應用程式（doGet / HTML）',
    calendar: 'Google 日曆活動建立',
    gemini: '串接 Gemini API（PropertiesService 讀金鑰）',
    drive: '雲端硬碟檔案與資料夾管理',
    doc: '產生或編輯 Google 文件',
    form: '建立或讀取 Google 表單',
    webhook: '外部通知 Webhook（UrlFetchApp）',
    log: '建立「執行紀錄」分頁並寫入日誌',
  };

  const SAFE_LABELS = {
    testMode: '測試模式：上方集中設定 TEST_MODE 與 TEST_EMAIL，測試時信件只寄給自己',
    maskPii: '隱私保護：送交 AI 或輸出前自動遮罩 Email 與電話等個資',
    idempotent: '重跑不重複：以狀態欄／時間戳記標記已處理列，再次執行會自動跳過',
  };

  const TRIGGER_LABELS = {
    menu: '使用者點擊試算表自訂選單時執行',
    formSubmit: 'Google 表單一送出就自動觸發（onFormSubmit）',
    onEdit: '試算表指定欄位一修改就觸發（onEdit）',
    daily: '每天定時自動執行（Time-driven Trigger）',
    weekly: '每週定時自動執行（Time-driven Trigger）',
  };

  const GAS_SKILL_TEXT = `# Google Apps Script 校務自動化規範
1. 所有可變設定（欄位名稱、資料夾 ID、範本 ID、測試開關）集中於檔案最上方的 CONFIG 物件。
2. API 金鑰一律透過 PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY') 讀取，嚴禁寫死在程式碼。
3. 讀取與寫入試算表盡量使用 getValues() / setValues() 批次操作，避免在迴圈中頻繁呼叫單格存取。
4. 具備寄信、產檔或寫入紀錄功能時，務必保留試算表欄位標記，確保重複執行不重複寄發。
5. 每個主要函式都應包含清楚的繁體中文註解與 try/catch 錯誤紀錄（寫入「執行紀錄」分頁）。
6. 輸出時請一併附上「Apps Script 貼上與設定步驟（3 步內完成）」。`;

  const CLASP_GUIDE_TEXT = `# clasp（Google Apps Script CLI）快速上手
1. 安裝 Node.js 後執行：
   npm install -g @google/clasp
2. 開啟 Apps Script API 權限（https://script.google.com/home/usersettings）並登入：
   clasp login
3. 建立或下載專案：
   clasp create --title "校務自動化專案" --type sheets
   clasp push
   clasp open`;

  let selectedTemplate = null;

  function initGen() {
    const featuredEl = document.getElementById('featuredChips');
    const catSelect = document.getElementById('libCat');
    const libSearch = document.getElementById('libSearch');
    const libList = document.getElementById('libList');

    // 精選範本
    featuredEl.innerHTML = window.GEN_FEATURED.map(
      (t) => `<button type="button" class="chip" data-tpl="${t.id}">${t.name}</button>`
    ).join('');

    featuredEl.querySelectorAll('.chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tpl = window.GEN_FEATURED.find((x) => x.id === btn.dataset.tpl);
        if (tpl) applyTemplate(tpl);
      });
    });

    // 分類下拉
    const cats = ['全部分類'].concat([...new Set(window.GEN_LIB.map((x) => x.cat))]);
    catSelect.innerHTML = cats.map((c) => `<option value="${c}">${c}</option>`).join('');

    function renderLib() {
      const c = catSelect.value;
      const q = libSearch.value.trim().toLowerCase();
      const items = window.GEN_LIB.filter((x) => {
        const catOk = c === '全部分類' || x.cat === c;
        const qOk =
          !q ||
          x.name.toLowerCase().includes(q) ||
          x.goal.toLowerCase().includes(q) ||
          x.cat.toLowerCase().includes(q);
        return catOk && qOk;
      });
      libList.innerHTML = items
        .map(
          (x) => `
          <button type="button" class="lib-item ${selectedTemplate?.id === x.id ? 'active' : ''}" data-lib="${x.id}">
            <strong>${x.name}</strong>
            <span>${x.cat}</span>
          </button>
        `
        )
        .join('');
      libList.querySelectorAll('.lib-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tpl = window.GEN_LIB.find((x) => x.id === btn.dataset.lib);
          if (tpl) applyTemplate(tpl);
        });
      });
    }

    catSelect.addEventListener('change', renderLib);
    libSearch.addEventListener('input', renderLib);
    renderLib();

    function applyTemplate(tpl) {
      selectedTemplate = tpl;
      document.getElementById('fName').value = tpl.name;
      document.getElementById('fGoal').value = tpl.goal;
      document.getElementById('fSteps').value = tpl.steps;

      document.querySelectorAll('input[name="trig"]').forEach((r) => {
        r.checked = r.value === tpl.trigger;
      });
      document.querySelectorAll('input[name="svc"]').forEach((cb) => {
        cb.checked = tpl.services.includes(cb.value);
      });
      document.querySelectorAll('input[name="safe"]').forEach((cb) => {
        cb.checked = tpl.safe.includes(cb.value);
      });

      featuredEl.querySelectorAll('.chip').forEach((c) => {
        c.classList.toggle('active', c.dataset.tpl === tpl.id);
      });
      renderLib();
      refreshPrompt();
    }

    // 載入本機樣本檔案前 20 行
    document.getElementById('fFile').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 200 * 1024) {
        alert('檔案超過 200KB，請改貼前幾列欄位標題即可。');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const lines = String(reader.result || '')
          .split(/\r?\n/)
          .slice(0, 20)
          .join('\n');
        document.getElementById('fData').value = lines;
        refreshPrompt();
      };
      reader.readAsText(file);
    });

    function buildPromptText() {
      const name = document.getElementById('fName').value.trim() || '未命名自動化工具';
      const goal = document.getElementById('fGoal').value.trim() || '依指定欄位自動化處理試算表資料';
      const steps = document.getElementById('fSteps').value.trim();
      const diff = document.getElementById('fDiff').value.trim();
      const who = document.getElementById('fWho').value;
      const org = document.getElementById('fOrg').value.trim();
      const data = document.getElementById('fData').value.trim();
      const more = document.getElementById('fMore').value.trim();

      const trigVal = document.querySelector('input[name="trig"]:checked')?.value || 'menu';
      const svcs = [...document.querySelectorAll('input[name="svc"]:checked')].map(
        (x) => SERVICE_LABELS[x.value] || x.value
      );
      const safes = [...document.querySelectorAll('input[name="safe"]:checked')].map(
        (x) => SAFE_LABELS[x.value] || x.value
      );
      const styles = [...document.querySelectorAll('input[name="style"]:checked')].map(
        (x) => x.dataset.label
      );

      const parts = [
        '請擔任 Google Apps Script 專家，依據以下需求撰寫完整、可直接貼上執行的 `Code.gs`（若有網頁畫面再附 `Index.html`）與操作步驟。',
        '',
        `## 專案名稱：${name}`,
        who !== '不指定' ? `- 適用對象：${who}${org ? `（${org}）` : ''}` : org ? `- 單位名稱：${org}` : '',
        `- 核心目標：${goal}`,
        steps ? `- 預期步驟：\n${steps}` : '',
        diff ? `- 【優先客製與差異調整】\n${diff}` : '',
        `- 觸發時機：${TRIGGER_LABELS[trigVal] || trigVal}`,
        svcs.length ? `- 需整合的服務：\n  - ${svcs.join('\n  - ')}` : '',
        safes.length ? `- 安全與穩定要求：\n  - ${safes.join('\n  - ')}` : '',
        styles.length ? `- 寫作風格：\n  - ${styles.join('\n  - ')}` : '',
        data ? `- 欄位與資料樣本（供對齊欄名）：\n\`\`\`\n${data}\n\`\`\`` : '',
        more ? `- 其他補充要求：${more}` : '',
        '',
        '## 程式碼規範',
        GAS_SKILL_TEXT,
        '',
        '請在回覆中將主要程式碼以 ```javascript 區塊包住，並附上中文步驟說明。',
      ];

      return parts.filter(Boolean).join('\n');
    }

    function refreshPrompt() {
      document.getElementById('promptOut').textContent = buildPromptText();
    }

    // 監聽所有輸入變化
    document
      .querySelectorAll('#genForm input, #genForm textarea, #genForm select')
      .forEach((el) => {
        el.addEventListener('input', refreshPrompt);
        el.addEventListener('change', refreshPrompt);
      });

    // 複製與下載提示詞
    document.getElementById('copyPromptBtn').addEventListener('click', async () => {
      const txt = buildPromptText();
      await navigator.clipboard.writeText(txt);
      const msg = document.getElementById('promptStatus');
      msg.textContent = '已複製完整提示詞 ✓';
      setTimeout(() => (msg.textContent = ''), 2000);
    });

    document.getElementById('dlPromptBtn').addEventListener('click', () => {
      const blob = new Blob([buildPromptText()], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'GAS_提示詞.txt';
      a.click();
      URL.revokeObjectURL(a.href);
    });

    // 抽出 AI 回覆程式碼
    document.getElementById('extractCodeBtn').addEventListener('click', () => {
      const raw = document.getElementById('pasteBack').value;
      const matches = [...raw.matchAll(/```(?:javascript|js|gs|html)?\s*([\s\S]*?)```/gi)];
      const codeEl = document.getElementById('extractedOut');
      if (matches.length) {
        codeEl.textContent = matches.map((m, i) => `// === 區塊 ${i + 1} ===\n${m[1].trim()}`).join('\n\n');
      } else {
        codeEl.textContent = raw.trim() || '// 未偵測到程式碼區塊，請貼上 AI 完整回覆。';
      }
    });

    document.getElementById('copyExtractedBtn').addEventListener('click', async () => {
      const txt = document.getElementById('extractedOut').textContent;
      if (!txt) return;
      await navigator.clipboard.writeText(txt);
      alert('已複製抽出的程式碼！');
    });

    // 模式切換
    const modeTabs = document.querySelectorAll('.mode-tab');
    modeTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        modeTabs.forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        const mode = tab.dataset.mode;
        document.getElementById('paneChat').hidden = mode !== 'chat';
        document.getElementById('paneDirect').hidden = mode !== 'direct';
      });
    });

    // 資源按鈕
    document.getElementById('copySkillBtn').addEventListener('click', async () => {
      await navigator.clipboard.writeText(GAS_SKILL_TEXT);
      alert('已複製 GAS 開發規範全文！');
    });

    document.getElementById('dlSkillBtn').addEventListener('click', () => {
      const blob = new Blob([GAS_SKILL_TEXT], { type: 'text/markdown;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'GAS_SKILL_校務自動化規範.md';
      a.click();
      URL.revokeObjectURL(a.href);
    });

    document.getElementById('dlClaspBtn').addEventListener('click', () => {
      const blob = new Blob([CLASP_GUIDE_TEXT], { type: 'text/markdown;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'clasp_快速上手.md';
      a.click();
      URL.revokeObjectURL(a.href);
    });

    // 直接呼 API 模式（使用使用者自備金鑰，預設僅存 sessionStorage）
    const apiKeyInput = document.getElementById('apiKeyInput');
    const rememberCb = document.getElementById('rememberApiKey');
    const savedKey =
      sessionStorage.getItem('gas_gen_apikey') || localStorage.getItem('gas_gen_apikey') || '';
    if (savedKey) apiKeyInput.value = savedKey;

    document.getElementById('directGenBtn').addEventListener('click', async () => {
      const provider = document.getElementById('apiProvider').value;
      const key = apiKeyInput.value.trim();
      const statusEl = document.getElementById('directStatus');
      const outEl = document.getElementById('directOut');
      statusEl.className = 'status-msg';
      if (!key) {
        statusEl.className = 'status-msg err';
        statusEl.textContent = '請先輸入您自己的 API 金鑰。';
        return;
      }
      if (rememberCb.checked) localStorage.setItem('gas_gen_apikey', key);
      else sessionStorage.setItem('gas_gen_apikey', key);

      statusEl.textContent = '正在呼叫模型生成程式碼…';
      outEl.textContent = '// 生成中，請稍候…';
      const prompt = buildPromptText();

      try {
        let reply = '';
        if (provider === 'gemini') {
          const resp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
              }),
            }
          );
          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error?.message || `HTTP ${resp.status}`);
          reply = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        } else {
          const resp = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${key}`,
            },
            body: JSON.stringify({
              model: 'gpt-4o-mini',
              messages: [{ role: 'user', content: prompt }],
            }),
          });
          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error?.message || `HTTP ${resp.status}`);
          reply = data.choices?.[0]?.message?.content || '';
        }
        outEl.textContent = reply || '// 模型未回傳內容';
        statusEl.textContent = '生成完成 ✓';
      } catch (err) {
        statusEl.className = 'status-msg err';
        statusEl.textContent = `呼叫失敗：${err.message}`;
        outEl.textContent = '// 請確認 API 金鑰或改用左側「交給 AI 聊天」複製提示詞貼上執行。';
      }
    });

    // 預設套用第一個精選範本
    if (window.GEN_FEATURED.length) {
      applyTemplate(window.GEN_FEATURED[0]);
    } else {
      refreshPrompt();
    }
  }

  window.PortalGate.ensureUnlocked(initGen);
})();
