// Jury Snow! 새싹 진영 스킬 코드: 첫 여섯 병종의 스킬 여섯과 장판 종류 셋(봄비, 꽃밭, 나무 그늘).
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
  function onHash(b, add) {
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
    hooks: { tick: onTick, hash: onHash }
  });

  // 장판 종류 셋(봄비, 꽃밭, 나무 그늘). 자료는 core/units-sprout.js 에 있다
  ST.addZoneKinds(SU.TRIBE_ZONES.sprout);

  const api = { zones: SU.TRIBE_ZONES.sprout };
  if (isNode) module.exports = api;
  if (root) root.SnowSprout = api;
})(typeof window !== 'undefined' ? window : null);
