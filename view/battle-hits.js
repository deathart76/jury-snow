// 싸운 자국: 쓰러진 자리에 눈더미와 부대 색 목도리가 잠깐 남아 어디서 크게 싸웠는지 보인다.
// 손으로 쓴 기술이 몇 명을 맞히고 몇 명을 쓰러뜨렸는지 맞은 자리에 크게 띄운다. 저절로 나간 기술과 보통 공격은 말하지 않는다.
// 한 번 눌러 여럿이 함께 쓴 기술은 하나로 센다. 안 보이는 적이 맞은 것은 세지 않는다(안개 속을 알려 주지 않는다).
(function (G) {
  'use strict';
  const SPS = 30, H = {};
  // 기술이 나간 뒤 이만큼(스텝) 안에 맞은 것까지 그 기술의 몫이다. 날아가거나 이어지는 기술만 길게 잡는다
  const SPAN = { hopSlam: 45, bigBall: 70, tripleShot: 80, bigBoulder: 125, scatter: 140, tickBoulder: 220, tickBall: 125, blizzard: 130, roll: 90, earSpin: 100, bounce: 60, bigSpore: 95, bigLantern: 140, fireLine: 100, foxLap: 150, matchbox: 60, beeSwarm: 75, bambooLine: 70, kingMarble: 85, broDash: 50, bulldoze: 60, burrow: 100, giantBall: 60, foxFire: 45, thunder: 140, descend: 65, leadCharge: 45, boing: 60 }, NORMAL = 40;
  const SHOTS = new Set(['packed', 'pierce', 'bounce', 'kick', 'slide', 'weakIcicle', 'hop']), BOOMS = new Set(['bigBall', 'triple', 'bigBoulder', 'tickBoulder', 'scatter', 'leap', 'tick', 'bomb', 'flash', 'bigSpore', 'bigLantern', 'beeSwarm', 'kingMarble', 'sootCloud', 'bigPotato', 'giantBall', 'foxFire']);
  const LOBS = new Set(['bigBall', 'tripleShot', 'bigBoulder', 'scatter', 'tickBoulder', 'tickBall', 'bigSpore', 'bigLantern', 'beeSwarm', 'hopSlam', 'kingMarble', 'sootCloud', 'bigPotato', 'giantBall', 'foxFire', 'descend']); // 자리를 골라 때리는 기술. 한 명도 못 맞히면 그 자리에 말한다
  const BURN = { fireLine: 1, foxLap: 1 }; // 불 장판으로만 때리는 기술. 새로 불씨가 붙은 적을 센다
  const SOOTHE = { springRain: 'on', bonfire: 'on', snowHeap: 'on' }; // 손으로 놓은 자리에서 나은 친구를 센다
  let b = null, me = 0, tally = null, casts = [], by = new Map(), left = []; const STAY = 14, SOAK = 3, MOST = 60; // 자국이 남는 초, 마지막에 눈에 스며드는 초, 한 번에 보이는 수
  H.start = (battle, player) => { b = battle; me = player; casts = []; by = new Map(); left = []; H.best = null; tally = H.tally = { n: 0, hit: 0, down: 0, mend: 0 }; };
  const mine = (e) => (e.how === 'atk' ? SHOTS.has(e.from) : e.how === 'boom' ? BOOMS.has(e.from) : e.how !== 'ember');
  H.event = (e) => {
    if (e.k === 'hand') {
      const u = b.units[e.id]; if (u.owner !== me || (G.pilot && G.pilot.cast(e.id))) return; // 부관이 시킨 것은 내 솜씨가 아니다
      let c = casts.find((q) => q.skill === e.skill && q.slot === u.slot && b.now - q.t < SPS); // 1초 안에 잇따라 나간 같은 기술은 한 번 누른 것이다
      if (!c) { c = { skill: e.skill, slot: u.slot, t: b.now, ids: new Set(), down: new Set(), text: null, cut: 0, hero: !!u.def.hero, till: 0, name: (u.def.skills.find((k) => k.id === e.skill) || {}).name || '', well: new Set(), spot: null, hot: BURN[e.skill] ? new Set(b.units.filter((v) => v.ember > 0).map((v) => v.id)) : null, shown: 0 }; casts.push(c); tally.n++; }
      const s = b.shells.filter((q) => q.src === e.id).pop(); if (s) c.land = { x: s.x, y: s.y }; c.who = e.id; c.till = b.now + (SPAN[e.skill] || NORMAL); by.set(e.id, c); return;
    }
    if (e.k === 'line' && e.kind === 'fanWind') { const c = by.get(e.id); if (c && c.skill === 'fanWind') { for (const id of e.ids) if (!c.ids.has(id) && (G.noFog || b.visible(b.players[me].team, b.units[id]))) { c.ids.add(id); tally.hit++; } c.blown = c.fresh = true; } return; } // 부채질은 때리지 않고 민다
    if (e.k === 'dash' && e.kind === 'kneeBump') { const u = b.units[e.id], c = u.owner === me && casts.find((q) => q.skill === 'kneeBump' && q.slot === u.slot && b.now - q.t < 3); if (c) by.set(e.id, c); return; } // 함께 뛴 닭싸움꾼이 맞힌 수도 한 번에 센다
    if (e.k === 'aimed') { const c = by.get(e.id); if (c) { c.cut = Math.max(c.cut, e.cut); c.fresh = true; } return; }
    if ((e.k === 'zone' || e.k === 'heap') && e.what === 'on') { // 손으로 쓴 바로 뒤에 내 쪽에 놓인 자리
      const c = casts.find((q) => SOOTHE[q.skill] && !q.spot && b.now - q.t < 3 && (e.k === 'zone' ? e.player === me : by.get(e.by) === q)); if (c) { c.spot = { x: e.x, y: e.y, r: e.r }; c.till = b.now + Math.min(e.dur, 300); } return;
    }
    if (e.k === 'heal') { const v = b.units[e.id]; if (v.team === b.players[me].team) for (const c of casts) if (c.spot && b.now <= c.till && !c.well.has(e.id) && Math.hypot(v.x - c.spot.x, v.y - c.spot.y) <= c.spot.r + v.r) { c.well.add(e.id); tally.mend++; c.fresh = true; } return; }
    if (e.k !== 'hit' && e.k !== 'die') return;
    const v = b.units[e.id], c = by.get(e.by); if (!c || b.now > c.till || v.team === b.players[me].team || v.guide) return;
    if (e.k === 'die') { if (!c.ids.has(e.id) || c.down.has(e.id)) return; c.down.add(e.id); tally.down++; } else { if (!(mine(e) || (c.hot && e.how === 'ember' && !c.hot.has(e.id))) || !(G.noFog || b.visible(b.players[me].team, v))) return; if (!c.ids.has(e.id)) { c.ids.add(e.id); tally.hit++; } }
    c.fresh = true;
  };
  // 이 판에서 손으로 쓴 기술의 몫. best: 가장 많이 맞힌 한 번(쓰러뜨린 수를 앞세운다). 결과 화면이 읽는다
  const worth = (c) => c.down.size * 3 + c.ids.size;
  H.sum = () => casts.concat(H.best || []).reduce((m, c) => (c.ids.size > 1 && (!m || worth(c) > worth(m)) ? c : m), null);
  H.step = () => {
    for (const c of casts) if (c.fresh) {
      c.fresh = false;
      if (c.spot && c.well.size > 1) { if (c.text) G.V.texts = G.V.texts.filter((q) => q !== c.text); G.V.say(c.spot.x, c.spot.y - 0.8, `${c.well.size}명 나아요!`, '#8dffb0', Math.min(36, 21 + c.well.size * 1.2), 1.5); c.text = G.V.texts[G.V.texts.length - 1]; continue; }
      const n = c.ids.size, down = c.down.size; if (!n || c.skill === 'combo') continue; // 격겜빙의는 콤보 수만 보인다(battle-heroes.js)
      const l = [...c.ids].map((id) => b.units[id]), x = l.reduce((s, u) => s + u.x, 0) / n, y = l.reduce((s, u) => s + u.y, 0) / n;
      const text = `${n}명 ${c.blown ? '날려 보냄' : c.hot ? '불붙음' : '맞음'}!${down ? ` ${down}명 쓰러짐` : ''}${c.cut >= SPS ? ` · ${Math.round(c.cut / SPS)}초 빨리 다시` : ''}`, size = n < 2 && !down && !c.hero ? 19 : Math.min(44, 24 + n * 2 + down * 2);
      if (n >= 2) for (const u of l.slice(c.shown, 12)) G.V.ring(u.x, u.y, u.r + 0.7, '#ffd23c', 0.45);   // 누가 맞았는지 금빛 고리로
      if (n >= 3 && c.shown < 3 && G.W.onScreen(G.W.toScreen(x, y))) G.W.shake(Math.min(1, 0.35 + n * 0.05)); c.shown = n;
      if (c.text) G.V.texts = G.V.texts.filter((q) => q !== c.text);
      G.V.say(x, y - 0.8, text, down ? '#ffd23c' : '#ffffff', size, 1.5); c.text = G.V.texts[G.V.texts.length - 1];
    }
    // 안개 속의 적이 맞았는지는 알려 주지 않는다. 그래서 '빗나감'이 아니라 보이는 적만 말한다
    for (const c of casts) if (b.now > c.till && !c.ids.size && LOBS.has(c.skill)) { const at = c.land || b.units[c.who]; G.V.say(at.x, at.y - 0.8, '맞은 적이 안 보여요', '#ffffff', 21, 1.5); }
    H.best = H.sum(); casts = casts.filter((c) => b.now <= c.till); for (const [id, c] of by) if (b.now > c.till) by.delete(id);
  };
  // 눈에 보인 채 쓰러진 병사의 자국
  H.fell = (u, hex, t) => { if (u.type === 'bomber' || u.guide || u.sprouting) return; left.push({ x: u.x, y: u.y, r: u.r, a: u.id * 2.4, hex, t }); if (left.length > MOST) left.shift(); };
  H.frame = (crowd, t) => {
    left = left.filter((q) => t - q.t < STAY);
    for (const q of left) {
      const a = t - q.t - 0.75; if (a <= 0) continue; const k = Math.min(1, a * 5) * Math.min(1, (STAY - (t - q.t)) / SOAK), r = 0.13 + q.r * 0.4, c = Math.cos(q.a), s = Math.sin(q.a);
      crowd.fx('ball', q.x, 0, q.y, [r * 1.25, r * 0.5 * k, r * 1.1], '#ffffff', [0, q.a * 57, 0]); crowd.fx('ball', q.x + c * r, 0, q.y + s * r, [r * 0.6, r * 0.42 * k, r * 0.6], '#ffffff');
      if (k > 0.3) crowd.fx('block', q.x - c * r * 0.35, r * 0.5 * k, q.y - s * r * 0.35, [r * 0.95, 0.05, 0.09], q.hex, [0, q.a * 57 + 40, 8]);
    }
  };
  G.Hits = H;
})(window.SnowGame);
