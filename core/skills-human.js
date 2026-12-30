// Jury Snow! 인간 진영의 스킬 여섯과 장판 종류 둘(docs/rts/roster-human.md). 수치는 core/units-human.js 의 자료에 있다
// - 브라우저: <script src="core/tribes.js"> 다음에 이 파일. node: require('./skills-human.js') 한 줄이면 앞의 것까지 읽는다
// - 스크립트 순서: units.js, units-tribes.js, units-human.js, battle.js, tribes.js, skills-human.js, ... (다른 진영의 skills 파일 뒤에 둔다: 장판 종류의 번호 kno 가 등록 차례다)
// - "다 덤벼!" 는 battle.js 의 걸이 prey(지금 이 병사가 치도록 붙잡힌 적)를 쓴다
// - 화면용 사건(판정과 hash 에는 닿지 않는다): { k: 'dare', id, team, x, y, r, dur, ids }, { k: 'plow', what: 'push'(id, x, y, dx, dy, dist) | 'hit'(id, ids) | 'clear'(id, x, y, zones, walls, pits, fences, balls) }
// - 정수 사칙연산과 제곱근만 쓴다(삼각함수, Math.random, Date 금지)
(function (root) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const SB = isNode ? require('./battle.js') : root.SnowBattle;
  const ST = isNode ? require('./tribes.js') : root.SnowTribes;
  const SU = isNode ? require('./units-human.js') : root.SnowUnits;
  const len = SB.util.len, edge = SB.util.edge;
  const NEVER = -9999;

  // ───────── 다 덤벼! ─────────
  // 붙잡힌 적(daredT, daredBy)이 골목대장을 치게 한다. 골목대장이 쓰러졌거나 때가 지났으면 없다. 닿을 수 있는지는 엔진(preyOf)이 본다
  function prey(b, u) {
    if (!b.dareOn || u.daredT < b.now) return null;
    const t = b.units[u.daredBy];
    return t && t.alive ? t : null;
  }
  // 외친 골목대장은 덜 맞는다
  function onHit(b, v, dmg, src) { return b.dareOn && v.dareT >= b.now && src.team !== v.team ? Math.floor(dmg * (1000 - v.dareCut) / 1000) : dmg; }

  // ───────── 제설차 ─────────
  // u 의 둘레 r 칸(몸 가장자리에서)의 적 장판(치울 수 있는 것)과 적의 벽을 치운다. all 이면 덫, 낚싯줄 울타리, 째깍 눈덩이도. 치운 것이 있으면 사건을 낸다
  function clearAround(b, u, r, all) {
    const n = { zones: 0, walls: 0, pits: 0, fences: 0, balls: 0 }, reach = u.r + r;
    for (const z of b.patches.slice()) if (z.team !== u.team && ST.zoneKinds[z.kind].clear && len(z.x - u.x, z.y - u.y) <= z.r + reach && b.removeZone(z, 'clear')) n.zones++;
    for (const w of b.walls.slice()) {
      if (w.team === u.team || boxDist(w, u.x, u.y) > reach) continue;
      if (w.doll) b.damageWall(w, 1, u.id); else b.dropWall(w);   // 가짜 눈사람은 한 대 쳐서 드러낸다
      n.walls++;
    }
    if (all) {
      for (const o of b.pits.slice()) if (o.team !== u.team && len(o.x - u.x, o.y - u.y) <= reach) { b.closePit(o); n.pits++; }
      for (const o of b.balls.slice()) if (o.team !== u.team && len(o.x - u.x, o.y - u.y) <= reach) { b.balls.splice(b.balls.indexOf(o), 1); b.ev({ k: 'defuse', id: o.id, by: u.id }); n.balls++; }
      for (const o of b.fences.slice()) {
        if (o.team === u.team) continue;
        const dx = o.x1 - o.x0, dy = o.y1 - o.y0, k = Math.max(0, Math.min(1, ((u.x - o.x0) * dx + (u.y - o.y0) * dy) / (dx * dx + dy * dy)));
        if (len(o.x0 + dx * k - u.x, o.y0 + dy * k - u.y) <= reach) { b.dropFence(o, 'cut'); n.fences++; }
      }
    }
    if (n.zones || n.walls || n.pits || n.fences || n.balls) b.ev(Object.assign({ k: 'plow', what: 'clear', id: u.id, x: u.x, y: u.y }, n));
  }
  // 벽(b.walls 의 네모)과 한 점의 거리. 엔진의 boxDist 와 같다(엔진이 밖으로 내지 않아 같은 식을 둔다)
  function boxDist(o, x, y) {
    const dx = x - o.x, dy = y - o.y;
    let a = Math.abs(dx * o.ux + dy * o.uy) - o.hl, c = Math.abs(dy * o.ux - dx * o.uy) - o.ht;
    if (a < 0) a = 0;
    if (c < 0) c = 0;
    return Math.sqrt(a * a + c * c);
  }
  // 밀고 나가는 한 스텝: 앞과 옆에 닿은 적을 옆으로 밀치고(한 번씩), 둘레를 치우고, 길을 남긴다
  function doze(b, u, f) {
    const p = f.p, ids = [], T = u.def.trail;
    for (const e of b.live) {
      if (e.team === u.team || e.air || f.hits.indexOf(e.id) >= 0 || edge(u, e) > p.reach) continue;
      const x = e.x - u.x, y = e.y - u.y;
      if (x * f.dx + y * f.dy < 0) continue;   // 뒤에 있는 적
      f.hits.push(e.id);
      const side = f.dx * y - f.dy * x >= 0 ? 1 : -1;
      b.addDamage(e, b.harm(u, e, p.damage, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', p.damage);
      b.addEffects(e, { knock: p.knock, stun: p.stun }, -f.dy * side, f.dx * side, u);
      ids.push(e.id);
    }
    if (ids.length) { u.struck = b.now; b.ev({ k: 'plow', what: 'hit', id: u.id, ids: ids }); }
    clearAround(b, u, p.reach, true);
    if (T && f.n++ % 6 === 0) b.addZone(T.zone, u.owner, u.x, u.y, { r: T.radius, dur: T.dur, by: u.id });
  }
  // 걸이 tick 은 움직임 앞이다: 앞의 벽을 먼저 치워야 미끄러짐이 벽에 안 막힌다. 미끄러짐이 끝났으면 마지막 자리에서 한 번 더 하고 끝낸다
  function onTick(b) {
    if (!b.dozers || !b.dozers.length) return;
    const keep = [];
    for (const f of b.dozers) {
      const u = b.units[f.id];
      if (!u.alive) continue;
      doze(b, u, f);
      if (u.forced && u.forced.name === 'bulldoze') keep.push(f);
    }
    b.dozers = keep;
  }

  function onUnit(b, u) { u.dareT = NEVER; u.dareCut = 0; u.daredT = NEVER; u.daredBy = -1; }
  function onHash(b, add) {
    if (b.dareOn) for (const u of b.units) { add(u.dareT); add(u.dareCut); add(u.daredT); add(u.daredBy); }
    if (b.dozers) { add(b.dozers.length); for (const f of b.dozers) { add(f.id); add(f.n); add(f.hits.length); } }
  }
  function onObserve(b, u, o) {
    if (u.dareT >= b.now) o.dare = u.dareT - b.now;   // 외치고 덜 맞는 중(남은 스텝)
    if (u.daredT >= b.now) { o.dared = u.daredT - b.now; o.daredBy = u.daredBy; }   // 붙잡힌 중
    if (u.pal) o.pal = true;   // 곁에 짝이 있다
  }

  const SKILLS = {
    // 다 덤벼!: 둘레의 적이 이 병사만 치게 한다
    dare: {
      fire(b, u, job, p) {
        const ids = [];
        for (const e of b.live) {
          if (e.team === u.team || e.guide || e.air || edge(u, e) > p.radius) continue;
          e.daredT = b.now + p.dur; e.daredBy = u.id; ids.push(e.id);
        }
        u.dareT = b.now + p.dur; u.dareCut = p.cut; b.dareOn = true;
        b.shareSkill(u, 'dare', p.share);
        b.expose(u);
        b.ev({ k: 'dare', id: u.id, team: u.team, x: u.x, y: u.y, r: p.radius + u.r, dur: p.dur, ids: ids });
      }
    },
    // 한꺼번에 던지기: 저마다 제 표적에 큰 눈덩이 하나
    volley: {
      aim(b, u, p) { return b.aimTarget(u, p.range); },
      fire(b, u, job, p) {
        const t = b.foeOf(job.target);
        if (!t.alive) return 'refund';
        b.face(u, t.x, t.y);
        b.shots.push({ id: b.nextShot++, kind: 'volley', homing: true, x: u.x, y: u.y, dx: u.fx, dy: u.fy, speed: p.projSpeed, left: 99, width: 0, target: t.id,
          owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0, hit: { stun: p.stun }, splash: null, wallMult: 1, lean: b.leanWalls(u) });
        b.expose(u);
        b.ev({ k: 'shot', id: u.id, to: t.id });
      }
    },
    // 코코아 한 잔: 지점에 장판. 한 사람이 쓰면 다른 수레는 share 스텝 동안 못 쓴다
    cocoaCup: {
      fire(b, u, job, p) {
        b.addZone(p.zone, u.owner, job.x, job.y, { r: p.radius, dur: p.dur, by: u.id });
        b.shareSkill(u, 'cocoaCup', p.share);
        b.expose(u);
      }
    },
    // 왕구슬: 큰 눈뭉치와 같은 큰 곡사
    kingMarble: {
      warn: true,
      fire(b, u, job, p) {
        b.shells.push({ id: b.nextShot++, kind: 'kingMarble', x: job.x, y: job.y, sx: u.x, sy: u.y, t: p.flight, dur: p.flight, rIn: p.rIn, rOut: p.rOut,
          owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0,
          hit: { knock: p.knock, stun: p.stun }, lock: SB.LOCK.bigBall, fn: p.friendlyNum, fd: p.friendlyDen, wallMult: 1 });
        b.expose(u);
        b.ev({ k: 'lob', id: u.id, x: job.x, y: job.y });
      }
    },
    // 형제 돌진: 고른 쪽으로 밀고 나간다. 닿은 적을 미는 일은 엔진의 방패 밀기 길(plowHit)이 한다
    broDash: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        u.rp = ''; u.target = -1; u.plow = false;   // 하던 들이받기는 접는다(u.plow 는 엔진의 뚫고 지나가는 중 표시)
        b.dash(u, u.fx, u.fy, p, 'broDash', false);
        b.expose(u);
      }
    },
    // 밀고 나가기: 몸으로는 안 부딪치는 미끄러짐(free)이고, 밀치고 치우는 일은 doze 가 한다
    bulldoze: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        const dx = u.fx, dy = u.fy;
        b.dash(u, dx, dy, p, 'bulldoze', true);
        (b.dozers || (b.dozers = [])).push({ id: u.id, dx: dx, dy: dy, p: p, hits: [], n: 0 });
        b.expose(u);
        clearAround(b, u, p.reach, true);
        b.ev({ k: 'plow', what: 'push', id: u.id, x: u.x, y: u.y, dx: dx, dy: dy, dist: p.dist });
      }
    }
  };

  SB.extend({ skills: SKILLS, hooks: { unit: onUnit, tick: onTick, hit: onHit, hash: onHash, observe: onObserve, prey: prey } });

  // 장판 종류 둘(코코아, 눈 치운 길). 자료는 core/units-human.js 에 있다
  ST.addZoneKinds(SU.TRIBE_ZONES.human);

  const api = { skills: SKILLS, zones: SU.TRIBE_ZONES.human };
  if (isNode) module.exports = api;
  if (root) root.SnowHuman = api;
})(typeof window !== 'undefined' ? window : null);
