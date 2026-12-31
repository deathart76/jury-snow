// 영웅 새 스킬의 몸짓과 효과(c 묶음). battle-herokit.js 의 HeroKit.add 로 끼운다
//   김앗씨(heroKim): 총잡이 gunslinger, 계획적 allPlanned / 슬라임 영웅(flowerHero): 꿀꺽 삼키기 gulp, 통통 튀기 boing / 불여우 영웅(fireHero): 불꼬리 질주 tailDash, 여우불 foxFire
//   그림과 소리만 있다. 엔진의 값은 읽기만 하고, 흔들림은 시각과 번호로 셈한다(엔진 난수를 쓰지 않는다)
(() => {
  'use strict';
  const HK = window.HeroKit, M = window.SnowModels; if (!HK || !M || !M.kit) return;
  const { key, span, squash, size, hash, EASE } = M.kit, PI = Math.PI, DEG = 180 / PI, SPS = 30, HERO = 1.5;   // HERO: 싸움 화면이 영웅에게 곱하는 크기
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
  const add = (id, o) => { if (M.UNITS[o.type]) HK.add(id, o); };
  const rest = (p, names) => { for (const n of names) { const o = p[n]; if (o) { o.x = o.y = o.z = o.rx = o.ry = o.rz = 0; o.sx = o.sy = o.sz = 1; } } };   // 걷는 몸짓이 먼저 얹은 값을 지운다
  const mine = (A, team, x, z) => team === A.me || A.seen(x, z);
  const face = (A) => A.W.yaw * DEG;   // 세워 그리는 판이 카메라를 보게 하는 각
  // 놓은 뒤의 몸짓: 틀(battle-herokit.js)은 skill 사건(선딜이 시작될 때)부터 초를 세어 놓은 뒤의 몸짓이 선딜만큼 앞서 가므로, 놓는 순간의 사건에서 스스로 센다
  const rels = new Map(), fired = (id, skill, A) => rels.set(id, { skill, t: A.sec() });
  const after = (skill, hit, sec, walk) => (u, A) => {
    const r = rels.get(u.id); if (!r || r.skill !== skill) return -1; const t = hit + A.sec() - r.t;
    if (t < hit || t >= sec || u.stun > 8 || (!walk && t > hit + 0.25 && Math.hypot(u.vx, u.vy) > 0.35)) { rels.delete(u.id); return -1; } return t;
  };

  // 불꽃 하나(battle-tribe.js 의 flame 과 같은 꼴): 반투명 겹 셋 안에 외곽선 없는 심
  const SHEETS = [[1.12, 1], [0.9, 0.84], [0.68, 0.68]], GLOW = '#ffcf33', EMBER = '#ff5224', FIRE = '#ffe27a', CORE = '#fffbe6';
  const WISP = '#35e0d8', WISPCORE = '#1cb6ec', WISPPALE = '#d9fdff';   // 여우불: 청록에 가까운 밝은 파랑(내 편의 파랑 #1f55d8 보다 훨씬 밝고 초록 쪽)
  const flameOn = (fx, x, y, z, h, t, seed, glow, core, rot) => {
    if (h < 0.04) return; const f = 1 + 0.16 * Math.sin(t * 17 + seed * 9) + 0.09 * Math.sin(t * 29 + seed * 5), lean = rot || [Math.sin(t * 5 + seed * 4) * 7, 0, -Math.sin(t * 7 + seed * 6) * 9], w = 0.2 + h * 0.46;
    for (const [tall, wide] of SHEETS) fx('flame', x, y, z, [w * wide, (h * 1.05 + 0.12) * tall * f, w * wide], glow, lean);
    fx('flameCore', x, y + 0.02, z, [w * 0.4, (h * 0.5 + 0.06) * f, w * 0.4], core, lean);
  };

  // ═════════ 김앗씨: 총잡이 ═════════
  // 장난감 눈덩이 저격총: 나무 개머리, 통통한 흰 몸통, 굵은 총열 끝의 나팔 주둥이에 눈덩이 한 알이 물려 있다. 조준경은 노란 알 하나
  const WOOD = '#c9925c', TOY = '#fbf7ea', PIPE = '#aab1cc', SCOPE = '#5a5f78', LENS = '#ffe07a';
  const GUN = { x: 0.2, y: 0.54, z: 0.3, len: 1.45 }, MINT = '#7fdcc0';
  // turn: 겨눈 쪽으로 몸을 돌린 각(도). 효과는 몸의 회전을 따르지 않으므로 여기서 함께 돌린다
  const turned = (fx, turn) => { if (!turn) return fx; const c = Math.cos(turn / DEG), q = Math.sin(turn / DEG); return (kind, x, y, z, k, hex, rot) => fx(kind, x * c + z * q, y, -x * q + z * c, k, hex, rot ? [rot[0], rot[1] + turn, rot[2]] : [0, turn, 0]); };
  function rifle(fx, t, k, pitch, back, loaded) {
    if (k < 0.02) return; const c = Math.cos(pitch / DEG), q = Math.sin(pitch / DEG), at = (d, up = 0) => [GUN.x + back + (d * c - up * q) * k, GUN.y + (d * q + up * c) * k, GUN.z], R = [0, 0, pitch];
    fx('block', ...at(0, -0.03), [0.32 * k, 0.18 * k, 0.14 * k], WOOD, [0, 0, pitch - 10]);
    fx('block', ...at(0.36), [0.46 * k, 0.19 * k, 0.18 * k], TOY, R);
    fx('rope', ...at(0.92), [0.72 * k, 0.11 * k, 0.11 * k], PIPE, R); fx('rope', ...at(1.08), [0.08 * k, 0.14 * k, 0.14 * k], MINT, R);
    fx('ball', ...at(GUN.len - 0.1), [0.12 * k, 0.18 * k, 0.18 * k], TOY, R);   // 나팔 주둥이
    fx('rope', ...at(0.36, 0.16), [0.32 * k, 0.1 * k, 0.1 * k], SCOPE, R); fx('ball', ...at(0.54, 0.16), 0.06 * k, LENS); fx('ball', ...at(0.19, 0.16), 0.052 * k, SCOPE);
    fx('block', ...at(0.3, -0.13), [0.07 * k, 0.12 * k, 0.07 * k], WOOD, [0, 0, pitch + 14]);   // 손잡이
    if (loaded) fx('ball', ...at(GUN.len + 0.02), 0.12 * k);
  }
  const SHOT = 1.5, shots = [], aims = new Map(), wrap = (a) => ((a + 540) % 360 + 360) % 360 - 180;
  add('gunslinger', {
    type: 'heroKim', sec: 2.4, hit: SHOT, while: after('gunslinger', SHOT, 2.4),
    dress(u, look, A) {   // 겨누는 동안 몸과 총이 겨눈 적을 향한다(엔진은 놓는 순간에야 돌아본다)
      const v = u.act === 'windup' && u.actKind === 'skill' && u.cast && u.cast.id === 'gunslinger' && u.actTarget >= 0 ? A.b.units[u.actTarget] : null;
      if (v) { const a = A.at(u), o = A.at(v); aims.set(u.id, { yaw: Math.atan2(-(o.z - a.z), o.x - a.x), t: A.sec() }); }
      const g = aims.get(u.id); if (!g) return; if (A.sec() - g.t > 1.2) { aims.delete(u.id); return; } look.kitAim = g.yaw;
    },
    clip(p, t, s, fx0) {
      const turn = s.kitAim === undefined ? 0 : wrap((s.kitAim - (s.yaw || 0)) * DEG) * key(t, [[0, 0], [0.3, 1, 'out'], [2.05, 1], [2.35, 0]]), fx = turned(fx0, turn); p.root.ry += turn;
      // 총을 등 뒤에서 뽑아 한쪽 무릎을 꿇고(0.35초), 뺨을 붙여 겨누다가, 놓는 순간 총이 뒤로 튀고 눈이 휘둥그레진다. 그 뒤 일어나며 총을 거둔다
      const K = key(t, [[0, 0], [0.34, 1, 'out'], [2.0, 1], [2.35, 0]]), kick = key(t, [[SHOT, 0], [SHOT + 0.05, 1, 'out'], [SHOT + 0.4, 0]]), hold = key(t, [[0.5, 0], [SHOT - 0.2, 1], [SHOT, 1], [SHOT + 0.01, 0]]);
      p.B.y -= K * 0.15; p.B.rz -= K * 7 - kick * 9; p.B.x -= kick * 0.07; p.FR.rz += K * 72; p.FL.rz -= K * 66; p.FL.y += K * 0.02;
      p.A.rz += K * 68 - kick * 10; p.A.ry += K * 20; p.L.rz += K * 80 - kick * 8; p.L.ry -= K * 26; p.L.x += K * 0.05;
      p.H.rx += K * 11; p.H.rz -= K * 5 - kick * 12; p.H.y -= hold * 0.012 * Math.sin(t * 9); p.T.y += kick * 0.05;
      if (kick > 0.25) { p.E.sy = 1.2; p.E.sz = 1.15; } else if (K > 0.6 && t < SHOT) p.E.sy = 0.5;   // 겨눌 때는 가늘게 뜬다
      const k = key(t, [[0.04, 0], [0.26, 1, 'back'], [2.02, 1], [2.3, 0]]), pitch = key(t, [[0, 78], [0.34, 0, 'out'], [SHOT, 0], [SHOT + 0.06, 16, 'out'], [SHOT + 0.45, 0], [2.0, 0], [2.3, 70]]);
      rifle(fx, t, k, pitch - hold * 1.2 * Math.sin(t * 9), -kick * 0.1 - K * 0.02, t < SHOT);
      if (t > SHOT && t < SHOT + 0.3) { const e = span(t, SHOT, SHOT + 0.3), o = EASE.out(e); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; fx('puff', GUN.x + GUN.len + 0.06 + o * 0.12, GUN.y + Math.sin(a) * (0.08 + o * 0.2), GUN.z + Math.cos(a) * (0.08 + o * 0.2), 0.1 * (1 - e)); } }   // 주둥이의 눈가루 고리
    },
    event(e, u, A) {
      if (e.k !== 'hero' || e.what !== 'snipe' || !u) return; fired(e.id, 'gunslinger', A);
      const v = A.b.units[e.to], a = A.at(u), o = A.at(v), stop = e.hit || !A.G.Rocks ? null : A.G.Rocks.block(A.b, u, v), d = Math.hypot(v.x - u.x, v.y - u.y) || 1, fx = (v.x - u.x) / d, fy = (v.y - u.y) / d;
      const far = (GUN.x + GUN.len) * HERO, x0 = a.x + fx * far - fy * GUN.z * HERO, z0 = a.z + fy * far + fx * GUN.z * HERO, x1 = stop && stop !== v ? stop.x : o.x, z1 = stop && stop !== v ? stop.y : o.z;
      shots.push({ x0, z0, x1, z1, t0: A.sec(), hit: e.hit, r: v.r, team: u.team, seed: e.id }); if (shots.length > 8) shots.shift();
      if (A.shown(u)) A.G.sound('pop', A.loud(a.x, a.z) * 0.8);
    },
    frame(t, A) {
      const now = A.sec(), fx = A.crowd.fx.bind(A.crowd), H = GUN.y * HERO;
      for (let n = shots.length - 1; n >= 0; n--) {
        const q = shots[n], age = now - q.t0; if (age > 1.9 || age < -0.5) { shots.splice(n, 1); continue; } if (age < 0) continue;
        const dx = q.x1 - q.x0, dz = q.z1 - q.z0, d = Math.hypot(dx, dz) || 1, fly = clamp(d * 0.012, 0.07, 0.16), k = clamp(age / fly, 0, 1), yaw = Math.atan2(-dz, dx) * DEG, ux = dx / d, uz = dz / d;
        // 곧게 지나간 자국: 가는 흰 줄이 잠깐, 그 자리에 눈가루가 줄지어 남아 천천히 가라앉는다
        const line = 1 - span(age, fly, fly + 0.3); if (line > 0 && mine(A, q.team, q.x0 + dx * k * 0.5, q.z0 + dz * k * 0.5)) fx('rope', q.x0 + dx * k * 0.5, H, q.z0 + dz * k * 0.5, [d * k, 0.1 * line, 0.1 * line], '#ffffff', [0, yaw, 0]);
        const m = Math.min(40, Math.ceil(d / 0.6)), fade = 1 - span(age, 0.7, 1.8), g = Math.min(70, Math.ceil(d / 0.3));
        for (let i = 0; i <= g; i++) { const f = i / g; if (f > k) break; const x = q.x0 + dx * f, z = q.z0 + dz * f; if (mine(A, q.team, x, z)) A.floor.lay(x, z, 0.17, '#6f98d8', 0.55 * fade, 0.0122); }   // 눈밭에 곧게 팬 줄
        for (let i = 1; i < m; i++) { const f = i / m; if (f > k) break; const x = q.x0 + dx * f, z = q.z0 + dz * f; if (!mine(A, q.team, x, z)) continue; const w = hash(i + q.seed) - 0.5; fx('puff', x - uz * w * 0.14, H + w * 0.1 - age * 0.22, z + ux * w * 0.14, (0.15 + 0.07 * hash(i * 3)) * fade, i % 2 ? '#ffffff' : '#cfe6ff'); }
        if (k < 1) { if (mine(A, q.team, q.x0 + dx * k, q.z0 + dz * k)) fx('ball', q.x0 + dx * k, H, q.z0 + dz * k, 0.2); continue; }
        // 맞은 자리의 짧고 센 눈보라: 0.45초 동안 눈가루가 뒤쪽으로 쏠려 터지고 눈송이가 돈다. 막혔으면 작게
        const a = age - fly, e = span(a, 0, 0.45); if (e >= 1 || !mine(A, q.team, q.x1, q.z1)) continue;
        const o = EASE.out(e), big = q.hit ? 1 : 0.45, cnt = q.hit ? 16 : 7;
        A.floor.lay(q.x1, q.z1, (q.r + 0.5 + o * 0.9) * big, '#ffffff', 0.5 * (1 - e), 0.014); fx('wave', q.x1, 0.05, q.z1, [(q.r + 0.3 + o * 1.0) * big, 1, (q.r + 0.3 + o * 1.0) * big], '#ffffff');
        for (let i = 0; i < cnt; i++) { const g = i / cnt * PI * 2 + q.seed, h = 0.5 + hash(i + 7) * 0.9, push = 0.55 * o * h; fx('puff', q.x1 + (Math.cos(g) * (0.2 + o * 1.25 * h) + ux * push) * big, H * 0.8 + (h * e * 1.6 - e * e * 1.7) * 0.9, q.z1 + (Math.sin(g) * (0.2 + o * 1.25 * h) + uz * push) * big, 0.3 * (1 - e) * h * big, i % 3 ? '#ffffff' : '#dcecff'); }
        if (q.hit) for (let i = 0; i < 5; i++) { const g = i / 5 * PI * 2 + 0.6 + q.seed; fx('flake', q.x1 + Math.cos(g) * (0.3 + o * 0.9), H + 0.35 + o * 0.5 - e * e * 0.5, q.z1 + Math.sin(g) * (0.3 + o * 0.9), 0.16 * (1 - e * e), '#eaf6ff', [0, face(A), e * 260 + i * 60]); }
        if (!q.said) { q.said = true; if (q.hit) A.G.sound('thump', A.loud(q.x1, q.z1)); }
      }
    },
    start() { shots.length = 0; aims.clear(); rels.clear(); },
  });

  // ═════════ 김앗씨: 계획적 ═════════
  // 수첩을 펴 들고 연필로 적다가(0.3초) 연필을 번쩍 든다. 수첩 위에 초록 체크가 뜨고, 둘레 아군의 머리 위에서 작은 시계가 한 바퀴 되감긴 뒤 번쩍 한다
  const PAPER = '#fff6d8', COVER = '#3f8f86', INK = '#4a4d60', PENCIL = '#ffd84a', CHECK = '#35c86b', SHINE = '#fff2a8', plans = [];
  function check(fx, x, y, z, k, ry) {   // 카메라를 보는 체크 표시
    if (k < 0.03) return; const c = Math.cos(ry / DEG), q = Math.sin(ry / DEG), at = (a, b) => [x + a * c * k, y + b * k, z - a * q * k];
    fx('block', ...at(-0.15, -0.04), [0.2 * k, 0.085 * k, 0.085 * k], CHECK, [0, ry, -48]); fx('block', ...at(0.07, 0.08), [0.44 * k, 0.085 * k, 0.085 * k], CHECK, [0, ry, 52]);
  }
  add('allPlanned', {
    type: 'heroKim', sec: 1.5, hit: 0.3, while: after('allPlanned', 0.3, 1.5),
    clip(p, t, s, fx) {
      const on = key(t, [[0, 0], [0.12, 1, 'out'], [1.2, 1], [1.5, 0]]), up = key(t, [[0.26, 0], [0.38, 1, 'back'], [1.05, 1], [1.3, 0]]), write = (1 - up) * on * Math.sin(t * 46);
      p.L.rz += on * 58; p.L.ry -= on * 30; p.A.rz += on * (64 + up * 84) + write * 7; p.A.ry += on * (30 - up * 30) + write * 5; p.A.rx -= up * 14;
      p.H.rz -= on * (9 - up * 17); p.B.rz -= on * (3 - up * 6); p.B.y += key(t, [[0.26, 0], [0.36, 0.06, 'out'], [0.5, 0, 'in']]); if (up > 0.5) p.E.sy = 0.3;   // 다 됐다는 웃는 눈
      const k = 1.5 * key(t, [[0.02, 0], [0.14, 1, 'back'], [1.2, 1], [1.42, 0]]); if (k < 0.02) return;
      // 수첩: 청록 표지 위에 종이, 적은 줄 셋. 놓는 순간부터 줄마다 초록 점이 찍힌다
      const N = [0.44, 0.7 + up * 0.02, -0.06], tilt = 38, c = Math.cos(tilt / DEG), q = Math.sin(tilt / DEG), at = (a, b, h) => [N[0] + (a * c - h * q) * k, N[1] + (a * q + h * c) * k, N[2] + b * k], R = [0, 0, tilt];
      fx('block', ...at(0, 0, 0), [0.25 * k, 0.03 * k, 0.33 * k], COVER, R); fx('block', ...at(0, 0, 0.022), [0.22 * k, 0.03 * k, 0.29 * k], PAPER, R);
      for (let i = 0; i < 3; i++) { const a = -0.06 + i * 0.06; fx('block', ...at(a, 0.03, 0.04), [0.022 * k, 0.012 * k, 0.15 * k], INK, R); const d = span(t, 0.3 + i * 0.07, 0.36 + i * 0.07); if (d > 0) fx('ball', ...at(a, -0.09, 0.045), 0.03 * k * (1 + (1 - d) * 0.8), CHECK); }
      // 연필: 적을 때는 수첩 위에서 떨고, 다 되면 손과 함께 위로 든다
      const P = up > 0.02 ? [lerp(0.4, -0.04, up), lerp(0.9, 1.12, up), lerp(0.1, 0.37, up)] : [0.4 + write * 0.014, 0.9, 0.1 + write * 0.024], tip = lerp(-62, 90, up);
      fx('rope', P[0], P[1], P[2], [0.24 * k, 0.04 * k, 0.04 * k], PENCIL, [0, 0, tip]); fx('ball', P[0] - Math.cos(tip / DEG) * 0.13 * k, P[1] - Math.sin(tip / DEG) * 0.13 * k, P[2], 0.026 * k, INK);
    },
    event(e, u, A) {
      if (e.k !== 'hero' || e.what !== 'plan' || !u) return; fired(e.id, 'allPlanned', A);
      const a = A.at(u); plans.push({ id: e.id, x: a.x, z: a.z, r: e.r, ids: e.ids.slice(), t0: A.sec(), team: u.team, seen: A.shown(u) }); if (plans.length > 6) plans.shift();
      if (A.shown(u)) A.G.sound('pick', A.loud(a.x, a.z));
    },
    frame(t, A) {
      const now = A.sec(), fx = A.crowd.fx.bind(A.crowd), ry = face(A);
      for (let n = plans.length - 1; n >= 0; n--) {
        const q = plans[n], age = now - q.t0; if (age > 1.6 || age < -0.5) { plans.splice(n, 1); continue; } if (age < 0) continue;
        if (q.seen) {   // 쓴 자리에서 옅은 빛이 범위만큼 한 번 번지고, 머리 위에 체크가 뜬다
          const k = span(age, 0, 0.45), o = EASE.out(k); if (k < 1) { A.floor.lay(q.x, q.z, q.r * o, SHINE, 0.2 * (1 - k), 0.011); A.floor.lay(q.x, q.z, q.r * o * 0.82, SHINE, 0.1 * (1 - k), 0.0111); }
          check(fx, q.x + Math.cos(ry / DEG) * 1.25, 2.1, q.z - Math.sin(ry / DEG) * 1.25, 2 * key(age, [[0, 0], [0.14, 1.25, 'back'], [0.24, 1], [0.85, 1], [1.05, 0]]), ry);   // 머리 위는 왕관과 체력 줄의 자리라, 카메라에서 본 오른쪽 옆에
        }
        // 아군마다: 빛이 닿는 때에 맞춰 시계가 뜨고, 바늘이 한 바퀴 거꾸로 돌아 열두 시에 서면 번쩍
        for (const id of q.ids) {
          const v = A.b.units[id]; if (!v || !v.alive || !A.shown(v)) continue; const o = A.at(v), a = age - 0.1 - clamp(Math.hypot(o.x - q.x, o.z - q.z) / q.r, 0, 1) * 0.3; if (a < 0 || a > 0.95) continue;
          const def = M.UNITS[v.type] || {}, y = (def.top || 1.25) * (v.hero ? HERO : 1) + 0.5, k = key(a, [[0, 0], [0.1, 1, 'back'], [0.72, 1], [0.95, 0]]), turn = (1 - EASE.io(span(a, 0.06, 0.46))) * 360, c = Math.cos(ry / DEG), s = Math.sin(ry / DEG);
          const T = 0.766, U = 0.643, on = (px, py, n) => [o.x + (px * c + (py * -U + n * T) * s) * k, y + (py * T + n * U) * k, o.z + (-px * s + (py * -U + n * T) * c) * k];   // 젖힌 면 위의 점(px 오른쪽, py 위, n 앞)
          fx('ball', ...on(0, 0, 0), [0.33 * k, 0.33 * k, 0.07 * k], '#ffffff', [-40, ry, 0]); fx('ball', ...on(0, 0.37, 0), 0.07 * k, '#ffd84a'); fx('ball', ...on(0, 0, 0.07), 0.05 * k, INK);
          for (const [len, ang, w] of [[0.25, turn, 0.05], [0.15, turn * 0.25 + (turn > 1 ? 90 : 0), 0.06]]) for (let j = 1; j <= 3; j++) fx('ball', ...on(Math.sin(ang / DEG) * len * j / 3, Math.cos(ang / DEG) * len * j / 3, 0.07), w * k, INK);
          const pop = span(a, 0.46, 0.8); if (pop > 0 && pop < 1) { const e = EASE.out(pop); A.floor.lay(o.x, o.z, v.r + 0.25 + e * 0.35, SHINE, 0.6 * (1 - pop), 0.0128); for (let i = 0; i < 4; i++) { const g = i / 4 * PI * 2 + PI / 4; fx('star', o.x + Math.cos(g) * (0.2 + e * 0.3) * c, y + Math.sin(g) * (0.2 + e * 0.3), o.z - Math.cos(g) * (0.2 + e * 0.3) * s, 0.13 * (1 - pop), '#ffe45c', [0, ry, pop * 120]); } }
        }
      }
    },
    start() { plans.length = 0; },
  });

  // ═════════ 슬라임 영웅: 꿀꺽 삼키기 ═════════
  // 몸을 움츠렸다가 풍선처럼 부풀어 입을 크게 벌린다. 둘레의 옅은 풀빛 면이 닿는 범위이고, 안쪽으로 좁혀 드는 결이 빨아들이는 쪽을 알린다
  // 삼킬 때마다 눈덩이가 입으로 빨려 들어오고 몸이 출렁인다. 끝나면 푸쉬 꺼지며 눈가루 트림을 한 번 한다
  const GOO = '#8fe070', GOODEEP = '#63cf52', GOOPALE = '#d5f7bd', MOUTH = '#4b2a3a', SLIME = ['B', 'H', 'T', 'W', 'E'];
  const GULP = 0.267, gulps = new Map(), bites = [], spits = [];   // gulps: id → { eat 마지막으로 삼킨 때, end 끝난 때, n }
  add('gulp', {
    type: 'flowerHero', sec: 0.3, hit: GULP, walk: true,
    while(u, A) {
      if (u.stun > 0) return -1;
      if (u.gulpT > 0 && u.gulpP) return GULP + Math.max(0, (u.gulpP.dur - u.gulpT + A.V.alpha) / SPS);
      const g = gulps.get(u.id), a = g && g.end >= 0 ? A.sec() - g.end : -1; return a >= 0 && a < 0.55 ? 100 + a : -1;
    },
    dress(u, look, A) { const g = gulps.get(u.id); if (g) { look.gulpEat = A.sec() - g.eat; look.gulpSpit = A.sec() - g.spit; look.gulpN = g.n; look.gulpLeft = u.gulpT > 0 ? u.gulpT / SPS : 9; } },
    clip(p, t, s, fx) {
      const end = t >= 100 ? t - 100 : -1, a = end >= 0 ? 9 : t - GULP;
      if (t < GULP) { squash(p.B, key(t, [[0, 1], [0.16, 0.6, 'out'], [GULP, 0.7]])); p.E.sy = 0.2; p.W.rz -= 8; return; }   // 숨을 들이쉬려고 움츠린다
      const low = end < 0 && s.gulpLeft < 0.6 ? 1 - s.gulpLeft / 0.6 : 0, puff = end >= 0 ? key(end, [[0, 0.86], [0.12, 1.05, 'out'], [0.3, -0.12, 'in'], [0.42, 0.05], [0.55, 0]]) : key(a, [[0, 0], [0.16, 1.15, 'out'], [0.3, 1]]) * (1 - low * (0.14 + 0.06 * Math.sin(t * 44)));   // 끝나기 0.6초 전부터 파르르 떨며 조금씩 꺼진다
      const eat = end < 0 && s.gulpEat >= 0 && s.gulpEat < 0.36 ? s.gulpEat : -1, jig = eat >= 0 ? Math.sin(eat * 38) * (1 - eat / 0.36) : 0, full = Math.min(1, (s.gulpN || 0) / 14), big = 1 + (0.36 + 0.1 * full) * puff;
      size(p.H, big); squash(p.H, 1 + (Math.sin(t * 4.2) * 0.035 + jig * 0.13) * puff); p.H.rx += jig * 7; p.H.rz += puff * 5; p.T.rz += jig * 20; p.W.rz -= puff * 16 - jig * 10; p.W.sx *= 1 + puff * 0.16;
      p.E.sy = eat >= 0 && eat < 0.18 ? 0.2 : 0.62 + 0.38 * (1 - Math.min(1, puff));   // 삼키는 순간 눈을 꼭 감는다
      // 걸으며 던질 때: 볼을 부풀렸던 몸이 앞으로 쏠리며 입을 동그랗게 내밀어 툭 뱉는다
      const spit = end < 0 && s.gulpSpit >= 0 && s.gulpSpit < 0.3 ? key(s.gulpSpit, [[0, 1], [0.1, 0.7, 'out'], [0.3, 0]]) : 0;
      if (spit > 0) { p.H.x += spit * 0.1; p.H.rz -= spit * 9; p.B.rz -= spit * 3; p.T.rz -= spit * 12; p.E.sy = Math.min(p.E.sy, 0.35); fx('puff', 0.66 + (1 - spit) * 0.3, p.B.y + 0.5, 0, 0.13 * spit); }
      // 입: 얼굴 아래에 크게 벌린 동그란 입(삼키는 순간 다문다). 몸이 뜨고 눌리는 만큼 따라간다
      const open = clamp(puff, 0, 1) * (spit > 0.05 ? 0.55 + 0.2 * spit : eat >= 0 && eat < 0.14 ? 0.2 : 1), by = p.B.y + 0.02, sy = p.B.sy * p.H.sy, sx = p.B.sx * p.H.sx;
      if (open > 0.05) fx('ball', 0.528 * sx + spit * 0.2, by + (0.445 - spit * 0.06) * sy, 0, [Math.max(0.032, 0.04 * open), 0.115 * open * sy, 0.14 * open * sx], MOUTH, [0, 0, 16]);
      if (end >= 0 && end > 0.14 && end < 0.5) { const e = span(end, 0.14, 0.5); for (let i = 0; i < 5; i++) { const g = (i - 2) * 0.5; fx('puff', 0.6 + e * (0.55 + 0.1 * i), 0.42 + e * 0.3 + Math.sin(g) * e * 0.2, Math.sin(g) * e * 0.4, 0.14 * (1 - e)); } }   // 푸쉬
    },
    event(e, u, A) {
      if (e.k === 'gulp' && e.what === 'douse') { for (const id of e.ids) { const v = A.b.units[id], q = A.at(v); if (A.shown(v)) A.V.puff(q.x, q.z, 0.9, 7, 0.45, 0.16, '#f2f7ff', 0.6); } return; }   // 친구에게 붙은 불씨가 치익 꺼지며 흰 김이 오른다
      if (e.k === 'shot') { const g = gulps.get(e.id); if (g && g.end < 0) g.spit = A.sec(); return; }   // 삼키는 동안의 평타
      if (e.k !== 'gulp' || !u) return; const now = A.sec(), a = A.at(u);
      if (e.what === 'on') { gulps.set(e.id, { eat: -9, spit: -9, end: -1, off: -1, n: 0, on: now }); if (A.shown(u)) A.G.sound('breeze', A.loud(a.x, a.z) * 0.7); return; }
      const g = gulps.get(e.id); if (!g) return;
      if (e.what === 'eat') { if (now - g.eat > 0.1 && A.shown(u)) A.G.sound('pop', A.loud(a.x, a.z) * 0.5); g.eat = now; g.n = e.n; if (bites.length < 40) bites.push({ id: e.id, x: e.x, z: e.y, t0: now, seed: e.n }); return; }
      if (e.what === 'spit') { spits.push({ x: a.x, z: a.z, r: e.r, n: e.n, t0: now, team: u.team, seed: e.id }); if (spits.length > 6) spits.shift(); if (A.shown(u)) A.G.sound('thump', A.loud(a.x, a.z) * 0.7); return; }
      if (e.what === 'end') { g.end = e.cut ? -1 : now; g.off = now; if (!e.cut && A.shown(u)) A.G.sound('pop', A.loud(a.x, a.z) * 0.8); }
    },
    frame(t, A) {
      const now = A.sec(), fx = A.crowd.fx.bind(A.crowd);
      for (const [id, g] of gulps) {
        const u = A.b.units[id]; if (!u || !u.alive) { gulps.delete(id); continue; }
        const on = u.gulpT > 0 && u.gulpP, off = g.off >= 0 ? now - g.off : -1; if (!on && (off < 0 || off > 0.6)) { if (off > 0.6) gulps.delete(id); continue; }
        if (!A.shown(u)) continue;
        const o = A.at(u), R = (u.gulpP ? u.gulpP.radius : 3) + u.r, left = on ? (u.gulpT - A.V.alpha) / SPS : 0;
        // 범위: 켜지며 번지고, 끝나기 0.6초 전부터 깜빡이며 옅어지고, 끝나면 안으로 오므라든다
        const grow = EASE.out(span(now - g.on, 0, 0.25)), fade = on ? clamp(left / 0.6, 0, 1) * (left < 0.6 ? 0.7 + 0.3 * Math.sin(now * 26) : 1) : 0, shut = on ? 1 : 1 - EASE.out(span(off, 0, 0.3));
        if (on) A.floor.lay(o.x, o.z, R * grow, GOO, 0.14 * (0.35 + 0.65 * fade), 0.0105); else if (shut > 0.02) A.floor.lay(o.x, o.z, R * shut, GOO, 0.12 * shut, 0.0105);
        if (!on) continue;
        for (let i = 0; i < 3; i++) { const k = (now * 0.8 + i / 3) % 1; A.floor.lay(o.x, o.z, R * (1 - k * 0.8) * grow, GOOPALE, 0.11 * Math.sin(k * PI) * fade, 0.0112); }
        for (let i = 0; i < 8; i++) { const k = (now * 0.9 + hash(i + 3)) % 1, g2 = i / 8 * PI * 2 + k * 1.4 + hash(i) * 2, d = (u.r + 0.5) + (R - u.r - 0.5) * (1 - k); fx('puff', o.x + Math.cos(g2) * d, 0.16 + k * 0.4, o.z + Math.sin(g2) * d, 0.075 * Math.sin(k * PI) * fade, GOOPALE); }   // 빨려 드는 풀빛 알갱이
      }
      // 퉤: 풀빛 방울이 사방으로 튀어 범위 끝에 철퍼덕 붙는다. 많이 삼켰을수록 방울이 많다
      for (let n = spits.length - 1; n >= 0; n--) {
        const q = spits[n], age = now - q.t0; if (age > 0.9 || age < -0.5) { spits.splice(n, 1); continue; } if (age < 0 || !mine(A, q.team, q.x, q.z)) continue;
        const k = EASE.out(span(age, 0, 0.26)), gone = 1 - span(age, 0.3, 0.9), m = 10 + Math.min(8, q.n >> 1); A.floor.lay(q.x, q.z, q.r * k, GOO, 0.36 * gone, 0.0121);
        for (let i = 0; i < m; i++) { const g = i / m * PI * 2 + q.seed, d = q.r * k * (0.62 + 0.36 * hash(i + q.seed)), x = q.x + Math.cos(g) * d, z = q.z + Math.sin(g) * d, up = Math.sin(k * PI) * 0.9; if (k < 1) fx('ball', x, 0.25 + up, z, 0.17 + 0.06 * hash(i), i % 3 ? GOO : GOODEEP); else A.floor.lay(x, z, 0.42 + 0.2 * hash(i), GOODEEP, 0.5 * gone, 0.0123); }
      }
      // 끈적한 적: 발밑에 풀빛 웅덩이가 붙고 몸에서 방울이 늘어졌다 떨어진다
      for (const v of A.b.live) {
        if (!(v.glueT > 0) || !A.shown(v)) continue; const o = A.at(v), f = clamp(v.glueT / 15, 0, 1); A.floor.lay(o.x, o.z, v.r + 0.32, GOODEEP, 0.55 * f, 0.0126);
        for (let i = 0; i < 4; i++) { const g = i * PI / 2 + v.id, w = (now * 0.9 + i * 0.27 + v.id * 0.13) % 1; fx('puff', o.x + Math.cos(g) * (v.r + 0.08), 0.62 * (1 - w * w) + 0.05, o.z + Math.sin(g) * (v.r + 0.08), [0.075 * f, (0.09 + 0.1 * w) * f, 0.075 * f], i % 2 ? GOO : GOODEEP); }
      }
      // 삼킨 눈덩이: 사라진 자리에서 입으로 휙 빨려 든다
      for (let n = bites.length - 1; n >= 0; n--) {
        const q = bites[n], age = now - q.t0, u = A.b.units[q.id]; if (age > 0.2 || age < 0 || !u || !u.alive) { bites.splice(n, 1); continue; } if (!A.shown(u)) continue;
        const o = A.at(u), k = EASE.in(clamp(age / 0.17, 0, 1)), d = Math.hypot(q.x - o.x, q.z - o.z) || 1, tx = o.x + (q.x - o.x) / d * u.r * 0.6, tz = o.z + (q.z - o.z) / d * u.r * 0.6;
        fx('ball', lerp(q.x, tx, k), lerp(0.62, 0.55, k), lerp(q.z, tz, k), 0.19 * (1 - 0.45 * k));
        for (let i = 1; i < 3; i++) { const j = Math.max(0, k - i * 0.14); fx('puff', lerp(q.x, tx, j), 0.62, lerp(q.z, tz, j), 0.13 - i * 0.035, GOOPALE); }
      }
    },
    start() { gulps.clear(); bites.length = 0; spits.length = 0; },
  });

  // ═════════ 슬라임 영웅: 통통 튀기 ═════════
  // 납작하게 눌렸다가 길쭉하게 튀어 오르고, 꼭대기에서 동그래졌다가 다시 길쭉하게 떨어져 철퍽 퍼진다. 세 번. 뜬 동안은 엔진의 강제 이동(u.forced)에서 때를 읽는다
  // 내려앉은 자리마다 끈적한 풀빛 자국이 남고, 다시 튈 때 자국에서 몸으로 끈끈한 줄이 늘어났다 끊긴다
  const BOING = 0.267, hopsOf = new Map(), marks = [];   // hopsOf: id → { land 마지막으로 내려앉은 때, last 마지막 뜀이었나 }
  add('boing', {
    type: 'flowerHero', sec: 0.3, hit: BOING, walk: true,
    while(u, A) {
      if (u.stun > 0) return -1;
      const f = A.b.boings && A.b.boings.find((o) => o.id === u.id);
      if (f) return f.hop && u.forced === f.hop && u.forced.total > 0 ? BOING + clamp(1 - (u.forced.left - A.V.alpha) / u.forced.total, 0, 0.999) : BOING;
      const h = hopsOf.get(u.id), a = h && h.last ? A.sec() - h.land : -1; return a >= 0 && a < 0.5 ? 200 + a : -1;
    },
    clip(p, t, s, fx) {
      rest(p, SLIME);
      if (t < BOING) { squash(p.B, key(t, [[0, 1], [0.18, 0.52, 'out'], [BOING, 0.56]])); p.E.sy = 0.2; p.W.rz += 14; return; }   // 꾹 눌러 힘을 모은다
      if (t >= 200) { const e = t - 200; squash(p.B, key(e, [[0, 0.5], [0.12, 1.24, 'out'], [0.24, 0.86], [0.35, 1.07], [0.5, 1]])); p.W.rz += key(e, [[0, 22], [0.12, -20, 'out'], [0.3, 8], [0.5, 0]]); p.T.rz += Math.sin(e * 30) * 14 * (1 - e * 2); p.E.sy = e < 0.14 ? 0.2 : 1; return; }   // 마지막 철퍽과 출렁임
      const k = t - BOING, v = Math.cos(k * PI);   // v: 오르는 중 +, 떨어지는 중 -
      squash(p.B, key(k, [[0, 0.5], [0.14, 1.42, 'out'], [0.5, 0.98], [0.84, 1.36, 'in'], [0.95, 1.2], [1, 0.52]]));
      p.B.rz = -v * 13 * Math.sin(k * PI); p.H.rz = v * 6; p.T.rz = v * 18; p.W.rz += -v * 30 + (k < 0.08 || k > 0.95 ? 20 : 0); p.W.rx += 4;
      if (k > 0.25 && k < 0.75) p.E.sy = 0.26; else if (k > 0.9 || k < 0.06) p.E.sy = 0.2;   // 꼭대기에서는 신난 눈
      if (k > 0.04 && k < 0.5) for (let i = 0; i < 3; i++) { const q = span(k, 0.04, 0.5); fx('ball', -0.12 - i * 0.1, -0.1 - q * 0.5 - i * 0.14, (i - 1) * 0.16, 0.09 * (1 - q), i % 2 ? GOO : GOODEEP); }   // 몸에서 떨어지는 방울
    },
    event(e, u, A) {
      if (e.k === 'boing' && e.what === 'cut') { hopsOf.delete(e.id); return; }
      if (e.k !== 'land' || e.skill !== 'boing' || !u) return;
      hopsOf.set(e.id, { land: A.sec(), last: !(e.n > 0) });
      marks.push({ id: e.id, x: e.x, z: e.y, r: e.r, n: e.n, t0: A.sec(), team: u.team, seed: e.x * 3.1 + e.y * 1.7 }); if (marks.length > 12) marks.shift();
    },
    frame(t, A) {
      const now = A.sec(), fx = A.crowd.fx.bind(A.crowd), LIFE = 2.6;
      for (let n = marks.length - 1; n >= 0; n--) {
        const q = marks[n], age = now - q.t0; if (age > LIFE || age < -0.5) { marks.splice(n, 1); continue; } if (age < 0 || !mine(A, q.team, q.x, q.z)) continue;
        const stay = 1 - span(age, LIFE - 0.9, LIFE), pop = EASE.out(span(age, 0, 0.14));
        // 끈적한 자국: 가운데 큰 얼룩 하나와 둘레의 작은 얼룩들. 납작해서 병사를 가리지 않는다
        A.floor.lay(q.x, q.z, q.r * (0.5 + 0.5 * pop), GOO, 0.3 * (1 - span(age, 0, 0.5)), 0.0126);
        fx('ball', q.x, 0.02, q.z, [0.62 * pop * stay, 0.035, 0.52 * pop * stay], GOO, [0, q.seed * 40, 0]); fx('ball', q.x - 0.12, 0.045, q.z - 0.1, [0.16 * stay, 0.02, 0.09 * stay], GOOPALE, [0, 30, 0]);
        for (let i = 0; i < 6; i++) { const g = i / 6 * PI * 2 + q.seed, d = 0.55 + hash(i + q.seed) * 0.55, w = (0.13 + hash(i * 5 + 1) * 0.13) * pop * stay; fx('ball', q.x + Math.cos(g) * d, 0.02, q.z + Math.sin(g) * d, [w * 1.25, 0.03, w], i % 2 ? GOO : GOODEEP, [0, -g * DEG, 0]); }
        // 내려앉는 순간 튀는 방울
        if (age < 0.36) { const e = age / 0.36; for (let i = 0; i < 9; i++) { const g = i / 9 * PI * 2 + q.seed * 2, h = 0.6 + hash(i + 11) * 0.7; fx('ball', q.x + Math.cos(g) * (0.3 + EASE.out(e) * q.r * 0.75 * h), 0.08 + (e * 2.2 - e * e * 2.2) * 0.75 * h, q.z + Math.sin(g) * (0.3 + EASE.out(e) * q.r * 0.75 * h), 0.1 * (1 - e * 0.7) * h, i % 3 ? GOO : GOOPALE); } }
        // 다시 튀어 오를 때 늘어나는 끈끈한 줄 둘(0.2초 뒤 끊긴다)
        const u = A.b.units[q.id]; if (q.n > 0 && age < 0.2 && u && u.alive && A.shown(u)) { const o = A.at(u), up = 1.5 * Math.sin(clamp(age / 0.33, 0, 1) * PI); for (const w of [-0.2, 0.2]) { const x1 = lerp(q.x, o.x, 0.9) + w, y1 = Math.max(0.1, up * 0.9), dx = x1 - (q.x + w), dz = o.z - q.z, len = Math.hypot(dx, y1, dz); fx('rope', q.x + w + dx / 2, y1 / 2, q.z + dz / 2, [len, 0.07 * (1 - age / 0.2), 0.07 * (1 - age / 0.2)], GOO, [0, Math.atan2(-dz, dx) * DEG, Math.atan2(y1, Math.hypot(dx, dz)) * DEG]); } }
      }
    },
    start() { hopsOf.clear(); marks.length = 0; },
  });

  // ═════════ 불여우 영웅: 불꼬리 질주 ═════════
  // 몸을 땅에 닿을 듯 낮추고 귀를 눕힌 채 내달린다. 두 꼬리를 뒤로 모아 불을 길게 끈다. 지나간 줄에는 불길이 뒤따라 일었다가 잦아들고, 끝에서는 미끄러지며 선다
  const FOX = ['B', 'H', 'A', 'L', 'KR', 'KL', 'S', 'N', 'X', 'FR', 'FL'], DASH = 0.133, RUN = 0.333, dashes = new Map(), streaks = [];
  add('tailDash', {
    type: 'fireHero', sec: DASH + RUN + 0.34, hit: DASH, walk: true, while: after('tailDash', DASH, DASH + RUN + 0.34, true),
    dress(u, look, A) {   // 뛰어넘기의 높은 포물선을 낮춘다: 땅을 스치듯 달린다
      const d = dashes.get(u.id); if (!d) return; const a = (A.sec() - d.t0) / d.sec; if (a >= 1.2) { dashes.delete(u.id); return; } if (a > 0 && a < 1 && look.y > 0) look.y = Math.max(0, look.y - 1.5 * Math.sin(a * PI) * 0.86);
    },
    clip(p, t, s, fx) {
      rest(p, FOX);
      const on = key(t, [[0, 0], [0.1, 0.55, 'out'], [DASH, 1, 'in'], [DASH + RUN, 1], [DASH + RUN + 0.16, 0, 'out']]), brake = key(t, [[DASH + RUN - 0.03, 0], [DASH + RUN + 0.06, 1, 'out'], [DASH + RUN + 0.34, 0]]), go = span(t, DASH, DASH + RUN), w = t * 52;
      p.B.rz = -60 * on + brake * 20; p.B.y = 0.02 - on * 0.03 + brake * 0.02; p.B.x = on * 0.12 - brake * 0.1; p.H.rz = 46 * on - brake * 10; p.H.y = -0.02 * on;
      for (const [o, l] of [[p.KR, 0], [p.KL, PI]]) { const q = Math.cos(w - l) * on; o.x = q * 0.16; o.rz = 30 * on - q * 34 + brake * 40; o.y = Math.max(0, -Math.sin(w - l)) * 0.07 * on; }
      for (const [o, z] of [[p.A, 1], [p.L, -1]]) { o.rz = 124 * on - brake * 40; o.x = -0.05 * on; o.y = 0.03 * on; o.z = z * 0.02 * on; }
      p.FR.rx += 8 * on; p.FL.rx -= 8 * on; p.FR.rz += 46 * on - brake * 20; p.FL.rz += 46 * on - brake * 20;   // 귀를 뒤로 눕힌다
      const close = -34 * on + brake * 26; p.S.ry += close; p.N.ry -= close; for (const b of ['S', 'N']) { p[b].rz += 66 * on + Math.sin(w * 0.5 + (b === 'S' ? 0 : 1.6)) * 5 * on - brake * 30; } p.X.rz += 20 * on;
      for (const b of ['KR2', 'KL2']) if (p[b]) size(p[b], 1 + 0.9 * on);   // 꼬리 끝의 불이 커진다
      if (on < 0.3 || t > DASH + RUN + 0.1) { if (brake > 0.1) for (let i = 0; i < 4; i++) { const e = 1 - brake; fx('puff', 0.3 + e * 0.3 + i * 0.08, 0.06 + e * 0.12, (i - 1.5) * 0.16, 0.11 * brake, i % 2 ? CORE : FIRE); } return; }
      // 꼬리에서 뒤로 길게 끌리는 불: 누운 불꽃 겹 셋과 붉은 심. 달리는 동안 길어진다
      const L = (0.7 + 1.3 * go) * on, f = 1 + 0.12 * Math.sin(t * 61);
      for (const z of [-0.13, 0.13]) { const R = [Math.sin(t * 40 + z * 9) * 5, 0, 86 + Math.sin(t * 33 + z * 20) * 5]; for (const [tall, wide] of SHEETS) fx('flame', -0.52, 0.36, z, [0.36 * wide, L * tall * f, 0.36 * wide], GLOW, R); fx('flameCore', -0.56, 0.36, z, [0.15, L * 0.52 * f, 0.15], EMBER, R); }
      for (let i = 0; i < 5; i++) { const q = (t * 6 + i / 5) % 1; fx('puff', -0.7 - q * L * 0.9, 0.32 + Math.sin(i * 2.3) * 0.16 + q * 0.2, Math.sin(i * 1.9) * 0.24, 0.075 * (1 - q), i % 2 ? CORE : FIRE); }   // 불티
    },
    event(e, u, A) {
      if (!u) return;
      if (e.k === 'line' && e.kind === 'tailDash') { fired(e.id, 'tailDash', A); streaks.push({ id: e.id, x: e.x, z: e.y, dx: e.dx, dz: e.dy, len: e.r, w: e.w, t0: A.sec(), team: u.team, at: A.b.now }); if (streaks.length > 6) streaks.shift(); return; }
      if (e.k === 'dash' && e.kind === 'jump' && u.type === 'fireHero') { const q = streaks[streaks.length - 1]; if (q && q.id === e.id && q.at === A.b.now) dashes.set(e.id, { t0: A.sec(), sec: Math.max(0.2, e.t / SPS) }); }
    },
    frame(t, A) {
      const now = A.sec(), fx = A.crowd.fx.bind(A.crowd), LIFE = 1.3;
      for (let n = streaks.length - 1; n >= 0; n--) {
        const q = streaks[n], age = now - q.t0; if (age > LIFE || age < -0.5) { streaks.splice(n, 1); continue; } if (age < 0) continue;
        const m = Math.max(4, Math.round(q.len / 0.55)), lean = Math.atan2(-q.dz, q.dx) * DEG;
        for (let i = 0; i < m; i++) {
          const d = (i + 0.5) / m * q.len, a = age - d / q.len * RUN; if (a < 0) break; const x = q.x + q.dx * d, z = q.z + q.dz * d; if (!mine(A, q.team, x, z)) continue;
          const k = span(a, 0, LIFE - RUN), side = (i % 2 ? 1 : -1) * 0.16, up = clamp(a / 0.06, 0, 1) * (1 - k) ** 1.5;
          A.floor.lay(x, z, q.w * 0.42, GLOW, 0.26 * (1 - k), 0.0124);   // 지나간 줄
          flameOn(fx, x - q.dz * side, 0.03, z + q.dx * side, 1.0 * up, now, i + q.id, GLOW, EMBER, [0, lean, 40 * (1 - k) + Math.sin(now * 9 + i) * 6]);   // 달려간 쪽의 반대로 누운 불길
        }
      }
    },
    start() { dashes.clear(); streaks.length = 0; },
  });

  // ═════════ 불여우 영웅: 여우불 ═════════
  // 앞발을 치켜들면 그 위에 파란 여우불이 맺혀 자라고(0.3초), 앞으로 휙 뿌린다. 여우불은 꼬리를 끌며 날아가 고른 자리에서 파랗게 터진다
  // 불씨가 붙어 있던 적의 몸에서는 터진 불씨 수만큼 큰 파란 불이 솟고, 그 수만큼의 작은 여우불이 튀어 오른다
  const FOXFIRE = 0.3, bursts = [];
  // 파란 불은 눈밭에서 옅어 보이므로 겉불을 두 번 겹치고 심을 굵게 한다
  const seared = window.HeroKit.seared = new Set();   // 여우불에 데어 치유가 막힌 병사의 id. 화면 본체는 이들에게 얼음판을 깔지 않는다
  const wisp = (fx, x, y, z, h, t, seed, rot) => {
    if (h < 0.04) return; const f = 1 + 0.16 * Math.sin(t * 17 + seed * 9) + 0.09 * Math.sin(t * 29 + seed * 5), lean = rot || [Math.sin(t * 5 + seed * 4) * 7, 0, -Math.sin(t * 7 + seed * 6) * 9], w = 0.22 + h * 0.46;
    for (let n = 0; n < 2; n++) for (const [tall, wide] of SHEETS) fx('flame', x, y, z, [w * wide, (h * 1.05 + 0.12) * tall * f, w * wide], WISP, lean);
    fx('flameCore', x, y + 0.02, z, [w * 0.52, (h * 0.6 + 0.06) * f, w * 0.52], WISPCORE, lean); fx('flameCore', x, y + 0.03, z, [w * 0.24, (h * 0.3 + 0.04) * f, w * 0.24], WISPPALE, lean);
  };
  add('foxFire', {
    type: 'fireHero', sec: 0.95, hit: FOXFIRE, while: after('foxFire', FOXFIRE, 0.95),
    clip(p, t, s, fx) {
      const up = key(t, [[0, 0], [0.16, 1, 'out'], [FOXFIRE - 0.03, 1.1], [FOXFIRE + 0.07, -0.55, 'in'], [0.6, -0.3], [0.95, 0]]), hold = key(t, [[0, 0], [0.16, 1, 'out'], [FOXFIRE, 1], [FOXFIRE + 0.08, 0]]), toss = key(t, [[FOXFIRE - 0.02, 0], [FOXFIRE + 0.08, 1, 'out'], [0.95, 0]]);
      p.A.rz += up * 118; p.A.y += hold * 0.1; p.A.z += hold * 0.05; p.A.rx -= hold * 24; p.L.rz += hold * 20 - toss * 30; p.L.z -= hold * 0.04;
      p.B.rz += hold * 9 - toss * 16; p.B.x += toss * 0.1 - hold * 0.04; p.B.y += hold * 0.03; squash(p.B, 1 + hold * 0.05 - toss * 0.06); p.H.rz += hold * 13 - toss * 6; p.H.rx += hold * 5;
      p.FR.rx += hold * -8 + toss * 12; p.FL.rx -= hold * -8 + toss * 12; p.FR.rz += toss * 16; p.FL.rz += toss * 16;
      const wide = hold * 20 - toss * 8; p.S.ry += wide; p.N.ry -= wide; p.S.rx -= hold * 16; p.N.rx += hold * 16; for (const b of ['KR2', 'KL2']) if (p[b]) size(p[b], 1 + hold * 0.3);
      if (toss > 0.3) p.E.sy = 0.3;
      if (t < FOXFIRE + 0.02) {   // 앞발 위에 맺힌 여우불과 둘레를 도는 작은 불씨 셋
        const g = key(t, [[0.04, 0], [0.2, 0.8, 'out'], [FOXFIRE, 1.1], [FOXFIRE + 0.02, 0.6]]), at = [0.12, 0.92 + hold * 0.06, 0.32];
        wisp(fx, at[0], at[1], at[2], 0.85 * g, t, 3);
        for (let i = 0; i < 3; i++) { const c = t * 13 + i * PI * 2 / 3; fx('puff', at[0] + Math.cos(c) * 0.3 * g, at[1] + 0.2 + Math.sin(c * 1.3) * 0.06, at[2] + Math.sin(c) * 0.3 * g, 0.06 * g, i % 2 ? WISP : WISPCORE); }
      }
    },
    event(e, u, A) {
      if (e.k === 'lob' && u && u.type === 'fireHero') { fired(e.id, 'foxFire', A); return; }
      if (e.k !== 'foxFire') return;
      for (const id of e.burnt || []) seared.add(id);
      bursts.push({ x: e.x, z: e.y, r: e.r, team: e.team, t0: A.sec(), pops: e.ids.map((id, i) => ({ id, n: e.ns[i] || 0 })).filter((o) => o.n > 0), seed: e.x * 2.3 + e.y }); if (bursts.length > 6) bursts.shift();
    },
    frame(t, A) {
      const now = A.sec(), fx = A.crowd.fx.bind(A.crowd), b = A.b;
      // 날아가는 여우불: 화면 본체가 그리는 불빛 공을 밝은 속으로 덮고 파란 불로 감싼다. 지나온 길에 작은 불이 줄지어 따라온다
      for (const s of b.shells) {
        if (s.kind !== 'foxFire') continue; const k = clamp((s.dur - s.t + A.V.alpha) / s.dur, 0, 1), d = Math.hypot(s.x - s.sx, s.y - s.sy), at = (q) => [lerp(s.sx, s.x, q), 1.1 * (1 - q) + Math.sin(q * PI) * (2 + d * 0.22), lerp(s.sy, s.y, q)], [x, h, z] = at(k);
        if (!mine(A, s.team, x, z)) continue; const [x0, h0, z0] = at(Math.max(0, k - 0.04)), yaw = Math.atan2(-(z - z0), x - x0) * DEG, tilt = 90 + Math.atan2(h - h0, Math.hypot(x - x0, z - z0) || 0.001) * DEG;
        fx('puff', x, h, z, 0.43, WISPCORE); fx('puff', x + (x - x0) * 0.3, h + (h - h0) * 0.3, z + (z - z0) * 0.3, 0.3, WISPPALE); wisp(fx, x, h, z, 1.15, now, s.id, [0, yaw, tilt]);
        for (let i = 1; i < 6; i++) { const q = k - i * 0.055; if (q <= 0) break; const [ax, ah, az] = at(q); if (mine(A, s.team, ax, az)) wisp(fx, ax, ah - 0.1, az, 0.42 - i * 0.055, now, i + s.id); }
      }
      // 데인 적(치유가 막힘): 발밑이 여우불 색으로 일렁이고 작은 불이 핀다. 얼음판(찬바람) 대신이다
      for (const id of seared) {
        const v = b.units[id]; if (!v || !v.alive || !(v.chill > 0 || v.pChill > 0)) { seared.delete(id); continue; } if (!A.shown(v)) continue; const o = A.at(v), f = clamp(v.chill / 15, 0, 1);
        A.floor.lay(o.x, o.z, v.r + 0.3, WISPCORE, (0.42 + 0.1 * Math.sin(now * 9 + id)) * f, 0.0125);
        for (let i = 0; i < 3; i++) { const g = i * PI * 2 / 3 + id + now * 0.7; wisp(fx, o.x + Math.cos(g) * (v.r + 0.16), 0.05, o.z + Math.sin(g) * (v.r + 0.16), 0.34 * f, now, i + id); }
      }
      for (let n = bursts.length - 1; n >= 0; n--) {
        const q = bursts[n], age = now - q.t0; if (age > 1.3 || age < -0.5) { bursts.splice(n, 1); continue; } if (age < 0) continue;
        if (mine(A, q.team, q.x, q.z)) {   // 떨어진 자리: 파란 빛이 범위만큼 번지고 불 고리가 솟았다 꺼진다
          const k = span(age, 0, 0.85), o = EASE.out(span(age, 0, 0.18)), up = Math.min(1, age / 0.06) * (1 - k) ** 1.2;
          if (k < 1) { A.floor.lay(q.x, q.z, q.r * o, WISP, 0.34 * (1 - k), 0.0127); wisp(fx, q.x, 0.03, q.z, 2.0 * up, now, q.seed); for (let i = 0; i < 10; i++) { const g = i / 10 * PI * 2 + q.seed; wisp(fx, q.x + Math.cos(g) * q.r * 0.82 * o, 0.03, q.z + Math.sin(g) * q.r * 0.82 * o, (0.75 + 0.3 * hash(i)) * up, now, i + q.seed); } }
        }
        // 불씨가 붙어 있던 적마다: 터진 겹 수만큼 큰 불기둥과 튀어 오르는 작은 여우불
        for (const pop of q.pops) {
          const v = b.units[pop.id]; if (!v || !A.shown(v)) continue; const o = A.at(v), a = age - 0.08, k = span(a, 0, 1.0); if (a < 0 || k >= 1) continue;
          const n2 = Math.min(pop.n, 8), up = Math.sin(Math.min(1, k * 3.2) * PI / 2) * (1 - k) ** 1.2, e = EASE.out(k);
          A.floor.lay(o.x, o.z, v.r + 0.2 + 0.1 * n2, WISP, 0.45 * (1 - k), 0.0129); wisp(fx, o.x, 0.3, o.z, (0.6 + 0.5 * n2) * up, now, pop.id);
          for (let i = 0; i < n2; i++) { const g = i / n2 * PI * 2 + pop.id, h = 0.7 + hash(i + pop.id) * 0.5; wisp(fx, o.x + Math.cos(g) * (0.25 + e * (0.5 + 0.09 * n2) * h), 0.5 + (e * 1.5 - k * k * 0.9) * h * (0.7 + 0.08 * n2), o.z + Math.sin(g) * (0.25 + e * (0.5 + 0.09 * n2) * h), 0.36 * (1 - k), now, i + pop.id); }
        }
      }
    },
    start() { bursts.length = 0; seared.clear(); },
  });
})();
