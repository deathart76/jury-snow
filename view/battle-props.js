// 막는 큰 소품(나무숲, 집, 돌기둥)과 전장 둘레의 꾸밈. 바위는 battle-rocks.js 가 그리고 여기를 부른다.
// 막히는 넓이는 엔진의 b.rocks { x, y, hl, ht } 그대로다. 밑단을 꼭 그 네모로 깔고 그 위의 것은 네모 안에만 세운다.
// 키 큰 것은 덩이마다 한 그물로 합쳐 따로 그린다. 뒤에 병사가 서면 그 덩이만 옅어진다.
(function (G) {
  'use strict';
  const T = window.THREE, W = G.W, PI = Math.PI, P = {}, SNOW = '#f6faff';
  const solid = (g) => (g.index ? g.toNonIndexed() : g), flat = (g) => { g = solid(g); g.computeVertexNormals(); return g; };
  // 맞배지붕: 용마루가 x 쪽으로 -1~1, 처마는 z ±1, 높이 0~1. 밑면은 없다
  function gable() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 1, 1, 0, 1, 1, 1, 0, -1, 0, 1, 1, 1, 0, -1, 1, 0, 1, 0, -1, -1, 0, -1, -1, 1, 0, 1, 0, -1, -1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, -1, 1, 1, 0, -1, 0, -1, -1, 0, 1, -1, 1, 0], 3)); g.computeVertexNormals(); return g; }
  // 눈 둔덕: 모서리가 둥근 네모(반폭 hx, hz, 모서리 R)가 위로 갈수록 좁아진다. 밑변이 막는 네모에 거의 맞는다
  function mound(hx, hz, R) {
    const P = [], I = [], N = 5, low = Math.min(hx, hz), rings = [[0.04, 0], [0.12, 0.2], [Math.min(0.42, low * 0.4), 0.36], [Math.min(0.85, low * 0.7), 0.43]];
    for (const [inset, y] of rings) for (let k = 0; k < 4; k++) for (let i = 0; i < N; i++) { const rr = Math.max(0.05, Math.min(R, low) - inset), a = (k + i / (N - 1)) * PI / 2, sx = k === 0 || k === 3 ? 1 : -1, sz = k < 2 ? 1 : -1; P.push(sx * (hx - inset - rr) + rr * Math.cos(a), y, sz * (hz - inset - rr) + rr * Math.sin(a)); }
    const n = N * 4, top = rings.length - 1; P.push(0, 0.45, 0);
    for (let j = 0; j < top; j++) for (let i = 0; i < n; i++) { const lo = j * n + i, lo1 = j * n + (i + 1) % n, up = lo + n, up1 = lo1 + n; I.push(lo, up, lo1, lo1, up, up1); }
    for (let i = 0; i < n; i++) I.push(top * n + i, rings.length * n, top * n + (i + 1) % n);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g.toNonIndexed();
  }
  // 층에 얹힌 눈 모자: 원뿔 겉면을 꼭대기부터 덮고 아랫단이 n 갈래로 물결친다. cover: 덮는 정도(0~1)
  const CAPS = {}, cap = (n, cover) => {
    const key = n + '/' + cover; if (CAPS[key]) return CAPS[key]; const P = [0, 0.5, 0], I = [], M = 28;
    for (let i = 0; i < M; i++) { const a = i / M * PI * 2, f = Math.min(1, cover * (1 + 0.11 * Math.cos(a * n) + 0.04 * Math.cos(a * (n + 2) + 1))); P.push(f * Math.cos(a), 0.5 - f, f * Math.sin(a)); I.push(0, 1 + (i + 1) % M, 1 + i); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return (CAPS[key] = g.toNonIndexed());
  };
  const GEO = { clump: new T.IcosahedronGeometry(1, 0), box: solid(new T.BoxGeometry(1, 1, 1)), rod: solid(new T.CylinderGeometry(1, 1, 1, 10)), lay: solid(new T.CylinderGeometry(1, 1, 1, 8).rotateZ(PI / 2)), hex: flat(new T.CylinderGeometry(0.8, 1.04, 1, 6)), cone: solid(new T.ConeGeometry(1, 1, 8)), ball: solid(new T.SphereGeometry(1, 10, 6)), stone: flat(new T.DodecahedronGeometry(1.06)), spike: flat(new T.ConeGeometry(1, 1, 4).rotateX(PI).translate(0, -0.5, 0)), roof: gable() };

  // 여러 모양을 색을 구워 한 그물로 합친다. at: 다음에 넣을 것들의 자리와 크기, add: 모양 하나(크기는 [x, y, z], a: 돌림)
  function lump() {
    const pos = [], nor = [], col = [], M = new T.Matrix4(), B = new T.Matrix4(), N = new T.Matrix3(), v = new T.Vector3(), X = new T.Vector3(), S = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler(), c = new T.Color();
    return {
      at(x, z, s = 1, sy = s, tx = 0, tz = 0) { B.compose(X.set(x, 0, z), Q.setFromEuler(E.set(tx, 0, tz)), S.set(s, sy, s)); return this; }, // tx, tz: 기울기
      add(g, hex, x, y, z, sx, sy, sz, a = 0) {
        M.compose(X.set(x, y, z), Q.setFromEuler(E.set(0, a, 0)), S.set(sx, sy, sz)).premultiply(B); N.getNormalMatrix(M); c.set(hex); const p = g.attributes.position, n = g.attributes.normal;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
        return this;
      },
      mesh(x, y, z) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, transparent: true })); m.position.set(x, y, z); return m; }
    };
  }

  let talls = [], smoke = null, fires = []; // talls: 키 큰 덩이 { x, y, hl, ht, reach, mat, k }. reach: 뒤로 가리는 칸 수. fires: 굴뚝 끝 [x, 높이, z]
  const rise = (group, L, o, box, reach) => { const m = L.mesh(o.x, W.high(o.x, o.y), o.y); group.add(m); talls.push({ x: box.x, y: box.y, hl: box.hl, ht: box.ht, reach, mat: m.material, k: 1 }); };

  // ───────── 나무숲: 둥근 눈 둔덕 위에 크고 작은 전나무가 엉겨 선다. 가지가 네모를 0.2칸 넘게 나가지 않는다 ─────────
  // 초록은 들어가 숨는 덤불보다 짙게 한다(막힌 숲과 한눈에 갈리게)
  const GREEN = ['#3b7a72', '#347066', '#438578'], FIR = [[1.05, 1.3, 1.0], [0.82, 1.1, 1.75], [0.55, 0.95, 2.4]], DRIFT = '#e9f0fb';
  function wood(group, o, r) {
    const upright = o.ht > o.hl, half = Math.max(o.hl, o.ht), wide = Math.min(o.hl, o.ht), big = Math.min(1.2, wide * 0.8), parts = Math.ceil(half / 4.5), len = half * 2 / parts, trees = [], xz = (at, side) => (upright ? [side, at] : [at, side]);
    for (let t = 0; t < 110; t++) { // 큰 것부터 자리를 잡고, 작은 것이 틈을 메운다
      const s = big * [1, 0.8, 0.6][t < 30 ? 0 : t < 70 ? 1 : 2] * (0.92 + r() * 0.16), at = (r() * 2 - 1) * Math.max(0, half - s * 0.85), side = (r() * 2 - 1) * Math.max(0, wide - s * 0.85);
      if (!trees.some((q) => Math.hypot(q.at - at, q.side - side) < (q.s + s) * 0.6)) trees.push({ at, side, s, hue: GREEN[Math.floor(r() * 3)], tx: (r() - 0.5) * 0.2, tz: (r() - 0.5) * 0.2, bare: r() < 0.34 }); // bare: 눈이 적게 얹힌 나무
    }
    // 둔덕과 그 위의 낮은 것(작은 수풀, 그루터기)은 옅어지지 않는다
    const B = lump().at(0, 0).add(mound(o.hl, o.ht, 0.9), DRIFT, 0, 0, 0, 1, 0.7, 1);
    for (let i = 0; i < half * 1.6; i++) {
      const end = r() < 0.2, at = end ? (r() < 0.5 ? -1 : 1) * (half - 0.45) : (r() * 2 - 1) * (half - 0.6), side = end ? (r() * 2 - 1) * (wide - 0.6) : (r() < 0.75 ? 1 : -1) * (wide - 0.42), s = 0.8 + r() * 0.4; if (trees.some((q) => Math.hypot(q.at - at, q.side - side) < 0.42)) continue;
      B.at(...xz(at, side), s);
      if (r() < 0.75) B.add(GEO.clump, '#2f6a60', 0, 0.3, 0, 0.3, 0.22, 0.3, r() * 3).add(GEO.ball, SNOW, 0.03, 0.46, -0.03, 0.2, 0.09, 0.2);
      else B.add(GEO.rod, '#8a5f45', 0, 0.3, 0, 0.16, 0.3, 0.16).add(GEO.rod, '#ecc894', 0, 0.455, 0, 0.13, 0.02, 0.13).add(GEO.ball, SNOW, 0.05, 0.48, -0.04, 0.1, 0.05, 0.1);
    }
    const m = B.mesh(o.x, W.high(o.x, o.y), o.y); m.material.transparent = false; group.add(m);
    for (let k = 0; k < parts; k++) { // 긴 숲은 토막마다 따로 옅어진다
      const mid = -half + len * (k + 0.5), L = lump(), own = trees.filter((t) => Math.min(parts - 1, Math.floor((t.at + half) / len)) === k); let top = 1; if (!own.length) continue;
      for (const t of own) {
        L.at(...xz(t.at, t.side), t.s, t.s * 0.9, t.tx, t.tz).add(GEO.rod, '#8a5f45', 0, 0.6, 0, 0.17, 0.9, 0.17); top = Math.max(top, t.s * 2.7);
        for (const [rad, high, y] of FIR) { const up = y > 2, cover = (t.bare ? [0.6, 0.67] : [0.74, 0.82, 0.9])[Math.floor(r() * (t.bare ? 2 : 3))] - (up ? 0.24 : 0); /* 아래 두 층은 윗층에 가려 바깥쪽만 보이므로 더 넓게 덮는다 */ L.add(GEO.cone, t.hue, 0, y, 0, rad, high, rad, r() * 3).add(cap(3 + Math.floor(r() * 3), cover), SNOW, 0, y + 0.035, 0, rad * 1.07, high, rad * 1.07, r() * 7); }
      }
      const c = xz(mid, 0); rise(group, L, o, { x: o.x + c[0], y: o.y + c[1], hl: upright ? wide : len / 2, ht: upright ? len / 2 : wide }, top * 0.87);
    }
  }

  // ───────── 집: 벽이 막는 네모를 거의 채우고 벽 밑에는 쌓인 눈. 맞배지붕에 두툼한 눈 이불, 굴뚝, 불 켜진 창, 처마 고드름 ─────────
  // 용마루는 긴 쪽으로 눕는다. 긴 집은 본채와 낮은 곁채로 나눠 지붕이 흰 판 하나로 보이지 않게 한다
  // 벽과 지붕 색: 편 색(빨강 파랑 보라 주황 하늘)과 헷갈리지 않게 차분한 것만(벽돌색, 청회색, 이끼색)
  const PAINT = [['#ead9b8', '#9a5f4e'], ['#dcd3c2', '#5f6c8a'], ['#e6d2a8', '#5d7568'], ['#d8c3a5', '#5f6c8a'], ['#cfd6c4', '#9a5f4e']], WOOD = '#7a5638', GLOW = '#ffd97a';
  function house(group, o, r, n) {
    const alongX = o.hl >= o.ht, a = alongX ? o.hl : o.ht, e = alongX ? o.ht : o.hl, L = lump().at(0, 0), [wall, tile] = PAINT[(n * 3 + Math.floor(r() * 2)) % PAINT.length]; // a: 용마루 쪽 반, e: 처마 쪽 반
    const we = e - 0.22, re = e + 0.06, turn = alongX ? 0 : PI / 2, w = r() < 0.5 ? 1 : -1, cut = alongX && a >= 3 ? w * (a - a * 0.64) : w * a, TOP = 1.95; let peakAll = 0; // cut: 본채와 곁채가 만나는 자리(곁채가 없으면 끝)
    const put = (g, hex, u, y, v, su, sy, sv) => L.add(g, hex, alongX ? u : v, y, alongX ? v : u, su, sy, sv, turn); // u: 용마루 쪽 자리, v: 처마 쪽 자리
    L.add(mound(o.hl, o.ht, 0.5), DRIFT, 0, 0, 0, 1, 0.7, 1);
    // 한 채: u0~u1 에 벽과 지붕과 눈. in0, in1: 양 끝 벽을 안으로 들이는 길이
    const body = (u0, u1, in0, in1, top, k) => {
      const uc = (u0 + u1) / 2, ul = (u1 - u0) / 2, wc = (u0 + in0 + u1 - in1) / 2, wl = (u1 - in1 - u0 - in0) / 2, eave = top - 0.1, high = re * 0.5 * k, peak = eave + high, at = (v) => eave + high * (1 - Math.abs(v) / re); peakAll = Math.max(peakAll, peak);
      put(GEO.box, wall, wc, top / 2, 0, wl * 2, top, we * 2); put(GEO.roof, wall, wc, top, 0, wl, peak - 0.04 - top, we);
      put(GEO.roof, tile, uc, eave, 0, ul + 0.04, high, re); put(GEO.roof, '#d3dff1', uc, eave + 0.52, 0, ul - 0.1, high * (re - 0.7) / re, re - 0.7);
      // 눈 이불의 가장자리: 크고 작은 덩이가 물결치고 더러는 처마 아래로 늘어진다. 사이로 지붕 색이 보인다
      for (const sv of alongX ? [1] : [-1, 1]) for (let u = u0 + 0.3; u < u1 - 0.2;) { const l = 0.34 + r() * 0.26, hang = r() < 0.3, v = re - (hang ? 0.14 : 0.5 + r() * 0.2); put(GEO.ball, SNOW, u + l * 0.8, at(v) + (hang ? 0.02 : 0.12), sv * v, l, 0.18, hang ? 0.42 : 0.36); u += l * 1.7; }
      for (const sv of alongX ? [1] : [-1, 1]) for (let u = u0 + 0.3; u < u1 - 0.25; u += 0.42 + r() * 0.3) put(GEO.spike, '#cdeaff', u, eave + 0.03, sv * (re - 0.03), 0.055, 0.14 + r() * 0.3, 0.055); // 고드름: 보이는 처마에만
      return { peak, at };
    };
    const own = w > 0 ? body(-a, cut, 0.2, cut < a ? -0.05 : 0.2, TOP, 1) : body(cut, a, cut > -a ? -0.05 : 0.2, 0.2, TOP, 1), main = own.peak;
    if (Math.abs(cut) < a) { if (w > 0) body(cut, a, 0, 0.2, 1.5, 0.86); else body(-a, cut, 0.2, 0, 1.5, 0.86); }
    const cu = (w > 0 ? (-a + cut) / 2 : (cut + a) / 2) + (r() - 0.5) * a * 0.3, cv = -re * 0.32; put(GEO.box, '#9a7466', cu, main - 0.1, cv, 0.5, 1.1, 0.5); put(GEO.box, SNOW, cu, main + 0.5, cv, 0.64, 0.12, 0.64); fires.push([o.x + (alongX ? cu : cv), W.high(o.x, o.y) + main + 0.62, o.y + (alongX ? cv : cu)]);
    if (alongX) { // 박공창: 남쪽 지붕의 흰 면을 쪼갠다
      const x = (w > 0 ? (-a + cut) / 2 : (cut + a) / 2) - Math.sign(cu || 1) * a * 0.18, v = re * 0.5, y = own.at(v);
      L.add(GEO.box, wall, x, y + 0.2, v, 0.8, 0.75, 0.8).add(GEO.roof, tile, x, y + 0.55, v + 0.02, 0.46, 0.34, 0.52, PI / 2).add(GEO.roof, SNOW, x, y + 0.68, v - 0.05, 0.38, 0.3, 0.36, PI / 2).add(GEO.box, WOOD, x, y + 0.26, v + 0.4, 0.5, 0.46, 0.04).add(GEO.box, GLOW, x, y + 0.26, v + 0.41, 0.38, 0.34, 0.04);
    }
    // 카메라를 보는 남쪽 벽: 문과 창. 곁채의 창은 조금 낮다
    const z = (alongX ? we : a - 0.2) + 0.02, sw = alongX ? a - 0.2 : we, slots = alongX ? [-0.74, -0.25, 0.25, 0.74].map((k) => k * sw) : [-0.62 * sw, 0, 0.62 * sw], door = alongX ? slots[w > 0 ? 1 : 2] : 0, lit = [];
    L.add(GEO.box, WOOD, door, 0.62, z, 0.66, 1.1, 0.08).add(GEO.box, SNOW, door, 0.1, z + 0.2, 0.95, 0.2, 0.36).add(GEO.ball, GLOW, door + 0.2, 0.62, z + 0.05, 0.05, 0.05, 0.05);
    const pane = (x, y, s) => { L.add(GEO.box, WOOD, x, y, z, 0.74 * s, 0.7 * s, 0.06).add(GEO.box, GLOW, x, y, z + 0.02, 0.58 * s, 0.54 * s, 0.06).add(GEO.box, WOOD, x, y, z + 0.03, 0.05, 0.54 * s, 0.06).add(GEO.box, WOOD, x, y, z + 0.03, 0.58 * s, 0.05, 0.06).add(GEO.box, SNOW, x, y - 0.38 * s, z + 0.08, 0.82 * s, 0.08, 0.18); };
    for (const x of slots) if (x !== door) { const low = Math.abs(cut) < a && (w > 0 ? x > cut : x < cut); pane(x, low ? 0.92 : 1.2, low ? 0.86 : 1); lit.push(o.x + x); } if (!alongX) pane(0, TOP + 0.4, 0.6);
    rise(group, L, o, o, Math.max((TOP - 0.1) * 0.87, peakAll * 0.87 - (alongX ? e : 0)) + 0.3); return lit;
  }

  // ───────── 돌기둥: 밑단은 막는 네모 그대로, 그 위로 여섯모 기둥과 눈 모자. 유적에서는 머릿돌을 얹고 더러는 부러져 있다 ─────────
  function pillar(group, o, r, old) {
    const L = lump().at(0, 0), wide = Math.min(o.hl, o.ht), half = Math.max(o.hl, o.ht), broken = old && r() < 0.5; let top = 2.76;
    L.add(GEO.box, '#6f82a8', 0, 0.14, 0, o.hl * 2, 0.34, o.ht * 2);
    const pebble = (x, z, s) => L.add(GEO.stone, '#8494b6', x, 0.3, z, s, s * 0.9, s).add(GEO.ball, SNOW, x, 0.3 + s * 0.72, z, s * 0.7, 0.13, s * 0.7);
    if (!old) { L.add(GEO.hex, '#8494b6', 0, 1.25, 0, o.hl * 0.92, 2.5, o.ht * 0.92).add(GEO.ball, SNOW, 0, 2.5, 0, o.hl * 0.8, 0.26, o.ht * 0.8); for (const [i, k] of [[-1, 1], [1, -1]]) { const s = 0.4 + r() * 0.1; pebble(i * (o.hl - s * 0.9), k * (o.ht - s * 0.9), s); } }
    else if (!broken) { L.add(GEO.hex, '#8f9bb8', 0, 0.42, 0, o.hl * 0.95, 0.24, o.ht * 0.95).add(GEO.hex, '#8494b6', 0, 1.45, 0, o.hl * 0.76, 2.0, o.ht * 0.76).add(GEO.box, '#8f9bb8', 0, 2.52, 0, o.hl * 1.3, 0.22, o.ht * 1.3).add(GEO.ball, SNOW, 0, 2.63, 0, o.hl * 0.7, 0.2, o.ht * 0.7); top = 2.83; }
    else { // 부러진 기둥: 비스듬히 남은 윗동과 앞에 구른 토막
      const h = 1.0 + r() * 0.6, e = r() < 0.5 ? 1 : -1; top = h + 0.75;
      L.add(GEO.hex, '#8f9bb8', 0, 0.42, 0, o.hl * 0.95, 0.24, o.ht * 0.95).add(GEO.hex, '#8494b6', 0, 0.3 + h / 2, 0, o.hl * 0.76, h, o.ht * 0.76).add(GEO.hex, '#8494b6', e * 0.14, 0.3 + h + 0.12, -0.1, o.hl * 0.5, 0.36, o.ht * 0.5, 0.5).add(GEO.ball, SNOW, e * 0.1, 0.3 + h + 0.3, -0.1, o.hl * 0.36, 0.12, o.ht * 0.36);
      L.add(GEO.lay, '#8f9bb8', -e * (wide - 0.62), 0.63, half - 0.36, 0.9, 0.33, 0.33).add(GEO.ball, SNOW, -e * (wide - 0.62), 0.93, half - 0.36, 0.34, 0.08, 0.2); pebble(e * (o.hl - 0.4), -(o.ht - 0.4), 0.42);
    }
    rise(group, L, o, o, top * 0.87);
  }

  // ───────── 전장 둘레의 꾸밈: 막지 않는다. 전장 안에는 두지 않는다 ─────────
  // 부품: [모양, 색, 옆, 높이, 앞, 크기 x, y, z]
  const brown = '#94663f', plank = '#a87750', pale = '#ecc894', grey = '#8494b6', grey2 = '#8f9bb8';
  const KIT = {
    lamp: [['rod', '#5b6478', 0, 1.1, 0, 0.06, 2.2, 0.06], ['rod', '#5b6478', 0, 0.1, 0, 0.15, 0.2, 0.15], ['box', GLOW, 0, 2.32, 0, 0.26, 0.3, 0.26], ['roof4', '#5b6478', 0, 2.58, 0, 0.28, 0.22, 0.28], ['ball', SNOW, 0, 2.67, 0, 0.16, 0.08, 0.16]],
    fence: [[-1.2, 0, 1.2].map((x) => ['rod', brown, x, 0.4, 0, 0.08, 0.8, 0.08]), [-1.2, 0, 1.2].map((x) => ['ball', SNOW, x, 0.82, 0, 0.11, 0.06, 0.11]), [['box', plank, 0, 0.34, 0, 2.5, 0.08, 0.06], ['box', plank, 0, 0.6, 0, 2.5, 0.08, 0.06], ['box', SNOW, 0, 0.66, 0, 2.3, 0.05, 0.1]]].flat(),
    stump: [['rod', brown, 0, 0.25, 0, 0.42, 0.5, 0.42], ['rod', pale, 0, 0.51, 0, 0.34, 0.03, 0.34], ['ball', SNOW, 0.1, 0.54, -0.08, 0.26, 0.08, 0.22]],
    birdhouse: [['rod', brown, 0, 0.75, 0, 0.05, 1.5, 0.05], ['box', '#d8b98a', 0, 1.68, 0, 0.44, 0.4, 0.4], ['roof4', '#8b5d4b', 0, 2.02, 0, 0.42, 0.3, 0.42], ['roof4', SNOW, 0, 2.1, 0, 0.3, 0.22, 0.3], ['box', '#4a3a30', 0, 1.7, 0.2, 0.13, 0.13, 0.03]],
    column: [['lay', grey2, 0, 0.38, -0.5, 0.38, 0.38, 1.5], ['lay', grey2, 0.12, 0.38, 0.95, 0.38, 0.38, 0.7], ['box', grey, 0, 0.45, -1.4, 0.95, 0.9, 0.2], ['ball', SNOW, 0, 0.74, -0.5, 0.26, 0.08, 0.6], ['ball', SNOW, 0.12, 0.74, 0.95, 0.24, 0.08, 0.28]],
    block: [['box', grey2, 0, 0.25, 0, 0.85, 0.5, 0.6], ['box', grey, 0.75, 0.17, 0.15, 0.5, 0.34, 0.5], ['box', SNOW, 0, 0.52, 0, 0.7, 0.06, 0.48]],
    hole: [['rod', SNOW, 0, 0.05, 0, 0.82, 0.1, 0.82], ['rod', '#3f74b5', 0, 0.06, 0, 0.6, 0.1, 0.6], ['tilt', brown, 0.85, 0, 0, 0.025, 1.2, 0.025], ['rod', '#7c8aa8', 1.0, 0.12, 0.45, 0.15, 0.24, 0.15], ['box', plank, 1.05, 0.28, -0.1, 0.34, 0.06, 0.3], ['box', brown, 1.05, 0.13, -0.1, 0.26, 0.26, 0.2]],
    boat: [['hull', plank, 0, 0.45, 0, 0.55, 0.42, 1.3], ['rod', SNOW, 0, 0.44, 0, 0.46, 0.04, 1.12], ['box', pale, 0, 0.47, 0.2, 0.95, 0.05, 0.2], ['lay', brown, 0.62, 0.5, 0, 0.03, 0.03, 1.5]],
    sign: [['rod', brown, 0, 0.65, 0, 0.06, 1.3, 0.06], ['box', pale, 0.12, 1.12, 0, 0.8, 0.24, 0.06], ['box', '#e2bb84', -0.1, 0.8, 0, 0.62, 0.2, 0.06], ['box', SNOW, 0.12, 1.26, 0, 0.8, 0.05, 0.12]],
    cairn: [['stone', grey, 0, 0.28, 0, 0.5, 0.36, 0.5], ['stone', grey2, 0.04, 0.72, 0, 0.34, 0.26, 0.34], ['stone', grey, 0, 1.02, 0.02, 0.2, 0.16, 0.2], ['ball', SNOW, 0, 1.18, 0, 0.17, 0.06, 0.17]],
    logs: [[[-0.27, 0.27], [0.27, 0.27], [0, 0.72]].flatMap(([x, y]) => [['lay', plank, x, y, 0, 0.26, 0.26, 1.6], ['lay', pale, x, y, 0, 0.2, 0.2, 1.62]]), [['ball', SNOW, 0, 0.97, 0, 0.22, 0.07, 0.7]]].flat(),
    hay: [['cone', '#dcc27a', 0, 0.55, 0, 0.8, 1.1, 0.8], ['cone', SNOW, 0, 0.95, 0, 0.5, 0.55, 0.5]]
  };
  // 땅 담당(battle-ground.js)이 둘레에 놓는 것(산·협곡의 큰 바위, 유적의 부러진 기둥, 마을 울타리, 빽빽한 숲)과 두 겹이 되지 않게 그 맵에서는 종류를 줄이고 드물게 둔다(SPARSE: 간격의 배수)
  const SETS = { village: ['lamp'], forest: ['stump', 'birdhouse', 'stump', 'logs'], pine: ['stump', 'birdhouse', 'cairn'], ruins: ['block'], river: ['hole', 'boat', 'hole'], mountain: ['sign'], canyon: ['logs', 'stump'], field: ['hay', 'fence', 'hay'] }, SPARSE = { village: 1.5, forest: 1.4, ruins: 2, mountain: 2.2, canyon: 2 };
  const SHAPE = { box: () => new T.BoxGeometry(1, 1, 1), rod: () => new T.CylinderGeometry(1, 1, 1, 10), lay: () => new T.CylinderGeometry(1, 1, 1, 8).rotateX(PI / 2), ball: () => new T.SphereGeometry(1, 10, 6), cone: () => new T.ConeGeometry(1, 1, 8), roof4: () => flat(new T.ConeGeometry(1, 1, 4).rotateY(PI / 4)), stone: () => new T.DodecahedronGeometry(1.06), tilt: () => new T.CylinderGeometry(1, 1, 1, 5).translate(0, 0.5, 0).rotateZ(0.7), hull: () => new T.SphereGeometry(1, 8, 3, 0, PI * 2, PI / 2, PI / 2) };
  function decor(b, many, r, group, theme) {
    const F = b.field, kinds = SETS[theme] || SETS.field, put = {}, gap = SPARSE[theme] || 1, taken = []; // taken: 전장 밖에 이미 놓인 것(둘레 숲의 나무, 땅 담당의 바위·기둥·울타리)의 [x, y, 반지름]. 겹치지 않게 피한다
    for (const m of group.children) { if (!m.isInstancedMesh) continue; const A = m.instanceMatrix.array, rad = m.geometry.boundingSphere ? m.geometry.boundingSphere.radius : 1; for (let i = 0; i < m.count; i++) { const x = A[i * 16 + 12], y = A[i * 16 + 14]; if (Math.max(-x, x - F.w, -y, y - F.h) > 1.4) taken.push([x, y, Math.min(2.6, Math.max(0.3, rad * Math.min(Math.hypot(A[i * 16], A[i * 16 + 2]), Math.hypot(A[i * 16 + 8], A[i * 16 + 10]))))]); } }
    const homes = F.camps.map(([x, y]) => { const side = Math.min(x, F.w - x) <= Math.min(y, F.h - y); return side ? [x < F.w / 2 ? -5 : F.w + 5, y] : [x, y < F.h / 2 ? -5 : F.h + 5]; });
    for (let e = 0; e < 4; e++) { // 위, 아래, 왼쪽, 오른쪽 끝을 따라
      const len = e < 2 ? F.w : F.h;
      for (let t = 3 + r() * 5 * gap; t < len - 3; t += (6 + r() * 5) * gap) {
        const kind = kinds[Math.floor(r() * kinds.length)], out = kind === 'fence' ? 2.5 : kind === 'lamp' ? 3.7 + r() * 1.2 : 2.6 + r() * 2.4, x = e < 2 ? t : e === 2 ? -out : F.w + out, y = e < 2 ? (e ? F.h + out : -out) : t, clear = kind === 'fence' ? 1.4 : 0.7;
        if (homes.some((h) => Math.hypot(h[0] - x, h[1] - y) < 7.5) || taken.some((q) => Math.hypot(q[0] - x, q[1] - y) < clear + q[2])) continue;
        const a = kind === 'fence' ? (e < 2 ? 0 : PI / 2) : kind === 'sign' || kind === 'birdhouse' ? (r() - 0.5) * 0.7 : r() * 7, cos = Math.cos(a), sin = Math.sin(a);
        for (const [shape, hex, lx, h, lz, sx, sy, sz] of KIT[kind]) (put[shape + hex] = put[shape + hex] || { shape, hex, list: [] }).list.push({ x: x + cos * lx + sin * lz, y: y - sin * lx + cos * lz, h, s: [sx, sy, sz], a });
      }
    }
    const Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), V = new T.Vector3(), S = new T.Vector3();
    for (const k in put) many(SHAPE[put[k].shape](), put[k].hex, put[k].list, (m, q) => m.compose(V.set(q.x, q.h, q.y), Q.setFromAxisAngle(UP, q.a), S.set(q.s[0], q.s[1], q.s[2])), 2);
  }

  // 큰 소품 밑의 둥글고 부드러운 그늘. 땅 그림(battle-world.js)이 바위 그늘을 칠할 때 부른다. 여기서 칠했으면 참
  const BIG = { wood: 1, house: 1, pillar: 1 };
  P.shade = (c, b, o) => {
    if (!BIG[(b.field.rocks[o.id] || {}).kind]) return false;
    const x = o.x - o.hl + 0.3, y = o.y - o.ht + 0.4, w = o.hl * 2 + 1, h = o.ht * 2 + 0.75;
    c.save(); c.filter = 'blur(6px)'; c.fillStyle = 'rgba(66,94,150,0.62)'; c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, Math.min(1.4, o.hl, o.ht)); else c.rect(x, y, w, h); c.fill(); c.restore();
    return true;
  };

  // 나무숲, 집, 돌기둥과 둘레의 꾸밈을 만든다. 강과 벼랑(o.low)은 땅을 그리는 쪽의 몫이라 건너뛴다
  P.build = (b, many, r, group, theme) => {
    talls = []; fires = []; smoke = null; let n = 0;
    for (const o of b.rocks) { const kind = (b.field.rocks[o.id] || {}).kind; if (kind === 'wood') wood(group, o, r); else if (kind === 'house') house(group, o, r, n++); else if (kind === 'pillar') pillar(group, o, r, theme === 'ruins'); }
    if (fires.length) { smoke = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }), fires.length * 3); smoke.frustumCulled = false; group.add(smoke); }
    decor(b, many, r, group, theme);
  };

  // 키 큰 것 바로 뒤에 보이는 병사가 서면 그 덩이를 옅게 하고 깊이를 쓰지 않는다. 병사가 그 위에 그대로 그려진다. 안개 속의 적은 세지 않는다(자리가 새지 않게)
  let faded = 0; const M4 = new T.Matrix4();
  P.fade = (b) => {
    if (smoke) { fires.forEach(([x, y, z], i) => { for (let j = 0; j < 3; j++) { const p = (W.time * 0.22 + j / 3 + i * 0.37) % 1, s = (0.14 + p * 0.24) * Math.min(1, p * 6) * (1 - p * p * p); smoke.setMatrixAt(i * 3 + j, M4.makeScale(s, s, s).setPosition(x + p * 0.5 + Math.sin(p * 5 + i) * 0.08, y + p * 1.5, z)); } }); smoke.instanceMatrix.needsUpdate = true; }
    if (!talls.length) return; const team = b.players[G.V.player].team, k = 1 - Math.exp(-Math.min(0.1, Math.abs(W.time - faded)) * 12), seen = b.live.filter((u) => u.team === team || G.noFog || b.visible(team, u)); faded = W.time;
    for (const p of talls) {
      const wide = (W.tall ? p.ht : p.hl) + 0.5, half = W.tall ? p.hl : p.ht, hid = seen.some((u) => { const side = W.tall ? u.y - p.y : u.x - p.x, back = W.tall ? u.x - p.x : p.y - u.y; return Math.abs(side) < wide && back > half - 0.3 && back < half + p.reach; });
      p.k += ((hid ? 0.42 : 1) - p.k) * k; const full = p.k > 0.985; p.mat.opacity = full ? 1 : p.k; p.mat.depthWrite = full;
    }
  };
  G.Props = P;
})(window.SnowGame);
