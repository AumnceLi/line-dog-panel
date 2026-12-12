// 番茄钟卡（custom:pomodoro）
// 大倒计时 + 圆环进度 + 开始/暂停/重置/跳过，状态存在 localStorage，切页/重启都不丢
class Pomodoro extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._timer = null;
    this._beepCtx = null;
  }

  setConfig(config) {
    this._cfg = config || {};
    this._focus = Number(this._cfg.focus) || 25;
    this._short = Number(this._cfg.short) || 5;
    this._long = Number(this._cfg.long) || 15;
    this._height = Number(this._cfg.height) || 552;
    this._load();
    this._render();
    this._startTick();
  }

  set hass(h) { this._hass = h; }
  connectedCallback() {
    // 卡片被 HA 重新挂载时（切视图/切页）要重新起定时器
    this._startTick();
    this._tick();
  }

  disconnectedCallback() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  }

  // ── 状态 ──────────────────────────────────────────
  _today() {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  _defaults() {
    return { phase: 'focus', left: this._focus * 60, running: false, endAt: 0, done: 0, date: this._today() };
  }

  _load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem('pomo') || 'null'); } catch (e) { s = null; }
    if (!s || typeof s.left !== 'number') s = this._defaults();
    if (s.date !== this._today()) { s.done = 0; s.date = this._today(); }
    // 关掉面板期间到点了，按完成处理
    if (s.running && s.endAt && Date.now() >= s.endAt) {
      s.running = false;
      s.left = 0;
    }
    this._s = s;
  }

  _save() {
    this._s.date = this._today();
    try { localStorage.setItem('pomo', JSON.stringify(this._s)); } catch (e) { /* ignore */ }
  }

  _phaseInfo(phase) {
    if (phase === 'short') return { name: '短休息', secs: this._short * 60, color: '#4C9A63' };
    if (phase === 'long') return { name: '长休息', secs: this._long * 60, color: '#3A7CA5' };
    return { name: '专注', secs: this._focus * 60, color: '#C0392B' };
  }

  _switch(phase, autoStart) {
    const info = this._phaseInfo(phase);
    this._s.phase = phase;
    this._s.left = info.secs;
    this._s.running = !!autoStart;
    this._s.endAt = autoStart ? Date.now() + info.secs * 1000 : 0;
    this._save();
    this._render();
  }

  _toggle() {
    if (this._s.running) {
      this._s.left = Math.max(0, Math.round((this._s.endAt - Date.now()) / 1000));
      this._s.running = false;
      this._s.endAt = 0;
    } else {
      if (this._s.left <= 0) this._s.left = this._phaseInfo(this._s.phase).secs;
      this._s.running = true;
      this._s.endAt = Date.now() + this._s.left * 1000;
      this._beep(660, 0.08);
    }
    this._save();
    this._render();
  }

  _reset() {
    this._s.left = this._phaseInfo(this._s.phase).secs;
    this._s.running = false;
    this._s.endAt = 0;
    this._save();
    this._render();
  }

  _skip() {
    this._finish(true);
  }

  _beep(freq, dur) {
    try {
      this._beepCtx = this._beepCtx || new (window.AudioContext || window.webkitAudioContext)();
      const c = this._beepCtx;
      if (c.state === 'suspended') c.resume();
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.value = freq;
      o.type = 'sine';
      g.gain.setValueAtTime(0.001, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.25, c.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + (dur || 0.4));
      o.connect(g).connect(c.destination);
      o.start();
      o.stop(c.currentTime + (dur || 0.4));
    } catch (e) { /* ignore */ }
  }

  _finish(skipped) {
    const wasFocus = this._s.phase === 'focus';
    if (wasFocus && !skipped) this._s.done += 1;
    if (wasFocus && skipped) this._s.done += 1;
    // 每 4 个番茄一次长休息
    let next = 'focus';
    if (wasFocus) next = (this._s.done % 4 === 0 && this._s.done > 0) ? 'long' : 'short';
    this._beep(880, 0.25);
    setTimeout(() => this._beep(1046, 0.3), 280);
    this._switch(next, false);
  }

  _tick() {
    if (!this._s.running) return;
    const left = Math.round((this._s.endAt - Date.now()) / 1000);
    if (left <= 0) {
      this._s.left = 0;
      this._s.running = false;
      this._save();
      this._finish(false);
      return;
    }
    this._s.left = left;
    this._paint();
  }

  _startTick() {
    if (this._timer) return;
    this._timer = setInterval(() => this._tick(), 500);
  }

  // ── 渲染 ─────────────────────────────────────────
  _fmt(secs) {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  _render() {
    const info = this._phaseInfo(this._s.phase);
    const css = `
      :host { display: block; }
      ha-card {
        height: ${this._height}px; box-sizing: border-box;
        -webkit-mask-image: radial-gradient(125% 130% at 50% 50%, #000 62%, transparent 100%);
        mask-image: radial-gradient(125% 130% at 50% 50%, #000 62%, transparent 100%);
        background: rgba(255,253,248,0.20);
        backdrop-filter: blur(18px) saturate(1.2);
        -webkit-backdrop-filter: blur(18px) saturate(1.2);
        border: 3px solid rgba(43,43,43,0.30);
        border-radius: 30px; padding: 14px 22px; overflow: hidden;
        font-family: "ZCOOL KuaiLe", "Noto Sans SC", sans-serif; color: #2B2B2B;
        display: flex; flex-direction: column; align-items: center;
      }
      .head { width: 100%; display: flex; align-items: center; gap: 10px; }
      .head .t { font-size: 24px; }
      .head .cnt { margin-left: auto; font-size: 17px; color: #4A4A4A; }
      .dial { position: relative; flex: 1; display: flex; align-items: center;
              justify-content: center; margin: 0; }
      .num { position: absolute; inset: 0; display: flex; flex-direction: column;
             align-items: center; justify-content: center; }
      .time { font-size: 78px; line-height: 1; letter-spacing: -2px; }
      .phase { font-size: 20px; color: #5A5A5A; margin-top: 2px; }
      .btns { display: flex; gap: 12px; margin-top: auto; width: 100%; }
      button {
        flex: 1; border: none; border-radius: 22px; padding: 20px 0;
        font-family: inherit; font-size: 25px; cursor: pointer;
        background: rgba(43,43,43,.10); color: #2B2B2B;
      }
      button.main { background: ${info.color}; color: #FFF; font-size: 28px; }
      button:active { transform: scale(.97); }
      .chips { display: flex; gap: 8px; width: 100%; margin-top: 10px; }
      .chip { flex: 1; text-align: center; font-size: 17px; padding: 10px 0; border-radius: 16px;
              background: rgba(43,43,43,.07); color: #4A4A4A; cursor: pointer; }
      .chip.on { background: ${info.color}; color: #FFF; }
    `;

    const total = info.secs || 1;
    const left = Math.max(0, this._s.left);
    const pct = Math.max(0, Math.min(1, 1 - left / total));
    const R = 104;
    const C = 2 * Math.PI * R;
    const dash = C * pct;

    this.shadowRoot.innerHTML = `<style>${css}</style><ha-card>
      <div class="head">
        <span class="t">🍅 番茄钟</span>
        <span class="cnt">今日完成 ${this._s.done}</span>
      </div>
      <div class="dial">
        <svg width="240" height="240" viewBox="0 0 240 240">
          <circle cx="120" cy="120" r="${R}" fill="none"
                  stroke="rgba(43,43,43,.10)" stroke-width="15"/>
          <circle cx="120" cy="120" r="${R}" fill="none"
                  stroke="${info.color}" stroke-width="15" stroke-linecap="round"
                  stroke-dasharray="${dash} ${C}" transform="rotate(-90 120 120)"/>
        </svg>
        <div class="num">
          <div class="time">${this._fmt(left)}</div>
          <div class="phase">${info.name}${this._s.running ? '中' : '（已暂停）'}</div>
        </div>
      </div>
      <div class="btns">
        <button class="main" id="go">${this._s.running ? '暂停' : '开始'}</button>
        <button id="rst">重置</button>
        <button id="skip">跳过</button>
      </div>
      <div class="chips">
        <div class="chip ${this._s.phase === 'focus' ? 'on' : ''}" data-p="focus">专注 ${this._focus}′</div>
        <div class="chip ${this._s.phase === 'short' ? 'on' : ''}" data-p="short">短休 ${this._short}′</div>
        <div class="chip ${this._s.phase === 'long' ? 'on' : ''}" data-p="long">长休 ${this._long}′</div>
      </div>
    </ha-card>`;

    this.shadowRoot.getElementById('go').addEventListener('click', () => this._toggle());
    this.shadowRoot.getElementById('rst').addEventListener('click', () => this._reset());
    this.shadowRoot.getElementById('skip').addEventListener('click', () => this._skip());
    this.shadowRoot.querySelectorAll('.chip').forEach((el) => {
      el.addEventListener('click', () => this._switch(el.dataset.p, false));
    });
  }

  // 每秒只更新时间文字，避免整卡重绘导致点击丢失
  _paint() {
    const t = this.shadowRoot.querySelector('.time');
    if (!t) { this._render(); return; }
    const info = this._phaseInfo(this._s.phase);
    t.textContent = this._fmt(Math.max(0, this._s.left));
    const ph = this.shadowRoot.querySelector('.phase');
    if (ph) ph.textContent = info.name + (this._s.running ? '中' : '（已暂停）');
    const ring = this.shadowRoot.querySelectorAll('circle')[1];
    if (ring) {
      const pct = Math.max(0, Math.min(1, 1 - this._s.left / (info.secs || 1)));
      const C = 2 * Math.PI * 104;
      ring.setAttribute('stroke-dasharray', `${C * pct} ${C}`);
    }
  }

  getCardSize() { return 8; }
}

customElements.define('pomodoro-card', Pomodoro);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'pomodoro-card', name: '番茄钟', description: '专注 25 分钟 + 休息，状态可保存' });
