// 부관: 내 부대의 지휘를 잠시 맡는다. 참가자가 아니라서 자리도 이름도 없고, 명령은 내 이름으로 나간다. 머리는 보통 봇의 것이라 내가 보는 것만 본다.
//   G.pilot.set(켬), G.pilot.step(전투) 스텝마다, G.pilot.touch(병사 번호들) 손으로 명령했을 때
// 손으로 명령한 병사는 HAND 스텝 동안, 전진시킨 병사는 전진하는 동안 내 것이다.
// 말은 방금 실제로 내린 명령과 판단에서만 나온다. 지어낸 말은 하지 않는다.
(function (G) {
  'use strict';
  const { V, UI, D, Input: I } = G, $ = (id) => document.getElementById(id), HAND = 240, SPS = 30, GAP = 75, AGAIN = 270; // GAP: 말과 말 사이, AGAIN: 같은 말을 다시 하기까지(스텝)
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), tail = (w) => (w.charCodeAt(w.length - 1) - 0xAC00) % 28 > 0, eul = (w) => `${w}${tail(w) ? '을' : '를'}`;
  let spoke = -999, weight = 0, last = new Map(), was = {}, bye = 0, idle = '', way = '', mind = null, of = null; const hand = new Map();

  // 누가 부관인가: 이름의 이스터에그가 먼저이고, 아니면 부대의 진영이 정한다
  const AIDES = { snow: 'officer', sprout: 'pea', fire: 'emberKid', human: 'soldier' };
  function who() {
    const look = window.SnowLooks.aideFor(G.match.net ? G.friends.nameOf(V.player) : G.friends.myName()); if (look) return { type: 'rabbitHero', look };
    const me = G.battle.players[V.player], first = me.slots[0]; return { type: AIDES[me.tribe || (first && D.byId[first.unit].tribe) || 'snow'] || AIDES.snow };
  }
  // 몸짓: 말할 때마다 하나. 풀이 죽은 것(sad)만 다음 말까지 이어진다. 병사와 같은 모형과 동작이라 숨 쉬고 눈을 깜빡인다
  const MOODS = {
    talk: (t) => (t < 0.9 ? { y: Math.abs(Math.sin(t * 7)) * 0.05, turn: Math.sin(t * 7) * 0.12 } : {}),
    hello: (t) => (t < 1 ? { y: Math.sin(Math.min(1, t / 0.6) * Math.PI) * 0.32, turn: -Math.PI * 2 * (1 - Math.pow(1 - Math.min(1, t / 0.7), 3)) } : {}),
    go: (t) => (t < 1.8 ? { clip: 'move', turn: 0.35 } : {}),
    skill: (t) => (t < 1.2 ? { zeal: Math.sin(Math.min(1, t / 1.2) * Math.PI), beat: (t * 2.5) % 1, y: Math.max(0, Math.sin(t * 5.2)) * 0.1 } : {}),
    happy: (t) => (t < 1.6 ? { y: Math.abs(Math.sin(t * 7.8)) * 0.2, turn: Math.sin(t * 7.8) * 0.3 } : {}),
    alarm: (t) => (t < 1.8 ? { clip: 'move', turn: Math.sin(t * 9) * 0.7 } : {}),
    sad: (t) => ({ sag: Math.min(1, t * 3) * 0.5, turn: Math.sin(t * 2.4) * 0.18 })
  };
  let body = '', mood = 'talk', since = 0;
  function stand(box) {
    const a = who(), key = a.type + (a.look ? a.look.id : ''); if (key === body) return; body = key; const look = a.look, u = G.M.UNITS[a.type], tall = (look ? 1.62 : u.top) + 0.42, far = tall / (2 * Math.tan(13 * Math.PI / 180)); // 뛰어올라도 잘리지 않게 위를 비운다
    const c = V.stage(208, 240, 2, () => { const m = MOODS[mood]((performance.now() - since) / 1000), turn = -0.55 + (m.turn || 0); return [Object.assign({ type: a.type, look, team: G.COLOR.me, x: 0, z: 0, clip: 'idle', empty: true, slide: 0 }, m, { yaw: turn, turn: undefined, scale: 1 })]; }, { from: [Math.sin(0.5) * Math.cos(0.26) * far, tall * 0.47 + Math.sin(0.26) * far, Math.cos(0.5) * Math.cos(0.26) * far], at: [0, tall * 0.47, 0], fov: 26 });
    c.setAttribute('aria-hidden', 'true'); box.replaceChildren(c);
  }
  function show(text, how = 'talk') {
    const e = $('aide'); clearTimeout(bye); if (!e.firstChild) e.innerHTML = '<span class="who"></span><b></b>';
    if (how !== mood || how !== 'sad') { mood = how; since = performance.now(); }
    stand(e.firstChild); const b = e.lastChild; b.innerHTML = text; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; e.hidden = false;
  }
  const hide = () => { clearTimeout(bye); $('aide').hidden = true; };
  // 무거운 말(3 물러나기·폭풍, 2 스킬·선물, 1 나아가기)은 가벼운 말을 곧바로 밀어낸다
  function say(now, w, key, text) { // 몸짓은 말의 갈래가 정한다
    if (now - (last.get(key) ?? -999) < AGAIN || now - spoke < (w > weight ? SPS : GAP)) return; last.set(key, now); spoke = now; weight = w; show(text, key === 'home' ? 'sad' : key === 'storm' ? 'alarm' : key.startsWith('skill') ? 'skill' : key === 'heap' || key === 'spread' ? 'talk' : 'go');
  }

  // 이번에 내린 명령들과 봇 머리의 상태를 보고 할 말을 고른다. 앞의 것일수록 중요하다
  function brief(b, v, out, m) {
    const l = [], add = (w, key, text) => l.push([w, key, text]), foes = v.foes.filter((e) => !e.guide), men = v.own, unit = (id) => b.units[id], s = v.storm;
    if (m.home && !was.home) add(3, 'home', '우리가 밀려요. <i>캠프로 물러나</i> 고칠게요');
    if (!m.home && was.home) add(3, 'back', foes.some((e) => gap(e, v.camp) < 9) ? '적이 캠프까지 왔어요. <i>맞서 싸울게요</i>' : '이제 <i>다시 나갈게요</i>');
    if (m.heap && !was.heap) add(3, 'heap', '적이 없는 틈에 <i>눈더미를 놓고</i> 쉬어 갈게요');
    was = { home: !!m.home, heap: !!m.heap };
    const moved = new Set(out.filter((c) => c.type === 'move').flatMap((c) => c.units)), r = m.safeR(v), out2 = men.filter((u) => moved.has(u.id) && Math.hypot(u.x - s.x, u.y - s.y) > r - 0.3).length;
    if (out2 && !m.home) add(3, 'storm', `눈폭풍이 와요. ${out2}명을 <i>원 안으로</i> 옮겨요`);
    for (const c of out) if (c.type === 'skill') {
      const u = unit(c.units[0]), sk = u && u.skills.find((q) => q.id === c.skill); if (!sk || u.guide) continue; const t = c.target !== undefined && unit(c.target);
      add(2, 'skill' + sk.id, `${t && t.team !== u.team ? `상대 ${eul(t.def.name)} 노려 ` : ''}${u.def.name}의 <i>${eul(sk.name)}</i> 써요`);
    }
    if (out.some((c) => c.type === 'spread')) add(2, 'spread', '포탄을 쏘는 적이 많아요. <i>벌려 서게</i> 할게요');
    if (m.errand && m.errand.id >= 0 && moved.has(m.errand.id)) add(2, 'gift' + m.errand.item, '한 명을 보내 <i>선물</i>을 주워 올게요');
    const go = out.filter((c) => c.type === 'amove').sort((a, c) => c.units.length - a.units.length)[0];
    if (go && !m.home) {
      const camp = v.foeCamps.some((p) => gap(p, go) < 4); way = foes.length ? '적에게' : camp ? '상대 캠프 쪽으로' : gap(v.flag, go) < 4 ? '한가운데로' : '';
      if (foes.length) add(1, 'fight', `적 ${foes.length}명이 보여요. <i>싸우러 갈게요</i>`);
      else if (camp) add(1, 'camp', '적이 안 보여요. <i>상대 캠프 쪽</i>으로 가 볼게요');
      else if (gap(v.flag, go) < 4) add(1, 'mid', '<i>한가운데</i>로 나아갈게요');
      else if (v.ghosts.some((g) => gap(g, go) < 1)) add(1, 'ghost', '적이 <i>마지막에 보인 곳</i>으로 가 볼게요');
      else add(1, 'look', '적을 <i>찾아 나설게요</i>');
    }
    l.sort((a, c) => c[0] - a[0]); for (const q of l) { const before = spoke; say(b.now, ...q); if (spoke !== before) return; }
    if (b.now - spoke > 6 * SPS && men.length) { const t = state(b, v, m, men, foes); if (t !== idle) { idle = t; spoke = b.now; weight = 0; show(t, m.home || (t.startsWith('적이 더') || t.startsWith('많이 잃')) ? 'sad' : t.includes('앞서요') ? 'happy' : t.endsWith('가는 중이에요') ? 'go' : 'talk'); } }
  }
  // 달리 할 말이 없을 때: 하고 있는 일과 형세. 형세는 부대 가까이(14칸) 보이는 적과 견준 값 × 남은 체력, 그리고 요 10초에 잃고 쓰러뜨린 값이다
  function state(b, v, m, men, foes) {
    const held = men.filter((u) => mine(b, u.id)).length; if (held) return `${held}명은 직접 지휘 중이에요. <i>나머지 ${men.length - held}명</i>은 제가 맡을게요`; if (m.home) return '<i>캠프에서 고치는</i> 중이에요'; if (m.heap) return '<i>눈더미 곁에서 쉬는</i> 중이에요';
    const c = men.reduce((q, u) => ({ x: q.x + u.x / men.length, y: q.y + u.y / men.length }), { x: 0, y: 0 }), near = foes.filter((e) => gap(e, c) < 14), worth = (l) => l.reduce((n, u) => n + u.price * u.hp / u.maxHp, 0);
    if (near.length && men.some((u) => u.target >= 0)) { const f = UI.flow(), lean = f.lost + f.won < 200 ? 1 : (f.won + 100) / (f.lost + 100), k = worth(men) / worth(near); /* 지금 남은 값이 커도 요 10초에 많이 잃고 있으면 앞선다고 하지 않는다 */ if (lean < 0.6) return '많이 잃고 있어요. <i>도와주시면</i> 좋겠어요'; return k > 1.3 && lean >= 0.9 ? '이 싸움은 <i>우리가 앞서요</i>' : k < 0.77 ? '적이 더 세요. <i>도와주시면</i> 좋겠어요' : '<i>팽팽해요</i>. 스킬 때를 보고 있어요'; }
    return way ? `<i>${way}</i> 가는 중이에요` : '<i>적을 찾는</i> 중이에요';
  }
  const mine = (b, id) => b.now - (hand.get(id) ?? -HAND) < HAND || (!!I.advance && I.advance.ids.includes(id));

  // 손으로 쓰게 둔 자동 스킬(봄비, 큰 풍등…)은 봇 머리도 자동 시전에 맡긴다. 그래서 부관이 있는 동안만 켜고, 돌려줄 때 제가 켠 것만 끈다
  let lent = [];
  const auto = (l, on) => l.forEach(([slot, skill]) => G.battle.command({ player: V.player, type: 'autoSkill', slots: [slot], skill, on }));
  const byHand = (b) => b.players[V.player].slots.flatMap((s, i) => { const u = b.units.find((o) => o.owner === V.player && o.slot === i); return u ? u.skills.filter((k) => k.auto && !b.autoOn(V.player, i, k.id)).map((k) => [i, k.id]) : []; });

  const cued = new Map();   // 부관이 스킬을 시킨 병사 → 그때. 결과의 "내 손으로"에서 뺀다
  G.pilot = {
    cast(id) { return G.battle.now - (cued.get(id) ?? -999) <= G.battle.R.skill.keep + 30; },
    on: false,
    touch(ids) { for (const id of ids) cued.delete(id); if (this.on) for (const id of ids) hand.set(id, G.battle.now); },
    reset() { this.on = false; mind = null; lent = []; hand.clear(); cued.clear(); hide(); },
    set(on) {
      if (on === this.on || (on && (!G.playing || G.watching || G.battle.over))) return;
      this.on = on; hand.clear(); mind = null; last = new Map(); was = {}; idle = way = ''; weight = 3; spoke = G.battle.now; G.sound('pick'); UI.dirty = true;
      if (on) lent = byHand(G.battle); auto(lent, on); if (!on) lent = [];
      if (on) { I.cancel(); I.advance = null; I.ride(); show('제가 맡을게요! <i>직접 명령한 병사</i>는 잠시 그대로 둘게요', 'hello'); } else { show('<i>지휘를 돌려드려요</i>'); bye = setTimeout(hide, 1600); }
    },
    step(b) {
      if (!this.on) return; if (b.over || G.watching) { this.reset(); return; }
      if (!mind || of !== b) { of = b; mind = window.SnowRivals.commander('normal', V.player, G.match.seed, -1); }
      if (b.now % mind.every !== 0) return; const v = b.observe(V.player), sent = [];
      for (const c of mind.mind.think(v)) { const q = Object.assign({}, c, { player: V.player }); if (c.units) { q.units = c.units.filter((id) => !mine(b, id)); if (!q.units.length) continue; } b.command(q); if (q.units) sent.push(q); if (q.type === 'skill') for (const id of q.units) cued.set(id, b.now); }
      brief(b, v, sent, mind.mind);
    }
  };
})(window.SnowGame);
