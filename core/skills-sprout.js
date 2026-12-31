// Jury Snow! 새싹 진영 스킬 코드: 새싹 병종의 스킬과 장판 종류, 새싹만 쓰는 장치(마디, 가시, 거름).
// - 브라우저: <script src="core/tribes.js"> 다음에 이 파일 → SnowBattle.extend 로 등록한다. node: require('./skills-sprout.js') 한 줄이면 앞의 것까지 읽는다
// - 스크립트 순서: units.js, units-tribes.js, units-sprout.js, battle.js, tribes.js, skills-sprout.js, ...
// - 기존 스킬과 같은 틀: rootSpread·branchSlam(발 구르기), podBurst(눈 끼얹기), springRain(함박눈의 자리 고르기), bigSpore(큰 눈뭉치), leap(뛰어넘기 + 내려앉은 둘레 밀치기)
// - 수치는 모두 병종 자료(core/units-sprout.js)에 있다. 정수 사칙연산과 제곱근만 쓴다
(function (root) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const SB = isNode ? require('./battle.js') : root.SnowBattle;
  const ST = isNode ? require('./tribes.js') : root.SnowTribes;
  const SU = isNode ? require('./units-sprout.js') : root.SnowUnits;
  const edge = SB.util.edge, len = SB.util.len;
  const EPS = 1e-6;

  // 둘레의 적 모두에게 피해와 뒷일(발 구르기와 같은 틀). who 는 화면에 "n명 맞음"을 띄우는 데 쓰는 이름이다(판정에는 안 쓴다)
  function around(b, u, p, who, effects) {
    const ids = [];
    b.expose(u);
    b.reveal(b.nearMarks(u, p.radius), u);
    b.from = who;
    for (const e of b.live) {
      if (e.team === u.team || edge(u, e) > p.radius) continue;
      if (p.damage) b.addDamage(e, b.harm(u, e, p.damage, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', p.damage);
      b.addEffects(e, effects, e.x - u.x, e.y - u.y, u);
      ids.push(e.id);
    }
    b.from = '';
    return ids;
  }

  // 폴짝이 내려앉았다: 둘레의 적에게 피해와 밀림, 멈칫
  function land(b, u, p) {
    const ids = around(b, u, p, 'leap', { knock: p.knock, stun: p.stun });
    u.struck = b.now;
    b.ev({ k: 'land', skill: 'leap', id: u.id, x: u.x, y: u.y, r: p.radius + u.r, ids: ids });
  }
  // 날고 있는 폴짝이를 지켜보다 내려앉으면(엔진이 그 뜀을 제 힘으로 끝내면: 다 갔거나 판의 끝·바위에 막혔다) 내려앉은 효과를 낸다. 쓰러졌으면 없던 일.
  // 뜀이 밖에서 끊겼으면(멈칫·졸음에 걸렸다, 밀치기·끌기가 뜀을 덮었다) 내려앉는 효과도 없다. 뜀을 끊는 것이 반격 수단이다(2026-12-31, 리뷰 S2B-08).
  // 가리는 법: 기록이 그 뜀의 강제 이동(f)을 들고 있고, 엔진의 endSlides 가 제 힘으로 끝낸 미끄러짐에만 done 을 적는다
  function onTick(b) {
    if (b.seedOn && b.patches.length) tickSeeds(b);
    if (b.bores && b.bores.length) tickBores(b);
    if (b.shoots && b.shoots.length) {   // 솟기를 기다리는 죽순 줄
      const wait = [];
      for (const f of b.shoots) { if (b.now >= f.at) sproutLine(b, f); else wait.push(f); }
      b.shoots = wait;
    }
    if (b.sproutAutoOn) tickAuto(b);
    if (!b.leaps || !b.leaps.length) return;
    const keep = [];
    for (const f of b.leaps) {
      const u = b.units[f.id];
      if (!u.alive) continue;
      if (u.forced === f.f) { keep.push(f); continue; }
      if (!f.f.done) continue;   // 끊긴 뜀: 효과 없이 기록만 지운다
      land(b, u, f.p);
    }
    b.leaps = keep;
  }
  // ───────── 마디(대나무 창꾼) ─────────
  // 병종 자료 grows: 적 병사를 쓰러뜨릴 때마다 마디가 하나 늘어 사거리와 피해가 는다. 쓰러질 때까지 남는다
  function setKnots(u, n) {
    const G = u.def.grows;
    u.knots = n;
    u.atk = n === 0 ? u.def.attack : Object.assign({}, u.def.attack, { range: G.reach[n], damage: G.damage * G.dmgPermille[n] / 1000 });
  }
  // 쓰러뜨린 쪽은 그 스텝에 마지막으로 피해를 넣은 병사다(엔진의 pBy)
  function onFall(b, u, by) {
    if (u.under > 0) u.under = 0;
    if (u.def.seed) b.plantSeed(u, 'seed', u.def.seed);
    if (u.knots > 0) setKnots(u, 0);
    if (!by || !by.alive || by.team === u.team || u.guide || !by.def.grows || by.knots >= by.def.grows.max) return;
    setKnots(by, by.knots + 1);
    b.ev({ k: 'knot', id: by.id, n: by.knots });
  }
  // 창이 닿는 적(사거리 + reachPlus) 가운데 가장 가까운 하나(같으면 번호가 작은 쪽). 없으면 null
  function spearFoe(b, u, p) {
    let best = null, bd = u.atk.range + p.reachPlus;
    for (const e of b.bodies) {
      if (e.team === u.team || !e.alive || e.air || !b.visible(u.team, e) || b.rockBetween(u, e, u.atk)) continue;
      const d = edge(u, e);
      if (d < bd || (d === bd && !best)) { bd = d; best = e; }
    }
    return best;
  }

  // ───────── 가시(가시 장미꾼) ─────────
  function barbOf(b, v) { return v.barbT >= b.now ? v.barb : 0; }
  function addBarb(b, v, n, by) {
    const B = by.def.barb, was = barbOf(b, v), now = Math.min(B.max, was + n);
    v.barb = now; v.barbT = b.now + B.dur;
    if (now !== was) b.ev({ k: 'barb', id: v.id, n: now, by: by.id });
  }
  // 평타에만 겹의 덤이 붙는다(스킬의 피해는 그대로)
  function onHit(b, v, dmg, src, how) {
    const B = how === 'atk' && src.def ? src.def.barb : null;
    return B && src.team !== v.team ? Math.floor(dmg * (1000 + B.permille * barbOf(b, v)) / 1000) : dmg;
  }
  function onEffects(b, v, h, by) { if (h.barb > 0 && by && by.team !== v.team && by.def.barb) addBarb(b, v, h.barb, by); }

  // ───────── 거름 ─────────
  // 자랄 수 있는 아군: 게이지가 자람이고 아직 덜 자랐다(땅속은 뺀다)
  function canGrow(b, u, o) { return o.team === u.team && o.alive && !(o.under > 0) && o.gk === 'grow' && o.grow < b.R.tribe.grow.max; }
  function growInside(b, u, p, x, y) { return b.bodies.filter(function (o) { return canGrow(b, u, o) && len(o.x - x, o.y - y) - o.r <= p.radius; }); }

  // ───────── 엔진의 저절로 표로 못 고르는 스킬의 저절로 쓰기 ─────────
  // 엔진의 틈(10 스텝마다, 손이 비고 쿨이 찬 유닛, 저절로를 켠 사람, 손으로 쓸 몫은 남김)을 그대로 따른다
  function freeFor(b, u, i) { return u.slot >= 0 && !u.job && u.stun <= 0 && !u.forced && u.fuse < 0 && u.act !== 'windup' && u.order.type !== 'move' && u.order.type !== 'follow' && u.cds[i] <= 0 && b.autoOn(u.owner, u.slot, u.skills[i].id) && !b.saved(u, i); }
  function skillAt(u, key) { return u.skills.findIndex(function (k) { return k.auto && k.p[key] > 0; }); }
  // 꽃가루 구름의 저절로 쓰기: 쓸 수 있으면 쓴다(겨눌 것이 없다)
  function autoPollen(b, u, i) { if (freeFor(b, u, i)) { u.job = { x: u.x, y: u.y, target: -1 }; u.castI = i; } }
  const PUFF16 = [[1, 0], [0.9239, 0.3827], [0.7071, 0.7071], [0.3827, 0.9239], [0, 1], [-0.3827, 0.9239], [-0.7071, 0.7071], [-0.9239, 0.3827], [-1, 0], [-0.9239, -0.3827], [-0.7071, -0.7071], [-0.3827, -0.9239], [0, -1], [0.3827, -0.9239], [0.7071, -0.7071], [0.9239, -0.3827]];   // 열여섯 방위(core/tribes.js 의 DIR16 과 같다)
  function tickAuto(b) {
    for (const u of b.live) {
      if ((b.now + u.phase) % 10 !== 0) continue;
      const t = skillAt(u, 'autoThrust'), m = skillAt(u, 'autoGrow'), s = skillAt(u, 'autoRouse'), q = skillAt(u, 'autoPollen');
      if (t >= 0) autoThrust(b, u, t);
      if (m >= 0) autoGrow(b, u, m);
      if (s >= 0) autoRouse(b, u, s);
      if (q >= 0) autoPollen(b, u, q);
    }
  }
  // 일제히 찌르기: 창이 닿는 적을 둔 같은 사람의 창꾼이 autoThrust 명 이상이면 그들이 함께 찌른다
  function autoThrust(b, u, i) {
    if (!freeFor(b, u, i)) return;
    const sk = u.skills[i], team = [];
    for (const o of b.live) {
      if (o.owner !== u.owner || o.type !== u.type) continue;
      const j = o === u ? i : skillAt(o, 'autoThrust');
      if (j >= 0 && freeFor(b, o, j) && spearFoe(b, o, sk.p)) team.push([o, j]);
    }
    if (team.length < sk.p.autoThrust) return;
    for (const [o, j] of team) { o.job = { x: o.x, y: o.y, target: -1 }; o.castI = j; }
  }
  // 거름 뿌리기: 덜 자란 아군(화면의 꽃 앞)이 autoGrow 명 넘게 모인 자리. 더 많은 쪽, 같으면 번호가 작은 쪽
  function autoGrow(b, u, i) {
    if (!freeFor(b, u, i)) return;
    const sk = u.skills[i], p = sk.p, young = b.bodies.filter(function (o) { return canGrow(b, u, o) && o.grow + p.grow < b.R.tribe.grow.max; });
    if (young.length < p.autoGrow) return;
    let best = null, bn = 0;
    for (const c of young) {
      if (len(c.x - u.x, c.y - u.y) > sk.range) continue;
      let n = 0;
      for (const o of young) if (len(o.x - c.x, o.y - c.y) - o.r <= p.radius) n++;
      if (n > bn) { bn = n; best = c; }
    }
    if (bn >= p.autoGrow) { u.job = { x: best.x, y: best.y, target: -1 }; u.castI = i; }
  }
  // ───────── 씨앗(새순 병정) ─────────
  // 병종 자료 seed: { r, dur, hpPermille, trample }. 쓰러지면 그 자리에 씨앗 장판이 남고 dur 스텝 뒤 한 번만 다시 돋는다(core/tribes.js 의 plantSeed).
  // 밟히거나(trample), 불이 닿거나(burn), 삽으로 치우면(clear) 못 돋는다. 다시 뭉치는 눈으로 예비대에 든 병사는 씨앗을 안 남긴다
  // 씨앗은 산 병사로 치지 않는다: 산 병사도 올 예비대도 없으면 씨앗이 있어도 진다
  function tickSeeds(b) {
    const s = b.opt.storm ? b.storm() : null;
    for (const z of b.patches.slice()) {
      if (z.kind !== 'seed') continue;
      if (b.standing[z.team] === 0 && !b.hasReserve(z.team)) b.removeZone(z, 'lost');
      else if (s && s.permille > 0 && len(z.x - s.x, z.y - s.y) > s.r) b.removeZone(z, 'storm');
    }
  }
  // 다시 돋은 병사는 예비대처럼 본대를 따라간다(본대가 캠프 곁이면 그 자리에 선다)
  function onSpawn(b, u) {
    if (!u.def.seed) return;
    u.barb = 0; u.barbT = -1; u.lullWard = 0; u.daredT = -9999; u.daredBy = -1; u.litT = -1;   // 죽기 전에 걸려 있던 것은 남기지 않는다
    const p = b.players[u.owner], to = b.whereToJoin(p);
    if (to) b.cmdGo({ type: 'amove', player: p.id, x: to.x, y: to.y }, [u]);
  }
  // 그 편이 볼 수 있는 씨앗: 우리 것은 모두, 상대 것은 그 자리가 시야 안일 때
  function sprouts(team) {
    const b = this;
    return b.seedOn ? b.patches.filter(function (z) { return z.kind === 'seed' && (z.team === team || b.seesPoint(team, z.x, z.y)); }).map(function (z) { return { id: z.rise.unit, zone: z.id, owner: z.owner, team: z.team, x: z.x, y: z.y, r: z.r, left: Math.max(0, z.until - b.now), dur: z.until - z.born }; }) : [];
  }
  // 둘레의 우리 편 씨앗. 가까운 순(같으면 먼저 생긴 순)으로 max 개까지
  function seedsNear(b, u, p) {
    const l = b.patches.filter(function (z) { return z.kind === 'seed' && z.team === u.team && z.until > b.now + 1 && len(z.x - u.x, z.y - u.y) <= p.radius; });
    l.sort(function (x, y) { return len(x.x - u.x, x.y - u.y) - len(y.x - u.x, y.y - u.y) || x.id - y.id; });
    return l.slice(0, p.max);
  }
  function autoRouse(b, u, i) { if (freeFor(b, u, i) && seedsNear(b, u, u.skills[i].p).length >= u.skills[i].p.autoRouse) { u.job = { x: u.x, y: u.y, target: -1 }; u.castI = i; } }

  // ───────── 땅굴(두더지 굴꾼) ─────────
  // u.under 가 1 이면 땅속이다: 못 겨누고 안 맞는다(눈폭풍만 닿는다). 눈벽·구덩이·몸 밑을 지나고 바위에는 막힌다. 상대는 흙 두둑(mounds)을 본다.
  // 가는 중(go) → 자리에 닿으면 pop 스텝 동안 흙이 들썩이고(slams 에 예고) → 솟아 둘레를 친다. 적의 불밭 밑에서는 못 솟아 온 길로 한 번 되돌아간다
  function boreMove(u, name, dx, dy, dist, steps, p) {
    const d = len(dx, dy) || 1;
    u.forced = { kind: 'bore', name: name, dx: dx / d * dist / steps, dy: dy / d * dist / steps, left: steps, total: steps, p: p, bump: 0, free: true, hits: [], over: true };
    u.vx = u.vy = 0; u.air = true;
  }
  function boreGo(b, u, x, y, p) { const d = len(x - u.x, y - u.y); boreMove(u, 'bore', x - u.x, y - u.y, d, Math.max(1, Math.ceil(d / p.speed * SB.util.SPS)), p); }
  function inFire(b, u, x, y) { return b.patches.some(function (z) { return z.team !== u.team && ST.zoneKinds[z.kind].burnsZones && len(z.x - x, z.y - y) <= z.r + u.r; }); }
  function tickBores(b) {
    const keep = [];
    for (const f of b.bores) {
      const u = b.units[f.id], p = f.p;
      if (!u.alive || !(u.under > 0)) continue;
      if (u.forced) { keep.push(f); continue; }
      if (f.st === 1) { surface(b, u, p); continue; }
      keep.push(f);
      if (!f.back && inFire(b, u, u.x, u.y)) {
        f.back = true;
        const x = f.x - u.x, y = f.y - u.y, d = len(x, y), n = Math.ceil(d / 0.25);
        let k = 1;
        while (k < n && inFire(b, u, u.x + x * k / n, u.y + y * k / n)) k++;
        if (d > EPS) { b.ev({ k: 'bore', what: 'back', id: u.id, x: u.x, y: u.y }); boreGo(b, u, u.x + x * k / n, u.y + y * k / n, p); continue; }
      }
      f.st = 1;
      boreMove(u, 'borePop', 1, 0, 0, p.pop, p);
      b.ev({ k: 'bore', what: 'pop', id: u.id, team: u.team, x: u.x, y: u.y, r: p.radius + u.r, t: p.pop });
    }
    b.bores = keep;
  }
  // 땅 위로 나온다. 벽이나 몸과 겹치면 엔진이 여느 때처럼 밀어낸다
  function emerge(b, u) { u.under = 0; u.air = false; u.forced = null; u.path = null; b.settle(u); }
  function surface(b, u, p) {
    emerge(b, u);
    const ids = around(b, u, p, 'burrow', { stun: p.stun });
    u.struck = b.now;
    b.toBack(u, p.rest);
    b.ev({ k: 'bore', what: 'out', why: 'pop', id: u.id, team: u.team, x: u.x, y: u.y, r: p.radius + u.r, ids: ids });
  }
  // 눈 파헤치기와 찾았다!가 땅속의 두더지를 파낸다: 멈칫하고 드러난다
  function digUp(u, by) {
    const f = this.bores.find(function (o) { return o.id === u.id; });
    emerge(this, u);
    this.addEffects(u, { stun: f.p.foundStun, reveal: f.p.foundReveal }, 0, 0, by);
    this.ev({ k: 'bore', what: 'out', why: 'found', id: u.id, team: u.team, x: u.x, y: u.y, r: 0, ids: [], by: by.id });
  }
  // 그 편이 볼 수 있는 흙 두둑: 우리 것은 모두, 상대 것은 그 자리가 시야 안일 때
  function mounds(team) {
    const out = [];
    if (this.bores) for (const f of this.bores) {
      const u = this.units[f.id];
      if (!u.alive || !(u.under > 0) || (u.team !== team && !this.seesPoint(team, u.x, u.y))) continue;
      out.push({ id: u.id, owner: u.owner, team: u.team, x: u.x, y: u.y, r: u.r, dx: u.forced ? u.forced.dx : 0, dy: u.forced ? u.forced.dy : 0, pop: f.st === 1, left: f.st === 1 && u.forced ? u.forced.left : -1 });
    }
    return out;
  }

  // 새 장치가 있는 판만 켠다(없는 판의 진행과 hash 는 그대로다)
  function onUnit(b, u, player, def) {
    u.knots = 0; u.barb = 0; u.barbT = -1; u.under = 0;
    if (def.seed) b.seedOn = true;
    if (def.grows) b.knotOn = true;
    if (def.barb) b.barbOn = true;
    if ((def.skills || []).some(function (k) { return k.p && (k.p.autoThrust || k.p.autoGrow || k.p.autoRouse || k.p.autoPollen); })) b.sproutAutoOn = true;
  }
  function onObserve(b, u, o) {
    if (u.def.grows) o.knots = u.knots;
    if (b.barbOn && u.barbT >= b.now) o.barb = u.barb;
  }
  function onHash(b, add) {
    if (b.knotOn) for (const u of b.units) add(u.knots);
    if (b.barbOn) for (const u of b.units) { add(u.barb); add(u.barbT); }
    if (b.seedOn) for (const u of b.units) add(u.rose ? 1 : 0);
    if (b.bores) { add(b.bores.length); for (const f of b.bores) { add(f.id); add(f.st); add(f.back ? 1 : 0); add(f.x); add(f.y); const m = b.units[f.id].forced; add(b.units[f.id].under); add(m ? m.left : -1); } }
    if (b.shoots) { add(b.shoots.length); for (const f of b.shoots) { add(f.id); add(f.at); add(f.x); add(f.y); } }
    if (!b.leaps) return;
    add(b.leaps.length);
    for (const f of b.leaps) add(f.id);
  }
  // 죽순 줄이 솟았다: 줄 위의 적을 줄 밖(가까운 쪽: 줄의 앞이나 뒤)으로 밀치고 멈칫시킨 뒤, 대나무 벽 토막을 세운다. 심은 병사가 쓰러졌어도 솟는다
  // 벽은 엔진의 눈벽(b.walls)과 같은 틀이다. 대나무라는 표시는 skin: 'bamboo'(엔진의 look 은 가짜 눈사람이 쓰는 이름이라 쓰지 않는다. look 이 있으면 한 대만 맞아도 사라진다), 불에 탄다는 표시는 burns, 몸은 막고 탄은 지나간다는 표시는 open(엔진의 rockBetween, moveShots, wallBetween 이 읽는다)
  function sproutLine(b, f) {
    const p = f.p, W = p.wall, src = b.units[f.id], ids = [];
    b.from = 'bambooLine';
    for (const e of b.live) {
      if (e.team === f.team) continue;
      const x = e.x - f.x, y = e.y - f.y, along = x * f.dx + y * f.dy, off = x * f.dy - y * f.dx;   // 줄을 따라간 거리, 옆으로 벗어난 거리(부호가 쪽이다)
      if (along < -e.r || along > p.length + e.r || Math.abs(off) > p.width / 2 + e.r) continue;
      if (p.damage) b.addDamage(e, b.harm(src, e, p.damage, p.dtype, b.dmgBuff(src), false, 1, 1), src, 'skill', p.damage);
      const side = off >= 0 ? 1 : -1;
      b.addEffects(e, { knock: p.knock, stun: p.stun }, f.dy * side, -f.dx * side, src);
      ids.push(e.id);
    }
    b.from = '';
    const mine = b.walls.filter(function (w) { return w.owner === f.owner && w.skin === 'bamboo'; });   // 한 사람에 cap 토막까지: 넘치면 오래된 것부터 사라진다
    for (let i = 0; i < mine.length + W.count - W.cap; i++) b.dropWall(mine[i]);
    for (let i = 0; i < W.count; i++) {
      const at = i * (W.length + W.gap) + W.length / 2, x = f.x + f.dx * at, y = f.y + f.dy * at, spot = b.clampSpot(x, y, W.length / 2);
      if (len(spot.x - x, spot.y - y) > 0.01) continue;   // 전장 밖으로 나가는 토막은 세우지 않는다
      const w = { id: b.nextWall++, kind: 'wall', skin: 'bamboo', burns: true, open: true, x: x, y: y, ux: f.dx, uy: f.dy, hl: W.length / 2, ht: W.thick / 2,
        hp: W.hp * 10, maxHp: W.hp * 10, owner: f.owner, team: f.team, src: f.id, until: b.now + W.life };
      b.walls.push(w);
      b.ev({ k: 'wall', id: w.id, x: w.x, y: w.y, on: true, skin: 'bamboo' });
    }
    b.obstaclesChanged();
    b.ev({ k: 'line', kind: 'bambooLine', id: f.id, team: f.team, x: f.x, y: f.y, dx: f.dx, dy: f.dy, r: p.length, w: p.width / 2, ids: ids });   // w 는 반너비
  }

  SB.extend({
    skills: {
      // 일제히 찌르기: 고른 창꾼이 저마다 사거리 + reachPlus 안의 가장 가까운 적을 바로 찌른다(평타의 damagePermille‰ 와 멈칫). 닿는 적이 없는 창꾼은 쓰지 않는다
      thrustAll: {
        fit(b, u, p) { return !!spearFoe(b, u, p); },
        fire(b, u, job, p) {
          const t = spearFoe(b, u, p);
          if (!t) return 'refund';
          b.expose(u);
          b.face(u, t.x, t.y);
          b.from = 'thrustAll';
          b.strike(u, t, u.atk.damage * p.damagePermille / 1000, p.dtype, { stun: p.stun }, false, 1, 1);
          b.from = '';
          b.ev({ k: 'thrust', id: u.id, target: t.id });
        }
      },
      // 깨우기: 둘레 radius 칸의 우리 편 씨앗을 max 개까지 바로 돋운다. 없으면 쓰지 않는다
      rouse: {
        fit(b, u, p) { return seedsNear(b, u, p).length > 0; },
        fire(b, u, job, p) {
          const l = seedsNear(b, u, p);
          if (!l.length) return 'refund';
          for (const z of l) z.until = b.now + 1;
          b.expose(u);
          b.ev({ k: 'rouse', id: u.id, x: u.x, y: u.y, r: p.radius, zones: l.map(function (z) { return z.id; }), ids: l.map(function (z) { return z.rise.unit; }) });
        }
      },
      // 땅굴 파기(손): 고른 자리까지 땅속으로 가서 솟는다
      burrow: {
        warn: true,
        canStart(b, u, job, p) { return len(job.x - u.x, job.y - u.y) >= p.minRange; },
        fire(b, u, job, p) {
          const to = b.clampSpot(job.x, job.y, u.r);
          if (u.ember > 0) b.clearEmber(u);   // 흙에 묻혀 불씨가 꺼진다
          u.reveal = 0; u.showT = 0; u.told.fill(0); u.lastAct = b.now; u.target = -1;
          u.under = 1;
          (b.bores || (b.bores = [])).push({ id: u.id, p: p, st: 0, back: false, x: u.x, y: u.y });   // x, y 는 들어간 자리
          b.ev({ k: 'bore', what: 'in', id: u.id, team: u.team, x: u.x, y: u.y });
          boreGo(b, u, to.x, to.y, p);
        }
      },
      // 꽃가루 구름: 겨누지 않는다. 제 둘레 start 칸에서 송이 puffs 개가 서로 다른 쪽(열여섯 방위)으로 떠가기 시작한다. 첫 방향은 쓴 스텝과 병사 번호로 정해진다(같은 판은 같은 쪽).
      // 싸우는 기술이 아니라 쓴 병사를 드러내지 않는다(저절로 서른 초마다 쓰므로 그때마다 자리가 들키면 안 된다)
      pollenCloud: {
        fire(b, u, job, p) {
          const base = Math.floor(SB.util.mulberry32((b.now * 131 + u.id * 977 + 5) >>> 0)() * 16) % 16, v = p.drift / SB.util.SPS;
          for (let i = 0; i < p.puffs; i++) {
            const h = (base + Math.round(i * 16 / p.puffs)) % 16, at = b.clampSpot(u.x + PUFF16[h][0] * p.start, u.y + PUFF16[h][1] * p.start, p.radius);
            b.addZone(p.zone, u.owner, at.x, at.y, { r: p.radius, dur: p.dur, by: u.id, drift: { h: h, v: v, every: p.turn } });
          }
        }
      },
      // 가시 깊이 박기: 고른 적에게 피해를 주고 가시를 가득 쌓는다
      deepThorn: {
        warn: true,
        fire(b, u, job, p) {
          const t = job.target >= 0 ? b.units[job.target] : null;
          if (!t || !t.alive || t.team === u.team) return 'refund';
          b.expose(u);
          b.face(u, t.x, t.y);
          b.from = 'deepThorn';
          b.addDamage(t, b.harm(u, t, p.damage, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', p.damage);
          b.addEffects(t, { barb: p.barb, stun: p.stun }, t.x - u.x, t.y - u.y, u);
          b.from = '';
          b.ev({ k: 'deepThorn', id: u.id, target: t.id });
        }
      },
      // 거름 뿌리기: 고른 자리 둘레의 아군이 바로 grow 만큼 자란다. 자랄 아군이 없으면 쓰지 않는다
      manure: {
        fit(b, u, p, c) { return growInside(b, u, p, c.x, c.y).length > 0; },
        fire(b, u, job, p) {
          const list = growInside(b, u, p, job.x, job.y), max = b.R.tribe.grow.max;
          for (const o of list) o.grow = Math.min(max, o.grow + p.grow);
          b.expose(u);
          b.ev({ k: 'manure', id: u.id, x: job.x, y: job.y, r: p.radius, ids: list.map(function (o) { return o.id; }) });
        }
      },
      // 뿌리 뻗기: 둘레의 적을 피해 조금 주며 느리게 한다
      rootSpread: {
        warn: true,
        fire(b, u, job, p) {
          const ids = around(b, u, p, 'rootSpread', { slow: p.slow, slowDur: p.slowDur });
          b.ev({ k: 'stomp', id: u.id, x: u.x, y: u.y, r: p.radius + u.r, ids: ids });
        }
      },
      // 콩깍지 터뜨리기: 앞 부채꼴
      podBurst: {
        warn: true,
        fire(b, u, job, p) { b.from = 'podBurst'; b.splashFan(u, p, 'podBurst'); b.from = ''; }
      },
      // 봄비: 고른 자리에 장판 rain
      springRain: {
        warn: true,
        fire(b, u, job, p) { b.addZone(p.zone, u.owner, job.x, job.y, { r: p.radius, dur: p.dur, by: u.id }); b.expose(u); }
      },
      // 큰 홀씨: 큰 곡사. 떨어진 자리에 꽃밭(leave 는 엔진이 blast 뒤에 읽는다)
      bigSpore: {
        warn: true,
        canStart(b, u, job, p) { return len(job.x - u.x, job.y - u.y) >= p.minRange; },
        fire(b, u, job, p) {
          b.shells.push({ id: b.nextShot++, kind: 'bigSpore', x: job.x, y: job.y, sx: u.x, sy: u.y, t: p.flight, dur: p.flight, rIn: p.rIn, rOut: p.rOut,
            owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0,
            hit: { slow: p.slow, slowDur: p.slowDur }, lock: SB.LOCK.bigBall, fn: p.friendlyNum, fd: p.friendlyDen, wallMult: 1, leave: p.leave });
          b.expose(u);
        }
      },
      // 벌 떼 풀기: 큰 곡사(큰 홀씨와 같은 틀). 맞은 적은 치유를 못 받고, 떨어진 자리에 벌 떼 장판(leave)이 남는다
      beeSwarm: {
        warn: true,
        canStart(b, u, job, p) { return len(job.x - u.x, job.y - u.y) >= p.minRange; },
        fire(b, u, job, p) {
          b.shells.push({ id: b.nextShot++, kind: 'beeSwarm', x: job.x, y: job.y, sx: u.x, sy: u.y, t: p.flight, dur: p.flight, rIn: p.rIn, rOut: p.rOut,
            owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0,
            hit: { chill: p.chill }, lock: SB.LOCK.bigBall, fn: p.friendlyNum, fd: p.friendlyDen, wallMult: 1, leave: p.leave });
          b.shareSkill(u, 'beeSwarm', p.share);   // 한 사람의 벌 떼는 하나다(장판의 cap). 한 명이 풀면 다른 꿀벌지기도 share 스텝 동안 못 푼다
          b.expose(u);
        }
      },
      // 죽순 줄(손): 고른 자리를 가운데로, 쓴 병사가 보는 쪽에 가로로 놓인 줄에 p.delay 스텝 뒤 죽순이 솟는다. 솟을 때의 일은 sproutLine 이 한다. 예고는 사건 line(kind 'bambooWarn', x·y 는 줄의 한쪽 끝, dx·dy 는 줄의 방향, r 은 길이, t 는 솟기까지의 스텝)
      bambooLine: {
        warn: true,
        canStart(b, u, job, p) { return len(job.x - u.x, job.y - u.y) >= p.minRange; },
        fire(b, u, job, p) {
          b.face(u, job.x, job.y);
          const dx = -u.fy, dy = u.fx;   // 줄의 방향: 쓴 병사가 보는 쪽에 가로(수직)
          const f = { id: u.id, owner: u.owner, team: u.team, x: job.x - dx * p.length / 2, y: job.y - dy * p.length / 2, dx: dx, dy: dy, at: b.now + p.delay, p: p };   // x, y 는 줄이 시작하는 끝
          (b.shoots || (b.shoots = [])).push(f);
          b.expose(u);
          b.ev({ k: 'line', kind: 'bambooWarn', id: u.id, team: u.team, x: f.x, y: f.y, dx: f.dx, dy: f.dy, r: p.length, w: p.width / 2, ids: [], t: p.delay });
        }
      },
      // 가시밭 깔기(손): 고른 자리에 가시밭 장판. 지나는 적이 느려지고 움직이는 동안 찔린다. 불이 닿으면 타고 삽으로 치운다
      thornPatch: {
        warn: true,
        fire(b, u, job, p) {
          b.addZone(p.zone, u.owner, job.x, job.y, { r: p.radius, dur: p.dur, by: u.id });
          b.expose(u);
        }
      },
      // 영차: 고른 적을 곁의 개미들이 함께 들어 우리 캠프 쪽으로 옮긴다. 손을 보탠 개미(쓴 병사 포함) 한 마리마다 per 칸, max 칸까지. 보탠 개미는 모두 쿨타임을 쓴다.
      // 옮겨지는 동안 적은 멈칫한다(엔진의 끌기는 멈칫이 들어갈 때만 듣는다: 방금 멈칫했던 적과 버티는 적은 못 든다)
      heave: {
        fire(b, u, job, p) {
          const sk = u.skills[u.castI], t = job.target >= 0 ? b.units[job.target] : null;
          if (!t || !t.alive || t.team === u.team || t.under > 0) return 'refund';   // 선딜 사이에 땅속에 든 적은 못 든다
          b.expose(u);
          if (edge(u, t) > sk.range + b.R.attack.meleeSlack) { b.ev({ k: 'whiff', id: u.id }); return 'half'; }
          if (!b.canHeave(t, p)) { b.ev({ k: 'heave', what: 'hot', id: u.id, target: t.id }); return 'half'; }   // 뜨거워서 못 든다
          const team = b.heavers(u, t, sk), n = team.length;
          let dist = Math.min(p.max, p.per * n);
          if (t.w > p.heavyWeight) dist = dist * p.heavyPermille / 1000;
          const camp = b.players[u.owner].camp;
          let dx = camp.x - t.x, dy = camp.y - t.y;
          if (len(dx, dy) < EPS) { dx = u.x - t.x; dy = u.y - t.y; }   // 이미 캠프 위면 쓴 병사 쪽으로
          b.face(u, t.x, t.y);
          for (const o of team) { if (o === u) continue; o.cds[o.skills.findIndex(function (k) { return k.id === sk.id; })] = sk.cooldown; b.face(o, t.x, t.y); }
          b.strike(u, t, p.damage, p.dtype, { stun: p.stun, pull: { dist: dist, steps: p.steps, dx: dx, dy: dy } }, false, 1, 1);
          b.ev({ k: 'heave', id: u.id, target: t.id, n: n, ids: team.map(function (o) { return o.id; }), dist: dist });   // n: 손을 보탠 개미 수(쓴 병사 포함)
        }
      },
      // 폴짝: 눈벽과 몸을 넘어 dist 칸 뛴다(뛰어넘기와 같은 틀). 내려앉은 둘레를 밀친다
      leap: {
        warn: true,
        fire(b, u, job, p) {
          const t = job.target >= 0 ? b.foeOf(job.target) : null;
          let dx = u.wdx * u.wdx + u.wdy * u.wdy > 0.5 && u.order.type !== 'idle' ? u.wdx : u.fx, dy = u.wdx * u.wdx + u.wdy * u.wdy > 0.5 && u.order.type !== 'idle' ? u.wdy : u.fy;
          if (t && t.alive !== false && len(t.x - u.x, t.y - u.y) > EPS) { dx = t.x - u.x; dy = t.y - u.y; b.face(u, t.x, t.y); }   // 저절로 쓰면 적 쪽으로
          b.dash(u, dx, dy, p, 'jump', true);
          u.forced.over = true; u.air = true;
          (b.leaps || (b.leaps = [])).push({ id: u.id, p: p, f: u.forced });   // f: 이 뜀의 강제 이동(끊겼는지 가린다)
        }
      },
      // 콩깍지 창(손): 고른 쪽으로 한 줄의 적을 꿰뚫고 느리게 한다
      peaLance: {
        warn: true,
        fire(b, u, job, p) { b.strikeLine(u, job.x, job.y, p, 'peaLance', { slow: p.slow, slowDur: p.slowDur }); }
      },
      // 뿌리 줄기(손): 고른 쪽으로 한 줄의 적을 느리게 하고 멈칫시킨다
      rootLine: {
        warn: true,
        fire(b, u, job, p) { b.strikeLine(u, job.x, job.y, p, 'rootLine', { slow: p.slow, slowDur: p.slowDur, stun: p.stun }); }
      },
      // 멀리 뛰기(손): 고른 자리로 뛴다(p.dist 칸까지). 내려앉는 효과는 폴짝과 같은 길(leap)을 탄다
      leapTo: {
        warn: true,
        fire(b, u, job, p) {
          const d = len(job.x - u.x, job.y - u.y);
          if (d <= EPS) return 'refund';
          b.face(u, job.x, job.y);
          b.dash(u, job.x - u.x, job.y - u.y, Object.assign({}, p, { dist: d < p.dist ? d : p.dist }), 'jump', true);
          u.forced.over = true; u.air = true;
          (b.leaps || (b.leaps = [])).push({ id: u.id, p: p, f: u.forced });   // f: 이 뜀의 강제 이동(끊겼는지 가린다)
        }
      },
      // 가지 휩쓸기(손): 고른 쪽 부채꼴의 적을 멀리 밀어낸다(눈 끼얹기와 같은 부채꼴 틀)
      branchSweep: {
        warn: true,
        fire(b, u, job, p) { b.face(u, job.x, job.y); b.from = 'branchSweep'; b.splashFan(u, p, 'branchSweep', true); b.from = ''; }
      },
      // 가지 내려치기: 둘레의 적을 밀치고 멈칫시킨다
      branchSlam: {
        warn: true,
        fire(b, u, job, p) {
          const ids = around(b, u, p, 'branchSlam', { knock: p.knock, stun: p.stun });
          b.ev({ k: 'stomp', id: u.id, x: u.x, y: u.y, r: p.radius + u.r, ids: ids });
        }
      }
    },
    methods: { digUp: digUp, mounds: mounds, sprouts: sprouts },
    hooks: { unit: onUnit, spawn: onSpawn, tick: onTick, hit: onHit, effects: onEffects, fall: onFall, hash: onHash, observe: onObserve }
  });

  // ───────── 다섯째 묶음의 장치: 자장가(풀피리꾼), 활짝 피우기(슬라임 영웅) ─────────
  // 새 병종이 있는 판만 켠다(lullOn, bloomOn). 없는 판의 진행과 hash 는 그대로다
  // 화면용 사건: { k: 'lullaby', what: 'on'(r, t) | 'pulse'(x, y, r, ids) | 'sleep'(to, t) | 'wake'(to) | 'end'(cut), id }, { k: 'bloom', id, x, y, r, ids }
  const hasSkill = function (def, id) { return (def.skills || []).some(function (k) { return k.id === id; }); };
  function onUnit5(b, u, player, def) {
    u.lullSong = 0; u.songP = null; u.lull = 0; u.lullT = 0; u.lullAt = -9999; u.lullWard = 0; u.nap = 0; u.napBy = -1;
    if (hasSkill(def, 'lullaby')) b.lullOn = true;
    if (hasSkill(def, 'fullBloom')) b.bloomOn = true;
  }
  // 조는 적은 맞으면 깬다
  function onHit5(b, v, dmg, src, how) {
    if (b.lullOn && v.nap > 0 && dmg > 0 && src.team !== v.team) {
      v.nap = 0; v.stun = 0;
      if (v.tiredNext) b.tire(v);   // 멈칫 뒤로 미뤄 둔 썰매의 지침을 푼다(버텨라 북과 같다). 안 풀면 다시는 돌격하지 못한다
      b.ev({ k: 'lullaby', what: 'wake', id: v.napBy, to: v.id });
    }
    return dmg;
  }
  function onFall5(b, u) {
    if (u.lullSong > 0) b.ev({ k: 'lullaby', what: 'end', id: u.id, cut: true });
    u.lullSong = 0; u.nap = 0; u.lull = 0;
  }
  function pulse(b, u, p) {
    const ids = [];
    for (const e of b.bodies) {
      if (e.team === u.team || !e.alive || e.under > 0 || edge(u, e) > p.radius) continue;
      if (e.nap > 0 || e.lullWard > b.now || b.now - e.lullAt < p.every) continue;   // 여럿이 불어도 한 적에게는 every 스텝에 한 겹
      const hot = e.gk === 'flame' && e.flame * 100 > b.R.tribe.flame.max * p.hot;
      e.lullAt = b.now; e.lullT = p.hold;
      e.lull = Math.min(hot ? p.max - 1 : p.max, e.lull + 1);
      b.addEffects(e, { slow: p.slow * e.lull, slowDur: p.every + 5 }, 0, 0, u);
      ids.push(e.id);
      if (e.lull < p.max) continue;
      const was = e.stun;
      b.setStun(e, p.sleep);
      if (was > 0 || e.stun !== p.sleep) continue;   // 남의 멈칫 중이거나 멈칫 면역 따위로 안 걸렸으면 겹을 남겨 두고 다음 박에 다시 본다
      e.nap = p.sleep; e.napBy = u.id; e.lull = 0; e.lullWard = b.now + p.sleep + p.ward;
      b.ev({ k: 'lullaby', what: 'sleep', id: u.id, to: e.id, t: p.sleep });
    }
    b.ev({ k: 'lullaby', what: 'pulse', id: u.id, x: u.x, y: u.y, r: p.radius + u.r, ids: ids });
  }
  function tickLull(b) {
    for (const u of b.live) {
      if (u.nap > 0 && u.stun !== --u.nap) u.nap = 0;   // 졸음은 제가 건 멈칫에만 묶인다. 다른 길로 풀리면 함께 지운다
      if (u.lullT > 0 && --u.lullT === 0) u.lull = 0;
    }
    for (const u of b.live) {
      if (!(u.lullSong > 0)) continue;
      const p = u.songP;
      if (u.stun > 0 || u.forced || u.muteT > 0) { u.lullSong = 0; b.ev({ k: 'lullaby', what: 'end', id: u.id, cut: true }); continue; }
      if (u.cd < 2) u.cd = 2;   // 부는 동안은 쏘지 않는다(제 콩알로 졸린 적을 깨우지 않게)
      if (--u.lullSong % p.every === 0) pulse(b, u, p);
      if (u.lullSong === 0) b.ev({ k: 'lullaby', what: 'end', id: u.id });
    }
  }
  // 자장가의 저절로 쓰기. 가까운 아군이 불고 있거나 불려는 중이면 겹쳐 불지 않고 기다린다
  function lulling(o) { return o.lullSong > 0 || ((!!o.job || (o.act === 'windup' && o.actKind === 'skill')) && o.skills[o.castI].id === 'lullaby'); }
  function tickLullAuto(b) {
    for (const u of b.live) {
      if ((b.now + u.phase) % 10 !== 0) continue;
      const i = u.skills.findIndex(function (k) { return k.id === 'lullaby' && k.auto; });
      if (i < 0 || !freeFor(b, u, i)) continue;
      const p = u.skills[i].p;
      if (b.bodies.some(function (o) { return o !== u && o.team === u.team && lulling(o) && len(o.x - u.x, o.y - u.y) <= p.radius; })) continue;
      let n = b.marks(u.team).filter(function (w) { return edge(u, w) <= p.autoRange; }).length;
      for (const e of b.bodies) if (e.team !== u.team && edge(u, e) <= p.autoRange && b.visible(u.team, e)) n++;
      if (n < p.autoCount) continue;
      u.job = { x: u.x, y: u.y, target: -1 }; u.castI = i;
    }
  }
  function youngAround(b, u, p) { return b.bodies.filter(function (o) { return o !== u && o.team === u.team && o.alive && !(o.under > 0) && o.gk === 'grow' && o.grow < p.young && len(o.x - u.x, o.y - u.y) - o.r <= p.radius; }); }
  // 활짝 피우기의 저절로 쓰기(엔진의 틈을 따른다)
  function tickBloom(b) {
    for (const u of b.live) {
      if ((b.now + u.phase) % 10 !== 0) continue;
      const i = skillAt(u, 'autoBloom');
      if (i < 0 || !freeFor(b, u, i)) continue;
      const p = u.skills[i].p;
      if (youngAround(b, u, p).length < p.autoBloom) continue;
      if (!b.bodies.some(function (e) { return e.team !== u.team && len(e.x - u.x, e.y - u.y) <= p.foeNear && b.visible(u.team, e); })) continue;
      u.job = { x: u.x, y: u.y, target: -1 }; u.castI = i;
    }
  }
  function onTick5(b) {
    if (b.lullOn) { tickLull(b); tickLullAuto(b); }
    if (b.bloomOn) tickBloom(b);
  }
  function onHash5(b, add) {
    if (b.lullOn) for (const u of b.units) { add(u.lullSong); add(u.lull); add(u.lullT); add(u.lullAt); add(u.lullWard); add(u.nap); }
  }
  function onObserve5(b, u, o) {
    if (b.lullOn) { if (u.lull > 0) o.lull = u.lull; if (u.nap > 0) o.nap = u.nap; if (u.lullSong > 0) o.lullSong = u.lullSong; }
  }

  SB.extend({
    skills: {
      // 자장가: 켜면 p.dur 스텝 동안 분다. 일은 tickLull 이 한다
      lullaby: {
        fire(b, u, job, p) {
          u.lullSong = p.dur; u.songP = p;
          b.expose(u);
          b.ev({ k: 'lullaby', what: 'on', id: u.id, r: p.radius + u.r, t: p.dur });
        }
      },
      // 활짝 피우기: 둘레의 아군을 가득 자라게 하고 조금 고친다. 자라거나 나을 아군이 없으면 쓰지 않는다
      fullBloom: {
        fit(b, u, p) { return youngAround(b, u, Object.assign({}, p, { young: Infinity })).some(function (o) { return o.grow < b.R.tribe.grow.max || (p.healPermille > 0 && o.hp < o.maxHp && o.chill <= 0); }); },
        fire(b, u, job, p) {
          const list = youngAround(b, u, Object.assign({}, p, { young: Infinity }));
          if (!list.length) return 'refund';
          for (const o of list) {
            o.grow = b.R.tribe.grow.max;
            if (p.healPermille > 0 && o.chill <= 0) b.addHeal(o, Math.floor(o.maxHp * p.healPermille / 1000), u);
          }
          b.expose(u);
          b.ev({ k: 'bloom', id: u.id, x: u.x, y: u.y, r: p.radius, ids: list.map(function (o) { return o.id; }) });
        }
      }
    },
    hooks: { unit: onUnit5, tick: onTick5, hit: onHit5, fall: onFall5, hash: onHash5, observe: onObserve5 }
  });

  // ───────── 슬라임 영웅의 스킬 둘: 꿀꺽 삼키기(gulp), 통통 튀기(boing) ─────────
  // 그 스킬이 든 판만 켠다(gulpOn, boingOn). 없는 판의 진행과 hash 는 그대로다
  // 화면용 사건: { k: 'gulp', what: 'on'(x, y, r, dur) | 'eat'(x, y 삼킨 자리, n 지금까지 삼킨 수) | 'end'(n, cut), id }
  //   'douse'(ids 불씨가 꺼진 아군) | 'spit'(x, y, r, ids 끈적해진 적, n 삼킨 수). 끈적한 동안은 observe 의 glue(남은 스텝)
  //   통통 튀기는 뜀마다 dash 사건의 kind 'jump' 와 land 사건의 skill 'boing'(x, y, r, ids, n 남은 뜀)을 낸다. 끊기면 { k: 'boing', what: 'cut', id }
  function onUnit6(b, u, player, def) {
    u.gulpT = 0; u.gulpP = null; u.gulpN = 0; u.glueT = 0; u.glueP = 0; u.glueN = 0;
    if (hasSkill(def, 'gulp')) b.gulpOn = true;
    if (hasSkill(def, 'boing') && !b.boings) b.boings = [];
  }
  // 적이 던진 눈덩이만 삼킨다. 고드름과 구슬 같은 단단한 것, 불씨가 붙은 뜨거운 것은 못 삼킨다
  function edible(s) { return s.dtype === 'snow' && !(s.hit && s.hit.ember > 0); }
  // 촉촉한 몸: 둘레 아군에게 붙은 불씨를 끈다(저도 꺼진다)
  function douse(b, u, reach) {
    const ids = [];
    for (const o of b.live) if (o.team === u.team && o.ember > 0 && len(o.x - u.x, o.y - u.y) - o.r <= reach) { b.clearEmber(o); ids.push(o.id); }
    if (ids.length) b.ev({ k: 'gulp', what: 'douse', id: u.id, ids: ids });
  }
  // 끈적임: 공격 재사용이 덜 돈다(선딜과 후딜은 그대로). 엔진이 이 스텝의 재사용을 이미 한 칸 줄인 뒤다
  function glue(b, ids, p) { if (p.glue > 0) for (const id of ids) { const o = b.units[id]; o.glueT = Math.max(o.glueT, p.glueDur); o.glueP = p.glue; } }
  function tickGlue(b) {
    for (const u of b.live) {
      if (!(u.glueT > 0)) continue;
      if (--u.glueT === 0) { u.glueN = 0; continue; }
      u.glueN += u.glueP;
      if (u.glueN >= 1000 && u.cd > 0) { u.glueN -= 1000; u.cd++; }
    }
  }
  // 다 삼켰으면 퉤 뱉는다: 둘레의 적을 치고(삼킨 수만큼 더) 끈적하게 만든다. 멈칫하거나 쓰러져 끊기면 못 뱉는다
  function spit(b, u) {
    const p = u.gulpP; if (!(p.spitR > 0)) return;
    const ids = around(b, u, { radius: p.spitR, dtype: p.dtype, damage: p.damage + p.per * u.gulpN }, 'gulp', { slow: p.slow, slowDur: p.slowDur });
    glue(b, ids, p); b.expose(u);
    b.ev({ k: 'gulp', what: 'spit', id: u.id, x: u.x, y: u.y, r: p.spitR + u.r, ids: ids, n: u.gulpN });
  }
  function endGulp(b, u, cut) { u.gulpT = 0; if (!cut) spit(b, u); b.ev({ k: 'gulp', what: 'end', id: u.id, n: u.gulpN, cut: cut }); }
  function tickGulp(b) {
    const open = [];
    for (const u of b.live) {
      if (!(u.gulpT > 0)) continue;
      if (u.stun > 0 || --u.gulpT === 0 || u.gulpN >= u.gulpP.max) { endGulp(b, u, u.stun > 0); continue; }
      if (u.gulpP.douse > 0 && u.gulpT % u.gulpP.douse === 0) douse(b, u, u.gulpP.wet);
      open.push(u);
    }
    if (!open.length || !b.shots.length) return;
    const keep = [];
    for (const s of b.shots) {
      const u = edible(s) ? open.find(function (o) { return o.team !== s.team && o.gulpN < o.gulpP.max && len(s.x - o.x, s.y - o.y) <= o.gulpP.radius + o.r; }) : null;
      if (!u) { keep.push(s); continue; }
      u.gulpN++;
      b.credit(u.id, 'guard', s.base);
      if (u.gulpP.heal > 0 && u.chill <= 0 && u.hp < u.maxHp) b.addHeal(u, u.gulpP.heal * 10, u);
      b.ev({ k: 'gulp', what: 'eat', id: u.id, x: s.x, y: s.y, n: u.gulpN });
    }
    b.shots = keep;
  }
  // 한 번 튄다. hop 은 지금 뛰는 강제 이동(엔진의 것)이라, 남의 밀림이나 멈칫으로 바뀌면 끊긴 것을 안다
  function hopOn(b, u, f) {
    b.dash(u, f.dx, f.dy, f.p, 'jump', true);
    u.forced.over = true; u.air = true;
    f.hop = u.forced; f.left--;
  }
  function tickBoing(b) {
    if (!b.boings || !b.boings.length) return;
    const keep = [];
    for (const f of b.boings) {
      const u = b.units[f.id], h = f.hop, p = f.p;
      if (!u.alive) continue;
      if (u.forced === h) { keep.push(f); continue; }
      if (!h.done && h.left > 0 && (u.forced || u.stun > 0)) { b.ev({ k: 'boing', what: 'cut', id: u.id }); continue; }   // 뜬 채로 맞아 떨어졌다: 내려앉는 효과가 없다
      const ids = around(b, u, p, 'boing', { slow: p.slow, slowDur: p.slowDur });
      if (p.glue > 0) glue(b, ids, p);
      u.struck = b.now;
      if (p.zone) b.addZone(p.zone, u.owner, u.x, u.y, { r: p.zoneR, dur: p.zoneDur, by: u.id });
      b.ev({ k: 'land', skill: 'boing', id: u.id, x: u.x, y: u.y, r: p.radius + u.r, ids: ids, n: f.left });
      if (f.left > 0 && !u.forced && u.stun <= 0) { hopOn(b, u, f); keep.push(f); }
    }
    b.boings = keep;
  }
  function onHash6(b, add) {
    if (b.gulpOn) for (const u of b.units) { add(u.gulpT); add(u.gulpN); }
    if (b.gulpOn || b.boings) for (const u of b.units) { add(u.glueT); add(u.glueN); }
    if (b.boings) { add(b.boings.length); for (const f of b.boings) { add(f.id); add(f.left); } }
  }
  SB.extend({
    skills: {
      gulp: {
        fire(b, u, job, p) {
          u.gulpT = p.dur; u.gulpP = p; u.gulpN = 0;
          b.expose(u);
          b.ev({ k: 'gulp', what: 'on', id: u.id, x: u.x, y: u.y, r: p.radius + u.r, dur: p.dur });
        }
      },
      boing: {
        warn: true,
        fire(b, u, job, p) {
          b.face(u, job.x, job.y);
          const f = { id: u.id, p: p, dx: u.fx, dy: u.fy, left: p.hops, hop: null };
          hopOn(b, u, f);
          b.boings.push(f);
        }
      }
    },
    hooks: {
      unit: onUnit6,
      tick: function (b) { if (b.gulpOn) tickGulp(b); if (b.gulpOn || b.boings) tickGlue(b); tickBoing(b); },
      fall: function (b, u) { if (u.gulpT > 0) endGulp(b, u, true); },
      hash: onHash6,
      observe: function (b, u, o) { if (u.gulpT > 0) o.gulp = u.gulpT; if (u.glueT > 0) o.glue = u.glueT; }
    }
  });

  // 장판 종류 셋(봄비, 꽃밭, 나무 그늘). 자료는 core/units-sprout.js 에 있다
  ST.addZoneKinds(SU.TRIBE_ZONES.sprout);

  const api = { zones: SU.TRIBE_ZONES.sprout };
  if (isNode) module.exports = api;
  if (root) root.SnowSprout = api;
})(typeof window !== 'undefined' ? window : null);
