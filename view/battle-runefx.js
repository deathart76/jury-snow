// 룬이 한 일: 결과표에 쓸 기록과, 싸움터에 띄우는 네 가지.
// 싸움터에는 보고 바로 무언가 할 수 있는 것만 띄운다. 나머지는 결과표와 명령 칸의 룬 그림이 말한다.
//   가시 방패에 내 병사가 찔림(때리지 말거나 물러난다), 상대 영웅과 큰 몸의 얼음 껍질이 깨짐(지금 몰아친다),
//   영웅이 두꺼운 털로 버팀(영웅 잡는 스킬을 아낀다), 밝은 눈이 숨은 것을 찾음(피하거나 친다). 대장 토끼의 둘레는 battle-draw.js 가 바닥에 깐다
// 전투의 사건과 상태를 읽기만 한다. 상대의 룬은 그 병사가 우리에게 보일 때만 그린다. 기록은 판이 끝난 뒤에만 보인다.
(function (G) {
  'use strict';
  const V = G.V, W = G.W, crowd = W.crowd, PI = Math.PI, F = {};
  let b = null, me = 0, now = 0, bits = [], last = new Map(), book = new Map(), known = new Set(), aided = new Map(), was = new Map();
  const has = (u, id) => (u && u.runeSet ? u.runeSet.find((r) => r.id === id) : undefined), seen = (u) => u.team === me || G.noFog || b.visible(me, u), far = (u, v) => Math.hypot(u.x - v.x, u.y - v.y);
  const at = (u) => { const s = V.units.get(u.id); return { x: s.rx ?? u.x, y: s.ry ?? u.y }; };

  F.start = (battle, team) => { b = battle; me = team; bits = []; last.clear(); now = 0; book.clear(); known.clear(); aided.clear(); was.clear(); };
  // 기록: 사람과 칸마다 { 룬: { n 발동, dmg 더한 피해, cut 막은 피해 } }
  const add = (u, id, dmg) => { const o = (book.get(`${u.owner}/${u.slot}`) || {})[id]; if (o) o.dmg += dmg; }; // 이미 센 발동에 피해만 더한다
  function note(u, id, dmg = 0, cut = 0) { const k = `${u.owner}/${u.slot}`, o = book.get(k) || {}, r = o[id] || (o[id] = { n: 0, dmg: 0, cut: 0 }); r.n++; r.dmg += dmg; r.cut += cut; book.set(k, o); }
  // 발동 수와 피해는 엔진이 센 것(b.runeStats)을 쓴다. 엔진이 발동 수만 세는 룬(긴 팔, 달리며 쏘기)의 피해는 여기서 센 것이다
  F.did = (owner, slot, id) => { const mine = (book.get(`${owner}/${slot}`) || {})[id], E = b.runeStats && b.runeStats[owner] && b.runeStats[owner][slot], e = E && E[id]; if (!e) return mine || null; return Object.assign({}, e, { dmg: e.dmg || (mine ? mine.dmg : 0), cut: e.cut || (mine ? mine.cut : 0) }); };
  // 결과표에 적을 룬의 효과. 엔진이 피해나 막은 피해로 세지 않는 룬(SILENT)은 발동 수를 적어도 뜻이 없어 – 로 비운다. 엔진이 slow(느리게 한 스텝), stun(묶은 스텝), push(밀어낸 수)를 세면 그것을 쓴다
  const SILENT = new Set(['snowCaker', 'pushShield', 'directShot', 'steadyAim', 'footFreeze', 'steelSled', 'lightSled', 'cleanEscape', 'stickFire', 'walkBlizzard', 'bigDrum', 'quickSet', 'loner']);
  F.result = (owner, slot, id) => word(id, F.did(owner, slot, id), (book.get(`${owner}/${slot}`) || {})[id]);
  // 부대 전체에 듣는 룬(진영의 작은 것): 칸들의 몫을 더한다
  F.whole = (owner, id) => { const sum = { n: 0 }; let any = false; b.players[owner].slots.forEach((_, i) => { const o = F.did(owner, i, id); if (!o) return; any = true; for (const k in o) if (typeof o[k] === 'number') sum[k] = (sum[k] || 0) + o[k]; }); return word(id, any ? sum : null); };
  const word = (id, o, mine) => {
    const round = Math.round; if (o) {
      if (o.push) return `${o.push}번 밀어냄`; if (o.slow) return `${round(o.slow / 30)}초 느리게`; if (o.stun) return `${round(o.stun / 30)}초 묶음`; if (round(o.dmg)) return `피해 ${o.dmg > 0 ? '+' : '−'}${Math.abs(round(o.dmg))}`; if (round(o.cut)) return `피해 ${round(o.cut)} 막음`;
      if (id === 'brightEye') return `${o.n}번 찾아냄`; if (id === 'thickFur') return `${o.n}번 버팀`; if (mine && (id === 'denseTrap' || id === 'bigTrap')) return `${mine.n}명 걸림`; if (mine && id === 'thickLine') return `${mine.n}명 낚음`;
    }
    return SILENT.has(id) ? '–' : '<i>안 나왔어요</i>';
  };
  // 한 부대의 같은 룬은 3초에 한 번만 띄운다
  function first(u, id) { const k = `${u.owner}/${u.slot}/${id}`; if (now - (last.get(k) ?? -9) < 3) return false; last.set(k, now); return true; }
  const act = (life, draw) => { if (bits.length < 60) bits.push({ t: now, life, draw }); };

  // ───────── 모양 ─────────
  const deg = (dx, dy) => Math.atan2(-dy, dx) * 180 / PI;
  const round = (n, f) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2; f(Math.cos(a), Math.sin(a), a, i); } };
  // 바닥의 굵은 고리: 작은 원판을 이어 놓는다
  F.ring = (floor, x, y, r, hex, a, w) => round(Math.min(72, Math.ceil(r * PI * 2 / (w * 0.8))), (c, s) => floor.lay(x + c * r, y + s * r, w, hex, a, 0.02));
  const spikes = (u, to) => { const p = at(u), base = Math.atan2(to.y - u.y, to.x - u.x); act(0.4, (k) => { const e = Math.sin(Math.min(1, k * 1.3) * PI), g = u.r + 0.25 + 0.5 * e; for (let i = -2; i <= 2; i++) { const a = base + i * 0.32, x = Math.cos(a), y = Math.sin(a); crowd.fx('shard', p.x + x * g, 0.7, p.y + y * g, 0.95 * e, '#7fe0ff', [0, deg(x, y), 0]); } }); };
  const crack = (u) => { const p = at(u); act(0.45, (k) => round(7, (c, s, a) => crowd.fx('shard', p.x + c * (u.r + 1.1 * k), 0.8 + 0.4 * Math.sin(k * PI), p.y + s * (u.r + 1.1 * k), 0.55 * (1 - k), '#bfeeff', [0, -a * 57, 30]))); };

  // ───────── 사건에서 룬의 몫 읽기 ─────────
  const did = (u, id) => { if (has(u, id)) note(u, id); };
  F.event = (e) => {
    const u = e.id !== undefined ? b.units[e.id] : null;
    switch (e.k) {
      case 'hot': did(u, 'firstSnow'); return;
      case 'shellBreak': V.units.get(u.id).cracked = b.now; if (u.team !== me && (u.hero || u.body.size === 'L') && seen(u) && first(u, 'iceShell')) crack(u); return;
      case 'hit': hit(e, u); return;
      case 'rune': // 엔진이 알려 주는 발동
        if (e.rune === 'thickFur') { did(u, 'thickFur'); if (has(u, 'thickFur') && seen(u) && first(u, 'thickFur')) { V.puff(u.x, u.y, 1, 14, 1.1, 0.3, '#ffffff', 0.5); V.say(u.x, u.y - 0.5, '털로 버팀!', '#ffffff', 18, 1.1); } } else if (e.rune === 'tailShot' && e.to >= 0) did(u, 'tailShot'); return;
      case 'ram': did(u, 'steelSled'); did(u, 'lightSled'); return;
      case 'plant': { const o = b.balls.find((q) => q.id === e.id); did(o && b.units[o.src], 'cleanEscape'); return; }
      case 'trap': { const o = b.pits.find((q) => q.id === e.pit), q = o && b.units[o.src], id = ['bigTrap', 'denseTrap'].find((r) => has(q, r)); if (id) note(q, id); return; } // 빠진 모습은 battle-draw.js 가 몸으로 보인다
      case 'siege': if (e.on) did(u, 'quickSet'); return;
      case 'beat': if (e.what === 'on') did(u, 'bigDrum'); return;
      case 'shot': { // 원래 닿지 않던 거리에서 맞혔나, 달리면서 쏘았나
        const v = e.to >= 0 && G.Ruse.any(e.to); if (!v) return; const ids = [has(u, 'longArm') && far(u, v) - u.r - v.r > G.D.byId[u.type].attack.range && 'longArm', has(u, 'strafe') && Math.hypot(u.vx, u.vy) > 1 && 'strafe'].filter(Boolean); if (ids.length) aided.set(`${u.id}/${v.id}`, ids); else aided.delete(`${u.id}/${v.id}`); for (const id of ids) note(u, id);
      }
    }
  };
  function hit(e, v) {
    const q = e.by >= 0 ? b.units[e.by] : null, full = e.dmg / 10;
    if (e.how === 'spike') { note(q, 'spikeShield', full); if (v.owner === V.player && seen(q) && first(q, 'spikeShield')) spikes(q, v); return; }
    // 맞은 쪽: 막아 준 룬. 가장 센 것 하나만 듣는다
    const s = V.units.get(v.id), shell = has(v, 'iceShell');
    if (shell && s.cracked === b.now) { s.cracked = -1; note(v, 'iceShell', 0, full * shell.p.cut / (1000 - shell.p.cut)); }
    if (!q || !q.runeSet || !q.runeSet.length) return;
    if (e.how === 'boom') { did(q, 'directShot'); did(q, 'stickFire'); return; }
    if (e.how !== 'atk') return; for (const id of aided.get(`${q.id}/${v.id}`) || []) add(q, id, full); aided.delete(`${q.id}/${v.id}`);
    did(q, 'snowCaker'); did(q, 'pushShield'); did(q, 'footFreeze'); if (v.body.line === 2) did(q, 'backHunter'); if (q.biteN > 1) did(q, 'neckBite');
  }

  // 사건이 없는 룬: 상태가 바뀌는 순간을 본다
  F.step = () => {
    for (const u of b.bodies) {
      if (!u.runeSet || !u.runeSet.length) continue; const on = has(u, 'steadyAim') ? u.atk !== u.def.attack : has(u, 'loner') ? !!u.alone : false;
      if (on !== !!was.get(u.id)) { was.set(u.id, on); if (on) { did(u, 'steadyAim'); did(u, 'loner'); } }
      if (u.sprayT > 0 && b.now % 30 === 0 && Math.hypot(u.vx, u.vy) > 0.5) did(u, 'walkBlizzard');
    }
    for (const l of b.lines) if (l.back && l.to >= 0 && !known.has(`l${l.id}`)) { known.add(`l${l.id}`); did(b.units[l.src], 'thickLine'); }
    if (b.now % 3) return; // 밝은 눈: 숨은 적과 구덩이를 새로 찾아낸 때
    const eyes = b.bodies.filter((u) => u.team === me && has(u, 'brightEye')); if (!eyes.length) return;
    const find = (key, o, on) => { if (!on) { known.delete(key); return; } if (known.has(key)) return; known.add(key); const u = eyes.reduce((m, q) => (far(q, o) < far(m, o) ? q : m)), { x, y } = o; if (far(u, o) >= 4.8) return; did(u, 'brightEye'); if (first(u, 'brightEye')) act(0.9, (k, floor) => F.ring(floor, x, y, 1.6 - 0.7 * k, '#2fd07f', 1 - k, 0.12)); };
    for (const u of b.live) if (u.team !== me && u.stealth) find(`u${u.id}`, u, u.stealth.on && b.visible(me, u));
    for (const o of b.pits) if (o.team !== me && !o.open && b.pitSeen(me, o)) find(`p${o.id}`, o, true);
  };
  F.frame = (floor, t) => { now = t; bits = bits.filter((o) => { const k = (t - o.t) / o.life; if (k >= 1 || k < -0.5) return false; if (k >= 0) o.draw(k, floor); return true; }); };
  G.RuneFx = F;
})(window.SnowGame);
