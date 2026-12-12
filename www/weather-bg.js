// 线条小狗 · 实时天气背景 v7
// 白天 = 草地，晚上 = 池塘（雨夜）。天气（晴/雨/雪/风/雾）决定光照与粒子。
// 背景静止：山丘、池塘、云、星都不漂移；只有雨、雪、风、闪电、涟漪在动。
(function () {
  const VER = 7;
  if (window.__wbgVer === VER) return;
  window.__wbgVer = VER;

  const SCENES = {
    // ---------- 白天：草地 ----------
    sunny: {
      sky: 'linear-gradient(180deg,#8FD3FF 0%,#C9EBFF 46%,#EFFBE4 100%)',
      sun: 1, clouds: 3, grass: ['#BEE4A8', '#9BD38F', '#7DBE76'],
    },
    partly: {
      sky: 'linear-gradient(180deg,#93D2FA 0%,#CBE8FB 48%,#F0FAE6 100%)',
      sun: 1, clouds: 4, grass: ['#B9E0A4', '#96CF8B', '#78B972'],
    },
    cloudy: {
      sky: 'linear-gradient(180deg,#BCCFDD 0%,#D6E4EC 52%,#EAF3E4 100%)',
      clouds: 5, grass: ['#A9CF97', '#8CBF83', '#6FAE6D'],
    },
    rain: {
      sky: 'linear-gradient(180deg,#4A5C6E 0%,#63788A 48%,#8FA48F 100%)',
      rain: 65, clouds: 5, grass: ['#7FA878', '#679467', '#517E55'],
    },
    pouring: {
      sky: 'linear-gradient(180deg,#333F4D 0%,#4A5B6B 48%,#6E8272 100%)',
      rain: 100, clouds: 5, grass: ['#6B9168', '#557C58', '#43694A'],
    },
    storm: {
      sky: 'linear-gradient(180deg,#1D2431 0%,#2E394A 52%,#4B5A50 100%)',
      rain: 92, clouds: 5, flash: 1, grass: ['#5D8060', '#48684F', '#3A5742'],
    },
    snow: {
      sky: 'linear-gradient(180deg,#C9DDF1 0%,#E6F2FB 50%,#FBFEFF 100%)',
      snow: 55, clouds: 3, grass: ['#F4FBF6', '#DCEBE0', '#C3D9C9'],
    },
    fog: {
      sky: 'linear-gradient(180deg,#CDD3D8 0%,#E2E6E9 50%,#F2F5F0 100%)',
      fog: 3, grass: ['#C2D2BC', '#AFC3AA', '#9BB098'],
    },
    wind: {
      sky: 'linear-gradient(180deg,#9AD7F7 0%,#CFEDFC 52%,#F2FAE4 100%)',
      wind: 9, clouds: 3, grass: ['#BCE2A6', '#98CE8C', '#7ABB73'],
    },

    // ---------- 夜晚：池塘 ----------
    night: {
      sky: 'linear-gradient(180deg,#4A5A8C 0%,#6E79A8 34%,#A98FB4 64%,#EFC0A6 100%)',
      stars: 26, moon: 1, pond: 1, drizzle: 16, ripples: 6,
    },
    nightcloud: {
      sky: 'linear-gradient(180deg,#525C86 0%,#72789E 36%,#A293AE 66%,#DDB4A8 100%)',
      stars: 10, moon: 1, clouds: 4, pond: 1, drizzle: 18, ripples: 6,
    },
    nightrain: {
      sky: 'linear-gradient(180deg,#3E4C74 0%,#5D6A92 38%,#8C86A6 68%,#C7A79E 100%)',
      clouds: 5, pond: 1, rain: 55, ripples: 11,
    },
    nightsnow: {
      sky: 'linear-gradient(180deg,#5B6690 0%,#7F88AC 42%,#B3AABE 72%,#E5C8BB 100%)',
      clouds: 3, pond: 1, snow: 42, ripples: 4,
    },
  };

  const CSS = `
  .wbg-fx { position: absolute; inset: 0; z-index: -1; pointer-events: none; overflow: hidden; }
  .wbg-fx .l { position: absolute; inset: 0; }

  .wbg-fx .sun  { position: absolute; width: 250px; height: 250px; right: 8%; top: 2%; border-radius: 50%;
                  background: radial-gradient(circle, #FFF8CE 0%, #FFE596 40%, rgba(255,214,120,0) 72%); opacity: .95; }
  .wbg-fx .moon { position: absolute; width: 124px; height: 124px; right: 6%; top: 2%;
                  border-radius: 50%; filter: drop-shadow(0 0 30px rgba(255,250,220,.6)); }
  .wbg-fx .moon svg { width: 100%; height: 100%; display: block; }

  .wbg-fx .clouds i { position: absolute; display: block; border-radius: 50%;
                      background: rgba(255,255,255,.5); filter: blur(26px); }

  .wbg-fx .stars i { position: absolute; width: 2.6px; height: 2.6px; border-radius: 50%; background: #fff;
                     box-shadow: 0 0 4px rgba(255,255,255,.85);
                     animation: wbgTwinkle 5.5s ease-in-out infinite; }

  .wbg-fx .ground i { position: absolute; display: block; border-radius: 50%; }
  .wbg-fx .ground i:nth-child(1) { left: -18%; bottom: -24%; width: 86%; height: 46%; }
  .wbg-fx .ground i:nth-child(2) { right: -22%; bottom: -28%; width: 92%; height: 50%; }
  .wbg-fx .ground i:nth-child(3) { left: 10%; bottom: -38%; width: 110%; height: 54%; }

  .wbg-fx .pond { position: absolute; left: -6%; right: -6%; bottom: -6%; height: 42%;
                  border-radius: 46% 54% 0 0 / 26% 22% 0 0;
                  background: linear-gradient(180deg, rgba(226,186,176,0) 0%, rgba(222,180,172,.55) 7%, rgba(120,124,164,.9) 28%, #46557F 58%, #33436A 100%);
                  box-shadow: inset 0 14px 26px rgba(180,220,255,.16); }
  .wbg-fx .pond .glint { position: absolute; left: 60%; top: 6%; width: 22px; height: 70%;
                         background: linear-gradient(180deg, rgba(255,226,178,.75), rgba(255,214,150,0));
                         filter: blur(6px); border-radius: 50%; }
  .wbg-fx .pond .ripple { position: absolute; border: 1.4px solid rgba(198,228,255,.55); border-radius: 50%;
                          animation: wbgRipple 3.6s ease-out infinite; opacity: 0; }

  .wbg-fx .rain i { position: absolute; top: -20vh; width: 2px; height: 13vh; border-radius: 1px;
                    background: linear-gradient(to bottom, rgba(255,255,255,0), rgba(224,242,255,.95));
                    animation: wbgRain linear infinite; }
  .wbg-fx .snow i { position: absolute; top: -6vh; width: 6px; height: 6px; border-radius: 50%;
                    background: rgba(255,255,255,.95); animation: wbgSnow linear infinite; }
  .wbg-fx .wind i { position: absolute; left: -40%; width: 24%; height: 2px; border-radius: 2px;
                    background: linear-gradient(to right, rgba(255,255,255,0), rgba(255,255,255,.65));
                    animation: wbgWind linear infinite; }
  .wbg-fx .fog i { position: absolute; left: -10%; width: 120%; height: 18vh; border-radius: 50%;
                   background: rgba(255,255,255,.5); filter: blur(34px); }
  .wbg-fx .flash { background: #fff; opacity: 0; }
  .wbg-fx.flash-on .flash { animation: wbgFlash 9s linear infinite; }

  @keyframes wbgRain  { from { transform: translateY(-20vh) translateX(0); }  to { transform: translateY(120vh) translateX(-4vw); } }
  @keyframes wbgSnow  { from { transform: translateY(-10vh) translateX(0); }  to { transform: translateY(120vh) translateX(5vw); } }
  @keyframes wbgWind  { from { transform: translateX(0); }                    to { transform: translateX(150vw); } }
  @keyframes wbgRipple { 0% { transform: scale(.25); opacity: .75; } 100% { transform: scale(1.9); opacity: 0; } }
  @keyframes wbgTwinkle { 0%, 100% { opacity: .25; } 50% { opacity: .95; } }
  @keyframes wbgFlash { 0%, 96%, 100% { opacity: 0; } 96.5% { opacity: .5; } 97% { opacity: .05; } 97.5% { opacity: .32; } 98% { opacity: 0; } }
  `;

  const rnd = (a, b) => a + Math.random() * (b - a);

  function pick(cond, night, windKmh) {
    if (windKmh >= 25 && !night && (cond === 'sunny' || cond === 'partlycloudy')) return 'wind';
    switch (cond) {
      case 'clear-night': return 'night';
      case 'sunny': return night ? 'night' : 'sunny';
      case 'partlycloudy': return night ? 'nightcloud' : 'partly';
      case 'cloudy': return night ? 'nightcloud' : 'cloudy';
      case 'rainy': return night ? 'nightrain' : 'rain';
      case 'pouring': return night ? 'nightrain' : 'pouring';
      case 'lightning': case 'lightning-rainy': return 'storm';
      case 'snowy': case 'snowy-rainy': return night ? 'nightsnow' : 'snow';
      case 'fog': return night ? 'nightcloud' : 'fog';
      case 'windy': case 'windy-variant': return 'wind';
      case 'hail': return 'snow';
      case 'exceptional': return 'cloudy';
      default: return night ? 'night' : 'sunny';
    }
  }

  function findView() {
    const hits = [];
    function walk(el, depth) {
      if (!el || depth > 30 || hits.length > 4) return;
      if (el.tagName && el.tagName.toLowerCase() === 'hui-view' && el.getBoundingClientRect().height > 200) {
        hits.push(el);
      }
      if (el.shadowRoot) for (const c of el.shadowRoot.children) walk(c, depth + 1);
      for (const c of el.children) walk(c, depth + 1);
    }
    walk(document.body, 0);
    return hits[hits.length - 1] || null;
  }

  const HTML =
    '<div class="sun"></div><div class="moon"><svg viewBox="0 0 100 100"></svg></div><div class="l stars"></div>' +
    '<div class="l clouds"></div><div class="l ground"></div><div class="pond"></div>' +
    '<div class="l fog"></div><div class="l wind"></div><div class="l rain"></div>' +
    '<div class="l snow"></div><div class="l flash"></div>';

  let curFx = null;

  function ensureFx(view) {
    const rootNode = view.getRootNode();
    if (rootNode && rootNode.host && !rootNode.querySelector('#wbg-style')) {
      const st = document.createElement('style');
      st.id = 'wbg-style';
      st.textContent = CSS;
      rootNode.appendChild(st);
    }
    view.style.position = 'relative';
    view.style.zIndex = '0';
    let fx = view.querySelector(':scope > .wbg-fx');
    if (!fx) {
      fx = document.createElement('div');
      fx.className = 'wbg-fx';
      fx.innerHTML = HTML;
      view.appendChild(fx);
    }
    return fx;
  }

  function ensure(fx, sel, n, maker) {
    const box = fx.querySelector(sel);
    if (!box) return;
    for (let i = box.children.length; i < n; i++) box.appendChild(maker(i));
  }

  function build(fx, s) {
    if (s.clouds) ensure(fx, '.clouds', s.clouds, () => {
      const c = document.createElement('i');
      c.style.width = rnd(180, 360) + 'px';
      c.style.height = rnd(80, 150) + 'px';
      c.style.left = rnd(-5, 92) + '%';
      c.style.top = rnd(2, 34) + '%';
      c.style.opacity = rnd(0.2, 0.5).toFixed(2);
      return c;
    });
    if (s.stars) ensure(fx, '.stars', s.stars, () => {
      const st = document.createElement('i');
      st.style.left = rnd(0, 100) + '%';
      st.style.top = rnd(0, 58) + '%';
      st.style.animationDelay = rnd(0, 6).toFixed(1) + 's';
      st.style.opacity = rnd(0.2, 0.9).toFixed(2);
      return st;
    });
    if (s.grass) ensure(fx, '.ground', 3, (i) => {
      const g = document.createElement('i');
      g.style.background = 'linear-gradient(180deg,' + s.grass[Math.min(i, s.grass.length - 1)] + ', ' +
        s.grass[Math.min(i + 1, s.grass.length - 1)] + ')';
      g.style.opacity = (0.95 - i * 0.08).toFixed(2);
      return g;
    });
    if (s.pond) {
      const pond = fx.querySelector('.pond');
      if (pond && !pond.querySelector('.glint')) {
        const gl = document.createElement('div');
        gl.className = 'glint';
        pond.appendChild(gl);
      }
      if (s.ripples) {
        const have = fx.querySelectorAll('.pond .ripple').length;
        for (let i = have; i < s.ripples; i++) {
          const r = document.createElement('div');
          r.className = 'ripple';
          const size = rnd(26, 70);
          r.style.width = size + 'px';
          r.style.height = (size * 0.42) + 'px';
          r.style.left = rnd(4, 88) + '%';
          r.style.top = rnd(18, 84) + '%';
          r.style.animationDelay = (-rnd(0, 3.6)).toFixed(2) + 's';
          r.style.animationDuration = rnd(2.8, 4.6).toFixed(1) + 's';
          pond.appendChild(r);
        }
      }
    }
    if (s.rain) ensure(fx, '.rain', s.rain, () => {
      const d = document.createElement('i');
      d.style.left = rnd(-2, 100) + '%';
      d.style.height = rnd(8, 18) + 'vh';
      d.style.opacity = rnd(0.4, 0.9).toFixed(2);
      d.style.animationDuration = rnd(0.55, 1.0).toFixed(2) + 's';
      d.style.animationDelay = (-rnd(0, 2)).toFixed(2) + 's';
      return d;
    });
    if (s.drizzle) ensure(fx, '.rain', s.drizzle, () => {
      const d = document.createElement('i');
      d.style.left = rnd(-2, 100) + '%';
      d.style.height = rnd(5, 10) + 'vh';
      d.style.opacity = rnd(0.15, 0.4).toFixed(2);
      d.style.animationDuration = rnd(1.0, 1.8).toFixed(2) + 's';
      d.style.animationDelay = (-rnd(0, 2)).toFixed(2) + 's';
      return d;
    });
    if (s.snow) ensure(fx, '.snow', s.snow, () => {
      const f = document.createElement('i');
      f.style.left = rnd(0, 100) + '%';
      const sz = rnd(4, 9);
      f.style.width = sz + 'px';
      f.style.height = sz + 'px';
      f.style.opacity = rnd(0.5, 1).toFixed(2);
      f.style.animationDuration = rnd(6, 13).toFixed(1) + 's';
      f.style.animationDelay = (-rnd(0, 8)).toFixed(1) + 's';
      return f;
    });
    if (s.wind) ensure(fx, '.wind', s.wind, () => {
      const w = document.createElement('i');
      w.style.top = rnd(6, 84) + '%';
      w.style.animationDuration = rnd(3.5, 7).toFixed(1) + 's';
      w.style.animationDelay = (-rnd(0, 6)).toFixed(1) + 's';
      w.style.opacity = rnd(0.22, 0.55).toFixed(2);
      return w;
    });
    if (s.fog) ensure(fx, '.fog', s.fog, (i) => {
      const f = document.createElement('i');
      f.style.top = (14 + i * 26) + '%';
      f.style.height = rnd(16, 26) + 'vh';
      f.style.opacity = rnd(0.4, 0.65).toFixed(2);
      return f;
    });
  }

  // ── 月相 ──────────────────────────────────────────────
  // 朔望月 29.530588853 天，以 2000-01-06 18:14 UTC 的朔为基准
  function moonPhase() {
    const SYN = 29.530588853;
    const base = Date.UTC(2000, 0, 6, 18, 14);
    const days = (Date.now() - base) / 86400000;
    let p = (days % SYN) / SYN;
    if (p < 0) p += 1;
    return p;                      // 0=朔 0.25=上弦 0.5=望 0.75=下弦
  }

  function moonName(p) {
    if (p < 0.02 || p > 0.98) return '新月';
    if (p < 0.23) return '娥眉月';
    if (p < 0.27) return '上弦月';
    if (p < 0.48) return '盈凸月';
    if (p < 0.52) return '满月';
    if (p < 0.73) return '亏凸月';
    if (p < 0.77) return '下弦月';
    return '残月';
  }

  function drawMoon(host) {
    if (!host) return;
    const p = moonPhase();
    const R = 42, cx = 50, cy = 50, STEPS = 72;
    const a = R * Math.cos(2 * Math.PI * p);   // 明暗界线在赤道的横坐标
    const pts = [];
    // 终止线：自上而下
    for (let i = 0; i <= STEPS; i++) {
      const y = -R + (2 * R * i) / STEPS;
      const t = Math.sqrt(Math.max(0, 1 - (y / R) * (y / R)));
      const x = (p < 0.5) ? a * t : -a * t;
      pts.push((cx + x).toFixed(2) + ',' + (cy + y).toFixed(2));
    }
    // 外圈半圆：自下而上，闭合
    const sgn = (p < 0.5) ? 1 : -1;
    for (let i = 1; i < STEPS; i++) {
      const th = Math.PI / 2 - Math.PI * (i / STEPS);
      pts.push((cx + sgn * R * Math.cos(th)).toFixed(2) + ',' + (cy + R * Math.sin(th)).toFixed(2));
    }
    const lit = 'M ' + pts.join(' L ') + ' Z';

    host.innerHTML =
      '<defs>' +
        '<radialGradient id="moLit" cx="38%" cy="34%" r="72%">' +
          '<stop offset="0%" stop-color="#FFFEF4"/>' +
          '<stop offset="62%" stop-color="#F3EDD6"/>' +
          '<stop offset="100%" stop-color="#DAD2B2"/>' +
        '</radialGradient>' +
      '</defs>' +
      `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#20263D" opacity="0.22"/>` +
      `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#FFFDF0" stroke-opacity="0.18" stroke-width="0.8"/>` +
      `<path d="${lit}" fill="url(#moLit)"/>`;
    host.dataset.phase = p.toFixed(3);
    host.dataset.name = moonName(p);
  }

  // ── 卡片之上的月亮（跟着夜色一起显隐）───────────────
  function syncTopMoon(show) {
    let el = document.getElementById('__wbg_moon');
    if (!show) {
      if (el) el.style.display = 'none';
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.id = '__wbg_moon';
      el.style.cssText =
        'position:fixed;right:22px;top:-6px;width:118px;height:118px;' +
        'z-index:5;pointer-events:none;user-select:none;' +
        'filter:drop-shadow(0 0 26px rgba(255,250,220,.55));';
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.style.cssText = 'width:100%;height:100%;display:block;';
      el.appendChild(svg);
      document.body.appendChild(el);
    }
    el.style.display = '';
    drawMoon(el.querySelector('svg'));
  }

  function apply(scene, view, fx) {
    const s = SCENES[scene] || SCENES.sunny;
    view.style.setProperty('background', s.sky, 'important');
    const on = (sel, v) => { const e = fx.querySelector(sel); if (e) e.style.display = v ? '' : 'none'; };
    on('.sun', s.sun);
    on('.moon', s.moon);
    syncTopMoon(!!s.moon);
    on('.clouds', s.clouds);
    on('.stars', s.stars);
    on('.ground', s.grass);
    on('.pond', s.pond);
    on('.rain', s.rain || s.drizzle);
    on('.snow', s.snow);
    on('.wind', s.wind);
    on('.fog', s.fog);
    fx.classList.toggle('flash-on', !!s.flash);
    build(fx, s);
    window.__wbgScene = scene;
  }

  function tick() {
    const ha = document.querySelector('home-assistant');
    const hass = ha && ha.hass;
    if (!hass || !hass.states) { setTimeout(tick, 900); return; }
    const view = findView();
    if (!view) return;
    const fx = ensureFx(view);
    if (fx !== curFx) { curFx = fx; }
    const w = hass.states['weather.home'];
    const sun = hass.states['sun.sun'];
    const cond = w ? w.state : 'sunny';
    const night = sun ? sun.state === 'below_horizon' : false;
    let wind = 0;
    if (w && w.attributes && w.attributes.wind_speed != null) {
      wind = Number(w.attributes.wind_speed) || 0;
      if (String(w.attributes.wind_speed_unit || '').includes('m/s')) wind *= 3.6;
    }
    apply(pick(cond, night, wind), view, fx);
  }

  /* ── 防烧屏：像素微位移 + 轻微缩放呼吸 ─────────────────────── */
  // 每隔一段时间把整个视图平移几个像素 / 缩放一点点，
  // 让静态边界落在不同像素上；肉眼几乎看不出来。
  const OFFSETS = [
    [0, 0], [2, 1], [-2, 1], [1, -2], [-1, -2],
    [3, 0], [-3, 0], [0, 2], [0, -2], [2, -1], [-2, -1],
  ];
  const ZOOMS = [1.010, 1.004, 1.010, 1.000];
  let shiftIdx = 0;
  let zoomIdx = 0;

  function applyAntiBurn() {
    const v = document.querySelector('hui-view');
    if (!v) return;
    const [x, y] = OFFSETS[shiftIdx % OFFSETS.length];
    const z = ZOOMS[zoomIdx % ZOOMS.length];
    v.style.transformOrigin = '50% 50%';
    v.style.transition = 'transform 2.5s ease-in-out';
    v.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
    window.__antiBurn = { x, y, z };
  }

  // 每 90 秒挪一次（11 个位置轮着来，约 16 分钟一轮）
  setInterval(() => { shiftIdx += 1; applyAntiBurn(); }, 90000);
  // 每 10 分钟换一次缩放
  setInterval(() => { zoomIdx += 1; applyAntiBurn(); }, 600000);

  // 切页面后重新施加（HA 会换新的 hui-view 元素）
  setTimeout(applyAntiBurn, 800);
  setTimeout(applyAntiBurn, 2000);

  // 切页面时立刻补背景（原来要等 5 秒的轮询，才会出现）
  const kick = () => {
    tick();
    applyAntiBurn();
    setTimeout(tick, 60);
    setTimeout(tick, 200);
    setTimeout(tick, 550);
    setTimeout(tick, 1200);
  };
  window.addEventListener('location-changed', kick);
  window.addEventListener('popstate', kick);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  setInterval(tick, 2000);
  tick();
  window.__wbgTick = tick;
  window.__wbgForce = (sc) => { const v = findView(); if (v) apply(sc, v, ensureFx(v)); };
})();

/* ── 卡片点击 → 二级页 · 60 秒无操作回首页 ───────────────────────── */
(() => {
  const HOME = '/line-dog/home';
  const RULES = [
    ['CARTOON-CALENDAR', '/line-dog/calendar'],
    ['HUI-CLOCK-CARD', '/line-dog/clock'],
    ['HUI-WEATHER-FORECAST-CARD', '/line-dog/weather'],
    ['HUI-CALENDAR', '/line-dog/calendar'],
    ['PI-LIVE', '/line-dog/perf'],
  ];
  const TEXT_RULES = [
    [/日出/, '/line-dog/today'],
    [/临近事件/, '/line-dog/events'],
    [/返回首页/, '/line-dog/home'],
    [/^\s*网络\s*$/, '/line-dog/net'],
  ];

  // ── 左右滑动切换首页/第二屏 ─────────────────────────
  window.__swipeNav = true;
  let swipeFrom = null;
  let swipeAt = 0;

  function swipeGo(dx) {
    if (Date.now() - swipeAt < 700) return false;
    const here = location.pathname;
    let path = null;
    if (dx < 0 && here === '/line-dog/home') path = '/line-dog/home2';
    else if (dx > 0 && here === '/line-dog/home2') path = '/line-dog/home';
    if (!path) return false;
    swipeAt = Date.now();
    go(path);
    return true;
  }

  // 触摸事件最可靠：页面滚动不会把它取消掉
  document.addEventListener('touchstart', (ev) => {
    if (ev.touches.length !== 1) { swipeFrom = null; return; }
    swipeFrom = { x: ev.touches[0].clientX, y: ev.touches[0].clientY, t: Date.now() };
  }, { capture: true, passive: true });

  document.addEventListener('touchmove', (ev) => {
    if (!swipeFrom || ev.touches.length !== 1) return;
    const dx = ev.touches[0].clientX - swipeFrom.x;
    const dy = ev.touches[0].clientY - swipeFrom.y;
    // 滑到 80px 就翻页，不用等抬手
    if (Math.abs(dx) >= 80 && Math.abs(dy) <= 70) {
      swipeFrom = null;
      swipeGo(dx);
    }
  }, { capture: true, passive: true });

  document.addEventListener('touchend', (ev) => {
    if (!swipeFrom) return;
    const tch = ev.changedTouches[0];
    const dx = tch.clientX - swipeFrom.x;
    const dy = tch.clientY - swipeFrom.y;
    const dt = Date.now() - swipeFrom.t;
    swipeFrom = null;
    if (dt > 1500 || Math.abs(dx) < 50 || Math.abs(dy) > 120) return;
    swipeGo(dx);
  }, { capture: true, passive: true });

  document.addEventListener('touchcancel', () => { swipeFrom = null; }, true);

  // 鼠标兜底（只在桌面调试时用）
  document.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'touch') return;
    swipeFrom = { x: ev.clientX, y: ev.clientY, t: Date.now() };
  }, true);

  document.addEventListener('pointerup', (ev) => {
    if (!swipeFrom || ev.pointerType === 'touch') return;
    const dx = ev.clientX - swipeFrom.x;
    const dy = ev.clientY - swipeFrom.y;
    const dt = Date.now() - swipeFrom.t;
    swipeFrom = null;
    if (dt > 1500 || Math.abs(dx) < 90 || Math.abs(dy) > 90) return;
    swipeGo(dx);
  }, true);

  let lastNav = 0;

  function go(path) {
    if (/^https?:\/\//.test(path)) {
      if (location.href.startsWith(path)) return;
      location.href = path;
      return;
    }
    if (location.pathname === path) return;
    history.pushState(null, '', path);
    window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
  }

  // 递归取文本（穿透嵌套 shadow root），用于判断整张卡片的内容
  function deepText(node, depth) {
    if (!node || depth > 3) return '';
    let out = '';
    try {
      if (typeof node.textContent === 'string') out += node.textContent;
    } catch (e) { /* ignore */ }
    try {
      if (node.shadowRoot) {
        for (const c of node.shadowRoot.childNodes) out += ' ' + deepText(c, depth + 1);
      }
      if (node.children) {
        for (const c of node.children) out += ' ' + deepText(c, depth + 1);
      }
    } catch (e) { /* ignore */ }
    return out;
  }

  function targetOf(ev) {
    const path = ev.composedPath ? ev.composedPath() : [];
    // 整张卡片都可点：返回首页卡片的留白区域也算命中
    for (const node of path) {
      if (node.tagName === 'HA-CARD') {
        const t = deepText(node, 0);
        if (t.indexOf('返回首页') >= 0) return '/line-dog/home';
        break;
      }
    }
    // 只保护自定义卡片内部的 .btn（例如日历翻页），
    // 不能用 BUTTON 判断——Mushroom 卡片整张就是 button，会把整卡点击吞掉
    for (const node of path) {
      if (node.classList && node.classList.contains('btn')) return null;
    }
    for (const node of path) {
      const tag = node.tagName || '';
      for (const [t, to] of RULES) if (tag === t) return to;
    }
    // markdown 卡的文字在嵌套 shadow root 里，逐个节点取自己的文本判断
    for (const node of path) {
      let txt = '';
      try {
        if (typeof node.textContent === 'string') txt += node.textContent;
        if (node.shadowRoot) txt += ' ' + (node.shadowRoot.textContent || '');
      } catch (e) { /* ignore */ }
      txt = txt.replace(/\s+/g, ' ').trim();
      if (!txt || txt.length > 260) continue;
      for (const [re, to] of TEXT_RULES) if (re.test(txt)) return to;
    }
    return null;
  }

  document.addEventListener('click', (ev) => {
    if (Date.now() - lastNav < 400) return;
    const to = targetOf(ev);
    if (to) go(to);
  }, true);

  // 触摸屏：有些卡片会 preventDefault 掉 click，这里用指针事件兜底
  let downPt = null;
  document.addEventListener('pointerdown', (ev) => {
    downPt = { x: ev.clientX, y: ev.clientY, t: Date.now() };
  }, true);
  document.addEventListener('pointerup', (ev) => {
    const d = downPt;
    downPt = null;
    if (!d) return;
    if (Math.abs(ev.clientX - d.x) > 14 || Math.abs(ev.clientY - d.y) > 14) return;
    if (Date.now() - d.t > 900) return;      // 长按不算
    const to = targetOf(ev);
    if (to) {
      lastNav = Date.now();
      go(to);
    }
  }, true);

  let idle = 0;
  const reset = () => { idle = Date.now(); };
  ['pointerdown', 'keydown', 'wheel'].forEach((e) => document.addEventListener(e, reset, true));
  reset();

  // 第二屏（番茄钟）不自动回首页：番茄钟在跑就一直留着，没跑也要闲置 5 分钟才回
  function pomoRunning() {
    try {
      const s = JSON.parse(localStorage.getItem('pomo') || 'null');
      return !!(s && s.running);
    } catch (e) { return false; }
  }

  setInterval(() => {
    const here = location.pathname;
    if (here === HOME) return;
    const onPomo = here === '/line-dog/home2';
    if (onPomo && pomoRunning()) return;
    const limit = onPomo ? 300000 : 60000;
    if (Date.now() - idle >= limit) {
      idle = Date.now();
      go(HOME);
    }
  }, 5000);

  /* 自测：?navtest=1 时自动点一下「日出」卡片，用来验证跳转逻辑 */
  window.__navSelfTest = (keyword) => {
    const want = keyword || '日出';
    const found = [];
    const walk = (root, depth) => {
      if (!root || depth > 30) return;
      const kids = root.children || [];
      for (const el of kids) {
        if (el.shadowRoot) walk(el.shadowRoot, depth + 1);
        if (el.textContent && el.textContent.includes(want) && el.textContent.length < 260) found.push(el);
        walk(el, depth + 1);
      }
    };
    walk(document.body, 0);
    if (!found.length) return 'not-found';
    const target = found[found.length - 1];
    const r = target.getBoundingClientRect();
    const cx = Math.round(r.left + r.width / 2);
    const cy = Math.round(r.top + r.height / 2);
    const touch = new URLSearchParams(location.search).get('navmode') === 'touch';
    if (touch) {
      // 模拟真实触摸：只有 pointerdown / pointerup，没有 click
      const opt = { bubbles: true, composed: true, cancelable: true, clientX: cx, clientY: cy, pointerType: 'touch' };
      target.dispatchEvent(new PointerEvent('pointerdown', opt));
      target.dispatchEvent(new PointerEvent('pointerup', opt));
    } else {
      target.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, cancelable: true }));
    }
    return (touch ? 'touched:' : 'clicked:') + location.pathname;
  };

  if (new URLSearchParams(location.search).get('navtest')) {
    setTimeout(() => {
      const r = window.__navSelfTest(new URLSearchParams(location.search).get('navkw') || '日出');
      console.log('[navtest]', r);
    }, 5000);
  }
})();

// 线条小狗漂浮表情（全页面生效，兼防烧屏）
// 位置每 30~45 秒换一次，5 秒缓动滑过去；每 90 秒换一张图；右下角显示编号
(function () {
  'use strict';

  const SIZE = 280;
  // 表情池编号。删掉的编号直接从列表移除，其它编号保持不变。
  const SKIP = [70];
  const IDS = [];
  for (let i = 1; i <= 319; i++) { if (SKIP.indexOf(i) < 0) IDS.push(i); }

  const IMG = (i) => '/local/dog2/dog' + String(i).padStart(2, '0') + '.gif?v=15';

  let wrap = null;
  let imgEl = null;
  let curIdx = 0;
  let spotIdx = -1;

  // 按编号顺序循环，不再随机；用 localStorage 记住进度，重启也接着往下走
  function pickIdx() {
    let pos = 0;
    try { pos = Number(localStorage.getItem('dogSeq') || 0) || 0; } catch (e) { /* ignore */ }
    pos = ((pos % IDS.length) + IDS.length) % IDS.length;
    const idx = IDS[pos];
    const next = (pos + 1) % IDS.length;
    try { localStorage.setItem('dogSeq', String(next)); } catch (e) { /* ignore */ }
    return idx;
  }

  function spots() {
    const W = window.innerWidth || 1024;
    const H = window.innerHeight || 600;
    return [
      [24, 96],
      [Math.round(W / 2 - SIZE / 2), 12],
      [W - SIZE - 24, 96],
      [24, Math.round(H / 2)],
      [W - SIZE - 24, Math.round(H / 2)],
      [24, H - SIZE - 40],
      [W - SIZE - 24, H - SIZE - 40],
    ];
  }

  function move() {
    if (!wrap) return;
    const list = spots();
    let next;
    let guard = 0;
    do { next = Math.floor(Math.random() * list.length); } while (next === spotIdx && ++guard < 12);
    spotIdx = next;
    const jx = Math.round((Math.random() - 0.5) * 22);
    const jy = Math.round((Math.random() - 0.5) * 18);
    const [x, y] = list[spotIdx];
    wrap.style.left = Math.max(6, x + jx) + 'px';
    wrap.style.top = Math.max(6, y + jy) + 'px';
  }

  function setDog(idx) {
    curIdx = idx;
    if (imgEl) imgEl.src = IMG(idx);
    reportPos(idx);
  }

  // 把当前位置告诉树莓派本地服务，断电重启后能接着放
  function reportPos(idx) {
    try {
      fetch('http://127.0.0.1:8090/api/dog', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ idx: idx, total: IDS.length }),
      }).catch(function () { /* ignore */ });
    } catch (e) { /* ignore */ }
  }

  // 启动时先问服务器上次放到哪，再决定这次从下一张开始
  function bootstrapDog() {
    let done = false;
    const start = function () {
      if (done) return;
      done = true;
      setDog(pickIdx());
    };
    try {
      fetch('http://127.0.0.1:8090/api/dog?_=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          const i = Number(d && d.idx);
          if (i > 0) {
            const pos = IDS.indexOf(i);
            if (pos >= 0) {
              try { localStorage.setItem('dogSeq', String((pos + 1) % IDS.length)); } catch (e) { /* ignore */ }
            }
          }
        })
        .catch(function () { /* ignore */ })
        .finally(start);
      setTimeout(start, 2500);
    } catch (e) {
      start();
    }
  }

  function swap() {
    if (!wrap) return;
    setDog(pickIdx());
  }

  function ensure() {
    if (wrap && wrap.isConnected) return;
    const existing2 = document.getElementById('__dog_mascot');
    if (existing2) {
      wrap = existing2;
      imgEl = existing2.querySelector('img');
      if (imgEl) return;
    } else {
      wrap = document.createElement('div');
      wrap.id = '__dog_mascot';
      document.body.appendChild(wrap);
    }
    wrap.style.cssText =
      'position:fixed;left:-400px;top:-400px;width:' + SIZE + 'px;' +
      'z-index:9;pointer-events:none;user-select:none;' +
      'transition:left 5s ease-in-out, top 5s ease-in-out;';

    imgEl = wrap.querySelector('img') || document.createElement('img');
    imgEl.alt = '';
    // 静态图也让它轻微“呼吸”，看起来是活的
    imgEl.style.cssText =
      'width:100%;height:auto;display:block;' +
      'filter:drop-shadow(2px 6px 7px rgba(0,0,0,0.22));' +
      'animation:dogBob 4.2s ease-in-out infinite;';
    wrap.appendChild(imgEl);

    // 编号标签已按要求去掉（需要时可恢复上面的 labEl 段）
    const stale = wrap.querySelector('span');
    if (stale) stale.remove();

    if (!document.getElementById('__dog_keyframes')) {
      const st = document.createElement('style');
      st.id = '__dog_keyframes';
      st.textContent =
        '@keyframes dogBob{0%,100%{transform:translateY(0) rotate(-1.2deg) scale(1)}' +
        '50%{transform:translateY(-7px) rotate(1.2deg) scale(1.02)}}';
      document.head.appendChild(st);
    }

    bootstrapDog();
    setTimeout(move, 600);
  }

  function boot() {
    if (window.__dogMascotInit) return;
    if (!document.body) { setTimeout(boot, 500); return; }
    window.__dogMascotInit = true;
    ensure();
    setInterval(() => { ensure(); move(); }, 30000 + Math.floor(Math.random() * 15000));
    setInterval(() => { ensure(); swap(); }, 90000);
    window.addEventListener('location-changed', () => setTimeout(ensure, 400), true);
  }

  boot();
})();
