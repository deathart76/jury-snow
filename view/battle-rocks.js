// 바위: 맵의 모습(theme)마다 다른 모양으로 그리기, 덤불, 바위에 막힌 눈덩이 보이기. 나무숲과 집과 돌기둥은 battle-props.js.
// 막히는 넓이는 엔진의 b.rocks { x, y, hl, ht }(가운데와 반폭) 그대로다. 밑단을 꼭 그 네모로 깔아 보이는 것과 부딪히는 것이 같게 한다.
// 카메라가 49도로 내려다보므로 높이가 1칸을 넘지 않으면 바로 뒤에 선 병사도 상체가 보인다.
(function (G) {
  'use strict';
  const T = window.THREE, W = G.W, PI = Math.PI, R = {};
  // 바위의 생김새는 맵의 모습(theme)을 따른다: 산은 눈 덮인 능선, 유적은 무너진 돌벽, 협곡과 숲은 통나무 벽, 강은 얼음
  const LOOK = { mountain: 'peak', ruins: 'wall', canyon: 'log', forest: 'log', river: 'ice' }, BASE = { ice: '#7fbfe4', ridge: '#6f82a8', peak: '#6f82a8', wall: '#6f82a8', log: '#8a6a55' };
  const themeOf = (b) => (window.SnowMapPick.of(b.field) || {}).theme || 'field', kindOf = (b, o) => (b.field.rocks[o.id] || {}).kind || '';

  // many(모양, 색, 자리들, 놓기): battle-world.js 의 것. r: 0~1 난수
  // 나무숲, 집, 돌기둥과 둘레의 꾸밈은 battle-props.js 가, 강과 벼랑(o.low)은 땅을 그리는 쪽이 맡는다. 여기서는 kind 없는 바위만 그린다
  R.build = (b, many, r, group) => {
    const theme = themeOf(b), kind = LOOK[theme] || 'ridge', put = {}; G.Props.build(b, many, r, group, theme);
    // 하나를 적는다. at: 바위의 긴 쪽으로 잰 자리, side: 짧은 쪽. 크기도 [짧은 쪽, 높이, 긴 쪽]
    const add = (name, o, side, at, high, size, turn = 0) => { const tall = o.ht >= o.hl; (put[name] = put[name] || []).push({ x: o.x + (tall ? side : at), y: o.y + (tall ? at : side), h: high, s: size, a: (tall ? 0 : PI / 2) + turn }); };
    for (const o of b.rocks) {
      if (o.low || kindOf(b, o)) continue;
      const wide = Math.min(o.hl, o.ht), half = Math.max(o.hl, o.ht); add('base', o, 0, 0, 0.14, [wide * 2, 0.34, half * 2]);
      if (kind === 'log') { // 나란히 누운 통나무 두 줄, 양 끝은 그루터기
        for (const e of [-1, 1]) { add('stump', o, 0, e * (half - wide * 0.96), 0.42, [wide * 0.94, 0.84, wide * 0.94]); add('cut', o, 0, e * (half - wide * 0.96), 0.86, [wide * 0.74, 0.05, wide * 0.74]); }
        const len = half * 2 - wide * 4, n = Math.max(1, Math.round(len / 4)), l = len / n;
        for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const at = -len / 2 + l * (i + 0.5) + (e > 0 && i < n - 1 ? 0.4 : 0), q = wide * 0.49; add('log', o, e * wide * 0.5, at, 0.44, [q, q, l - 0.08]); add('ring', o, e * wide * 0.5, at, 0.44, [q * 0.76, q * 0.76, l]); add('snow', o, e * wide * 0.5 + (r() - 0.5) * 0.1, at + (r() - 0.5) * 0.5, 0.86, [q * 0.72, 0.13, l * (0.3 + r() * 0.13)]); }
        continue;
      }
      if (kind === 'wall') { // 무너진 돌벽: 벽돌을 한 켜씩 엇갈려 쌓고, 윗변은 군데군데 이가 빠졌다
        const n = Math.max(2, Math.round(half * 2 / 0.85)), l = half * 2 / n, H = 0.34; let was = 2;
        for (let i = 0; i < n; i++) {
          const q = r(), rows = i === 0 || i === n - 1 ? 1 + (q < 0.5) : q < 0.2 ? 1 : q < 0.65 ? 2 : 3, at = -half + l * (i + 0.5);
          for (let k = 0; k < rows; k++) { const odd = k % 2 && i > 0 && Math.min(rows, was) > k; add((i + k) % 2 ? 'brick' : 'brick2', o, 0, at + (odd ? -l / 2 : 0), 0.3 + H * (k + 0.5), [wide * 1.36, H - 0.04, l - 0.06]); }
          if (r() < 0.6) add('snow', o, (r() - 0.5) * 0.2, at, 0.3 + H * rows, [wide * 0.5, 0.11, l * (0.4 + r() * 0.25)]); if (r() < 0.3) add('snow', o, (r() < 0.5 ? -1 : 1) * wide * 0.84, at, 0.32, [wide * 0.16, 0.1, l * 0.5]); was = rows;
        }
        continue;
      }
      const n = Math.max(1, Math.round(half * 2 / (kind === 'ice' ? 1.35 : kind === 'peak' ? 1.5 : 1.7))), l = half * 2 / n;
      for (let i = 0; i < n; i++) {
        const at = -half + l * (i + 0.5);
        if (kind === 'ice') { const h = 0.42 + r() * 0.16; add(i % 2 ? 'ice' : 'ice2', o, 0, at, h / 2, [wide * 1.96, h, l - 0.07], (r() - 0.5) * 0.05); add('sheet', o, 0, at, h + 0.03, [wide * 1.55, 0.07, l * 0.62], (r() - 0.5) * 0.12); add('shine', o, -wide * 0.5, at, h + 0.05, [0.16, 0.08, l * 0.7], 0.55); add('shine', o, -wide * 0.18, at, h + 0.05, [0.07, 0.08, l * 0.55], 0.55); continue; }
        if (kind === 'peak') { // 눈 덮인 능선: 모난 봉우리가 줄지어 서고 꼭대기마다 눈
          const h = 0.85 + r() * 0.55, e = i % 2 ? 1 : -1, s = wide * (0.86 + r() * 0.1), t = r() * 2, k = 0.46; add('peak', o, e * wide * 0.08, at, 0.28, [s, h, Math.min(s, l * 0.66)], t); add('tip', o, e * wide * 0.08, at, 0.28 + h * (1 - k) + 0.02, [s * k * 1.12, h * k, Math.min(s, l * 0.66) * k * 1.12], t);
          if (i < n - 1) { add('stone', o, -e * wide * 0.3, at + l / 2, 0.3, [wide * 0.5, 0.36, l * 0.3], r()); add('snow', o, -e * wide * 0.3, at + l / 2, 0.58, [wide * 0.36, 0.12, l * 0.22]); }
          continue;
        }
        const h = 0.56 + r() * 0.14, e = i % 2 ? 1 : -1; add('stone', o, e * wide * 0.06, at, 0.28, [wide * 1.02, h, l * 0.62], r() * 0.24 - 0.12); add('snow', o, e * wide * 0.12, at, 0.24 + h * 0.86, [wide * (0.62 + r() * 0.12), 0.2, l * 0.44]);
      }
    }
    const box = () => new T.BoxGeometry(1, 1, 1), ball = () => new T.SphereGeometry(1, 12, 8), rod = (n = 14) => new T.CylinderGeometry(1, 1, 1, n), lay = (n) => rod(n).rotateX(PI / 2), peak = () => { const g = new T.ConeGeometry(1, 1, 5).translate(0, 0.5, 0).toNonIndexed(); g.computeVertexNormals(); return g; };
    const KIT = { base: [box, BASE[kind]], stone: [() => new T.DodecahedronGeometry(1.06), '#8494b6'], snow: [ball, '#f6faff'], ice: [box, '#a5dbf6'], ice2: [box, '#8fcdef'], sheet: [box, '#c9ebfb'], shine: [box, '#ffffff'], log: [() => lay(12), '#a87750'], ring: [() => lay(12), '#ecc894'], stump: [rod, '#94663f'], cut: [rod, '#ecc894'], peak: [peak, '#8494b6'], tip: [peak, '#f6faff'], brick: [box, '#a3adc4'], brick2: [box, '#808caa'] };
    const Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), P = new T.Vector3(), S = new T.Vector3();
    for (const name in put) many(KIT[name][0](), KIT[name][1], put[name], (m, q) => m.compose(P.set(q.x, q.h, q.y), Q.setFromAxisAngle(UP, q.a), S.set(q.s[0], q.s[1], q.s[2])));
  };
  R.fade = (b) => G.Props.fade(b); // 키 큰 것 뒤의 병사 비쳐 보이기(battle-props.js)

  // ───────── 덤불: 눈 얹은 낮은 관목 무더기. 병사 키보다 낮아 안에 서도 윗몸이 나온다 ─────────
  // 빛 없이 그리도록 면마다 색을 굽는다. 병사 위에 반투명으로 한 번 더 덮을 때(battle-world.js) 두 번의 색이 같아야 티가 나지 않는다
  function shrub() {
    const P = [], C = [], lx = -0.4, ly = 0.8, lz = -0.45, hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    const part = (g, lit, dark) => { const n = g.attributes.normal, p = g.attributes.position, a = hex(lit), d = hex(dark); for (let i = 0; i < p.count; i++) { const k = Math.min(1, Math.max(0, 0.5 + 0.5 * (n.getX(i) * lx + n.getY(i) * ly + n.getZ(i) * lz))); P.push(p.getX(i), p.getY(i), p.getZ(i)); for (let e = 0; e < 3; e++) C.push(d[e] + (a[e] - d[e]) * k); } };
    const ball = (rad, sy, x, y, z, cut = 0) => { const g = new T.IcosahedronGeometry(rad, cut).scale(1, sy, 1).translate(x, y, z); g.computeVertexNormals(); return g; };
    part(ball(0.62, 0.8, 0, 0.4, 0, 1), '#63b884', '#2f7f6c'); part(ball(0.4, 0.8, 0.46, 0.28, 0.16, 1), '#63b884', '#2f7f6c'); part(ball(0.34, 0.8, -0.38, 0.24, 0.3, 1), '#63b884', '#2f7f6c');
    part(ball(0.42, 0.4, -0.05, 0.84, -0.08, 1), '#ffffff', '#b5cbea'); part(ball(0.25, 0.4, 0.44, 0.56, 0.1, 1), '#ffffff', '#b5cbea'); part(ball(0.2, 0.4, -0.4, 0.47, 0.24, 1), '#ffffff', '#b5cbea');
    for (const [x, y, z] of [[0.2, 0.42, 0.56], [-0.12, 0.3, 0.6], [0.62, 0.22, 0.46]]) part(new T.OctahedronGeometry(0.075).translate(x, y, z), '#ff6a55', '#d23a2e'); // 붉은 열매: 바위나 나무와 헷갈리지 않게
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g;
  }
  R.bushes = (b, many, r) => {
    const L = b.field.bushes || []; if (!L.length) return null; const list = [], E = new T.Euler(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3();
    for (const o of L) { const n = Math.max(4, Math.round(o.r * o.r * 1.3)), a0 = r() * 7; for (let i = 0; i < n; i++) { const far = (o.r - 0.45) * Math.sqrt((i + 0.5) / n), a = a0 + i * 2.4; list.push([o.x + Math.cos(a) * far, o.y + Math.sin(a) * far, 0.8 + r() * 0.4, r() * 7]); } }
    list.sort((p, q) => p[1] - q[1]); // 깊이를 쓰지 않고 먼 것부터 칠한다. 병사가 덤불에 묻히지 않고 늘 그 위에 그려진다
    const m = many(shrub(), null, list, (M, [x, y, s, a]) => M.compose(P.set(x, 0, y), Q.setFromEuler(E.set(0, a, 0)), S.set(s, s, s)), 9, new T.MeshBasicMaterial({ vertexColors: true, depthWrite: false })); m.renderOrder = 5; return m;
  };

  // ───────── 보이는데 못 때리는 까닭 ─────────
  // 선분이 바위에 처음 닿는 곳(0~1). 안 닿으면 -1
  function cross(o, x0, y0, x1, y1) {
    let a = 0, b = 1; for (const [p, d, h] of [[x0 - o.x, x1 - x0, o.hl], [y0 - o.y, y1 - y0, o.ht]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p) > h) return -1; continue; } const u = (-h - p) / d, v = (h - p) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); if (a > b) return -1; } return a;
  }
  // 던지는 것은 강과 벼랑(o.low) 위로 지나가므로 그것은 빼고 센다. low 를 켜면 그것까지 센다(땅으로 굴러가는 것)
  const block = (b, u, v, low = false) => { let best = 2, hit = null; for (const o of b.rocks) { if (o.low && !low) continue; const k = cross(o, u.x, u.y, v.x, v.y); if (k >= 0 && k < best) { best = k; hit = o; } } return hit ? { x: u.x + (v.x - u.x) * best, y: u.y + (v.y - u.y) * best, o: hit } : null; };
  const WHY = { wood: '나무에 막혀요', house: '집에 막혀요', pillar: '기둥에 막혀요' };
  let born = null, shots = new Map(), marks = [], said = -999;
  function splat(x, y, dx, dy) { // 뽀얗게 터지고 푸른 부스러기가 던진 쪽으로 튄다
    const far = W.onScreen(W.toScreen(x, y)) ? 1 : 0; if (far) G.sound('rock', 0.8); G.V.fx.push({ k: 'chip', x: x - dx * 0.12, y: y - dy * 0.12, dx, dy, life: 0.5, t: G.V.now(), s: Math.random() * 9 });
    G.V.puff(x - dx * 0.15, y - dy * 0.15, 0.72, 9, 0.7, 0.22, '#ffffff', 0.5); G.V.puff(x - dx * 0.1, y - dy * 0.1, 0.72, 1, 0, 0.5, '#ffffff', 0.35); }
  R.step = (b, me) => {
    if (born !== b) { born = b; shots = new Map(); marks = []; said = -999; } if (!b.rocks.some((o) => !o.low)) return; const V = G.V;
    // 날아가다 바위에 부딪혀 사라진 눈덩이
    const now = new Map(); for (const s of b.shots) now.set(s.id, { x: s.x, y: s.y, dx: s.dx, dy: s.dy, v: s.speed / 30 });
    for (const [id, s] of shots) { if (now.has(id)) continue; const to = { x: s.x + s.dx * s.v * 1.5, y: s.y + s.dy * s.v * 1.5 }, p = block(b, s, to); if (p && (G.noFog || W.fog.at(p.x, p.y))) splat(p.x, p.y, s.dx, s.dy); } shots = now;
    // 닿을 거리의 적이 모두 바위 너머라 못 던지는 우리 병사: 한 번 던져 본 눈이 바위에서 부서진다(그림만)
    if (b.over || b.now % 8) return; marks = marks.filter((m) => b.now - m.t < 40);
    const foes = b.live.filter((v) => v.team !== me && v.alive && b.visible(me, v)); if (!foes.length) return;
    for (const u of b.bodies) {
      if (marks.length >= 3) break; if (u.owner !== V.player || u.guide || u.atk.kind !== 'direct' || u.act || u.job || u.order.type === 'move' || Math.hypot(u.vx, u.vy) > 0.5) continue;
      let near = null, at = null, bd = 99; for (const v of foes) { const d = Math.hypot(v.x - u.x, v.y - u.y) - u.r - v.r; if (d > u.atk.range || d < (u.atk.minRange || 0)) continue; const p = block(b, u, v); if (!p) { near = null; bd = -1; break; } if (d < bd) { bd = d; near = v; at = p; } }
      if (!near || marks.some((m) => Math.hypot(m.x - at.x, m.y - at.y) < 3)) continue; const s = V.units.get(u.id), d = Math.hypot(at.x - u.x, at.y - u.y) || 1; marks.push({ x: at.x, y: at.y, fx: s.rx ?? u.x, fy: s.ry ?? u.y, t: b.now, dx: (at.x - u.x) / d, dy: (at.y - u.y) / d, hit: false });
      if (b.now - said > 180) { said = b.now; V.say(at.x, at.y, WHY[kindOf(b, at.o)] || '바위에 막혀요', '#ffffff', 17, 1.3); }
    }
  };
  // 던져 본 눈덩이: 0.3초쯤 날아가 바위에서 부서진다
  R.frame = (b, crowd, part) => {
    for (const m of marks) { const k = (b.now + part - m.t) / 9; if (k < 1) crowd.fx('ball', m.fx + (m.x - m.fx) * k, 0.8 + 0.3 * Math.sin(k * PI), m.fy + (m.y - m.fy) * k, 0.16, '#ffffff'); else if (!m.hit) { m.hit = true; splat(m.x, m.y, m.dx, m.dy); } }
  };
  R.marks = () => marks; R.block = block; R.splat = splat; G.Rocks = R;
})(window.SnowGame);
