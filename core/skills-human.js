// Jury Snow! 인간 진영의 스킬 열일곱과 장판 종류 넷(docs/rts/roster-human.md). 수치는 core/units-human.js 의 자료에 있다
// - 브라우저: <script src="core/tribes.js"> 다음에 이 파일. node: require('./skills-human.js') 한 줄이면 앞의 것까지 읽는다
// - 스크립트 순서: units.js, units-tribes.js, units-human.js, battle.js, tribes.js, skills-human.js, ... (다른 진영의 skills 파일 뒤에 둔다: kno 를 안 적은 장판 종류는 등록 차례가 곧 hash 에 들어가는 번호다)
// - "다 덤벼!", 산책꾼의 쫓기, "물어 와!" 뒤에 함께 달려들기는 battle.js 의 걸이 prey(지금 이 병사가 치도록 붙잡힌 적)를 쓴다
// - 화면용 사건(판정과 hash 에는 닿지 않는다): { k: 'dare', id, team, x, y, r, dur, ids }, { k: 'plow', what: 'push'(id, x, y, dx, dy, dist) | 'hit'(id, ids) | 'clear'(id, x, y, zones, walls, pits, fences, balls) },
//   { k: 'bump', id, to, x, y, dx, dy, push, back, hard }(닭싸움꾼이 받음. push 적이 밀리는 칸, back 제가 물러나는 칸, hard 힘껏 받기),
//   { k: 'hat', what: 'mute'(id, to, dur) | 'take'(id, to, n) | 'whirl'(id, x, y, n, r, dur) | 'spin'(id, x, y, r, ids) | 'end'(id) | 'lose'(id, n, why: 'fall'|'time') },
//   { k: 'redLight', id, team, x, y, r, dur, ids }(술래가 돌아봄. dur 는 굳는 스텝), { k: 'streak', id, x, y, n }(투호꾼이 같은 자리에 겹쳐 넣음),
//   { k: 'top', what: 'whip'(id, zone, x, y, n) | 'king'(id, zone, x, y, ids) }(팽이를 채찍질함, 왕팽이가 튕겨 냄), { k: 'ambush', id, to }(숨어 있다 나와 첫 타를 맞힘), { k: 'found', id, to, x, y, r, hidden, ids }(찾았다!),
//   { k: 'dog', what: 'go'(id, x, y, tx, ty, t) | 'back'(id, to, x, y, t, dur) }(물어 와!. dur 는 곁의 아군이 함께 달려드는 스텝), { k: 'yut', id, team, x, y, r, n, next, dur, ids }(말 달리기), { k: 'tug', id, x, y, dx, dy, len, ids, ours, theirs }(줄다리기).
//   숨바꼭질꾼이 숨고 나오는 것은 엔진의 사건 dig 를 그대로 쓴다
// - 유닛의 상태: u.hats(모은 모자), u.hatT(이 스텝까지 회오리), u.hatN(회오리에 쓴 모자), u.bumpN(받기까지 센 타), u.potN(같은 자리에 겹친 수), u.redT·u.redP(술래에게 걸려 이 스텝까지 굳음, 그동안 더 아픈 만큼),
//   u.stillN(가만히 있은 스텝), u.hidT(몰래 나온 스텝), u.preyId·u.preyT(먼저 칠 적), u.yut(다음에 쓸 끗), u.yutSeed, u.yutT·u.yutN·u.yutS·u.yutP(말 달리기를 받는 중), 팽이 장판의 whips(채찍질 수)
// - 정수 사칙연산과 제곱근만 쓴다(삼각함수, Math.random, Date 금지)
(function (root) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const SB = isNode ? require('./battle.js') : root.SnowBattle;
  const ST = isNode ? require('./tribes.js') : root.SnowTribes;
  const SU = isNode ? require('./units-human.js') : root.SnowUnits;
  const len = SB.util.len, edge = SB.util.edge, SPS = SB.util.SPS;
  const NEVER = -9999;

  // ───────── 다 덤벼! ─────────
  // 붙잡힌 적(daredT, daredBy)이 골목대장을 치게 한다. 골목대장이 쓰러졌거나 때가 지났으면 없다. 닿을 수 있는지는 엔진(preyOf)이 본다
  function prey(b, u) {
    const t = b.dareOn && u.daredT >= b.now ? b.units[u.daredBy] : null;
    if (t && t.alive) return t;
    // 개는 움직이는 적을 먼저 문다. 물려 온 적에게는 곁의 아군도 함께 달려든다(preyT 까지). 손으로 고른 대상은 그대로 친다
    return b.chaseOn && u.preyId >= 0 && (u.def.chase || u.preyT >= b.now) && u.order.type !== 'attack' ? b.units[u.preyId] : null;
  }
  // 외친 골목대장은 덜 맞는다
  function onHit(b, v, dmg, src, how) {
    if (src.team === v.team) return dmg;
    if (b.redOn && v.redT > b.now && v.stun > 0) dmg = Math.floor(dmg * (1000 + v.redP) / 1000);   // 술래에게 걸려 굳은 동안
    return onHitThird(b, v, b.dareOn && v.dareT >= b.now ? Math.floor(dmg * (1000 - v.dareCut) / 1000) : dmg, src, how);
  }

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
    onTickMore(b);
    if (!b.dozers || !b.dozers.length) return;
    const keep = [];
    for (const f of b.dozers) {
      const u = b.units[f.id];
      if (!u.alive || cutShort(u, f)) continue;
      doze(b, u, f);
      if (u.forced && u.forced.name === 'bulldoze') keep.push(f);
    }
    b.dozers = keep;
  }

  // ───────── 닭싸움꾼 ─────────
  // 합 push 칸을 두 몸의 무게로 나눈다. 가벼운 쪽이 더 멀리 간다
  function share(u, e, push) { return { to: push * u.w / (u.w + e.w), back: push * e.w / (u.w + e.w) }; }
  // 평타의 받기: 맞힌 타를 세어 every 번째에 서로 밀린다. 멈칫 중이거나 막 풀린 적은 안 밀리지만 저는 물러난다
  function bump(b, v, P, by) {
    if (++by.bumpN < P.every) return;
    by.bumpN = 0;
    const dx = v.x - by.x, dy = v.y - by.y, far = share(by, v, P.push);
    b.addEffects(v, { knock: far.to * v.w / b.R.status.knockRefWeight, stun: P.stun }, dx, dy, by);
    b.push(by, -dx, -dy, far.back);
    b.ev({ k: 'bump', id: by.id, to: v.id, x: v.x, y: v.y, dx: dx, dy: dy, push: far.to, back: far.back, hard: false });
  }
  // u 가 (f.dx, f.dy) 쪽으로 가면서 reach 칸 안에 처음 닿은 적 하나(뒤에 있는 적은 뺀다)
  function firstTouch(b, u, f, reach) {
    let to = null, near = reach;
    for (const e of b.bodies) {
      if (e.team === u.team || e.air) continue;
      const d = edge(u, e);
      if (d > near || (to && d >= near) || (e.x - u.x) * f.dx + (e.y - u.y) * f.dy <= 0) continue;
      near = d; to = e;
    }
    return to;
  }
  // 힘껏 받기에 함께 뛰어들 병사: gangReach 칸 안에서 가까운 차례로, 제 스킬이 준비된 닭싸움꾼을 이끈 병사까지 gang 명(판을 안 바꾼다. 화면도 b.kneeGang 으로 읽는다)
  // 이끈 병사와 다른 명령으로 지키거나 딴 데로 걸어가던 병사는 뺀다(뒤로 뺀 병사를 도로 끌어들이지 않게)
  function kneeGang(b, u, sk) {
    const p = sk.p, near = [];
    for (const e of b.live) {
      if (e === u || e.owner !== u.owner || e.type !== u.type || e.stun > 0 || e.forced || e.air || edge(u, e) > p.gangReach) continue;
      if (e.job || (e.act === 'windup' && e.actKind === 'skill') || (e.order.type !== u.order.type && (e.order.type === 'move' || e.order.type === 'hold'))) continue;
      const i = e.skills.findIndex(function (k) { return k.id === sk.id; });
      if (i >= 0 && e.cds[i] <= 0) near.push({ e: e, i: i, d: edge(u, e) });
    }
    near.sort(function (m, n) { return m.d - n.d || m.e.id - n.e.id; });
    return near.slice(0, p.gang - 1);
  }
  // 힘껏 받기의 한 스텝: 앞에서 처음 닿은 적 하나를 날려 보내고 저는 튕겨 나온다. 참이면 끝났다
  function knee(b, u, f) {
    const p = f.p, to = firstTouch(b, u, f, p.reach);
    if (!to) return !(u.forced && u.forced.name === 'kneeBump');
    const far = share(u, to, p.push);
    b.addDamage(to, b.harm(u, to, p.damage, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', p.damage);
    b.addEffects(to, { stun: p.stun, pull: { dist: far.to, steps: p.steps, dx: f.dx, dy: f.dy, bump: { base: p.crash, stun: p.crashStun, src: u } } }, f.dx, f.dy, u);
    const back = far.back * p.brace / 1000;   // 힘껏 받을 때는 버티고 선다
    b.push(u, -f.dx, -f.dy, back, p.steps);
    u.struck = b.now;
    b.ev({ k: 'bump', id: u.id, to: to.id, x: to.x, y: to.y, dx: f.dx, dy: f.dy, push: far.to, back: back, hard: true });
    return true;
  }

  // ───────── 넉가래꾼 ─────────
  // 쭉 밀기의 한 스텝: 앞에 새로 닿은 적을 남은 길만큼 함께 싣고 간다(한 번씩). 참이면 끝났다
  function shove(b, u, f) {
    const p = f.p, on = !!u.forced && u.forced.name === 'longPush', left = on ? u.forced.left - 1 : 0, ids = [];
    for (const e of b.live) {
      if (e.team === u.team || e.air || f.hits.indexOf(e.id) >= 0) continue;
      const x = e.x - u.x, y = e.y - u.y, ahead = x * f.dx + y * f.dy;
      if (ahead <= 0 || ahead > u.r + e.r + p.reach || Math.abs(y * f.dx - x * f.dy) > p.width / 2 + e.r) continue;
      f.hits.push(e.id); ids.push(e.id);
      const far = left * f.step * (e.w > p.heavyWeight ? p.heavyPermille : 1000) / 1000;
      b.addDamage(e, b.harm(u, e, p.damage, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', p.damage);
      b.addEffects(e, Object.assign({ slow: p.slow, slowDur: left + p.slowDur }, far > 0 ? { stun: left + p.tail, pull: { dist: far, steps: left, dx: f.dx, dy: f.dy } } : { stun: p.tail }), f.dx, f.dy, u);
    }
    if (ids.length) { u.struck = b.now; b.ev({ k: 'plow', what: 'hit', id: u.id, ids: ids }); }
    clearAround(b, u, p.reach, false);
    return !on;
  }

  // ───────── 기마전 기수 ─────────
  // 모자를 뺏긴 적은 dur 스텝 동안 스킬을 못 쓰고, 풀린 뒤 ward 스텝은 다시 안 걸린다(엇박 북과 같은 상태 muteT, muteBar).
  // 맞은 스텝이 아니라 다음 스텝에 한꺼번에 건다. 바로 걸면 같은 스텝에 나갈 스킬이 병사 번호 차례에 따라 끊기거나 나간다
  function snatchAll(b) {
    const list = b.snatches;
    b.snatches = [];
    for (const o of list) {
      const e = b.units[o.id], P = o.p;
      if (!e.alive || e.guide || !e.skills.length || e.muteBar > b.now) continue;
      if (e.act === 'windup' && e.actKind === 'skill') b.dropWindup(e, 'half');
      if (e.beat > 0) b.cutBeat(e);
      for (let i = 0; i < e.cds.length; i++) if (e.cds[i] < P.dur) e.cds[i] = P.dur;
      e.muteT = P.dur; e.muteBar = b.now + P.dur + P.ward;
      b.ev({ k: 'hat', what: 'mute', id: o.by, to: e.id, dur: P.dur });
    }
  }
  function loseHats(b, u, why) {
    if (!u.hats) return;
    b.ev({ k: 'hat', what: 'lose', id: u.id, n: u.hats, why: why });
    u.hats = 0;
  }
  // 쓰러진 적 u 의 모자는 쓰러뜨린 기수가, 아니면 reach 칸 안에서 가장 가까운 기수가 줍는다. 다 찼거나 회오리를 도는 기수는 건너뛴다
  function takeHat(b, u, by) {
    let best = null, bd = 0;
    for (const o of b.live) {
      const H = o.def.hats;
      if (!H || !o.alive || o.team === u.team || o.hatT >= b.now || o.hats >= H.max) continue;
      const d = o === by ? -99 : edge(o, u);
      if (d <= H.reach && (!best || d < bd)) { best = o; bd = d; }
    }
    if (!best) return;
    best.hats++; best.hatAt = b.now;
    b.ev({ k: 'hat', what: 'take', id: best.id, to: u.id, n: best.hats });
  }
  // 회오리의 한 스텝: every 스텝마다 둘레의 적을 친다. 참이면 끝났다
  function whirl(b, u, f) {
    const p = f.p, r = p.radius + p.radiusPer * u.hatN;
    if (b.now > u.hatT) { b.ev({ k: 'hat', what: 'end', id: u.id }); return true; }
    if (f.n++ % p.every !== 0) return false;
    const base = p.damage + p.damagePer * u.hatN, ids = [];
    for (const w of b.nearMarks(u, r)) b.damageWall(w, 1, u.id);   // 미끼는 드러난다
    for (const e of b.live) {
      if (e.team === u.team || e.air || edge(u, e) > r) continue;
      b.addDamage(e, b.harm(u, e, base, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', base);
      b.snatches.push({ id: e.id, by: u.id, p: { dur: p.mute, ward: p.ward } });
      ids.push(e.id);
    }
    if (ids.length) b.expose(u);
    b.ev({ k: 'hat', what: 'spin', id: u.id, x: u.x, y: u.y, r: r + u.r, ids: ids });
    return false;
  }

  // ───────── 무궁화 술래 ─────────
  // 제 몸을 움직이는 중인가: 걷거나, 치거나 던지거나 스킬을 쓰는 중(선딜과 후딜). 밀려나거나 뛰어오르거나 멈칫한 몸은 아니다
  function stirred(b, e) { return !e.air && !e.forced && e.stun <= 0 && (e.act !== '' || len(e.vx, e.vy) > b.R.move.stopSpeed); }

  // ───────── 투호꾼 ─────────
  // 곧 떨어질 평타 화살이 제 앞의 화살과 같은 자리면 겹친 만큼 더 아프게 한다. 폭발은 피해를 준 뒤에야 걸이를 부르므로 떨어지기 직전(걸이 tick)에 고친다
  function streak(b) {
    for (const s of b.shells) {
      if (s.t > 0 || s.kind !== 'shell') continue;
      const u = b.units[s.src], P = u.def.attack.streak;
      if (!P) continue;
      u.potN = b.now - u.potT <= P.rest && len(s.x - u.potX, s.y - u.potY) <= P.radius ? Math.min(P.max, u.potN + 1) : 0;
      u.potX = s.x; u.potY = s.y; u.potT = b.now;
      if (!u.potN) continue;
      s.base = s.base * (1000 + P.step * u.potN) / 1000;
      b.ev({ k: 'streak', id: u.id, x: s.x, y: s.y, n: u.potN });
    }
  }

  // 달리고 있는 일 하나씩: 살아 있는 병사만 잇는다. 달리기(run)의 멈칫은 cutShort 가 가리므로, 제 힘으로 끝난 그 스텝에 멈칫해도 끝의 효과가 난다(회오리는 멈칫해도 돈다)
  // 달리기가 끊겼나: 제 미끄러짐(run)이 아직 덜 끝났는데(done 은 엔진이 제 힘으로 끝낸 표시) 남의 밀림이나 멈칫으로 바뀌었거나 사라졌다. 끊기면 끝의 효과(드러내기, 받기, 싣기)도 없다
  function cutShort(u, o) { return !!o.run && u.forced !== o.run && !o.run.done; }
  function runAll(b, list, f, through) { return list.filter(function (o) { const u = b.units[o.id]; return u.alive && (through || o.run || u.stun <= 0) && !cutShort(u, o) && !f(b, u, o); }); }
  // 둘째 묶음의 한 스텝. 그 병종이 있는 판에서만 돈다(표시는 onUnit 이 켠다)
  function onTickMore(b) {
    if (b.hatOn) {
      if (b.snatches.length) snatchAll(b);
      if (b.whirls.length) b.whirls = runAll(b, b.whirls, whirl, true);
      for (const u of b.live) { const H = u.def.hats; if (H && H.keep > 0 && u.hats && b.now - u.hatAt >= H.keep) loseHats(b, u, 'time'); }
    }
    if (b.knees && b.knees.length) b.knees = runAll(b, b.knees, knee, false);
    if (b.shoves && b.shoves.length) b.shoves = runAll(b, b.shoves, shove, false);
    if (b.potOn && b.shells.length) streak(b);
    onTickThird(b);
  }
  function onEffects(b, v, h, by) {
    if (!by || by.team === v.team) return;
    if (h.bump) bump(b, v, h.bump, by);
    if (h.snatch) b.snatches.push({ id: v.id, by: by.id, p: h.snatch });
    if (h.top) spin(b, v, h.top, by);
  }
  // 회오리를 도는 동안 걸음이 빠르다
  function onSpeed(b, u, v) { return onSpeedThird(b, u, b.hatOn && u.hatT >= b.now ? v * u.hatP / 1000 : v); }
  // 쓰러졌다: 쌓은 것이 사라지고, 쓰러뜨린 기마전 기수는 모자를 하나 얻는다(회오리를 도는 동안은 못 얻는다)
  function onFall(b, u, by) {
    if (b.hatOn) {
      loseHats(b, u, 'fall');
      u.hatT = NEVER;
      if (!u.guide) takeHat(b, u, by);
    }
    u.bumpN = 0; u.potN = 0; u.potT = NEVER;
  }

  // ───────── 셋째 묶음(2026-12-30) ─────────
  // ── 팽이꾼
  // 평타가 v 에 맞았다: 그 자리에 팽이를 남긴다. 제 팽이 곁이면 새로 두지 않고 채찍질한다
  function spin(b, v, P, by) {
    const z = b.patches.find(function (o) { return o.kind === P.zone && o.by === by.id; });
    if (z && len(z.x - v.x, z.y - v.y) <= P.near) {
      z.until = Math.min(b.now + P.max, z.until + P.whip);
      if (z.whips < P.times) z.whips++;
      b.ev({ k: 'top', what: 'whip', id: by.id, zone: z.id, x: z.x, y: z.y, n: z.whips });
      return;
    }
    b.addZone(P.zone, by.owner, v.x, v.y, { r: P.radius, dur: P.dur, by: by.id }).whips = 0;
  }
  function topTick(b, z, inside) {
    const F = ST.zoneKinds.top.foes, by = b.units[z.by];
    for (const e of inside) if (e.team !== z.team && !e.guide) b.addDamage(e, F.hurt + F.more * z.whips, by, 'zone');
  }
  // 왕팽이: 닿은 적을 치고, 걷던 적은 온 쪽으로 서 있던 적은 바깥으로 튕겨 낸다. 팽이 밖으로 나갈 만큼만 민다
  function kingTick(b, z, inside) {
    const p = z.p.spin, by = b.units[z.by], ids = [];
    for (const e of inside) {
      if (e.team === z.team || e.guide || e.air) continue;
      const ax = e.x - z.x, ay = e.y - z.y, walk = !e.forced && len(e.vx, e.vy) > b.R.move.stopSpeed;
      let dx = walk ? -e.vx : ax, dy = walk ? -e.vy : ay;
      const d = len(dx, dy);
      if (d < 0.01) { dx = z.p.dx; dy = z.p.dy; } else { dx /= d; dy /= d; }
      const on = ax * dx + ay * dy, R = z.r + e.r + p.out, far = Math.min(p.most, Math.sqrt(Math.max(0, on * on + R * R - ax * ax - ay * ay)) - on);
      b.addDamage(e, b.harm(by, e, p.damage, p.dtype, b.dmgBuff(by), false, 1, 1), by, 'skill', p.damage);
      b.addEffects(e, { stun: p.stun, pull: { dist: far * (e.w > p.heavyWeight ? p.heavyPermille : 1000) / 1000, steps: p.steps, dx: dx, dy: dy } }, dx, dy, by);
      ids.push(e.id);
    }
    if (ids.length) b.ev({ k: 'top', what: 'king', id: z.by, zone: z.id, x: z.x, y: z.y, ids: ids });
  }

  // ── 숨바꼭질꾼
  // 적에게 드러나 있나. 두 편이면 reveal 이고, 편이 셋 이상이면 편마다 따로 센다(told: 그 편에게 이 스텝까지 보인다. v31.2 부터)
  function shown(b, u) { return u.reveal > 0 || (!!u.told && u.told.some(function (t) { return t > b.now; })); }
  // 숨은 동안의 한 스텝: 맞으면 들키고, 스킬을 시켰거나 (명령 없이 서 있을 때) 적이 코앞에 오면 뛰쳐나온다. u.hidT 는 마지막으로 몰래 숨어 있던 스텝이다
  function lurk(b, u, H) {
    if (b.now - u.lastHurt <= 1) { u.hidT = NEVER; b.undig(u, 'found'); return; }
    u.hidT = shown(b, u) ? NEVER : b.now;
    if (u.job) { b.undig(u, 'pop'); return; }
    if (u.order.type !== 'idle') return;
    if (b.nearMarks(u, H.near).length || b.bodies.some(function (e) { return e.team !== u.team && !e.guide && edge(u, e) <= H.near && b.visible(u.team, e); })) b.undig(u, 'pop');
  }
  function hideOne(b, u, H) {
    if (u.dug > 0) { lurk(b, u, H); return; }
    if (u.stun > 0 || u.forced) u.hidT = NEVER;   // 밀리거나 멈칫해서 나온 것은 덮치기가 아니다
    const calm = (u.order.type === 'idle' || u.order.type === 'hold') && !u.job && !u.then && !u.pending && !u.queue.length && !u.forced && u.stun <= 0 && u.act === '' && len(u.vx, u.vy) <= b.R.move.stopSpeed && b.now - Math.max(u.lastHurt, u.lastAct) > 1;
    u.stillN = calm ? u.stillN + 1 : 0;
    if (u.stillN < H.after) return;
    u.stillN = 0; u.dug = 1; u.dugP = H; u.pop = 0; u.vx = u.vy = 0; u.reveal = 0; u.target = -1;
    if (u.told) u.told.fill(0);
    b.ev({ k: 'dig', what: 'in', id: u.id, x: u.x, y: u.y });
  }
  function ambush(b, u) { return u.def.hide && b.now - u.hidT <= u.def.hide.fresh; }
  // 찾았다!의 한 스텝: 처음 닿은 적을 덮치고 그 자리에 선다. 닿았거나 다 뛰었으면 둘레의 숨은 적(덤불 속 포함)을 드러내고 멈칫·느려짐을 건다. 참이면 끝났다
  function pounce(b, u, f) {
    const p = f.p, to = firstTouch(b, u, f, p.reach), on = !!u.forced && u.forced.name === 'foundYou', h = f.hidden ? p.hidden : null;
    if (!to && on) return false;
    if (to) {
      const base = h ? p.damage * h.permille / 1000 : p.damage;
      b.addDamage(to, b.harm(u, to, base, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', base);
      b.addEffects(to, { stun: h ? h.stun : p.stun }, f.dx, f.dy, u);
      if (on) u.forced = null;
      u.struck = b.now;
    }
    const S = p.reveal, ids = [];
    // 미끼도 들킨다. 덤불 속의 미끼는 멀리서 안 보이므로(marks) 보이는 것만 고르지 않고 둘레 안의 것을 모두 본다
    for (const w of b.decoys.filter(function (w) { return w.team !== u.team && w.alive && b.broken.indexOf(w) < 0 && edge(u, w) <= S.radius; })) b.damageWall(w, 1, u.id);
    for (const e of b.bodies) {
      if (e.team === u.team || edge(u, e) > S.radius) continue;
      // 숨은 적: 은신, 숨기, 땅속, 그리고 덤불 속에 있으면서 이 스킬을 쓴 순간 우리 편에게 보이지 않던 적(f.seen 에 없는 적)
      if (!((e.stealth && e.stealth.on) || e.dug > 0 || e.under > 0 || (e.bush >= 0 && f.seen.indexOf(e.id) < 0))) continue;
      if (e.under > 0) b.digUp(e, u); else if (e.dug > 0) b.undig(e, 'found');
      b.addEffects(e, { reveal: S.dur, stun: S.stun, slow: S.slow, slowDur: S.slowDur }, 0, 0, u);   // 들킨 적은 놀라 멈칫하고 한동안 느려진다
      ids.push(e.id);
    }
    b.ev({ k: 'found', id: u.id, to: to ? to.id : -1, x: u.x, y: u.y, r: S.radius + u.r, hidden: !!h, ids: ids });
    return true;
  }

  // ── 강아지 산책꾼
  // 움직이는 중인가: 제 발로 걷거나, 밀려나는 중이거나
  function stirring(e, min) { return !e.air && (!!e.forced || (e.stun <= 0 && len(e.vx, e.vy) >= min)); }
  // 쫓을 적을 고른다: 쫓던 적이 멈춘 지 hold 스텝이 안 됐으면 그대로, 아니면 움직이는 가장 가까운 적
  function sniff(b, u, C) {
    const t = u.preyId >= 0 ? b.units[u.preyId] : null;
    if (t && t.alive && b.visible(u.team, t) && edge(u, t) <= C.see) {
      if (stirring(t, C.min)) u.preyT = b.now;
      if (b.now - u.preyT <= C.hold) return;
    }
    u.preyId = -1;
    if ((b.now + u.phase) % 5 !== 0) return;
    let best = null, bd = C.see;
    for (const e of b.bodies) {
      if (e.team === u.team || e.guide || !stirring(e, C.min)) continue;
      const d = edge(u, e);
      if (d > bd || (best && d >= bd) || !b.visible(u.team, e)) continue;
      best = e; bd = d;
    }
    if (best) { u.preyId = best.id; u.preyT = b.now; }
  }
  // 물어 와!의 한 스텝: 개가 공 쪽으로 달린다. 지나는 길의 적은 한 번씩 물린다. 공 자리에 닿거나 적의 벽·바위에 막히면 곁의 적 하나를 물고 온다. 참이면 끝났다
  function runDog(b, u, f) {
    const p = f.p, go = Math.min(p.speed / SPS, f.left);
    f.x += f.dx * go; f.y += f.dy * go; f.left -= go;
    for (const e of b.live) {
      if (e.team === u.team || e.air || e.guide || f.hits.indexOf(e.id) >= 0 || len(e.x - f.x, e.y - f.y) > p.width / 2 + e.r) continue;
      f.hits.push(e.id);
      b.addDamage(e, b.harm(u, e, p.damage, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', p.damage);
      b.addEffects(e, { slow: p.slow, slowDur: p.slowDur }, f.dx, f.dy, u);
    }
    const shut = b.walls.some(function (w) { return w.team !== u.team && !w.open && boxDist(w, f.x, f.y) <= 0.1; }) || b.rocks.some(function (o) { return boxDist(o, f.x, f.y) <= 0; });
    if (f.left > 0.001 && !shut) return false;
    let to = null, near = p.radius;
    for (const e of b.bodies) {
      if (e.team === u.team || e.air || e.guide) continue;
      const d = len(e.x - f.x, e.y - f.y) - e.r;
      if (d > near || (to && d >= near)) continue;
      near = d; to = e;
    }
    if (to) {
      const dx = u.x - to.x, dy = u.y - to.y, far = Math.min(p.pull * (to.w > p.heavyWeight ? p.heavyPermille : 1000) / 1000, len(dx, dy) - u.r - to.r - 0.2);
      b.addDamage(to, b.harm(u, to, p.bite, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', p.bite);
      b.addEffects(to, far > 0 ? { stun: p.steps + p.tail, pull: { dist: far, steps: p.steps, dx: dx, dy: dy } } : { stun: p.tail }, dx, dy, u);
      // 물려 온 적에게 개와 곁의 아군이 함께 달려든다(prey). 손으로 대상을 고른 병사는 그대로 둔다
      for (const a of b.live) if (a.team === u.team && !a.guide && (a === u || edge(a, u) <= p.gang.radius)) { a.preyId = to.id; a.preyT = b.now + p.gang.dur; }
    }
    u.cd = Math.max(u.cd, p.steps);   // 개가 돌아올 때까지는 못 문다
    b.ev({ k: 'dog', what: 'back', id: u.id, to: to ? to.id : -1, x: f.x, y: f.y, t: p.steps, dur: p.gang.dur });
    return true;
  }

  // ── 윷놀이 할머니
  // 다음 끗을 던져 둔다. 씨앗을 mulberry32 의 걸음만큼 옮겨 가므로 한 발생기를 이어 쓰는 것과 같다
  function throwYut(u) {
    const odds = u.def.yut.odds, r = Math.floor(SB.util.mulberry32(u.yutSeed)() * 16);
    let n = 0, sum = odds[0];
    while (r >= sum && n < odds.length - 1) sum += odds[++n];
    u.yutSeed = (u.yutSeed + 0x6D2B79F5) >>> 0;
    u.yut = n + 1;
  }
  // 첫 스텝에 한 번: 판의 시드가 흔들어 놓은 시작 자리들로 씨앗을 만든다(엔진은 시드를 판에 남기지 않는다)
  function seedYut(b) {
    let h = 7;
    for (const u of b.units) h = (h * 31 + Math.floor(u.x * 4096) * 17 + Math.floor(u.y * 4096)) >>> 0;
    b.yutRoot = h;
    for (const u of b.units) if (u.def.yut) { u.yutSeed = (h + u.id * 40503) >>> 0; throwYut(u); }
  }

  // 셋째 묶음의 한 스텝. 그 병종이 있는 판에서만 돈다(표시는 onUnit 이 켠다)
  function onTickThird(b) {
    if (b.hideOn) for (const u of b.live) if (u.def.hide) hideOne(b, u, u.def.hide);
    if (b.chaseOn) for (const u of b.live) if (u.def.chase) sniff(b, u, u.def.chase);
    if (b.finds && b.finds.length) b.finds = runAll(b, b.finds, pounce, false);
    if (b.dogs && b.dogs.length) b.dogs = runAll(b, b.dogs, runDog, true);
    if (!b.yutOn) return;
    if (b.yutRoot === undefined) seedYut(b);
  }
  // 숨어 있다 친 첫 타, 움직이는 적을 문 이빨, 윷 끗이 피해를 키운다
  function onHitThird(b, v, dmg, src, how) {
    if (src.team === v.team || !(dmg > 0)) return dmg;
    if (how === 'atk') {
      if (b.hideOn && ambush(b, src)) {
        const H = src.def.hide;
        src.hidT = NEVER;
        dmg = Math.floor(dmg * H.permille / 1000);
        b.addEffects(v, { stun: H.stun }, 0, 0, src);
        b.ev({ k: 'ambush', id: src.id, to: v.id });
      }
      if (b.chaseOn && src.def.chase && stirring(v, src.def.chase.min)) dmg = Math.floor(dmg * src.def.chase.bitePermille / 1000);
    }
    return b.yutOn && src.yutT >= b.now ? Math.floor(dmg * src.yutP / 1000) : dmg;
  }
  function onSpeedThird(b, u, v) {
    if (b.chaseOn && u.def.chase && u.preyId >= 0 && u.target === u.preyId) v = v * u.def.chase.speedPermille / 1000;
    return b.yutOn && u.yutT >= b.now ? v * u.yutS / 1000 : v;
  }
  function onUnitThird(b, u, def) {
    u.stillN = 0; u.hidT = NEVER; u.preyId = -1; u.preyT = NEVER; u.yut = 0; u.yutSeed = 0; u.yutT = NEVER; u.yutN = 0; u.yutS = 1000; u.yutP = 1000;
    if (def.hide) b.hideOn = true;
    if (def.chase) b.chaseOn = true;
    if (def.yut) b.yutOn = true;
    if (def.attack && def.attack.onHit && def.attack.onHit.top) b.topOn = true;
  }
  function onHashThird(b, add) {
    if (b.topOn) for (const z of b.patches) if (z.kind === 'top') add(z.whips);
    if (b.hideOn) for (const u of b.units) if (u.def.hide) { add(u.stillN); add(u.hidT); }
    if (b.chaseOn) for (const u of b.units) { add(u.preyId); add(u.preyT); }
    if (b.yutOn) for (const u of b.units) { add(u.yut); add(u.yutSeed); add(u.yutT); add(u.yutN); }
    if (b.finds) { add(b.finds.length); for (const f of b.finds) { add(f.id); add(f.hidden ? 1 : 0); add(f.seen.length); } }
    if (b.dogs) { add(b.dogs.length); for (const f of b.dogs) { add(f.id); add(f.x); add(f.y); add(f.left); add(f.hits.length); } }
  }
  function onObserveThird(b, u, o) {
    if (u.yut) o.yut = u.yut;   // 다음에 쓸 끗(1 도 ~ 5 모). 상대에게도 보인다
    if (u.yutT >= b.now) { o.yutRun = u.yutT - b.now; o.yutN = u.yutN; }   // 말 달리기를 받는 중(남은 스텝, 끗)
    if (u.def.chase && u.preyId >= 0) o.chasing = u.preyId;   // 개가 쫓는 적
  }

  function onUnit(b, u, player, def) {
    u.dareT = NEVER; u.dareCut = 0; u.daredT = NEVER; u.daredBy = -1;
    u.bumpN = 0; u.hats = 0; u.hatAt = NEVER; u.hatT = NEVER; u.hatN = 0; u.hatP = 1000; u.potN = 0; u.potX = 0; u.potY = 0; u.potT = NEVER; u.redT = NEVER; u.redP = 0;
    const A = def.attack || {}, H = A.onHit || {};
    if ((def.hats || H.snatch) && !b.hatOn) { b.hatOn = true; b.snatches = []; b.whirls = []; }
    if (H.bump) b.bumpOn = true;
    if (A.streak) b.potOn = true;
    if (u.skills.some(function (k) { return k.id === 'redLight'; })) b.redOn = true;
    onUnitThird(b, u, def);
  }
  function onHash(b, add) {
    if (b.dareOn) for (const u of b.units) { add(u.dareT); add(u.dareCut); add(u.daredT); add(u.daredBy); }
    if (b.dozers) { add(b.dozers.length); for (const f of b.dozers) { add(f.id); add(f.n); add(f.hits.length); } }
    if (b.bumpOn) for (const u of b.units) add(u.bumpN);
    if (b.redOn) for (const u of b.units) { add(u.redT); add(u.redP); }
    if (b.potOn) for (const u of b.units) { add(u.potN); add(u.potX); add(u.potY); add(u.potT); }
    if (b.hatOn) {
      for (const u of b.units) { add(u.hats); add(u.hatAt); add(u.hatT); add(u.hatN); add(u.muteBar); }
      add(b.snatches.length); add(b.whirls.length);
      for (const f of b.whirls) { add(f.id); add(f.n); }
    }
    if (b.knees) { add(b.knees.length); for (const f of b.knees) add(f.id); }
    if (b.shoves) { add(b.shoves.length); for (const f of b.shoves) { add(f.id); add(f.hits.length); } }
    onHashThird(b, add);
  }
  function onObserve(b, u, o) {
    if (u.dareT >= b.now) o.dare = u.dareT - b.now;   // 외치고 덜 맞는 중(남은 스텝)
    if (u.daredT >= b.now) { o.dared = u.daredT - b.now; o.daredBy = u.daredBy; }   // 붙잡힌 중
    if (u.pal) o.pal = true;   // 곁에 짝이 있다
    if (u.hats > 0) o.hats = u.hats;   // 모은 모자
    if (u.redT > b.now && u.stun > 0) o.caught = u.redT - b.now;   // 술래에게 걸려 굳은 중
    if (u.hatT >= b.now) { o.hatWhirl = u.hatT - b.now; o.hatN = u.hatN; }   // 회오리를 도는 중(남은 스텝, 쓴 모자)
    onObserveThird(b, u, o);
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
        (b.dozers || (b.dozers = [])).push({ id: u.id, dx: dx, dy: dy, p: p, run: u.forced, hits: [], n: 0 });
        b.expose(u);
        clearAround(b, u, p.reach, true);
        b.ev({ k: 'plow', what: 'push', id: u.id, x: u.x, y: u.y, dx: dx, dy: dy, dist: p.dist });
      }
    },
    // 힘껏 받기: 몸으로는 안 부딪치는 미끄러짐이고, 처음 닿은 적을 받는 일은 knee 가 한다
    kneeBump: {
      warn: true,
      fire(b, u, job, p, sk) {
        b.face(u, job.x, job.y);
        const dx = u.fx, dy = u.fy;
        const mates = kneeGang(b, u, sk);
        for (const m of mates) { b.dropWindup(m.e, 'refund'); m.e.cds[m.i] = sk.cooldown; b.countCast(m.e, sk.id); }
        for (const e of [u].concat(mates.map(function (m) { return m.e; }))) {
          e.fx = dx; e.fy = dy;
          b.dash(e, dx, dy, p, 'kneeBump', true);
          (b.knees || (b.knees = [])).push({ id: e.id, dx: dx, dy: dy, p: p, run: e.forced });
          b.expose(e);
        }
        b.shareSkill(u, 'kneeBump', p.share);
      }
    },
    // 쭉 밀기: 앞의 적을 싣고 가는 일은 shove 가 한다
    longPush: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        const dx = u.fx, dy = u.fy;
        b.dash(u, dx, dy, p, 'longPush', true);
        (b.shoves || (b.shoves = [])).push({ id: u.id, dx: dx, dy: dy, step: p.dist / u.forced.total, p: p, run: u.forced, hits: [] });
        b.shareSkill(u, 'longPush', p.share);
        b.expose(u);
        clearAround(b, u, p.reach, false);
        b.ev({ k: 'plow', what: 'push', id: u.id, x: u.x, y: u.y, dx: dx, dy: dy, dist: p.dist });
      }
    },
    // 구슬 세 알: 겨눈 쪽으로 구슬 셋이 나란히 곧게 날아간다. 저마다 처음 닿은 적을 친다
    threeMarbles: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        const dx = u.fx, dy = u.fy, buff = b.dmgBuff(u), lean = b.leanWalls(u);
        for (let i = -1; i <= 1; i++) b.shots.push({ id: b.nextShot++, kind: 'marble', homing: false, x: u.x - dy * p.gap * i, y: u.y + dx * p.gap * i, dx: dx, dy: dy, speed: p.projSpeed, left: p.range + u.r, width: p.ball, target: -1,
          owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: buff, low: u.hill < 0, hit: { reveal: p.reveal }, splash: null, wallMult: 1, lean: lean });
        b.expose(u);
        b.ev({ k: 'shot', id: u.id, to: -1 });
      }
    },
    // 모자 회오리: 모자가 가장 많은 기수가, 같으면 적에게 가까운 기수가 쓴다
    hatWhirl: {
      canStart(b, u) { return u.hats > 0 && u.hatT < b.now; },
      best(b, u) { const e = b.closest(u, 98); return u.hats * 100 - (e ? Math.max(0, edge(u, e)) : 99); },
      fire(b, u, job, p) {
        if (!u.hats) return 'refund';
        u.hatN = u.hats; u.hats = 0; u.hatP = p.speedPermille; u.hatT = b.now + p.dur;
        b.whirls.push({ id: u.id, n: 0, p: p });
        b.expose(u);
        b.ev({ k: 'hat', what: 'whirl', id: u.id, x: u.x, y: u.y, n: u.hatN, r: p.radius + p.radiusPer * u.hatN + u.r, dur: p.dur });
      }
    },
    // 무궁화 꽃이 피었습니다: 선딜(외치는 시간)이 끝나는 순간 걷거나 치거나 던지던 적이 걸린다. 한 사람의 술래는 한 번에 하나만 외친다
    redLight: {
      warn: true, solo: true,
      fit() { return true; },
      fire(b, u, job, p) {
        const ids = [];
        for (const e of b.bodies) {
          if (e.team === u.team || edge(u, e) > p.radius || !stirred(b, e)) continue;
          b.addEffects(e, { stun: p.stun, reveal: p.reveal }, 0, 0, u);
          if (e.immune > 0) continue;   // 막 풀린 적은 굳지 않는다. 드러나기만 한다
          e.redT = b.now + p.stun; e.redP = p.hurt;
          ids.push(e.id);
        }
        b.shareSkill(u, 'redLight', p.share);
        b.expose(u);
        b.ev({ k: 'redLight', id: u.id, team: u.team, x: u.x, y: u.y, r: p.radius + u.r, dur: p.stun, ids: ids });
      }
    },
    // 연달아 던지기: 한 자리에 화살이 잇달아 떨어지고 뒤로 갈수록 아프다
    fiveArrows: {
      warn: true,
      canStart(b, u, job, p) { return len(job.x - u.x, job.y - u.y) >= p.minRange; },
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        const buff = b.dmgBuff(u);
        for (let i = 0; i < p.count; i++) {
          const t = p.flight + i * p.every;
          b.shells.push({ id: b.nextShot++, kind: 'tuhoArrow', x: job.x, y: job.y, sx: u.x, sy: u.y, t: t, dur: t, rIn: p.rIn, rOut: p.rOut, owner: u.owner, team: u.team, src: u.id, type: u.type,
            base: p.damage * (1000 + p.step * i) / 1000, dtype: p.dtype, buff: buff, low: u.hill < 0, hit: null, lock: SB.LOCK.triple, lockSteps: p.lockSteps, fn: 0, fd: 1, wallMult: 1 });
          b.ev({ k: 'lob', id: u.id, x: job.x, y: job.y });
        }
        b.expose(u);
      }
    },
    // 왕팽이: 고른 자리에 튕겨 내는 장판. 치고 튕기는 일은 kingTick 이 한다
    kingTop: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        b.addZone(p.zone, u.owner, job.x, job.y, { r: p.radius, dur: p.dur, by: u.id, spin: p, dx: u.fx, dy: u.fy });
        b.shareSkill(u, 'kingTop', p.share);
        b.expose(u);
      }
    },
    // 찾았다!: 몸으로는 안 부딪치는 미끄러짐이고, 덮치는 일은 pounce 가 한다
    foundYou: {
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        const dx = u.fx, dy = u.fy, hidden = ambush(b, u), seen = [];
        // 쓴 순간 우리 편에게 보이던 적. 덤불 속의 적은 이때 안 보였어야 "찾은" 것이다(뛰어드는 동안 가까워져 보이게 된 적, 붙잡히며 드러난 적은 찾은 것)
        for (const e of b.bodies) if (e.team !== u.team && b.visible(u.team, e)) seen.push(e.id);
        u.hidT = NEVER;
        b.dash(u, dx, dy, p, 'foundYou', true);
        (b.finds || (b.finds = [])).push({ id: u.id, dx: dx, dy: dy, p: p, run: u.forced, hidden: hidden, seen: seen });
        b.shareSkill(u, 'foundYou', hidden ? p.hidden.share : p.share);
        b.expose(u);
      }
    },
    // 물어 와!: 개만 달려간다. 달리고 물고 오는 일은 runDog 가 한다
    fetch: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        const d = len(job.x - u.x, job.y - u.y);
        (b.dogs || (b.dogs = [])).push({ id: u.id, x: u.x, y: u.y, dx: u.fx, dy: u.fy, left: d, p: p, hits: [] });
        b.shareSkill(u, 'fetch', p.share);
        b.expose(u);
        b.ev({ k: 'dog', what: 'go', id: u.id, x: u.x, y: u.y, tx: job.x, ty: job.y, t: Math.ceil(d / p.speed * SPS) });
      }
    },
    // 말 달리기: 보이던 끗을 쓰고 다음 끗을 던져 둔다. 윷이나 모면 쿨타임 없이 한 번 더
    yutRun: {
      canStart(b, u, job, p) { return b.bodies.some(function (a) { return a.team === u.team && !a.guide && len(a.x - job.x, a.y - job.y) - a.r <= p.radius; }); },
      fire(b, u, job, p) {
        const n = u.yut, ids = [];
        for (const a of b.bodies) {
          if (a.team !== u.team || a.guide || len(a.x - job.x, a.y - job.y) - a.r > p.radius || (a.yutT >= b.now && a.yutN > n)) continue;
          a.yutT = b.now + p.dur; a.yutN = n; a.yutS = 1000 + p.speed * n; a.yutP = 1000 + p.power * n;
          ids.push(a.id);
        }
        throwYut(u);
        b.expose(u);
        b.ev({ k: 'yut', id: u.id, team: u.team, x: job.x, y: job.y, r: p.radius, n: n, next: u.yut, dur: p.dur, ids: ids });
        return n >= p.again ? 'refund' : undefined;
      }
    },
    // 줄다리기: 한 줄의 적을 걸고, 두 편의 무게로 나눠 서로 끌린다
    tugRope: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        const fx = u.fx, fy = u.fy, line = [];
        for (const e of b.live) {
          if (e.team === u.team || e.guide || e.air) continue;
          const x = e.x - u.x, y = e.y - u.y, on = x * fx + y * fy;
          if (on <= 0 || on - e.r > p.range + u.r || Math.abs(y * fx - x * fy) > p.width / 2 + e.r) continue;
          if (b.walls.length && b.wallBetween(u, e.x, e.y)) continue;   // 눈벽 뒤의 적은 안 걸린다
          line.push({ e: e, on: on });
        }
        line.sort(function (a, c) { return a.on - c.on || a.e.id - c.e.id; });
        line.length = Math.min(p.max, line.length);
        b.expose(u);
        if (!line.length) { b.ev({ k: 'tug', id: u.id, x: u.x, y: u.y, dx: fx, dy: fy, len: p.range + u.r, ids: [], ours: 0, theirs: 0 }); return 'half'; }
        let help = 0, theirs = 0;
        for (const a of b.live) if (a.team === u.team && a !== u && !a.air && !a.guide && edge(u, a) <= p.help.radius) help += a.w;
        for (const q of line) theirs += q.e.w;
        const ours = u.w + Math.min(p.help.max, help), far = p.pull * ours / (ours + theirs);
        let gap = p.range;
        for (const q of line) {
          const e = q.e, dx = u.x - e.x, dy = u.y - e.y, room = len(dx, dy) - u.r - e.r - 0.2, d = Math.min(far, room);
          gap = Math.min(gap, Math.max(0, room));
          b.addDamage(e, b.harm(u, e, p.damage, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', p.damage);
          b.addEffects(e, d > 0.05 ? { stun: p.steps + p.tail, pull: { dist: d, steps: p.steps, dx: dx, dy: dy } } : { stun: p.tail }, dx, dy, u);
        }
        const own = Math.min(p.pull - far, gap);
        if (own > 0.05) b.push(u, fx, fy, own, p.steps);
        b.shareSkill(u, 'tugRope', p.share);
        b.ev({ k: 'tug', id: u.id, x: u.x, y: u.y, dx: fx, dy: fy, len: p.range + u.r, ids: line.map(function (q) { return q.e.id; }), ours: ours, theirs: theirs });
      }
    }
  };

  SB.extend({ skills: SKILLS, methods: { kneeGang: function (u, sk) { return kneeGang(this, u, sk).map(function (m) { return m.e; }); } }, hooks: { unit: onUnit, tick: onTick, hit: onHit, speed: onSpeed, fall: onFall, effects: onEffects, hash: onHash, observe: onObserve, prey: prey } });

  // 장판 종류 둘(코코아, 눈 치운 길). 자료는 core/units-human.js 에 있다
  ST.addZoneKinds(SU.TRIBE_ZONES.human);
  ST.zoneKinds.top.tick = topTick;   // 채찍질한 만큼 세지는 것과 튕겨 내는 것은 자료만으로 안 된다
  ST.zoneKinds.kingTop.tick = kingTick;

  const api = { skills: SKILLS, zones: SU.TRIBE_ZONES.human };
  if (isNode) module.exports = api;
  if (root) root.SnowHuman = api;
})(typeof window !== 'undefined' ? window : null);
