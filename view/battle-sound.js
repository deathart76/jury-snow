// 소리. 파일을 읽지 않고 그 자리에서 만든다. 첫 누름 뒤에만 켜진다(브라우저 규칙).
(function (G) {
  'use strict';
  let ctx = null, out = null, noise = null;
  const last = {};
  function wake() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ctx = new A(); out = ctx.createGain(); out.gain.value = 0.32;
    const press = ctx.createDynamicsCompressor(); out.connect(press); press.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  // 음 하나: 높이 a → b
  function tone(a, b, len, vol, type = 'sine', wait = 0) {
    const t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02);
  }
  // 눈 소리: 걸러 낸 잡음
  function puff(freq, len, vol, q = 0.8) {
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.playbackRate.value = 0.8 + Math.random() * 0.4; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.4), t + len); f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + len);
  }
  // [같은 소리의 최소 간격(초), 만들기]
  const S = {
    move: [0.05, () => { tone(520, 700, 0.07, 0.22, 'triangle'); }], attack: [0.05, () => { tone(420, 300, 0.07, 0.24, 'square'); tone(620, 420, 0.08, 0.14, 'triangle', 0.06); }],
    pick: [0.04, () => tone(880, 980, 0.04, 0.12, 'triangle')], no: [0.2, () => tone(210, 160, 0.12, 0.2, 'triangle')], skill: [0.08, () => { tone(520, 1040, 0.16, 0.2, 'triangle'); }],
    throw: [0.07, () => puff(1500, 0.07, 0.10)], hit: [0.05, () => puff(900, 0.09, 0.22)], ting: [0.12, () => tone(1900, 1500, 0.07, 0.05, 'triangle')], rock: [0.1, () => { puff(2600, 0.06, 0.3); puff(700, 0.12, 0.26); tone(330, 120, 0.07, 0.2, 'triangle'); }], thump: [0.06, () => { puff(420, 0.13, 0.35); tone(150, 80, 0.1, 0.25); }],
    ice: [0.08, () => { tone(2300, 900, 0.09, 0.10, 'sawtooth'); puff(3200, 0.08, 0.18); }], boom: [0.08, () => { puff(300, 0.45, 0.9, 0.5); tone(120, 42, 0.35, 0.6); }], ram: [0.06, () => { puff(260, 0.22, 0.7, 0.6); tone(190, 60, 0.18, 0.4); }],
    down: [0.06, () => { tone(620, 170, 0.22, 0.16, 'triangle'); puff(700, 0.2, 0.2); }], heal: [0.25, () => tone(980, 1320, 0.1, 0.04)], tick: [0.4, () => tone(1250, 1200, 0.03, 0.14, 'square')], spray: [0.22, () => puff(1100, 0.3, 0.12, 0.4)],
    alarm: [1.5, () => { tone(740, 740, 0.1, 0.22, 'square'); tone(560, 560, 0.14, 0.22, 'square', 0.13); }], found: [3, () => { tone(520, 520, 0.09, 0.2, 'triangle'); tone(780, 780, 0.16, 0.2, 'triangle', 0.1); }],
    hero: [1, () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, i > 2 ? 0.4 : 0.12, 0.2, 'triangle', i * 0.08)); tone(262, 262, 0.5, 0.12, 'triangle', 0.24); }], foe: [1, () => { [196, 185, 147].forEach((f, i) => { tone(f, f * 0.97, i > 1 ? 0.5 : 0.16, 0.24, 'sawtooth', i * 0.17); tone(f * 2, f * 2, 0.14, 0.12, 'square', i * 0.17); }); puff(240, 0.5, 0.5, 0.5); }], // 내 영웅이 왔다, 상대 영웅을 봤다
    gift: [1, () => [1319, 1047, 1319, 1568].forEach((f, i) => tone(f, f, 0.2, 0.09, 'sine', i * 0.11))], got: [0.3, () => [784, 988, 1319].forEach((f, i) => tone(f, f, 0.16, 0.2, 'triangle', i * 0.07))], dud: [0.3, () => { puff(500, 0.3, 0.6); [330, 262, 196].forEach((f, i) => tone(f, f * 0.94, 0.17, 0.2, 'triangle', 0.1 + i * 0.13)); }],
    // 북: 낮은 통 울림에 가죽을 때리는 짧은 소리를 얹는다
    drum: [0.1, () => { tone(150, 72, 0.16, 0.42); puff(520, 0.05, 0.3); }], drumBig: [0.1, () => { tone(118, 46, 0.34, 0.75); tone(236, 90, 0.12, 0.25, 'triangle'); puff(340, 0.1, 0.6, 0.6); }],
    drumUp: [0.3, () => { tone(98, 52, 0.55, 0.7); puff(300, 0.16, 0.5, 0.6); for (let i = 0; i < 5; i++) tone(170 + i * 16, 110, 0.07, 0.1 + i * 0.05, 'sine', 0.3 + i * 0.09); }], drumGo: [0.3, () => { tone(110, 40, 0.6, 0.9); puff(260, 0.4, 0.9, 0.5); [392, 523, 784].forEach((f, i) => tone(f, f, i > 1 ? 0.35 : 0.1, 0.16, 'square', i * 0.07)); }],
    // 기 꺾는 북: 처지는 소리
    gloomUp: [0.3, () => { tone(150, 62, 0.75, 0.4, 'triangle'); puff(220, 0.5, 0.25, 0.5); }], gloomGo: [0.3, () => { tone(92, 27, 1.3, 0.95); tone(184, 50, 0.9, 0.3, 'triangle'); puff(180, 0.6, 0.9, 0.5); }], sigh: [1.5, () => [392, 330, 262].forEach((f, i) => tone(f, f * 0.86, 0.3, 0.2, 'triangle', i * 0.2))],
    drumCut: [0.3, () => { tone(180, 128, 0.09, 0.5, 'square'); puff(900, 0.07, 0.5); [294, 262, 196].forEach((f, i) => tone(f, f * 0.9, 0.18, 0.18, 'triangle', 0.14 + i * 0.14)); }],
    bigSnow: [0.5, () => { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, f, 0.3, 0.09, 'sine', i * 0.12)); puff(1800, 0.55, 0.16, 0.4); }],
    holdGo: [0.3, () => { tone(98, 49, 0.5, 0.95); puff(220, 0.2, 0.9, 0.5); tone(98, 49, 0.5, 0.7, 'sine', 0.26); [196, 294].forEach((f) => tone(f, f, 0.6, 0.14, 'square', 0.26)); }],
    // 골라 끼는 스킬
    cutOff: [0.2, () => { tone(300, 170, 0.12, 0.25, 'square'); puff(800, 0.08, 0.3); }], boing: [0.12, () => tone(300, 760, 0.12, 0.2, 'triangle')], coat: [0.25, () => { [1400, 1760, 2100].forEach((f, i) => tone(f, f, 0.12, 0.08, 'triangle', i * 0.05)); puff(2600, 0.1, 0.15); }],
    pop: [0.15, () => { tone(260, 620, 0.09, 0.3); tone(980, 1240, 0.14, 0.1, 'triangle', 0.08); }], breeze: [0.3, () => { puff(700, 0.55, 0.4, 0.5); [523, 659, 784].forEach((f, i) => tone(f, f * 1.05, 0.14, 0.08, 'triangle', i * 0.08)); }], gale: [0.25, () => { puff(1600, 0.35, 0.7, 0.5); tone(360, 120, 0.25, 0.2, 'triangle'); }],
    whirl: [0.4, () => { for (let i = 0; i < 6; i++) tone(260 + i % 2 * 160, 420, 0.13, 0.13, 'triangle', i * 0.14); puff(900, 0.6, 0.4, 0.5); }], flash: [0.08, () => { puff(4200, 0.25, 0.7, 0.5); tone(1800, 500, 0.2, 0.22, 'triangle'); }],
    clang: [0.2, () => { tone(1250, 1180, 0.22, 0.16, 'triangle'); tone(1870, 1700, 0.14, 0.09, 'triangle'); puff(2400, 0.12, 0.35); }], growl: [0.25, () => { for (let i = 0; i < 5; i++) tone(120 - i * 5, 86, 0.07, 0.3, 'sawtooth', i * 0.07); puff(300, 0.35, 0.3); }],
    patter: [0.05, () => { puff(1300, 0.09, 0.4); tone(260, 130, 0.07, 0.2); }], pat: [0.15, () => { puff(1000, 0.07, 0.35); tone(520, 660, 0.09, 0.12, 'triangle', 0.03); }], taut: [0.2, () => { tone(340, 470, 0.12, 0.2, 'triangle'); tone(680, 940, 0.09, 0.08, 'triangle'); }], twang: [0.08, () => { for (let i = 0; i < 4; i++) tone(230 + i % 2 * 50, 190, 0.08, 0.24 - i * 0.05, 'triangle', i * 0.06); puff(700, 0.12, 0.4); }],
    smoke: [0.2, () => { puff(420, 0.7, 0.55, 0.4); puff(1500, 0.35, 0.3, 0.5); }], fooled: [0.3, () => { tone(520, 980, 0.08, 0.22, 'triangle'); [660, 520, 392].forEach((f, i) => tone(f, f * 0.94, 0.1, 0.16, 'triangle', 0.1 + i * 0.09)); puff(1100, 0.15, 0.4); }],
    offUp: [0.3, () => { [0, 0.3, 0.42, 0.66].forEach((t) => tone(900, 820, 0.05, 0.28, 'square', t)); }], offGo: [0.3, () => { tone(210, 90, 0.12, 0.8); puff(2600, 0.06, 0.8); tone(150, 60, 0.14, 0.8, 'sine', 0.19); [740, 523, 698].forEach((f, i) => tone(f, f * 0.8, 0.09, 0.16, 'square', 0.19 + i * 0.07)); }],
    // 산나비: 새로 지은 짧은 가락(실제 노래의 가락이 아니다)
    sanabi: [1, () => { [392, 523, 494, 740].forEach((f, i) => tone(f, f, i > 2 ? 0.5 : 0.18, 0.2, 'triangle', i * 0.14)); tone(196, 147, 0.7, 0.14, 'sine', 0.14); }],
    win: [1, () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.24, 0.26, 'triangle', i * 0.13))], lose: [1, () => [440, 370, 294].forEach((f, i) => tone(f, f * 0.98, 0.32, 0.22, 'triangle', i * 0.2))]
  };
  G.sound = (name, near = 1) => {
    if (!G.conf.sound || !ctx || ctx.state !== 'running' || near <= 0) return;
    const [gap, make] = S[name], now = ctx.currentTime;
    if (last[name] && now - last[name] < gap) return;
    last[name] = now; out.gain.value = 0.32 * near; make();
  };
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, { capture: true });
})(window.SnowGame);
