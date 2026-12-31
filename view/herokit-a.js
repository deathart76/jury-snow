// 영웅 새 스킬의 몸짓과 효과(a 묶음). battle-herokit.js 의 HeroKit.add 로 끼운다
// 눈싸움 영웅: 왕눈덩이 giantBall, 앞장서 돌격 leadCharge / 우주리: 용기의 물약 bravePotion, 안티프리즈 antifreeze / 삭비: 시그댄스 sigDance, 이끼야 cloverField
// 그림과 소리만 있고 판정은 없다. 엔진 값은 읽기만 한다. 효과 색은 편의 색(빨강·파랑·보라·주황·하늘)을 피한다.
(() => {
  'use strict';
  const M = window.SnowModels, K = window.HeroKit; if (!M || !K || !M.kit) return;
  const { key, span, squash, size, hash, burst, EASE } = M.kit, PI = Math.PI, RAD = PI / 180, SPS = 30;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  const CREAM = '#fbf0dc', SNOW = '#ffffff';
  // 받고 있는 덤의 남은 스텝. 없으면 -1
  const left = (u, k, now) => (u.boon && u.boon[k] && u.boon[k].t >= now ? u.boon[k].t - now : -1);
  const isHero = (u) => !!(u.hero || (u.def && u.def.hero));
  // 머리 꼭대기의 높이(전장 좌표). 영웅은 1.5배로 그려진다
  const topOf = (u) => ((M.UNITS[u.type] && M.UNITS[u.type].top) || 1.25) * (isHero(u) ? 1.5 : 1);
  // 끝나기 앞서 깜빡인다: 남은 스텝이 warn 아래면 빠르게 옅어졌다 짙어진다
  const fade = (rest, now, warn = 45) => clamp(rest / 8, 0, 1) * (rest < warn ? 0.55 + 0.45 * Math.sin(now * 22) : 1);
  // 음표: 동그란 머리, 대, 옆으로 뻗은 꼬리. 꼬리는 +x 로 뻗는다
  const note = (fx, x, y, z, s, hex, tilt = 0) => { if (s < 0.32) return; fx('ball', x, y, z, [0.1 * s, 0.078 * s, 0.1 * s], hex, [0, 0, tilt]); fx('block', x + 0.075 * s, y + 0.15 * s, z, [0.03 * s, 0.3 * s, 0.03 * s], hex); fx('block', x + 0.14 * s, y + 0.27 * s, z, [0.13 * s, 0.06 * s, 0.03 * s], hex, [0, 0, -24]); };
  // 관절에서 손끝까지의 소매 하나와 벙어리장갑(모형의 팔을 감추고 따로 그릴 때)
  const sleeve = (fx, a, b, hex, mitt) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); if (l < 0.02) return;
    const rot = [0, Math.atan2(-d[2], d[0]) / RAD, Math.atan2(d[1], Math.hypot(d[0], d[2])) / RAD];
    fx('ball', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, [l * 0.58, 0.095, 0.095], hex, rot); fx('ball', b[0], b[1], b[2], 0.105, mitt, rot);
  };
  const teamHex = (s) => M.TEAMS[s.team || 0].color;
  // 놓은 뒤의 몸짓은 놓은 사건(lob, hero 등)이 온 때부터 직접 잰다. 틀은 선딜이 시작된 때부터 재므로 그대로 두면 놓은 뒤가 선딜 길이만큼 앞질러 간다
  const fired = (hit, sec, walk) => {
    const at = new Map();
    return { at, mark(u, A) { if (u) at.set(u.id, A.sec()); }, clear() { at.clear(); },
      while(u, A) { const t0 = at.get(u.id); if (t0 === undefined) return -1; const t = hit + Math.max(0, A.sec() - t0); if (t >= sec || u.stun > 8 || (!walk && t > hit + 0.25 && Math.hypot(u.vx, u.vy) > 0.35)) { at.delete(u.id); return -1; } return t; } };
  };

  // ═════════ 눈싸움 영웅: 왕눈덩이 ═════════
  // 깃발과 막대를 내려놓은 듯 두 팔을 감추고, 머리 위로 두 손으로 받친 큰 눈덩이를 따로 그린다. 놓는 순간 앞으로 내던진다
  const G_HIT = 14 / SPS, G_R = 0.56, BALL_R = 0.85, G_F = fired(G_HIT, 1.15); let booms = [];
  K.add('giantBall', {
    type: 'hatHero', hit: G_HIT, sec: 1.15, while: G_F.while,
    clip(p, t, s, fx) {
      const h = G_HIT, up = key(t, [[0, 0], [h * 0.62, 1, 'out'], [h, 1]]), f = EASE.out(span(t, h, h + 0.13)), rest = span(t, 0.82, 1.08), held = t < h;
      const strain = held ? Math.sin(t * 38) * up : 0, hide = Math.max(0.001, 1 - span(t, 0, 0.05) + span(t, 1.08, 1.15));
      size(p.A, hide); size(p.L, hide);
      // 몸: 무게에 눌려 뒤로 젖혔다가 온몸으로 내던진다
      const lean = up * 11 * (1 - f) - f * 30 * (1 - rest), by = Math.max(0, Math.sin(span(t, h, h + 0.3) * PI)) * 0.14 - up * (1 - f) * 0.03;
      p.B.rz += lean; p.B.y += by; p.B.x += f * 0.13 * (1 - rest); p.B.z += strain * 0.012; squash(p.B, key(t, [[0, 1], [h * 0.5, 0.9, 'out'], [h, 0.95], [h + 0.1, 1.07, 'out'], [0.9, 1]]));
      p.H.rz += up * 16 * (1 - f) + f * 10 * (1 - rest); p.FR.rz += up * 10 * (1 - f) - f * 26 * (1 - rest); p.FL.rz -= up * 12 * (1 - f) - f * 20 * (1 - rest); p.E.sy *= held && up > 0.9 ? 0.55 : 1;
      if (hide < 0.5) {
        const c = Math.cos(lean * RAD), q = Math.sin(lean * RAD), sx = -0.62 * q + p.B.x, sy = 0.62 * c + by;
        for (const z of [-1, 1]) {
          const low = [0.34, 0.42, z * 0.3], high = [-0.02 - up * 0.05, 1.56 + by + strain * 0.012, z * 0.31], fore = [0.66, 0.92, z * 0.27], down = [0.19, 0.36, z * 0.36];
          const hand = t < h ? mix(low, high, up) : mix(mix(high, fore, f), down, rest);
          sleeve(fx, [sx, sy, z * 0.23], hand, CREAM, teamHex(s));
        }
        if (held) { const r = lerp(0.16, G_R, EASE.out(span(t, 0, h * 0.62))), c0 = mix([0.36, 0.5, 0], [-0.02 - up * 0.05, 1.56 + by + G_R * 0.86 + strain * 0.012, 0], up); fx('ball', c0[0], c0[1], c0[2], r, SNOW); fx('puff', c0[0] + r * 0.5, c0[1] + r * 0.62, c0[2] + r * 0.3, r * 0.22, '#dcebff'); fx('puff', c0[0] - r * 0.2, c0[1] + r * 0.55, c0[2] - r * 0.6, r * 0.16, '#dcebff'); }
      }
      if (held && up > 0.3) for (let i = 0; i < 3; i++) { const k = (t * 3 + i / 3) % 1; fx('puff', -0.1 + (i - 1) * 0.3, 2.2 - k * 1.3, (i % 2 ? 1 : -1) * 0.62, 0.05 * (1 - k)); } // 든 눈덩이에서 눈가루가 떨어진다
      burst(fx, t, h, h + 0.32, 0.45, 0.12, 0, 9, 0.6, 0.13);
    },
    start() { booms = []; G_F.clear(); },
    event(e, u, A) { if (e.k === 'lob' && u && A.b.shells.some((q) => q.src === u.id && q.kind === 'giantBall' && q.dur - q.t <= 2)) G_F.mark(u, A); if (e.k === 'boom' && e.kind === 'giantBall' && A.seen(e.x, e.y)) booms.push({ x: e.x, y: e.y, r: e.r || 2.6, t0: A.sec() }); },
    frame(t, A) {
      const b = A.b, now = A.sec(), fx = A.crowd.fx;
      // 날아가는 왕눈덩이: 화면 본체가 그리는 작은 눈덩이의 길 위에 큰 눈덩이를 덧그린다
      for (const s of b.shells) {
        if (s.kind !== 'giantBall') continue;
        const own = s.team === A.me, k = clamp((s.dur - s.t + A.V.alpha) / s.dur, 0, 1), x = lerp(s.sx, s.x, k), y = lerp(s.sy, s.y, k);
        if (!(own || s.open || A.seen(s.x, s.y)) || (!own && k < 0.7 && !A.seen(x, y))) continue;
        const d = Math.hypot(s.x - s.sx, s.y - s.sy) || 1, arc = (q) => 1.1 * (1 - q) + Math.sin(q * PI) * (2 + d * 0.22) + 0.5 * (1 - q) * (1 - q), h = arc(k), dx = (s.x - s.sx) / d, dy = (s.y - s.sy) / d;
        fx('ball', x, h, y, BALL_R, SNOW);
        for (let i = 0; i < 3; i++) { const a = now * 9 + i * 2.1; fx('puff', x + Math.cos(a) * dx * BALL_R * 0.84, h + Math.sin(a) * BALL_R * 0.84, y + Math.cos(a) * dy * BALL_R * 0.84 + (i - 1) * 0.3, 0.19, '#d6e6fb'); } // 구르는 얼룩
        A.floor.lay(x, y, 0.5 + 0.5 * k, '#2c4176', 0.3 + 0.2 * k, 0.016);
        for (let i = 1; i < 6; i++) { const q = k - i * 0.045; if (q <= 0 || (!own && !A.seen(lerp(s.sx, s.x, q), lerp(s.sy, s.y, q)))) break; fx('puff', lerp(s.sx, s.x, q), arc(q), lerp(s.sy, s.y, q), 0.5 * (1 - i * 0.16)); }
      }
      // 떨어진 자리: 큰 덩이가 깨져 눈덩이 조각이 통통 튀며 흩어진다
      booms = booms.filter((q) => now - q.t0 < 0.75);
      for (const q of booms) {
        const k = (now - q.t0) / 0.75, e = EASE.out(k);
        A.floor.lay(q.x, q.y, q.r * (0.4 + 0.6 * e), '#bcd8ff', 0.42 * (1 - k), 0.0085);
        for (let i = 0; i < 8; i++) { const c = i / 8 * PI * 2 + 0.3, far = q.r * (0.25 + 0.75 * e) * (0.7 + hash(i) * 0.4), r = (0.36 - 0.26 * k) * (0.7 + hash(i + 4) * 0.5); fx('ball', q.x + Math.cos(c) * far, r + Math.abs(Math.sin(k * PI * 2.2)) * 0.9 * (1 - k), q.y + Math.sin(c) * far, r, SNOW); }
      }
    }
  });

  // ═════════ 눈싸움 영웅: 앞장서 돌격 ═════════
  // 부대 색 둥근 방패를 앞에 세우고 막대를 창처럼 겨눈 채 내달린다. 빨라진 아군에게는 뒤로 흐르는 바람 줄과 발 앞의 화살 꼴이 붙는다
  const C_HIT = 8 / SPS, C_RUN = 0.67, C_F = fired(C_HIT, C_HIT + 0.95, true);
  K.add('leadCharge', {
    type: 'hatHero', hit: C_HIT, sec: C_HIT + 0.95, walk: true, while: C_F.while, start() { C_F.clear(); },
    clip(p, t, s, fx) {
      const h = C_HIT, on = key(t, [[0, 0], [h * 0.75, 1, 'back'], [h + C_RUN + 0.1, 1], [h + 0.95, 0]]), run = t >= h && t < h + C_RUN;
      squash(p.B, key(t, [[0, 1], [h * 0.6, 0.84, 'out'], [h, 1.05], [h + 0.15, 1]]));
      p.B.x += key(t, [[0, 0], [h * 0.6, -0.12, 'out'], [h, 0.1], [h + C_RUN, 0.08], [h + 0.95, 0]]); p.B.rz -= on * 12; p.H.rz += on * 8;
      p.L.rz += on * 58; p.L.x += on * 0.06; p.A.rz += on * 22; p.X.ry += on * Math.sin(t * 46) * 22; // 막대는 창처럼 앞으로, 깃발은 뒤로 젖혀져 펄럭인다
      // 방패: 부대 색 둥근 판에 크림색 속판과 금빛 별
      if (on > 0.05) {
        const x = 0.6 + p.B.x, y = 0.62 + (run ? Math.abs(Math.sin(t * 20)) * 0.04 : 0), r = 0.5 * on, rot = [0, 0, 26], nx = Math.cos(26 * RAD), ny = Math.sin(26 * RAD); // 위가 뒤로 젖혀져, 내려다보는 눈에 앞면이 보인다
        fx('ball', x, y, 0, [0.13 * on, r, r], teamHex(s), rot); fx('ball', x + nx * 0.07, y + ny * 0.07, 0, [0.1 * on, r * 0.74, r * 0.74], CREAM, rot); fx('star', x + nx * 0.17, y + ny * 0.17, 0, [0.1, r * 0.44, r * 0.44], '#ffd34d', rot);
      }
      if (run) {
        for (let i = 0; i < 5; i++) { const q = (t * 5 + i / 5) % 1, z = (i - 2) * 0.24; fx('rope', -0.45 - q * 0.9, 0.3 + (i % 3) * 0.32, z, [0.7 * (1 - q), 0.04, 0.04], SNOW); } // 뒤로 흐르는 바람
        for (let i = 0; i < 6; i++) { const q = (t * 6 + i / 6) % 1, z = (i % 2 ? 1 : -1) * (0.3 + q * 0.75); fx('puff', 0.75 - q * 0.75, 0.1 + Math.sin(q * PI) * 0.3, z, 0.17 * (1 - q)); } // 방패가 가르는 눈
      }
      burst(fx, t, h - 0.02, h + 0.3, -0.25, 0.08, 0, 8, 0.6, 0.14);
    },
    event(e, u, A) {
      if (e.k !== 'hero' || !u) return;
      if (e.what === 'charge') { C_F.mark(u, A); if (A.shown(u)) A.G.sound('whirl', A.loud(e.x, e.y) * 0.5); }
      if (e.what === 'bash' && A.seen(e.x, e.y)) { A.V.puff(e.x, e.y, 0.5, 7, 0.7, 0.15); A.G.sound('clang', A.loud(e.x, e.y) * 0.5); }
    },
    frame(t, A) {
      const b = A.b, now = A.sec(), fx = A.crowd.fx;
      for (const v of b.live) {
        const rest = left(v, 'lead', b.now); if (rest < 0 || !A.shown(v)) continue;
        const q = A.at(v), a = fade(rest, now, 20), sv = A.V.units.get(v.id), yaw = sv && sv.yaw !== undefined ? sv.yaw : Math.atan2(-v.fy, v.fx), dx = Math.cos(yaw), dz = -Math.sin(yaw), deg = yaw / RAD;
        for (let i = 0; i < 3; i++) { const k = (now * 3 + i / 3 + v.id * 0.37) % 1, side = (i - 1) * 0.26; fx('rope', q.x - dx * (0.4 + k * 0.8) - dz * side, 0.3 + i * 0.26, q.z - dz * (0.4 + k * 0.8) + dx * side, [0.6 * (1 - k) * a, 0.05, 0.05], SNOW, [0, deg, 0]); }
        for (let i = 0; i < 2; i++) { const k = (now * 2.2 + i / 2 + v.id * 0.37) % 1, far = v.r + 0.3 + k * 0.6, g = a * Math.min(1, Math.sin(k * PI) * 1.8); fx('bent', q.x + dx * far, 0.06, q.z + dz * far, [0.05, 0.2 * g, 0.24 * g], SNOW, [0, deg, 90]); } // 발 앞에 흐르는 화살 꼴
      }
    }
  });

  // ═════════ 우주리: 용기의 물약 ═════════
  // 파랗고 투명한 둥근 병을 꺼내 마개를 따고, 고개를 젖혀 꿀꺽꿀꺽 마신다(속의 파란 물이 줄어든다). 켜진 동안에는 파란 방울이 몸 둘레로 보글보글 오른다
  const P_HIT = 9 / SPS, GLASS = '#a8d8ff', DRINK = '#4fa8ff', P_F = fired(P_HIT, 1.4); let potions = new Map();
  K.add('bravePotion', {
    type: 'heroUju', hit: P_HIT, sec: 1.4, while: P_F.while,
    clip(p, t, s, fx) {
      const h = P_HIT, raise = key(t, [[0, 0], [0.14, 0.62, 'out'], [h, 1, 'in'], [0.98, 1], [1.12, 0]]), tip = key(t, [[0.16, 0], [h, 1, 'in'], [0.95, 1], [1.05, 0]]), gulp = t > h && t < 0.95 ? Math.sin((t - h) * 21) : 0, joy = Math.max(0, Math.sin(span(t, 1.02, 1.36) * PI));
      p.L.rx += tip * 34; p.L.rz += tip * 22 + joy * 120; p.A.rz += joy * 120;
      p.H.rz += tip * 15 + gulp * 2; p.B.rz += tip * 5; p.T.rz += tip * 10 - joy * 14; p.H.y += gulp * 0.008; p.E.sy *= tip > 0.6 ? 0.3 : 1; p.B.y += joy * 0.2; squash(p.B, 1 + joy * 0.05 - (t > 0.98 && t < 1.04 ? 0.08 : 0));
      // 병: 반투명한 둥근 몸, 속의 파란 물, 짧은 목, 나무 마개. 병을 쥔 오른팔은 모형의 팔을 감추고 따로 그린다
      const show = span(t, 0, 0.07) * (1 - span(t, 1.0, 1.1)); size(p.A, Math.max(0.001, 1 - show)); if (show > 0.02) {
        const r = 0.2 * show, P = mix([0.5, 0.74, 0.18], [0.43, 1.04 + gulp * 0.008, 0.07], EASE.io(span(t, 0.1, h))), ang = lerp(0, 118, tip), ax = -Math.sin(ang * RAD), ay = Math.cos(ang * RAD), level = 1 - span(t, h, 0.93);
        if (level > 0.03) { const l = Math.sqrt(level); fx('ball', P[0] - ax * r * 0.1 * level + (tip > 0.5 ? -0.02 : 0), P[1] - r * 0.3 * (1 - l) * (1 - tip) - ay * r * 0.05, P[2], [r * 0.74 * l, r * 0.72 * l, r * 0.74 * l], DRINK); }
        fx('smoke', P[0], P[1], P[2], [r, r * 1.05, r], GLASS, [0, 0, ang]);
        if (show > 0.5) sleeve(fx, [p.B.x, 0.62, 0.23], [P[0] - 0.02, P[1] - r * 0.75, P[2] + r * 0.55], '#fffaf1', teamHex(s));
        fx('rope', P[0] + ax * r * 1.3, P[1] + ay * r * 1.3, P[2], [r * 1.05, r * 0.5, r * 0.5], '#d4ecff', [0, 0, ang + 90]);
        if (t < 0.17) fx('block', P[0] + ax * r * 1.95, P[1] + ay * r * 1.95, P[2], r * 0.42, '#a8693c', [0, 0, ang]);
        else if (t < 0.6) { const k = span(t, 0.17, 0.6); fx('block', P[0] - k * 0.5, P[1] + r * 1.55 + Math.sin(k * PI) * 0.5 - k * 0.5, P[2] + k * 0.6, r * 0.42 * (1 - k * 0.5), '#a8693c', [k * 500, 0, k * 300]); } // 뽕 하고 튀는 마개
        if (t > h && level > 0.03) for (let i = 0; i < 2; i++) { const k = ((t - h) * 3 + i / 2) % 1; fx('smoke', P[0] + 0.05 + (i ? 0.05 : -0.04), P[1] + r * (0.2 + k * 0.5), P[2], r * 0.2 * (1 - k), SNOW); } // 병 속의 공기 방울
      }
      if (t > 1.0) for (let i = 0; i < 6; i++) { const k = span(t, 1.0, 1.38), c = i / 6 * PI * 2; fx('smoke', Math.cos(c) * (0.3 + k * 0.6), 0.75 + k * 0.7 + (i % 2) * 0.2, Math.sin(c) * (0.3 + k * 0.6), 0.13 * Math.sin(k * PI), GLASS); } // 다 마셨다: 방울이 퐁퐁 번진다
    },
    start() { potions = new Map(); P_F.clear(); },
    event(e, u, A) { if (e.k !== 'hero' || e.what !== 'boon' || e.boon !== 'potion' || !u) return; P_F.mark(u, A); if (A.shown(u)) A.G.sound('pop', A.loud(u.x, u.y) * 0.6); },
    frame(t, A) {
      const b = A.b, now = A.sec(), fx = A.crowd.fx;
      for (const v of b.live) {
        const rest = left(v, 'potion', b.now); if (rest < 0) continue; const q = A.at(v); potions.set(v.id, { x: q.x, z: q.z, at: now, shown: A.shown(v) }); if (!A.shown(v)) continue;
        const a = fade(rest, now), top = topOf(v);
        A.floor.lay(q.x, q.z, v.r * 1.9 + 0.3, '#8fcbff', 0.36 * a, 0.0095);
        for (let i = 0; i < 9; i++) { const k = (now * 0.75 + i / 9 + hash(i) * 0.3) % 1, c = i * 2.4 + now * 0.5, far = v.r + 0.36 + 0.12 * Math.sin(now * 3 + i), r = (0.12 + 0.08 * hash(i + 3)) * Math.min(1, Math.sin(k * PI) * 1.6) * a, x = q.x + Math.cos(c) * far, y = 0.2 + k * (top + 0.25), z = q.z + Math.sin(c) * far; fx('smoke', x, y, z, r, i % 3 ? DRINK : GLASS); fx('puff', x - r * 0.35, y + r * 0.4, z + r * 0.5, r * 0.22, SNOW); } // 방울마다 작은 흰 반짝임
      }
      // 다 됐다: 남은 방울이 터지며 흩어진다
      for (const [id, q] of potions) { if (now - q.at < 0.05) continue; const k = (now - q.at) / 0.45; if (k >= 1 || !q.shown) { potions.delete(id); continue; } for (let i = 0; i < 7; i++) { const c = i / 7 * PI * 2; fx('smoke', q.x + Math.cos(c) * (0.6 + k * 0.7), 0.9 + Math.sin(c * 2) * 0.4 + k * 0.3, q.z + Math.sin(c) * (0.6 + k * 0.7), 0.14 * (1 - k), GLASS); } }
    }
  });

  // ═════════ 우주리: 안티프리즈 ═════════
  // 오들오들 웅크렸다가 두 팔을 활짝 펴며 추위를 털어 낸다. 켜진 동안에는 발밑에 포근한 연분홍빛이 깔리고, 내려오던 눈송이가 몸에 닿기 전에 녹아 김이 된다
  const F_HIT = 4 / SPS, COZY = '#ffbfc4', FLAKE = '#bfe6ff', F_F = fired(F_HIT, 0.95); let warms = new Map();
  K.add('antifreeze', {
    type: 'heroUju', hit: F_HIT, sec: 0.95, while: F_F.while,
    clip(p, t, s, fx) {
      const h = F_HIT, hug = key(t, [[0, 0], [h * 0.7, 1, 'out'], [h, 1], [h + 0.1, 0, 'out']]), open = key(t, [[h, 0], [h + 0.14, 1, 'back'], [0.7, 1], [0.95, 0]]), hop = Math.max(0, Math.sin(span(t, h, h + 0.38) * PI));
      squash(p.B, 1 - hug * 0.14 + hop * 0.06); p.B.z += hug * Math.sin(t * 95) * 0.018; p.B.y += hop * 0.24; p.H.rz += open * 12 - hug * 8; p.T.rz += hug * 22 - open * 12;
      p.A.rz += hug * 70 + open * 118; p.L.rz += hug * 70 + open * 118; p.A.rx += hug * 34 - open * 38; p.L.rx -= hug * 34 - open * 38; p.FR.rx -= open * 14; p.FL.rx += open * 14; p.E.sy *= hug > 0.5 || open > 0.8 ? 0.3 : 1;
      const k = span(t, h, h + 0.5); if (k > 0 && k < 1) {
        fx('wave', 0, 0.12, 0, [0.4 + k * 1.2, 1, 0.4 + k * 1.2], COZY);
        for (let i = 0; i < 8; i++) { const c = i / 8 * PI * 2 + 0.2, far = 0.45 + EASE.out(k) * 1.1; fx('flake', Math.cos(c) * far, 0.75 + Math.sin(k * PI) * 0.4 + (i % 2) * 0.25, Math.sin(c) * far, 0.13 * (1 - k), FLAKE, [0, -c / RAD + 90, k * 260]); } // 붙어 있던 눈송이가 튕겨 나간다
      }
    },
    start() { warms = new Map(); F_F.clear(); },
    event(e, u, A) { if (e.k !== 'hero' || e.what !== 'boon' || e.boon !== 'anti' || !u) return; F_F.mark(u, A); if (A.shown(u)) A.G.sound('gift', A.loud(u.x, u.y) * 0.35); },
    frame(t, A) {
      const b = A.b, now = A.sec(), fx = A.crowd.fx;
      for (const v of b.live) {
        const rest = left(v, 'anti', b.now); if (rest < 0) continue; const q = A.at(v); warms.set(v.id, { x: q.x, z: q.z, at: now, shown: A.shown(v) }); if (!A.shown(v)) continue;
        const a = fade(rest, now), top = topOf(v), R = v.r + 0.62;
        A.floor.lay(q.x, q.z, R + 0.12, COZY, 0.46 * a, 0.0092);
        fx('wave', q.x, 0.16 + Math.sin(now * 2.6) * 0.05, q.z, [R * a, 1, R * a], COZY); // 몸을 두른 가는 연분홍빛 고리
        for (let i = 0; i < 5; i++) { // 눈송이는 닿기 전에 작아지고, 그 자리에서 흰 김이 한 가닥 오른다
          const k = (now * 0.62 + i / 5) % 1, c = i * 2.51 + Math.floor(now * 0.62 + i / 5) * 1.7, hit = 0.62, kk = Math.min(1, k / hit), far = lerp(R + 1.1, R, kk), y = lerp(top + 1.3, top * 0.72 - (i % 2) * 0.35, kk), x = q.x + Math.cos(c) * far, z = q.z + Math.sin(c) * far;
          if (k < hit) fx('flake', x, y, z, 0.15 * a * Math.min(1, (1 - kk) * 2.4 + 0.2), FLAKE, [0, -c / RAD + 90, now * 120 + i * 40]);
          else { const m = (k - hit) / (1 - hit); fx('smoke', x, y + m * 0.45, z, [0.07 * a * (1 - m), 0.13 * a * (1 - m), 0.07 * a * (1 - m)], SNOW); }
        }
      }
      for (const [id, q] of warms) { if (now - q.at < 0.05) continue; const k = (now - q.at) / 0.45; if (k >= 1 || !q.shown) { warms.delete(id); continue; } fx('wave', q.x, 0.14, q.z, [1 + k * 0.9, 1, 1 + k * 0.9], COZY); for (let i = 0; i < 5; i++) { const c = i / 5 * PI * 2; fx('flake', q.x + Math.cos(c) * (1.3 - k * 0.6), 1.9 - k * 1.2, q.z + Math.sin(c) * (1.3 - k * 0.6), 0.14 * (1 - k * 0.5), FLAKE, [0, -c / RAD + 90, k * 200]); } } // 다 됐다: 고리가 풀리고 눈송이가 다시 내려앉는다
    }
  });

  // ═════════ 삭비: 시그댄스 ═════════
  // 박자에 맞춰 네 가지 춤을 0.75초씩(두 박자) 잇는다: 좌우로 흔들기 → 빙글 돌기 → 한 팔씩 콕콕 찌르기 → 깡충 만세. 음표가 오르고, 후끈한 아군은 발밑의 분홍빛과 머리 위에서 까딱이는 음표·분홍 김으로 보인다
  const D_HIT = 6 / SPS, PART = 0.75, BEAT = PART / 2, HOT = '#ff5fa2', HOTSOFT = '#ffb3d1', TUNE = [HOT, '#ffd34d', '#58d68d'];
  const danceT = (u, A) => (u.heroOn === 'sigDance' && u.heroP ? (A.b.now + A.V.alpha - (u.heroT - u.heroP.dur)) / SPS : -1);
  K.add('sigDance', {
    type: 'heroSakbi', hit: D_HIT, sec: D_HIT + 0.1,
    while(u, A) { const d = danceT(u, A); return d < 0 ? -1 : D_HIT + Math.max(0, d); },
    clip(p, t, s, fx) {
      const d = t - D_HIT;
      if (d < 0) { const k = Math.sin(clamp(t / D_HIT, 0, 1) * PI * 0.5); squash(p.B, 1 - k * 0.2); p.A.rz += k * 40; p.L.rz += k * 40; p.A.rx += k * 20; p.L.rx -= k * 20; return; } // 숨을 모아 웅크린다
      const bt = d / BEAT, ph = bt % 1, sw = Math.sin(bt * PI), up = Math.abs(sw), odd = Math.floor(bt) % 2 ? -1 : 1, part = (d / PART) % 4, w = (i) => { const x = part - i, y = x < -2 ? x + 4 : x; return clamp(y / 0.14, 0, 1) * clamp((1 - y) / 0.14, 0, 1); };
      const w0 = w(0), w1 = w(1), w2 = w(2), w3 = w(3), local = part % 1;
      // 팔이 짧아 머리에 가리므로 춤추는 동안만 조금 길게 그린다. 고개는 박자마다 좌우로 까딱인다
      size(p.A, 1.4); size(p.L, 1.4); p.H.rx -= sw * 10; p.T.rx -= sw * 6;
      // 0) 좌우로 흔들기: 두 팔을 옆으로 벌려 들고 몸이 박자마다 좌우로 크게 넘어간다
      p.B.y += w0 * up * 0.1; p.B.rx += w0 * sw * 22; p.B.z += w0 * sw * 0.2; p.A.rz += w0 * (96 + sw * 30); p.L.rz += w0 * (96 - sw * 30); p.A.rx -= w0 * (52 - sw * 20); p.L.rx += w0 * (52 + sw * 20); p.FR.rx -= w0 * Math.max(0, sw) * 26; p.FL.rx += w0 * Math.max(0, -sw) * 26; squash(p.B, 1 - w0 * (1 - up) * 0.07);
      // 1) 빙글 돌기: 팔을 옆으로 쭉 펴고 빙글 한 바퀴. 돌 때 살짝 떠오른다
      const s1 = span(local, 0.02, 0.98), turn = EASE.io(s1) * 360; p.B.ry += w1 * turn; p.B.y += w1 * Math.sin(s1 * PI) * 0.24; p.A.rx -= w1 * 74; p.L.rx += w1 * 74; p.A.rz += w1 * 30; p.L.rz += w1 * 30; p.B.rz -= w1 * 6; p.W.rz -= w1 * 20;
      // 2) 콕콕 찌르기: 박자마다 몸을 틀며 한 팔은 하늘을 찌르고 다른 손은 허리에. 엉덩이를 씰룩인다
      const jab = EASE.out(span(ph, 0, 0.3)), hi = odd > 0 ? p.A : p.L, lo = odd > 0 ? p.L : p.A; hi.rz += w2 * (40 + jab * 100); hi.rx -= w2 * odd * (20 + jab * 30); size(hi, 1 + w2 * jab * 0.1); lo.rz += w2 * 20; lo.rx += w2 * odd * 44; p.B.rx += w2 * odd * (4 + jab * 12); p.B.z += w2 * odd * jab * 0.1; p.B.ry -= w2 * odd * jab * 34; p.B.y += w2 * Math.sin(jab * PI) * 0.08; squash(p.B, 1 - w2 * (1 - jab) * 0.1); (odd > 0 ? p.FL : p.FR).rx += w2 * odd * jab * 28;
      // 3) 깡충 만세: 두 팔을 번쩍 벌려 들고 높이 뛰며 다리를 벌린다. 뛸 때마다 좌우로 몸을 틀고, 뛰어오른 동안 눈웃음
      p.B.y += w3 * up * 0.36; p.A.rz += w3 * (118 + Math.sin(d * 30) * 10); p.L.rz += w3 * (118 - Math.sin(d * 30) * 10); p.A.rx -= w3 * 44; p.L.rx += w3 * 44; p.FR.rx -= w3 * up * 30; p.FL.rx += w3 * up * 30; p.B.ry += w3 * odd * EASE.io(span(ph, 0.1, 0.9)) * 40 - w3 * odd * 20; p.H.rz += w3 * 10; squash(p.B, 1 + w3 * (up * 0.1 - (ph < 0.14 || ph > 0.88 ? 0.14 : 0))); if (w3 > 0.5 && up > 0.6) p.E.sy *= 0.3;
      // 음표가 둘레로 오르고, 박자마다 발밑에서 눈가루가 톡 튄다
      for (let i = 0; i < 4; i++) { const k = (d * 0.8 + i / 4) % 1, n = Math.floor(d * 0.8 + i / 4), c = i * 1.9 + n * 2.3, far = 0.62 + k * 0.25; note(fx, Math.cos(c) * far, 0.9 + k * 1.0, Math.sin(c) * far, 1.05 * Math.sin(k * PI) + 0.25, TUNE[(i + n) % 3], Math.sin(d * 6 + i) * 14); }
      if (ph < 0.3) for (const z of [-1, 1]) fx('puff', -0.05, 0.05 + ph * 0.3, z * (0.26 + ph * 0.5), 0.11 * (1 - ph / 0.3));
      if (w3 > 0.5) for (let i = 0; i < 4; i++) { const c = i * PI / 2 + d * 2; fx('star', Math.cos(c) * 0.75, 1.5 + up * 0.25, Math.sin(c) * 0.75, 0.09 * up, '#ffd34d', [0, -c / RAD, d * 200]); }
    },
    event(e, u, A) {
      if (e.k !== 'hero' || e.skill !== 'sigDance' || !u || !A.shown(u)) return; const q = A.at(u);
      if (e.what === 'on') A.G.sound('gift', A.loud(u.x, u.y) * 0.6);
      if (e.what === 'off') { A.V.puff(q.x, q.z, 1.0, 8, 0.9, 0.13, HOTSOFT, 0.5); A.G.sound('pop', A.loud(u.x, u.y) * 0.4); } // 춤이 끝났다
    },
    frame(t, A) {
      const b = A.b, now = A.sec(), fx = A.crowd.fx, beat = now / BEAT, bob = Math.abs(Math.sin(beat * PI));
      for (const u of b.live) {
        const d = danceT(u, A); if (d < 0 || !A.shown(u)) continue;
        const q = A.at(u), R = u.heroP.radius || 6.5, ph = (d / BEAT) % 1, a = fade(u.heroT - b.now, now);
        A.floor.lay(q.x, q.z, R, HOTSOFT, 0.1 * a, 0.0082); A.floor.lay(q.x, q.z, R * (0.2 + 0.8 * EASE.out(ph)), HOTSOFT, 0.2 * (1 - ph) * a, 0.0084); // 닿는 데까지 박자마다 번지는 옅은 분홍
      }
      for (const v of b.live) {
        const rest = left(v, 'dance', b.now); if (rest < 0 || !A.shown(v)) continue;
        const q = A.at(v), top = topOf(v), s = isHero(v) ? 1.3 : 1, side = (v.id % 2 ? 1 : -1);
        A.floor.lay(q.x, q.z, v.r + 0.34, HOT, 0.42 * fade(rest, now), 0.0115);
        note(fx, q.x - 0.06, top + 0.3 + bob * 0.16, q.z, 1.25 * s, HOT, Math.sin(beat * PI) * 16 * side);
        for (let i = 0; i < 2; i++) { const k = (now * 1.3 + i / 2 + hash(v.id)) % 1; fx('smoke', q.x + (i ? 0.3 : -0.3) * s, top * 0.78 + k * 0.5, q.z + 0.1, [0.07 * s, 0.12 * s, 0.07 * s].map((x) => x * Math.sin(k * PI)), HOTSOFT); } // 후끈: 분홍 김
      }
    }
  });

  // ═════════ 삭비: 이끼야 ═════════
  // 두 손으로 땅을 짚었다가 활짝 일어서면, 선 자리에서 바깥으로 네잎클로버가 옹기종기 돋는다. 잎은 땅에 붙어 낮고, 밭 빛은 옅다
  const LEAF = '#86d96e', LEAF2 = '#aae78d', STEM = '#3fa53a', FIELD = '#8fe070';
  const HEART = (R) => Array.from({ length: 16 }, (_, i) => { const a = i / 16 * PI * 2; return [R * Math.pow(Math.sin(a), 3), R * (0.8125 * Math.cos(a) - 0.3125 * Math.cos(2 * a) - 0.125 * Math.cos(3 * a) - 0.0625 * Math.cos(4 * a)) + R * 1.08]; });
  M.define('kitClover', {
    prop: true, flat: true, r: 0.3, top: 0.2, rig: { B: [0, 0, 0] },
    build(k) { // 네잎클로버 세 포기: 큰 것 하나에 작은 것 둘. 하트 꼴 잎 넷이 땅에 납작하게 붙는다
      k.on('B');
      for (const [x, z, R, turn, hex] of [[0, 0, 0.15, 20, LEAF], [0.38, 0.2, 0.1, 55, LEAF2], [-0.2, -0.4, 0.11, 0, LEAF2]]) {
        for (let i = 0; i < 4; i++) k.add(k.plate(HEART(R), 0.03).rotateZ(-PI / 2).rotateY(i * PI / 2 + PI / 4 + turn * RAD), hex + '!', [x, 0.03, z]);
        k.add(k.ball(R * 0.3, [1, 0.5, 1], 6), STEM + '!', [x, 0.045, z]);
      }
    },
    pose() {}
  });
  const C2_HIT = 9 / SPS, PATCH = 44, L_F = fired(C2_HIT, 1.15); let fields = new Map();
  K.add('cloverField', {
    type: 'heroSakbi', hit: C2_HIT, sec: 1.15, while: L_F.while,
    clip(p, t, s, fx) {
      const h = C2_HIT, down = key(t, [[0, 0], [h * 0.75, 1, 'out'], [h, 1], [h + 0.12, 0, 'out']]), open = key(t, [[h, 0], [h + 0.16, 1, 'back'], [0.85, 1], [1.15, 0]]), hop = Math.max(0, Math.sin(span(t, h, h + 0.4) * PI));
      squash(p.B, 1 - down * 0.24 + hop * 0.06); p.B.rz -= down * 16; p.B.y += hop * 0.26; p.H.rz += down * 10 + open * 12;
      p.A.rz += down * 34 + open * 132; p.L.rz += down * 34 + open * 132; p.A.rx -= down * 8 + open * 34; p.L.rx += down * 8 + open * 34; p.FR.rx -= open * 12; p.FL.rx += open * 12; p.E.sy *= open > 0.8 && t < 0.8 ? 0.3 : 1;
      burst(fx, t, h, h + 0.5, 0.1, 0.25, 0, 10, 1.0, 0.11, LEAF2); // 풀잎이 톡톡 튄다
      const k = span(t, h, h + 0.45); if (k > 0 && k < 1) for (let i = 0; i < 6; i++) { const c = i / 6 * PI * 2 + 0.5; fx('puff', Math.cos(c) * (0.4 + k * 0.7), 0.3 + Math.sin(k * PI) * 0.8, Math.sin(c) * (0.4 + k * 0.7), [0.1 * (1 - k), 0.03, 0.1 * (1 - k)], LEAF, [k * 300 + i * 60, 0, k * 200]); }
    },
    start() { fields = new Map(); L_F.clear(); },
    event(e, u, A) { // zone 사건의 id 는 장판 번호다. 깐 영웅은 장판의 by 로 찾는다
      if (e.k !== 'zone' || e.what !== 'on' || e.kind !== 'clover') return; const z = (A.b.patches || []).find((q) => q.id === e.id), by = z && z.by >= 0 ? A.b.units[z.by] : null; L_F.mark(by, A);
      if (e.team === A.me || A.seen(e.x, e.y)) A.G.sound('bigSnow', A.loud(e.x, e.y) * 0.35);
    },
    frame(t, A) {
      const b = A.b, now = A.sec(), fx = A.crowd.fx, live = new Set();
      for (const z of b.patches || []) { if (z.kind !== 'clover') continue; live.add(z.id); const q = fields.get(z.id) || { t0: now }; if (z.team === A.me || A.seen(z.x, z.y)) Object.assign(q, { x: z.x, y: z.y, r: z.r, team: z.team, until: z.until, ok: true }); fields.set(z.id, q); }
      for (const [id, q] of fields) {
        if (!live.has(id)) { if (!q.end) q.end = q.until ? Math.min(now, q.until / SPS) : now; if (now - q.end > 0.5) { fields.delete(id); continue; } }
        if (!q.ok || !(q.team === A.me || A.seen(q.x, q.y))) continue;
        const age = now - q.t0, rest = q.until / SPS - now, out = q.end ? 1 - (now - q.end) / 0.5 : 1, tired = q.end ? 0 : clamp(rest / 1.5, 0, 1), blink = tired < 1 ? 0.6 + 0.4 * Math.sin(now * 20) : 1; // 끝나기 1.5초 앞서 바깥부터 시들고 밭 빛이 깜빡인다
        A.floor.lay(q.x, q.y, q.r * EASE.out(clamp(age / 0.5, 0, 1)), FIELD, 0.24 * out * blink, 0.0083);
        for (let i = 0; i < PATCH; i++) {
          const far = Math.sqrt((i + 0.5) / PATCH), c = i * 2.39996 + hash(i) * 0.6, rad = q.r * 0.94 * far * (0.94 + hash(i + 11) * 0.1), x = q.x + Math.cos(c) * rad, y = q.y + Math.sin(c) * rad;
          const grow = clamp((age - far * 0.5) / 0.3, 0, 1), wilt = q.end ? out : clamp((tired - (1 - far) * 0.6) / 0.4, 0.45, 1), sc = (0.8 + hash(i + 5) * 0.45) * EASE.back(grow) * wilt; if (sc < 0.05 || (q.team !== A.me && !A.seen(x, y))) continue;
          A.crowd.add({ type: 'kitClover', team: 0, x, y: 0, z: y, yaw: hash(i + 9) * PI * 2 + Math.sin(now * 1.6 + i) * 0.12, scale: sc, seed: 0.5, time: now, marks: false });
        }
      }
      // 밭 위에서 힘을 받는 아군: 머리 위에 작은 네잎 하나가 천천히 돈다
      for (const v of b.live) {
        if (left(v, 'clover', b.now) < 0 || !A.shown(v)) continue;
        const q = A.at(v), top = topOf(v) + 0.22 + Math.sin(now * 3 + v.id) * 0.04, turn = now * 1.4 + v.id, s = isHero(v) ? 1.3 : 1;
        for (let i = 0; i < 4; i++) { const c = turn + i * PI / 2; fx('ball', q.x + Math.cos(c) * 0.1 * s, top, q.z + Math.sin(c) * 0.1 * s, [0.1 * s, 0.04, 0.1 * s], '#58c744'); }
        const tw = Math.abs(Math.sin(now * 4 + v.id)); fx('star', q.x + 0.26 * s, top + 0.12, q.z + 0.05, 0.07 * s * (0.5 + tw * 0.5), '#ffe066', [0, -60, now * 90]); // 행운의 반짝임
      }
    }
  });

  // 삭숭이로 커진 모습에서도 같은 몸짓을 쓴다
  if (M.UNITS.heroSakbiMonkey && M.UNITS.heroSakbi.kits) M.UNITS.heroSakbiMonkey.kits = M.UNITS.heroSakbi.kits;
})();
