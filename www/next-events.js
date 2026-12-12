// 临近事件卡（custom:next-events）
// 直接读 sensor.calendar_events，字号可控、不滚动
class NextEvents extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  setConfig(config) {
    this._cfg = config || {};
    this._title = this._cfg.title === undefined ? '临近事件' : this._cfg.title;
    this._rows = Number(this._cfg.rows) || 3;
    this._fs = Number(this._cfg.font_size) || 20;
    this._height = Number(this._cfg.height) || 208;
    this._render();
  }

  set hass(h) {
    this._hass = h;
    this._render();
  }

  _items() {
    const st = this._hass && this._hass.states['sensor.calendar_events'];
    const evs = (st && st.attributes && st.attributes.events) || [];
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    const picked = [];
    let prev = null;
    for (const e of evs) {
      if (!e || !e.start) continue;
      // 同一次假期的连续几天合并成一条
      if (prev && e.summary === prev.summary && e.start === (prev.end || '')) {
        prev = e;
        continue;
      }
      const d = new Date(e.start + 'T00:00:00');
      const days = Math.round((d - new Date(todayStr + 'T00:00:00')) / 86400000);
      if (days < 0) { prev = e; continue; }
      picked.push({
        md: `${d.getMonth() + 1}月${d.getDate()}日`,
        wd: '周' + '日一二三四五六'[d.getDay()],
        name: e.summary || '',
        days: days,
      });
      prev = e;
      if (picked.length >= this._rows) break;
    }
    return picked;
  }

  _render() {
    if (!this.shadowRoot) return;
    const fs = this._fs;
    const css = `
      :host { display: block; }
      ha-card {
        height: ${this._height}px !important; box-sizing: border-box;
        -webkit-mask-image: radial-gradient(125% 130% at 50% 50%, #000 62%, transparent 100%);
        mask-image: radial-gradient(125% 130% at 50% 50%, #000 62%, transparent 100%);
        background: radial-gradient(circle at 50% 45%, rgba(255,253,248,0.22) 38%, rgba(255,253,248,0.07) 100%);
        backdrop-filter: blur(18px) saturate(1.2);
        -webkit-backdrop-filter: blur(18px) saturate(1.2);
        border: 3px solid rgba(43,43,43,0.30);
        border-radius: 30px;
        box-shadow: 8px 8px 0 #FFB7C5;
        padding: 8px 18px; overflow: hidden;
        font-family: "ZCOOL KuaiLe", "Noto Sans SC", sans-serif; color: #2B2B2B;
        display: flex; flex-direction: column; justify-content: center;
      }
      h3 { font-size: ${Math.round(fs * 0.95)}px; font-weight: normal; margin: 0 0 4px 0; }
      .row { font-size: ${fs}px; line-height: 1.55; white-space: nowrap;
             overflow: hidden; text-overflow: ellipsis; }
      .dot { color: #B07000; margin-right: 4px; }
      .empty { font-size: ${fs}px; color: #6A6A6A; }
    `;
    const items = this._items();
    const rows = items.map((x) => `<div class="row"><span class="dot">•</span>${x.md} ${x.wd} · ${x.name} · ${x.days} 天后</div>`).join('');
    this.shadowRoot.innerHTML = `<style>${css}</style><ha-card>
      ${this._title ? `<h3>${this._title}</h3>` : ''}
      ${rows || '<div class="empty">暂无日程</div>'}
    </ha-card>`;
  }

  getCardSize() { return 4; }
}

customElements.define('next-events', NextEvents);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'next-events', name: '临近事件', description: '读取 calendar_events 传感器' });
