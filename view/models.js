// Jury Snow! 유닛 모형. 앞 +x, 위 +y, 오른쪽 +z. 단위는 칸, 원점은 발밑이다.
//
// 구조
//  - 유닛 하나 = 합친 지오메트리 하나. 꼭짓점마다 마디 번호·색·부대 색 여부를 갖는다.
//  - 마디 행렬은 유닛마다 데이터 텍스처 한 줄에 담아 셰이더가 읽는다. 그래서 병종 하나를 몇 마리 그려도
//    InstancedMesh 두 번(몸, 테두리)이면 끝난다.
//  - 유닛 더하기: define(id, { name, r, rig, build, attack, skill, ... }) 한 번 부르면 된다. 맨 아래 유닛들이 그 예다. id 는 core/units.js 와 같다.
//
// 쓰는 법
//  const crowd = SnowModels.createCrowd(scene, { max: 120 });
//  매 프레임: crowd.begin(camera, 화면 높이 px); crowd.add({ type, team, x, z, yaw, clip, t, ... }); crowd.end();
//  은신: add({ stealth: 0~1 }) 는 내 편에게 반투명, foe: true 를 더하면 적의 눈이라 아예 안 보인다. 발자국은 crowd.foot(x, z, yaw, side, life, foe) 로 따로 찍는다. foe 가 참이면 적의 눈이라 FOE_FOOT 만큼 옅고 빨리 지워진다.
//  째깍 눈덩이: crowd.bomb({ x, z, team, left, total }). 터질 때는 crowd.blast(x, z, 지난 정도 0~1, 반지름).
//  눈구덩이: crowd.pit({ x, z, team, open: 0 숨음 ~ 1 드러남, fill: 0~1 메워진 정도, foe, seen }). 숨은 것은 판 편에게만 보인다(foe 면 안 그린다. 들켰으면 seen: true).
//  구르는 눈덩이: crowd.roller({ x, z, yaw, dist 굴러온 거리, radius }).
//  범위 면: crowd.zone({ x, z, radius, hex, alpha, yaw, half }). 북소리에 힘을 받은 아군: add({ cheer: true }).
//  찬바람: add({ chill: true }). 느려짐(slow)과 따로 켠다.
//  계속 뿜기·북 치기(눈보라꾼, 북치기 스킬): add({ clip: 'attack' 또는 'skill', hold: true, t }) 면 t 가 아무리 커져도 뿜는 부분을 되풀이한다.
//  눈토끼 영웅: add({ type: 'rabbitHero', look }). look 은 looks.js 의 SnowLooks.lookFor(닉네임, roll) 이 준다(없으면 기본 눈토끼).
//    영웅만의 동작 clip: 'find'(찾아냄. aim: 숨은 스파이 쪽의 월드 방향, yaw 와 같은 라디안), 'appear'(다시 나타남), 'win'(이김. 저절로 되풀이). 내려찍기의 범위는 radius.
//  눈덩이 투석기: clip 'deploy'(자리 잡기 2초) → 'deployed'(자리 잡은 대기) → 'attack'·'skill' → 'pack'(접기 1.2초). 자리 잡은 채 맞음·멈칫·쓰러짐은 deployed: true.
//    바위가 팔을 떠나는 때는 UNITS.catapult.fire. 떨어질 자리 crowd.target({ x, z, radius, k }), 날아가는 바위 crowd.rock({ fromX, fromZ, x, z, k, radius }), 떨어진 순간 crowd.crash({ x, z, k, radius }). k 는 모두 0~1.
//  낚싯줄: add({ type: 'fisher', clip: 'attack', reach: 갈고리가 닿을 거리 }).
window.SnowModels = (() => {
  'use strict';
  const T = window.THREE, PI = Math.PI, RAD = PI / 180;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;

  // 은신한 스파이의 발자국이 적의 눈에 보이는 정도(사용자 결정, 2026-12-24). 우리 편이 보는 것에 견준 비율이다.
  const FOE_FOOT = { dark: 1 / 8, stay: 1 / 4 }; // dark 진하기, stay 남는 시간

  // ───────── 색 ─────────
  const HEX = {
    snow: '#ffffff', trim: '#fffaf1', ink: '#1d2a4d', carrot: '#ff8a1f', cheek: '#ff9db0', wood: '#a0683c', woodLight: '#d79a58',
    metal: '#9fb0cc', metalDark: '#4a5678', ice: '#86e2ff', gold: '#ffc93c', penguin: '#7d95c9', mint: '#22d6a0', mouth: '#a8344e', tongue: '#ff8b9c', paleIce: '#cdeeff', pink: '#ffc3cf', sack: '#f1ddb0',
    dog: '#e9a45c', dogLight: '#fff0d9', wolf: '#8d9bbd', wolfDark: '#5a6890', wolfLight: '#e6ecf8', fish: '#6fb7e8', pitDeep: '#33508c', pitMid: '#6688c4', pitCover: '#c4d9f2', crack: '#6d8dc2',
  };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); // 색 관리를 거치지 않은 화면 색 그대로
  // 겉칠: [색, 부대 색을 곱할 정도, 반짝임, 테두리 여부]
  const PAINT = { P: ['#ffffff', 1, 0, 1], Pdark: ['#c3c0d2', 1, 0, 1] };
  for (const [k, hex] of Object.entries(HEX)) PAINT[k] = [hex, 0, { metal: 0.7, metalDark: 0.6, ice: 1, gold: 0.8, paleIce: 1 }[k] || 0, ['ink', 'cheek', 'mouth', 'tongue', 'pitDeep', 'pitMid', 'pitCover', 'crack'].includes(k) ? 0 : 1];
  PAINT.button = ['#3a4a75', 0, 0.4, 0];

  // 색약에서도 갈리는 네 색. 색에만 기대지 않도록 발밑 모양도 다르다.
  const TEAMS = [
    { id: 'red', name: '빨강', shape: '원', color: '#e8432e', sides: 40, grow: 1, turn: 0 },
    { id: 'blue', name: '파랑', shape: '네모', color: '#1f55d8', sides: 4, grow: 1.2, turn: 45 },
    { id: 'ink', name: '먹색', shape: '세모', color: '#33333d', sides: 3, grow: 1.42, turn: 90 },
    { id: 'yellow', name: '노랑', shape: '육각', color: '#ffd21f', sides: 6, grow: 1.08, turn: 0 },
    { id: 'pal', name: '하늘', shape: '세모', color: '#2cc0dc', sides: 3, grow: 1.42, turn: 90 }, // 2대2 에서 같은 편
  ];

  // 표에 없는 색은 '#rrggbb' 로 바로 쓴다. 끝에 '!' 를 붙이면 테두리가 없다.
  const paintFor = (p) => PAINT[p] || (PAINT[p] = [p.slice(0, 7), 0, 0, p[7] ? 0 : 1]);

  // ───────── 도형 만들기 ─────────
  // 마디: B 몸, H 머리, E 눈, G 눈빛(눈을 감으면 0 이 되어 셰이더가 반사광을 끈다), A 오른손·주무기, L 왼손, X 따로 노는 것(손의 눈덩이, 모자 꼬리), T 모자
  // 네발짐승을 부리는 유닛만 더 쓰는 마디: D 가슴, S 엉덩이, N 목·머리, J 아래턱, W 꼬리, 다리 넷(F 앞 / K 뒤, R 오른쪽 / L 왼쪽)의 위아래(2)
  const ZERO3 = [0, 0, 0], PLAIN = 8, BONES = ['B', 'H', 'E', 'A', 'L', 'X', 'T', 'G', 'D', 'S', 'N', 'J', 'W', 'FR', 'FR2', 'FL', 'FL2', 'KR', 'KR2', 'KL', 'KL2'];
  const PARENT = { S: 'D', N: 'D', J: 'N', W: 'S', FR: 'D', FR2: 'FR', FL: 'D', FL2: 'FL', KR: 'S', KR2: 'KR', KL: 'S', KL2: 'KL' };

  const seat = (v, o, s) => v.map((a, i) => a * s + o[i]); // 줄이고 옮긴 자리
  // 눈 표시: 셰이더가 이 좌표로 반사광과 눈동자를 면 위에 그린다. 가운데가 0, 가장자리가 1. kind 1 까만 눈, 2 색 눈, 3 밝은 테를 두른 까만 눈
  const eyed = (g, h, w, kind = 1) => { const p = g.attributes.position, e = []; for (let i = 0; i < p.count; i++) e.push(p.getZ(i) / w, p.getY(i) / h, kind); g.setAttribute('eye', new T.Float32BufferAttribute(e, 3)); return g; };
  // 섬세함 q(1 이상 = 가까이)를 받아 조각을 모으는 도구 상자
  function Kit(q, rig) {
    const parts = []; let bone = 0, off = [0, 0, 0], mag = 1;
    const seg = (n, least = 5) => Math.max(least, Math.round(n * q));
    const k = {
      near: q >= 1, rig,
      on(name) { bone = BONES.indexOf(name); return k; },
      // 이 뒤로 붙이는 것을 통째로 줄이고 옮긴다(탈것 위의 작은 눈사람)
      at(o = [0, 0, 0], s = 1) { off = o; mag = s; return k; },
      // 자리와 회전(도, X→Y→Z 순)을 주어 붙인다
      add(g, paint, pos = [0, 0, 0], rot = [0, 0, 0]) {
        if (rot[0]) g.rotateX(rot[0] * RAD); if (rot[1]) g.rotateY(rot[1] * RAD); if (rot[2]) g.rotateZ(rot[2] * RAD);
        g.translate(pos[0], pos[1], pos[2]); if (mag !== 1) g.scale(mag, mag, mag); if (off[0] || off[1] || off[2]) g.translate(...off); parts.push({ g, paint: paintFor(paint), bone }); return k;
      },
      ball(r, s = [1, 1, 1], n = 14) { return new T.SphereGeometry(r, seg(n * 1.5, 7), seg(n, 5)).scale(...s); },
      dome(r, s = [1, 1, 1], n = 14) { return new T.SphereGeometry(r, seg(n * 1.5, 8), seg(n * 0.6, 4), 0, PI * 2, 0, PI * 0.5).scale(...s); },
      tube(a, b, h, n = 16) { return new T.CylinderGeometry(a, b, h, seg(n, 6)); },
      cone(r, h, n = 12) { return new T.ConeGeometry(r, h, seg(n, 5)); },
      ring(R, w, n = 22, arc = PI * 2) { return new T.TorusGeometry(R, w, seg(8, 5), seg(n, 8), arc); },
      flatRing(R, w, n = 22) { return k.ring(R, w, n).rotateX(PI / 2); },
      // 솜털 테: 고리를 올록볼록하게
      fluff(R, w, bumps = 11) {
        const g = k.near ? new T.TorusGeometry(R, w, 8, bumps * 4) : new T.TorusGeometry(R, w * 1.06, 5, 12), p = g.attributes.position;
        if (k.near) {
          for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), m = 0.86 + 0.32 * Math.abs(Math.cos(a * bumps / 2)), cx = Math.cos(a) * R, cy = Math.sin(a) * R;
            p.setXYZ(i, cx + (x - cx) * m, cy + (y - cy) * m, p.getZ(i) * m);
          }
          g.computeVertexNormals();
          const n = g.attributes.normal; for (let j = 0, row = bumps * 4 + 1; j <= 8; j++) { const a = j * row, b = a + row - 1; n.setXYZ(b, n.getX(a), n.getY(a), n.getZ(a)); }
        }
        return g.rotateX(PI / 2);
      },
      // 털방울
      pom(r) {
        const g = k.ball(r, [1, 1, 1], 10), p = g.attributes.position;
        if (k.near) for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, m = 1 + 0.09 * Math.sin(x * 7 + 1) * Math.sin(y * 7) + 0.07 * Math.sin(z * 9); p.setXYZ(i, x * r * m, y * r * m, z * r * m); }
        return g;
      },
      // 모서리가 둥근 상자
      box(x, y, z, r = 0.03) {
        const n = k.near ? 5 : 3, h = (n - 1) / 2, g = new T.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, N = g.attributes.normal, half = [x / 2, y / 2, z / 2], v = new T.Vector3();
        r = Math.min(r, ...half);
        for (let i = 0; i < p.count; i++) {
          const o = [p.getX(i), p.getY(i), p.getZ(i)].map((u) => { const j = Math.round((u + 0.5) * n); return j <= h ? j / h - 1 : (j - h - 1) / h; });
          const side = [p.getX(i), p.getY(i), p.getZ(i)].map((u) => (Math.round((u + 0.5) * n) <= h ? -1 : 1));
          v.set(...o).normalize(); N.setXYZ(i, v.x, v.y, v.z);
          p.setXYZ(i, side[0] * (half[0] - r) + v.x * r, side[1] * (half[1] - r) + v.y * r, side[2] * (half[2] - r) + v.z * r);
        }
        return g;
      },
      // 옆선을 돌려 만든 통. pts = [[반지름, 높이], ...]
      lathe(pts, n = 18) { return new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a, b)), seg(n, 7)); },
      // xy 평면 곡선을 따라가는 굵기가 변하는 줄기. wide = z 방향 굵기 배율
      sweep(pts, rads, { steps = 14, round = 10, wide = 1 } = {}) {
        const S = seg(steps, 5), R = seg(round, 5), curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2] || 0))), P = [], I = [], Z = new T.Vector3(0, 0, 1);
        const row = (c, n1, n2, r) => { for (let j = 0; j < R; j++) { const a = j / R * PI * 2, u = Math.cos(a) * r, w = Math.sin(a) * r * wide; P.push(c.x + n1.x * u + n2.x * w, c.y + n1.y * u + n2.y * w, c.z + n1.z * u + n2.z * w); } };
        for (let i = -1; i <= S + 1; i++) {
          const u = clamp(i / S, 0, 1), c = curve.getPoint(u), t = curve.getTangent(u), n1 = new T.Vector3().crossVectors(Z, t).normalize(), n2 = new T.Vector3().crossVectors(t, n1).normalize();
          const f = u * (rads.length - 1), a = Math.min(rads.length - 2, Math.floor(f)), r = lerp(rads[a], rads[a + 1], f - a), end = i < 0 || i > S;
          if (end) c.addScaledVector(t, (i < 0 ? -1 : 1) * r * 0.35); row(c, n1, n2, end ? r * 0.35 : r);
        }
        const rows = S + 3; for (let i = 0; i < rows - 1; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + (j + 1) % R; I.push(a, b, a + R, b, b + R, a + R); }
        for (let j = 1; j < R - 1; j++) { I.push(0, j + 1, j); const e = (rows - 1) * R; I.push(e, e + j, e + j + 1); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
      },
      // 각진 얼음: 면마다 결이 보이게
      facet(g) { const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f; },
      plate(points, depth) { const s = new T.Shape(points.map(([a, b]) => new T.Vector2(a, b))), b = depth * 0.25; return new T.ExtrudeGeometry(s, { depth: depth - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1 }).translate(0, 0, b - depth / 2).rotateY(PI / 2); },
      star(R, depth) { return k.plate(Array.from({ length: 10 }, (_, i) => { const a = PI / 2 + i * PI / 5, r = i % 2 ? R * 0.52 : R; return [Math.cos(a) * r, Math.sin(a) * r]; }), depth); },

      // ── 자주 쓰는 부품 ──
      // 얼굴. c 머리 가운데, r 반지름, sy 세로 비율, up 고개를 든 각도
      face({ c, r, sy = 0.94, up = 6, eye = 1, brow, mouth = 'smile', lash }) {
        const stick = (g, paint, az, el, out = 1) => {
          g.rotateZ((el + up) * RAD).rotateY(-az * RAD); const e = (el + up) * RAD, a = az * RAD;
          return k.add(g, paint, [c[0] + Math.cos(e) * Math.cos(a) * r * out, c[1] + Math.sin(e) * r * sy * out, c[2] + Math.cos(e) * Math.sin(a) * r * out]);
        };
        rig.E = seat([c[0] + r * 0.9, c[1] + Math.sin((up + 5) * RAD) * r * sy, c[2]], off, mag);
        const R = 0.062 * eye; rig.cheeks = [-1, 1].map((s) => { const e = (up - 2) * RAD, a = s * 43 * RAD; return [c[0] + Math.cos(e) * Math.cos(a) * r, c[1] + Math.sin(e) * r * sy, c[2] + Math.cos(e) * Math.sin(a) * r]; });
        for (const s of [-1, 1]) {
          k.on('E'); stick(eyed(k.ball(R, [0.42, 1.32, 1], 9), R * 1.32, R), 'ink', s * 25, 5, 0.985);
          k.on('H'); stick(k.ball(0.062, [0.26, 0.66, 1.05], 8), 'cheek', s * 47, -10, 0.995);
          if (brow) { const [tilt, el, w = 0.1] = brow; stick(k.box(0.03, 0.026, w, 0.013).rotateX(-s * tilt * RAD), 'ink', s * 25, el, 1.005); }
          if (lash && k.near) stick(k.box(0.02, 0.018, 0.05, 0.009).rotateX(-s * 28 * RAD), 'ink', s * 38, 13, 0.995);
        }
        k.on('H');
        if (mouth !== 'beak') { // 끝이 뭉툭한 당근
          stick(k.lathe([[0, -0.03], [0.05, -0.02], [0.054, 0.02], [0.04, 0.09], [0.022, 0.15], [0.009, 0.178], [0, 0.182]], 11).rotateZ(-PI / 2 + 0.08), 'carrot', 0, -5, 0.97);
          if (mouth === 'smile') stick(k.ring(0.047, 0.0115, 10, PI).rotateZ(PI).rotateY(PI / 2), 'ink', 0, -16, 0.985);
          if (mouth === 'flat') stick(k.box(0.02, 0.022, 0.085, 0.01), 'ink', 0, -22, 0.99);
          if (mouth === 'open') {
            const half = Array.from({ length: 9 }, (_, i) => [Math.cos(PI + i / 8 * PI) * 0.06, Math.sin(PI + i / 8 * PI) * 0.068]);
            stick(k.plate(half, 0.02), 'mouth', 0, -17, 0.985);
            if (k.near) stick(k.ball(0.03, [0.4, 0.6, 1], 6).translate(0.007, -0.043, 0), 'tongue', 0, -17, 0.985);
          }
        }
        return k;
      },
      // 벙어리장갑. side 1 오른손, -1 왼손
      mitt(pos, side, rot = [0, 0, 0], s = 1) {
        const parts2 = [[k.ball(0.1 * s, [1.12, 0.95, 0.95], 9), 'P']];
        if (k.near) parts2.push([k.ball(0.045 * s, [1.1, 1.3, 0.9], 6).translate(0.02 * s, 0.085 * s, -side * 0.035 * s), 'P'], [k.flatRing(0.062 * s, 0.036 * s, 12).rotateZ(PI / 2).translate(-0.095 * s, 0, 0), 'trim']);
        for (const [g, p] of parts2) k.add(g, p, pos, rot); return k;
      },
      // 목도리와 앞으로 늘어진 자락
      scarf(y, R, w, side = 1, front = R) {
        rig.neck = seat([-R, y, 0], off, mag); k.add(k.flatRing(R, w).scale(1, 0.86, 1), 'P', [0, y, 0]);
        k.add(k.box(0.07, 0.24, 0.13, 0.034), 'P', [front + 0.05, y - 0.13, side * 0.15], [side * -10, side * -28, 12]);
        k.add(k.box(0.077, 0.045, 0.137, 0.02), 'trim', [front + 0.062, y - 0.195, side * 0.163], [side * -10, side * -28, 12]); return k;
      },
      buttons(list) { if (k.near) for (const [x, y] of list) k.add(k.ball(0.03, [0.5, 1, 1], 6), 'button', [x, y, 0]); return k; },
      snowball(r, pos, paint = 'snow') { return k.add(k.ball(r, [1, 0.97, 1], 9), paint, pos); },
      cross(size, w, t, paint, pos, rot) { k.add(k.box(size, t, w, 0.014), paint, pos, rot); return k.add(k.box(w, t, size, 0.014), paint, pos, rot); },
      finish: () => join(parts),
    };
    return k;
  }

  // 조각을 한 덩어리로. 테두리는 같은 꼭짓점을 쓰되 눈·볼처럼 작은 것은 뺀 색인으로 그린다.
  function join(parts) {
    const pos = [], nor = [], soft = [], col = [], meta = [], eye = [], all = [], line = [];
    for (const { g, paint, bone } of parts) {
      const base = pos.length / 3, p = g.attributes.position, n = g.attributes.normal, look = g.attributes.eye, c = rgb(paint[0]), sum = new Map(), keys = [];
      for (let i = 0; i < p.count; i++) { // 같은 자리의 법선을 합쳐 테두리가 모서리에서 벌어지지 않게 한다
        const key = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; keys.push(key);
        const s = sum.get(key) || [0, 0, 0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); sum.set(key, s);
      }
      for (let i = 0; i < p.count; i++) {
        const s = sum.get(keys[i]), l = Math.sqrt(s[0] ** 2 + s[1] ** 2 + s[2] ** 2) || 1;
        pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); soft.push(s[0] / l, s[1] / l, s[2] / l); col.push(...c); eye.push(look ? look.getX(i) : 0, look ? look.getY(i) : 0, look ? look.getZ(i) : 0); meta.push(bone, paint[1], paint[2]);
      }
      const idx = g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, i) => i);
      for (const i of idx) { all.push(base + i); if (paint[3]) line.push(base + i); }
    }
    const make = (index) => { const g = new T.BufferGeometry(); for (const [k, v] of Object.entries(attrs)) g.setAttribute(k, v); g.setIndex(index); return g; };
    const attrs = { position: new T.Float32BufferAttribute(pos, 3), normal: new T.Float32BufferAttribute(nor, 3), soft: new T.Float32BufferAttribute(soft, 3), paint: new T.Float32BufferAttribute(col, 3), meta: new T.Float32BufferAttribute(meta, 3), eye: new T.Float32BufferAttribute(eye, 3) };
    return { body: make(all), line: make(line), triangles: all.length / 3, lineTriangles: line.length / 3 };
  }

  // ───────── 셰이더 ─────────
  const HEAD = /* glsl */`
    attribute vec3 soft, paint, meta;
    uniform float uHeight, uLine, uLineMax;
    varying vec3 vPaint; varying vec4 vTeam; varying vec4 vMix; varying float vTint; float shrink = 1.0;
    #ifdef BONED
      uniform sampler2D uBones;
      vec4 cell(int i) { return texelFetch(uBones, ivec2(i, gl_InstanceID), 0); }
    #endif
    void place(vec3 n0, out vec4 wp, out vec3 wn) {
      vec4 p = vec4(position, 1.0); vec3 n = n0;
      #ifdef BONED
        int b = int(meta.x + 0.5) * 3 + 2; vec4 r0 = cell(b), r1 = cell(b + 1), r2 = cell(b + 2);
        p = vec4(dot(r0, p), dot(r1, p), dot(r2, p), 1.0); n = vec3(dot(r0.xyz, n), dot(r1.xyz, n), dot(r2.xyz, n));
        shrink = length(vec3(r0.x, r1.x, r2.x)); // 숨기려고 0 가까이 줄인 마디는 테두리도 없앤다
        vTeam = cell(0); vMix = cell(1); vTint = meta.y; vPaint = paint;
      #else
        vTeam = vec4(1.0, 1.0, 1.0, 0.0); vMix = vec4(0.0); vTint = 0.0; vPaint = instanceColor;
      #endif
      mat4 m = modelMatrix * instanceMatrix; wp = m * p; wn = normalize(mat3(m) * n + vec3(0.0, 1e-5, 0.0));
    }`;
  const BODY_V = HEAD + /* glsl */`
    attribute vec3 eye; varying vec3 vEye; varying float vLit;
    varying vec3 vN, vW; varying float vGloss;
    void main() {
      vec4 w; vec3 n; place(normal, w, n); vN = n; vEye = eye; vLit = 1.0;
      #ifdef BONED
        if (eye.z > 0.5 && meta.x > 1.5 && meta.x < 2.5) vLit = step(0.001, dot(cell(23).xyz, cell(23).xyz)); // 마디 E 의 눈은 G 가 0 이면 감은 것이다
      #endif
      vW = w.xyz; vGloss = meta.z; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const BODY_F = /* glsl */`
    varying vec3 vPaint, vN, vW, vEye; varying vec4 vTeam, vMix; varying float vTint, vGloss, vLit;
    float spot(vec2 p, vec2 c, vec2 r, float soft) { float d = length((p - c) / r); return 1.0 - smoothstep(1.0 - max(soft, fwidth(d)), 1.0 + 0.5 * fwidth(d), d); }
    void main() {
      vec3 base = mix(vPaint, vPaint * vTeam.rgb, vTint);
      vec3 N = normalize(vN), V = normalize(isOrthographic ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : cameraPosition - vW), L = normalize(vec3(-0.4, 1.0, 0.6));
      float d = dot(N, L), sat = max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b));
      // 눈은 푸른 그늘, 물들인 천은 따뜻한 보랏빛 그늘
      vec3 dark = mix(vec3(0.70, 0.79, 0.97), vec3(0.83, 0.69, 0.78), smoothstep(0.15, 0.6, sat)), mid = mix(vec3(0.885, 0.935, 1.0), vec3(0.92, 0.86, 0.90), smoothstep(0.15, 0.6, sat));
      vec3 c = base * mix(mix(dark, mid, smoothstep(-0.30, 0.10, d)), vec3(1.0), smoothstep(0.22, 0.58, d));
      c *= mix(0.90, 1.0, smoothstep(0.0, 0.30, vW.y));                                     // 바닥 쪽을 살짝 눌러 땅에 붙인다
      float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
      c += vec3(0.62, 0.80, 1.0) * rim * 0.30 * smoothstep(-0.5, 0.5, N.y);                  // 하늘색 테두리 빛
      c += vec3(1.0) * vGloss * 0.55 * smoothstep(0.90, 0.95, dot(N, normalize(L + V)));     // 금속·얼음의 반짝임
      if (vEye.z > 0.5) { // 눈: 한 겹의 면 위에 색으로만 그린다. 반사광에는 명암이 없다
        vec2 p = vEye.xy; float q = length(p), f = fwidth(q); vec3 ink = vec3(0.114, 0.165, 0.302);
        if (vEye.z > 2.5) c = mix(ink, vec3(1.0, 0.965, 0.855), smoothstep(1.0 - f, 1.0 + f, q));
        else if (vEye.z > 1.5) { // 색 눈: 위는 짙고 아래는 밝게, 부드러운 눈동자, 얇은 테
          vec3 tone = mix(mix(base, vec3(1.0), 0.45 * smoothstep(0.0, 1.0, -p.y)), mix(base, ink, 0.45), smoothstep(0.05, 0.95, p.y));
          c = mix(mix(base, ink, 0.86), tone, smoothstep(0.30, 0.60, length(p * vec2(1.0, 0.94)))); c = mix(c, mix(base, ink, 0.75), smoothstep(0.88 - f, 0.92 + f, q));
        }
        c = mix(c, vec3(1.0), vLit * max(spot(p, vec2(-0.26, 0.42), vec2(0.36, 0.31), 0.22), 0.5 * spot(p, vec2(0.30, -0.44), vec2(0.19, 0.15), 0.4)));
      }
      c = mix(c, vec3(0.62, 0.86, 1.0) * (0.6 + 0.4 * c), vMix.x);                           // 감속
      c = mix(c, vec3(1.0, 0.36, 0.16) * (0.45 + 0.6 * c), vMix.z);                          // 터지기 직전의 달아오름
      c = mix(c, vec3(0.55, 0.80, 1.0) * (0.55 + 0.55 * c), vMix.w);                         // 은신: 얼음빛
      c = mix(c, vec3(1.0), vTeam.a);                                                         // 맞음
      gl_FragColor = vec4(c, 1.0 - vMix.y);
    }`;
  const LINE_V = HEAD + /* glsl */`
    void main() {
      vec4 w; vec3 n; place(soft, w, n); vec4 c = projectionMatrix * viewMatrix * w;
      float px = c.w * 2.0 / (projectionMatrix[1][1] * uHeight);                             // 그 깊이에서 화면 1px 이 몇 칸인가
      w.xyz += n * clamp(uLine * px, 0.006, uLineMax) * smoothstep(0.02, 0.25, shrink); gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const LINE_F = /* glsl */`
    varying vec3 vPaint; varying vec4 vTeam, vMix; varying float vTint;
    void main() { vec3 base = mix(vPaint, vPaint * vTeam.rgb, vTint); gl_FragColor = vec4(mix(vec3(0.115, 0.165, 0.33), base * vec3(0.34, 0.30, 0.42), 0.45), 1.0 - vMix.y); }`;

  // ───────── 동작 도구 ─────────
  const EASE = { lin: (k) => k, out: (k) => 1 - (1 - k) ** 3, in: (k) => k * k * k, io: (k) => k * k * (3 - 2 * k), back: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2 };
  // 시간표. [[시각, 값, 이 값까지 오는 방식], ...]
  function key(t, list) {
    if (t <= list[0][0]) return list[0][1];
    for (let i = 1; i < list.length; i++) if (t < list[i][0]) { const p = list[i - 1], q = list[i], a = p[0], va = p[1]; return va + (q[1] - va) * EASE[q[2] || 'io']((t - a) / (q[0] - a)); }
    return list[list.length - 1][1];
  }
  const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1), hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // 한 순간의 자세. 회전은 도.
  const Pose = () => { const p = {}; for (const b of ['root', ...BONES]) p[b] = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1 }; return p; };
  const reset = (p) => { for (const b in p) { const o = p[b]; o.x = o.y = o.z = o.rx = o.ry = o.rz = 0; o.sx = o.sy = o.sz = 1; } };
  const size = (o, s) => { o.sx *= s; o.sy *= s; o.sz *= s; };
  const squash = (o, sy) => { const w = 1 + (1 - sy) * 0.55; o.sy *= sy; o.sx *= w; o.sz *= w; };

  const UNITS = {}, ORDER = [];
  function define(id, spec) {
    const rig = { H: [0, 0.46, 0], E: [0.3, 0.7, 0], A: [0, 0.5, 0.26], L: [0, 0.5, -0.26], X: [0, 0.5, 0], T: [0, 0.9, 0], ...spec.rig };
    // 덩어리는 처음 쓸 때 만든다. 병종이 많아도 켜는 시간이 늘지 않는다. 싸우기 전에 warm 으로 미리 만들어 둔다
    let made = null;
    UNITS[id] = { id, bones: spec.extra || (spec.rig && spec.rig.D) ? BONES.length : PLAIN, r: 0.4, hop: 0.12, period: 0.42, lean: 8, xParent: 'A', ...spec, rig, get lod() { return made || (made = [1.25, 0.58].map((q) => { const k = Kit(q, rig); spec.build(k); return k.finish(); })); }, dur: { attack: 0.6, skill: 1.1, hit: 0.3, stun: 1.6, die: 1.1, ...spec.dur } };
    if (!spec.prop && !spec.variant && !ORDER.includes(id)) ORDER.push(id);
    return UNITS[id];
  }

  // 눈가루 폭발. k 는 지난 정도(0~1), R 은 번지는 반지름
  function blast(fx, k, R, y = 0.35, hex = HEX.gold) {
    if (k <= 0 || k >= 1) return; const e = EASE.out(k), f = 1 - k * k;
    fx('zone', 0, 0, 0, R * e, '#ffffff', [0.6 * (1 - k)]);
    for (let i = 0; i < 9; i++) { const c = i / 9 * PI * 2; fx('puff', Math.cos(c) * R * 0.34 * e, y + Math.sin(i * 2.4) * R * 0.16 * e + k * 0.2, Math.sin(c) * R * 0.34 * e, R * 0.3 * f * (0.7 + hash(i) * 0.5)); }
    for (let i = 0; i < 18; i++) { const c = i * 2.4, h = 0.55 + hash(i) * 0.5; fx('puff', Math.cos(c) * R * e * h, y * (1 - k) + Math.sin(k * PI) * R * 0.75 * hash(i + 7), Math.sin(c) * R * e * h, R * 0.12 * (1 - k) * (0.6 + hash(i + 3))); }
    for (let i = 0; i < 10; i++) { const c = i / 10 * PI * 2 + 0.3; fx(i % 2 ? 'star' : 'block', Math.cos(c) * R * 0.85 * e, y + Math.sin(k * PI) * R * 0.55 * (0.5 + hash(i + 2)) - k * y, Math.sin(c) * R * 0.85 * e, R * (i % 2 ? 0.13 : 0.075) * f, i % 2 ? hex : [HEX.mint, HEX.pink, HEX.ice][i % 3], [k * 400 + i * 40, c / -RAD, k * 300]); }
  }

  // 눈바위: 각진 눈덩이. 같은 자리의 꼭짓점은 같은 만큼 들쭉날쭉하다
  const rockShape = (k, r) => { const g = new T.IcosahedronGeometry(r, k.near ? 3 : 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, m = 0.97 + 0.09 * Math.sin(x * 4 + 1) * Math.cos(z * 3.4) + 0.07 * Math.sin(y * 5 + x * 2); p.setXYZ(i, x * r * m, y * r * m, z * r * m); } return k.facet(g); };
  // 떨어질 자리: 옅은 면 안에서 짙은 면이 차오르고, 다 차면 떨어진다. 테두리는 없다. 부대 색과 헷갈리지 않게 짙은 남보라다
  const landing = (fx, x, z, R, k) => { fx('zone', x, 0, z, R, '#3b2f8f', [0.16 + 0.16 * k, 0, 0.86]); fx('zone', x, 0, z, R * Math.max(0.12, k), '#3b2f8f', [0.24 + 0.36 * k * k, 0, 0.8]); };
  // 날아가는 눈바위와 그림자. from [x, y, z] → to
  function flight(fx, from, to, k, r, high) {
    const at = (q) => [lerp(from[0], to[0], q), lerp(from[1], r * 0.7, q) + Math.sin(q * PI) * high, lerp(from[2], to[2], q)], [x, y, z] = at(k), turn = Math.atan2(-(to[2] - from[2]), to[0] - from[0]) / RAD, low = 1 / (1 + y * 0.12);
    fx('rock', x, y, z, r, HEX.snow, [0, turn, -k * 520]); fx('zone', x, 0, z, r * (1.9 - 0.7 * low), '#1a2650', [0.8 * low, 0, 0.62]);
    for (let i = 1; i < 6; i++) { const q = k - i * 0.022; if (q > 0) { const [a, b, c] = at(q); fx('puff', a + (hash(i) - 0.5) * r * 0.8, b + (hash(i + 3) - 0.5) * r * 0.8, c + (hash(i + 6) - 0.5) * r * 0.8, r * 0.42 * (1 - i / 6)); } }
  }
  // 떨어진 순간: 눈기둥이 솟고, 낮은 눈보라가 둘레로 밀려 나가고, 바위 조각이 튄다. k 0~1(0.8초쯤이 알맞다)
  function crash(fx, k, R) {
    if (k <= 0 || k >= 1) return; const e = EASE.out(k), f = 1 - k;
    fx('zone', 0, 0, 0, R * (0.55 + 0.6 * e), '#ffffff', [0.75 * f, 0, 0.5]);
    for (let i = 0; i < 14; i++) { const c = i * 2.4, h = hash(i), up = Math.sin(Math.min(1, k * (1.05 + h * 0.4)) * PI); fx('puff', Math.cos(c) * R * (0.12 + 0.3 * h) * (0.5 + e), up * R * (0.55 + h * 0.85) + 0.06, Math.sin(c) * R * (0.12 + 0.3 * h) * (0.5 + e), R * 0.32 * f * (0.6 + hash(i + 4) * 0.6)); }
    for (let i = 0; i < 20; i++) { const c = i / 20 * PI * 2, h = 0.8 + hash(i + 9) * 0.35; fx('puff', Math.cos(c) * R * e * h, 0.05 + Math.sin(k * PI) * R * 0.13, Math.sin(c) * R * e * h, R * 0.21 * f * (0.7 + hash(i + 2) * 0.5)); }
    for (let i = 0; i < 6; i++) { const c = i / 6 * PI * 2 + 0.4, h = 0.6 + hash(i + 5) * 0.5; fx('rock', Math.cos(c) * R * 0.95 * e * h, Math.sin(k * PI) * R * 0.9 * h + 0.06, Math.sin(c) * R * 0.95 * e * h, R * 0.17 * (1 - k * k) * h, i % 3 ? HEX.snow : HEX.paleIce, [k * 500 + i * 50, c / -RAD, k * 380]); }
  }

  // 상태 s 를 자세로. fx(종류, x, y, z, 크기, 색, 회전) 는 유닛 좌표의 효과를 내보낸다.
  const team = (s) => TEAMS[s.team || 0].color;
  function animate(u, s, p, fx) {
    reset(p);
    const time = (s.time || 0) + (s.seed || 0) * 7.3, clip = s.clip || 'idle', loop = s.hold && u.loop && u.loop[clip], t = loop && s.t > loop[1] ? loop[0] + (s.t - loop[0]) % (loop[1] - loop[0]) : s.t || 0, moving = clip === 'move' || clip === 'sneak' || s.moving || (clip === 'skill' && u.walkSkill && t < u.dur.skill), dead = clip === 'die', out = { flash: 0, free: false, hot: 0 };
    if (u.pose) { u.pose(p, s, fx, out); return out; } // 눈사람이 아닌 소품
    const act = clip === 'plant' ? 'skill' : clip;
    if (clip === 'sneak' && u.sneak) u.sneak(p, time, s, fx);
    else if (moving && !dead) {
      if (u.move) u.move(p, time, s, fx);
      else {
        const w = time / u.period, k = w - Math.floor(w), up = Math.sin(k * PI), side = Math.floor(w) % 2 ? 1 : -1;
        p.B.y = up * u.hop; p.B.rz = -u.lean; p.B.rx = side * up * 4; squash(p.B, k < 0.16 ? 0.88 + k * 0.75 : 1 + up * 0.05);
        p.H.y = -0.02 + Math.sin((k - 0.12) * PI) * 0.03; p.H.rz = u.lean * 0.6; p.T.y = Math.max(0, Math.sin((k - 0.25) * PI * 1.3)) * 0.035;
        p.A.x = side * up * 0.08; p.L.x = -side * up * 0.08; p.A.y += up * 0.03; p.L.y += up * 0.03;
        if (k < 0.3 && u.dust !== 0) for (const z of [-1, 1]) fx('puff', -0.16 - k * 0.4, 0.05 + k * 0.12, z * (0.16 + k * 0.4), (0.3 - k) * (u.dust || 0.2));
      }
    } else if (!dead) {
      const a = Math.sin(time * 5.2); squash(p.B, 1 + a * 0.02); p.H.y = Math.sin(time * 5.2 - 0.8) * 0.014; p.H.rz = Math.sin(time * 1.3) * 2; p.H.ry = Math.sin(time * 0.7) * 5; p.A.y = p.L.y = Math.sin(time * 5.2 - 0.5) * 0.012;
      if (u.idle) u.idle(p, time, s, fx);
    }
    if (u.always) u.always(p, time, s, fx);
    const blink = (time * 0.31 + (s.seed || 0)) % 1; if (blink > 0.965) p.E.sy = 0.12;
    if (clip === 'kit') { const o = u.kits && u.kits[s.kit]; if (o) o.clip(p, t, s, fx, out); }   // 영웅의 새 스킬(battle-herokit.js)
    else if ((act === 'attack' || act === 'skill' || (['flare', 'find', 'appear', 'win', 'raise', 'song', 'dropped', 'loom', 'slam', 'jump', 'patch'].includes(act) && u[act])) && t < u.dur[act]) u[act](p, t, s, fx, out);
    else if (clip === 'hit') {
      const a = key(t, [[0, 0], [0.04, 1, 'out'], [0.12, 1], [0.3, 0]]);
      squash(p.B, 1 - a * 0.17); p.B.x -= a * 0.07; p.B.rz += a * 13; p.H.rz += a * 9; p.T.y += a * 0.05; p.E.sy = a > 0.2 ? 0.2 : 1; p.E.sz = 1 + a * 0.25; out.flash = t < 0.08 ? 0.6 : 0.6 * (1 - span(t, 0.1, 0.2));
      for (let i = 0; i < 6; i++) { const c = i / 6 * PI * 2 + 0.4, e = EASE.out(span(t, 0, 0.3)); fx('puff', 0.3 + Math.cos(c) * 0.1 + e * 0.12, 0.62 + Math.sin(c) * e * 0.4 - e * e * 0.12, Math.cos(c * 1.7) * (0.12 + e * 0.38), 0.085 * (1 - span(t, 0.12, 0.3))); }
    } else if (clip === 'stun') {
      p.B.rx += Math.sin(t * 13) * 8; p.H.rx += Math.sin(t * 13 - 0.9) * 10; p.H.rz += 5; p.E.sy = 0.2; p.E.sz = 1.25; if (!u.feet) { p.A.y -= 0.06; p.L.y -= 0.06; }
      const top = u.top || 1.25, [hx, hz] = u.headAt ? u.headAt(s) : [u.cx || 0, 0]; for (let i = 0; i < 3; i++) { const c = t * 5 + i * PI * 2 / 3; fx('star', hx + Math.cos(c) * 0.32, top + 0.13 + Math.sin(c * 2) * 0.03, hz + Math.sin(c) * 0.32, 0.1, HEX.gold, [0, -c / RAD + 90, 0]); }
    } else if (dead && u.faint) u.faint(p, t, s, fx);
    else if (dead) {
      // 납작해졌다가 머리가 뒤로 구르고, 모자가 튀어 오른 뒤 눈 무더기로 가라앉는다
      const g = 1 - EASE.in(span(t, 0.72, 1.05)); p.B.sy = key(t, [[0, 1], [0.1, 0.62, 'out'], [0.3, 0.72], [0.6, 0.34], [1.05, 0.12]]); p.B.sx = p.B.sz = key(t, [[0, 1], [0.1, 1.22, 'out'], [0.6, 1.24], [1.05, 1.3]]);
      const g0 = u.rig; out.free = true; // 머리·손은 몸의 납작함을 물려받지 않는다
      p.H.x = key(t, [[0.08, 0], [0.5, -0.4]]); p.H.rz = key(t, [[0.08, 0], [0.5, 84], [0.62, 74]]); p.H.y = key(t, [[0, 0], [0.12, -g0.H[1] * 0.3], [0.24, 0.12, 'out'], [0.5, 0.27 - g0.H[1], 'in']]);
      p.T.y = key(t, [[0.05, 0], [0.26, 0.42, 'out'], [0.55, 0.1, 'in']]); p.T.rx = key(t, [[0.05, 0], [0.55, 40]]); p.E.sy = 0.2; p.E.sz = 1.25; p.A.y = key(t, [[0, 0], [0.34, 0.12 - g0.A[1], 'in']]); p.L.y = key(t, [[0, 0], [0.34, 0.12 - g0.L[1], 'in']]); p.A.rx = span(t, 0.05, 0.4) * 70; p.L.rx = -p.A.rx;
      size(p.root, Math.max(0.001, g));
      for (let i = 0; i < 9; i++) { const c = i / 9 * PI * 2, e = EASE.out(span(t, 0, 0.7)); fx('puff', Math.cos(c) * (0.2 + e * 0.5), 0.08 + Math.sin(span(t, 0, 0.7) * PI) * 0.16 * (1 + hash(i)), Math.sin(c) * (0.2 + e * 0.5), 0.12 * (1 - span(t, 0.35, 0.9))); }
      if (u.fall) u.fall(p, t, s, fx);
    }
    if (u.beast) u.beast(p, time, t, s, clip, fx);
    if (s.sag > 0.02 && !dead) { // 기가 꺾였다: 겹마다 더 주저앉고, 고개와 모자와 두 손이 처진다. 머리 위의 아래 꺾쇠는 겹 수만큼(카메라를 보게 crowd 가 그린다)
      const n = s.sag, sway = Math.sin(time * 2.6) * n; p.B.sy *= 1 - 0.14 * n; p.B.sx *= 1 + 0.07 * n; p.B.sz *= 1 + 0.07 * n; p.B.rz -= 5 * n; p.B.rx += sway * 1.2; p.H.rz -= 13 * n; p.H.y -= 0.03 * n; p.H.x += 0.02 * n; p.T.rz -= 12 * n; p.T.x += 0.05 * n; p.T.y -= 0.025 * n; p.A.y -= 0.06 * n; p.L.y -= 0.06 * n; p.E.sy = Math.min(p.E.sy, 1 - 0.2 * n);
    }
    if (s.firm > 0 && !dead) { // 버틴다: 몸을 낮고 넓게, 앞으로 조금 기울이고 발목까지 눈을 다진다. 돌격 가락(앞으로 기울기, 들썩임)과 반대되는 몸짓이다
      const z = s.firm, w = u.r || 0.4; p.B.sy *= 1 - 0.17 * z; p.B.sx *= 1 + 0.1 * z; p.B.sz *= 1 + 0.1 * z; p.B.rz -= 5 * z; p.H.y -= 0.06 * z; p.H.rz -= 4 * z; p.T.y -= 0.03 * z;
      for (let i = 0; i < 5; i++) { const c = (i - 2) * 0.62; fx('ball', Math.cos(c) * w * 1.05, 0.05, Math.sin(c) * w * 1.05, 0.17 * z); }
    }
    if (s.zeal > 0 && !dead) { // 돌격 가락을 받았다: 앞으로 기울고 박자마다 들썩이며, 발밑에서 눈가루가 인다. 편 색 빛은 cheer 가 깐다
      const z = s.zeal, k = s.beat || 0, up = Math.max(0, 1 - k * 2.2), n = u.rig.neck || [-0.2, (u.top || 1.25) * 0.55, 0]; p.B.rz -= 13 * z; p.B.y += Math.sin(Math.min(1, k * 1.6) * PI) * 0.17 * z; squash(p.B, 1 - up * 0.13 * z); p.T.rz += (11 + Math.sin(time * 24) * 5) * z; p.T.y += up * 0.06 * z;
      { const w = Math.sin(time * 21) * 0.03; fx('block', n[0] - 0.13, n[1] + p.B.y + 0.03 + w, 0.1, [0.2 * z, 0.08, 0.19], team(s), [0, 14, -24 - w * 300]); } // 목도리는 목 뒤에 짧은 한 조각만. 길면 여럿이 모였을 때 팔다리로 보인다
      if (k < 0.6) for (const q of [-1, 0, 1]) fx('puff', -0.26 - k * 0.6, 0.06 + k * 0.3, q * (0.24 + k * 0.4), (q ? 0.2 : 0.15) * (0.6 - k) * 1.67 * z);
    }
    if (s.hoist > 0 && !dead) { // 눈보라 병을 들고 다닌다: 왼손을 머리 위로. toss(0~1)는 던지는 몸짓: 뒤로 젖혔다가 앞으로 뿌린다
      const h = s.hoist, k = s.toss || 0, back = k > 0 ? Math.sin(Math.min(1, k / 0.42) * PI / 2) * (k < 0.42 ? 1 : Math.max(0, 1 - (k - 0.42) * 9)) : 0, go = k > 0.42 ? Math.sin(Math.min(1, (k - 0.42) / 0.4) * PI) : 0;
      p.B.rz += 20 * back - 24 * go; p.H.rz += 8 * back; if (!u.beast && u.rig.L) { p.L.y += ((u.top || 1.25) + 0.02 - u.rig.L[1]) * h * (1 - go * 0.6); p.L.x += (-0.22 * back + 0.5 * go) * h; p.L.z += -(u.rig.L[2] + 0.17) * h; }
    }
    if (s.chill && !dead) { // 찬바람: 몸을 휘감는 바람 세 줄기와 서리 알갱이
      const top = u.top || 1.25, R = u.r + 0.16, turn = time * 210;
      for (let i = 0; i < 3; i++) fx('gust', u.cx || 0, top * (0.2 + i * 0.26) + Math.sin(time * 3 + i * 2) * 0.04, 0, [R * (1.08 - i * 0.12), 1, R * (1.08 - i * 0.12)], i === 1 ? '#ffffff' : HEX.paleIce, [0, -turn - i * 130, 6 - i * 6]);
      for (let i = 0; i < 4; i++) { const k = (time * 0.7 + i / 4) % 1, c = turn * RAD * 0.8 + i * 1.7; fx('puff', (u.cx || 0) + Math.cos(c) * R, top * (0.15 + k * 0.75), Math.sin(c) * R, 0.04 * Math.sin(k * PI)); }
    }
    if (s.slow) for (const z of [-1, 1]) fx('puff', 0.08, 0.05, z * u.r * 0.6, 0.13, HEX.paleIce);
    if (u.after) u.after(p, time, s, fx); // 자세가 다 정해진 뒤에 그리는 것(불꽃 머리칼처럼 몸에 붙어 다니는 효과)
    return out;
  }

  // ───────── 여럿을 한꺼번에 그리기 ─────────
  // 배열에서 이번에 쓴 앞부분 n 개만 GPU 로 보낸다
  const part = (q, n) => { q.clearUpdateRanges(); q.addUpdateRange(0, n * q.itemSize); q.needsUpdate = true; };
  function createCrowd(scene, { max = 120, maxNear = 40, lineWidth = 1.7 } = {}) {
    const group = new T.Group(); scene.add(group);
    const shared = { uHeight: { value: 800 }, uLine: { value: lineWidth }, uLineMax: { value: 0.05 } };
    // 지형: 둥근 땅(x, z, 반지름, 비탈 너비)과 높이. 바닥에 까는 면은 꼭짓점마다 이 높이를 더해 땅을 따라 눕는다(셰이더의 공통 조각). 병사와 효과는 end 에서 한 번에 올린다
    // 네모난 땅(고지대와 비탈)은 (x0, z0, x1, z1)과 (h0, h1, 오르는 쪽: 0 없음 1 x 2 z). 겹치면 높은 쪽이고 둥근 땅의 합에 더한다. 엔진의 heightAt 과 같은 셈이다
    // cut: 벼랑에 걸친 면은 꼭짓점 사이가 비스듬히 늘어진다. 조각 셰이더가 그 자리의 진짜 높이와 다른 곳을 버린다(landCut)
    const LANDS = 16, SLABS = 12, slab = `uniform vec4 uSlab[${SLABS}]; uniform vec3 uSlabH[${SLABS}]; uniform int uSlabN; varying float vSlab; float slabH(vec2 p) { float t = 0.0; for (int i = 0; i < ${SLABS}; i++) { if (i >= uSlabN) break; vec4 s = uSlab[i]; if (p.x < s.x || p.x > s.z || p.y < s.y || p.y > s.w) continue; vec3 q = uSlabH[i]; float k = q.z > 1.5 ? (p.y - s.y) / (s.w - s.y) : q.z > 0.5 ? (p.x - s.x) / (s.z - s.x) : 0.0; t = max(t, q.x + (q.y - q.x) * k); } return t; }\n`;
    const land = { N: LANDS, S: SLABS, uniforms: { uLand: { value: Array.from({ length: LANDS }, () => new T.Vector4()) }, uLandH: { value: new Float32Array(LANDS) }, uLandN: { value: 0 }, uSlab: { value: Array.from({ length: SLABS }, () => new T.Vector4()) }, uSlabH: { value: Array.from({ length: SLABS }, () => new T.Vector3()) }, uSlabN: { value: 0 } },
      glsl: slab + `uniform vec4 uLand[${LANDS}]; uniform float uLandH[${LANDS}]; uniform int uLandN; float landH(vec2 p) { float z = 0.0; for (int i = 0; i < ${LANDS}; i++) { if (i >= uLandN) break; float d = length(p - uLand[i].xy) - uLand[i].z; if (d < uLand[i].w) z += d <= 0.0 ? uLandH[i] : uLandH[i] * (1.0 - d / uLand[i].w); } vSlab = slabH(p); return z + vSlab; }\n`,
      cut: slab + 'void landCut(vec2 p) { if (uSlabN > 0 && abs(slabH(p) - vSlab) > 0.3) discard; }\n' };
    const inst = (geo, mat, n, order = 0) => { const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; m.renderOrder = order; m.instanceMatrix.setUsage(T.DynamicDrawUsage); group.add(m); return m; };
    const materials = (defines, uniforms) => [
      new T.ShaderMaterial({ defines, uniforms, vertexShader: BODY_V, fragmentShader: BODY_F }),
      new T.ShaderMaterial({ defines, uniforms, vertexShader: LINE_V, fragmentShader: LINE_F, side: T.BackSide })];
    const sets = {}; // 병종 × 섬세함마다 한 벌. 처음 쓰일 때 만든다.
    const setOf = (type, lod, ghost) => sets[type + lod + (ghost ? 'g' : '')] || (sets[type + lod + (ghost ? 'g' : '')] = (() => {
      const texels = UNITS[type].bones * 3 + 2, data = new Float32Array(texels * 4 * max), tex = new T.DataTexture(data, texels, max, T.RGBAFormat, T.FloatType), g = UNITS[type].lod[lod], uniforms = { ...shared, uBones: { value: tex } }, [a, b] = materials({ BONED: 1 }, uniforms); tex.onUpdate = () => { tex.ready = true; }; // 자리는 처음 한 번만 통째로 잡는다
      const body = inst(g.body, a, max), line = inst(g.line, b, max); line.instanceMatrix = body.instanceMatrix; let pre = null;
      if (ghost) { // 은신 중인 것: 깊이만 먼저 써서 속이 겹쳐 비치지 않게 하고, 그 위에 반투명으로 한 겹 칠한다
        const [c] = materials({ BONED: 1 }, uniforms); c.colorWrite = false; pre = inst(g.body, c, max, 1); pre.instanceMatrix = body.instanceMatrix; for (const m of [a, b, c]) m.transparent = true; body.renderOrder = 2; line.renderOrder = 3;
      }
      return { body, line, pre, data, tex, texels, n: 0, g };
    })());

    // 바람 한 줄기: 양 끝이 뾰족한 초승달 띠. 반지름 1 둘레를 130도쯤 감는다.
    const gustShape = () => {
      const P = [], I = [], N = 14; for (let i = 0; i <= N; i++) { const a = i / N * 2.3, w = Math.sin(i / N * PI) * 0.085; for (const d of [-w, w]) P.push(Math.cos(a) * (1 + d * 0.5), d, Math.sin(a) * (1 + d * 0.5)); if (i < N) { const j = i * 2; I.push(j, j + 1, j + 2, j + 1, j + 3, j + 2, j, j + 2, j + 1, j + 1, j + 2, j + 3); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); return g;
    };
    // 효과 도형
    const kit = Kit(0.8, {}), FXMAX = max * 14, plain = (g) => { const j = join([{ g, paint: PAINT.snow, bone: 0 }]); return j; };
    const [fa, fb] = materials({}, shared), FX = {};
    // 바람은 테두리 없는 반투명이다. 스텐실로 한 화소를 한 번만 칠해, 몇 겹이 겹쳐도 진해지지 않는다.
    const VEIL = { mist: 0.4, gust: 0.62 }, veilMat = (a, ref) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, stencilWrite: true, stencilRef: ref, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp, vertexShader: 'varying vec3 vC; void main() { vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec3 vC; void main() { gl_FragColor = vec4(vC, ${a.toFixed(2)}); }` });
    // 범위 면: 안이 찬 옅은 면이 가장자리에서 부드럽게 사라진다. 원이거나, 앞으로 벌어지는 부채.
    // 겹친 화소는 그중 가장 진한 하나만 칠한다(같으면 번호가 앞선 것). 그래서 여럿이 겹쳐도 쌓이지 않는다.
    const flats = (cap, order, cut) => { // cut: 비탈을 따라 눕도록 면을 나눈 수
      const data = new Float32Array(cap * 8), tex = new T.DataTexture(data, 2, cap, T.RGBAFormat, T.FloatType), n = { value: 0 }, plain = new T.PlaneGeometry(2, 2).rotateX(-PI / 2), fine = new T.PlaneGeometry(2, 2, cut, cut).rotateX(-PI / 2), mesh = inst(plain, new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uData: { value: tex }, uN: n, ...land.uniforms },
        vertexShader: land.glsl + 'varying vec2 vP; varying vec3 vC; flat varying int vI; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); w.y += landH(w.xz); vP = w.xz; vC = instanceColor; vI = gl_InstanceID; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: land.cut + /* glsl */`
          precision highp sampler2D; uniform sampler2D uData; uniform int uN; varying vec2 vP; varying vec3 vC; flat varying int vI;
          float shade(int i) { // a = 가운데 x, z, 반지름, 진하기. b = 앞쪽 방향 x, z, 부채 끝의 반 너비(0 이면 원), 원이 옅어지기 시작하는 곳(0 이면 0.42)
            vec4 a = texelFetch(uData, ivec2(0, i), 0); vec2 d = (vP - a.xy) / a.z; if (dot(d, d) >= 1.0) return 0.0; vec4 b = texelFetch(uData, ivec2(1, i), 0); if (b.z <= 0.0) return a.w * (1.0 - smoothstep(b.w > 0.0 ? b.w : 0.42, 1.0, length(d)));
            float u = dot(d, b.xy), w = abs(d.x * b.y - d.y * b.x) * a.z / (b.z * mix(0.16, 1.0, sqrt(clamp(u, 0.0, 1.0)))); return a.w * smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.6, 1.0, u)) * (1.0 - smoothstep(0.45, 1.0, w));
          }
          void main() { landCut(vP); float me = shade(vI); if (me < 0.004) discard; for (int i = 0; i < uN; i++) { if (i == vI) continue; float o = shade(i); if (o > me || (o == me && i < vI)) discard; } gl_FragColor = vec4(vC, me); }`,
      }), cap, order);
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(T.DynamicDrawUsage);
      mesh.lay = (x, z, r, a, dx, dz, half, c, firm = 0) => { const i = mesh.count; if (i >= cap) return; data.set([x, z, r, a, dx, dz, half, firm], i * 8); mesh.instanceColor.setXYZ(i, c[0], c[1], c[2]); put(mesh, x, 0.006, z, r, 1); }; mesh.seal = () => { n.value = mesh.count; tex.needsUpdate = true; }; mesh.drape = (on) => { mesh.geometry = on ? fine : plain; }; return mesh;
    };
    // 불꽃: 밑이 둥글고 위가 뾰족한 물방울(밑동이 원점, 높이 1). 'flame' 은 테두리 없는 반투명이라 겹칠수록 짙어지고, 'flameCore' 는 그 안에 넣는 불투명한 심이다(겉불보다 나중에 그려 붉은색이 노랑에 묻히지 않는다). 'smoke' 는 같은 반투명의 둥근 연기 덩이
    const drop = (n) => new T.LatheGeometry(Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return new T.Vector2(i === 0 || i === n ? 0 : 0.42 * Math.pow(Math.sin(PI * Math.pow(1 - t, 1.9)), 0.7), t); }), 10);
    const flameMat = (al) => new T.ShaderMaterial({ transparent: true, depthWrite: al === 1, vertexShader: 'varying vec3 vC; void main() { vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec3 vC; void main() { gl_FragColor = vec4(vC, ${al.toFixed(2)}); }` });
    for (const [name, al] of [['flame', 0.36], ['flameCore', 1], ['smoke', 0.4]]) { const n = max * 14, body = inst(name === 'smoke' ? kit.ball(1, [1, 1, 1], 9) : drop(12), flameMat(al), n, al < 1 ? 4 : 5); body.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage); body.name = name; FX[name] = { body, line: null, n: 0, max: n }; }
    const zone = flats(48, -3, 12), glow = flats(max, -2.5, 2); // glow: 북소리에 힘을 받은 아군 발밑의 옅은 금빛
    for (const [name, g] of Object.entries({ puff: kit.ball(1, [1, 1, 1], 7), ball: kit.ball(1, [1, 1, 1], 10), star: kit.star(1, 0.45), cross: kit.plate([[-0.3, -1], [0.3, -1], [0.3, -0.3], [1, -0.3], [1, 0.3], [0.3, 0.3], [0.3, 1], [-0.3, 1], [-0.3, 0.3], [-1, 0.3], [-1, -0.3], [-0.3, -0.3]], 0.5), flake: kit.plate(Array.from({ length: 24 }, (_, i) => { const a = Math.floor(i / 4) * PI / 3, q = i % 4, r = q === 0 ? 0.3 : q < 3 ? 1 : 0.3, w = q === 0 ? -0.5 : q === 1 ? -0.17 : q === 2 ? 0.17 : 0.5; return [Math.cos(a + w) * r, Math.sin(a + w) * r]; }), 0.3), bent: kit.plate([[-1, 0.7], [0, -0.1], [1, 0.7], [1, 0.12], [0, -0.68], [-1, 0.12]], 0.4), shard: kit.facet(kit.cone(0.16, 2, 7).rotateZ(-PI / 2)), block: kit.box(1, 1, 1, 0.22), rock: rockShape(kit, 1), wave: kit.flatRing(1, 0.05, 30), rope: kit.tube(0.5, 0.5, 1, 9).rotateZ(PI / 2), mist: kit.ball(1, [1, 1, 1], 9), gust: gustShape() })) {
      const j = plain(g), n = name === 'puff' || name === 'rope' ? FXMAX : max * 6, veil = VEIL[name], body = inst(j.body, veil ? veilMat(veil, 5 + Object.keys(VEIL).indexOf(name)) : fa, n, veil ? 4 : 0); body.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
      const line = ['wave', 'puff', 'rope', 'mist', 'gust'].includes(name) ? null : inst(j.line, fb, n); if (line) { line.instanceMatrix = body.instanceMatrix; line.instanceColor = body.instanceColor; } body.name = name; FX[name] = { body, line, n: 0, max: n };
    }

    // 발밑: 얼룩, 부대 모양
    const blobGeo = new T.CircleGeometry(1, 28).rotateX(-PI / 2), alpha = []; for (let i = 0; i < blobGeo.attributes.position.count; i++) alpha.push(0.12, 0.2, 0.42, i ? 0 : 0.62);
    blobGeo.setAttribute('color', new T.Float32BufferAttribute(alpha, 4));
    const flat = (o) => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o });
    const blob = inst(blobGeo, flat({ vertexColors: true }), max, -2), mark = TEAMS.map((team) => {
      // 외곽선 없이 속을 채운 반투명 도형. 같은 부대끼리 겹친 곳은 스텐실로 한 번만 칠해 진해지지 않는다.
      const g = new T.CircleGeometry(1.1 * team.grow, team.sides, team.turn * RAD).rotateX(-PI / 2);
      // 같은 편은 옅게 깔아 뒤섞인 싸움에서 내 병사가 먼저 보이게 한다
      return inst(g, flat({ side: T.DoubleSide, color: team.color, opacity: team.id === 'pal' ? 0.26 : 0.38, stencilWrite: true, stencilRef: TEAMS.indexOf(team) + 1, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp }), max, -1);
    });

    // 펭귄 발자국: 세 발가락. 흐려지는 정도를 색 자리에 싣는다.
    const toes = new T.Shape(); [[-0.09, 0], [-0.06, 0.045], [0.07, 0.115], [0.095, 0.075], [0.05, 0.03], [0.125, 0.022], [0.125, -0.022], [0.05, -0.03], [0.095, -0.075], [0.07, -0.115], [-0.06, -0.045]].forEach(([a, b], i) => (i ? toes.lineTo(a, b) : toes.moveTo(a, b)));
    const FOOT = 600, foot = inst(new T.ShapeGeometry(toes).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying float vA; void main() { vA = instanceColor.x; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(0.27, 0.40, 0.68, vA * 0.72); }' }), FOOT, 0);
    foot.instanceColor = new T.InstancedBufferAttribute(new Float32Array(FOOT * 3), 3).setUsage(T.DynamicDrawUsage);

    const M = new T.Matrix4(), R = new T.Matrix4(), W = BONES.map(() => new T.Matrix4()), AT = Object.fromEntries(BONES.map((b, i) => [b, i])), Q = new T.Quaternion(), E = new T.Euler(), v1 = new T.Vector3(), v2 = new T.Vector3(), pose = Pose(), color = new T.Color(), root = new T.Matrix4();
    const local = (o, c, m) => { m.compose(v1.set(c[0] + o.x, c[1] + o.y, c[2] + o.z), Q.setFromEuler(E.set(o.rx * RAD, o.ry * RAD, o.rz * RAD, 'YZX')), v2.set(o.sx, o.sy, o.sz)); return m.multiply(R.makeTranslation(-c[0], -c[1], -c[2])); };
    const put = (m, x, y, z, sx, sy = sx, sz = sx, yaw = 0) => m.setMatrixAt(m.count++, M.compose(v1.set(x, y, z), Q.setFromEuler(E.set(0, yaw, 0)), v2.set(sx, sy, sz)));
    const ZERO = [0, 0, 0], colors = {}, teamRgb = TEAMS.map((t) => rgb(t.color)), paintOf = (hex) => colors[hex] || (colors[hex] = rgb(hex));
    const HEAD = new T.Matrix4(), worldFx = (kind, x, y, z, q, hex, rot) => api.fx(kind, x, y, z, q, hex, rot); let camera, heightPx = 800; let near = 0; const api = {
      group, force: null, triangles: 0, calls: 0, lodPx: 84, land, high: null, // high(x, z): 땅의 높이. 주면 그린 것을 모두 그 자리의 땅 위로 올린다
      drape(on) { zone.drape(on); glow.drape(on); }, // 지형이 있는 판에서만 범위 면을 잘게 나눈다 // 한 칸이 이 px 보다 크게 보이면 가까이용
      // 효과 하나를 월드 행렬 m 기준으로 그린다. 크기는 수 또는 [x, y, z]
      fx(kind, x, y, z, s, hex = HEX.snow, rot = ZERO, m = null) {
        if (kind === 'zone') { // 범위 면. s 반지름, rot = [진하기, 부채 끝의 반 너비(없으면 원), 원의 가장자리가 옅어지기 시작하는 곳 0~1]
          if (rot[0] < 0.01 || s < 0.05) return; v1.set(x, 0, z); v2.set(1, 0, 0); let k = 1; if (m) { v1.applyMatrix4(m); k = m.getMaxScaleOnAxis(); v2.transformDirection(m); }
          zone.lay(v1.x, v1.z, s * k, rot[0], v2.x, v2.z, (rot[1] || 0) * k, paintOf(hex), rot[2]); return;
        }
        const f = FX[kind], many = Array.isArray(s), k0 = many ? s[0] : s; if (f.n >= f.max || k0 < (f.line ? 0.03 : 0.004)) return; // 아주 작으면 테두리만 남아 검은 점이 된다
        M.compose(v1.set(x, y, z), Q.setFromEuler(E.set(rot[0] * RAD, rot[1] * RAD, rot[2] * RAD, 'YZX')), v2.set(k0, many ? s[1] : s, many ? s[2] : s)); if (m) M.premultiply(m);
        f.body.setMatrixAt(f.n, M); const c = paintOf(hex); f.body.instanceColor.setXYZ(f.n, c[0], c[1], c[2]); f.n++;
      },
      begin(cam, px) {
        camera = cam; heightPx = px; near = 0; shared.uHeight.value = px; api.triangles = 0; for (const k in sets) sets[k].n = 0; for (const k in FX) FX[k].n = 0; for (const m of [blob, foot, zone, glow, ...mark]) m.count = 0;
      },
      // s: { type, team(0~3), x, y, z, yaw(라디안), clip, t(동작 안의 초), time(전체 초), seed(0~1), moving, slow, chill(찬바람: 치유가 막힘), hold(계속 뿜기), cheer(북소리에 힘을 받음), reach(낚싯줄 길이), stealth(0~1), foe(적의 눈으로 본다), look(영웅의 차림새), aim(찾아낸 쪽), radius(내려찍기 범위), empty(등의 째깍 눈덩이를 이미 묻었다), scale, demo(투사체도 보이기), marks }
      // 발자국 하나. side 1 오른발, -1 왼발. life 는 1(갓 찍힘) → 0(지워짐)
      // foe: 적의 눈으로 본다. life 는 똑같이 넘기면 되고, 빨리 지워지는 것은 여기서 셈한다.
      foot(x, z, yaw, side, life, foe = false) {
        if (foe) life = 1 - (1 - life) / FOE_FOOT.stay; if (foot.count >= FOOT || life <= 0) return; const w = side * 0.12; foot.instanceColor.setXYZ(foot.count, Math.min(1, life * 1.6) * (foe ? FOE_FOOT.dark : 1), 0, 0); put(foot, x + Math.sin(yaw) * w, 0.015, z + Math.cos(yaw) * w, 1.25, 1, 1.25, yaw);
      },
      // 묻어 둔 째깍 눈덩이. left 남은 초, total 처음 초. 시계는 늘 카메라 쪽을 본다.
      bomb(b) { api.add({ type: 'tick', seed: 0.5, ...b, yaw: b.yaw ?? Math.atan2(b.z - camera.position.z, camera.position.x - b.x) }); },
      // 눈구덩이. 숨은 것(open 0)은 판 편에게만 금 간 눈으로 보이고, 드러난 것은 모두에게 보인다.
      pit(b) { if (b.foe && !b.seen && !(b.open > 0)) return; api.add({ seed: 0.5, ...b, type: b.foe ? 'pitFoe' : 'pit', foe: false }); },
      roller(b) { api.add({ type: 'roller', seed: 0.5, marks: false, ...b, scale: b.radius ?? 0.8 }); },
      // 게임이 직접 까는 범위 면. alpha 진하기, 겹쳐도 진해지지 않는다. half 를 주면 yaw 쪽으로 벌어지는 부채가 된다.
      zone({ x, z, radius, hex = '#ffffff', alpha = 0.35, yaw = 0, half = 0 }) { root.makeRotationY(yaw).setPosition(x, 0, z); api.fx('zone', 0, 0, 0, radius, hex, [alpha, half], root); },
      blast(x, z, k, radius = 1.5) { blast((kind, a, b, c, q, hex, rot) => api.fx(kind, x + a, b, z + c, q, hex, rot), k, radius); },
      // 투석기. 떨어질 자리: k 0(막 던짐) → 1(떨어짐)
      target({ x, z, radius = 1.5, k = 0 }) { landing(worldFx, x, z, radius, clamp(k, 0, 1)); },
      // 날아가는 눈바위와 그림자. 던진 자리(투석기의 x, z)에서 떨어질 자리로. radius 바위 크기, high 가장 높이 뜨는 칸(없으면 거리에 맞춘다)
      rock({ fromX, fromZ, x, z, k = 0, radius = 0.3, high }) { const d = Math.hypot(x - fromX, z - fromZ); if (k >= 0 && k < 1) flight(worldFx, [fromX, 1.4, fromZ], [x, 0, z], k, radius, high ?? clamp(d * 0.32, 1.5, 5)); },
      crash({ x, z, k, radius = 1.5 }) { crash((kind, a, b, c, q, hex, rot) => api.fx(kind, x + a, b, z + c, q, hex, rot), k, radius); },
      add(s) {
        const hide = clamp(s.stealth || 0, 0, 1); if (s.foe && hide > 0.97) return; // 적의 눈에는 없는 셈이다
        const u = s.look && s.type === 'rabbitHero' ? heroOf(s.look) : UNITS[s.type], scale = (s.scale || 1) * (0.97 + (s.seed || 0) * 0.06), x = s.x || 0, y = s.y || 0, z = s.z || 0;
        // 화면 밖이면 건너뛴다. 긴 소품과 효과가 있어 넉넉히 남긴다.
        v1.set(x, y + 0.6, z).project(camera); const mx = 4 * camera.projectionMatrix.elements[0], my = 4 * camera.projectionMatrix.elements[5], far = camera.isOrthographicCamera ? 1 : Math.max(0.1, v2.set(x, y + 0.6, z).applyMatrix4(camera.matrixWorldInverse).z * -1);
        if (Math.abs(v1.x) > 1 + mx / far || Math.abs(v1.y) > 1 + my / far) return;
        // 화면에서 한 칸이 몇 px 인지로 섬세함을 고른다. 가까이용은 한 화면에 maxNear 마리까지만.
        const px = camera.projectionMatrix.elements[5] / far * heightPx / 2, lod = api.force ?? (px >= api.lodPx && near < maxNear ? 0 : 1); if (!lod) near++;
        const set = setOf(u.id, lod, hide > 0.01); if (set.n >= max) return;
        root.compose(v1.set(x, y, z), Q.setFromEuler(E.set(0, s.yaw || 0, 0)), v2.setScalar(scale));
        const info = animate(u, s, pose, (kind, a, b, c, k, hex, rot) => { if (hide < 0.5 || !s.foe) api.fx(kind, a, b, c, k, hex, rot, root); });
        const r = pose.root; if (r.sx < 0.02) return; // 다 녹은 유닛은 그리지 않는다. 남기면 테두리만 검은 점으로 보인다.
        root.multiply(M.compose(v1.set(r.x, r.y, r.z), Q.setFromEuler(E.set(r.rx * RAD, r.ry * RAD, r.rz * RAD, 'YZX')), v2.set(r.sx, r.sy, r.sz)));
        const g = u.rig, B0 = g.B || ZERO, bone = (b, parent) => { const m = local(pose[b], g[b] || ZERO, W[AT[b]]); if (parent) m.premultiply(W[AT[parent]]); return m; };
        const pb = pose.B, whole = [pb.sx, pb.sy, pb.sz]; if (info.free) pb.sx = pb.sy = pb.sz = 1;
        if (g.D) { bone('D'); for (const b in PARENT) bone(b, PARENT[b]); }
        bone('B', u.riding ? 'D' : null); bone('H', 'B'); bone('E', 'H'); bone('A', 'B'); bone('L', 'B'); bone('T', 'H'); if (pose.E.sy < 0.45) W[AT.G].makeScale(0, 0, 0); else W[AT.G].copy(W[AT.E]); bone('X', u.xParent); if (u.extra) for (const b in u.extra) bone(b, u.extra[b]);
        if (info.free) W[0].multiply(M.makeTranslation(...B0)).scale(v1.set(...whole)).multiply(M.makeTranslation(-B0[0], -B0[1], -B0[2]));
        const i = set.n++; let o = i * set.texels * 4; const d = set.data, c = teamRgb[s.team || 0];
        d[o++] = c[0]; d[o++] = c[1]; d[o++] = c[2]; d[o++] = info.flash * (s.pale ?? 1); d[o++] = s.slow ? 0.45 : s.chill ? 0.16 : 0; d[o++] = s.foe ? hide : hide * 0.45; d[o++] = info.hot; d[o++] = hide * 0.5;
        for (let b = 0; b < u.bones; b++) { const e = W[b].elements; for (let a = 0; a < 3; a++) { d[o++] = e[a]; d[o++] = e[a + 4]; d[o++] = e[a + 8]; d[o++] = e[a + 12]; } }
        if (s.warm > 0 && g.cheeks) { HEAD.multiplyMatrices(root, W[AT.H]); for (const q of g.cheeks) api.fx('puff', q[0], q[1], q[2], [0.1 * s.warm, 0.15 * s.warm, 0.17 * s.warm], '#ff6f9c', ZERO, HEAD); for (let q = 0; q < 3; q++) { const f = ((s.time || 0) * 0.7 + (s.seed || 0) + q / 3) % 1; api.fx('ball', (u.cx || 0) + Math.sin(f * 7 + q * 2) * 0.12, (u.top || 1.25) * 0.98 + f * 0.95, (q - 1) * 0.2, [0.55, 1.7, 0.55].map((k) => k * (0.07 + 0.08 * f) * Math.sin(f * PI) * s.warm), '#ffffff', [0, 0, Math.sin(f * 7 + q * 2) * 28], root); } } // 몸이 녹는다: 볼이 빨개지고 김이 오른다
        if (s.frost > 0) { const top = (u.top || 1.25), w = u.r || 0.4; for (let q = 0; q < 5; q++) { const a = q * 1.257 + 0.5; api.fx('shard', (u.cx || 0) + Math.cos(a) * w * 0.8, top * (0.42 + (q % 2) * 0.2), Math.sin(a) * w * 0.8, 0.3 * s.frost, q % 2 ? '#e6f8ff' : '#8fd8ff', [0, -a / RAD, 50], root); } for (const [a, c, e] of [[0, 0, 0.24], [0.13, 0.14, 0.16], [-0.12, -0.13, 0.17]]) api.fx('puff', (u.cx || 0) + a, top * 0.97, c, [e * s.frost, e * 0.5 * s.frost, e * s.frost], '#eaf8ff', ZERO, root); } // 눈보라를 맞았다: 머리에 눈이 얹히고 어깨에 고드름이 돋는다
        set.body.setMatrixAt(i, root); api.triangles += set.g.triangles + (set.line.visible ? set.g.lineTriangles : 0);
        if (s.chill && s.clip !== 'die') { // 치유가 막혔다는 작은 표시: 잿빛 십자에 빗금. 어느 쪽으로 돌아서도 카메라를 본다.
          const cx = camera.position.x - x, cz = camera.position.z - z, ry = Math.atan2(-cz, cx) / RAD, up = Math.atan2(camera.position.y - y, Math.hypot(cx, cz)), rz = up / RAD, h = (u.top || 1.25) * scale + 0.16, a = -ry * RAD, ox = x + (u.cx || 0) * Math.cos(s.yaw || 0), oz = z - (u.cx || 0) * Math.sin(s.yaw || 0);
          api.fx('cross', ox, y + h, oz, 0.095, '#c3d0e8', [0, ry, rz]); api.fx('block', ox + Math.cos(a) * Math.cos(up) * 0.06, y + h + Math.sin(up) * 0.06, oz + Math.sin(a) * Math.cos(up) * 0.06, [0.035, 0.29, 0.05], '#3f7fe0', [45, ry, rz]);
        }
        if (s.sag > 0.5 && s.clip !== 'die') { // 기가 꺾인 겹: 아래를 보는 꺾쇠를 겹 수만큼 쌓는다. 어두운 한 가지 색이라 편의 색과 섞이지 않는다
          const n = Math.round(s.sag), cx = camera.position.x - x, cz = camera.position.z - z, ry = Math.atan2(-cz, cx) / RAD, rz = Math.atan2(camera.position.y - y, Math.hypot(cx, cz)) / RAD, h = (u.top || 1.25) * scale * (1 - 0.14 * n) + 0.24, bob = Math.sin((s.time || 0) * 4) * 0.03;
          for (let i = 0; i < n; i++) api.fx('bent', x + (u.cx || 0) * Math.cos(s.yaw || 0), y + h + i * 0.36 - bob, z - (u.cx || 0) * Math.sin(s.yaw || 0), [0.24, 0.2, 0.2], '#33264f', [0, ry, rz]);
        }
        if ((s.foe && hide > 0.5) || u.flat) return;
        const lift = 1 - clamp(pose.B.y * 1.2, 0, 0.5), rs = r.sx * scale; put(blob, x + 0.05, y + 0.012, z - 0.03, u.r * 1.45 * lift * rs * (u.long || 1), 1, u.r * 1.3 * lift * rs, s.yaw || 0);
        if (s.cheer) glow.lay(x, z, (u.r + 0.62) * scale, 0.72 + Math.sin((s.time || 0) * 9) * 0.1, 0, 0, 0, paintOf(['#ffb09a', '#8fd0ff'][s.team] || '#ffffff'));
        if (s.marks !== false) { const k = (u.r + 0.06) * scale * Math.min(1, r.sx * 1.2); put(mark[s.team || 0], x, y + 0.02, z, k, 1, k); }
      },
      thin(k) { shared.uLine.value = lineWidth * k; }, // 외곽선 굵기의 배
      outline(on) { for (const k in sets) sets[k].line.visible = on; for (const k in FX) if (FX[k].line) FX[k].line.visible = on; },
      end() {
        api.calls = 0; const count = (m, n) => { m.count = n; if (n) api.calls++; };
        if (api.high) { const up = (m, n) => { const e = m.instanceMatrix.array; for (let i = 0, j = 12; i < n; i++, j += 16) e[j + 1] += api.high(e[j], e[j + 2]); }; for (const k in sets) up(sets[k].body, sets[k].n); for (const k in FX) up(FX[k].body, FX[k].n); for (const m of [blob, foot, ...mark]) up(m, m.count); }
        for (const k in sets) { const s = sets[k]; count(s.body, s.n); count(s.line, s.n); if (s.pre) count(s.pre, s.n); if (s.n) { s.tex.image.height = s.tex.ready ? s.n : max; s.tex.needsUpdate = true; part(s.body.instanceMatrix, s.n); } }
        for (const k in FX) { const f = FX[k]; count(f.body, f.n); if (f.line) count(f.line, f.n); if (f.n) { part(f.body.instanceMatrix, f.n); part(f.body.instanceColor, f.n); } }
        zone.seal(); glow.seal(); for (const m of [blob, foot, zone, glow, ...mark]) if (m.count) { part(m.instanceMatrix, m.count); if (m.instanceColor) part(m.instanceColor, m.count); api.calls++; }
      },
      fresh() { for (const k in sets) sets[k].tex.ready = false; }, // 그래픽 장치가 끊겼다 돌아오면 자리를 다시 통째로 잡는다
      dispose() { scene.remove(group); group.traverse((m) => { if (m.isInstancedMesh) m.dispose(); }); },
    };
    return api;
  }

  // ───────── 여기부터 유닛 ─────────
  // 작은 몸: 머리가 몸보다 큰 두 덩이
  const smallBody = (k, r = 0.31) => k.on('B').add(k.ball(r, [1, 0.9, 1]), 'snow', [0, 0.275, 0]).buttons([[r * 0.985, 0.29], [r * 0.93, 0.19]]).on('H').add(k.ball(0.335, [1, 0.94, 1], 16), 'snow', [0.02, 0.7, 0]);
  const burst = (fx, t, a, b, x, y, z, n, spread, r, hex) => { if (t < a || t > b) return; const k = span(t, a, b), e = EASE.out(k); for (let i = 0; i < n; i++) { const c = i / n * PI * 2 + i, h = 0.5 + hash(i) * 0.8; fx('puff', x + Math.cos(c) * spread * e * h, y + (h * k - k * k * 1.1) * spread * 1.3, z + Math.sin(c) * spread * e * h, r * (1 - k) * h, hex); } };
  const lob = (fx, s, t, a, b, x, y, z, far, high, r, end = 0.15, hex) => { if (!s.demo || t < a || t > b) return; const k = span(t, a, b); fx('ball', x + far * k, lerp(y, end, k) + Math.sin(k * PI) * high, z * (1 - k), r, hex); };

  define('thrower', {
    name: '던지기꾼', job: '눈덩이를 던지는 기본 병사', line: '촐랑거리는 기본 병사', look: '털방울 모자, 손에 든 눈덩이, 눈덩이 주머니', skillName: '몸눈 던지기', top: 1.3, period: 0.36, hop: 0.13,
    rig: { A: [0, 0.48, 0.26], L: [0, 0.46, -0.26], X: [0.2, 0.53, 0.42], T: [-0.04, 0.84, 0] }, dur: { attack: 0.68, skill: 1.25 },
    build(k) {
      smallBody(k).face({ c: [0.02, 0.7, 0], r: 0.335, mouth: 'open' });
      k.on('B').scarf(0.47, 0.235, 0.075, 1, 0.24);
      k.add(k.ball(0.15, [1, 0.85, 1], 10), 'wood', [-0.2, 0.27, -0.27]).add(k.flatRing(0.115, 0.03, 12), 'woodLight', [-0.2, 0.37, -0.27]);
      for (const [x, y, z, r] of [[-0.25, 0.42, -0.25, 0.075], [-0.15, 0.42, -0.31, 0.07], [-0.17, 0.45, -0.21, 0.065]]) k.snowball(r, [x, y, z]);
      if (k.near) k.add(k.ring(0.322, 0.016, 24), 'wood', [0, 0.3, 0], [38, 0, 0]);
      k.on('T').add(k.dome(0.33, [1, 0.88, 1]), 'P', [-0.04, 0.83, 0], [0, 0, 18]).add(k.fluff(0.315, 0.066, 12), 'trim', [-0.04, 0.84, 0], [0, 0, 18]).add(k.pom(0.125), 'trim', [-0.155, 1.18, 0]);
      k.on('A').mitt([0.16, 0.41, 0.41], 1, [0, 0, 30]).on('X').snowball(0.125, [0.22, 0.55, 0.42]).on('L').mitt([0.15, 0.37, -0.39], -1, [0, 0, 20]);
    },
    attack(p, t, s, fx) {
      // 멀리서도 던지는 줄 알게 크게: 뒤로 젖히며 떴다가 앞으로 쏟아지듯 뻗고, 뻗은 채 잠깐 머문다. 놓는 순간은 0.2초(battle-info.js 의 HIT)
      p.A.x += key(t, [[0, 0], [0.13, -0.44, 'out'], [0.21, 0.5, 'in'], [0.4, 0.42], [0.68, 0]]); p.A.y += key(t, [[0, 0], [0.13, 0.6, 'out'], [0.21, 0.2, 'in'], [0.4, 0.02], [0.68, 0]]); p.A.z += key(t, [[0.13, 0], [0.24, -0.2], [0.4, -0.2], [0.68, 0]]);
      p.B.ry += key(t, [[0, 0], [0.13, -42, 'out'], [0.22, 34, 'in'], [0.4, 28], [0.68, 0]]); p.B.rz += key(t, [[0, 0], [0.13, 24, 'out'], [0.22, -36, 'in'], [0.4, -30], [0.68, 0]]); p.B.x += key(t, [[0, 0], [0.13, -0.1, 'out'], [0.22, 0.18, 'in'], [0.4, 0.15], [0.68, 0]]); p.B.y += key(t, [[0, 0], [0.13, 0.13, 'out'], [0.22, 0, 'in']]);
      p.L.x += key(t, [[0, 0], [0.13, 0.24], [0.24, -0.2], [0.4, -0.2], [0.68, 0]]); p.L.y += key(t, [[0, 0], [0.13, 0.2], [0.68, 0]]);
      size(p.X, key(t, [[0.2, 1], [0.201, 0.001], [0.5, 0.001], [0.68, 1, 'back']])); lob(fx, s, t, 0.2, 0.55, 0.55, 0.85, 0.2, 2.2, 0.15, 0.12);
    },
    skill(p, t, s, fx) { // 제 몸의 눈을 훑어 연달아 던진다
      const w = span(t, 0, 0.35), rub = Math.sin(t * 38) * (t < 0.35 ? 1 : 0); squash(p.B, key(t, [[0, 1], [0.3, 0.84], [0.4, 1.05], [1.1, 0.96], [1.25, 1]])); p.A.x += w * 0.1 * (t < 0.35 ? 1 : 0); p.A.z -= t < 0.35 ? 0.12 : 0; p.L.z += t < 0.35 ? 0.12 : 0; p.A.y += rub * 0.07; p.L.y -= rub * 0.07;
      burst(fx, t, 0.02, 0.4, 0.3, 0.3, 0, 7, 0.4, 0.07);
      for (let i = 0; i < 3; i++) {
        const a = 0.36 + i * 0.27, q = t - a, hand = i % 2 ? p.L : p.A, g = i % 2 ? -1 : 1; if (q < 0 || q > 0.27) continue;
        hand.x += key(q, [[0, 0], [0.09, -0.26, 'out'], [0.14, 0.36, 'in'], [0.27, 0]]); hand.y += key(q, [[0, 0], [0.09, 0.38, 'out'], [0.14, 0.14, 'in'], [0.27, 0]]); p.B.ry += g * key(q, [[0, 0], [0.09, -26, 'out'], [0.14, 28, 'in'], [0.27, 0]]); p.B.y += Math.sin(q / 0.27 * PI) * 0.07;
      }
      for (let i = 0; i < 3; i++) lob(fx, s, t, 0.5 + i * 0.27, 0.82 + i * 0.27, 0.5, 0.8, i % 2 ? -0.25 : 0.25, 2.2, 0.12, 0.12);
      size(p.X, t > 0.3 && t < 1.1 ? 0.001 : 1);
    },
  });

  define('shovel', {
    name: '삽꾼', job: '달려가 삽으로 친다', line: '성질 급한 돌격수', look: '어깨에 멘 큰 눈삽, 귀 덮는 털모자, 치켜뜬 눈썹', skillName: '눈 끼얹기', r: 0.45, top: 1.42, period: 0.34, hop: 0.1, lean: 13,
    rig: { H: [0, 0.72, 0], A: [0.05, 0.68, 0.34], L: [0, 0.58, -0.28], T: [-0.03, 1.02, 0] }, dur: { attack: 0.62, skill: 1.0 },
    build(k) {
      k.on('B').add(k.ball(0.37, [1, 0.8, 1]), 'snow', [0, 0.28, 0]).add(k.ball(0.295, [1, 0.9, 1]), 'snow', [0, 0.59, 0]).buttons([[0.3, 0.61], [0.285, 0.51]]);
      k.on('H').add(k.ball(0.325, [1, 0.94, 1], 16), 'snow', [0.02, 0.945, 0]).face({ c: [0.02, 0.945, 0], r: 0.325, mouth: 'flat', brow: [24, 24, 0.12], up: 4 });
      k.on('B').scarf(0.725, 0.215, 0.07, -1, 0.21);
      k.on('T').add(k.dome(0.33, [1, 0.92, 1.02]), 'P', [-0.035, 1.055, 0], [0, 0, 12]).add(k.box(0.12, 0.17, 0.4, 0.055), 'trim', [0.235, 1.225, 0], [0, 0, 26]);
      for (const z of [-1, 1]) k.add(k.box(0.24, 0.3, 0.1, 0.048), 'P', [-0.05, 0.915, z * 0.33], [z * 8, 0, 6]).add(k.box(0.27, 0.1, 0.13, 0.048), 'trim', [-0.045, 0.785, z * 0.35], [z * 8, 0, 6]);
      if (k.near) k.add(k.flatRing(0.312, 0.03, 24), 'trim', [-0.05, 1.05, 0], [0, 0, 12]);
      // 삽은 뒤로 30도 누워 있다
      k.on('A').add(k.tube(0.032, 0.036, 1.1, 8), 'wood', [-0.08, 0.98, 0.47], [0, 0, 30]).add(k.tube(0.034, 0.034, 0.2, 8), 'woodLight', [0.2, 0.49, 0.47], [90, 0, 0]);
      k.add(k.box(0.075, 0.44, 0.46, 0.035), 'metal', [-0.455, 1.63, 0.47], [0, 0, 30]).add(k.box(0.105, 0.13, 0.49, 0.04), 'P', [-0.37, 1.48, 0.47], [0, 0, 30]).add(k.ball(0.17, [0.5, 0.85, 1.05], 10), 'snow', [-0.44, 1.71, 0.47], [0, 0, 30]);
      k.mitt([0.13, 0.62, 0.47], 1, [0, 0, 120], 1.05).on('L').mitt([0.22, 0.52, -0.39], -1, [0, 0, 40], 1.05);
    },
    idle(p, time) { const c = time % 3.4; if (c < 0.36) p.A.rz += -Math.sin(c / 0.36 * PI) * 12; p.B.rz -= 4; },
    attack(p, t, s, fx) {
      p.A.rz += key(t, [[0, 0], [0.16, 28, 'out'], [0.25, -112, 'in'], [0.4, -108], [0.62, 0]]); p.A.x += key(t, [[0.16, 0], [0.25, 0.1], [0.62, 0]]); p.A.z += key(t, [[0, 0], [0.25, -0.18], [0.4, -0.18], [0.62, 0]]); p.A.y += key(t, [[0, 0], [0.16, 0.14, 'out'], [0.25, -0.04, 'in'], [0.62, 0]]);
      p.B.rz += key(t, [[0, 0], [0.16, 16, 'out'], [0.25, -24, 'in'], [0.4, -20], [0.62, 0]]); squash(p.B, key(t, [[0, 1], [0.16, 1.07, 'out'], [0.25, 0.86, 'in'], [0.4, 0.94], [0.62, 1]])); p.B.y += key(t, [[0, 0], [0.16, 0.12, 'out'], [0.25, 0, 'in']]);
      p.L.x += key(t, [[0, 0], [0.16, -0.05], [0.25, 0.2], [0.62, 0]]); p.L.y += key(t, [[0, 0], [0.16, 0.35, 'out'], [0.25, 0.05, 'in'], [0.62, 0]]); burst(fx, t, 0.24, 0.58, 1.05, 0.1, 0.2, 9, 0.5, 0.13);
    },
    skill(p, t, s, fx) { // 크게 떠서 부채꼴로 끼얹는다
      p.A.rz += key(t, [[0, 0], [0.3, -112], [0.62, -98], [0.72, -90], [1, 0]]); p.A.z += key(t, [[0, 0], [0.3, -0.12], [0.7, -0.12], [1, 0]]); p.B.ry += key(t, [[0, 0], [0.3, -58], [0.4, -64, 'out'], [0.58, 66, 'in'], [0.72, 60], [1, 0]]); p.B.rz += key(t, [[0, 0], [0.35, -14], [0.6, -8], [1, 0]]);
      squash(p.B, key(t, [[0, 1], [0.35, 0.88], [0.58, 1.05], [1, 1]])); if (t > 0.44 && t < 0.95) { const k = span(t, 0.44, 0.95); for (let i = 0; i < 16; i++) { const a = (i / 15 - 0.5) * 2, d = 0.8 + EASE.out(k) * (0.9 + hash(i) * 0.7); fx('puff', Math.cos(a) * d, 0.45 + Math.sin(k * PI) * 0.35 * (0.6 + hash(i + 9)) - k * 0.35, Math.sin(a) * d, 0.17 * (1 - k * k) * (0.6 + hash(i + 3) * 0.6)); } }
    },
  });

  define('shield', {
    name: '방패지기', job: '앞에서 맞아 주고 눈벽을 쌓는다', line: '묵직한 앞줄', look: '썰매 판 방패, 양동이 투구, 가장 큰 몸', skillName: '눈벽 쌓기', r: 0.6, top: 1.6, period: 0.52, hop: 0.05, lean: 4, dust: 0.36,
    rig: { H: [0, 0.7, 0], A: [0.3, 0.6, 0], L: [0, 0.6, -0.4], T: [-0.02, 1.2, 0] }, dur: { attack: 0.75, skill: 1.4 },
    build(k) {
      k.on('B').add(k.ball(0.485, [1, 0.84, 1.1], 16), 'snow', [0, 0.4, 0]).on('H').add(k.ball(0.385, [1, 0.94, 1], 16), 'snow', [0.02, 1.0, 0]).face({ c: [0.02, 1.0, 0], r: 0.385, eye: 1.05, mouth: 'smile', brow: [6, 24, 0.13], up: 4 });
      k.on('B').scarf(0.71, 0.33, 0.09, 1, 0.31);
      const tilt = [0, 0, 13];
      k.on('T').add(k.lathe([[0.355, 0], [0.352, 0.02], [0.285, 0.27], [0.262, 0.3], [0, 0.305]], 20), 'P', [-0.045, 1.21, 0], tilt).add(k.flatRing(0.355, 0.036, 24), 'metal', [-0.045, 1.215, 0], tilt).add(k.flatRing(0.278, 0.022, 20), 'trim', [-0.108, 1.49, 0], tilt);
      k.add(k.ring(0.37, 0.018, 18, PI), 'metalDark', [-0.045, 1.24, 0], [0, 90, 118]);
      for (const z of [-1, 1]) k.add(k.ball(0.045, [1, 1, 0.7], 7), 'gold', [-0.05, 1.24, z * 0.375]);
      // 방패: 윗날이 몸 쪽으로 14도 누워 위에서도 앞면이 보인다
      const lean = 14 * RAD, on = (y, out = 0) => [0.7 - Math.sin(lean) * y + Math.cos(lean) * out, 0.43 + Math.cos(lean) * y + Math.sin(lean) * out], r = [0, 0, 14];
      k.on('A').add(k.box(0.09, 0.66, 1.08, 0.04), 'P', [...on(0), 0], r);
      for (const y of [-0.31, 0.33]) k.add(k.box(0.15, 0.12, 1.2, 0.055), 'woodLight', [...on(y), 0], r);
      if (k.near) for (const z of [-0.36, 0.36]) k.add(k.box(0.11, 0.6, 0.05, 0.02), 'Pdark', [...on(0, 0.01), z], r);
      k.add(k.tube(0.2, 0.2, 0.05, 22), 'trim', [...on(0.01, 0.055), 0], [0, 0, 14 - 90]).add(k.star(0.155, 0.07), 'gold', [...on(0.01, 0.085), 0], r);
      for (const z of [-1, 1]) k.add(k.ball(0.115, [1.15, 0.9, 1], 9), 'P', [on(0.4)[0] - 0.02, on(0.4)[1], z * 0.4]);
    },
    move(p, time, s, fx) {
      const w = time / 0.52, k = w - Math.floor(w), side = Math.floor(w) % 2 ? 1 : -1, up = Math.sin(k * PI); p.B.rx = side * up * 6; p.B.y = up * 0.05; p.B.rz = -4; squash(p.B, k < 0.15 ? 0.93 + k * 0.45 : 1); p.H.rx = -side * up * 4; p.T.rx = side * up * 3; p.A.y = up * 0.02;
      if (k < 0.3) for (let i = 0; i < 4; i++) fx('puff', -0.1 + (i - 1.5) * 0.2, 0.04 + k * 0.1, side * (0.42 + k * 0.5), (0.3 - k) * 0.34);
    },
    attack(p, t, s, fx) {
      p.A.x += key(t, [[0, 0], [0.2, -0.1, 'out'], [0.29, 0.34, 'in'], [0.42, 0.28], [0.75, 0]]); p.A.y += key(t, [[0, 0], [0.2, 0.2, 'out'], [0.29, 0.2, 'in'], [0.75, 0]]); p.A.rz += key(t, [[0, 0], [0.2, 8, 'out'], [0.29, -8, 'in'], [0.42, -5], [0.75, 0]]);
      p.B.rz += key(t, [[0, 0], [0.2, 9, 'out'], [0.29, -14, 'in'], [0.42, -11], [0.75, 0]]); p.B.x += key(t, [[0, 0], [0.2, -0.08], [0.29, 0.12, 'in'], [0.75, 0]]); squash(p.B, key(t, [[0, 1], [0.2, 1.05], [0.29, 0.92, 'in'], [0.75, 1]]));
      if (t > 0.27 && t < 0.62) { const k = span(t, 0.27, 0.62); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.4; fx('puff', 1.0 + Math.cos(a) * k * 0.55, 0.12 + Math.sin(k * PI) * 0.12, Math.sin(a) * (0.4 + k * 0.6), 0.14 * (1 - k)); } }
    },
    skill(p, t, s, fx) { // 방패를 내리찍어 눈벽을 세운다
      p.A.y += key(t, [[0, 0], [0.34, 0.5, 'out'], [0.48, 0.12, 'in'], [0.9, 0.02], [1.4, 0]]); p.A.rz += key(t, [[0, 0], [0.34, 14, 'out'], [0.48, 4, 'in'], [1.4, 0]]); p.B.y += key(t, [[0.1, 0], [0.34, 0.16, 'out'], [0.48, 0, 'in']]); squash(p.B, key(t, [[0, 1], [0.12, 0.9], [0.34, 1.06], [0.48, 0.84, 'in'], [0.75, 1]])); p.B.rz += key(t, [[0.34, 0], [0.48, -10, 'in'], [0.9, 0]]);
      const grow = key(t, [[0.48, 0], [0.72, 1, 'back'], [1.2, 1], [1.4, 0]]); if (grow > 0.01) for (let i = 0; i < 6; i++) { const top = i > 3, z = top ? (i - 4.5) * 0.8 : (i - 1.5) * 0.78; fx('block', 1.45, (top ? 0.72 : 0.24) * grow, z, [0.46, 0.5 * grow, 0.74], i % 2 ? '#f3f8ff' : HEX.snow); }
      burst(fx, t, 0.47, 0.9, 1.2, 0.1, 0, 12, 0.9, 0.14);
    },
    fall(p, t) { p.A.rz = key(t, [[0.05, 0], [0.4, -74, 'in']]); p.A.y = key(t, [[0.05, 0], [0.4, -0.18, 'in']]); p.A.x = key(t, [[0.05, 0], [0.4, 0.1]]); p.A.rx = 0; },
  });

  define('cannon', {
    idle(p) { p.H.ry += 9; }, name: '눈대포', job: '멀리 큰 눈덩이를 쏘아 여럿을 맞힌다', line: '끙끙대며 멀리 쏘는 포수', look: '어깨에 멘 굵은 대포, 옆으로 넓은 포병 모자', skillName: '큰 눈뭉치', r: 0.5, top: 1.5, period: 0.56, hop: 0.05, lean: 3, dust: 0.26,
    rig: { H: [0, 0.6, 0], A: [-0.1, 0.74, 0.5], L: [0, 0.55, -0.32], X: [0.25, 1.15, 0.55], T: [-0.02, 1.08, 0] }, dur: { attack: 0.95, skill: 1.6 },
    build(k) {
      k.on('B').add(k.ball(0.415, [1, 0.86, 1.04], 15), 'snow', [0, 0.35, 0]).add(k.ball(0.2, [1, 0.9, 1], 9), 'snow', [-0.06, 0.6, 0.38]).buttons([[0.412, 0.4], [0.395, 0.28]]);
      k.on('H').add(k.ball(0.34, [1, 0.94, 1], 16), 'snow', [0.02, 0.87, 0]).face({ c: [0.02, 0.87, 0], r: 0.34, mouth: 'smile', brow: [-14, 24, 0.09], up: 4 });
      k.on('B').scarf(0.62, 0.27, 0.08, -1, 0.35);
      // 양옆으로 넓은 포병 모자
      const t = [0, 0, 13];
      k.on('T').add(k.dome(0.36, [0.84, 1.0, 1.4], 16), 'P', [-0.03, 1.05, 0.01], [-6, 0, 15]).add(k.flatRing(0.345, 0.042, 28).scale(0.88, 1, 1.4), 'trim', [-0.03, 1.06, 0.01], [-6, 0, 15]);
      k.add(k.tube(0.085, 0.085, 0.05, 14), 'trim', [0.2, 1.255, 0], [0, 0, -58]).add(k.ball(0.052, [1, 1, 1], 7), 'gold', [0.23, 1.273, 0]);
      // 대포는 앞을 38도 올려다본다
      const a = 38 * RAD, on = (d) => [-0.3 + Math.cos(a) * d, 0.82 + Math.sin(a) * d, 0.66], r = [0, 0, 38 - 90];
      k.on('A').add(k.lathe([[0, -0.56], [0.07, -0.55], [0.09, -0.5], [0.07, -0.46], [0.15, -0.44], [0.19, -0.36], [0.19, -0.2], [0.17, 0.1], [0.16, 0.34], [0.215, 0.44], [0.225, 0.5], [0.2, 0.52], [0.14, 0.5], [0.13, 0.4]], 18), 'metalDark', on(0), r);
      k.add(k.tube(0.192, 0.2, 0.26, 18), 'P', on(-0.02), r).add(k.ring(0.188, 0.024, 18).rotateX(PI / 2), 'gold', on(0.14), r).add(k.ring(0.2, 0.024, 18).rotateX(PI / 2), 'gold', on(-0.18), r).add(k.ring(0.205, 0.032, 18).rotateX(PI / 2), 'gold', on(0.49), r);
      k.on('X').snowball(0.155, on(0.47)).on('A').mitt([-0.04, 0.72, 0.83], 1, [0, 0, 40], 1.05).on('L').mitt([0.3, 0.52, -0.38], -1, [0, 0, 30], 1.05);
      // 등에 멘 눈덩이 바구니
      k.on('B').add(k.lathe([[0, 0], [0.15, 0], [0.2, 0.2], [0.17, 0.2], [0.15, 0.1]], 14), 'wood', [-0.46, 0.38, -0.06]).add(k.flatRing(0.19, 0.026, 14), 'woodLight', [-0.46, 0.58, -0.06]);
      for (const [x, y, z] of [[-0.53, 0.64, -0.12], [-0.38, 0.64, -0.12], [-0.46, 0.65, 0.03], [-0.46, 0.76, -0.06]]) k.snowball(0.095, [x, y, z]);
    },
    move(p, time, s, fx) {
      const w = time / 0.56, k = w - Math.floor(w), side = Math.floor(w) % 2 ? 1 : -1, up = Math.sin(k * PI); p.B.rx = side * up * 8; p.B.y = up * 0.05; p.B.rz = -4; p.H.rx = -side * up * 5; p.H.ry = 9; p.A.rz = Math.sin(time * 11) * 2; p.L.x = side * up * 0.08; squash(p.B, k < 0.15 ? 0.92 + k * 0.5 : 1);
      if (k < 0.3) for (const z of [0, 1]) fx('puff', -0.2 - k * 0.3, 0.04 + k * 0.1, side * (0.2 + z * 0.16), (0.3 - k) * 0.26);
    },
    shot(p, t, fire, power, fx) { // 숨을 들이켜듯 부풀었다가 뒤로 밀리며 쏜다
      p.A.rz += key(t, [[0, 0], [fire - 0.05, 9, 'out'], [fire + 0.05, 13, 'out'], [fire + 0.45, 0]]); squash(p.B, key(t, [[0, 1], [fire - 0.03, 0.88, 'out'], [fire + 0.05, 1.08, 'out'], [fire + 0.2, 0.95], [fire + 0.45, 1]])); p.B.rz += key(t, [[0, 0], [fire - 0.03, 5], [fire + 0.06, 14 * power, 'out'], [fire + 0.22, -5], [fire + 0.45, 0]]); p.B.x += key(t, [[fire, 0], [fire + 0.07, -0.17 * power, 'out'], [fire + 0.45, 0]]); p.A.x += key(t, [[fire, 0], [fire + 0.05, -0.2 * power, 'out'], [fire + 0.4, 0]]); p.A.y += key(t, [[fire, 0], [fire + 0.05, -0.12 * power, 'out'], [fire + 0.4, 0]]);
      p.E.sy = t < fire + 0.1 && t > 0.12 ? 0.2 : p.E.sy; p.T.y += key(t, [[fire, 0], [fire + 0.12, 0.14, 'out'], [fire + 0.3, 0, 'in']]); p.L.x += key(t, [[0, 0], [0.15, 0.12], [fire, 0.12], [fire + 0.3, 0]]); p.L.y += key(t, [[0, 0], [0.15, 0.3], [fire, 0.34], [fire + 0.3, 0]]);
      if (t > fire && t < fire + 0.4) { const k = span(t, fire, fire + 0.4); for (let i = 0; i < 7; i++) { const c = i * 0.9, e = EASE.out(k); fx('puff', 0.14 + e * (0.25 + hash(i) * 0.35), 1.24 + e * (0.2 + hash(i + 5) * 0.3) + Math.sin(c) * e * 0.2, 0.72 + Math.cos(c) * e * 0.25, 0.17 * power * (1 - k) * (0.6 + hash(i + 2) * 0.6)); } }
    },
    attack(p, t, s, fx) { UNITS.cannon.shot(p, t, 0.4, 1, fx); size(p.X, key(t, [[0, 1], [0.38, 1.12], [0.4, 0.001], [0.75, 0.001], [0.92, 1, 'back']])); lob(fx, s, t, 0.4, 0.94, 0.2, 1.24, 0.7, 2.7, 1.1, 0.17); },
    skill(p, t, s, fx) { // 포구에서 눈뭉치를 크게 굴려 쏜다
      if (t < 0.9) { const j = span(t, 0.2, 0.9); p.B.rx += Math.sin(t * 60) * 2.2 * j; p.A.z += Math.sin(t * 73) * 0.012 * j; }
      UNITS.cannon.shot(p, t, 0.9, 1.35, fx); const g = key(t, [[0, 1], [0.88, 2.1]]); size(p.X, t > 0.9 ? key(t, [[1.3, 0.001], [1.58, 1, 'back']]) : g); if (t < 0.9) { p.X.x += (g - 1) * 0.1; p.X.y += (g - 1) * 0.07; } lob(fx, s, t, 0.9, 1.55, 0.25, 1.32, 0.7, 2.7, 1.3, 0.34, 0.3);
    },
  });

  define('sniper', {
    name: '고드름 저격수', job: '먼 적 하나를 세게 쏜다', line: '숨죽여 노리는 사수', look: '몸보다 긴 고드름 총, 뒤로 늘어진 긴 모자', skillName: '꿰뚫기', r: 0.4, top: 1.28, period: 0.44, hop: 0.04, lean: 5, dust: 0.12, xParent: 'T',
    rig: { A: [0, 0.5, 0.3], L: [0, 0.48, -0.26], X: [-0.28, 1.03, 0], T: [-0.04, 0.84, 0] }, dur: { attack: 0.85, skill: 1.35 },
    build(k) {
      smallBody(k, 0.295).face({ c: [0.02, 0.7, 0], r: 0.335, mouth: 'flat', brow: [10, 25, 0.1] });
      k.add(k.ring(0.088, 0.018, 16).rotateY(PI / 2), 'gold', [0.325, 0.765, 0.152], [0, -25, 9]);
      k.on('B').scarf(0.47, 0.23, 0.072, -1, 0.23);
      k.on('T').add(k.dome(0.325, [1, 0.84, 1]), 'P', [-0.045, 0.84, 0], [0, 0, 20]).add(k.fluff(0.308, 0.058, 12), 'trim', [-0.04, 0.85, 0], [0, 0, 20]);
      k.on('X').add(k.sweep([[-0.06, 0.9, 0], [-0.32, 1.1, 0], [-0.68, 1.03, 0], [-0.86, 0.78, 0]], [0.25, 0.185, 0.115, 0.06], { steps: 14, round: 12 }), 'P').add(k.pom(0.1), 'trim', [-0.9, 0.7, 0]);
      if (k.near) for (const [x, y, r, a] of [[-0.42, 1.115, 0.166, 8], [-0.66, 1.04, 0.122, 32]]) k.add(k.ring(r, 0.022, 16).rotateY(PI / 2), 'trim', [x, y, 0], [0, 0, a]);
      // 고드름 총
      k.on('A').add(k.facet(k.lathe([[0, -0.02], [0.088, 0], [0.098, 0.12], [0.074, 0.42], [0.07, 0.46], [0.045, 0.85], [0.018, 1.15], [0, 1.24]], 8)), 'ice', [0.3, 0.57, 0.41], [0, 0, -90]);
      k.add(k.sweep([[-0.36, 0.45, 0.41], [-0.16, 0.54, 0.41], [0.12, 0.565, 0.41], [0.36, 0.57, 0.41]], [0.082, 0.052, 0.055, 0.07], { steps: 8, round: 8 }), 'wood').add(k.ball(0.1, [0.8, 1, 1], 8), 'snow', [0.33, 0.575, 0.41]).add(k.tube(0.088, 0.088, 0.13, 12), 'P', [0.02, 0.56, 0.41], [0, 0, 90]);
      k.add(k.tube(0.042, 0.05, 0.24, 10), 'gold', [0.06, 0.7, 0.41], [0, 0, -90]).add(k.ball(0.036, [0.4, 1, 1], 6), 'ice', [0.18, 0.7, 0.41]);
      k.mitt([-0.12, 0.45, 0.43], 1, [0, 0, 60], 0.95).on('L').mitt([0.42, 0.47, 0.3], -1, [0, 40, 40], 0.95);
    },
    always(p, time) { p.X.rz += Math.sin(time * 2.6) * 5; p.X.ry += Math.sin(time * 1.9) * 7; },
    move(p, time, s, fx) { // 총을 세워 메고 살금살금
      const w = time / 0.44, k = w - Math.floor(w), side = Math.floor(w) % 2 ? 1 : -1, up = Math.sin(k * PI); p.B.y = up * 0.04; p.B.rz = -9; p.B.rx = side * up * 5; p.H.rz = 7; p.H.ry = Math.sin(time * 2.4) * 14; p.A.rz = 66; p.A.x = -0.06; p.A.y = 0.04 + up * 0.03; p.A.z = 0.05; p.L.x = -0.2 - side * up * 0.06; p.L.y = -0.05; p.L.z = -0.62; squash(p.B, k < 0.15 ? 0.94 + k * 0.4 : 1); p.X.rz = up * 6;
    },
    fall(p) { p.L.rx = 0; p.L.z = -0.5; },
    attack(p, t, s, fx) { UNITS.sniper.fire(p, t, 0.36, fx, s, 1); },
    skill(p, t, s, fx) {
      if (t < 0.75) { const k = span(t, 0.05, 0.7); for (let i = 0; i < 6; i++) { const c = i / 6 * PI * 2 + t * 7, r = 0.42 * (1 - ((k * 2 + i / 6) % 1)); fx('star', 1.25, 0.56 + Math.sin(c) * r, 0.41 + Math.cos(c) * r, 0.05 * k, HEX.ice, [t * 200, 0, 0]); } p.B.rx += Math.sin(t * 55) * k; }
      UNITS.sniper.fire(p, t, 0.75, fx, s, 1.7); if (t > 0.75 && t < 1.2) { const k = span(t, 0.75, 1.2); for (let i = 0; i < 5; i++) fx('wave', 1.3 + i * 0.42, 0.56, 0.41, 0.09 + k * 0.17 * (1 - i * 0.1) * (k < 0.95 ? 1 : 0), HEX.paleIce, [0, 0, 90]); }
    },
    fire(p, t, f, fx, s, power) {
      squash(p.B, key(t, [[0, 1], [0.16, 0.89, 'out'], [f, 0.88], [f + 0.06, 1.05, 'out'], [f + 0.35, 1]])); p.A.x += key(t, [[0, 0], [0.16, -0.06], [f, -0.09], [f + 0.05, -0.36, 'out'], [f + 0.4, 0]]); p.L.x += key(t, [[0, 0], [0.16, -0.06], [f, -0.09], [f + 0.05, -0.3, 'out'], [f + 0.4, 0]]); p.A.y += key(t, [[0, 0], [0.16, 0.1], [f, 0.1], [f + 0.4, 0]]); p.L.y += key(t, [[0, 0], [0.16, 0.1], [f, 0.1], [f + 0.4, 0]]); p.A.z -= key(t, [[0, 0], [0.16, 0.08], [f, 0.08], [f + 0.3, 0]]);
      p.H.rx += key(t, [[0, 0], [0.16, 11], [f, 11], [f + 0.2, 0]]); p.B.rz += key(t, [[0, 0], [f, -5], [f + 0.06, 15 * power * 0.8, 'out'], [f + 0.4, 0]]); p.A.rz += key(t, [[f, 0], [f + 0.06, 13, 'out'], [f + 0.4, 0]]); p.X.rz += key(t, [[f, 0], [f + 0.1, -28, 'out'], [f + 0.4, 0]]); p.E.sy = t > 0.12 && t < f ? 0.5 : p.E.sy;
      if (t > f - 0.14 && t < f + 0.03) fx('star', 1.52, 0.64, 0.38, 0.12 * Math.sin(span(t, f - 0.14, f + 0.03) * PI), '#ffffff', [t * 500, 0, 0]);
      if (s.demo && t > f && t < f + 0.24) { const k = span(t, f, f + 0.24); fx('shard', 1.5 + k * 2.2, 0.6, 0.38, [0.42 * power, 0.42, 0.42], HEX.ice); } burst(fx, t, f, f + 0.3, 1.45, 0.6, 0.4, 6, 0.28, 0.07, HEX.paleIce);
    },
  });

  define('healer', {
    name: '눈붙이', job: '다친 아군에게 눈을 붙여 고친다', line: '눈을 붙여 주는 다정한 의무병', look: '등에 진 눈 양동이, 민트 십자 모자, 국자', skillName: '눈 뿌려 붙이기', r: 0.4, top: 1.32, period: 0.46, hop: 0.08, lean: 5,
    rig: { A: [0, 0.48, 0.28], L: [0, 0.46, -0.26], T: [-0.04, 0.9, 0] }, dur: { attack: 0.7, skill: 1.3 },
    build(k) {
      smallBody(k, 0.3).face({ c: [0.02, 0.7, 0], r: 0.335, mouth: 'smile', lash: 1 });
      k.on('B').add(k.lathe([[0.25, 0.42], [0.34, 0.285], [0.365, 0.285], [0.357, 0.33], [0.28, 0.5], [0.19, 0.57]], 20), 'P').add(k.flatRing(0.352, 0.024, 22), 'trim', [0, 0.3, 0]).add(k.box(0.05, 0.1, 0.1, 0.02), 'trim', [0.285, 0.475, 0], [0, 0, 30]);
      k.cross(0.075, 0.026, 0.03, 'mint', [0.31, 0.485, 0], [0, 0, -60]);
      // 둥글납작한 모자. 위에서 십자가 보인다.
      const r = [0, 0, 16];
      k.on('T').add(k.lathe([[0.27, 0], [0.285, 0.03], [0.315, 0.16], [0.29, 0.215], [0, 0.235]], 20), 'P', [-0.05, 0.89, 0], r).add(k.fluff(0.275, 0.05, 12), 'trim', [-0.045, 0.9, 0], r).add(k.tube(0.215, 0.225, 0.045, 22), 'trim', [-0.112, 1.115, 0], r).cross(0.32, 0.105, 0.055, 'mint', [-0.12, 1.15, 0], r);
      // 눈이 수북한 등 양동이
      k.on('B').add(k.lathe([[0, 0], [0.17, 0], [0.2, 0.03], [0.255, 0.4], [0.22, 0.4], [0.2, 0.3]], 18), 'woodLight', [-0.47, 0.24, 0]).add(k.lathe([[0.213, 0.13], [0.224, 0.14], [0.242, 0.27], [0.232, 0.28]], 18), 'P', [-0.47, 0.24, 0]).add(k.flatRing(0.243, 0.034, 20), 'gold', [-0.47, 0.64, 0]).add(k.ball(0.22, [1, 0.72, 1], 11), 'snow', [-0.47, 0.66, 0]).snowball(0.085, [-0.42, 0.81, -0.09]);
      k.on('A').add(k.tube(0.025, 0.028, 0.44, 8), 'wood', [0.3, 0.44, 0.42], [0, 0, -70]).add(k.lathe([[0, -0.085], [0.075, -0.07], [0.118, 0], [0.1, 0.005], [0.06, -0.04]], 14), 'metal', [0.54, 0.54, 0.42]).snowball(0.092, [0.54, 0.555, 0.42]).mitt([0.17, 0.39, 0.42], 1, [0, 0, 40]).on('L').mitt([0.17, 0.38, -0.39], -1, [0, 0, 20]);
    },
    attack(p, t, s, fx) { // 등의 눈을 퍼서 살포시 던진다
      p.A.x += key(t, [[0, 0], [0.16, -0.36, 'out'], [0.3, 0.22, 'back'], [0.45, 0.2], [0.7, 0]]); p.A.y += key(t, [[0, 0], [0.16, 0.26, 'out'], [0.3, 0.2], [0.7, 0]]); p.A.rz += key(t, [[0, 0], [0.16, 80, 'out'], [0.3, -14, 'back'], [0.45, -10], [0.7, 0]]); p.B.ry += key(t, [[0, 0], [0.16, -22], [0.3, 14], [0.7, 0]]); p.B.y += key(t, [[0.12, 0], [0.26, 0.08], [0.4, 0]]); p.L.y += key(t, [[0, 0], [0.3, 0.16], [0.7, 0]]); p.H.rz += key(t, [[0, 0], [0.3, 7], [0.7, 0]]); if (t > 0.26 && t < 0.6) p.E.sy = 0.16;
      lob(fx, s, t, 0.26, 0.55, 0.7, 0.95, 0.35, 1.2, 0.35, 0.11, 0.6, '#c9ffe9'); if (t > 0.26) for (let i = 0; i < 3; i++) { const k = span(t, 0.3 + i * 0.05, 0.62 + i * 0.03); fx('cross', 0.55 + i * 0.2, 0.95 + k * 0.4, 0.35 - i * 0.22, 0.075 * Math.sin(k * PI), HEX.mint, [0, 0, 0]); }
    },
    skill(p, t, s, fx) { // 한 바퀴 돌며 둘레에 흩뿌린다
      p.B.ry += key(t, [[0, 0], [0.25, -40, 'out'], [0.8, 360], [1.3, 360]]); p.B.y += Math.sin(span(t, 0.25, 0.8) * PI) * 0.16; squash(p.B, key(t, [[0, 1], [0.25, 0.86, 'out'], [0.45, 1.06], [0.82, 0.9], [1.05, 1]])); p.A.z += key(t, [[0.2, 0], [0.4, 0.14], [0.8, 0.14], [1, 0]]); p.A.y += key(t, [[0, 0], [0.3, 0.2], [0.8, 0.26], [1.1, 0]]); p.L.z -= key(t, [[0.2, 0], [0.4, 0.12], [0.8, 0.12], [1, 0]]); p.L.y += key(t, [[0, 0], [0.4, 0.2], [0.8, 0.2], [1.1, 0]]); if (t > 0.35 && t < 1.15) p.E.sy = 0.16;
      if (t > 0.4) { const k = span(t, 0.4, 1.25), e = EASE.out(k); fx('zone', 0, 0, 0, 1.9 * e, '#a8ffe0', [0.55 * (1 - k)]); for (let i = 0; i < 8; i++) { const c = i / 8 * PI * 2, h = (k + hash(i) * 0.3); fx('cross', Math.cos(c) * 1.45 * e, 0.2 + h * 0.7, Math.sin(c) * 1.45 * e, 0.12 * Math.sin(clamp(h, 0, 1) * PI), HEX.mint); fx('puff', Math.cos(c + 0.4) * 1.2 * e, 0.5 - k * 0.4 + Math.sin(k * PI) * 0.4, Math.sin(c + 0.4) * 1.2 * e, 0.09 * (1 - k)); } }
    },
  });

  define('sled', {
    name: '썰매꾼', job: '들이받고 뚫고 지나간다', line: '들이받고 지나가는 돌격대', look: '긴 썰매에 엎드린 몸, 사슴뿔 헬멧, 휘날리는 목도리', skillName: '박차기', r: 0.55, top: 1.18, long: 1.25,
    rig: { H: [0.08, 0.46, 0], A: [-0.02, 0.68, 0], L: [0.4, 0.3, 0], T: [0.2, 0.72, 0] }, dur: { attack: 0.6, skill: 1.2 },
    build(k) {
      k.on('B');
      for (const z of [-1, 1]) {
        k.add(k.sweep([[-0.74, 0.1, z * 0.33], [-0.62, 0.05, z * 0.33], [0, 0.05, z * 0.33], [0.5, 0.05, z * 0.33], [0.79, 0.15, z * 0.33], [0.83, 0.36, z * 0.33], [0.67, 0.42, z * 0.33], [0.61, 0.32, z * 0.33]], [0.042, 0.045, 0.045, 0.045, 0.045, 0.045, 0.043, 0.036], { steps: 26, round: 7, wide: 1.3 }), 'P');
        for (const x of [-0.42, 0.34]) k.add(k.box(0.07, 0.13, 0.07, 0.02), 'metalDark', [x, 0.12, z * 0.33]);
      }
      if (k.near) for (const z of [-0.27, 0, 0.27]) k.add(k.box(1.2, 0.07, 0.24, 0.03), 'woodLight', [-0.06, 0.205, z]); else k.add(k.box(1.2, 0.07, 0.78, 0.03), 'woodLight', [-0.06, 0.205, 0]);
      for (const x of [-0.55, 0.42]) k.add(k.box(0.09, 0.05, 0.84, 0.02), 'wood', [x, 0.245, 0]);
      k.add(k.tube(0.045, 0.045, 0.72, 10), 'P', [0.68, 0.42, 0], [90, 0, 0]).add(k.ball(0.075, [1, 1, 1], 9), 'gold', [0.72, 0.34, 0]);
      // 엎드린 몸
      k.add(k.ball(0.3, [1.32, 0.82, 1.02], 15), 'snow', [-0.22, 0.45, 0]).add(k.flatRing(0.2, 0.072, 18), 'P', [0.02, 0.52, 0], [0, 0, -50]);
      k.on('H').add(k.ball(0.32, [1, 0.94, 1], 16), 'snow', [0.26, 0.66, 0]).face({ c: [0.26, 0.66, 0], r: 0.32, mouth: 'open', brow: [16, 25, 0.1], up: 8 });
      const r = [0, 0, 20];
      k.on('T').add(k.dome(0.34, [1, 0.88, 1], 15), 'P', [0.2, 0.74, 0], r).add(k.flatRing(0.335, 0.03, 24), 'trim', [0.2, 0.745, 0], r).add(k.ring(0.318, 0.045, 14, PI * 0.8).scale(1, 0.9, 1.5).rotateZ(PI * 0.1), 'trim', [0.2, 0.745, 0], r);
      for (const z of [-1, 1]) { // 사슴뿔
        k.add(k.sweep([[0.12, 0.98, z * 0.17], [0.06, 1.12, z * 0.26], [-0.08, 1.24, z * 0.33], [-0.25, 1.3, z * 0.34]], [0.042, 0.038, 0.033, 0.022], { steps: 8, round: 7 }), 'wood');
        k.add(k.sweep([[0.03, 1.15, z * 0.28], [0.1, 1.25, z * 0.33], [0.12, 1.34, z * 0.35]], [0.03, 0.028, 0.02], { steps: 4, round: 6 }), 'wood');
      }
      k.on('L'); for (const z of [-1, 1]) k.mitt([0.5, 0.36, z * 0.32], z, [0, 0, 20]);
      // 넓은 목도리 자락 하나. 두 갈래로 하면 위에서 다리처럼 보인다.
      k.on('A').add(k.sweep([[0.0, 0.68, 0], [-0.2, 0.87, 0], [-0.44, 0.83, 0], [-0.74, 0.98, 0]], [0.028, 0.034, 0.034, 0.03], { steps: 10, round: 10, wide: 4.6 }), 'P');
      for (const [x, y, a] of [[-0.49, 0.838, -14], [-0.71, 0.965, -27]]) k.add(k.box(0.06, 0.088, 0.325, 0.03), 'trim', [x, y, 0], [0, 0, a]);
    },
    always(p, time, s) { const fast = s.clip === 'move' || s.moving || s.clip === 'skill'; p.A.rz += Math.sin(time * (fast ? 34 : 5)) * (fast ? 6 : 4) + (fast ? 0 : 22); p.A.ry += Math.sin(time * (fast ? 25 : 3)) * (fast ? 8 : 4); if (fast) p.A.sx = 1.18; p.H.rz += 7; },
    move(p, time, s, fx) {
      p.B.y = Math.abs(Math.sin(time * 17)) * 0.02; p.B.rx = Math.sin(time * 5) * 3; p.B.rz = 2 + Math.sin(time * 9) * 1.5; p.H.rz = Math.sin(time * 9 - 1) * 3; p.H.y = 0.01;
      for (let i = 0; i < 10; i++) { const k = (time * 2.6 + i / 10) % 1, z = i % 2 ? 1 : -1; fx('puff', -0.62 - k * 1.1, 0.07 + Math.sin(k * PI) * 0.2 * (0.6 + hash(i)), z * (0.32 + k * 0.22 * hash(i + 4)), 0.12 * (1 - k) * (0.6 + hash(i + 2) * 0.7)); }
    },
    attack(p, t, s, fx) {
      p.B.x += key(t, [[0, 0], [0.16, -0.22, 'out'], [0.24, 0.32, 'in'], [0.36, 0.2], [0.6, 0]]); p.B.rz += key(t, [[0, 0], [0.16, 11, 'out'], [0.24, -9, 'in'], [0.36, 4], [0.6, 0]]); p.B.sx *= key(t, [[0.16, 1], [0.25, 0.87, 'in'], [0.38, 1.05], [0.6, 1]]); p.H.x += key(t, [[0.2, 0], [0.27, 0.09, 'out'], [0.6, 0]]); p.H.rz += key(t, [[0, 0], [0.16, 10], [0.25, -14, 'in'], [0.6, 0]]); p.T.rz += key(t, [[0.24, 0], [0.3, -12], [0.6, 0]]); burst(fx, t, 0.23, 0.55, 1.15, 0.3, 0, 10, 0.55, 0.13);
    },
    skill(p, t, s, fx) { // 앞을 들었다가 튀어 나간다
      p.B.rz += key(t, [[0, 0], [0.3, 24, 'out'], [0.42, -6, 'in'], [0.6, 3], [1.2, 0]]); p.B.x += key(t, [[0, 0], [0.3, -0.25, 'out'], [0.5, 0.35, 'in'], [0.9, 0.3], [1.2, 0]]); p.B.sx *= key(t, [[0.3, 1], [0.45, 1.13], [0.9, 1.06], [1.2, 1]]); p.B.y += key(t, [[0, 0], [0.3, 0.05], [0.42, 0]]);
      if (t > 0.34 && t < 1.15) { const f = 1 - span(t, 0.8, 1.15); for (let i = 0; i < 18; i++) { const k = (t * 3.2 + i / 18) % 1, z = (i % 3 - 1); fx('puff', -0.4 - k * 1.9, 0.08 + Math.sin(k * PI) * 0.34 * hash(i), z * (0.3 + k * 0.4), 0.19 * (1 - k) * f * (0.6 + hash(i + 2) * 0.6)); } }
    },
    fall(p, t) { p.B.sy = key(t, [[0, 1], [0.1, 0.8], [0.5, 1]]); p.B.sx = p.B.sz = 1; p.H.sx = p.H.sy = p.H.sz = 1; p.B.rx = key(t, [[0.05, 0], [0.45, 105, 'in'], [0.6, 95]]); p.B.y = key(t, [[0, 0], [0.22, 0.34, 'out'], [0.45, 0.3, 'in']]); p.H.x = 0.1; p.H.rz = -10; p.H.y = 0; p.A.rx = p.L.rx = p.A.y = p.L.y = 0; },
  });

  define('scout', {
    name: '펭귄 스파이', job: '숨어들어 시한폭탄을 묻는다', line: '숨어들어 묻고, 배로 미끄러져 달아나는 첩보원', look: '펭귄, 비스듬한 중절모, 세운 외투 깃, 등에 진 째깍 눈덩이', skillName: '째깍 눈덩이 묻기', r: 0.35, top: 1.2, period: 0.24, xParent: 'B',
    rig: { H: [0, 0.52, 0], A: [0, 0.5, 0.23], L: [0, 0.5, -0.23], X: [-0.36, 0.44, 0], T: [-0.03, 0.84, 0] }, dur: { attack: 0.5, skill: 1.5, flare: 1.6 },
    build(k) {
      k.on('B').add(k.ball(0.27, [1, 1.06, 1.02], 18), 'penguin', [0, 0.32, 0]).add(k.ball(0.23, [0.78, 1.05, 0.95], 18), 'snow', [0.115, 0.3, 0]).add(k.cone(0.09, 0.17, 8), 'penguin', [-0.27, 0.17, 0], [0, 0, 118]);
      for (const z of [-1, 1]) { k.add(k.ball(0.09, [1.35, 0.5, 1], 8), 'carrot', [0.12, 0.045, z * 0.12]); if (k.near) for (const d of [-1, 0, 1]) k.add(k.ball(0.036, [1.3, 0.8, 0.9], 5), 'carrot', [0.225, 0.04, z * 0.12 + d * 0.048]); }
      k.on('H').add(k.ball(0.285, [1, 0.95, 1.03], 15), 'penguin', [0.01, 0.7, 0]);
      for (const z of [-1, 1]) k.add(k.ball(0.15, [0.62, 1.08, 0.98], 10), 'snow', [0.2, 0.69, z * 0.095]);
      k.face({ c: [0.02, 0.69, 0], r: 0.285, mouth: 'beak', eye: 0.94, up: 5 });
      k.add(k.lathe([[0, -0.03], [0.062, -0.02], [0.06, 0.03], [0.032, 0.1], [0, 0.125]], 11).scale(0.72, 1, 1.15), 'carrot', [0.3, 0.655, 0], [0, 0, -96]);
      // 외투: 어깨를 덮고 깃을 세웠다. 앞은 트여 얼굴과 배가 보인다.
      const coat = (pts, open, n = 20) => new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a, b)), k.near ? n : 11, (90 + open) * RAD, (360 - open * 2) * RAD);
      k.on('B').add(coat([[0.285, 0.33], [0.315, 0.335], [0.3, 0.44], [0.225, 0.53], [0.2, 0.52]], 20), 'P').add(coat([[0.2, 0.47], [0.265, 0.5], [0.372, 0.655], [0.352, 0.672], [0.325, 0.64], [0.23, 0.52]], 62), 'P');
      k.add(coat([[0.31, 0.325], [0.33, 0.34], [0.318, 0.37], [0.3, 0.36]], 20), 'trim').add(coat([[0.345, 0.64], [0.385, 0.652], [0.38, 0.69], [0.345, 0.685]], 62), 'trim');
      k.add(k.ball(0.042, [0.6, 1, 1], 7), 'gold', [0.265, 0.475, 0]);
      // 뒤통수에 얹은 작은 중절모. 흰 테와 넓은 흰 띠가 모자·머리·외투를 갈라 준다.
      const r = [-8, 0, 25], at = [-0.085, 0.885, 0];
      k.on('T').add(k.lathe([[0, -0.012], [0.22, -0.018], [0.285, 0.01], [0.285, 0.03], [0.2, 0.02]], 24).scale(1, 1, 1.06), 'P', at, r).add(k.flatRing(0.283, 0.021, 26).scale(1, 1, 1.06), 'trim', [at[0] - 0.008, at[1] + 0.018, 0], r);
      k.add(k.lathe([[0.2, 0], [0.198, 0.07], [0.182, 0.175], [0.15, 0.205], [0.105, 0.188], [0, 0.145]], 20).scale(1.04, 1, 0.94), 'P', at, r).add(k.lathe([[0.2, 0.012], [0.216, 0.02], [0.208, 0.092], [0.192, 0.1]], 20).scale(1.04, 1, 0.94), 'trim', at, r);
      // 등에 진 째깍 눈덩이
      k.on('X').snowball(0.175, [-0.36, 0.44, 0]).add(k.tube(0.115, 0.115, 0.05, 16), 'gold', [-0.485, 0.53, 0], [0, 0, 55]).add(k.tube(0.09, 0.09, 0.056, 16), 'trim', [-0.488, 0.532, 0], [0, 0, 55]);
      if (k.near) k.add(k.box(0.075, 0.02, 0.022, 0.008), 'ink', [-0.49, 0.572, 0], [0, 0, 55]).add(k.box(0.02, 0.02, 0.06, 0.008), 'ink', [-0.51, 0.553, 0.02], [0, 0, 55]);
      for (const z of [-1, 1]) k.add(k.ball(0.045, [1, 1, 1], 7), 'gold', [-0.41, 0.63, z * 0.075]);
      for (const [b, z] of [['A', 1], ['L', -1]]) k.on(b).add(k.ball(0.2, [0.62, 1, 0.24], 9), 'penguin', [-0.01, 0.37, z * 0.3], [z * -24, 0, 0]);
    },
    idle(p, time) { const c = (time * 0.37) % 1; p.H.ry += key(c, [[0, 0], [0.06, 42], [0.22, 42], [0.32, -42], [0.5, -42], [0.58, 0]]); const f = c > 0.7 && c < 0.85 ? Math.abs(Math.sin(c * 130)) : 0; p.A.rx -= f * 30; p.L.rx += f * 30; },
    move(p, time, s, fx) {
      const slide = s.slide ?? span((s.t || 0) % 3.2, 0.9, 1.1) * (1 - span((s.t || 0) % 3.2, 2.9, 3.1)), w = time / 0.24, k = w - Math.floor(w), side = Math.floor(w) % 2 ? 1 : -1, up = Math.sin(k * PI) * (1 - slide);
      p.B.rx = side * up * 13; p.B.y = up * 0.05 + slide * 0.2; p.B.rz = -4 - slide * 72; p.B.x = -slide * 0.42; p.H.rx = -side * up * 8; p.H.rz = slide * 62; p.H.x = slide * 0.02; p.X.y = -slide * 0.3; p.X.x = -slide * 0.04; p.A.rx = -(18 + up * 20) - slide * 38; p.L.rx = 18 + up * 20 + slide * 38;
      if (slide > 0.5) { p.B.ry = Math.sin(time * 6) * 5; for (let i = 0; i < 8; i++) { const q = (time * 2.8 + i / 8) % 1; fx('puff', -0.4 - q * 0.9, 0.05 + Math.sin(q * PI) * 0.12, (i % 2 ? 1 : -1) * (0.13 + q * 0.2), 0.09 * (1 - q)); } }
    },
    attack(p, t, s, fx) {
      p.H.rz += key(t, [[0, 0], [0.13, 26, 'out'], [0.19, -20, 'in'], [0.3, -12], [0.5, 0]]); p.B.rz += key(t, [[0, 0], [0.13, 12, 'out'], [0.19, -16, 'in'], [0.5, 0]]); p.A.rx += key(t, [[0, 0], [0.13, -60, 'out'], [0.2, -5], [0.5, 0]]); p.L.rx -= key(t, [[0, 0], [0.13, -60, 'out'], [0.2, -5], [0.5, 0]]); p.B.y += key(t, [[0.05, 0], [0.16, 0.1, 'out'], [0.26, 0, 'in']]);
      lob(fx, s, t, 0.18, 0.46, 0.45, 0.72, 0, 2, 0.1, 0.09); burst(fx, t, 0.18, 0.36, 0.42, 0.7, 0, 5, 0.18, 0.05);
    },
    always(p, time, s) { if (s.empty) size(p.X, 0.001); },
    sneak(p, time, s, fx) { // 까치발: 날개를 모아 들고, 한 발마다 멈칫하며 두리번거린다
      const w = time / 0.4, k = w - Math.floor(w), side = Math.floor(w) % 2 ? 1 : -1, up = Math.sin(span(k, 0, 0.7) * PI);
      p.B.y = up * 0.075; p.B.rx = side * up * 12; p.B.ry = side * up * 9; p.B.rz = -13 + up * 5; squash(p.B, k > 0.7 ? 0.9 + (k - 0.7) * 0.2 : 0.95 + up * 0.09); p.H.rz = 11; p.H.ry = Math.sin(time * 2.6) * 30; p.H.y = -0.02; p.T.y = -0.012;
      for (const [o, g] of [[p.A, 1], [p.L, -1]]) { o.x = 0.17 + side * g * up * 0.06; o.y = -0.02 + Math.max(0, side * g) * up * 0.07; o.z = g * -0.02; o.rz = 62; o.rx = g * 16; }
    },
    fall(p, t) { p.X.x = -span(t, 0.1, 0.4) * 0.12; p.X.z = span(t, 0.1, 0.4) * 0.34; p.X.y = -span(t, 0.1, 0.4) * 0.28; p.X.rz = span(t, 0.1, 0.4) * 75; },
    skill(p, t, s, fx) { // 등의 눈덩이를 머리 위로 넘겨 내려놓고, 두 날개로 다독여 묻는다
      const pat = t > 0.5 && t < 1.15 ? Math.abs(Math.sin((t - 0.5) * 14.5)) : 0, low = key(t, [[0, 0], [0.18, 0], [0.42, 1], [1.15, 1], [1.4, 0]]);
      squash(p.B, 1 - low * 0.1 - pat * 0.05); p.B.rz += key(t, [[0, 0], [0.16, 8, 'out'], [0.42, -25], [1.15, -25], [1.4, 0]]); p.B.x += key(t, [[1.15, 0], [1.3, -0.12, 'out'], [1.5, -0.05]]); p.B.y += Math.sin(span(t, 1.15, 1.35) * PI) * 0.1; p.H.rz += low * 14 - pat * 6; p.H.ry += t > 1.15 ? Math.sin((t - 1.15) * 18) * 32 : 0;
      for (const [o, g] of [[p.A, 1], [p.L, -1]]) { o.x += key(t, [[0, 0], [0.16, -0.12], [0.42, 0.27], [1.15, 0.27], [1.4, 0]]); o.y += key(t, [[0, 0], [0.16, 0.2, 'out'], [0.3, 0.3], [0.45, 0.02], [1.15, 0.02], [1.4, 0]]) + pat * 0.13; o.z -= g * low * 0.05; o.rz += low * 66; }
      p.X.x += key(t, [[0, 0], [0.12, -0.04], [0.42, 1.0], [1.5, 1.0]]); p.X.y += key(t, [[0, 0], [0.24, 0.82, 'out'], [0.45, 0.1, 'in'], [1.12, 0.1], [1.38, -0.19]]); p.X.rz += key(t, [[0.1, 0], [0.42, -70]]); size(p.X, s.empty ? 0.001 : key(t, [[0.4, 1], [1.1, 1.5]]));
      if (t > 0.45 && t < 1.25) for (let i = 0; i < 8; i++) { const q = ((t - 0.45) * 4.6 + i * 0.37) % 1, c = i * 0.785; fx('puff', 0.66 + Math.cos(c) * (0.24 + q * 0.16), 0.05 + Math.sin(q * PI) * 0.17, Math.sin(c) * (0.26 + q * 0.16), 0.1 * (1 - q)); }
    },
    flare(p, t, s, fx) { // 길잡이용: 엎드려 조명 폭죽을 쏘아 올린다
      p.B.rz += key(t, [[0, 0], [0.3, -34], [0.42, -34], [0.5, -20, 'out'], [0.8, 0]]); squash(p.B, key(t, [[0, 1], [0.3, 0.9], [0.44, 0.8], [0.6, 1.08], [0.8, 1]])); p.H.rz += key(t, [[0, 0], [0.3, 26], [0.6, 40], [1.3, 40], [1.6, 0]]); p.A.rx += key(t, [[0, 0], [0.3, -70], [0.5, -50], [0.8, -110], [1.3, -110], [1.6, 0]]); p.L.rx -= key(t, [[0, 0], [0.3, -70], [0.5, -50], [0.8, -110], [1.3, -110], [1.6, 0]]);
      if (t < 0.42) fx('star', -0.08, 0.35, 0.08, 0.07 + Math.sin(t * 60) * 0.02, HEX.gold, [t * 400, 0, 0]);
      const up = span(t, 0.42, 0.85); if (up > 0 && up < 1) { const y = 0.6 + EASE.out(up) * 1.5; fx('ball', -0.2, y, 0.05, [0.07, 0.17, 0.07], HEX.gold); for (let i = 1; i < 7; i++) fx('puff', -0.2 + Math.sin(i * 2) * 0.03, y - 0.12 - i * 0.13, 0.05, 0.085 * (1 - i / 7)); }
      if (t > 0.85) { const k = span(t, 0.85, 1.5), e = EASE.out(k); for (let i = 0; i < 12; i++) { const c = i / 12 * PI * 2; fx('star', -0.2 + Math.cos(c) * 0.75 * e, 2.1 + Math.sin(c) * 0.55 * e - k * k * 0.25, 0.05 + Math.sin(c * 3) * 0.4 * e, 0.12 * (1 - k * k), i % 3 ? HEX.gold : '#fff3c4', [0, 90, t * 200]); } }
    },
  });

  define('bomber', {
    name: '폭죽 눈덩이', job: '달려들어 터진다', line: '신나게 달려들어 펑 터지는 말썽쟁이', look: '둥근 한 덩이 몸, 불붙은 긴 심지, 등에 꽂은 폭죽 두 자루', skillName: '지금 터져', r: 0.38, top: 1.24, period: 0.2, hop: 0.1, lean: 12, dust: 0.16, xParent: 'T', feet: true,
    rig: { H: [0, 0.1, 0], A: [0.04, 0.1, 0.17], L: [0.04, 0.1, -0.17], X: [-0.4, 1.13, 0], T: [-0.05, 0.66, 0] }, dur: { attack: 0.95, skill: 0.7 },
    build(k) {
      const c = [0, 0.44, 0], R = 0.365;
      k.on('H').add(k.ball(R, [1, 0.96, 1.03], 18), 'snow', c).face({ c, r: R, sy: 0.96, eye: 1.2, mouth: 'open', brow: [20, 25, 0.12], up: 10 });
      // 폭죽 두 자루. 뒤로 V 자로 벌어진다.
      for (const z of [-1, 1]) {
        const at = (d) => [-0.25 - d * 0.42, 0.5 + d * 0.8, z * (0.16 + d * 0.43)], tilt = [z * 28, 0, 27];
        k.add(k.tube(0.078, 0.078, 0.32, 13), 'P', at(0.18), tilt).add(k.tube(0.084, 0.084, 0.055, 13), 'trim', at(0.14), tilt).add(k.tube(0.084, 0.084, 0.04, 13), 'trim', at(0.3), tilt).add(k.cone(0.118, 0.17, 13), 'gold', at(0.42), tilt);
      }
      // 병뚜껑 같은 모자와 구불구불한 심지
      const r = [0, 0, 24];
      k.on('T').add(k.dome(0.3, [1, 0.72, 1.03], 15), 'P', [-0.085, 0.65, 0], r).add(k.flatRing(0.296, 0.036, 24).scale(1, 1, 1.03), 'gold', [-0.085, 0.657, 0], r).add(k.tube(0.075, 0.09, 0.07, 14), 'gold', [-0.175, 0.856, 0], r);
      k.add(k.sweep([[-0.175, 0.86, 0], [-0.21, 1.0, 0], [-0.13, 1.11, 0], [-0.19, 1.22, 0], [-0.33, 1.21, 0], [-0.4, 1.13, 0]], [0.033, 0.03, 0.03, 0.028, 0.027, 0.025], { steps: 16, round: 7 }), 'woodLight');
      k.on('X').add(k.star(0.15, 0.07), 'carrot', [-0.4, 1.13, 0], [0, 0, 40]).add(k.star(0.09, 0.1), 'gold', [-0.39, 1.14, 0], [36, 0, 40]);
      for (const [b, z] of [['A', 1], ['L', -1]]) k.on(b).add(k.ball(0.115, [1.35, 0.78, 0.95], 9), 'Pdark', [0.07, 0.085, z * 0.17]);
    },
    always(p, time, s, fx) { // 심지 불꽃이 늘 튄다
      size(p.X, 0.9 + Math.sin(time * 31) * 0.16 + (hash(Math.floor(time * 14)) - 0.5) * 0.2); p.X.ry += Math.sin(time * 9) * 25; p.A.y = Math.max(0, p.A.y); p.L.y = Math.max(0, p.L.y); if (s.clip && !['idle', 'move'].includes(s.clip)) return;
      for (let i = 0; i < 3; i++) { const k = (time * 2.2 + i / 3) % 1, c = i * 2.1 + Math.floor(time * 2.2 + i / 3); fx('puff', -0.4 - k * 0.12 + Math.cos(c) * k * 0.16, 1.13 + p.H.y + p.B.y + k * 0.2 - k * k * 0.16, Math.sin(c) * k * 0.2, 0.035 * (1 - k), HEX.gold); }
    },
    idle(p, time) { p.A.y = p.L.y = 0; p.B.y = Math.abs(Math.sin(time * 5.2)) * 0.03; p.H.rx = Math.sin(time * 5.2) * 5; p.H.ry = Math.sin(time * 1.1) * 12; },
    move(p, time, s, fx) { // 발을 구르는 종종걸음. 몸은 앞으로 쏠리고 좌우로 데굴거린다
      const w = time / 0.17, side = Math.sin(w * PI), a = Math.abs(side);
      p.H.y = 0.03 + a * 0.075; p.H.rx = side * 15; p.H.rz = -15 + Math.sin(w * PI * 2) * 4; squash(p.H, 0.93 + a * 0.12); p.T.y = a * 0.03;
      for (const [o, g] of [[p.A, 1], [p.L, -1]]) { const q = w * PI + (g > 0 ? 0 : PI); o.x = Math.cos(q) * 0.15; o.y = Math.max(0, Math.sin(q)) * 0.13; o.rz = -Math.cos(q) * 28; }
      for (let i = 0; i < 5; i++) { const k = (time * 3 + i / 5) % 1; fx('puff', -0.25 - k * 0.6, 0.05 + Math.sin(k * PI) * 0.12, (i % 2 ? 1 : -1) * (0.14 + k * 0.12), 0.09 * (1 - k)); }
    },
    attack(p, t, s, fx, out) { UNITS.bomber.pop(p, t, 0.4, fx, out); },
    skill(p, t, s, fx, out) { UNITS.bomber.pop(p, t, 0.14, fx, out); },
    pop(p, t, f, fx, out) { // 부풀며 달아올랐다가 눈가루로 펑
      const k = span(t, 0, f); if (t >= f) { size(p.root, 0.001); blast(fx, span(t, f, f + 0.55), 1.2); return; }
      size(p.H, 1 + EASE.in(k) * 0.42 + Math.sin(k * 26) * 0.045 * k); squash(p.H, key(k, [[0, 1], [0.25, 0.8, 'out'], [0.6, 1.06], [1, 1]])); p.H.x += Math.sin(t * 95) * 0.022 * k; p.H.rx += Math.sin(t * 80) * 5 * k; p.E.sy = k > 0.35 ? 0.2 : 1; p.E.sz = 1.2; p.T.y += k * 0.05; p.H.y += k * 0.04; p.A.z += k * 0.07; p.L.z -= k * 0.07; size(p.X, 1 + k * 0.8);
      out.hot = k * k * (0.32 + 0.22 * Math.sin(t * 70)); for (let i = 0; i < 6; i++) { const c = i / 6 * PI * 2; fx('puff', Math.cos(c) * 0.45, 0.06 + k * 0.05, Math.sin(c) * 0.45, 0.07 * k); }
    },
    fall(p, t, s, fx) { size(p.X, t < 0.12 ? 1 : 0.001); p.A.rx = p.L.rx = 0; p.A.z = span(t, 0, 0.3) * 0.16; p.L.z = -p.A.z; p.H.x = key(t, [[0.08, 0], [0.5, -0.12]]); p.H.y = key(t, [[0, 0], [0.12, -0.03], [0.26, 0.16, 'out'], [0.5, 0.03, 'in']]); if (t > 0.1 && t < 0.8) for (let i = 0; i < 4; i++) { const k = span(t, 0.1 + i * 0.06, 0.6 + i * 0.06); fx('puff', -0.33 - k * 0.1, 0.85 + k * 0.45, Math.sin(k * 6 + i) * 0.05, 0.075 * Math.sin(k * PI), '#8b98b8'); } },
  });

  // 중간 몸: 배, 가슴, 머리 세 덩이. 머리 가운데는 (0.02, 0.945)
  const tallBody = (k, face) => { k.on('B').add(k.ball(0.38, [1, 0.8, 1]), 'snow', [0, 0.29, 0]).add(k.ball(0.295, [1, 0.9, 1]), 'snow', [0, 0.6, 0]).buttons([[0.3, 0.62], [0.285, 0.52]]); return k.on('H').add(k.ball(0.325, [1, 0.94, 1], 16), 'snow', [0.02, 0.945, 0]).face({ c: [0.02, 0.945, 0], r: 0.325, up: 4, ...face }); };
  // 던지는 팔 하나. 젖혔다가(b) 놓고(f) 돌아온다(end). 몸도 함께 비튼다.
  const toss = (p, t, b, f, end, side = 1, twist = 28) => {
    const o = side > 0 ? p.A : p.L; o.x += key(t, [[0, 0], [b, -0.32, 'out'], [f, 0.32, 'in'], [f + 0.12, 0.22], [end, 0]]); o.y += key(t, [[0, 0], [b, 0.4, 'out'], [f, 0.2, 'in'], [f + 0.12, -0.04], [end, 0]]); o.z -= side * key(t, [[b, 0], [f + 0.03, 0.18], [end, 0]]);
    p.B.ry += side * key(t, [[0, 0], [b, -twist, 'out'], [f, twist, 'in'], [f + 0.1, twist * 0.8], [end, 0]]); p.B.rz += key(t, [[0, 0], [b, 10, 'out'], [f, -15, 'in'], [f + 0.1, -11], [end, 0]]);
  };
  // 마디 자세 o(축 c)를 점 v 에 적용한 자리. 손에 쥔 것의 끝이 지금 어디 있는지 셈할 때 쓴다.
  const carry = (o, c, v, to = [0, 0, 0]) => { // to 를 주면 새 배열을 만들지 않고 거기에 적는다(v 와 같아도 된다)
    let x = (v[0] - c[0]) * o.sx, y = (v[1] - c[1]) * o.sy, z = (v[2] - c[2]) * o.sz, a = o.rx * RAD, u, C = Math.cos(a), S = Math.sin(a);
    u = y * C - z * S; z = y * S + z * C; y = u; a = o.rz * RAD; C = Math.cos(a); S = Math.sin(a); u = x * C - y * S; y = x * S + y * C; x = u; a = o.ry * RAD; C = Math.cos(a); S = Math.sin(a); u = x * C + z * S; z = -x * S + z * C; x = u;
    to[0] = x + c[0] + o.x; to[1] = y + c[1] + o.y; to[2] = z + c[2] + o.z; return to;
  };
  // 손 마디 q(부모 chain)의 점 v 가 target 에 오도록 손을 옮긴다. chain 은 [자세, 축] 을 안쪽부터 늘어놓은 것.
  const AXES = ['x', 'y', 'z'], hand = [0, 0, 0], atNow = [0, 0, 0], step = [0, 0, 0], through = (chain, q) => { for (let i = 0; i < chain.length; i++) carry(chain[i][0], chain[i][1], q, q); };
  const pin = (o, c, v, chain, target) => {
    carry(o, c, v, hand); for (let i = 0; i < 3; i++) atNow[i] = hand[i]; through(chain, atNow);
    for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) step[j] = hand[j]; step[i] += 1; through(chain, step); let up = 0, low = 0; for (let j = 0; j < 3; j++) { const w = step[j] - atNow[j]; up += w * (target[j] - atNow[j]); low += w * w; } o[AXES[i]] += up / low; }
  };
  // 두 점을 잇는 줄. sag 만큼 처진다.
  const cord = (fx, a, b, sag, hex, w = 0.022, n = 8) => {
    const at = (k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k) - Math.sin(k * PI) * sag, lerp(a[2], b[2], k)];
    for (let i = 0; i < n; i++) { const u = at(i / n), v = at((i + 1) / n), d = [v[0] - u[0], v[1] - u[1], v[2] - u[2]], flat = Math.hypot(d[0], d[2]), l = Math.hypot(flat, d[1]); fx('rope', (u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2, [Math.max(0.031, l * 1.08), w, w], hex, [0, Math.atan2(-d[2], d[0]) / RAD, Math.atan2(d[1], flat) / RAD]); }
  };

  define('blower', {
    name: '눈보라꾼', job: '찬바람으로 느리게 하고 치유를 막는다', line: '찬바람을 뿜어 발을 묶고 치유를 끊는 바람잡이', look: '등에 멘 둥근 통 둘, 두 손으로 든 큰 나팔, 솜털 귀마개', skillName: '눈보라', r: 0.5, top: 1.4, period: 0.5, hop: 0.05, lean: 5, dust: 0.26,
    rig: { H: [0, 0.72, 0], A: [0.12, 0.6, 0], L: [0, 0.58, -0.28], X: [0.9, 0.53, 0], T: [-0.03, 1.05, 0] }, dur: { attack: 1.5, skill: 1.9 }, loop: { attack: [0.2, 1.2], skill: [0.2, 1.5] },
    build(k) {
      tallBody(k, { mouth: 'flat', brow: [14, 24, 0.11] }).on('B').scarf(0.735, 0.215, 0.07, -1, 0.2);
      const r = [0, 0, 12]; // 귀마개
      k.on('T').add(k.dome(0.325, [1, 0.74, 1.02]), 'P', [-0.04, 1.045, 0], r).add(k.ring(0.345, 0.042, 22, PI).rotateY(PI / 2), 'metalDark', [-0.05, 1.0, 0], r); for (const z of [-1, 1]) k.add(k.fluff(0.085, 0.085, 7), 'trim', [-0.03, 0.965, z * 0.365], [90, 0, 0]);
      // 등에 멘 통 둘
      for (const z of [-1, 1]) {
        k.on('B').add(k.lathe([[0, -0.36], [0.12, -0.34], [0.2, -0.24], [0.21, -0.14], [0.21, 0.16], [0.19, 0.26], [0.11, 0.34], [0, 0.36]], 18), 'P', [-0.43, 0.68, z * 0.225], [0, 0, 8]).add(k.flatRing(0.208, 0.03, 20), 'trim', [-0.416, 0.58, z * 0.225], [0, 0, 8]).add(k.flatRing(0.208, 0.03, 20), 'trim', [-0.452, 0.8, z * 0.225], [0, 0, 8]).add(k.tube(0.06, 0.07, 0.09, 10), 'gold', [-0.485, 1.06, z * 0.225], [0, 0, 8]);
      }
      k.add(k.box(0.1, 0.12, 0.3, 0.04), 'metalDark', [-0.34, 0.66, 0]);
      // 앞으로 뻗은 나팔
      k.on('A').add(k.lathe([[0, 0], [0.065, 0], [0.07, 0.12], [0.085, 0.3], [0.14, 0.46], [0.25, 0.58], [0.29, 0.61], [0.275, 0.635], [0.22, 0.6], [0.12, 0.5], [0, 0.42]], 20), 'gold', [0.28, 0.53, 0], [0, 0, -90]).add(k.ring(0.278, 0.03, 22).rotateY(PI / 2), 'P', [0.9, 0.53, 0]);
      k.add(k.sweep([[-0.43, 0.56, 0.225], [-0.36, 0.38, 0.4], [0.02, 0.34, 0.45], [0.24, 0.46, 0.28], [0.32, 0.52, 0.04]], [0.05, 0.055, 0.055, 0.055, 0.05], { steps: 12, round: 8 }), 'metalDark'); // 호스: 한 끝은 나팔, 다른 끝은 통 속에 묻혀 있다
      k.on('X').add(k.ball(0.17, [0.35, 1, 1], 9), 'paleIce', [0.84, 0.53, 0]);
      k.on('A').mitt([0.45, 0.46, 0.13], 1, [0, 0, 20], 1.05).mitt([0.56, 0.5, -0.14], -1, [0, 0, 20], 1.05);
    },
    idle(p, time) { p.A.rz += Math.sin(time * 2.6) * 2 - 6; },
    blow(p, t, s, fx, end, wide, power, far = 4.2) { // 통을 부풀렸다가 앞 far 칸까지 뿜는다. wide 는 끝의 반 너비
      const on = span(t, 0.16, 0.24) * (1 - span(t, end, end + 0.12)), shake = Math.sin(t * 75) * on; squash(p.B, key(t, [[0, 1], [0.14, 0.88, 'out'], [0.22, 1.05], [0.35, 0.97], [end, 0.97], [end + 0.28, 1]])); p.B.rz += key(t, [[0, 0], [0.14, 13, 'out'], [0.22, -9, 'in'], [end, -9], [end + 0.28, 0]]) + shake * 0.8 * power; p.A.x += key(t, [[0, 0], [0.14, -0.1, 'out'], [0.22, 0.07, 'in'], [end, 0.07], [end + 0.28, 0]]); p.A.y += shake * 0.008; p.A.rz += key(t, [[0, 0], [0.14, 14], [0.22, 6], [end, 6], [end + 0.28, 0]]); p.B.ry += Math.sin(t * PI * 2) * (wide > 1.3 ? 15 : 8) * on; size(p.X, 1 + on * 0.2 + shake * 0.06); if (on > 0.3) p.E.sy = 0.45; p.H.rz -= on * 4;
      if (on <= 0) return; const reach = far - 0.4, big = far / 4.2; if (!s.band) fx('zone', 0.55, 0, 0, far + 0.1, '#e9f6ff', [(wide > 1.3 ? 0.55 : 0.42) * on * span(t, 0.2, 0.42), wide]); const n = Math.round((wide > 1.3 ? 34 : 24) * Math.min(big, 1.9)), born = 0.2;
      for (let i = 0; i < n; i++) { const k = (t * 2 + hash(i) * 0.999) % 1, age = k / 2; if (t - age < born || t - age > end) continue; const d = 0.95 + reach * k, w = (hash(i + 40) - 0.5) * 2, z = w * lerp(0.12, wide * 0.92, Math.sqrt(k)); fx('mist', d, 0.5 - k * 0.12 + (hash(i + 80) - 0.4) * 0.6 * k + Math.sin(k * 9 + i) * 0.04, z, (0.06 + 0.19 * k) * (1 - k * k * k) * (0.6 + hash(i + 9) * 0.65) * (0.9 + power * 0.15) * Math.min(big, 1.7), i % 3 ? HEX.snow : HEX.paleIce); }
      for (let i = 0; i < (wide > 1.3 ? Math.round(7 * Math.min(big, 1.7)) : 4); i++) { const k = (t * 1.6 + i * 0.37) % 1, age = k / 1.6; if (t - age < born || t - age > end) continue; const g = 0.25 + k * Math.min(wide, 2) * 0.75; fx('gust', 0.75 + (reach - 0.4) * k - g * 0.4, 0.42 + (i % 3) * 0.12, (hash(i + 5) - 0.5) * wide * k, [g * (1 - k * 0.3), 1.1 * (1 - k * k), g], i % 2 ? '#ffffff' : HEX.paleIce, [0, 66, 0]); }
    },
    attack(p, t, s, fx) { UNITS.blower.blow(p, t, s, fx, 1.2, 1.2, 1); },
    skill(p, t, s, fx) { if (s.band) UNITS.blower.blow(p, t, s, fx, 1.5, 4, 1.8, 10); else UNITS.blower.blow(p, t, s, fx, 1.5, 1.75, 1.8); }, // 그림표에서는 짧게
    fall(p, t) { p.A.rx = p.L.rx = 0; p.A.y = key(t, [[0, 0], [0.34, -0.2, 'in']]); },
  });

  define('trapper', {
    name: '덫꾼', job: '걸으며 숨은 구덩이를 남긴다', line: '걸으면서 지나온 길에 구덩이를 남기는 길막이', look: '챙 넓은 고깔 삿갓, 말뚝이 꽂힌 등 자루, 손에 든 모종삽', skillName: '눈구덩이', r: 0.4, top: 1.36, period: 0.4, hop: 0.08, lean: 9, dust: 0.16, walkSkill: true,
    rig: { H: [0, 0.48, 0], A: [0.02, 0.5, 0.28], L: [0, 0.48, -0.28], X: [0.3, 0.5, 0.42], T: [-0.05, 0.86, 0] }, dur: { attack: 0.62, skill: 1.1 },
    build(k) {
      smallBody(k, 0.315).face({ c: [0.02, 0.7, 0], r: 0.335, mouth: 'smile', brow: [-16, 24, 0.1], up: 5 }).on('B').scarf(0.47, 0.24, 0.074, -1, 0.25);
      // 뒤로 젖힌 고깔 삿갓. 짚색 테가 위에서 큰 동그라미로 보인다.
      const r = [0, 0, 24], c = [-0.085, 0.86, 0], up = (h) => [c[0] - Math.sin(24 * RAD) * h, c[1] + Math.cos(24 * RAD) * h, 0];
      k.on('T').add(k.lathe([[0, 0.02], [0.28, 0.0], [0.4, -0.035], [0.415, -0.02], [0.4, -0.005], [0.27, 0.1], [0.13, 0.25], [0.05, 0.325], [0, 0.335]], 26), 'P', c, r).add(k.flatRing(0.405, 0.032, 30), 'woodLight', [c[0] + 0.008, c[1] - 0.018, 0], r).add(k.flatRing(0.235, 0.024, 24), 'woodLight', up(0.137), r).add(k.ball(0.05, [1, 0.9, 1], 8), 'woodLight', up(0.335), r);
      // 등 자루와 거기 꽂은 말뚝
      const at = [-0.44, 0.17, 0];
      k.on('B').add(k.lathe([[0, 0], [0.15, 0], [0.215, 0.07], [0.225, 0.2], [0.19, 0.33], [0.215, 0.4], [0.195, 0.405], [0.16, 0.34], [0, 0.32]], 18), 'sack', at).add(k.flatRing(0.192, 0.034, 18), 'P', [at[0], at[1] + 0.31, 0]);
      for (const [x, z, a, b, h] of [[-0.08, 0, 0, 17, 0.66], [0, 0.07, 13, 9, 0.56], [0, -0.07, -13, 9, 0.56]]) { const g = k.lathe([[0, 0], [0.042, 0], [0.045, h - 0.13], [0, h]], 8).translate(0, 0.18, 0); k.add(g, 'wood', [at[0] + x, at[1], z], [a, 0, b]); k.add(k.tube(0.05, 0.05, 0.07, 9).translate(0, 0.18 + h - 0.2, 0), 'trim', [at[0] + x, at[1], z], [a, 0, b]); }
      // 모종삽
      k.on('A').add(k.tube(0.026, 0.03, 0.3, 8), 'wood', [0.27, 0.45, 0.42], [0, 0, -74]).add(k.lathe([[0, 0], [0.085, 0.02], [0.1, 0.14], [0.05, 0.25], [0, 0.28]], 12).scale(1, 1, 0.45).rotateY(PI / 2), 'metal', [0.4, 0.49, 0.42], [0, 0, -74]).mitt([0.17, 0.41, 0.42], 1, [0, 0, 30]);
      k.on('X').snowball(0.1, [0.52, 0.56, 0.42]).on('L').mitt([0.16, 0.38, -0.4], -1, [0, 0, 20]);
    },
    attack(p, t, s, fx) { // 모종삽에 얹은 눈을 휙 던진다
      toss(p, t, 0.09, 0.14, 0.62, 1, 24); p.A.rz += key(t, [[0, 0], [0.09, 66, 'out'], [0.14, -18, 'in'], [0.3, -20], [0.62, 0]]); size(p.X, key(t, [[0.139, 1], [0.14, 0.001], [0.45, 0.001], [0.62, 1, 'back']])); lob(fx, s, t, 0.14, 0.42, 0.75, 0.75, 0.2, 2, 0.12, 0.1);
    },
    skill(p, t, s, fx) { // 걸음을 멈추지 않고 뒤를 푹 퍼내 던진다
      p.B.ry += key(t, [[0, 0], [0.2, -78, 'out'], [0.72, -78], [1.1, 0]]); p.H.ry += key(t, [[0, 0], [0.2, 34], [0.72, 34], [1.1, 0]]); p.A.x += key(t, [[0, 0], [0.2, 0.14], [0.8, 0.1], [1.1, 0]]); p.B.rz -= key(t, [[0, 0], [0.24, 10], [0.7, 8], [1, 0]]);
      const d = t < 0.7 && t > 0.15 ? Math.sin((t - 0.15) / 0.55 * PI * 4) : 0; p.A.rz += d * 34 - key(t, [[0, 0], [0.2, 22], [0.7, 22], [1.1, 0]]); p.A.y -= key(t, [[0, 0], [0.2, 0.1], [0.7, 0.1], [1.1, 0]]) - d * 0.07; size(p.X, Math.max(0.001, 0.6 + d * 0.5));
      for (let i = 0; i < 10; i++) { const a = 0.24 + (i % 2) * 0.28 + i * 0.012, k = span(t, a, a + 0.42); if (k > 0 && k < 1) fx('puff', -0.2 - k * (0.5 + hash(i) * 0.7), 0.18 + Math.sin(k * PI) * (0.3 + hash(i + 4) * 0.35), 0.32 + (hash(i + 8) - 0.5) * 0.9 * k, 0.11 * (1 - k) + 0.02); }
    },
    fall(p) { p.A.rx = p.L.rx = 0; },
  });

  define('captain', {
    name: '눈굴리기 대장', job: '혼자 한 부대 몫. 주먹으로 쓸어 낸다', line: '혼자서 부대 하나 몫을 하는 거인', look: '가장 큰 세 덩이 몸, 금 왕관, 어깨를 덮은 망토, 커다란 눈 주먹', skillName: '눈덩이 굴리기', r: 0.8, top: 2.2, period: 0.62, hop: 0.05, lean: 4, dust: 0.5, xParent: null,
    rig: { H: [0, 1.28, 0], A: [0.05, 1.02, 0.5], L: [0.05, 1.02, -0.5], X: [0.95, 0.1, 0], T: [-0.03, 1.86, 0] }, dur: { attack: 1.0, skill: 2.1 },
    build(k) {
      k.on('B').add(k.ball(0.68, [1, 0.8, 1.05], 18), 'snow', [0, 0.52, 0]).add(k.ball(0.52, [1, 0.86, 1.06], 16), 'snow', [0, 1.04, 0]); if (k.near) for (const [x, y] of [[0.52, 1.02], [0.655, 0.66], [0.675, 0.48]]) k.add(k.ball(0.052, [0.5, 1, 1], 8), 'button', [x, y, 0]);
      k.on('H').add(k.ball(0.43, [1, 0.94, 1], 18), 'snow', [0.03, 1.6, 0]).face({ c: [0.03, 1.6, 0], r: 0.43, eye: 1.15, mouth: 'none', brow: [16, 24, 0.16], up: 3 });
      for (const z of [-1, 1]) k.add(k.sweep([[0, 0, 0], [0.02, -0.05, z * 0.1], [0, -0.05, z * 0.2], [-0.03, 0.03, z * 0.27]], [0.03, 0.055, 0.042, 0.012], { steps: 8, round: 7 }), 'wood', [0.46, 1.47, 0]); // 콧수염
      // 솜털 깃을 두른 망토
      const cape = (pts, open, n = 24) => new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a, b)), k.near ? n : 12, (90 + open) * RAD, (360 - open * 2) * RAD).scale(1, 1, 1.06);
      k.on('B').add(cape([[0.72, 0.42], [0.76, 0.43], [0.66, 0.86], [0.56, 1.14], [0.36, 1.34], [0.33, 1.32], [0.5, 1.1]], 62), 'P', [-0.05, 0, 0]).add(cape([[0.7, 0.4], [0.78, 0.4], [0.785, 0.48], [0.73, 0.5]], 62), 'trim', [-0.05, 0, 0]).add(k.fluff(0.36, 0.105, 14), 'trim', [0, 1.31, 0]).add(k.ball(0.075, [0.7, 1, 1], 9), 'gold', [0.46, 1.25, 0]);
      const r = [0, 0, 12], n = 7;
      k.on('T').add(k.dome(0.27, [1, 0.8, 1], 14), 'P', [-0.05, 1.96, 0], r).add(k.lathe([[0.3, 0], [0.31, 0.01], [0.325, 0.13], [0.3, 0.13]], 24), 'gold', [-0.03, 1.87, 0], r).add(k.fluff(0.3, 0.05, 12), 'trim', [-0.03, 1.875, 0], r);
      for (let i = 0; i < n; i++) { const a = i / n * PI * 2; k.add(k.cone(0.085, 0.2, 4), 'gold', [-0.05 + Math.cos(a) * 0.315, 2.06 - Math.cos(a) * -0.066, Math.sin(a) * 0.315], [0, 0, 12]); }
      for (const [b, z] of [['A', 1], ['L', -1]]) k.on(b).add(k.ball(0.27, [1.06, 0.95, 0.98], 14), 'snow', [0.4, 0.72, z * 0.76]).add(k.ball(0.12, [1.1, 1.2, 0.9], 9), 'snow', [0.42, 0.93, z * 0.6]).add(k.tube(0.21, 0.25, 0.2, 18), 'P', [0.2, 0.88, z * 0.73], [z * 12, 0, 48]).add(k.flatRing(0.215, 0.055, 18), 'trim', [0.275, 0.825, z * 0.74], [z * 12, 0, 48]);
      k.on('X').add(k.ball(1, [1, 0.97, 1], 16), 'snow', [0.95, 1.05, 0]); for (let i = 0; i < 5; i++) { const a = i * 1.26; k.add(k.ball(0.2, [1, 1, 1], 7), 'paleIce', [0.95 + Math.cos(a) * 0.88, 1.05 + Math.sin(a) * 0.86, (i % 3 - 1) * 0.42]); }
    },
    always(p, time, s) { if (s.clip !== 'skill') size(p.X, 0.001); },
    move(p, time, s, fx) {
      const w = time / 0.62, k = w - Math.floor(w), side = Math.floor(w) % 2 ? 1 : -1, up = Math.sin(k * PI); p.B.rx = side * up * 7; p.B.y = up * 0.06; p.B.rz = -4; p.B.ry = side * up * 5; squash(p.B, k < 0.15 ? 0.94 + k * 0.4 : 1); p.H.rx = -side * up * 5; p.T.rx = side * up * 4; p.A.x = side * up * 0.22; p.L.x = -side * up * 0.22; p.A.y = p.L.y = up * 0.04;
      if (k < 0.3) for (let i = 0; i < 6; i++) fx('puff', (i - 2.5) * 0.2, 0.05 + k * 0.16, side * (0.55 + k * 0.7), (0.3 - k) * 0.5);
    },
    attack(p, t, s, fx) { // 두 주먹을 치켜들었다가 앞을 크게 쓸어 낸다
      const swing = key(t, [[0, 0], [0.32, -46, 'out'], [0.4, -20, 'in'], [0.54, 74, 'out'], [0.7, 66], [1, 0]]); p.B.ry += swing; p.B.rz += key(t, [[0, 0], [0.32, 10, 'out'], [0.42, -13, 'in'], [0.62, -10], [1, 0]]); squash(p.B, key(t, [[0, 1], [0.32, 1.05, 'out'], [0.42, 0.9, 'in'], [0.7, 0.96], [1, 1]])); p.H.ry -= swing * 0.45;
      for (const [o, g] of [[p.A, 1], [p.L, -1]]) { o.y += key(t, [[0, 0], [0.32, 0.75, 'out'], [0.42, -0.1, 'in'], [0.6, -0.1], [1, 0]]); o.x += key(t, [[0, 0], [0.32, -0.05], [0.42, 0.42, 'in'], [0.6, 0.4], [1, 0]]); o.z -= g * key(t, [[0, 0], [0.32, 0.22], [0.42, 0.34], [0.6, 0.34], [1, 0]]); }
      if (t > 0.36 && t < 0.86) { const k = span(t, 0.36, 0.86); for (let i = 0; i < 18; i++) { const a = -(i / 17 - 0.5) * 2.9, q = clamp(k * 1.6 - i / 17 * 0.45, 0, 1), d = 1.15 + q * 0.75; if (q > 0 && q < 1) fx('puff', Math.cos(a) * d, 0.12 + Math.sin(q * PI) * 0.32 * (0.6 + hash(i)), Math.sin(a) * d, 0.2 * (1 - q) * (0.7 + hash(i + 3) * 0.6)); } }
    },
    skill(p, t, s, fx) { // 1초 동안 굴려 키운 눈덩이를 힘껏 민다. 놓은 뒤의 눈덩이는 게임이 crowd.roller 로 그린다
      const grow = key(t, [[0, 0.12], [0.95, 0.5]]), go = span(t, 1, 1.7), rub = t < 0.95 ? Math.sin(t * 24) : 0; p.B.rz += key(t, [[0, 0], [0.2, -15], [0.82, -9], [0.94, 12, 'out'], [1.02, -25, 'in'], [1.3, -20], [2.1, 0]]); p.H.rz += key(t, [[0, 0], [0.2, 9], [1.3, 14], [2.1, 0]]); p.B.x += key(t, [[0, 0], [0.9, -0.1], [1.03, 0.2, 'in'], [2, 0]]);
      for (const [o, g] of [[p.A, 1], [p.L, -1]]) { o.x += key(t, [[0, 0], [0.2, 0.34], [0.82, 0.16], [0.94, -0.12], [1.02, 0.55, 'in'], [1.35, 0.48], [2, 0]]) + g * rub * 0.07; o.y += key(t, [[0, 0], [0.2, -0.05], [0.95, 0.24], [1.3, 0.2], [2, 0]]) + g * rub * 0.09; o.z -= g * key(t, [[0, 0], [0.2, 0.42], [0.95, 0.3], [1.35, 0.3], [2, 0]]); }
      const gone = t > 1 && !s.demo; p.X.x += key(t, [[0, 0.15], [0.95, 0.3]]) + go * 2.6; p.X.y -= 0.02; size(p.X, gone || go >= 1 ? 0.001 : grow * (1 + go * 0.35) * (1 - EASE.in(span(t, 1.55, 1.7)))); const spin = t < 1 ? t * -200 : -200 - go * 400, a = spin * RAD, R = p.X.sy * 0.95; p.X.rz = spin; p.X.y += R - R * Math.cos(a); p.X.x += R * Math.sin(a); // 바닥이 아니라 제 가운데를 돌게 한다
      if (t < 1) for (let i = 0; i < 7; i++) { const k = (t * 2.4 + i / 7) % 1; fx('puff', 1.15 + (hash(i) - 0.5) * 0.7, 0.06 + Math.sin(k * PI) * 0.16, (i % 2 ? 1 : -1) * (0.2 + k * 0.5), 0.12 * (1 - k)); }
      if (s.demo && go > 0 && go < 1) for (let i = 0; i < 9; i++) { const k = (t * 3 + i / 9) % 1; fx('puff', 1.1 + go * 2.6 - k * 0.7, 0.05 + Math.sin(k * PI) * 0.22, (hash(i) - 0.5) * 1.1, 0.15 * (1 - k)); }
    },
    fall(p, t) { p.A.rx = p.L.rx = 0; p.A.y = p.L.y = key(t, [[0, 0], [0.34, -0.44, 'in']]); },
  });

  define('fisher', {
    name: '얼음낚시꾼', job: '낚싯줄로 적을 끌어온다', line: '숨은 적을 낚아채 끌어내는 강태공', look: '몸보다 긴 낚싯대, 뒤챙이 긴 비옷 모자, 등에 멘 파란 물고기', skillName: '긴 낚싯줄', r: 0.45, top: 1.42, period: 0.44, hop: 0.07, lean: 6, dust: 0.18,
    rig: { H: [0, 0.72, 0], A: [0.08, 0.62, 0.34], L: [0, 0.58, -0.28], X: [1.13, 1.62, 0.78], T: [-0.03, 1.04, 0] }, dur: { attack: 1.3, skill: 2.1 },
    build(k) {
      tallBody(k, { mouth: 'smile', brow: [-8, 24, 0.12] }).on('B').scarf(0.735, 0.215, 0.07, 1, 0.2);
      // 앞은 짧고 뒤는 긴 비옷 모자
      const r = [0, 0, 23], brim = k.lathe([[0.27, 0.03], [0.36, -0.01], [0.43, -0.075], [0.44, -0.06], [0.37, 0.03], [0.26, 0.09]], 26), q = brim.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i); if (x < 0) { q.setX(i, x * 1.42); q.setY(i, q.getY(i) + x * 0.2); } else { q.setX(i, x * 0.8); q.setY(i, q.getY(i) + x * 0.16); } } brim.computeVertexNormals();
      k.on('T').add(brim, 'P', [-0.05, 1.075, 0], r).add(k.lathe([[0.29, 0.04], [0.275, 0.16], [0.21, 0.27], [0.1, 0.315], [0, 0.32]], 20), 'P', [-0.05, 1.075, 0], r).add(k.flatRing(0.292, 0.026, 24), 'trim', [-0.078, 1.14, 0], r);
      // 낚싯대, 얼레, 손
      k.on('A').add(k.sweep([[-0.26, 0.38, 0.36], [0.2, 0.7, 0.46], [0.66, 1.16, 0.6], [0.96, 1.5, 0.71], [1.13, 1.62, 0.78]], [0.042, 0.036, 0.03, 0.024, 0.018], { steps: 16, round: 7 }), 'wood').add(k.tube(0.1, 0.1, 0.07, 14), 'gold', [0.2, 0.6, 0.55], [90, 0, 0]).add(k.tube(0.05, 0.05, 0.11, 10), 'metalDark', [0.2, 0.6, 0.55], [90, 0, 0]);
      for (const [x, y, z] of [[0.4, 0.89, 0.52], [0.82, 1.335, 0.655]]) k.add(k.box(0.08, 0.085, 0.085, 0.03), 'P', [x, y, z], [0, 0, 45]);
      k.mitt([0.1, 0.62, 0.42], 1, [0, 0, 40], 1.05).on('L').mitt([0.26, 0.5, -0.36], -1, [0, 0, 30], 1.05);
      // 줄 끝: 찌와 갈고리
      k.on('X').add(k.tube(0.009, 0.009, 0.42, 5), 'trim', [1.13, 1.41, 0.78]).add(k.ball(0.075, [1, 1, 1], 9), 'P', [1.13, 1.17, 0.78]).add(k.dome(0.079, [1, 1, 1], 9), 'trim', [1.13, 1.17, 0.78]).add(k.ring(0.07, 0.02, 12, PI * 1.35).rotateZ(PI * 0.85), 'metal', [1.13, 0.99, 0.78]);
      // 등에 멘 물고기
      k.on('B').add(k.ball(0.17, [0.72, 1.75, 0.92], 12), 'fish', [-0.42, 0.6, 0], [18, 0, 8]).add(k.ball(0.12, [0.6, 1.7, 0.9], 9), 'trim', [-0.35, 0.58, 0], [18, 0, 8]).add(k.plate([[0, 0], [0.2, 0.17], [0.09, 0.2], [0, 0.14], [-0.09, 0.2], [-0.2, 0.17]], 0.07), 'fish', [-0.46, 0.86, 0.09], [18, 0, 8]).add(k.ball(0.028, [1, 1, 1], 6), 'ink', [-0.475, 0.4, -0.16]);
      if (k.near) k.add(k.ring(0.305, 0.02, 24), 'wood', [-0.01, 0.58, 0], [40, 0, 0]);
    },
    always(p, time, s) { p.X.rz += Math.sin(time * 2.3) * 9; p.X.rx += Math.sin(time * 1.7) * 8; },
    cast(p, t, s, fx, f, far, back, end) { // 갈고리를 머리 위로 돌리다 던지고, 걸리면 젖혀 끌어온다. f 던지는 때, far 거리
      const u = UNITS.fisher, spin = span(t, 0.04, f - 0.06), fly = far / 12, hit = f + fly, got = hit + back; p.A.rz += key(t, [[0, 0], [0.1, 38, 'out'], [f - 0.07, 46], [f, -36, 'in'], [hit, -30], [hit + 0.12, 34, 'out'], [got, 30], [end, 0]]); p.B.rz += key(t, [[0, 0], [f - 0.07, 10, 'out'], [f, -17, 'in'], [hit, -13], [hit + 0.12, 16, 'out'], [got, 13], [end, 0]]); p.B.ry += key(t, [[0, 0], [f - 0.07, -16], [f, 12, 'in'], [end, 0]]); p.B.x += key(t, [[hit, 0], [hit + 0.12, -0.12, 'out'], [got, -0.1], [end, 0]]); p.L.x += key(t, [[0, 0], [hit, 0.1], [got, 0.02], [end, 0]]); p.L.y += key(t, [[0, 0], [hit, 0.1], [got, 0.2], [end, 0]]); squash(p.B, key(t, [[0, 1], [f, 0.93], [hit + 0.12, 0.9], [end, 1]])); if (t > hit && t < got) p.E.sy = 0.4;
      const tip = carry(p.B, ZERO3, carry(p.A, u.rig.A, u.rig.X)), away = t > 0.05 && t < got + 0.05; if (!away) return; size(p.X, 0.001); let q;
      if (t < f) { const a = t * 17, R = 0.3 + spin * 0.3; q = [tip[0] + Math.cos(a) * R, tip[1] + 0.12, tip[2] + Math.sin(a) * R]; }
      else { const k = t < hit ? span(t, f, hit) : 1 - EASE.io(span(t, hit + 0.05, got)); q = [lerp(tip[0], u.r + far, k), lerp(tip[1], 0.45, Math.min(1, k * 1.2)), lerp(tip[2], 0, k)]; if (t > hit && t < hit + 0.2) burst(fx, t, hit, hit + 0.2, q[0], q[1], q[2], 6, 0.35, 0.09); }
      const reel = t >= hit; cord(fx, tip, q, t < f ? 0 : reel ? 0.02 : 0.12 * span(t, f, hit), '#fffaf1', 0.03, t < f ? 2 : 8); const a = t * 700; fx('ball', q[0], q[1], q[2], 0.085, TEAMS[s.team || 0].color); fx('shard', q[0] + 0.12, q[1] - 0.06, q[2], [0.1, 0.32, 0.32], HEX.metal, [0, 0, t < f ? a : -60]); fx('shard', q[0] + 0.02, q[1] - 0.12, q[2], [0.08, 0.3, 0.3], HEX.metal, [0, 0, 150]);
    },
    attack(p, t, s, fx) { UNITS.fisher.cast(p, t, s, fx, 0.4, s.reach ?? 2.6, 0.33, 1.3); },
    skill(p, t, s, fx) { UNITS.fisher.cast(p, t, s, fx, 1, s.reach ?? 3.4, 0.5, 2.1); },
    fall(p) { p.X.rz = p.X.rx = 0; p.A.rx = 0; p.A.rz = -30; },
  });

  define('drummer', {
    name: '북치기', job: '아군의 공격을 빠르게 한다', line: '둘레 아군의 손을 재촉하는 응원단장', look: '배 앞의 커다란 북, 깃털 꽂은 높은 모자, 북채 두 개', skillName: '돌격 북', r: 0.5, top: 1.72, period: 0.44, hop: 0.07, lean: 3, dust: 0.22,
    rig: { H: [0, 0.72, 0], A: [0.12, 0.72, 0.36], L: [0.12, 0.72, -0.36], X: [-0.1, 1.5, 0], T: [-0.03, 1.08, 0] }, dur: { attack: 0.8, skill: 2, raise: 9, song: 999, dropped: 0.7, loom: 9, slam: 0.7 }, loop: { skill: [0.5333, 1.6] }, xParent: 'T',
    build(k) {
      tallBody(k, { mouth: 'open', brow: [-12, 25, 0.1] }).on('B').scarf(0.735, 0.215, 0.07, 1, 0.12);
      const r = [0, 0, 10], c = [-0.045, 1.09, 0], up = (h) => [c[0] - Math.sin(10 * RAD) * h, c[1] + Math.cos(10 * RAD) * h, 0]; // 높은 모자
      k.on('T').add(k.lathe([[0.3, 0], [0.31, 0.02], [0.275, 0.2], [0.3, 0.42], [0.27, 0.44], [0, 0.43]], 20), 'P', c, r).add(k.flatRing(0.306, 0.04, 24), 'trim', up(0.02), r).add(k.flatRing(0.292, 0.026, 24), 'gold', up(0.4), r).add(k.ball(0.09, [0.4, 1.1, 1], 9), 'gold', [0.215, 1.29, 0], r).add(k.tube(0.2, 0.2, 0.035, 18).scale(0.7, 1, 1.05), 'gold', [0.2, 1.165, 0], [0, 0, 6]);
      k.on('X').add(k.sweep([[0.08, 1.42, 0], [0.09, 1.62, 0], [0.0, 1.82, 0], [-0.17, 1.9, 0], [-0.3, 1.82, 0]], [0.035, 0.075, 0.095, 0.08, 0.02], { steps: 12, round: 9 }), 'trim');
      // 북: 윗면이 앞으로 조금 기울어 얼굴과 북이 함께 보인다
      const d = [0.5, 0.47, 0], q = [0, 0, -14], on = (h, x = 0, z = 0) => { const a = -14 * RAD; return [d[0] + Math.cos(a) * x - Math.sin(a) * h, d[1] + Math.sin(a) * x + Math.cos(a) * h, z]; };
      k.on('B').add(k.tube(0.36, 0.36, 0.34, 28), 'P', d, q).add(k.tube(0.335, 0.335, 0.03, 26), 'trim', on(0.185), q); for (const h of [-0.17, 0.17]) k.add(k.flatRing(0.362, 0.036, 28), 'gold', on(h), q); k.add(k.star(0.13, 0.03).rotateZ(PI / 2), 'P', on(0.205), q);
      const n = k.near ? 12 : 6; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, up1 = i % 2 ? 1 : -1; k.add(k.box(0.022, 0.32, 0.03, 0.01).rotateX(up1 * 26 * RAD).translate(0.365, 0, 0).rotateY(a), 'trim', d, q); }
      for (const [b, z] of [['A', 1], ['L', -1]]) k.on(b).add(k.tube(0.024, 0.028, 0.42, 7), 'woodLight', [0.36, 0.94, z * 0.34], [z * -24, 0, -48]).add(k.ball(0.07, [1, 1, 1], 8), 'trim', [0.52, 1.08, z * 0.265]).mitt([0.22, 0.8, z * 0.42], z, [0, 0, 40], 1.05);
    },
    hitDrum(o, k) { o.rz -= k * 42; o.y -= k * 0.13; o.x += k * 0.05; },
    idle(p, time, s) { const u = UNITS.drummer, w = time * 1.6 % 1, hitAt = (a) => Math.max(0, 1 - Math.abs(w - a) * 9); u.hitDrum(p.A, hitAt(0.2)); u.hitDrum(p.L, hitAt(0.6)); },
    always(p, time) { p.X.rz += Math.sin(time * 3.1) * 7; },
    move(p, time, s, fx) {
      const u = UNITS.drummer, w = time / 0.44, k = w - Math.floor(w), side = Math.floor(w) % 2 ? 1 : -1, up = Math.sin(k * PI); p.B.y = up * 0.07; p.B.rx = side * up * 5; p.B.rz = -2; p.H.rx = -side * up * 4; p.H.rz = up * 4; squash(p.B, k < 0.15 ? 0.93 + k * 0.45 : 1); u.hitDrum(side > 0 ? p.A : p.L, Math.max(0, 1 - k * 4)); (side > 0 ? p.L : p.A).y += up * 0.12; if (k < 0.3) for (const z of [-1, 1]) fx('puff', -0.2 - k * 0.3, 0.05 + k * 0.1, z * (0.2 + k * 0.4), (0.3 - k) * 0.24);
    },
    attack(p, t, s, fx) { // 두 채를 한꺼번에 내리친다. 둘레 1.6칸으로 울린다
      const u = UNITS.drummer, k = key(t, [[0, 0], [0.18, -1, 'out'], [0.267, 1, 'in'], [0.36, 0.7], [0.8, 0]]); for (const o of [p.A, p.L]) { u.hitDrum(o, k); if (k < 0) o.y -= k * 0.18; } p.B.y += key(t, [[0, 0], [0.18, 0.16, 'out'], [0.267, 0, 'in']]); squash(p.B, key(t, [[0, 1], [0.18, 1.06, 'out'], [0.267, 0.86, 'in'], [0.45, 1.03], [0.8, 1]])); p.H.rz += key(t, [[0, 0], [0.18, 12, 'out'], [0.267, -10, 'in'], [0.8, 0]]); p.X.rz += key(t, [[0.2, 0], [0.32, -24], [0.8, 0]]);
      const q = span(t, 0.267, 0.78), e = EASE.out(q); if (q > 0 && q < 1) fx('zone', 0, 0, 0, 0.5 + 1.75 * e, '#ffe58a', [0.72 * (1 - q)]);
    },
    skill(p, t, s, fx) { // 빠르게 두드리며 발을 구른다. 옅은 금빛 면이 둘레 4칸까지 퍼진다
      const u = UNITS.drummer, on = t < 1.6 ? 1 : 1 - span(t, 1.6, 1.8), b = t * 7.5; u.hitDrum(p.A, Math.max(0, Math.sin(b * PI)) * on * 1.2 - 0.25 * on); u.hitDrum(p.L, Math.max(0, -Math.sin(b * PI)) * on * 1.2 - 0.25 * on); p.B.y += Math.abs(Math.sin(b * PI / 2)) * 0.09 * on; p.B.rx += Math.sin(b * PI / 2) * 6 * on; p.H.rz += 7 * on; squash(p.B, 1 - Math.abs(Math.cos(b * PI / 2)) * 0.06 * on);
      for (let i = 0; i < (s.hold ? 4 : 3); i++) { const q = span(t, i * 0.5333, i * 0.5333 + 0.93), e = EASE.out(q); if (q > 0 && q < 1) fx('zone', 0, 0, 0, 0.5 + 3.7 * e, '#ffe58a', [0.6 * (1 - q) * Math.min(1, q * 8)]); }
    },
    raise(p, t) { // 0.8초 예고: 몸을 낮췄다가 커다란 북채를 머리 위로 번쩍
      const k = key(t, [[0, 0], [0.12, -0.25], [0.34, 1, 'back'], [0.8, 1]]), g = 1 + 1.1 * Math.max(0, k), sh = Math.sin(t * 60) * span(t, 0.35, 0.8); for (const [o, z] of [[p.A, 1], [p.L, -1]]) { size(o, g); o.y += k * 0.62; o.x -= k * 0.16; o.rz += k * 62; o.rx += z * k * 10 + sh * 3; } p.B.y += Math.max(0, k) * 0.1; squash(p.B, 1 + k * 0.1); p.B.rz += 8 * k; p.H.rz += 10 * k; p.E.sz = 1.2;
    },
    song(p, t) { // t 는 박자 수. 네 박 가운데 첫 박은 두 채로 크게
      const n = Math.floor(t), k = t - n, big = n % 4 === 0, hit = 1 - Math.min(1, k * 1.7), u = UNITS.drummer; for (const [o, z] of [[p.A, 1], [p.L, -1]]) { const on = big || (n % 2 ? z > 0 : z < 0); size(o, 1.4); u.hitDrum(o, on ? hit * 1.1 - 0.2 : -0.5); o.y += on ? 0.24 * Math.min(1, k * 1.5) : 0.34; } p.B.y += Math.sin(k * PI) * (big ? 0.16 : 0.08); p.B.rx += (n % 2 ? 6 : -6) * Math.sin(k * PI); squash(p.B, 1 - hit * (big ? 0.14 : 0.07)); p.H.rz += 6 - hit * 12; p.X.rz -= hit * 16;
    },
    loom(p, t) { // 기 꺾는 북의 예고: 두 채를 모아 어깨 뒤로 천천히 끌어당긴다. 돌격 가락은 번쩍, 이것은 묵직하게
      const k = EASE.out(span(t, 0, 0.8)), sh = Math.sin(t * 40) * span(t, 0.5, 0.8) * 1.5; for (const o of [p.A, p.L]) { size(o, 1 + 1.1 * k); o.x -= 0.42 * k; o.y += 0.42 * k; o.rz += 105 * k + sh; } p.L.z += 0.2 * k; p.A.z -= 0.2 * k; p.B.rz += 15 * k; p.B.x -= 0.08 * k; squash(p.B, 1 - 0.13 * k); p.H.rz += 6 * k; p.E.sy = 0.5;
    },
    slam(p, t) { const k = key(t, [[0, 0], [0.07, 1, 'in'], [0.35, 0.9], [0.7, 0]]), g = key(t, [[0, 2.1], [0.35, 1.9], [0.7, 1]]); for (const o of [p.A, p.L]) { size(o, g); UNITS.drummer.hitDrum(o, k * 1.25); } p.B.rz -= 14 * k; squash(p.B, 1 - 0.24 * k); p.H.rz -= 10 * k; p.X.rz -= 26 * k; p.E.sy = 0.3; },
    dropped(p, t) { p.A.sx = p.A.sy = p.A.sz = p.L.sx = p.L.sy = p.L.sz = 0.001; const k = key(t, [[0, 0], [0.12, 1, 'out'], [0.5, 1], [0.7, 0]]); squash(p.B, 1 - k * 0.14); p.H.rz -= 14 * k; p.B.rz += 8 * k; p.T.rz -= 14 * k; p.E.sy = 0.25; },
    fall(p, t) { p.A.rx = p.L.rx = 0; p.A.y = p.L.y = key(t, [[0, 0], [0.34, -0.66, 'in']]); },
  });

  // ───────── 네발짐승 ─────────
  // 늑대 크기로 만들고, 개는 줄이고 옮겨 쓴다. 축은 가슴(D)과 엉덩이(S) 사이에서 허리가 접힌다.
  const BEAST = { D: [0.05, 0.5, 0], S: [0.02, 0.56, 0], N: [0.38, 0.64, 0], J: [0.7, 0.78, 0], W: [-0.48, 0.62, 0], FR: [0.3, 0.46, 0.15], FR2: [0.31, 0.25, 0.15], FL: [0.3, 0.46, -0.15], FL2: [0.31, 0.25, -0.15], KR: [-0.34, 0.5, 0.15], KR2: [-0.41, 0.27, 0.15], KL: [-0.34, 0.5, -0.15], KL2: [-0.41, 0.27, -0.15] };
  const beastRig = (o, s) => Object.fromEntries(Object.entries(BEAST).map(([b, v]) => [b, seat(v, o, s)]));
  function beastBody(k, { fur, dark, light, wolf }) {
    k.on('D').add(k.ball(0.265, [1.15, 1.02, 0.9], 13), fur, [0.24, 0.55, 0]).add(k.ball(0.225, [1.25, 0.9, 0.86], 11), fur, [0.0, 0.55, 0]).add(k.ball(0.19, [0.85, 1.1, 0.9], 10), light, [0.41, 0.52, 0]);
    k.on('S').add(k.ball(0.235, [1.2, 1, 0.92], 12), fur, [-0.29, 0.56, 0]);
    // 머리는 식구답게 크고 둥글게
    k.on('N').add(k.sweep([[0.26, 0.58, 0], [0.42, 0.74, 0], [0.54, 0.88, 0]], [0.21, 0.19, 0.17], { steps: 6, round: 11 }), fur).add(k.ball(0.245, [1, 0.92, 1.06], 14), fur, [0.62, 0.95, 0]).add(k.ball(0.125, [1.45, 0.72, 0.95], 11), light, [0.85, 0.88, 0]).add(k.ball(0.048, [0.85, 0.8, 1.15], 8), 'ink', [1.02, 0.925, 0]);
    for (const z of [-1, 1]) {
      k.add(k.ball(0.115, [0.8, 0.95, 0.7], 8), light, [0.7, 0.85, z * 0.175]).add(eyed(k.ball(0.044, [0.5, 1.3, 1], 8), 0.0572, 0.044), 'ink', [0.835, 1.005, z * 0.115], [0, z * -28, 0]);
      if (wolf) { k.add(k.cone(0.095, 0.27, 7).scale(0.6, 1, 1), fur, [0.53, 1.25, z * 0.15], [z * 12, 0, 12]).add(k.cone(0.055, 0.17, 6).scale(0.5, 1, 1), light, [0.565, 1.235, z * 0.15], [z * 12, 0, 12]).add(k.box(0.03, 0.03, 0.12, 0.013), 'ink', [0.825, 1.09, z * 0.115], [z * 24, z * -24, 0]); }
      else k.add(k.ball(0.12, [0.55, 1.3, 0.42], 9), dark, [0.55, 0.99, z * 0.26], [z * -20, 0, 10]).add(k.ball(0.028, [0.5, 0.8, 1.2], 6), light, [0.815, 1.1, z * 0.1]);
    }
    k.on('J').add(k.ball(0.09, [1.45, 0.42, 0.85], 9), light, [0.82, 0.805, 0]).add(k.ball(0.07, [1.3, 0.3, 0.7], 7), 'mouth', [0.85, 0.83, 0]); if (!wolf) k.add(k.box(0.13, 0.025, 0.075, 0.012), 'tongue', [0.93, 0.815, 0], [0, 0, -14]);
    if (wolf) { k.on('N'); for (const z of [-1, 1]) k.add(k.cone(0.021, 0.075, 5), 'trim', [0.95, 0.805, z * 0.065], [180, 0, 0]); k.on('D').add(k.ball(0.2, [1.4, 0.5, 0.8], 9), dark, [0.12, 0.72, 0]).on('N').add(k.ball(0.13, [1.1, 0.5, 0.75], 8), dark, [0.55, 1.13, 0]); }
    k.on('W'); if (wolf) k.add(k.sweep([[-0.44, 0.6, 0], [-0.66, 0.64, 0], [-0.88, 0.57, 0], [-1.08, 0.44, 0]], [0.07, 0.125, 0.135, 0.04], { steps: 10, round: 10 }), fur).add(k.ball(0.095, [1.3, 0.8, 0.9], 8), dark, [-1.03, 0.475, 0], [0, 0, 32]);
    else k.add(k.sweep([[-0.45, 0.62, 0], [-0.64, 0.78, 0], [-0.62, 0.99, 0], [-0.43, 1.04, 0], [-0.35, 0.92, 0]], [0.07, 0.115, 0.125, 0.11, 0.04], { steps: 12, round: 10 }), fur).add(k.ball(0.085, [1, 1, 0.9], 8), light, [-0.37, 0.94, 0]);
    for (const [q, z] of [['R', 0.15], ['L', -0.15]]) {
      k.on('F' + q).add(k.tube(0.092, 0.068, 0.26, 9), fur, [0.305, 0.36, z]).add(k.ball(0.07, [1, 1, 1], 7), fur, [0.31, 0.25, z]).on('F' + q + '2').add(k.tube(0.066, 0.058, 0.22, 9), wolf ? dark : fur, [0.31, 0.15, z]).add(k.ball(0.078, [1.35, 0.68, 1.05], 8), light, [0.335, 0.05, z]);
      k.on('K' + q).add(k.ball(0.15, [1, 1.2, 0.72], 9), fur, [-0.355, 0.44, z]).add(k.tube(0.085, 0.066, 0.17, 9), fur, [-0.4, 0.31, z], [0, 0, -12]).add(k.ball(0.068, [1, 1, 1], 7), fur, [-0.41, 0.27, z]).on('K' + q + '2').add(k.tube(0.066, 0.058, 0.22, 9), wolf ? dark : fur, [-0.405, 0.15, z]).add(k.ball(0.078, [1.35, 0.68, 1.05], 8), light, [-0.38, 0.05, z]);
    }
  }
  // 전력 질주. w 는 걸음 주기(0~1), s 는 몸 크기. 0 에서 몸이 길게 뻗고 0.5 에서 네 발이 배 밑에 모인다.
  function gallop(p, w, s, power = 1) {
    const c = (f) => Math.cos((w - f) * PI * 2), n = (f) => Math.sin((w - f) * PI * 2);
    p.D.y += (0.075 + 0.055 * c(0) + 0.025 * Math.cos(w * PI * 4)) * s * power; p.D.rz += 7 * n(0.06) * power; p.S.rz += (9 - 15 * c(0)) * power; p.S.x += -0.03 * c(0) * s; p.N.rz += -9 * n(0.1) * power - 8; p.N.x += 0.02 * c(0) * s; p.W.rz += -21 + 16 * n(0.2); p.J.rz -= 9 + 5 * c(0);
    // [다리, 앞으로 가장 뻗는 때, 앞뒤로 젖는 폭, 가운데]. 앞으로 당겨 올 때만 아래 마디를 접는다.
    for (const [q, f, a, m] of [['FR', 0.02, 50, 10], ['FL', 0.12, 50, 10], ['KR', 0.46, 46, -6], ['KL', 0.56, 46, -6]]) { const fold = Math.max(0, -n(f + 0.06)); p[q].rz += (m + a * c(f)) * power; p[q + '2'].rz -= (q[0] === 'F' ? 92 : 78) * Math.pow(fold, 1.2) * power - (q[0] === 'K' ? 12 : 0); }
  }
  // 짐승의 나머지 동작: 서 있기, 맞음, 멈칫, 쓰러짐. 달리기와 공격은 유닛마다 따로 정한다.
  function beastRest(p, time, t, s, clip, k, moving) {
    if (clip === 'die') { const a = EASE.in(span(t, 0.04, 0.3)); p.D.y -= a * 0.33 * k; p.D.rz = p.S.rz = 0; for (const q of ['FR', 'FL']) { p[q].rz = a * 78; p[q + '2'].rz = a * 6; } for (const q of ['KR', 'KL']) { p[q].rz = a * -76; p[q + '2'].rz = a * -8; } p.N.rz = -a * 40; p.W.rz = a * 16; p.N.ry = a * 18; return; }
    if (!moving) { p.D.sy *= 1 + Math.sin(time * 5.2) * 0.015; p.N.rz += Math.sin(time * 1.9) * 4; p.N.ry += Math.sin(time * 0.9) * 13; p.W.ry += Math.sin(time * 9) * 20; }
    if (clip === 'hit') { const a = key(t, [[0, 0], [0.04, 1, 'out'], [0.12, 1], [0.3, 0]]); p.D.x -= a * 0.1; p.D.rz += a * 9; p.N.rz += a * 20; p.J.rz -= a * 16; p.W.rz -= a * 20; for (const q of ['FR', 'FL']) p[q].rz += a * 22; }
    if (clip === 'stun') { p.N.rx += Math.sin(t * 13) * 14; p.N.rz -= 13; p.D.rx += Math.sin(t * 13 + 1) * 4; p.W.rz += 22; p.J.rz -= 10; }
  }
  // 발이 땅 밑으로 내려가면 무릎을 접어 땅에 붙인다
  function plant(p, g, k, clip) {
    if (clip === 'die') return;
    for (const q of ['FR', 'FL', 'KR', 'KL']) { const low = q + '2', hind = q[0] === 'K', foot = [g[low][0] + 0.03 * k, g[low][1] - 0.24 * k, g[low][2]]; for (let i = 0; i < 14; i++) { let v = carry(p[q], g[q], carry(p[low], g[low], foot)); if (hind) v = carry(p.S, g.S, v); if (carry(p.D, g.D, v)[1] > (hind ? 0.045 : 0.01)) break; p[low].rz -= 8; p[q].rz += hind ? 3 : 4; } }
  }
  const trail = (fx, time, x, w, n = 7, r = 0.12) => { for (let i = 0; i < n; i++) { const k = (time * 2.7 + i / n) % 1; fx('puff', x - k * 0.9, 0.06 + Math.sin(k * PI) * 0.2 * (0.5 + hash(i)), (i % 2 ? 1 : -1) * w * (0.6 + k * 0.7), r * (1 - k) * (0.6 + hash(i + 2) * 0.7)); } };

  const DOG = { o: [0.52, 0, 0], s: 0.72 }, MUSH = { o: [-0.56, 0.19, 0], s: 0.8 };
  // 썰매 앞과 개의 가슴줄을 잇는 끈 둘. 두 끝이 서로 다른 마디라 모형에 붙이지 않고 매 순간의 자리를 이어 그린다. [마디, 자리]
  const TIES = [-1, 1].map((z) => [['B', [-0.1, 0.31, z * 0.24]], ['D', [0.69, 0.42, z * 0.18]]]);
  define('dogRider', {
    ties: TIES,
    name: '썰매개 기수', job: '달리면서 눈덩이를 던진다', line: '달리면서 눈덩이를 던지는 재빠른 사수', look: '누런 개가 끄는 작은 썰매, 그 위에 선 눈사람, 높은 삼각 깃발', skillName: '한 바퀴', r: 0.5, top: 1.35, long: 1.9, cx: -0.56, runAttack: true,
    rig: { ...beastRig(DOG.o, DOG.s), B: [-0.56, 0.05, 0], ...Object.fromEntries(Object.entries({ H: [0, 0.46, 0], A: [0, 0.48, 0.26], L: [0, 0.46, -0.26], T: [-0.04, 0.84, 0] }).map(([b, v]) => [b, seat(v, MUSH.o, MUSH.s)])), X: [-1.0, 1.5, 0] }, xParent: 'B', dur: { jump: 9,  attack: 0.62, skill: 1.8 },
    build(k) {
      k.at(DOG.o, DOG.s); beastBody(k, { fur: 'dog', dark: 'wood', light: 'dogLight', wolf: false });
      k.on('D').add(k.flatRing(0.262, 0.05, 20).rotateZ(PI / 2 - 0.2), 'P', [0.2, 0.55, 0]).add(k.box(0.36, 0.05, 0.3, 0.024), 'P', [0.03, 0.765, 0]).on('N').add(k.flatRing(0.195, 0.062, 18), 'P', [0.45, 0.76, 0], [0, 0, -38]);
      // 썰매: 앞이 말린 날, 판, 부대 색 옆판
      k.at().on('B'); for (const z of [-1, 1]) {
        k.add(k.sweep([[-1.02, 0.08, z * 0.25], [-0.9, 0.045, z * 0.25], [-0.5, 0.045, z * 0.25], [-0.22, 0.06, z * 0.25], [-0.07, 0.17, z * 0.25], [-0.08, 0.33, z * 0.25], [-0.17, 0.36, z * 0.25]], [0.034, 0.038, 0.038, 0.038, 0.036, 0.034, 0.028], { steps: 18, round: 7, wide: 1.3 }), 'wood');
        k.add(k.box(0.66, 0.2, 0.05, 0.024), 'P', [-0.6, 0.27, z * 0.29], [z * 14, 0, 0]);
      }
      k.add(k.box(0.8, 0.06, 0.52, 0.026), 'woodLight', [-0.58, 0.16, 0]).add(k.box(0.05, 0.16, 0.5, 0.024), 'woodLight', [-0.2, 0.25, 0], [0, 0, -18]);
      // 깃대와 깃발
      k.add(k.tube(0.022, 0.026, 1.55, 7), 'wood', [-1.0, 0.9, 0]).add(k.ball(0.045, [1, 1, 1], 7), 'gold', [-1.0, 1.7, 0]).on('X').add(k.plate([[0, 0.17], [0, -0.17], [0.55, -0.02]], 0.045).rotateY(PI / 2), 'P', [-1.0, 1.48, 0]);
      // 선 채로 탄 눈사람: 비행 모자와 물안경
      k.at(MUSH.o, MUSH.s); smallBody(k, 0.295).face({ c: [0.02, 0.7, 0], r: 0.335, mouth: 'open', brow: [14, 25, 0.1] }).on('B').scarf(0.47, 0.23, 0.072, 1, 0.24);
      const r = [0, 0, 16]; k.on('T').add(k.dome(0.345, [1, 0.9, 1.02]), 'P', [-0.03, 0.82, 0], r).add(k.flatRing(0.34, 0.034, 24), 'trim', [-0.03, 0.825, 0], r); for (const z of [-1, 1]) k.add(k.ring(0.085, 0.03, 14).rotateY(PI / 2), 'gold', [0.255, 0.99, z * 0.1], [0, z * -20, 32]).add(k.ball(0.075, [0.4, 1, 1], 8), 'ice', [0.25, 0.985, z * 0.1], [0, z * -20, 32]).add(k.box(0.16, 0.24, 0.07, 0.034), 'P', [-0.03, 0.68, z * 0.335], [z * 6, 0, 6]);
      k.on('A').mitt([0.2, 0.46, 0.41], 1, [0, 0, 30], 1.05).snowball(0.12, [0.28, 0.58, 0.42]).on('L').mitt([0.26, 0.4, -0.34], -1, [0, 30, 20], 1.05);
    },
    move(p, time, s, fx) { const w = time / 0.31; p.B.rz = Math.sin(w * PI * 2) * 1.6 + 1; p.B.rx = Math.sin(time * 4) * 3; p.B.y = Math.abs(Math.sin(w * PI)) * 0.02; p.H.rz = -Math.sin(w * PI * 2 - 1) * 4; p.H.y = Math.sin(w * PI * 2 - 1) * 0.012; p.A.y = Math.sin(w * PI * 2) * 0.02; trail(fx, time, -0.85, 0.26, 6, 0.1); trail(fx, time + 0.13, 0.25, 0.12, 3, 0.07); },
    idle(p, time) { p.H.ry += Math.sin(time * 0.9) * 14; },
    always(p, time, s) { const fast = s.clip === 'move' || s.moving || s.clip === 'skill'; p.X.ry += 180 + Math.sin(time * (fast ? 19 : 4)) * (fast ? 13 : 16); p.X.rz += Math.sin(time * (fast ? 23 : 3)) * 5; },
    beast(p, time, t, s, clip, fx) {
      const running = (clip === 'move' || s.moving || clip === 'skill') && clip !== 'die' && clip !== 'stun'; if (running) gallop(p, (time / (clip === 'skill' && t < 1.6 ? 0.24 : 0.31)) % 1, DOG.s); beastRest(p, time, t, s, clip, DOG.s, running); if (clip === 'stun') p.X.rz -= 8; plant(p, UNITS.dogRider.rig, DOG.s, clip);
      const at = ([b, v]) => carry(p.root, ZERO3, carry(p[b], UNITS.dogRider.rig[b], v)), k = p.root.sx; for (const [a, b] of TIES) cord(fx, at(a), at(b), 0.03 * k, '#2b3864', 0.034 * k, 4);
    },
    jump(p, t, s, fx) { // 뛰어넘기: 앞을 들고 솟았다가 앞으로 숙이며 내려앉는다. 뜨는 높이는 게임이 정한다
      p.root.rz += key(t, [[0, 6], [0.1, 24, 'out'], [0.28, 0], [0.45, -18], [0.5, -10]]); p.H.rz += key(t, [[0, 0], [0.12, -14], [0.4, 12], [0.5, 0]]); p.A.y += key(t, [[0, 0], [0.15, 0.3, 'out'], [0.4, 0.3], [0.5, 0]]); p.A.rx -= 20;
    },
    attack(p, t, s, fx) { // 달리는 채로 휙. 쏘는 동안 개는 멈추지 않는다
      toss(p, t, 0.04, 0.09, 0.62, 1, 30); lob(fx, s, t, 0.08, 0.42, -0.1, 1.0, 0.15, 2.9, 0.15, 0.115); p.B.rx += key(t, [[0, 0], [0.1, 5], [0.5, 0]]);
    },
    skill(p, t, s, fx) { // 채찍질하듯 재촉해 급히 돈다: 썰매가 바깥으로 밀리며 눈을 뿌린다
      const a = key(t, [[0, 0], [0.25, 1, 'out'], [1.35, 1], [1.8, 0]]); p.root.rx -= a * 9; p.B.ry -= a * 24; p.B.z += a * 0.2; p.D.ry += a * 10; p.B.rx -= a * 6; p.H.rx += a * 12; p.L.y += a * 0.12; p.A.y += a * 0.25; p.A.x += Math.sin(t * 20) * 0.05 * a; p.N.rz -= a * 6; p.B.y = 0.02;
      for (let i = 0; i < 15; i++) { const k = (t * 2.6 + i / 15) % 1; fx('puff', -0.8 - k * 0.7 + (hash(i) - 0.5) * 0.4, 0.06 + Math.sin(k * PI) * 0.42 * (0.4 + hash(i + 1)), 0.38 + k * 0.95 * (0.5 + hash(i + 5) * 0.7), 0.17 * (1 - k) * a); }
    },
    fall(p, t) { p.L.y = p.A.y = key(t, [[0, 0], [0.34, -0.2, 'in']]); p.B.sy = key(t, [[0, 1], [0.12, 0.8], [0.6, 0.62], [1.05, 0.2]]); p.B.sx = p.B.sz = 1; p.H.y = key(t, [[0, 0], [0.24, 0.1, 'out'], [0.5, -0.3, 'in']]); p.H.x = key(t, [[0.08, 0], [0.5, -0.2]]); p.X.y = -1.45 * (1 - p.B.sy); },
  });

  const RIDE = { o: [-0.13, 0.64, 0], s: 0.76 };
  define('wolfRider', {
    name: '늑대 기수', job: '뒷줄로 달려들어 물고 놓지 않는다', line: '뒷줄로 달려들어 물고 놓지 않는 추격자', look: '큰 잿빛 늑대, 귀 달린 두건을 쓰고 엎드려 탄 눈사람, 부대 색 안장과 망토', skillName: '덮치기', r: 0.55, top: 1.72, long: 1.6, riding: true, cx: -0.1,
    rig: { ...beastRig([0, 0, 0], 1), B: [-0.13, 0.66, 0], ...Object.fromEntries(Object.entries({ H: [0.06, 0.46, 0], A: [0.1, 0.4, 0.26], L: [0.1, 0.4, -0.26], T: [0.0, 0.84, 0], X: [-0.1, 0.5, 0] }).map(([b, v]) => [b, seat(v, RIDE.o, RIDE.s)])) }, xParent: 'B', dur: { attack: 0.76, skill: 1.05 },
    build(k) {
      beastBody(k, { fur: 'wolf', dark: 'wolfDark', light: 'wolfLight', wolf: true });
      // 안장 깔개와 목도리
      const saddle = k.sweep([[0, 0.47, 0.262], [0, 0.66, 0.235], [0, 0.785, 0.1], [0, 0.785, -0.1], [0, 0.66, -0.235], [0, 0.47, -0.262]].map(([a, y, z]) => [z, y, a]), [0.03, 0.035, 0.035, 0.035, 0.035, 0.03], { steps: 14, round: 8, wide: 8 }).rotateY(PI / 2);
      k.on('D').add(saddle, 'P', [-0.06, 0.02, 0]); for (const z of [-1, 1]) k.add(k.box(0.5, 0.06, 0.075, 0.03), 'trim', [-0.06, 0.47, z * 0.265]);
      k.on('N').add(k.flatRing(0.215, 0.07, 20), 'P', [0.41, 0.73, 0], [0, 0, -40]);
      // 엎드려 붙은 눈사람
      k.at(RIDE.o, RIDE.s).on('B').add(k.ball(0.3, [1.1, 0.88, 1]), 'snow', [-0.02, 0.27, 0]).on('H').add(k.ball(0.335, [1, 0.94, 1], 16), 'snow', [0.1, 0.7, 0]).face({ c: [0.1, 0.7, 0], r: 0.335, mouth: 'flat', brow: [24, 25, 0.12], up: 6 }).on('B').add(k.flatRing(0.235, 0.075, 18), 'P', [0.04, 0.47, 0], [0, 0, -14]);
      const r = [0, 0, 15]; k.on('T').add(k.dome(0.36, [1, 1, 1.03], 15), 'P', [0.03, 0.79, 0], r).add(k.fluff(0.335, 0.055, 12), 'trim', [0.035, 0.8, 0], r);
      for (const z of [-1, 1]) k.add(k.cone(0.115, 0.26, 8).scale(0.6, 1, 1), 'P', [-0.06, 1.17, z * 0.2], [z * 20, 0, 14]).add(k.cone(0.065, 0.16, 6).scale(0.5, 1, 1), 'trim', [-0.012, 1.155, z * 0.2], [z * 20, 0, 14]);
      k.on('X').add(k.sweep([[-0.12, 0.5, 0], [-0.34, 0.52, 0], [-0.6, 0.42, 0], [-0.86, 0.46, 0]], [0.03, 0.035, 0.035, 0.028], { steps: 9, round: 9, wide: 7.5 }), 'P');
      for (const [b, z] of [['A', 1], ['L', -1]]) k.on(b).mitt([0.36, 0.3, z * 0.27], z, [0, z * 20, 10], 1.05);
    },
    move(p, time, s, fx) { const w = time / 0.37, a = Math.sin(w * PI * 2 - 0.9); p.B.y = 0.02 + a * 0.028; p.B.rz = -13 - a * 5; p.H.rz = 10 + a * 5; p.H.y = -a * 0.012; p.A.x = p.L.x = a * 0.02; trail(fx, time, -0.62, 0.24, 7, 0.12); },
    always(p, time, s) { const fast = s.clip === 'move' || s.moving || s.clip === 'skill'; p.X.rz += Math.sin(time * (fast ? 21 : 3)) * (fast ? 7 : 3) - (fast ? 14 : -14); p.X.ry += Math.sin(time * (fast ? 17 : 2)) * 5; },
    beast(p, time, t, s, clip, fx) { const running = (clip === 'move' || s.moving) && !['die', 'stun', 'skill', 'attack'].includes(clip); if (running) gallop(p, (time / 0.37) % 1, 1); beastRest(p, time, t, s, clip, 1, running || clip === 'attack' || clip === 'skill'); plant(p, UNITS.wolfRider.rig, 1, clip);
      const g = UNITS.wolfRider.rig; if (clip !== 'die') for (const [b, z] of [['A', 1], ['L', -1]]) pin(p[b], g[b], [0.17, 0.87, z * 0.2], [[p.B, g.B], [p.D, g.D]], carry(p.D, g.D, carry(p.N, g.N, [0.27, 0.86, z * 0.18]))); }, // 두 손은 늘 늑대 목도리를 쥔다
    attack(p, t, s, fx) { // 움츠렸다 덥석 물고, 놓지 않고 머리를 흔들며 잡아당긴다
      const bite = span(t, 0.12, 0.15) * (1 - span(t, 0.56, 0.64)), shake = Math.sin((t - 0.14) * 34) * bite; p.D.x += key(t, [[0, 0], [0.07, -0.14, 'out'], [0.14, 0.4, 'in'], [0.26, 0.3], [0.54, 0.16], [0.76, 0]]); p.D.y += key(t, [[0, 0], [0.07, -0.07, 'out'], [0.12, 0.06], [0.18, -0.03], [0.54, -0.07], [0.76, 0]]); p.D.rz += key(t, [[0, 0], [0.07, 6], [0.14, -8, 'in'], [0.3, 4], [0.54, 9], [0.76, 0]]);
      p.N.rz += key(t, [[0, 0], [0.07, 22, 'out'], [0.14, -26, 'in'], [0.56, -14], [0.76, 0]]); p.N.x += key(t, [[0.07, 0], [0.14, 0.08], [0.6, 0]]); p.N.ry += shake * 20; p.N.rx += shake * 13; p.D.ry += shake * 4; p.J.rz += key(t, [[0, 0], [0.08, -44, 'out'], [0.12, -44], [0.15, -6, 'in'], [0.54, -6], [0.62, -26], [0.76, 0]]); p.W.rz += key(t, [[0, 0], [0.14, -26], [0.76, 0]]);
      for (const [q, g] of [['FR', 1], ['FL', 0.8]]) { p[q].rz += key(t, [[0, 0], [0.07, -14], [0.14, 46 * g, 'in'], [0.26, 30 * g], [0.54, 34 * g], [0.76, 0]]); p[q + '2'].rz += key(t, [[0, 0], [0.1, -30], [0.18, -8], [0.76, 0]]); } for (const q of ['KR', 'KL']) { p[q].rz += key(t, [[0, 0], [0.07, 22], [0.14, -38, 'in'], [0.3, -14], [0.54, 16], [0.76, 0]]); p[q + '2'].rz += key(t, [[0, 0], [0.07, -34], [0.14, 10, 'in'], [0.54, -24], [0.76, 0]]); }
      p.B.rz += key(t, [[0, 0], [0.07, 8], [0.14, -18, 'in'], [0.54, 6], [0.76, 0]]); p.H.rx -= shake * 6; burst(fx, t, 0.13, 0.42, 1.45, 0.75, 0, 7, 0.4, 0.1); if (t > 0.2 && t < 0.6) for (const z of [-1, 1]) { const k = (t * 5) % 1; fx('puff', 0.75 + k * 0.3, 0.05 + Math.sin(k * PI) * 0.1, z * (0.2 + k * 0.15), 0.09 * (1 - k)); }
    },
    skill(p, t, s, fx) { // 0.2초 웅크렸다가 길게 뛰어 덮친다. 나아가는 거리는 게임이 정하고 여기서는 조금만 나간다
      const air = span(t, 0.2, 0.55), up = Math.sin(air * PI); p.D.y += key(t, [[0, 0], [0.17, -0.13, 'out'], [0.21, 0]]) + up * 0.62 + key(t, [[0.55, 0], [0.62, -0.05, 'out'], [0.85, 0]]); p.D.x += key(t, [[0, 0], [0.17, -0.16, 'out'], [0.55, s.demo ? 0.75 : 0.1, 'lin'], [0.75, s.demo ? 0.75 : 0.05], [1.05, 0]]); p.D.rz += key(t, [[0, 0], [0.17, 8, 'out'], [0.3, 24, 'out'], [0.55, -20], [0.66, -7], [0.9, 0]]);
      p.N.rz += key(t, [[0, 0], [0.17, -14], [0.32, -6], [0.55, 14], [0.62, -18, 'in'], [0.95, 0]]); p.J.rz += key(t, [[0.15, 0], [0.32, -42, 'out'], [0.54, -42], [0.6, -5, 'in']]); p.S.rz += key(t, [[0, 0], [0.17, 13], [0.3, -9], [0.55, 14], [0.8, 0]]); p.W.rz += key(t, [[0, 0], [0.3, -30], [0.6, 20], [0.95, 0]]);
      for (const [q, g] of [['FR', 1], ['FL', 0.86]]) { p[q].rz += key(t, [[0, 0], [0.17, 42], [0.32, 86 * g, 'out'], [0.54, 58 * g], [0.62, 40], [0.95, 0]]); p[q + '2'].rz += key(t, [[0, 0], [0.17, -92, 'out'], [0.32, -20], [0.54, 4], [0.62, -84], [0.95, 0]]); } for (const [q, g] of [['KR', 1], ['KL', 0.86]]) { p[q].rz += key(t, [[0, 0], [0.17, 44, 'out'], [0.3, -74 * g, 'out'], [0.55, 26 * g], [0.95, 0]]); p[q + '2'].rz += key(t, [[0, 0], [0.17, -96, 'out'], [0.3, 6], [0.5, -44], [0.62, -28], [0.95, 0]]); }
      p.B.rz += key(t, [[0, 0], [0.17, 6], [0.3, -20], [0.58, 8], [0.95, 0]]); p.B.y += up * 0.05; burst(fx, t, 0.18, 0.5, -0.4, 0.06, 0, 9, 0.6, 0.15); burst(fx, t, 0.55, 0.95, s.demo ? 1.3 : 0.6, 0.06, 0, 12, 0.8, 0.17);
    },
    fall(p, t) { p.B.y = key(t, [[0, 0], [0.16, 0.12, 'out'], [0.42, -0.08, 'in']]); p.H.y = key(t, [[0, 0], [0.24, 0.1, 'out'], [0.5, -0.22, 'in']]); p.H.x = key(t, [[0.08, 0], [0.5, -0.24]]); p.A.y = p.L.y = key(t, [[0, 0], [0.34, -0.12, 'in']]); p.A.rx = p.L.rx = 0; p.X.rz = 0; },
  });

  // ───────── 눈토끼 영웅 ─────────
  // 차림새의 무늬. x 는 마주 볼 때 오른쪽, y 는 위. 모양은 -1~1 안에 든다. 원본은 cotton-hop 의 EMBLEMS 다.
  const EMBLEM = (() => {
    const poly = (pts) => new T.Shape(pts.map(([a, b]) => new T.Vector2(a, b))), oval = (x, y, a, b, n = 22) => Array.from({ length: n }, (_, i) => { const c = i / n * PI * 2; return [x + Math.cos(c) * a, y + Math.sin(c) * b]; });
    const star = (g = 1) => [poly(Array.from({ length: 10 }, (_, i) => { const r = (i % 2 ? 0.44 : 1.04) * g + (g > 1 ? 0.04 : 0), a = PI / 2 + i * PI / 5; return [Math.cos(a) * r, Math.sin(a) * r - 0.08]; }))];
    const heart = Array.from({ length: 26 }, (_, i) => { const a = i / 26 * PI * 2, c = Math.cos(a), d = Math.sin(a); let r = 0; while (r < 1.6) { const u = c * r, v = d * r, m = u * u + v * v - 1; if (m * m * m - u * u * v * v * v > 0) break; r += 0.01; } return [c * r, d * r]; });
    const inSpade = (x, y) => { if (y >= -0.97 && y <= -0.13) { const t = (y + 0.97) / 0.84, t2 = t * t, t3 = t2 * t; return x <= (t3 - 2 * t2 + t) * 0.1008 + (-2 * t3 + 3 * t2) * 0.759 + (t3 - t2) * 0.694; } return Math.hypot(x - 0.42, y - 0.15) <= 0.44 || (x <= 0.42 && y >= -0.13 && y <= 0.15) || (y >= 0.15 && y <= 0.96 && x <= 0.08 + 0.36 * ((y - 0.15) / 0.81) ** 2.4); };
    const side = Array.from({ length: 33 }, (_, i) => { const y = -0.97 + i / 32 * 1.93; let x = 0; for (let a = 0; a < 0.9; a += 0.01) if (inSpade(a, y)) x = a; return [Math.max(0.004, x), -y]; });
    return {
      rabbit: () => { const head = poly(oval(0, -0.46, 0.68, 0.5, 28)); for (const x of [-0.27, 0.27]) head.holes.push(new T.Path(oval(x, -0.4, 0.1, 0.1, 10).map(([a, b]) => new T.Vector2(a, b)))); return [head, poly(oval(-0.33, 0.38, 0.2, 0.6)), poly(oval(0.33, 0.38, 0.2, 0.6))]; },
      star, bolt: () => [poly([[0.12, 1], [0.52, 1], [0.1, 0.24], [0.62, 0.24], [-0.34, -1], [-0.1, -0.14], [-0.62, -0.14]])],
      clover: () => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => { const pts = heart.map(([u, v]) => { const l = (v + 1.08) * 0.42, w = u * 0.336; return [(l * a - w * b) / Math.SQRT2, (l * b + w * a) / Math.SQRT2]; }); return poly(pts); }),
      spade: () => [poly([...side.map(([x, y]) => [-x, y]), ...[...side].reverse()])],
      patchFace: () => [poly(oval(-0.42, 0.38, 0.25, 0.25, 14)), poly(oval(0.42, 0.38, 0.25, 0.25, 14)), poly([[-0.7, -0.65], [0.7, -0.65], [0.7, -0.2], [-0.7, -0.2]])],
    };
  })();
  // 공처럼 둥근 면에 무늬를 입힌다. 면이 굽은 만큼 삼각형을 잘게 나눈 뒤 자리를 옮긴다.
  function decal(shape, { c, r, s, half, el, out }, fine) {
    let list = new T.ShapeGeometry(shape).toNonIndexed().attributes.position.array, tri = []; for (let i = 0; i < list.length; i += 9) tri.push([0, 3, 6].map((j) => [list[i + j], list[i + j + 1]]));
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; for (let n = 0; n < (fine ? 2 : 1); n++) tri = tri.flatMap(([a, b, d]) => { const e = mid(a, b), f = mid(b, d), g = mid(d, a); return [[a, e, g], [e, b, f], [g, f, d], [e, f, g]]; });
    const P = [], N = []; for (const p of tri.flat()) { const u = el * RAD + p[1] * half / r, w = p[0] * half / r, d = [Math.cos(u) * Math.cos(w), Math.sin(u), -Math.cos(u) * Math.sin(w)]; P.push(...d.map((v, i) => c[i] + v * r * s[i] * out)); N.push(...d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g;
  }
  // 두께가 있는 무늬. 앞(+x)을 본다.
  const badge = (shape, half, depth) => { const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 }); return g.scale(half, half, 1).rotateY(PI / 2); };

  // 귀는 두 마디씩(FR·FR2 오른쪽, FL·FL2 왼쪽), 발 KR·KL, 꼬리 W, 목도리 자락 S, 차림새의 소품 N. 두 눈의 색은 마주 볼 때 왼쪽이 +z 다.
  const EAR = { base: [-0.03, 0.93, 0.13], joint: [-0.063, 1.243, 0.186] };
  const ears = (p, back, tip, spread = 0) => { for (const [b, z] of [['FR', 1], ['FL', -1]]) { p[b].rz += back; p[b + '2'].rz += tip; p[b].rx += z * spread; } };
  // ───────── 눈덩이 투석기 ─────────
  // 눈사람(B·H·A·L·T)과 나무 틀이 따로 논다. S 틀, W 앞바퀴, J 뒷바퀴, KR 세우는 기둥, N 긴 팔, X 바구니의 눈바위, 다리 넷(FR·FL 앞, KL·KL2 뒤)
  // 접힌 모습: 기둥과 팔이 앞으로 누워 낮고 길다. 자리 잡은 모습: 다리 넷이 벌어지고 기둥이 서고 팔이 뒤로 젖혀져 바위를 든다.
  const CATA = { arm: 1, open: 2, pack: 1.2, cock: 150, stop: 78, legs: { FR: [1, 1], FL: [1, -1], KL: [-1, 1], KL2: [-1, -1] } };
  // 펼친 정도(초, 0 접힘 ~ 2 자리 잡음). 접기는 펴기를 거꾸로 빨리 돌린다
  const cataOpen = (s) => { const c = s.clip; return c === 'deploy' ? clamp(s.t || 0, 0, CATA.open) : c === 'pack' ? CATA.open * (1 - clamp((s.t || 0) / CATA.pack, 0, 1)) : c === 'deployed' || c === 'attack' || c === 'skill' || (s.deployed && c !== 'move') ? CATA.open : 0; };
  define('catapult', {
    name: '눈덩이 투석기', job: '자리를 잡고 아주 멀리 눈바위를 던진다', line: '느리지만 가장 멀리 닿는 공성 병기', look: '바퀴 달린 나무 틀, 높이 휘두르는 긴 팔, 커다란 눈바위, 머릿수건을 묶은 눈사람', skillName: '큰 눈바위', r: 0.7, top: 1.3, long: 1.35, xParent: null,
    extra: { S: null, W: 'S', J: 'S', KR: 'S', N: 'S', X: 'N', FR: 'S', FL: 'S', KL: 'S', KL2: 'S' },
    rig: { B: [-0.76, 0, 0], H: [-0.76, 0.42, 0], A: [-0.76, 0.45, 0.23], L: [-0.76, 0.45, -0.23], T: [-0.8, 0.76, 0], S: [0.1, 0, 0], W: [0.46, 0.19, 0], J: [-0.24, 0.19, 0], KR: [-0.06, 0.38, 0], N: [-0.06, 0.47, 0], X: [-0.06 + CATA.arm, 0.44, 0], FR: [0.6, 0.33, 0.3], FL: [0.6, 0.33, -0.3], KL: [-0.36, 0.33, 0.3], KL2: [-0.36, 0.33, -0.3] },
    dur: { attack: 2.5, skill: 3.2, deploy: CATA.open, pack: CATA.pack }, fire: { attack: 0.68, skill: 1.28 }, // fire 바위가 팔을 떠나는 때
    build(k) {
      const px = -0.06;
      k.at([-0.76, 0, 0], 0.9); smallBody(k).face({ c: [0.02, 0.7, 0], r: 0.335, mouth: 'flat', brow: [12, 25, 0.11] }); k.on('B').scarf(0.47, 0.235, 0.075, -1, 0.24);
      // 뒤로 묶은 머릿수건
      k.on('T').add(k.dome(0.345, [1, 0.86, 1], 15), 'P', [-0.02, 0.78, 0], [0, 0, 16]).add(k.flatRing(0.337, 0.032, 26), 'trim', [-0.02, 0.785, 0], [0, 0, 16]).add(k.ball(0.07, [1, 1, 1], 8), 'P', [-0.36, 0.7, 0]);
      for (const z of [-1, 1]) k.add(k.sweep([[-0.37, 0.7, z * 0.02], [-0.5, 0.68, z * 0.09], [-0.6, 0.55, z * 0.16]], [0.03, 0.045, 0.02], { steps: 6, round: 7, wide: 1.9 }), 'P');
      k.on('A').mitt([0.33, 0.6, 0.23], 1, [0, 0, 50], 1.05).on('L').mitt([0.33, 0.6, -0.23], -1, [0, 0, 50], 1.05); k.at();
      // 틀
      k.on('S'); for (const z of [-1, 1]) {
        k.add(k.box(1.14, 0.1, 0.09, 0.03), 'woodLight', [0.13, 0.32, z * 0.25]).add(k.tube(0.026, 0.03, 0.26, 7), 'wood', [-0.43, 0.43, z * 0.25], [0, 0, 16]);
        if (k.near) for (const x of [-0.36, 0.6]) k.add(k.ball(0.028, [1, 1, 0.6], 6), 'gold', [x, 0.33, z * 0.3]);
      }
      for (const x of [-0.38, 0.65]) k.add(k.box(0.1, 0.09, 0.62, 0.03), 'wood', [x, 0.33, 0]);
      k.add(k.box(0.5, 0.045, 0.42, 0.02), 'P', [0.33, 0.33, 0]).add(k.tube(0.034, 0.034, 0.62, 9), 'P', [-0.465, 0.545, 0], [90, 0, 0]);
      k.add(k.tube(0.085, 0.085, 0.44, 12), 'sack', [px, 0.47, 0], [90, 0, 0]); for (const z of [-1, 1]) k.add(k.tube(0.115, 0.115, 0.07, 12), 'metal', [px, 0.46, z * 0.235], [90, 0, 0]); // 비틀어 감은 밧줄 뭉치
      k.add(k.tube(0.02, 0.024, 0.3, 7), 'metalDark', [0.16, 0.47, 0.35], [0, 0, 10]).add(k.ball(0.045, [1, 1, 1], 8), 'gold', [0.135, 0.63, 0.35]); // 당김쇠
      for (const [b, x] of [['W', 0.46], ['J', -0.24]]) {
        k.on(b).add(k.tube(0.03, 0.03, 0.74, 7), 'wood', [x, 0.19, 0], [90, 0, 0]);
        for (const z of [-1, 1]) { k.add(k.ring(0.158, 0.036, 20), 'wood', [x, 0.19, z * 0.37]).add(k.tube(0.05, 0.05, 0.1, 10), 'gold', [x, 0.19, z * 0.375], [90, 0, 0]); for (const a of k.near ? [0, 60, 120] : [0, 90]) k.add(k.box(0.3, 0.035, 0.03, 0.01), 'woodLight', [x, 0.19, z * 0.37], [0, 0, a]); }
      }
      // 기둥(누운 자세로 만든다)과 푹신한 가로대
      k.on('KR'); for (const z of [-1, 1]) k.add(k.box(0.6, 0.075, 0.07, 0.025), 'wood', [px + 0.3, 0.38, z * 0.18]);
      k.add(k.tube(0.075, 0.075, 0.46, 14), 'P', [px + 0.6, 0.38, 0], [90, 0, 0]); for (const z of [-1, 1]) k.add(k.tube(0.084, 0.084, 0.05, 14), 'trim', [px + 0.6, 0.38, z * 0.15], [90, 0, 0]);
      // 긴 팔과 바구니. 앞으로 누운 자세라 바구니가 엎어져 있고, 뒤로 젖히면 위를 본다
      const tip = px + CATA.arm;
      k.on('N').add(k.sweep([[px - 0.12, 0.47, 0], [px + 0.4, 0.475, 0], [tip - 0.1, 0.47, 0]], [0.055, 0.05, 0.036], { steps: 8, round: 8 }), 'wood').add(k.dome(0.215, [1, 0.72, 1], 13), 'woodLight', [tip, 0.4, 0]).add(k.flatRing(0.205, 0.03, 22), 'gold', [tip, 0.4, 0]);
      for (const x of k.near ? [0.22, 0.42, 0.62] : [0.42]) k.add(k.tube(0.06, 0.06, 0.05, 10), 'P', [px + x, 0.473, 0], [0, 0, 90]);
      k.on('X').add(rockShape(k, 0.3), 'snow', [tip, 0.23, 0]);
      // 다리 넷(벌어진 자세로 만든다)
      for (const [b, [f, z]] of Object.entries(CATA.legs)) { const a = [f * 0.48 + 0.12, 0.33, z * 0.3], e = f > 0 ? [0.86, 0.05, z * 0.7] : [-0.74, 0.05, z * 0.56]; k.on(b).add(k.sweep([a, [(a[0] + e[0]) / 2, 0.2, (a[2] + e[2]) / 2], e], [0.036, 0.038, 0.042], { steps: 4, round: 7 }), 'wood').add(k.tube(0.09, 0.105, 0.06, 12), 'P', [e[0], 0.035, e[2]]); }
    },
    headAt(s) { const t = cataOpen(s), a = CATA.stand(t); return [-0.76 + a[0], a[1]]; },
    always(p, time, s, fx) {
      const t = cataOpen(s), going = s.clip === 'deploy' || s.clip === 'pack', [sx, sz, hop] = CATA.stand(t), legs = key(t, [[0.35, 0], [0.75, 1, 'in']]), up = key(t, [[0.7, 0], [1.2, 1, 'back']]), arm = key(t, [[0.75, 0], [1.45, 1]]), load = key(t, [[1.45, 0], [1.85, 1, 'back']]);
      p.B.x += sx; p.B.z += sz; p.B.y += hop;
      for (const [b, [f, z]] of Object.entries(CATA.legs)) { p[b].rx = z * (f > 0 ? 55 : 43) * (1 - legs); p[b].rz = (f > 0 ? 234 : -216) * (1 - legs); } // 접으면 틀 옆에 나란히 눕는다
      p.KR.rz = up * 68; p.N.rz = arm * CATA.cock; size(p.X, Math.max(0.001, load));
      if (t >= 0.65) { p.L.x -= 0.02; p.L.z -= 0.1; p.L.y += 0.03; } if (t >= CATA.open) p.A.y -= 0.1;
      if (going) {
        if (t > 0.65) { const heave = Math.sin(span(t, 0.7, 1.45) * PI); p.A.y += heave * 0.35; p.B.rz += heave * 12; p.S.rz += Math.sin(time * 30) * 0.8 * heave; }
        const slam = span(t, 0.75, 1.1); if (slam > 0 && slam < 1) for (let i = 0; i < 12; i++) { const f = i % 4 < 2 ? [0.86, 0.7] : [-0.74, 0.56], c = i * 2.1, e = EASE.out(slam); fx('puff', f[0] + Math.cos(c) * e * 0.25, 0.05 + Math.sin(slam * PI) * 0.12, (i % 2 ? 1 : -1) * f[1] + Math.sin(c) * e * 0.25, 0.11 * (1 - slam)); }
        burst(fx, t, 1.42, 1.85, -0.8, 1.05, 0, 9, 0.32, 0.1);
      }
      if (t >= 1.5 && s.clip !== 'attack' && s.clip !== 'skill' && s.clip !== 'die') p.S.taut = 1; else p.S.taut = 0;
    },
    move(p, time, s, fx) { // 몸을 숙여 밀고 간다
      const w = time / 0.5, k = w - Math.floor(w), side = Math.floor(w) % 2 ? 1 : -1, up = Math.sin(k * PI), roll = -time * 290; p.B.rx = side * up * 5; p.B.y = up * 0.04; p.B.rz = -13; p.H.rz = 9; p.H.rx = -side * up * 4; squash(p.B, k < 0.15 ? 0.93 + k * 0.45 : 1); p.W.rz = p.J.rz = roll; p.S.y = Math.abs(Math.sin(time * 9)) * 0.012; p.S.rz = Math.sin(time * 9) * 0.7; p.N.rz = 0; p.A.x = p.L.x = -0.045; p.A.y = p.L.y = 0.03 - up * 0.02;
      for (let i = 0; i < 6; i++) { const q = (time * 1.8 + i / 6) % 1, z = i % 2 ? 1 : -1; fx('puff', -0.32 - q * 0.6, 0.04 + Math.sin(q * PI) * 0.1, z * (0.37 + q * 0.1), 0.075 * (1 - q)); }
    },
    // 당김 → 크게 휘두름 → 가로대에 부딪혀 흔들리며 멈춤 → 다시 감아 싣기
    shot(p, t, fire, power, dur, s, fx) {
      const go = fire - 0.08, hit = fire + 0.02, back = dur - 1.05, d = CATA.stop - CATA.cock, after = t - hit; let a = key(t, [[0, 0], [go - 0.12, 12 * power], [go, 13 * power], [hit, d, 'in'], [back, d], [back + 0.65, 0]]); if (after > 0 && t < back) a += Math.abs(Math.sin(after * 17)) * 24 * power * Math.exp(-after * 3.6); p.N.rz += a;
      if (t < go) { const j = span(t, 0.1, go); p.N.rz += Math.sin(t * 70) * 0.8 * j; p.S.rz += j * 1.2; } if (after > 0) { const e = Math.exp(-after * 6); p.S.rz -= Math.sin(after * 22) * 4.5 * power * e; p.S.y += Math.abs(Math.sin(after * 14)) * 0.05 * power * e; p.KR.rz -= 7 * power * e; }
      size(p.X, t < fire ? 1 : Math.max(0.001, key(t, [[dur - 0.42, 0], [dur - 0.08, 1, 'back']]))); p.S.taut = t < go || t > back + 0.1 ? 1 : 0;
      // 눈사람: 팔을 들었다가 내리치며 당김쇠를 젖힌다
      p.A.y += key(t, [[0, 0], [go - 0.1, 0.52, 'out'], [go, 0.52], [hit, -0.05, 'in'], [hit + 0.3, 0]]); p.B.rz += key(t, [[0, 0], [go - 0.1, 9], [hit, -14, 'in'], [hit + 0.4, 0]]); p.L.x += key(t, [[go - 0.05, 0], [hit, -0.12, 'in'], [hit + 0.4, 0]]); p.H.rz += key(t, [[hit, 0], [hit + 0.2, 20, 'out'], [back, 16], [back + 0.2, 0]]); if (t > back && t < back + 0.65) { const w = Math.sin((t - back) * 26); p.L.y += w * 0.06; p.L.x += Math.cos((t - back) * 26) * 0.05; p.B.rx += w * 4; }
      if (after > 0 && after < 0.45) { const q = after / 0.45; for (let i = 0; i < 8; i++) { const f = i % 4 < 2 ? [0.86, 0.7] : [-0.74, 0.56]; fx('puff', f[0] + (hash(i) - 0.5) * q * 0.6, 0.05 + Math.sin(q * PI) * 0.14, (i % 2 ? 1 : -1) * f[1] + (hash(i + 4) - 0.5) * q * 0.6, 0.12 * power * (1 - q)); } for (let i = 0; i < 6; i++) fx('puff', 0.2 + q * (0.3 + hash(i) * 0.5), 1.35 + q * (hash(i + 2) - 0.3) * 0.7, (hash(i + 5) - 0.5) * q * 0.8, 0.1 * power * (1 - q)); }
      burst(fx, t, dur - 0.42, dur - 0.05, -0.8, 1.05, 0, 9, 0.32, 0.1);
      if (s.demo && t > fire) { const land = fire + 1, R = 0.95 * power, k = span(t, fire, land); if (k < 1) { landing(fx, 3.3, 0, R, k); flight(fx, [0.2, 1.4, 0], [3.3, 0, 0], k, 0.25 * power, 1.5); } else crash((kind, x, y, z, q, hex, rot) => fx(kind, 3.3 + x, y, z, q, hex, rot), span(t, land, land + 0.75), R); }
    },
    attack(p, t, s, fx) { UNITS.catapult.shot(p, t, 0.68, 1, 2.5, s, fx); },
    skill(p, t, s, fx) { // 바구니의 바위를 굴려 키운 뒤 던진다
      UNITS.catapult.shot(p, t, 1.28, 1.35, 3.2, s, fx); const g = key(t, [[0.08, 1], [0.95, 1.65]]); if (t < 1.28) size(p.X, g); if (t < 0.95) { for (let i = 0; i < 8; i++) { const q = (t * 2.6 + i / 8) % 1, c = i * 2.4; fx('puff', -0.82 + Math.cos(c) * (0.7 - q * 0.5), 1.15 + Math.sin(c * 1.7) * (0.5 - q * 0.35), Math.sin(c) * (0.7 - q * 0.5), 0.085 * Math.sin(q * PI)); } }
    },
    beast(p, time, t, s, clip, fx) { // 감아 둔 팔을 붙드는 밧줄. 놓으면 사라진다
      if (clip === 'hit') { const a = Math.sin(span(t, 0, 0.3) * PI * 2) * (1 - span(t, 0, 0.3)); p.S.rz += a * 4; p.N.rz += a * 5; }
      if (!p.S.taut) return; const r = UNITS.catapult.rig, at = (v) => carry(p.root, ZERO3, carry(p.S, r.S, v)); cord(fx, at([-0.38, 0.4, 0]), at(carry(p.N, r.N, [-0.06 + CATA.arm * 0.62, 0.45, 0])), 0, '#fffaf1', 0.034, 1);
    },
    fall(p, t, s) { // 다리가 벌어지고 팔이 떨어지고 바퀴가 구른다
      const d = span(t, 0.05, 0.45), e = EASE.in(d); p.A.rx = p.L.rx = 0; p.S.y = -0.07 * e; p.S.rz = -7 * e; p.S.rx = 5 * e; p.W.x = 0.16 * e; p.W.rz = -160 * d; p.J.x = -0.1 * e; p.J.rz = 130 * d; p.W.y = 0.15 * e; p.J.y = 0.07 * e; p.KR.rz *= 1 - e; p.N.rz = lerp(p.N.rz, p.N.rz > 60 ? 172 : 0, e); size(p.X, 1 - span(t, 0.2, 0.5) * 0.999); if (cataOpen(s)) for (const [b, [f]] of Object.entries(CATA.legs)) p[b].rz = f * 24 * e; p.S.taut = 0;
    },
  });
  // 접힌 자리(틀 뒤) → 옆으로 돌아 나와 당김쇠 옆. [앞으로, 오른쪽으로, 뛰는 높이]
  CATA.stand = (t) => { const a = span(t, 0.05, 0.4), b = span(t, 0.25, 0.65); return [EASE.io(b) * 0.64, EASE.io(a) * 0.72, Math.abs(Math.sin(span(t, 0.05, 0.65) * PI * 2)) * 0.1]; };

  const HERO = {
    name: '눈토끼 영웅', job: '함께 싸우다 깡충 뛰어올라 둘레의 적을 밀어낸다', line: '부대를 이끌고 뛰어드는 눈토끼', look: '눈으로 빚은 하얀 토끼, 길게 선 두 귀, 뒤로 날리는 부대 색 목도리, 금방울', skillName: '깡충 내려찍기', r: 0.42, top: 1.62, period: 0.4, feet: true,
    rig: { H: [0, 0.5, 0], A: [0, 0.43, 0.19], L: [0, 0.43, -0.19], X: [0.27, 0.33, 0.25], T: [0, 1, 0], FR: EAR.base, FL: [EAR.base[0], EAR.base[1], -EAR.base[2]], FR2: EAR.joint, FL2: [EAR.joint[0], EAR.joint[1], -EAR.joint[2]], KR: [-0.02, 0.09, 0.14], KL: [-0.02, 0.09, -0.14], W: [-0.24, 0.22, 0], S: [-0.2, 0.5, 0], N: [0, 0.56, -0.17] },
    extra: { FR: 'H', FR2: 'FR', FL: 'H', FL2: 'FL', KR: 'B', KL: 'B', W: 'B', S: 'B', N: 'B' }, dur: { attack: 0.6, skill: 1.25, patch: 99, find: 1.5, appear: 1.1, win: 1.2, die: 2.1 }, loop: { win: [0, 1.2] },
    build(k, look = {}) {
      const fur = look.fur || 'snow', scarf = look.scarf || 'P', edge = look.edge || 'trim', cloth = { cardigan: '#a58d7f', hoodie: '#1b1b20' }[look.outfit], shade = { cardigan: '#8f786b', hoodie: '#121216' }[look.outfit], body = { c: [0, 0.27, 0], r: 0.26, s: [1, 1.02, 1.04] }, c = [0.02, 0.735, 0], r = 0.33, H = [1, 0.92, 1.04];
      const ball = (g, paint, o) => k.add(g, paint, o), on = (az, el, out = 1) => { const e = el * RAD, a = az * RAD; return [c[0] + Math.cos(e) * Math.cos(a) * r * out, c[1] + Math.sin(e) * r * H[1] * out, c[2] + Math.cos(e) * Math.sin(a) * r * H[2] * out]; }, stick = (g, paint, az, el, out) => k.add(g.rotateZ(el * RAD).rotateY(-az * RAD), paint, on(az, el, out));
      // 몸, 발, 꼬리
      k.on('B'); ball(k.ball(body.r, body.s, 16), look.outfit === 'hoodie' ? cloth : fur, body.c); if (look.belly) ball(k.ball(0.2, [0.76, 1.04, 0.95], 14), look.belly + '!', [0.128, 0.262, 0]);
      if (!look.fur) k.buttons([[0.257, 0.3], [0.245, 0.2]]);
      for (const [b, z] of [['KR', 1], ['KL', -1]]) k.on(b).add(k.ball(0.1, [1.6, 0.6, 0.9], 10), fur, [0.07, 0.06, z * 0.14]);
      k.on('W').add(k.pom(0.105), fur, [-0.28, 0.2, 0]);
      // 팔. 옷을 입었으면 소매 끝에 털 앞발이 나온다
      for (const [b, z] of [['A', 1], ['L', -1]]) { k.on(b).add(k.sweep([[0, 0.43, z * 0.17], [0.1, 0.365, z * 0.265], [0.17, 0.315, z * 0.25]], [0.062, 0.064, 0.062], { steps: 7, round: 8 }), cloth || fur).add(k.ball(0.077, [1.05, 0.95, 0.95], 9), fur, [0.2, 0.3, z * 0.245]); if (cloth) k.add(k.ring(0.058, 0.02, 12).rotateY(PI / 2), shade, [0.15, 0.328, z * 0.255], [0, z * 15, -38]); }
      k.on('X').snowball(0.115, [0.29, 0.34, 0.25]);
      // 머리와 얼굴
      k.on('H').add(k.ball(r, H, 17), fur, c); k.rig.E = [on(0, 11)[0] - 0.03, on(0, 11)[1], 0];
      // 눈·볼·입은 머리 곡면을 그대로 따라가는 한 겹의 얇은 면이다. 납작한 공을 겹치면 서로 뚫고 나와 경계가 톱니가 되므로 쓰지 않는다.
      // az·el 가운데(도), w·h 반 너비·반 높이(칸). edge 는 눈 좌표로 어디까지 그리는가(1 보다 크면 바깥 테)
      const film = (paint, az, el, w, h, { kind = 0, edge = 1, puff = 0.016 } = {}) => {
        const n = k.near ? 36 : 18, rows = 3, P = [], N = [], U = [], I = [];
        for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
          const q = i / rows * edge, t = j / n * PI * 2, u = Math.cos(t) * q, v = Math.sin(t) * q, e = el * RAD + v * h / r, a = az * RAD + u * w / r / Math.cos(el * RAD), d = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], up = 0.007 + puff * (1 - (q / edge) ** 2);
          P.push(...d.map((x, m) => c[m] + x * (r * H[m] + up))); N.push(...d); U.push(u, v, kind); if (i < rows) { const x = i * n + j, y = i * n + (j + 1) % n; I.push(x, y, x + n, y, y + n, x + n); }
        }
        const g = new T.BufferGeometry(); for (const [name, list] of [['position', P], ['normal', N], ['eye', U]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3)); g.setIndex(I); return k.add(g, paint);
      };
      for (const z of [-1, 1]) {
        const hex = look.eyes && look.eyes[z > 0 ? 0 : 1], dark = look.id === 'veji'; // 까만 털에서는 눈이 묻혀 얇고 밝은 테를 두른다
        k.on('E'); film(hex ? hex + '!' : 'ink', z * 25, 8, hex ? 0.073 : 0.067, hex ? 0.095 : 0.09, { kind: hex ? 2 : dark ? 3 : 1, edge: dark ? 1.16 : 1 }); k.on('H'); if (look.blush) film(look.blush + '!', z * 48, -9, 0.066, 0.042, { puff: 0.002 });
      }
      k.add(k.ball(0.04, [0.8, 0.72, 1.25], 10), look.fur ? '#b87b8b' : 'carrot', on(0, -3, 1.01));
      if (k.near) { // ω 모양 입: 한 줄로 이어진 띠
        const M = 24, P = [], N = [], I = [], pt = (t) => [t * 9.4, -10.2 - Math.abs(Math.sin(t * PI)) * 3.1]; for (let i = 0; i <= M; i++) { const t = i / M * 2 - 1, [a, e] = pt(t), p0 = pt(t - 0.02), p1 = pt(t + 0.02), l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), nx = -(p1[1] - p0[1]) / l, ny = (p1[0] - p0[0]) / l, wide = 0.95 * (Math.abs(t) > 0.94 ? 0.6 : 1); for (const m of [-1, 1]) { const q = (a + nx * m * wide) * RAD, f = (e + ny * m * wide) * RAD, d = [Math.cos(f) * Math.cos(q), Math.sin(f), Math.cos(f) * Math.sin(q)]; P.push(...d.map((x, j) => c[j] + x * (r * H[j] + 0.006))); N.push(...d); } if (i < M) { const j = i * 2; I.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); const n = new T.Vector3().crossVectors(new T.Vector3(P[3] - P[0], P[4] - P[1], P[5] - P[2]), new T.Vector3(P[6] - P[0], P[7] - P[1], P[8] - P[2])); if (n.x < 0) g.setIndex(I.map((_, i) => I[i - i % 3 + [0, 2, 1][i % 3]])); k.add(g, look.id === 'veji' ? '#b87b8b!' : 'ink');
      }
      // 귀
      for (const [b, z] of [['FR', 1], ['FL', -1]]) {
        const R2 = [z * 10, 0, 6], low = k.rig[b], up = k.rig[b + '2'], inner = look.fur ? '#ebadb9!' : '#cfe2f8!';
        k.on(b).add(k.lathe([[0, -0.05], [0.055, -0.03], [0.083, 0.09], [0.096, 0.22], [0.096, 0.32], [0.07, 0.38], [0, 0.4]], 13).scale(0.6, 1, 1), fur, low, R2).add(k.ball(1, [0.022, 0.16, 0.055], 8).translate(0.049, 0.2, 0), inner, low, R2);
        k.on(b + '2').add(k.lathe([[0, -0.08], [0.07, -0.06], [0.096, 0], [0.094, 0.1], [0.075, 0.23], [0.04, 0.32], [0, 0.345]], 13).scale(0.6, 1, 1), fur, up, R2).add(k.ball(1, [0.022, 0.15, 0.055], 8).translate(0.048, 0.03, 0), inner, up, R2);
        if (look.mark) k.add(k.lathe([[0, 0.17], [0.09, 0.17], [0.083, 0.225], [0.047, 0.325], [0, 0.358]], 13).scale(0.64, 1, 1), look.mark, up, R2);
      }
      // 목도리와 뒤로 날리는 두 자락, 방울. 기본은 목도리가 부대 색이고 방울이 금색, 이름 차림새는 방울과 자락 끝단이 부대 색이다. 흰 줄은 까만 털 위에서도 목도리가 갈리게 한다.
      k.on('B').add(k.flatRing(0.318, 0.02, 24).scale(1, 0.9, 1), edge, [0, 0.53, 0]).add(k.flatRing(0.24, 0.1, 22).scale(1, 0.84, 1), scarf, [0, 0.485, 0]).add(k.ball(look.scarf ? 0.074 : 0.058, [1, 1, 1], 10), look.scarf ? 'P' : 'gold', [0.335, 0.455, 0]); if (k.near) k.add(k.box(0.02, 0.018, 0.05, 0.007), 'ink', [0.384, 0.437, 0]);
      for (const [z, l] of [[0.09, 1], [-0.08, 0.84]]) {
        const x = -0.18 - 0.56 * l; k.on('S').add(k.sweep([[-0.18, 0.5, z], [-0.42, 0.51, z * 1.6], [x, 0.42, z * 2]], [0.034, 0.04, 0.044], { steps: 8, round: 8, wide: 2.7 }), scarf);
        if (look.scarf) k.add(k.box(0.2, 0.1, 0.27, 0.036), 'P', [x + 0.02, 0.428, z * 2], [0, 0, 22]).add(k.box(0.036, 0.112, 0.282, 0.016), edge, [x + 0.115, 0.468, z * 1.92], [0, 0, 22]); // 뒤에서도 편이 보이게 끝단은 부대 색
        else k.add(k.box(0.06, 0.095, 0.25, 0.024), edge, [x, 0.42, z * 2], [0, 0, 24]);
      }
      if (look.glasses) { k.on('H'); for (const z of [-1, 1]) { stick(k.ring(0.122, 0.014, 24).rotateY(PI / 2), look.glasses + '!', z * 25, 8, 1.12); stick(k.box(0.012, 0.018, 0.2, 0.005), look.glasses + '!', z * 62, 9, 1.07); } stick(k.box(0.014, 0.02, 0.09, 0.006), look.glasses + '!', 0, 9, 1.13); } // 둥근 안경과 다리
      if (look.emblem) HERO.wear(k, look, { body, stick, cloth, shade });
    },
    // 차림새마다 다른 옷과 소품
    wear(k, look, { body, stick, cloth, shade }) {
      const { shape, ink, outline, plate } = look.emblem, shapes = EMBLEM[shape] ? EMBLEM[shape]() : [], skin = { ...body, half: 0.165, el: -6 };
      if (look.place === 'belly') { k.on('B'); if (outline) for (const g of EMBLEM[shape](1.26)) k.add(decal(g, { ...skin, half: 0.145, out: 1.02 }, k.near), outline + '!'); for (const g of shapes) k.add(decal(g, { ...skin, half: outline ? 0.145 : 0.165, out: outline ? 1.035 : 1.025 }, k.near), ink + '!'); }
      if (look.place === 'hairpin') { k.on('H'); stick(k.box(0.035, 0.05, 0.36, 0.014).rotateX(-28 * RAD), '#ffe58a', -34, 40, 1.06); for (const g of shapes) stick(badge(g, 0.125, 0.035), ink, -34, 40, 1.1); }
      if (look.place === 'handbag') { // 왼 앞발에 건 가방. 앞뒤 모두 흰 바탕에 스페이드
        const at = [0.21, 0.155, -0.265]; k.on('N').add(k.box(0.075, 0.2, 0.235, 0.03), look.trim, at).add(k.box(0.085, 0.155, 0.19, 0.02), plate + '!', at).add(k.ring(0.062, 0.014, 14).scale(1, 1.1, 1).rotateY(PI / 2), look.trim, [0.21, 0.265, -0.265]);
        for (const g of shapes) k.add(badge(g, 0.068, 0.008), ink + '!', [at[0] + 0.041, at[1], at[2]]).add(badge(g, 0.068, 0.008), ink + '!', [at[0] - 0.041, at[1], at[2]], [0, 180, 0]);
      }
      if (look.place === 'watermelon') { // 그물에 담아 왼쪽 어깨에 멘 수박. 그물과 끈은 뒤의 색과 반씩 섞어 비쳐 보이게 한다
        const at = [0.0, 0.215, -0.475], R = 0.165, mix = (a, b) => '#' + rgb(a).map((v, i) => Math.round((v + rgb(b)[i]) * 127.5).toString(16).padStart(2, '0')).join('');
        k.on('N').add(k.ball(R, [1, 1, 1], 13), look.trim, at); for (let i = 0; i < 9; i++) k.add(new T.SphereGeometry(R * 1.012, 3, k.near ? 12 : 7, i / 9 * PI * 2, 0.27, 0.12, PI - 0.24), ink + '!', at);
        for (const a of [0, 60, 120]) k.add(k.ring(R * 1.02, 0.009, 24), mix(look.net, look.trim) + '!', at, [48, a, 0]).add(k.ring(R * 1.02, 0.009, 24), mix(look.net, look.trim) + '!', at, [-48, a, 0]);
        k.add(k.sweep([[0, 0.375, -0.45], [0.01, 0.47, -0.36], [0, 0.55, -0.25], [-0.02, 0.56, -0.14]], [0.02, 0.02, 0.02, 0.02], { steps: 9, round: 6, wide: 1.5 }), mix(look.net, cloth));
      }
      if (look.outfit === 'cardigan') { // 앞이 열린 가디건: 앞섶과 아랫단은 그늘색, 단추 셋은 마주 볼 때 오른쪽
        const R = body.r * 1.05, row = (e, m = 1) => new T.Vector2(Math.cos(e * RAD) * R * m, 0.27 + Math.sin(e * RAD) * R * 1.02 * m), open = 30, coat = (a, m, o = open, l = 360 - open * 2) => new T.LatheGeometry(a.map((e) => row(e, m)), k.near ? 26 : 14, (90 + o) * RAD, l * RAD).scale(1, 1, 1.04);
        k.on('B').add(coat([-58, -40, -20, 0, 20, 40, 62], 1), cloth).add(coat([-60, -50, -42], 1.018), shade + '!').add(coat([-58, -30, 0, 30, 60], 1.018, open, 7), shade + '!').add(coat([-58, -30, 0, 30, 60], 1.018, -open - 7, 7), shade + '!');
        for (const e of [22, 0, -24]) { const a = -43 * RAD, q = Math.cos(e * RAD) * R * 1.02; k.add(k.ball(0.021, [1, 1, 1], 6), '#6f5a4f!', [q * Math.cos(a), 0.27 + Math.sin(e * RAD) * R * 1.04, q * Math.sin(a) * 1.04]); }
      }
      if (look.outfit === 'hoodie') { // 배 주머니, 목 앞의 끈 둘, 뒤로 젖힌 후드
        const box = (a, b, d, e) => new T.Shape([[a, b], [d, b], [d * 0.8, e], [a * 0.8, e]].map(([x, y]) => new T.Vector2(x, y))); k.on('B').add(decal(box(-0.8, -0.75, 0.8, 0.05), { ...body, half: 0.16, el: -14, out: 1.02 }, true), '#34343c!'); for (const z of [-1, 1]) k.add(k.box(0.018, 0.11, 0.022, 0.008), '#34343c!', [0.262, 0.345, z * 0.06], [0, 0, 14]);
        k.add(k.ball(0.2, [0.62, 0.62, 1.12], 12), cloth, [-0.2, 0.4, 0]).add(k.ring(0.175, 0.018, 18).scale(1.1, 0.5, 1).rotateY(PI / 2), '#34343c!', [-0.318, 0.42, 0]);
      }
      if (look.place === 'beanie') { // 귀가 위로 나오는 비니와 로봇 얼굴 조각, 볼의 반창고
        const q = [-0.015, 0.855, 0], t = [0, 0, 17], a = t[2] * RAD, f = (d, y) => [q[0] + Math.cos(a) * d - Math.sin(a) * y, q[1] + Math.sin(a) * d + Math.cos(a) * y, 0];
        k.on('H').add(k.dome(0.355, [1, 0.95, 1.05], 15), look.trim, q, t).add(k.lathe([[0.32, -0.065], [0.366, -0.06], [0.382, 0], [0.374, 0.06], [0.33, 0.07]], 24).scale(1, 1, 1.05), '#dddde2', q, t);
        k.add(k.box(0.022, 0.15, 0.2, 0.01), plate, f(0.384, 0.005), t); for (const g of shapes) k.add(badge(g, 0.062, 0.008).scale(1, 1, 1.25), ink + '!', f(0.394, 0.005), t);
        stick(k.box(0.016, 0.052, 0.15, 0.007).rotateX(32 * RAD), '#c9844f', -37, -12, 1.0); stick(k.box(0.018, 0.04, 0.05, 0.007).rotateX(32 * RAD), '#f6d9b4!', -37, -12, 1.006);
      }
    },
    idle(p, time) { // 귀를 쫑긋거리고 가끔 두리번거린다
      const c = (time * 0.23) % 1, flick = (a) => { const q = span(c, a, a + 0.07); return q > 0 && q < 1 ? Math.sin(q * PI * 4) * (1 - q) : 0; }; p.H.ry += key(c, [[0.36, 0], [0.42, 34], [0.56, 34], [0.63, -30], [0.78, -30], [0.85, 0]]); p.B.ry += p.H.ry * 0.16;
      ears(p, Math.sin(time * 2.6) * 2.5, Math.sin(time * 2.6 - 0.9) * 5 + 4); p.FR.rz += flick(0.1) * 26; p.FR2.rz += flick(0.115) * 34; p.FL.rz += flick(0.24) * 26; p.FL2.rz += flick(0.255) * 34; p.S.rz += 16; p.A.rz += Math.sin(time * 5.2) * 3; p.L.rz += Math.sin(time * 5.2) * 3;
    },
    move(p, time, s, fx) { // 깡충깡충: 뒷발로 밀고, 뻗고, 앞으로 모아 디딘다. 귀는 한 박자 늦게 따라온다
      const w = time / 0.4, k = w - Math.floor(w), a = span(k, 0.16, 0.92), up = Math.sin(a * PI), rise = a > 0 && a < 1 ? Math.cos(a * PI) : 0;
      p.B.y = up * 0.3; p.B.rz = -6 + rise * 17; squash(p.B, k < 0.16 ? 0.78 + Math.abs(k - 0.06) * 1.6 : 1 + up * 0.07); p.H.rz = 5 - rise * 11; p.H.y = -0.015;
      for (const [b, l] of [['KR', 0], ['KL', 0.05]]) { const q = clamp(a - l, 0, 1); p[b].rz = key(q, [[0, 0], [0.18, -62, 'out'], [0.45, -38], [0.8, 26], [1, 0]]); p[b].x = key(q, [[0, 0], [0.2, -0.15, 'out'], [0.5, -0.08], [0.82, 0.1], [1, 0]]); }
      ears(p, 16 + rise * 24 - (k < 0.16 ? 8 : 0), 14 + Math.cos(clamp(a - 0.16, 0, 1) * PI) * 26 * (a > 0 ? 1 : 0), 2); p.A.rz = 20 + rise * 30; p.L.rz = 20 + rise * 26; p.W.y = up * 0.02;
      if (k > 0.14 && k < 0.5) { const q = span(k, 0.14, 0.5); for (const z of [-1, 1]) fx('puff', -0.18 - q * 0.42, 0.05 + Math.sin(q * PI) * 0.12, z * (0.12 + q * 0.16), 0.115 * (1 - q)); }
    },
    always(p, time, s) {
      const fast = s.clip === 'move' || s.moving; if (s.clip !== 'attack') size(p.X, 0.001); p.S.rz += Math.sin(time * (fast ? 19 : 2.6)) * (fast ? 9 : 4) - (fast ? 14 : 0); p.S.ry += Math.sin(time * (fast ? 15 : 1.9)) * 6;
      const L = s.look; if (!L) return; // 소품은 매단 자리를 축으로 흔들린다
      if (L.place === 'watermelon') p.N.rz = Math.sin(time * (fast ? 15.7 : 2.2)) * (fast ? 9 : 3); if (L.place === 'handbag') p.N.rz = Math.sin(time * (fast ? 15.7 : 2.2)) * (fast ? 12 : 4);
    },
    attack(p, t, s, fx) { // 몸을 틀어 앞발로 눈덩이를 던진다
      p.A.rz += key(t, [[0, 0], [0.13, 142, 'out'], [0.2, 44, 'in'], [0.3, 0], [0.6, 0]]); p.A.ry += key(t, [[0, 0], [0.13, 58, 'out'], [0.2, 0, 'in']]); p.A.z += key(t, [[0, 0], [0.13, 0.17, 'out'], [0.2, 0.04, 'in'], [0.35, 0]]); p.A.sx = key(t, [[0, 1], [0.13, 1.25], [0.2, 1.4], [0.45, 1]]); p.A.x += key(t, [[0, 0], [0.13, -0.04], [0.2, 0.1, 'in'], [0.6, 0]]); p.A.y += key(t, [[0, 0], [0.13, 0.06], [0.6, 0]]); p.L.rz += key(t, [[0, 0], [0.13, 62, 'out'], [0.22, -20, 'in'], [0.6, 0]]);
      p.B.ry += key(t, [[0, 0], [0.13, -40, 'out'], [0.2, 34, 'in'], [0.32, 26], [0.6, 0]]); p.B.rz += key(t, [[0, 0], [0.13, 15, 'out'], [0.2, -20, 'in'], [0.32, -14], [0.6, 0]]); p.B.y += key(t, [[0.04, 0], [0.15, 0.13, 'out'], [0.25, 0, 'in']]); squash(p.B, key(t, [[0, 1], [0.05, 0.9], [0.14, 1.06], [0.26, 0.9], [0.45, 1]])); p.H.ry += key(t, [[0, 0], [0.13, 24], [0.2, -16], [0.6, 0]]);
      p.KR.rz += key(t, [[0, 0], [0.13, -20], [0.2, -30, 'in'], [0.36, 0]]); p.KR.y += key(t, [[0.13, 0], [0.2, 0.06], [0.3, 0.08], [0.45, 0]]); ears(p, key(t, [[0, 0], [0.13, -14, 'out'], [0.21, 34, 'in'], [0.6, 0]]), key(t, [[0, 0], [0.15, -20, 'out'], [0.25, 46, 'in'], [0.6, 0]])); size(p.X, key(t, [[0, 0.001], [0.08, 1, 'back'], [0.2, 1], [0.201, 0.001]])); lob(fx, s, t, 0.2, 0.54, 0.5, 0.75, 0.15, 2.4, 0.15, 0.13);
    },
    skill(p, t, s, fx) { // 깡충 내려찍기: 0.22초 웅크림, 0.72초에 내려앉는다. 나아가는 거리는 게임이 정한다
      const R = s.radius ?? 1.8, a = span(t, 0.22, 0.72), low = key(t, [[0, 0], [0.17, 1, 'out'], [0.22, 0, 'in']]); p.B.y += key(t, [[0.21, 0], [0.45, 1.45, 'out'], [0.52, 1.45], [0.72, 0, 'in']]) + key(t, [[0.8, 0], [0.92, 0.12, 'out'], [1.04, 0, 'in']]);
      squash(p.B, key(t, [[0, 1], [0.17, 0.62, 'out'], [0.25, 1.24], [0.45, 1.02], [0.7, 1.14], [0.74, 0.58, 'out'], [0.92, 1.08], [1.08, 1]])); p.B.rz += key(t, [[0, 0], [0.17, -12], [0.28, 14, 'out'], [0.5, 4], [0.7, -14], [0.8, -8], [1.05, 0]]); p.H.rz += key(t, [[0, 0], [0.17, 14], [0.45, -14], [0.7, 14], [1.05, 0]]);
      for (const [o, z] of [[p.A, 1], [p.L, -1]]) { o.rz += key(t, [[0, 0], [0.17, -40, 'out'], [0.3, 128, 'out'], [0.55, 140], [0.72, -28, 'in'], [1.05, 0]]); o.rx -= z * key(t, [[0.17, 0], [0.4, 26], [0.72, 0]]); }
      for (const b of ['KR', 'KL']) { p[b].rz += key(t, [[0.2, 0], [0.28, -72, 'out'], [0.5, 10], [0.6, 34], [0.72, 0]]); p[b].x += key(t, [[0.2, 0], [0.28, -0.1, 'out'], [0.6, 0.08], [0.72, 0]]); p[b].z += (b === 'KR' ? 1 : -1) * key(t, [[0.7, 0], [0.76, 0.07, 'out'], [1.1, 0]]); }
      ears(p, key(t, [[0, 0], [0.17, 44], [0.3, 52], [0.5, 0], [0.7, -16], [0.8, 40, 'out'], [1.0, -8], [1.25, 0]]), key(t, [[0, 0], [0.17, 34], [0.32, 50], [0.52, 6], [0.7, -10], [0.82, 56, 'out'], [1.05, -12], [1.25, 0]]), key(t, [[0.5, 0], [0.7, 10], [0.8, 24], [1.1, 0]])); p.S.rz += key(t, [[0.2, 0], [0.32, 50], [0.5, 0], [0.7, -70], [0.85, 0]]); if (low > 0.5 || (t > 0.7 && t < 0.86)) p.E.sy = 0.25;
      if (a > 0 && a < 1) fx('zone', 0, 0, 0, R, '#f2f8ff', [0.12 + a * 0.24]); burst(fx, t, 0.21, 0.5, 0, 0.05, 0, 9, 0.55, 0.13);
      const q = span(t, 0.72, 1.2); if (q > 0 && q < 1) { const e = EASE.out(q); fx('zone', 0, 0, 0, R * (0.35 + 0.8 * e), '#ffffff', [0.75 * (1 - q)]); for (let i = 0; i < 20; i++) { const c = i * 2.4, h = 0.72 + hash(i) * 0.32; fx('puff', Math.cos(c) * R * e * h, 0.06 + Math.sin(Math.min(1, q * 1.4) * PI) * (0.25 + hash(i + 5) * 0.4), Math.sin(c) * R * e * h, 0.2 * (1 - q) * (0.6 + hash(i + 3) * 0.7)); } }
    },
    patch(p, t, s, fx) { // 눈 뭉쳐 붙이기: 귀를 접고 웅크려, 두 앞발로 번갈아 제 몸에 눈을 두드려 붙인다
      const on = key(t, [[0, 0], [0.2, 1, 'out']]), w = t * 13, a = Math.max(0, Math.sin(w)), z = Math.max(0, -Math.sin(w)); squash(p.B, 1 - on * (0.24 - 0.04 * Math.abs(Math.sin(w)))); p.B.rz -= on * 10; p.H.y -= on * 0.07; p.H.rz -= on * 12; p.H.rx += Math.sin(w * 0.5) * 6 * on; p.E.sy = 0.3;
      ears(p, on * 62, on * 30 + Math.sin(w) * 4, on * 14); p.A.rz += on * (30 + a * 55); p.L.rz += on * (30 + z * 55); p.A.z -= on * a * 0.07; p.L.z += on * z * 0.07; p.S.rz -= on * 24;
      for (let i = 0; i < 6; i++) { const c = i / 6 * PI * 2 + 0.3; fx('ball', Math.cos(c) * 0.36, 0.05, Math.sin(c) * 0.36, 0.13 * on); }
    },
    find(p, t, s, fx) { // 한쪽 귀가 번쩍 서고, 숨은 쪽으로 돌아 앞발로 가리킨다
      const turn = s.aim === undefined ? 0 : (((s.aim - (s.yaw || 0)) / RAD + 540) % 360 + 360) % 360 - 180, on = key(t, [[0, 0], [0.16, 1, 'back'], [1.2, 1], [1.5, 0]]), pull = Math.sin(t * 22) * on * 0.03; p.root.ry += turn * key(t, [[0.1, 0], [0.3, 1, 'out'], [1.28, 1], [1.5, 0]]);
      p.B.y += key(t, [[0.02, 0], [0.12, 0.17, 'out'], [0.24, 0, 'in']]); p.B.rz -= on * 9; squash(p.B, key(t, [[0, 1], [0.1, 1.1], [0.25, 0.92], [0.4, 1]])); p.FR.sy = 1 + on * 0.2; p.FR.rz -= on * 12; p.FR.rx -= on * 7; p.FR2.rz -= on * 6; p.FL.rz += on * 44; p.FL2.rz += on * 48; p.FL.rx -= on * 8;
      p.A.rz += on * 46; p.A.sx = 1 + on * 0.75; p.A.x += on * 0.05 + pull; p.A.y += on * 0.04; p.A.z -= on * 0.06; p.L.rz -= on * 18; p.H.rz -= on * 5; p.E.sy = 1 + 0.18 * on; if (t > 0.08 && t < 1.35) { const y = 1.95 + Math.sin(t * 16) * 0.025, z = EASE.back(span(t, 0.08, 0.22)) * (1 - span(t, 1.22, 1.35)), c = [0, 0, 0]; fx('ball', 0, y + 0.16, 0, [0.075 * z, 0.17 * z, 0.075 * z], HEX.gold, c); fx('ball', 0, y - 0.11, 0, 0.068 * z, HEX.gold, c); }
    },
    appear(p, t, s, fx) { // 눈더미가 부풀고, 그 속에서 튀어나와 내려앉는다
      const heap = key(t, [[0, 0], [0.26, 1, 'out'], [0.34, 1.15], [0.5, 0]]); if (heap > 0.02) for (let i = 0; i < 9; i++) { const c = i * 2.4, d = i ? 0.26 : 0; fx('puff', Math.cos(c) * d * heap, 0.1 * heap + (i ? 0 : 0.12), Math.sin(c) * d * heap, (i ? 0.2 : 0.3) * heap); }
      size(p.root, key(t, [[0.28, 0.001], [0.46, 1.06, 'out'], [0.6, 1]])); p.B.y += key(t, [[0.28, 0], [0.5, 0.75, 'out'], [0.74, 0, 'in']]); p.B.ry += key(t, [[0.28, -360], [0.7, 0, 'out']]); squash(p.B, key(t, [[0.3, 1.2], [0.7, 1.08], [0.77, 0.72, 'out'], [0.92, 1.06], [1.05, 1]])); for (const o of [p.A, p.L]) o.rz += key(t, [[0.28, 130], [0.66, 130], [0.8, 0], [1.1, 0]]);
      ears(p, key(t, [[0.28, 60], [0.55, 20], [0.76, -10], [0.86, 30, 'out'], [1.05, 0]]), key(t, [[0.28, 60], [0.6, 20], [0.76, -14], [0.88, 40, 'out'], [1.08, 0]])); burst(fx, t, 0.3, 0.72, 0, 0.2, 0, 14, 0.8, 0.16); burst(fx, t, 0.74, 1.05, 0, 0.05, 0, 9, 0.6, 0.12); if (t > 0.3 && t < 0.9) { const k = span(t, 0.3, 0.9), e = EASE.out(k); for (let i = 0; i < 6; i++) { const c = i / 6 * PI * 2; fx('star', Math.cos(c) * 0.85 * e, 0.5 + Math.sin(k * PI) * 0.7, Math.sin(c) * 0.85 * e, 0.1 * (1 - k * k), HEX.gold, [0, -c / RAD, t * 300]); } }
    },
    win(p, t, s, fx) { // 두 번 폴짝 뛰고, 두 번째에는 한 바퀴 돈다
      const n = t < 0.6 ? 0 : 1, k = (t % 0.6) / 0.6, a = span(k, 0.18, 0.86), up = Math.sin(a * PI); p.B.y = up * (n ? 0.62 : 0.42); p.B.ry = n ? EASE.io(a) * 360 : Math.sin(k * PI) * 12; squash(p.B, k < 0.18 ? 0.8 : k > 0.88 ? 0.84 : 1 + up * 0.08); p.B.rx += n ? 0 : up * 7; p.E.sy = up > 0.25 ? 0.24 : 1;
      for (const [o, z] of [[p.A, 1], [p.L, -1]]) { o.rz += 60 + up * 78 + Math.sin(t * 30) * 7; o.rx -= z * up * 20; } for (const b of ['KR', 'KL']) { p[b].rz -= up * 48; p[b].x -= up * 0.05; } const v = a > 0 && a < 1 ? Math.cos(a * PI) : 0; ears(p, 6 + v * 26, 6 + v * 34, up * 7); for (let i = 0; i < 6; i++) { const q = (t / 1.2 + i / 6) % 1, c = i * 2.4; fx('star', Math.cos(c) * (0.35 + q * 0.55), 0.5 + q * 1.25, Math.sin(c) * (0.35 + q * 0.55), 0.085 * Math.sin(q * PI), [HEX.gold, HEX.pink, HEX.ice][i % 3], [0, -c / RAD, t * 200]); }
    },
    beast(p, time, t, s, clip) {
      if (clip === 'hit') { const a = key(t, [[0, 0], [0.05, 1, 'out'], [0.3, 0]]); ears(p, a * 38, a * 44, a * 10); p.A.rz += a * 60; p.L.rz += a * 60; }
      if (clip === 'stun') { const a = Math.sin(t * 13 - 1.6); p.FR.rz += 24; p.FL.rz += 30; p.FR2.rz += 62 + a * 8; p.FL2.rz += 74 - a * 8; p.FR.rx += 14 + a * 6; p.FL.rx -= 14 - a * 6; p.A.rz -= 22; p.L.rz -= 22; }
      if (s.look && s.look.place === 'handbag') { const g = HERO.rig, paw = [0.2, 0.3, -0.245], q = p.N, to = carry(p.L, g.L, paw), up = carry(q, g.N, [0.21, 0.3, -0.265]); q.x += to[0] - up[0]; q.y += to[1] - up[1]; q.z += to[2] - up[2]; } // 가방 손잡이는 늘 앞발에 걸려 있다
    },
    faint(p, t, s, fx) { // 핑 돌다가 뒤로 벌렁 누워 발을 까딱거리고, 눈가루와 함께 사라진다
      const lie = key(t, [[0.18, 0], [0.5, 1, 'in']]), rest = span(t, 0.5, 0.7), bump = key(t, [[0.5, 0], [0.58, 0.1, 'out'], [0.68, 0, 'in']]); p.B.ry = key(t, [[0, 0], [0.5, 330, 'out']]); p.B.rz = lie * 84; p.B.y = lie * 0.335 + key(t, [[0.08, 0], [0.28, 0.2, 'out'], [0.5, 0, 'in']]) + bump; p.B.x = lie * 0.45; squash(p.B, key(t, [[0, 1], [0.08, 0.84], [0.3, 1.05], [0.5, 1], [0.54, 1.06], [0.7, 1]]));
      p.E.sy = 0.2; p.E.sz = 1.25; p.H.rz = -lie * 5; p.H.rx = Math.sin(t * 3) * 4 * rest; for (const [b, z, o] of [['KR', 1, 0], ['KL', -1, 0.5]]) p[b].rz = lie * (18 + Math.sin(t * 9 + o * PI * 2) * 20 * rest * (1 - span(t, 1.3, 1.6))); for (const [o, z] of [[p.A, 1], [p.L, -1]]) { o.rz = lie * 66; o.rx = -z * lie * 30; } ears(p, key(t, [[0, 0], [0.2, 26], [0.45, -22], [0.55, -4]]), key(t, [[0, 0], [0.25, 30], [0.5, -30], [0.62, -8]]), lie * 16); size(p.W, 1 - lie * 0.5); p.S.rz = -lie * 60; size(p.S, 1 - lie * 0.45);
      if (t > 0.5 && t < 1.65) for (let i = 0; i < 3; i++) { const c = t * 5 + i * PI * 2 / 3; fx('star', -0.3 + Math.cos(c) * 0.3, 0.98 + Math.sin(c * 2) * 0.03, Math.sin(c) * 0.3, 0.1 * span(t, 0.5, 0.65), HEX.gold, [0, -c / RAD + 90, 0]); } burst(fx, t, 0.5, 0.85, -0.2, 0.06, 0, 10, 0.6, 0.13);
      size(p.root, Math.max(0.001, 1 - EASE.in(span(t, 1.65, 1.95)))); burst(fx, t, 1.65, 2.1, 0, 0.2, 0, 14, 0.7, 0.2);
    },
  };
  HERO.build = HERO.build.bind(HERO);
  define('rabbitHero', HERO);
  // 차림새마다 모형이 따로 있다. 처음 부를 때 만들고 다시 쓴다. 시작 전에 불러 두면 경기 중에 멈칫하지 않는다.
  function heroOf(look) { const id = look.fur ? `rabbitHero:${look.id}` : 'rabbitHero'; return UNITS[id] || define(id, { ...HERO, variant: true, build: (k) => HERO.build(k, look) }); }

  // ───────── 소품: 묻어 둔 째깍 눈덩이 ─────────
  define('tick', {
    prop: true, name: '째깍 눈덩이', r: 0.3, top: 0.75, rig: { A: [0.243, 0.529, 0], T: [0, 0.62, 0] },
    build(k) {
      const u = 42 * RAD, on = (d, side = 0, up = 0) => [Math.cos(u) * d - Math.sin(u) * up, 0.31 + Math.sin(u) * d + Math.cos(u) * up, side], r = [0, 0, 42 - 90];
      k.on('B').add(k.ball(0.31, [1, 0.94, 1], 16), 'snow', [0, 0.27, 0]).add(k.flatRing(0.305, 0.04, 24), 'P', [0, 0.2, 0]);
      for (let i = 0; i < 7; i++) { const c = i / 7 * PI * 2; k.snowball(0.105 + 0.02 * (i % 2), [Math.cos(c) * 0.3, 0.05, Math.sin(c) * 0.3]); }
      k.add(k.tube(0.225, 0.225, 0.1, 24), 'gold', on(0.25), r).add(k.tube(0.185, 0.185, 0.03, 24), 'trim', on(0.3), r);
      for (let i = 0; i < 12; i++) if (k.near || i % 3 === 0) { const c = i / 12 * PI * 2; k.add(k.box(0.012, i % 3 ? 0.022 : 0.045, 0.022, 0.005), 'ink', on(0.318, Math.sin(c) * 0.148, Math.cos(c) * 0.148), [c / RAD, 0, 0]); }
      for (const z of [-1, 1]) k.on('T').add(k.dome(0.095, [1, 1, 1], 11), 'gold', on(0.23, z * 0.135, 0.235), [z * 32, 0, 42]);
      k.on('A').add(k.box(0.024, 0.155, 0.05, 0.01), 'ink', [0.246, 0.529 + 0.066, 0]).add(k.ball(0.036, [0.6, 1, 1], 7), 'carrot', [0.25, 0.529, 0]);
    },
    pose(p, s, fx, out) {
      const total = s.total || 5, left = clamp(s.left ?? total, 0, total), gone = total - left, rush = left < 1.5, beat = rush ? (left * 3) % 1 : left % 1, kick = Math.max(0, (beat - 0.72) / 0.28); // 1초마다 한 번, 끝에는 세 배로 째깍
      const rise = EASE.back(clamp(gone / 0.25, 0, 1)); size(p.root, Math.max(0.03, rise) * (1 + kick * 0.09 + (rush ? (1.5 - left) * 0.12 : 0))); p.B.rx = Math.sin(gone * PI * (rush ? 6 : 2)) * (rush ? 8 : 4); p.T.rx = Math.sin(gone * 60) * (kick > 0 || rush ? 6 : 0);
      p.A.rz = 42; p.A.rx = 360 * (left / total); out.hot = rush ? 0.42 * kick + 0.12 : 0;
      // 바닥의 불 다섯 개가 남은 시간만큼 켜져 있다
      for (let i = 0; i < 5; i++) { const on = clamp(left / total * 5 - i, 0, 1), c = -PI / 2 + (i - 2) * 0.62 + PI / 2; fx('block', Math.cos(c) * 0.62, 0.045, Math.sin(c) * 0.62, [0.13, 0.07, 0.24], on > 0 ? (rush ? '#ff5a3c' : on < 1 && kick > 0 ? '#fff3c4' : HEX.gold) : '#7f93bd', [0, -c / RAD, 0]); }
    },
  });

  // ───────── 소품: 눈구덩이, 구르는 눈덩이 ─────────
  // 반지름 0.8 칸. 숨은 것은 살얼음 덮개(H)와 말뚝, 드러난 것은 파인 구멍(B)이다.
  // 덫. 몸통 뼈는 쓰지 않는다(줄이면 거기 달린 뼈가 모두 사라진다). L 구멍, H 덮개, X 메우는 눈.
  // 상대 것(pitFoe)은 테두리에 이빨이 돋아, 색을 못 갈라도 내 둥근 것과 모양으로 갈린다
  const pit = (id, foe) => define(id, {
    prop: true, flat: true, variant: foe, name: '눈구덩이', r: 0.8, top: 0.4, rig: { H: [0, 0, 0], A: [0, 0, 0], T: [0, 0, 0], X: [0, 0, 0], L: [0, 0, 0] }, xParent: 'B',
    build(k) {
      const disc = (r, y, n = 30) => new T.CylinderGeometry(r, r, 0.004, k.near ? n : 16).translate(0, y, 0);
      const rim = () => { k.add(disc(0.98, 0.006), 'P'); if (foe) for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; k.add(k.lathe([[0, 0], [0.17, 0], [0.09, 0.2], [0, 0.4]], 5), 'P', [Math.cos(a) * 0.95, 0.02, Math.sin(a) * 0.95], [0, -a / RAD, -82]); } };
      // 구멍: 가운데가 뒤로 치우친 동심원으로 깊이를 흉내 낸다
      k.on('L'); rim(); k.add(disc(0.78, 0.012), 'pitMid').add(disc(0.62, 0.02).translate(-0.06, 0, 0), 'pitDeep');
      for (let i = 0; i < 13; i++) { const a = i / 13 * PI * 2 + 0.2, r = 0.115 + hash(i + 2) * 0.075; k.add(k.ball(r, [1.25, 0.75, 1], 7).rotateY(-a - PI / 2), 'snow', [Math.cos(a) * 0.8, 0.035, Math.sin(a) * 0.8]); }
      for (const [x, z, a, y] of [[0.3, 0.34, 40, 0.09], [-0.34, -0.3, -30, 0.08]]) k.add(k.tube(0.028, 0.034, 0.5, 7), 'wood', [x, y, z], [0, a, 74]);
      // 덮개: 검은 구멍 위에 엇갈려 걸친 나뭇가지. 밟히기 전에도 덫으로 읽힌다
      // 내 것은 작고 옅게: 내 병사가 늘 그 위에 서 있어, 짙으면 내 병사가 걸린 것처럼 보인다
      k.on('H'); if (foe) { rim(); k.add(disc(0.8, 0.012), 'pitDeep'); } else k.add(disc(0.62, 0.006), 'pitMid').add(disc(0.54, 0.012), 'pitCover');
      const big = foe ? 0.92 : 0.36, gap = foe ? 0.4 : 0.24, thick = foe ? 0.105 : 0.06; for (const [q, y] of foe ? [[0, 0.05], [90, 0.09]] : [[0, 0.02], [90, 0.03]]) for (const o of [-gap, 0, gap]) { const l = Math.sqrt(big - o * o) * 2, a = (q + 38) * RAD; k.add(k.box(l, foe ? 0.05 : 0.02, thick, foe ? 0.02 : 0.008), foe ? 'wood' : 'woodLight', [o * Math.sin(a), y, o * Math.cos(a)], [0, a / RAD, 0]); }
      k.on('X').add(k.dome(0.78, [1, 0.12, 1], 11), 'snow', [0, 0.0, 0]); // 메울 때 차오르는 눈
    },
    pose(p, s, fx) {
      const open = clamp(s.open || 0, 0, 1), fill = clamp(s.fill || 0, 0, 1), k = EASE.back(open); size(p.L, open > 0 ? Math.max(0.03, k) : 0.001); size(p.H, open < 1 ? Math.max(0.001, 1 - open * 1.2) : 0.001); size(p.X, fill > 0.02 ? fill : 0.001); if (fill >= 1) size(p.root, 0.001);
      if (open > 0 && open < 1) for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; fx('puff', Math.cos(a) * (0.5 + open * 0.5), Math.sin(open * PI) * (0.3 + hash(i) * 0.4), Math.sin(a) * (0.5 + open * 0.5), 0.16 * (1 - open)); }
    },
  });
  pit('pit', false); pit('pitFoe', true);
  define('roller', {
    prop: true, name: '구르는 눈덩이', r: 0.8, top: 2, rig: { B: [0, 1, 0] },
    build(k) { k.on('B').add(k.ball(1, [1, 0.98, 1], 16), 'snow', [0, 1, 0]); for (let i = 0; i < 9; i++) { const y = 1 - (i + 0.5) / 4.5, r = Math.sqrt(1 - y * y), a = i * 2.4; k.add(k.ball(0.24, [1, 1, 1], 7), i % 3 ? 'paleIce' : 'snow', [Math.cos(a) * r * 0.86, 1 + y * 0.86, Math.sin(a) * r * 0.86]); } },
    pose(p, s, fx) { const d = s.dist || 0; p.B.rz = -d / ((s.radius || 0.8)) / RAD; for (let i = 0; i < 8; i++) { const k = (d * 0.9 + i / 8) % 1; fx('puff', -0.5 - k * 1.1, 0.08 + Math.sin(k * PI) * 0.3, (hash(i) - 0.5) * 1.5, 0.2 * (1 - k)); } },
  });

  const STAT = (id) => { const [a, b] = UNITS[id].lod; return { near: a.triangles, far: b.triangles, nearLine: a.lineTriangles, farLine: b.lineTriangles }; };
  const warm = (ids) => { for (const id of new Set(ids)) if (UNITS[id]) UNITS[id].lod; };
  return { UNITS, ORDER, TEAMS, warm, FOE_FOOT, HEX, BONES, define, createCrowd, heroOf, stat: STAT,
    kit: { key, span, squash, size, hash, burst, lob, EASE, beastRig, beastBody, gallop, beastRest, trail, plant, pin } }; // kit: 다른 모형 파일(models-sprout.js, models-fire.js)이 함께 쓰는 도구
})();
