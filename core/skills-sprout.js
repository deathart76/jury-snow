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
  // 날고 있는 폴짝이를 지켜보다 내려앉으면(강제 이동이 끝나면) 내려앉은 효과를 낸다. 쓰러졌으면 없던 일
  function onTick(b) {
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
      if (u.forced) { keep.push(f); continue; }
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
  // 자랄 수 있는 아군: 게이지가 자람이고 아직 덜 자랐다
  function canGrow(b, u, o) { return o.team === u.team && o.alive && o.gk === 'grow' && o.grow < b.R.tribe.grow.max; }
  function growInside(b, u, p, x, y) { return b.bodies.filter(function (o) { return canGrow(b, u, o) && len(o.x - x, o.y - y) - o.r <= p.radius; }); }

  // ───────── 엔진의 저절로 표로 못 고르는 스킬의 저절로 쓰기 ─────────
  // 엔진의 틈(10 스텝마다, 손이 비고 쿨이 찬 유닛, 저절로를 켠 사람, 손으로 쓸 몫은 남김)을 그대로 따른다
  function freeFor(b, u, i) { return u.slot >= 0 && !u.job && u.stun <= 0 && !u.forced && u.fuse < 0 && u.act !== 'windup' && u.order.type !== 'move' && u.order.type !== 'follow' && u.cds[i] <= 0 && b.autoOn(u.owner, u.slot, u.skills[i].id) && !b.saved(u, i); }
  function skillAt(u, key) { return u.skills.findIndex(function (k) { return k.auto && k.p[key] > 0; }); }
  function tickAuto(b) {
    for (const u of b.live) {
      if ((b.now + u.phase) % 10 !== 0) continue;
      const t = skillAt(u, 'autoThrust'), m = skillAt(u, 'autoGrow');
      if (t >= 0) autoThrust(b, u, t);
      if (m >= 0) autoGrow(b, u, m);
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
  // 새 장치가 있는 판만 켠다(없는 판의 진행과 hash 는 그대로다)
  function onUnit(b, u, player, def) {
    u.knots = 0; u.barb = 0; u.barbT = -1;
    if (def.grows) b.knotOn = true;
    if (def.barb) b.barbOn = true;
    if ((def.skills || []).some(function (k) { return k.p && (k.p.autoThrust || k.p.autoGrow); })) b.sproutAutoOn = true;
  }
  function onObserve(b, u, o) {
    if (u.def.grows) o.knots = u.knots;
    if (b.barbOn && u.barbT >= b.now) o.barb = u.barb;
  }
  function onHash(b, add) {
    if (b.knotOn) for (const u of b.units) add(u.knots);
    if (b.barbOn) for (const u of b.units) { add(u.barb); add(u.barbT); }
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
      // 꽃가루 구름: 고른 자리에 장판 pollen
      pollenCloud: {
        warn: true,
        fire(b, u, job, p) { b.addZone(p.zone, u.owner, job.x, job.y, { r: p.radius, dur: p.dur, by: u.id }); b.expose(u); }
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
          if (!t || !t.alive || t.team === u.team) return 'refund';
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
          (b.leaps || (b.leaps = [])).push({ id: u.id, p: p });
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
          (b.leaps || (b.leaps = [])).push({ id: u.id, p: p });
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
    hooks: { unit: onUnit, tick: onTick, hit: onHit, effects: onEffects, fall: onFall, hash: onHash, observe: onObserve }
  });

  // 장판 종류 셋(봄비, 꽃밭, 나무 그늘). 자료는 core/units-sprout.js 에 있다
  ST.addZoneKinds(SU.TRIBE_ZONES.sprout);

  const api = { zones: SU.TRIBE_ZONES.sprout };
  if (isNode) module.exports = api;
  if (root) root.SnowSprout = api;
})(typeof window !== 'undefined' ? window : null);
