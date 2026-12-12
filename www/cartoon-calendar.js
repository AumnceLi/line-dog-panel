// 线条小狗 · 卡通月历卡片  (custom:cartoon-calendar)
// 不依赖第三方库：直接读 HA 的 /api/calendars 接口渲染月视图。
class CartoonCalendar extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    const now = new Date();
    this._cursor = new Date(now.getFullYear(), now.getMonth(), 1);
    this._events = null;
    this._key = '';
    this._loading = false;
    this._built = false;
  }

  setConfig(config) {
    this._config = config || {};
    this._entity = this._config.entity || 'calendar.personal';
    this.style.height = (this._config.height || 561) + 'px';
    this.style.minHeight = '0px';
    const now = new Date();
    this._cursor = new Date(now.getFullYear(), now.getMonth(), 1);
    this._events = null;
    this._key = '';
    if (this._built) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) {
      this._built = true;
      this._render();
    }
    this._load();
  }

  getCardSize() { return 8; }

  _ymd(d) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}
`;
  }

  _gridStart() {
    const first = new Date(this._cursor.getFullYear(), this._cursor.getMonth(), 1);
    const shift = (first.getDay() + 6) % 7;
    return new Date(first.getFullYear(), first.getMonth(), first.getDate() - shift);
  }

  async _load() {
    if (!this._hass || !this._entity) return;
    const start = this._gridStart();
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 42);
    const key = `${this._entity}|${this._ymd(start)}`;
    const nowTs = Date.now();
    const stale = nowTs - (this._fetchedAt || 0) > 300000;
    // 有数据就缓存：同一个月、且拿到过事件、且不超过 5 分钟，就不重复请求
    if (this._loading) return;
    if (key === this._key && !stale && this._events && this._events.length) return;
    // 没拿到事件时允许重试，但 20 秒内不重复打接口
    if (key === this._key && !stale && nowTs - (this._lastTry || 0) < 20000) return;
    this._loading = true;
    this._key = key;
    this._lastTry = nowTs;
    try {
      const qs = `calendars/${this._entity}?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`;
      const res = await this._hass.callApi('GET', qs);
      this._events = Array.isArray(res) ? res : [];
      this._byDay = {};
      this._fetchedAt = nowTs;
      this._error = null;
      for (const ev of this._events) {
        const s = ev.start && (ev.start.dateTime || ev.start.date);
        const e = ev.end && (ev.end.dateTime || ev.end.date);
        if (!s) continue;
        const sd = new Date(s);
        const ed = e ? new Date(e) : new Date(sd.getTime() + 86400000);
        const cur = new Date(sd.getFullYear(), sd.getMonth(), sd.getDate());
        const stop = new Date(ed.getFullYear(), ed.getMonth(), ed.getDate());
        if (ev.start.date && ed > sd) stop.setDate(stop.getDate() - 1);
        let guard = 0;
        while (cur <= stop && guard++ < 60) {
          const k = this._ymd(cur);
          (this._byDay[k] = this._byDay[k] || []).push(ev.summary || '');
          cur.setDate(cur.getDate() + 1);
        }
      }
    } catch (err) {
      this._events = [];
      this._byDay = {};
      this._fetchedAt = 0;
      this._error = String((err && (err.message || err.error)) || err);
      console.warn('[cartoon-calendar] 取日历事件失败:', err);
    }
    this._loading = false;
    this._render();
  }

  _render() {
    if (!this.shadowRoot) return;
    const cur = this._cursor;
    const start = this._gridStart();
    const today = new Date();
    const todayKey = this._ymd(today);
    const byDay = this._byDay || {};
    const COLORS = ['#FFD66B', '#A8D8EA', '#FFB7C5', '#9BD38F', '#C9A7E8'];
    const colorFor = (name) => {
      let h = 0;
      for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 997;
      return COLORS[h % COLORS.length];
    };

    let cells = '';
    for (let i = 0; i < 42; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const k = this._ymd(d);
      const other = d.getMonth() !== cur.getMonth();
      const isToday = k === todayKey;
      const evs = byDay[k] || [];
      const wd = (d.getDay() + 6) % 7;
      const chips = evs.slice(0, 2).map((s) => {
        const txt = String(s || '').slice(0, 4);
        return `<span class="ev" style="background:${colorFor(String(s || ''))}">${txt}</span>`;
      }).join('');
      cells += `<div class="cell${other ? ' other' : ''}${isToday ? ' today' : ''}${wd > 4 ? ' weekend' : ''}">
        <span class="num">${d.getDate()}</span>
        <span class="evs">${chips}</span>
      </div>`;
    }

    const wd = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
      .map((w, i) => `<div class="wd${i > 4 ? ' we' : ''}">${w}</div>`).join('');

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block; height: 100%; box-sizing: border-box;
          -webkit-mask-image: radial-gradient(125% 130% at 50% 50%, #000 62%, transparent 100%);
          mask-image: radial-gradient(125% 130% at 50% 50%, #000 62%, transparent 100%);
          background: rgba(255,253,248,.18);
          backdrop-filter: blur(18px) saturate(1.2);
          -webkit-backdrop-filter: blur(18px) saturate(1.2);
          border: 3px solid #2B2B2B;
          border-radius: 30px;
          box-shadow: 8px 8px 0 #A8D8EA;
          padding: 12px 14px 14px;
        }
        .wrap { height: 100%; display: flex; flex-direction: column; gap: 4px;
                font-family: "ZCOOL KuaiLe", "Noto Sans SC", system-ui, sans-serif; }
        .head { display: flex; align-items: center; justify-content: space-between; padding: 0 2px 2px; }
        .title { font-size: 21px; color: #2B2B2B; display: flex; align-items: center; gap: 7px; }
        .nav { display: flex; gap: 9px; }
        .btn { width: 32px; height: 32px; border-radius: 50%; border: 2.5px solid #2B2B2B;
               background: #FFFDF8; display: flex; align-items: center; justify-content: center;
               font-size: 17px; line-height: 1; cursor: pointer; box-shadow: 2px 2px 0 #FFD66B;
               user-select: none; color: #2B2B2B; padding-bottom: 2px; }
        .btn:active { transform: translate(1px,1px); box-shadow: 1px 1px 0 #FFD66B; }
        .wk { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; margin: 1px 0 2px; }
        .wd { text-align: center; font-size: 12.5px; color: #6A6A6A; letter-spacing: 0; }
        .wd.we { color: #E8739A; }
        .wd.we { color: #E88FA8; }
        .grid { display: grid; grid-template-columns: repeat(7, 1fr); grid-auto-rows: minmax(0, 1fr); height: 100%;
                gap: 4px; flex: 1; min-height: 0; }
        .cell { position: relative; border-radius: 14px; background: rgba(255,255,255,.72);
                border: 2px solid rgba(43,43,43,.12); padding: 2px 3px 1px;
                display: flex; flex-direction: column; overflow: hidden; }
        .cell.weekend { background: rgba(255,238,243,.85); }
        .cell.other { background: rgba(255,255,255,.34); }
        .cell.other .num { opacity: .38; }
        .cell.today { background: #FFE07A; border: 2.5px solid #2B2B2B;
                      box-shadow: 2px 2px 0 #FFB7C5; }
        .num { font-size: 15.5px; line-height: 1.05; color: #2B2B2B; }
        .cell.today .num { font-size: 16.5px; }
        .evs { display: flex; flex-direction: column; gap: 1px; margin-top: 1px; width: 100%; }
        .ev { font-size: 10px; line-height: 1.2; color: #2B2B2B; border-radius: 7px;
              padding: 0 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
              border: 1px solid rgba(43,43,43,.25); }
      </style>
      <div class="wrap">
        <div class="head">
          <div class="title">🐶 <b>${cur.getFullYear()} 年 ${cur.getMonth() + 1} 月</b></div>
          <div class="nav">
            <div class="btn" data-nav="-1">‹</div>
            <div class="btn" data-nav="1">›</div>
          </div>
        </div>
        <div class="wk">${wd}</div>
        <div class="grid">${cells}</div>
      </div>`;

    this.shadowRoot.querySelectorAll('.btn').forEach((b) => {
      b.addEventListener('click', () => this._shift(Number(b.dataset.nav)));
    });
  }

  _shift(delta) {
    this._cursor = new Date(this._cursor.getFullYear(), this._cursor.getMonth() + delta, 1);
    this._events = null;
    this._key = '';
    this._render();
    this._load();
  }
}

customElements.define('cartoon-calendar', CartoonCalendar);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'cartoon-calendar',
  name: '线条小狗卡通日历',
  description: '圆角贴纸风的月历，带事件小标签',
});
