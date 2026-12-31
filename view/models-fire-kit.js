// Jury Snow! 불꽃 진영 모형의 공통 틀. view/models.js 다음, view/models-fire.js 앞에 읽는다. 전역 이름은 window.SnowFireKit 하나.
// 뜻: 불꽃 진영은 "불을 든 숯 사람"이 아니라 "옷을 입은 불꽃"으로 보여야 한다. 몸매·소품·동작·맞는 때는 그대로 두고 세 가지만 바꾼다.
//  1) 몸 색: 숯빛(CHAR) 몸과 머리를 불의 노랑(FIRE)으로, 얼굴판과 배를 속불(CORE)로 칠한다. 숯색은 발받침과 소품에만 남긴다. 몸통은 불투명하다.
//  2) 불꽃 머리: 모자·두건을 띠로 줄이고, 정수리에 단단한 노란 밑동(tuft)을 작게 올린 뒤 그 위에 반투명 불꽃(blaze)을 after 에서 얹는다.
//     반투명 불꽃은 models.js 의 fx('flame')(겹칠수록 짙어지는 물방울)와 fx('flameCore')(붉은 심)이고, 머리 위 불길 게이지(battle-tribe.js 의 flame)와 같은 것이다.
//     그래서 flameAt 을 머리칼의 밑동(hairAt)에 두면 게이지가 머리칼이 자라는 것처럼 한 덩어리로 이어진다.
//  3) 소품의 불(횃불, 풍등 속불)도 같은 효과(lick)로 그린다.
// 지킬 것: 병사 한 명이 after 에서 그리는 효과 도형은 다섯 개까지(머리칼 3 = 겹 둘 + 심, 소품 2 = 겹 하나 + 심). 주황·빨강을 몸에 고정색으로 칠하지 않는다.
//
// 쓰는 법
//   const F = window.SnowFireKit, HEADC = [0.02, 0.62, 0], HEADR = 0.2, SY = 0.96;
//   M.define('id', { flameAt: F.hairAt(HEADC, HEADR, SY), ...
//     build(k) { k.on('H').add(k.ball(HEADR, [1, SY, 1], 12), F.FIRE, HEADC);   // 머리는 FIRE, 얼굴판은 F.CORE
//       F.band(k, HEADC, HEADR, SY); F.tuft(k, HEADC, HEADR, SY); ... },          // 모자 대신 부대 색 띠 + 머리칼 밑동(둘 다 지금 마디에 붙는다)
//     after(p, time, s, fx) { F.blaze(p, time, s, fx, F.hairAt(HEADC, HEADR, SY), HEADR * 2, HEADR * 3, M.UNITS.id.rig, 3); },   // 너비, 높이(칸), 마디 자리, 겹 수(소품의 불이 있으면 2)
//   });
//   연기: F.smoke(fx, [x, y, z], time, s) — 굴뚝·자루처럼 불 대신 연기가 어울리는 곳(덩이 둘).
//   소품의 불: F.lick(fx, F.carry(p, rig, ['X', 'A'], [x, y, z]), 너비, 높이, time, seed, { sheets: 1 }) — 마디를 안쪽부터 적는다(몸 B 는 저절로 더한다).
// 주의: 머리칼은 모자가 있던 높이 안에 넣는다(키가 10% 넘게 커지지 않게). 부대 색이 줄면 띠를 굵게 하거나 목·어깨에 천을 더한다. 얼굴 앞으로 불꽃이 내려오지 않게 밑동은 정수리 조금 뒤에 둔다.
window.SnowFireKit = (() => {
  'use strict';
  const FIRE = '#ffe27a', CORE = '#fffbe6', GLOW = '#ffcf33', EMBER = '#ff5224', WICK = '#ff5a26!', RAD = Math.PI / 180; // GLOW·EMBER 는 반투명 불꽃의 겹과 심(게이지와 같은 색)
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // 머리칼 밑동의 자리(정수리 조금 뒤). flameAt 과 blaze 가 함께 쓴다
  const hairAt = (c, r, sy = 1) => [c[0] - r * 0.12, c[1] + r * sy * 0.86, c[2]];
  // 단단한 심지(붉은 주황, 테두리 없음 — 사용자 지시): 정수리에서 솟아 끝이 뒤로 말린 작은 줄기. 게이지가 0 이고 효과가 꺼져도 머리끝이 뾰족하다
  const tuft = (k, c, r, sy = 1, s = 1, round = 8) => { const a = hairAt(c, r, sy); return k.add(k.sweep([[a[0] + r * 0.04, a[1] - r * 0.2], [a[0] + r * 0.1, a[1] + r * 0.3 * s], [a[0] - r * 0.04, a[1] + r * 0.72 * s], [a[0] - r * 0.3 * s, a[1] + r * 1.02 * s]], [r * 0.6 * s, r * 0.5 * s, r * 0.26 * s, 0.012], { steps: round - 1, round }).translate(0, 0, a[2]), WICK); };
  // 이마 위의 부대 색 띠: 모자·두건 자리에 두른다. up 은 머리 가운데에서 띠까지의 높이(머리 반지름의 배), w 는 띠의 굵기(칸)
  const band = (k, c, r, sy = 1, { up = 0.5, w = r * 0.2, tilt = 0 } = {}) => k.add(k.flatRing(r * Math.sqrt(1 - up * up) * 1.02, w, 22).scale(1, 1.25, 1), 'P', [c[0], c[1] + r * sy * up, c[2]], [0, 0, tilt]);
  // 마디 자세를 거쳐 점 v 가 지금 있는 자리. bones 는 안쪽 마디부터(예: ['X', 'A']). 몸(B)은 늘 마지막에 더한다
  const one = (o, c, v) => {
    let x = (v[0] - c[0]) * o.sx, y = (v[1] - c[1]) * o.sy, z = (v[2] - c[2]) * o.sz, a = o.rx * RAD, u, C = Math.cos(a), S = Math.sin(a);
    u = y * C - z * S; z = y * S + z * C; y = u; a = o.rz * RAD; C = Math.cos(a); S = Math.sin(a); u = x * C - y * S; y = x * S + y * C; x = u; a = o.ry * RAD; C = Math.cos(a); S = Math.sin(a); u = x * C + z * S; z = -x * S + z * C; x = u;
    return [x + c[0] + o.x, y + c[1] + o.y, z + c[2] + o.z];
  };
  const ZERO = [0, 0, 0], carry = (p, rig, bones, v) => { for (const b of bones) v = one(p[b], rig[b] || ZERO, v); return one(p.B, rig.B || ZERO, v); };
  // 반투명 불꽃 한 송이: 밑동이 at. sheets 겹(1~3) + 심 하나. lean 은 뒤로 눕는 각(도)
  const SHEETS = [[1, 1], [0.8, 0.8], [0.62, 0.6]];
  const lick = (fx, at, w, h, time, seed = 0, { sheets = 2, lean = 0, core = true } = {}) => {
    if (h < 0.03 || w < 0.02) return; const f = 1 + 0.13 * Math.sin(time * 17 + seed * 9) + 0.07 * Math.sin(time * 29 + seed * 5), rot = [Math.sin(time * 5 + seed * 4) * 6, 0, lean - Math.sin(time * 7 + seed * 6) * 8];
    for (let i = 0; i < sheets; i++) fx('flame', at[0], at[1], at[2], [w * SHEETS[i][1], h * SHEETS[i][0] * f, w * SHEETS[i][1]], GLOW, rot);
    if (core) fx('flameCore', at[0], at[1] + 0.01, at[2], [w * 0.34, h * 0.42 * f, w * 0.34], EMBER, rot);
  };
  // 불꽃 머리칼: after(p, time, s, fx) 에서 부른다(always 는 공격·스킬 자세보다 먼저라 크게 움직일 때 불이 떨어진다). 가만히 있으면 끝이 일렁이고, 움직이면 뒤로 흐르고, 쓰러지면 "피식" 줄어 꺼지며 연기 한 줄이 오른다
  const blaze = (p, time, s, fx, at, w, h, rig = {}, sheets = 2) => {
    const dead = s.clip === 'die', t = s.t || 0, seed = s.seed || 0;
    if (dead) { // 0.22초 만에 꺼지고, 그 자리에서 잿빛 연기(smoke) 덩이 둘이 오른다
      const k = clamp(t / 0.22, 0, 1), q = carry(p, rig, [], at); if (k < 1) lick(fx, q, w * (1 - k * 0.6), h * (1 - k) * (1 - k), time, seed, { sheets: 1, core: k < 0.5 });
      if (t > 0.12 && t < 0.95) for (let i = 0; i < 2; i++) { const u = clamp((t - 0.12 - i * 0.14) / 0.6, 0, 1); if (u > 0 && u < 1) { const r = 0.16 * Math.sin(u * Math.PI) + 0.01; fx('smoke', at[0] - 0.05 + Math.sin(u * 5 + i) * 0.05, at[1] * 0.8 + u * 0.6, at[2], [r, r, r], i ? '#8a8594' : '#a9a3b3'); } }
      return;
    }
    const moving = s.clip === 'move' || s.moving, q = carry(p, rig, ['H'], at);
    lick(fx, q, w, h, time, seed, { sheets, lean: (moving ? 30 : 0) + p.B.rz * 0.5 });
  };
  // 연기: 굴뚝·자루에서 피어올라 뒤로 흐르며 커졌다가 흩어진다. n 덩이(효과 도형 n 개). 쓰러지면 그친다
  const smoke = (fx, at, time, s, { n = 2, r = 0.16, rise = 0.5, hex = ['#8a8594', '#a9a3b3'] } = {}) => {
    if (s.clip === 'die') return; const back = s.moving || s.clip === 'move' ? 1 : 0.5;
    for (let i = 0; i < n; i++) { const q = (time * 0.5 + i / n + (s.seed || 0)) % 1, R = r * Math.sin(Math.PI * Math.pow(q, 0.75)); fx('smoke', at[0] - back * q * (0.3 + q * 0.4) + Math.sin(time * 1.7 + i * 2.1) * 0.05 * q, at[1] + q * rise, at[2] + Math.sin(time * 1.3 + i) * 0.07 * q, [R, R * 0.92, R], hex[i % hex.length]); }
  };
  return { FIRE, CORE, GLOW, EMBER, WICK, hairAt, tuft, band, carry, lick, blaze, smoke };
})();
