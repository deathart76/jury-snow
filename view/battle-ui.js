// 단추와 글자: 시작 화면, 전투 중의 단추, 도움말, 시험 도구, 결과.
(function (G) {
  'use strict';
  const $ = (id) => document.getElementById(id), { D, V, W, Input: I, conf, clamp } = G, R = D.RULES, SPS = 30;
  const U = { dirty: true };
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  // 얼굴 그림. 영웅은 그 사람(who)의 차림새로 나온다. 고르는 화면에서는 적어 둔 내 이름의 차림새다
  const myLook = () => window.SnowLooks.lookFor(G.friends.myName()), face = (id, hue = G.COLOR.me, who) => { const hero = D.byId[id].hero; return `<img alt=""${hero && !D.byId[id].noReturn ? ' class="heroFace"' : ''} src="${V.face(id, hue, hero ? (who !== undefined ? G.friends.lookOf(who) : G.playing ? G.friends.lookOf(V.player) : myLook()) : null)}">`; }, name = (id) => D.byId[id].name;
  const ICON = {
    go: '<path d="M5 5l7 7-7 7M12 5l7 7-7 7"/>', run: '<path d="M4 12h15M13 6l6 6-6 6"/>', move: '<path d="M12 20V5M5 12l7-7 7 7"/>', patrol: '<path d="M4 9h14l-4-4M20 15H6l4 4"/>', amove: '<path d="M4 20 15 9M12 5l7-1-1 7M6 13l5 5"/>', stop: '<path d="M7 7h10v10H7z"/>', hold: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>', spread: '<path d="M9 9 4 4M15 9l5-5M9 15l-5 5M15 15l5 5M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/>', gather: '<path d="M4 4l5 5M20 4l-5 5M4 20l5-5M20 20l-5-5M9 5v4H5M15 5v4h4M9 19v-4H5M15 19v-4h4"/>',
    pilot: '<path d="M12 6V3M6 6h12v9H6zM9 10v1M15 10v1M8 19h8"/>', retreat: '<path d="M5 21V4M5 5h11l-2 4 2 4H5"/>', all: '<path d="M4 19c0-3 2-5 4-5s4 2 4 5M12 19c0-3 2-5 4-5s4 2 4 5M8 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M16 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5"/>',
    gear: '<path d="M12 2.5v3M12 18.500v3M2.5 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/><circle cx="12" cy="12" r="5"/>',
    pause: '<path d="M8 5v14M16 5v14"/>', full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', unfull: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>', lab: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>', sound: '<path d="M4 10v4h4l5 4V6L8 10zM17 9c1.5 2 1.5 4 0 6"/>', mute: '<path d="M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4"/>'
  };
  const COMING = '<svg class="feet" viewBox="0 0 24 24"><path d="M12 2.500l9 10h-5.500V21h-7v-8.500H3z"/></svg>'; // 캠프로 올 병사
  const svg = (k) => `<svg viewBox="0 0 24 24">${ICON[k]}</svg>`;

  // ───────── 시작 화면 ─────────
  let slots = [], buff = conf.buff, flag = conf.flag || null, flagOpen = false; // 처음에는 칸이 모두 비어 있다. 한 판 하고 돌아오면 방금 고른 부대가 남아 있다
  const left = () => R.army.seed - G.costOf(slots), room = () => R.army.maxUnits - G.countOf(slots);
  // 담아 둔 부대(battle-box.js)를 칸에 푼다. lost: 불러오면서 알릴 것. solo: 대기실에서 짜는 동안 치워 둔 혼자 하기의 칸. draft: 대기실에서 짜다 만 부대
  // 진영은 고른 병종이 정하고, 칸이 비었을 때만 tribe 를 본다. 바꾸면 짜던 칸은 진영마다 따로 남겨 둔다
  let might = 0; // '눈폭풍의 아이'가 지금 더하는 피해(‰). 오르는 때에 알린다
  const T = window.SnowTribes, nowTribe = () => only || (slots.length ? T.of(slots) : tribe); let tribe = 'snow', only = null; const kept = {}; // only: 랜덤으로 나온 종족. 그 종족만 짤 수 있다
  function tribeBar() {
    if (!T.open || only) return; const now = nowTribe(), bar = el('div', 'seg'); bar.id = 'tribe';
    for (const t of T.LIST) { const b = tag(el('button', '', t.name), `tribe:${t.id}`); b.setAttribute('aria-pressed', t.id === now); b.tip = `<div><strong>${t.name}</strong><p>${t.say}</p><p class="how">${t.edge}</p></div>`; b.onclick = () => { if (t.id === now) return; kept[now] = slots; tribe = t.id; slots = kept[tribe] || []; openKit = null; flagOpen = false; lost = []; U.setup(); }; bar.append(b); }
    $('left').prepend(bar);
  }
  let lost = [], solo = null, draft = null, mates = null, keyNow = '', clock = null;
  const copy = (l) => l.map((s) => s.map((v) => (Array.isArray(v) ? v.slice() : v)));
  function unpack(a) { lost = G.Box.troubles(a); slots = G.Box.mend(a); buff = a.buff; flag = G.Box.flagOf(a); openKit = null; flagOpen = false; }
  const HAND = { 1: '쉬워요', 2: '보통', 3: '손이 바빠요' }, BUFF = { tough: ['튼튼하게', 'toughPermille'], strong: ['세게', 'strongPermille'], both: ['둘 다', 'bothPermille'] };
  const list = (l) => (l || []).slice().sort().join(), isPreset = (p) => p.slots.length === slots.length && p.slots.every(([id, n, ids, off], i) => { const s = slots[i]; return s[0] === id && s[1] === n && (s[2] || []).join() === (ids || []).join() && list(s[3]) === list(off) && !s[4]; });
  // 화면을 새로 그려도 자판의 초점은 같은 자리에 둔다. 그 단추가 없어졌거나 눌리지 않으면 가장 가까운 것으로 옮긴다
  const tag = (b, f) => { b.dataset.f = f; return b; }, focus = (...l) => { for (const f of l) { const e = document.querySelector(`[data-f="${f}"]:not(:disabled)`); if (e) { e.focus({ preventScroll: true }); return; } } };
  function refocus(f) { if (!f) return; const [k, id] = f.split(':'); if (k === 'shut') { focus('own:0', 'go'); return; } focus(f, `plus:${id}`, `minus:${id}`, `who:${id}`, k === 'plus' || k === 'max' || k === 'minus' || k === 'who' ? 'empty' : f, 'go', 'preset:0'); }
  // 부대가 갖춰졌으면 Enter 는 초점이 어디에 있든 싸우기다(단추를 자판으로 누르는 것은 스페이스). 아직 못 나가면 초점이 있는 단추를 누른다
  addEventListener('keydown', (e) => {
    if ($('setup').hidden || G.friends.open() || e.metaKey || e.ctrlKey || e.altKey) return; if (!$('picker').hidden) { if (e.key === 'Escape') { $('picker').hidden = true; refocus(picking); } return; }
    if (e.key !== 'Enter' || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (e.repeat) { e.preventDefault(); return; } if ($('go').disabled) return; e.preventDefault(); $('go').click();
  });
  let picking = '';
  // 돈과 병사 수를 나란히 보인다. 먼저 찬 쪽을 주황으로 알리고, 남는 돈이 힘이 된다는 것을 이어서 말한다
  function purse(tier) {
    const over = left() < 0, poor = left() < Math.min(...G.usable.map((u) => u.price)), full = room() <= 0, any = slots.length > 0, bar = (name, now, top, end, say) => `<div class="fill${end ? ' end' : ''}"><div class="num"><b>${name}${end ? ` <em>${say}</em>` : ''}</b><span>${now} / ${top}</span></div><div class="bar"><b style="width:${Math.min(100, now / top * 100)}%"></b></div></div>`, way = G.Flag.reserve(G.Flag.full(flag, nowTribe())), st = R.reserve && R.reserve.auto && way.startPermille;
    const say = !any ? '추천 부대를 누르거나 빈칸을 채워요' : over || room() < 0 ? '넘친 만큼 병사를 줄이면 나갈 수 있어요' : tier ? `남은 눈꽃 ${left()}은 부대의 힘이 돼요 <i>${'★'.repeat(tier)}${'☆'.repeat(R.buff.maxTier - tier)}</i>` : left() ? `남은 눈꽃 ${left()}. 조금 더 남기면 부대가 세져요` : '눈꽃을 남기면 부대가 세져요';
    return `<div id="money">${bar('눈꽃', G.costOf(slots), R.army.seed, over || (any && poor && !full), over ? `${-left()} 넘쳐요` : '다 썼어요')}${bar('병사', G.countOf(slots), R.army.maxUnits, full, '꽉 찼어요')}</div><div class="row" id="buff"><span>${say}</span></div>${any && st ? `<p id="waves">${st / 10}%로 시작하고 나머지는 ${way.waves === 1 ? '늦게 한 번에' : way.waves === 2 ? '둘로 나눠' : '나눠서'}${way.latePermille ? ', 지친 채로' : ''} 와요${busy()}${slots.some((s) => D.byId[s[0]].hero) ? ` · <b class="much">${CROWN}영웅만 남으면 져요</b>` : ''}</p>` : ''}`;
  }
  // 손으로 써야 하는 스킬이 너무 많으면 알려만 준다
  const busy = () => { const n = slots.reduce((v, s) => v + G.skillsTaken(D.byId[s[0]], s[2]).filter((k) => !k.auto || (s[3] || []).includes(k.id)).length, 0); return ` · <b class="${n > 8 ? 'much' : ''}">손으로 쓰는 스킬 ${n}개${n > 8 ? '. 손이 바쁠 거예요' : ''}</b>`; };
  // 수 단추: 누르고 있으면 점점 빨리 바뀐다. 손을 떼기 전에 화면을 다시 그리므로 단추가 아니라 칸으로 기억한다. 같은 병종을 두 칸에 넣을 수 있어 병종 이름으로는 못 가른다
  let turning = null;
  function turn(s, d, first) { const i = slots.indexOf(s), id = s[0]; if (i < 0) return false; const n = d < 0 ? Math.max(first ? 0 : 1, s[1] + d) : s[1] + Math.min(d, room(), G.mostOf(id) - s[1], Math.floor(left() / D.byId[id].price)); if (n === s[1]) return false; s[1] = n; if (n <= 0) slots.splice(i, 1); U.setup(); return true; }
  function knob(b, s, d) {
    b.onclick = (e) => { if (e.detail === 0) turn(s, d, true); }; // 자판으로 누를 때
    b.onpointerdown = (e) => { if (e.button || b.disabled) return; const q = turning = { n: 0, at: e.pointerId, s, d }; q.timer = setTimeout(function more() { if (turning !== q) return; q.n++; if (turn(s, d * (q.n > 10 ? 2 : 1), false)) q.timer = setTimeout(more, 85); }, 380); };
  }
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => { const q = turning; if (!q || q.at !== e.pointerId) return; turning = null; clearTimeout(q.timer); if (k === 'pointerup' && !q.n) turn(q.s, q.d, true); });
  // 다 갖춘 내 부대를 엔진이 받는 모양으로. 덜 갖췄으면 null (방에서 부대를 낼 때 쓴다)
  U.army = (team = 0) => (G.valid(slots) ? G.pack(slots, buff, team, flag) : null);
  // 대기실에서 부대를 짜러 왔다. key: 'last', 저장 번호, 추천 부대의 id. 짜다 만 것이 있으면 그것부터 잇는다
  U.dress = (key, kin, left = null) => {
    only = kin || null; clock = left; if (!solo) solo = { slots, buff, flag }; flagOpen = false; const a = G.Box.get(key), p = G.PRESETS.find((q) => q.id === key); keyNow = key; lost = []; openKit = null;
    if (draft && draft.key === key && draft.kin === only) { slots = draft.slots; buff = draft.buff; flag = draft.flag; } else if (a) unpack(a); else if (p) { slots = copy(p.slots); buff = 'tough'; flag = p.flag || null; }
    U.setup();
  };
  // 짜던 것을 접고 대기실로. done 이면 이 부대를 쓴다
  U.undress = (done) => {
    const sure = done; if (!G.net.pick) return; if (done && buff === 'tough' && G.PRESETS.some((p) => p.id === keyNow && isPreset(p) && G.Flag.same(flag, p.flag, nowTribe()))) { done = false; keyNow = null; } // 추천 부대를 그대로 두고 나왔으면 그 추천 부대를 쓴다. '내가 짠 부대'를 만들지 않는다
    draft = done || keyNow === null ? null : { key: keyNow, kin: only, slots, buff, flag }; if (done) G.Box.remember(slots, buff, flag); $('picker').hidden = true;
    const pick = G.net.pick, army = done ? U.army(0) : null; if (solo) { slots = solo.slots; buff = solo.buff; flag = solo.flag; solo = null; } flagOpen = false; lost = []; openKit = null; mates = null; only = null; clock = null; pick(army, sure);
  };
  U.ready = () => G.valid(slots);
  // 랜덤으로 나온 종족의 부대를 짤 때 남은 시간(초). null 이면 시간 제한이 없다
  U.clock = (left) => { clock = left; const e = $('dressClock'); if (e) e.textContent = left === null ? '' : `${left}초`; };
  // 짜는 동안 방에 누가 있고 누가 준비했는지. list: [{ name, ready, me }], note: 방금 있었던 일
  U.mates = (list, note) => { mates = { list: list || (mates && mates.list) || [], note: note === undefined ? (mates && mates.note) || '' : note }; roll(); };
  function roll() { const e = $('mates'); if (e && mates) e.innerHTML = mates.list.map((q) => `<span class="${q.ready ? 'yes' : ''}"><b>${G.friends.esc(q.name)}</b>${q.me ? '나 · 짜는 중' : q.ready ? '골랐어요' : '고르는 중'}</span>`).join('') + (mates.note ? `<em role="status">${G.friends.esc(mates.note)}</em>` : ''); }
  // 저장한 부대: 마지막에 짠 부대와 이름 붙인 셋
  function shelf(say = '') {
    const box = $('picker'), sheet = el('div', 'sheet', `<div class="head"><h2>저장한 부대</h2><button class="ghost">닫기</button></div><p class="say" role="status">${say}</p><div id="shelf"></div>`), close = () => { box.hidden = true; refocus('shelf'); }, M = G.Box.read(), good = G.valid(slots);
    box.hidden = false; box.replaceChildren(sheet); picking = 'shelf'; sheet.querySelector('.ghost').onclick = close; box.onclick = (e) => { if (e.target === box) close(); };
    const told = (ok, t) => shelf(ok ? t : `${t} 다만 이 브라우저가 저장을 막아 두어서, 창을 닫으면 사라져요.`);
    // 되돌릴 수 없는 일은 한 번 더 누르게 한다
    const twice = (label, sure, fn) => { const b = el('button', '', label); b.onclick = () => { if (b.dataset.sure) { fn(); return; } b.dataset.sure = 1; b.textContent = sure; b.onblur = () => { delete b.dataset.sure; b.textContent = label; }; }; return b; };
    const line = (a, i) => {
      const row = el('div', `keep${a ? '' : ' none'}`, `<b class="no">${i < 0 ? '' : i + 1}</b><div class="what"></div><div class="do"></div>`), [, what, act] = row.children, input = () => { const e = el('input'); e.maxLength = 10; e.autocomplete = 'off'; e.setAttribute('aria-label', '부대 이름'); return e; };
      if (!a) {
        const e = input(), put = () => { if (good) told(G.Box.put(i, slots, buff, e.value, flag), '저장했어요.'); }, b = el('button', 'yes', '지금 부대 저장'); e.placeholder = `부대 ${i + 1}`; e.disabled = b.disabled = !good; b.onclick = put; e.onkeydown = (k) => { if (k.key === 'Enter' && !k.isComposing) { k.preventDefault(); put(); } };
        what.append(e, el('span', 'dim', good ? '비어 있어요' : '비어 있어요. 부대를 다 짜면 저장할 수 있어요')); act.append(b); return row;
      }
      const bad = G.Box.troubles(a), faces = el('div', 'faces', a.slots.map(([id, n]) => `<i>${D.byId[id] && G.usable.includes(D.byId[id]) ? face(id) : '<b class="gone">?</b>'}<span>${n}</span></i>`).join(''));
      if (i < 0) what.append(el('strong', '', '마지막에 짠 부대')); else { const e = input(); e.value = a.name; e.onchange = () => { G.Box.rename(i, e.value); e.value = G.Box.get(i).name; }; e.onkeydown = (k) => { if (k.key === 'Enter' && !k.isComposing) { k.preventDefault(); e.blur(); } }; what.append(e); }
      what.append(faces); if (bad.length) what.append(el('p', 'bad', `지금 규칙에 안 맞아요: ${bad.map(G.friends.esc).join(' · ')}`));
      const kin = T.of(a.slots), away = only ? kin !== only : kin === 'human', load = el('button', 'yes', away ? (only ? '다른 종족이에요' : '랜덤에서만 나와요') : bad.length ? '불러와 고치기' : '불러오기'); load.disabled = away; load.onclick = () => { unpack(a); box.hidden = true; picking = 'go'; U.setup(); }; act.append(load);
      if (i >= 0) { if (good) act.append(twice('지금 부대로 바꾸기', '정말 바꿀까요?', () => told(G.Box.put(i, slots, buff, a.name, flag), '바꿨어요.'))); act.append(twice('지우기', '정말 지울까요?', () => told(G.Box.drop(i), '지웠어요.'))); }
      return row;
    };
    const list = $('shelf'), last = only ? M.kin[only] || null : M.last; if (last) list.append(line(last, -1)); for (let i = 0; i < G.Box.MOST; i++) list.append(line(M.saved[i] || null, i)); const f = list.querySelector('button:not(:disabled)'); if (f) f.focus({ preventScroll: true });
  }
  U.setup = () => {
    const held = $('setup').hidden || !$('setup').firstElementChild ? null : (document.activeElement && document.activeElement.dataset.f) || picking; picking = '';
    const box = $('setup'); box.hidden = false; $('hud').hidden = true; $('result').hidden = true; $('help').hidden = $('lab').hidden = true; const scroll = box.scrollTop, tier = G.buffTier(slots), good = G.valid(slots), sheet = el('div', 'sheet'), dressing = !!G.net.pick; // 대기실에서 부대를 꾸미러 왔다
    sheet.innerHTML = `${dressing ? `<div class="head"><h1>${only ? `${T.name(only)} ` : ''}부대 짜기</h1><div id="mates"></div>${only ? '<strong id="dressClock"></strong>' : ''}</div><p class="lead">${only ? (clock === null ? '랜덤으로 나온 종족이에요. 이 종족의 병종으로만 짜요.' : '이 종족의 병종으로만 짜요. 시간이 다 되면 지금 짠 부대로 싸워요.') : '친구에게는 싸움이 시작될 때까지 보이지 않아요.'}</p>` : '<div class="head"><h1>1:1 조작 연습</h1><label id="called">이름 <input maxlength="10" autocomplete="off" spellcheck="false" placeholder="안 적어도 돼요" data-f="called"></label><div class="seg" id="mode"><button id="friends">← 대기실로</button></div></div><p class="lead">부대를 고르고, 눈밭의 상대를 모두 쓰러뜨리면 이겨요. 상대가 누구를 데려왔는지는 만나 봐야 알아요.</p>'}
      <div class="cols"><section><div id="left"><h2>추천 부대</h2><div id="presets"></div></div></section><section><div class="head mine"><h2>내 부대</h2>${flagChip()}<button id="bookB" data-f="book">스킬 도감</button><button id="shelfB" data-f="shelf">저장한 부대 ▸</button></div>${lost.length ? `<p id="lost">안 맞던 것: ${lost.map(G.friends.esc).join(' · ')}</p>` : ''}<div id="slots"></div>
      ${purse(tier)}</section></div>
      <div id="start">${dressing ? '<button class="ghost" id="back">' + (only ? '부대 고르기로' : '방으로 돌아가기') + '</button>' : '<div class="row"><span>상대 솜씨</span><label id="level"><input type="range" min="0" step="1" aria-label="상대 솜씨"><b></b></label></div><div class="row"><span>맵</span><div id="maps"></div></div><div class="seg" id="gifts"></div>'}<button class="big" id="go" data-f="go">${dressing ? (only ? '이 부대로 싸우기' : '이 부대로 하기') : '바로 싸우기'}<span class="key">Enter</span></button></div>`;
    box.replaceChildren(sheet); box.scrollTop = scroll; roll(); U.clock(clock); $('shelfB').onclick = () => shelf(); $('bookB').onclick = () => G.Book.open(openKit ? openKit[0] : nowTribe()); if (G.Flag.on) { $('flagB').onclick = () => { flagOpen = !flagOpen; openKit = null; note0 = ''; U.setup(); }; $('flagB').tip = '<div><strong>진영 깃발</strong><p>부대 모두에게 들어요. 안 골라도 기본 깃발을 들고 나가요</p></div>'; }
    if (!flagOpen && !openKit) tribeBar(); for (const p of G.PRESETS) { if ((p.tribe || 'snow') !== nowTribe()) continue; if (flagOpen || openKit && slots.includes(openKit)) break; const b = tag(el('button', 'preset', `<span class="hand">${HAND[p.hand]}</span><strong>${p.name}</strong><p>${p.say}</p><div class="who">${G.cardOrder(p.slots.map((s) => s[0])).map((i) => `<i>${face(p.slots[i][0])}<span>${p.slots[i][1]}</span></i>`).join('')}</div>`), `preset:${G.PRESETS.indexOf(p)}`); b.setAttribute('aria-pressed', isPreset(p)); b.onclick = () => { if (!isPreset(p)) flag = p.flag || null; slots = copy(p.slots); lost = []; U.setup(); }; $('presets').append(b); }
    const line = G.cardOrder(slots.map((s) => s[0])); // 전투 화면의 카드와 같은 차례
    const alone = slots.length > 0 && slots.every((s) => D.byId[s[0]].hero); // 영웅만 골랐다
    const rows = line.slice(), last = rows.length && D.byId[slots[rows[rows.length - 1]][0]].hero ? rows.pop() : -1; if (last >= 0) rows[R.army.slots - 1] = last; // 영웅은 늘 마지막 칸
    for (let k = 0; k < R.army.slots; k++) {
      const i = rows[k] ?? -1, s = slots[i]; if (!s) { const b = tag(el('button', `slot empty${alone ? ' need' : ''}`, alone && !$('slots').querySelector('.empty') ? '+ 함께 싸울 병종을 골라요' : '+ 병종 더하기'), $('slots').querySelector('.empty') ? `empty${k}` : 'empty'); b.onclick = () => pickUnit(slots.length); $('slots').append(b); continue; }
      const u = D.byId[s[0]], worn = G.runesTaken(u, s[4]), row = el('div', `slot${u.hero ? ' hero' : ''}${openKit === s ? ' open' : ''}`, `<button class="who"><b class="no">${k + 1}</b>${face(u.id)}</button><div class="has"><div><strong>${u.name}</strong><button class="wear">${worn.map(G.runeIcon).join('')}</button></div></div><div class="picks"></div><div class="step">${u.hero ? `<em>${CROWN}하나뿐</em>${u.noReturn ? '<em>부활하지 않아요</em>' : ''}<b class="cost num">${u.price}</b><button class="max">빼기</button>` : `<button aria-label="${u.name} 빼기">−</button><b class="num">${s[1]}</b><button aria-label="${u.name} 더하기">+</button><button class="max">가득</button>`}</div>`), most = Math.min(room(), G.mostOf(u.id) - s[1], Math.floor(left() / u.price)), [who, , , step] = row.children, [minus, , plus, max] = step.children;
      who.tip = `<div><strong>${u.name}</strong><p>${G.say(u.id)}</p>${edgeSay(u.id)}<p class="how">누르면 다른 병종으로 바꿔요</p></div>`; who.setAttribute('aria-label', `${u.name} 바꾸기`); const wear = tag(row.querySelector('.wear'), `wear:${i}`); wear.setAttribute('aria-label', `${u.name} 꾸미기`); wear.onclick = () => { openKit = s; flagOpen = false; note0 = worn[0] ? `rune:${worn[0].id}` : ''; U.setup(); };
      tag(who, `who:${i}`); who.onclick = () => pickUnit(i); kits(row, u, s, i); if (u.hero) { const b = tag(row.querySelector('.max'), `minus:${i}`); b.onclick = () => { slots.splice(i, 1); U.setup(); }; $('slots').append(row); continue; }
      tag(minus, `minus:${i}`); tag(plus, `plus:${i}`); tag(max, `max:${i}`); knob(minus, s, -1); knob(plus, s, 1); plus.disabled = max.disabled = most < 1; plus.style.opacity = max.style.opacity = most < 1 ? 0.4 : 1; max.onclick = () => { s[1] += most; U.setup(); }; $('slots').append(row);
    }
    if (flagOpen) dressFlag(); else if (openKit && slots.includes(openKit)) dress(openKit); else openKit = null;
    if (tier) { const seg = el('div', 'seg'); for (const k in BUFF) { const b = tag(el('button', '', `${BUFF[k][0]} +${Math.round(R.buff[BUFF[k][1]][tier - 1] / 10)}%`), `buff:${k}`); b.setAttribute('aria-pressed', buff === k); b.onclick = () => { buff = conf.buff = k; G.save(); U.setup(); }; seg.append(b); } $('buff').append(seg); }
    if (dressing) $('back').onclick = () => U.undress(false); else { nameBox($('called').lastElementChild); $('friends').onclick = () => { G.save(); mark(); G.friends.show(); }; for (const o of window.SnowMapPick.list) { const b = tag(el('button', '', `${window.SnowMapPick.pic(o.id)}<span>${o.name}</span>`), `map:${o.id}`); b.setAttribute('aria-pressed', conf.map === o.id); b.tip = `<div><strong>${o.name}</strong><p>${o.say}</p></div>`; b.onclick = () => { conf.map = o.id; G.save(); U.setup(); }; $('maps').append(b); } const lv = $('level'), bar = lv.firstChild, say = () => { const l = G.LEVELS[bar.value]; lv.lastChild.textContent = l.name; lv.tip = `<div><p>${l.say}</p></div>`; bar.setAttribute('aria-valuetext', l.name); }; bar.max = G.LEVELS.length - 1; bar.value = Math.max(0, G.LEVELS.findIndex((l) => l.id === conf.level)); bar.oninput = () => { conf.level = G.LEVELS[bar.value].id; say(); G.save(); }; say(); gifts(); }
    $('go').disabled = !good; $('go').onclick = () => { G.save(); if (G.net.pick) { U.undress(true); return; } mark(); lost = []; G.begin({ slots: slots.map((s) => s.slice()), buff, flag }); };
    if (held) refocus(held); else if (held === null) focus('preset:0');
  };
  // 하늘 선물을 켜고 끄는 단추 하나. 누를 때마다 바뀐다
  function gifts() {
    const on = G.gifts(), e = tag(el('button', '', `${G.Items.GIFT}<span>하늘 선물<b>${on ? '켬' : '끔'}</b></span>`), 'gifts'); e.setAttribute('aria-pressed', on); e.tip = '<div><strong>하늘 선물</strong><p>싸우는 동안 가끔 선물이 내려와요. 병사를 그리로 보내면 집어요</p></div>';
    e.onclick = () => { conf.items = !on; G.save(); gifts(); focus('gifts'); }; $('gifts').replaceChildren(e);
  }
  // 이름 칸. 대기실과 같은 저장값이다. 화면을 다시 그리면 누르던 단추가 사라지므로, 적는 동안 영웅의 얼굴만 바꿔 끼운다
  function nameBox(e) {
    e.value = G.friends.myName();
    e.oninput = () => { G.friends.rename(e.value); const src = V.face('rabbitHero', G.COLOR.me, myLook()); for (const q of $('setup').querySelectorAll('.heroFace')) if (q.src !== src) q.src = src; };
    e.onkeydown = (k) => { if (k.key === 'Enter' && !k.isComposing) { k.preventDefault(); k.stopPropagation(); e.blur(); } };
  }
  // 추천 부대를 그대로 쓴 것이 아니면 마지막에 짠 부대로 기억한다
  const mark = () => { if (G.valid(slots) && !G.PRESETS.some((p) => isPreset(p) && G.Flag.same(flag, p.flag, nowTribe()))) G.Box.remember(slots, buff, flag); };
  function segment(box, items, get, set) { box.replaceChildren(); for (const [v, label, title] of items) { const b = tag(el('button', '', label), `seg:${box.id}:${v}`); if (title) b.tip = `<div><p>${title}</p></div>`; b.setAttribute('aria-pressed', get() === v); b.onclick = () => { set(v); segment(box, items, get, set); focus(b.dataset.f); }; box.append(b); } }
  // 꾸미기: 추천 묶음은 한 번 누르면 끝이고, '직접'을 누르면 왼쪽 추천 부대 자리에 그 칸의 스킬과 룬이 펼쳐진다. 칸들은 제자리에 있다
  // 왕관은 영웅의 표시다. 영웅에게 센 스킬이라는 말은 설명 상자가 한다
  const CROWN = '<svg class="crown" viewBox="0 0 24 24"><path d="M3 19h18l1.5-12-6 4L12 4 7.500 11l-6-4z"/></svg>'; let openKit = null;
  const same = (l, ids) => l.length === ids.length && l.every((o, k) => (o.id || o) === ids[k]);
  const wears = (u, s, k) => same(G.skillsTaken(u, s[2]), k.skills) && same(G.runesTaken(u, s[4]), k.runes.filter(Boolean));
  let note0 = ''; // 꾸미기에서 마지막에 누른 것. 다시 그려도 그 설명이 남는다
  // 비어 있는 스킬 자리. 고를 것이 남아 있을 때만 센다
  const MORE = ['', '하나 더 고를 수 있어요', '둘 더 고를 수 있어요'], spareOf = (u, s) => Math.max(0, Math.min(u.skillSlots || 1, G.skillsOf(u).length) - G.skillsTaken(u, s[2]).length);
  // 한 칸의 스킬 줄과 추천 묶음. 묶음 이름 아래에는 다른 묶음과 갈리는 것(스킬, 같으면 고유 룬)과 룬 그림을 적는다
  function kits(row, u, s, i) {
    const list = G.kitsOf(u), box = row.querySelector('.picks'), has = row.querySelector('.has'), open = openKit === s;
    G.skillsTaken(u, s[2]).forEach((sk, k) => { const line = el('div', 'load', `<span data-skill="${u.id}/${sk.id}/${I.keyName.skill(k)}/${G.runesTaken(u, s[4]).map((q) => q.id).join('+')}"><b>${I.keyName.skill(k)}</b> ${sk.name}</span>`); if (sk.auto) line.append(gear(sk, s, i)); has.append(line); });
    const spare = spareOf(u, s); if (spare) { const add = tag(el('button', 'load more', `<b>${I.keyName.skill(G.skillsTaken(u, s[2]).length)}</b> ${MORE[spare]} ▸`), `more:${i}`); add.onclick = () => { openKit = s; flagOpen = false; note0 = ''; U.setup(); }; has.append(add); }
    list.forEach((k, n) => {
      const sk = G.skillsTaken(u, k.skills), runes = G.runesTaken(u, k.runes), split = list.some((o) => o.skills.join() !== k.skills.join()), own = runes.find((r) => r.kind === 'own'), b = tag(el('button', 'kit', `<strong>${k.name}</strong><small>${runes.map(G.runeIcon).join('')}<span>${split || !own ? sk[0].name : own.name}</span></small>`), `kit${n}:${i}`);
      b.tip = `<div><strong>${k.name}</strong>${sk.map((o, q) => `<p><b class="key">${I.keyName.skill(q)}</b> ${o.name}: ${G.skillSay(o, runes)} ${G.heroSay(o)}</p>`).join('')}${runes.map((r) => `<p>${G.runeIcon(r)} ${r.name}: ${r.use}</p>`).join('')}</div>`; b.setAttribute('aria-pressed', wears(u, s, k)); b.onclick = () => { s[2] = n ? k.skills.slice() : undefined; s[4] = n ? k.runes.slice() : undefined; U.setup(); }; box.append(b);
    });
    const own = tag(el('button', 'own', `${list.some((k) => wears(u, s, k)) ? '직접' : '내가 고름'} ${open ? '닫기' : '▸'}`), `own:${i}`); own.setAttribute('aria-expanded', open); own.onclick = () => { openKit = open ? null : s; flagOpen = false; note0 = ''; U.setup(); }; box.append(own);
  }
  // 저절로 쓰는 스킬에만 붙는 톱니: 눌러서 끈 채로 나간다. 싸우는 동안에는 스킬 단추를 오른쪽 클릭해 바꾼다
  function gear(sk, s, i) {
    const off = (s[3] || []).includes(sk.id), b = tag(el('button', 'gear', `${svg('gear')}${off ? '손으로' : '저절로'}`), `gear-${sk.id}:${i}`); b.setAttribute('aria-pressed', !off); b.setAttribute('aria-label', `${sk.name} 저절로 쓰기`); b.tip = `<div><strong>${sk.name}</strong><p>${off ? '내가 글쇠를 누를 때만 써요' : `${G.autoSay(sk)} 써요`}</p><p class="how">누르면 바뀌어요</p></div>`;
    b.onclick = () => { s[3] = off ? s[3].filter((id) => id !== sk.id) : (s[3] || []).concat(sk.id); U.setup(); }; return b;
  }
  // 진영 깃발: '내 부대' 옆의 단추 하나. 누르면 왼쪽 추천 부대 자리에 펼쳐진다
  function flagChip() { if (!G.Flag.on) return ''; const f = G.Flag.full(flag, nowTribe()); return `<button id="flagB" data-f="flag" aria-expanded="${flagOpen}" aria-label="진영 깃발 고르기">${G.Flag.icon(G.Flag.big(f.big))}${G.Flag.big(f.big).name}${f.small.map((id) => G.runeIcon(G.runeById(id))).join('')} ${flagOpen ? '닫기' : '▸'}</button>`; }
  function dressFlag() {
    const f = G.Flag.full(flag, nowTribe()), box = $('left'), note = el('div', 'note'), pick = (o) => { flag = conf.flag = Object.assign(f, o); G.save(); U.setup(); }; box.innerHTML = '<div class="head"><h2>진영 깃발</h2></div>'; const shut = tag(el('button', 'ghost', '추천 부대 보기'), 'shut'); shut.onclick = () => { flagOpen = false; U.setup(); focus('flag'); }; box.firstElementChild.append(shut);
    const part = (title, cls) => { const p = el('div', 'part', `<h3>${title}</h3><div class="picks ${cls}"></div>`); box.append(p); return p.lastElementChild; }, put = (p, r, on, html, fn) => { const b = tag(el('button', '', html), `flag:${r.id}`); b.setAttribute('aria-pressed', on); b.onmouseenter = b.onfocus = () => { note.innerHTML = G.Tip.rune(r.id); }; b.onclick = () => { note0 = r.id; fn(); }; p.append(b); };
    { const p = part('깃발 하나를 골라요. 싸움이 시작되면 상대에게도 보여요', 'skills flagset'); for (const r of G.Flag.listFor(nowTribe())) put(p, r, f.big === r.id, `${G.Flag.icon(r)}<span><strong>${r.name}</strong><small>${G.Flag.why(r)}</small></span>`, () => pick({ big: r.id })); }
    { const p = part(`부대 모두가 낄 룬 ${G.Flag.list.smallSlots}개를 골라요`, 'runes'); for (const r of G.Flag.list.small) put(p, r, f.small.includes(r.id), `${G.runeIcon(r)}<span>${r.name}</span>`, () => pick({ small: G.Flag.put(f, r.id) })); }
    note.innerHTML = G.Tip.rune(note0 && G.runeById(note0) ? note0 : f.big); box.append(note);
  }
  // 한 칸을 직접 꾸미는 자리. 스킬은 꽉 찼으면 마지막 자리만 바뀌고(무엇이 빠졌는지 알린다), 낀 것을 누르면 Q 와 자리를 맞바꾼다. 룬은 누르면 같은 자리의 것과 바뀐다
  let swap = null; // 방금 무엇이 무엇과 바뀌었나
  function dress(s) {
    const u = D.byId[s[0]], l = G.skillsOf(u), most = Math.min(u.skillSlots || 1, l.length), now = G.skillsTaken(u, s[2]), worn = G.runesTaken(u, s[4]), L = G.runesOf(u), box = $('left'), note = el('div', 'note');
    box.innerHTML = `<div class="head"><h2>${face(u.id)}${u.name} 꾸미기</h2></div>`; const shut = tag(el('button', 'ghost', '추천 부대 보기'), 'shut'); shut.onclick = () => { openKit = null; U.setup(); }; box.firstElementChild.append(shut);
    const part = (title) => { const p = el('div', 'part', `<h3>${title}</h3><div class="picks"></div>`); box.append(p); return p.lastElementChild; }, notes = {}, tell = (b, key, html) => { notes[key] = html; b.onmouseenter = b.onfocus = () => { note.innerHTML = html; }; b.addEventListener('click', () => { note0 = key; }, true); };
    const cut = swap && swap.s === s && now.includes(swap.sk) && !now.includes(swap.gone) ? swap : null;
    { const p = part(cut ? `<b class="more" role="status">${cut.key}: ${cut.gone.name} → ${cut.sk.name}</b>${most > 1 ? ' · 낀 것을 누르면 Q 로 와요' : ''}` : l.length <= most && !spareOf(u, s) ? (l.length > 1 ? '스킬. 누른 것이 Q 로 와요' : '스킬') : `스킬 ${most}개를 골라요${spareOf(u, s) ? ` · <b class="more">${MORE[spareOf(u, s)]}</b>` : most > 1 ? ' · 낀 것을 누르면 Q 로 와요' : ''}`); p.classList.add('skills'); for (const sk of l) {
      const at = now.indexOf(sk), key = at >= 0 ? I.keyName.skill(at) : '', b = tag(el('button', G.beatsHero(sk) ? 'king' : '', `<strong>${key ? `<b class="key">${key}</b> ` : ''}${sk.name}</strong><small>${cut && cut.gone === sk ? '방금 빠졌어요' : G.skillWhy(sk, worn)}</small>`), `skill:${sk.id}`); if (cut && cut.gone === sk) b.classList.add('gone'); b.setAttribute('aria-pressed', at >= 0); tell(b, `skill:${sk.id}`, G.Tip.skillNote(sk, key, worn) + (sk.auto ? `<p class="how">${(s[3] || []).includes(sk.id) ? '지금은 손으로 써요' : `${G.autoSay(sk)} 써요`}. 칸의 톱니로 바꿔요</p>` : ''));
      b.onclick = () => { if (l.length < 2) return; let ids = now.map((o) => o.id); if (at >= 0) { ids[at] = ids[0]; ids[0] = sk.id; swap = null; } else { const gone = ids.length >= most ? now[ids.length - 1] : null; if (gone) ids.pop(); ids.push(sk.id); swap = gone && { s, gone, sk, key: I.keyName.skill(ids.length - 1) }; } s[2] = ids; U.setup(); }; p.append(b);
    } }
    const runes = (title, list, at) => { if (!list.length) return; const p = part(title); p.classList.add('runes'); for (const r of list) { const on = worn.some((o) => o.id === r.id), b = tag(el('button', '', `${G.runeIcon(r)}<span>${r.name}</span>`), `rune:${r.id}`); b.setAttribute('aria-pressed', on); tell(b, `rune:${r.id}`, G.Tip.rune(r.id)); b.onclick = () => { const ids = [null, null]; for (const o of worn) ids[o.kind === 'own' ? 0 : 1] = o.id; ids[at] = r.id; s[4] = ids; U.setup(); }; p.append(b); } };
    runes(`${u.name}만의 룬`, L.own, 0); runes('누구나 끼는 룬', L.common, 1); note.innerHTML = notes[note0] || notes[`skill:${(now[0] || l[0]).id}`]; box.append(note);
  }
  // 병종 고르기
  const dps = (u) => { const a = u.attack, x = a.damage ? a : u.alt; return a.kind === 'explode' ? 1 : a.kind === 'ram' ? 0.75 : x && x.damage ? clamp(x.damage / Math.max(12, x.cooldown) * 30 / 21, 0.08, 1) : 0.05; };
  // 상성: 고를 때는 그림 셋씩, 설명 상자에는 이름으로
  const edges = (id) => [['up', '▲', G.strong(id)], ['down', '▼', G.weak(id)]].filter((q) => q[2].length);
  const edgeRow = (id) => { const l = edges(id); return l.length ? `<span class="edge">${l.map(([c, m, who]) => `<b class="${c}">${m}</b>${who.slice(0, 3).map((q) => face(q)).join('')}`).join('')}</span>` : ''; };
  const edgeSay = (id) => edges(id).map(([c, m, who]) => `<p><b class="${c}">${m} ${c === 'up' ? '강한 상대' : '약한 상대'}</b> ${who.map(name).join(', ')}</p>`).join('');
  function pickUnit(i) {
    const box = $('picker'), sheet = el('div', 'sheet', '<div class="head"><h2>누구를 데려갈까요?</h2><button class="ghost">닫기</button></div><div id="units"></div>'); box.hidden = false; box.replaceChildren(sheet); picking = (document.activeElement && document.activeElement.dataset.f) || ''; const close = () => { box.hidden = true; refocus(picking); }; sheet.querySelector('.ghost').onclick = close; box.onclick = (e) => { if (e.target === box) close(); };
    const free = left() + (slots[i] ? slots[i][1] * D.byId[slots[i][0]].price : 0), space = room() + (slots[i] ? slots[i][1] : 0);
    const mine = i < slots.length && slots.length === 1 ? D.tribeOf(slots[0][0]) : nowTribe();
    for (const u of G.usable) {
      if (D.tribeOf(u.id) !== mine) continue;
      const most = Math.min(space, G.mostOf(u.id), Math.floor(free / u.price)), taken = u.hero && slots.some((s, k) => k !== i && s[0] === u.id), bar = (v) => `<i style="--v:${Math.round(clamp(v, 0.04, 1) * 100)}%"></i>`, b = el('button', `unit${u.hero ? ' hero' : ''}`, `${face(u.id)}<span><strong>${u.name}</strong>${u.hero ? `<em>${CROWN}하나뿐</em>` : ''}${u.noReturn ? '<em>부활하지 않아요</em>' : ''}<span class="cost num">${u.price}</span><small>${G.say(u.id)}</small><span class="dots">체력${bar(u.hero ? 1 : u.body.hp / 260)}공격${bar(dps(u))}거리${bar(Math.sqrt((u.attack.range || u.attack.radius || 0.4) / 30))}빠르기${bar(u.body.speed / 6)}</span>${edgeRow(u.id)}</span>`); b.tip = `<div><strong>${u.name}</strong><p>${G.say(u.id)}</p>${edgeSay(u.id)}</div>`;
      b.disabled = taken || most < 1; if (b.disabled) b.querySelector('small').innerHTML = `<b class="why">${taken ? '이미 데려가요. 한 부대에 하나뿐이에요' : space < 1 ? `자리가 꽉 찼어요 (${R.army.maxUnits}명까지)` : free < u.price ? `눈꽃이 ${u.price - free} 모자라요. 다른 병종을 줄이면 살 수 있어요` : '더 데려갈 수 없어요'}</b>`; b.onclick = () => { slots[i] = [u.id, Math.max(1, Math.min(most, Math.round(R.army.seed * 1.1 / R.army.slots / u.price), Math.ceil(R.army.maxUnits * 1.5 / R.army.slots)))]; picking = `who:${i}`; box.hidden = true; U.setup(); }; $('units').append(b);
    }
    { const b = $('units').querySelector('button:not(:disabled)'); if (b) b.focus({ preventScroll: true }); }
    if (slots[i]) { const b = el('button', 'ghost', '이 칸 비우기'); b.style.marginTop = '10px'; b.onclick = () => { slots.splice(i, 1); picking = 'empty'; box.hidden = true; U.setup(); }; sheet.append(b); }
  }

  // ───────── 전투 중 ─────────
  let cards = [], spells = [];
  function button(cls, html, title, fn) { const b = el('button', cls, html); b.tip = `<div><p>${title}</p></div>`; b.setAttribute('aria-label', title); b.onclick = fn; b.oncontextmenu = (e) => e.preventDefault(); return b; }
  // 전투 중의 단추는 누르는 순간 듣는다(손가락을 떼기를 기다리지 않는다)
  function quick(cls, html, title, fn) { const b = el('button', cls, html); b.tip = `<div><p>${title}</p></div>`; b.setAttribute('aria-label', title); b.tabIndex = -1; b.onpointerdown = (e) => { if (e.button) return; e.preventDefault(); e.stopPropagation(); I.shift = e.shiftKey; fn(e); }; b.oncontextmenu = (e) => e.preventDefault(); return b; }
  // 시계 옆의 깃발. 시작하고 4초 동안은 이름까지 크게 보인다
  let flagT = 0; function banners() {
    const b = G.battle, me = V.player, N = G.Flag; for (const [id, ours] of [['flagUs', true], ['flagThem', false]]) $(id).innerHTML = N.on ? N.shown(b, me, ours) : ''; clearTimeout(flagT);
    const l = N.on && b.now < 60 ? [N.shown(b, me, true, true), N.shown(b, me, false, true)] : [], up = $('flagsUp'); up.hidden = !l.some(Boolean); if (up.hidden) return; up.innerHTML = `<i>우리</i>${l[0] || '깃발 없음'}<i>상대</i>${l[1] || '깃발 없음'}`; flagT = setTimeout(() => { up.hidden = true; }, 4000);
  }
  U.battle = () => {
    leadOpen = null; leadKey = ''; $('wave').onclick = () => { if ($('wave').classList.contains('pick')) leadOpen = $('lead').hidden; }; $('wave').tip = '<div><strong>오는 중인 예비대</strong><p>누르면 다음에 누구를 먼저 부를지 골라요</p></div>';
    banners(); G.Flag.raise(G.battle, V.player); hush(); warned = 0; might = G.battle.stormMight(V.player); fallen = []; leaned = ''; for (const k in saidAt) delete saidAt[k]; calm(); waveKey = ''; $('waveKing').replaceChildren(); killKey = ''; spellKey = ''; fewSaid = false; told.clear(); shown = luck = null; $('hint').hidden = true; $('setup').hidden = $('result').hidden = $('picker').hidden = true; $('hud').hidden = false; $('hud').classList.remove('watch'); $('watch').hidden = true; cards = []; const box = $('squads'); box.replaceChildren(); const P = G.battle.players[V.player];
    const add = (slot, img, key, title) => { const s = el('div', 'squad'), c = quick('card', `${key ? `<span class="key">${key}</span>` : ''}${img}<svg class="guard" viewBox="0 0 24 24">${ICON.hold}</svg><span class="do"></span><span class="n num"></span><span class="more num"></span><span class="hp"><b></b></span>`, title, (e) => I.squad(slot, e.shiftKey ? 'flip' : undefined)); s.append(c); const o = { slot, s, c, n: c.querySelector('.n'), more: c.querySelector('.more'), do: c.querySelector('.do'), hp: c.querySelector('.hp b'), last: 0, hurt: -9999, began: -9999 }; cards.push(o); box.append(s); return o; };
    const dots = (o, slot) => { o.dots = I.skillsOf(slot).map((sk) => ({ sk, e: el('i') })); const d = el('span', 'lights'); d.append(...o.dots.map((q) => q.e)); o.c.append(d); }; // 스킬마다 점 하나. 켜지면 준비됐다
    add('all', `<svg viewBox="0 0 24 24" class="crowd">${ICON.all}</svg>`, I.keyName.all.replace('Ctrl+', '^'), `부대 전체 고르기 (${I.keyName.all}). 두 번 누르면 부대로 화면`);
    I.cards.forEach((i) => { const s = P.slots[i], no = I.noOf(i), o = add(i, face(s.unit), String(no), `${name(s.unit)} 고르기 (${no}). 두 번 누르면 그 부대로 화면. 화살표 옆 수는 나중에 캠프로 올 병사`); o.no = no; o.key = o.c.querySelector('.key'); dots(o, i); });
    if (P.guide >= 0) { const o = add('guide', face('scout') + `<svg class="flag" viewBox="0 0 24 24"><path d="M6 22V3" stroke="#8a5a34" stroke-width="3"/><path d="M7 3h14l-4 5 4 5H7z" fill="#1f55d8" stroke="#1d2a4d" stroke-width="1.5"/></svg>`, String(I.guideNo), `길잡이 펭귄 고르기 (${I.guideNo}). 가만두면 부대를 따라다니며 숨은 적을 찾아요. 상대 깃발에 5초 붙이면 뽑아 와서 내 진영으로 꽂을 수 있어요`); o.no = I.guideNo; o.key = o.c.querySelector('.key'); o.s.classList.add('scout'); dots(o, 'guide'); }
    const tags0 = el('div', ''); tags0.id = 'groups'; box.append(tags0); tags = null;
    // 명령 칸: 맨 위는 앞에 선 병종의 스킬, 그 아래 명령 글쇠, 맨 아래 가장 큰 전진과 후퇴
    const A = I.act, C = $('cmds'), who = quick('', '<span></span><small></small>', '앞에 설 병종 바꾸기 (Tab, 거꾸로는 Shift+Tab)', () => (I.picked().length ? I.nextFront(1) : I.gather())); who.id = 'front'; C.replaceChildren(who); spells = [];
    for (let k = 0; k < I.SKILLS; k++) { const b = el('button', 'skill', `<span class="digit">${I.keyName.skill(k)}</span><span class="cool"></span><span class="name"></span><span class="rdy num"></span><svg class="aims" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/></svg><span class="auto">자동</span><svg class="tick" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 12V5"/></svg>`); b.tabIndex = -1; I.bindSkill(b, k); C.append(b); spells.push({ b, cool: b.querySelector('.cool'), name: b.querySelector('.name'), rdy: b.querySelector('.rdy'), auto: b.querySelector('.auto'), sk: null }); }
    const cmd = (k, label, key, title, fn, cls = '') => { const b = quick(`cmd ${cls}`, `${key ? `<span class="key">${key}</span>` : ''}${svg(k)}<span>${label}</span>`, key ? `${title} (${key})` : title, fn); b.dataset.k = k; C.append(b); };
    cmd('amove', '공격', 'A', '누른 다음 갈 곳을 왼쪽 클릭해요. 가다가 적을 만나면 싸워요. 적을 누르면 그 적만 공격해요', () => I.aimAt('amove')); cmd('stop', '멈춰', 'S', '하던 일을 그만두고 서요', A.stop); cmd('hold', '지켜', 'H', '쫓지 않고 닿는 적만 때려요. 다른 명령을 내리면 풀려요', A.hold);
    cmd('patrol', '순찰', 'P', '누른 다음 왼쪽 클릭한 곳까지 오가며, 적을 만나면 싸워요', () => I.aimAt('patrol')); cmd('move', '이동', 'M', '누른 다음 갈 곳을 왼쪽 클릭해요. 가는 동안 싸우지 않아요. 오른쪽 클릭과 같아요', () => I.aimAt('move')); cmd('spread', '흩어져', '', '벌려 서면 포탄에 덜 맞아요. 켜져 있을 때 누르면 모여요', A.loose);
    cmd('go', '전진', '', '적을 찾아가며 싸워요. 마지막 적까지 스스로 찾아가요', I.go, 'main'); cmd('retreat', '후퇴', '', '고른 병사가 캠프로 달아나요. 모두 물러나려면 먼저 모두 고르세요(' + I.keyName.all + ')', A.retreat, 'main'); cmd('pilot', '부관에게<br>맡기기', '', '부관에게 잠시 지휘를 맡겨요. 다시 누르면 내가 지휘해요. 맡긴 채로 손으로 명령하면 그 병사는 잠시 내 말을 따라요', () => G.pilot.set(!G.pilot.on), 'main');
    $('aimBar').querySelector('button').onclick = I.cancel; $('paused').onclick = () => U.pause(false); tools(); layout(); if (document.activeElement) document.activeElement.blur(); U.dirty = true; hint();
  };
  // 전체 화면: 스타크래프트처럼 마우스를 화면 끝에 대고 있는 동안 계속 움직인다. 창에서는 마우스가 밖으로 나가면 잠깐 뒤에 멈춘다
  // Esc 는 겨누기를 그만두는 글쇠라, 막을 수 있는 브라우저에서는 길게 눌러야 전체 화면이 풀리게 한다
  const full = () => { const d = document; if (d.fullscreenElement) { d.exitFullscreen(); return; } d.documentElement.requestFullscreen().then(() => { if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock(['Escape']).catch(() => {}); }).catch(() => U.toast('이 브라우저에서는 전체 화면을 못 켜요')); };
  document.addEventListener('fullscreenchange', () => { if (!$('hud').hidden) tools(); });
  function tools() {
    const T = $('tools'); T.replaceChildren(button('tool', '?', '조작법 (F1)', () => U.help()), button('tool', svg(conf.sound ? 'sound' : 'mute'), '소리', () => { conf.sound = !conf.sound; G.save(); tools(); }), button('tool', svg('lab'), '보기 설정과 시험 도구', () => U.lab())); if (document.fullscreenEnabled) T.prepend(button('tool', svg(document.fullscreenElement ? 'unfull' : 'full'), document.fullscreenElement ? '전체 화면 끄기' : '전체 화면. 마우스를 화면 끝에 대고 있으면 계속 움직여요', full));
  }
  // 단추가 가리는 만큼 카메라의 한가운데를 옮긴다
  function layout() { if ($('hud').hidden) return; const top = (id) => $(id).getBoundingClientRect().top; W.inset = { t: 56, b: Math.round(W.h - Math.min(top('squads'), top('cmds'))) + 4, l: 0, r: 0 }; W.place(); V.miniSize(); V.resize(); seatTags(); document.documentElement.style.setProperty('--cmds', $('cmds').offsetHeight + 'px'); }
  U.layout = layout; addEventListener('resize', () => { layout(); V.resize(); });

  const DO = { idle: '대기', move: '이동', drive: '이동', amove: '진격', patrol: '순찰', attack: '공격', hold: '지킴', follow: '따름', cast: '스킬', return: '복귀', wall: '공격' };
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const soon = (w) => (w > 99 * SPS ? mmss(Math.ceil(w / SPS)) : `${Math.ceil(w / SPS)}초`);
  // 다음 예비대에 누구를 먼저 부를까. '오는 중' 줄을 누르면 열리고, 몇 명 안 남아 물러났을 때는 저절로 열린다. 고른 뒤에도 다시 바꿀 수 있다
  let leadOpen = null, leadKey = ''; // leadOpen: 직접 여닫았으면 참/거짓
  function leadRow(b, first) {
    const p = b.players[V.player], left = b.units.filter((u) => u.owner === V.player && u.inReserve && !u.coming && !u.hero && !u.again), can = !b.over && new Set(left.map((u) => u.wave)).size > 1 && first > 4 * SPS, came = b.units.filter((u) => u.owner === V.player && !u.guide && !u.hero && !u.inReserve), few = came.filter((u) => u.alive).length <= came.length * 0.35;
    $('wave').classList.toggle('pick', can); const open = can && (leadOpen === null ? few && first > 8 * SPS : leadOpen); $('lead').hidden = !open; if (!can) leadOpen = null; if (!open) return;
    const kinds = p.slots.map((s, k) => ({ k, unit: s.unit, n: left.filter((u) => u.slot === k).length })).filter((q) => q.n), key = `${p.lead}/${kinds.map((q) => q.k + ':' + q.n)}`; if (key === leadKey && $('lead').firstChild) return; leadKey = key;
    $('lead').replaceChildren(el('span', '', '먼저 부르기'), ...kinds.map((q) => { const e = el('button', '', `${face(q.unit)}${name(q.unit)}`); e.setAttribute('aria-pressed', q.k === p.lead); e.tip = `<div><strong>${name(q.unit)} 먼저</strong><p>다음 예비대에 ${name(q.unit)}부터 와요. 오는 때는 그대로예요</p><p class="how">남은 예비대 ${q.n}명</p></div>`; e.onclick = () => { leadOpen = null; G.command({ player: V.player, type: 'reserve', slot: q.k }); }; return e; }));
  }
  U.lead = (e) => { const b = G.battle; if (e.player !== V.player) return; const u = b.players[V.player].slots[e.slot].unit, q = b.reserves(V.player).find((r) => r.slot === e.slot && r.wave === b.players[V.player].reserveCall.length); U.toast(`다음 예비대에 ${name(u)} ${q ? q.count : 0}명이 와요`); };
  let warned = 0, tags = null, waveKey = '', killKey = '', fewSaid = false;
  // 직접 지정한 부대의 번호표. 카드에 적힌 번호 그대로인 것은 카드가 대신한다. 누르면 그 부대를 부른다
  function groupTags(b) {
    const l = [...I.groups.keys()].sort((x, y) => (x || 10) - (y || 10)).filter((n) => !I.plain(n)).map((n) => { const ids = I.groupIds(n), kinds = [...new Set(ids.map((id) => (b.units[id].guide ? 'scout' : b.units[id].type)))], on = ids.length > 0 && ids.length === I.picked().length && ids.every((id) => G.sel.has(id)); return { n, c: ids.length, kinds, on }; }).filter((g) => g.c), key = JSON.stringify(l); if (key === tags) return; tags = key;
    $('groups').replaceChildren(...l.map((g) => quick(`tag${g.on ? ' on' : ''}`, `<b>${g.n}</b>${g.kinds.slice(0, 3).map((k) => face(k)).join('')}<span class="num">${g.c}</span>`, `${g.n}번 부대 부르기 (${g.n})`, () => I.recall(g.n))));
    seatTags();
  }
  // 고른 병사를 하나씩 보여 주는 판(스타크래프트1 의 여럿 고르기 판). 찬 높이가 남은 체력이다. 눌러서 다친 병사만 빼낼 수 있다
  let soloKey = '', cells = [];
  function squadPanel(b) {
    const box = $('solo'), rank = (u) => (u.guide ? 99 : I.cards.indexOf(u.slot)), l = I.picked().map((id) => b.units[id]).sort((x, y) => rank(x) - rank(y) || x.id - y.id), off = l.length < 2 || !$('aide').hidden || !$('herald').hidden; box.hidden = off; if (off) return;
    const key = l.map((u) => u.id).join(); if (key !== soloKey) {
      soloKey = key; box.classList.toggle('many', l.length > 16);
      cells = l.map((u) => { const e = el('button', '', `<i></i>${face(u.guide ? 'scout' : u.type)}`); e.tabIndex = -1; e.setAttribute('aria-label', `${u.guide ? '길잡이 펭귄' : name(u.type)} 하나만 고르기`); e.tip = `<div><strong>${u.guide ? '길잡이 펭귄' : name(u.type)}</strong><p>누르면 이 병사만, Shift 는 빼기, Ctrl 은 같은 병종만 골라요</p></div>`; e.onpointerdown = (v) => { if (v.button) return; v.preventDefault(); v.stopPropagation(); I.single(u.id, v); }; return { u, e, bar: e.firstChild, at: -1 }; }); box.replaceChildren(...cells.map((o) => o.e));
    }
    for (const o of cells) { const at = Math.max(4, Math.round(o.u.hp / o.u.maxHp * 100)); if (at !== o.at) { o.at = at; o.bar.style.height = at + '%'; o.e.classList.toggle('low', at < 35); } }
  }
  // 번호표는 첫 카드 바로 위에 붙인다. 카드는 가운데로 모이므로 화면 폭마다 자리가 다르다
  function seatTags() { const c = document.querySelector('#squads .squad'); if (c) $('groups').style.left = c.offsetLeft + 'px'; }
  // 앞에 선 병종의 스킬
  let spellKey = '';
  // 이 스킬이 앞의 스킬이 끝나기를 기다리나: 받아 두었거나(then) Shift 로 줄에 세운 것
  const waits = (u, sk) => (u.then && u.then.id === sk.id) || (u.job && u.skills[u.castI] === sk && u.act === 'back' && !(u.beat > 0)) || (u.order.type === 'cast' && u.order.skill === sk.id && !u.order.begun) || u.queue.some((q) => q.type === 'cast' && q.skill === sk.id);
  // 예비대는 캠프가 막히면 옆에서 나온다. 그때 '캠프에'라고 하면 틀린 말이 된다
  function campward(ids) { const first = ids.map((id) => G.battle.units[id]).find((u) => u.alive), flag = first && G.Flags.place(first.x, first.y); if (flag) return flag; const c = G.battle.players[V.player].camp; return ids.some((id) => { const u = G.battle.units[id]; return u.alive && Math.hypot(u.x - c.x, u.y - c.y) > 10; }) ? '캠프 옆에' : '캠프에'; }
  function spellRow(b, lead) {
    const l = I.skillsOf(lead), kinds = I.kinds(), on = lead === null ? [] : I.casters(lead), id = lead === null ? '' : lead === 'guide' ? 'scout' : b.players[V.player].slots[lead].unit, come = lead === null && V.come ? V.come.filter((id) => b.units[id].alive).length : 0, key = `${come}/${lead}/${kinds.length}/${l.map((sk) => sk.id)}`;
    const worn = typeof lead === 'number' ? G.runesTaken(D.byId[id], b.players[V.player].slots[lead].runes || []) : [];
    if (key !== spellKey) { spellKey = key; const f = $('front'); f.classList.toggle('come', come > 0); f.firstChild.innerHTML = come ? `${campward(V.come)} ${come}명이 왔어요` : lead === null ? '고른 병사가 없어요' : `${face(id)}${lead === 'guide' ? '길잡이 펭귄' : name(id) + worn.map(G.runeIcon).join('')}`; f.lastChild.innerHTML = kinds.length > 1 ? `<span class="key">Tab</span> 다음 병종 ${kinds.indexOf(lead) + 1}/${kinds.length}` : come ? '<span class="key">고르고 보기</span>' : lead === null ? `<span class="key">${I.keyName.all}</span> 모두 고르기` : ''; }
    // 때가 맞아야 듣는 룬(첫눈, 얼음 껍질, 숨 고르기, 외톨이)은 준비된 병사가 많을수록 그림이 밝다
    if (worn.length) { const own = b.bodies.filter((u) => u.owner === V.player && u.slot === lead && G.sel.has(u.id)), st = own.map((u) => b.runeState(u)); $('front').querySelectorAll('.rune').forEach((e, k) => { e.style.opacity = 0.3 + 0.7 * st.filter((q) => q.some((r) => r.id === worn[k].id && r.on)).length / Math.max(1, st.length); }); }
    spells.forEach((o, k) => {
      const sk = l[k]; o.worn = worn; if (o.sk !== sk) { o.sk = sk; o.name.textContent = sk ? sk.name : ''; o.b.tip = sk ? () => G.Tip.skill(sk, I.keyName.skill(k), o.worn) + (sk.auto ? `<p class="how">&lt;자동&gt;을 누르거나 오른쪽 클릭: ${G.autoSay(sk)} 쓰기 켬/끔</p>` : '') : ''; o.b.classList.toggle('none', !sk); o.b.classList.toggle('picks-spot', !!sk && sk.cast !== 'instant'); } o.auto.hidden = !sk || !sk.auto || lead === 'guide'; if (!o.auto.hidden) { const on = b.autoOn(V.player, lead, sk.id); txt(o.auto, on ? '자동' : '수동'); o.auto.classList.toggle('off', !on); } if (!sk) { txt(o.rdy, ''); o.cool.style.height = '0'; o.b.classList.remove('ready', 'cooling', 'aim'); return; }
      const rdy = on.filter((u) => I.ready(u, sk) || I.after(u, sk)).length, w = on.length ? I.wait(on, sk) : 0; o.b.classList.toggle('ready', rdy > 0); o.b.classList.toggle('cooling', !rdy); o.b.classList.toggle('aim', !!I.aim && I.aim.sk === sk); const next = on.some((u) => waits(u, sk)), far = rdy && !next ? I.reach(k) : null, did = sk && I.did(sk.id), none = !did && !!far && !far.hit.length; o.b.classList.toggle('next', next); o.b.classList.toggle('mute', !rdy && on.some((u) => u.muteT > 0 && u.muteT >= w - 1)); o.b.classList.toggle('far', none); // 앞의 일이 끝나야 나가는 것은 '다음', 북이 아무에게도 안 닿으면 흐리게
      txt(o.rdy, did ? did.short : next ? '다음' : none ? (far.spent ? '벌써 막힘' : far.foe ? '적 0명' : far.deaf ? `${far.deaf.sec}초 뒤` : '친구 0명') : rdy ? (on.length > 1 ? `${rdy}명${o.auto.hidden ? ' 준비' : ''}` : '준비됨') : w > 0 ? `${on.some((u) => u.muteT > 0 && u.muteT >= w - 1) ? '막힘 ' : ''}${Math.ceil(w / SPS)}초` : on.some((q) => q.cast && q.cast.id === sk.id && q.act === 'windup' && q.actKind === 'skill') ? '쓰는 중' : on.some((q) => q.job && q.skills[q.castI] === sk) ? '가는 중' : sk.id === 'hatWhirl' && w <= 0 ? '모자 0' : sk.id === 'plantFlag' ? '없음' : ''); o.cool.style.height = rdy ? '0' : `${clamp(w / Math.max(1, sk.cooldown), 0, 1) * 100}%`;
    });
  }
  // 지난 10초에 잃은 값과 쓰러뜨린 값이 크게 기울 때만 한 번 알린다. 안 보이는 적은 모르므로 누가 앞서는지는 말하지 않는다
  let fallen = [], leaned = ''; const saidAt = {};
  U.fell = (e) => { const b = G.battle, q = b.units[e.id], me = b.players[V.player].team; if (q.guide) return; const by = e.by >= 0 && b.units[e.by]; if (by) { if (by.owner !== q.owner) G.tale.by[by.owner][q.owner]++; } else if (!e.self) G.tale.storm[q.owner]++;
    if (q.team !== me && b.players.length > 2 && !(by && by.owner === V.player)) return; fallen.push({ t: b.now, ours: q.owner === V.player, pal: q.team === me && q.owner !== V.player ? q.owner : -1, v: q.price }); };
  // 영웅은 남아도 병사가 다 쓰러지면 진다. 다 잃고 나서 알면 억울하므로 셋 남았을 때 한 판에 한 번 알린다
  let alone = null;
  function crown(b) {
    if (alone === b || b.over) return; const side = b.players[V.player].team, ours = b.units.filter((u) => u.team === side && !u.guide), men = ours.filter((u) => !u.hero && (u.alive || u.inReserve)).length; if (men > 3 || !men || !ours.some((u) => u.hero && u.owner === V.player)) return; /* 승패처럼 편 전체로 센다 */
    alone = b; U.toast(`우리 병사가 ${men}명 남았어요. 영웅만 남으면 져요!`, true, 3400);
  }
  function tide(b, waves) {
    crown(b);
    fallen = fallen.filter((q) => b.now - q.t <= 10 * SPS); if (b.over || $('toast').classList.contains('on') || !b.live.some((u) => u.owner === V.player && !u.guide)) return; const lost = fallen.filter((q) => q.ours), won = fallen.filter((q) => !q.ours && q.pal < 0), pals = fallen.filter((q) => q.pal >= 0), sum = (l) => l.reduce((v, q) => v + q.v, 0);
    const lean = (x, y, few) => x.length >= few && x.length >= y.length * 2.5 && sum(x) >= sum(y) * 2.5, kind = lean(lost, won, 4) ? 'lost' : lean(won, lost, 6) ? 'won' : pals.length >= 6 ? 'pal' : '', fresh = kind !== leaned; if (!kind) leaned = ''; if (!kind || !fresh || b.now - (saidAt[kind] ?? -999) < 15 * SPS) return; leaned = kind; saidAt[kind] = b.now; // 기울어 있는 동안은 한 번만
    if (kind === 'pal') { U.toast(`${G.friends.sir(pals[0].pal) || '같은 편'}이 많이 잃고 있어요 (잃음 ${pals.length})`); return; }
    if (kind === 'won') { U.toast(`몰아붙이고 있어요 (쓰러뜨림 ${won.length}, 잃음 ${lost.length})`); return; }
    const wait = Math.min(...waves.map((q) => q.wait)), help = wait <= 30 * SPS ? ` · ${mmss(Math.ceil(wait / SPS))} 뒤 예비대와 합칠 수 있어요` : ''; U.toast(`밀리고 있어요 (잃음 ${lost.length}, 쓰러뜨림 ${won.length})${help}`, true, help ? 3400 : 2300);
  }
  // 요 10초의 흐름: 잃은 값과 쓰러뜨린 값. 부관이 형세를 말할 때 빨간 띠와 어긋나지 않게 함께 본다
  U.flow = () => { const at = G.battle.now, sum = (f) => fallen.reduce((v, q) => v + (at - q.t <= 10 * SPS && f(q) ? q.v : 0), 0); return { lost: sum((q) => q.ours), won: sum((q) => !q.ours && q.pal < 0) }; };
  // 내 영웅이 오면 작은 지도 위에 큰 초상이 잠깐 나오고 그 카드가 반짝인다
  let heraldT = 0; const calm = () => { clearTimeout(heraldT); $('herald').hidden = true; for (const o of cards) o.c.classList.remove('king'); };
  // 선물을 받은 병종의 카드가 한 번 빛난다. slots: 받은 칸들
  U.glow = (slots) => { for (const o of cards) if (slots.has(o.slot)) { o.c.classList.remove('gift'); void o.c.offsetWidth; o.c.classList.add('gift'); setTimeout(() => o.c.classList.remove('gift'), 900); } };
  U.herald = (id, slot, word) => { calm(); const e = $('herald'); e.innerHTML = `${face(id)}<b>${name(id)}<br>${word}</b>`; e.hidden = false; for (const o of cards) if (o.slot === slot) o.c.classList.add('king'); heraldT = setTimeout(calm, 1700); };
  const txt = (e, s) => { s = String(s); if (e.textContent !== s) e.textContent = s; }; // 달라질 때만 고친다
  // 아래 판 밑에서 싸우면 판의 바탕을 옅게 한다. 화면을 옮기지 않고도 병사가 비친다. 마우스를 올리면 바로 짙어진다(battle.html 의 .thin)
  const clear = { squads: 0, cmds: 0 };
  function thin(b, team) {
    const at = performance.now(), l = b.over ? [] : b.live.filter((u) => (u.team !== team ? G.noFog || b.visible(team, u) : u.target >= 0 || b.now - u.lastHurt < SPS)).map((u) => { const s = V.units.get(u.id); return W.toScreen(s.rx ?? u.x, s.ry ?? u.y, 0.5); }).filter((p) => p.y > W.h - W.inset.b);
    for (const id in clear) { const e = $(id), k = id === 'cmds' ? e.children : e.querySelectorAll('.squad'); if (l.length && k.length) { const p = k[0].getBoundingClientRect(), q = e.getBoundingClientRect(), z = id === 'cmds' ? q : { left: p.left, right: k[k.length - 1].getBoundingClientRect().right, top: p.top }; if (l.some((o) => o.x > z.left - 10 && o.x < z.right + 10 && o.y > z.top - 10 && o.y < W.h + 10)) clear[id] = at; } e.classList.toggle('thin', clear[id] > 0 && at - clear[id] < 900); }
  }
  U.frame = () => { // 1초에 열 번쯤
    if (G.watching) $('chase').classList.toggle('on', !!(I.follow && I.follow.chase));
    const b = G.battle, waves = b.reserves(V.player), hero = b.heroes().find((h) => h.owner === V.player), king = waves.find((q) => D.byId[q.unit].hero), team = b.players[V.player].team, mine = b.units.filter((u) => u.owner === V.player && !u.guide);
    const lead = I.front(); if (lead !== null) V.come = null; spellRow(b, lead); $('squads').classList.toggle('multi', I.kinds().length > 1);
    for (const o of cards) {
      const all = o.slot === 'all' ? mine : o.slot === 'guide' ? b.units.filter((u) => u.id === b.players[V.player].guide) : mine.filter((u) => u.slot === o.slot), on = all.filter((u) => u.alive); let hp = 0, max = 0; for (const u of on) hp += u.hp; for (const u of all) if (!u.inReserve) max += u.maxHp; // 아직 안 온 예비대는 뺀다
      const picked = on.length > 0 && on.every((u) => G.sel.has(u.id)) && (o.slot !== 'all' || true); const chosen = on.filter((u) => G.sel.has(u.id)), some = chosen.length, whole = on.length; o.s.classList.toggle('on', picked); o.s.classList.toggle('part', some > 0 && !picked); o.s.classList.toggle('off', !some); o.c.classList.toggle('held', whole > 0 && on.filter((u) => u.order.type === 'hold').length * 2 > whole); o.c.classList.toggle('gone', !on.length); o.nNow = o.slot === 'guide' ? (on.length ? '' : `${Math.ceil(Math.max(0, all[0] ? all[0].respawn - b.now : 0) / SPS)}초`) : some && !picked ? `${some}/${on.length}` : on.length; o.hp.style.width = `${hp / Math.max(1, max) * 100}%`;
      { const more = o.slot === 'guide' ? 0 : waves.reduce((v, q) => v + (o.slot === 'all' || q.slot === o.slot ? q.count : 0), 0); if (o.come !== more) { o.come = more; o.more.innerHTML = more ? `${COMING}${more}` : ''; } }
      const back = o.slot !== 'all' && hero && !hero.alive && all[0] && all[0].id === hero.id; o.c.classList.toggle('back', !!back); if (back) o.nNow = hero.canReturn ? `${Math.ceil(hero.wait / SPS)}초` : '쓰러짐'; // 영웅이 돌아올 때까지
      if (king && king.slot === o.slot) { o.c.classList.add('back'); o.nNow = soon(king.wait); o.more.innerHTML = ''; o.come = 0; } // 아직 안 온 영웅
      if (hp < o.last - 1) { const t = performance.now(); if (t - o.hurt > 3000) o.began = t; o.hurt = t; } o.last = hp; // 3초 넘게 안 맞다가 맞기 시작할 때 테두리가 한 번 반짝인다
      o.c.classList.toggle('danger', o.slot !== 'all' && o.slot !== 'guide' && on.length > 0 && hp < max * 0.3); o.c.classList.toggle('ouch', performance.now() - o.began < 450 && o.slot !== 'all');
      if (o.slot !== 'guide' && on.length) { const tally = {}; for (const u of on) { const k = u.job ? 'job' : u.target >= 0 && u.order.type !== 'move' ? 'fight' : u.order.type; tally[k] = (tally[k] || 0) + 1; } const k = Object.keys(tally).sort((x, y) => tally[y] - tally[x])[0]; o.doNow = k === 'fight' ? '싸움' : k === 'job' ? '스킬' : DO[k] || ''; if (o.slot === 'all' && !picked) o.doNow = '전체로'; } else o.doNow = o.slot === 'guide' ? (on.length ? '길잡이' : '돌아와요') : king && king.slot === o.slot ? '오는 중' : back && hero.canReturn ? '돌아와요' : '';
      { const camp = o.slot !== 'guide' && on.length > 0 && on.every((q) => V.waiting.has(q.id)); o.c.classList.toggle('camp', camp); if (camp) o.doNow = ({ '캠프에': '캠프', '깃발에': '깃발' })[campward(on.map((q) => q.id))] || '캠프 옆'; }
      txt(o.n, o.nNow); txt(o.do, o.doNow);
      if (o.dots) for (const q of o.dots) q.e.className = on.some((u) => I.ready(u, q.sk)) ? 'on' : ''; o.s.classList.toggle('front', some > 0 && o.slot === lead);
    }
    for (const o of cards) if (o.key && o.no) o.key.hidden = !I.plain(o.no); groupTags(b); squadPanel(b);
    const pick = I.picked().map((id) => b.units[id]), most = (f) => pick.length > 0 && pick.filter(f).length * 2 > pick.length, C = (k, on) => { const e = document.querySelector(`.cmd[data-k=${k}]`); if (e) e.classList.toggle('on', on); return e; }; for (const k of ['amove', 'move', 'patrol']) C(k, !!I.aim && I.aim.kind === k); C('hold', most((u) => u.order.type === 'hold')); { const e = C('retreat', I.fleeing()).querySelector('span:last-child'), n = I.part(), t = n ? `후퇴 ${n}명` : '후퇴'; if (e.textContent !== t) e.textContent = t; } { const e = C('pilot', G.pilot.on).querySelector('span:last-child'), t = G.pilot.on ? '부관이<br>지휘 중' : '부관에게<br>맡기기'; if (e.innerHTML !== t) e.innerHTML = t; } { const e = C('go', !!I.advance), far = I.lost(), n = far ? 0 : I.part(), t = far ? '부대 보기' : n ? `전진 ${n}명` : '전진', s = e.querySelector('span:last-child'); e.classList.toggle('breathe', (I.bored && !G.pilot.on) || (far && !I.follow)); if (s.textContent !== t) s.textContent = t; }
    C('spread', most((u) => u.spread)); // 글은 그대로 두고 켜진 것만 보인다
    const a = I.aim; $('aimBar').hidden = !a; if (a) $('aimBar').firstElementChild.innerHTML = a.kind === 'skill' ? `${a.sk.name}: ${a.sk.cast === 'target' ? '적을' : a.sk.id === 'lineFence' ? '막을 쪽을' : a.sk.id !== 'peaLance' && I.ground.includes(a.sk.id) ? '칠 쪽을' : a.sk.cast === 'dir' ? '쏠 쪽을' : '쓸 자리를'} <b>왼쪽 클릭</b>` : `${{ amove: '싸우며 갈', move: '옮겨 갈', patrol: '오가며 지킬' }[a.kind]} 곳을 <b>왼쪽 클릭</b>`; $('hint').style.visibility = a ? 'hidden' : '';
    const s = b.storm(), t = b.now / SPS; txt($('time'), mmss(t)); let say = ''; if (s.next) { const until = s.next.from / SPS - t; say = until > 0 ? `눈폭풍 ${Math.ceil(until)}초 뒤 좁아짐` : '눈폭풍이 좁아지는 중'; } else if (s.permille) { const n = R.storm.stages.find((q) => q.notice > b.now); say = n ? `다음 눈폭풍 ${mmss(n.from / SPS - t)}` : ''; } else say = `눈폭풍까지 ${mmss(R.storm.stages[0].from / SPS - t)}`; if (b.finale >= 0) say = '마지막 결전 · 피해 2배'; $('clock').classList.toggle('last', b.finale >= 0); { const n = V.outside || 0; if (n && !b.over) say = `눈폭풍 속에 ${n}명! 하얀 원 안으로`; $('clock').classList.toggle('hurt', n > 0 && !b.over); } txt($('storm'), say); { const m = b.stormMight(V.player); if (m > might && b.now > 60 && !b.over && !G.watching) U.toast(`눈폭풍의 아이! 우리 공격이 ${m / 10}% 세졌어요`); might = m; } if (!b.over && s.next && s.next.from !== warned && I.core() && Math.hypot(I.core().x - s.x, I.core().y - s.y) > s.next.r - 2) { warned = s.next.from; U.toast('눈폭풍이 와요! 화살표 쪽으로 옮기세요'); G.sound('alarm'); } $('clock').classList.toggle('soon', !!s.next);
    { // 영웅은 왕관과 제 남은 초를 따로 달아, 다음 무리가 아니어도 언제 오는지 보인다
      const troop = waves.filter((q) => !D.byId[q.unit].hero), first = troop.length ? Math.min(...troop.map((q) => q.wait)) : 0, l = troop.filter((q) => q.wait <= first + 30); $('wave').hidden = b.over || !waves.length; $('wave').classList.toggle('lone', !l.length); const k = $('waveKing'); k.hidden = !king; if (king) { if (!k.firstChild) k.innerHTML = `${CROWN}${face(king.unit)}<b></b>`; txt(k.lastChild, soon(king.wait)); } const left = b.bodies.filter((u) => u.owner === V.player && !u.hero && !u.guide).length, few = left > 0 && left <= 3 && first > 5 * SPS, key = `${few}/${l.map((q) => q.unit + q.count).join()}`; if (key !== waveKey) { waveKey = key; $('waveWho').innerHTML = l.slice(0, 5).map((q) => `${face(q.unit)}${q.count}`).join(' '); $('waveWho').previousElementSibling.innerHTML = few ? `${COMING}다 쓰러지면 바로 와요` : `${COMING}오는 중`; // 눈밭이 비면 엔진이 다음 무리를 곧바로 부른다
      } txt($('waveAt'), mmss(Math.ceil((first + G.Items.early()) / SPS))); leadRow(b, first); }
    if ((hero || king) && !fewSaid && !b.over && !waves.some((q) => !D.byId[q.unit].hero)) { const troops = b.standing[team];  if (troops > 0 && troops <= 3) { fewSaid = true; U.toast(`영웅만 남으면 져요! 병사가 ${troops}명 남았어요`, true); G.sound('alarm'); } }
    if (b.over) hush(); // 끝난 뒤에는 할 일을 알리는 띠를 남기지 않는다
    tide(b, waves);
    const dead = b.units.filter((u) => !u.guide && (u.again || (!u.alive && !u.inReserve))).flatMap((u) => (u.again && !u.alive && !u.inReserve ? [u, u] : [u])); const tolls = `쓰러뜨림 <b class="num">${b.players.length > 2 ? Object.values(b.stats[V.player]).reduce((n, x) => n + (x.kills || 0), 0) : dead.filter((u) => u.team !== team).length}</b> · 잃음 <i class="num">${dead.filter((u) => u.owner === V.player).length}</i>`; if (tolls !== killKey) { killKey = tolls; $('kills').innerHTML = tolls; }
    thin(b, team); G.friends.legend(b, V.player); G.Items.hud(); V.minimap();
  };
  // 다 쓰러진 뒤: 부대 카드와 명령 단추를 치우고 전장 전체를 본다
  U.watch = (html) => { $('toast').classList.remove('on'); $('watch').firstElementChild.innerHTML = html; $('hud').classList.add('watch'); $('hint').hidden = $('lab').hidden = $('help').hidden = true; $('watch').hidden = false; $('watch').querySelector('.sub').onclick = () => G.match.net.leave(); $('chase').onclick = () => { if (G.Input.follow && G.Input.follow.chase) G.Input.follow = null; else G.friends.chase(G.battle); }; };

  // 알림은 한 자리에 하나뿐이다. U.toast 는 바로 뜨고 앞의 것을 지운다. U.news(예비대 도착, 선물 소식)는 자리가 빌 때까지 기다리고, 6초가 지나면 낡은 소식이라 버린다
  let toastT = 0, queue = [], reading = null; const hush = () => { clearTimeout(toastT); queue = []; reading = null; $('toast').classList.remove('on'); };
  const put = (html, bad, ms) => { const t = $('toast'); t.innerHTML = html; t.classList.toggle('bad', bad); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(done, ms); };
  const done = () => { $('toast').classList.remove('on'); reading = null; queue = queue.filter((q) => performance.now() - q.t < 6000); if (!queue.length) return; reading = queue.shift(); reading.from = performance.now(); put(reading.html, false, queue.length ? 1500 : reading.tag === 'item' ? 4000 : 2300); }; // 선물 소식은 조금 더 머문다. 다른 소식이 오면 비켜 준다
  U.toast = (msg, bad = false, ms = bad ? 2300 : 1700) => { if (reading && performance.now() - reading.from < 900) queue.unshift(reading); reading = null; put(G.friends.esc(msg), bad, ms); };
  // tag 가 같은 소식이 기다리는 중이면 새것으로 바꾼다
  U.news = (html, tag) => { queue = queue.filter((q) => q.tag !== tag); queue.push({ html, tag, t: performance.now() }); if (!$('toast').classList.contains('on') || (reading && reading.tag === tag)) done(); else if (reading && reading.tag === 'item') { const left = 1500 - (performance.now() - reading.from); if (left <= 0) done(); else { clearTimeout(toastT); toastT = setTimeout(done, left); } } };

  // 처음 하는 사람에게만, 한 번에 한 줄. 해 보면 사라지고 다시 안 나온다. when 이 거짓이면 아직 때가 아니다
  // 적이 가까이 보이면 싸우는 중으로 본다. 그동안은 안내를 띄우지 않는다
  const foesNow = () => { const c = I.core(); return !!G.battle && !!c && V.view.foes.some((e) => Math.hypot(e.x - c.x, e.y - c.y) < 15); }, armed = () => { if (!G.battle) return -1; const f = I.front(); return f === null ? -1 : I.skillsOf(f).findIndex((sk) => I.casters(f).some((u) => I.ready(u, sk))); };
  const skillTip = () => { const k = armed(), sk = I.skillsOf(I.front())[k]; return `적을 만나면 <b>${I.keyName.skill(k)}</b>를 ${sk && sk.cast === 'instant' ? '눌러 스킬을 써요' : '누르고 쓸 곳을 <b>왼쪽 클릭</b>'}`; };
  const TIPS = [
    { id: 'go', by: ['advance'], say: () => '<b>전진</b> 단추를 누르면 적을 찾아가 싸워요' },
    { id: 'scroll', by: ['scroll'], say: () => `화면 끝에 <b>마우스</b>를 대면 화면이 움직여요. <b>${I.keyName.all}</b>는 전체 고르기, 두 번이면 내 부대로` },
    { id: 'wheel', by: ['zoom'], say: () => '<b>마우스 휠</b>을 굴리면 가까이, 멀리 봐요' },
    { id: 'point', by: ['attack', 'move'], say: () => '<b>오른쪽 클릭</b>: 눈밭이면 이동, 적이면 그 적만 공격' },
    { id: 'amove', by: ['amove'], say: () => '<b>A</b>를 누르고 갈 곳을 <b>왼쪽 클릭</b>: 가다가 적을 만나면 싸워요' },
    { id: 'skill', by: ['skill'], when: () => armed() >= 0, say: skillTip },
    { id: 'tab', by: ['tab'], when: () => I.kinds().length > 1, say: () => '<b>Tab</b>을 누르면 다음 병종의 스킬이 나와요' },
    { id: 'squad', by: ['squad', 'box'], say: () => '<b>숫자</b>를 누르거나 아래 부대 그림을 누르면 그 부대만 움직여요' }
  ];
  const known = (t) => conf.learned[t.id], teach = (t) => { conf.learned[t.id] = 1; G.save(); }; let shown = null, quiet = 0, since = 0; const told = new Set();
  // 스스로 사라진 안내는 이 판에서 다시 안 나오고, 두 판에 걸쳐 두 번 보였으면 아는 것으로 친다
  function fade(t) { told.add(t.id); conf.tipSeen[t.id] = (conf.tipSeen[t.id] || 0) + 1; if (conf.tipSeen[t.id] >= 2) teach(t); else G.save(); shown = null; quiet = performance.now() + 4000; }
  // 싸우는 중의 알림: 지금 쓰면 여럿을 맞힐 기술. 글쇠나 스킬 단추로 여섯 번 써 본 사람에게는 안 뜬다(알림의 단추로 쓴 것은 세지 않는다)
  let luck = null, luckAt = 0, looked = 0, rest = 0; const deft = () => (conf.tipSeen.cast || 0) >= 6;
  const chance = () => { const on = spotChance(); I.tip = on ? luck : null; return on; };
  function spotChance() {
    const at = performance.now(), h = $('hint'); if (!G.playing || G.battle.over || I.aim || deft() || at < rest) { if (luck) { luck = null; h.hidden = true; } return false; }
    if (at - looked > 250) { looked = at; const c = I.chance(); if (c) { const same = luck && luck.sk === c.sk && luck.slot === c.slot; luck = c; luckAt = at;
      if (!same) { shown = null; h.innerHTML = `<span>${D.byId[G.battle.players[V.player].slots[c.slot].unit].name}의 <b>${c.sk.name.replace(/!+$/, '')}</b>! 지금 <b class="num"></b></span>`; const b = el('button', 'now', '쓰기'); b.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); if (luck) I.seize(luck); }; h.append(b); }
      txt(h.querySelector('.num'), `${c.hits}명`); h.classList.add('chance'); h.hidden = false; } }
    if (luck && at - luckAt > 900) { luck = null; h.hidden = true; } return !!luck;
  }
  function hint() {
    if (chance()) return;
    const h = $('hint'), t = TIPS.find((o) => !known(o) && !told.has(o.id)), at = performance.now(); if (foesNow()) { if (shown && at - since > 2500) fade(shown); quiet = at + 3000; } else if (shown && at - since > 6000) fade(shown);
    if (!G.playing || G.battle.over || !t || performance.now() < quiet || (t.when && !t.when() && shown !== t)) { h.hidden = true; shown = null; return; }
    if (shown === t && !h.hidden) return; shown = t; since = at; h.classList.remove('chance'); h.innerHTML = `<span>${t.say()}</span>`; const b = el('button', '', '알았어요'); b.onclick = () => { teach(t); hint(); }; h.append(b); h.hidden = false;
  }
  U.hint = hint; U.learn = (what) => { if (what === 'skill') { rest = performance.now() + 1500; if (I.spot && performance.now() - I.spot.at < 6000) I.spot = null; else if (!deft()) { conf.tipSeen.cast = (conf.tipSeen.cast || 0) + 1; G.save(); } } const t = TIPS.find((o) => !known(o) && o.by.includes(what)); if (!t) return; teach(t); if (shown === t) { $('hint').hidden = true; shown = null; quiet = performance.now() + 1500; } };

  U.help = () => {
    const p = $('help'); if (!p.hidden) { p.hidden = true; return; } $('lab').hidden = true; p.hidden = false;
    const rows = [['왼쪽 클릭 · 끌기', '하나 고르기 · 여럿 고르기'], ['두 번 클릭, Ctrl + 클릭', '화면 안의 같은 병종 모두 고르기'], ['Shift + 클릭 · 끌기', '더하거나 빼기 · 더하기'], [I.keyName.all, '전체 고르기. 두 번 누르면 내 부대로 화면'], ['Shift + F2 ~ F4', '지금 보는 자리 기억하기. F2 ~ F4 로 다시 가기'], ['오른쪽 클릭', '눈밭이면 이동(가는 동안 안 싸워요), 적이면 그 적만 공격, 친구면 따라가기'], ['A · M · P 다음 왼쪽 클릭', '싸우며 가기 · 이동 · 순찰'], ['S · H', '멈춰 · 지켜(쫓지 않고 제자리에서만 싸워요)'], ['Shift + 명령 · 스킬', '하던 일 다음에 이어서 하기'], ['Esc · 오른쪽 클릭', '겨누기 그만두기'],
      ['Q W E R', '앞에 선 병종의 스킬. 과녁 그림이 있는 것은 겨눈 뒤 왼쪽 클릭, 없는 것은 바로 써요. 한 번에 한 명씩 써요'], ['Tab · Shift + Tab', '여러 병종을 골랐을 때 앞에 설 병종 바꾸기'], ['스킬 단추 오른쪽 클릭', '저절로 쓰기 켬 · 끔'], ['숫자 1 ~ 0', '부대 부르기. 두 번 누르면 그 부대로 화면'], ['Ctrl · Shift + 숫자', '고른 병사를 그 번호로 지정 · 더하기. 브라우저가 Ctrl+숫자를 가져가면 Alt 를 써요'], ['화면 끝, 방향 글쇠', '화면 옮기기. 바퀴를 누른 채 끌어도 돼요'], ['바퀴', '가까이 · 멀리'], ['스페이스', '마지막으로 일이 벌어진 곳 보기'], ['작은 지도', '왼쪽은 보기, 오른쪽은 이동, A 다음 왼쪽은 싸우며 가기'], ['길잡이로 상대 깃발에 5초', '깃발을 뽑아 들어요(맞으면 처음부터). W 로 꽂으면 그 자리가 내 진영이 돼요. 쉬면 낫고, 예비대가 그리로 와요'], ['F10', '잠깐 멈추기']];
    p.innerHTML = `<button class="ghost" id="bookH">스킬 도감 보기</button><h2>조작법</h2><dl>${rows.map(([a, c]) => `<dt>${a}</dt><dd>${c}</dd>`).join('')}</dl>`; $('bookH').onclick = () => { p.hidden = true; G.Book.open(G.Book.now()); };
  };
  U.lab = () => {
    const p = $('lab'); if (!p.hidden) { p.hidden = true; return; } $('help').hidden = true; p.hidden = false; p.innerHTML = '<h2>보기</h2><h3>안개 색</h3><div class="seg" id="fogC"></div><h3>안개 짙기</h3><input type="range" id="fogD" min="0.15" max="0.85" step="0.05" aria-label="안개 짙기"><h3>화면 옮기는 빠르기</h3><div class="seg" id="scr"></div><div id="tests"><h2 style="margin-top:16px">시험 도구</h2><h3>빠르기</h3><div class="seg" id="spd"></div><h3>안개</h3><div class="seg" id="fogO"></div><h3>상대 솜씨 (바로 바뀜)</h3><div class="seg" id="lv"></div><h3>판</h3><div class="seg" id="again"></div><p id="labNote" class="num" style="color:var(--dim);font-size:12.5px"></p></div>'; if (!G.match.bots.length) $('tests').hidden = true; // 사람끼리의 판에서는 시험 도구를 못 쓴다
    if (G.match.net) { const q = el('button', 'ghost', '방에서 나가기'); q.style.marginTop = '14px'; q.tip = '<div><p>내 부대는 봇이 이어서 싸워요</p></div>'; q.onclick = () => { p.hidden = true; G.match.net.leave(); }; p.append(q); }
    segment($('fogC'), G.FOG_COLORS.map(([c, n], i) => [i, `<i class="sw" style="background:${c}"></i>${n}`]), () => conf.fogColor, (v) => { conf.fogColor = v; G.save(); }); $('fogD').value = conf.fogDark; $('fogD').oninput = (e) => { conf.fogDark = Number(e.target.value); G.save(); };
    segment($('scr'), [['slow', '느리게'], ['normal', '보통'], ['fast', '빠르게']], () => conf.scroll, (v) => { conf.scroll = v; G.save(); }); segment($('spd'), [[0, '멈춤'], [0.25, '¼배'], [0.5, '½배'], [1, '보통'], [2, '2배'], [4, '4배']], () => (G.paused ? 0 : G.speed), (v) => { if (v) { G.speed = v; U.pause(false); } else U.pause(true); });
    segment($('fogO'), [[false, '켬'], [true, '끔 (모두 보기)']], () => !!G.noFog, (v) => { G.noFog = v; W.fog.on = !v; }); segment($('lv'), G.LEVELS.map((l) => [l.id, l.name, l.say]), () => G.level, (v) => G.setLevel(v));
    for (const [t, f] of [['같은 판 다시', () => G.again(true)], ['상대 바꿔 다시', () => G.again(false)], ['부대 다시 짜기', () => G.quit()]]) { const b = el('button', '', t); b.onclick = () => { p.hidden = true; f(); }; $('again').append(b); } $('labNote').textContent = `판 번호 ${G.seed} · F10 을 누르면 멈춰요`;
  };
  U.pause = (on = !G.paused) => { if (!G.playing) return; if (on && !G.match.bots.length && !G.match.alone) { U.toast('사람과 겨룰 때는 멈출 수 없어요'); return; } G.paused = on; if (G.match.alone) G.match.net.held = on; $('paused').hidden = !on; if (!$('lab').hidden) { $('lab').hidden = true; U.lab(); } };
  U.escape = () => { if (!$('help').hidden || !$('lab').hidden) { $('help').hidden = $('lab').hidden = true; } };

  // ───────── 결과 ─────────
  // 상대가 진 까닭을 기록에서 한 문장으로 짓는다
  // 가장 큰 몫을 한 병종: 쓰러뜨린 수, 같으면 준 피해의 값. 결과 문장과 표의 노란 줄이 같은 차례를 쓴다
  // 돕는 병종의 몫: 엔진의 장부에서 도운 것만 피해와 같은 눈금으로 읽는다. lent 는 어림이고 던진 병사의 피해와 겹치므로 합계나 비율로는 보이지 않는다
  // 멈칫시킨 시간은 그동안 상대 병사 하나가 줄 수 있었던 피해로 바꿔 견준다
  const HIT = (() => { const l = D.UNITS.filter((d) => d.attack && d.attack.damage && d.attack.cooldown > 0 && !d.hero).map((d) => d.attack.damage / d.attack.cooldown); return l.reduce((s, v) => s + v, 0) / l.length; })(), tens = (v) => Math.round(v / 10) * 10, dealt = (x) => (x.dmg || 0) + (x.tickDmg || 0);
  const helps = (x) => [['lent', x.lent || 0], ['guard', x.guard || 0], ['heal', x.heal || 0], ['hold', (x.hold || 0) * HIT]].sort((p, q) => q[1] - p[1]), worth = (x) => dealt(x) + helps(x).reduce((s, q) => s + q[1], 0);
  // 한 줄로 적을 도운 몫. 제 피해의 2할이 안 되면 비운다(준 피해는 옆 칸에 있다). 멈칫은 평소 때리기에도 따라오므로 다른 도운 몫이 없을 때만 적는다
  const share = (x) => { const l = helps(x).filter((q) => tens(q[1]) >= 10 && q[1] >= dealt(x) * 0.2), [k, v] = l.find((q) => q[0] !== 'hold') || l[0] || []; if (!k) return ''; return k === 'lent' ? `북 덕분에 피해 ${tens(v)}쯤 더` : k === 'guard' ? `피해 ${tens(v)} 막음` : k === 'heal' ? `체력 ${tens(v)} 되살림` : `적을 ${Math.round(x.hold / SPS)}초 멈칫시킴`; };
  // 싸움에 나온 병사의 값. 못 온 예비대는 빼고 센다
  const came = (u) => !u.inReserve || u.again; // 한 번이라도 눈밭에 선 병사. 쓰러졌다가 다시 오기를 기다리는 병사(again)도 든다
  const spent = (ids, unit) => G.battle.units.reduce((s, u) => s + (ids.includes(u.owner) && u.type === unit && !u.guide && came(u) ? u.price : 0), 0) || Infinity;
  const deeds = (x) => (x.kills || 0) * 1e6 + (x.value || 0) + (x.tickValue || 0), byDeeds = (x, y) => deeds(y[1]) - deeds(x[1]);
  // 졌을 때의 조언. take 는 데려가면 좋은 병종, way 는 이미 데려왔을 때의 싸우는 법이다. 방금 쓴 병종은 다시 권하지 않는다
  const kingly = () => G.usable.flatMap((q) => window.SnowBattle.choices(q.id).skills.map((s) => ({ unit: q.id, sk: q.skills.find((k) => k.id === s.id) }))).filter((q) => q.sk && !D.byId[q.unit].hero && G.beatsHero(q.sk)); // 지금 고를 수 있는, 영웅을 잡는 스킬
  const COUNTER = {
    cannon: { why: '눈대포는 바짝 붙으면 못 쏴요.', take: ['shovel', 'sled'], way: '걸어갈 때 ‘흩어져’로 벌려 서고, 만나면 눈대포부터 노려 보세요.' },
    catapult: { why: '투석기는 가까운 적을 못 맞혀요.', take: ['wolfRider', 'sled'], way: '바닥의 빨간 자리에서 비켜 서고, 돌아가서 투석기부터 노려 보세요.' },
    sled: { why: '썰매는 방패지기에게 막혀요.', take: ['shield'], way: '방패지기를 앞에 세우고, 달려올 때 눈벽을 쌓아 보세요.' },
    shield: { why: '방패지기에게 눈덩이는 튕겨요.', take: ['sniper'], way: '방패지기는 두고 그 뒤의 적부터 하나씩 노려 보세요.' },
    rabbitHero: { why: '눈토끼 영웅은 혼자서도 아주 세요.', get take() { return kingly().map((q) => q.unit); }, get way() { return `${kingly().map((q) => `${name(q.unit)}의 ‘${q.sk.name}’`).join('이나 ')}을 골라 영웅에게 써 보세요.`; } },
    S: { why: '작은 적은 뭉쳐 있을 때 한꺼번에 맞히면 좋아요.', take: ['blower', 'cannon'], way: '한데 모여 기다렸다가, 적이 다가와 뭉치면 스킬을 써 보세요.' },
    M: { why: '', take: ['thrower'], way: '다 함께 한 명씩 노리고, 체력이 줄면 후퇴했다가 다시 싸워 보세요.' },
    L: { why: '크고 튼튼한 적이에요.', take: ['sniper'], way: '물러나며 싸우고, 그 적 하나를 다 함께 노려 보세요.' }
  };
  // 새싹과 불꽃은 눈사람 병종을 못 데려가고 눈벽도 못 쌓는다. 제 진영에 권할 병종이 없으면 싸우는 법만 말한다
  const PLAIN = { sled: '썰매는 달려올 때가 가장 세요. 달려오면 옆으로 비켜 서고, 멈춘 썰매를 다 함께 노려 보세요.', rabbitHero: '눈토끼 영웅은 혼자서도 아주 세요. 다 함께 노리고, 뛰어들면 흩어져서 한꺼번에 맞지 마세요.' };
  const kin = (id) => D.byId[id].tribe || 'snow';
  // 새싹과 불꽃에게 졌을 때: 병종 하나보다 진영의 성질을 알려 준다. [내 진영][상대 진영]
  const CLASH = {
    snow: { sprout: '새싹은 멈춰 서면 뿌리내려 나아요. 붙어서 때리면 뿌리가 얼어요. 삽꾼에 썰매개 기수 여덟쯤을 섞어 보세요.', fire: '불길이 센 적에게 던진 눈덩이는 녹아요. 방패지기로 막으며 버티면 불길이 식어요. 그때 몰아치세요.' },
    sprout: { snow: '눈사람이 붙어서 때리면 뿌리가 얼어 못 나아요. 튼튼한 병사를 앞에 세우고 멀리 쏘는 병사는 떨어뜨려 놓으세요.', sprout: '봄비와 꽃밭 위에서는 나으면서 싸울 수 있어요. 자리를 먼저 잡고 기다려 보세요.', fire: '불씨가 쌓이면 봄비를 내려요. 젖으면 잠깐 안 붙어요. 뭉쳐 있으면 옮겨붙으니 벌려 서 보세요.' },
    fire: { snow: '찬 공격을 맞으면 불길이 식어요. 불길이 셀 때 달려들고, 식으면 물러나 모닥불에서 다시 채우세요.', sprout: '새싹은 자랄수록 불씨에 덜 타요. 자라기 전에 빨리 달라붙고 물뿌리개꾼부터 잡으세요. 비가 그치면 불씨가 다시 쌓여요.', fire: '불길이 셀수록 빠르고 세요. 모닥불 곁에서 불길을 채우고 함께 달려들어 보세요.' }
  };
  function advice(foe, mine, met) { /* met: 병종 이름을 앞에서 이미 말했다 */ const clash = (CLASH[kin(mine.find((id) => !D.byId[id].hero) || mine[0])] || {})[kin(foe)]; if (clash) return met ? clash : `${name(foe)}에게 졌어요. ${clash}`; const base = COUNTER[foe] || COUNTER[D.byId[foe].body.size], home = kin(mine.find((id) => !D.byId[id].hero) || mine[0]), can = base.take.filter((id) => kin(id) === home); if (!can.length) return PLAIN[foe] || `${base.why || (met ? '' : `${name(foe)}에게 졌어요.`)} ${base.way}`.trim(); const c = { why: base.why, take: can, way: base.way }, has = (w) => (w.charCodeAt(w.length - 1) - 0xAC00) % 28 > 0, l = c.take.map(name); const own = c.take.some((id) => mine.includes(id)), f = name(foe); return `${!own && !met && !COUNTER[foe] ? `${f}${has(f) ? '을' : '를'} 막으려면` : c.why} ${own ? c.way : `${l.map((w, i) => (i < l.length - 1 ? w + (has(w) ? '이나 ' : '나 ') : w + (has(w) ? '을' : '를'))).join('')} 데려가 보세요.`}`.trim(); }
  // 순위: 이긴 편, 끝까지 남은 사람(남은 부대가 큰 차례), 늦게 쓰러진 차례
  function ranks(b) {
    const w = G.result().winner, worth = (p) => b.units.reduce((s, q) => s + (q.owner === p.id && q.alive && !q.guide ? q.price * q.hp / q.maxHp : 0), 0), l = b.players.map((p) => ({ p, won: p.team === w, out: G.tale.out[p.id] ?? Infinity, worth: worth(p) })).sort((x, y) => y.won - x.won || (x.out === y.out ? y.worth - x.worth : y.out - x.out));
    l.forEach((q, i) => { const o = l[i - 1]; q.at = o && !q.won && !o.won && o.out === q.out && Math.abs(o.worth - q.worth) < 1e-6 ? o.at : i + 1; }); return l;
  }
  function reason(b, team, win) {
    const res = G.result();
    if (b.teams > 2) { // 셋 넷이 겨룬 판: 누가 이겼고, 나는 몇 등이고, 누구와 가장 많이 싸웠나
      const F = G.friends, me = V.player, who = b.players.find((p) => p.team === res.winner), all = Object.entries(b.stats[who.id]).sort(byDeeds)[0], full = (id) => F.esc(F.sir(id) || '상대'), call = win ? '내가' : `${full(who.id)}이`, T = G.tale.by, top = (l) => l.reduce((m, x, i) => (x > l[m] ? i : m), 0);
      // 영웅이 가장 큰 몫과 비슷하게(8할) 했으면 함께 말한다
      const has = (w) => (w.charCodeAt(w.length - 1) - 0xAC00) % 28 > 0, king = all && Object.entries(b.stats[who.id]).find(([id, x]) => D.byId[id].hero && id !== all[0] && x.kills > 0 && x.value >= all[1].value * 0.8), n = all && (win ? '' : `${full(who.id)}의 `) + name(all[0]); // 진 사람이 제 병사의 수로 읽지 않게 누구의 병사인지 말한다
      const star = !all || !all[1].kills ? '' : king ? ` ${n}(${all[1].kills}명)${has(n) ? '과' : '와'} ${name(king[0])}(${king[1].kills}명)이 가장 많이 쓰러뜨렸어요.` : ` ${n}${has(n) ? '이' : '가'} ${all[1].kills}명을 쓰러뜨렸어요.`, foe = top(T.map((r) => r[me])), prey = top(T[me]), cold = G.tale.storm[me]; // cold: 눈폭풍에 쓰러진 내 병사
      const king1 = !win && b.units.some((q) => q.owner === me && q.hero && (q.alive || q.inReserve)) && !b.units.some((q) => q.owner === me && !q.hero && !q.guide && (q.alive || q.inReserve)); // 영웅은 남았는데 병사가 없어 졌다
      // 졌으면 다음에 해 볼 것 하나: 나를 가장 많이 쓰러뜨린 상대의 으뜸 병종에 맞서는 법. 눈폭풍에 더 잃었으면 그 말로 충분하다
      const bane = !win && T[foe][me] && cold <= T[foe][me] && Object.entries(b.stats[foe]).filter(([, x]) => x.kills > 0).sort(byDeeds)[0], next = bane ? [`다음에 ${name(bane[0])}${has(name(bane[0])) ? '을' : '를'} 만나면`, advice(bane[0], b.players[me].slots.map((q) => q.unit), true)] : null;
      return [`${king1 ? '내 병사가 모두 쓰러지고 영웅만 남아서 졌어요. ' : ''}${res.reason === 'wipe' || res.reason === 'heroOnly' ? `${call} 끝까지 남았어요.` : `시간이 다 됐고, 남은 부대는 ${win ? '내' : full(who.id)} 것이 가장 컸어요.`}${star}`,
        win ? (T[me][prey] ? `내가 가장 많이 쓰러뜨린 상대는 ${full(prey)}이에요 (${T[me][prey]}명).` : '') : `나는 ${ranks(b).find((q) => q.p.id === me).at}등이에요.${cold > T[foe][me] ? ` 눈폭풍에 ${cold}명이 쓰러졌어요. 하얀 원 안에 있어야 안 다쳐요.` : T[foe][me] ? ` 내 병사를 가장 많이 쓰러뜨린 건 ${full(foe)}이에요 (${T[foe][me]}명).` : ''}`, next];
    }
    const side = (t) => b.players.filter((p) => p.team === t).map((p) => p.id), pool = (t) => { const o = {}; for (const id of side(t)) for (const k in b.stats[id]) { const x = b.stats[id][k]; if (!o[k]) o[k] = Object.assign({}, x); else for (const q in x) if (typeof x[q] === 'number') o[k][q] = (o[k][q] || 0) + x[q]; } return o; }, W1 = res.winner, winners = pool(W1), losers = pool(1 - W1), total = Object.values(winners).reduce((s, x) => s + x.value + x.tickValue, 0) || 1, beaten = Math.max(Object.values(winners).reduce((n, x) => n + (x.kills || 0), 0), b.units.reduce((n, u) => n + (u.team === 1 - W1 && !u.guide ? (u.again ? 1 : 0) + (!u.alive && !u.inReserve ? 1 : 0) : 0), 0)); // 안 온 예비대는 세지 않고, 되살아났다 또 쓰러진 병사와 영웅은 쓰러진 만큼 센다
    const top = Object.entries(winners).sort(byDeeds)[0]; if (!top) return ['', '']; const like = Object.entries(winners).filter(([id, x]) => id !== top[0] && x.kills > 0 && (x.kills >= top[1].kills * 0.8 || (D.byId[id].hero && x.value >= top[1].value * 0.8))).sort(byDeeds)[0], stars = like ? [top, like] : [top], king = stars.find(([id]) => D.byId[id].hero), kills = stars.reduce((v, [, x]) => v + x.kills, 0), whose = win ? '우리' : '상대', josa = (w, a, c) => w + ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? a : c), bit = (w, a, c) => josa(w, a, c).slice(-1), says = ([id, x]) => `${name(id)}(${x.kills}명)`, n = name(top[0]), who = like ? `${says(top)}${bit(n, '과', '와')} ${says(like)}${bit(name(like[0]), '이', '가')}` : josa(n, '이', '가');
    let why = res.reason === 'time' ? `시간이 다 됐고, 남은 부대는 ${win ? '우리' : '상대'}가 더 많았어요.` : `${win ? '적' : '우리'} ${beaten}명 가운데 ${kills}명을 ${whose} ${who} 쓰러뜨렸어요.`; if (res.byStorm) why = `마지막은 눈폭풍이 쓰러뜨렸어요. ${why}`;
    if (res.reason === 'heroOnly') why = `${win ? '상대' : '우리'} ${b.units.some((q) => q.hero && q.team === 1 - W1 && q.inReserve) ? '병사가 영웅이 오기 전에 모두 쓰러졌어요' : '병사가 모두 쓰러지고 영웅만 남았어요'}. ${why}`;
    const aid = Object.entries(winners).map(([id, x]) => [id, ...helps(x).filter((q) => q[0] !== 'hold')[0]]).filter((q) => q[2] > 400).sort((p, q) => q[2] / spent(side(W1), q[0]) - p[2] / spent(side(W1), p[0]))[0], storm = Object.values(losers).reduce((s, x) => s + x.stormLoss, 0); let tip = ''; if (storm > 120) tip = `${win ? '상대' : '우리'}는 눈폭풍에 눈꽃 ${Math.round(storm)}어치를 잃었어요.`; else if (aid) { const [id, k, v] = aid, w = name(id); tip = `${whose} ${k === 'lent' ? `${w}의 북 덕분에 피해가 ${tens(v)}쯤 더 들어간` : `${josa(w, '이', '가')} ${k === 'heal' ? `체력 ${tens(v)}만큼 되살린` : `피해를 ${tens(v)}만큼 막아 준`}`} 것도 컸어요.`; }
    if (!win) tip += ' ' + advice((king || top)[0], b.players[V.player].slots.map((q) => q.unit));
    if (res.byStorm && storm > total * 2) { why = `${win ? '상대' : '우리'} 부대가 눈폭풍에 갇혀 쓰러졌어요.`; tip = win ? '' : '눈폭풍이 오면 작은 지도의 원 안으로 옮기세요.'; }
    return [why, tip.trim()];
  }
  U.result = (trend) => {
    const b = G.battle, team = b.players[V.player].team, last = G.result(), win = last.winner === team, draw = last.winner < 0, box = $('result'), [why, tip, next] = draw ? ['양쪽이 똑같이 싸웠어요.', ''] : reason(b, team, win); box.className = `screen ${draw ? '' : win ? 'win' : 'lose'}`; box.hidden = false; $('hud').hidden = true; $('lab').hidden = $('help').hidden = true;
    // 들고 온 것: 이름 옆에 룬 그림, 아래에 글쇠와 스킬 이름. 영웅에게 센지는 가리키면 나오는 설명에 있다
    // 엔진의 기록은 병종마다 하나라, 같은 병종을 두 칸에 넣었으면 준 피해부터는 한 칸으로 합쳐 보인다
    const kit = (def, s, who, slot) => def.skills.filter((sk) => s.skills.includes(sk.id)).sort((x, y) => s.skills.indexOf(x.id) - s.skills.indexOf(y.id)).map((sk, k) => `<span data-skill="${def.id}/${sk.id}/${I.keyName.skill(k)}/${G.runesTaken(def, s.runes || []).map((q) => q.id).join('+')}"><b>${I.keyName.skill(k)}</b> ${sk.name} <em>${G.Deeds.skill(who, slot, sk.id)}</em></span>`).join('');
    const table = (p) => { const S = b.stats[p.id], rows = G.cardOrder(p.slots.map((s) => s.unit)).map((i) => { const s = p.slots[i], all = b.units.filter((u) => u.owner === p.id && u.slot === i), x = S[s.unit] || {}; return { id: s.unit, kit: kit(D.byId[s.unit], { skills: all[0].skills.map((k) => k.id), runes: s.runes }, p.id, i), runes: G.runesTaken(D.byId[s.unit], s.runes || []).map(G.runeIcon).join(''), gain: G.runesTaken(D.byId[s.unit], s.runes || []).map((q) => `<div>${G.runeIcon(q)}${G.RuneFx.result(p.id, i, q.id)}</div>`).join('') || '–', n: all.filter(came).length, late: all.filter((u) => !came(u)).length, left: all.filter((u) => u.alive).length, dmg: Math.round((x.dmg || 0) + (x.tickDmg || 0)), kills: x.kills || 0, heal: Math.round(x.heal || 0), share: share(x), value: worth(x) / spent([p.id], s.unit) }; }), best = Math.max(...rows.map((r) => r.value)), late = rows.some((r) => r.late); return `<table class="num"><tr><th>병종과 스킬</th><th>남음</th>${late ? '<th>못 옴</th>' : ''}<th>준 피해</th><th>쓰러뜨림</th><th>고침</th><th>룬 덕분</th></tr>${rows.map((r, i) => `<tr class="${r.value === best && best > 0 ? 'best' : ''}"><td><div class="kit">${face(r.id, G.hue(b, V.player, p.id), p.id)}<div><span class="nm">${name(r.id)}${r.runes}${i && rows[i - 1].id === r.id ? '' : `${r.share ? `<i class="share">${r.share}</i>` : ''}`}</span><small>${r.kit}${i && rows[i - 1].id === r.id ? '' : `${r.value === best && best > 0 ? '<i class="share ace" title="쓴 눈꽃에 견주어 가장 큰 몫을 했어요">값어치 으뜸</i>' : ''}`}</small></div></div></td><td>${r.left}/${r.n}</td>${late ? `<td>${r.late ? `${r.late}명` : '–'}</td>` : ''}${i && rows[i - 1].id === r.id ? '' : [r.dmg, r.kills, r.heal || '–'].map((v) => `<td rowspan="${rows.filter((q) => q.id === r.id).length}">${v}</td>`).join('')}<td class="gain">${r.gain}</td></tr>`).join('')}</table>`; };
    const O = G.match, solo = O.bots.length > 0, ours = b.players.filter((p) => p.team === team).sort((p, q) => (q.id === V.player) - (p.id === V.player)), foes = b.players.filter((p) => p.team !== team), F = G.friends, tables = (l) => l.map((p) => `<div>${O.net ? `<h2 class="name">${F.mark(G.hue(b, V.player, p.id))}${F.esc(F.nameOf(p.id))}${p.id === V.player ? ' · 나' : ''}${last.winner === p.team ? ' <em>이겼어요</em>' : ''}${G.Flag.told(p)}</h2>` : ''}${table(p)}</div>`).join('');
    // 셋 넷이 한 판: 왼쪽은 순위와 누가 누구를 쓰러뜨렸나, 오른쪽은 고른 한 사람의 부대. 표 넷을 다 펴면 화면을 넘친다
    const many = b.players.length > 2, l = many ? ranks(b) : [], pair = b.teams === 2, who = (p) => `${F.mark(G.hue(b, V.player, p.id))}${F.esc(F.nameOf(p.id) || '상대')}`, T = G.tale, sum = (r) => r.reduce((s, x) => s + x, 0), cell = (p, q, x) => (p === q ? '<td class="self"></td>' : `<td class="${x ? '' : 'zero'}">${x}</td>`);
    const board = () => `<table class="num"><tr><th rowspan="2">${pair ? '' : '순위'}</th><th rowspan="2">누르면 부대가 보여요</th><th rowspan="2">남음</th><th class="mid" colspan="${l.length}">쓰러뜨린 상대</th><th rowspan="2">모두</th></tr><tr class="heads">${l.map(({ p }) => `<th>${F.mark(G.hue(b, V.player, p.id))}</th>`).join('')}</tr>${l.map(({ p, at, won }) => { const all = b.units.filter((q) => q.owner === p.id && !q.guide && came(q)); return `<tr data-p="${p.id}"><td>${pair ? (won ? '이김' : draw ? '비김' : '짐') : `${at}등`}</td><td><button class="who">${who(p)}${p.id === V.player ? '<i>나</i>' : p.team === team ? '<i>같은 편</i>' : ''}${O.net && O.net.cfg.players[p.id].gone ? '<i>나감</i>' : ''}</button></td><td>${all.filter((q) => q.alive).length}/${all.length}</td>${l.map((q) => cell(p, q.p, T.by[p.id][q.p.id])).join('')}<td>${sum(T.by[p.id])}</td></tr>`; }).join('')}${sum(T.storm) ? `<tr class="storm"><td></td><td>눈폭풍</td><td></td>${l.map((q) => cell(0, 1, T.storm[q.p.id])).join('')}<td>${sum(T.storm)}</td></tr>` : ''}</table>`;
    const did = G.Hits.tally, got = did ? [did.hit && `${did.hit}명 맞힘`, did.down && `${did.down}명 쓰러뜨림`, did.mend && `${did.mend}명 고침`].filter(Boolean).join(' · ') : '', byHand = did && did.n ? `<p class="tip best">내 손으로 쓴 스킬 <b>${did.n}번</b>${got && ': ' + got}</p>` : '';
    const one = G.Hits.best, shot = byHand + (one ? `<p class="tip best">가장 큰 한 방: <b>${one.name}</b>, ${one.ids.size}명 맞힘${one.down.size ? ` · ${one.down.size}명 쓰러뜨림` : ''}</p>` : '');
    box.innerHTML = `<div class="sheet"><h1>${draw ? '비겼어요' : win ? '이겼어요!' : '졌어요'}</h1><p class="why">${why}</p><p class="tip">${tip || `싸운 시간 ${mmss(b.now / SPS)}`}</p>${next ? `<p class="tip next"><b>${next[0]}</b> ${next[1]}</p>` : ''}${shot}<canvas id="graph"></canvas>${many ? `<div id="sides" class="many"><section id="board">${board()}</section><section id="army"></section></div>` : `<div id="sides"${O.net ? ' class="each"' : ''}><section><h2 style="color:var(--me)"${O.net ? ' hidden' : ''}>${ours.length > 1 ? '우리 편' : '내 부대'}${O.net ? '' : G.Flag.told(ours[0])}</h2>${tables(ours)}</section><section><h2 style="color:var(--foe)"${O.net ? ' hidden' : ''}>상대 부대${solo ? ` (${G.LEVELS.find((l) => l.id === G.level).name})` : ''}${O.net ? '' : G.Flag.told(foes[0])}</h2>${tables(foes)}</section></div>`}<div id="start">${solo ? '<div class="row"><button class="ghost" id="same">같은 판 다시</button><button class="ghost" id="edit">부대 바꾸기</button></div><button class="big" id="next">새 상대와 한 판 더</button>' : `<span></span><button class="big" id="leave">${O.net ? '방으로' : '나가기'}</button>`}</div></div>`;
    if (many) { const pick = (id) => { const p = b.players[id]; for (const e of box.querySelectorAll('#board tr[data-p]')) e.classList.toggle('on', Number(e.dataset.p) === id); $('army').innerHTML = `<h2 class="name">${who(p)}${G.Flag.told(p)}</h2>${table(p)}`; }; for (const e of box.querySelectorAll('#board tr[data-p]')) e.onclick = () => pick(Number(e.dataset.p)); pick(V.player); }
    graph(trend); if (!solo) { $('leave').onclick = () => { if (O.net) { G.playing = false; box.hidden = true; } else G.quit(); if (O.leave) O.leave(); }; return; }
    $('same').onclick = () => G.again(true); $('next').onclick = () => G.again(false); $('edit').onclick = () => G.quit();
  };
  // 시간에 따라 남은 부대. 두 편이면 파랑이 우리 편, 빨강이 상대. 셋 넷이 하면 선 끝에 이름을 적고, 색을 못 갈라도 보이게 선 위에 그 사람의 모양을 얹는다
  function graph(trend) {
    const b = G.battle, many = b.players.length > 2, F = G.friends, me = b.players[V.player].team, lines = b.teams > 2 ? trend[0].map((_, t) => { const p = b.players.find((q) => q.team === t); return { k: t, hue: G.hue(b, V.player, p.id), name: p.id === V.player ? '나' : F.nameOf(p.id) || '상대' }; }).sort((x, y) => (x.k === me) - (y.k === me)) : [{ k: 1, hue: 0, name: '상대 편' }, { k: 0, hue: 1, name: '우리 편' }];
    const c = $('graph'), r = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, x = c.getContext('2d'), font = '"Apple SD Gothic Neo","Malgun Gothic",sans-serif'; c.width = w * r; c.height = h * r; x.scale(r, r); const n = trend.length; if (n < 2) return;
    x.font = `800 12.5px ${font}`; const right = many ? 34 + Math.max(...lines.map((l) => x.measureText(l.name).width)) : 12, top = Math.max(...trend.flat(), 1), px = (i) => 12 + i / (n - 1) * (w - 12 - right), py = (v) => h - 20 - v / top * (h - 32);
    for (const l of lines) { x.beginPath(); trend.forEach((t, i) => (i ? x.lineTo(px(i), py(t[l.k])) : x.moveTo(px(i), py(t[l.k])))); x.strokeStyle = many ? G.M.TEAMS[l.hue].color : l.k ? '#e8432e' : '#1f55d8'; x.lineWidth = 3; x.lineJoin = 'round'; x.stroke(); }
    const mark = (hue, X, Y, s) => { x.lineWidth = 3; x.strokeStyle = '#ffffff'; F.shape(x, hue, X, Y, s); x.stroke(); F.shape(x, hue, X, Y, s); };
    if (many) { // 이름은 선이 끝난 높이에서 서로 비켜 놓는다
      lines.forEach((l, j) => { for (let q = 0; q < 5; q++) { const i = Math.round((q + (j + 0.5) / lines.length) / 5 * (n - 1)); if (trend[i][l.k] > 0) mark(l.hue, px(i), py(trend[i][l.k]), 4.5); } });
      const ends = lines.map((l) => ({ l, y: py(trend[n - 1][l.k]) })).sort((p, q) => p.y - q.y), gap = 17; ends.forEach((e, i) => { if (i) e.y = Math.max(e.y, ends[i - 1].y + gap); }); for (let i = ends.length - 1, y = h - 10; i >= 0; i--, y -= gap) ends[i].y = Math.min(ends[i].y, y);
      for (const { l, y } of ends) { mark(l.hue, w - right + 14, y, 5); x.fillStyle = '#1d2a4d'; x.textAlign = 'left'; x.fillText(l.name, w - right + 25, y + 4.5); }
    }
    const got = (G.tale && G.tale.gifts) || []; for (const q of got) { // 선물을 집은 때: 집은 편의 선 위에 그 물건을 얹는다. 테두리 모양이 편을 알린다
      const p = b.players[q.player], i = clamp(q.at / SPS, 0, n - 1), k = b.teams > 2 ? p.team : p.team === me ? 0 : 1, X = clamp(px(i), 14, w - right - 12), Y = clamp(py(trend[Math.round(i)][k]) + (k === 0 ? -15 : 15), 13, h - 34), hue = G.hue(b, V.player, p.id), hex = G.M.TEAMS[hue].color, im = G.Items.pic(q.kind);
      x.beginPath(); x.roundRect(X - 12, Y - 12, 24, 24, 7); x.fillStyle = '#ffffff'; x.fill(); x.lineWidth = 2.5; x.strokeStyle = hex; x.stroke(); if (im.complete) x.drawImage(im, X - 9, Y - 9, 18, 18); mark(hue, X + 11, Y - 10, 4.5); x.fillStyle = hex; F.shape(x, hue, X + 11, Y - 10, 4.5);
    }
    x.fillStyle = '#34416a'; x.font = `700 13px ${font}`; x.textAlign = 'left'; x.fillText(`눈밭에 있는 부대의 크기${got.length ? ' · 그림은 선물을 집은 때' : ''}`, 12, h - 6); x.textAlign = 'right'; x.fillText(mmss((n - 1)), w - right, h - 6);
  }
  U.advice = advice; U.crown = CROWN;
  G.UI = U;
})(window.SnowGame);
