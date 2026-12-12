// 翻牌倒计时  (custom:flip-countdown)  v2
// - DOM 只建一次，每秒只改文本节点（不重写 innerHTML）
// - 只有「天 / 时 / 分」变化时才翻页，秒直接跳
// - 启动前先清掉旧定时器，避免多个实例叠着跑
class FlipCountdown extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._prev = null;
    this._timer = null;
    this._built = false;
  }

  setConfig(config) {
    this._cfg = config || {};
    this._height = Number(this._cfg.height) || 228;
    this._title = this._cfg.title || '倒计时';
    this._target = this._cfg.date ? new Date(this._cfg.date + 'T00:00:00') : null;
    this._built = false;
    this._render_shell();
    this._start();
  }

  set hass(h) {
    this._hass = h;
    if (!this._target) this._render_shell();
  }

  connectedCallback() { this._start(); }

  disconnectedCallback() { this._stop(); }

  _start() {
    this._stop();
    this._tick();
    this._timer = setInterval(() => this._tick(), 1000);
  }

  _stop() {
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
  }

  _remain() {
    let target = this._target;
    let label = this._title;
    if (!target) {
      const st = this._hass && this._hass.states['sensor.calendar_events'];
      const evs = (st && st.attributes && st.attributes.events) || [];
      const now = Date.now();
      const next = evs.map((e) => ({ e, t: new Date(e.start).getTime() }))
        .filter((x) => x.t > now)
        .sort((a, b) => a.t - b.t)[0];
      if (!next) return null;
      target = new Date(next.t);
      label = next.e.summary;
    }
    const total = Math.max(0, target.getTime() - Date.now());
    return {
      label,
      d: Math.floor(total / 86400000),
      h: Math.floor((total % 86400000) / 3600000),
      m: Math.floor((total % 3600000) / 60000),
      s: Math.floor((total % 60000) / 1000),
    };
  }

  _render_shell() {
    const h = this._height;
    const css = `
      :host { display: block; }
      ha-card {
        height: ${h}px; box-sizing: border-box;
        background: rgba(255,253,248,0.22);
        backdrop-filter: blur(10px) saturate(1.15);
        -webkit-backdrop-filter: blur(10px) saturate(1.15);
        border: 3px solid #2B2B2B; border-radius: 30px;
        box-shadow: 8px 8px 0 #A8D8EA;
        padding: 8px 14px; overflow: hidden;
        font-family: "ZCOOL KuaiLe", "Noto Sans SC", sans-serif;
        color: #2B2B2B; display: flex; flex-direction: column;
      }
      h3 { font-size: 19px; margin: 0 0 4px 0; font-weight: normal; }
      .row { flex: 1; display: flex; align-items: center; justify-content: space-around; }
      .cell { text-align: center; }
      .num {
        display: inline-block; min-width: 58px; padding: 6px 4px;
        font-size: 34px; line-height: 1; border-radius: 12px;
        background: rgba(43,43,43,0.06);
        border: 2px solid rgba(43,43,43,0.25);
        transform-origin: 50% 50%;
        backface-visibility: hidden;
      }
      .num.flip { animation: fc-flip .34s ease-in-out; }
      @keyframes fc-flip {
        0%   { transform: rotateX(0deg); }
        50%  { transform: rotateX(-90deg); }
        100% { transform: rotateX(0deg); }
      }
      .unit { font-size: 13px; color: #5A5A5A; margin-top: 2px; }
      .empty { flex: 1; display: flex; align-items: center; justify-content: center;
               font-size: 16px; color: #5A5A5A; }
    `;

    this.shadowRoot.innerHTML = `<style>${css}</style><ha-card>
      <h3 id="title">⏳ ${this._title}</h3>
      <div class="row">
        <div class="cell"><span class="num" data-k="d">--</span><div class="unit">天</div></div>
        <div class="cell"><span class="num" data-k="h">--</span><div class="unit">时</div></div>
        <div class="cell"><span class="num" data-k="m">--</span><div class="unit">分</div></div>
        <div class="cell"><span class="num" data-k="s">--</span><div class="unit">秒</div></div>
      </div>
    </ha-card>`;
    this._built = true;
    this._prev = null;
  }

  _flash(el) {
    el.classList.remove('flip');
    void el.offsetWidth;          // 强制重排，让动画能重播
    el.classList.add('flip');
  }

  _tick() {
    if (!this.isConnected) { this._stop(); return; }
    if (!this.shadowRoot) return;
    if (!this._built) { this._render_shell(); return; }

    const r = this._remain();
    const numEls = this.shadowRoot.querySelectorAll('.num');
    if (!numEls.length) { this._built = false; return; }

    if (!r) {
      numEls.forEach((el) => { el.textContent = '--'; });
      return;
    }

    const t = this.shadowRoot.getElementById('title');
    if (t) t.textContent = '⏳ ' + (r.label || this._title);

    const pad = (n) => (n < 10 ? '0' + n : String(n));
    const vals = { d: String(r.d), h: pad(r.h), m: pad(r.m), s: pad(r.s) };
    const prev = this._prev;

    numEls.forEach((el) => {
      const k = el.dataset.k;
      const v = vals[k];
      if (el.textContent !== v) {
        el.textContent = v;
        // 秒不翻页，避免整块一直在动；天/时/分变化时才翻
        if (k !== 's' && prev && prev[k] !== undefined && prev[k] !== v) {
          this._flash(el);
        }
      }
    });

    this._prev = vals;
  }

  getCardSize() { return 4; }
}

customElements.define('flip-countdown', FlipCountdown);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'flip-countdown', name: '翻牌倒计时', description: '天/时/分翻页，秒直接跳' });
