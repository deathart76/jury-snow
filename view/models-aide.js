// 부관으로만 나오는 모형. 전장의 병사가 아니다: 인간 진영의 군인, 장교 모자를 쓴 펭귄
(function () {
  'use strict';
  const T = THREE, M = window.SnowModels, PI = Math.PI, RAD = PI / 180;
  const OLIVE = '#7d8a55', DEEP = '#626e40', SKIN = '#f6c9a3', HAIR = '#6b4027';
  M.define('soldier', {
    variant: true, name: '군인', top: 1.24, period: 0.36,
    rig: { H: [0, 0.55, 0], A: [0, 0.46, 0.24], L: [0, 0.46, -0.24], T: [0, 0.86, 0] }, dur: { attack: 0.6, skill: 1 },
    build(k) {
      const c = [0.02, 0.73, 0], r = 0.32, on = (az, el, out = 1) => { const a = az * RAD, e = el * RAD; return [c[0] + Math.cos(e) * Math.cos(a) * r * out, c[1] + Math.sin(e) * r * 0.94 * out, c[2] + Math.cos(e) * Math.sin(a) * r * out]; };
      const stick = (g, paint, az, el, out) => k.add(g.rotateZ(el * RAD).rotateY(-az * RAD), paint, on(az, el, out));
      // 군화와 군복: 깃, 가슴 주머니 둘, 비스듬한 어깨끈. 끈과 완장은 부대 색이다
      for (const z of [-1, 1]) k.on(z > 0 ? 'KR' : 'KL').add(k.ball(0.1, [1.35, 0.62, 0.92], 10), '#4a3a2c', [0.05, 0.065, z * 0.12]);
      k.on('B').add(k.lathe([[0, 0.08], [0.2, 0.09], [0.25, 0.17], [0.262, 0.3], [0.235, 0.42], [0.15, 0.5], [0, 0.51]], 24).scale(0.94, 1, 1.05), OLIVE);
      k.add(k.flatRing(0.247, 0.024, 26).scale(0.96, 1, 1.06), DEEP, [0, 0.215, 0]).add(k.box(0.03, 0.055, 0.075, 0.012), 'gold', [0.25, 0.215, 0]);
      for (const z of [-1, 1]) { k.add(k.box(0.035, 0.085, 0.105, 0.016), DEEP, [0.232, 0.335, z * 0.115], [0, -z * 26, 8]).add(k.box(0.045, 0.03, 0.115, 0.012), OLIVE, [0.234, 0.378, z * 0.113], [0, -z * 26, 8]); k.add(k.box(0.1, 0.035, 0.11, 0.016), DEEP, [0.125, 0.487, z * 0.085], [z * 24, -z * 34, -24]); }
      k.add(k.ring(0.27, 0.021, 34).scale(1, 1, 1).rotateY(PI / 2), 'P', [0, 0.32, 0], [46, 0, 0]);
      // 팔과 맨손, 완장
      for (const [b, z] of [['A', 1], ['L', -1]]) k.on(b).add(k.sweep([[0, 0.44, z * 0.19], [0.04, 0.35, z * 0.29], [0.12, 0.27, z * 0.29]], [0.075, 0.07, 0.062], { steps: 7, round: 9 }), OLIVE).add(k.ring(0.072, 0.022, 14).rotateX(PI / 2), 'P', [0.03, 0.365, z * 0.275], [z * -28, 0, 0]).add(k.ball(0.066, [1, 1, 0.9], 9), SKIN, [0.15, 0.24, z * 0.285]);
      // 얼굴: 살빛 머리, 둥근 코, 웃는 입, 귀, 갈색 앞머리와 눈썹
      k.on('H').add(k.ball(r, [1, 0.94, 1], 18), SKIN, c).add(k.tube(0.1, 0.11, 0.1, 12), SKIN, [0, 0.5, 0]);
      k.face({ c, r, mouth: 'beak', eye: 0.95, up: -3 });
      stick(k.ball(0.042, [0.8, 0.9, 1.1], 9), '#eeb48c', 0, -6, 1.01); stick(k.ring(0.07, 0.0095, 14, PI * 0.7).rotateZ(PI * 1.15).rotateY(PI / 2), 'ink', 0, -13, 0.99);
      for (const z of [-1, 1]) { k.add(k.ball(0.062, [0.7, 1.1, 0.5], 8), SKIN, [0, 0.7, z * 0.32]); stick(k.box(0.026, 0.03, 0.095, 0.013).rotateX(-z * 6 * RAD), HAIR, z * 25, 19, 1.0); }
      for (const [az, el, s] of [[-52, 24, 0.085], [-28, 32, 0.075], [0, 33, 0.08], [28, 32, 0.075], [52, 24, 0.085]]) stick(k.ball(s, [0.5, 0.75, 1.1], 7), HAIR, az, el, 0.96);
      // 철모: 둥근 몸통과 앞뒤로 나온 챙, 앞의 고리판, 턱끈
      const tilt = [0, 0, 13];
      k.on('T').add(k.dome(0.375, [1, 0.88, 1], 18), OLIVE, [-0.035, 0.875, 0], tilt).add(k.flatRing(0.375, 0.034, 30).scale(1.04, 1, 1), DEEP, [-0.035, 0.88, 0], tilt).add(k.box(0.05, 0.13, 0.13, 0.02), DEEP, [0.27, 1.085, 0], [0, 0, 41]).add(k.box(0.05, 0.075, 0.075, 0.012), OLIVE, [0.281, 1.09, 0], [0, 0, 41]);
      for (const z of [-1, 1]) k.add(k.ball(0.04, [1, 1, 0.6], 8), DEEP, [-0.03, 0.88, z * 0.38]);
      k.on('H').add(k.ring(0.318, 0.013, 26, PI).rotateZ(PI).rotateY(PI / 2), DEEP, [0.06, 0.74, 0], [0, 0, 12]).add(k.box(0.05, 0.035, 0.1, 0.014), DEEP, [0.115, 0.43, 0], [0, 0, 12]);
    },
    attack() {}
  });

  // 펭귄 스파이에게서 중절모를 벗기고 장교 모자를 씌운다. 나머지 몸과 움직임은 그대로다
  const scout = M.UNITS.scout;
  M.define('officer', Object.assign({}, scout, {
    id: 'officer', variant: true, name: '장교 펭귄', top: 1.24,
    build(k) {
      const on = k.on, add = k.add; let bone = '';
      k.on = (b) => { bone = b; on(b); return k; }; k.add = (...a) => { if (bone !== 'T') add(...a); return k; };
      try { scout.build(k); } finally { k.on = on; k.add = add; }
      const at = [-0.03, 0.9, 0], tilt = [0, 0, 9];
      k.on('T').add(k.lathe([[0, 0], [0.245, 0], [0.25, 0.08], [0.335, 0.17], [0.32, 0.215], [0.2, 0.245], [0, 0.25]], 26), 'P', at, tilt).add(k.flatRing(0.25, 0.028, 26), 'trim', [at[0], at[1] + 0.045, 0], tilt).add(k.ball(0.2, [0.85, 0.13, 1.12], 14), 'ink', [0.165, 0.925, 0], [0, 0, -12]).add(k.star(0.07, 0.03), 'gold', [0.262, 1.075, 0], [0, 0, 32]);
    }
  }));
})();
