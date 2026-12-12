// 日出日落弧线卡  (custom:sun-arc)  —— 替代 horizon-card
class SunArc extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  setConfig(config) {
    this._cfg = config || {};
    this._height = Number(this._cfg.height) || 464;
    this._render();
  }

  set hass(h) {
    this._hass = h;
    this._render();
  }

  connectedCallback() { this._render(); }

  _data() {
    const s = this._hass && this._hass.states['sun.sun'];
    if (!s) return null;
    const a = s.attributes || {};
    const rise = a.next_rising ? new Date(a.next_rising) : null;
    const set = a.next_setting ? new Date(a.next_setting) : null;
    const above = s.state === 'above_horizon';
    const now = new Date();
    if (!rise || !set) return null;
    // 统一成一个「日出→日落」窗口：set 一定在 rise 之后，
    // now 若早于 rise 则顺延一天，保证进度和时长都是正的。
    let r = rise.getTime();
    let st = set.getTime();
    if (st <= r) st += 86400000;
    let t = now.getTime();
    if (t < r) t += 86400000;
    const span = st - r;
    const p = span > 0 ? Math.min(1, Math.max(0, (t - r) / span)) : 0;
    return { r, st, p, above, elevation: a.elevation, daylight: span / 3600000 };
  }

  _fmt(ts) {
    const d = new Date(ts);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  _render() {
    const d = this._data();
    const h = this._height;
    const css = `
      :host { display: block; }
      ha-card {
        height: ${h}px; box-sizing: border-box;
        background: rgba(255,253,248,0.22);
        backdrop-filter: blur(10px) saturate(1.15);
        -webkit-backdrop-filter: blur(10px) saturate(1.15);
        border: 3px solid #2B2B2B; border-radius: 30px;
        box-shadow: 8px 8px 0 #FFD66B;
        padding: 10px 16px; overflow: hidden;
        font-family: "ZCOOL KuaiLe", "Noto Sans SC", sans-serif;
        color: #2B2B2B; display: flex; flex-direction: column;
      }
      h3 { font-size: 20px; margin: 0 0 2px 0; font-weight: normal; }
      svg { width: 100%; flex: 1; min-height: 0; }
      .labels { display: flex; justify-content: space-between; font-size: 17px; padding: 0 4px; }
      .mid { text-align: center; font-size: 17px; color: #4A4A4A; margin-top: 2px; }
    `;

    if (!d) {
      this.shadowRoot.innerHTML = `<style>${css}</style><ha-card><h3>🌞 日出日落</h3>
        <div class="mid">读取中…</div></ha-card>`;
      return;
    }

    // 半圆：圆心 (150,140) 半径 128
    const cx = 150, cy = 140, r = 118;
    const ang = Math.PI * (1 - d.p);
    const px = cx + r * Math.cos(ang);
    const py = cy - r * Math.sin(ang);
    const sunColor = d.above ? '#FFB300' : '#8E9AAF';
    const dash = d.above ? '' : 'stroke-dasharray="6 8"';

    this.shadowRoot.innerHTML = `<style>${css}</style><ha-card>
      <h3>🌞 日出日落</h3>
      <svg viewBox="0 0 300 160" preserveAspectRatio="xMidYMid meet">
        <path d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}"
              fill="none" stroke="#2B2B2B" stroke-width="3" ${dash}/>
        <line x1="${cx - r - 6}" y1="${cy}" x2="${cx + r + 6}" y2="${cy}"
              stroke="#2B2B2B" stroke-width="3" stroke-linecap="round"/>
        <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="11"
                fill="${sunColor}" stroke="#2B2B2B" stroke-width="3"/>
        <text x="${cx - r}" y="${cy + 20}" text-anchor="middle" font-size="13" fill="#4A4A4A"
              font-family="ZCOOL KuaiLe, sans-serif">${this._fmt(d.r)}</text>
        <text x="${cx + r}" y="${cy + 20}" text-anchor="middle" font-size="13" fill="#4A4A4A"
              font-family="ZCOOL KuaiLe, sans-serif">${this._fmt(d.st)}</text>
      </svg>
      <div class="labels">
        <span>🌅 ${this._fmt(d.r)}</span>
        <span>🌇 ${this._fmt(d.st)}</span>
      </div>
      <div class="mid">白昼 ${d.daylight.toFixed(1)} 小时 · 当前 ${d.above ? '在地平线上' : '已落下'}
        ${d.elevation != null ? ' · 高度 ' + Number(d.elevation).toFixed(1) + '°' : ''}</div>
    </ha-card>`;
  }

  getCardSize() { return 6; }
}

customElements.define('sun-arc', SunArc);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'sun-arc', name: '日出日落弧线', description: '太阳位置的半圆弧' });
