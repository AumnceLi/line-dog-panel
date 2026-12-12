// 日历事件列表 + 删除  (custom:event-list)
// 数据来自本机 /api/events，删除走 /api/event/delete（改 ICS 并让 HA 重载日历）
class EventList extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._events = null;
    this._err = null;
    this._confirm = null;   // 待确认删除的 uid
    this._timer = null;
    this._msg = '';
  }

  setConfig(config) {
    this._cfg = config || {};
    this._limit = Number(this._cfg.limit) || 9;
    this._height = Number(this._cfg.height) || 464;
    this._render();
  }

  set hass(h) { this._hass = h; this._ensure(); }
  connectedCallback() { this._ensure(); }
  disconnectedCallback() { if (this._timer) clearInterval(this._timer); }

  _ensure() {
    if (this._timer) return;
    this._load();
    this._timer = setInterval(() => this._load(), 20000);
  }

  async _load() {
    try {
      const r = await fetch('http://127.0.0.1:8090/api/events?_=' + Date.now(), { cache: 'no-store' });
      const d = await r.json();
      this._events = (d.events || []);
      this._err = null;
    } catch (e) {
      this._err = String(e.message || e);
    }
    this._render();
  }

  _startDate(ev) {
    const s = ev.start || '';
    const m = s.match(/^(\d{4})(\d{2})(\d{2})/);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  async _remove(uid) {
    try {
      // 用 text/plain 发，属于「简单请求」不会触发 CORS 预检
      const r = await fetch('http://127.0.0.1:8090/api/event/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ uid }),
      });
      const d = await r.json().catch(() => ({}));
      this._msg = d.ok ? '已删除' : ('删除失败: ' + (d.error || ('HTTP ' + r.status)));
    } catch (e) {
      this._msg = '删除失败: ' + (e.message || e);
    }
    this._confirm = null;
    await this._load();
    setTimeout(() => { this._msg = ''; this._render(); }, 3000);
  }

  _render() {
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
        box-shadow: 8px 8px 0 #FFB7C5;
        padding: 8px 12px; overflow: hidden;
        font-family: "ZCOOL KuaiLe", "Noto Sans SC", sans-serif;
        color: #2B2B2B; display: flex; flex-direction: column;
      }
      h3 { font-size: 20px; margin: 0 0 4px 0; font-weight: normal; }
      .rows { flex: 1; overflow: hidden; }
      .row { display: flex; align-items: center; gap: 6px; font-size: 16px;
             padding: 3px 0; border-bottom: 1px dashed rgba(43,43,43,0.12); }
      .row:last-child { border-bottom: none; }
      .date { color: #4A4A4A; width: 86px; flex: none; }
      .sum { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .left { color: #7A7A7A; font-size: 13px; width: 56px; text-align: right; flex: none; }
      .del { flex: none; width: 30px; height: 30px; border-radius: 50%;
             border: 2px solid #2B2B2B; background: #FFFDF8; color: #B00020;
             font-size: 15px; line-height: 1; display: flex; align-items: center;
             justify-content: center; cursor: pointer; }
      .row.confirm .del { background: #FFCDD2; width: auto; border-radius: 14px;
                          padding: 0 8px; font-size: 13px; color: #B00020; }
      .msg { font-size: 13px; color: #2E7D32; height: 18px; }
      .err { font-size: 13px; color: #B00020; }
      .empty { color: #7A7A7A; font-size: 15px; }
`;

    if (!this._events) {
      this.shadowRoot.innerHTML = `<style>${css}</style><ha-card><h3>全部日程</h3>
        <div class="empty">读取中…</div>${this._err ? `<div class="err">${this._err}</div>` : ''}</ha-card>`;
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const all = this._events
      .map((e) => ({ e, d: this._startDate(e) }))
      .filter((x) => x.d && x.d >= today)
      .sort((a, b) => a.d - b.d);

    // 同名事件 10 天内只显示第一天（元旦 3 条 → 1 条）
    const list = [];
    for (const item of all) {
      const last = list[list.length - 1];
      if (last && item.e.summary === last.e.summary &&
          (item.d - last.d) / 86400000 <= 10) continue;
      list.push(item);
      if (list.length >= this._limit) break;
    }

    const rows = list.map(({ e, d }) => {
      const days = Math.round((d - today) / 86400000);
      const label = `${d.getMonth() + 1}月${d.getDate()}日`;
      const when = days === 0 ? '今天' : `${days}天`;
      const confirming = this._confirm === e.uid;
      return `<div class="row ${confirming ? 'confirm' : ''}" data-uid="${e.uid}">
        <span class="date">${label}</span>
        <span class="sum">${e.summary || '(无标题)'}</span>
        <span class="left">${when}</span>
        <span class="del" data-uid="${e.uid}">${confirming ? '确认删除' : '✕'}</span>
      </div>`;
    }).join('');

    this.shadowRoot.innerHTML = `<style>${css}</style><ha-card>
      <h3>全部日程</h3>
      <div class="rows">${rows || '<div class="empty">近期没有安排 🐶</div>'}</div>
      <div class="msg">${this._msg}</div>
      ${this._err ? `<div class="err">${this._err}</div>` : ''}
    </ha-card>`;

    this.shadowRoot.querySelectorAll('.del').forEach((el) => {
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const uid = el.dataset.uid;
        if (this._confirm === uid) {
          this._remove(uid);
        } else {
          this._confirm = uid;
          this._render();
          setTimeout(() => {
            if (this._confirm === uid) { this._confirm = null; this._render(); }
          }, 4000);
        }
      });
    });
  }

  getCardSize() { return 8; }
}

customElements.define('event-list', EventList);
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'event-list',
  name: '日历事件列表（可删除）',
  description: '列出未来事件，点 ✕ 两次删除',
});
