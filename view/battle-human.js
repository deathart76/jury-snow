// 인간 진영(둘째·셋째 묶음)의 화면 효과. 판정은 읽기만 하고 아무것도 바꾸지 않는다. 안 보이는 자리의 것은 그리지 않는다
// 부르는 자리(모두 view/battle-draw.js 에서 G.Tribe 를 부르는 곳 옆):
// - V.start: G.Human.start(b, me)
// - 사건마다: G.Human.event(e)
// - 병사를 그리는 crowd.add 의 값에: ...G.Human.of(u, s, dt)
// - 한 장마다: G.Human.frame(floor, t)
// - 날아가는 탄(projectiles 의 b.shots, x·y 를 셈한 다음): if (G.Human.shot(s, x, y, t)) continue;
// - 날아가는 포탄(b.shells, by 를 셈한 다음): if (G.Human.shell(s, k, floor)) continue;
// 소리는 넣지 않았다
(function (G) {
  'use strict';
  const V = G.V, crowd = G.W.crowd, clamp = G.clamp, SPS = 30, DEG = 180 / Math.PI;
  const OWN = '#58c7ff', FOE = '#ff7a4f', DANGER = '#ff3d1f', ROPE = '#e8c47a', WOOD = '#fbe7bd', BARK = '#6b452f', GOLD = '#ffd84d', CAUGHT = '#ff3d6e';
  const ROPE_SEC = 0.9, CALL_SEC = 0.6, YUT_SEC = 1.1, MARK_SEC = 0.7;
  let b = null, me = 0, dogs = new Map(), ropes = [], calls = [], throws = [], marks = [], caught = [], born = new Map();

  const at = (id) => { const u = b.units[id], s = V.units.get(id); return u && s ? { x: s.rx, y: s.ry, u, s } : null; };
  const seen = (x, y) => G.noFog || b.seesPoint(me, x, y);
  const tint = (u) => G.M.TEAMS[G.hue(b, V.player, u.owner)].color;
  const yawOf = (dx, dy) => Math.atan2(-dy, dx) * DEG;

  // 모형의 값을 천천히 옮긴다(상자가 닫히고 열리는 것, 밧줄에 매달리는 것)
  function ease(s, k, to, w, dt) { s[k] = (s[k] || 0) + (to - (s[k] || 0)) * (1 - Math.exp(-dt * w)); return s[k]; }

  // 개가 있는 자리를 산책꾼이 보는 쪽 기준으로 바꾼다. 모형의 앞이 +x, 오른쪽이 +z 다
  function dogAt(u, s, t) {
    const d = dogs.get(u.id);
    if (!d) return null;
    const k = clamp((t - d.t) / d.sec, 0, 1);
    if (d.back && k >= 1) { dogs.delete(u.id); return null; }
    const far = d.back ? 1 - k : k, wx = d.back ? d.x - u.x : d.x, wy = d.back ? d.y - u.y : d.y, c = Math.cos(s.yaw), n = Math.sin(s.yaw);
    const x = (wx * c - wy * n) * far, z = (wx * n + wy * c) * far;
    // 상대의 개가 안개 속으로 들어가면 마지막으로 보인 자리에 둔다
    if (u.team !== me && !seen(u.x + wx * far, u.y + wy * far)) return d.last || null;
    return (d.last = { x, z, yaw: Math.atan2(-z, x) * DEG + (d.back ? 180 : 0) });
  }

  // 팽이와 왕팽이: 바닥의 동그라미가 닿는 둘레다
  function tops(floor, t) {
    const live = new Set();
    for (const z of b.patches) {
      if (z.kind !== 'top' && z.kind !== 'kingTop') continue;
      live.add(z.id);
      if (!born.has(z.id)) born.set(z.id, t);
      if (z.team !== me && !seen(z.x, z.y)) continue;
      const king = z.kind === 'kingTop', whips = z.whips || 0, u = b.units[z.by];
      floor.lay(z.x, z.y, z.r, z.team === me ? OWN : FOE, king ? 0.3 : 0.22 + 0.06 * whips, 0.0092);
      crowd.add({ type: 'humanTop', team: G.hue(b, V.player, u.owner), x: z.x, y: 0, z: z.y, yaw: 0, time: t, whips, left: z.until / SPS - t, age: t - born.get(z.id), scale: king ? 2.9 : 1.15, seed: 0, marks: false });
    }
    for (const id of born.keys()) if (!live.has(id)) born.delete(id);
  }

  // 줄다리기의 밧줄: 가장 먼 적까지 팽팽하고, 아무도 안 걸리면 거두어들인다
  function rope(q, t) {
    const a = at(q.id);
    if (!a || (a.u.team !== me && !a.s.seen)) return;
    const ends = q.ids.map(at).filter((o) => o && (o.u.team === me || o.s.seen)).map((o) => (o.x - a.x) * q.dx + (o.y - a.y) * q.dy);
    const l = (ends.length ? Math.max(...ends) : q.len * clamp(1 - (t - q.t) / 0.5, 0, 1)) - 1;
    if (l <= 0) return;
    const x = a.x + q.dx, y = a.y + q.dy, turn = [0, yawOf(q.dx, q.dy), 0];
    crowd.fx('rope', x + q.dx * l / 2, 0.5, y + q.dy * l / 2, [l, 0.13, 0.13], ROPE, turn);
    for (let i = 0.4; i < l; i += 0.8) crowd.fx('block', x + q.dx * i, 0.5, y + q.dy * i, [0.2, 0.17, 0.17], tint(a.u), turn);
  }

  G.Human = {
    start(battle, team) { b = battle; me = team; dogs = new Map(); ropes = []; calls = []; throws = []; marks = []; caught = []; born = new Map(); },

    event(e) {
      const t = b.now / SPS;
      if (e.k === 'dog' && e.what === 'back' && e.to >= 0) caught.push({ t, id: e.to, sec: e.dur / SPS });
      if (e.k === 'dog') { dogs.set(e.id, e.what === 'go' ? { t, sec: e.t / SPS, x: e.tx - e.x, y: e.ty - e.y } : { t, sec: e.t / SPS, back: true, x: e.x, y: e.y }); return; }
      if (e.k === 'tug') { ropes.push(Object.assign({}, e, { t })); return; }
      if (e.k === 'redLight') { if (e.team === me || seen(e.x, e.y) || b.visible(me, b.units[e.id])) calls.push({ t, x: e.x, y: e.y, r: e.r, own: e.team === me }); return; }
      if (e.k === 'yut') { if (e.team === me || seen(e.x, e.y)) throws.push({ t, x: e.x, y: e.y, r: e.r, n: e.n }); return; }
      if (e.k === 'streak') { if (seen(e.x, e.y)) marks.push({ t, x: e.x, y: e.y, n: e.n }); return; }
      if (e.k === 'bump' && e.hard && seen(e.x, e.y)) V.puff(e.x, e.y, 0.4, 14, 0.9, 0.24, '#ffffff', 0.5);
      if (e.k === 'found' && seen(e.x, e.y)) marks.push({ t, x: e.x, y: e.y, r: e.r });
    },

    // 모형에 넘길 값(view/models-human.js 가 읽는다)
    of(u, s, dt) {
      const t = b.now / SPS, out = {};
      if (u.def.hats) { out.hats = u.hats; if (u.hatT >= b.now) { out.whirl = u.hatN; out.whirlR = 1 + 0.075 * u.hatN; /* 규칙의 반지름(1.6 + 모자마다 0.12)과 같은 비율 */ } }
      if (u.def.hide) out.tuck = ease(s, 'tuck', u.dug > 0 ? 1 : 0, 14, dt);
      if (u.def.yut) out.yut = u.yut;
      if (u.type === 'tugTeam') out.pull = ease(s, 'pull', ropes.some((q) => q.id === u.id && q.ids.length && t - q.t < ROPE_SEC) ? 1 : 0, 12, dt);
      const dog = dogAt(u, s, t);
      if (dog) out.dog = dog;
      return out;
    },

    // 구슬과 날아가는 팽이. 그렸으면 참
    shot(s, x, y, t) {
      const u = b.units[s.src];
      if (s.kind === 'marble') {
        crowd.fx('ball', x, 0.62, y, 0.19, '#5fc6b8');
        crowd.fx('ball', x - s.dy * 0.05, 0.72, y + s.dx * 0.05, 0.08, '#e9fffb');
        for (let i = 1; i < 3; i++) crowd.fx('puff', x - s.dx * i * 0.27, 0.62, y - s.dy * i * 0.27, 0.17 - i * 0.05, s.team === me ? '#6b9ff0' : '#f0826c');
        return true;
      }
      if (!u || u.type !== 'spinner') return false;
      crowd.add({ type: 'humanTop', team: G.hue(b, V.player, u.owner), x, y: 0.2, z: y, yaw: 0, time: t, whips: 0, left: 9, age: 9, scale: 0.95, seed: 0, marks: false });
      return true;
    },

    // 투호꾼의 화살: 나는 쪽으로 눕고, 떨어질 때는 앞이 아래로 숙는다. k 는 날아간 몫(0~1)
    shell(s, k, floor) {
      const u = b.units[s.src];
      if (!u || u.type !== 'tuho') return false;
      const dx = s.x - s.sx, dy = s.y - s.sy, d = Math.hypot(dx, dy) || 1, top = 0.8 + d * 0.08, x = s.sx + dx * k, y = s.sy + dy * k;
      const h = 1.1 * (1 - k) + Math.sin(k * Math.PI) * top, tilt = Math.atan2(Math.PI * Math.cos(k * Math.PI) * top - 1.1, d), c = Math.cos(tilt), n = Math.sin(tilt), turn = [0, yawOf(dx / d, dy / d), tilt * DEG];
      const on = (o) => [x + dx / d * c * o, h + n * o, y + dy / d * c * o];
      crowd.fx('block', ...on(0), [1.15, 0.055, 0.055], '#b98a5a', turn);
      crowd.fx('block', ...on(-0.45), [0.34, 0.2, 0.05], tint(u), turn);
      crowd.fx('ball', ...on(0.6), 0.08, '#ffffff');
      floor.lay(x, y, 0.24, '#2c4176', 0.5, 0.016);
      return true;
    },

    frame(floor, t) {
      tops(floor, t);
      ropes = ropes.filter((q) => t - q.t < ROPE_SEC);
      for (const q of ropes) rope(q, t);
      calls = calls.filter((q) => t - q.t < CALL_SEC);
      for (const q of calls) { const k = (t - q.t) / CALL_SEC; floor.lay(q.x, q.y, q.r * (0.3 + 0.7 * Math.min(1, k * 2.2)), q.own ? OWN : DANGER, 0.4 * (1 - k), 0.013); }
      // 윷: 던진 자리 위에 가락 넷. 엎어진 것은 나무껍질 빛이다(모는 넷 다 엎어진다)
      throws = throws.filter((q) => t - q.t < YUT_SEC);
      for (const q of throws) {
        const k = (t - q.t) / YUT_SEC, flat = q.n > 4 ? 0 : q.n;
        floor.lay(q.x, q.y, q.r, '#ffe58a', 0.45 * (1 - k), 0.0125);
        for (let i = 0; i < 4; i++) crowd.fx('block', q.x + (i - 1.5) * 0.34, 1.9 + 0.5 * k, q.y, [0.16, 0.1, 0.95], i < flat ? WOOD : BARK, [30, 0, 0]);
      }
      // 투호의 겹(n)과 찾았다!의 살핀 둘레(r)
      marks = marks.filter((q) => t - q.t < MARK_SEC);
      for (const q of marks) { const k = (t - q.t) / MARK_SEC; if (q.r) floor.lay(q.x, q.y, q.r * Math.min(1, k * 3), GOLD, 0.3 * (1 - k), 0.0126); else floor.lay(q.x, q.y, 0.5 + 0.12 * q.n, GOLD, (0.25 + 0.1 * q.n) * (1 - k), 0.0131); }
      // 개가 물어 온 적: 곁의 아군이 함께 달려드는 동안 발밑에 고리가 조여 든다
      caught = caught.filter((q) => t - q.t < q.sec && b.units[q.id].alive);
      for (const q of caught) { const a = at(q.id); if (a && (a.u.team === me || a.s.seen)) { const k = ((t - q.t) * 1.6) % 1; floor.lay(a.x, a.y, a.u.r + 0.75 - 0.45 * k, a.u.team === me ? DANGER : GOLD, 0.25 + 0.4 * k, 0.0129); } }
      for (const u of b.live) {
        const s = V.units.get(u.id);
        if (!s || !s.seen) continue;
        if (u.redT > b.now && u.stun > 0) floor.lay(s.rx, s.ry, u.r + 0.3, CAUGHT, 0.5, 0.0127);   // 술래에게 걸려 굳었다: 지금 치면 더 아프다
        if (u.hatT >= b.now) { const w = u.skills.find((k) => k.id === 'hatWhirl').p; floor.lay(s.rx, s.ry, u.r + w.radius + w.radiusPer * u.hatN, u.team === me ? OWN : DANGER, 0.3, 0.0122); }
        if (u.yutT >= b.now) for (let i = 0; i < 3; i++) { const k = (t * 1.6 + i / 3 + s.seed) % 1, d = u.r + k * 0.5; crowd.fx('ball', s.rx - Math.cos(s.yaw) * d, 0.12, s.ry + Math.sin(s.yaw) * d, [0.16 * (1 - k), 0.05, 0.05], GOLD, [0, s.yaw * DEG, 0]); }
      }
    }
  };
})(window.SnowGame);
