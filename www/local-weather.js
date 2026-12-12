// 本地天气卡（custom:local-weather）
// 数据来自树莓派本机 /api/weather（国内接口 + 缓存），点击进入天气页
class LocalWeather extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._d = null;
    this._timer = null;
  }

  setConfig(config) {
    this._cfg = config || {};
    this._height = Number(this._cfg.height) || 300;
    this._mode = this._cfg.mode || 'full';
    this._render();
  }

  set hass(h) { this._hass = h; }
  connectedCallback() { this._start(); }
  disconnectedCallback() { if (this._timer) clearInterval(this._timer); }

  _start() {
    if (this._timer) return;
    this._load();
    this._timer = setInterval(() => this._load(), 300000);
  }

  async _load() {
    try {
      const r = await fetch('http://127.0.0.1:8090/api/weather?_=' + Date.now(), { cache: 'no-store' });
      this._d = await r.json();
    } catch (e) {
      this._d = this._d || { error: String(e.message || e) };
    }
    this._render();
  }

  _goWeather() {
    if (location.pathname === '/line-dog/weather') return;
    history.pushState(null, '', '/line-dog/weather');
    window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
  }

  _icon(type) {
    const t = String(type || '');
    if (t.includes('雪')) return '❄️';
    if (t.includes('雨')) return '🌧️';
    if (t.includes('雷')) return '⛈️';
    if (t.includes('雾')) return '🌫️';
    if (t.includes('霾')) return '😷';
    if (t.includes('阴')) return '☁️';
    if (t.includes('云')) return '⛅';
    if (t.includes('晴')) return '☀️';
    return '🌤️';
  }

  _css() {
    return `
      :host { display: block; }
      ha-card {
        height: ${this._height}px; box-sizing: border-box; cursor: pointer;
        -webkit-mask-image: radial-gradient(125% 130% at 50% 50%, #000 62%, transparent 100%);
        mask-image: radial-gradient(125% 130% at 50% 50%, #000 62%, transparent 100%);
        background: rgba(255,253,248,0.20);
        backdrop-filter: blur(18px) saturate(1.2);
        -webkit-backdrop-filter: blur(18px) saturate(1.2);
        border: 3px solid rgba(43,43,43,0.30);
        border-radius: 30px; padding: 12px 18px; overflow: hidden;
        font-family: "ZCOOL KuaiLe", "Noto Sans SC", sans-serif; color: #2B2B2B;
        display: flex; flex-direction: column; gap: 6px;
      }
      .head { display: flex; align-items: center; gap: 12px; }
      .ico { font-size: 44px; line-height: 1; }
      .temp { font-size: 52px; line-height: 1; letter-spacing: -1px; }
      .cond { font-size: 26px; margin-left: 2px; }
      .right { margin-left: auto; text-align: right; font-size: 17px; line-height: 1.45; }
      .right .hl { font-size: 19px; }
      .right .meta { font-size: 13.5px; color: #555; }
      .divider { height: 1px; background: rgba(43,43,43,.16); margin: 4px 2px 2px; }
      .days { display: flex; justify-content: space-between; margin-top: 8px; }
      ha-card.tall .days { margin-top: auto; }
      .day { flex: 1; text-align: center; font-size: 14px; line-height: 1.45; }
      .day .wd { color: #4A4A4A; font-size: 14.5px; }
      .day .di { font-size: 24px; line-height: 1.25; }
      .day .hi { font-size: 18px; }
      .day .lo { font-size: 14px; color: #6A6A6A; }
      .day.today .wd { color: #2B2B2B; }
      .day.today .hi { color: #B06000; }
      ha-card.tall .day .di { font-size: 44px; line-height: 1.3; }
      ha-card.tall .day .hi { font-size: 28px; }
      ha-card.tall .day .lo { font-size: 21px; }
      ha-card.tall .day .wd { font-size: 19px; }
      ha-card.tall .day { line-height: 1.6; }
      ha-card.tall .grid { margin-top: 14px; gap: 16px 14px; }
      .grid { margin-top: 8px; gap: 6px 12px; }
      .grid .v { font-size: 19px; }
      ha-card.tall .grid .v { font-size: 23px; }
      .inforow { font-size: 16px; color: #4A4A4A; margin-top: 6px; }
      .tip { font-size: 19px; color: #3A3A3A; margin-top: 8px; }
      .grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px 14px;
              margin-top: 10px; font-size: 15px; color: #4A4A4A; }
      .grid .k { font-size: 13px; color: #6A6A6A; }
      .grid .v { font-size: 20px; color: #2B2B2B; }
      .extra { display: flex; gap: 18px; font-size: 14px; color: #4A4A4A; padding: 2px 0; flex-wrap: wrap; }
      .stale { font-size: 12px; color: #B00020; }
      .drow { display: flex; align-items: center; gap: 12px; font-size: 19px;
              padding: 10px 2px; border-bottom: 1px dashed rgba(43,43,43,.16); }
      .drow:last-of-type { border-bottom: none; }
      .drow .ddate { width: 130px; color: #4A4A4A; font-size: 17px; }
      .drow .dico { font-size: 24px; }
      .drow .dtype { flex: 1; }
      .drow .dtemp { font-size: 18px; }
      .hint { font-size: 13px; color: #5A5A5A; margin-top: 4px; }
    `;
  }

  _render() {
    const d = this._d;
    const css = this._css();

    if (!d || d.error) {
      this.shadowRoot.innerHTML = `<style>${css}</style><ha-card>
        <div class="head"><span class="ico">🌤️</span><span class="temp">--</span>
        <span class="cond">读取中</span></div></ha-card>`;
      this._bind();
      return;
    }

    if (this._mode === 'days') {
      const rows = (d.days || []).slice(0, 7).map((x) => {
        const wd = (x.week || '').replace('星期', '周');
        const md = (x.date || '').slice(5).replace('-', '/');
        return `<div class="drow">
          <span class="ddate">${md} ${wd}</span>
          <span class="dico">${this._icon(x.type)}</span>
          <span class="dtype">${x.type || ''}</span>
          <span class="dtemp">${Math.round(x.high)}° / ${Math.round(x.low)}°</span>
        </div>`;
      }).join('');
      this.shadowRoot.innerHTML = `<style>${css}</style><ha-card>
        <div class="head" style="margin-bottom:2px">
          <span class="ico" style="font-size:30px">${this._icon(d.type)}</span>
          <span style="font-size:22px">未来几天 · ${d.city || ''}</span>
        </div>
        ${rows}
        <div class="hint">${d.stale ? '缓存数据 · ' : ''}更新于 ${d.updated || '--'}</div>
      </ha-card>`;
      this._bind();
      return;
    }

    const today = (d.days && d.days[0]) || {};
    const days = (d.days || []).slice(0, 5).map((x, i) => {
      const wd = (x.week || '').replace('星期', '周');
      return `<div class="day${i === 0 ? ' today' : ''}">
        <div class="wd">${i === 0 ? '今天' : wd}</div>
        <div class="di">${this._icon(x.type)}</div>
        <div class="hi">${x.high != null ? Math.round(x.high) + '°' : '--'}</div>
        <div class="lo">${x.low != null ? Math.round(x.low) + '°' : '--'}</div>
      </div>`;
    }).join('');

    const aqiTxt = d.aqi != null ? `空气${d.quality || ''} ${Math.round(d.aqi)}` : '';
    const tall = this._height >= 300;
    const wide = this._height >= 230;
    const cell = (k, v) => `<div><div class="k">${k}</div><div class="v">${v}</div></div>`;
    let extra = '';
    if (tall) {
      extra = `<div class="grid">
        ${cell('湿度', d.humidity || '--')}
        ${cell('风力', d.windlevel || '--')}
        ${cell('风向', d.wind || '--')}
        ${cell('日出', today.sunrise || '--')}
        ${cell('日落', today.sunset || '--')}
        ${cell('空气', aqiTxt ? (d.quality || '') + ' ' + Math.round(d.aqi) : '--')}
      </div>`;
    } else if (wide) {
      extra = `<div class="inforow">湿度 ${d.humidity || '--'}　${d.wind || ''}${d.windlevel || ''}　空气 ${d.quality || ''}${d.aqi != null ? Math.round(d.aqi) : ''}</div>`;
    }

    this.shadowRoot.innerHTML = `<style>${css}</style><ha-card class="${tall ? 'tall' : ''}">
      <div class="head">
        <span class="ico">${this._icon(d.type)}</span>
        <span class="temp">${d.temp != null ? Math.round(d.temp) + '°' : '--'}</span>
        <span class="cond">${d.type || ''}</span>
        <span class="right">
          <div class="hl">${today.high != null ? Math.round(today.high) + '° / ' + Math.round(today.low) + '°' : '--'}</div>
          <div class="meta">${d.city || ''}${aqiTxt ? ' · ' + aqiTxt : ''}</div>
          ${d.stale ? '<div class="stale">缓存数据</div>' : ''}
        </span>
      </div>
      ${extra}
      ${tall && d.tip ? `<div class="tip">🐶 ${d.tip}</div>` : ''}
      <div class="divider"></div>
      <div class="days">${days}</div>
    </ha-card>`;
    this._bind();
  }

  _bind() {
    const card = this.shadowRoot.querySelector('ha-card');
    if (card && !card.__bound) {
      card.__bound = true;
      card.addEventListener('click', () => this._goWeather());
    }
  }

  getCardSize() { return 5; }
}

customElements.define('local-weather', LocalWeather);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'local-weather', name: '本地天气', description: '国内数据源，点击进入天气页' });
