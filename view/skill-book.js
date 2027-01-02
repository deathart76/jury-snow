// 스킬 도감: 종족마다 병종과 영웅이 하는 일, 약점, 스킬을 한곳에서 읽는다. 대기실과 부대 짜기, 싸우는 중의 도움말(?)에서 연다. 여럿이 하는 판이 있어 읽는 동안에도 판은 멈추지 않는다.
// 글은 다른 화면과 같은 자리(G.say, G.skillSay, G.skillWhy, G.skillWeak)에서 읽는다. 병종과 스킬이 늘면 저절로 나온다.
// 여기에만 있는 글은 둘: 카드의 한 줄이 못 담은 늘 켜진 힘(ALWAYS)과 종족의 낱말(WORDS, 바탕은 docs/rts/cards-tribes.md)
(function (G) {
  'use strict';
  const D = G.D, T = window.SnowTribes, CROWN = '<svg class="crown" viewBox="0 0 24 24"><path d="M3 19h18l1.500-12-6 4L12 4 7.500 11l-6-4z"/></svg>';
  // [이름, 글]. 병종 자료에 그 힘이 있을 때만 나온다
  const ALWAYS = [
    [(u) => u.parch, '마른 열기', '곁의 적은 치유와 회복이 덜 들어요. 새싹이 가장 크게, 눈사람이 가장 적게 깎여요. 곁을 벗어나거나 쓰러지면 풀려요'],
    [(u) => u.aura && u.aura.give, '곁의 친구에게', '가까이 있는 친구들이 더 아프게 치고 조금 빨리 걸어요'],
    [(u) => u.aura && u.aura.healPermille, '곁의 친구에게', '가까이 있는 친구들의 체력이 조금씩 차올라요'],
    [(u) => u.regen, '스스로 낫기', '싸우는 동안에도 체력이 조금씩 차올라요'],
    [(u) => u.crit, '급소 맞히기', '가끔 훨씬 아프게 맞혀요'],
    [(u) => u.hero && u.detect, '밝은 눈', '가까이 숨은 적을 찾아내요']
  ];
  const ROOT = ['뿌리', '멈춰 서면 내려요. 안 밀리고 조금씩 나아요. 다시 움직이려면 뽑는 데 잠깐 걸려요. 눈사람이 붙어서 때리면 얼어서 잠깐 뿌리로는 못 나아요'];
  const WORDS = {
    snow: [['찬 몸', '몸이 차가워서 붙은 불씨가 약하게 타고 빨리 꺼져요'],
      ['찬 손', '눈붙이가 고칠 때마다 고친 친구의 불씨가 조금씩 꺼져요. 눈붙이가 쓰러지거나 재가 묻어 치유가 끊기면 못 꺼요'],
      ['언 뿌리', '붙어서 때린 새싹의 뿌리는 얼어서 잠깐 낫지 못해요. 던진 눈으로는 얼지 않아요'],
      ['식는 불길', '눈에 맞은 불꽃 병사는 불길이 빨리 식어서 약해지고 느려져요']],
    human: [['짝', '눈싸움 꼬마는 곁에 꼬마 친구가 있으면 더 빨리 던져요. 뭉쳐 세울수록 좋아요'],
      ['털어 주기', '코코아 수레가 고친 친구는 불씨와 느려짐, 찬바람이 풀려요']],
    sprout: [['자람', '머리 위 잎이에요. 싸울수록 자라서 세지고 덜 아파요'], ROOT, ['생나무', '자랄수록 불씨에 덜 타요. 갓 나온 새싹은 그대로 타요']],
    fire: [['불길', '머리 위 불이에요. 클수록 세고 빨라요. 싸우면 줄고 쉬면 다시 커져요'],
      ['불씨', '붙으면 조금씩 타요. 여러 겹 쌓이면 곁의 친구에게 옮겨붙어요. 봄비가 꺼 주고, 차가운 눈사람 몸에서는 약하게 타요. 눈붙이가 고치면 조금씩 꺼져요'],
      ['불쏘시개', '곁에서 적이 쓰러지면 체력을 조금 되찾아요. 비싼 적일수록 많이요'],
      ['녹는 눈덩이', '불길이 크면 멀리서 던진 눈덩이가 녹아서 덜 아파요. 맞을수록 불길이 식어서 덜 녹아요']]
  };

  const css = document.createElement('style'); css.textContent = `
#book{--ink:#2b2340;--dim:#5c5263;--paper:#fffefe;--line:#e8dfe3;--go:#d74f7f;position:fixed;inset:0;z-index:55;display:flex;padding:14px;background:rgba(28,46,92,.55);color:var(--ink);font-family:"Avenir Next","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif;word-break:keep-all}
#book .sheet{width:min(1120px,100%);height:min(760px,100%);padding:16px 20px;display:flex;flex-direction:column;gap:12px;border-radius:22px;background:var(--paper);overflow:hidden}
#book .head{display:flex;align-items:center;gap:14px}#book h2{margin:0;font-size:22px}#book .head .seg{flex:1;display:flex;gap:4px}#book .head .seg button{flex:0 1 110px;min-height:40px;font-size:15px;background:#f6eaf1}#book .head .seg button[aria-pressed=true]{background:var(--ink);color:#fff}
#book .shut{min-height:40px;padding:0 18px;border-radius:11px;background:#f6eaf1;font-weight:800;font-size:15px}#book button{touch-action:manipulation}#book button:hover:not([aria-pressed=true]){background:#f0dce7}
#book .two{flex:1;min-height:0;display:grid;grid-template-columns:336px minmax(0,1fr);gap:18px}
#book .list{overflow-y:auto;display:grid;grid-template-columns:1fr 1fr;gap:6px;align-content:start;padding:3px}#book .list button{display:flex;align-items:center;gap:6px;min-height:52px;padding:3px 8px 3px 4px;border-radius:12px;background:#faf4f8;font-weight:800;font-size:14px;line-height:1.15;text-align:left}#book .list img{width:44px;height:44px;flex:none}#book .list button[aria-pressed=true]{background:#fff0f5;box-shadow:inset 0 0 0 3px var(--go)}#book .list .wide{grid-column:1/-1;padding-left:14px}
#book .crown{width:17px;height:17px;fill:#ffc23d;stroke:#8a5a00;stroke-width:1.5;vertical-align:-3px;margin-left:3px}
#book .page{overflow-y:auto;padding:3px 10px 8px 3px;outline:none}#book .who{display:flex;align-items:center;gap:14px;margin-bottom:12px}#book .who img{width:96px;height:96px;flex:none;border-radius:20px;background:#faf4f8}#book h3{margin:0 0 3px;font-size:24px}#book p{margin:3px 0;font-size:15.5px;line-height:1.45;font-weight:600}
#book h4{margin:16px 0 6px;font-size:15px;color:var(--dim)}#book h4 small{font-size:14px;font-weight:600;margin-left:6px}
#book .one{background:#faf4f8;border-radius:14px;padding:11px 15px;margin-bottom:8px}#book .one strong{font-size:17px}#book .one.hold{background:#fff4e4}#book .one.this{box-shadow:inset 0 0 0 3px var(--go)}#book .top{display:flex;justify-content:space-between;align-items:baseline;gap:12px}#book .top em{font-style:normal;font-weight:700;font-size:14px;color:var(--dim);white-space:nowrap}
#book .good::before,#book .bad::before{font-weight:800;margin-right:5px;font-size:14px}#book .good::before{content:"▲ 이럴 때";color:#12805c}#book .bad::before{content:"▼ 약한 점";color:#b3362a}#book .use{color:var(--dim);font-size:14px}`;
  document.head.append(css);

  const box = document.createElement('div'); box.id = 'book'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', '스킬 도감'); document.body.append(box);
  let tribe = 'snow', unit = '', back = null;
  // 길잡이는 병종 자료에 없고 엔진이 판마다 세운다. 작은 판을 하나 만들어 그 자료를 읽는다
  const guide = (() => { try { const b = window.SnowBattle.create({ players: [0, 1].map((team) => ({ team, slots: [{ unit: 'thrower', count: 1 }] })) }), u = b.units.find((q) => q.guide); return u ? Object.assign({}, u.def, { id: 'guide', name: '길잡이 펭귄' }) : null; } catch (e) { console.warn('길잡이의 자료를 읽지 못했어요', e); return null; } })();
  const GUIDE_SAY = '누구나 하나씩 데리고 나가요. 싸우지는 않고, 부대를 따라다니며 숨은 적을 찾아내요. 상대 깃발에 잠깐 붙어 있으면 뽑아 올 수 있어요';
  const make = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  // 이름 영웅은 숨은 재미라 아무에게나 보이지 않는다: 내 이름이 그 영웅이거나 지금 판에 나와 있을 때만
  const met = (u) => u.persona === window.SnowNet.persona(G.friends.myName()) || !!(G.playing && G.battle && G.battle.units.some((q) => q.def === u || (q.def && q.def.id === u.id)));
  const named = D.all().filter((u) => u.seat);
  const unitsOf = (id) => { const l = G.usable.concat(named.filter(met)).filter((u) => D.tribeOf(u.id) === id); return l.filter((u) => u.hero).concat(l.filter((u) => !u.hero)); };
  const pic = (u) => `<img alt="" src="${G.V.face(u === guide ? 'scout' : u.id, G.COLOR.me)}">`;
  const weakOf = (u) => (T.UNIT_WEAK && T.UNIT_WEAK[u.id]) || '';

  const reach = (sk) => (sk.range && sk.cast !== 'instant' ? ` · ${Math.round(sk.range)}칸까지` : '');
  const skillsOf = (u) => (u === guide ? u.skills : G.skillsOf(u));
  function skillPart(sk) {
    const weak = G.skillWeak(sk), why = G.skillWhy(sk), say = G.skillSay(sk), cool = sk.cooldown ? `다시 쓰기 ${Math.round(sk.cooldown / 30)}초` : '';
    return `<div class="one" data-sk="${sk.id}"><div class="top"><strong>${sk.name}</strong><em>${cool}</em></div><p>${say} ${G.heroSay(sk)}</p>${why && !say.includes(why) ? `<p class="good">${why}</p>` : ''}${weak ? `<p class="bad">${weak}</p>` : ''}<p class="use">${G.Tip.how(Object.assign({}, sk, { cooldown: 0 }))}${reach(sk)}${sk.auto ? ` · ${G.autoSay(sk)} 써요` : ''}</p></div>`;
  }
  function unitPage(u) {
    const l = skillsOf(u), n = Math.min(u.skillSlots || 1, l.length), hold = ALWAYS.filter((a) => a[0](u)), weak = weakOf(u);
    return `<div class="who">${pic(u)}<div><h3>${u.name}${u.hero ? CROWN : ''}</h3><p>${u === guide ? GUIDE_SAY : G.say(u.id)}</p>${weak ? `<p class="bad">${weak}</p>` : ''}</div></div>${hold.length ? `<h4>늘 켜진 힘</h4>${hold.map((a) => `<div class="one hold"><strong>${a[1]}</strong><p>${a[2]}</p></div>`).join('')}` : ''}${l.length ? `<h4>스킬${n < l.length ? `<small>이 가운데 ${n}개를 골라 데려가요</small>` : ''}</h4>${l.map(skillPart).join('')}` : ''}`;
  }
  function tribePage() {
    const t = T.find(tribe);
    return `<div class="who">${pic(D.byId[t.face])}<div><h3>${t.name}</h3><p>${t.say}</p><p>${t.edge}</p></div></div>${(WORDS[tribe] || []).length ? '<h4>알아 두면 좋은 말</h4>' : ''}${(WORDS[tribe] || []).map(([a, c]) => `<div class="one hold"><strong>${a}</strong><p>${c}</p></div>`).join('')}`;
  }
  function draw(focus) {
    const list = unitsOf(tribe).concat(guide || []), now = list.find((u) => u.id === unit), old = box.querySelector('.list'), at = old && old.dataset.tribe === tribe ? old.scrollTop : 0;
    const sheet = make('div', 'sheet', '<div class="head"><h2>스킬 도감</h2><div class="seg"></div><button type="button" class="shut">닫기</button></div><div class="two"><div class="list"></div><div class="page" tabindex="0"></div></div>');
    const seg = sheet.querySelector('.seg'), side = sheet.querySelector('.list'); side.dataset.tribe = tribe; sheet.querySelector('.shut').onclick = close;
    const put = (to, html, on, fn, cls, key) => { const b = make('button', cls || '', html); b.type = 'button'; b.dataset.b = key; b.setAttribute('aria-pressed', on); b.onclick = () => { fn(); draw(key); }; to.append(b); return b; };
    for (const id of T.ids()) put(seg, T.name(id), id === tribe, () => { tribe = id; unit = ''; }, '', `t:${id}`);
    put(side, `${T.name(tribe)}은 어떤 종족일까요?`, !now, () => { unit = ''; }, 'wide', 'u:');
    for (const u of list) put(side, `${pic(u)}<span>${u.name}${u.hero ? CROWN : ''}</span>`, u === now, () => { unit = u.id; }, '', `u:${u.id}`);
    sheet.querySelector('.page').innerHTML = now ? unitPage(now) : tribePage(); box.replaceChildren(sheet); side.scrollTop = at;
    const on = focus && box.querySelector(`[data-b="${focus}"]`); if (on) on.focus({ preventScroll: true }); else { const p = side.querySelector('[aria-pressed=true]'); p.scrollIntoView({ block: 'nearest' }); p.focus({ preventScroll: true }); }
  }
  // id 는 먼저 펼칠 병종이나 종족, skill 은 그 병종에서 보여 줄 스킬. 없으면 마지막에 보던 곳
  function open(id, skill) {
    if (!box.hidden) return; const u = id && D.byId[id]; if (id === 'guide') unit = id; if (u) { tribe = D.tribeOf(u.id); unit = u.id; } else if (id && T.ids().includes(id)) { if (tribe !== id) unit = ''; tribe = id; }
    back = document.activeElement; G.Tip.hide(); box.hidden = false; draw(); const s = skill && box.querySelector(`[data-sk="${skill}"]`); if (s) { s.classList.add('this'); s.scrollIntoView({ block: 'center' }); }
  }
  function close() {
    if (box.hidden) return; box.hidden = true; box.replaceChildren();
    if (G.playing) { if (document.activeElement) document.activeElement.blur(); } else if (back && back.isConnected) back.focus({ preventScroll: true }); back = null;
  }
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  // 펼친 동안의 글쇠는 게임으로 가지 않는다. Esc 로 닫는다
  addEventListener('keydown', (e) => {
    if (box.hidden) return; e.stopImmediatePropagation(); if (e.key !== 'Escape') return; e.preventDefault(); if (!e.repeat) close();
  }, true);
  // 싸우는 중: 앞에 선 병종, 없으면 내 부대의 첫 병종
  const now = () => { const p = G.playing && G.battle.players[G.V.player]; if (!p) return ''; const k = G.Input.front(); if (k === 'guide') return k; const u = G.battle.units.find((q) => q.owner === p.id && q.slot === k) || G.battle.units.find((q) => q.owner === p.id); return u ? u.def.id : ''; };
  G.Book = { open, close, now };
})(window.SnowGame);
