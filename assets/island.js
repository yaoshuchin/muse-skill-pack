/**
 * 互動式 3D 視角島嶼課堂倒數計時器（HTML5 Canvas + Web Audio API）
 */
(function () {
  function initIslandWidget(stageEl) {
    if (!stageEl) return;

    const canvas = stageEl.querySelector('#islandCanvas');
    const timeEl = stageEl.querySelector('#hudTime');
    const toggleBtn = stageEl.querySelector('#hudToggle');
    const resetBtn = stageEl.querySelector('#hudReset');
    const soundBtn = stageEl.querySelector('#hudSound');
    const fsBtn = stageEl.querySelector('#hudFs');
    const presetBtns = stageEl.querySelectorAll('[data-mins]');
    const customBtn = stageEl.querySelector('#hudCustom');

    let defaultSeconds = 5 * 60;
    let remainingSeconds = defaultSeconds;
    let running = false;
    let soundOn = true;
    let timerId = null;
    let audioCtx = null;
    const ripples = [];

    function ensureAudio() {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
    }

    function playTone(freq, duration, type = 'sine', gainVal = 0.08, delay = 0) {
      if (!soundOn) return;
      ensureAudio();
      if (!audioCtx) return;
      const now = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    function playFanfare() {
      playTone(523.25, 0.25, 'triangle', 0.11, 0);
      playTone(659.25, 0.25, 'triangle', 0.11, 0.16);
      playTone(783.99, 0.3, 'triangle', 0.12, 0.32);
      playTone(1046.5, 0.65, 'triangle', 0.14, 0.5);
    }

    function formatTime(sec) {
      const s = Math.max(0, Math.floor(sec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
    }

    function updateDisplay() {
      timeEl.textContent = formatTime(remainingSeconds);
      toggleBtn.textContent = running ? '⏸ 暫停' : '▶ 開始';
    }

    function stopTimer() {
      running = false;
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
      updateDisplay();
    }

    function startTimer() {
      if (remainingSeconds <= 0) remainingSeconds = defaultSeconds;
      if (running) return;
      running = true;
      ensureAudio();
      updateDisplay();
      timerId = setInterval(() => {
        remainingSeconds -= 1;
        if (remainingSeconds <= 10 && remainingSeconds > 0) {
          playTone(880, 0.08, 'sine', 0.04);
        }
        if (remainingSeconds <= 0) {
          remainingSeconds = 0;
          stopTimer();
          playFanfare();
          return;
        }
        updateDisplay();
      }, 1000);
    }

    toggleBtn.addEventListener('click', () => {
      if (running) stopTimer();
      else startTimer();
    });

    resetBtn.addEventListener('click', () => {
      stopTimer();
      remainingSeconds = defaultSeconds;
      updateDisplay();
    });

    soundBtn.addEventListener('click', () => {
      soundOn = !soundOn;
      soundBtn.textContent = soundOn ? '🔔 音效開' : '🔕 靜音';
      if (soundOn) playTone(660, 0.1, 'sine', 0.05);
    });

    fsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        stageEl.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        presetBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const mins = parseFloat(btn.dataset.mins);
        defaultSeconds = Math.round(mins * 60);
        stopTimer();
        remainingSeconds = defaultSeconds;
        updateDisplay();
      });
    });

    customBtn.addEventListener('click', () => {
      const val = prompt('請輸入倒數分鐘數（例如 8 或 1.5）：', '8');
      if (val === null) return;
      const num = parseFloat(val);
      if (!isNaN(num) && num > 0 && num <= 180) {
        presetBtns.forEach((b) => b.classList.remove('active'));
        defaultSeconds = Math.round(num * 60);
        stopTimer();
        remainingSeconds = defaultSeconds;
        updateDisplay();
      }
    });

    // Canvas 3D 等角島嶼動畫
    const ctx = canvas.getContext('2d');
    function resizeCanvas() {
      const rect = stageEl.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(200, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    stageEl.addEventListener('click', (e) => {
      if (e.target.closest('.island-hud') || e.target.closest('.island-pill')) return;
      const rect = stageEl.getBoundingClientRect();
      ripples.push({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        r: 4,
        alpha: 0.75,
      });
    });

    function drawIsoDiamond(cx, cy, rx, ry, fill) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - ry);
      ctx.lineTo(cx + rx, cy);
      ctx.lineTo(cx, cy + ry);
      ctx.lineTo(cx - rx, cy);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }

    function drawTree(x, y, scale, t) {
      const sway = Math.sin(t * 1.6 + x * 0.05) * 2.2;
      ctx.fillStyle = '#7c5338';
      ctx.fillRect(x - 3 * scale, y - 16 * scale, 6 * scale, 16 * scale);
      ctx.beginPath();
      ctx.arc(x + sway, y - 24 * scale, 14 * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#3f7d4c';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x - 4 * scale + sway, y - 28 * scale, 9 * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#5ba366';
      ctx.fill();
    }

    function drawAvatar(x, y, color, phase, label) {
      const hop = Math.abs(Math.sin(phase)) * 5;
      // shadow
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 8, 3.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(35,31,28,0.18)';
      ctx.fill();
      // body
      ctx.beginPath();
      ctx.roundRect(x - 6, y - 16 - hop, 12, 14, 5);
      ctx.fillStyle = color;
      ctx.fill();
      // head
      ctx.beginPath();
      ctx.arc(x, y - 22 - hop, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe0c4';
      ctx.fill();
      if (label) {
        ctx.font = '600 10px "Noto Sans TC", sans-serif';
        ctx.fillStyle = '#231f1c';
        ctx.textAlign = 'center';
        ctx.fillText(label, x, y - 31 - hop);
      }
    }

    function render(now) {
      const t = now * 0.001;
      const w = stageEl.clientWidth;
      const h = stageEl.clientHeight;
      ctx.clearRect(0, 0, w, h);

      // 海洋波紋
      for (let i = 0; i < 3; i++) {
        const waveR = 135 + i * 32 + Math.sin(t * 1.1 + i) * 6;
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.58, waveR, waveR * 0.42, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(92, 164, 214, ${0.22 - i * 0.05})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      const floatY = Math.sin(t * 1.4) * 5;
      const cx = w * 0.5;
      const cy = h * 0.52 + floatY;
      const rx = Math.min(w * 0.32, 165);
      const ry = rx * 0.48;

      // 島嶼底層岩盤
      ctx.beginPath();
      ctx.moveTo(cx - rx, cy);
      ctx.lineTo(cx, cy + ry);
      ctx.lineTo(cx + rx, cy);
      ctx.lineTo(cx + rx * 0.72, cy + ry * 1.28);
      ctx.lineTo(cx, cy + ry * 1.65);
      ctx.lineTo(cx - rx * 0.72, cy + ry * 1.28);
      ctx.closePath();
      const rockGrad = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy + ry * 1.6);
      rockGrad.addColorStop(0, '#c88c5c');
      rockGrad.addColorStop(1, '#8c5a3c');
      ctx.fillStyle = rockGrad;
      ctx.fill();

      // 草地與沙岸層
      drawIsoDiamond(cx, cy + 4, rx, ry, '#e8c99b');
      drawIsoDiamond(cx, cy - 4, rx * 0.92, ry * 0.9, '#79b874');
      drawIsoDiamond(cx, cy - 8, rx * 0.72, ry * 0.7, '#93cc8b');

      // 中央自動化工作坊小亭
      const px = cx - 8;
      const py = cy - 16;
      ctx.fillStyle = '#fffdf9';
      ctx.fillRect(px - 22, py - 24, 44, 26);
      ctx.strokeStyle = '#d8cec0';
      ctx.strokeRect(px - 22, py - 24, 44, 26);
      // 屋頂
      ctx.beginPath();
      ctx.moveTo(px - 28, py - 24);
      ctx.lineTo(px, py - 46);
      ctx.lineTo(px + 28, py - 24);
      ctx.closePath();
      ctx.fillStyle = '#b93a10';
      ctx.fill();
      // 燈塔小頂光
      const pulse = 0.5 + 0.5 * Math.sin(t * 3);
      ctx.beginPath();
      ctx.arc(px, py - 50, 5 + pulse * 3, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 200, 90, ${0.4 + pulse * 0.4})`;
      ctx.fill();

      // 樹木
      drawTree(cx - rx * 0.52, cy - 6, 0.9, t);
      drawTree(cx + rx * 0.48, cy - 4, 1.0, t + 1);
      drawTree(cx + rx * 0.25, cy - ry * 0.48, 0.8, t + 2);

      // 移動中的學員／Agent 小角色
      const a1x = cx - 42 + Math.cos(t * 0.9) * 26;
      const a1y = cy + 10 + Math.sin(t * 0.9) * 10;
      const a2x = cx + 44 + Math.sin(t * 0.75) * 22;
      const a2y = cy + 6 + Math.cos(t * 0.75) * 9;
      drawAvatar(a1x, a1y, '#b93a10', t * 5, 'Agent');
      drawAvatar(a2x, a2y, '#1f6f54', t * 4.5 + 1.2, 'GAS');

      // 點擊漣漪
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 2.2;
        rp.alpha -= 0.02;
        if (rp.alpha <= 0) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(185, 58, 16, ${rp.alpha})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      requestAnimationFrame(render);
    }

    updateDisplay();
    requestAnimationFrame(render);
  }

  window.initIslandWidget = initIslandWidget;
})();
