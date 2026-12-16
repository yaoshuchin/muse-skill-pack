/**
 * 內部資源門禁保護模組（Web Crypto API）
 * 使用 SHA-256 通行驗證與 PBKDF2 + AES-256-GCM 密文解封，原始碼零明文儲存。
 */
(function () {
  const SESSION_KEY = 'workshop_portal_session_v1';

  function hexToBytes(hex) {
    const clean = hex.trim();
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i++) {
      out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
  }

  function bytesToHex(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  function constantTimeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
      diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
  }

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return bytesToHex(new Uint8Array(digest));
  }

  async function decryptPayload(passkey, bundle) {
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey(
      'raw',
      enc.encode(passkey),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );
    const aesKey = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: hexToBytes(bundle.encSalt),
        iterations: bundle.iterations,
        hash: 'SHA-256',
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
    const plainBuf = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: b64ToBytes(bundle.iv),
      },
      aesKey,
      b64ToBytes(bundle.data)
    );
    const jsonText = new TextDecoder().decode(plainBuf);
    return JSON.parse(jsonText);
  }

  async function verifyAndUnlock(rawInput) {
    const passkey = (rawInput || '').trim();
    if (!passkey) {
      throw new Error('EMPTY_KEY');
    }
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error('NO_SUBTLE_CRYPTO');
    }
    const bundle = window.__COURSE_ENC__;
    if (!bundle) {
      throw new Error('MISSING_BUNDLE');
    }

    const digest = await sha256Hex(bundle.verifySalt + ':' + passkey);
    if (!constantTimeEqual(digest, bundle.verifyHash)) {
      throw new Error('INVALID_KEY');
    }

    const courseData = await decryptPayload(passkey, bundle);
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ verified: true, courseData })
    );
    return courseData;
  }

  function getSessionData() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.verified && parsed.courseData) {
        return parsed.courseData;
      }
      return null;
    } catch {
      return null;
    }
  }

  function injectGateStyles() {
    if (document.getElementById('portal-gate-style')) return;
    const style = document.createElement('style');
    style.id = 'portal-gate-style';
    style.textContent = `
      .pg-overlay {
        position: fixed;
        inset: 0;
        z-index: 9999;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: radial-gradient(circle at 20% 20%, rgba(253, 240, 233, 0.96), rgba(244, 241, 234, 0.98) 60%, rgba(232, 224, 211, 0.98));
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        font-family: "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif;
      }
      .pg-card {
        width: 100%;
        max-width: 440px;
        background: #fffdf9;
        border: 1px solid #e6e0d6;
        border-radius: 20px;
        padding: 36px 32px 30px;
        box-shadow: 0 24px 60px rgba(35, 31, 28, 0.14);
        color: #231f1c;
      }
      .pg-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px 12px;
        border-radius: 999px;
        background: #fdf0e9;
        color: #b93a10;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.08em;
      }
      .pg-title {
        margin: 14px 0 8px;
        font-family: "Noto Serif TC", Georgia, serif;
        font-size: 26px;
        font-weight: 800;
        line-height: 1.3;
      }
      .pg-desc {
        margin: 0 0 22px;
        color: #6b625a;
        font-size: 14.5px;
        line-height: 1.65;
      }
      .pg-label {
        display: block;
        margin-bottom: 8px;
        font-size: 13.5px;
        font-weight: 700;
        color: #231f1c;
      }
      .pg-input-wrap {
        position: relative;
        display: flex;
        align-items: center;
      }
      .pg-input {
        width: 100%;
        box-sizing: border-box;
        padding: 13px 44px 13px 15px;
        border: 1.5px solid #d9d0c3;
        border-radius: 12px;
        background: #fff;
        color: #231f1c;
        font-size: 16px;
        outline: none;
        transition: border-color .15s, box-shadow .15s;
      }
      .pg-input:focus {
        border-color: #b93a10;
        box-shadow: 0 0 0 3px rgba(185, 58, 16, 0.14);
      }
      .pg-toggle {
        position: absolute;
        right: 10px;
        background: none;
        border: none;
        color: #6b625a;
        cursor: pointer;
        font-size: 13px;
        padding: 6px 8px;
        border-radius: 6px;
      }
      .pg-toggle:hover {
        background: #f4f1ea;
        color: #231f1c;
      }
      .pg-btn {
        width: 100%;
        margin-top: 16px;
        padding: 13px 18px;
        border: none;
        border-radius: 12px;
        background: #b93a10;
        color: #fff;
        font-size: 16px;
        font-weight: 700;
        cursor: pointer;
        transition: background .15s, transform .1s;
      }
      .pg-btn:hover {
        background: #94300c;
      }
      .pg-btn:active {
        transform: translateY(1px);
      }
      .pg-btn:disabled {
        opacity: 0.65;
        cursor: wait;
      }
      .pg-err {
        min-height: 22px;
        margin: 12px 0 0;
        color: #c0392b;
        font-size: 13.5px;
        font-weight: 500;
      }
      .pg-foot {
        margin-top: 18px;
        padding-top: 14px;
        border-top: 1px solid #ece5da;
        font-size: 12.5px;
        color: #847a70;
        line-height: 1.55;
      }
      .pg-session-bar {
        position: fixed;
        right: 18px;
        bottom: 18px;
        z-index: 800;
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 8px 14px;
        border-radius: 999px;
        background: rgba(35, 31, 28, 0.9);
        color: #f6efe7;
        font-size: 13px;
        box-shadow: 0 8px 24px rgba(35, 31, 28, 0.22);
        backdrop-filter: blur(8px);
      }
      .pg-logout {
        padding: 4px 10px;
        border: 1px solid rgba(255, 255, 255, 0.25);
        border-radius: 999px;
        background: transparent;
        color: #fff;
        font-size: 12px;
        cursor: pointer;
      }
      .pg-logout:hover {
        background: rgba(255, 255, 255, 0.14);
      }
      @media (max-width: 900px) {
        .pg-session-bar {
          position: static;
          display: flex;
          justify-content: space-between;
          margin: 12px 16px 20px;
          border-radius: 12px;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function renderSessionBar() {
    if (document.getElementById('gbar')) return;
    const bar = document.createElement('div');
    bar.id = 'gbar';
    bar.className = 'pg-session-bar';
    bar.innerHTML = `
      <span>目前權限：課程學員</span>
      <button type="button" class="pg-logout" id="pgLogoutBtn">登出</button>
    `;
    document.body.appendChild(bar);
    document.getElementById('pgLogoutBtn').addEventListener('click', () => {
      sessionStorage.removeItem(SESSION_KEY);
      location.reload();
    });
  }

  function showGateModal(onUnlocked) {
    injectGateStyles();
    const appRoot = document.getElementById('app');
    if (appRoot) appRoot.hidden = true;

    const existing = document.getElementById('portalGateOverlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'portalGateOverlay';
    overlay.className = 'pg-overlay';
    overlay.innerHTML = `
      <form class="pg-card" id="pgForm" autocomplete="off">
        <span class="pg-badge">INTERNAL ACCESS · 通行驗證</span>
        <h2 class="pg-title">內部資源門禁保護</h2>
        <p class="pg-desc">
          請輸入存取金鑰以解鎖互動教材、課堂範本與生成工具。驗證狀態僅保留於目前瀏覽器分頁，關閉分頁後需重新驗證。
        </p>
        <label class="pg-label" for="pgInput">存取金鑰</label>
        <div class="pg-input-wrap">
          <input
            id="pgInput"
            class="pg-input"
            type="password"
            placeholder="請輸入通行金鑰"
            autocomplete="off"
            required
          />
          <button type="button" class="pg-toggle" id="pgToggleVis" aria-label="切換顯示">顯示</button>
        </div>
        <button type="submit" class="pg-btn" id="pgSubmitBtn">進行通行驗證</button>
        <p class="pg-err" id="pgErr" role="alert"></p>
        <div class="pg-foot">
          採用瀏覽器原生 Web Crypto API（SHA-256 通行驗證與 AES-256-GCM 密文解封），所有資料皆於本機端解密。
        </div>
      </form>
    `;
    document.body.appendChild(overlay);

    const input = document.getElementById('pgInput');
    const errEl = document.getElementById('pgErr');
    const btn = document.getElementById('pgSubmitBtn');
    const toggleBtn = document.getElementById('pgToggleVis');

    setTimeout(() => input.focus(), 40);

    toggleBtn.addEventListener('click', () => {
      const isPwd = input.type === 'password';
      input.type = isPwd ? 'text' : 'password';
      toggleBtn.textContent = isPwd ? '隱藏' : '顯示';
    });

    document.getElementById('pgForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.textContent = '';
      btn.disabled = true;
      btn.textContent = '驗證解密中…';
      try {
        const courseData = await verifyAndUnlock(input.value);
        overlay.remove();
        if (appRoot) appRoot.hidden = false;
        renderSessionBar();
        if (typeof onUnlocked === 'function') onUnlocked(courseData);
      } catch (err) {
        if (err.message === 'NO_SUBTLE_CRYPTO') {
          errEl.textContent = '目前瀏覽環境不支援 Web Crypto API，請透過 HTTPS 或 localhost 開啟網站。';
        } else if (err.message === 'MISSING_BUNDLE') {
          errEl.textContent = '找不到加密教材資料檔，請確認網站檔案是否完整。';
        } else {
          errEl.textContent = '存取金鑰驗證未通過，請確認後再試。';
        }
        input.select();
      } finally {
        btn.disabled = false;
        btn.textContent = '進行通行驗證';
      }
    });
  }

  window.PortalGate = {
    ensureUnlocked(onReady) {
      injectGateStyles();
      const existing = getSessionData();
      if (existing) {
        const appRoot = document.getElementById('app');
        if (appRoot) appRoot.hidden = false;
        renderSessionBar();
        if (typeof onReady === 'function') onReady(existing);
        return;
      }
      showGateModal(onReady);
    },
    getCourseData() {
      return getSessionData();
    },
    logout() {
      sessionStorage.removeItem(SESSION_KEY);
      location.reload();
    },
  };
})();
