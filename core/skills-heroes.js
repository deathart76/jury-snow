// Jury Snow! 인간 영웅 일곱의 스킬과 늘 있는 능력(docs/rts/human-names.md). 수치는 core/units-heroes.js 의 자료에 있다
// - 브라우저: <script src="core/skills-human.js"> 다음에 이 파일. node: require('./skills-heroes.js') 한 줄이면 앞의 것까지 읽는다
// - 영웅 일곱이 하나도 없는 판에서는 아무 일도 하지 않고 hash 에도 아무것도 넣지 않는다(b.heroKit)
// - 받는 것(u.boon): aura 단미의 둘레, flag 깃발, song 산나비. 저마다 { t(끝나는 스텝), p(수치) }. 피해 +는 더하고(합 RULES.stacking.bonusMax 까지), 덜 맞기와 걸음은 가장 센 것 하나만 듣는다
// - 화면이 읽는 상태: u.heroOn(켜진 유지 스킬 id 또는 ''), u.heroT(그 스킬이 끝나는 스텝)
// - 화면용 사건(판정과 hash 에 닿지 않는다): { k: 'hero', what: 'on'|'off'|'counter'|'warn'|'drop'|'combo'|'blow'|'toss'|'comboEnd'|'hop'|'song'|'crit', ... }. 꼴은 human-names.md 10절과 12절. 깃발은 장판 사건(kind 'hatFlag')으로 나간다
// - 정수 사칙연산과 제곱근만 쓴다(삼각함수, Math.random, Date 금지)
(function (root) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const SB = isNode ? require('./battle.js') : root.SnowBattle;
  const ST = isNode ? require('./tribes.js') : root.SnowTribes;
  if (isNode) { require('./units-heroes.js'); require('./skills-human.js'); }
  const len = SB.util.len, edge = SB.util.edge;
  const NEVER = -9999;
  const FLAG_EVERY = 5;   // 깃발이 안의 아군을 다시 보는 간격(스텝)
  const BOONS = ['aura', 'flag', 'song'];
  // 때린 사람이 곁에 있는 피해가 아닌 것: 장판, 불씨, 가시, 되받아치기. 비대위가 반격하지 않는다
  const INDIRECT = { zone: 1, ember: 1, weak: 1, spike: 1, counter: 1 };
  // 세지는 덤이 붙지 않는 피해: 이미 붙여 둔 것이 타는 것과 최대 체력 비율 피해
  const FLAT = { zone: 1, ember: 1, weak: 1 };

  function say(b, what, more) { b.ev(Object.assign({ k: 'hero', what: what }, more)); }
  // 켜져 있는 유지 스킬의 수치. 꺼져 있으면 null
  function active(u) { return u.heroOn ? u.heroP : null; }
  // 받는 것과 켜진 스킬에서 key 의 합 또는 가장 큰 값
  function gather(b, u, key, add) {
    const own = active(u);
    let n = (own && own[key]) || 0;
    for (const k of BOONS) { const o = u.boon[k], v = o && o.t >= b.now ? o.p[key] || 0 : 0; n = add ? n + v : Math.max(n, v); }
    return n;
  }

  // ───────── 유지 스킬 셋(비대위, 삭숭이, 엄마) ─────────
  function turnOn(b, u, id, p) {
    u.aimed = null;   // 켜 둔 동안의 되받아치기가 "여럿을 맞힌 기술"로 셈해져 재사용이 줄지 않게
    u.heroOn = id; u.heroP = p; u.heroT = b.now + p.dur;
    say(b, 'on', { id: u.id, skill: id, dur: p.dur });
  }
  function turnOff(b, u) {
    const id = u.heroOn;
    u.heroOn = ''; u.heroP = null; u.heroT = Math.min(u.heroT, b.now); u.rabbits = [];
    if (u.grown) { u.grown = false; u.r = u.body.radius; u.w = u.body.weight; }
    say(b, 'off', { id: u.id, skill: id, dur: 0 });
  }
  // 바위와 눈벽(네모)과 한 점의 거리. 엔진의 boxDist 와 같다
  function boxDist(o, x, y) {
    const dx = x - o.x, dy = y - o.y;
    let a = Math.abs(dx * o.ux + dy * o.uy) - o.hl, c = Math.abs(dy * o.ux - dx * o.uy) - o.ht;
    if (a < 0) a = 0;
    if (c < 0) c = 0;
    return Math.sqrt(a * a + c * c);
  }
  function inField(b, x, y, r) { return x >= r && y >= r && x <= b.field.w - r && y <= b.field.h - r; }
  function clearOf(list, x, y, r) { for (const o of list) if (boxDist(o, x, y) < r) return false; return true; }
  // 몸을 키운다. 좁은 틈이라 큰 몸이 안 들어가면 넓은 곳으로 나올 때까지 미룬다(바위 사이에 끼지 않게)
  function grow(b, u, p) {
    const r = u.body.radius * p.size / 1000;
    if (!inField(b, u.x, u.y, r) || !clearOf(b.rocks, u.x, u.y, r) || !clearOf(b.walls, u.x, u.y, r)) return;
    u.grown = true; u.r = r; u.w = u.body.weight * p.weight / 1000;
  }

  // ───────── 비대위의 되받아치기 ─────────
  function sendRabbit(b, u, src) {
    const p = u.heroP, n = u.rabbits.findIndex(function (t) { return t <= b.now; });
    if (n < 0 || edge(u, src) > p.reach) return;
    u.rabbits[n] = b.now + p.rest;
    b.counters.push({ id: u.id, to: src.id, at: b.now + p.fly, p: p });
    say(b, 'counter', { id: u.id, to: src.id, n: n });
  }
  function landRabbits(b) {
    if (!b.counters.length) return;
    const keep = [];
    for (const c of b.counters) {
      const u = b.units[c.id], t = b.units[c.to], p = c.p;
      if (!u.alive || !t.alive) continue;
      if (c.at > b.now) { keep.push(c); continue; }
      b.addDamage(t, b.harm(u, t, p.damage, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'counter', p.damage);
      b.addEffects(t, { knock: p.knock, stun: p.stun }, t.x - u.x, t.y - u.y, u);
    }
    b.counters = keep;
  }

  // ───────── 격겜빙의(human-names.md 12절) ─────────
  // u.combo = { to, i(다음 동작), n(맞힌 수), t0(시작한 스텝), hold(이 콤보가 건 붙잡힘이 끝나는 스텝), other(그 전에 남이 건 멈칫이 끝나는 스텝), tossed, p }
  // 맞는 쪽의 멈칫이 이 콤보가 건 것인가
  function mine(b, c, t) { return t.stun > 0 && b.now + t.stun === c.hold; }
  // 메칠 때까지 붙잡아 둔다. 멈칫 면역이면 엔진이 걸러서 안 붙잡힌다
  function seize(b, u, t) {
    const c = u.combo, M = c.p.moves, end = c.t0 + M[M.length - 1].at + 2, n = end - b.now;
    if (t.stun >= n) return;
    c.hold = end;
    if (t.stun <= 0) { b.addEffects(t, { stun: n }, u.fx, u.fy, u); return; }
    c.other = b.now + t.stun; t.stun = n; t.stunLen = Math.max(t.stunLen, n);   // 이미 멈칫한 몸에는 새 멈칫이 안 들어가서 늘려 준다
  }
  // 콤보를 끝낸다. cut 이면 맞는 쪽도 푼다: 들려 있으면 그 자리에 내리고, 이 콤보가 건 붙잡힘만 거둔다. 한 스텝을 남겨 엔진이 보통처럼 끝낸다(면역, 썰매의 지침)
  function endCombo(b, u, cut) {
    const c = u.combo, t = b.units[c.to];
    u.combo = null;
    if (cut && t.forced && t.forced.name === 'tossed' && t.forced.by === u.id) t.forced = null;
    if (cut && t.alive && mine(b, c, t)) t.stun = Math.max(1, c.other - b.now);
    if (u.act === 'back') b.toBack(u, 0);
    say(b, 'comboEnd', { id: u.id, to: c.to, cut: cut });
  }
  // 지금부터 dur 스텝에 곧게 옮겨 (x, y) 에 내릴 수 있나: 길에 바위나 전장 밖이 없고 내리는 자리가 눈벽 위가 아니다
  function tossPath(b, t, x, y, dur) {
    const dx = (x - t.x) / dur, dy = (y - t.y) / dur;
    let ax = t.x, ay = t.y;
    for (let k = 0; k < dur; k++) { ax += dx; ay += dy; if (!inField(b, ax, ay, t.r) || !clearOf(b.rocks, ax, ay, t.r)) return null; }
    return clearOf(b.walls, ax, ay, t.r) ? { dx: dx, dy: dy, x: ax, y: ay } : null;
  }
  // 업어치기: 붙잡힌 적을 어깨 너머 등 뒤로 넘긴다. 등 뒤가 막혔으면 앞쪽, 앞도 막혔으면 제자리에 떨어진다
  function toss(b, u, t, dur) {
    const c = u.combo;
    if (t.stun <= 0) return;   // 안 붙잡힌(면역) 적은 안 넘어간다
    seize(b, u, t);
    const far = u.r + t.r + c.p.gap, to = tossPath(b, t, u.x - u.fx * far, u.y - u.fy * far, dur) || tossPath(b, t, u.x + u.fx * far, u.y + u.fy * far, dur) || { dx: 0, dy: 0, x: t.x, y: t.y };
    c.tossed = true;
    t.forced = { kind: 'slide', name: 'tossed', by: u.id, air: true, over: true, free: true, hits: [], dx: to.dx, dy: to.dy, left: dur, total: dur, p: c.p, bump: 0 };
    t.vx = t.vy = 0;
    say(b, 'toss', { id: u.id, to: t.id, x: t.x, y: t.y, tx: to.x, ty: to.y, dur: dur });
  }
  function tickCombo(b, u) {
    const c = u.combo, p = c.p, age = b.now - c.t0;
    if (u.stun > 0 || u.forced) { endCombo(b, u, true); return; }
    if (c.i >= p.moves.length) { if (age >= p.end) endCombo(b, u, false); return; }
    const M = p.moves[c.i];
    if (age < M.at) return;
    const t = b.units[c.to], last = ++c.i >= p.moves.length;
    if (!t.alive || edge(u, t) > p.reach) { endCombo(b, u, true); return; }
    if (!c.tossed) b.face(u, t.x, t.y);   // 메칠 때는 등 뒤로 넘긴 채 돌아보지 않는다
    b.expose(u); u.struck = b.now;
    if (!M.damage) { toss(b, u, t, p.moves[c.i].at - M.at); return; }
    b.addDamage(t, b.harm(u, t, M.damage, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', M.damage);
    say(b, 'blow', { id: u.id, to: t.id, m: M.m, n: ++c.n, last: last });
    if (!last) { seize(b, u, t); return; }
    const n = t.w > p.heavyWeight || t.hero ? Math.floor(p.stun / 2) : p.stun;
    if (mine(b, c, t)) { t.stun = Math.max(n, c.other - b.now); c.hold = NEVER; } else b.addEffects(t, { stun: n }, 0, 0, u);
  }

  // ───────── 삭숭이의 뛰기 ─────────
  // (dx, dy) 쪽으로 want 칸까지 뛸 수 있는 가장 먼 자리. 길에 바위나 전장 밖이 없고 내리는 자리가 눈벽 위가 아니어야 한다. 되도록 몸이 없는 자리, 없으면 몸 위(겹침은 엔진이 푼다)
  function hopSpot(b, u, dx, dy, want, p) {
    let over = null;
    for (let l = want; l >= p.least; l -= 0.4) {
      const sx = dx * l / p.flight, sy = dy * l / p.flight;
      let x = u.x, y = u.y, free = true;
      for (let i = 0; i < p.flight && free; i++) { x += sx; y += sy; free = inField(b, x, y, u.r) && clearOf(b.rocks, x, y, u.r); }   // 엔진의 slide 와 같은 걸음으로 미리 가 본다
      if (!free || !clearOf(b.walls, x, y, u.r)) continue;
      const spot = { sx: sx, sy: sy, x: x, y: y };
      if (!b.bodies.some(function (o) { return o !== u && len(o.x - x, o.y - y) < o.r + u.r - 0.1; })) return spot;
      if (!over) over = spot;
    }
    return over;
  }
  function hopTo(b, u, gx, gy, reach, p) {
    const dx = gx - u.x, dy = gy - u.y, d = len(dx, dy), want = Math.min(reach, d);
    return want < p.least ? null : hopSpot(b, u, dx / d, dy / d, want, p);
  }
  // 걸이 walk: 걸으려는 유닛을 대신 뛰게 했으면 참. 뛸 자리가 없으면 거짓(그냥 걷는다)
  function onWalk(b, u) {
    if (!b.heroKit || u.heroOn !== 'monkey' || !u.go || u.act !== '') return false;
    if (b.now < u.hopT) { u.vx = u.vy = 0; return true; }   // 내려앉아 숨 고르는 중
    if (b.now < u.hopWalkT) return false;
    if (u.hopX !== null && len(u.x - u.hopX, u.y - u.hopY) < 0.3) { u.hopX = u.hopY = null; u.hopWalkT = b.now + 15; return false; }   // 뛰었는데 제자리로 밀려났다. 잠깐 걸어서 빠져나온다
    const p = u.heroP, M = b.R.move;
    let v = b.ownSpeed(u) * Math.max(M.slowFloorPermille / 1000, (1 - u.slow / 100) * (u.pitSlow > 0 ? u.pitSlow / 1000 : 1));
    if (u.cap > 0) v = Math.min(v, u.cap);
    const reach = p.hop * v / u.body.speed;   // 느려진 만큼 짧게 뛴다
    let to = hopTo(b, u, u.gx, u.gy, reach, p);
    if (!to && !u.steer && b.rocks.length) {   // 바위에 막혔으면 길찾기가 준 모퉁이 쪽으로
      const w = b.route(u);
      if (!u.go) return true;
      if (w) to = hopTo(b, u, w.x, w.y, reach, p);
    }
    if (!to) return false;
    b.face(u, to.x, to.y);
    u.hopX = u.x; u.hopY = u.y; u.hopT = b.now + p.flight + p.rest;
    // over: 병사와 눈벽을 넘고 바위에는 막힌다. u.air 는 세우지 않아서 뜬 동안에도 맞는다. air 는 땅의 덫을 건너뛰고 몸짓을 고르는 표시다
    u.forced = { kind: 'slide', name: 'hop', air: true, over: true, free: true, hits: [], dx: to.sx, dy: to.sy, left: p.flight, total: p.flight, p: p, bump: 0 };
    u.vx = u.vy = 0;
    say(b, 'hop', { id: u.id, x: u.x, y: u.y, tx: to.x, ty: to.y, dur: p.flight });
    return true;
  }

  // ───────── 치명타 ─────────
  // 전투 시드, 병사 번호, 몇 번째 공격인지로 정하는 0~999. 어느 컴퓨터에서나 같다
  function roll(seed, id, n) {
    let h = Math.imul(seed ^ 0x9E3779B9, 2654435761) ^ Math.imul(id + 1, 374761393) ^ Math.imul(n, 668265263);
    h = Math.imul(h ^ h >>> 15, 2246822519); h = Math.imul(h ^ h >>> 13, 3266489917);
    return ((h ^ h >>> 16) >>> 0) % 1000;
  }
  // 걸이 launch: 이번 기본 공격에 얹을 피해 덤(‰)
  function onLaunch(b, u) {
    const C = u.def.crit;
    if (!C) return 0;
    const crit = roll(b.seed, u.id, ++u.atkN) < C.permille;
    u.flying = u.flying.filter(function (o) { return b.now - o.t < 60; });
    u.flying.push({ to: u.actTarget, crit: crit, t: b.now });   // 화면용: 눈덩이가 닿는 순간에 알리려고 적어 둔다
    return crit ? C.more : 0;
  }
  function sayCrit(b, u, v) {
    const i = u.flying.findIndex(function (o) { return o.to === v.id; });
    if (i >= 0 && u.flying.splice(i, 1)[0].crit) say(b, 'crit', { id: u.id, to: v.id });
  }

  // ───────── 걸이 ─────────
  function onUnit(b, u, player, def) {
    u.heroOn = ''; u.heroT = NEVER; u.heroP = null; u.boon = { aura: null, flag: null, song: null };
    u.rabbits = []; u.combo = null; u.grown = false; u.hopT = NEVER; u.hopWalkT = NEVER; u.hopX = null; u.hopY = null;
    u.atkN = 0; u.flying = []; u.lagT = NEVER; u.lagP = 0; u.lagN = 0; u.clockN = 0; u.nursedT = NEVER;
    if (!def.noReturn) return;
    b.heroKit = true;
    if (!b.counters) b.counters = [];
  }
  function onTick(b) {
    if (!b.heroKit) return;
    landRabbits(b);
    for (const u of b.live) {
      if (u.combo) tickCombo(b, u);
      if (u.heroOn && b.now >= u.heroT) turnOff(b, u);
      if (u.heroOn === 'monkey' && !u.grown && !u.forced) grow(b, u, u.heroP);
      const G = u.def.regen;
      if (G && b.now % G.every === 0 && u.chill <= 0 && u.hp < u.maxHp) b.addHeal(u, Math.floor(u.maxHp * G.permille / 1000), null);
      if (u.def.aura) shine(b, u, u.def.aura);
      tickClock(b, u);
    }
  }
  // 따라다니는 둘레: 버프는 스텝마다 새로 걸고, 회복은 every 스텝마다(여럿이 겹쳐도 한 병사는 한 번만)
  function shine(b, u, A) {
    const heal = A.healPermille > 0 && b.now % A.every === 0;
    if (A.healPermille > 0 && !heal) return;
    for (const o of b.bodies) {
      if (o.team !== u.team || !o.alive || len(o.x - u.x, o.y - u.y) - o.r > A.radius) continue;
      if (!heal) { o.boon.aura = { t: b.now + 1, p: A }; continue; }
      if (o.nursedT === b.now || o.chill > 0 || o.hp >= o.maxHp) continue;
      o.nursedT = b.now; b.addHeal(o, Math.floor(o.maxHp * A.healPermille / 1000), u);
    }
  }
  // 깃발 안에서는 스킬 재사용이 더 돌고, 산나비에 걸린 적은 공격 재사용이 덜 돈다. 엔진이 이 스텝의 재사용을 이미 한 칸 줄인 뒤다
  function tickClock(b, u) {
    const more = gather(b, u, 'clock', false);
    if (more > 0) {
      u.clockN += more;
      if (u.clockN >= 1000) { u.clockN -= 1000; for (let i = 0; i < u.cds.length; i++) if (u.cds[i] > 0) u.cds[i]--; }
    }
    if (u.lagT < b.now) { u.lagN = 0; return; }
    u.lagN += u.lagP;
    if (u.lagN >= 1000 && u.cd > 0) { u.lagN -= 1000; u.cd++; }   // 재사용이 0 이면 다음 공격까지 미뤄 둔다
  }
  function onHit(b, v, dmg, src, how) {
    if (!b.heroKit || src.team === v.team) return dmg;
    const more = FLAT[how] ? 0 : Math.min(b.R.stacking.bonusMax, gather(b, src, 'give', true)), cut = gather(b, v, 'cut', false);
    if (more > 0) dmg = Math.floor(dmg * (1000 + more) / 1000);
    if (cut > 0) dmg = Math.max(1, Math.floor(dmg * (1000 - cut) / 1000));
    if (how === 'atk' && src.flying.length) sayCrit(b, src, v);
    if (v.heroOn === 'escort' && !INDIRECT[how] && !src.guide) sendRabbit(b, v, src);
    return dmg;
  }
  function onSpeed(b, u, v) {
    if (!b.heroKit) return v;
    const n = gather(b, u, 'speedPermille', false);
    return n > 0 ? v * n / 1000 : v;
  }
  function onFall(b, u) {
    if (u.heroOn) turnOff(b, u);
    if (u.combo) endCombo(b, u, true);
  }
  // 포탄이 떨어졌다: 단밤 한 알
  function onLand(b, s) { if (s.kind === 'chestnut') say(b, 'drop', { id: s.src, x: s.x, y: s.y, r: s.rOut }); }
  function onHash(b, add) {
    if (!b.heroKit) return;
    add(b.counters.length);
    for (const c of b.counters) { add(c.id); add(c.to); add(c.at); }
    for (const u of b.units) {
      add(u.heroOn ? u.skills.findIndex(function (k) { return k.id === u.heroOn; }) : -1); add(u.heroT);
      for (const k of BOONS) { const o = u.boon[k]; add(o ? o.t : NEVER); add(o ? o.p.give : 0); }
      for (const t of u.rabbits) add(t);
      const c = u.combo;
      add(c ? c.to : -1);
      if (c) { add(c.i); add(c.n); add(c.t0); add(c.hold); add(c.other); add(c.tossed ? 1 : 0); }
      add(u.r); add(u.w); add(u.hopT); add(u.hopWalkT); add(u.hopX === null ? -1 : u.hopX); add(u.hopY === null ? -1 : u.hopY);
      add(u.atkN); add(u.lagT); add(u.lagP); add(u.lagN); add(u.clockN);
    }
  }
  function onObserve(b, u, o) { if (u.heroOn) { o.heroOn = u.heroOn; o.heroT = u.heroT; } }

  const SKILLS = {
    // 깃발 꽂기: 선 자리에 장판 하나
    hatFlag: { fire(b, u, job, p) { b.addZone('hatFlag', u.owner, u.x, u.y, { r: p.radius, dur: p.dur, by: u.id, boon: p }); b.expose(u); } },
    escort: { fire(b, u, job, p) { u.rabbits = new Array(p.count).fill(b.now); turnOn(b, u, 'escort', p); } },
    monkey: { fire(b, u, job, p) { turnOn(b, u, 'monkey', p); u.hopT = NEVER; u.hopWalkT = NEVER; u.hopX = u.hopY = null; grow(b, u, p); } },
    mom: { fire(b, u, job, p) { turnOn(b, u, 'mom', p); } },
    // 단밤투하: 띠를 먼저 알리고, 앞에서부터 한 줄에 둘씩 떨어뜨린다. 쓴 영웅이 쓰러져도 마저 떨어진다
    chestnut: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        const x0 = u.x + u.fx * u.r, y0 = u.y + u.fy * u.r, gap = p.len / p.rows;
        say(b, 'warn', { id: u.id, x: x0, y: y0, dx: u.fx, dy: u.fy, len: p.len, width: p.width, dur: p.lead + p.every * (p.rows - 1) });
        for (let i = 0; i < p.rows; i++) for (const k of [-1, 1]) {
          const on = gap * (i + 0.5), x = x0 + u.fx * on - u.fy * p.side * k, y = y0 + u.fy * on + u.fx * p.side * k, t = p.lead + p.every * i;
          if (!inField(b, x, y, 0)) continue;
          b.shells.push({ id: b.nextShot++, kind: 'chestnut', open: true, x: x, y: y, sx: u.x, sy: u.y, t: t, dur: t, rIn: p.rIn, rOut: p.rOut, owner: u.owner, team: u.team, src: u.id, type: u.type,
            base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0, hit: { knock: p.knock, stun: p.stun }, lock: SB.LOCK.scatter, lockSteps: p.lock, fn: 0, fd: 1, wallMult: 1 });
        }
        b.expose(u);
      }
    },
    // 격겜빙의: 시작만 하고, 동작마다의 때(p.moves)는 tick 이 잇는다
    combo: {
      fire(b, u, job, p, sk) {
        const t = b.units[job.target];
        if (!t.alive) return 'refund';
        b.expose(u);
        if (edge(u, t) > sk.range + b.R.attack.meleeSlack) { b.ev({ k: 'whiff', id: u.id }); b.toBack(u, 6); return 'half'; }
        b.face(u, t.x, t.y);
        u.combo = { to: t.id, i: 0, n: 0, t0: b.now, hold: NEVER, other: NEVER, tossed: false, p: p };
        say(b, 'combo', { id: u.id, to: t.id, moves: p.moves.map(function (o) { return { m: o.m, at: o.at }; }) });
      }
    },
    // 산나비: 누르는 순간 모두에게 한꺼번에
    sanabi: {
      fire(b, u, job, p) {
        const ids = [], foes = [];
        for (const o of b.bodies) {
          if (o.team === u.team) { o.boon.song = { t: b.now + p.dur, p: p }; ids.push(o.id); continue; }
          if (o.under > 0 || len(o.x - u.x, o.y - u.y) - o.r > p.radius) continue;   // 땅속에는 노래가 닿지 않는다
          b.addEffects(o, { slow: p.slow, slowDur: p.slowDur }, 0, 0, u);
          o.lagT = b.now + p.slowDur; o.lagP = p.lag; foes.push(o.id);
        }
        b.expose(u);
        say(b, 'song', { id: u.id, x: u.x, y: u.y, r: p.radius, ids: ids, foes: foes });
      }
    }
  };

  SB.extend({ skills: SKILLS, hooks: { unit: onUnit, tick: onTick, hit: onHit, speed: onSpeed, fall: onFall, land: onLand, hash: onHash, observe: onObserve, launch: onLaunch, walk: onWalk } });

  // 깃발 장판: 안의 아군에게 세지는 것과 스킬 재사용을 건다. 공용 자료 틀(addZoneKinds)에 이 낱말이 없어 tick 을 바로 적는다. 다른 장판의 번호가 안 바뀌게 맨 뒤에 더한다
  if (ST.zoneKinds.hatFlag) throw new Error('이미 있는 장판 종류입니다: hatFlag');
  ST.zoneKinds.hatFlag = {
    every: FLAG_EVERY, cap: 1, capPer: 'unit', burn: false, clear: true,
    tick: function (b, z, inside) { for (const o of inside) if (o.team === z.team) o.boon.flag = { t: b.now + FLAG_EVERY, p: z.p.boon }; }
  };

  const api = { skills: SKILLS, roll: roll };
  if (isNode) module.exports = api;
  if (root) root.SnowHeroes = api;
})(typeof window !== 'undefined' ? window : null);
