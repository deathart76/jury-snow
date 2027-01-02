// 땅의 재료: 고지대와 비탈(slabs), 벼랑(cliff), 언 강(water), 얼음판과 깊은 눈(paces), 맵의 모습(theme)마다 다른 바닥 무늬와 둘레.
// battle-world.js 의 build 가 부른다. 높이는 모두 엔진의 heightAt 그대로다(W.high). 자료 형식은 docs/rts/terrain.md 5절.
(function (G) {
  'use strict';
  const T = window.THREE, W = G.W, PI = Math.PI, clamp = G.clamp, R = {};
  const rnd = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
  const hash = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const kindOf = (b, o) => (b.field.rocks[o.id] || {}).kind;

  // 모습마다: tint 바닥에 얇게 덮는 색, wood 둘레 숲의 배기, tall 나무 키, green 잎 색
  const LOOKS = {
    field: { tint: null, wood: 1, tall: 1, green: '#4f8f86' },
    mountain: { tint: 'rgba(150,164,204,0.13)', wood: 0.45, tall: 0.9, green: '#4c8a86' },
    river: { tint: 'rgba(140,214,236,0.10)', wood: 0.9, tall: 1, green: '#4f8f86' },
    ruins: { tint: 'rgba(188,182,220,0.13)', wood: 0.5, tall: 0.95, green: '#55908c' },
    canyon: { tint: 'rgba(232,192,178,0.13)', wood: 0.3, tall: 0.85, green: '#5b8f7c' },
    pine: { tint: 'rgba(160,216,198,0.10)', wood: 1.5, tall: 1.25, green: '#3f8276' },
    village: { tint: 'rgba(240,226,198,0.09)', wood: 0.55, tall: 0.9, green: '#4f8f86' },
    forest: { tint: 'rgba(140,200,176,0.14)', wood: 1.9, tall: 1.3, green: '#3a7a6c' }
  };
  let S = null; // 이 판의 것: { theme, look, waters: 물 네모(전장 밖으로 늘인 것), shores: 이어진 물 한 덩이마다 { pts 물가의 점, nooks 안쪽으로 깎인 모서리, box }, F }
  // 맞닿은 네모들을 한 덩이로 합쳐 그 둘레를 돈다(안이 오른쪽). 모서리는 1.1칸까지 둥글리고, 어긋난 계단은 짧은 변의 절반씩 굽어 곡선으로 이어진다
  // 곡선은 막는 자리에서 0.5칸 안쪽이다. 곧은 물가는 안쪽으로만 0.25칸까지 굽는다
  function outline(rects, r) {
    const uniq = (l) => [...new Set(l)].sort((a, e) => a - e), xs = uniq(rects.flatMap((q) => [q.x0, q.x1])), ys = uniq(rects.flatMap((q) => [q.y0, q.y1])), from = new Map(), out = [];
    const full = (i, j) => i >= 0 && j >= 0 && i < xs.length - 1 && j < ys.length - 1 && rects.some((q) => xs[i] >= q.x0 && xs[i + 1] <= q.x1 && ys[j] >= q.y0 && ys[j + 1] <= q.y1), add = (ax, ay, ex, ey) => from.set(ax + ',' + ay, [ax, ay, ex, ey]);
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { if (!full(i, j)) continue; if (!full(i, j - 1)) add(xs[i], ys[j], xs[i + 1], ys[j]); if (!full(i + 1, j)) add(xs[i + 1], ys[j], xs[i + 1], ys[j + 1]); if (!full(i, j + 1)) add(xs[i + 1], ys[j + 1], xs[i], ys[j + 1]); if (!full(i - 1, j)) add(xs[i], ys[j + 1], xs[i], ys[j]); }
    while (from.size) {
      const V = []; let e = from.values().next().value; while (e && from.delete(e[0] + ',' + e[1])) { const a = V[V.length - 1], dx = Math.sign(e[2] - e[0]), dy = Math.sign(e[3] - e[1]); if (a && a[2] === dx && a[3] === dy) { a[4] = e[2]; a[5] = e[3]; } else V.push([e[0], e[1], dx, dy, e[2], e[3]]); e = from.get(e[2] + ',' + e[3]); }
      if (V.length > 1 && V[0][2] === V[V.length - 1][2] && V[0][3] === V[V.length - 1][3]) { const a = V.pop(); V[0][0] = a[0]; V[0][1] = a[1]; } // 처음과 끝이 한 줄이면 잇는다
      const n = V.length, len = V.map((v) => Math.hypot(v[4] - v[0], v[5] - v[1])), rad = V.map((v, i) => Math.min(1.1, len[i] / 2, len[(i + n - 1) % n] / 2)), pts = [], nooks = [], push = (x, y) => { const a = pts[pts.length - 1]; if (!a || Math.hypot(a[0] - x, a[1] - y) > 1e-6) pts.push([x, y]); };
      V.forEach((v, i) => { // v: 모서리에서 나가는 변(자리, 쪽, 끝)
        const u = V[(i + n - 1) % n], k = rad[i], ax = v[0] - u[2] * k, ay = v[1] - u[3] * k, ex = v[0] + v[2] * k, ey = v[1] + v[3] * k; push(ax, ay); push(ax * 0.25 + v[0] * 0.5 + ex * 0.25, ay * 0.25 + v[1] * 0.5 + ey * 0.25); push(ex, ey); if (u[2] * v[3] - u[3] * v[2] < 0) nooks.push([v[0], v[1]]);
        const run = len[i] - k - rad[(i + 1) % n], m = Math.round(run / 1.2); for (let e = 1; e < m; e++) { const d = r() * 0.25; push(ex + v[2] * run * e / m - v[3] * d, ey + v[3] * run * e / m + v[2] * d); }
      });
      const a = pts[pts.length - 1]; if (Math.hypot(a[0] - pts[0][0], a[1] - pts[0][1]) < 1e-6) pts.pop();
      out.push({ pts, nooks, x0: Math.min(...V.map((v) => v[0])), x1: Math.max(...V.map((v) => v[0])), y0: Math.min(...V.map((v) => v[1])), y1: Math.max(...V.map((v) => v[1])) });
    }
    return out;
  }
  R.plan = (b, GAP) => {
    const F = b.field, m = window.SnowMapPick.of(F), theme = m && LOOKS[m.theme] ? m.theme : 'field', r = rnd(911);
    // 강은 전장 끝에 닿으면 그림 끝까지 흘러 나간다
    const waters = F.rocks.filter((o) => o.kind === 'water').map((o) => ({ x0: o.x0 <= 0 ? -GAP - 2 : o.x0, y0: o.y0 <= 0 ? -GAP - 2 : o.y0, x1: o.x1 >= F.w ? F.w + GAP + 2 : o.x1, y1: o.y1 >= F.h ? F.h + GAP + 2 : o.y1 }));
    S = { theme, look: LOOKS[theme], waters, shores: outline(waters, r), F, GAP }; return S;
  };
  // 전장 밖으로 흘러 나간 강 위인가(둘레의 나무와 둔덕을 치운다)
  R.wet = (x, y, pad = 1.2) => S.waters.some((q) => x > q.x0 - pad && x < q.x1 + pad && y > q.y0 - pad && y < q.y1 + pad);
  // 바위 담당(battle-rocks.js)에게는 물과 벼랑을 뺀 것만 넘긴다. 그 둘은 여기서 그린다
  R.solid = (b) => (b.rocks.some((o) => o.low) ? Object.create(b, { rocks: { value: b.rocks.filter((o) => !o.low) } }) : b);

  // ───────── 땅의 면 ─────────
  // 둥근 땅이 있는 곳만 반 칸으로 나누고, 네모난 땅의 가장자리에는 꼭짓점을 두 줄 겹쳐 놓아 벼랑이 수직으로 끊긴다(늘어지는 삼각형이 없다)
  // 깊이를 쓰지 않으므로 낮은 칸부터 칠한다(위에서 내려다보면 높은 땅이 낮은 땅을 가린다). down: 높은 칸부터(한 화소를 한 번만 칠하는 안개와 눈폭풍용)
  R.sheet = (b, x0, x1, y0, y1, down) => {
    const L = b.field.land, SL = b.field.slabs, EPS = 1e-4;
    const cuts = (a, e, at, lo, hi) => {
      const l = []; for (let v = a; v < e; ) { l.push(v); const fine = L.some((o) => { const q = o.r + o.skirt + 1; return v >= o[at] - q && v < o[at] + q; }); let to = fine ? Math.floor(v * 2 + 1) / 2 : Math.floor(v / 4 + 1) * 4; if (!fine) for (const o of L) { const q = o[at] - o.r - o.skirt - 1; if (q > v && q < to) to = q; } v = Math.min(e, to); } l.push(e); // 성긴 칸이 잘게 나눌 곳을 건너뛰지 않게 그 앞에서 끊는다
      const edges = []; for (const o of SL) for (const v of [o[lo], o[hi]]) if (v > a && v < e && !edges.some((q) => Math.abs(q - v) < 1e-6)) edges.push(v);
      const out = l.filter((v) => !edges.some((q) => Math.abs(q - v) < 1e-6)).map((v) => [v, 0]); for (const v of edges) out.push([v, -1], [v, 1]); // -1, 1: 가장자리의 이쪽과 저쪽
      return out.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    };
    const xs = cuts(x0, x1, 'x', 'x0', 'x1'), ys = cuts(y0, y1, 'y', 'y0', 'y1'), nx = xs.length, ny = ys.length, P = new Float32Array(nx * ny * 3), Q = new Float32Array(nx * ny * 2), I = new Uint32Array((nx - 1) * (ny - 1) * 6), cells = []; let k = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const n = j * nx + i, x = xs[i][0], y = ys[j][0]; P[n * 3] = x; P[n * 3 + 1] = b.heightAt(x + xs[i][1] * EPS, y + ys[j][1] * EPS); P[n * 3 + 2] = y; Q[n * 2] = (x - x0) / (x1 - x0); Q[n * 2 + 1] = 1 - (y - y0) / (y1 - y0); }
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, e = a + nx; cells.push([a, P[a * 3 + 1] + P[a * 3 + 4] + P[e * 3 + 1] + P[e * 3 + 4]]); }
    cells.sort((p, q) => (down ? q[1] - p[1] : p[1] - q[1]));
    for (const [a] of cells) { const e = a + nx; I[k++] = a; I[k++] = e; I[k++] = a + 1; I[k++] = e; I[k++] = e + 1; I[k++] = a + 1; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(Q, 2)); g.setIndex(new T.BufferAttribute(I, 1)); return g;
  };
  // 같은 면을 거꾸로(높은 칸부터) 칠하는 것. 꼭짓점은 함께 쓴다
  R.turned = (g) => { const I = g.index.array, J = new Uint32Array(I.length), q = new T.BufferGeometry(); for (let i = 0; i < I.length; i += 6) J.set(I.subarray(i, i + 6), I.length - 6 - i); q.setAttribute('position', g.attributes.position); q.setAttribute('uv', g.attributes.uv); q.setIndex(new T.BufferAttribute(J, 1)); return q; };

  // ───────── 바닥 무늬(땅 그림에 굽는다) ─────────
  const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
  const smooth = (c, pts) => { const n = pts.length, mid = (i) => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2]; c.beginPath(); c.moveTo(...mid(0)); for (let i = 1; i <= n; i++) c.quadraticCurveTo(pts[i % n][0], pts[i % n][1], ...mid(i)); c.closePath(); };
  const blob = (x, y, rad, r, wob, n = 9) => { const a0 = r() * 7, l = []; for (let i = 0; i < n; i++) { const a = a0 + i / n * PI * 2, d = rad * (1 - r() * wob); l.push([x + Math.cos(a) * d, y + Math.sin(a) * d]); } return l; };
  // 걸어갈 수 있는 길: 칸마다 막힌 곳을 적고 넓이 우선으로 찾은 뒤, 서로 보이는 점끼리 곧게 잇는다
  function routes(b, pairs) {
    const F = b.field, w = Math.ceil(F.w), h = Math.ceil(F.h), shut = new Uint8Array(w * h);
    for (const o of b.rocks) for (let y = Math.max(0, Math.floor(o.y - o.ht - 1.4)); y < Math.min(h, o.y + o.ht + 1.4); y++) for (let x = Math.max(0, Math.floor(o.x - o.hl - 1.4)); x < Math.min(w, o.x + o.hl + 1.4); x++) shut[y * w + x] = 1;
    const open = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !shut[Math.floor(y) * w + Math.floor(x)], seen = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) * 2); for (let i = 0; i <= n; i++) if (!open(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)) return false; return true; };
    return pairs.map(([from, to]) => {
      const a = Math.floor(from[1]) * w + Math.floor(from[0]), e = Math.floor(to[1]) * w + Math.floor(to[0]), back = new Int32Array(w * h).fill(-1), line = [a]; back[a] = a; shut[a] = shut[e] = 0;
      for (let i = 0; i < line.length && back[e] < 0; i++) { const n = line[i], x = n % w, y = (n - x) / w; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = n + dx + dy * w; if (open(x + dx, y + dy) && back[m] < 0) { back[m] = n; line.push(m); } } }
      if (back[e] < 0) return null; const way = [to]; for (let n = back[e]; n !== a; n = back[n]) way.push([n % w + 0.5, Math.floor(n / w) + 0.5]); way.push(from);
      const out = [way[0]]; for (let i = 0; i < way.length - 1; ) { let j = way.length - 1; while (j > i + 1 && !seen(way[i], way[j])) j--; out.push(way[j]); i = j; } return out;
    }).filter(Boolean);
  }
  const bend = (c, way) => { c.beginPath(); c.moveTo(way[0][0], way[0][1]); for (let i = 1; i < way.length - 1; i++) c.quadraticCurveTo(way[i][0], way[i][1], (way[i][0] + way[i + 1][0]) / 2, (way[i][1] + way[i + 1][1]) / 2); c.lineTo(way[way.length - 1][0], way[way.length - 1][1]); };

  // 모습마다 다른 바탕: 색을 얇게 덮고 무늬를 흩는다. 무늬는 옅고 납작해서 막힌 곳이나 스킬 자리로 보이지 않는다
  R.floor = (c, b, spot) => {
    const { theme, look, F, GAP } = S, r = rnd(4177), area = F.w * F.h; if (theme === 'field') return;
    c.fillStyle = look.tint; c.fillRect(-GAP, -GAP, F.w + GAP * 2, F.h + GAP * 2);
    const at = () => [1.5 + r() * (F.w - 3), 1.5 + r() * (F.h - 3)], chip = (x, y, s, col) => { poly(c, blob(x, y, s, r, 0.45, 5 + Math.floor(r() * 3))); c.fillStyle = col; c.fill(); };
    if (theme === 'mountain' || theme === 'canyon') { // 돌 부스러기 무더기. 협곡은 붉은 돌과 옅은 지층 줄
      const col = theme === 'canyon' ? ['rgba(178,140,128,0.62)', 'rgba(150,116,112,0.55)'] : ['rgba(128,144,182,0.62)', 'rgba(108,124,166,0.55)'];
      if (theme === 'canyon') { c.lineWidth = 0.14; c.lineCap = 'round'; for (let i = 0; i < area / 260; i++) { const [x, y] = at(), l = 4 + r() * 7, a = (r() - 0.5) * 0.5; c.strokeStyle = 'rgba(190,150,138,0.3)'; for (let e = 0; e < 3; e++) { c.beginPath(); c.moveTo(x, y + e * 0.5); c.bezierCurveTo(x + l * 0.3, y + e * 0.5 + a * l * 0.3 - 0.5, x + l * 0.6, y + e * 0.5 + a * l * 0.6 + 0.5, x + l, y + e * 0.5 + a * l); c.stroke(); } } }
      for (let i = 0; i < area / 95; i++) { const [x, y] = at(), n = 2 + Math.floor(r() * 4); for (let e = 0; e < n; e++) { const px = x + (r() - 0.5) * 2.4, py = y + (r() - 0.5) * 1.5, s = 0.16 + r() * 0.3; chip(px + 0.06, py + 0.09, s, 'rgba(92,120,174,0.4)'); chip(px, py, s, col[e % 2]); spot(px - s * 0.2, py - s * 0.3, s * 0.8, s * 0.5, '#ffffff', 0.7); } }
      return;
    }
    if (theme === 'river') { // 바람에 쓸린 얇은 살얼음 결
      c.lineCap = 'round'; for (let i = 0; i < area / 150; i++) { const [x, y] = at(), l = 2 + r() * 4; c.lineWidth = 0.1 + r() * 0.1; c.strokeStyle = 'rgba(150,206,236,0.42)'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * 0.5, y - 0.5 + r(), x + l, y + (r() - 0.5) * 0.8); c.stroke(); }
      return;
    }
    if (theme === 'ruins') { // 깨진 돌바닥 조각: 몇 장씩 남은 판돌. 눈에 반쯤 묻혔다
      for (let i = 0; i < area / 150; i++) {
        const [x, y] = at(), turn = (r() - 0.5) * 0.5, n = 2 + Math.floor(r() * 2), m = 1 + Math.floor(r() * 2), t = 1.15; c.save(); c.translate(x, y); c.rotate(turn);
        for (let u = 0; u < n; u++) for (let v = 0; v < m; v++) { if (r() < 0.3) continue; const px = u * t, py = v * t, cut = r() < 0.4 ? 0.3 + r() * 0.3 : 0, q = [[px, py], [px + t - 0.14, py], [px + t - 0.14, py + t - 0.14 - cut], [px + t - 0.14 - cut, py + t - 0.14], [px, py + t - 0.14]];
          poly(c, q.map(([e, f]) => [e + 0.07, f + 0.1])); c.fillStyle = 'rgba(96,118,170,0.38)'; c.fill(); poly(c, q); c.fillStyle = r() < 0.5 ? 'rgba(160,172,204,0.6)' : 'rgba(146,160,196,0.6)'; c.fill(); c.lineWidth = 0.06; c.strokeStyle = 'rgba(236,243,253,0.7)'; c.beginPath(); c.moveTo(px, py + t - 0.14); c.lineTo(px, py); c.lineTo(px + t - 0.14, py); c.stroke(); }
        c.restore(); spot(x + n * 0.5 + (r() - 0.5), y + m * 0.5 + (r() - 0.5), 1.1 + r() * 0.6, 0.7 + r() * 0.4, '#eef5fe', 0.75);
      }
      return;
    }
    if (theme === 'village') { // 밟아 다져진 길: 캠프에서 한가운데로, 길 위에 발자국
      const mid = F.flag, ways = routes(b, F.camps.map((q) => [q, mid])); c.lineCap = c.lineJoin = 'round';
      for (const [wide, col] of [[3.8, 'rgba(132,158,208,0.42)'], [2.9, 'rgba(222,231,245,0.7)'], [1.6, 'rgba(198,212,236,0.6)']]) for (const way of ways) { bend(c, way); c.lineWidth = wide; c.strokeStyle = col; c.stroke(); }
      for (const way of ways) for (let i = 0; i < way.length - 1; i++) { const [ax, ay] = way[i], [ex, ey] = way[i + 1], l = Math.hypot(ex - ax, ey - ay), ux = (ex - ax) / l, uy = (ey - ay) / l; for (let d = 1; d < l - 1; d += 0.55 + r() * 0.5) { const o = (r() - 0.5) * 1.9, px = ax + ux * d - uy * o, py = ay + uy * d + ux * o; c.beginPath(); c.ellipse(px, py, 0.13, 0.08, Math.atan2(uy, ux), 0, 7); c.fillStyle = 'rgba(128,154,204,0.55)'; c.fill(); } }
      return;
    }
    // 솔숲과 겨울 숲: 떨어진 솔잎과 솔방울. 겨울 숲에는 짐승 발자국이 지나간다
    c.lineCap = 'round'; for (let i = 0; i < area / (theme === 'forest' ? 26 : 40); i++) { const [x, y] = at(); c.lineWidth = 0.055; for (let e = 0; e < 7; e++) { const px = x + (r() - 0.5) * 1.5, py = y + (r() - 0.5) * 1.0, a = r() * PI, l = 0.14 + r() * 0.14; c.strokeStyle = e % 3 ? 'rgba(78,128,108,0.6)' : 'rgba(150,118,84,0.6)'; c.beginPath(); c.moveTo(px - Math.cos(a) * l, py - Math.sin(a) * l); c.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); c.stroke(); } if (r() < 0.3) { c.beginPath(); c.ellipse(x, y, 0.16, 0.1, r() * 3, 0, 7); c.fillStyle = 'rgba(146,104,74,0.7)'; c.fill(); } }
    if (theme !== 'forest') return;
    for (let i = 0; i < area / 520; i++) { let [x, y] = at(), a = r() * 7; const two = r() < 0.5; for (let e = 0; e < 26; e++) { a += (r() - 0.5) * 0.5; x += Math.cos(a) * 0.62; y += Math.sin(a) * 0.62; if (x < 1 || y < 1 || x > F.w - 1 || y > F.h - 1) break; const nx = -Math.sin(a), ny = Math.cos(a); c.fillStyle = 'rgba(112,140,192,0.62)'; for (const o of two ? [-0.13, 0.13] : [e % 2 ? 0.1 : -0.1]) { c.beginPath(); c.ellipse(x + nx * o, y + ny * o, 0.1, 0.07, a, 0, 7); c.fill(); } } }
  };

  // 고지대와 비탈, 얼음판과 깊은 눈, 언 강을 땅 그림에 굽는다. 강의 열린 물은 알파를 낮춰 두어 땅 셰이더가 그곳만 일렁이게 한다
  R.paint = (c, b, spot) => {
    const { theme, F, waters, shores } = S, r = rnd(2203), SL = F.slabs, lx = -0.45, ly = -0.89;
    // 고지대의 그늘(오른쪽 아래로)과 밝은 윗면
    c.save(); c.filter = 'blur(7px)'; c.fillStyle = 'rgba(84,114,170,0.6)'; for (const o of SL) if (!o.up) c.fillRect(o.x0 + 0.5 * o.h0, o.y0 + 0.9 * o.h0, o.x1 - o.x0 + 0.3, o.y1 - o.y0 + 0.3); c.restore();
    for (const o of SL) {
      const w = o.x1 - o.x0, h = o.y1 - o.y0;
      if (!o.up) {
        c.fillStyle = '#d3e2f7'; c.fillRect(o.x0, o.y0, w, h); for (let i = 0; i < w * h / 7; i++) { const x = o.x0 + 1 + r() * (w - 2), y = o.y0 + 1 + r() * (h - 2), e = 0.5 + r() * 1.3; spot(x + 0.12, y + 0.2, e, e * 0.5, '#9db8e2', 0.3); spot(x, y, e, e * 0.45, '#f6faff', 0.85); }
        if (theme === 'ruins') { c.save(); c.beginPath(); c.rect(o.x0, o.y0, w, h); c.clip(); const t = 2.2; for (let y = o.y0, j = 0; y < o.y1; y += t, j++) for (let x = o.x0 - (j % 2) * t / 2; x < o.x1; x += t) { if (r() < 0.25) continue; c.fillStyle = r() < 0.5 ? 'rgba(168,180,210,0.34)' : 'rgba(150,164,200,0.34)'; c.fillRect(x + 0.08, y + 0.08, t - 0.16, t - 0.16); } c.restore(); for (let i = 0; i < w * h / 14; i++) spot(o.x0 + r() * w, o.y0 + r() * h, 1 + r() * 1.4, 0.6 + r() * 0.7, '#f4f9ff', 0.7); } // 유적의 단: 눈 사이로 판돌이 비친다
        continue;
      }
      // 비탈: 아래는 땅 빛, 위는 윗면 빛. 빛(왼쪽 위)을 보면 희고 등지면 푸르다. 디딤 줄을 가로로 그어 길로 보이게 한다
      const x = o.up === 'x', len = x ? w : h, rise = (o.h1 - o.h0) / len, lit = rise * (x ? lx : ly) * 2.4, g = c.createLinearGradient(o.x0, o.y0, x ? o.x1 : o.x0, x ? o.y0 : o.y1), low = 'rgba(206,222,244,0.92)', high = 'rgba(244,249,255,0.92)';
      g.addColorStop(0, o.h0 < o.h1 ? low : high); g.addColorStop(1, o.h0 < o.h1 ? high : low); c.fillStyle = g; c.fillRect(o.x0, o.y0, w, h);
      c.fillStyle = lit < 0 ? `rgba(255,255,255,${Math.min(0.4, -lit * 0.6)})` : `rgba(104,138,196,${Math.min(0.34, lit * 0.5)})`; c.fillRect(o.x0, o.y0, w, h);
      for (let d = 0.5; d < len; d += 1) for (const [e, col, wide] of [[0.09, 'rgba(96,126,184,0.5)', 0.1], [-0.05, 'rgba(255,255,255,0.75)', 0.1]]) { c.fillStyle = col; if (x) c.fillRect(o.x0 + d + e, o.y0 + 0.3, wide, h - 0.6); else c.fillRect(o.x0 + 0.3, o.y0 + d + e, w - 0.6, wide); }
      const fx = x ? (o.h0 < o.h1 ? o.x0 : o.x1) : (o.x0 + o.x1) / 2, fy = x ? (o.y0 + o.y1) / 2 : o.h0 < o.h1 ? o.y0 : o.y1; spot(fx, fy, x ? 2.2 : w * 0.55, x ? h * 0.55 : 2.2, '#9fb8e0', 0.5); // 비탈 어귀의 밟힌 눈
    }
    // 깊은 눈: 폭신한 눈 더미가 구름처럼 겹쳐 쌓였다
    for (const o of F.paces) if (o.k < 1000) {
      const n = Math.round(o.r * 2.6), puffs = []; for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + r() * 0.3, s = 1.0 + r() * 0.6; puffs.push([o.x + Math.cos(a) * (o.r - s * 0.85), o.y + Math.sin(a) * (o.r - s * 0.85), s]); }
      c.save(); c.filter = 'blur(3px)'; c.fillStyle = 'rgba(84,114,170,0.5)'; c.beginPath(); for (const [x, y, s] of puffs) { c.moveTo(x + 0.25 + s, y + 0.4); c.arc(x + 0.25, y + 0.4, s, 0, 7); } c.fill(); c.restore();
      c.fillStyle = '#f3f8ff'; c.beginPath(); c.arc(o.x, o.y, o.r - 0.6, 0, 7); for (const [x, y, s] of puffs) { c.moveTo(x + s, y); c.arc(x, y, s, 0, 7); } c.fill();
      for (let i = 0; i < o.r * o.r * 0.6; i++) { const a = r() * 7, d = Math.sqrt(r()) * (o.r - 1.2), x = o.x + Math.cos(a) * d, y = o.y + Math.sin(a) * d * 0.98, s = 0.8 + r() * 0.9; spot(x + 0.14, y + 0.24, s, s * 0.6, '#9db8e2', 0.55); spot(x, y, s, s * 0.55, '#ffffff', 0.95); }
    }
    // 언 강: 눈 둑 → 짙은 찬물 → 물가의 그늘과 살얼음 → 떠 있는 얼음 조각
    if (waters.length) {
      const wet = (x, y) => waters.some((q) => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1), all = () => { c.beginPath(); for (const q of shores) { const p = q.pts, n = p.length, mid = (i) => [(p[i % n][0] + p[(i + 1) % n][0]) / 2, (p[i % n][1] + p[(i + 1) % n][1]) / 2]; c.moveTo(...mid(0)); for (let i = 1; i <= n; i++) c.quadraticCurveTo(p[i % n][0], p[i % n][1], ...mid(i)); c.closePath(); } };
      c.save(); c.lineJoin = 'round'; c.translate(0.18, 0.3); all(); c.filter = 'blur(2px)'; c.lineWidth = 1.5; c.strokeStyle = 'rgba(84,114,170,0.55)'; c.stroke(); c.restore();
      c.lineJoin = 'round'; all(); c.lineWidth = 1.5; c.strokeStyle = '#f6faff'; c.stroke(); c.fillStyle = '#2f5d97'; c.fill(); for (const q of shores) for (const [x, y] of q.nooks) spot(x, y, 1.0, 0.8, '#f6faff', 1); // 안쪽으로 깎인 모서리는 눈이 덮는다
      c.save(); all(); c.clip(); c.lineWidth = 1.1; c.strokeStyle = 'rgba(24,52,104,0.4)'; c.stroke(); for (const q of shores) for (let i = 0; i < Math.min(F.w, q.x1 - q.x0) * Math.min(F.h, q.y1 - q.y0) / 12; i++) { const tall = q.y1 - q.y0 > q.x1 - q.x0, x = q.x0 + r() * (q.x1 - q.x0), y = q.y0 + r() * (q.y1 - q.y0), l = 1.5 + r() * 2.5; spot(x, y, tall ? 0.5 : l, tall ? l : 0.5, '#4a86c2', 0.5); }
      c.lineWidth = 0.22; c.strokeStyle = 'rgba(190,226,248,0.85)'; all(); c.stroke(); c.restore();
      c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,0.45)'; all(); c.fill(); c.restore(); // 열린 물의 표시(알파)
      for (const q of waters) { const put = [], x0 = Math.max(q.x0, -4), x1 = Math.min(q.x1, F.w + 4), y0 = Math.max(q.y0, -4), y1 = Math.min(q.y1, F.h + 4); for (let i = 0; i < (x1 - x0) * (y1 - y0) / 3.2; i++) { const s = 0.3 + r() * r() * 0.75, x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0); if (put.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[2] + s + 0.12) || ![[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([e, f]) => wet(x + e * (s + 0.45), y + f * (s + 0.45)))) continue; put.push([x, y, s]); const p = blob(x, y, s, r, 0.35, 5 + Math.floor(r() * 3)); poly(c, p.map(([e, f]) => [e + 0.03, f + 0.13])); c.fillStyle = '#86bbe6'; c.fill(); poly(c, p); c.fillStyle = '#edf6fe'; c.fill(); } }
    }
    // 얼음판: 밝고 매끈한 언 못. 가장자리는 눈이 조금씩 덮어 들쭉날쭉하고, 비스듬한 윤과 가는 금이 있다
    for (const o of F.paces) if (o.k > 1000) {
      const n = Math.round(o.r * 5), edge = []; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, d = o.r - r() * 0.28; edge.push([o.x + Math.cos(a) * d, o.y + Math.sin(a) * d]); }
      c.save(); c.lineJoin = 'round'; smooth(c, edge); c.lineWidth = 0.55; c.strokeStyle = 'rgba(246,250,255,0.95)'; c.stroke(); const g = c.createRadialGradient(o.x - o.r * 0.25, o.y - o.r * 0.3, 0, o.x, o.y, o.r); g.addColorStop(0, '#e6f6ff'); g.addColorStop(1, '#c2e6fa'); c.fillStyle = g; c.fill(); c.clip();
      c.lineWidth = 0.3; c.strokeStyle = 'rgba(120,176,224,0.5)'; c.stroke(); c.lineCap = 'round';
      for (let i = 0; i < o.r * o.r / 5; i++) { const a = r() * 7, d = Math.sqrt(r()) * (o.r - 0.8), x = o.x + Math.cos(a) * d, y = o.y + Math.sin(a) * d, l = 0.5 + r() * 1.3; c.lineWidth = 0.1 + r() * 0.14; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l * 0.8, y - l * 0.5); c.stroke(); }
      c.lineWidth = 0.06; c.strokeStyle = 'rgba(112,168,216,0.6)'; for (let i = 0; i < o.r * 0.9; i++) { let a = r() * 7, d = r() * (o.r - 1.5), x = o.x + Math.cos(a) * d, y = o.y + Math.sin(a) * d; a = r() * 7; c.beginPath(); c.moveTo(x, y); for (let e = 0; e < 4; e++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * (0.5 + r() * 0.7); y += Math.sin(a) * (0.5 + r() * 0.7); c.lineTo(x, y); } c.stroke(); }
      c.restore();
    }
  };

  // ───────── 솟은 것들 ─────────
  // 벼랑: 막는 띠마다 가로로 높이를 재어 높은 쪽 가장자리에 눈 둑, 낮은 쪽으로 바위 면을 내린다. 둑은 윗면보다 0.2칸만 높아 뒤의 병사를 가리지 않는다
  // 빛은 면마다 색으로 굽고 한 덩이로 그린다
  function cliffs(b, group) {
    const list = b.rocks.filter((o) => kindOf(b, o) === 'cliff'); if (!list.length) return;
    const P = [], C = [], sun = new T.Vector3(-0.6, 1, 0.5).normalize(), A = new T.Vector3(), B = new T.Vector3(), N = new T.Vector3(), hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    const SNOW = [hex('#ffffff'), hex('#b9cdea')], ROCK = S.theme === 'canyon' ? [[hex('#c2a29c'), hex('#7d6a7c')], [hex('#ad8f8c'), hex('#6c5c72')]] : [[hex('#8797be'), hex('#53648f')], [hex('#7585ae'), hex('#485884')]];
    const tri = (a, e, f, hint, [lit, dark], tone = 1) => { N.crossVectors(A.subVectors(e, a), B.subVectors(f, a)).normalize(); if (N.dot(hint) < 0) N.negate(); const k = clamp(0.5 + 0.5 * N.dot(sun), 0, 1); for (const p of [a, e, f]) { P.push(p.x, p.y, p.z); for (let i = 0; i < 3; i++) C.push((dark[i] + (lit[i] - dark[i]) * k) * tone); } };
    for (const o of list) {
      const tall = o.ht >= o.hl, wide = Math.min(o.hl, o.ht), half = Math.max(o.hl, o.ht), at = (t, u) => (tall ? [o.x + u, o.y + t] : [o.x + t, o.y + u]), high = (t, u) => { const q = at(t, u); return b.heightAt(q[0], q[1]); };
      const ts = [-half]; if (half > 0.5) ts.push(-half + 0.4); const n = Math.max(1, Math.round((half * 2 - 0.8) / 1.15)); for (let i = 1; i < n; i++) ts.push(-half + 0.4 + (half * 2 - 0.8) * i / n); if (half > 0.5) ts.push(half - 0.4); ts.push(half);
      // 한 자리의 옆모습: [가로, 높이] 여섯 점(윗면 쪽 끝, 둑 마루, 턱, 눈이 흘러내린 끝, 바위 허리, 발치)
      const cut = ts.map((t, i) => {
        const e0 = -wide - 0.01, e1 = wide + 0.01, h0 = high(t, e0), h1 = high(t, e1), hi = Math.max(h0, h1), lo = Math.min(h0, h1), d = h0 >= h1 ? 1 : -1, f = clamp((hi - lo) / 0.6, 0, 1), j1 = hash(o.id * 7.1 + i * 3.3), j2 = hash(o.id * 1.7 + i * 9.1); let s = 0;
        if (f > 0) { let a = e0, e = e1; for (let k = 0; k < 12; k++) { const m = (a + e) / 2; if (Math.abs(high(t, m) - h0) < (hi - lo) / 2) a = m; else e = m; } s = (a + e) / 2; }
        const room = Math.abs(s - -d * wide), far = d * wide, drop = Math.min(0.45, (hi - lo) * (0.08 + 0.26 * j1)), pts = room > 0.15
          ? [[-d * wide, hi + 0.02], [s - d * Math.min(0.42, room * 0.55), hi + 0.2 * f], [s - d * 0.04, hi + 0.13 * f], [s + d * 0.07, hi - drop], [s + d * (0.14 + 0.12 * j2), lo + (hi - lo) * (0.3 + 0.25 * j2)], [far, lo]]
          : [[s, hi + 0.02], [s + d * 0.12, hi + 0.17 * f], [s + d * 0.26, hi + 0.1 * f], [s + d * 0.34, hi - drop], [s + d * (0.44 + 0.14 * j2), lo + (hi - lo) * (0.3 + 0.25 * j2)], [far, lo]];
        return { d, v: pts.map(([u, z]) => { const q = at(t, clamp(u, -wide, wide)); return new T.Vector3(q[0], z, q[1]); }), foot: (() => { const q = at(t, clamp(pts[0][0], -wide, wide)); return new T.Vector3(q[0], lo, q[1]); })() };
      });
      const out = (d) => (tall ? new T.Vector3(d, 0.7, 0) : new T.Vector3(0, 0.7, d)), along = (k) => (tall ? new T.Vector3(0, 0, k) : new T.Vector3(k, 0, 0));
      for (let i = 0; i < cut.length - 1; i++) { const p = cut[i], q = cut[i + 1], hint = out(p.d || q.d); for (let k = 0; k < 5; k++) { const paint = k < 3 ? SNOW : ROCK[hash(o.id * 2.9 + i * 4.1 + k * 7.7) < 0.5 ? 0 : 1], tone = k < 3 ? 1 : 0.94 + 0.1 * hash(o.id * 3.3 + i * 5.7 + k); if ((i + k) % 2) { tri(p.v[k], q.v[k], q.v[k + 1], hint, paint, tone); tri(p.v[k], q.v[k + 1], p.v[k + 1], hint, paint, tone); } else { tri(p.v[k], q.v[k], p.v[k + 1], hint, paint, tone); tri(q.v[k], q.v[k + 1], p.v[k + 1], hint, paint, tone); } } }
      for (const [p, k] of [[cut[0], -1], [cut[cut.length - 1], 1]]) { for (let e = 1; e < 5; e++) tri(p.v[0], p.v[e], p.v[e + 1], along(k), e < 3 ? SNOW : ROCK[e % 2]); tri(p.v[0], p.v[5], p.foot, along(k), ROCK[0]); } // 끝막음
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); m.frustumCulled = false; group.add(m);
  }

  // many(모양, 색, 자리들, 놓기, 낮춤 단계): battle-world.js 의 것. 땅 높이는 거기서 더한다
  R.build = (b, many, group) => {
    const { theme, F, shores, GAP } = S, r = rnd(5591), M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), V = new T.Vector3(), UP = new T.Vector3(0, 1, 0), put = (m, x, y, z, a, sx, sy, sz) => m.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, a), V.set(sx, sy, sz));
    cliffs(b, group);
    // 비탈의 통나무 디딤: 한 칸마다 하나. 올라가는 길임을 알린다
    const steps = []; for (const o of F.slabs) if (o.up) { const x = o.up === 'x', len = x ? o.x1 - o.x0 : o.y1 - o.y0, wide = (x ? o.y1 - o.y0 : o.x1 - o.x0) - 0.9; for (let d = 0.5; d < len; d += 1) steps.push(x ? [o.x0 + d, (o.y0 + o.y1) / 2, PI / 2, wide] : [(o.x0 + o.x1) / 2, o.y0 + d, 0, wide]); }
    if (steps.length) many(new T.CylinderGeometry(1, 1, 1, 7).rotateZ(PI / 2), '#b08a66', steps, (m, [x, y, a, l]) => put(m, x, 0.03, y, a, l, 0.1, 0.12), 2);
    // 눈 덩이: 강가의 둑과 깊은 눈 더미. 낮고 넓적한 것을 크기 세 가지로 드문드문 겹친다. 둑에는 눈 덮인 작은 바위와 마른 갈대가 섞인다
    const lumps = [], stones = [], reeds = [], paced = (x, y) => F.paces.some((o) => o.k > 1000 && Math.hypot(o.x - x, o.y - y) < o.r + 0.5), inside = (x, y) => x > -1 && y > -1 && x < F.w + 1 && y < F.h + 1 && !paced(x, y);
    for (const q of shores) {
      const p = q.pts, n = p.length; let left = r();
      for (let i = 0; i < n; i++) { const [ax, ay] = p[i], [ex, ey] = p[(i + 1) % n], l = Math.hypot(ex - ax, ey - ay) || 1, ox = (ey - ay) / l, oy = -(ex - ax) / l; // (ox, oy): 물 밖 쪽
        for (left -= l; left < 0; ) { const k = 1 + left / l, x = ax + (ex - ax) * k, y = ay + (ey - ay) * k, s = [0.5, 0.72, 1.0][Math.floor(r() * r() * 3)], far = 0.2 + r() * 0.3, what = r(); left += s * (1.6 + r() * 1.8); if (!inside(x, y)) continue;
          lumps.push([x + ox * far, y + oy * far, s, 0.17 + r() * 0.07, 0]); if (r() < 0.4) lumps.push([x + ox * (far + 0.3) + oy * s * 0.7, y + oy * (far + 0.3) - ox * s * 0.7, s * 0.6, 0.22, 0]);
          if (what < 0.12) { const e = 0.24 + r() * 0.12, sx = x + ox * (far + s * 0.75), sy = y + oy * (far + s * 0.75); stones.push([sx, sy, e, r() * 7]); lumps.push([sx - 0.03, sy - 0.03, e * 0.8, 0.45, e * 0.62]); }
          else if (what < 0.28) for (let e = 0; e < 4; e++) reeds.push([x + ox * (far + s * 0.5) + (r() - 0.5) * 0.5, y + oy * (far + s * 0.5) + (r() - 0.5) * 0.4, 0.7 + r() * 0.6, (r() - 0.5) * 0.7]); } }
      for (const [x, y] of q.nooks) if (inside(x, y)) lumps.push([x, y, 0.75 + r() * 0.15, 0.2, 0], [x + (r() - 0.5) * 0.8, y + (r() - 0.5) * 0.8, 0.5, 0.24, 0]); // 안쪽으로 깎인 모서리를 덮는 큰 덩이
    }
    for (const o of F.paces) if (o.k < 1000) for (let i = 0; i < o.r * o.r * 0.42; i++) { const a = r() * 7, d = Math.sqrt(r()) * (o.r - 1.1), s = [0.7, 0.95, 1.25][Math.floor(r() * 3)]; lumps.push([o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, s * 1.15, 0.13 + r() * 0.05, 0]); }
    if (lumps.length) many(new T.SphereGeometry(1, 12, 6), '#f6faff', lumps, (m, [x, y, s, k, up]) => m.makeScale(s, s * k, s).setPosition(x, up, y), 2);
    if (stones.length) many(new T.DodecahedronGeometry(1), '#8494b6', stones, (m, [x, y, s, a]) => put(m, x, s * 0.3, y, a, s * 1.2, s * 0.8, s), 2);
    if (reeds.length) many(new T.ConeGeometry(0.035, 0.7, 4).translate(0, 0.35, 0), '#b49a72', reeds, (m, [x, y, s, k]) => m.makeRotationZ(k).scale(V.set(1, s, 1)).setPosition(x, 0, y), 2);
    // 둘레의 분위기: 산과 협곡은 눈 얹은 큰 바위, 유적은 부러진 기둥, 마을은 나무 울타리. 모두 전장 밖이다
    const fw = F.w + GAP * 2, fh = F.h + GAP * 2, rim = [], far = (x, y) => Math.max(-x, x - F.w, -y, y - F.h), home = (x, y) => F.camps.some((q) => Math.hypot(clamp(q[0], -6, F.w + 6) - x, clamp(q[1], -6, F.h + 6) - y) < 13 && far(x, y) < 11);
    if (theme === 'mountain' || theme === 'canyon' || theme === 'ruins') {
      for (let i = 0; i < fw * fh * 0.012; i++) { const x = -GAP + r() * fw, y = -GAP + r() * fh, out = far(x, y); if (out < 3.2 || home(x, y) || R.wet(x, y, 2.5) || r() > 0.3 + out * 0.05) continue; rim.push([x, y, 0.9 + r() * 1.1 + Math.min(1.2, out * 0.08), r() * 7, r()]); }
      if (theme === 'ruins') { many(new T.CylinderGeometry(0.5, 0.62, 1, 7).translate(0, 0.5, 0), '#98a5c4', rim, (m, [x, y, s, a, k]) => put(m, x, 0, y, a, s * 0.9, 0.7 + k * 2.6, s * 0.9), 3); many(new T.SphereGeometry(1, 9, 6), '#f6faff', rim, (m, [x, y, s, a, k]) => put(m, x, 0.7 + k * 2.6, y, a, s * 0.5, 0.2, s * 0.5), 3); }
      else { const col = theme === 'canyon' ? '#a98d8c' : '#8494b6'; many(new T.DodecahedronGeometry(1), col, rim, (m, [x, y, s, a, k]) => put(m, x, s * 0.35, y, a, s * 1.15, s * (0.8 + k * 0.7), s), 3); many(new T.SphereGeometry(1, 9, 6), '#f6faff', rim, (m, [x, y, s, a, k]) => put(m, x - 0.1, s * (0.35 + (0.8 + k * 0.7) * 0.72), y - 0.1, a, s * 0.78, s * 0.3, s * 0.7), 3); }
    }
    if (theme === 'village') { // 울타리: 말뚝과 가로대 두 줄. 군데군데 비어 있다
      const bars = [], OUT = 2.6, line = (ax, ay, ex, ey) => { const l = Math.hypot(ex - ax, ey - ay), n = Math.round(l / 2.4), a = Math.atan2(-(ey - ay), ex - ax); for (let i = 0; i < n; i++) { const x = ax + (ex - ax) * (i + 0.5) / n, y = ay + (ey - ay) * (i + 0.5) / n; if (home(x, y) || R.wet(x, y, 2) || hash(i * 3.1 + ax + ay) < 0.16) continue; bars.push([x, 0.5, y, a, 2.3, 0.1, 0.07], [x, 0.85, y, a, 2.3, 0.1, 0.07], [x - Math.cos(a) * 1.2, 0.5, y + Math.sin(a) * 1.2, a, 0.14, 1, 0.14]); } };
      line(-OUT, -OUT, F.w + OUT, -OUT); line(-OUT, F.h + OUT, F.w + OUT, F.h + OUT); line(-OUT, -OUT, -OUT, F.h + OUT); line(F.w + OUT, -OUT, F.w + OUT, F.h + OUT);
      many(new T.BoxGeometry(1, 1, 1), '#a07a58', bars, (m, [x, h, y, a, sx, sy, sz]) => put(m, x, h, y, a, sx, sy, sz), 3);
    }
  };
  G.Ground = R;
})(window.SnowGame);
