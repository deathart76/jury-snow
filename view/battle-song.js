// 돕는 병종의 큰 순간: 북치기의 가락, 눈붙이의 함박눈, 눈보라꾼의 넓은 눈보라. 그리기와 소리만 한다. 상태는 읽기만 한다.
(function (G) {
  'use strict';
  const T = window.THREE, W = G.W, V = G.V, crowd = W.crowd, PI = Math.PI, clamp = G.clamp, lerp = G.lerp;
  const BEAT = 0.34, OURS = '#12a5f5', /* 돌격 가락: 편 색 쪽으로. 금색은 녹색맹 눈에 상대의 올리브로 보인다 */ FOE = '#ff5a3c', DARK = '#6a35d9', DARK_FOE = '#c01f6e', hash = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };
  const S = G.Song = { songs: new Map(), snows: [], glooms: [], offs: [], sunk: new Map(), gales: new Map() }; let me = 0, b = null, now = 0;
  S.start = (battle, team) => { b = battle; me = team; S.songs.clear(); S.gales.clear(); S.sunk.clear(); S.snows.length = S.glooms.length = S.offs.length = 0; told = null; };
  const shown = (u) => u.team === me || G.noFog || b.visible(me, u), side = (u) => (u.team === me ? OURS : FOE);
  const loud = (u) => clamp(1.3 - Math.hypot(u.x - W.x, u.y - W.y) / Math.max(24, W.w / W.px * 0.75), 0, 1);

  // ───────── 바닥에 까는 판: 테두리 없는 반투명. 뾰족한 물결(가락)과 띠(눈보라) ─────────
  const N = 48, plates = Array.from({ length: N }, () => {
    const m = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uHex: { value: new T.Color() }, uA: { value: 0 }, uMode: { value: 0 }, uFoe: { value: 0 }, uK: { value: 0 }, uT: { value: 0 }, uR: { value: new T.Vector2(1, 1) } },
      vertexShader: 'varying vec2 vP; uniform vec2 uR; void main() { vP = position.xz * uR; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x, 0.0, vP.y, 1.0); }',
      fragmentShader: /* glsl */`
        varying vec2 vP; uniform vec3 uHex; uniform float uA, uMode, uK, uT, uFoe; uniform vec2 uR;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
        float no(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          float a; vec3 c = uHex;
          if (uMode > 11.5) { // 엇박 북: 두 겹 고리가 벽돌처럼 어긋나 끊긴다. 톱니(돌격)도 혹(기 꺾기)도 성벽 이(버팀)도 아니다
            float d = length(vP), t = atan(vP.y, vP.x) / 6.2831853 * 14.0, w = min(1.1, uK * 0.26), g = 0.18, o = step(uK - w, d) * step(d, uK), i = step(uK - w * 2.0 - g, d) * step(d, uK - w - g);
            a = o * step(0.45, fract(t)) + i * step(0.45, fract(t + 0.5)) * 0.8 + 0.12 * (1.0 - step(uK, d));
          } else if (uMode > 8.5 && uMode < 9.5) { // 빙글빙글: 도는 두 갈래 바람
            float d = length(vP), arm = sin((atan(vP.y, vP.x) - uT * 11.0 + d * 1.1) * 2.0) * 0.5 + 0.5; a = (1.0 - smoothstep(uK - 0.12, uK, d)) * (0.3 + 0.7 * smoothstep(0.45, 0.75, arm));
          } else if (uMode > 7.5 && uMode < 8.5) { // 버팀 가락: 네모난 성벽 이가 선 고리. 퍼지고 나서 그 자리에 선다
            float d = length(vP), tooth = step(0.5, fract(atan(vP.y, vP.x) / 6.2831853 * (uR.x < 3.0 ? 9.0 : 26.0))), edge = uK - (1.0 - tooth) * min(0.6, uK * 0.2), w = min(1.1, uK * 0.4);
            a = (0.45 + 0.55 * smoothstep(edge - w - 0.6, edge, d)) * (1.0 - smoothstep(edge - 0.05, edge, d)); // 안쪽도 채워 고리가 아니라 판으로 읽힌다
          } else if (uMode > 6.5) { // 맞바람: 앞으로 60도씩 벌어진 부채. 바깥으로 달리는 물결
            float d = length(vP); a = (1.0 - smoothstep(uK - 0.12, uK, d)) * smoothstep(-0.01, 0.02, vP.x / max(d, 0.001) - (uMode > 10.5 ? 0.76 : uMode > 9.5 ? 0.7 : 0.5)) * (0.35 + 0.65 * smoothstep(0.45, 0.6, fract(d * 0.6 - uT * 3.4)));
          } else if (uMode > 5.5) { // 등바람: 앞으로 흐르는 넓은 화살 무늬
            float soft = 1.0 - smoothstep(uR.y - 0.3, uR.y - 0.02, abs(vP.y)), x = (vP.x / uR.x + 1.0) * 0.5; a = soft * smoothstep(0.0, 0.08, x) * (1.0 - smoothstep(0.92, 1.0, x)) * (uFoe > 0.5 ? 1.0 : 0.28 + 0.72 * smoothstep(0.55, 0.62, fract((vP.x + abs(vP.y) * 0.8) * 0.42 - uT * 2.4)));
          } else if (uMode > 4.5) { // 덫의 둘레, 눈더미의 둘레, 발 구를 자리
            a = (1.0 - smoothstep(uK - 0.06, uK, length(vP))) * (uFoe > 0.5 ? 0.25 + smoothstep(0.3, 0.4, abs(fract((vP.x + vP.y) * 1.35) - 0.5) * 2.0) : 1.0); // 작은 자리라 빗금도 잘게
          } else if (uMode > 3.5) { // 함박눈이 내리는 자리. 눈송이는 바닥의 무늬라 병사를 가리지 않는다. uK 는 반지름
            float d = length(vP); vec2 g = vP / 1.25, i = floor(g), f = fract(g) - 0.5; float s = h2(i + 3.0), t = fract(uT * 0.55 + s); f -= (vec2(h2(i), h2(i + 7.0)) - 0.5) * 0.45; float e = length(f), n = abs(fract(atan(f.y, f.x) / 6.2831853 * 6.0 + s) - 0.5) * 2.0;
            float flake = step(0.45, s) * smoothstep(0.62, 0.8, n) * (1.0 - smoothstep(0.17, 0.2, e)) * sin(t * 3.14159) + step(0.45, s) * (1.0 - smoothstep(0.05, 0.07, e)) * sin(t * 3.14159);
            c = mix(uHex, vec3(1.0), clamp(flake, 0.0, 1.0)); a = (1.0 - smoothstep(uK - 0.12, uK, d)) * mix(0.2, 0.95, clamp(flake, 0.0, 1.0));
          } else if (uMode > 2.5) { // 기 꺾는 북: 둥근 혹이 난 고리가 무겁게 밀려간다. 앞 가장자리만 짙고 지나간 안쪽은 비워, 병사가 먼저 보인다
            float d = length(vP), f = fract(atan(vP.y, vP.x) / 6.2831853 * 14.0) * 2.0 - 1.0, edge = uK - (1.0 - sqrt(max(0.0, 1.0 - f * f * 0.96))) * min(1.1, uK * 0.2), w = clamp(uK * 0.28, 0.6, 1.5);
            a = pow(smoothstep(edge - w, edge, d), 1.6) * (1.0 - smoothstep(edge, edge + 0.09, d));
          } else if (uMode < 0.5) { // 가락의 물결. 앞 가장자리가 톱니처럼 뾰족하고 안쪽으로 옅어진다. uK 앞 가장자리의 반지름
            float d = length(vP), t = atan(vP.y, vP.x) / 6.2831853 * 28.0, tooth = 1.0 - abs(fract(t) - 0.5) * 2.0, edge = uK - (1.0 - tooth) * min(1.25, uK * 0.22), w = clamp(uK * 0.34, 0.7, 2.6);
            a = smoothstep(edge - w, edge, d) * (1.0 - smoothstep(edge, edge + 0.09, d));
          } else { // 눈보라의 띠. 앞으로 흐르는 바람결. uK 는 어디까지 찼나(0~1)
            float x = (vP.x / uR.x + 1.0) * 0.5, soft = 1.0 - smoothstep(uR.y - 0.35, uR.y - 0.02, abs(vP.y)); float s = no(vec2(vP.x * 0.55 - uT * 5.5, vP.y * 2.6)), z = no(vec2(vP.x * 0.9 - uT * 8.0, vP.y * 4.7 + 9.0));
            float wind = smoothstep(0.5, 0.78, s) * 0.75 + smoothstep(0.6, 0.85, z) * 0.5; c = mix(uHex, vec3(1.0), clamp(wind, 0.0, 1.0) * step(1.0, uMode - 0.5)); a = soft * smoothstep(0.0, 0.05, x) * (1.0 - smoothstep(0.96, 1.0, x)) * (uMode > 1.5 ? 0.62 + 0.5 * wind : 0.5 + 0.5 * step(x, uK));
          }
          if (uFoe > 0.5 && uMode > 6.5) a *= 0.25 + smoothstep(0.3, 0.4, abs(fract((vP.x + vP.y) * 1.1) - 0.5) * 2.0); // 이가 섰거나 도는 무늬는 잘게 그어야 모양이 남는다
          else if (uFoe > 0.5 && (uMode < 4.5 || uMode > 5.5)) a *= 0.3 + 1.0 * smoothstep(0.42, 0.5, abs(fract((vP.x + vP.y) * 0.62) - 0.5) * 2.0); // 상대가 깐 것은 늘 빗금이다. 색을 못 갈라도 편이 보인다
          a *= uA; if (a < 0.004) discard; gl_FragColor = vec4(c, a);
        }` })); m.renderOrder = -3.7; m.frustumCulled = false; m.visible = false; W.stage.add(m); return m;
  });
  let used = 0; const OFF = '#1d3f8f', OFF_FOE = '#c0281a', HOLD = '#2a6fe0', HOLD_FOE = '#e0452c'; // 버팀 가락
  function plate(x, y, rx, ry, yaw, mode, k, hex, alpha, foe = false) { if (used >= N || alpha < 0.01) return; const m = plates[used++], u = m.material.uniforms; m.visible = true; m.position.set(x, 0.009 + W.high(x, y), y); m.rotation.y = yaw; u.uR.value.set(rx, ry); u.uMode.value = mode; u.uFoe.value = foe ? 1 : 0; u.uK.value = k; const c = parseInt(hex.slice(1), 16); u.uHex.value.setRGB((c >> 16) / 255, (c >> 8 & 255) / 255, (c & 255) / 255, T.LinearSRGBColorSpace); u.uA.value = alpha; u.uT.value = now; }

  S.plate = plate; // 이 장면의 판. S.frame 뒤에 쓴다

  // ───────── 부르는 쪽 ─────────
  // 북채를 치켜듦. sec 뒤에 켜진다
  S.raise = (id, sec, dark = false, hold = false) => { S.songs.set(id, { id, dark, hold, up: now, sec, on: -1, till: 0, r: 10, got: new Map(), n: -1 }); const u = b.units[id]; if (shown(u)) G.sound(dark ? 'gloomUp' : 'drumUp', loud(u)); };
  // 기 꺾는 북을 쳤다. hit: [[병사 id, 이제 몇 겹]], r 닿는 거리, sec 한 겹이 이어지는 시간
  S.gloom = (id, hit, r, sec) => {
    const u = b.units[id]; S.songs.set(id, { id, dark: true, up: now, sec: 1, on: now, till: now + 0.7, r, got: new Map(), n: 0 }); S.glooms.push({ id, x: u.x, y: u.y, r, t: now, foe: u.team !== me, mine: hit.filter(([i]) => b.units[i].owner === V.player), said: false });
    for (const [i, n] of hit) { const v = b.units[i]; S.sink(i, n, Math.hypot(v.x - u.x, v.y - u.y) / r, sec); }
    if (shown(u)) G.sound('gloomGo', loud(u));
  };
  S.sink = (i, n, far, sec) => { const q = S.sunk.get(i); S.sunk.set(i, { n, was: q && now < q.till ? q.n : 0, at: now + far * LAG, till: now + sec, sec }); }; // far: 닿는 거리의 몇 할쯤에 섰나
  // 켜짐. ids 받은 병사, r 닿는 거리, sec 이어지는 시간
  S.play = (id, ids, r, sec, hold = false) => { const u = b.units[id], q = S.songs.get(id) || { id, up: now - 1, sec: 1 }; Object.assign(q, { hold, on: now, till: now + sec, r, got: new Map(), n: -1, end: 0 }); for (const i of ids) { const v = b.units[i]; q.got.set(i, now + Math.hypot(v.x - u.x, v.y - u.y) / r * 0.45); } S.songs.set(id, q); if (shown(u)) { G.sound(hold ? 'holdGo' : 'drumGo', loud(u)); if (u.owner === V.player && W.onScreen(W.toScreen(u.x, u.y))) W.shake(0.5); } };
  // 끊김: 물결이 그 자리에서 사라지고 북채가 떨어진다
  S.cut = (id, stay = 0) => { const q = S.songs.get(id), u = b.units[id]; if (!q || q.end) return; q.end = now; q.till = now + stay; if (shown(u)) { G.sound('drumCut', loud(u)); V.puff(u.x, u.y, 0.7, 10, 0.8, 0.16, '#8d97ad', 0.6); } };
  S.snow = (x, y, r, sec, ids, foe) => { S.snows.push({ x, y, r, t: now, sec, ids: new Set(ids), foe }); G.sound('bigSnow', clamp(1.2 - Math.hypot(x - W.x, y - W.y) / 30, 0, 1)); };
  S.gale = (id, len, wide, wait, sec) => { S.gales.set(id, { id, len, wide, t: now, wait, sec }); };

  // ───────── 병사 하나에 듣는 힘 ─────────
  const LAG = 0.95;
  // 겹이 줄었다. healed: 눈붙이가 털어 줬다
  // 화면 가운데의 글은 하나뿐이다. 3초 안에는 겹이 늘었을 때만 앞의 글을 갈아 끼운다
  let told = null; const tell = (x, y, n, text, hex) => { if (told && Math.abs(now - told.t) < 3 && n <= told.n) return; if (told) V.texts = V.texts.filter((q) => q !== told.q); V.say(x, y, text, hex, 24, 1.6); told = { t: now, n, q: V.texts[V.texts.length - 1] }; G.sound('sigh'); };
  S.lift = (id, n, healed) => { const q = S.sunk.get(id), u = b.units[id]; if (!q) return; q.was = S.sag({ id }); /* 미끼는 b.units 에 없다 */ q.n = n; q.at = now; if (!n) q.till = now + 0.3; if (healed && u.alive && shown(u)) V.puff(u.x, u.y, 1.1, 5, 0.5, 0.13, '#b9ffe4', 0.5); };
  // 기가 꺾인 겹(0~3)과 방금 눌린 정도. 물결이 닿는 순간부터 처진다
  S.sag = (u) => { const q = S.sunk.get(u.id); if (!q) return 0; if (now >= q.till) { S.sunk.delete(u.id); return 0; } const k = clamp((now - q.at) / 0.25, 0, 1); return lerp(q.was, q.n, k) * Math.min(1, (q.till - now) * 3); };
  const NONE = { zeal: 0, beat: 0 }, out = { zeal: 0, beat: 0 };
  S.of = (u) => { let z = 0, k = 1; for (const q of S.songs.values()) { const t = q.got.get(u.id); if (t === undefined || q.hold || q.on < 0 || now < t) continue; const a = Math.min(1, (now - t) * 5, Math.max(0, (q.till - now) / (q.end ? 0.3 : 0.8))); if (a > z) { z = a; k = ((now - t) / BEAT) % 1; } } if (!z) return NONE; out.zeal = z; out.beat = k; return out; };
  // 버팀 가락으로 낮게 버티는 정도(0~1)
  S.firm = (u) => { let z = 0; for (const q of S.songs.values()) { const t = q.hold && q.on >= 0 ? q.got.get(u.id) : undefined; if (t !== undefined && now >= t) z = Math.max(z, Math.min(1, (now - t) * 6, Math.max(0, (q.till - now) / 0.4))); } return z; };
  S.plump = (u) => { let k = 0; for (const q of S.snows) { const a = now - q.t; if (a < 0.4 || a > q.sec + 0.7 || !q.ids.has(u.id)) continue; k = Math.max(k, Math.sin(clamp((a - 0.4) % 1 / 0.6, 0, 1) * PI) * 0.2 + 0.08 * Math.min(1, q.sec + 0.7 - a)); } return k; };
  // 엇박 북: 예고 동안 닿는 데까지 어긋난 고리가 깜빡이고, 치면 두 번에 나눠 엇나가며 퍼진다
  S.offbeat = (e) => {
    const u = b.units[e.id]; if (e.what === 'ready') { S.songs.set(e.id, { id: e.id, off: true, up: now, sec: e.t / 30, on: -1, till: 0, r: e.r, got: new Map(), n: -1 }); if (shown(u)) G.sound('offUp', loud(u)); return; } if (e.what === 'cut') { S.cut(e.id); return; }
    S.songs.set(e.id, { id: e.id, off: true, up: now, sec: 1, on: now, till: now + 0.7, r: e.r, got: new Map(), n: 0 }); S.offs.push({ x: e.x, y: e.y, r: e.r, t: now, foe: u.team !== me, id: e.id }); if (shown(u)) G.sound('offGo', loud(u)); for (const id of e.cut) { const v = b.units[id]; if (shown(v)) V.puff(v.x, v.y, 1, 7, 0.6, 0.14, '#8d97ad', 0.5); }
    const mine = e.ids.map((id) => b.units[id]).filter((v) => v.owner === V.player); if (mine.length) { const x = mine.reduce((s, v) => s + v.x, 0) / mine.length, y = Math.max(...mine.map((v) => v.y)); V.say(x, y + 2, `박자를 놓쳤어요! ${Math.round(e.dur / 3) / 10}초 동안 스킬을 못 써요`, '#ffd0c4', 20, 1.5); }
  };
  // 북치기 자신의 몸짓. 없으면 undefined
  S.pose = (u) => { const q = S.songs.get(u.id); if (!q) return; if (q.end) return now - q.end < 0.7 ? { clip: 'dropped', t: now - q.end } : undefined; if (q.off && q.on >= 0) return now < q.till ? { clip: 'song', t: (now - q.on) / 0.7 * 2.6 } : undefined; if (q.dark) return q.on < 0 ? { clip: 'loom', t: clamp((now - q.up) / q.sec, 0, 1) * 0.8 } : now < q.till ? { clip: 'slam', t: now - q.on } : undefined; if (q.on < 0) return { clip: 'raise', t: clamp((now - q.up) / q.sec, 0, 1) * 0.8 }; if (now < q.till) return { clip: 'song', t: (now - q.on) / BEAT }; };

  // ───────── 엔진의 사건 ─────────
  S.event = (e) => {
    if (e.what === 'on') { if (e.k === 'beat') G.Input.struck(e, e.song, e.ids.length); else if (e.k === 'gloom') G.Input.struck(e, 'dreadDrum', e.list.length); else if (e.k === 'offbeat') G.Input.struck(e, 'offbeat', e.ids.length); }
    if (e.k === 'beat') { if (e.what === 'ready') S.raise(e.id, e.t / 30, false, e.song === 'holdDrum'); else if (e.what === 'on') S.play(e.id, e.ids, e.r, e.dur / 30, e.song === 'holdDrum'); else if (e.what === 'cut') S.cut(e.id, (e.left || 0) / 30); return; }
    if (e.k === 'wind') { if (e.what === 'ready') S.gale(e.id, e.len, e.width, e.t / 30, 1); else if (e.what === 'end') S.gales.delete(e.id); else { const q = S.gales.get(e.id); S.gales.set(e.id, { id: e.id, len: e.len, wide: e.width, t: q ? q.t : now, wait: q ? Math.min(q.wait, now - q.t) : 0, sec: e.dur / 30 }); } return; }
    if (e.k === 'spray') { const q = S.gales.get(e.id); if (q) q.len = e.len; return; } // 눈벽에 막히면 띠도 짧아진다
    if (e.k === 'sprinkle') { const u = b.units[e.id]; S.snow(e.x, e.y, e.r, e.dur / 30, e.ids, u.team !== me); return; }
    if (e.k === 'offbeat') { S.offbeat(e); return; }
    if (e.k === 'gloom') { if (e.what === 'ready') S.raise(e.id, e.t / 30, true); else if (e.what === 'on') S.gloom(e.id, e.list.map((o) => [o.id, o.n]), e.r, e.dur / 30); else if (e.what === 'cut') S.cut(e.id); else if (e.what === 'less') S.lift(e.to, e.n, e.why === 'heal'); }
  };

  // ───────── 한 장면 ─────────
  S.frame = (floor, t) => {
    now = t; used = 0; for (const m of plates) m.visible = false; const pits = [];
    for (const q of S.songs.values()) {
      const u = b.units[q.id]; if ((q.on >= 0 && !q.end && now > q.till + 0.8) || (q.end && now > Math.max(q.till, q.end + 0.8)) || (!u.alive && q.on < 0)) { S.songs.delete(q.id); continue; }
      if (!shown(u)) continue; const s = V.units.get(u.id), x = s.rx, y = s.ry, hex = q.dark ? (u.team === me ? DARK : DARK_FOE) : q.hold ? (u.team === me ? HOLD : HOLD_FOE) : side(u); if ((q.dark || q.off) && q.on >= 0) continue; if (q.off && !q.end) { const k = clamp((now - q.up) / q.sec, 0, 1), own = u.team === me; plate(x, y, q.r + 1, q.r + 1, 0, 12, q.r, own ? OFF : OFF_FOE, (own ? 0.3 : 0.55) * (0.45 + 0.55 * k) * (Math.sin(k * k * 22) > -0.2 ? 1 : 0.45), !own); plate(x, y, 2.6, 2.6, 0, 12, 1.4 + k, own ? OFF : OFF_FOE, 0.6, !own); continue; }
      if (q.on < 0 && !q.end) { const k = clamp((now - q.up) / q.sec, 0, 1); if (q.dark) { floor.lay(x, y, u.r + 0.4 + 2.6 * (1 - k), hex, 0.2 + 0.35 * k, 0.013); floor.lay(x, y, u.r + 0.4, hex, 0.35, 0.0135); continue; } { const r = u.r + 0.3 + 1.1 * k; plate(x, y, r, r, 0, 5, r, hex, (u.team === me ? 0.3 : 0.45) + 0.25 * k, u.team !== me); } continue; }
      if (q.end) { const k = (now - q.end) / 0.7; if (k < 1) for (const z of [-1, 1]) { const px = x + z * (0.25 + k * 0.7), py = y + 0.3; crowd.fx('rope', px, 0.9 + Math.sin(k * PI) * 0.8 - k * 0.8, py, [0.5, 0.07, 0.07], '#d79a58', [0, 0, z * k * 500]); crowd.fx('ball', px + Math.cos(k * 8.7) * 0.26, 0.9 + Math.sin(k * PI) * 0.8 - k * 0.8 + z * Math.sin(k * 8.7) * 0.26, py, 0.08, '#fffaf1'); } continue; }
      const age = now - q.on, left = clamp(q.till - now, 0, 1), n = Math.floor(age / BEAT);
      if (n !== q.n && now < q.till) { q.n = n; G.sound(n % 4 ? 'drum' : 'drumBig', loud(u) * (0.35 + 0.65 * left)); }
      if (q.hold) { const e = 1 - (1 - Math.min(1, age / 0.4)) ** 3; if (age < 1.1) plate(x, y, q.r + 1, q.r + 1, 0, 8, q.r * e, hex, 0.4 * Math.min(1, (1.1 - age) * 2), u.team !== me); plate(x, y, 2, 2, 0, 8, 1.5 + 0.12 * Math.sin(age / BEAT * PI) ** 2, hex, 0.5 * left, u.team !== me); continue; } // 한 번 쿵 하고 성벽처럼 선다. 그 뒤로는 북치기 곁에만
      if (age < 0.6) { const e = 1 - (1 - age / 0.6) ** 2; plate(x, y, q.r + 1, q.r + 1, 0, 0, 0.8 + (q.r - 0.8) * e, hex, 0.72 * (1 - (age / 0.6) ** 3), u.team !== me); } // 켜지는 순간: 부대 전체로 한 번
      { const k = age / BEAT % 1; plate(x, y, 4, 4, 0, 0, 0.9 + 2.3 * (1 - (1 - k) ** 2), hex, 0.72 * (1 - k) * left, u.team !== me); } // 그 뒤로는 북치기 곁에서만. 어디서 나는 소리인지 알린다
    }
    S.offs = S.offs.filter((q) => now - q.t < 0.75);
    for (const q of S.offs) { if (q.foe && !shown(b.units[q.id])) continue; const a = now - q.t, k = a < 0.19 ? 0.5 * Math.min(1, a / 0.1) : 0.5 + 0.5 * Math.min(1, (a - 0.19) / 0.12); plate(q.x, q.y, q.r + 1, q.r + 1, a < 0.19 ? 0 : 0.22, 12, Math.max(0.8, q.r * k), q.foe ? OFF_FOE : OFF, 0.62 * Math.min(1, (0.75 - a) * 3.5), q.foe); }
    S.glooms = S.glooms.filter((q) => now - q.t < 1.35);
    for (const q of S.glooms) { // 무거운 물결: 느리게 눌러 퍼진다. 닿는 순간 병사가 처진다
      const k = (now - q.t) / LAG, e = Math.min(1, k); if (!q.foe || shown(b.units[q.id])) plate(q.x, q.y, q.r + 1, q.r + 1, 0, 3, Math.max(0.8, q.r * e), q.foe ? DARK_FOE : DARK, (0.6 - 0.18 * e) * (k < 1 ? 1 : 1 - (k - 1) / 0.42), q.foe);
      if (q.mine.length && !q.said && k > 0.35) { q.said = true; let x = 0, low = -1e9, high = 1e9, top = 0; for (const [i, n] of q.mine) { const v = b.units[i]; x += v.x / q.mine.length; low = Math.max(low, v.y); high = Math.min(high, v.y); top = Math.max(top, n); } const under = W.onScreen(W.toScreen(x, low + 3.6), 14); /* 꺾쇠가 머리 위에 뜨므로 글은 무리 아래에. 아래 판에 걸리면 위로 */ tell(x, under ? low + 3.6 : high - 2, top, top > 1 ? `우리 기가 더 꺾였어요! ${top}겹` : '우리 기가 꺾였어요!', '#ffd0e4'); } // 부대에 한 번만
    }
    for (const [i] of S.sunk) { const u = G.Ruse.find(i), s = V.units.get(i); if (!u || !s) continue; const n = S.sag(u); if (n > 0.3 && u.alive && (u.decoy || shown(u))) floor.lay(s.rx, s.ry, u.r + 0.1 + 0.1 * n, '#2b2350', 0.12 + 0.16 * n, 0.0142); } // 누가 걸렸나는 발밑, 몇 겹인가는 크기와 짙기, 몸의 처짐, 꺾쇠의 수
    S.snows = S.snows.filter((q) => now - q.t < q.sec + 0.7);
    for (const q of S.snows) {
      if (q.foe && !G.noFog && !W.fog.at(q.x, q.y)) continue; const a = now - q.t, on = Math.min(1, a * 3, (q.sec + 0.7 - a) * 2); plate(q.x, q.y, q.r, q.r, 0, 4, q.r * Math.min(1, 0.3 + a * 2.4), q.foe ? '#d8406a' : '#14b487', on * (q.foe ? 0.5 : 0.75), q.foe); // 체력을 채우는 자리라 위험하지 않다. 병사가 먼저 보이게 옅게 둔다
    }
    for (const { o } of V.pits.values()) { const only = o.p && o.p.only, foe = o.team !== me, r = o.r + (only ? 1.05 : foe && o.open ? 0.45 : 0.7); if ((foe || only) && W.onScreen(W.toScreen(o.x, o.y), -60)) pits.push([o.x, o.y, r, foe, o.open]); }
    for (const q of S.gales.values()) {
      const u = b.units[q.id], a = now - q.t; if (a > q.wait + q.sec || !u.alive) { S.gales.delete(q.id); continue; } if (!shown(u)) continue;
      const s = V.units.get(u.id), yaw = Math.atan2(-u.fy, u.fx), hex = u.team === me ? '#58c7ff' : FOE, cx = s.rx + u.fx * (q.len / 2 + u.r), cy = s.ry + u.fy * (q.len / 2 + u.r), blow = a >= q.wait, deep = u.team === me ? '#1f8fe0' : '#f0482c';
      if (!blow) { plate(cx, cy, q.len / 2, q.wide / 2, yaw, 1, a / q.wait, deep, 0.4, u.team !== me); continue; }
      const z = Math.min(1, (a - q.wait) * 6, (q.wait + q.sec - a) * 3); plate(cx, cy, q.len / 2, q.wide / 2, yaw, 2, 1, deep, 0.82 * z, u.team !== me);
      for (let i = 0; i < 26; i++) { const k = (a * (1.3 + hash(i) * 0.5) + hash(i + 30)) % 1, v = (hash(i + 50) - 0.5) * q.wide * 0.92 * Math.min(1, 0.25 + k * 2.4), g = u.r + 0.5 + (q.len - 0.5) * k; crowd.fx(i % 3 ? 'mist' : 'gust', s.rx + u.fx * g - u.fy * v, 0.35 + 0.35 * hash(i + 70), s.ry + u.fy * g + u.fx * v, i % 3 ? 0.36 * Math.sin(k * PI) * z : [0.8, 1.5 * Math.sin(k * PI) * z, 0.8], i % 2 ? '#ffffff' : '#d8f1ff', [0, yaw * 180 / PI + (i % 3 ? 0 : 66), 0]); }
    }
    for (const [x, y, r, foe, open] of pits) plate(x, y, r, r, 0, 5, r, foe ? '#e02a4a' : '#58c7ff', foe ? (open ? 0.24 : 0.5) : 0.2, foe); // 덫: 상대 것은 빗금(이미 열린 구덩이는 눈에 보이므로 작고 옅게. 난전의 바닥이 붉게 뒤덮이지 않는다), 우리 것은 민무늬(늘 많으므로 큰 몸만 걸리는 덫에만 깐다)
  };
})(window.SnowGame);
