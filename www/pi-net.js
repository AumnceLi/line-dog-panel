// 树莓派网络控制面板  (custom:pi-net)  —— 直接在 HA 页面里操作，不跳转
class PiNet extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._st = null;
    this._msg = '';
    this._confirm = null;
    this._timer = null;
  }

  setConfig(config) {
    this._cfg = config || {};
    this._height = Number(this._cfg.height) || 464;
    this._render();
  }

  set hass(h) { this._hass = h; this._ensure(); }
  connectedCallback() { this._ensure(); }
  disconnectedCallback() { if (this._timer) clearInterval(this._timer); }

  _ensure() {
    if (this._timer) return;
    this._load();
    this._timer = setInterval(() => this._load(), 5000);
  }

  async _load() {
    try {
      const r = await fetch('http://127.0.0.1:8090/api/status?_=' + Date.now(), { cache: 'no-store' });
      this._st = await r.json();
    } catch (e) {
      this._st = { error: String(e.message || e) };
    }
    this._render();
  }

  async _act(cmd, label) {
    if (this._confirm !== cmd) {
      this._confirm = cmd;
      this._render();
      setTimeout(() => { if (this._confirm === cmd) { this._confirm = null; this._render(); } }, 4000);
      return;
    }
    this._confirm = null;
    this._msg = label + ' 执行中…';
    this._render();
    try {
      const r = await fetch('http://127.0.0.1:8090/api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ cmd }),
      });
      const d = await r.json().catch(() => ({}));
      this._msg = label + (d.rc === 0 ? ' ✅ 完成' : (' ❌ ' + (d.output || ('HTTP ' + r.status))));
    } catch (e) {
      this._msg = label + ' ❌ ' + (e.message || e);
    }
    await this._load();
    setTimeout(() => { this._msg = ''; this._render(); }, 4000);
  }

  _render() {
    const st = this._st || {};
    const err = st.error;
    const css = `
      :host { display: block; }
      ha-card {
        -webkit-mask-image: radial-gradient(125% 130% at 50% 50%, #000 62%, transparent 100%);
        mask-image: radial-gradient(125% 130% at 50% 50%, #000 62%, transparent 100%);
        
        height: ${this._height}px; box-sizing: border-box;
        background: rgba(255,253,248,0.20);
        backdrop-filter: blur(18px) saturate(1.2);
        -webkit-backdrop-filter: blur(18px) saturate(1.2);
        border: 3px solid #2B2B2B; border-radius: 30px;
        box-shadow: 8px 8px 0 #A8D8EA;
        padding: 10px 16px; overflow: hidden;
        font-family: "ZCOOL KuaiLe", "Noto Sans SC", sans-serif;
        color: #2B2B2B; display: flex; flex-direction: column;
      }
      h3 { font-size: 20px; margin: 0 0 6px 0; font-weight: normal; }
      .rows { flex: none; }
      .row { display: flex; justify-content: space-between; font-size: 16px; padding: 2px 0; }
      .row .k { color: #5A5A5A; }
      .row .v { text-align: right; max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: auto; padding-top: 8px; }
      button {
        font-family: inherit; font-size: 15px; padding: 8px 12px; border-radius: 16px;
        border: 2.5px solid #2B2B2B; background: #FFFDF8; color: #2B2B2B; cursor: pointer;
      }
      button.warn { color: #B00020; }
      button.armed { background: #FFCDD2; }
      .msg { font-size: 13px; color: #2E7D32; height: 18px; padding-top: 4px; }
      .err { font-size: 13px; color: #B00020; }
`;

    if (err) {
      this.shadowRoot.innerHTML = `<style>${css}</style><ha-card><h3>🌐 树莓派网络</h3>
        <div class="err">读取失败：${err}</div></ha-card>`;
      return;
    }

    const ips = (st.ips || []).map((i) => i.addr).join(' / ') || '—';
    const wifi = st.wifi_on ? (st.ssid || '未连接') : '已关闭';
    const btns = [
      ['reconnect', '重连 WiFi', false],
      ['wifi-on', '开 WiFi', false],
      ['wifi-off', '关 WiFi', true],
      ['net-restart', '重启网络', true],
      ['reboot', '重启树莓派', true],
    ];
    const btnHtml = btns.map(([cmd, label, warn]) => {
      const armed = this._confirm === cmd;
      const cls = [warn ? 'warn' : '', armed ? 'armed' : ''].filter(Boolean).join(' ');
      return `<button class="${cls}" data-cmd="${cmd}" data-label="${label}">${armed ? '确认' + label + '？' : label}</button>`;
    }).join('');

    this.shadowRoot.innerHTML = `<style>${css}</style><ha-card>
      <h3>🌐 树莓派网络</h3>
      <div class="rows">
        <div class="row"><span class="k">主机名</span><span class="v">${st.host || '—'}</span></div>
        <div class="row"><span class="k">IP</span><span class="v">${ips}</span></div>
        <div class="row"><span class="k">WiFi</span><span class="v">${wifi}</span></div>
        <div class="row"><span class="k">温度 / 运行</span><span class="v">${st.temp || '—'} · ${st.uptime || '—'}</span></div>
      </div>
      <div class="btns">${btnHtml}</div>
      <div class="msg">${this._msg}</div>
    </ha-card>`;

    this.shadowRoot.querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => this._act(b.dataset.cmd, b.dataset.label));
    });
  }

  getCardSize() { return 8; }
}

customElements.define('pi-net', PiNet);
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'pi-net',
  name: '树莓派网络控制',
  description: 'WiFi 开关 / 重启网络 / 重启树莓派',
});
