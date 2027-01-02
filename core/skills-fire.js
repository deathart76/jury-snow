// Jury Snow! 불꽃 진영의 스킬과 장판 종류, 넷째 묶음의 장치(달아오름, 뜨거운 고구마, 여덟 발, 봉화)(docs/rts/roster-fire.md). 수치는 core/units-fire.js 의 자료에 있다
// - 화면용 사건(판정과 hash 에는 닿지 않는다): { k: 'heat', what: 'up'|'end', id, n }, { k: 'potato', from, to, n }, { k: 'swing', kind, id, team, x, y, dx, dy, r, ids }, { k: 'beacon', what: 'on'|'end', team, x, y, r }(on 에는 id, dur). 관찰: heat, heatT, potato, lit, volley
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
    // 큰 불꽃(손): 고른 쪽으로 길게 꿰뚫는다. 줄 위의 모두에게 피해와 불씨, 짧은 멈칫. 적의 눈벽에 닿으면 거기서 터져 그 뒤로는 안 가고 벽이 깎인다(탄이 지나가는 죽순 벽은 지나간다). 쏜 뒤 반동으로 물러난다
    bigRocket: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        let reach = p.range, wall = null;
        for (let a = 0.5; a <= p.range && !wall; a += 0.25) {   // 줄을 따라가며 적의 벽에 닿는 첫 자리(가짜 눈사람은 벽이 아니다)
          const x = u.x + u.fx * a, y = u.y + u.fy * a;
          for (const w of b.walls) if (w.team !== u.team && !w.look && !w.open && ST.boxDist(w, x, y) <= 0.05) { wall = w; reach = a; break; }   // 탄이 지나가는 벽(죽순 벽)은 큰 불꽃도 지나간다
        }
        b.strikeLine(u, job.x, job.y, Object.assign({}, p, { range: reach }), 'bigRocket', { ember: p.ember, stun: p.stun });
        if (wall && p.wall > 0) b.damageWall(wall, p.wall, u.id);
        if (p.recoil > 0) b.dash(u, -u.fx, -u.fy, { dist: p.recoil, speed: p.recoilSpeed }, 'recoil', true);
      }
    },
    // 불 고리(때를 맞춘다): 둘레의 적 모두에게 피해(damage + per × 회전 단)와 불씨, 밀침과 짧은 멈칫. 쓰고 나면 회전이 0 단으로 돌아간다
    fireRing: {
      fire(b, u, job, p) {
        const n = u.whirl, dmg = p.damage + p.per * n, ember = p.ember + (n >= p.emberAt ? 1 : 0), ids = [];
        b.expose(u);
        b.from = 'fireRing';
        for (const e of b.live) {
          if (e.team === u.team || e.air || edge(u, e) > p.radius) continue;
          b.addDamage(e, b.harm(u, e, dmg, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', dmg);
          b.addEffects(e, { knock: p.knock, stun: p.stun, ember: ember }, e.x - u.x, e.y - u.y, u);
          ids.push(e.id);
        }
        b.from = '';
        b.ev({ k: 'ring', kind: 'fireRing', id: u.id, team: u.team, x: u.x, y: u.y, r: p.radius + u.r, n: n, ids: ids });   // n: 터뜨릴 때의 회전 단
        b.dropWhirl(u, 'ring');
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
    },
    // 횃불 휘두르기(손): 고른 쪽 부채꼴(앞 range 칸, 좌우 45도)의 적에게 피해와 불씨. 피해가 'skill' 로 들어가 이것으로 쓰러뜨려도 달아오른다
    torchSwing: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        const ids = [];
        b.expose(u);
        b.from = 'torchSwing';
        for (const e of b.live) {
          if (e.team === u.team || e.air || edge(u, e) > p.range) continue;
          const x = e.x - u.x, y = e.y - u.y, along = x * u.fx + y * u.fy, off = Math.abs(x * u.fy - y * u.fx);
          if (along <= 0 || off > along + e.r) continue;
          b.addDamage(e, b.harm(u, e, p.damage, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', p.damage);
          b.addEffects(e, { ember: p.ember }, u.fx, u.fy, u);
          ids.push(e.id);
        }
        b.from = '';
        b.ev({ k: 'swing', kind: 'torchSwing', id: u.id, team: u.team, x: u.x, y: u.y, dx: u.fx, dy: u.fy, r: p.range + u.r, ids: ids });
      }
    },
    // 왕고구마(손): 고른 자리에 던지는 곡사. 떨어진 뒤의 일(불씨, 고구마 안기기)은 land 걸이가 한다
    bigPotato: {
      warn: true,
      fire(b, u, job, p) {
        b.shells.push({ id: b.nextShot++, kind: 'bigPotato', x: job.x, y: job.y, sx: u.x, sy: u.y, t: p.flight, dur: p.flight, rIn: p.rOut, rOut: p.rOut,
          owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0,
          hit: null, lock: LOCK.bigBall, fn: 0, fd: 1, wallMult: 1, pot: p });
        b.expose(u);
        b.ev({ k: 'lob', id: u.id, x: job.x, y: job.y });
      }
    },
    // 여덟 발: 여기서는 쏘기를 걸어 두기만 한다. 한 발씩 내보내는 일은 tick 걸이가 한다(수레가 쓰러지면 남은 발은 안 나간다)
    barrage: {
      warn: true,
      canStart(b, u, job, p) { return len(job.x - u.x, job.y - u.y) >= p.minRange; },
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        u.volley = p.count; u.volleyWait = 0; u.volleyX = job.x; u.volleyY = job.y; u.volleyP = p; u.volleySeed = (b.now * 1009 + u.id * 9176) | 0;
        u.vx = u.vy = 0;
        b.expose(u);
      }
    },
    // 봉화 올리기(손): 고른 곳을 그 편의 시야로 밝히고(엔진의 b.flares. 숨은 적도 보인다) 봉화를 둔다. 사람마다 하나
    signalFire: {
      fire(b, u, job, p) {
        for (let i = b.beacons.length - 1; i >= 0; i--) if (b.beacons[i].owner === u.owner) endBeacon(b, i);
        const flare = { x: job.x, y: job.y, r: p.radius, team: u.team, until: b.now + p.dur };
        b.flares.push(flare);
        b.beacons.push({ x: job.x, y: job.y, r: p.radius, team: u.team, owner: u.owner, until: flare.until, p: p, flare: flare });
        b.expose(u);
        b.ev({ k: 'beacon', what: 'on', id: u.id, team: u.team, x: job.x, y: job.y, r: p.radius, dur: p.dur });
      }
    }
  };

  // ───────── 달아오름(병종 자료 streak: { max, dur, cooldownPermille, speedPermille }) ─────────
  // 적 병사(길잡이 제외)를 쓰러뜨릴 때마다 한 겹, 남은 시간은 dur 로 다시 찬다. 다 되면 겹이 모두 사라진다.
  // 평타 재사용은 u.atk 를 갈아 치우지 않고, 평타가 방금 나간 스텝에 남은 재사용을 줄인다(쥐불꾼의 회전과 같은 길). 엔진이 u.atk 를 되돌려도 겹이 남는다
  function scaled(v, permille, n) { for (let i = 0; i < n; i++) v = v * permille / 1000; return v; }
  function coolDown(b, u) {
    if (u.heat > 0) { u.heat = 0; u.heatT = 0; b.ev({ k: 'heat', what: 'end', id: u.id, n: 0 }); }
  }
  function tickStreak(b) {
    for (const u of b.live) {
      const S = u.def.streak;
      if (!S) continue;
      if (u.stun <= 0 && !u.forced && u.heat > 0 && u.cd > u.heatCd) u.cd = Math.max(1, Math.floor(scaled(u.cd + 1, S.cooldownPermille, u.heat)) - 1);   // 평타가 나간 뒤 한 스텝이 지났으므로 온 값(cd + 1)을 줄인다
      u.heatCd = u.cd;
      if (u.heat > 0 && --u.heatT <= 0) coolDown(b, u);
    }
  }

  // ───────── 뜨거운 고구마(평타의 뒷일 pass: { n, r, steps, permille, body }) ─────────
  // b.potatoes: { at 지금 든 병사, t 넘기기까지 남은 스텝, n 더 넘어갈 수 있는 횟수, by 던진 병사, had 이 고구마를 들었던 병사들, p }
  const holding = (b, u) => b.potatoes.find((q) => q.at === u.id);
  // 식는 몸(body): 그 진영의 병사가 들면 남은 횟수가 거기까지로 줄어든다
  const passesOn = (P, u, n) => (P.body && P.body[u.tribe] !== undefined ? Math.min(n, P.body[u.tribe]) : n);
  function givePotato(b, v, by, P) {
    if (!v.alive || v.guide || holding(b, v)) return false;
    b.potatoes.push({ at: v.id, t: P.steps, n: passesOn(P, v, P.n), by: by.id, had: [v.id], p: P });
    return true;
  }
  function tickPotatoes(b) {
    for (let i = 0; i < b.potatoes.length; i++) {
      const q = b.potatoes[i], u = b.units[q.at];
      const gone = !u.alive || u.under > 0;   // 쓰러졌거나 흙에 묻히면(두더지) 고구마는 식어 사라진다
      if (!gone && --q.t > 0) continue;
      let to = null, best = q.p.r;
      if (!gone && q.n > 0) {
        for (const o of b.bodies) {   // 같은 편 가운데 이 고구마를 든 적이 없고 지금 빈손인 가장 가까운 하나(같으면 번호가 작은 쪽)
          if (o === u || !o.alive || o.air || o.team !== u.team || q.had.indexOf(o.id) >= 0 || holding(b, o)) continue;
          const d = len(o.x - u.x, o.y - u.y);
          if (d <= best && (!to || d < best)) { to = o; best = d; }
        }
      }
      if (to) {
        const src = b.units[q.by], base = src.def.attack.damage;
        b.addDamage(to, b.harm(src, to, base * q.p.permille / 1000, src.def.attack.dtype, b.dmgBuff(src), false, 1, 1), src, 'atk', base);
        b.addEmber(to, src, 1);
        q.at = to.id; q.had.push(to.id); q.t = q.p.steps; q.n = passesOn(q.p, to, q.n - 1);
        b.ev({ k: 'potato', from: u.id, to: to.id, n: q.had.length - 1 });
        if (q.n > 0) continue;
      }
      b.potatoes.splice(i--, 1);
    }
  }

  // ───────── 여덟 발 ─────────
  // 흩어지는 자리는 쓴 때와 쓴 병사로 정한 난수(같은 판은 같은 자리). 원 안에 고르게: 네모에서 뽑아 원 밖이면 버린다
  function scatterSpot(seed, i, r) {
    const rand = SB.util.mulberry32((seed + i * 7919) | 0);
    for (;;) {
      const x = rand() * 2 - 1, y = rand() * 2 - 1;
      if (x * x + y * y <= 1) return [x * r, y * r];
    }
  }
  function tickVolley(b) {
    for (const u of b.live) {
      if (!(u.volley > 0)) continue;
      const p = u.volleyP, left = (u.volley - 1) * p.every;
      if (u.cd < left) u.cd = left;   // 다 쏠 때까지 평타도 안 나간다
      if (u.volleyWait > 0) { u.volleyWait--; continue; }
      const d = scatterSpot(u.volleySeed, p.count - u.volley, p.spread), x = u.volleyX + d[0], y = u.volleyY + d[1];
      b.shells.push({ id: b.nextShot++, kind: 'fireworks', x: x, y: y, sx: u.x, sy: u.y, t: p.flight, dur: p.flight, rIn: p.rIn, rOut: p.rOut,
        owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0,
        hit: { ember: p.ember }, lock: LOCK.scatter, fn: p.friendlyNum, fd: p.friendlyDen, wallMult: 1 });
      b.expose(u);
      b.ev({ k: 'lob', id: u.id, x: x, y: y });
      u.volley--; u.volleyWait = p.every - 1;
    }
  }

  // ───────── 봉화 ─────────
  function endBeacon(b, i) {
    const q = b.beacons[i], j = b.flares.indexOf(q.flare);
    if (j >= 0) b.flares.splice(j, 1);
    b.beacons.splice(i, 1);
    b.ev({ k: 'beacon', what: 'end', team: q.team, x: q.x, y: q.y, r: q.r });
  }
  function tickBeacons(b) {
    for (let i = b.beacons.length - 1; i >= 0; i--) {
      const q = b.beacons[i];
      if (b.now >= q.until) { endBeacon(b, i); continue; }
      for (const u of b.bodies) {
        if (!u.alive || u.team === q.team || len(u.x - q.x, u.y - q.y) - u.r > q.r) continue;
        u.litT = b.now + q.p.linger; u.litTeam = q.team; u.litBoom = q.p.boomPermille; u.litHit = q.p.hitPermille;
      }
    }
  }

  // ───────── 걸이(넷째 묶음). 그 병종이 없는 판에서는 아무 일도 하지 않는다 ─────────
  function onUnit(b, u, player, def) {
    u.heat = 0; u.heatT = 0; u.heatCd = 0; u.volley = 0; u.volleyWait = 0; u.volleyX = 0; u.volleyY = 0; u.volleyP = null; u.volleySeed = 0;
    u.litT = -1; u.litTeam = -1; u.litBoom = 1000; u.litHit = 1000;
    if (def.streak) b.streakOn = true;
    if (def.attack && def.attack.onHit && def.attack.onHit.pass) { b.potatoOn = true; if (!b.potatoes) b.potatoes = []; }
    if ((def.skills || []).some((k) => k.id === 'barrage')) b.volleyOn = true;
    if ((def.skills || []).some((k) => k.id === 'signalFire')) { b.beaconOn = true; if (!b.beacons) b.beacons = []; }
  }
  function onTick(b) {
    if (b.streakOn) tickStreak(b);
    if (b.potatoOn) tickPotatoes(b);
    if (b.volleyOn) tickVolley(b);
    if (b.beaconOn) tickBeacons(b);
  }
  // 드러난 적: 봉화를 올린 편의 불꽃 병사가 낸 폭발과 던져 맞힌 것이 더 아프다(불씨의 지속 피해와 붙어서 때린 것은 그대로)
  function onHit(b, v, dmg, src, how) {
    if (!b.beaconOn || v.litT < b.now || src.team !== v.litTeam || src.tribe !== 'fire') return dmg;
    if (how === 'boom') return Math.floor(dmg * v.litBoom / 1000);
    if (how === 'atk' && !!src.atk && src.atk.kind === 'direct') return Math.floor(dmg * v.litHit / 1000);
    return dmg;
  }
  function onSpeed(b, u, v) {
    if (u.volley > 0) return 0;
    return u.heat > 0 ? scaled(v, u.def.streak.speedPermille, u.heat) : v;
  }
  function onFall(b, u, by) {
    if (b.streakOn) coolDown(b, u);
    u.volley = 0;
    const S = by && by.def.streak;
    if (!S || !by.alive || by.team === u.team || u.guide) return;
    by.heat = Math.min(S.max, by.heat + 1); by.heatT = S.dur;
    b.ev({ k: 'heat', what: 'up', id: by.id, n: by.heat });
  }
  // 폭발이 끝난 뒤: 왕고구마는 원 안의 적에게 불씨를 붙이고 split 명에게 고구마를 안긴다. 뒷일에 ember 가 있는 불꽃의 곡사(불꽃놀이 수레)는 원 안의 적에게 불씨를 붙인다
  function onLand(b, s) {
    const P = s.pot, ember = P ? P.ember : (s.hit && s.hit.ember) || 0;
    if (!P && !(ember > 0 && (s.kind === 'shell' || s.kind === 'fireworks'))) return;
    const src = b.units[s.src], hits = [];
    for (const v of b.live) {
      if (v.team === s.team || v.air || v.guide) continue;
      const d = len(v.x - s.x, v.y - s.y) - v.r;
      if (d <= s.rOut) hits.push({ v: v, d: d });
    }
    hits.sort((a, c) => a.d - c.d || a.v.id - c.v.id);
    let n = 0;
    for (const q of hits) {
      b.addEmber(q.v, src, ember);
      if (P && n < P.split && givePotato(b, q.v, src, P.pass)) n++;
    }
  }
  function onHash(b, add) {
    if (b.streakOn) for (const u of b.units) { add(u.heat); add(u.heatT); add(u.heatCd); }
    if (b.potatoOn) for (const q of b.potatoes) { add(q.at); add(q.t); add(q.n); add(q.by); add(q.had.length); }
    if (b.volleyOn) for (const u of b.units) { add(u.volley); add(u.volleyWait); add(u.volleyX); add(u.volleyY); add(u.volleySeed); }
    if (b.beaconOn) { for (const q of b.beacons) { add(q.x); add(q.y); add(q.team); add(q.until); } for (const u of b.units) { add(u.litT); add(u.litTeam); } }
  }
  function onObserve(b, u, o) {
    if (u.def.streak) { o.heat = u.heat; o.heatT = u.heat > 0 ? u.heatT : 0; }
    if (b.potatoOn) { const q = holding(b, u); if (q) o.potato = q.t; }
    if (b.beaconOn && u.litT >= b.now) o.lit = u.litT - b.now;
    if (u.volley > 0) o.volley = u.volley;
  }

  // 와락의 불씨: 엔진의 미끄러지기 판정은 뒷일로 slow, stun 만 넘긴다. 그래서 미끄러지는 중인 유닛이 든 p.ember 를 이 걸이가 붙인다(b.from 이 slide 인 동안만)
  function onEffects(b, v, h, by) {
    if (h.pass && b.potatoOn && by && by.team !== v.team) givePotato(b, v, by, h.pass);   // 뜨거운 고구마(군고구마 장수의 평타)
    if (b.from !== 'slide' || !by || by.team === v.team || !by.forced || !by.forced.p || !(by.forced.p.ember > 0)) return;
    b.addEmber(v, by, by.forced.p.ember);
  }

  SB.extend({ skills: SKILLS, hooks: { unit: onUnit, tick: onTick, hit: onHit, speed: onSpeed, fall: onFall, hash: onHash, observe: onObserve, effects: onEffects, land: onLand } });

  // ───────── 다섯째 묶음(도깨비불, 불나방 떼, 숯검댕이, 불여우 영웅). 그 병종이 없는 판에서는 아무 일도 하지 않는다 ─────────
  // 화면용 사건: { k: 'lure', id, team, x, y, r, dur, ids }, { k: 'mothfire', id, x, y, r }(닿기 전에 쓰러짐), { k: 'soot', id, team, x, y, r, ids }(재 뿌리기가 떨어짐), { k: 'blaze', what: 'on'|'cool'|'end', id, dur }
  // 새 유닛 필드: lureT·lureBy(홀려 쫓는 중), sootT(재가 묻은 것이 끝나는 스텝), blazeT·coolT·blazeP(불타오르기)
  ST.addZoneKinds({
    // 불나방이 떨어진 자리의 작은 불밭
    mothfire: { kno: 130, every: 15, cap: 1, capPer: 'unit', burn: false, clear: true, burnsZones: true, burnWalls: 30, foes: { ember: 1 } }
  });
  // 홀릴 수 있는 적: radius 안의 다른 편. 길잡이, 공중, 들이받는 병종(ram. 붙잡은 적을 보지 않는다)은 빼고 센다
  const lurable = (b, u, p) => b.live.filter((e) => e.team !== u.team && !e.guide && !e.air && e.atk.kind !== 'ram' && edge(u, e) <= p.radius);
  const LURE_RETRY = 30;   // 저절로 쓰려던 홀리기에 홀릴 적이 없을 때 다시 보기까지(스텝)
  const SKILLS5 = {
    // 날아들기(불나방 떼): 하는 일은 와락과 같고 id 만 다르다
    mothDash: SKILLS.rush,
    // 홀리기: 둘레의 적이 dur 스텝 동안 이 도깨비불을 친다. 치게 하려면 보여야 하므로 그동안 드러난다
    lure: {
      fit(b, u, p) { return lurable(b, u, p).length > 0; },   // 손으로 누를 때. 없으면 엔진이 까닭(empty)을 알리고 재사용을 안 쓴다
      fire(b, u, job, p) {
        const found = lurable(b, u, p), ids = [];
        if (!found.length) {   // 선딜 사이에 나갔거나, 저절로 쓰기가 홀릴 수 없는 것만 보고 골랐다
          if (job.hand) return 'refund';
          u.cds[u.castI] = LURE_RETRY;   // 저절로 쓰기는 fit 을 안 본다. 0 으로 돌려주면 선딜만 되풀이하므로 잠깐 쉰다
          return;
        }
        for (const e of found) { e.lureT = b.now + p.dur; e.lureBy = u.id; e.target = -1; ids.push(e.id); }
        b.lureOn = true;
        // share 는 재사용만 올린다. 같은 사람의 다른 도깨비불이 벌써 잡아 둔 홀리기(선딜 포함)는 여기서 거둔다
        for (const o of b.live) {
          if (o === u || o.owner !== u.owner || !o.job || o.skills[o.castI].id !== 'lure') continue;
          const hand = o.job.hand;   // 선딜을 거두면 o.job 이 비워지므로 먼저 적어 둔다
          if (o.act === 'windup' && o.actKind === 'skill') b.dropWindup(o, 'refund');
          if (hand) b.ev({ k: 'no', player: o.owner, skill: 'lure', why: 'cool' });   // 손으로 누른 것을 거둘 때는 까닭을 알린다(곧 share 로 재사용이 걸린다)
          o.job = null;
        }
        b.shareSkill(u, 'lure', p.share);
        b.expose(u);
        b.unveil(u, p.dur);
        for (const id of ids) b.tell(u, b.units[id].team, b.now + p.dur);
        b.ev({ k: 'lure', id: u.id, team: u.team, x: u.x, y: u.y, r: p.radius + u.r, dur: p.dur, ids: ids });
      }
    },
    // 재 뿌리기: 곡사로 던진다. 떨어진 뒤의 일은 land5 가 한다
    sootCloud: {
      warn: true,
      fire(b, u, job, p) {
        b.shells.push({ id: b.nextShot++, kind: 'sootCloud', x: job.x, y: job.y, sx: u.x, sy: u.y, t: p.flight, dur: p.flight, rIn: p.rOut, rOut: p.rOut,
          owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0,
          hit: null, lock: LOCK.bigBall, lockSteps: -1, fn: 0, fd: 1, wallMult: 1, soot: p });   // lockSteps -1: 작은 피해가 겹침 잠금을 차지해 같은 편의 큰 곡사를 헛치게 하지 않는다
        b.expose(u);
        b.ev({ k: 'lob', id: u.id, x: job.x, y: job.y });
      }
    },
    // 불꼬리 질주: 불똥 달리기와 같은 길(한 줄을 치고 튀어 넘어간다)에 불 자국을 깐다
    tailDash: {
      warn: true,
      fire(b, u, job, p) {
        b.strikeLine(u, job.x, job.y, p, 'tailDash', { ember: p.ember });
        for (let i = 1; i <= p.zones; i++) { const at = b.clampSpot(u.x + u.fx * p.dist * i / (p.zones + 1), u.y + u.fy * p.dist * i / (p.zones + 1), p.zoneR); b.addZone(p.zone, u.owner, at.x, at.y, { r: p.zoneR, dur: p.zoneDur, by: u.id }); }
        b.dash(u, u.fx, u.fy, p, 'jump', true);
        u.forced.over = true; u.air = true;
      }
    },
    // 여우불: 곡사로 던진다. 떨어진 뒤 불씨를 터뜨리는 일은 land5 의 pop 이 한다
    foxFire: {
      warn: true,
      fire(b, u, job, p) {
        b.shells.push({ id: b.nextShot++, kind: 'foxFire', x: job.x, y: job.y, sx: u.x, sy: u.y, t: p.flight, dur: p.flight, rIn: p.rIn, rOut: p.rOut,
          owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0,
          hit: null, lock: LOCK.leap, fn: 0, fd: 1, wallMult: 1, pop: p.pop, sear: p.sear });
        b.expose(u);
        b.ev({ k: 'lob', id: u.id, x: job.x, y: job.y });
      }
    },
    // 불타오르기
    blaze: {
      fire(b, u, job, p) {
        u.blazeT = b.now + p.dur; u.blazeP = p; u.coolT = NEVER5; b.blazeOn = true;
        if (u.gk === 'flame') u.flame = b.R.tribe.flame.max;
        b.expose(u);
        b.ev({ k: 'blaze', what: 'on', id: u.id, dur: p.dur });
      }
    }
  };

  const NEVER5 = -9999;
  function prey5(b, u) {
    if (!b.lureOn || !(u.lureT >= b.now)) return null;
    const t = b.units[u.lureBy];
    return t.alive ? t : null;
  }
  function unit5(b, u, player, def) {
    u.lureT = NEVER5; u.lureBy = -1; u.sootT = NEVER5; u.blazeT = NEVER5; u.coolT = NEVER5; u.blazeP = null;
    u.parchT = NEVER5; u.parchP = 0; u.parchN = 0;
    if (def.parch) b.parchOn = true;
    if (def.moth) b.mothOn = true;
    if ((def.skills || []).some((k) => k.id === 'lure')) b.lureOn = true;
    if (def.attack && def.attack.onHit && def.attack.onHit.soot) b.sootOn = true;
    if ((def.skills || []).some((k) => k.id === 'blaze')) b.blazeOn = true;
  }
  // 마른 열기: 둘레의 적에게 스텝마다 새로 건다. 벗어나면 바로 풀린다. 줄이는 셈은 엔진의 healed 가 한다
  function parch(b, u, P) {
    for (const v of b.live) {
      if (v.team === u.team || v.guide || v.under > 0 || len(v.x - u.x, v.y - u.y) - v.r > P.radius) continue;
      const own = P.tribeCut ? P.tribeCut[v.tribe] : undefined, cut = own === undefined ? P.cut : own;   // 상성에 따라 다르게. 0 이면 안 듣는다
      if (!(cut > 0)) continue;
      v.parchP = v.parchT > b.now ? Math.max(v.parchP, cut) : cut;   // 이번 스텝에 이미 걸렸으면 센 쪽만. 앞 스텝의 것은 새로 셈한다
      v.parchT = b.now + 1;
    }
  }
  function tick5(b) {
    if (b.parchOn) for (const u of b.live) if (u.def.parch && u.alive) parch(b, u, u.def.parch);
    if (b.sootOn) for (const u of b.live) if (u.sootT >= b.now && u.ember > 0 && b.now % 2 === 0) u.emberT++;   // 재가 묻은 몸의 불씨는 절반 빠르기로 닳는다
    if (!b.blazeOn) return;
    for (const u of b.units) {
      if (!u.blazeP) continue;
      if (!u.alive) { u.blazeT = u.coolT = NEVER5; u.blazeP = null; continue; }
      if (u.blazeT >= b.now) { if (u.gk === 'flame') u.flame = b.R.tribe.flame.max; continue; }
      if (u.coolT === NEVER5) { u.coolT = b.now + u.blazeP.cool; b.ev({ k: 'blaze', what: 'cool', id: u.id, dur: u.blazeP.cool }); }
      if (u.coolT >= b.now) { if (u.gk === 'flame') u.flame = 0; continue; }
      u.coolT = NEVER5; u.blazeT = NEVER5; u.blazeP = null;
      b.ev({ k: 'blaze', what: 'end', id: u.id, dur: 0 });
    }
  }
  function hit5(b, v, dmg, src, how) {
    if (!b.blazeOn || !src.blazeP || src.team === v.team || how === 'ember') return dmg;
    if (src.blazeT >= b.now) return Math.floor(dmg * src.blazeP.dmgPermille / 1000);
    return src.coolT >= b.now ? Math.floor(dmg * src.blazeP.coolDmg / 1000) : dmg;
  }
  // 그 편에게 드러난 적인가(공격해서 드러났거나 봉화 안)
  const shownTo = (b, t, team) => (b.teams > 2 ? t.told[team] > b.now : t.reveal > 0) || (b.beaconOn && t.litT >= b.now && t.litTeam === team);
  function speed5(b, u, v) {
    if (u.blazeP) { if (u.blazeT >= b.now) return v * u.blazeP.speedPermille / 1000; if (u.coolT >= b.now) return v * u.blazeP.coolSpeed / 1000; }
    if (b.mothOn && u.def.moth && u.target >= 0 && shownTo(b, b.units[u.target], u.team)) return v * u.def.moth.litPermille / 1000;
    return v;
  }
  // 불이 붙기 전에 쓰러진 불나방은 작은 불밭을 남긴다(불이 붙은 것은 엔진이 그대로 터뜨린다)
  function fall5(b, u) {
    u.lureT = NEVER5; u.lureBy = -1; u.sootT = NEVER5;   // 쓰러지면 걸려 있던 것이 지워진다(예비대로 다시 와도 남지 않게)
    if (b.lureOn) for (const e of b.units) if (e.lureBy === u.id) { e.lureT = NEVER5; e.lureBy = -1; }   // 홀린 도깨비불이 쓰러지면 홀림도 끝난다
    if (u.blazeP) { u.blazeT = u.coolT = NEVER5; u.blazeP = null; b.ev({ k: 'blaze', what: 'end', id: u.id, dur: 0 }); }
    const M = u.def.moth;
    if (!M || u.fuse !== -1) return;
    b.addZone(M.zone, u.owner, u.x, u.y, { r: M.radius, dur: M.dur, by: u.id });
    b.ev({ k: 'mothfire', id: u.id, x: u.x, y: u.y, r: M.radius });
  }
  // 재가 묻는다(치유를 끊는 것은 뒷일 낱말 chill 을 엔진이 처리한다)
  function smear(b, v, steps) { v.sootT = Math.max(v.sootT, b.now + steps); b.sootOn = true; }
  function effects5(b, v, h, by) { if (h.soot > 0 && by && by.team !== v.team) smear(b, v, h.soot); }
  // 여우불이 떨어졌다: 둘레의 적에게 붙은 불씨를 한꺼번에 터뜨린다. 사건 { k: 'foxFire', id, team, x, y, r, ids 터진 적, ns 저마다 터진 겹, burnt 치유가 막힌 적 }
  function popEmber(b, s) {
    const src = b.units[s.src], ids = [], ns = [], burnt = [];
    b.from = 'foxFire';
    for (const v of b.live) {
      if (v.team === s.team || v.air || v.guide || v.under > 0 || len(v.x - s.x, v.y - s.y) - v.r > s.rOut) continue;
      if (s.sear > 0) { v.pChill = Math.max(v.pChill, s.sear); burnt.push(v.id); }   // 데어서 막히는 것이라 냉기를 막는 것(안티프리즈)으로는 못 피한다
      if (!(v.ember > 0)) continue;
      ids.push(v.id); ns.push(v.ember);
      b.addDamage(v, v.ember * s.pop * 10, src, 'skill');
      b.clearEmber(v);
    }
    b.from = '';
    b.ev({ k: 'foxFire', id: src.id, team: s.team, x: s.x, y: s.y, r: s.rOut, ids: ids, ns: ns, burnt: burnt });
  }
  function land5(b, s) {
    if (s.pop > 0) { popEmber(b, s); return; }
    const src = b.units[s.src], M = s.kind === 'bomb' && src.def.moth, P = s.soot;
    if (!M && !P) return;
    const ids = [];
    for (const v of b.live) {
      if (v.team === s.team || v.air || v.guide || len(v.x - s.x, v.y - s.y) - v.r > s.rOut) continue;
      if (P) { b.addEffects(v, { chill: P.chill }, 0, 0, src); smear(b, v, P.soot); }
      b.addEmber(v, src, P ? P.ember : M.ember);
      ids.push(v.id);
    }
    if (P) b.ev({ k: 'soot', id: src.id, team: s.team, x: s.x, y: s.y, r: s.rOut, ids: ids });
  }
  function hash5(b, add) {
    if (b.lureOn) for (const u of b.units) { add(u.lureT); add(u.lureBy); }
    if (b.sootOn) for (const u of b.units) add(u.sootT);
    if (b.parchOn) for (const u of b.units) { add(u.parchT); add(u.parchP); add(u.parchN); }
    if (b.blazeOn) for (const u of b.units) { add(u.blazeT); add(u.coolT); }
  }
  function observe5(b, u, o) {
    if (b.lureOn && u.lureT >= b.now) { o.lured = u.lureT - b.now; if (b.teams < 3) o.lureBy = u.lureBy; }   // 편이 셋 이상이면 보는 편이 도깨비불을 못 볼 수 있어 번호를 싣지 않는다
    if (b.sootOn && u.sootT >= b.now) o.soot = u.sootT - b.now;
    if (b.parchOn && u.parchT >= b.now) o.parched = true;   // 체력 회복이 줄어든 몸
    if (u.blazeT >= b.now) o.blaze = u.blazeT - b.now;
    else if (u.coolT >= b.now) o.cooled = u.coolT - b.now;
  }
  SB.extend({ skills: SKILLS5, hooks: { unit: unit5, tick: tick5, hit: hit5, speed: speed5, fall: fall5, hash: hash5, observe: observe5, effects: effects5, land: land5, prey: prey5 } });

  const api = { skills: SKILLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SnowFireSkills = api;
})(typeof window !== 'undefined' ? window : null);
