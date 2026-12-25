// 이동 경로: 같은 곳으로 가는 무리마다 점선 한 줄과 목적지 마커. 바닥에 깔아 유닛과 위험 자리 표시를 가리지 않는다.
// 엔진의 명령(u.order, u.queue)만 읽는다. 상대가 안개로 사라지면 마지막으로 본 자리까지만 긋고, 길을 돌리는 눈벽도 화면이 아는 것만 쓴다
(function () {
  'use strict';
  const G = window.SnowGame, W = G.W, V = G.V, PI = Math.PI, P = {}; let big = 1, GAP = 0.85; // big: 멀리서 볼 때 점과 마커가 사라지지 않게 키우는 배
  const HEX = { move: '#ffffff', patrol: '#7fd4ff', amove: '#1f55d8', attack: '#1f55d8', home: '#39d98a', follow: '#8dffc4', cast: '#58c7ff' }, still = matchMedia('(prefers-reduced-motion: reduce)'), MINI = { amove: '#a9c8ff', attack: '#a9c8ff' }, SHARP = new Set(['amove', 'attack']); // 싸우러 가는 길은 내 편 파랑의 갈매기, 빨강은 맞을 적의 고리에만. 상대 쪽 색과 비슷하게 보이는 눈에도 모양으로 갈린다
  const far = (a, c) => Math.hypot(a.x - c.x, a.y - c.y);
  let lines = [], last = new Map(), born = null, nav = null, wallKey = '';

  // 길찾기는 엔진의 것을 그대로 쓰되, 바위와 화면이 아는 눈벽만 담은 겉껍질에 대고 부른다(엔진의 상태는 건드리지 않는다)
  function guide(b) {
    const key = Array.from(V.walls.keys()).join(); if (nav && key === wallKey) return nav;
    wallKey = key; nav = Object.create(b); nav.walls = Array.from(V.walls.values()); nav.grids = null; return nav;
  }
  function way(b, a, z, r) {
    const n = guide(b); if (n.lineClear(a.x, a.y, z.x, z.y, r)) return [z];
    const l = n.findPath(a.x, a.y, z.x, z.y, r); if (!l) return [z]; return l.slice(0, -1).map((p) => ({ x: p.x, y: p.y })).concat([z]);
  }
  // 겨눈 적의 자리. 안 보이면 마지막으로 본 자리
  function spot(b, me, id) {
    const u = G.Ruse.find(id); if (!u) { const p = last.get(id); return p ? { x: p.x, y: p.y, r: p.r, seen: false } : null; } if (u.alive && (G.noFog || u.decoy || b.visible(me, u))) { const s = V.units.get(id), p = { x: s.rx ?? u.x, y: s.ry ?? u.y, r: u.r, seen: true }; last.set(id, p); return p; }
    const p = last.get(id); return p ? { x: p.x, y: p.y, r: p.r, seen: false } : null;
  }
  function read(b, me, o, u) {
    const A = G.Input.advance;
    if (o.type === 'attack') { const p = spot(b, me, o.target); return p && { kind: 'attack', id: o.target, x: p.x, y: p.y, r: p.r, seen: p.seen }; }
    if (o.type === 'wall' && (G.Ruse.unit(o.wall) || (last.has(o.wall) && o.wall >= 100000))) { const p = spot(b, me, o.wall); return p && { kind: 'attack', id: o.wall, x: p.x, y: p.y, r: p.r, seen: p.seen }; } // 상대의 미끼: 진짜 적을 노릴 때와 같은 길
    if (o.type === 'follow') { const p = spot(b, me, o.target); return p && { kind: 'follow', id: o.target, x: p.x, y: p.y, r: p.r, seen: p.seen }; }
    if (o.type === 'cast') { const p = o.target >= 0 ? spot(b, me, o.target) : o; return p && { kind: 'cast', x: p.x, y: p.y }; } // 줄 세운 스킬
    if (o.type !== 'move' && o.type !== 'amove' && o.type !== 'patrol') return null;
    if (u && A && A.goal && A.ids.includes(u.id)) return o.type === 'amove' ? { kind: 'amove', adv: true, x: A.goal.x, y: A.goal.y } : null; // 전진: 화면이 아는 목표만. 뒤따르는 스파이는 따로 긋지 않는다
    const p = o.group && o.group.x !== undefined ? o.group : o, h = G.Input.home; return { kind: o.type === 'move' && h && far(p, h) < 0.5 ? 'home' : o.type, x: p.x, y: p.y };
  }
  const same = (a, c) => a.kind === c.kind && (a.kind === 'attack' || a.kind === 'follow' ? a.id === c.id : (a.adv && c.adv) || far(a, c) < 2.5);
  // 무리의 가운데. 흩어져 있으면 사람이 많은 쪽
  function heart(l) { const xs = l.map((p) => p.x).sort((a, c) => a - c), ys = l.map((p) => p.y).sort((a, c) => a - c), m = { x: xs[xs.length >> 1], y: ys[ys.length >> 1] }, near = l.filter((p) => far(p, m) < 6), q = near.length ? near : l; return { x: q.reduce((v, p) => v + p.x, 0) / q.length, y: q.reduce((v, p) => v + p.y, 0) / q.length }; }

  function gather(b) {
    const me = b.players[V.player].team, list = [];
    for (const u of b.live) {
      if (u.owner !== V.player || (u.guide && !(G.sel.has(u.id) && G.Input.guideFree > b.now))) continue; const d = read(b, me, u.pending || u.order, u); if (!d) continue;
      let g = list.find((q) => same(q, d)); if (!g) list.push(g = Object.assign(d, { at: [], n: 0, busy: 0, wide: 0, on: false, next: [] })); const s = V.units.get(u.id);
      g.at.push({ x: s.rx ?? u.x, y: s.ry ?? u.y }); g.n++; g.busy += u.target >= 0 && d.kind !== 'move' && d.kind !== 'home' ? 1 : 0; g.wide = Math.max(g.wide, u.r); g.on = g.on || G.sel.has(u.id);
      if (!g.next.length && u.queue.length && !d.adv) g.next = u.queue.map((o) => read(b, me, o)).filter(Boolean);
    }
    return list;
  }

  // 목적지에서 거꾸로 재어 점을 놓는다. 무리가 움직여도 점이 떨지 않고, 가는 쪽으로 천천히 흐른다
  function dots(floor, from, pts, hex, a, skip, stop, flow, crowd) { // crowd 를 주면 동그란 점 대신 가는 쪽을 가리키는 갈매기
    const l = [from, ...pts]; let total = 0; for (let i = 1; i < l.length; i++) total += far(l[i], l[i - 1]); let i = l.length - 1, done = 0;
    for (let r = stop + GAP - flow; r < total - skip; r += GAP) {
      while (i > 1 && r > done + far(l[i], l[i - 1])) { done += far(l[i], l[i - 1]); i--; } const d = far(l[i], l[i - 1]) || 1, k = (r - done) / d, x = l[i].x + (l[i - 1].x - l[i].x) * k, y = l[i].y + (l[i - 1].y - l[i].y) * k, p = W.toScreen(x, y);
      if (p.x < -20 || p.y < -20 || p.x > W.w + 20 || p.y > W.h + 20) continue; const soft = a * Math.min(1, (total - skip - r) / 0.8, (r - stop) / 0.4 + 0.2); if (crowd) { const ux = (l[i].x - l[i - 1].x) / d, uy = (l[i].y - l[i - 1].y) / d, s = 0.36 * big * Math.sqrt(soft); if (s > 0.08) for (const q of [-1, 1]) { const vx = -ux * 0.75 - uy * q * 0.66, vy = -uy * 0.75 + ux * q * 0.66; crowd.fx('block', x + vx * s * 0.5, 0.03, y + vy * s * 0.5, [s * 1.1, 0.03, 0.13 * big * Math.sqrt(soft)], hex, [0, Math.atan2(-vy, vx) * 180 / PI, 0]); } continue; }
      floor.lay(x, y, 0.2 * big, '#22356b', 0.7 * soft, 0.011); floor.lay(x, y, 0.135 * big, hex, 0.95 * soft, 0.013);
    }
    return total;
  }
  function marker(floor, crowd, kind, p, k, small) {
    const s = k * big * (small ? 0.6 : 1), hex = HEX[kind]; if (s < 0.05) return;
    if (kind === 'attack') { if (!p.seen) P.target(floor, p.x, p.y, (p.r || 0.5) * s, 0.8); return; } // 보이는 적의 과녁은 집중 표적이 그린다
    floor.lay(p.x, p.y, 0.5 * s, '#22356b', 0.3, 0.011); floor.lay(p.x, p.y, 0.4 * s, hex, 0.75, 0.013);
    if (kind === 'home') { crowd.fx('ball', p.x, 0.04, p.y, 0.5 * s, hex); crowd.fx('block', p.x + Math.sin(W.yaw) * 0.46 * s, 0.14 * s, p.y + Math.cos(W.yaw) * 0.46 * s, [0.26 * s, 0.3 * s, 0.1], '#1d2a4d', [0, W.yaw * 180 / PI, 0]); return; } // 캠프: 작은 얼음집
    if (kind === 'follow' || kind === 'cast') return; // 깃발 없이 바닥 점만
    crowd.fx('block', p.x, 0.62 * s, p.y, [0.07 * s, 1.24 * s, 0.07 * s], '#a0683c'); crowd.fx('block', p.x + Math.cos(W.yaw) * 0.3 * s, 1.06 * s, p.y - Math.sin(W.yaw) * 0.3 * s, [0.56 * s, 0.34 * s, 0.05], kind === 'amove' ? '#1f55d8' : hex, [0, W.yaw * 180 / PI, 0]); // 전진 깃발은 내 편 파랑
  }
  P.target = (floor, x, y, r, a) => { floor.lay(x, y, r + 0.62, '#ff3d1f', 0.7 * a, 0.012); floor.lay(x, y, r + 0.4, '#ffffff', 0.85 * a, 0.014); floor.lay(x, y, r + 0.2, '#ff3d1f', 0.85 * a, 0.016); };

  P.frame = (b, floor, crowd, real, t) => {
    big = Math.max(1, 34 / W.px); GAP = 0.85 * big;
    if (born !== b) { born = b; lines = []; last = new Map(); nav = null; wallKey = ''; }
    const list = b.over ? [] : gather(b); for (const e of lines) e.live = false; const clock = performance.now() / 1000;
    for (const g of list) {
      let e = lines.find((q) => !q.live && !q.gone && same(q, g)); const c = heart(g.at); if (!e) lines.push(e = { a: 0, x: g.x, y: g.y, cx: c.x, cy: c.y, peak: 0, t: -9, pts: [], legs: [] });
      const k = 1 - Math.exp(-real * 12); Object.assign(e, { live: true, kind: g.kind, id: g.id, adv: g.adv, seen: g.seen, r: g.r, on: g.on, n: g.n, busy: g.busy * 2 > g.n }); e.peak = Math.max(e.peak, g.n); e.x += (g.x - e.x) * k; e.y += (g.y - e.y) * k; e.cx += (c.x - e.cx) * k; e.cy += (c.y - e.cy) * k;
      const from = { x: e.cx, y: e.cy }, end = { x: e.x, y: e.y }; if (clock - e.t > 0.4) { e.t = clock; const wide = Math.min(0.6, g.wide); e.pts = way(b, from, end, wide); let a = end; e.legs = g.next.map((q) => { const l = { kind: q.kind, from: a, seen: q.seen, r: q.r, pts: way(b, a, { x: q.x, y: q.y }, wide) }; a = { x: q.x, y: q.y }; return l; }); }
      e.pts[e.pts.length - 1] = end; if (e.pts.length > 1 && far(e.pts[0], from) < 0.7) e.pts.shift(); if (e.legs[0]) e.legs[0].from = end; e.skip = Math.min(3.5, Math.max(1, g.at.reduce((v, p) => v + far(p, from), 0) / g.n + 0.7));
      let left = 0, q = from; for (const p of e.pts) { left += far(p, q); q = p; } e.here = left < (g.kind === 'attack' ? (g.r || 0.5) + 2.2 : 1.4) || g.n < e.peak * 0.35;
    }
    const flow = still.matches ? 0 : (t * 0.9) % GAP;
    lines = lines.filter((e) => { if (!e.live) e.gone = true; const to = e.gone || (e.here && !e.legs.length) ? 0 : (e.on ? 1 : 0.5) * (e.busy ? (e.kind === 'amove' ? 0 : 0.45) : 1); /* 가다가 싸우는 동안에는 진격 길을 접어 싸움터를 비운다 */ e.a += Math.sign(to - e.a) * Math.min(Math.abs(to - e.a), real * 5); return e.a > 0.01 || !e.gone; }).sort((p, q) => (p.on ? 1 : 0) - (q.on ? 1 : 0));
    for (const e of lines) {
      if (e.a < 0.02) continue; const size = Math.min(1, e.a * (e.on ? 1.6 : 2.2)); if (!e.here) dots(floor, { x: e.cx, y: e.cy }, e.pts, HEX[e.kind], e.a, e.skip, e.kind === 'attack' ? (e.r || 0.5) + 0.7 : 0.55, flow, SHARP.has(e.kind) && crowd); if (!e.here || e.legs.length) marker(floor, crowd, e.kind, e, size, false);
      for (const l of e.legs) { const z = l.pts[l.pts.length - 1]; dots(floor, l.from, l.pts, HEX[l.kind], e.a * 0.8, 0.6, 0.45, flow, SHARP.has(l.kind) && crowd); marker(floor, crowd, l.kind, Object.assign({ seen: l.seen, r: l.r }, z), size, true); }
    }
  };
  // 작은 지도: 같은 색으로 가늘게
  P.mini = (c, small) => {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; for (const e of lines) {
      if (e.a < 0.05 || (e.here && !e.legs.length)) continue; const draw = (from, pts, hex) => { c.beginPath(); c.moveTo(from.x, from.y); for (const p of pts) c.lineTo(p.x, p.y); c.strokeStyle = hex; c.lineWidth = 1.5 * small; c.setLineDash([2.6 * small, 3 * small]); c.stroke(); const z = pts[pts.length - 1]; c.beginPath(); c.arc(z.x, z.y, 2.1 * small, 0, 7); c.fillStyle = hex; c.fill(); };
      c.globalAlpha = Math.min(1, e.a * 1.1); draw({ x: e.cx, y: e.cy }, e.pts, MINI[e.kind] || HEX[e.kind]); for (const l of e.legs) draw(l.from, l.pts, MINI[l.kind] || HEX[l.kind]); } c.restore();
  };
  P.list = () => lines; G.Paths = P;
})();
