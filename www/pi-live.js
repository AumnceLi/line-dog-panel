// 树莓派实时状态卡片  (custom:pi-live)
// 直接轮询 http://127.0.0.1:8090/api/stats ，默认每秒刷新
class PiLive extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._data = null;
    this._err = null;
    this._timer = null;
  }

  setConfig(config) {
    this._cfg = config || {};
    this._compact = !!this._cfg.compact;
    this._interval = Math.max(500, (Number(this._cfg.interval) || 1) * 1000);
    this._height = Number(this._cfg.height) || (this._compact ? 109 : 300);
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._ensureTimer();
  }

  connectedCallback() { this._ensureTimer(); }
  disconnectedCallback() { this._stop(); }

  _ensureTimer() {
    if (this._timer) return;
    this._tick();
    this._timer = setInterval(() => this._tick(), this._interval);
  }

  _stop() {
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
  }

  async _tick() {
    try {
      const r = await fetch('http://127.0.0.1:8090/api/stats?_=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      this._data = await r.json();
      this._err = null;
    } catch (e) {
      this._err = String(e && e.message ? e.message : e);
    }
    this._render();
  }

  getCardSize() { return this._compact ? 2 : 6; }

  _render() {
    const d = this._data;
    const h = this._height;
    const css = `
      :host { display: block; width: 100%; height: 100%; }
      ha-card {
        -webkit-mask-image: radial-gradient(125% 130% at 50% 50%, #000 62%, transparent 100%);
        mask-image: radial-gradient(125% 130% at 50% 50%, #000 62%, transparent 100%);
        
        height: ${h}px; box-sizing: border-box;
        background: rgba(255,253,248,0.20);
        backdrop-filter: blur(18px) saturate(1.2);
        -webkit-backdrop-filter: blur(18px) saturate(1.2);
        border: 3px solid #2B2B2B; border-radius: 30px;
        box-shadow: 8px 8px 0 #FFD66B;
        padding: 8px 12px;
        display: flex; flex-direction: column; justify-content: center;
        font-family: "ZCOOL KuaiLe", "Noto Sans SC", sans-serif;
        color: #2B2B2B; overflow: hidden;
      }
      .big { font-size: 19px; line-height: 1.15; white-space: nowrap; }
      .small { font-size: 13px; color: #4A4A4A; margin-top: 3px; white-space: nowrap; }
      .rows { display: flex; flex-direction: column; justify-content: space-around; height: 100%; }
      .row { display: flex; justify-content: space-between; align-items: baseline; font-size: 17px; }
      .row .k { color: #4A4A4A; }
      .row .v { font-size: 21px; }
      .err { font-size: 13px; color: #B00020; }
      .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%;
             background: #4CAF50; margin-right: 6px; vertical-align: middle; }
      .dot.bad { background: #E53935; }
`;

    if (!d) {
      this.shadowRoot.innerHTML = `<style>${css}</style><ha-card>
        <div class="big">读取中…</div>
        ${this._err ? `<div class="err">${this._err}</div>` : ''}
      </ha-card>`;
      return;
    }

    const cpu = d.cpu && d.cpu.pct != null ? d.cpu.pct : '—';
    const mem = d.mem && d.mem.pct != null ? d.mem.pct : '—';
    const temp = d.temp_c != null ? d.temp_c : '—';
    const gpu = d.gpu_mhz != null ? d.gpu_mhz : '—';
    const disk = d.disk && d.disk.pct != null ? d.disk.pct : '—';
    const load = d.cpu && d.cpu.load != null ? d.cpu.load : '—';
    const usedMb = d.mem && d.mem.used_mb != null ? d.mem.used_mb : '—';
    const totalMb = d.mem && d.mem.total_mb != null ? d.mem.total_mb : '—';
    const ok = !this._err;

    if (this._compact) {
      this.shadowRoot.innerHTML = `<style>${css}</style><ha-card>
        <div class="big"><span class="dot ${ok ? '' : 'bad'}"></span>CPU ${cpu}%</div>
        <div class="small">${Math.round(temp)}°C · 内存 ${Math.round(mem)}%</div>
      </ha-card>`;
      return;
    }

    this.shadowRoot.innerHTML = `<style>${css}</style><ha-card>
      <div class="rows">
        <div class="row"><span class="k">CPU</span><span class="v">${cpu}%</span></div>
        <div class="row"><span class="k">负载</span><span class="v">${load}</span></div>
        <div class="row"><span class="k">内存</span><span class="v">${mem}%</span></div>
        <div class="row"><span class="k">温度</span><span class="v">${temp}°C</span></div>
        <div class="row"><span class="k">GPU</span><span class="v">${gpu} MHz</span></div>
        <div class="row"><span class="k">磁盘</span><span class="v">${disk}%</span></div>
        <div class="row"><span class="k">内存用量</span><span class="v">${usedMb}/${totalMb}M</span></div>
      </div>
      ${this._err ? `<div class="err">${this._err}</div>` : ''}
    </ha-card>`;
  }
}

customElements.define('pi-live', PiLive);
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'pi-live',
  name: '树莓派实时状态',
  description: '每秒刷新 CPU / 内存 / 温度 / GPU',
});
