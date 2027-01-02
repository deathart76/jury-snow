// 전장: 눈밭, 나무, 안개, 눈폭풍, 카메라. 엔진 좌표 (x, y) 는 화면의 (x, 0, z=y) 다.
(function (G) {
  'use strict';
  const T = window.THREE, PI = Math.PI, clamp = G.clamp;
  const PITCH = 49 * PI / 180, FOV = 26, TAN = Math.tan(FOV / 2 * PI / 180), GAP = 24; // GAP: 전장 밖으로 더 그리는 칸 수

  const gl = new T.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true, powerPreference: 'high-performance' });
  gl.outputColorSpace = T.LinearSRGBColorSpace; // 모형이 화면 색 그대로를 쓰므로 배경도 맞춘다
  T.ColorManagement.enabled = false;
  gl.autoClear = false; gl.setClearColor('#8fb0da', 1);
  const land = new T.Scene(), stage = new T.Scene(); // 땅을 먼저 그리고 안개를 덮은 뒤, 그 위에 유닛을 그린다
  const cam = new T.PerspectiveCamera(FOV, 1, 1, 400);
  const crowd = G.M.createCrowd(stage, { max: 280, maxNear: 60 }); gl.domElement.addEventListener('webglcontextrestored', () => crowd.fresh());
  land.add(new T.HemisphereLight('#ffffff', '#9db7dc', 2.1)); const sun = new T.DirectionalLight('#fff3dd', 1.5); sun.position.set(-0.6, 1, 0.5); land.add(sun);

  const W = { gl, land, stage, cam, crowd, field: { w: G.D.RULES.field.w, h: G.D.RULES.field.h }, w: 1, h: 1, yaw: 0, px: 44, zoom: 1, x: 7, y: 20, vx: 0, vy: 0, inset: { t: 0, r: 0, b: 0, l: 0 }, look: null, follow: 'all', time: 0, tier: 0 };
  const veilFog = { value: 1 }, waveT = { value: 0 }; let props = null, herds = [], hb = null, top = 0, pit = 0, veils = []; // hb: 지형이 있는 판(없으면 null 이고 모든 것이 평평한 땅 그대로다). top, pit: 땅이 가장 높고 낮은 값. veils: 병사 위에 비치게 한 번 더 덮는 덤불
  W.high = (x, y) => (hb ? hb.heightAt(x, y) : 0); // 그 자리의 땅 높이. 엔진의 u.z 는 세 스텝마다라 쓰지 않는다 // herds: 여럿을 한 번에 그리는 소품들. 화면 밖의 것은 보내지 않는다

  // ───────── 땅 ─────────
  const rnd = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
  function build(b, me) { // me: 내 번호. 깃발 색을 가른다
    if (props) { land.remove(props); props.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); if (o.material.uniforms && o.material.uniforms.uMap) o.material.uniforms.uMap.value.dispose(); o.material.dispose(); } }); }
    props = new T.Group(); land.add(props); herds = []; seenBox = null; for (const m of veils) { stage.remove(m); m.material.dispose(); } veils = [];
    const L = b.field.land || [], U = crowd.land.uniforms; if (L.length > crowd.land.N) throw new Error(`이 맵은 둥근 땅(field.land)이 ${L.length}개입니다. 화면은 ${crowd.land.N}개까지만 그릴 수 있습니다`); const SL = b.field.slabs || []; if (SL.length > crowd.land.S) throw new Error(`이 맵은 네모난 땅(field.slabs)이 ${SL.length}개입니다. 화면은 ${crowd.land.S}개까지만 그릴 수 있습니다`);
    hb = L.length || SL.length ? b : null; top = pit = 0; for (const o of L) if (o.h > 0) top += o.h; else pit += o.h; top += Math.max(0, ...SL.map((o) => Math.max(o.h0, o.h1)));
    crowd.high = hb ? W.high : null; crowd.drape(!!hb); U.uLandN.value = Math.min(L.length, crowd.land.N); L.slice(0, crowd.land.N).forEach((o, i) => { U.uLand.value[i].set(o.x, o.y, o.r, o.skirt); U.uLandH.value[i] = o.h; });
    U.uSlabN.value = SL.length; SL.forEach((o, i) => { U.uSlab.value[i].set(o.x0, o.y0, o.x1, o.y1); U.uSlabH.value[i].set(o.h0, o.h1, o.up === 'x' ? 1 : o.up === 'y' ? 2 : 0); });
    const site = G.Ground.plan(b, GAP), look = site.look, plain = site.theme === 'field'; // 맵의 모습(theme). 넓은 들은 예전 그대로다
    const F = W.field = b.field, r = rnd(77), fw = F.w + GAP * 2, fh = F.h + GAP * 2, S = 16;
    // 캠프 뒤쪽: 가장 가까운 전장 끝(같으면 왼쪽이나 오른쪽). 이글루는 그 너머에 놓는다
    const homes = F.camps.map(([x, y]) => { const side = Math.min(x, F.w - x) <= Math.min(y, F.h - y), ox = side ? (x < F.w / 2 ? -1 : 1) : 0, oy = side ? 0 : y < F.h / 2 ? -1 : 1; return { ox, oy, x: ox ? (ox < 0 ? -5 : F.w + 5) : x, y: oy ? (oy < 0 ? -5 : F.h + 5) : y }; });
    const trees = [], tree = (x, y, s) => { if (G.Ground.wet(x, y)) return; for (const [i, c] of F.camps.entries()) if (Math.hypot(c[0] - x, c[1] - y) < 8 || Math.hypot(homes[i].x - x, homes[i].y - y) < 5.5) return; trees.push([x, y, s]); };
    for (let i = 0; i < fw * fh * 0.04; i++) { // 전장 둘레의 숲. 가장자리일수록 드물고 작다
      const x = -GAP + r() * fw, y = -GAP + r() * fh, out = Math.max(-x, x - F.w, -y, y - F.h);
      if (out < 1.8 || r() > (0.35 + out * 0.09) * look.wood) continue;
      tree(x, y, (0.8 + r() * 0.7 + Math.min(0.5, out * 0.04)) * look.tall);
    }
    // 칠하기: 푸른 눈 위에 밝은 둔덕과 옅은 그늘
    const cv = document.createElement('canvas'); cv.width = fw * S; cv.height = fh * S; const c = cv.getContext('2d'); c.scale(S, S); c.translate(GAP, GAP);
    c.fillStyle = '#b9d0ef'; c.fillRect(-GAP, -GAP, fw, fh);
    const spot = (x, y, rx, ry, col, a, turn = 0) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, col + Math.round(a * 255).toString(16).padStart(2, '0')); g.addColorStop(0.55, col + Math.round(a * 0.6 * 255).toString(16).padStart(2, '0')); g.addColorStop(1, col + '00'); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
    for (let i = 0; i < fw * fh / 118; i++) spot(-GAP + r() * fw, -GAP + r() * fh, 4 + r() * 9, 2 + r() * 4, i % 3 ? '#d6e5f8' : '#a3bfe6', 0.5, r() * 0.6 - 0.3);
    for (let i = 0; i < F.w * F.h / 11; i++) { const x = r() * F.w, y = r() * F.h, s = 0.4 + r() * 1.3; spot(x + 0.12, y + 0.2, s, s * 0.5, '#92afdb', 0.32); spot(x, y, s, s * 0.45, '#eaf3fd', 0.8); }
    // 길잡이가 되는 바닥 무늬: 언 못, 썰매 자국. 납작하게 그려 막히는 곳으로 보이지 않게 한다. 걸을 때 얼마나 왔는지 알려 준다
    const clear = (x, y, far) => F.camps.every((q) => Math.hypot(q[0] - x, q[1] - y) > 11) && Math.hypot(F.flag[0] - x, F.flag[1] - y) > far, bits = [];
    for (let i = 0; i < F.w * F.h / 620; i++) { const x = 5 + r() * (F.w - 10), y = 4 + r() * (F.h - 8), s = 1.6 + r() * 1.8; if (!clear(x, y, 7) || !plain) continue; c.beginPath(); for (let j = 0; j < 4; j++) { const dx = (r() - 0.5) * s * 1.6, dy = (r() - 0.5) * s, a = r() * 0.8; c.moveTo(x + dx + s * Math.cos(a), y + dy + s * Math.sin(a)); c.ellipse(x + dx, y + dy, s, s * 0.62, a, 0, 7); } c.fillStyle = 'rgba(140,190,234,0.6)'; c.fill(); c.lineCap = 'round'; c.lineWidth = 0.09; c.strokeStyle = 'rgba(240,250,255,0.8)'; for (let j = 0; j < 4; j++) { const a = x + (r() - 0.5) * s * 1.6, e = y + (r() - 0.5) * s * 0.8; c.beginPath(); c.moveTo(a, e); c.lineTo(a + 0.7, e - 0.45); c.stroke(); } }
    for (let i = 0; i < F.w * F.h / 700; i++) { let x = r() * F.w, y = r() * F.h, a = (r() - 0.5) * 1.2; c.lineWidth = 0.13; c.strokeStyle = 'rgba(140,168,212,0.5)'; for (const o of [-0.3, 0.3]) { c.beginPath(); let px = x, py = y; c.moveTo(px, py + o); for (let j = 0; j < 9; j++) { px += Math.cos(a + Math.sin(j * 0.5 + i) * 0.3) * 1.3; py += Math.sin(a + Math.sin(j * 0.5 + i) * 0.3) * 1.3; c.lineTo(px, py + o); } c.stroke(); } }
    for (let i = 0; i < F.w * F.h / 24; i++) { const x = 1 + r() * (F.w - 2), y = 1 + r() * (F.h - 2); if (clear(x, y, 4)) bits.push([x, y, 0.5 + r() * 0.7, r()]); }
    G.Ground.floor(c, b, spot); // 모습마다 다른 바닥 무늬(battle-ground.js)
    // 캠프 언덕: 밝은 윗면과 아래쪽 그늘. 언덕 위에서는 상대에게 잘 안 보인다
    const HR = G.D.RULES.camp.hillRadius;
    for (const [x, y] of F.camps) {
      c.save(); c.beginPath(); c.arc(x + 0.25, y + 0.55, HR + 0.35, 0, 7); c.fillStyle = 'rgba(92,124,178,0.55)'; c.filter = 'blur(6px)'; c.fill(); c.filter = 'none';
      c.beginPath(); c.arc(x, y, HR, 0, 7); const g = c.createLinearGradient(0, y - HR, 0, y + HR); g.addColorStop(0, '#eef5fe'); g.addColorStop(1, '#cbdef6'); c.fillStyle = g; c.fill(); c.restore();
      spot(x - 1, y - 2, HR * 0.8, HR * 0.5, '#f4f9ff', 0.8); for (let i = 0; i < 16; i++) { const a = r() * 7, d = r() * 1.6; spot(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 0.9, 0.6, i % 3 ? '#ffffff' : '#a9c2e6', 0.8); }
    }
    { const [x, y] = F.flag; spot(x, y, 5, 4.2, '#dcebfd', 0.7); } // 한가운데. 눈 결정 무늬는 스킬 자리로 보여 두지 않는다
    for (const [x, y, s] of trees) spot(x + 0.5, y + 0.35, s * 1.5, s * 0.8, '#5c7cb2', 0.6);
    if (L.length) relief(c, cv, L, S);
    G.Ground.paint(c, b, spot); // 고지대와 비탈, 얼음판과 깊은 눈, 언 강
    for (const o of F.bushes || []) { spot(o.x + 0.35, o.y + 0.45, o.r * 1.25, o.r * 1.05, '#5c7cb2', 0.55); spot(o.x, o.y, o.r * 1.12, o.r * 1.12, '#86b5a8', 0.75); }
    for (const o of b.rocks) if ((F.rocks[o.id] || {}).pillar) spot(o.x + 1.1, o.y + 0.8, o.hl + 1.6, o.ht + 0.9, '#5c7cb2', 0.6, 0.5); // 키 큰 기둥의 긴 그늘
    for (const o of b.rocks) { if (o.low || G.Props.shade(c, b, o)) continue; c.fillStyle = 'rgba(84,112,164,0.5)'; c.fillRect(o.x - o.hl - 0.15, o.y - o.ht, o.hl * 2 + 0.6, o.ht * 2 + 0.45); }
    const map = new T.CanvasTexture(cv); map.anisotropy = 4; map.generateMipmaps = true;
    const draped = hb ? G.Ground.sheet(b, -GAP, F.w + GAP, -GAP, F.h + GAP) : null;
    const ground = new T.Mesh(draped || new T.PlaneGeometry(fw, fh).rotateX(-PI / 2), new T.ShaderMaterial({
      uniforms: { uMap: { value: map }, uT: waveT }, depthWrite: false,
      vertexShader: 'varying vec2 vUv; varying vec2 vP; void main() { vUv = uv; vP = (modelMatrix * vec4(position, 1.0)).xz; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uMap; uniform float uT; varying vec2 vUv; varying vec2 vP;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() { vec4 t = texture2D(uMap, vUv); vec3 c = t.rgb; float g = n(vP * 3.1) * 0.6 + n(vP * 9.0) * 0.4; c *= 0.965 + g * 0.07; vec2 q = floor(vP * 7.0); float s = step(0.988, h(q)) * smoothstep(0.35, 0.0, length(fract(vP * 7.0) - 0.5));
          float wet = smoothstep(0.92, 0.7, t.a); if (wet > 0.0) { float a = n(vP * vec2(0.8, 2.0) + vec2(uT * 0.2, uT * 0.09)) * 0.6 + n(vP * 2.6 - vec2(uT * 0.16, -uT * 0.06)) * 0.4; c += wet * (smoothstep(0.5, 0.8, a) * 0.16 - 0.03); s *= 1.0 - wet; } // 열린 물(그림의 알파가 낮은 곳)만 은은하게 일렁인다
          gl_FragColor = vec4(c + s * 0.22, 1.0); }`
    }));
    if (hb) ground.position.set(0, -0.02, 0); else ground.position.set(F.w / 2, -0.02, F.h / 2); ground.renderOrder = -9; props.add(ground);

    // 나무. many 의 tier: 그림을 낮춘 단계가 이것이 되면 그리지 않는다
        const M4 = new T.Matrix4(), many = (geo, color, list, place, tier = 9, mat = null) => { const m = new T.InstancedMesh(geo, mat || new T.MeshLambertMaterial({ color, flatShading: false }), list.length); list.forEach((o, i) => { const q = place(M4, o, i); if (hb) q.elements[13] += W.high(q.elements[12], q.elements[14]); m.setMatrixAt(i, q); }); // 나무와 바위와 소품은 모두 여기서 땅 위로 올린다
      m.frustumCulled = false; props.add(m); const all = m.instanceMatrix.array.slice(); geo.computeBoundingSphere(); herds.push({ m, all, n: list.length, tier, far: list.map((_, i) => geo.boundingSphere.radius * Math.max(...[0, 4, 8].map((c) => Math.hypot(all[i * 16 + c], all[i * 16 + c + 1], all[i * 16 + c + 2])))) }); return m; }; // far: 긴 바위는 가운데가 화면 밖이어도 끝이 보인다
    many(new T.CylinderGeometry(0.16, 0.22, 0.7, 7).translate(0, 0.35, 0), '#8a5f45', trees, (m, [x, y, s]) => m.makeScale(s, s, s).setPosition(x, 0, y), 3);
    [[1.05, 1.3, 1.0], [0.82, 1.1, 1.75], [0.55, 0.95, 2.4]].forEach(([rad, high, at]) => {
      many(new T.ConeGeometry(rad, high, 9).translate(0, at, 0), look.green, trees, (m, [x, y, s]) => m.makeScale(s, s, s).setPosition(x, 0, y), 3);
      many(new T.ConeGeometry(rad * 0.72, high * 0.66, 9).translate(0, at + high * 0.2, 0), '#f4f9ff', trees, (m, [x, y, s]) => m.makeScale(s, s, s).setPosition(x, 0, y), 3);
    });
    // 눈밭의 작은 것들: 조약돌과 마른 풀. 발목보다 낮아 싸움을 가리지 않는다
    const stone = bits.filter((q) => q[3] < 0.55), grass = bits.filter((q) => q[3] >= 0.55).flatMap(([x, y, s]) => [0, 1, 2].map((i) => [x + (i - 1) * 0.09, y + (i % 2) * 0.05, s, i - 1]));
    many(new T.DodecahedronGeometry(0.16), '#93a8cc', stone, (m, [x, y, s]) => m.makeScale(s * 1.2, s * 0.7, s).setPosition(x, 0.03, y), 1); many(new T.SphereGeometry(0.13, 7, 5), '#ffffff', stone, (m, [x, y, s]) => m.makeScale(s * 1.1, s * 0.5, s).setPosition(x, 0.1 * s + 0.02, y), 1);
    many(new T.ConeGeometry(0.03, 0.42, 4).translate(0, 0.2, 0), '#b49a72', grass, (m, [x, y, s, k]) => m.makeRotationZ(-k * 0.45).scale(new T.Vector3(1, s, 1)).setPosition(x, 0, y), 1);
    // 전장 끝의 눈 둔덕: 여기까지만 갈 수 있다는 것을 보여 준다
    const edge = []; const step = 1.25; for (let x = 0; x <= F.w; x += step) edge.push([x, -0.75], [x, F.h + 0.75]); for (let y = 0; y <= F.h; y += step) edge.push([-0.75, y], [F.w + 0.75, y]); if (!plain) for (let i = edge.length - 1; i >= 0; i--) if (G.Ground.wet(edge[i][0], edge[i][1], 0.3)) edge.splice(i, 1); // 강이 흘러 나가는 곳은 비운다
    many(new T.SphereGeometry(1, 12, 8), '#eef5ff', edge, (m, [x, y]) => { const s = 0.75 + r() * 0.35; return m.makeScale(s, s * 0.62, s).setPosition(x + (r() - 0.5) * 0.4, 0, y + (r() - 0.5) * 0.3); });
    G.Ground.build(b, many, props); // 벼랑, 비탈의 디딤, 눈 뭉치, 둘레의 꾸밈(battle-ground.js)
    G.Rocks.build(G.Ground.solid(b), many, r, props); // 바위(battle-rocks.js). 물과 벼랑은 위에서 그렸다
    { const m = G.Rocks.bushes(b, many, r); if (m) { const v = new T.InstancedMesh(m.geometry, new T.ShaderMaterial({ vertexColors: true, transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 11, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp, uniforms: { uMap: fog.mesh.material.uniforms.uMap, uField: fog.mesh.material.uniforms.uField, uFog: veilFog, uC: storm.mesh.material.uniforms.uC, uR: storm.mesh.material.uniforms.uR },
      vertexShader: 'varying vec3 vC; varying vec2 vP; void main() { vC = color; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform sampler2D uMap; uniform vec2 uField, uC; uniform float uFog, uR; varying vec3 vC; varying vec2 vP; void main() { float a = 0.5 * mix(1.0, smoothstep(0.12, 0.88, texture2D(uMap, vP / uField).r), uFog) * (1.0 - smoothstep(uR - 0.04, uR + 0.12, length(vP - uC))); if (a < 0.01) discard; gl_FragColor = vec4(vC, a); }' }), m.count); v.instanceMatrix = m.instanceMatrix; v.frustumCulled = false; v.renderOrder = 3.5; v.userData.of = m; stage.add(v); veils.push(v); } } // 덤불 앞의 병사는 그대로, 덤불에 가린 병사는 잎 사이로 비친다. 안개와 눈폭풍에 덮인 곳은 덮지 않는다(땅의 덤불만 어두워지고 이것은 밝게 남는다)
    // 캠프: 이글루와 깃발
    F.camps.forEach(([x, y], i) => {
      const H = homes[i], home = new T.Group(), color = G.M.TEAMS[b.players[i] ? G.hue(b, me, i) : G.COLOR.foe].color, one = (g, col, px, py, pz, to = props) => { const m = new T.Mesh(g, new T.MeshLambertMaterial({ color: col })); m.position.set(px, py, pz); to.add(m); return m; };
      home.position.set(H.x, W.high(H.x, H.y), H.y); home.rotation.y = Math.atan2(H.oy, -H.ox); props.add(home); // 문이 캠프 쪽을 본다
      one(new T.SphereGeometry(3, 20, 10, 0, PI * 2, 0, PI / 2), '#f0f6ff', 0, 0, 0, home); one(new T.CylinderGeometry(1.15, 1.15, 2, 16, 1, false, 0, PI).rotateZ(PI / 2).rotateX(-PI / 2), '#dfeafb', 3, 0, 0, home); one(new T.CircleGeometry(0.85, 16, 0, PI).rotateY(PI / 2), '#3b4f7d', 4.02, 0.02, 0, home);
      const at = b.banners && b.banners[i], k = H.ox || H.oy, px = at ? at.hx : x + (H.ox ? H.ox * 4.4 : -3 * k), py = at ? at.hy : y + (H.ox ? 3 * k : H.oy * 4.4), pz = W.high(px, py), pole = one(new T.CylinderGeometry(0.07, 0.09, 3.4, 8), '#8a6a52', px, 1.7 + pz, py); const f = one(new T.PlaneGeometry(1.5, 0.95, 10, 1).translate(0.75, 0, 0), color, px, 2.85 + pz, py); f.material.side = T.DoubleSide; f.userData.wave = f.geometry.attributes.position.array.slice(); W.flags = i ? W.flags.concat(f) : [f]; W.poles = i ? W.poles.concat(pole) : [pole];
    });
    fog.size(F); storm.mesh.position.set(F.w / 2, 0.03, F.h / 2); storm.mesh.scale.set(fw, 1, fh);
    // 안개와 눈폭풍도 솟은 땅을 따라 덮는다
    for (const m of [fog.mesh, storm.mesh]) { if (m.geometry !== PLANE) m.geometry.dispose(); m.geometry = PLANE; }
    if (hb) { storm.mesh.geometry = G.Ground.turned(draped); storm.mesh.position.set(0, 0.03, 0); storm.mesh.scale.set(1, 1, 1); fog.mesh.geometry = G.Ground.sheet(b, -GAP * 1.5, F.w + GAP * 1.5, -GAP * 1.5, F.h + GAP * 1.5, true); fog.mesh.position.set(0, 0.02, 0); fog.mesh.scale.set(1, 1, 1); }
  }
  // 비탈의 명암을 땅 그림에 굽는다: 빛(왼쪽 위)을 보는 비탈은 희게, 등진 비탈은 푸른 그늘로. 언덕 위는 조금 밝고 분지 바닥은 조금 푸르다. 비탈은 열여섯 면으로 꺾어 칠한다
  function relief(c, cv, L, S) {
    const lx = -0.45, ly = -0.89, FACE = 16, LIP = 0.38, WHITE = [252, 254, 255], SHADE = [104, 138, 196], DEEP = [70, 100, 164], LOW = [134, 166, 216], h1 = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
    c.save(); for (const o of L) if (o.h > 0) { c.beginPath(); c.arc(o.x + 0.8 * o.h, o.y + 1.3 * o.h, o.r + o.skirt * 0.9, 0, 7); c.fillStyle = 'rgba(84,114,170,0.62)'; c.filter = 'blur(10px)'; c.fill(); } else { c.save(); c.beginPath(); c.arc(o.x, o.y, o.r, 0, 7); c.clip(); c.beginPath(); c.rect(o.x - o.r - 2, o.y - o.r - 2, o.r * 2 + 4, o.r * 2 + 4); c.arc(o.x - 0.7 * o.h, o.y - 1.2 * o.h, o.r, 0, 7); c.fillStyle = 'rgba(84,114,170,0.62)'; c.filter = 'blur(6px)'; c.fill('evenodd'); c.restore(); } c.restore(); // 언덕이 땅에 드리운 그늘, 분지의 벽이 바닥에 드리운 그늘
    L.forEach((o, n) => {
      const R = o.r + o.skirt + LIP + 1 / S, px0 = Math.max(0, Math.floor((o.x - R + GAP) * S)), py0 = Math.max(0, Math.floor((o.y - R + GAP) * S)), px1 = Math.min(cv.width, Math.ceil((o.x + R + GAP) * S)), py1 = Math.min(cv.height, Math.ceil((o.y + R + GAP) * S)); if (px1 <= px0 || py1 <= py0) return;
      const img = c.getImageData(px0, py0, px1 - px0, py1 - py0), d = img.data;
      for (let j = 0; j < img.height; j++) for (let i = 0; i < img.width; i++) {
        const x = (px0 + i + 0.5) / S - GAP, y = (py0 + j + 0.5) / S - GAP; let own = -1, gx = 0, gy = 0, z = 0, even = 1, lip = 0, under = 0, grain = 0;
        for (let m = 0; m < L.length; m++) {
          const q = L[m], dx = x - q.x, dy = y - q.y, e = Math.hypot(dx, dy) - q.r; if (e >= q.skirt + LIP + 0.5 / S) continue; if (own < 0) own = m;
          const hi = q.h > 0 ? -e : e - q.skirt; // 위쪽 가장자리에서 평평한 윗면으로 들어온 거리. 비탈에서는 음수다
          if (e < q.skirt) z += e <= 0 ? q.h : q.h * (1 - e / q.skirt);
          lip = Math.max(lip, clamp(hi * S + 0.5, 0, 1) * clamp((LIP - hi) / (LIP * 0.3), 0, 1)); // 눈 턱: 윗면의 가장자리가 희게 도드라진다
          const on = clamp(e * S + 0.5, 0, 1) * clamp((q.skirt - e) * S + 0.5, 0, 1); if (on <= 0) continue; // on: 비탈에 든 만큼. 가장자리 한 점을 섞어 계단지지 않게 한다
          const turn = Math.atan2(dy, dx), a = Math.floor(turn / (2 * PI / FACE) + 0.5) * (2 * PI / FACE), k = -q.h / q.skirt * on, lines = Math.round((q.r + q.skirt / 2) * 2 * PI / 0.5);
          gx += Math.cos(a) * k; gy += Math.sin(a) * k; even *= 1 - on; under = Math.max(under, on * clamp(1 + hi / 0.55, 0, 1)); grain += on * (h1(Math.floor((turn / (2 * PI) + 0.5) * lines) + m * 31) - 0.5); // under: 턱 바로 아래의 짙은 그늘. grain: 비탈을 따라 흘러내리는 결
        }
        if (own !== n) continue; // 겹친 곳은 한 번만 칠한다
        const lit = (gx * lx + gy * ly) * 2.4, to = lit < 0 ? WHITE : SHADE, k = Math.min(0.85, Math.abs(lit)), dark = lit > 0 ? under * Math.min(1, lit * 2) * 0.5 : 0, flat = even * (z > 0 ? Math.min(0.6, z * 0.4) : Math.min(0.55, -z * 0.45)), tone = z > 0 ? WHITE : LOW, rise = lip * even * 0.85, p = (j * img.width + i) * 4;
        for (let e = 0; e < 3; e++) { let v = d[p + e]; v += (to[e] - v) * k; v += (DEEP[e] - v) * dark; v *= 1 + grain * 0.09; v += (tone[e] - v) * flat; v += (WHITE[e] - v) * rise; d[p + e] = v; }
      }
      c.putImageData(img, px0, py0);
    });
  }
  const PLANE = new T.PlaneGeometry(1, 1).rotateX(-PI / 2);
  const ONCE = (ref) => ({ stencilWrite: true, stencilRef: ref, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp }); // 벼랑에서 면이 화면에 겹쳐도 한 화소를 한 번만 칠한다(높은 칸부터 그린다)

  // 깊이를 쓰지 않는 덤불은 먼 것부터 칠해야 한다. 가로 화면은 위쪽(y 가 작은 쪽)이, 세로로 돌려 보면 오른쪽(x 가 큰 쪽)이 멀다
  function far(h) { h.tall = W.tall; const n = h.n, o = Array.from({ length: n }, (_, i) => i), all = h.all.slice(), f = h.far.slice(); o.sort((a, c) => (W.tall ? all[c * 16 + 12] - all[a * 16 + 12] : all[a * 16 + 14] - all[c * 16 + 14])); o.forEach((from, i) => { h.all.set(all.subarray(from * 16, from * 16 + 16), i * 16); h.far[i] = f[from]; }); }
  // 화면에 드는 땅의 네모. 소품은 이보다 PAD 칸 넓게 추려 보내고, 카메라가 그 안에서 움직이는 동안은 다시 추리지 않는다
  const PAD = 10, TALL = 7; let seenBox = null; // TALL: 큰 나무의 꼭대기가 화면에 드는 거리
  function sight() { let l = 1e9, r = -1e9, t = 1e9, d = -1e9; for (const [x, y] of [[0, 0], [W.w, 0], [W.w, W.h], [0, W.h]]) { const p = W.toField(x, y); l = Math.min(l, p.x); r = Math.max(r, p.x); t = Math.min(t, p.y); d = Math.max(d, p.y); } return { l, r, t, d }; }
  function cull(q) {
    const s = seenBox; if (s && s.tier === W.tier && q.l - TALL >= s.l && q.r + TALL <= s.r && q.t - TALL >= s.t && q.d + TALL <= s.d && s.r - s.l < q.r - q.l + PAD * 3) return; // 끝의 것: 당겨 봐서 네모가 훨씬 작아졌으면 다시 추린다
    const o = seenBox = { l: q.l - PAD, r: q.r + PAD, t: q.t - PAD, d: q.d + PAD, tier: W.tier };
    for (const { m, all, n, tier, far } of herds) {
      const to = m.instanceMatrix.array; let k = 0; if (W.tier < tier) for (let i = 0; i < n; i++) { const j = i * 16, x = all[j + 12], y = all[j + 14], z = far[i]; if (x + z < o.l || x - z > o.r || y + z < o.t || y - z > o.d) continue; for (let e = 0; e < 16; e++) to[k * 16 + e] = all[j + e]; k++; }
      m.count = k; m.visible = k > 0; m.instanceMatrix.needsUpdate = true;
    }
  }

  // ───────── 안개: 우리 편이 보는 곳을 0.5칸 격자에 적어 부드럽게 덮는다 ─────────
  const CELL = 2;
  const fog = {
    on: true, n: 0, m: 0, want: null, soft: null, now: null, data: null, tex: null, hills: null,
    mesh: new T.Mesh(PLANE, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, ...ONCE(21), uniforms: { uMap: { value: null }, uColor: { value: new T.Color('#16244a') }, uDark: { value: 0.5 }, uField: { value: new T.Vector2() } },
      vertexShader: 'varying vec2 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform sampler2D uMap; uniform vec3 uColor; uniform float uDark; uniform vec2 uField; varying vec2 vP; void main() { float v = texture2D(uMap, vP / uField).r; gl_FragColor = vec4(uColor, uDark * (1.0 - smoothstep(0.12, 0.88, v))); }' })),
    size(F) {
      fog.n = F.w * CELL; fog.m = F.h * CELL; const k = fog.n * fog.m; fog.want = new Float32Array(k); fog.now = new Float32Array(k); fog.soft = new Float32Array(k); fog.data = new Uint8Array(k); fog.hills = new Int8Array(k).fill(-1);
      const R = G.D.RULES.camp.hillRadius; F.camps.forEach(([x, y], h) => { for (let j = 0; j < fog.m; j++) for (let i = 0; i < fog.n; i++) if (Math.hypot((i + 0.5) / CELL - x, (j + 0.5) / CELL - y) <= R) fog.hills[j * fog.n + i] = h; });
      if (fog.tex) fog.tex.dispose(); fog.tex = new T.DataTexture(fog.data, fog.n, fog.m, T.RedFormat); fog.tex.minFilter = fog.tex.magFilter = T.LinearFilter; fog.tex.unpackAlignment = 1; fog.tex.needsUpdate = true;
      const u = fog.mesh.material.uniforms; u.uMap.value = fog.tex; u.uField.value.set(F.w, F.h); fog.mesh.position.set(F.w / 2, 0.02, F.h / 2); fog.mesh.scale.set(F.w + GAP * 3, 1, F.h + GAP * 3); fog.mesh.renderOrder = 50;
    },
    // eyes: [{ x, y, r, hill }]
    see(eyes, all) {
      const { n, m, want, hills } = fog, near = G.D.RULES.hill.seeDist; if (all) { want.fill(1); fog.soft.fill(1); return; } want.fill(0);
      for (const e of eyes) {
        const x0 = Math.max(0, Math.floor((e.x - e.r) * CELL)), x1 = Math.min(n - 1, Math.ceil((e.x + e.r) * CELL)), y0 = Math.max(0, Math.floor((e.y - e.r) * CELL)), y1 = Math.min(m - 1, Math.ceil((e.y + e.r) * CELL));
        for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
          const k = j * n + i; if (want[k] >= 1) continue;
          const dx = (i + 0.5) / CELL - e.x, dy = (j + 0.5) / CELL - e.y, h = hills[k], r = h >= 0 && h !== e.hill && !e.sky ? Math.min(near, e.r) : e.r, v = (r - Math.sqrt(dx * dx + dy * dy)) * 0.9 + 0.5; if (v > want[k]) want[k] = v > 1 ? 1 : v;
        }
      }
      // 보여 줄 때만 둘레를 섞어 계단진 가장자리를 없앤다. 보이는지 따지는 값(want)은 그대로다
      const S = fog.soft; for (let j = 0; j < m; j++) { const u = j > 0 ? -n : 0, d = j < m - 1 ? n : 0; for (let i = 0; i < n; i++) { const k = j * n + i, l = i > 0 ? -1 : 0, r = i < n - 1 ? 1 : 0; S[k] = (want[k] * 4 + (want[k + u] + want[k + d] + want[k + l] + want[k + r]) * 2 + want[k + u + l] + want[k + u + r] + want[k + d + l] + want[k + d + r]) / 16; } }
    },
    at(x, y) { if (!fog.on) return true; const i = Math.floor(x * CELL), j = Math.floor(y * CELL); return i >= 0 && j >= 0 && i < fog.n && j < fog.m && fog.want[j * fog.n + i] > 0.4; },
    frame(dt, snap) { const k = snap ? 1 : 1 - Math.exp(-dt * 7), { soft, now, data } = fog; for (let i = 0; i < soft.length; i++) { now[i] += (soft[i] - now[i]) * k; data[i] = now[i] * 255; } fog.tex.needsUpdate = true; const u = fog.mesh.material.uniforms, c = G.FOG_COLORS[G.conf.fogColor] || G.FOG_COLORS[0]; u.uColor.value.set(c[0]); u.uDark.value = G.conf.fogDark; }
  };
  land.add(fog.mesh);

  // ───────── 눈폭풍: 원 밖은 흩날리는 눈보라로 채우고, 다음에 삼켜질 곳은 옅게 물들인다. 선은 긋지 않는다 ─────────
  const storm = { mesh: new T.Mesh(PLANE, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, ...ONCE(22), uniforms: { uC: { value: new T.Vector2() }, uR: { value: 99 }, uN: { value: -1 }, uT: { value: 0 }, uSoon: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec2 uC; uniform float uR, uN, uT, uSoon; varying vec2 vP;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { float d = length(vP - uC); vec2 q = vP + vec2(-uT * 5.0, uT * 1.6); float s = n(vec2(q.x * 0.35 + q.y * 0.12, q.y * 1.1)) * 0.6 + n(q * vec2(0.9, 2.6)) * 0.4;
        float out1 = smoothstep(uR - 0.04, uR + 0.12, d); vec4 c = vec4(mix(vec3(0.60, 0.60, 0.90), vec3(0.96, 0.98, 1.0), 0.55 * smoothstep(0.35, 0.75, s)), out1 * (0.50 + 0.25 * s));
        if (uN >= 0.0 && out1 < 0.99) { float soon = smoothstep(uN - 0.15, uN + 0.35, d) * (1.0 - out1); c = mix(c, vec4(1.0, 0.56, 0.30, 0.0), soon); c.a = max(c.a, soon * (0.17 + 0.08 * uSoon * sin(uT * 5.0) + 0.05 * s)); }
        float rim = smoothstep(uR - 0.3, uR - 0.18, d) * (1.0 - smoothstep(uR + 0.18, uR + 0.3, d)); c = mix(c, d < uR ? vec4(0.11, 0.16, 0.30, 0.55) : vec4(1.0, 1.0, 1.0, 0.95), rim); // 경계는 안쪽 어두운 띠와 바깥 흰 띠로 또렷하게. 눈보라 무늬에 묻히지 않는다
        if (c.a < 0.004) discard; gl_FragColor = c; }` })) };
  storm.mesh.renderOrder = 60; land.add(storm.mesh);

  // 내리는 눈. 카메라를 따라다니는 상자 안에서 돈다
  const FLAKES = 420, flakes = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: '#ffffff', size: 0.11, transparent: true, opacity: 0.8, depthWrite: false }));
  { const p = new Float32Array(FLAKES * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random(); flakes.geometry.setAttribute('position', new T.BufferAttribute(p, 3)); flakes.userData.seed = p.slice(); flakes.frustumCulled = false; flakes.renderOrder = 70; stage.add(flakes); }
  function snowfall() {
    flakes.visible = W.tier < 2; if (!flakes.visible) return; const FALL = W.tier ? FLAKES / 3 : FLAKES; flakes.geometry.setDrawRange(0, FALL);
    const p = flakes.geometry.attributes.position.array, s = flakes.userData.seed, t = W.time, B = W.w / W.px > 80 ? 132 : W.w / W.px > 42 ? 88 : 44, wrap = (v, c) => c + ((v - c) % B + B * 1.5) % B - B / 2;
    for (let i = 0; i < FALL; i++) { const k = 0.6 + s[i * 3 + 1] * 0.8; p[i * 3] = wrap(s[i * 3] * B - t * 0.9 * k + Math.sin(t * k + i) * 0.4, W.x); p[i * 3 + 1] = 12 - ((s[i * 3 + 1] * 12 + t * 1.3 * k) % 12); p[i * 3 + 2] = wrap(s[i * 3 + 2] * B + t * 0.35 * k, W.y); }
    flakes.geometry.attributes.position.needsUpdate = true;
  }

  // ───────── 카메라 ─────────
  function resize() {
    W.w = innerWidth; W.h = innerHeight; W.tall = !!W.turn && W.h > W.w * 1.05; // W.turn: 세로 화면에서 돌려 보기(휴대폰용. PC 는 쓰지 않는다)
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, W.tier ? [1, 1, 0.75, 0.5][W.tier] : Math.min(W.w, W.h) < 500 ? 2 : 1.75)); gl.setSize(W.w, W.h, false);
    W.yaw = W.tall ? -PI / 2 : 0; // 세로 화면에서는 상대가 위쪽에 오게 돌려 본다
    cam.aspect = W.w / W.h; place();
  }
  W.ease = (tier) => { if (W.tier > 1 && tier < 2) crowd.outline(true); W.tier = tier; resize(); }; // 그림 낮추기(battle-ease.js)
  const basePx = () => { const small = Math.min(W.w, W.h) < 500; return small ? (W.tall ? 28.5 : 25) : 56; }; // PC 는 화면 크기와 상관없이 한 칸 56픽셀. 병사 키가 70픽셀을 조금 넘는다(사용자가 정한 아래 끝). 화면이 크면 전장이 더 보인다
  // 당기고 미는 끝. 가장 밀면 전장 가로와 세로의 0.6 이 보인다
  W.far = () => Math.min(0.75, Math.min(W.w / W.field.w, W.h / 0.82 / W.field.h) / 0.6 / basePx()); W.near = 2.2; W.setZoom = (z) => { W.zoom = clamp(z, W.far(), W.near); };
  // 시작과 결과 화면의 뒤 그림: 쫓던 자리를 부드럽게 따라간다(용수철). 작은 흔들림은 무시한다
  function spring(cur, to, v, smooth, dt) { const w = 2 / smooth, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), c = cur - to, t = (v + w * c) * dt; return [to + (c + t) * e, (v - w * t) * e]; }
  function place() {
    W.px = basePx() * W.zoom; crowd.thin(clamp(W.px / 42, 0.65, 1)); const dist = W.h / (2 * TAN * W.px), a = W.yaw;
    cam.position.set(W.x + Math.sin(a) * Math.cos(PITCH) * dist, Math.sin(PITCH) * dist, W.y + Math.cos(a) * Math.cos(PITCH) * dist); cam.lookAt(W.x, 0, W.y);
    const I = W.inset; cam.near = dist * 0.3; cam.far = dist * 3 + 60; cam.setViewOffset(W.w, W.h, (I.r - I.l) / 2, (I.b - I.t) / 2, W.w, W.h); cam.updateMatrixWorld(); // 단추에 가리지 않는 곳의 한가운데에 부대를 둔다
  }
  let tx = 7, ty = 20;
  W.aim = (x, y, dt, quick) => {
    const F = W.field, gx = clamp(x, 3, F.w - 3), gy = clamp(y, 3, F.h - 3), dead = quick ? 0 : 0.7, d = Math.hypot(gx - tx, gy - ty);
    if (d > dead) { const k = (d - dead) / d; tx += (gx - tx) * k; ty += (gy - ty) * k; }
    [W.x, W.vx] = spring(W.x, tx, W.vx, quick ? 0.22 : 0.62, dt); [W.y, W.vy] = spring(W.y, ty, W.vy, quick ? 0.22 : 0.62, dt); place();
  };
  W.jump = (x, y) => { W.x = tx = x; W.y = ty = y; W.vx = W.vy = 0; place(); };
  const v = new T.Vector3(), ray = new T.Raycaster(), ndc = new T.Vector2(), flat = new T.Plane(new T.Vector3(0, 1, 0), 0);
  W.toScreen = (x, y, high = 0) => { v.set(x, high + W.high(x, y), y).project(cam); return { x: (v.x + 1) / 2 * W.w, y: (1 - v.y) / 2 * W.h }; };
  W.toField = (sx, sy) => { ndc.set(sx / W.w * 2 - 1, 1 - sy / W.h * 2); ray.setFromCamera(ndc, cam); const p = ray.ray.intersectPlane(flat, v); if (!p) return { x: W.x, y: W.y }; if (!hb) return { x: p.x, y: p.z };
    // 솟은 땅: 눈길을 따라 내려가다 땅에 닿는 첫 자리. 가장 높은 데서 가장 낮은 데까지만 훑고 둘로 좁힌다
    const o = ray.ray.origin, d = ray.ray.direction, over = (t) => o.y + d.y * t - hb.heightAt(o.x + d.x * t, o.z + d.z * t), end = (pit - o.y) / d.y; let a = (top - o.y) / d.y, e = a;
    while (e < end) { e = Math.min(end, e + 0.15); if (over(e) <= 0) break; a = e; }
    for (let i = 0; i < 14; i++) { const m = (a + e) / 2; if (over(m) > 0) a = m; else e = m; }
    return { x: o.x + d.x * e, y: o.z + d.z * e }; };
  // 가려지지 않는 화면 안에 있나
  W.onScreen = (p, pad = 0) => p.x > W.inset.l + pad && p.x < W.w - W.inset.r - pad && p.y > W.inset.t + pad && p.y < W.h - W.inset.b - pad;

  const calm = matchMedia('(prefers-reduced-motion: reduce)'); W.quake = 0; W.shake = (k) => { if (!calm.matches) W.quake = Math.max(W.quake, k); };
  function render(b) {
    const s = b.storm(), u = storm.mesh.material.uniforms, t = b.now / 30;
    const q0 = sight(), safe = Math.min(s.r, s.next ? s.next.r : 1e9) - 0.5; cull(q0); if (W.tier > 1) crowd.outline(false);
    storm.mesh.visible = (s.permille > 0 || !!s.next) && Math.hypot(Math.max(s.x - q0.l, q0.r - s.x), Math.max(s.y - q0.t, q0.d - s.y)) > safe; // 화면이 모두 원 안이면 그릴 것이 없다
    u.uC.value.set(s.x, s.y); u.uR.value = s.r; u.uN.value = s.next ? s.next.r : -1; u.uT.value = waveT.value = W.time; u.uSoon.value = s.next && t > s.next.from / 30 - 5 ? 1 : 0;
    G.Rocks.fade(b); fog.mesh.visible = fog.on; veilFog.value = fog.on ? 1 : 0; for (const m of veils) { const h = herds.find((q) => q.m === m.userData.of); if (h.tall !== W.tall) { far(h); seenBox = null; cull(q0); } m.count = m.userData.of.count; m.visible = m.userData.of.visible; }
    for (const f of W.flags || []) { const p = f.geometry.attributes.position, o = f.userData.wave; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(o[i * 3] * 3.4 - W.time * 5) * 0.12 * o[i * 3]); p.needsUpdate = true; }
    snowfall(); const q = W.quake; if (q > 0.01) { cam.position.x += Math.sin(W.time * 71) * q * 0.16; cam.position.y += Math.sin(W.time * 83) * q * 0.16; cam.updateMatrixWorld(); W.quake *= 0.86; } // 짧은 흔들림. 그리는 동안만 옮겨, 마우스가 가리키는 자리는 그대로다
    gl.clear(); gl.render(land, cam); gl.render(stage, cam); if (q > 0.01) place();
  }
  Object.assign(W, { build, fog, render, resize, place });
  G.W = W; addEventListener('resize', resize);
})(window.SnowGame);
