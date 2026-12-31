// 새싹(대나무 창꾼·가시 장미꾼·거름꾼·풀피리꾼·슬라임 영웅)과 불꽃(횃불싸움꾼·불꽃놀이 수레·봉화지기·도깨비불·불나방 떼·숯검댕이·불슬라임 영웅)의 화면 효과. 판정은 읽기만 한다
//   부르는 자리는 view/battle-human.js 와 같다(start, event, of, frame, shell). 안 보이는 자리의 것은 그리지 않는다
(function (G) {
  'use strict';
  const V = G.V, crowd = G.W.crowd, clamp = G.clamp, SPS = 30, PI = Math.PI, DEG = 180 / PI;
  const FIRE = '#ffe27a', CORE = '#fffbe6', LEAF = '#5fb84a', YOUNG = '#8fd66a', THORN = '#4d6b35', SOIL = '#7a5638', BAMBOO = '#b9d67a', WOOD = '#8a5a34';
  const THRUST = 0.22, SPIKE = 0.45, MANURE = 0.9, SPARK = 0.55, NOTE = 0.9, BLOOM = 0.9, LURE = 0.7, SOOT = 0.9, ASH = '#5b5f6b';
  let b = null, me = 0, thrusts = [], spikes = [], heaps = [], sparks = [], notes = [], blooms = [], lures = [], soots = [], lit = new Map(), popped = new Set();   // popped: 스스로 터진 불나방. 쓰러지는 몸짓을 따로 보이지 않는다
  const seen = (x, y) => G.noFog || b.seesPoint(me, x, y);
  const at = (id) => { const u = b.units[id], s = V.units.get(id); return u && s && (u.team === me || s.seen) ? { x: s.rx, y: s.ry, u, s } : null; };
  const loud = (x, y) => clamp(1.25 - Math.hypot(x - G.W.x, y - G.W.y) / Math.max(22, G.W.w / G.W.px * 0.7), 0, 1);
  const flame = (...a) => G.Tribe.flame(...a), hueOf = (u) => G.M.TEAMS[G.hue(b, V.player, u.owner)].color;
  // 머리 위의 z 글자(졸음)
  const zed = (x, y, z, w) => { for (const s of [1, -1]) crowd.fx('block', x, y + s * w, z, [w * 2.2, w * 0.5, w * 0.5], '#ffffff'); crowd.fx('block', x, y, z, [w * 2.7, w * 0.5, w * 0.5], '#ffffff', [0, 0, 45]); };

  // 두더지: 땅굴을 준비하는 중인가, 땅속에 든 정도
  const digging = (u) => u.act === 'windup' && u.actKind === 'skill' && u.cast && u.cast.id === 'burrow';
  // 지난 시간은 엔진의 시간으로 잰다(멈추면 함께 멈추고 빨리 돌리면 함께 빨라진다)
  const past = (s) => { const n = (b.now + V.alpha) / SPS, d = clamp(n - (s.lowT ?? n), 0, 1); s.lowT = n; return d; };
  const dug = (u, s) => { const dt = past(s), out = u.under > 0 && b.pose(u).clip === 'boreOut', to = out ? 0 : u.under > 0 ? 1 : digging(u) ? 0.3 : 0, v = s.dig || 0; s.dig = to > v ? Math.min(to, v + dt / 0.4) : Math.max(to, v - dt / (out ? 0.2 : 0.35)); return { dig: s.dig }; };

  const EVENTS = {
    bore(e) { const u = b.units[e.id]; if (u.team !== me && !seen(e.x, e.y)) return; V.puff(e.x, e.y, 0.2, e.what === 'out' ? 18 : 8, e.what === 'out' ? 1.4 : 0.8, 0.2, SOIL, 0.5); if (e.what !== 'pop') G.sound('thump', loud(e.x, e.y) * (e.what === 'out' ? 1 : 0.5)); if (e.why === 'found' && u.owner === V.player) V.say(e.x, e.y - 1.2, '들켰어요!', '#ffffff', 18, 1.2); },
    rouse(e) { if (seen(e.x, e.y)) { blooms.push({ x: e.x, y: e.y, r: e.r, ids: [], hue: hueOf(b.units[e.id]), t: b.now / SPS }); G.sound('breeze', loud(e.x, e.y) * 0.6); } },
    zone(e) { if (e.kind === 'seed' && e.what === 'end' && e.why !== 'time' && seen(e.x, e.y)) V.puff(e.x, e.y, 0.15, 6, 0.6, 0.14, e.why === 'burn' ? FIRE : SOIL, 0.4); },
    // 마디가 늘었다: 창꾼 둘레에 잎이 튄다
    knot(e) { const o = at(e.id); if (o) { V.puff(o.x, o.y, 0.9, 6, 0.6, 0.12, YOUNG, 0.4); if (o.u.owner === V.player && e.n === o.u.def.grows.max) V.say(o.x, o.y - 1.2, '창이 다 자랐어요', '#ffffff', 17, 1.2); } },
    heat(e) { const o = e.what === 'up' && at(e.id); if (o) V.puff(o.x, o.y, 0.6, 5 + e.n, 0.6, 0.12, FIRE, 0.4); },
    thrust(e) { const o = at(e.id), v = at(e.target); if (o && v) { thrusts.push({ id: e.id, to: e.target, t: b.now / SPS }); G.sound('ram', loud(v.x, v.y) * 0.4); } },
    deepThorn(e) { const o = at(e.id), v = at(e.target); if (v) { spikes.push({ x: o ? o.x : v.x, y: o ? o.y : v.y, to: e.target, t: b.now / SPS }); G.sound('ice', loud(v.x, v.y) * 0.6); } },
    manure(e) { if (seen(e.x, e.y)) { heaps.push({ x: e.x, y: e.y, r: e.r, ids: e.ids.slice(0, 16), t: b.now / SPS }); G.sound('thump', loud(e.x, e.y) * 0.5); } },
    // 자장가: 1초마다 음표가 둘레로 퍼진다. 잠들면 z, 맞아서 깨면 별
    lullaby(e) {
      if (e.what === 'pulse') { if (seen(e.x, e.y)) { notes.push({ x: e.x, y: e.y, r: e.r, own: b.units[e.id].team === me, t: b.now / SPS }); G.sound('breeze', loud(e.x, e.y) * 0.4); } return; }
      const o = (e.what === 'sleep' || e.what === 'wake') && at(e.to); if (o) V.puff(o.x, o.y, 1.1, e.what === 'wake' ? 7 : 4, 0.5, 0.11, e.what === 'wake' ? FIRE : '#ffffff', 0.4);
    },
    bloom(e) { if (seen(e.x, e.y)) { blooms.push({ x: e.x, y: e.y, r: e.r, ids: e.ids.slice(0, 20), hue: hueOf(b.units[e.id]), t: b.now / SPS }); G.sound('breeze', loud(e.x, e.y)); } },
    lure(e) { if (e.team === me || seen(e.x, e.y)) { lures.push({ x: e.x, y: e.y, r: e.r, own: e.team === me, t: b.now / SPS }); G.sound('smoke', loud(e.x, e.y) * 0.8); } },
    mothfire(e) { if (seen(e.x, e.y)) V.puff(e.x, e.y, 0.3, 8, e.r, 0.15, FIRE, 0.4); },
    soot(e) { if (e.team === me || seen(e.x, e.y)) { soots.push({ x: e.x, y: e.y, r: e.r, own: e.team === me, t: b.now / SPS }); G.sound('smoke', loud(e.x, e.y) * 0.7); } },
    die(e) { const u = b.units[e.id]; if (e.self && u && u.type === 'moth') popped.add(e.id); else popped.delete(e.id); },
    blaze(e) { const o = at(e.id); if (!o) return; V.puff(o.x, o.y, 0.6, e.what === 'on' ? 18 : 8, 1.4, 0.22, e.what === 'on' ? FIRE : '#c9ccd6', 0.5); if (e.what === 'on') G.sound('smoke', loud(o.x, o.y)); },
    beacon(e) { if (seen(e.x, e.y)) { V.puff(e.x, e.y, 0.3, 8, 0.7, 0.16, e.what === 'on' ? FIRE : '#c9ccd6', 0.5); if (e.what === 'on') G.sound('smoke', loud(e.x, e.y)); } },
    boom(e) { const u = b.units[e.by]; if (u && u.type === 'fireworkCart' && seen(e.x, e.y) && sparks.length < 48) sparks.push({ x: e.x, y: e.y, r: e.r || 1.2, own: u.team === me, hue: G.M.TEAMS[G.hue(b, V.player, u.owner)].color, t: b.now / SPS }); }
  };

  G.More = {
    start(battle, team) { b = battle; me = team; thrusts = []; spikes = []; heaps = []; sparks = []; notes = []; blooms = []; lures = []; soots = []; lit = new Map(); popped = new Set(); },
    popped: (u) => popped.has(u.id),
    event(e) { if (EVENTS[e.k]) EVENTS[e.k](e); },
    // 땅속의 두더지: 준비(반쯤 파고듦) → 흙무더기 → 솟으며 치기. 솟는 순간은 엔진의 마지막 6스텝에 맞춘다
    pose(u, s, t) {
      // 자장가를 부는 동안은 걸으면서도 피리를 문다. 준비가 끝난 순간(HIT.skill)부터 엔진 시간으로 잇는다
      if (u.lullSong > 0 && u.stun <= 0) { s.clip = ''; return { clip: 'skill', t: G.HIT.reedPiper.skill + (u.songP.dur - u.lullSong + V.alpha) / SPS, hold: true, moving: Math.hypot(u.vx, u.vy) > 0.35 }; }
      if (u.type !== 'mole') return null;
      const out = u.under > 0 && b.pose(u).clip === 'boreOut'; if (out && !(t - s.outT < 0.7)) s.outT = t;
      if (t - s.outT < 0.6 && u.stun <= 0) { s.clip = ''; return { clip: 'skill', t: t - s.outT, radius: 1.4 }; }
      return u.under > 0 || digging(u) ? ((s.clip = ''), { clip: 'idle', t, moving: u.under > 0 && u.forced && u.forced.name === 'bore' }) : null;
    },
    // 병사는 안 보이지만 자리는 보이는 것: 새순의 싹(되살아나기를 기다림), 상대 두더지의 흙무더기. 없으면 null
    buried(u, s, t) {
      if (u.type === 'mole') {
        if (!u.alive || !(u.under > 0) || u.team === me || !seen(u.x, u.y)) { s.heap = false; return null; }
        if (!s.heap && !s.seen) s.dig = 1; s.heap = true; const f = u.forced, go = !!f && f.name === 'bore'; if (go) s.yaw = Math.atan2(-f.dy, f.dx);
        return Object.assign({ type: 'mole', clip: 'idle', t, moving: go }, dug(u, s));
      }
      if (u.type !== 'sproutling' || u.alive) return null;
      if (u.sprouting) {
        s.seedGone = -1; if (u.team !== me && !seen(u.x, u.y)) return { type: 'sproutling', clip: 'idle', t, scale: 0.001 };
        s.seedling = t - s.dead > 0.7 ? 1 : Math.min(1, (s.seedling || 0) + past(s) / 0.5); return { type: 'sproutling', clip: 'idle', t, seedling: s.seedling };
      }
      if (!(s.seedling > 0)) return null;
      if (!(s.seedGone >= 0)) s.seedGone = t; // 밟히거나 타서 아주 사라졌다
      if (t - s.seedGone < 1 && (u.team === me || seen(u.x, u.y))) return { type: 'sproutling', clip: 'die', t: t - s.seedGone, seedling: 1 };
      s.seedling = 0; return null;
    },
    // 모형이 읽는 값: 창의 마디(0~4), 횃불의 겹(0~4), 땅속에 든 정도(0~1), 싹에서 솟는 정도(0~1)
    of(u, s) {
      if (u.type === 'fireHero') { const d = past(s) / 0.4, hot = u.blazeT >= b.now, cold = !hot && u.coolT >= b.now; s.blaze = clamp((s.blaze || 0) + (hot ? d : -d), 0, 1); s.ember = clamp((s.ember || 0) + (cold ? d : -d), 0, 1); return { blaze: s.blaze, ember: s.ember }; } // 불타오르는 정도와 식은 정도
      if (u.type === 'mole') return dug(u, s); if (u.type === 'sproutling' && s.seedling > 0) { s.seedling = Math.max(0, s.seedling - past(s) / 0.4); return { seedling: s.seedling }; } return u.knots > 0 ? { grown: u.knots } : u.heat > 0 ? { streak: u.heat } : null; },
    // 날아가는 불꽃놀이(부대 색 탄과 노란 꼬리)와 재 뭉치(잿빛 덩이와 흩날리는 재)
    shell(s, k) {
      const u = b.units[s.src], soot = s.kind === 'sootCloud'; if (!u || (u.type !== 'fireworkCart' && !soot)) return false;
      const d = Math.hypot(s.x - s.sx, s.y - s.sy), high = (q) => 1.1 * (1 - q) + Math.sin(q * PI) * (2.2 + d * 0.26), x = (q) => s.sx + (s.x - s.sx) * q, y = (q) => s.sy + (s.y - s.sy) * q;
      if (s.team !== me && !seen(x(k), y(k)) && k < 0.7) return true;
      if (soot) { crowd.fx('ball', x(k), high(k), y(k), 0.26, ASH); crowd.fx('ball', x(k), high(k) + 0.12, y(k), 0.13, hueOf(u)); for (let i = 1; i < 5; i++) { const q = k - i * 0.04; if (q > 0) crowd.fx('puff', x(q), high(q), y(q), 0.2 - i * 0.03, i % 2 ? '#8a8f9c' : ASH); } return true; }
      crowd.fx('ball', x(k), high(k), y(k), 0.24, hueOf(u));
      for (let i = 1; i < 6; i++) { const q = k - i * 0.03; if (q > 0) crowd.fx('puff', x(q), high(q), y(q), 0.17 - i * 0.024, i < 3 ? CORE : FIRE); }
      return true;
    },
    frame(floor, t) {
      thrusts = thrusts.filter((q) => t - q.t < THRUST);
      for (const q of thrusts) { // 곧게 내지른 창끝의 바람
        const o = at(q.id), v = at(q.to); if (!o || !v) continue;
        const k = clamp((t - q.t) / THRUST, 0, 1), dx = v.x - o.x, dy = v.y - o.y, d = Math.hypot(dx, dy) || 1, yaw = Math.atan2(-dy, dx) * DEG, a = 1 - k;
        for (const w of [-0.13, 0, 0.13]) crowd.fx('ball', o.x + dx * (0.45 + 0.4 * k) - dy / d * w, 0.62, o.y + dy * (0.45 + 0.4 * k) + dx / d * w, [d * 0.32 * a, 0.035, 0.045], w ? '#ffffff' : BAMBOO, [0, yaw, 0]);
        for (let i = 0; i < 6; i++) { const g = i / 6 * PI * 2; crowd.fx('puff', v.x + Math.cos(g) * 0.5 * k, 0.65 + Math.sin(g * 2) * 0.2 * k, v.y + Math.sin(g) * 0.5 * k, 0.14 * a, '#ffffff'); }
      }
      spikes = spikes.filter((q) => t - q.t < SPIKE);
      for (const q of spikes) { // 큰 가시 하나가 날아가 박힌다
        const v = V.units.get(q.to), k = clamp((t - q.t) / 0.12, 0, 1), end = clamp((t - q.t - 0.12) / (SPIKE - 0.12), 0, 1); if (!v) continue;
        const dx = v.rx - q.x, dy = v.ry - q.y, yaw = Math.atan2(-dy, dx) * DEG; crowd.fx('shard', q.x + dx * k, 0.75, q.y + dy * k, [0.5 * (1 - end), 1.3, 1.3], THORN, [0, yaw, -6]);
        if (end > 0) for (let i = 0; i < 7; i++) { const g = i / 7 * PI * 2; crowd.fx(i % 2 ? 'ball' : 'puff', v.rx + Math.cos(g) * 0.7 * end, 0.75 + Math.sin(end * PI) * 0.4, v.ry + Math.sin(g) * 0.7 * end, 0.13 * (1 - end), i % 2 ? LEAF : '#ffffff'); }
      }
      heaps = heaps.filter((q) => t - q.t < MANURE);
      for (const q of heaps) { // 거름: 흙덩이가 흩어지고, 자란 친구마다 잎이 솟는다
        const k = clamp((t - q.t) / MANURE, 0, 1), a = 1 - k, o = Math.min(1, k * 2.2); floor.lay(q.x, q.y, q.r * o, YOUNG, 0.3 * a, 0.0118);
        for (let i = 0; i < 16; i++) { const g = i * 2.4, d = q.r * 0.9 * Math.sqrt((i + 0.5) / 16) * o; crowd.fx('ball', q.x + Math.cos(g) * d, 0.08 + Math.sin(Math.min(1, k * 2.2) * PI) * 0.9, q.y + Math.sin(g) * d, (0.1 + 0.05 * (i % 3)) * Math.min(1, a * 2), i % 4 ? SOIL : LEAF); }
        for (const id of q.ids) { const m = at(id); if (!m) continue; for (let i = 0; i < 4; i++) { const g = i / 4 * PI * 2 + k * 3; crowd.fx('ball', m.x + Math.cos(g) * (m.u.r + 0.12), 0.3 + k * 1.5, m.y + Math.sin(g) * (m.u.r + 0.12), [0.13 * a, 0.05, 0.07 * a], i % 2 ? LEAF : YOUNG, [0, -g * DEG, 30]); } }
      }
      sparks = sparks.filter((q) => t - q.t < SPARK);
      for (const q of sparks) { // 땅에서 피는 불꽃: 부대 색과 노란 꽃잎
        const k = clamp((t - q.t) / SPARK, 0, 1), a = 1 - k, o = 1 - (1 - k) * (1 - k); floor.lay(q.x, q.y, q.r * (0.6 + 0.4 * o), q.own ? FIRE : '#ff3d1f', 0.3 * a, 0.0121);
        for (let i = 0; i < 12; i++) { const g = i / 12 * PI * 2, d = q.r * o * (i % 2 ? 1 : 0.62); crowd.fx('ball', q.x + Math.cos(g) * d, 0.35 + o * 0.75 - k * k * 0.7, q.y + Math.sin(g) * d, (i % 2 ? 0.13 : 0.1) * a, i % 3 === 0 ? CORE : i % 3 === 1 ? FIRE : q.hue); }
      }
      if (b.beaconOn) for (const q of b.beacons) { // 봉화: 돌무지 위의 큰 불. 비추는 자리는 옅은 노란 바닥
        const own = q.team === me; if (!own && !seen(q.x, q.y)) continue;
        const key = q.owner + ':' + q.until, from = lit.get(key) || lit.set(key, t).get(key), k = clamp((t - from) / 0.25, 0, 1) * clamp((q.until / SPS - t) / 0.3, 0, 1);
        floor.lay(q.x, q.y, q.r * k, own ? FIRE : '#ff7a4f', 0.2, 0.0091);
        for (let i = 0; i < 3; i++) crowd.fx('block', q.x, 0.14 + i * 0.2, q.y, [0.72 - i * 0.16, 0.22, 0.72 - i * 0.16], i % 2 ? '#8d93a3' : '#a5abb9', [0, i * 30, 0]);
        crowd.fx('block', q.x, 0.78 * k, q.y, [0.5, 0.14, 0.5], WOOD, [0, 45, 0]); flame(q.x, 0.8, q.y, 1.5 * k, t, q.owner); flame(q.x + 0.16, 0.8, q.y + 0.08, 0.8 * k, t, q.owner + 3); flame(q.x - 0.16, 0.8, q.y - 0.06, 0.9 * k, t, q.owner + 5);
        for (let i = 0; i < 5; i++) { const v = (t * 0.5 + i / 5) % 1; crowd.fx('ball', q.x + Math.sin(i * 3 + t) * 0.2 * v, 2 + v * 1.6, q.y, 0.12 * k * (1 - v), i % 2 ? CORE : FIRE); }
      }
      if (b.sprouts) for (const q of b.sprouts(me)) floor.lay(q.x, q.y, (q.r + 0.15) * clamp(1 - q.left / q.dur, 0.05, 1), YOUNG, 0.7, 0.0124); // 싹 밑의 원이 다 차면 돋는다
      notes = notes.filter((q) => t - q.t < NOTE);
      for (const q of notes) { const k = clamp((t - q.t) / NOTE, 0, 1), a = 1 - k, d = q.r * (0.25 + 0.75 * k); floor.lay(q.x, q.y, d, q.own ? '#8fdcc0' : '#ff7a4f', 0.22 * a, 0.0123); for (let i = 0; i < 6; i++) { const g = i / 6 * PI * 2 + q.t, w = 0.12 * Math.min(1, a * 2), x = q.x + Math.cos(g) * d, z = q.y + Math.sin(g) * d, y = 0.9 + 0.25 * Math.sin(k * 9 + i); crowd.fx('ball', x, y, z, [w * 1.2, w, w], i % 2 ? '#ffffff' : YOUNG); crowd.fx('block', x + w, y + w * 1.9, z, [w * 0.4, w * 3.6, w * 0.4], i % 2 ? '#ffffff' : YOUNG); } }
      blooms = blooms.filter((q) => t - q.t < BLOOM);
      for (const q of blooms) { // 활짝 피우기: 꽃잎 고리가 퍼지고 맞은 친구 위로 꽃잎이 오른다
        const k = clamp((t - q.t) / BLOOM, 0, 1), a = 1 - k, d = q.r * (1 - (1 - k) * (1 - k)); floor.lay(q.x, q.y, d, YOUNG, 0.32 * a, 0.0119);
        for (let i = 0; i < 20; i++) { const g = i / 20 * PI * 2 + k; crowd.fx('ball', q.x + Math.cos(g) * d, 0.35 + 0.5 * Math.sin(k * PI), q.y + Math.sin(g) * d, [0.2 * a, 0.06, 0.12 * a], i % 2 ? '#ffffff' : q.hue, [0, -g * DEG, 25]); }
        for (const id of q.ids) { const o = at(id); if (o) for (let i = 0; i < 4; i++) { const g = i / 4 * PI * 2 + k * 4; crowd.fx('ball', o.x + Math.cos(g) * (o.u.r + 0.14), 0.3 + k * 1.4, o.y + Math.sin(g) * (o.u.r + 0.14), [0.12 * a, 0.05, 0.08 * a], i % 2 ? '#ffffff' : q.hue, [0, -g * DEG, 30]); } }
      }
      lures = lures.filter((q) => t - q.t < LURE);
      for (const q of lures) { // 홀리기: 불빛이 둘레에서 안으로 빨려 든다(끌어당긴다는 뜻)
        const k = clamp((t - q.t) / LURE, 0, 1), d = q.r * (1 - k); floor.lay(q.x, q.y, q.r, q.own ? '#58c7ff' : '#ff7a4f', 0.24 * (1 - k), 0.0122);
        for (let i = 0; i < 14; i++) { const g = i / 14 * PI * 2 + k * 2.4; flame(q.x + Math.cos(g) * d, 0.3, q.y + Math.sin(g) * d, 0.34 * Math.min(1, (1 - k) * 3), t, i); }
      }
      soots = soots.filter((q) => t - q.t < SOOT);
      for (const q of soots) { const k = clamp((t - q.t) / SOOT, 0, 1), a = 1 - k; floor.lay(q.x, q.y, q.r, q.own ? '#6d7280' : '#ff7a4f', 0.34 * a, 0.0117); for (let i = 0; i < 16; i++) { const g = i * 2.4, d = q.r * Math.sqrt((i + 0.5) / 16) * Math.min(1, 0.3 + k * 2.5); crowd.fx('puff', q.x + Math.cos(g) * d, 0.25 + 0.7 * k, q.y + Math.sin(g) * d, 0.24 * a, i % 3 ? '#8a8f9c' : ASH); } }
      for (const u of b.live) {
        if (u.nap > 0) { const o = at(u.id); if (o) for (let i = 0; i < 2; i++) { const k = (t * 0.6 + i / 2 + o.s.seed) % 1; zed(o.x + 0.25 + k * 0.35, ((G.M.UNITS[u.type] || {}).top || 1.3) * (u.hero ? 1.5 : 1) + 0.15 + k * 0.6, o.y, 0.05 + 0.05 * k); } } // 졸고 있다
        if (u.lureT >= b.now) { const o = at(u.id); if (o) { const g = t * 5 + o.s.seed * 6; flame(o.x + Math.cos(g) * 0.3, ((G.M.UNITS[u.type] || {}).top || 1.3) + 0.12, o.y + Math.sin(g) * 0.3, 0.26, t, u.id); } } // 홀려서 불빛을 쫓는다
        if (u.sootT >= b.now) { const o = at(u.id); if (o) for (let i = 0; i < 5; i++) { const g = i / 5 * PI * 2 + o.s.seed * 6; crowd.fx('ball', o.x + Math.cos(g) * (u.r + 0.02), 0.35 + 0.22 * (i % 3), o.y + Math.sin(g) * (u.r + 0.02), 0.1, i % 2 ? ASH : '#3c3f49'); } } // 재가 묻어 치유를 못 받는다
        if (u.blazeT >= b.now) { const o = at(u.id); if (o) { floor.lay(o.x, o.y, u.r + 0.45, FIRE, 0.4, 0.0126); for (let i = 0; i < 6; i++) { const g = i / 6 * PI * 2 + t * 3; flame(o.x + Math.cos(g) * (u.r + 0.2), 0.05, o.y + Math.sin(g) * (u.r + 0.2), 0.75, t, i + u.id); } } }
        else if (u.coolT >= b.now) { const o = at(u.id); if (o) for (let i = 0; i < 4; i++) { const k = (t * 0.7 + i / 4) % 1; crowd.fx('puff', o.x + Math.sin(i * 2 + t) * 0.25, 1.4 + k * 1.1, o.y, 0.2 * (1 - k), '#c9ccd6'); } } // 식는 동안 김이 오른다
        // 박힌 가시: 가시의 수가 곧 겹이다
        if (!(u.barb > 0) || u.barbT < b.now) continue; const o = at(u.id); if (!o) continue;
        for (let i = 0; i < u.barb; i++) { const g = o.s.seed * 6 + i / 4 * PI * 2; crowd.fx('shard', o.x + Math.cos(g) * (u.r + 0.16), 0.55 + 0.12 * (i % 2), o.y + Math.sin(g) * (u.r + 0.16), [0.2, 0.75, 0.75], THORN, [0, -g * DEG, 12]); }
      }
    }
  };
})(window.SnowGame);
