'use strict';
// ===== Интерфейс: меню, HUD, управление, кейсы, инвентарь =====
const $ = id => document.getElementById(id);
const CAT = [
  ['all', 'Все', null], ['pistol', 'Пистолеты', ['pistol']], ['smg', 'ПП', ['smg']], ['rifle', 'Винтовки', ['rifle']],
  ['sniper', 'Снайперки', ['sniper']], ['heavy', 'Тяжёлое', ['shotgun', 'lmg']], ['knife', 'Ножи', ['knife']]
];
const TYPE_RU = { pistol: 'Пистолет', smg: 'ПП', rifle: 'Винтовка', sniper: 'Снайперка', shotgun: 'Дробовик', lmg: 'Пулемёт', knife: 'Нож' };
const fmtT = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const grad = sk => { const c = skinColors(sk, 0); const h = a => '#' + a.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); return `linear-gradient(90deg,${h(c[0])},${h(c[1])})`; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const UI = {
  tab: 'play', mode: 'tdm', side: 'rand', invCat: 'all', invW: 'm4', prevSkin: null, prevWid: 'm4', time: 0,
  cache: {}, feed: [], dmgT: 0, bannerT: null, hitT: null, boardOn: false, buyCat: 'rifle',
  init() {
    SAVE.load(); this.side = SAVE.d.settings.side || 'rand';
    this.prevWid = SAVE.d.loadout.primary; this.invW = this.prevWid; this.prevSkin = SAVE.skinFor(this.prevWid);
    document.querySelectorAll('#mtabs button').forEach(b => b.onclick = () => { SND.init(); SND.click(); this.setTab(b.dataset.tab); });
    this.setTab('play'); this.updateWallet(); this.bindInput();
    $('pResume').onclick = () => this.pause(false);
    $('pLeave').onclick = () => this.leave();
    this.buildSlots(); this.buildMini();
  },
  show(id, v) { $(id).classList.toggle('hidden', !v); },
  updateWallet() { $('goldLbl').textContent = SAVE.d.gold; $('nickLbl').textContent = SAVE.d.nick; },
  setTab(t) {
    this.tab = t;
    document.querySelectorAll('#mtabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    const body = $('tabbody'); body.innerHTML = '';
    if (t === 'play') this.tabPlay(body); else if (t === 'inv') this.tabInv(body); else if (t === 'cases') this.tabCases(body); else this.tabSet(body);
    if (t === 'play') { this.prevWid = SAVE.d.loadout.primary; this.prevSkin = SAVE.skinFor(this.prevWid); }
  },
  // ---------- ИГРАТЬ ----------
  tabPlay(body) {
    const st = SAVE.d.stats, kd = st.deaths ? (st.kills / st.deaths).toFixed(2) : st.kills;
    body.innerHTML = `<div class="grow col" style="justify-content:flex-end"><div class="statline"><span>Матчи: ${st.matches}</span><span>Победы: ${st.wins}</span><span>Убийства: ${st.kills}</span><span>K/D: ${kd}</span><span>В голову: ${st.hs}</span></div>
      <div style="font-weight:800;font-size:1.1rem">${esc(WEAPONS[this.prevWid].name)} <span class="tc-${this.prevSkin.rarity}" style="font-size:.85rem">${esc(this.prevSkin.name)}</span></div></div>
      <div class="panel col" style="width:27rem">
        <div class="modes">${MODES.map(m => `<div class="mode ${this.mode === m.id ? 'on' : ''}" data-m="${m.id}"><h3>${m.ico} ${m.short}</h3></div>`).join('')}</div>
        <div class="mdesc">${esc(modeInfo(this.mode).desc)}</div>
        <div class="sides"><button data-s="CT" class="${this.side === 'CT' ? 'on' : ''}">Спецназ</button><button data-s="rand" class="${this.side === 'rand' ? 'on' : ''}">Случайно</button><button data-s="T" class="t ${this.side === 'T' ? 'on' : ''}">Террористы</button></div>
        <div style="font-weight:700;font-size:.85rem;opacity:.8">Карта</div>
        <div class="maps">${mapsFor(mapModeOf(this.mode)).map(m => `<button data-map="${m.id}" class="${this.curMap() === m.id ? 'on' : ''}">${esc(m.name)}</button>`).join('')}</div>
        <div class="mapdesc">${esc((MAPDEFS.find(m => m.id === this.curMap()) || {}).desc || '')} · Боты: ${['лёгкие', 'нормальные', 'сложные', 'эксперты'][SAVE.d.settings.diff | 0]}</div>
        <div class="statline">Набор: ${esc(WEAPONS[SAVE.d.loadout.primary].name)}, ${esc(WEAPONS[SAVE.d.loadout.secondary].name)}, ${esc(WEAPONS[SAVE.d.loadout.knife].name)} (меняется в «Инвентаре»)</div>
        <div style="flex:1"></div>
        <button class="big" id="playBtn">В БОЙ</button>
      </div>`;
    body.querySelectorAll('.mode').forEach(e => e.onclick = () => { this.mode = e.dataset.m; SND.click(); this.setTab('play'); });
    body.querySelectorAll('.sides button').forEach(e => e.onclick = () => { this.side = e.dataset.s; SAVE.d.settings.side = this.side; SAVE.save(); SND.click(); this.setTab('play'); });
    body.querySelectorAll('[data-map]').forEach(e => e.onclick = () => { SAVE.d.settings.maps = SAVE.d.settings.maps || {}; SAVE.d.settings.maps[this.mode === 'snow' ? 'snow' : mapModeOf(this.mode)] = e.dataset.map; SAVE.save(); SND.click(); this.setTab('play'); });
    $('playBtn').onclick = () => { SND.init(); this.startGame(); };
  },
  curMap() {
    const mm = mapModeOf(this.mode), key = this.mode === 'snow' ? 'snow' : mm, ms = SAVE.d.settings.maps || {}, list = mapsFor(mm);
    return list.find(m => m.id === ms[key]) ? ms[key] : (this.mode === 'snow' ? 'snowtown' : list[0].id);
  },
  startGame() {
    this.show('menu', false); this.show('hud', true); MUSIC.stop();
    startMatch(this.mode, this.side, this.curMap());
  },
  // ---------- ИНВЕНТАРЬ ----------
  ownedSkins(wid) {
    const out = [getSkin(wid + ':d')];
    for (const id in SAVE.d.inv) if (SAVE.d.inv[id] > 0 && id.startsWith(wid + ':')) out.push(getSkin(id));
    const ord = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
    return out.sort((a, b) => ord[a.rarity] - ord[b.rarity]);
  },
  tabInv(body) {
    const cat = CAT.find(c => c.id === this.invCat || c[0] === this.invCat);
    const list = WLIST.filter(w => !w.hidden && (!cat[2] || cat[2].indexOf(w.type) >= 0));
    const w = WEAPONS[this.invW], eq = SAVE.skinFor(w.id), sel = this.prevSkin && this.prevSkin.wid === w.id ? this.prevSkin : eq;
    const owned = this.ownedSkins(w.id);
    const slot = w.type === 'knife' ? 'knife' : w.type === 'pistol' ? 'secondary' : 'primary';
    const inLoad = SAVE.d.loadout[slot] === w.id;
    body.innerHTML = `<div class="grow col" style="justify-content:flex-end"><div style="font-weight:800;font-size:1.2rem">${esc(w.name)} · ${TYPE_RU[w.type]}</div>
      <div class="statline"><span>Урон: ${w.dmg}${w.pellets > 1 ? '×' + w.pellets : ''}</span><span>Скорострельность: ${w.rof}/с</span>${w.mag ? `<span>Магазин: ${w.mag}</span>` : ''}<span>Цена: ${w.price}$</span></div>
      <div class="tc-${sel.rarity}" style="font-weight:700">${esc(sel.name)} · ${RARITY[sel.rarity].name}</div></div>
      <div class="panel col" style="width:33rem">
        <div class="chips">${CAT.map(c => `<span class="chip ${this.invCat === c[0] ? 'on' : ''}" data-c="${c[0]}">${c[1]}</span>`).join('')}</div>
        <div class="grid" style="max-height:9.5rem;overflow:auto">${list.map(x => { const s = SAVE.skinFor(x.id); return `<div class="card rar-${s.rarity} ${x.id === w.id ? 'sel' : ''}" data-w="${x.id}"><div class="n">${esc(x.name)}</div><div class="bar" style="background:${grad(s)}"></div></div>`; }).join('')}</div>
        <div style="font-weight:700">Скины (${owned.length}):</div>
        <div class="grid" style="max-height:8rem;overflow:auto">${owned.map(s => `<div class="card rar-${s.rarity} ${s.id === sel.id ? 'sel' : ''}" data-k="${s.id}"><div class="n" style="font-size:.75rem">${esc(s.def ? 'Стандарт' : s.theme)}${SAVE.d.inv[s.id] > 1 ? ' ×' + SAVE.d.inv[s.id] : ''}</div><div class="bar" style="background:${grad(s)}"></div>${s.id === eq.id ? '<div class="s">✓ надет</div>' : ''}</div>`).join('')}</div>
        <div class="row">
          ${sel.id !== eq.id ? '<button class="btn ok" id="eqBtn">Надеть скин</button>' : ''}
          ${!sel.def ? `<button class="btn gold" id="sellBtn">Продать +${RARITY[sel.rarity].sell} G</button>` : ''}
          <button class="btn ${inLoad ? '' : 'ok'}" id="loadBtn">${inLoad ? '✓ В наборе' : 'Взять в набор'}</button>
        </div>
      </div>`;
    body.querySelectorAll('[data-c]').forEach(e => e.onclick = () => { this.invCat = e.dataset.c; SND.click(); this.setTab('inv'); });
    body.querySelectorAll('[data-w]').forEach(e => e.onclick = () => { this.invW = e.dataset.w; this.prevWid = this.invW; this.prevSkin = SAVE.skinFor(this.invW); SND.click(); this.setTab('inv'); this.prevWid = this.invW; });
    body.querySelectorAll('[data-k]').forEach(e => e.onclick = () => { this.prevSkin = getSkin(e.dataset.k); SND.click(); this.setTab('inv'); this.prevWid = this.invW; });
    const eqb = $('eqBtn'); if (eqb) eqb.onclick = () => { SAVE.d.equipped[w.id] = sel.id; SAVE.save(); SND.click(); this.prevSkin = sel; this.setTab('inv'); this.prevWid = this.invW; };
    const sb = $('sellBtn'); if (sb) sb.onclick = () => {
      if (!SAVE.d.inv[sel.id]) return;
      SAVE.d.inv[sel.id]--; SAVE.d.gold += RARITY[sel.rarity].sell;
      if (!SAVE.d.inv[sel.id]) { delete SAVE.d.inv[sel.id]; if (SAVE.d.equipped[w.id] === sel.id) delete SAVE.d.equipped[w.id]; }
      SAVE.save(); this.updateWallet(); SND.click(); this.prevSkin = SAVE.skinFor(w.id); this.setTab('inv'); this.prevWid = this.invW;
    };
    $('loadBtn').onclick = () => { SAVE.d.loadout[slot] = w.id; SAVE.save(); SND.click(); this.setTab('inv'); this.prevWid = this.invW; };
    this.prevWid = this.invW;
  },
  // ---------- КЕЙСЫ ----------
  tabCases(body) {
    const left = Math.max(0, SAVE.d.freeCase - Date.now()), freeOk = left <= 0;
    body.innerHTML = `<div class="panel grow col">
      <div class="row">${CASES.map(c => `<div class="case" data-c="${c.id}" style="border-color:${c.color}"><div class="box" style="background:linear-gradient(135deg,${c.color}55,#000a)">📦</div><div style="font-weight:800">${c.name}</div><div style="color:#ffd23a;font-weight:700">${c.price} G</div></div>`).join('')}
        <div class="case" data-c="free" style="border-color:${freeOk ? '#2fae5c' : '#444'}"><div class="box" style="background:linear-gradient(135deg,#2fae5c55,#000a)">🎁</div><div style="font-weight:800">Бесплатный кейс</div><div style="font-weight:700">${freeOk ? 'Доступен!' : 'через ' + fmtT(left / 1000)}</div></div>
      </div>
      <div class="statline">Деньги (G) зарабатываются в боях. Выпавшие скины можно надеть в «Инвентаре» или продать.</div>
    </div>`;
    body.querySelectorAll('.case').forEach(e => e.onclick = () => { SND.init(); SND.click(); this.caseDialog(e.dataset.c); });
  },
  caseDialog(id) {
    const free = id === 'free', cs = free ? Object.assign({}, CASES[0], { name: 'Бесплатный кейс', price: 0 }) : CASES.find(c => c.id === id);
    const ov = $('overlay'); ov.classList.remove('hidden');
    const tot = Object.values(cs.w).reduce((a, b) => a + b, 0);
    const chances = Object.keys(cs.w).filter(k => cs.w[k] > 0).map(k => `<span class="tc-${k}">${RARITY[k].name} ${(cs.w[k] / tot * 100).toFixed(1)}%</span>`).join(' · ');
    const canFree = SAVE.d.freeCase <= Date.now();
    ov.innerHTML = `<div class="dlg" style="align-items:center;text-align:center"><h2>${cs.name}</h2><div class="statline" style="justify-content:center">${chances}</div>
      <div class="row"><button class="btn gold" id="openBtn">${free ? 'Открыть бесплатно' : 'Открыть за ' + cs.price + ' G'}</button><button class="btn" id="closeBtn">Назад</button></div></div>`;
    $('closeBtn').onclick = () => { ov.classList.add('hidden'); this.setTab('cases'); };
    $('openBtn').onclick = () => {
      if (free && !canFree) { return; }
      if (!free && SAVE.d.gold < cs.price) { $('openBtn').textContent = 'Не хватает G'; return; }
      if (free) SAVE.d.freeCase = Date.now() + 3 * 3600 * 1000; else SAVE.d.gold -= cs.price;
      const win = rollCase(cs); SAVE.own(win); SAVE.save(); this.updateWallet(); this.roulette(cs, win);
    };
  },
  roulette(cs, win) {
    const ov = $('overlay'), WIN_I = 40, items = [];
    for (let i = 0; i < 52; i++) items.push(i === WIN_I ? win : rollCase(cs));
    ov.innerHTML = `<div style="font-weight:800;font-size:1.3rem">${cs.name}</div><div class="roul"><div class="mark"></div><div class="strip" id="strip">${items.map(id => { const s = getSkin(id); return `<div class="it rar-${s.rarity}"><div class="swatch" style="background:${grad(s)}"></div><div>${esc(WEAPONS[s.wid].name)}</div><div class="tc-${s.rarity}">${esc(s.def ? '' : s.theme)}</div></div>`; }).join('')}</div></div><div id="res" style="min-height:5rem"></div>`;
    const strip = $('strip'), roul = strip.parentElement;
    const iw = strip.children[1].offsetLeft - strip.children[0].offsetLeft;
    const target = WIN_I * iw + iw / 2 - roul.offsetWidth / 2 + (Math.random() - 0.5) * iw * 0.6;
    strip.style.transition = 'none'; strip.style.transform = 'translateX(0)'; strip.getBoundingClientRect();
    strip.style.transition = 'transform 5.4s cubic-bezier(.08,.55,.12,1)'; strip.style.transform = `translateX(${-target}px)`;
    let ticks = 0; const tk = setInterval(() => { if (++ticks < 40) SND.tick(); else clearInterval(tk); }, 110);
    setTimeout(() => {
      clearInterval(tk); SND.open();
      const s = getSkin(win);
      $('res').innerHTML = `<div class="dlg" style="align-items:center;border-color:${RARITY[s.rarity].color}"><div class="tc-${s.rarity}" style="font-weight:900;font-size:1.3rem">${esc(s.name)}</div><div class="tc-${s.rarity}">${RARITY[s.rarity].name}</div><div class="swatch" style="width:8rem;height:1.2rem;background:${grad(s)}"></div>
        <div class="row"><button class="btn ok" id="keepBtn">Забрать</button><button class="btn gold" id="sellRBtn">Продать +${RARITY[s.rarity].sell} G</button></div></div>`;
      $('keepBtn').onclick = () => { ov.classList.add('hidden'); this.setTab('cases'); };
      $('sellRBtn').onclick = () => {
        SAVE.d.inv[win]--; if (!SAVE.d.inv[win]) delete SAVE.d.inv[win];
        SAVE.d.gold += RARITY[s.rarity].sell; SAVE.save(); this.updateWallet(); ov.classList.add('hidden'); this.setTab('cases');
      };
    }, 5700);
  },
  // ---------- НАСТРОЙКИ ----------
  tabSet(body) {
    const S = SAVE.d.settings;
    body.innerHTML = `<div class="panel grow">
      <label class="set">Ник <input type="text" id="sNick" maxlength="14" value="${esc(SAVE.d.nick)}"></label>
      <label class="set">Чувствительность <input type="range" id="sSens" min="0.3" max="2.5" step="0.05" value="${S.sens}"></label>
      <label class="set">Музыка в лобби <input type="range" id="sMus" min="0" max="1" step="0.05" value="${S.music === undefined ? 0.6 : S.music}"></label>
      <label class="set">Громкость <input type="range" id="sVol" min="0" max="1" step="0.05" value="${S.vol}"></label>
      <label class="set">Угол обзора (FOV) <input type="range" id="sFov" min="60" max="100" step="1" value="${S.fov}"></label>
      <label class="set">Графика (пресет) <select id="sQ"><option value="0">Низкое</option><option value="1">Среднее</option><option value="2">Высокое</option><option value="3">Ультра</option><option value="5">ИМБА</option><option value="4">Своё</option></select></label>
      <label class="set">Разрешение <input type="range" id="sGfx" min="0.5" max="1.25" step="0.05" value="${S.gfx}"></label>
      <label class="set">Тени <input type="checkbox" id="sSh" ${gfxCfg().shadow ? 'checked' : ''}></label>
      <label class="set">Текстуры <input type="checkbox" id="sTx" ${gfxCfg().tex ? 'checked' : ''}></label>
      <label class="set">Контраст <input type="range" id="sCon" min="0.9" max="1.3" step="0.02" value="${S.contrast || 1.06}"></label>
      <label class="set">Насыщенность <input type="range" id="sSat" min="0.7" max="1.5" step="0.02" value="${S.sat || 1.1}"></label>
      <label class="set">Сложность ботов <select id="sDiff"><option value="0">Лёгкая</option><option value="1">Нормальная</option><option value="2">Сложная</option><option value="3">Эксперт</option></select></label>
      <label class="set">Новогодняя тема (снег, ёлки, шапки) <input type="checkbox" id="sWin" ${S.winter !== false ? 'checked' : ''}></label>
      <label class="set">Показывать FPS <input type="checkbox" id="sFps" ${S.fps ? 'checked' : ''}></label>
      <div class="row" style="margin-top:.6rem"><button class="btn warn" id="resetBtn">Сбросить прогресс</button></div>
    </div>`;
    $('sQ').value = String(S.q === undefined ? 5 : S.q); $('sDiff').value = String(S.diff);
    $('sNick').onchange = e => { SAVE.d.nick = (e.target.value || 'Игрок').slice(0, 14); SAVE.save(); this.updateWallet(); };
    $('sSens').oninput = e => { S.sens = +e.target.value; SAVE.save(); };
    $('sMus').oninput = e => { S.music = +e.target.value; SAVE.save(); MUSIC.vol(S.music); };
    $('sVol').oninput = e => { S.vol = +e.target.value; SND.setVol(S.vol); SAVE.save(); };
    $('sFov').oninput = e => { S.fov = +e.target.value; SAVE.save(); };
    const custom = () => { S.q = 4; S.custom = true; $('sQ').value = '4'; SAVE.save(); applyGfx(); };
    $('sQ').onchange = e => { S.q = +e.target.value; S.custom = S.q === 4; if (S.q !== 4) { const c = GFX_PRESETS[S.q]; S.gfx = c.scale; S.shadow = c.shadow; S.texOn = c.tex; $('sGfx').value = c.scale; $('sSh').checked = !!c.shadow; $('sTx').checked = !!c.tex; } SAVE.save(); applyGfx(); };
    $('sGfx').onchange = e => { S.gfx = +e.target.value; custom(); };
    $('sSh').onchange = e => { S.shadow = e.target.checked ? 1 : 0; custom(); };
    $('sTx').onchange = e => { S.texOn = e.target.checked ? 1 : 0; custom(); };
    $('sCon').oninput = e => { S.contrast = +e.target.value; SAVE.save(); applyGfx(); };
    $('sSat').oninput = e => { S.sat = +e.target.value; SAVE.save(); applyGfx(); };
    $('sDiff').onchange = e => { S.diff = +e.target.value; SAVE.save(); };
    $('sWin').onchange = e => { S.winter = e.target.checked; SAVE.save(); };
    $('sFps').onchange = e => { S.fps = e.target.checked; SAVE.save(); };
    $('resetBtn').onclick = () => { if (confirm('Удалить весь прогресс (скины, деньги, статистику)?')) { localStorage.removeItem(SAVE.key); SAVE.load(); this.updateWallet(); this.setTab('set'); } };
  },
  // ---------- ИГРА: HUD ----------
  buildSlots() {
    const s = $('slots'); s.innerHTML = '';
    for (const k of ['primary', 'secondary', 'knife', 'gren', 'c4']) {
      const d = document.createElement('div'); d.className = 'slot'; d.dataset.k = k; d.innerHTML = '<span></span><b></b>'; s.appendChild(d);
      d.addEventListener('pointerdown', e => { e.preventDefault(); INP.slotP = k; });
    }
  },
  buildMini() {
    if (!MAP) return;
    const off = document.createElement('canvas'); off.width = 120; off.height = 120; this.mk = Math.min(120 / MAP.W, 120 / MAP.H) / 2; const c = off.getContext('2d');
    const col = { W: '#4a4a52', k: '#7a5a5a', v: '#555', a: '#999', x: '#8a8478', b: '#7a4a2a', w: '#4a80aa', h: '#55585e', '#': '#2b2e35', '=': '#6f6a5f', '_': '#80868e', '.': '#a09e94', A: '#c08c82', B: '#c08c82', S: '#6f90b8', T: '#c49b58', c: '#7a5a34', C: '#6a4a2a', f: '#4a80aa', p: '#4c8a4c', 1: '#8a8070', 2: '#8a8070', 3: '#8a8070', 4: '#8a8070' };
    for (let r = 0; r < MAP.H; r++) for (let q = 0; q < MAP.W; q++) { c.fillStyle = col[MAP.g[r][q]] || '#000'; c.fillRect(q * this.mk * 2, r * this.mk * 2, this.mk * 2 + 0.6, this.mk * 2 + 0.6); }
    c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (MAP.siteA) c.fillText('A', MAP.siteA.cx * this.mk, MAP.siteA.cz * this.mk); if (MAP.siteB) c.fillText('B', MAP.siteB.cx * this.mk, MAP.siteB.cz * this.mk);
    this.miniBg = off; this.miniCtx = $('mini').getContext('2d');
  },
  onMatchStart() {
    this.feed = []; $('feed').innerHTML = ''; this.show('endscr', false); this.show('pause', false); this.showBuy(GM.mode === 'bomb' && GM.phase === 'freeze');
    $('bBuy').style.display = GM.mode === 'bomb' ? 'flex' : 'none';
    INP.fire = INP.use = false; INP.mx = INP.my = 0; this.cache = {};
    this.buildMini();
  },
  banner(txt, color) {
    const b = $('banner'); b.textContent = txt; b.style.color = color || '#fff'; b.style.opacity = 1;
    clearTimeout(this.bannerT); this.bannerT = setTimeout(() => b.style.opacity = 0, 2600);
  },
  killFeed(att, vic, wname, head) {
    const f = $('feed'), d = document.createElement('div');
    const cls = t => t === 'CT' ? 'fct' : 'fts';
    d.innerHTML = (att && att.team !== 'W' && att !== vic ? `<span class="${cls(att.team)}">${esc(att.name)}</span> ${esc(wname)}${head ? ' ⌖' : ''} ` : '☠ ') + `<span class="${cls(vic.team)}">${esc(vic.name)}</span>`;
    f.appendChild(d); while (f.children.length > 5) f.removeChild(f.firstChild);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 5500);
  },
  hitMarker(head) {
    const h = $('hitm'); h.className = head ? 'hs' : ''; h.style.opacity = 1; clearTimeout(this.hitT); this.hitT = setTimeout(() => h.style.opacity = 0, 140);
  },
  damage(ang, hp) {
    const me = GM.me, rel = ang - me.yaw; // направление на источник относительно взгляда
    const dd = $('dmgdir'); dd.innerHTML = '';
    const i = document.createElement('i'); i.style.transform = `rotate(${(-rel + Math.PI) * 180 / Math.PI}deg)`; i.style.transformOrigin = '2.5rem 7rem'; i.style.opacity = 1; dd.appendChild(i);
    setTimeout(() => { i.style.opacity = 0; }, 50);
    this.dmgT = Math.min(1, 0.35 + hp / 80);
  },
  showBuy(v) {
    if (v && GM.mode === 'bomb' && GM.me && GM.me.alive) { this.show('buy', true); this.renderBuy(); } else this.show('buy', false);
  },
  renderBuy() {
    const me = GM.me, b = $('buy');
    const cats = [['pistol', 'Пистолеты', ['pistol']], ['smg', 'ПП', ['smg']], ['rifle', 'Винтовки', ['rifle']], ['sniper', 'Снайперки', ['sniper']], ['heavy', 'Тяжёлое', ['shotgun', 'lmg']], ['gear', 'Снаряжение', null]];
    let items = '';
    if (this.buyCat === 'gear') {
      items += `<div class="card ${me.armor >= 100 ? 'own' : me.money < ARMOR_PRICE ? 'no' : ''}" data-b="armor"><div class="n">Бронежилет + каска</div><div class="price">${ARMOR_PRICE}$</div><div class="s">${me.armor >= 100 ? 'куплено' : ''}</div></div>`;
      if (me.team === 'CT') items += `<div class="card ${me.kit ? 'own' : me.money < KIT_PRICE ? 'no' : ''}" data-kit="1"><div class="n">Набор сапёра</div><div class="price">${KIT_PRICE}$</div><div class="s">${me.kit ? 'куплено' : 'разминирование ×2 быстрее'}</div></div>`;
      for (const k of GKEYS) { const g = GREN[k]; items += `<div class="card ${me.gren[k] >= g.max || gTotal(me.gren) >= GREN_TOTAL_MAX ? 'own' : me.money < g.price ? 'no' : ''}" data-g="${k}"><div class="n">${g.name}</div><div class="price">${g.price}$</div><div class="s">${me.gren[k]}/${g.max} · ${g.desc}</div></div>`; }
    } else {
      const cat = cats.find(c => c[0] === this.buyCat);
      for (const w of WLIST.filter(x => cat[2].indexOf(x.type) >= 0 && x.price > 0 || (cat[0] === 'pistol' && x.type === 'pistol'))) {
        const own = me.slots.primary === w.id || me.slots.secondary === w.id;
        items += `<div class="card ${own ? 'own' : me.money < w.price ? 'no' : ''}" data-w="${w.id}"><div class="n">${esc(w.name)}</div><div class="price">${w.price}$</div><div class="s">урон ${w.dmg}${w.pellets > 1 ? '×' + w.pellets : ''} · ${w.rof}/с</div></div>`;
      }
    }
    b.innerHTML = `<div class="hd"><div class="tabs">${cats.map(c => `<button data-c="${c[0]}" class="${this.buyCat === c[0] ? 'on' : ''}">${c[1]}</button>`).join('')}</div><div class="wallet"><b style="color:#7dff8a">${me.money}$</b></div><button class="btn warn" id="buyClose">✕</button></div><div class="panel grow"><div class="grid">${items}</div></div>`;
    b.querySelectorAll('[data-c]').forEach(e => e.onclick = () => { this.buyCat = e.dataset.c; SND.click(); this.renderBuy(); });
    b.querySelectorAll('[data-w]').forEach(e => e.onclick = () => { if (buyItem(me, 'w', e.dataset.w)) SND.beep(900); else SND.hurt(); this.renderBuy(); });
    b.querySelectorAll('[data-g]').forEach(e => e.onclick = () => { if (buyItem(me, 'gren', e.dataset.g)) SND.beep(900); else SND.hurt(); this.renderBuy(); });
    b.querySelectorAll('[data-kit]').forEach(e => e.onclick = () => { if (buyItem(me, 'kit')) SND.beep(900); else SND.hurt(); this.renderBuy(); });
    b.querySelectorAll('[data-b]').forEach(e => e.onclick = () => { if (buyItem(me, 'armor')) SND.beep(900); else SND.hurt(); this.renderBuy(); });
    $('buyClose').onclick = () => this.show('buy', false);
  },
  pause(v) {
    if (GM.state !== 'play') return;
    GM.paused = v; this.show('pause', v); INP.fire = false; INP.mx = INP.my = 0;
    if (v && document.exitPointerLock) document.exitPointerLock();
  },
  leave() {
    GM.state = 'menu'; GM.paused = false; GM.ended = false;
    ['hud', 'pause', 'endscr', 'buy', 'board'].forEach(i => this.show(i, false));
    this.show('menu', true); this.updateWallet(); this.setTab('play'); MUSIC.play();
    if (document.exitPointerLock) document.exitPointerLock();
  },
  matchEnd(r) {
    this.show('buy', false);
    $('endbox').innerHTML = `<h2 style="color:${r.win ? '#7dff8a' : '#ff6a5a'}">${r.win ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ'}</h2>
      <div>Счёт: <b class="fct">${r.score.CT}</b> : <b class="fts">${r.score.T}</b></div>
      <div>Убийства: ${r.kills} · Смерти: ${r.deaths}</div>
      <div style="color:#ffd23a;font-weight:800">+${r.gold} G</div>
      <button class="btn ok" id="endOk">В меню</button>`;
    this.show('endscr', true); $('endOk').onclick = () => this.leave();
    if (document.exitPointerLock) document.exitPointerLock();
  },
  setText(id, v) { if (this.cache[id] !== v) { this.cache[id] = v; $(id).textContent = v; } },
  hud(dt) {
    const me = GM.me; if (!me) return;
    const vp = viewPlayer();
    // таймер и счёт
    this.setText('sCT', String(GM.score.CT)); this.setText('sT', String(GM.score.T));
    this.setText('tmr', GM.mode === 'tdm' ? fmtT(GM.matchT) : (GM.phase === 'freeze' ? 'Покупка ' + fmtT(GM.phaseT) : fmtT(GM.phaseT)));
    const b = GM.bomb;
    let bi = '';
    if (GM.mode === 'bomb' && b) {
      if (b.state === 'planted') bi = '💣 C4 · ' + Math.max(0, Math.ceil(b.timer)) + ' c · точка ' + b.site;
      else if (me.hasBomb) bi = 'У вас C4 — идите на A или B';
      else if (b.state === 'dropped') bi = 'C4 выпала!';
    } else if (GM.mode === 'tdm') bi = variantHud(me);
    this.setText('bombinfo', bi);
    // здоровье
    this.setText('hpT', String(Math.max(0, Math.ceil(vp.hp)))); this.setText('arT', String(Math.ceil(vp.armor)));
    $('hpbar').style.width = Math.max(0, vp.hp) + '%'; $('arbar').style.width = vp.armor + '%';
    this.setText('money', GM.mode === 'bomb' ? me.money + ' $' : '');
    // патроны
    let at = '';
    if (vp.alive) {
      if (vp.cur === 'gren') at = GREN[vp.curGren].name + ' ×' + vp.gren[vp.curGren];
      else if (vp.cur === 'c4') at = 'C4';
      else { const w = curW(vp); if (w) at = w.type === 'knife' ? w.name : (vp.reloading ? 'Перезарядка…' : vp.ammo[w.id].mag) + `<small>${w.name} · ${vp.ammo[w.id].res}</small>`; }
    }
    if (this.cache.ammo !== at) { this.cache.ammo = at; $('ammo').innerHTML = at; }
    // слоты
    const sl = $('slots').children;
    for (let i = 0; i < sl.length; i++) {
      const k = sl[i].dataset.k; let label = '', has = false;
      if (k === 'primary') { has = !!vp.slots.primary; label = has ? WEAPONS[vp.slots.primary].name : ''; }
      else if (k === 'secondary') { has = !!vp.slots.secondary; label = has ? WEAPONS[vp.slots.secondary].name : ''; }
      else if (k === 'knife') { has = true; label = 'Нож'; }
      else if (k === 'gren') { has = gTotal(vp.gren) > 0; label = 'Гранаты'; }
      else { has = vp.hasBomb; label = 'C4'; }
      const key = k + label + has + (vp.cur === k) + (k === 'gren' ? JSON.stringify(vp.gren) : '');
      if (sl[i].dataset.s !== key) {
        sl[i].dataset.s = key; sl[i].classList.toggle('on', vp.cur === k); sl[i].classList.toggle('off', !has);
        sl[i].style.display = (k === 'c4' && !has) ? 'none' : 'flex';
        sl[i].firstChild.textContent = label; sl[i].lastChild.textContent = (k === 'gren' && has) ? GKEYS.filter(g => vp.gren[g] > 0).map(g => GREN[g].name[0] + vp.gren[g]).join(' ') : '';
      }
    }
    // зум, прицел
    const w = curW(me), scoped = me.alive && GM.zoom > 0 && w && w.type === 'sniper';
    $('scopeov').style.display = scoped ? 'block' : 'none'; $('cross').style.display = (scoped || !vp.alive) ? 'none' : 'block';
    $('bScope').style.display = (me.alive && w && w.scope) ? 'flex' : 'none';
    // контекстная кнопка C4
    let um = null;
    if (me.alive && GM.mode === 'bomb' && GM.phase === 'live') {
      if (me.team === 'T' && me.hasBomb && b.state === 'carried' && inSite(me)) um = 'plant';
      else if (me.team === 'CT' && b.state === 'planted' && Math.hypot(me.x - b.x, me.z - b.z) < 2 && Math.abs(me.y - b.y) < 1.6) um = 'defuse';
    }
    $('bUse').classList.toggle('hidden', !um);
    if (um) { this.setText('useLbl', um === 'plant' ? 'УСТАНОВИТЬ C4' : 'РАЗМИНИРОВАТЬ'); $('useProg').style.width = (um === 'plant' ? me.plantP / PLANT_TIME : me.defP / (me.kit ? DEFUSE_TIME * 0.5 : DEFUSE_TIME)) * 100 + '%'; }
    else if (INP.use && !(me.team === 'T' && me.hasBomb)) INP.use = false;
    // эффекты экрана
    this.dmgT = Math.max(0, this.dmgT - dt * 1.2);
    $('dmgo').style.boxShadow = `inset 0 0 6rem rgba(255,0,0,${this.dmgT})`;
    $('flashov').style.opacity = GM.blind > 0 ? Math.min(1, GM.blind / 1.0) : 0;
    // спектатор
    let sp = '';
    if (!me.alive) {
      if (GM.mode === 'tdm' && !GM.ended) sp = 'Возрождение через ' + Math.max(0, Math.ceil(me.respawnT)) + (vp !== me ? ' · ' + vp.name : '');
      else sp = vp !== me ? 'Наблюдение: ' + vp.name : 'Вы погибли';
    }
    this.setText('spec', sp);
    $('fps').textContent = SAVE.d.settings.fps ? this.fps + ' FPS' : '';
    if (this.boardOn) this.renderBoard();
    this.mini();
  },
  mini() {
    const c = this.miniCtx, me = GM.me; c.drawImage(this.miniBg, 0, 0);
    const K = this.mk;
    for (const p of GM.players) {
      if (!p.alive || (p.team !== me.team && p !== me)) continue;
      if (p === me) {
        c.save(); c.translate(p.x * K, p.z * K); c.rotate(-p.yaw + Math.PI); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -4); c.lineTo(3, 3); c.lineTo(-3, 3); c.closePath(); c.fill(); c.restore();
      } else { c.fillStyle = p.team === 'CT' ? '#4da3ff' : '#ffb84a'; c.beginPath(); c.arc(p.x * K, p.z * K, 2.2, 0, 6.3); c.fill(); }
    }
    const b = GM.bomb;
    if (b && (b.state === 'planted' || b.state === 'dropped')) { c.fillStyle = b.state === 'planted' && Math.floor(GM.time * 3) % 2 ? '#ff2a2a' : '#ff9a2a'; c.beginPath(); c.arc(b.x * K, b.z * K, 3.2, 0, 6.3); c.fill(); }
  },
  renderBoard() {
    const rows = GM.players.slice().sort((a, b) => (a.team === b.team ? b.kills - a.kills : a.team === 'CT' ? -1 : 1));
    $('board').innerHTML = '<table><tr><th>Игрок</th><th>Команда</th><th>У</th><th>С</th></tr>' + rows.map(p => `<tr class="${p === GM.me ? 'me' : ''} ${p.alive ? '' : 'dead'}"><td>${esc(p.name)}</td><td class="${p.team === 'CT' ? 'fct' : 'fts'}">${TEAM_NAME[p.team]}</td><td>${p.kills}</td><td>${p.deaths}</td></tr>`).join('') + '</table>';
  },
  fps: 0,
  // ---------- УПРАВЛЕНИЕ ----------
  bindInput() {
    const keys = {}; let joy = { x: 0, y: 0 };
    const upd = () => {
      const kx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), ky = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
      INP.mx = joy.x || kx; INP.my = joy.y || ky;
    };
    // джойстик
    const jz = $('joyzone'), jb = $('joybase'), jk = $('joyknob'); let jid = null, jo = null;
    const jmove = e => {
      const dx = e.clientX - jo[0], dy = e.clientY - jo[1], R_ = 55, l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / R_);
      joy = { x: dx / l * k, y: -dy / l * k }; jk.style.transform = `translate(${dx / l * k * 40}px,${dy / l * k * 40}px)`; upd();
    };
    jz.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault(); jid = e.pointerId; jz.setPointerCapture(jid); jo = [e.clientX, e.clientY];
      jb.style.display = 'block'; jb.style.left = (e.clientX - 60) + 'px'; jb.style.top = (e.clientY - 60) + 'px'; jk.style.transform = '';
      const r = jz.getBoundingClientRect(); jb.style.left = (e.clientX - r.left - 60) + 'px'; jb.style.top = (e.clientY - r.top - 60) + 'px';
    });
    jz.addEventListener('pointermove', e => { if (e.pointerId === jid) jmove(e); });
    const jend = e => { if (e.pointerId === jid) { jid = null; joy = { x: 0, y: 0 }; jb.style.display = 'none'; upd(); } };
    jz.addEventListener('pointerup', jend); jz.addEventListener('pointercancel', jend);
    // обзор
    const lz = $('lookzone'); const looks = {};
    const lookMove = (e) => { const L = looks[e.pointerId]; if (!L) return; INP.lx += (e.clientX - L[0]) * 1.0; INP.ly += (e.clientY - L[1]) * 1.0; L[0] = e.clientX; L[1] = e.clientY; };
    lz.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') {
        SND.init();
        if (!document.pointerLockElement && lz.requestPointerLock) lz.requestPointerLock();
        return;
      }
      e.preventDefault(); lz.setPointerCapture(e.pointerId); looks[e.pointerId] = [e.clientX, e.clientY];
    });
    lz.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') lookMove(e); });
    const lend = e => { delete looks[e.pointerId]; };
    lz.addEventListener('pointerup', lend); lz.addEventListener('pointercancel', lend);
    // кнопки
    const hold = (id, on, off, look) => {
      const el = $(id); let pid = null;
      el.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation(); SND.init(); pid = e.pointerId; el.setPointerCapture(pid); el.classList.add('act');
        if (look) looks[pid] = [e.clientX, e.clientY]; on && on();
      });
      if (look) el.addEventListener('pointermove', e => { if (e.pointerId === pid) lookMove(e); });
      const end = e => { if (e.pointerId !== pid) return; pid = null; el.classList.remove('act'); delete looks[e.pointerId]; off && off(); };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    };
    hold('bFire', () => INP.fire = true, () => INP.fire = false, true);
    hold('bJump', () => INP.jumpP = true);
    hold('bCrouch', () => INP.crouchP = true);
    hold('bReload', () => INP.reloadP = true);
    hold('bInsp', () => { const m = GM.me; if (m && m.alive && !m.reloading && !(m.inspT > 0) && m.cur !== 'gren' && m.cur !== 'c4') m.inspT = 2.4; });
    hold('bScope', () => INP.scopeP = true);
    hold('bUse', () => INP.use = true, () => INP.use = false);
    hold('bBuy', () => { if (GM.mode === 'bomb' && GM.me.alive) { const v = $('buy').classList.contains('hidden'); if (v && !(GM.phase === 'freeze' || GM.phaseT > ROUND_TIME - 15)) { this.banner('Покупка закрыта', '#ff6a5a'); return; } this.showBuy(v); } });
    hold('bPause', () => this.pause(true));
    hold('bBoard', () => { this.boardOn = true; this.show('board', true); }, () => { this.boardOn = false; this.show('board', false); });
    // клавиатура и мышь (для проверки на ПК)
    ['touchstart', 'pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => { SND.init(); SND.wake(); }, { passive: true }));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) SND.wake(); });
    window.addEventListener('keydown', e => {
      if (GM.state !== 'play' || e.target.tagName === 'INPUT') return;
      keys[e.code] = true; upd();
      if (e.code === 'Space') INP.jumpP = true;
      else if (e.code === 'KeyC' || e.code === 'ControlLeft') INP.crouchP = true;
      else if (e.code === 'KeyR') INP.reloadP = true;
      else if (e.code === 'KeyF') { const m = GM.me; if (m && m.alive && !m.reloading && !(m.inspT > 0)) m.inspT = 2.4; }
      else if (e.code === 'KeyE') INP.use = true;
      else if (e.code === 'Digit1') INP.slotP = 'primary'; else if (e.code === 'Digit2') INP.slotP = 'secondary';
      else if (e.code === 'Digit3') INP.slotP = 'knife'; else if (e.code === 'Digit4' || e.code === 'KeyG') INP.slotP = 'gren'; else if (e.code === 'Digit5') INP.slotP = 'c4';
      else if (e.code === 'KeyB') { if (GM.mode === 'bomb') this.showBuy($('buy').classList.contains('hidden')); }
      else if (e.code === 'Tab') { e.preventDefault(); this.boardOn = true; this.show('board', true); }
      else if (e.code === 'Escape') this.pause(!GM.paused);
    });
    window.addEventListener('keyup', e => {
      keys[e.code] = false; upd();
      if (e.code === 'KeyE') INP.use = false;
      if (e.code === 'Tab') { this.boardOn = false; this.show('board', false); }
    });
    document.addEventListener('mousemove', e => { if (document.pointerLockElement) { INP.lx += e.movementX; INP.ly += e.movementY; } });
    document.addEventListener('mousedown', e => { if (!document.pointerLockElement) return; if (e.button === 0) INP.fire = true; else if (e.button === 2) INP.scopeP = true; });
    document.addEventListener('mouseup', e => { if (e.button === 0) INP.fire = false; });
    document.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('visibilitychange', () => { if (document.hidden && GM.state === 'play' && !GM.paused) this.pause(true); });
    window.addEventListener('resize', () => R.resize());
  }
};

// ---------- главный цикл ----------
let lastTs = 0, accT = 0, fpsC = 0, fpsT = 0;
function mainLoop(ts) {
  requestAnimationFrame(mainLoop);
  let dt = (ts - lastTs) / 1000; lastTs = ts; if (!(dt > 0) || dt > 0.25) dt = 0.016;
  fpsC++; fpsT += dt; if (fpsT >= 0.5) { UI.fps = Math.round(fpsC / fpsT); fpsC = 0; fpsT = 0; }
  if (GM.state === 'play' || GM.state === 'end') {
    if (!GM.paused) {
      accT += dt; let n = 0;
      while (accT > 1e-4 && n < 5) { const s = Math.min(accT, 1 / 50); GM.pathBudget = 2; updateGame(s); accT -= s; n++; }
      if (accT > 0.05) accT = 0;
    }
    renderGame(); UI.hud(dt);
  } else {
    UI.time += dt;
    if (UI.tab === 'play' || UI.tab === 'inv') renderPreview(UI.prevWid, UI.prevSkin || SAVE.skinFor(UI.prevWid), UI.time);
    else renderEmpty();
  }
}
window.addEventListener('load', () => {
  try {
    SAVE.load(); R.init($('gl'), gfxCfg().aa); applyGfx(); SND.setVol(SAVE.d.settings.vol);
    UI.init();
    $('loading').classList.add('hidden'); UI.show('menu', true); MUSIC.play();
    requestAnimationFrame(mainLoop);
  } catch (e) {
    $('loading').innerHTML = 'Ошибка запуска:<br>' + esc(e.message || e);
  }
});
window.addEventListener('error', e => { const l = $('loading'); if (l && !l.classList.contains('hidden')) l.innerHTML = 'Ошибка: ' + esc(e.message); });

// ---- снег в меню (1.1) ----
(function () {
  const cv = document.getElementById('snow2d'); if (!cv) return;
  const cx = cv.getContext('2d'); let fl = [];
  function rs() { cv.width = cv.clientWidth || innerWidth; cv.height = cv.clientHeight || innerHeight; }
  addEventListener('resize', rs);
  function tick() {
    requestAnimationFrame(tick);
    const m = document.getElementById('menu'); if (!m || m.classList.contains('hidden')) return;
    if (cv.width !== (cv.clientWidth || innerWidth)) rs();
    const W = cv.width, H = cv.height; while (fl.length < 90) fl.push({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.6, v: 25 + Math.random() * 45, p: Math.random() * 6 });
    cx.clearRect(0, 0, W, H); cx.fillStyle = 'rgba(255,255,255,.85)';
    for (const f of fl) { f.y += f.v * 0.016; f.p += 0.02; f.x += Math.sin(f.p) * 0.4; if (f.y > H) { f.y = -4; f.x = Math.random() * W; } cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 6.3); cx.fill(); }
  }
  tick();
})();

// ---- новогодний подарок за обновление 1.1 ----
setTimeout(() => {
  if (!SAVE.d || SAVE.d.gift11 !== 1) return;
  SAVE.d.gift11 = 2; SAVE.save();
  const o = document.createElement('div'); o.className = 'overlay';
  o.innerHTML = '<div style="font-size:3rem">🎄🎁</div><h2 style="margin:0">Обновление 1.1 — Новогоднее!</h2><div style="text-align:center;max-width:30rem;line-height:1.5">Подарок: <b style="color:#ffd23a">+1500 G</b> на кейсы.<br>Новое: оружие и новогодние скины, кейс «Новогодний подарок», режимы «Гонка вооружений», «Снежный бой» и «Дуэль», снегопад, ёлки и шапки, осмотр оружия (кнопка 🔍 или F), эксперты-боты.</div><button class="btn ok" id="giftOk">Ура!</button>';
  document.body.appendChild(o); o.querySelector('#giftOk').onclick = () => { o.remove(); if (window.UI && UI.updateWallet) UI.updateWallet(); };
}, 2500);
