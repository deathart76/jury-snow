// Jury Snow! 진영 모듈: 종족 게이지(불길·자람)와 닿음, 그리고 새 병종들이 함께 쓸 공용 틀 셋(장판, 불씨, 되살아남).
// - 브라우저: <script src="core/battle.js"> 다음에 이 파일 → window.SnowTribes. node: require('./tribes.js') 한 줄이면 켜진다
// - 읽히는 순간 SnowBattle.extend 로 걸이와 메서드를 등록한다. 눈사람이 아닌 진영의 사람이 있는 판은 이 파일이 읽혀 있어야 만들 수 있다
// - 수치는 모두 RULES.tribe(core/units.js)나 병종 자료에 있다. 정수 사칙연산과 제곱근만 쓴다
// - 병종 자료로 움직이는 장치(자료에 적기만 하면 된다): onHit.ember, leave(장판 남기기), root(뿌리내림), trail(지나간 자국), onFall, onKill, gauge, attack.healFlame, attack.buddy(짝이 곁에 있으면 빨리), attack.warm(고치며 방해 풀기), toss(달리며 던지기), clears(적의 장판과 벽 치우기). 장판 종류는 SnowTribes.addZoneKinds 로 자료로 더한다
// - 화면용 사건(판정과 hash 에는 닿지 않는다): { k: 'zone', what: 'on'|'end' }(end 에는 why 와 끝난 그때의 team, x, y, r), { k: 'root', what: 'on'|'off' }, { k: 'rise' }, { k: 'ember', what: 'spread', from, to }(불씨가 옮겨붙은 순간), { k: 'line', kind, id, x, y, dx, dy, r, w, ids }(한 줄 치기가 나간 순간. x, y 줄이 시작하는 자리, r 길이, w 반너비), { k: 'buddy', what: 'on'|'off', id }, { k: 'warm', id, to, ids }(치유와 함께 방해가 풀림), { k: 'plow', what: 'clear', id, x, y, zones, walls }
// - 병종 자료로 움직이는 장치(자료에 적기만 하면 된다): onHit.ember, leave(장판 남기기), root(뿌리내림), trail(지나간 자국), onFall, onKill, gauge, attack.healFlame, thorn(가시 몸), whirl(돌릴수록 빨라지는 평타), onHit.fan, onHit.pierce. 장판 종류는 SnowTribes.addZoneKinds 로 자료로 더한다
// - 화면용 사건(판정과 hash 에는 닿지 않는다): { k: 'zone', what: 'on'|'end' }(end 에는 why 와 끝난 그때의 team, x, y, r), { k: 'root', what: 'on'|'off' }, { k: 'rise' }, { k: 'ember', what: 'spread', from, to }(불씨가 옮겨붙은 순간), { k: 'line', kind, id, x, y, dx, dy, r, w, ids }(한 줄 치기가 나간 순간. x, y 줄이 시작하는 자리, r 길이, w 반너비),
//   { k: 'thorn', id, to }(가시 몸을 때린 to 가 찔렸다), { k: 'pierce', id, from, dx, dy, r, ids }(평타가 from 뒤의 ids 까지 꿰뚫었다), { k: 'whirl', what: 'up'|'drop', id, n, why }(회전 단이 오르거나 끊겼다)
// - 스크립트 순서: units.js, units-tribes.js, battle.js, tribes.js, (진영별 skills-*.js), 지휘
(function (root) {
  'use strict';

  const SB = (typeof module !== 'undefined' && module.exports) ? require('./battle.js') : root.SnowBattle;
  const len = SB.util.len;
  const NEVER = -9999;

  // 장판 종류 표: zoneKinds[kind] = { every(몇 스텝마다), tick(b, z, 안의 유닛들), burn(불이 닿으면 사라지나), clear(치우면 사라지나), cap(같은 종류를 둘 수 있는 수. capPer 가 'unit' 이면 만든 병사 하나마다, 아니면 한 사람 몫), capPer }. 병종 모듈이 더한다
  const zoneKinds = {};

  // ───────── 게이지와 닿음 ─────────
  // 배율(‰) = low + (high - low) × 게이지 ÷ max. 정수만 쓴다
  function mult(low, high, g, max) { return Math.floor((low * max + (high - low) * g) / max); }

  // 닿음: u 가 상대 종족 o.tribe 와 닿았다. 한 유닛은 contactEvery 스텝에 한 번만
  function touch(b, u, o) {
    const T = b.R.tribe;
    if (!u.gk || b.now - u.contactT < T.contactEvery) return;
    const G = T[u.gk], add = G.contact[o.tribe];
    if (!add) return;
    u.contactT = b.now;
    u[u.gk] = Math.max(0, Math.min(G.max, u[u.gk] + add));
  }
  // 적에게 피해가 들어갈 때: 싸움 표시, 닿음, 주는·받는 피해 배율. 돌려주는 값은 배율을 곱한 피해다(덤 합 상한 밖, 감소 계산 앞)
  function tribeHit(b, v, dmg, src, how) {
    const T = b.R.tribe;
    if (!T.enabled || v.tribe === undefined || src.tribe === undefined) return dmg;
    if (how === 'ember') return v.gk === 'grow' ? Math.floor(dmg * mult(T.grow.takeLow, T.grow.takeHigh, v.grow, T.grow.max) / 1000) : dmg;   // 불씨의 지속 피해: 닿음, 싸움 표시, 붙인 유닛의 배율은 없고 맞는 쪽 새싹의 받는 피해 배율만 곱한다
    // 상성의 피해 차등(edge: { beats, deal, take }): 우위인 진영이 먹이를 때리면 deal‰, 먹이가 우위를 때리면 take‰. 들어온 피해에 가장 먼저 곱한다(이 곱으로 0 이 되지는 않게 한다. 뒤의 게이지 배율은 그대로 내림한다)
    const E = T.edge;
    if (E && dmg > 0) { if (E.beats[src.tribe] === v.tribe) dmg = Math.floor(dmg * E.deal / 1000); else if (E.beats[v.tribe] === src.tribe) dmg = Math.max(1, Math.floor(dmg * E.take / 1000)); }
    if (dmg > 0 && !v.guide && !src.guide) { touch(b, src, v); touch(b, v, src); src.fought = v.fought = b.now; }
    if (src.gk === 'flame') dmg = Math.floor(dmg * mult(T.flame.dmgLow, T.flame.dmgHigh, src.flame, T.flame.max) / 1000);
    else if (src.gk === 'grow') dmg = Math.floor(dmg * mult(T.grow.dmgLow, T.grow.dmgHigh, src.grow, T.grow.max) / 1000);
    if (v.gk === 'grow') dmg = Math.floor(dmg * mult(T.grow.takeLow, T.grow.takeHigh, v.grow, T.grow.max) / 1000);
    // 아래 두 규칙은 피해가 평타와 같은 길('atk': 몸으로 친 것과 던져서 맞힌 것. 그렇게 들어오는 스킬 포함)로 왔는지와 때린 병종의 평타 종류를 본다
    const near = how === 'atk' && !!src.atk && (src.atk.kind === 'melee' || src.atk.kind === 'sweep');   // 붙어서 때리는 병종이 몸으로 쳤는가
    // 녹는 눈덩이: 불길이 센 불꽃 병사는 눈사람의 눈을 던지는 병종(평타가 눈 공격)이 던져서 맞힌 것을 덜 아프게 맞는다. 불길이 닳으면 그대로 맞는다(snowball: { low, high } 는 불길 0 과 가득일 때의 ‰)
    const melt = T.flame.snowball;
    if (melt && v.gk === 'flame' && how === 'atk' && !near && src.tribe === 'snow' && !!src.atk && src.atk.dtype === 'snow') {
      const m = mult(melt.low, melt.high, v.flame, T.flame.max);
      if (m < 1000) {
        dmg = Math.floor(dmg * m / 1000);
        if (b.now - v.meltT >= T.contactEvery) { v.meltT = b.now; b.ev({ k: 'melt', id: v.id, by: src.id }); }   // 화면용: 눈덩이가 녹았다(유닛마다 contactEvery 스텝에 한 번)
      }
    }
    // 재 구름: 그 안에 선 병사는 멀리서 곧게 날아온 것(평타가 직사인 병종이 던져서 맞힌 것)을 coverP‰ 만 맞는다. 곡사와 붙어서 때린 것은 그대로다
    if (v.coverT >= b.now && how === 'atk' && !near && !!src.atk && src.atk.kind === 'direct') dmg = Math.floor(dmg * v.coverP / 1000);
    // 언 뿌리: 그 진영의 붙어서 때리는 병종이 친 뿌리는 rootCold 스텝 동안 뿌리로 낫지 못한다(rootCold: { 진영: 스텝 })
    const cold = T.rootCold ? T.rootCold[src.tribe] : 0;
    if (cold > 0 && near && v.rooted) {
      if (v.rootCold <= 0) b.ev({ k: 'root', what: 'cold', id: v.id, by: src.id });   // 화면용: 뿌리가 얼었다(얼어 있는 동안 다시 맞아도 한 번만)
      if (cold > v.rootCold) v.rootCold = cold;
    }
    // 가시: 가시 몸(병종 자료 thorn: { damage, dtype })을 붙어서 때린 적은 때릴 때마다 찔린다. 불씨가 붙어 있는 동안은 가시가 타서 안 찔린다.
    // 찔린 피해는 'thorn' 으로 들어가서 다시 가시를 부르지 않는다
    const TH = v.def ? v.def.thorn : null;
    if (TH && near && dmg > 0 && !(v.ember > 0) && src.alive && !src.guide) {
      b.addDamage(src, b.harm(v, src, TH.damage, TH.dtype, 0, false, 1, 1), v, 'thorn', TH.damage);
      if (b.now - v.thornT >= T.contactEvery) { v.thornT = b.now; b.ev({ k: 'thorn', id: v.id, to: src.id }); }   // 화면용(유닛마다 contactEvery 스텝에 한 번)
    }
    return dmg;
  }
  function tickGauge(b) {
    const T = b.R.tribe;
    if (!T.enabled) return;
    for (const u of b.units) {
      if (!u.gk) continue;
      const G = T[u.gk];
      if (!u.alive) { u[u.gk] = G.start; u.fought = NEVER; u.contactT = NEVER; continue; }   // 나타날 때마다 시작값(예비대, 부활)
      const fight = b.inFight(u);
      const O = u.def.gauge;   // 병종별 덮어쓰기: 줄거나 느는 빠르기(‰)
      if (u.gk === 'flame') u.flame = Math.max(0, Math.min(G.max, u.flame + (fight ? -(O && O.decayPermille !== undefined ? Math.floor(G.decay * O.decayPermille / 1000) : G.decay) : G.recover)));
      else if (fight) u.grow = Math.min(G.max, u.grow + (O && O.ratePermille !== undefined ? Math.floor(G.rate * O.ratePermille / 1000) : G.rate));
    }
  }

  // ───────── 걸이 ─────────
  function onPlayer(b, p) {
    if (!b.patches) { b.patches = []; b.nextZone = 1; b.tribeOn = false; b.emberOn = false; b.rootOn = false; b.trailOn = false; b.lobOn = false; b.palOn = false; b.tossOn = false; b.clearsOn = false; b.whirlOn = false; }
    if ((p.tribe === 'fire' || p.tribe === 'sprout') && b.R.tribe && b.R.tribe.enabled) b.tribeOn = true;   // 게이지가 있는 종족이 있을 때만 켠다
  }
  function onUnit(b, u, player, def) {
    u.tribe = player.tribe; u.gk = ''; u.flame = 0; u.grow = 0; u.fought = NEVER; u.contactT = NEVER;
    u.ember = 0; u.emberT = 0; u.emberBy = -1; u.emberSpreadT = NEVER; u.rose = false;
    u.rooted = false; u.rootN = 0; u.uprootT = 0; u.rootW = 0; u.rootZone = -1; u.rootAge = 0; u.bark = 0; u.barkT = NEVER; u.trailN = 0; u.rootCold = 0; u.meltT = NEVER;
    u.coverT = NEVER; u.coverP = 1000; u.hasteT = NEVER; u.hasteP = 1000;   // 재 구름 안(멀리서 날아온 것을 덜 맞음)과 바람길 안(빨라짐)이 끝나는 스텝과 ‰
    u.wetT = NEVER;   // 비에 젖어 불씨가 안 붙는 것이 끝나는 스텝
    u.pal = false; u.tossCd = 0;   // 곁에 짝이 있나, 달리며 던지기의 남은 스텝
    if (def.attack && def.attack.buddy) b.palOn = true;
    if (def.toss) b.tossOn = true;
    if (def.clears) b.clearsOn = true;
    u.thornT = NEVER;   // 가시에 찔린 사건을 마지막으로 낸 스텝(화면용)
    u.whirl = 0; u.whirlCd = 0; u.whirlAt = NEVER;   // 회전 단, 지난 스텝의 평타 쿨타임(평타가 나간 순간을 알아내려고), 마지막으로 친 스텝
    if (def.whirl) b.whirlOn = true;
    if (def.root) b.rootOn = true;
    if (def.attack && def.attack.kind === 'lob' && def.attack.lockSteps > 0) b.stingOn = true;
    if (def.trail) b.trailOn = true;
    if ((def.skills || []).some(function (k) { return k.p && (k.p.autoLob || k.p.autoCover || k.p.autoHeave); })) b.lobOn = true;
    const T = b.R.tribe;
    if (T && T.enabled && u.slot >= 0) {   // 길잡이(slot -1)는 게이지가 없다
      if (player.tribe === 'fire') { u.gk = 'flame'; u.flame = T.flame.start; } else if (player.tribe === 'sprout') { u.gk = 'grow'; u.grow = T.grow.start; }
    }
  }
  // 유닛이 전장에 (다시) 나타났다: 게이지가 시작값이 된다. 되살아남이 부른다(예비대와 영웅은 tick 이 쓰러져 있는 동안 시작값으로 맞춰 둔다)
  function onSpawn(b, u) {
    if (!u.gk) return;
    u[u.gk] = b.R.tribe[u.gk].start; u.fought = NEVER; u.contactT = NEVER;
  }
  function onTick(b) {
    if (b.tribeOn) tickGauge(b);
    if (b.rootOn) tickRoot(b);
    if (b.trailOn) tickTrail(b);
    if (b.palOn) tickBuddy(b);
    if (b.tossOn) tickToss(b);
    if (b.clearsOn) tickClears(b);
    if (b.patches.length) tickZones(b);
    if (b.emberOn) tickEmber(b);
    if (b.lobOn) tickLob(b);
    if (b.stingOn) tickSting(b);
    if (b.whirlOn) tickWhirl(b);
  }
  function onHit(b, v, dmg, src, how) { return b.tribeOn && src.team !== v.team ? tribeHit(b, v, dmg, src, how) : dmg; }
  function onSpeed(b, u, v) {
    if (u.uprootT > 0) return 0;   // 뿌리가 뽑히는 동안은 걸음이 0
    if (u.hasteT >= b.now) v = v * u.hasteP / 1000;   // 바람길
    if (u.gk !== 'flame' || !b.R.tribe.enabled) return v;
    const F = b.R.tribe.flame;
    return v * mult(F.speedLow, F.speedHigh, u.flame, F.max) / 1000;
  }
  // 쓰러졌다: 불씨와 뿌리를 정리하고, onFall(가까운 아군의 불길)과 쓰러뜨린 쪽의 onKill(제 불길), 불쏘시개(곁의 불꽃 병사가 체력을 되찾음)를 처리한다
  function onFall(b, u, by) {
    if (u.ember > 0) b.clearEmber(u);
    if (u.rooted || u.uprootT > 0) dropRoot(b, u, 'fall');
    const F = u.def.onFall;
    if (F && !u.guide) {
      const near = [];
      for (const o of b.bodies) {
        if (o === u || !o.alive || o.team !== u.team || o.gk !== 'flame') continue;
        const d = len(o.x - u.x, o.y - u.y);
        if (d <= F.radius) near.push({ o: o, d: d });
      }
      near.sort(function (a, c) { return a.d - c.d || a.o.id - c.o.id; });
      for (const e of near.slice(0, F.count)) addFlame(b, e.o, F.flame);
    }
    if (by && by.alive && by.team !== u.team && !u.guide && by.def.onKill && by.gk === 'flame') addFlame(b, by, by.def.onKill.flame);
    // 불쏘시개(RULES.tribe.flame.kindle): 적이 쓰러지면 그 둘레 radius 칸의 불꽃 병사가 체력을 되찾는다. 쓰러진 적의 값 100마다 최대 체력의 permille‰, 한 번에 cap‰ 까지.
    // 누가 쓰러뜨렸는지는 따지지 않는다(곁에서 쓰러지기만 하면 된다). 찬바람을 맞고 있으면 안 낫는다
    const K = b.R.tribe.enabled ? b.R.tribe.flame.kindle : null;
    if (K && K.permille > 0 && !u.guide) {
      const body = K.bodyPermille ? K.bodyPermille[u.tribe] : undefined;   // 쓰러진 몸의 진영에 따른 배율(‰, 없으면 1000). 마른 풀과 나무는 좋은 불쏘시개다
      const part = Math.min(K.cap, Math.floor(Math.floor(K.permille * (body === undefined ? 1000 : body) / 1000) * u.price / 100)), ids = [];
      for (const o of b.bodies) {
        if (!o.alive || o.team === u.team || o.gk !== 'flame' || o.hp >= o.maxHp || o.chill > 0) continue;
        if (len(o.x - u.x, o.y - u.y) > K.radius) continue;
        b.addHeal(o, Math.floor(o.maxHp * part / 1000), null);
        ids.push(o.id);
      }
      if (ids.length) b.ev({ k: 'kindle', from: u.id, x: u.x, y: u.y, ids: ids });   // 화면용: 쓰러진 적(from)의 자리에서 불꽃 병사들(ids)이 기운을 얻었다
    }
  }
  function addFlame(b, u, n) { u.flame = Math.max(0, Math.min(b.R.tribe.flame.max, u.flame + n)); }
  function addGrow(b, u, n) { u.grow = Math.max(0, Math.min(b.R.tribe.grow.max, u.grow + n)); }
  function onHash(b, add) {
    if (b.tribeOn) for (const u of b.units) { add(u.flame); add(u.grow); add(u.fought); add(u.contactT); }
    for (const z of b.patches) { add(z.id); add(z.kno); add(z.owner); add(z.by); add(z.x); add(z.y); add(z.r); add(z.until); add(z.rise ? z.rise.tr : -1); if (z.drift) { add(z.drift.h); add(z.drift.n); add(z.drift.next); } }
    if (b.rootOn) for (const u of b.units) { add(u.rooted ? 1 : 0); add(u.rootN); add(u.uprootT); add(u.rootAge); add(u.rootZone); add(u.rootCold); }
    if (b.barkOn) for (const u of b.units) { add(u.bark); add(u.barkT); }   // 나무껍질이 한 번이라도 생긴 판에서만 넣는다(껍질이 없는 판의 요약값은 그대로)
    if (b.trailOn) for (const u of b.units) add(u.trailN);
    if (b.palOn) for (const u of b.units) add(u.pal ? 1 : 0);
    if (b.tossOn) for (const u of b.units) add(u.tossCd);
    if (b.emberOn) for (const u of b.units) { add(u.ember); add(u.emberT); add(u.emberBy); add(u.emberSpreadT); }
    if (b.auraOn) for (const u of b.units) { add(u.coverT); add(u.coverP); add(u.hasteT); add(u.hasteP); add(u.wetT); }
    if (b.whirlOn) for (const u of b.units) { add(u.whirl); add(u.whirlCd); add(u.whirlAt); }
  }
  // 엔진이 제 뒷일 낱말(밀림, 멈칫, 느려짐 ...)을 처리한 뒤: 새 낱말 ember
  function onEffects(b, v, h, by) {
    if (!by || by.team === v.team) return;   // 같은 편에게는 안 붙는다
    if (h.ember > 0) b.addEmber(v, by, h.ember);
    if (h.fan > 0) fanEmber(b, v, h.fan);   // 부채 바람: 붙어 있던 불씨를 곁으로 옮긴다(방금 붙인 것 포함)
    if (h.pierce) pierce(b, v, h.pierce, by);
  }
  // 꿰뚫기(평타의 뒷일 pierce: { reach, half, permille, ember }): 맞은 적 뒤로(쏜 쪽에서 맞은 쪽으로 이은 줄) reach 칸, 반너비 half 안의 적도
  // 평타 피해의 permille‰ 와 불씨 ember 겹을 받는다. 가까운 순으로 max 명까지(없으면 모두). 평타와 같은 길('atk')로 들어가서 재 구름과 녹는 눈덩이가 똑같이 듣는다
  function pierce(b, v, P, by) {
    const d = len(v.x - by.x, v.y - by.y);
    if (d < 0.001 || !by.atk) return;
    const dx = (v.x - by.x) / d, dy = (v.y - by.y) / d, hits = [];
    for (const e of b.live) {
      if (e === v || e.team === by.team || e.air || e.guide) continue;
      const x = e.x - v.x, y = e.y - v.y, along = x * dx + y * dy, side = y * dx - x * dy;
      if (along <= 0 || along > P.reach + e.r || (side < 0 ? -side : side) > P.half + e.r) continue;
      hits.push({ e: e, a: along });
    }
    hits.sort(function (p, q) { return p.a - q.a || p.e.id - q.e.id; });
    const ids = [];
    for (const q of P.max > 0 ? hits.slice(0, P.max) : hits) {
      b.addDamage(q.e, b.harm(by, q.e, by.atk.damage * P.permille / 1000, by.atk.dtype, b.dmgBuff(by), false, 1, 1), by, 'atk', by.atk.damage);
      if (P.ember > 0) b.addEmber(q.e, by, P.ember);
      ids.push(q.e.id);
    }
    if (ids.length) b.ev({ k: 'pierce', id: by.id, from: v.id, dx: dx, dy: dy, r: P.reach, ids: ids });
  }
  // 곡사 포탄이 떨어졌다: s.leave = { zone, radius, dur } 이면 그 자리에 쏜 사람의 장판을 남긴다
  function onLand(b, s) {
    const L = s.leave;
    if (!L) return;
    const src = b.units[s.src];
    b.addZone(L.zone, src.owner, s.x, s.y, { r: L.radius, dur: L.dur, by: src.id });
  }
  // 기본 치유가 들어갔다: 치유 병종의 attack.healFlame 이 있으면 불길도 채운다
  function onHeal(b, u, v) {
    const n = u.atk.healFlame;
    if (n > 0 && v.gk === 'flame') addFlame(b, v, n);
    if (u.atk.warm) shareWarm(b, u, v, u.atk.warm);
  }
  // 몸의 방해(불씨, 느려짐, 찬바람)를 푼다. 푼 것이 있으면 참
  function thaw(b, u) {
    const had = u.ember > 0 || u.slow > 0 || u.chill > 0;
    if (u.ember > 0) b.clearEmber(u);
    u.slow = 0; u.slowT = 0; u.chill = 0;
    return had;
  }
  // 고치며 방해 풀기(attack.warm): 고친 아군은 셋 다, 곁 radius 칸의 아군은 찬바람만(찬바람을 맞은 아군은 기본 치유의 대상이 못 된다)
  function shareWarm(b, u, v, W) {
    const ids = [];
    if (thaw(b, v)) ids.push(v.id);
    for (const o of b.bodies) {
      if (o === v || o.team !== v.team || !o.alive || !(o.chill > 0) || len(o.x - v.x, o.y - v.y) - o.r > W.radius) continue;
      o.chill = 0; ids.push(o.id);
    }
    if (ids.length) b.ev({ k: 'warm', id: u.id, to: v.id, ids: ids });
  }

  // ───────── 짝이 곁에 있으면 빨리 ─────────
  // 병종 자료 attack.buddy: { radius, every }. radius 칸 안에 같은 병종의 아군이 있으면 every 스텝마다 재사용이 한 스텝 더 준다
  function tickBuddy(b) {
    for (const u of b.live) {
      const B = u.def.attack.buddy;
      if (!B || u.guide) continue;
      if ((b.now + u.phase) % 5 === 0) {
        const pal = b.bodies.some(function (o) { return o !== u && o.alive && o.team === u.team && o.type === u.type && len(o.x - u.x, o.y - u.y) - o.r <= B.radius; });
        if (pal !== u.pal) { u.pal = pal; b.ev({ k: 'buddy', what: pal ? 'on' : 'off', id: u.id }); }
      }
      if (u.pal && u.cd > 0 && (b.now + u.phase) % B.every === 0) u.cd--;
    }
  }
  // ───────── 달리며 던지기 ─────────
  // 병종 자료 toss: { minSpeed, every, range, damage, dtype, projSpeed }. minSpeed 이상으로 달리는 동안 every 스텝마다 range 칸 안의 가장 가까운 보이는 적에게 눈덩이 하나
  function tickToss(b) {
    for (const u of b.live) {
      const T = u.def.toss;
      if (!T || u.guide) continue;
      if (u.tossCd > 0) { u.tossCd--; continue; }
      if (u.stun > 0 || len(u.vx, u.vy) < T.minSpeed) continue;
      let best = null, bd = T.range;
      for (const e of b.bodies) {
        if (e.team === u.team || !e.alive || e.air || !b.visible(u.team, e)) continue;
        const d = len(e.x - u.x, e.y - u.y) - e.r - u.r;
        if (d < bd || (d === bd && !best)) { bd = d; best = e; }
      }
      if (!best) continue;
      u.tossCd = T.every;
      b.throwBall(u, best, T);
    }
  }
  // ───────── 적의 장판과 벽 치우기 ─────────
  // 병종 자료 clears: { every, pad }. every 스텝마다 몸에서 pad 칸 안에 닿은 적의 장판(clear 가 참인 종류)과 적의 벽을 치운다. 벽이 탄을 막는 판정 앞(걸이 tick)에서 없앤다
  function tickClears(b) {
    for (const u of b.live) {
      const C = u.def.clears;
      if (!C || u.guide || (b.now + u.phase) % C.every !== 0) continue;
      const reach = u.r + C.pad;
      let zones = 0, walls = 0;
      for (const z of b.patches.slice()) if (z.team !== u.team && zoneKinds[z.kind].clear && len(z.x - u.x, z.y - u.y) <= z.r + reach && b.removeZone(z, 'clear')) zones++;
      for (const w of b.walls.slice()) {
        if (w.team === u.team || boxDist(w, u.x, u.y) > reach) continue;
        if (w.doll) b.damageWall(w, 1, u.id); else b.dropWall(w);   // 가짜 눈사람은 한 대 쳐서 드러낸다
        walls++;
      }
      if (zones || walls) b.ev({ k: 'plow', what: 'clear', id: u.id, x: u.x, y: u.y, zones: zones, walls: walls });
    }
  }
  function onObserve(b, u, o) {
    o.tribe = u.tribe;
    if (u.gk) o[u.gk] = u[u.gk];
    if (u.wetT >= b.now) o.wet = u.wetT - b.now;   // 젖은 채로 남은 스텝(화면용)
    if (u.def.whirl) o.whirl = u.whirl;
  }

  // ───────── 장판 ─────────
  function kindOf(kind) {
    const K = zoneKinds[kind];
    if (!K) throw new Error('없는 장판 종류입니다: ' + kind);
    return K;
  }
  function tickZones(b) {
    for (const z of b.patches.slice()) {
      if (b.patches.indexOf(z) < 0) continue;   // 앞의 장판이 이 장판을 지웠다
      if (b.now >= z.until) { b.removeZone(z, 'time'); continue; }
      if (z.p.follow !== undefined && !follow(b, z)) continue;
      if (z.drift) driftZone(b, z);
      const K = zoneKinds[z.kind], age = b.now - z.born, due = K.tick && K.every > 0 && age > 0 && age % K.every === 0;
      if (!z.rise && !due) continue;
      const inside = b.zoneInside(z);
      if (z.rise && trample(b, z, inside)) continue;
      if (due) { if (K.burnsZones) burnOthers(b, z); if (K.washes) washOthers(b, z); K.tick(b, z, inside); }
    }
  }
  // 떠다니는 장판(p.drift = { h, v, every }): 스텝마다 열여섯 방위 가운데 h 쪽으로 v 칸씩 간다. every 스텝마다 방향이 한 칸(22.5도) 틀어지거나 그대로다. 판의 가장자리에서는 튕긴다.
  // 어느 쪽으로 틀지는 장판 번호와 몇 번째 틀기인지로 정해진다(같은 판은 같은 길). 플레이어가 고르지 못한다. 바람이 생기면 여기서 그 방향을 더한다
  const DIR16 = [[1, 0], [0.9239, 0.3827], [0.7071, 0.7071], [0.3827, 0.9239], [0, 1], [-0.3827, 0.9239], [-0.7071, 0.7071], [-0.9239, 0.3827], [-1, 0], [-0.9239, -0.3827], [-0.7071, -0.7071], [-0.3827, -0.9239], [0, -1], [0.3827, -0.9239], [0.7071, -0.7071], [0.9239, -0.3827]];
  function driftZone(b, z) {
    const d = z.drift, F = b.field;
    if (b.now >= d.next) {
      const q = SB.util.mulberry32((z.id * 9973 + d.n * 131 + 17) >>> 0)();
      d.h = (d.h + (q < 1 / 3 ? 15 : q < 2 / 3 ? 0 : 1)) % 16; d.n++; d.next = b.now + d.every;
    }
    let x = z.x + DIR16[d.h][0] * d.v, y = z.y + DIR16[d.h][1] * d.v;
    if (x < z.r || x > F.w - z.r) { d.h = (24 - d.h) % 16; x = Math.min(F.w - z.r, Math.max(z.r, x)); }   // 좌우의 끝에서 튕긴다
    if (y < z.r || y > F.h - z.r) { d.h = (16 - d.h) % 16; y = Math.min(F.h - z.r, Math.max(z.r, y)); }   // 위아래의 끝에서 튕긴다
    z.x = x; z.y = y;
    if (z.flare) { z.flare.x = x; z.flare.y = y; }
  }
  // 장판이 유닛을 따라다닌다(p.follow = 유닛 id). 그 유닛이 쓰러졌으면 장판이 사라지고 거짓을 돌려준다
  function follow(b, z) {
    const u = b.units[z.p.follow];
    if (!u || !u.alive) { b.removeZone(z, 'owner'); return false; }
    z.x = u.x; z.y = u.y;
    if (z.flare) { z.flare.x = z.x; z.flare.y = z.y; }
    return true;
  }
  // 겹치는 적 장판 가운데 burn 이 참인 것을 지운다
  function burnOthers(b, z) {
    for (const o of b.patches.slice()) if (o.team !== z.team && zoneKinds[o.kind].burn && len(o.x - z.x, o.y - z.y) <= o.r + z.r) b.removeZone(o, 'burn');
  }
  // 씻어 내는 장판(washes: 봄비)은 가운데가 제 안에 든 적 장판 가운데 wash 가 참인 것(재 구름)을 지운다. 생길 때와 틱마다 본다(재 구름은 병사를 따라 움직인다)
  function washOthers(b, z) {
    for (const o of b.patches.slice()) if (o.team !== z.team && zoneKinds[o.kind].wash && len(o.x - z.x, o.y - z.y) <= z.r) b.removeZone(o, 'wash');
  }
  // 적 유닛이 trample 스텝 넘게 이어서 안에 서 있으면 씨앗은 밟혀 지워진다. 지워졌으면 참
  function trample(b, z, inside) {
    const R = z.rise;
    if (R.trample === undefined || R.trample === null) return false;
    R.tr = inside.some(function (u) { return u.team !== z.team; }) ? R.tr + 1 : 0;
    if (R.tr <= R.trample) return false;
    b.removeZone(z, 'trample');
    return true;
  }
  function zoneOwner(b, owner) {
    const id = typeof owner === 'object' && owner !== null ? owner.id : owner;
    if (!b.players[id]) throw new Error('없는 사람입니다: ' + id);
    return id;
  }
  // hash 에 넣는 장판 종류 번호: 등록한 차례다. 뒤에 더하는 종류는 자료에 kno 를 적는다(그러면 앞서 있던 종류의 번호가 밀리지 않아 기존 판의 hash 가 그대로다)
  function kindNo(kind) {
    const K = zoneKinds[kind];
    return K.kno !== undefined ? K.kno : Object.keys(zoneKinds).filter(function (n) { return zoneKinds[n].kno === undefined; }).indexOf(kind);
  }
  function addZone(kind, ownerPlayer, x, y, p) {
    const K = kindOf(kind), id = zoneOwner(this, ownerPlayer), r = p.r === undefined ? K.r : p.r, dur = p.dur === undefined ? K.dur : p.dur;
    if (!(r > 0) || !(dur > 0)) throw new Error('장판의 반지름 r 과 지속 dur 가 필요합니다: ' + kind);
    const by = p.by === undefined ? -1 : p.by;   // 만든 병사의 번호(없으면 -1)
    if (K.cap > 0) {   // 같은 종류를 cap 개까지(capPer 가 'unit' 이면 병사마다, 아니면 한 사람 몫). 넘으면 가장 오래된 것이 사라진다
      const perUnit = K.capPer === 'unit';
      const mine = this.patches.filter(function (z) { return z.kind === kind && z.owner === id && (!perUnit || z.by === by); });
      for (let i = 0; i < mine.length - K.cap + 1; i++) this.removeZone(mine[i], 'cap');
    }
    if (K.capAll > 0) {   // 한 사람의 같은 종류를 모두 합쳐 capAll 개까지(여러 병사가 깔아 쌓이는 꽃가루). 넘으면 가장 오래된 것부터 사라진다
      const all = this.patches.filter(function (z) { return z.kind === kind && z.owner === id; });
      for (let i = 0; i < all.length - K.capAll + 1; i++) this.removeZone(all[i], 'cap');
    }
    const z = { id: this.nextZone++, kind: kind, kno: kindNo(kind), owner: id, by: by, team: this.players[id].team, x: x, y: y, r: r, born: this.now, until: this.now + dur, p: p };
    this.patches.push(z);
    if (p.drift) z.drift = { h: p.drift.h, v: p.drift.v, every: p.drift.every, next: this.now + p.drift.every, n: 0 };   // 떠다니는 장판(아래 driftZone)
    this.ev({ k: 'zone', what: 'on', id: z.id, kind: kind, player: id, team: z.team, x: x, y: y, r: r, dur: dur });
    if (K.sight > 0) {   // 시야를 여는 장판(꽃가루): 그 편에게 둘레 r + sight 칸이 보인다(엔진의 b.flares 라 숨은 적도 보인다). 장판이 사라지면 함께 꺼지고, 떠다니면 따라간다. 이 장판의 until 을 뒤에 바꾸려면 z.flare.until 도 같이 바꿔야 한다
      z.flare = { x: x, y: y, r: r + K.sight, team: z.team, until: z.until };
      this.flares.push(z.flare);
      this.ev({ k: 'sight', what: 'on', id: by, zone: z.id, team: z.team, x: x, y: y, r: z.flare.r, dur: dur });
    }
    if (K.burnsZones) burnOthers(this, z);   // 생길 때도 겹치는 적 장판을 지운다
    if (K.washes) washOthers(this, z);
    if (K.start) for (const u of this.zoneInside(z)) {   // 생기는 순간 안에 있던 아군에게 한 번(start: { clearEmber, wet }). 틱을 기다리지 않는다
      if (u.team !== z.team) continue;
      if (K.start.clearEmber && u.ember > 0) this.clearEmber(u);
      if (K.start.wet > 0) { u.wetT = this.now + K.start.wet; this.auraOn = true; }
      if (K.start.warm) thaw(this, u);
    }
    return z;
  }
  function removeZone(z, why) {
    const i = this.patches.indexOf(z);
    if (i < 0) return false;
    this.patches.splice(i, 1);
    this.ev({ k: 'zone', what: 'end', id: z.id, kind: z.kind, why: why, team: z.team, x: z.x, y: z.y, r: z.r });   // 끝난 그때의 자리(따라다니는 장판은 생긴 자리와 다르다)
    if (z.flare) {   // 시야도 함께 꺼진다(때가 다 되어 엔진이 먼저 걷어 갔으면 목록에는 이미 없다)
      const k = this.flares.indexOf(z.flare);
      if (k >= 0) this.flares.splice(k, 1);
      this.ev({ k: 'sight', what: 'end', zone: z.id, team: z.team, x: z.x, y: z.y, r: z.flare.r });
    }
    if (z.rise) endRise(this, z, why);
    if (why === 'burn' && zoneKinds[z.kind].burst) burst(this, z, zoneKinds[z.kind].burst);
    return true;
  }
  // 불이 닿아 터지는 장판(burst: { damage }): 안의 모든 병사(편을 가리지 않는다, 길잡이 제외)가 damage(내부 정수, 방어를 따지지 않는다)만큼 다친다. 누구의 공도 아니다.
  // 같은 스텝에 같은 종류가 여럿 터져도 한 병사는 한 번만 다친다(갓 날린 꽃가루 송이 셋은 겹쳐 있어, 불 하나에 세 번 다치지 않게). 사건의 ids 는 이번에 다친 병사만이다.
  // b.burstAt·b.burstHit 는 그 스텝 안에서만 뜻이 있는 메모라 hash 에 넣지 않는다(스텝이 바뀌면 버린다)
  function burst(b, z, B) {
    if (b.burstAt !== b.now) { b.burstAt = b.now; b.burstHit = {}; }
    const ids = [], hit = b.burstHit[z.kind] || (b.burstHit[z.kind] = {});
    for (const u of b.zoneInside(z)) if (!u.guide && !hit[u.id]) { hit[u.id] = 1; u.pd += B.damage; ids.push(u.id); }
    b.ev({ k: 'zoneBurst', id: z.id, kind: z.kind, x: z.x, y: z.y, r: z.r, ids: ids });
  }
  // 몸이 조금이라도 걸치면 안이다. id 순
  function zoneInside(z) {
    const out = [];
    for (const u of this.bodies) if (!(u.under > 0) && len(u.x - z.x, u.y - z.y) - u.r <= z.r) out.push(u);
    return out;
  }
  // team 을 주면 그 편이 아닌(적의) 장판만 지운다. 안 주면 편을 가리지 않는다
  function removeAt(b, flag, why, x, y, r, team) {
    let n = 0;
    for (const z of b.patches.slice()) if (zoneKinds[z.kind][flag] && (team === undefined || z.team !== team) && len(z.x - x, z.y - y) <= z.r + r && b.removeZone(z, why)) n++;
    return n;
  }
  function burnZonesAt(x, y, r) { return removeAt(this, 'burn', 'burn', x, y, r); }
  function clearZonesAt(x, y, r, team) { return removeAt(this, 'clear', 'clear', x, y, r, team); }   // 삽꾼의 눈 파헤치기처럼 적의 것만 치울 때는 치우는 쪽의 team 을 준다

  // ───────── 자료로 정하는 장판 종류 ─────────
  // K = { every, cap, capPer, burn, clear, burnsZones, washes(적의 wash 장판을 씻어 낸다), wash, start: { clearEmber, wet, warm }(생기는 순간 안의 아군에게 한 번), allies: { healPermille, grow, flame, clearEmber, warm, rest, cover, coverPermille, haste, hastePermille, hasteSkip, wet }, foes: { ember, emberEvery, slow, slowDur, chill, hurt, fan, fanEvery }, walls, burnWalls }
  // (foes 의 stun, reveal 은 재채기. burst: { damage } 는 불에 지워질 때 터지는 장판)
  // K = { every, cap, capPer, burn, clear, burnsZones, washes(적의 wash 장판을 씻어 낸다), wash, start: { clearEmber, wet }(생기는 순간 안의 아군에게 한 번), allies: { healPermille, grow, flame, clearEmber, rest, cover, coverPermille, haste, hastePermille, wet }, foes: { ember, emberEvery, slow, slowDur, chill, hurt, hurtMove, fan, fanEvery }, walls, burnWalls }
  // every 스텝마다 원 안의 유닛(길잡이 제외)에게 한 번씩 적용한다. 같은 편은 장판 주인과 같은 team
  function dataTick(K) {
    return function (b, z, inside) {
      const A = K.allies, F = K.foes, n = Math.floor((b.now - z.born) / K.every);
      const who = z.by >= 0 ? b.units[z.by] : null;   // 장판을 만든 병사. 장판이 붙인 불씨의 피해와 처치는 그 병사의 기록이다(쓰러진 뒤에도)
      for (const u of inside) {
        if (u.team === z.team) { if (A) allyTick(b, K, A, u); continue; }
        if (!F) continue;
        if (F.ember > 0 && (!(F.emberEvery > 0) || n % F.emberEvery === 0)) b.addEmber(u, who, F.ember);
        if (F.slow > 0) b.addEffects(u, { slow: F.slow, slowDur: F.slowDur }, 0, 0, null);
        if (F.chill > 0) b.addEffects(u, { chill: F.chill }, 0, 0, null);   // 치유 막힘(찬바람과 같은 낱말)
        if (F.hurt > 0 && !u.guide) { if (who) b.addDamage(u, F.hurt, who, 'zone'); else { u.pd += F.hurt; u.pBy = -1; } }   // 작은 피해(내부 정수, 방어를 따지지 않는다)
        if (F.hurtMove > 0 && !u.guide && len(u.vx, u.vy) > b.R.move.stopSpeed) { if (who) b.addDamage(u, F.hurtMove, who, 'zone'); else { u.pd += F.hurtMove; u.pBy = -1; } }   // 움직이는 적만 찔린다(가시밭)
        if (F.stun > 0 || F.reveal > 0) b.addEffects(u, { stun: F.stun || 0, reveal: F.reveal || 0 }, 0, 0, null);   // 재채기(꽃가루): 멈칫과 드러남. 멈칫 뒤의 면역은 엔진의 것을 따른다
        if (F.fan > 0 && (!(F.fanEvery > 0) || n % F.fanEvery === 0)) fanEmber(b, u, F.fan);
      }
      if (K.burnWalls > 0) for (const w of b.walls.slice()) if (w.team !== z.team && w.burns && boxDist(w, z.x, z.y) <= z.r) b.damageWall(w, K.burnWalls);   // 타는 벽(죽순 벽)만 태운다. 눈벽은 못 녹인다
      if (K.walls > 0) for (const w of b.walls.slice()) if (w.team !== z.team && !w.doll && boxDist(w, z.x, z.y) <= z.r) b.damageWall(w, K.walls);
    };
  }
  function allyTick(b, K, A, u) {
    if (A.clearEmber && u.ember > 0) b.clearEmber(u);
    if (A.warm) thaw(b, u);   // 낫기 앞에 푼다(찬바람을 맞으면 안 낫는다)
    if (A.grow && u.gk === 'grow') addGrow(b, u, A.grow);
    if (A.flame && u.gk === 'flame') addFlame(b, u, A.flame);
    if (A.cover > 0) { u.coverT = b.now + A.cover; u.coverP = A.coverPermille; b.auraOn = true; }
    if (A.haste > 0 && u.type !== A.hasteSkip) { u.hasteT = b.now + A.haste; u.hasteP = A.hastePermille; b.auraOn = true; }
    if (A.wet > 0) { u.wetT = b.now + A.wet; b.auraOn = true; }   // 젖었다: wet 스텝 동안 새 불씨가 안 붙는다(비 안에 있으면 틱마다 다시 젖는다)
    if (!(A.healPermille > 0) || u.chill > 0 || u.hp >= u.maxHp) return;
    if (A.rest && b.now - Math.max(u.lastHurt, u.lastAct, u.fought) <= (A.rest > 1 ? A.rest : K.every)) return;   // rest 스텝 동안 맞지도 움직이지도 싸우지도 않은 유닛만
    b.addHeal(u, Math.floor(u.maxHp * A.healPermille / 1000), null);
  }
  // 눈벽(b.walls 의 네모)과 한 점의 거리. 엔진의 boxDist 와 같다(엔진이 밖으로 내지 않아 같은 식을 둔다)
  function boxDist(o, x, y) {
    const dx = x - o.x, dy = y - o.y;
    let a = Math.abs(dx * o.ux + dy * o.uy) - o.hl, c = Math.abs(dy * o.ux - dx * o.uy) - o.ht;
    if (a < 0) a = 0;
    if (c < 0) c = 0;
    return Math.sqrt(a * a + c * c);
  }
  // 장판 종류를 자료로 더한다. 이미 있는 이름이면 예외. tick 은 위 자료를 읽는 공통 함수가 만든다
  function addZoneKinds(kinds) {
    for (const name of Object.keys(kinds)) {
      if (zoneKinds[name]) throw new Error('이미 있는 장판 종류입니다: ' + name);
      const K = kinds[name];
      if (!(K.every > 0)) throw new Error('장판 종류에 every 가 필요합니다: ' + name);
    }
    for (const name of Object.keys(kinds)) zoneKinds[name] = Object.assign({}, kinds[name], { tick: dataTick(kinds[name]) });
  }

  // ───────── 작은 곡사 평타의 겹침 잠금 ─────────
  // 엔진은 같은 편의 곡사 폭발을 한 적에게 RULES.skill.aoeLock(15) 스텝에 한 번만 듣게 한다(대포를 겹쳐 쏘지 못하게).
  // 꿀벌지기처럼 여럿이 잇달아 쏘는 작은 곡사는 그 잠금 때문에 서로 헛치고, 같은 편의 큰 곡사(홀씨포, 죽순)까지 막는다.
  // 평타 자료에 lockSteps 가 있으면 그 병사의 평타 포탄에 옮겨 적는다(엔진의 lob 은 이 값을 옮기지 않는다. 포탄은 날아가는 동안 여기를 여러 번 지나므로 떨어지기 전에 적힌다)
  function tickSting(b) {
    for (const s of b.shells) {
      if (s.kind !== 'shell' || s.lockSteps) continue;
      const n = b.units[s.src].def.attack.lockSteps;
      if (n > 0) s.lockSteps = n;
    }
  }
  // 함께 쉬기: u 가 스킬 id 를 썼다. 전장에 있는 같은 사람의 다른 병사가 든 같은 스킬도 steps 스텝 동안 못 쓴다(이미 더 길게 남았으면 그대로).
  // 쿨타임은 전장에 있는 병사만 줄어드니(엔진의 tickTimers) 아직 안 나온 예비대는 건드리지 않는다
  function shareSkill(b, u, id, steps) {
    if (!(steps > 0)) return;
    for (const o of b.live) {
      if (o === u || o.owner !== u.owner) continue;
      for (let i = 0; i < o.skills.length; i++) if (o.skills[i].id === id && o.cds[i] < steps) o.cds[i] = steps;
    }
  }
  // 사람마다 세는 장판(capPer 가 'unit' 이 아닌 것)이 상한까지 찼는가(그 장판을 남길 포탄이 날아가는 중이어도 찬 것으로 친다). 저절로 쓰기가 제 장판을 밀어내지 않게 하려고 본다
  function zoneFull(b, owner, kind) {
    const K = zoneKinds[kind];
    if (!K || !(K.cap > 0) || K.capPer === 'unit') return false;
    let n = 0;
    for (const z of b.patches) if (z.kind === kind && z.owner === owner) n++;
    for (const q of b.shells) if (q.leave && q.leave.zone === kind && q.owner === owner) n++;   // 날아가는 중인 것도 센다(떨어지면 장판이 된다)
    return n >= K.cap;
  }
  // 같은 사람의 다른 병사가 지금 그 스킬을 쓰려는 중인가
  function casting(b, u, id) {
    for (const o of b.live) if (o !== u && o.owner === u.owner && o.job && o.skills[o.castI] && o.skills[o.castI].id === id) return true;
    return false;
  }

  // ───────── 큰 곡사의 저절로 쓰기 ─────────
  // 엔진의 저절로 표(AUTO)는 밖에서 못 더하므로, 스킬 p.autoLob 이 참인 큰 곡사(큰 홀씨, 큰 풍등)는 여기서 고른다.
  // 보이는 적 가운데 최소 사거리와 사거리 사이에 있고, 그 자리 둘레(rOut) 안에 적이 autoCount 이상 모인 곳. 안쪽 원(rIn) 안에 아군이 있으면 쏘지 않는다
  // 엔진의 autoCast 와 같은 틈: 10 스텝마다, 손이 비고 쿨이 찬 유닛, 스킬을 자동으로 켠 사람, 같은 자리에 다시 안 쏜다
  function tickLob(b) {
    for (const u of b.live) {
      if (u.slot < 0 || u.job || (b.now + u.phase) % 10 !== 0) continue;
      if (u.stun > 0 || u.forced || u.fuse >= 0 || u.act === 'windup' || u.order.type === 'move' || u.order.type === 'follow') continue;
      for (let i = 0; i < u.skills.length; i++) {
        const sk = u.skills[i];
        if (!sk.auto || !(sk.p.autoLob || sk.p.autoCover || sk.p.autoHeave) || u.cds[i] > 0 || !b.autoOn(u.owner, u.slot, sk.id) || b.saved(u, i)) continue;   // saved: 사람이 지휘하는 부대는 손으로 쓸 한 명 몫을 남긴다(엔진의 저절로 쓰기와 같은 규칙)
        if (sk.p.autoLob ? autoLob(b, u, i) : sk.p.autoCover ? autoCover(b, u, i) : autoHeave(b, u, i)) break;
      }
    }
  }
  function autoLob(b, u, i) {
    const sk = u.skills[i], p = sk.p, foes = [], mates = [];
    if (p.leave && zoneFull(b, u.owner, p.leave.zone)) return false;   // 사람마다 하나인 장판(벌 떼)이 떠 있으면 저절로 쓰지 않는다
    if (p.leave && zoneKinds[p.leave.zone].capPer !== 'unit' && zoneKinds[p.leave.zone].cap > 0 && casting(b, u, sk.id)) return false;
    for (const o of b.bodies) {
      if (o.guide) continue;
      if (o.team === u.team) { if (o.alive) mates.push(o); continue; }
      if (o.alive && b.visible(u.team, o)) foes.push(o);
    }
    let best = null, bn = 0;
    for (const e of foes) {
      const d = len(e.x - u.x, e.y - u.y);
      if (d < p.minRange || d - e.r > sk.range) continue;
      if (b.autoAt[b.autoKey(u, sk, e.id)] > b.now) continue;
      if (mates.some(function (a) { return len(a.x - e.x, a.y - e.y) - a.r <= p.rIn; })) continue;
      let n = 0;
      for (const o of foes) if (len(o.x - e.x, o.y - e.y) - o.r <= p.rOut) n++;
      if (n >= p.autoCount && n > bn) { bn = n; best = e; }   // 더 많이 모인 쪽, 같으면 번호가 작은 쪽
    }
    if (!best) return false;
    b.autoAt[b.autoKey(u, sk, best.id)] = b.now + sk.windup + 30;
    u.job = { x: best.x, y: best.y, target: -1 }; u.castI = i;
    return true;
  }

  // 가리는 장판(재 구름)의 저절로 쓰기: 스킬 p.autoCover = { count, missing }.
  // 제 사람의 그 장판이 하나도 없고 아무도 쓰려는 중이 아닐 때만, 아직 가려지지 않은 다친 아군(잃은 체력 missing % 이상)이 count 명 넘게 모인 자리에 쓴다(즉시 쓰는 스킬이면 제 둘레에 모였을 때).
  // 이미 가려진 아군은 세지 않으니 덮은 자리에 겹쳐 쓰지 않는다
  function autoCover(b, u, i) {
    const sk = u.skills[i], p = sk.p, C = p.autoCover, hurt = [];
    if (zoneFull(b, u.owner, p.zone) || casting(b, u, sk.id)) return false;
    for (const o of b.bodies) if (o.team === u.team && o.alive && !o.guide && o.coverT < b.now && (o.maxHp - o.hp) * 100 >= o.maxHp * C.missing) hurt.push(o);
    if (hurt.length < C.count) return false;
    if (sk.cast === 'instant') {   // 제 둘레에 두르는 구름: 제 둘레의 수만 센다
      let n = 0;
      for (const o of hurt) if (len(o.x - u.x, o.y - u.y) - o.r <= p.radius) n++;
      if (n < C.count) return false;
      u.job = { x: u.x, y: u.y, target: -1 }; u.castI = i;
      return true;
    }
    let best = null, bn = 0;
    for (const c of hurt) {
      if (len(c.x - u.x, c.y - u.y) > sk.range) continue;
      let n = 0;
      for (const o of hurt) if (len(o.x - c.x, o.y - c.y) - o.r <= p.radius) n++;
      if (n > bn) { bn = n; best = c; }   // 더 많이 모인 쪽, 같으면 번호가 작은 쪽
    }
    if (bn < C.count) return false;
    u.job = { x: best.x, y: best.y, target: -1 }; u.castI = i;
    return true;
  }

  // 함께 드는 스킬(영차)에 지금 손을 보탤 수 있는 같은 사람의 병사들: t 의 몸 가장자리에서 p.reach 칸 안, 그 스킬이 준비됐고, 멈칫하거나 다른 스킬을 쓰는 중이 아닌 같은 병종
  function heavers(b, u, t, sk) {
    const out = [];
    for (const o of b.live) {
      if (o.owner !== u.owner || o.type !== u.type || o.stun > 0 || o.forced) continue;
      if (o !== u && (o.job || (o.act === 'windup' && o.actKind === 'skill'))) continue;
      const i = o.skills.findIndex(function (k) { return k.id === sk.id; });
      if (i < 0 || (o !== u && o.cds[i] > 0)) continue;
      if (len(o.x - t.x, o.y - t.y) - o.r - t.r <= sk.p.reach) out.push(o);
    }
    return out;
  }
  // 들 수 있는 적인가: 길잡이와 공중의 적은 못 들고, 불길이 hot % 넘게 남은 불꽃 병사는 뜨거워서 못 든다
  function canHeave(b, t, p) {
    if (!t || !t.alive || t.guide || t.air) return false;
    return !(t.gk === 'flame' && p.hot > 0 && t.flame * 100 >= b.R.tribe.flame.max * p.hot);
  }
  // 영차의 저절로 쓰기: 스킬 p.autoHeave = { count, price }. 손 닿는 곳의 들 수 있는 적 가운데 값이 price 이상이고, 손을 보탤 병사가 count 명 넘게 모인 적(값이 큰 쪽, 같으면 번호가 작은 쪽)
  function autoHeave(b, u, i) {
    const sk = u.skills[i], p = sk.p, A = p.autoHeave;
    let best = null;
    for (const e of b.bodies) {
      if (e.team === u.team || e.price < A.price || !b.visible(u.team, e) || !canHeave(b, e, p)) continue;
      if (len(e.x - u.x, e.y - u.y) - u.r - e.r > sk.range) continue;
      if (b.autoAt[b.autoKey(u, sk, e.id)] > b.now) continue;
      if (heavers(b, u, e, sk).length < A.count) continue;
      if (!best || e.price > best.price) best = e;
    }
    if (!best) return false;
    b.autoAt[b.autoKey(u, sk, best.id)] = b.now + sk.windup + 30;
    u.job = { x: best.x, y: best.y, target: best.id }; u.castI = i;
    return true;
  }

  // ───────── 돌릴수록 빨라지는 평타 ─────────
  // 병종 자료 whirl: { per, max, rest }. 평타를 한 번 칠 때마다 회전 단이 하나 오르고(max 까지), 단마다 다음 평타가 per 스텝 빨리 나온다.
  // 멈칫하거나 떠밀리면(밀침, 끌려감) 0 단으로 돌아간다. rest 스텝 동안 치지 않아도 0 단이 된다
  function tickWhirl(b) {
    for (const u of b.live) {
      const W = u.def.whirl;
      if (!W || u.guide) continue;
      if (u.stun > 0 || u.forced) { if (u.whirl > 0) dropWhirl(b, u, u.stun > 0 ? 'stun' : 'knock'); u.whirlCd = u.cd; continue; }
      if (u.cd > u.whirlCd) {   // 평타가 방금 나갔다(쿨타임이 다시 찼다)
        if (u.whirl < W.max) { u.whirl++; b.ev({ k: 'whirl', what: 'up', id: u.id, n: u.whirl }); }
        u.cd = Math.max(1, u.cd - W.per * u.whirl);
        u.whirlAt = b.now;
      } else if (u.whirl > 0 && b.now - u.whirlAt > W.rest) dropWhirl(b, u, 'rest');
      u.whirlCd = u.cd;
    }
  }
  function dropWhirl(b, u, why) { b.ev({ k: 'whirl', what: 'drop', id: u.id, n: u.whirl, why: why }); u.whirl = 0; }

  // ───────── 뿌리내림 ─────────
  // 병종 자료 root: { after, weightMult, regenEvery, regenPermille, uproot, zone: { kind, radius }, bark: { after, stacks, regrow } }
  // 사건: { k: 'bark', what: 'on', id, n }(껍질이 n 겹 생겼다), { k: 'bark', what: 'hit', id, n }(불씨를 막고 n 겹 남았다), { k: 'bark', what: 'off', id, why: 'burn' | 'root' }(다 벗겨졌다 / 뿌리가 뽑혀 사라졌다). 유닛 필드 u.bark(남은 겹), u.barkT(마지막으로 벗겨진 스텝)
  const ROOT_DUR = 100000000;   // 뿌리 장판은 뽑히거나 쓰러질 때까지 남는다
  function tickRoot(b) {
    const stop = b.R.move.stopSpeed;
    for (const u of b.live) {
      const R = u.def.root;
      if (!R || u.guide) continue;
      if (u.uprootT > 0) { u.uprootT--; u.rootN = 0; continue; }
      const moving = len(u.vx, u.vy) > stop;
      if (u.rooted) {
        if (moving) { dropRoot(b, u, 'move'); u.uprootT = R.uproot; continue; }
        const frozen = u.rootCold > 0;   // 언 뿌리: 얼어 있는 스텝에는 뿌리로 낫지 못한다
        if (frozen && --u.rootCold === 0) b.ev({ k: 'root', what: 'thaw', id: u.id });
        if (R.regenEvery > 0 && ++u.rootAge % R.regenEvery === 0 && u.chill <= 0 && !frozen && u.hp < u.maxHp) b.addHeal(u, Math.floor(u.maxHp * R.regenPermille / 1000), null);
        // 나무껍질(root.bark: { after, stacks, regrow }): 뿌리내린 지 after 스텝이 지나면 껍질이 stacks 겹 생긴다. 벗겨진 뒤에는 regrow 스텝이 지나야 다시 생긴다
        if (R.bark && !(u.bark > 0) && u.rootAge >= R.bark.after && b.now - u.barkT >= R.bark.regrow) { u.bark = R.bark.stacks; b.barkOn = true; b.ev({ k: 'bark', what: 'on', id: u.id, n: u.bark }); }
        continue;
      }
      if (moving) { u.rootN = 0; continue; }
      if (++u.rootN >= R.after) takeRoot(b, u, R);
    }
  }
  function takeRoot(b, u, R) {
    u.rooted = true; u.rootAge = 0; u.rootW = u.w; u.w = u.w * R.weightMult;
    if (R.zone) u.rootZone = b.addZone(R.zone.kind, u.owner, u.x, u.y, { r: R.zone.radius, dur: ROOT_DUR, follow: u.id }).id;
    b.ev({ k: 'root', what: 'on', id: u.id });
  }
  // 뿌리가 뽑혔거나 쓰러졌다: 무게와 장판이 원래대로
  function dropRoot(b, u, why) {
    if (u.rooted) u.w = u.rootW;
    if (u.rooted && u.rootZone >= 0) { const z = b.patches.find(function (o) { return o.id === u.rootZone; }); if (z) b.removeZone(z, 'root'); }
    const was = u.rooted;
    if (u.bark > 0) { u.bark = 0; u.barkT = NEVER; b.ev({ k: 'bark', what: 'off', id: u.id, why: 'root' }); }   // 뿌리가 뽑히면 껍질도 사라진다(다시 뿌리내리면 after 뒤에 새로 생긴다)
    u.rooted = false; u.rootN = 0; u.rootZone = -1; u.rootAge = 0; u.rootCold = 0;
    if (why === 'fall') u.uprootT = 0;
    if (was) b.ev({ k: 'root', what: 'off', id: u.id, why: why });
  }

  // ───────── 지나간 자국 ─────────
  // 병종 자료 trail: { minSpeed, every, zone, radius, dur }. minSpeed 이상으로 움직인 스텝이 every 번 쌓일 때마다 제자리에 장판을 남긴다
  function tickTrail(b) {
    for (const u of b.live) {
      const T = u.def.trail;
      if (!T || u.guide || len(u.vx, u.vy) < T.minSpeed) continue;
      if (++u.trailN % T.every === 0) b.addZone(T.zone, u.owner, u.x, u.y, { r: T.radius, dur: T.dur, by: u.id });
    }
  }

  // ───────── 불씨 ─────────
  // from: 옮겨붙은 불씨일 때 원래 불씨의 남은 시간(스텝). 옮겨붙은 불씨는 시간을 다시 채우지 않는다.
  //       불씨가 없던 유닛은 그 남은 시간만큼만 타고, 이미 타던 유닛은 겹만 늘고 시간과 붙인 유닛은 그대로다.
  //       (다시 채우면 뭉친 병사들이 서로 옮겨 주며 끝없이 탄다. 2026-12-26 측정에서 불씨를 두 배로 하자 불꽃이 전승했다)
  function addEmber(v, src, n, from) {
    const E = this.R.tribe.ember, body = E.bodyPermille[v.tribe];
    if (!v.alive || !(n > 0) || v.under > 0) return;   // 땅속(두더지)에는 안 붙는다
    if (v.wetT >= this.now) return;   // 비에 젖은 몸에는 불씨가 안 붙는다(옮겨붙는 불씨도)
    if (v.bark > 0) {   // 나무껍질: 붙으려던 불씨의 겹 수만큼 껍질이 벗겨지고 불씨는 안 붙는다. 다 벗겨지면 그다음부터는 그대로 붙는다
      v.bark = Math.max(0, v.bark - n);
      if (v.bark === 0) { v.barkT = this.now; this.ev({ k: 'bark', what: 'off', id: v.id, why: 'burn' }); } else this.ev({ k: 'bark', what: 'hit', id: v.id, n: v.bark });
      return;
    }
    const full = Math.floor(E.dur * (body === undefined ? 1000 : body) / 1000), fresh = !(v.ember > 0);
    if (from === undefined) v.emberT = full;
    else if (fresh) { if (!(from > 0)) return; v.emberT = Math.min(full, from); }
    v.ember = Math.min(E.max, v.ember + n);
    if (from === undefined || fresh) v.emberBy = src ? src.id : -1;
    this.emberOn = true;
  }
  function clearEmber(u) { u.ember = 0; u.emberT = 0; u.emberBy = -1; }
  // 부채질: v 에 붙은 불씨를 곁(ember.fanR 칸)의 같은 편 n 명에게 한 겹씩 옮겨 붙인다. 겹이 다 차지 않은 가까운 순(같으면 번호가 작은 쪽).
  // 옮긴 불씨는 시간을 다시 채우지 않는다(옮겨붙기와 같다). 옮겨 붙은 수를 돌려준다
  function fanEmber(b, v, n) {
    const E = b.R.tribe.ember;
    if (!(v.ember > 0) || !(E.fanR > 0)) return 0;
    const near = [];
    for (const o of b.bodies) { if (o === v || o.team !== v.team || o.under > 0 || o.ember >= E.max) continue; const d = len(o.x - v.x, o.y - v.y); if (d <= E.fanR) near.push({ o: o, d: d }); }
    near.sort(function (x, y) { return x.d - y.d || x.o.id - y.o.id; });
    let k = 0;
    for (const q of near.slice(0, n)) {
      const was = q.o.ember;
      b.addEmber(q.o, v.emberBy >= 0 ? b.units[v.emberBy] : null, 1, v.emberT);
      if (q.o.ember > was) { k++; b.ev({ k: 'ember', what: 'spread', from: v.id, to: q.o.id }); }
    }
    return k;
  }
  function tickEmber(b) {
    const E = b.R.tribe.ember, spread = [];
    for (const u of b.live) {
      if (!(u.ember > 0)) continue;
      if (--u.emberT <= 0) { b.clearEmber(u); continue; }
      if (b.now % E.every !== 0) continue;
      const cold = E.hurtPermille ? E.hurtPermille[u.tribe] : undefined;   // 맞는 몸의 진영에 따른 불씨 피해 배율(‰, 없으면 1000). 눈사람의 찬 몸에서는 불씨가 약하게 탄다
      const src = u.emberBy >= 0 ? b.units[u.emberBy] : null, dmg = cold === undefined ? u.ember * E.per : Math.floor(u.ember * E.per * cold / 1000);
      if (src) b.addDamage(u, dmg, src, 'ember'); else { u.pd += dmg; u.pBy = -1; }   // 붙인 유닛이 없으면 피해만
      if (u.ember < E.spreadAt || b.now - u.emberSpreadT < E.spreadLock) continue;
      let to = null, best = E.spreadR;
      for (const o of b.bodies) {   // 같은 편 가운데 겹이 다 차지 않은 가장 가까운 하나(같으면 번호가 작은 쪽)
        if (o === u || o.team !== u.team || o.under > 0 || o.ember >= E.max) continue;
        const d = len(o.x - u.x, o.y - u.y);
        if (d <= best && (!to || d < best)) { to = o; best = d; }
      }
      if (to) { u.emberSpreadT = b.now; spread.push([u, to]); }
    }
    for (const [u, to] of spread) {   // 한 스텝의 피해가 다 끝난 뒤에 옮긴다. 남은 시간을 넘겨 다시 채우지 않게 한다
      const was = to.ember;
      b.addEmber(to, u.emberBy >= 0 ? b.units[u.emberBy] : null, 1, u.emberT);
      if (to.ember > was) b.ev({ k: 'ember', what: 'spread', from: u.id, to: to.id });   // 화면용: 옮겨붙은 순간(준 병사 → 받은 병사)
    }
  }

  // ───────── 한 줄 치기(손으로 겨누는 방향 스킬의 공용 틀) ─────────
  // u 에서 (tx, ty) 쪽으로 p.range 칸, 너비 p.width 안의 적 모두에게 피해(p.damage 가 있으면)와 뒷일을 준다. 밀림은 줄의 방향으로. 맞은 번호들을 돌려준다
  // 꿰뚫는 탄(pierce)은 뒷일이 처음 맞은 적에게만 들어가서, 줄 전체에 뒷일을 주는 스킬은 이 틀을 쓴다
  function strikeLine(u, tx, ty, p, name, effects) {
    const b = this, ids = [], half = p.width / 2;
    b.face(u, tx, ty);
    const dx = u.fx, dy = u.fy;
    b.expose(u);
    b.from = name;
    for (const e of b.live) {
      if (e.team === u.team || e.air) continue;
      const x = e.x - u.x, y = e.y - u.y, along = x * dx + y * dy, side = y * dx - x * dy;
      if (along <= 0 || along > p.range + u.r + e.r || (side < 0 ? -side : side) > half + e.r) continue;
      if (p.damage) b.addDamage(e, b.harm(u, e, p.damage, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', p.damage);
      b.addEffects(e, effects, dx, dy, u);
      ids.push(e.id);
    }
    b.from = '';
    b.ev({ k: 'line', kind: name, id: u.id, team: u.team, x: u.x, y: u.y, dx: dx, dy: dy, r: p.range + u.r, w: half, ids: ids });   // r 줄의 길이(쓴 병사의 가운데에서), w 반너비
    return ids;
  }

  // ───────── 되살아남 ─────────
  // 방금 쓰러진 유닛 u 의 자리에 장판(kind)을 두고 유닛 번호를 적어 둔다. p: { r, dur, hpPermille, trample }(빠진 것은 RULES.tribe.rise). 못 두면 null
  // 장판이 until 까지 남으면 u 가 그 자리에서 일어난다. burn, clear, 밟힘으로 지워지면 못 일어난다. 영웅과 길잡이, 이미 한 번 일어난 유닛, 다시 뭉치는 눈으로 돌아온 유닛은 못 둔다
  function plantSeed(u, kind, p) {
    if (u.alive || u.guide || u.hero || u.rose || u.again || u.inReserve) return null;
    const q = Object.assign({}, this.R.tribe.rise, p), z = this.addZone(kind, u.owner, u.x, u.y, q);
    z.rise = { unit: u.id, hpPermille: q.hpPermille, trample: q.trample, tr: 0 };
    u.sprouting = true;   // 되살아나길 기다리는 중(화면과 대전이 읽는다. 졌다는 판정은 읽지 않는다)
    return z;
  }
  function endRise(b, z, why) {
    const u = b.units[z.rise.unit];
    u.sprouting = false;
    if (b.standing[u.team] === 0 && !b.hasReserve(u.team)) return;   // 병사를 다 잃어 진 편은 되살아나지 못한다(셋 이상이 싸울 때)
    if (why !== 'time' || b.over || u.alive || u.rose) return;
    rise(b, u, z);
  }
  // 영웅과 길잡이의 revive(p, g) 길을 따르되 예비대 함수는 부르지 않는다
  function rise(b, u, z) {
    u.alive = true; u.rose = true; u.x = z.x; u.y = z.y;
    u.hp = Math.max(1, Math.floor(u.maxHp * z.rise.hpPermille / 1000));
    b.freshen(u);
    u.target = -1; u.lastHurt = u.lastAct = NEVER; u.hurtT = NEVER; u.shotT = NEVER; u.locks.fill(0); u.pile = 0; u.pileT = 0; u.gone = false; u.drumBar = 0; u.cd = 0; u.actT = 0;
    u.pd = u.inst = u.ph = 0; u.pBy = -1; u.healBy = null;
    u.vx = u.vy = 0; u.rp = ''; u.ramT = -1; u.tired = 0; u.tiredNext = false; u.spurT = 0; u.sprayT = 0; u.atk = u.def.attack;
    b.clearEmber(u);
    b.replaceOrder(u, { type: 'idle' });
    b.settle(u);
    b.refreshLive();
    b.callHooks('spawn', u);
    b.ev({ k: 'rise', id: u.id, zone: z.id, x: u.x, y: u.y });
  }

  SB.extend({
    tribes: ['fire', 'sprout', 'human'],
    hooks: { player: onPlayer, unit: onUnit, spawn: onSpawn, tick: onTick, hit: onHit, speed: onSpeed, fall: onFall, hash: onHash, observe: onObserve, effects: onEffects, land: onLand, heal: onHeal },
    methods: {
      inFight: function (u) { return this.now - u.fought <= this.R.tribe.combatWindow; },
      strikeLine: strikeLine,
      addZone: addZone, removeZone: removeZone, zoneInside: zoneInside, burnZonesAt: burnZonesAt, clearZonesAt: clearZonesAt,
      addEmber: addEmber, clearEmber: clearEmber, plantSeed: plantSeed, fanEmber: function (v, n) { return fanEmber(this, v, n); }, shareSkill: function (u, id, steps) { shareSkill(this, u, id, steps); },
      heavers: function (u, t, sk) { return heavers(this, u, t, sk); }, canHeave: function (t, p) { return canHeave(this, t, p); },
      dropWhirl: function (u, why) { if (u.whirl > 0) dropWhirl(this, u, why); }
    }
  });

  const api = { zoneKinds: zoneKinds, addZoneKinds: addZoneKinds, mult: mult, boxDist: boxDist };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SnowTribes = api;
})(typeof window !== 'undefined' ? window : null);
