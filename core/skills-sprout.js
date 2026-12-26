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
    if (!b.leaps) return;
    add(b.leaps.length);
    for (const f of b.leaps) add(f.id);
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
