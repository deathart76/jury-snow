// 바위: 맵마다 다른 모양으로 그리기, 바위에 막힌 눈덩이 보이기.
// 막히는 넓이는 엔진의 b.rocks { x, y, hl, ht }(가운데와 반폭) 그대로다. 밑단을 꼭 그 네모로 깔아 보이는 것과 부딪히는 것이 같게 한다.
// 카메라가 49도로 내려다보므로 높이가 1칸을 넘지 않으면 바로 뒤에 선 병사도 상체가 보인다.
(function (G) {
  'use strict';
  const T = window.THREE, W = G.W, PI = Math.PI, R = {};
  const look = (b) => { const m = window.SnowMapPick.of(b.field); return { forks: 'ice', stones: 'boulder', bend: 'log', mill: 'log', castle: 'ice', fork3: 'ice' }[m && m.id] || 'ridge'; };
  const BASE = { ice: '#7fbfe4', boulder: '#6f82a8', ridge: '#6f82a8', log: '#8a6a55' };

  // many(모양, 색, 자리들, 놓기): battle-world.js 의 것. r: 0~1 난수
  R.build = (b, many, r) => {
    const rocks = b.rocks; if (!rocks.length) return; const kind = look(b), put = {};
    // 하나를 적는다. at: 바위의 긴 쪽으로 잰 자리, side: 짧은 쪽. 크기도 [짧은 쪽, 높이, 긴 쪽]
    const add = (name, o, side, at, high, size, turn = 0) => { const tall = o.ht >= o.hl; (put[name] = put[name] || []).push({ x: o.x + (tall ? side : at), y: o.y + (tall ? at : side), h: high, s: size, a: (tall ? 0 : PI / 2) + turn }); };
    for (const o of rocks) {
      const wide = Math.min(o.hl, o.ht), half = Math.max(o.hl, o.ht); add('base', o, 0, 0, 0.14, [wide * 2, 0.34, half * 2]);
      if (kind === 'boulder') {
        add('stone', o, 0, 0, 0.32, [wide * 0.98, 0.72, half * 0.98], r() * 0.3); add('snow', o, -0.1, -0.15, 0.86, [wide * 0.72, 0.24, half * 0.66]);
        for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const s = 0.42 + r() * 0.12; add('stone', o, i * (wide - s * 0.92), k * (half - s * 0.92), 0.3, [s, s * 0.9, s]); add('snow', o, i * (wide - s * 0.92), k * (half - s * 0.92), 0.3 + s * 0.72, [s * 0.7, 0.13, s * 0.7]); }
        continue;
      }
      if (kind === 'log') { // 나란히 누운 통나무 두 줄, 양 끝은 그루터기
        for (const e of [-1, 1]) { add('stump', o, 0, e * (half - wide * 0.96), 0.42, [wide * 0.94, 0.84, wide * 0.94]); add('cut', o, 0, e * (half - wide * 0.96), 0.86, [wide * 0.74, 0.05, wide * 0.74]); }
        const len = half * 2 - wide * 4, n = Math.max(1, Math.round(len / 4)), l = len / n;
        for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const at = -len / 2 + l * (i + 0.5) + (e > 0 && i < n - 1 ? 0.4 : 0), q = wide * 0.49; add('log', o, e * wide * 0.5, at, 0.44, [q, q, l - 0.08]); add('ring', o, e * wide * 0.5, at, 0.44, [q * 0.76, q * 0.76, l]); add('snow', o, e * wide * 0.5 + (r() - 0.5) * 0.1, at + (r() - 0.5) * 0.5, 0.86, [q * 0.72, 0.13, l * (0.3 + r() * 0.13)]); }
        continue;
      }
      const n = Math.max(1, Math.round(half * 2 / (kind === 'ice' ? 1.35 : 1.7))), l = half * 2 / n;
      for (let i = 0; i < n; i++) {
        const at = -half + l * (i + 0.5);
        if (kind === 'ice') { const h = 0.42 + r() * 0.16; add(i % 2 ? 'ice' : 'ice2', o, 0, at, h / 2, [wide * 1.96, h, l - 0.07], (r() - 0.5) * 0.05); add('sheet', o, 0, at, h + 0.03, [wide * 1.55, 0.07, l * 0.62], (r() - 0.5) * 0.12); add('shine', o, -wide * 0.5, at, h + 0.05, [0.16, 0.08, l * 0.7], 0.55); add('shine', o, -wide * 0.18, at, h + 0.05, [0.07, 0.08, l * 0.55], 0.55); continue; }
        const h = 0.56 + r() * 0.14, e = i % 2 ? 1 : -1; add('stone', o, e * wide * 0.06, at, 0.28, [wide * 1.02, h, l * 0.62], r() * 0.24 - 0.12); add('snow', o, e * wide * 0.12, at, 0.24 + h * 0.86, [wide * (0.62 + r() * 0.12), 0.2, l * 0.44]);
      }
    }
    const box = () => new T.BoxGeometry(1, 1, 1), ball = () => new T.SphereGeometry(1, 12, 8), rod = (n = 14) => new T.CylinderGeometry(1, 1, 1, n), lay = (n) => rod(n).rotateX(PI / 2);
    const KIT = { base: [box, BASE[kind]], stone: [() => new T.DodecahedronGeometry(1.06), '#8494b6'], snow: [ball, '#f6faff'], ice: [box, '#a5dbf6'], ice2: [box, '#8fcdef'], sheet: [box, '#c9ebfb'], shine: [box, '#ffffff'], log: [() => lay(12), '#a87750'], ring: [() => lay(12), '#ecc894'], stump: [rod, '#94663f'], cut: [rod, '#ecc894'] };
    const Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), P = new T.Vector3(), S = new T.Vector3();
    for (const name in put) many(KIT[name][0](), KIT[name][1], put[name], (m, q) => m.compose(P.set(q.x, q.h, q.y), Q.setFromAxisAngle(UP, q.a), S.set(q.s[0], q.s[1], q.s[2])));
  };

  // ───────── 보이는데 못 때리는 까닭 ─────────
  // 선분이 바위에 처음 닿는 곳(0~1). 안 닿으면 -1
  function cross(o, x0, y0, x1, y1) {
    let a = 0, b = 1; for (const [p, d, h] of [[x0 - o.x, x1 - x0, o.hl], [y0 - o.y, y1 - y0, o.ht]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p) > h) return -1; continue; } const u = (-h - p) / d, v = (h - p) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); if (a > b) return -1; } return a;
  }
  const block = (b, u, v) => { let best = 2; for (const o of b.rocks) { const k = cross(o, u.x, u.y, v.x, v.y); if (k >= 0 && k < best) best = k; } return best > 1 ? null : { x: u.x + (v.x - u.x) * best, y: u.y + (v.y - u.y) * best }; };
  let born = null, shots = new Map(), marks = [], said = -999;
  function splat(x, y, dx, dy) { // 뽀얗게 터지고 푸른 부스러기가 던진 쪽으로 튄다
    const far = W.onScreen(W.toScreen(x, y)) ? 1 : 0; if (far) G.sound('rock', 0.8); G.V.fx.push({ k: 'chip', x: x - dx * 0.12, y: y - dy * 0.12, dx, dy, life: 0.5, t: G.V.now(), s: Math.random() * 9 });
    G.V.puff(x - dx * 0.15, y - dy * 0.15, 0.72, 9, 0.7, 0.22, '#ffffff', 0.5); G.V.puff(x - dx * 0.1, y - dy * 0.1, 0.72, 1, 0, 0.5, '#ffffff', 0.35); }
  R.step = (b, me) => {
    if (born !== b) { born = b; shots = new Map(); marks = []; said = -999; } if (!b.rocks.length) return; const V = G.V;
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
      if (b.now - said > 180) { said = b.now; V.say(at.x, at.y, '바위에 막혀요', '#ffffff', 17, 1.3); }
    }
  };
  // 던져 본 눈덩이: 0.3초쯤 날아가 바위에서 부서진다
  R.frame = (b, crowd, part) => {
    for (const m of marks) { const k = (b.now + part - m.t) / 9; if (k < 1) crowd.fx('ball', m.fx + (m.x - m.fx) * k, 0.8 + 0.3 * Math.sin(k * PI), m.fy + (m.y - m.fy) * k, 0.16, '#ffffff'); else if (!m.hit) { m.hit = true; splat(m.x, m.y, m.dx, m.dy); } }
  };
  R.marks = () => marks; R.block = block; R.splat = splat; G.Rocks = R;
})(window.SnowGame);
