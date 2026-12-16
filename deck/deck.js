/**
 * 互動簡報平臺控制器
 */
(function () {
  const PROGRESS_KEY = 'workshop_deck_progress_v1';

  function loadProgress() {
    try {
      return JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
    } catch {
      return {};
    }
  }

  function saveProgress(map) {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(map));
  }

  function stepKey(trackId, unitId, idx) {
    return `${trackId}:${unitId}:${idx}`;
  }

  function syncUrl(trackId, unitId, pageNum) {
    const url = new URL(location.href);
    url.searchParams.set('d', trackId);
    url.searchParams.set('u', unitId);
    url.searchParams.set('p', String(pageNum));
    history.replaceState(null, '', url.toString());
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function formatInline(str) {
    return escapeHtml(str).replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function initDeck(course) {
    const params = new URLSearchParams(location.search);
    let trackId = params.get('d') || course.tracks[0].id;
    let track = course.tracks.find((t) => t.id === trackId) || course.tracks[0];
    trackId = track.id;

    let unitId = params.get('u') || track.units[0].id;
    let unit = track.units.find((u) => u.id === unitId) || track.units[0];
    unitId = unit.id;

    let pageNum = Math.max(1, Math.min(unit.steps.length, parseInt(params.get('p') || '1', 10) || 1));
    let progress = loadProgress();

    const tracksEl = document.getElementById('dkTracks');
    const unitListEl = document.getElementById('dkUnitList');
    const stepsBarEl = document.getElementById('dkStepsBar');
    const stageEl = document.getElementById('dkStage');
    const progressPillEl = document.getElementById('dkProgressPill');
    const prevBtn = document.getElementById('dkPrev');
    const nextBtn = document.getElementById('dkNext');
    const doneBtn = document.getElementById('dkDone');
    const exportBtn = document.getElementById('dkExport');

    function getUnitDoneCount(tId, u) {
      let c = 0;
      u.steps.forEach((_, idx) => {
        if (progress[stepKey(tId, u.id, idx)]) c++;
      });
      return c;
    }

    function getTrackDoneCount(tr) {
      let done = 0;
      let total = 0;
      tr.units.forEach((u) => {
        total += u.steps.length;
        done += getUnitDoneCount(tr.id, u);
      });
      return { done, total };
    }

    function renderAll() {
      syncUrl(track.id, unit.id, pageNum);

      // 軌道按鈕
      tracksEl.innerHTML = course.tracks
        .map(
          (tr) =>
            `<button type="button" class="dk-track-btn ${tr.id === track.id ? 'active' : ''}" data-tid="${tr.id}">${escapeHtml(tr.shortTitle)}</button>`
        )
        .join('');
      tracksEl.querySelectorAll('.dk-track-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          track = course.tracks.find((t) => t.id === btn.dataset.tid) || course.tracks[0];
          unit = track.units[0];
          pageNum = 1;
          renderAll();
        });
      });

      // 進度統計
      const stats = getTrackDoneCount(track);
      progressPillEl.textContent = `本篇完成進度：${stats.done} / ${stats.total}`;

      // 單元側邊欄
      unitListEl.innerHTML = track.units
        .map((u) => {
          const dc = getUnitDoneCount(track.id, u);
          const allDone = dc === u.steps.length;
          return `
            <button type="button" class="dk-unit-btn ${u.id === unit.id ? 'active' : ''}" data-uid="${u.id}">
              <div class="dk-unit-top">
                <span>${escapeHtml(u.id)}</span>
                <span>${dc}/${u.steps.length}${allDone ? ' ✓' : ''}</span>
              </div>
              <div class="dk-unit-name">${escapeHtml(u.title)}</div>
            </button>
          `;
        })
        .join('');
      unitListEl.querySelectorAll('.dk-unit-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          unit = track.units.find((u) => u.id === btn.dataset.uid) || track.units[0];
          pageNum = 1;
          renderAll();
        });
      });

      // 步驟膠囊
      stepsBarEl.innerHTML = unit.steps
        .map((s, idx) => {
          const isDone = !!progress[stepKey(track.id, unit.id, idx)];
          const isActive = idx + 1 === pageNum;
          return `
            <button type="button" class="dk-step-pill ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}" data-p="${idx + 1}">
              <span>${idx + 1}</span>
              <span>${escapeHtml(s.tab || s.title)}</span>
              ${isDone ? '<span>✓</span>' : ''}
            </button>
          `;
        })
        .join('');
      stepsBarEl.querySelectorAll('.dk-step-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          pageNum = parseInt(btn.dataset.p, 10);
          renderAll();
        });
      });

      // 主舞台
      const step = unit.steps[pageNum - 1];
      const isStepDone = !!progress[stepKey(track.id, unit.id, pageNum - 1)];

      stageEl.innerHTML = `
        <div class="dk-stage-head">
          <span class="dk-kicker">${escapeHtml(unit.id)} · STEP ${pageNum} / ${unit.steps.length}</span>
          <h1>${escapeHtml(step.title)}</h1>
          <p>${escapeHtml(unit.title)}</p>
        </div>
        <div class="dk-cols">
          <div>
            <div class="dk-block">
              <h3>📌 要做的事</h3>
              <ul>
                ${step.todos.map((t) => `<li>${formatInline(t)}</li>`).join('')}
              </ul>
            </div>
            <div class="dk-block">
              <h3>👀 你會看到</h3>
              <p>${formatInline(step.expect)}</p>
            </div>
            <div class="dk-block">
              <h3>🆘 卡住了</h3>
              <p>${formatInline(step.trouble)}</p>
            </div>
            <div class="dk-callout">
              <strong>講師補充：</strong>${formatInline(step.note)}
            </div>
          </div>
          <div>
            <div class="dk-panel">
              <div class="dk-panel-head">
                <span class="dk-panel-label">${escapeHtml(step.panelTitle || '實作指令與程式碼')}</span>
                <button type="button" class="dk-copy-btn" id="dkCopyCode">一鍵複製</button>
              </div>
              <pre class="dk-code" id="dkCodeContent">${escapeHtml(step.code)}</pre>
              <div class="dk-panel-foot">
                <span>${escapeHtml(step.panelHint || '可複製貼到 Google Apps Script 或 AI 對話框')}</span>
                <a class="dk-gen-link" href="../gen.html">前往 GAS 生成器 →</a>
              </div>
            </div>
          </div>
        </div>
      `;

      document.getElementById('dkCopyCode').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        try {
          await navigator.clipboard.writeText(step.code);
          btn.textContent = '已複製 ✓';
          setTimeout(() => (btn.textContent = '一鍵複製'), 1500);
        } catch {
          btn.textContent = '請手動選取複製';
        }
      });

      // 底部導覽狀態
      prevBtn.disabled = pageNum <= 1;
      nextBtn.disabled = pageNum >= unit.steps.length;
      doneBtn.className = `dk-done-btn ${isStepDone ? 'is-done' : ''}`;
      doneBtn.textContent = isStepDone ? '✓ 本步已完成（點擊取消）' : '標記本步已完成';
    }

    prevBtn.addEventListener('click', () => {
      if (pageNum > 1) {
        pageNum -= 1;
        renderAll();
      }
    });

    nextBtn.addEventListener('click', () => {
      if (pageNum < unit.steps.length) {
        pageNum += 1;
        renderAll();
      }
    });

    doneBtn.addEventListener('click', () => {
      const k = stepKey(track.id, unit.id, pageNum - 1);
      if (progress[k]) delete progress[k];
      else progress[k] = true;
      saveProgress(progress);
      renderAll();
    });

    exportBtn.addEventListener('click', () => {
      const lines = [
        `# ${unit.id} ${unit.title}`,
        `> ${unit.summary}`,
        '',
      ];
      unit.steps.forEach((s, idx) => {
        lines.push(`## Step ${idx + 1}：${s.title}`);
        lines.push('### 要做的事');
        s.todos.forEach((t) => lines.push(`- ${t}`));
        lines.push(`\n### 預期畫面\n${s.expect}`);
        lines.push(`\n### 排錯提示\n${s.trouble}`);
        lines.push(`\n### 講師補充\n${s.note}`);
        lines.push(`\n### ${s.panelTitle || '實作內容'}\n\`\`\`\n${s.code}\n\`\`\`\n`);
      });
      const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${unit.id}_操作講義.md`;
      a.click();
      URL.revokeObjectURL(a.href);
    });

    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft' && pageNum > 1) {
        pageNum -= 1;
        renderAll();
      } else if (e.key === 'ArrowRight' && pageNum < unit.steps.length) {
        pageNum += 1;
        renderAll();
      }
    });

    renderAll();
  }

  window.PortalGate.ensureUnlocked(initDeck);
})();
