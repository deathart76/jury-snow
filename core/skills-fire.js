// Jury Snow! 불꽃 진영의 스킬 여섯과 장판 종류 셋(docs/rts/roster-fire.md). 수치는 core/units-fire.js 의 자료에 있다
// - 브라우저: <script src="core/tribes.js"> 다음에 이 파일. node: require('./skills-fire.js')
// - 스킬은 눈사람 스킬의 틀을 따른다(rush=shovelSlide, matchbox=bounce, bonfire=sprinkle, bigLantern=bigBall, foxLap=lap, wrestle=hindKick). 엔진 안쪽의 SKILLS 는 밖에서 못 부르므로 같은 일을 이 파일에서 다시 적었다
// - 저절로 쓰기는 엔진의 autoWhen 조건(near, flock)과 함수 없는 자동(함박눈 길)을 그대로 쓴다
// - 정수 사칙연산과 제곱근만 쓴다(삼각함수, Math.random, Date 금지)
(function (root) {
  'use strict';

  const SB = (typeof module !== 'undefined' && module.exports) ? require('./battle.js') : root.SnowBattle;
  const ST = (typeof module !== 'undefined' && module.exports) ? require('./tribes.js') : root.SnowTribes;
  const len = SB.util.len, edge = SB.util.edge, SPS = SB.util.SPS;
  const EPS = 1e-6;
  const LOCK = SB.LOCK;

  // ───────── 장판 종류(자료. every 스텝마다 원 안에 적용) ─────────
  // 셋 다 적에게 불씨를 붙이고(붙인 유닛은 없음), 겹치는 적 장판 가운데 타는 것(burn)을 태우며, 삽·넉가래·제설차가 치운다(clear).
  // burnWalls: 적의 타는 벽(새싹의 죽순 벽)을 이만큼씩 태운다(내부 정수, 벽 체력의 10배 단위). 눈벽은 못 녹인다
  ST.addZoneKinds({
    // 모닥불(장작지기): 안의 아군은 불길이 오르고 조금 낫는다. 적은 두 번에 한 번 불씨 한 겹
    bonfire: { every: 15, cap: 1, capPer: 'unit', burn: false, clear: true, burnsZones: true, burnWalls: 70, allies: { flame: 4000, healPermille: 5 }, foes: { ember: 1, emberEvery: 2 } },
    // 불밭(풍등지기): 적에게 불씨 한 겹
    firebed: { every: 20, cap: 3, capPer: 'unit', burn: false, clear: true, burnsZones: true, burnWalls: 100, foes: { ember: 1 } },
    // 불 자국(불여우 기수): 적에게 불씨 한 겹
    trail: { every: 15, cap: 7, capPer: 'unit', burn: false, clear: true, burnsZones: true, burnWalls: 50, foes: { ember: 1 } },
    // 재 구름(연탄 병정): 안의 아군은 멀리서 곧게 날아온 것을 600‰ 만 맞는다. 불을 붙이지 않고 다른 장판을 태우지도 않는다. 삽이 치운다. 병사 하나에 하나
    ash: { every: 10, cap: 1, burn: false, clear: true, wash: true, allies: { cover: 15, coverPermille: 450 } },   // wash: 새싹의 봄비에 씻겨 사라진다
    // 바람길(부채꾼): 안의 아군은 1.3배로 빨라지고 불길이 오른다. 안의 적에게 붙은 불씨는 1초마다 곁의 한 명에게 번진다. 병사 하나에 넷(한 줄)
    wind: { every: 10, cap: 4, capPer: 'unit', burn: false, clear: false, allies: { haste: 15, hastePermille: 1300, flame: 1500 }, foes: { fan: 1, fanEvery: 3 } }
  });

  // 가장 가까운 보이는 적 하나(몸 가장자리에서 r 칸 안, 길잡이 제외, 같으면 번호가 작은 쪽)
  function nearestFoe(b, u, r) {
    let best = null, bd = r;
    for (const e of b.bodies) {
      if (e.team === u.team || e.guide || !b.visible(u.team, e)) continue;
      const d = edge(u, e);
      if (d < bd || (d === bd && !best)) { bd = d; best = e; }
    }
    return best;
  }

  const SKILLS = {
    // 와락: 삽 타고 미끄러지기와 같다. 처음 닿는 적 앞에서 멈추며 한 번 치고, 불씨는 아래 effects 걸이가 붙인다
    rush: {
      fire(b, u, job, p) {
        let dx = u.fx, dy = u.fy;
        const t = b.facing(u);
        if (t && t.alive) { const d = len(t.x - u.x, t.y - u.y); if (d > EPS) { dx = (t.x - u.x) / d; dy = (t.y - u.y) / d; } }
        const steps = Math.ceil(p.dist / p.speed * SPS);
        u.forced = { kind: 'slide', dx: dx * p.dist / steps, dy: dy * p.dist / steps, left: steps, p: p, bump: 0 };
        u.vx = u.vy = 0;
      }
    },
    // 불똥 달리기(손): 고른 쪽 한 줄의 적에게 불씨를 붙이고, 그 줄을 따라 튀어 넘어가 끝에 선다(뛰어넘기와 같은 길이라 몸과 눈벽에 막히지 않는다)
    sparkDash: {
      warn: true,
      fire(b, u, job, p) {
        b.strikeLine(u, job.x, job.y, p, 'sparkDash', { ember: p.ember });
        b.dash(u, u.fx, u.fy, p, 'jump', true);
        u.forced.over = true; u.air = true;   // 강제 이동이 끝나면 엔진이 air 를 내린다
      }
    },
    // 불 긋기(손): 고른 쪽으로 불 자국 장판을 한 줄 깐다. 직접 피해는 없고, 밟은 적에게 불씨가 붙는다
    fireLine: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        for (let i = 1; i <= p.count; i++) { const at = b.clampSpot(u.x + u.fx * p.gap * i, u.y + u.fy * p.gap * i, p.radius); b.addZone(p.zone, u.owner, at.x, at.y, { r: p.radius, dur: p.dur, by: u.id }); }
        b.expose(u);
        b.ev({ k: 'line', kind: 'fireLine', id: u.id, team: u.team, x: u.x, y: u.y, dx: u.fx, dy: u.fy, r: p.gap * p.count + p.radius, w: p.radius, ids: [] });   // w 는 반너비
      }
    },
    // 재 두르기: 쓴 병사를 따라다니는 재 구름 장판(쓴 병사가 쓰러지면 구름도 걷힌다)
    ashCloud: {
      fire(b, u, job, p) {
        b.addZone(p.zone, u.owner, u.x, u.y, { r: p.radius, dur: p.dur, by: u.id, follow: u.id });
        // 한 사람의 재 구름은 하나다(장판의 cap). 한 명이 쓰면 전장에 있는 같은 사람의 다른 병사도 share 스텝 동안 못 쓴다: 여럿을 사도 구름이 늘 떠 있지는 않다
        b.shareSkill(u, 'ashCloud', p.share);
        b.expose(u);
      }
    },
    // 부채질(손): 고른 쪽으로 바람길 장판을 한 줄 깔고, 그 줄 위의 적을 부는 쪽으로 밀치며(짧은 멈칫) 붙은 불씨를 바로 한 번 번지게 한다. 사건 line 의 ids 는 바람을 맞은 적
    fanWind: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        const ids = [], reach = p.gap * p.count + p.radius;
        for (let i = 1; i <= p.count; i++) { const at = b.clampSpot(u.x + u.fx * p.gap * i, u.y + u.fy * p.gap * i, p.radius); b.addZone(p.zone, u.owner, at.x, at.y, { r: p.radius, dur: p.dur, by: u.id }); }
        for (const e of b.live) {
          if (e.team === u.team || e.air) continue;
          const x = e.x - u.x, y = e.y - u.y, along = x * u.fx + y * u.fy, off = x * u.fy - y * u.fx;
          if (along < 0 || along > reach + e.r || Math.abs(off) > p.radius + e.r) continue;
          if (p.knock > 0) b.addEffects(e, { knock: p.knock, stun: p.stun }, u.fx, u.fy, u);   // 바람에 밀린다(부는 쪽으로). 엔진의 밀침은 멈칫이 함께 들어가야 듣는다
          if (e.ember > 0) b.fanEmber(e, p.spread);
          ids.push(e.id);
        }
        b.expose(u);
        b.ev({ k: 'line', kind: 'fanWind', id: u.id, team: u.team, x: u.x, y: u.y, dx: u.fx, dy: u.fy, r: reach, w: p.radius, ids: ids });   // w 는 반너비
      }
    },
    // 방망이 내려치기(손): 고른 쪽으로 땅을 울려 한 줄의 적을 멈춰 세우고 불씨를 붙인다
    quake: {
      warn: true,
      fire(b, u, job, p) { b.strikeLine(u, job.x, job.y, p, 'quake', { knock: p.knock, stun: p.stun, ember: p.ember }); }
    },
    // 성냥갑 던지기: 튕기는 눈덩이와 같다. 맞은 적과 옆의 hops 명에게 불씨 p.ember 겹(튄 눈덩이도 같은 뒷일을 가진다)
    matchbox: {
      aim(b, u, p) { return b.aimTarget(u, p.range); },
      fire(b, u, job, p) {
        const t = b.foeOf(job.target);
        if (!t.alive) return 'refund';
        b.face(u, t.x, t.y);
        b.shots.push({ id: b.nextShot++, kind: 'bounce', homing: true, x: u.x, y: u.y, dx: u.fx, dy: u.fy, speed: p.projSpeed, left: 99, width: 0, target: t.id, hop: p,
          owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0, hit: { ember: p.ember }, splash: null, wallMult: 1, lean: b.leanWalls(u) });
        b.expose(u);
      }
    },
    // 모닥불: 지점에 장판. 한 병사에 하나까지(장판 종류의 cap, capPer)
    bonfire: {
      fire(b, u, job, p) {
        b.addZone(p.zone, u.owner, job.x, job.y, { r: p.radius, dur: p.dur, by: u.id });
        b.expose(u);
      }
    },
    // 큰 풍등: 큰 눈뭉치와 같은 큰 곡사. 떨어진 자리에 p.leave 의 불밭이 남는다(불씨는 불밭이 붙인다)
    bigLantern: {
      warn: true,
      canStart(b, u, job, p) { return len(job.x - u.x, job.y - u.y) >= p.minRange; },
      fire(b, u, job, p) {
        b.shells.push({ id: b.nextShot++, kind: 'bigLantern', x: job.x, y: job.y, sx: u.x, sy: u.y, t: p.flight, dur: p.flight, rIn: p.rIn, rOut: p.rOut,
          owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0,
          hit: null, lock: LOCK.bigBall, fn: p.friendlyNum, fd: p.friendlyDen, wallMult: 1, leave: p.leave });
        b.expose(u);
        b.ev({ k: 'lob', id: u.id, x: job.x, y: job.y });
      }
    },
    // 한 바퀴: 썰매개 기수의 것과 같다. 잠깐 가속
    foxLap: { fire(b, u, job, p) { u.spurT = p.dur; u.spurMult = p.accelMult; } },
    // 씨름: 가장 가까운 적 하나를 잡아 제 캠프 쪽으로 던진다. 뒷발차기와 달리 대상과 자리를 모두 스킬이 정한다
    wrestle: {
      aim(b, u, p) { const t = nearestFoe(b, u, p.range); return t ? t.id : -1; },
      fire(b, u, job, p) {
        let t = job.target >= 0 ? b.units[job.target] : null;
        if (!t || !t.alive || t.team === u.team) t = nearestFoe(b, u, p.range + b.R.attack.meleeSlack);
        if (!t) return 'refund';
        b.expose(u);
        if (edge(u, t) > p.range + b.R.attack.meleeSlack) { b.ev({ k: 'whiff', id: u.id }); return 'half'; }
        const camp = b.players[u.owner].camp;
        let dx = camp.x - t.x, dy = camp.y - t.y;
        if (len(dx, dy) < EPS) { dx = t.x - u.x; dy = t.y - u.y; }   // 이미 캠프 위면 잡은 쪽의 반대로
        b.face(u, t.x, t.y);
        b.strike(u, t, p.damage, p.dtype, { stun: p.stun, pull: { dist: t.w > p.heavyWeight ? p.heavyDist : p.dist, steps: p.steps, dx: dx, dy: dy, bump: { base: 0, stun: p.stun, src: u } } }, false, 1, 1);
      }
    }
  };

  // 와락의 불씨: 엔진의 미끄러지기 판정은 뒷일로 slow, stun 만 넘긴다. 그래서 미끄러지는 중인 유닛이 든 p.ember 를 이 걸이가 붙인다(b.from 이 slide 인 동안만)
  function onEffects(b, v, h, by) {
    if (b.from !== 'slide' || !by || by.team === v.team || !by.forced || !by.forced.p || !(by.forced.p.ember > 0)) return;
    b.addEmber(v, by, by.forced.p.ember);
  }

  SB.extend({ skills: SKILLS, hooks: { effects: onEffects } });

  const api = { skills: SKILLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SnowFireSkills = api;
})(typeof window !== 'undefined' ? window : null);
