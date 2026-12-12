// 每日一句 + 线条小狗 GIF  (custom:daily-dog)
// 句子来自「一言」语料库（GitHub: hitokoto-osc/sentences-bundle），
// 本地副本 /local/hitokoto/j.json（树莓派每周自动更新），离线也能用。
class DailyDog extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._idx = 0;
    this._quote = null;
    this._pool = null;
  }

  setConfig(config) {
    this._cfg = config || {};
    this._height = Number(this._cfg.height) || 300;
    this._imgScale = Number(this._cfg.img_scale) || 1;
    this._quoteSize = Number(this._cfg.quote_size) || 19;
    this._source = this._cfg.source || '/local/hitokoto/j.json';
    this._maxLen = Number(this._cfg.max_length) || 60;
    this._render();
  }

  set hass(h) { this._hass = h; }

  connectedCallback() {
    const n = DOGS.length;
    let last = -1;
    try { last = Number(localStorage.getItem('ddog_last')); } catch (e) { /* ignore */ }
    let next = Math.floor(Math.random() * n);
    for (let i = 0; i < 6 && next === last; i++) next = Math.floor(Math.random() * n);
    this._idx = next;
    try { localStorage.setItem('ddog_last', String(next)); } catch (e) { /* ignore */ }
    this._load();
  }

  _today() {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  _fallback() {
    const day = Math.floor(Date.now() / 86400000);
    return { text: QUOTES[day % QUOTES.length], from: '' };
  }

  // 当天固定：用「年内第几天」做下标
  _pick(pool) {
    this._pool = pool;
    const used = pool.filter((x) => x && x.text && x.text.length <= this._maxLen);
    const list = used.length ? used : pool;
    if (!list.length) return null;
    const d = new Date();
    const dayOfYear = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
    const item = list[dayOfYear % list.length];
    return { date: this._today(), text: item.text, from: item.from || '' };
  }

  // 拉本地语料库，填充 this._pool（不改显示）
  _fetchPool() {
    return fetch(this._source + '?v=' + this._today(), { cache: 'no-store' })
      .then((r) => r.json())
      .then((arr) => {
        if (!Array.isArray(arr) || !arr.length) throw new Error('empty');
        this._pool = arr.map((x) => ({
          text: String(x.hitokoto || '').trim(),
          from: x.from_who || x.from || '',
        }));
        return this._pool;
      });
  }

  _load(force) {
    // 1. 今天已经取过 → 直接显示，同时后台补语料池（供点击换句）
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem('ddog_quote') || 'null'); } catch (e) { cached = null; }
    if (!force && cached && cached.date === this._today() && cached.text) {
      this._quote = cached;
      this._render();
      this._fetchPool().catch(() => {});
      return;
    }

    this._quote = this._fallback();
    this._render();

    // 2. 本地语料库（树莓派上的 j.json）
    this._fetchPool()
      .then((pool) => {
        const picked = this._pick(pool);
        if (picked) {
          this._quote = picked;
          try { localStorage.setItem('ddog_quote', JSON.stringify(picked)); } catch (e) { /* ignore */ }
          this._render();
        }
      })
      .catch(() => { /* 3. 兜底句子 */ });
  }

  _render() {
    if (!this.shadowRoot) return;
    const dog = DOGS[this._idx] || DOGS[0];
    const q = this._quote || this._fallback();
    const len = (q.text || '').length;
    const fs = len <= 22 ? this._quoteSize
      : len <= 36 ? Math.round(this._quoteSize * 0.88)
      : Math.round(this._quoteSize * 0.74);
    const imgScale = len <= 22 ? this._imgScale
      : len <= 36 ? this._imgScale * 0.85
      : this._imgScale * 0.7;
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
        box-shadow: 8px 8px 0 #FFD66B;
        padding: 8px 16px 42px; overflow: hidden; cursor: pointer;
        font-family: "ZCOOL KuaiLe", "Noto Sans SC", sans-serif;
        color: #2B2B2B;
        display: flex; flex-direction: column; align-items: center;
      }
      h3 { font-size: 20px; margin: 0 0 2px 0; font-weight: normal; align-self: flex-start;
           width: 100%; display: flex; align-items: baseline; }
      .hint { margin-left: auto; font-size: 13px; color: #7A7A7A; }
      .dog { flex: 1; display: flex; align-items: center; justify-content: center; min-height: 0; width: 100%; }
      .dog img { width: ${Math.round(imgScale * 100)}%; height: ${Math.round(imgScale * 100)}%;
                 object-fit: contain; display: block; }
      .quote { font-size: ${fs}px; line-height: 1.35; text-align: center;
               color: #3A3A3A; padding: 2px 4px 0; flex: none; }
      .from { font-size: ${Math.max(12, Math.round(fs * 0.5))}px; color: #474747;
              text-align: center; padding: 4px 4px 0; flex: none;
              max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    `;
    this.shadowRoot.innerHTML = `<style>${css}</style><ha-card>
      <h3>🐶 每日一句<span class="hint">轻点换一句</span></h3>
      <div class="dog"><img src="/local/dog/${dog}" alt="线条小狗"></div>
      <div class="quote">${q.text || ''}</div>
      ${q.from ? `<div class="from">—— ${q.from}</div>` : ''}
    </ha-card>`;

    // 整张卡片点哪里都能换一句
    const card = this.shadowRoot.querySelector('ha-card');
    if (card) card.addEventListener('click', (ev) => { ev.stopPropagation(); this._next(); });
  }

  // 随机换一句（尽量不重复当前的）
  _next() {
    const pool = (this._pool || []).filter((x) => x && x.text && x.text.length <= this._maxLen);
    if (!pool.length) { this._load(true); return; }
    const cur = (this._quote && this._quote.text) || '';
    let pick = pool[Math.floor(Math.random() * pool.length)];
    for (let i = 0; i < 8 && pick.text === cur; i++) {
      pick = pool[Math.floor(Math.random() * pool.length)];
    }
    this._quote = { date: this._today(), text: pick.text, from: pick.from || '' };
    try { localStorage.setItem('ddog_quote', JSON.stringify(this._quote)); } catch (e) { /* ignore */ }
    this._render();
  }

  getCardSize() { return 6; }
}

const DOGS = [
  'cake.gif', 'call.gif', 'clock.gif', 'hungry.gif', 'full.gif',
  'working.gif', 'walkdog.gif', 'boring.gif', 'charge.gif',
  'exercise.gif', 'crying.gif', 'angry.gif',
];

// 语料库也读不到时的兜底
const QUOTES = [
  '慢慢来，比较快。',
  '今天也要好好吃饭 🍚',
  '你已经在变好的路上了。',
  '把今天过好，就是最好的计划。',
  '允许自己慢一点。',
  '不用把每一天都过成满分。',
  '有风的时候就顺风走。',
  '安静的日子也很好。',
  '记得抬头看看天。',
  '祝你今天遇到的人都很好。',
];

customElements.define('daily-dog', DailyDog);
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'daily-dog',
  name: '每日一句',
  description: '一言 j 分类（网易云热评）+ 线条小狗',
});
