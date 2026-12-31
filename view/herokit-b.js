// 영웅 새 스킬의 몸짓과 효과(b 묶음). battle-herokit.js 의 HeroKit.add 로 끼운다
//   베지: 강림 descend, 번개 thunder / 단미: 겉날개 elytra, 큰언니 bigSister / 토랴몽: 수박아 melonKid, 언니같은 막내 wideCare
//   그림과 소리만 있고 판정은 없다. 상태는 읽기만 한다. 앞 +x, 위 +y, 오른쪽 +z
(() => {
  'use strict';
  const M = window.SnowModels, K = window.HeroKit; if (!M || !K || !M.kit || !M.UNITS.heroBeji) return;
  const { key, span, squash, size, hash, EASE } = M.kit, PI = Math.PI, RAD = PI / 180, SPS = 30, U = 1.12;   // U: 이름 영웅 모형의 배율(models-heroes.js 의 S)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
  const still = (p) => { for (const n in p) { const o = p[n]; o.x = o.y = o.z = o.rx = o.ry = o.rz = 0; o.sx = o.sy = o.sz = 1; } };
  const SHADE = '#1a2650';   // 바닥 그림자(눈바위의 그림자와 같은 색)

  // ───────── 놓은 때 ─────────
  // skill 사건은 선딜이 시작될 때 오므로, 놓은 뒤의 몸짓은 스킬이 실제로 나간 사건의 때부터 센다
  const fired = new Map();
  const mark = (u, id, A) => { if (u) fired.set(u.id + ':' + id, A.b.now / SPS); };
  const winding = (u, id, A) => (u.act === 'windup' && u.actKind === 'skill' && u.cast && u.cast.id === id ? clamp(1 - (u.actT - A.V.alpha) / Math.max(1, u.actDur), 0, 1) : -1);
  const playing = (id, hit, sec) => (u, A) => {
    if (u.stun > 8) return -1;
    const w = winding(u, id, A); if (w >= 0) return w * hit;
    const f = fired.get(u.id + ':' + id); if (f === undefined) return -1;
    const t = hit + A.sec() - f; if (t >= sec) { fired.delete(u.id + ':' + id); return -1; }
    return Math.max(hit, t);
  };
  // 작은 눈가루 고리(전장 좌표)
  const ring = (A, x, y, r, n, s, h = 0.2, hex = '#ffffff') => { for (let i = 0; i < n; i++) { const c = i / n * PI * 2 + 0.3; A.crowd.fx('puff', x + Math.cos(c) * r, h, y + Math.sin(c) * r, s, hex); } };

  // ═════════ 베지: 강림 ═════════
  // 선딜에 웅크렸다가 솟고, 화면 밖에 떠 있다가(그동안 떨어질 자리에 그림자가 모인다) 곧게 내리꽂힌다
  const D_HIT = 8 / SPS, D_FLY = 40 / SPS, D_END = 0.5, D_UP = 0.16, D_DOWN = 0.85, D_HIGH = 7.5;
  const jumps = new Map();   // 영웅 id → { x0, y0 뛴 자리, x, y 떨어질 자리, r, land(내려앉은 때, 아직이면 -1) }
  const descending = (u) => u.forced && u.forced.name === 'descend';
  const flown = (u, A) => clamp(1 - (u.forced.left - A.V.alpha) / u.forced.total, 0, 1);
  K.add('descend', {
    type: 'heroBeji', hit: D_HIT, sec: D_HIT + D_FLY + D_END,
    while(u, A) {
      if (descending(u)) return D_HIT + flown(u, A) * D_FLY;
      const w = winding(u, 'descend', A); if (w >= 0) return w * D_HIT;
      const j = jumps.get(u.id); if (!j) return -1;
      if (j.land < 0) j.land = A.sec();
      const t = A.sec() - j.land; return t < D_END && u.stun <= 8 ? D_HIT + D_FLY + t : -1;
    },
    clip(p, t, s, fx) {
      still(p);
      const B = p.B, q = (t - D_HIT) / D_FLY;
      if (t < D_HIT) {   // 웅크렸다가 튀어 오른다
        squash(B, key(t, [[0, 1], [0.11, 0.66, 'out'], [0.17, 1.2, 'in'], [D_HIT, 1.12]])); B.y = key(t, [[0.12, 0], [D_HIT, 1.3, 'in']]);
        const up = span(t, 0.1, 0.2); p.A.rz = -40 + 215 * up; p.L.rz = -40 + 60 * up; p.FR.rz = -18 * up; p.FL.rz = 14 * up; p.H.rz = 16 * up;
        if (t > 0.12) { const k = span(t, 0.12, D_HIT + 0.1); for (let i = 0; i < 8; i++) { const c = i / 8 * PI * 2; fx('puff', Math.cos(c) * (0.3 + k * 0.6), 0.1 + k * 0.15, Math.sin(c) * (0.3 + k * 0.6), 0.22 * (1 - k)); } }
        return;
      }
      if (q < D_UP) {   // 한 주먹을 치켜들고 카메라 쪽으로 커지며 솟는다
        const k = q / D_UP, y = 1.3 + (D_HIGH - 1.3) * k; B.y = y; size(B, 1 + 1.1 * k); p.A.rz = 175; p.L.rz = 20; p.FR.rz = -18; p.FL.rz = 14; p.H.rz = 16; p.S.rz = -20;
        for (let i = 0; i < 4; i++) fx('puff', (i - 1.5) * 0.14, y * U - 0.3 - i * 0.5, (i % 2 - 0.5) * 0.3, [0.07, 0.5 - i * 0.08, 0.07]);
        if (k < 0.6) for (let i = 0; i < 8; i++) { const c = i / 8 * PI * 2; fx('puff', Math.cos(c) * (0.9 + k), 0.2, Math.sin(c) * (0.9 + k), 0.2 * (1 - k / 0.6)); }
        return;
      }
      if (q < D_DOWN) { size(p.root, 0.001); return; }   // 화면 밖에 떠 있다
      if (q < 1) {   // 주먹을 뒤로 당긴 채 곧게 떨어진다
        const k = (q - D_DOWN) / (1 - D_DOWN), y = D_HIGH * (1 - k) * (1 - 0.25 * k); B.y = y; size(B, 1 + 0.8 * (1 - k)); B.rz = -16; p.A.rz = 150; p.L.rz = 60; p.FR.rz = 30; p.FL.rz = -22; p.H.rz = -8; p.S.rz = 40;
        for (let i = 0; i < 3; i++) fx('puff', (i - 1) * 0.16, y * U + 1.6 + i * 0.55, (i - 1) * 0.1, [0.1, 0.85, 0.1], i === 1 ? '#fff3a0' : '#ffffff');
        return;
      }
      // 내려앉았다: 한 주먹으로 바닥을 짚고 납작해졌다가 일어선다
      const d = t - D_HIT - D_FLY, low = key(d, [[0, 1], [0.2, 1], [D_END, 0, 'io']]);
      squash(B, key(d, [[0, 0.56], [0.1, 0.8, 'out'], [0.2, 0.8], [0.36, 1.08, 'out'], [D_END, 1]])); B.rz = -24 * low; p.A.rz = 62 * low; p.L.rz = -50 * low; p.L.rx = 40 * low; p.FR.rz = 30 * low; p.FL.rz = -26 * low; p.H.rz = 14 * low;
    },
    // 솟을 때는 뛴 자리에서, 떨어질 때는 떨어질 자리 위에서 곧게(엔진의 자리는 그 사이를 고르게 옮겨 간다)
    dress(u, look) { const j = jumps.get(u.id); if (!j || !descending(u)) return; const up = 1 - u.forced.left / u.forced.total < 0.5; look.x = up ? j.x0 : j.x; look.z = up ? j.y0 : j.y; },
    event(e, u, A) { if (e.k === 'hero' && e.what === 'descend' && u) jumps.set(e.id, { x0: u.x, y0: u.y, x: e.x, y: e.y, r: e.r, land: -1 }); },
    frame(t, A) {
      for (const [id, j] of jumps) {
        const u = A.b.units[id];
        if (descending(u)) {   // 떨어질 자리의 그림자: 넓고 옅다가 좁고 짙어진다. 떨어질 자리는 모두에게 보인다
          const k = flown(u, A), g = EASE.in(clamp(k / D_DOWN, 0, 1));
          A.crowd.fx('zone', j.x, 0, j.y, lerp(3.2, 1.25, g), SHADE, [lerp(0.22, 0.5, g), 0, 0.72]); A.crowd.fx('zone', j.x, 0, j.y, lerp(0.3, 1.0, g), SHADE, [lerp(0.4, 0.85, g), 0, 0.6]);
          continue;
        }
        if (j.land < 0) j.land = t;
        const d = t - j.land; if (d > D_END) { jumps.delete(id); continue; }
        if (!A.seen(j.x, j.y)) continue;
        // 내리꽂힌 순간: 굵은 눈 고리가 짧게 퍼지고 눈덩이 조각이 튄다
        const k = clamp(d / 0.26, 0, 1), e = EASE.out(k), C = A.crowd;
        if (k < 1) { C.fx('wave', j.x, 0.25, j.y, [j.r * e, 14 * (1 - k) + 2, j.r * e], '#cfe0ff'); for (let i = 0; i < 10; i++) { const c = i / 10 * PI * 2 + 0.2, h = 0.7 + hash(i) * 0.6; C.fx('rock', j.x + Math.cos(c) * (1 + j.r * 0.5 * e * h), 0.2 + Math.sin(k * PI) * 1.5 * h, j.y + Math.sin(c) * (1 + j.r * 0.5 * e * h), 0.3 * (1 - k * k) * h, '#ffffff', [k * 420 + i * 50, -c / RAD, k * 300]); } }
      }
    },
  });

  // ═════════ 베지: 번개 ═════════
  // 팔을 치켜들어 구름을 부르고 내리긋는다. 구름은 높이 뜬 반투명 덩이, 벼락은 맞은 자리에만 가늘게 번쩍인다(화면은 깜박이지 않는다)
  const CLOUD_Y = 3.5, CLOUD = '#8b95b4', BOLT = '#ffe23a', bolts = [];
  K.add('thunder', {
    type: 'heroBeji', hit: 0.3, sec: 0.95, while: playing('thunder', 0.3, 0.95),
    clip(p, t, s, fx) {
      const up = key(t, [[0, 0], [0.18, 1, 'out'], [0.3, 1], [0.38, 0, 'in']]), go = key(t, [[0.3, 0], [0.38, 1, 'in'], [0.7, 1], [0.95, 0, 'io']]);
      p.A.rz += up * 172 + go * 72; p.L.rz -= up * 26 + go * 30; p.B.rz += up * 9 - go * 15; p.H.rz += up * 16 - go * 6; p.B.y += up * 0.07; squash(p.B, 1 - go * 0.07); p.FR.rz -= go * 16; p.FL.rz += go * 14;
      if (up > 0.5 && t < 0.32) for (let i = 0; i < 3; i++) fx('block', 0.06 + (i % 2 ? 0.07 : -0.05), 1.95 + i * 0.13, 0.26, [0.035, 0.17, 0.035], BOLT, [0, 0, i % 2 ? 32 : -32]);   // 치켜든 주먹 위의 작은 번개 조각
    },
    event(e, u, A) {
      const b = A.b;
      if (e.k === 'zone' && e.what === 'on' && e.kind === 'thunder') { const z = b.patches.find((q) => q.id === e.id); if (z) mark(b.units[z.by], 'thunder', A); return; }
      if (e.k !== 'hero' || e.what !== 'bolt' || !A.seen(e.x, e.y)) return;
      const z = b.patches.find((q) => q.id === e.zone); bolts.push({ zone: e.zone, x: e.x, y: e.y, r: e.r || 0.9, cx: z ? lerp(z.x, e.x, 0.6) : e.x, cy: z ? lerp(z.y, e.y, 0.6) : e.y, t0: b.now / SPS, n: bolts.n = (bolts.n || 0) + 1 });
      A.G.sound('ice', A.loud(e.x, e.y) * 0.6);
    },
    frame(t, A) {
      const b = A.b, C = A.crowd;
      for (const z of b.patches || []) {
        if (z.kind !== 'thunder') continue;   // 구름은 양쪽 모두에게 보인다(규칙)
        const g = Math.min(EASE.out(clamp((b.now + A.V.alpha - z.born) / 10, 0, 1)), clamp((z.until - b.now - A.V.alpha) / 14, 0, 1)); if (g <= 0.02) continue;
        const lit = bolts.some((q) => q.zone === z.id && t - q.t0 < 0.1);
        for (let i = 0; i < 8; i++) {
          const a = i / 7 * PI * 2 + 0.4, rr = i === 7 ? 0 : z.r * 0.36, w = (i === 7 ? 0.95 : 0.6 + hash(i) * 0.22) * g;
          C.fx('smoke', z.x + Math.cos(a) * rr * g, CLOUD_Y + (i === 7 ? 0.3 : (i % 2) * 0.18) + Math.sin(t * 1.4 + i * 1.7) * 0.07, z.y + Math.sin(a) * rr * 0.85 * g, [w * 1.25, w * 0.42, w], lit && i === 7 ? '#a3abc2' : CLOUD);
        }
      }
      for (let i = bolts.length - 1; i >= 0; i--) {
        const q = bolts[i], k = (t - q.t0) / 0.26; if (k >= 1) { bolts.splice(i, 1); continue; }
        C.fx('zone', q.x, 0, q.y, q.r + 0.25, BOLT, [0.6 * (1 - k), 0, 0.3]);   // 맞은 자리만 밝아진다
        ring(A, q.x, q.y, 0.25 + k * 0.7, 5, 0.13 * (1 - k), 0.15 + k * 0.3);
        if (k > 0.42 && k < 0.58) continue;   // 한 번 끊겼다가 가늘게 다시
        const w = k < 0.42 ? 0.17 : 0.09, N = 6; let px = q.cx, py = CLOUD_Y - 0.35, pz = q.cy;
        for (let m = 1; m <= N; m++) {
          const f = m / N, side = m === N ? 0 : (hash(q.n * 7 + m) - 0.5) * 0.9, x = lerp(q.cx, q.x, f) + side, y = (CLOUD_Y - 0.35) * (1 - f), z = lerp(q.cy, q.y, f) + (m === N ? 0 : (hash(q.n * 3 + m + 9) - 0.5) * 0.5);
          const dx = x - px, dy = y - py, dz = z - pz, l = Math.hypot(dx, dy, dz);
          C.fx('block', (x + px) / 2, (y + py) / 2, (z + pz) / 2, [l * 1.12, w, w], BOLT, [0, Math.atan2(-dz, dx) / RAD, Math.atan2(dy, Math.hypot(dx, dz)) / RAD]);
          px = x; py = y; pz = z;
        }
      }
    },
    start() { bolts.length = 0; bolts.n = 0; },
  });

  // ═════════ 단미: 겉날개 ═════════
  // 등에 네모난 날개 두 장을 펴고 몸을 앞으로 눕혀 난다. 몸짓의 t: 0~0.2 펴기(선딜), 1~ 나는 중(1 + 난 초), 10~ 내려앉기
  const E_HIT = 6 / SPS, E_LAND = 0.46, E_HIGH = 1.2, WING = '#3a3162', WING_MID = '#655c9e', WING_TIP = '#ee8fa0';
  const flights = new Map();   // 영웅 id → { on 뜬 때, off 내려앉기 시작한 때(-1 나는 중) }
  // 몸(B)을 pitch 만큼 숙이고 y 만큼 띄웠을 때의 날개. 날개는 등에 붙어 몸과 함께 눕는다
  const wings = (fx, pitch, y, spread, show) => {
    if (show <= 0.02) return; const c = Math.cos(pitch * RAD), n = Math.sin(pitch * RAD);
    { const v = [-0.3 * U, 0.6 * U]; fx('block', v[0] * c - v[1] * n, v[0] * n + v[1] * c + y * U, 0, [0.09 * show, 0.2 * show, 0.3 * show], WING_TIP, [0, 0, pitch]); }   // 두 날개를 잇는 등판
    for (const q of [1, -1]) {
      const a = -q * spread * RAD, ca = Math.cos(a), sa = Math.sin(a), h = [-0.215 * U, 0.6 * U, q * 0.07 * U];
      for (const [ly, lz, len, wide, hex] of [[-0.25, q * 0.2, 0.5, 0.54, WING], [-0.67, q * 0.25, 0.36, 0.42, WING_MID], [-0.98, q * 0.29, 0.28, 0.3, WING_TIP]]) {
        const v = [h[0] - 0.16, h[1] + (ly * ca - lz * sa) * show, h[2] + (ly * sa + lz * ca) * show];
        fx('block', v[0] * c - v[1] * n, v[0] * n + v[1] * c + y * U, v[2], [0.06, len * show, wide * show], hex, [a / RAD, 0, pitch]);
      }
    }
  };
  K.add('elytra', {
    type: 'heroDanmi', hit: E_HIT, sec: E_HIT + 0.01, walk: true,
    while(u, A) {
      const w = winding(u, 'elytra', A); if (w >= 0) return w * E_HIT;
      let f = flights.get(u.id);
      if (u.heroOn === 'elytra') { if (!f || f.off >= 0) flights.set(u.id, f = { on: A.sec(), off: -1 }); return 1 + Math.max(0, A.sec() - f.on); }
      if (!f) return -1;
      if (f.off < 0) f.off = A.sec();
      const d = A.sec() - f.off; if (d < E_LAND && u.stun <= 8) return 10 + d;
      flights.delete(u.id); return -1;
    },
    clip(p, t, s, fx) {
      still(p);
      const B = p.B, time = s.time || 0; let up = 0, spread = 10, show = 1;
      if (t < 1) { const a = clamp(t / E_HIT, 0, 1); squash(B, 1 - 0.2 * Math.sin(a * PI * 0.5)); show = EASE.out(span(t, 0, 0.12)); spread = 10 + 30 * a; p.A.rx = -30 * a; p.L.rx = 30 * a; }
      else if (t < 10) { up = EASE.out(clamp((t - 1) / 0.3, 0, 1)); spread = 40 + 28 * up + Math.sin(time * 7) * 4; }
      else { const d = t - 10; up = 1 - EASE.io(clamp(d / 0.32, 0, 1)); spread = 12 + 56 * up; show = 1 - span(d, 0.3, E_LAND); squash(B, key(d, [[0.28, 1], [0.35, 0.86, 'out'], [E_LAND, 1]])); if (d > 0.3) for (const z of [-1, 1]) fx('puff', -0.1, 0.08, z * (0.3 + (d - 0.3) * 2), 0.16 * (1 - span(d, 0.3, E_LAND))); }
      const pitch = -70 * up, y = E_HIGH * up + Math.sin(time * 3.1) * 0.05 * up;
      B.y += y; B.rz += pitch; p.H.rz = 52 * up; p.A.rx -= 62 * up; p.L.rx += 62 * up; p.A.rz = -18 * up; p.L.rz = -18 * up; p.FR.rz = (8 + Math.sin(time * 9) * 7) * up; p.FL.rz = (8 - Math.sin(time * 9) * 7) * up; p.S.rz = -34 * up;
      wings(fx, pitch, y, spread, show);
      if (up > 0.9 && t < 10) for (const z of [-1, 1]) for (let i = 0; i < 3; i++) { const k = (time * 3 + i / 3) % 1; fx('puff', -0.9 - k * 1.1, y * U + 0.42 - k * 0.1, z * 0.85, 0.1 * (1 - k)); }   // 날개 끝에서 흩어지는 눈가루
    },
    event(e, u, A) { if (e.k === 'hero' && e.what === 'on' && e.skill === 'elytra') flights.set(e.id, { on: A.b.now / SPS, off: -1 }); },
    frame(t, A) {   // 땅 위의 그림자: 몸이 뜬 만큼 떨어져 보인다
      for (const [id, f] of flights) {
        const u = A.b.units[id]; if (!u.alive) { flights.delete(id); continue; } if (!A.shown(u)) continue;
        const k = f.off < 0 ? clamp((t - f.on) / 0.3, 0, 1) : 1 - clamp((t - f.off) / 0.32, 0, 1), at = A.at(u); if (k > 0.05) A.crowd.fx('zone', at.x, 0, at.z, 0.55 + 0.5 * k, SHADE, [0.62 * k, 0, 0.5]);
      }
    },
  });

  // ═════════ 단미: 큰언니 ═════════
  // 두 손을 모았다가 활짝 벌리면 옅은 물결과 흰 꽃이 둥글게 퍼진다. 평화에 젖은 적의 머리 위에는 꽃 한 송이가 떠 있고, 깨면 바로 진다
  const PETAL = '#ffffff', HEART = '#ffd866', PEACE = '#ffb3cd', calms = [], wakes = [];
  const daisy = (C, x, y, z, s, turn) => {
    C.fx('ball', x, y, z, [s * 0.42, s * 0.3, s * 0.42], HEART);
    for (let i = 0; i < 5; i++) { const a = turn + i / 5 * PI * 2; C.fx('ball', x + Math.cos(a) * s * 0.62, y - s * 0.04, z + Math.sin(a) * s * 0.62, [s * 0.46, s * 0.16, s * 0.3], PETAL, [0, -a / RAD, 0]); }
  };
  K.add('bigSister', {
    type: 'heroDanmi', hit: 10 / SPS, sec: 1.4, while: playing('bigSister', 10 / SPS, 1.4),
    clip(p, t, s, fx) {
      const hug = key(t, [[0, 0], [0.24, 1, 'out'], [0.333, 1], [0.44, 0, 'in']]), open = key(t, [[0.31, 0], [0.5, 1, 'out'], [1.05, 1], [1.4, 0, 'io']]);
      p.A.rz += hug * 74 + open * 22; p.L.rz += hug * 74 + open * 22; p.A.rx += hug * 34 - open * 82; p.L.rx -= hug * 34 - open * 82;
      p.B.rz += hug * -6 + open * 8; p.H.rz += hug * -10 + open * 12; p.B.y += open * 0.05 + Math.sin(t * 5) * 0.012 * open; p.B.rx += Math.sin(t * 4.2) * 3 * open; squash(p.B, 1 - hug * 0.06);
      if (hug > 0.3 || open > 0.2) p.E.sy = 0.12;   // 눈을 감고 웃는다
    },
    event(e, u, A) {
      if (e.k !== 'hero') return;
      if (e.what === 'calm') { mark(u, 'bigSister', A); if (A.seen(e.x, e.y) || (u && A.shown(u))) { calms.push({ x: e.x, y: e.y, r: e.r, t0: A.b.now / SPS }); A.G.sound('gift', A.loud(e.x, e.y) * 0.6); } }
      else if (e.what === 'wake' && u && A.shown(u)) wakes.push({ id: e.id, t0: A.b.now / SPS });
    },
    frame(t, A) {
      const b = A.b, C = A.crowd;
      for (let i = calms.length - 1; i >= 0; i--) {
        const q = calms[i], k = (t - q.t0) / 0.85; if (k >= 1) { calms.splice(i, 1); continue; }
        const e = EASE.out(k), r = q.r * e;
        A.floor.lay(q.x, q.y, r, PEACE, 0.3 * (1 - k) * (1 - k), 0.012);
        for (let m = 0; m < 14; m++) { const a = m / 14 * PI * 2 + 0.2; daisy(C, q.x + Math.cos(a) * r, 0.35 + Math.sin(k * PI) * 0.7, q.y + Math.sin(a) * r, 0.3 * (1 - k * k), a + t * 3); }
      }
      for (const u of b.live) {
        if (!(u.calmT > 0) || !A.shown(u)) continue;
        const at = A.at(u), top = ((M.UNITS[u.type] || {}).top || 1.3) * (u.def.hero ? 1.5 : 1), seed = u.id * 1.7;
        daisy(C, at.x, top + 0.42 + Math.sin(t * 2.2 + seed) * 0.07, at.z, 0.32, t * 0.9 + seed);
        A.floor.lay(at.x, at.z, u.r + 0.3, PEACE, 0.3, 0.012);
        for (let i = 0; i < 2; i++) { const k = (t * 0.45 + i / 2 + hash(u.id)) % 1; C.fx('ball', at.x + Math.sin(k * 5 + seed + i * 3) * 0.3, top * 0.5 + k * top * 0.8, at.z + Math.cos(k * 4 + seed + i) * 0.3, [0.11 * Math.sin(k * PI), 0.04, 0.07 * Math.sin(k * PI)], PETAL, [0, k * 300 + i * 90, 20]); }   // 천천히 떠오르는 꽃잎
      }
      for (let i = wakes.length - 1; i >= 0; i--) {   // 깬 순간: 꽃잎이 짧게 흩어진다
        const q = wakes[i], k = (t - q.t0) / 0.22, u = b.units[q.id]; if (k >= 1 || !u.alive) { wakes.splice(i, 1); continue; }
        const at = A.at(u), top = ((M.UNITS[u.type] || {}).top || 1.3) * (u.def.hero ? 1.5 : 1);
        for (let m = 0; m < 5; m++) { const a = m / 5 * PI * 2; C.fx('ball', at.x + Math.cos(a) * (0.2 + k * 0.6), top + 0.42 - k * k * 0.5, at.z + Math.sin(a) * (0.2 + k * 0.6), [0.16 * (1 - k), 0.06 * (1 - k), 0.1 * (1 - k)], PETAL, [0, -a / RAD, k * 200]); }
      }
    },
    start() { calms.length = 0; wakes.length = 0; },
  });

  // ═════════ 토랴몽: 수박아 ═════════
  // 수박껍질 모자를 쓴 커다란 아이. 편의 색은 목도리가 맡는다. 소품(prop)이라 몸짓은 pose 가 clip 으로 고른다: idle, walk, appear(t), swing(t, wind = 치는 때), vanish(t)
  const SKIN = '#ffdcbc', RIND = '#46a843', STRIPE = '#1f6b2e', SUIT = '#fffaf1', FLESH = '#ff8795', PITH = '#ecf7c9';
  const K_APPEAR = 0.4, K_VANISH = 0.28, K_SCALE = 1.9;
  M.define('melonKid', {
    prop: true, r: 0.42, top: 1.3, xParent: 'B',
    rig: { B: [0, 0, 0], H: [0, 0.64, 0], E: [0.3, 0.86, 0], T: [0, 0.98, 0], A: [0, 0.56, 0.3], L: [0, 0.56, -0.3], X: [0, 0.1, 0] },
    build(k) {
      const hc = [0.02, 0.87, 0], hr = 0.3, on = (az, el, out = 1) => { const e = el * RAD, a = az * RAD; return [hc[0] + Math.cos(e) * Math.cos(a) * hr * out, hc[1] + Math.sin(e) * hr * 0.95 * out, Math.cos(e) * Math.sin(a) * hr * 1.04 * out]; };
      // 통통한 눈옷과 부대 색 목도리
      k.on('B').add(k.lathe([[0, 0.05], [0.25, 0.07], [0.36, 0.2], [0.385, 0.36], [0.31, 0.54], [0.17, 0.66], [0, 0.68]], 18), SUIT);
      k.add(k.ring(0.2, 0.064, 18).rotateX(PI / 2), 'P', [0.01, 0.64, 0]).add(k.box(0.08, 0.26, 0.14, 0.035), 'P', [0.215, 0.5, 0.11], [0, 0, -10]);
      for (const y of [0.26, 0.42]) k.add(k.ball(0.03, [0.4, 1, 1], 6), STRIPE + '!', [0.375 - (y - 0.26) * 0.1, y, 0]);   // 수박씨 단추 둘
      k.on('X'); for (const z of [-1, 1]) k.add(k.ball(0.125, [1.35, 0.7, 1], 8), RIND, [0.05, 0.075, z * 0.17]);
      // 얼굴: 곡면에 붙은 얇은 눈과 볼
      k.on('H').add(k.ball(hr, [1, 0.95, 1.04], 16), SKIN, hc);
      for (const z of [-1, 1]) {
        const g = k.ball(0.043, [0.2, 1.25, 1], 6); g.rotateZ(2 * RAD).rotateY(-z * 25 * RAD); k.on('E').add(g, 'ink', on(z * 25, 2, 0.978));
        const c = k.ball(0.05, [0.16, 0.7, 1.15], 6); c.rotateZ(-12 * RAD).rotateY(-z * 48 * RAD); k.on('H').add(c, 'cheek', on(z * 48, -12, 0.986));
      }
      k.add(k.ball(0.026, [0.25, 0.7, 1.5], 5), 'ink', on(0, -17, 0.985));
      // 수박껍질 모자: 줄무늬 반구, 흰 속껍질 테, 그 안쪽의 붉은 속살
      const HAT = [hc[0] - 0.015, 0.94, 0], TILT = [0, 0, 15], R = 0.335;
      k.on('T').add(k.dome(R, [1, 1, 1], 14), RIND, HAT, TILT);
      for (let i = 0; i < 4; i++) k.add(k.ring(R + 0.003, 0.022, 14, PI).rotateY(i * PI / 4), STRIPE + '!', HAT, TILT);
      k.add(k.flatRing(R - 0.004, 0.03, 22), PITH, HAT, TILT).add(k.flatRing(R - 0.05, 0.026, 20), FLESH + '!', [HAT[0], HAT[1] - 0.012, 0], TILT);
      k.add(k.ball(0.03, [1, 1.9, 1], 6), '#7a5a34', [HAT[0] - 0.05, HAT[1] + R + 0.02, 0], [0, 0, 24]);   // 꼭지
      // 소매와 큼직한 벙어리장갑
      for (const [bone, z] of [['A', 1], ['L', -1]]) k.on(bone).add(k.ball(0.1, [1, 1.45, 1], 8), SUIT, [0.03, 0.47, z * 0.37], [z * -22, 0, 0]).add(k.ball(0.125, [1, 1, 1], 9), RIND, [0.06, 0.33, z * 0.43]);
    },
    pose(p, s, fx) {
      const time = s.time || 0, t = s.t || 0, clip = s.clip, B = p.B;
      squash(B, 1 + Math.sin(time * 4.4) * 0.02); p.H.rz = Math.sin(time * 1.6) * 3; if ((time * 0.33) % 1 > 0.96) p.E.sy = 0.12;
      if (clip === 'walk') {   // 뒤뚱뒤뚱
        const a = time / 0.44 * PI * 2, st = Math.sin(a); B.y = Math.abs(st) * 0.07; B.rx = st * 8; B.rz = -6; p.X.x = st * 0.07; p.X.rx = -st * 8; p.A.rz = st * 30; p.L.rz = -st * 30; p.T.rz = Math.abs(st) * -3;
      } else if (clip === 'appear') {   // 수박 크기에서 빙글 돌며 자란다
        const k = clamp(t / K_APPEAR, 0, 1), g = EASE.out(k); size(p.root, 0.14 + 0.86 * g + Math.sin(k * PI) * 0.1); p.root.ry = (1 - g) * -300; B.y = Math.sin(k * PI) * 0.4;
        p.A.rz = 150 * Math.sin(clamp(t / (K_APPEAR + 0.25), 0, 1) * PI); p.L.rz = p.A.rz; p.A.rx = -30; p.L.rx = 30;
        for (let i = 0; i < 8; i++) { const c = i / 8 * PI * 2; fx('puff', Math.cos(c) * k * 0.8, 0.15 + k * 0.3, Math.sin(c) * k * 0.8, 0.2 * (1 - k)); }
      } else if (clip === 'vanish') {   // 폴짝 뛰며 다시 수박만 하게 줄어든다
        const k = clamp(t / K_VANISH, 0, 1); size(p.root, Math.max(0.001, 1 - k * 0.9)); B.y = Math.sin(k * PI) * 0.3; p.root.ry = k * 300; p.A.rz = p.L.rz = 120 * k;
      } else if (clip === 'swing') {   // 두 팔을 치켜들었다가 앞을 크게 휩쓴다. wind 초에 닿는다
        const w = s.wind || 0.3, up = key(t, [[0, 0], [w * 0.75, 1, 'out'], [w * 0.92, 1], [w + 0.03, -0.35, 'in'], [w + 0.22, -0.3], [w + 0.45, 0, 'io']]), hi = Math.max(0, up), lo = Math.max(0, -up) / 0.35;
        p.A.rz = hi * 168 + lo * 62; p.L.rz = hi * 168 + lo * 62; p.A.rx = -hi * 14; p.L.rx = hi * 14; B.rz = hi * 15 - lo * 26; B.y = hi * 0.12; p.H.rz = hi * 10 - lo * 6; squash(B, 1 + hi * 0.07 - lo * 0.14); p.T.rz = -lo * 8;
      }
    },
  });
  const kids = new Map(), kidHits = [], kidEnds = [];   // 아이: 영웅 id → { x, y, yaw, born, swing, last }
  const turnTo = (a, b, k) => a + (((b - a + PI * 3) % (PI * 2)) - PI) * k;
  K.add('melonKid', {
    type: 'heroTory', hit: 12 / SPS, sec: 1.0, while: playing('melonKid', 12 / SPS, 1.0),
    clip(p, t, s, fx) {   // 수박을 두 손으로 머리 위에 올렸다가 앞으로 던진다(놓는 순간부터 손이 빈다)
      const up = key(t, [[0, 0], [0.26, 1, 'out'], [0.4, 1], [0.5, 0.42, 'in'], [0.75, 0.42], [1, 0, 'io']]), go = key(t, [[0.38, 0], [0.5, 1, 'in'], [0.75, 1], [1, 0]]);
      p.A.rz += up * 168; p.L.rz += up * 168; p.A.rx += up * 22; p.L.rx -= up * 22; p.B.rz += key(t, [[0, 0], [0.3, 10], [0.4, 12], [0.5, -16, 'in'], [0.75, -12], [1, 0]]); p.B.y += Math.sin(span(t, 0.36, 0.6) * PI) * 0.12; p.H.rz += up * 10 - go * 8; p.FR.rz -= go * 16; p.FL.rz += go * 14;
    },
    dress(u, look, A) { if ((A.b.melons || []).some((m) => m.id === u.id) || kidEnds.some((q) => q.id === u.id)) look.bare = true; },   // 아이가 나와 있는 동안은 손에 수박이 없다
    event(e, u, A) {
      if (e.k !== 'hero') return; const now = A.b.now / SPS;
      if (e.what === 'melon') { mark(u, 'melonKid', A); kids.set(e.id, { x: e.x, y: e.y, yaw: u ? Math.atan2(-u.fy, u.fx) : 0, born: now, swing: null, last: now, walk: 0 }); if (A.seen(e.x, e.y)) A.G.sound('pop', A.loud(e.x, e.y) * 0.7); }
      else if (e.what === 'melonSwing') { const k = kids.get(e.id); if (k) k.swing = { t0: now, w: e.t / SPS }; }
      else if (e.what === 'melonHit') { if (A.seen(e.x, e.y)) { kidHits.push({ x: e.x, y: e.y, r: e.r, t0: now, id: e.id }); A.G.sound('thump', A.loud(e.x, e.y) * 0.7); } }
      else if (e.what === 'melonEnd') { const k = kids.get(e.id); kids.delete(e.id); kidEnds.push({ id: e.id, x: k ? k.x : e.x, y: k ? k.y : e.y, yaw: k ? k.yaw : 0, t0: now }); }
    },
    frame(t, A) {
      const b = A.b, C = A.crowd, show = (id, x, y) => b.units[id].team === A.me || A.seen(x, y);
      for (const m of b.melons || []) {
        let k = kids.get(m.id); if (!k) kids.set(m.id, k = { x: m.x, y: m.y, yaw: Math.atan2(-m.fy, m.fx), born: -9, swing: null, last: t, walk: 0 });
        const dt = clamp(t - k.last, 0, 0.1), f = 1 - Math.exp(-dt * 16), far = Math.hypot(m.x - k.x, m.y - k.y); k.last = t;
        k.x += (m.x - k.x) * f; k.y += (m.y - k.y) * f; k.yaw = turnTo(k.yaw, Math.atan2(-m.fy, m.fx), 1 - Math.exp(-dt * 12)); k.walk = far > 0.03 ? t : k.walk;
        if (!show(m.id, m.x, m.y)) continue;
        const sw = k.swing && t - k.swing.t0 < k.swing.w + 0.45 ? k.swing : null, left = (m.until - b.now) / SPS;
        const o = { type: 'melonKid', team: A.hue(b.units[m.id]), x: k.x, y: 0, z: k.y, yaw: k.yaw, time: t, seed: 0.5, scale: K_SCALE, clip: 'idle', t: 0, marks: false };
        A.floor.lay(k.x, k.y, 0.95, A.hex(b.units[m.id]), 0.3, 0.01);   // 발밑의 편 색
        if (t - k.born < K_APPEAR + 0.25) { o.clip = 'appear'; o.t = t - k.born; } else if (sw) { o.clip = 'swing'; o.t = t - sw.t0; o.wind = sw.w; } else if (t - k.walk < 0.12) o.clip = 'walk';
        if (left < 1.5 && Math.sin(left * 14) > 0.3) o.scale *= 0.96;   // 곧 돌아간다: 끝나기 1.5초 전부터 몸이 움찔거린다
        C.add(o);
      }
      for (let i = kidHits.length - 1; i >= 0; i--) {   // 휩쓴 자리: 낮은 눈보라가 짧게 퍼진다
        const q = kidHits[i], k = (t - q.t0) / 0.3; if (k >= 1) { kidHits.splice(i, 1); continue; }
        const e = EASE.out(k); C.fx('zone', q.x, 0, q.y, q.r * (0.5 + 0.5 * e), '#ffffff', [0.5 * (1 - k), 0, 0.5]); ring(A, q.x, q.y, q.r * e, 9, 0.24 * (1 - k), 0.2 + k * 0.2); C.fx('wave', q.x, 0.3, q.y, [q.r * e, 14 * (1 - k) + 1, q.r * e], '#ffffff');
      }
      for (let i = kidEnds.length - 1; i >= 0; i--) {   // 끝: 아이가 줄어들고 수박이 손으로 돌아간다
        const q = kidEnds[i], d = t - q.t0, u = b.units[q.id]; if (d >= K_VANISH + 0.3) { kidEnds.splice(i, 1); continue; }
        const mine = show(q.id, q.x, q.y);
        if (d < K_VANISH) { if (mine) { C.add({ type: 'melonKid', team: A.hue(u), x: q.x, y: 0, z: q.y, yaw: q.yaw, time: t, seed: 0.5, scale: K_SCALE, clip: 'vanish', t: d, marks: false }); ring(A, q.x, q.y, 0.3 + d * 3, 8, 0.2 * (1 - d / K_VANISH), 0.3); } continue; }
        if (!u.alive || !A.shown(u)) continue;
        const k = (d - K_VANISH) / 0.3, at = A.at(u); C.fx('ball', lerp(q.x, at.x, k), 0.5 + Math.sin(k * PI) * 1.4, lerp(q.y, at.z, k), 0.24, RIND, [0, 0, k * 500]);
      }
    },
    start() { kids.clear(); kidHits.length = 0; kidEnds.length = 0; if (M.warm) M.warm(['melonKid']); },
  });

  // ═════════ 토랴몽: 언니같은 막내 ═════════
  // 늘 있는 치유 둘레(SnowHeroModels.aura)와 같은 색의 면이 세 배로 퍼진다. 범위 면은 겹친 곳을 한 번만 칠하므로 안쪽 둘레와 한 장으로 보인다
  const CARE = '#5fd9a8', cares = new Map();   // 영웅 id → 켠 때(초)
  K.add('wideCare', {
    type: 'heroTory', hit: 4 / SPS, sec: 0.9, walk: true, while: playing('wideCare', 4 / SPS, 0.9),
    clip(p, t, s, fx) {   // 두 팔을 모았다가 폴짝 뛰며 활짝 펼친다
      const open = key(t, [[0, 0], [0.12, -0.3, 'out'], [0.3, 1, 'out'], [0.65, 1], [0.9, 0, 'io']]), o = Math.max(0, open), c = Math.max(0, -open);
      p.A.rx -= o * 88 - c * 60; p.L.rx += o * 88 - c * 60; p.A.rz += o * 30 + c * 60; p.L.rz += o * 30 + c * 60; p.B.y += Math.sin(span(t, 0.12, 0.5) * PI) * 0.16; p.H.rz += o * 10; squash(p.B, 1 - c * 0.2);
    },
    event(e, u, A) { if (e.k === 'hero' && e.what === 'boon' && e.boon === 'care') { mark(u, 'wideCare', A); cares.set(e.id, A.b.now / SPS); } },
    frame(t, A) {
      const b = A.b, C = A.crowd;
      for (const [id, t0] of cares) {
        const u = b.units[id], c = u.boon && u.boon.care; if (!u.alive || !c || c.t < b.now) { cares.delete(id); continue; } if (!A.shown(u)) continue;
        const base = u.def.aura.radius, left = (c.t - b.now - A.V.alpha) / SPS, g = Math.min(EASE.out(clamp((t - t0) / 0.5, 0, 1)), clamp(left / 0.5, 0, 1)), r = base * lerp(1, c.p.wide, g), at = A.at(u);
        const fade = left < 2.5 ? 0.82 + 0.18 * Math.sin(left * 9) : 1;   // 끝나기 2.5초 전부터 면이 깜박인다
        C.fx('zone', at.x, 0, at.z, r, CARE, [0.25 * fade, 0, 0.88]);
        const n = 16; for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + t * 0.2, w = (t * 0.6 + i * 0.37) % 1, s = 0.17 * Math.sin(w * PI) * fade; C.fx('cross', at.x + Math.cos(a) * r * 0.9, 0.15 + w * 0.8, at.z + Math.sin(a) * r * 0.9, s, CARE, [0, 90, 0]); }
        const k = clamp((t - t0) / 0.6, 0, 1); if (k < 1) ring(A, at.x, at.z, r, 20, 0.2 * (1 - k), 0.25, '#eafff5');   // 퍼져 나가는 가장자리의 눈가루
      }
    },
    start() { cares.clear(); },
  });

  // 토랴몽의 손: 아이가 나와 있는 동안(dress 가 bare 를 적는다) 든 것(X)을 감춘다. 엄마 모습(heroToryMom)도 같은 몸짓을 쓰게 한다
  for (const id of ['heroTory', 'heroToryMom']) {
    const u = M.UNITS[id]; if (!u) continue; const al = u.always;
    u.always = (p, time, s, fx) => { if (al) al(p, time, s, fx); if (s.bare) size(p.X, 0.001); };
    if (!u.kits) u.kits = M.UNITS.heroTory.kits;
  }
  // 전투가 바뀌면 지난 기록을 비운다
  const first = K.KIT.descend, was = first.start; first.start = () => { fired.clear(); jumps.clear(); flights.clear(); if (was) was(); };
})();
