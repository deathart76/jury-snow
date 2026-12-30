// 인간 진영의 이름 영웅 일곱의 모형과 몸짓. models.js 의 define 으로 등록한다. 그림만 있고 판정은 없다.
// 생김새는 docs/rts/human-names.md 11절을 따른다: 이름마다 머리색 하나, 표식색 하나, 한눈에 아는 표시 하나. 부대 색은 어깨 망토와 벙어리장갑이 맡는다.
// 축: 앞 +x, 위 +y, 오른쪽 +z. 원점은 발밑 가운데. models-human.js 다음에 읽는다.
// 전역 이름은 window.SnowHeroModels 다(core/skills-heroes.js 가 SnowHeroes 를 쓴다). 기사·우주리·베지·삭비의 평타는 붙어서 때리고, 단미·토랴몽·김앗씨는 눈덩이를 던진다. 망토는 기사만 두른다.
//
// ── 화면 본체가 부르는 법 ──
// 병종: hatHero, heroUju, heroDanmi, heroBeji, heroSakbi, heroTory, heroKim (crowd.add 의 type).
// 때리거나 놓는 순간(초)은 SnowModels.HIT_HEROES 에 있다. battle-info.js 의 HIT 에 합친다.
// 아래 함수는 모두 crowd.begin 과 crowd.end 사이에서 부른다. t 는 그 사건이 온 뒤의 초, 좌표는 화면의 (x, z) = 전장의 (x, y).
//
//  SnowHeroModels.look(u.type, u.heroOn) → { type, scale }  : 삭숭이·엄마가 켜진 동안의 모습. 매 프레임 type 과 scale 을 이것으로 넣는다.
//  비대위(u.heroOn === 'escort'): 매 프레임 SnowHeroModels.escort(crowd, { x, z, team, time, n, age, left, jumps })
//      age 켜진 뒤 초, left 남은 초, jumps: counter 사건마다 { n: 토끼 번호, x, z: 때린 적의 지금 자리, t: 사건 뒤 초 } (t < SnowHeroModels.JUMP_SEC 인 것만)
//      우주리 본인에게는 켜는 순간 clip 'skill'.
//  단밤투하: warn 사건 → clip 'skill'(t = 사건 뒤 초) + SnowHeroModels.band(crowd, { x, z, dx, dy, len, width, t, dur })  (t < dur 동안)
//      drop 사건 → SnowHeroModels.chestnut(crowd, { x, z, r, t, seed })  (t < SnowHeroModels.CHESTNUT_SEC 동안)
//  격겜빙의: blow 사건(n, last) → 베지에게 clip 'skill', t = SnowHeroModels.comboT(n, last, 사건 뒤 초). 맞는 쪽에는 SnowHeroModels.blow(crowd, { x, z, n, last, t })
//  삭숭이: on → clip 'skill'. hop 사건 → k = t / dur, 자리는 (x,y)→(tx,ty) 를 k 로 잇고 높이 y = SnowHeroModels.hopY(k), clip 'jump', t = k * 0.5
//  엄마: on → clip 'skill'. 켜진 동안 look() 이 힘이 오른 모습을 준다. "엄마는 강하다" 글은 화면 본체가 띄운다.
//  산나비: song 사건 → 김앗씨에게 clip 'skill'(t = 사건 뒤 초) + SnowHeroModels.song(crowd, { x, z, r, t }), 아군(ids)마다 SnowHeroModels.cheered(crowd, { x, z, t }),
//      적(foes)마다 SnowHeroModels.dulled(crowd, { x, z, t })   (t < SnowHeroModels.SONG_SEC 동안)
//  치명타: crit 사건 → SnowHeroModels.crit(crowd, { x, z, t })  (맞은 적의 자리, t < 0.6)
//  상시 둘레 버프(aura): SnowHeroModels.aura(crowd, { x, z, radius, time, kind: 'danmi' | 'tory' })
(() => {
  'use strict';
  const M = window.SnowModels, T = window.THREE; if (!M || !M.define || !M.kit || !T) return;
  const { key, span, squash, size, hash, burst, EASE } = M.kit, PI = Math.PI, RAD = PI / 180;
  const lerp = (a, b, k) => a + (b - a) * k;

  const S = 1.12; // 화면 본체가 영웅에게 1.5배를 더 곱하므로(battle-draw.js 의 HERO) 모형 자체는 병사보다 조금만 크게
  const SKIN = '#ffdcbc', NOSE = '#f3ad88', BOOT = '#7b553c', OAT = '#f1e5cc', WHITE = '#fffaf1', BLUSH = '#ff9db0';
  const at = (v) => v.map((a) => a * S);
  const LEGS = { FR: 'B', FL: 'B', W: 'B', S: 'H' };
  // 머리: 몸의 절반쯤 되는 큰 공. 볼이 통통하게 옆으로 조금 넓다
  const HC = [0.03, 0.885, 0], HR = 0.275, HS = [1, 0.96, 1.05];
  const onHead = (az, el, out = 1) => { const e = el * RAD, a = az * RAD; return [HC[0] + Math.cos(e) * Math.cos(a) * HR * HS[0] * out, HC[1] + Math.sin(e) * HR * HS[1] * out, HC[2] + Math.cos(e) * Math.sin(a) * HR * HS[2] * out]; };
  const cheeks = [-1, 1].map((q) => at(onHead(q * 47, -11)));
  const RIG = { B: [0, 0, 0], H: at([0, 0.62, 0]), E: at(onHead(0, 7, 0.95)), T: at([-0.02, 0.95, 0]), A: at([0, 0.55, 0.2]), L: at([0, 0.55, -0.2]), FR: at([0, 0.3, 0.105]), FL: at([0, 0.3, -0.105]), W: at([-0.1, 0.62, 0]), S: at([-0.08, 1.02, 0.2]), X: at([0.3, 0.6, 0.34]), cheeks };

  // ───────── 부품 ─────────
  const UP = new T.Vector3(0, 1, 0);
  const limb = (k, a, b, r, paint, r2 = r, n = 10) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = d.length() / 2;
    const g = k.lathe([[0, -h - r * 0.8], [r * 0.75, -h - r * 0.5], [r, -h + r * 0.2], [r2, h - r2 * 0.2], [r2 * 0.75, h + r2 * 0.5], [0, h + r2 * 0.8]], n);
    return k.add(g.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.normalize())), paint, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  };
  const mesh = (P, N, I, U) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); if (U) g.setAttribute('eye', new T.Float32BufferAttribute(U, 3)); g.setIndex(I); return g; };
  // 눈·볼·입은 머리 곡면을 그대로 따라가는 한 겹의 얇은 면이다(눈토끼 영웅과 같은 방법). 납작한 공을 붙이지 않으므로 옆에서 봐도 얼굴 밖으로 튀어나오지 않는다.
  // az·el 가운데(도), w·h 반 너비·반 높이(칸). kind 1 까만 눈, 2 색 눈
  const film = (k, paint, az, el, w, h, { kind = 0, lift = 0.004, puff = 0.006 } = {}) => {
    const n = k.near ? 28 : 14, rows = 3, P = [], N = [], U = [], I = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
      const q = i / rows, t = j / n * PI * 2, u = Math.cos(t) * q, v = Math.sin(t) * q, e = el * RAD + v * h / HR, a = az * RAD + u * w / HR / Math.cos(el * RAD), d = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], up = lift + puff * (1 - q * q);
      P.push(...d.map((x, m) => HC[m] + x * (HR * HS[m] + up))); N.push(...d); U.push(u, v, kind); if (i < rows) { const x = i * n + j, y = i * n + (j + 1) % n; I.push(x, y, x + n, y, y + n, x + n); }
    }
    return k.add(mesh(P, N, I, U), paint);
  };
  // 곡면을 따라가는 띠. pt(t: -1~1) → [az, el](도), wide 반 굵기(도)
  const stripe = (k, paint, pt, wide, lift = 0.005, n = 16) => {
    const P = [], N = [], I = [];
    for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, [a, e] = pt(t), p0 = pt(t - 0.02), p1 = pt(t + 0.02), l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), nx = -(p1[1] - p0[1]) / l, ny = (p1[0] - p0[0]) / l, w = wide * (Math.abs(t) > 0.9 ? 0.6 : 1);
      for (const m of [-1, 1]) { const q = (a + nx * m * w) * RAD, f = (e + ny * m * w) * RAD, d = [Math.cos(f) * Math.cos(q), Math.sin(f), Math.cos(f) * Math.sin(q)]; P.push(...d.map((x, j) => HC[j] + x * (HR * HS[j] + lift))); N.push(...d); } if (i < n) { const j = i * 2; I.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } }
    return k.add(mesh(P, N, I), paint);
  };
  // 얼굴: 낮게 놓인 작은 눈, 발그레한 볼, 점 같은 코, 작은 웃는 입. eyes 는 [오른쪽 눈(+z), 왼쪽 눈] 색, 없으면 까만 눈
  const face = (k, { eyes, mouth = 'smile', blush = BLUSH, patch, brow } = {}) => {
    k.on('H').add(k.ball(HR, HS, 17), SKIN, HC);
    [1, -1].forEach((s, i) => {
      k.on('E'); film(k, eyes ? eyes[i] + '!' : 'ink', s * 26, 7, eyes ? 0.063 : 0.058, eyes ? 0.086 : 0.08, { kind: eyes ? 2 : 1 });
      k.on('H'); film(k, blush + '!', s * 50, -8, 0.06, 0.037, { puff: 0.002 });
    });
    film(k, NOSE + '!', 0, -3, 0.016, 0.011, { puff: 0.007 });
    if (mouth === 'smile') stripe(k, 'ink', (t) => [t * 7.5, -15.5 + t * t * 3.4], 1.15);
    if (mouth === 'open') { film(k, 'mouth', 0, -15.5, 0.038, 0.022, { puff: 0.002 }); stripe(k, 'ink', (t) => [t * 8.2, -11.6 - t * t * 0.6], 0.9); }
    if (mouth === 'cat') stripe(k, 'ink', (t) => [t * 8.5, -13.5 - Math.abs(Math.sin(t * PI)) * 2.6], 1.0, 0.005, 24);
    if (mouth === 'tongue') { stripe(k, 'ink', (t) => [t * 8, -14.5 + t * t * 3.2], 1.1); film(k, 'tongue', 3, -18.6, 0.024, 0.024, { lift: 0.006, puff: 0.003 }); }
    if (mouth === 'flat') stripe(k, 'ink', (t) => [t * 5, -15.5 + t * 0.6], 1.05, 0.005, 6);
    if (brow) for (const s of [-1, 1]) stripe(k, brow + '!', (t) => [s * (26 + t * 7), 27.5 - t * t * 1.5], 1.5, 0.005, 6);
    if (patch && k.near) { const P = patch; stripe(k, '#f6d9b4!', (t) => [P * (41 + t * 6), -22 + t * 5], 2.6, 0.006, 6); stripe(k, '#c9844f!', (t) => [P * (41 + t * 2.2), -22 + t * 1.8], 2.3, 0.008, 4); } // 볼의 반창고
  };
  // ───────── 머리카락 ─────────
  // 매끈한 덮개 하나로 씌우지 않는다. (1) 정수리·뒤통수 덩어리 (2) 가르마에서 흘러내리는 굵은 앞머리 갈래 (3) 얼굴 옆을 감싸는 옆머리 (4) 저마다 다른 뒷머리, 넷으로 나눠 빚는다.
  // 갈래는 끝이 가늘어지고, 밝은 색과 한 단계 어두운 색을 번갈아 써서 결이 보인다.
  const tone = (hex, f) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f))).toString(16).padStart(2, '0')).join('');
  const HAIRC = [HC[0] - 0.012, HC[1] + 0.012, 0], HAIRR = HR * 1.07;
  const dirOf = (az, el) => { const e = el * RAD, a = az * RAD; return [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)]; };
  const sp = (az, el, lift = 0) => dirOf(az, el).map((d, i) => HAIRC[i] + d * (HAIRR + lift) * (i === 2 ? 1.04 : 1));
  // 머리 겉면에 붙인다: 조각의 +x 가 머리 바깥을 보도록 돌려 az·el 자리에 놓는다
  const pin = (k, g, paint, az, el, lift = 0) => { g.rotateZ(el * RAD).rotateY(-az * RAD); return k.add(g, paint, sp(az, el, lift)); };
  // 갈래 하나: 점들을 잇는 납작한 줄기. 단면은 머리 바깥쪽(c 에서 멀어지는 쪽)으로 얇고 옆으로 넓다. taper 는 길이를 따라가는 굵기 비율
  const tress = (k, paint, pts, { w = 0.07, th = 0.03, taper = [0.55, 1, 0.9, 0.1], c = HAIRC, steps = 9, round = 8, pole = false } = {}) => {
    const S_ = k.near ? steps : Math.max(4, Math.round(steps * 0.5)), R_ = k.near ? round : 5, curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), P = [], I = [], v = new T.Vector3(), side = new T.Vector3(), out = new T.Vector3();
    for (let i = 0; i <= S_; i++) {
      const u = i / S_, p = curve.getPoint(u), t = curve.getTangent(u), f = u * (taper.length - 1), a = Math.min(taper.length - 2, Math.floor(f)), s = lerp(taper[a], taper[a + 1], f - a);
      v.set(p.x - c[0], pole ? 0 : p.y - c[1], p.z - c[2]); if (v.lengthSq() < 1e-6) v.set(1, 0, 0); side.crossVectors(t, v).normalize(); out.crossVectors(side, t).normalize();
      for (let j = 0; j < R_; j++) { const q = j / R_ * PI * 2, x = Math.cos(q) * w * s, y = Math.sin(q) * th * (0.45 + 0.55 * s); P.push(p.x + side.x * x + out.x * y, p.y + side.y * x + out.y * y, p.z + side.z * x + out.z * y); }
    }
    for (let i = 0; i < S_; i++) for (let j = 0; j < R_; j++) { const a = i * R_ + j, b = i * R_ + (j + 1) % R_; I.push(a, a + R_, b, b, a + R_, b + R_); }
    for (let j = 1; j < R_ - 1; j++) { I.push(0, j, j + 1); const e = S_ * R_; I.push(e, e + j + 1, e + j); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return k.add(g, paint);
  };
  // 머리 곡면을 타고 from 에서 to 로 흐르는 갈래. [az, el]. bend 는 가운데를 옆으로 미는 각도, more 는 머리 밖으로 이어지는 점들
  const lock = (k, paint, from, to, { lift = 0.013, bend = 0, more = [], n = 4, tipIn = 0.006, root = -0.03, ...o } = {}) => {
    const a = dirOf(...from), b = dirOf(...to), pts = [];
    for (let i = 0; i <= n; i++) { const u = i / n, d = a.map((x, j) => lerp(x, b[j], u)), l = Math.hypot(...d), el = Math.asin(d[1] / l) / RAD, az = Math.atan2(d[2], d[0]) / RAD + bend * Math.sin(u * PI); pts.push(sp(az, el, i === 0 ? root : i === n && !more.length ? lift - tipIn : lift)); }
    return tress(k, paint + '!', [...pts, ...more], o);
  };
  // 정수리·뒤통수 덩어리. 이마는 드러나고(tilt 가 클수록 더), 옆과 뒤는 low 만큼 내려온다
  const scalp = (k, paint, { tilt = 42, low = 1.95, open = 2.5 } = {}) => {
    k.on('H').add(new T.SphereGeometry(HAIRR, k.near ? 22 : 10, k.near ? 12 : 6, PI + open / 2, PI * 2 - open, 0.3, low - 0.3).scale(1, 1, 1.04), paint, HAIRC);
    k.add(k.dome(HAIRR, [1, 1, 1.04], 13), paint, [HAIRC[0] - 0.006, HAIRC[1] + 0.004, 0], [0, 0, tilt]);
  };
  // 갈래 묶음. 줄마다 [from az, el, to az, el, 너비, 굽힘, 어두운 정도]. 뿌리는 정수리 덩어리에 깊이 묻히고 끝으로 갈수록 매끈하게 가늘어진다
  const BANG = [1, 0.82, 0.5, 0.06];
  const locks = (k, hex, list, o = {}) => list.forEach(([fa, fe, ta, te, w = 0.07, bend = 0, dark = 1]) => lock(k, dark === 1 ? hex : tone(hex, dark), [fa, fe], [ta, te], { w, bend, taper: BANG, ...o, ...(dark === 1 ? {} : { lift: 0.019, root: 0.004, taper: [0.3, 1, 0.6, 0.06] }) }));
  // 가르마: 정수리에 난 가는 골 하나. 위에서 내려다볼 때 머리 모양을 읽게 해 준다
  const part = (k, hex, from, to, dark = 0.84) => lock(k, tone(hex, dark), from, to, { w: 0.011, th: 0.012, lift: 0.002, tipIn: 0, taper: [0.5, 1, 1, 0.4], n: 5, steps: 8, round: 5 });
  // 머리 둘레로 드리운 한 장의 머리채(안팎 두 겹). pts 는 [반지름, 높이] 옆선, arc 는 뒤를 가운데로 한 너비(도)
  const drape = (k, paint, pts, arc, { bone = 'H', inner = tone(paint, 0.86), fray = 0 } = {}) => {
    const n = k.near ? 22 : 10, a = arc * RAD, make = (shrink, flip) => {
      const g = new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r - shrink, y)), n, PI * 1.5 - a / 2, a).scale(1, 1, 1.04);
      if (flip) { const i = g.index.array; for (let j = 0; j < i.length; j += 3) { const q = i[j]; i[j] = i[j + 1]; i[j + 1] = q; } const nm = g.attributes.normal; for (let j = 0; j < nm.count; j++) nm.setXYZ(j, -nm.getX(j), -nm.getY(j), -nm.getZ(j)); }
      return g;
    };
    // LatheGeometry 는 옆선이 위로 올라갈 때 바깥을 본다. 아래에서 위로 적은 옆선을 쓴다
    const outer = make(0, false); if (fray && k.near) { const q = outer.attributes.position, m = pts.length; for (let i = 0; i <= n; i++) q.setY(i * m, q.getY(i * m) + fray * Math.abs(Math.sin(i / n * a * 3.2))); outer.computeVertexNormals(); }
    return k.on(bone).add(outer, paint, [HAIRC[0], 0, 0]).add(make(0.02, true), inner + '!', [HAIRC[0], 0, 0]);
  };
  const SIDE = { w: 0.05, taper: [0.75, 1, 0.9, 0.1] };

  const hairUju = (k, H) => { // 트윈테일: 귀 높이에서 묶은 가느다란 두 꼬리가 바로 아래로 흘러내린다. 앞머리는 가운데에서 살짝 갈라진다
    scalp(k, H, { tilt: 44 }); part(k, H, [0, 50], [180, 40]);
    locks(k, H, [[-8, 62, -46, 12, 0.085, -6], [-4, 60, -17, 24, 0.06, -2], [5, 60, 16, 25, 0.06, 2], [8, 62, 45, 12, 0.085, 6]]);
    for (const z of [-1, 1]) {
      lock(k, H, [z * 56, 50], [z * 72, -24], SIDE);
      k.on('S'); tress(k, H, [[-0.05, 0.89, z * 0.26], [-0.05, 0.82, z * 0.345], [-0.035, 0.66, z * 0.365], [0.0, 0.5, z * 0.35], [0.03, 0.4, z * 0.31]], { w: 0.075, th: 0.058, taper: [0.7, 1, 0.9, 0.65, 0.08], c: [0, 0.7, 0], pole: true, steps: 12, round: 9 });
      k.on('H').add(k.ball(0.048, [1, 0.85, 0.8], 8), tone(H, 0.82), [-0.05, 0.875, z * 0.3]);
    }
  };
  const hairDanmi = (k, H) => { // 업라이트 포니테일: 정수리 뒤 높은 데서 하나로 묶어 솟았다가 S 자로 물결치며 떨어진다. 앞머리는 옆으로 비스듬히 넘긴다
    scalp(k, H, { tilt: 44 });
    locks(k, H, [[-26, 62, 45, 10, 0.09, 10], [-26, 60, 13, 23, 0.07, 6], [-30, 60, -16, 25, 0.055, 0], [-32, 62, -50, 10, 0.07, -5]]);
    for (const z of [-1, 1]) lock(k, H, [z * 58, 50], [z * 72, -24], SIDE);
    // 꼬리: 오른쪽 뒤로 기울어 솟았다가 S 자로 휘는 도형 하나
    const tail = Array.from({ length: 11 }, (_, i) => { const u = i / 10, rise = Math.sin(Math.min(1, u * 2.6) * PI / 2), wv = Math.sin(u * PI * 3) * 0.075 * Math.min(1, u * 2.2); return [-0.16 - rise * 0.15 + u * u * 0.12 + wv * 0.4, 1.09 + Math.sin(Math.min(1, u * 2.4) * PI) * 0.02 - Math.max(0, u - 0.1) * 0.8, 0.03 + rise * 0.2 + u * 0.27 + wv]; });
    k.on('S'); tress(k, H, tail, { w: 0.12, th: 0.09, taper: [0.3, 0.6, 0.9, 1, 0.9, 0.7, 0.45, 0.2, 0.02], c: [0, 0.9, 0], steps: 28, round: 10 });
    k.on('H').add(k.ring(0.05, 0.026, 12).rotateY(PI / 2), '#3a3162', [-0.17, 1.095, 0.035], [0, -20, 40]);
  };
  const xPin = (k) => { for (const q of [-1, 1]) pin(k, k.box(0.022, 0.03, 0.12, 0.01).rotateX(q * 42 * RAD), '#e4e8f2', -42, 42, 0.046); };
  const hairBeji = (k, H) => { // 긴 생머리. 가늘게 갈라진 앞머리가 눈썹까지 오고 옆머리는 턱선에서 층이 진다. 뒤는 등까지 한 장
    scalp(k, H, { tilt: 44 }); part(k, H, [0, 52], [180, 30], 1.5);
    locks(k, H, [[-8, 62, -47, 16, 0.062], [-5, 60, -26, 24, 0.055], [0, 60, -6, 27, 0.05], [4, 60, 14, 27, 0.05], [8, 62, 34, 22, 0.055], [10, 62, 50, 15, 0.058]]);
    for (const z of [-1, 1]) lock(k, H, [z * 54, 54], [z * 70, -34], { w: 0.07, taper: [0.7, 1, 1, 0.72], more: [[0.1, 0.665, z * 0.275]] }); // 턱선에서 뚝 끊긴 옆머리
    drape(k, H, [[0.3, 0.31], [0.335, 0.34], [0.34, 0.5], [0.31, 0.75], [0.27, 0.93]], 200, { bone: 'S', inner: tone(H, 0.8) });
  };
  const hairSakbi = (k, H) => { // 턱선에서 끝나는 풍성한 단발. 눈썹 위의 도톰한 앞머리, 끝은 바깥으로 살짝 뻗친다
    scalp(k, H, { tilt: 46, low: 2.25, open: 2.2 }); part(k, H, [0, 54], [180, 45]);
    locks(k, H, [[-8, 64, -45, 20, 0.09, -4], [-4, 62, -16, 29, 0.085], [5, 62, 15, 30, 0.085], [8, 64, 44, 21, 0.09, 4]], { taper: [1, 0.9, 0.7, 0.16] });
    for (const z of [-1, 1]) lock(k, H, [z * 50, 52], [z * 63, -26], { w: 0.085, taper: [0.9, 1, 0.9, 0.5, 0.08], more: [[0.1, 0.69, z * 0.265]] });
    drape(k, H, [[0.345, 0.655], [0.335, 0.685], [0.305, 0.735], [0.285, 0.8]], 252, { fray: 0.022 });
  };
  const hairTory = (k, H) => { // 조금 옆에서 가른 가르마로 이마가 보이고, 긴 앞머리가 얼굴 양옆으로 흘러내린다. 뒷머리는 왼쪽 목 옆에서 느슨하게 묶어 어깨 앞으로 늘어뜨린다
    scalp(k, H, { tilt: 50 }); part(k, H, [18, 56], [170, 50]);
    lock(k, H, [6, 66], [-64, 0], { w: 0.09, bend: -16, taper: [1, 0.9, 0.7, 0.4, 0.06], more: [[0.1, 0.72, -0.265]] }); lock(k, H, [10, 62], [-30, 27], { w: 0.05, bend: -4, taper: BANG });
    lock(k, H, [26, 64], [64, 0], { w: 0.085, bend: 8, taper: [1, 0.9, 0.7, 0.4, 0.06], more: [[0.1, 0.72, 0.265]] }); lock(k, H, [24, 60], [42, 27], { w: 0.045, bend: 3, taper: BANG });
    k.on('S'); tress(k, H, [[-0.12, 0.8, -0.2], [-0.04, 0.72, -0.34], [0.09, 0.6, -0.37], [0.17, 0.44, -0.31]], { w: 0.11, th: 0.085, taper: [0.6, 1, 0.95, 0.7, 0.08], c: [0, 0.6, 0], steps: 14, round: 10 });
    k.on('H').add(k.ball(0.062, [0.9, 0.9, 0.9], 8), '#2f8fd0', [-0.085, 0.775, -0.27]);
  };
  const hairKim = (k, H) => { // 비니 밑으로 갈라진 앞머리가 눈 위까지 내려온다. 얼굴 옆에 가는 옆머리, 뒤로는 날개뼈까지 오는 생머리
    scalp(k, H, { tilt: 40 });
    locks(k, H, [[-30, 50, -46, 17, 0.06], [-14, 52, -24, 25, 0.055], [-2, 52, -3, 27, 0.055], [12, 52, 20, 25, 0.055], [30, 50, 47, 16, 0.06]], { n: 3 });
    for (const z of [-1, 1]) { k.on('H'); lock(k, H, [z * 58, 40], [z * 71, -30], { w: 0.045, taper: [0.8, 1, 1, 0.8, 0.1], more: [[0.07, 0.62, z * 0.3], [0.08, 0.5, z * 0.285]] }); } // 어깨 앞으로 내려오는 옆머리
    drape(k, H, [[0.29, 0.47], [0.32, 0.5], [0.325, 0.62], [0.3, 0.8], [0.27, 0.93]], 190, { bone: 'S' });
  };

  const legs = (k, { pants = WHITE, boot = BOOT } = {}) => {
    for (const [n, s] of [['FR', 1], ['FL', -1]]) k.on(n).add(k.tube(0.086, 0.09, 0.22, 10), pants, [0, 0.21, s * 0.105]).add(k.ball(0.1, [1.32, 0.8, 1.02], 9), boot, [0.032, 0.08, s * 0.105]);
  };
  // 윗몸: 아래가 동그랗게 퍼지는 겨울 외투. hem 은 밑단 줄의 색
  const BELLY = [[0, 0.24], [0.235, 0.245], [0.283, 0.285], [0.288, 0.335], [0.268, 0.42], [0.225, 0.525], [0.16, 0.61], [0, 0.63]];
  const coat = (k, paint, hem) => { k.on('B').add(k.lathe(BELLY, 18), paint); if (hem) k.add(k.flatRing(0.281, 0.03, 22), hem, [0, 0.287, 0]); };
  // 외투 앞면의 자리(무늬를 붙일 곳). y 높이, z 옆
  const onBelly = (y, z = 0, out = 0) => { let r = 0.2; for (let i = 1; i < BELLY.length; i++) if (y <= BELLY[i][1]) { const a = BELLY[i - 1], b = BELLY[i]; r = lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])); break; } return [Math.sqrt(Math.max(0, r * r - z * z)) + out, y, z]; };
  // 팔과 벙어리장갑. 장갑은 부대 색이다
  const arm = (k, side, to, sleeve, mitt = 'P') => { k.on(side > 0 ? 'A' : 'L'); limb(k, [0, 0.55, side * 0.2], to, 0.082, sleeve, 0.074); return k.add(k.ball(0.086, [1.05, 1, 1], 9), mitt, [to[0] * 1.2, to[1] + (to[1] - 0.55) * 0.2, to[2] + (to[2] - side * 0.2) * 0.2]); };
  // 부대 색 짧은 망토: 어깨에 얹은 깃과 등 뒤로 내려오는 안팎 두 겹의 천. 턱 아래에 있어 얼굴을 가리지 않는다
  const cape = (k, len = 0.3) => {
    const n = k.near ? 16 : 8, arc = 170 * RAD, pts = [[0.385, len], [0.37, len + 0.09], [0.32, 0.46], [0.25, 0.56], [0.17, 0.625]];
    const sheet = (shrink, flip) => {
      const g = new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r - shrink, y)), n, PI * 1.5 - arc / 2, arc).scale(1.05, 1, 1.06);
      if (flip) { const i = g.index.array; for (let j = 0; j < i.length; j += 3) { const a = i[j]; i[j] = i[j + 1]; i[j + 1] = a; } const nm = g.attributes.normal; for (let j = 0; j < nm.count; j++) nm.setXYZ(j, -nm.getX(j), -nm.getY(j), -nm.getZ(j)); }
      return g;
    };
    k.on('W').add(sheet(0, false), 'P', [-0.03, 0, 0]).add(sheet(0.016, true), 'Pdark', [-0.03, 0, 0]);
    k.on('B').add(k.lathe([[0.225, 0.535], [0.245, 0.545], [0.235, 0.575], [0.17, 0.632], [0.1, 0.648]], 18), 'P');
  };
  // 부대 색 깃: 어깨에 얹은 짧고 둥근 케이프. 망토가 없는 여섯이 두른다
  const collar = (k, out = 0) => {
    k.on('B').add(k.ring(0.168, 0.046, 22).rotateX(PI / 2).scale(1, 0.72, 1), 'P', [0, 0.612, 0]).add(k.ball(0.05, [1, 0.9, 1.1], 7), 'P', [-0.2 - out, 0.61, 0.01]);
    k.on('W'); tress(k, 'P', [[-0.2 - out, 0.61, 0.03], [-0.27 - out, 0.52, 0.06], [-0.3 - out, 0.4, 0.085]], { w: 0.052, th: 0.02, taper: [0.8, 1, 1, 0.85], c: [0, 0.5, 0], pole: true, steps: 6, round: 6 });
    tress(k, 'Pdark', [[-0.2 - out, 0.61, -0.01], [-0.26 - out, 0.53, -0.04], [-0.285 - out, 0.45, -0.055]], { w: 0.046, th: 0.02, taper: [0.8, 1, 1, 0.85], c: [0, 0.5, 0], pole: true, steps: 5, round: 6 });
  };
  // 납작한 무늬 조각(앞을 보는 판). 외투 앞이나 머리에 붙인다
  const STAR = (R) => Array.from({ length: 10 }, (_, i) => { const a = PI / 2 + i * PI / 5, r = i % 2 ? R * 0.56 : R; return [Math.cos(a) * r, Math.sin(a) * r]; });

  // ───────── 함께 쓰는 동작 ─────────
  const run = (p, time, { period = 0.38, swing = 46, hop = 0.07, lean = 10, arms = 34, sway = 4 } = {}) => {
    const a = time / period * PI * 2, s = Math.sin(a), B = p.B;
    p.FR.rz += s * swing; p.FL.rz -= s * swing; p.A.rz -= s * arms; p.L.rz += s * arms;
    B.y += Math.abs(s) * hop; B.rz -= lean; B.rx += Math.cos(a) * sway; p.H.rz += lean * 0.7; p.W.rz -= 13 + Math.abs(s) * 9; p.S.rz -= 16 + Math.abs(s) * 8; p.S.rx += Math.cos(a) * 8;
  };
  const kick = (fx, time, period, x) => { for (let i = 0; i < 2; i++) { const k = (time / period * 2 + i / 2) % 1; fx('puff', x - k * 0.35, 0.05 + Math.sin(k * PI) * 0.09, (i % 2 ? 1 : -1) * 0.14, 0.1 * (1 - k)); } };
  // 쓰러짐: 엉덩방아를 찧고 뒤로 벌렁 누워 팔다리를 파닥인다. 눈가루에 덮여 사라진다
  const faint = (p, t, s, fx) => {
    const lie = key(t, [[0.06, 0], [0.34, 1, 'in']]), wave = Math.sin(t * 12) * span(t, 0.42, 0.5) * (1 - span(t, 0.88, 0.98)), B = p.B;
    B.rz += lie * 84; B.x += lie * 0.5; B.y += lie * 0.3 + key(t, [[0, 0], [0.15, 0.2, 'out'], [0.34, 0, 'in'], [0.41, 0.06, 'out'], [0.5, 0, 'in']]);
    p.A.rx -= lie * (62 + wave * 24); p.L.rx += lie * (62 + wave * 24); p.FR.rx -= lie * (13 + wave * 13); p.FL.rx += lie * (13 + wave * 13); p.E.sy = 0.2; p.E.sz = 1.25;
    if (t > 0.42 && t < 1.0) for (let i = 0; i < 3; i++) { const c = t * 5 + i * PI * 2 / 3; fx('star', -0.8 + Math.cos(c) * 0.3, 0.95 + Math.sin(c * 2) * 0.03, Math.sin(c) * 0.3, 0.1 * span(t, 0.42, 0.54), M.HEX.gold, [0, -c / RAD + 90, 0]); }
    burst(fx, t, 0.33, 0.65, -0.3, 0.06, 0, 10, 0.7, 0.15); size(p.root, Math.max(0.001, 1 - EASE.in(span(t, 1.04, 1.26)))); burst(fx, t, 1.0, 1.38, -0.4, 0.12, 0, 13, 0.8, 0.2);
  };
  // 평타: 눈덩이를 던진다. 놓는 때는 0.2초
  const attack = (p, t, s, fx) => {
    p.A.rz += key(t, [[0, 0], [0.13, 128, 'out'], [0.21, -46, 'in'], [0.38, -40], [0.6, 0]]); p.A.ry += key(t, [[0.13, 0], [0.21, 24, 'in'], [0.38, 20], [0.6, 0]]); p.L.rz += key(t, [[0, 0], [0.13, 60, 'out'], [0.21, -30, 'in'], [0.6, 0]]);
    p.B.ry += key(t, [[0, 0], [0.13, -34, 'out'], [0.21, 28, 'in'], [0.4, 22], [0.6, 0]]); p.B.rz += key(t, [[0, 0], [0.13, 14, 'out'], [0.21, -22, 'in'], [0.6, 0]]); p.B.x += key(t, [[0, 0], [0.13, -0.08, 'out'], [0.21, 0.14, 'in'], [0.6, 0]]);
    p.FL.rz += key(t, [[0, 0], [0.13, 30, 'out'], [0.21, 22], [0.6, 0]]); p.FR.rz += key(t, [[0, 0], [0.21, -28, 'in'], [0.6, 0]]);
    if (t > 0.08 && t < 0.2) fx('ball', -0.15, 1.15, 0.36, 0.13);
    if (s.demo && t >= 0.2 && t < 0.55) { const k = span(t, 0.2, 0.55); fx('ball', 0.5 + 2.2 * k, lerp(1.1, 0.15, k) + Math.sin(k * PI) * 0.15, 0.25 * (1 - k), 0.13); }
  };
  const jump = (p, t) => { const k = span(t, 0, 0.5), up = Math.sin(k * PI); p.FR.rz += up * 46; p.FL.rz += up * 18; p.A.rz += up * 70; p.L.rz += up * 96; p.B.rz -= up * 14; p.W.rz -= up * 46; p.S.rz -= up * 30; squash(p.B, key(t, [[0, 0.9], [0.1, 1.07], [0.42, 1], [0.5, 0.88]])); };
  // 반투명 둥근 바닥빛
  const floor = (fx, x, z, r, hex, a, firm = 0.7) => fx('zone', x, 0, z, r, hex, [a, 0, firm]);

  const COMBO = [0.14, 0.34, 0.54, 0.76, 1.08]; // 격겜빙의: 주먹, 주먹, 발, 발, 마지막 한 방
  // 음표: 동그란 머리, 대, 꼬리
  function note(fx, x, y, z, s, hex) { fx('ball', x, y, z, [0.085 * s, 0.065 * s, 0.085 * s], hex); fx('block', x, y + 0.13 * s, z + 0.065 * s, [0.028 * s, 0.26 * s, 0.028 * s], hex); fx('block', x, y + 0.24 * s, z + 0.12 * s, [0.028 * s, 0.05 * s, 0.12 * s], hex, [28, 0, 0]); }

  // 병종 하나의 공통 틀
  const HIT = {};
  const hero = (id, spec) => {
    const { wear, hit = { attack: 0.2, skill: 0.4 }, cloak, scarfOut = 0, ...rest } = spec; HIT[id] = hit;
    M.define(id, {
      r: 0.42, top: 1.5, feet: false, extra: LEGS, rig: { ...RIG }, attack, jump, faint,
      move(p, time, s, fx) { run(p, time, { period: 0.38 }); kick(fx, time, 0.38, -0.2); },
      build(k) { k.at([0, 0, 0], S); if (cloak) cape(k); else collar(k, scarfOut); wear(k); },
      ...rest,
      dur: { attack: 0.6, skill: 1.2, die: 1.4, jump: 0.5, ...(spec.dur || {}) },
    });
  };
  // 같은 몸을 쓰는 켜진 모습용. lod 는 읽으면 덩어리를 만들어 버리므로 빼고 옮긴다
  const same = (id) => { const u = M.UNITS[id]; return Object.fromEntries(Object.keys(u).filter((k) => k !== 'lod').map((k) => [k, u[k]])); };
  const hideX = (p) => size(p.X, 0.001);

  // ───────── 우주리: 연분홍 단발, 파랑·초록 눈, 발그레한 볼, 별 ─────────
  const UJU = '#ffd0da', BERRY = '#cf4f78';
  hero('heroUju', {
    name: '우주리', job: '아주 빠르게 뛰어들어 토끼 호위를 부른다', line: '파랑과 초록, 두 빛깔 눈의 아이', look: '연분홍 단발, 파랑·초록 눈, 발그레한 볼, 흰 외투에 산딸기색 별', skillName: '비대위',
    period: 0.28,
    wear(k) {
      legs(k, { pants: '#f7b7c6', boot: BERRY }); coat(k, WHITE, BERRY);
      face(k, { eyes: ['#2f7bff', '#2fbf4f'], blush: '#ff8fa9', mouth: 'cat' });
      hairUju(k, UJU);
      k.on('B').add(k.plate(STAR(0.082), 0.03), BERRY, onBelly(0.4, 0, 0.004), [0, 0, -8]); // 배의 별
      arm(k, 1, [0.14, 0.38, 0.31], WHITE); arm(k, -1, [0.14, 0.38, -0.31], WHITE);
    },
    move(p, time, s, fx) { run(p, time, { period: 0.27, swing: 54, hop: 0.08, lean: 19, arms: 20 }); p.A.rz -= 46; p.L.rz -= 46; kick(fx, time, 0.27, -0.22); for (let i = 0; i < 2; i++) { const k = (time * 4 + i / 2) % 1; fx('rope', -0.4 - k * 0.5, 0.45 + i * 0.35, (i ? -1 : 1) * 0.25, [0.45 * (1 - k), 0.035, 0.035], '#ffffff'); } },
    attack(p, t, s, fx) { strike(p, t, s, fx, { arm: 'A', wind: 30, hit: 0, twist: 20, both: true }); p.B.y += key(t, [[0, 0], [0.1, 0.1, 'out'], [0.2, 0, 'in']]); }, // 깡충 뛰며 내지르는 토끼 펀치
    skill(p, t, s, fx) { // 비대위: 한 손을 번쩍 들어 토끼를 부른다
      const up = key(t, [[0, 0], [0.18, 1, 'back'], [0.9, 1], [1.2, 0]]); p.A.rz += up * 160; p.A.rx -= up * 14; p.L.rz += up * 40; p.L.rx += up * 40; p.H.rz += up * 9; p.B.y += Math.max(0, Math.sin(span(t, 0.05, 0.4) * PI)) * 0.2; p.FL.rz += up * 16; p.FR.rz -= up * 14;
      burst(fx, t, 0.35, 0.8, 0, 0.2, 0, 12, 1.0, 0.18);
    },
  });
  const BOLT = [[0.02, 0.13], [-0.075, -0.015], [-0.015, -0.015], [-0.04, -0.13], [0.075, 0.03], [0.012, 0.03], [0.06, 0.13]];
  const HEARTS = (R, flip = 1) => Array.from({ length: 20 }, (_, i) => { const t = i / 20 * PI * 2; return [R * Math.pow(Math.sin(t), 3), flip * R * (0.8125 * Math.cos(t) - 0.3125 * Math.cos(2 * t) - 0.125 * Math.cos(3 * t) - 0.0625 * Math.cos(4 * t))]; });
  // 스페이드: 뒤집은 하트에 작은 받침
  const SPADE = (R) => { const h = HEARTS(R, -1), i = h.reduce((b, p, j) => (p[1] < h[b][1] - 1e-9 || (Math.abs(p[1] - h[b][1]) < 1e-9 && p[0] > h[b][0]) ? j : b), 0); return [...h.slice(0, i + 1), [R * 0.1, -R * 0.75], [R * 0.34, -R * 1.12], [-R * 0.34, -R * 1.12], [-R * 0.1, -R * 0.75], ...h.slice(i + 1)]; };
  // 붙어서 때리는 평타. 닿는 때는 0.2초. arm 은 주로 쓰는 팔
  const strike = (p, t, s, fx, { arm = 'A', wind = 70, hit = -30, twist = 26, both = false } = {}) => {
    const o = arm === 'A' ? p.L : p.A, q = arm === 'A' ? 1 : -1, a = p[arm];
    a.rz += key(t, [[0, 0], [0.12, wind, 'out'], [0.2, hit + 96, 'in'], [0.34, hit + 86], [0.6, 0]]); a.x += key(t, [[0.12, 0], [0.2, 0.2, 'in'], [0.34, 0.16], [0.6, 0]]);
    if (both) { o.rz += key(t, [[0, 0], [0.12, 96, 'out'], [0.34, 80], [0.6, 0]]); o.x += key(t, [[0, 0], [0.12, 0.16, 'out'], [0.2, 0, 'in']]); } else o.rz += key(t, [[0, 0], [0.12, 30], [0.2, -20, 'in'], [0.6, 0]]);
    p.B.ry += q * key(t, [[0, 0], [0.12, -twist, 'out'], [0.2, twist, 'in'], [0.36, twist * 0.8], [0.6, 0]]); p.B.rz += key(t, [[0, 0], [0.12, 8, 'out'], [0.2, -15, 'in'], [0.6, 0]]); p.B.x += key(t, [[0, 0], [0.12, -0.05], [0.2, 0.17, 'in'], [0.6, 0]]);
    p.FR.rz += key(t, [[0, 0], [0.2, -24, 'in'], [0.6, 0]]); p.FL.rz += key(t, [[0, 0], [0.2, 28, 'in'], [0.6, 0]]); squash(p.B, key(t, [[0, 1], [0.12, 1.05], [0.21, 0.93, 'in'], [0.6, 1]]));
    const k = span(t, 0.19, 0.4); if (k > 0 && k < 1) fx('wave', 0.78, 0.62, q * 0.12, [0.12 + k * 0.3, 1.2 * (1 - k), 0.12 + k * 0.3], '#ffffff', [0, 0, -80]); burst(fx, t, 0.19, 0.45, 0.8, 0.5, q * 0.12, 6, 0.3, 0.09);
  };

  // ───────── 기사: 둥근 투구를 쓴 꼬마 기사. 부대 색 투구 깃과 망토, 깃발, 나무 칼 ─────────
  const MAIL = '#93a0c0';
  hero('hatHero', {
    name: '기사', job: '깃발을 들고 부대를 이끈다', line: '"여기야!" 하고 깃발을 세우는 꼬마 기사', look: '얼굴이 훤히 보이는 둥근 쇠 투구와 부대 색 깃, 쇠 갑옷, 부대 색 망토와 깃발, 나무 칼', skillName: '깃발 꽂기',
    top: 1.72, xParent: 'A', cloak: true, dur: { skill: 1.2 }, rig: { ...RIG, X: at([0.14, 1.34, 0.4]) },
    wear(k) {
      legs(k, { pants: '#6f7c9c', boot: 'metal' }); coat(k, 'metal'); k.on('B').add(k.flatRing(0.283, 0.028, 22), 'gold', [0, 0.287, 0]);
      face(k, { mouth: 'open', brow: '#8a5a40' });
      k.on('H'); for (const [az, el] of [[-32, 27], [-11, 31], [11, 31], [32, 27]]) pin(k, k.ball(0.08, [0.4, 0.6, 1.0], 8), '#8a5a40', az, el, -0.024); // 투구 밑으로 나온 앞머리
      // 투구: 둥근 쇠 투구와 금테. 얼굴은 훤히 보이고 옆과 뒤는 목까지 내려온다
      const hc = [HC[0] - 0.02, HC[1] + 0.03, 0], R = HR * 1.17;
      k.on('T').add(k.dome(R, [1, 1, 1.04], 18), '#aab8d4', hc, [0, 0, 22]).add(k.ball(0.04, [1, 0.5, 1.3], 6), '#dfe8f7!', [hc[0] + 0.09, hc[1] + R * 0.93, 0.07], [0, 0, -18]).add(k.ring(R * 1.01, 0.03, 26).rotateX(PI / 2).scale(1, 1, 1.04), 'gold', [hc[0], hc[1] + 0.004, 0], [0, 0, 22]);
      k.on('H').add(new T.SphereGeometry(R * 0.97, k.near ? 20 : 9, k.near ? 12 : 6, PI + 1.2, PI * 2 - 2.4, 0.5, 1.6).scale(1, 1, 1.04), '#aab8d4', hc);
      k.on('T').add(k.sweep([[-0.01, 1.2, 0], [-0.04, 1.37, 0], [-0.17, 1.42, 0], [-0.3, 1.3, 0]], [0.04, 0.08, 0.075, 0.02], { steps: 9, round: 10 }), 'P'); // 투구 깃
      arm(k, -1, [0.15, 0.4, -0.31], 'metal', '#6f7c9c'); limb(k, [0.2, 0.41, -0.345], [0.56, 0.7, -0.36], 0.036, 'woodLight', 0.026, 8).add(k.box(0.04, 0.05, 0.17, 0.014), 'wood', [0.27, 0.465, -0.35], [0, 0, 38]); // 왼손의 나무 칼
      arm(k, 1, [0.14, 0.48, 0.36], 'metal', '#6f7c9c'); limb(k, [0.16, 0.2, 0.4], [0.14, 1.5, 0.4], 0.025, 'wood', 0.022, 8).add(k.ball(0.055, [1, 1, 1], 8), 'gold', [0.14, 1.53, 0.4]); // 오른손의 깃발
      k.on('X').add(k.box(0.44, 0.28, 0.035, 0.014), 'P', [-0.09, 1.33, 0.4]).add(k.box(0.44, 0.04, 0.042, 0.012), 'trim', [-0.09, 1.21, 0.4]).add(k.ball(0.065, [1, 1, 0.45], 9), 'trim', [-0.08, 1.35, 0.4]);
    },
    always(p, time) { p.X.ry += Math.sin(time * 4) * 12; },
    attack(p, t, s, fx) { strike(p, t, s, fx, { arm: 'L', wind: 95, hit: -128, twist: 30 }); const k = span(t, 0.15, 0.3); if (k > 0 && k < 1) fx('wave', 0.6, 0.55, -0.1, [0.5 + k * 0.4, 1.2 * (1 - k), 0.5 + k * 0.4], '#ffffff', [0, 0, -20]); }, // 나무 칼을 크게 휩쓴다
    skill(p, t, s, fx) { // 깃발을 높이 들었다가 땅에 쿵 꽂는다
      const up = key(t, [[0, 0], [0.2, 1, 'out'], [0.32, 1], [0.4, -0.25, 'in'], [0.95, -0.25], [1.2, 0]]); p.A.y += up * 0.26; p.A.x += key(t, [[0.3, 0], [0.4, 0.12, 'in'], [0.95, 0.12], [1.2, 0]]); p.L.rz += Math.max(0, up) * 100; p.B.y += Math.max(0, Math.sin(span(t, 0.05, 0.38) * PI)) * 0.16; p.H.rz += Math.max(0, up) * 12; squash(p.B, key(t, [[0.36, 1], [0.42, 0.9, 'in'], [0.6, 1.04], [0.75, 1]]));
      burst(fx, t, 0.39, 0.7, 0.3, 0.08, 0.4, 9, 0.5, 0.13); if (t > 0.4 && t < 1.15) { const k = span(t, 0.4, 1.15); floor(fx, 0, 0, 0.5 + k * 1.3, '#ffffff', 0.4 * (1 - k)); }
    },
  });

  // ───────── 단미: 옆으로 높게 묶은 분홍 머리, 스페이드 핸드백 ─────────
  const DAN = '#f6bcc4', NAVY = '#3a3162', PETAL = '#ffe3e8';
  hero('heroDanmi', {
    name: '단미', job: '둘레의 아군을 북돋우고 밤을 떨어뜨린다', line: '분홍 머리를 옆으로 높게 묶었다', look: '옆으로 높게 묶은 분홍 머리, 남색 원피스 외투, 스페이드가 그려진 핸드백', skillName: '단밤투하',
    rig: { ...RIG, S: at([-0.04, 1.08, 0.2]), X: at([0.12, 0.4, -0.31]) }, xParent: 'L',
    wear(k) {
      legs(k, { pants: WHITE, boot: NAVY });
      // 원피스 외투: 허리가 잘록하고 치맛단이 넓게 퍼진다
      k.on('B').add(k.lathe([[0, 0.25], [0.3, 0.25], [0.335, 0.275], [0.31, 0.33], [0.215, 0.45], [0.21, 0.53], [0.16, 0.61], [0, 0.63]], 20), NAVY).add(k.flatRing(0.327, 0.026, 24), PETAL, [0, 0.272, 0]).add(k.flatRing(0.213, 0.022, 18), PETAL, [0, 0.455, 0]);
      face(k, { mouth: 'smile', eyes: ['#8a5530', '#8a5530'] });
      hairDanmi(k, DAN);
      arm(k, 1, [0.14, 0.38, 0.31], NAVY); arm(k, -1, [0.14, 0.38, -0.31], NAVY);
      // 핸드백: 흰 가방에 분홍 스페이드, 그 안의 밝은 하트
      k.on('X').add(k.box(0.14, 0.18, 0.21, 0.05), WHITE, [0.17, 0.19, -0.34]).add(k.ring(0.066, 0.015, 12, PI).rotateY(PI / 2), NAVY, [0.17, 0.28, -0.34]);
      k.add(k.plate(SPADE(0.058), 0.02), '#ee8fa0', [0.245, 0.2, -0.34]); if (k.near) k.add(k.plate(HEARTS(0.024, -1), 0.012), '#fff1f3!', [0.258, 0.2, -0.34]);
    },
    always(p, time) { p.S.rx += Math.sin(time * 2.2) * 4; p.S.rz += Math.sin(time * 1.7) * 3; p.X.rz += Math.sin(time * 2.6) * 5; },
    move(p, time, s, fx) { run(p, time, { period: 0.38 }); p.S.rx = 0; p.S.rz = -7 + Math.sin(time / 0.38 * PI * 2 - 1.2) * 3; kick(fx, time, 0.38, -0.2); }, // 꼬리는 뿌리만 조금 뒤로 젖혀지고 한 박자 늦게 따라온다
    skill(p, t, s, fx) { // 단밤투하: 두 팔을 머리 위로 올렸다가 앞으로 내리뻗는다. 0.4초에 떨어지기 시작
      const up = key(t, [[0, 0], [0.24, 1, 'out'], [0.34, 1], [0.42, 0, 'in']]), go = key(t, [[0.34, 0], [0.42, 1, 'in'], [0.85, 1], [1.2, 0]]);
      p.A.rz += up * 165 + go * 92; p.L.rz += up * 165 + go * 92; p.A.rx -= up * 16; p.L.rx += up * 16; p.B.rz += up * 14 - go * 18; p.H.rz += up * 14; p.B.y += Math.max(0, up) * 0.14; p.FL.rz += go * 24; p.FR.rz -= go * 22; p.S.rz += key(t, [[0, 0], [0.3, -6], [0.5, 5], [0.9, 2], [1.2, 0]]);
      if (t < 0.4) { const g = Math.max(0, up); fx('ball', -0.05, 1.75 + g * 0.2, 0, [0.14 * g, 0.12 * g, 0.14 * g], '#8a4a24'); fx('ball', -0.05, 1.66 + g * 0.2, 0, [0.1 * g, 0.04 * g, 0.1 * g], '#e9c28c'); }
    },
  });

  // ───────── 베지: 검은 긴 머리와 노란 번개 ─────────
  const BLACK = '#33323c', BOLTY = '#ffd21f', JUMPER = '#4b4d68';
  // 격겜빙의: 격투 게임의 콤보 한 벌. 주먹 → 앞차기 → 뒤돌려차기 → 날아서 내려찍기 → 업어치기. 닿는 때는 COMBO. 별은 쓰지 않고 바람 고리와 눈가루만 낸다
  const combo = (p, t, s, fx) => {
    const hit = (a, lead = 0.1, hold = 0.07) => key(t, [[a - lead, 0], [a - lead * 0.4, -0.3], [a, 1, 'in'], [a + hold, 0.8], [a + hold + 0.08, 0]]);
    const punch = hit(COMBO[0]), front = hit(COMBO[1]), back = hit(COMBO[2]), stomp = hit(COMBO[3], 0.14, 0.05), fling = hit(COMBO[4], 0.2, 0.2);
    // 주먹: 오른손을 곧게 뻗는다
    p.A.rz += punch * 100; p.A.x += punch * 0.28; p.B.ry += punch * 30; p.L.rz += Math.abs(punch) * 40;
    // 앞차기
    p.FR.rz += front * 100; p.B.rz += front * 16; p.A.rz += Math.abs(front) * 40; p.L.rz += Math.abs(front) * 60;
    // 뒤돌려차기: 한 바퀴 돌며 왼발을 뻗는다
    p.B.ry += key(t, [[COMBO[2] - 0.14, 0], [COMBO[2] + 0.02, 360, 'io'], [COMBO[2] + 0.021, 0]]); p.FL.rz += Math.max(0, back) * 96; p.B.rz += Math.max(0, back) * 22; p.A.rx -= Math.max(0, back) * 50; p.L.rx += Math.max(0, back) * 50;
    // 날아서 내려찍기: 높이 뛰어 두 발로 찍는다
    p.B.y += key(t, [[COMBO[3] - 0.16, 0], [COMBO[3] - 0.06, 0.5, 'out'], [COMBO[3], 0.06, 'in'], [COMBO[3] + 0.08, 0]]); p.FR.rz += Math.max(0, stomp) * 70; p.FL.rz += Math.max(0, stomp) * 70; p.A.rz += Math.abs(stomp) * 130; p.L.rz += Math.abs(stomp) * 130; p.B.rz -= Math.max(0, stomp) * 12; squash(p.B, 1 - Math.max(0, hit(COMBO[3] + 0.03, 0.03, 0.04)) * 0.14);
    // 업어치기: 두 손으로 잡고 등을 돌려 허리를 숙이며 어깨 너머로 메친다
    const grab = key(t, [[0.84, 0], [0.92, 1, 'out'], [1.3, 1], [1.5, 0]]), turn = key(t, [[0.9, 0], [1.0, 1, 'io'], [1.28, 1], [1.46, 0, 'io']]), bow = Math.max(0, fling);
    p.A.rz += grab * (95 + turn * 60) - bow * 120; p.L.rz += grab * (95 + turn * 60) - bow * 120; p.B.ry += turn * 180; p.B.rz += turn * 12 - bow * 44; p.B.y += key(t, [[0.96, 0], [1.03, 0.1, 'out'], [1.1, -0.04, 'in'], [1.3, 0]]); p.FR.rx -= turn * 14; p.FL.rx += turn * 14;
    p.B.x += key(t, [[0, 0], [0.14, 0.08], [0.54, 0.14], [0.76, 0.26], [1.08, 0.2], [1.5, 0]]); p.S.rz += -Math.max(0, back) * 20 - bow * 30;
    const spot = [[0.75, 0.88, 0.16], [0.82, 0.6, 0.1], [0.82, 0.78, -0.1], [0.8, 0.3, 0], [0.95, 0.2, 0]];
    COMBO.forEach((a, i) => { const k = span(t, a, a + 0.18); if (k > 0 && k < 1) { const [x, y, z] = spot[i], big = i >= 3 ? 1.7 : 1, flat = i >= 3; fx('wave', x, y, z, [(0.14 + k * 0.34) * big, 1.3 * (1 - k), (0.14 + k * 0.34) * big], '#ffffff', flat ? [0, 0, 0] : [0, 0, -80]); for (let q = 0; q < 4; q++) { const c = q * 1.6 + i; fx('puff', x + Math.cos(c) * k * 0.3 * big, y + Math.sin(c) * k * 0.22, z + Math.sin(c * 1.7) * k * 0.3 * big, 0.11 * big * (1 - k)); } } });
  };
  hero('heroBeji', {
    name: '베지', job: '빠르게 붙어 주먹과 발차기를 잇는다', line: '검은 긴 머리에 노란 번개', look: '찰랑이는 검은 긴 머리, 노란 번개 머리핀, 배에 큰 노란 번개가 그려진 품 넓은 옷', skillName: '격겜빙의',
    period: 0.34, scarfOut: 0.15, dur: { skill: 1.5 }, hit: { attack: 0.2, skill: COMBO[0] }, rig: { ...RIG, S: at([-0.18, 0.95, 0]) },
    wear(k) {
      legs(k, { pants: '#f1f1f4', boot: BOLTY });
      // 품이 넓은 점퍼: 밑단을 노란 고무단으로 조였다
      k.on('B').add(k.lathe([[0, 0.25], [0.21, 0.25], [0.262, 0.275], [0.3, 0.335], [0.3, 0.42], [0.245, 0.53], [0.16, 0.61], [0, 0.63]], 18), JUMPER).add(k.flatRing(0.25, 0.036, 22), BOLTY, [0, 0.276, 0]);
      k.add(k.plate(BOLT.map(([x, y]) => [x * 1.12, y * 1.12]), 0.03), BOLTY, [0.297, 0.42, 0], [0, 0, 6]);
      face(k, { mouth: 'cat', eyes: ['#3f86f5', '#3f86f5'] });
      hairBeji(k, BLACK); xPin(k);
      pin(k, k.plate(BOLT.map(([x, y]) => [x * 0.66, y * 0.66]), 0.03), BOLTY, 40, 52, 0.046); // 앞머리 옆의 번개 머리핀
      arm(k, 1, [0.14, 0.38, 0.31], JUMPER); arm(k, -1, [0.14, 0.38, -0.31], JUMPER);
    },
    move(p, time, s, fx) { run(p, time, { period: 0.33, swing: 52, hop: 0.07, lean: 14, arms: 46 }); p.S.rz += 9; p.S.rx *= 0.4; kick(fx, time, 0.33, -0.2); }, // 긴 머리는 덜 날린다
    idle(p, time) { p.A.rz += 62 + Math.sin(time * 5.2) * 5; p.L.rz += 74 - Math.sin(time * 5.2) * 5; p.B.y += Math.abs(Math.sin(time * 5.2)) * 0.035; p.FR.rx -= 8; p.FL.rx += 8; }, // 주먹을 올린 자세
    attack(p, t, s, fx) { strike(p, t, s, fx, { arm: 'A', wind: 40, hit: 0, twist: 34 }); }, // 곧게 뻗는 주먹
    skill: combo,
  });

  // ───────── 삭비: 보라 단발과 네잎 클로버 ─────────
  const PURPLE = '#a661c5', PLUM = '#4d2470', LILAC = '#dcc0f2', CLOVER = '#3ccf24';
  const sakbiWear = (k, monkey) => {
    legs(k, { pants: PLUM, boot: '#f4ead8' });
    // 운동복 윗도리: 짧고 통통하며 밑단과 지퍼가 연보라다
    k.on('B').add(k.lathe([[0, 0.26], [0.235, 0.26], [0.275, 0.29], [0.292, 0.36], [0.27, 0.46], [0.22, 0.545], [0.16, 0.61], [0, 0.63]], 18), PLUM).add(k.flatRing(0.262, 0.034, 22), LILAC, [0, 0.288, 0]).add(k.box(0.02, 0.27, 0.032, 0.008), LILAC, [0.262, 0.44, 0], [0, 0, 15]);
    face(k, { mouth: 'tongue', eyes: ['#d19a1c', '#d19a1c'] });
    hairSakbi(k, PURPLE);
    // 네잎 클로버 머리핀: 마주 볼 때 오른쪽(z 가 음수인 쪽) 앞머리 위. 하트 꼴 잎 넷이 머리 곡면에 붙어 앞에서 모두 보인다
    k.on('H'); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, g = k.plate(HEARTS(0.04, 1).map(([x, y]) => [x * 0.92, y + 0.058]), 0.026); g.rotateX(a); pin(k, g, CLOVER, -42, 42, 0.046); }
    pin(k, k.ball(0.014, [0.8, 1, 1], 5), '#1f8a1a!', -42, 42, 0.062);
    if (!monkey) { arm(k, 1, [0.14, 0.38, 0.31], PLUM); arm(k, -1, [0.14, 0.38, -0.31], PLUM); return; }
    for (const z of [-1, 1]) { k.on(z > 0 ? 'A' : 'L'); k.add(k.sweep([[0, 0.55, z * 0.2], [0.02, 0.44, z * 0.34], [0.1, 0.31, z * 0.4], [0.2, 0.2, z * 0.4]], [0.085, 0.08, 0.075, 0.07], { steps: 9, round: 9 }), PLUM).add(k.ball(0.118, [1.1, 0.95, 1], 9), 'P', [0.24, 0.17, z * 0.4]); }
  };
  hero('heroSakbi', {
    name: '삭비', job: '빠르고, 몸을 키워 날뛴다', line: '보라 단발에 네잎 클로버', look: '끝이 뻗친 보라 단발, 초록 네잎 클로버, 짙은 보라 운동복', skillName: '삭숭이',
    period: 0.32, wear: sakbiWear, top: 1.6,
    move(p, time, s, fx) { run(p, time, { period: 0.32, swing: 52, hop: 0.09, lean: 14, arms: 40 }); kick(fx, time, 0.32, -0.2); },
    attack(p, t, s, fx) { strike(p, t, s, fx, { arm: 'A', wind: 120, hit: -110, twist: 40 }); }, // 팔을 크게 휘두른다
    skill(p, t, s, fx) { // 삭숭이: 웅크렸다가 뛰어오르며 가슴을 두드린다
      const crouch = key(t, [[0, 0], [0.2, 1, 'out'], [0.3, 0]]), up = key(t, [[0.26, 0], [0.4, 1, 'back'], [1.0, 1], [1.2, 0]]), beat = Math.sin(t * 34) * up;
      squash(p.B, 1 - crouch * 0.24); p.B.y += Math.max(0, Math.sin(span(t, 0.28, 0.6) * PI)) * 0.34; p.A.rz += up * 66 + beat * 30; p.L.rz += up * 66 - beat * 30; p.A.rx += up * 26; p.L.rx -= up * 26; p.H.rz += up * 16; p.FR.rx -= up * 20; p.FL.rx += up * 20;
      burst(fx, t, 0.26, 0.7, 0, 0.5, 0, 14, 1.1, 0.22);
    },
  });
  // 삭숭이가 켜진 모습: 다리를 벌려 몸을 낮추되 머리는 들어 위에서도 얼굴이 보이고, 긴 두 팔은 몸통 옆으로 벌린다
  const crouch = (p) => { p.B.rz -= 10; p.B.sy *= 0.9; p.H.rz += 24; p.H.y -= 0.03; p.FR.rx -= 30; p.FL.rx += 30; p.A.rx -= 52; p.L.rx += 52; p.A.rz += 6; p.L.rz += 6; };
  M.define('heroSakbiMonkey', {
    ...same('heroSakbi'), id: 'heroSakbiMonkey', variant: true, build(k) { k.at([0, 0, 0], S); collar(k); sakbiWear(k, true); },
    idle(p, time) { // 까딱까딱 몸을 흔들다가 한 손으로 머리를 긁적이고, 사이사이 두 팔을 번갈아 흔든다
      crouch(p); const b = Math.sin(time * 6.5), c = (time * 0.4) % 1; p.B.y += Math.abs(b) * 0.06; p.B.rx += Math.sin(time * 3.25) * 7; p.H.rx += Math.sin(time * 3.25) * -5;
      if (c < 0.42) { const k = Math.sin(Math.min(1, c / 0.08, (0.42 - c) / 0.08) * PI / 2); p.A.rx += k * 40; p.A.rz += k * (118 + Math.sin(time * 26) * 10); p.H.rx += k * 10; p.H.rz += k * 5; } else if (c > 0.55 && c < 0.9) { const w = Math.sin((c - 0.55) / 0.35 * PI) * Math.sin(time * 13); p.A.rz += w * 34; p.L.rz -= w * 34; }
    },
    move(p, time, s, fx) { crouch(p); const a = time / 0.42 * PI * 2, q = Math.sin(a); p.B.y += Math.max(0, q) * 0.3; p.B.rz -= Math.cos(a) * 8; p.A.rz += q * 50; p.L.rz += q * 50; p.FR.rz -= q * 44; p.FL.rz -= q * 44; p.W.rz -= 30 + q * 16; if (q < -0.6) kick(fx, time, 0.42, -0.2); },
    attack(p, t, s, fx) { // 두 팔을 치켜들어 내리찍는다
      crouch(p); const up = key(t, [[0, 0], [0.12, 1, 'out'], [0.2, -0.55, 'in'], [0.4, -0.45], [0.6, 0]]); p.A.rz += up * 140; p.L.rz += up * 140; p.B.rz += up * 16; p.B.y += key(t, [[0, 0], [0.12, 0.2, 'out'], [0.2, 0, 'in']]); burst(fx, t, 0.19, 0.5, 0.75, 0.1, 0, 10, 0.55, 0.14);
    },
    jump(p, t) { const k = span(t, 0, 0.5), up = Math.sin(k * PI); crouch(p); p.FR.rz += up * 60; p.FL.rz += up * 60; p.A.rz += up * 120; p.L.rz += up * 120; p.B.rz -= up * 8; p.W.rz -= up * 50; squash(p.B, key(t, [[0, 0.84], [0.1, 1.1], [0.4, 1], [0.5, 0.82]])); },
  });

  // ───────── 토랴몽: 하늘색 머리를 옆으로 묶고 가디건을 걸쳤다. 빨간 그물에 든 수박 ─────────
  const SKYH = '#8fdcff', CARDI = '#b59a89', MELON = '#4fae45', NET = '#e5483f';
  const toryWear = (k) => {
    legs(k, { pants: WHITE, boot: '#2f8fd0' });
    // 흰 원피스 위에 걸친 열린 가디건: 앞 가운데가 벌어져 흰 옷이 보인다
    k.on('B').add(k.lathe(BELLY, 18), WHITE);
    { const open = 1.15, pts = [[0.25, 0.27], [0.298, 0.3], [0.303, 0.345], [0.282, 0.425], [0.238, 0.53], [0.172, 0.615], [0.1, 0.64]]; k.add(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), k.near ? 22 : 10, PI / 2 + open / 2, PI * 2 - open), CARDI);
      for (const z of [-1, 1]) k.add(k.sweep(pts.map(([r, y]) => [Math.cos(open / 2) * (r - 0.004), y, z * Math.sin(open / 2) * (r - 0.004)]), [0.022, 0.024, 0.022], { steps: 8, round: 6 }), '#9c8273'); } // 여밈 단
    face(k, { mouth: 'smile', eyes: ['#2f7fe6', '#2f7fe6'] });
    hairTory(k, SKYH);
    arm(k, 1, [0.14, 0.38, 0.31], CARDI); arm(k, -1, [0.14, 0.38, -0.31], CARDI);
    // 수박: 오른손에 든 빨간 그물 속의 줄무늬 수박
    const W = [0.19, 0.16, 0.38]; k.on('X').add(k.ball(0.15, [1, 0.95, 1], 12), MELON, W);
    for (let i = 0; i < 4; i++) k.add(k.ring(0.151, 0.017, 14).rotateY(i * PI / 4), '#1f6b2e!', W);
    k.add(k.ring(0.157, 0.011, 14).rotateX(PI / 2), NET + '!', [W[0], W[1] + 0.03, W[2]]).add(k.ring(0.13, 0.011, 14).rotateX(PI / 2), NET + '!', [W[0], W[1] - 0.08, W[2]]); for (const d of [-1, 1]) limb(k, [W[0] + d * 0.07, W[1] + 0.13, W[2]], [0.175, 0.37, 0.37], 0.012, NET, 0.012, 5);
  };
  hero('heroTory', {
    name: '토랴몽', job: '둘레의 아군을 낫게 하고, 힘을 낸다', line: '하늘색 머리를 옆으로 묶었다', look: '옆으로 묶은 하늘색 머리, 흰 옷에 걸친 연고동 가디건, 빨간 그물에 든 수박', skillName: '엄마',
    wear: toryWear, rig: { ...RIG, S: at([-0.06, 0.88, -0.22]), X: at([0.17, 0.38, 0.36]) }, xParent: 'A',
    attack(p, t, s, fx) { // 왼손으로 눈덩이를 던진다(오른손에는 수박)
      p.L.rz += key(t, [[0, 0], [0.13, 128, 'out'], [0.21, -46, 'in'], [0.38, -40], [0.6, 0]]); p.B.ry += key(t, [[0, 0], [0.13, 30, 'out'], [0.21, -26, 'in'], [0.4, -20], [0.6, 0]]); p.B.rz += key(t, [[0, 0], [0.13, 12, 'out'], [0.21, -20, 'in'], [0.6, 0]]); p.B.x += key(t, [[0, 0], [0.13, -0.07, 'out'], [0.21, 0.13, 'in'], [0.6, 0]]); p.FR.rz += key(t, [[0, 0], [0.13, 28, 'out'], [0.6, 0]]);
      if (t > 0.08 && t < 0.2) fx('ball', -0.15, 1.15, -0.36, 0.13); if (s.demo && t >= 0.2 && t < 0.55) { const k = span(t, 0.2, 0.55); fx('ball', 0.5 + 2.2 * k, lerp(1.1, 0.15, k) + Math.sin(k * PI) * 0.15, -0.25 * (1 - k), 0.13); }
    },
    skill(p, t, s, fx) { // 엄마: 발을 구르고 두 팔에 힘을 준다
      const up = key(t, [[0, 0], [0.22, 1, 'back'], [0.95, 1], [1.2, 0]]), stomp = key(t, [[0, 0], [0.16, 1, 'out'], [0.24, 0, 'in']]);
      p.A.rz += up * 96; p.L.rz += up * 96; p.A.rx -= up * 58; p.L.rx += up * 58; p.FR.rz += stomp * 50; p.B.y += stomp * 0.14; squash(p.B, key(t, [[0.22, 1], [0.28, 0.86, 'in'], [0.45, 1.06], [0.6, 1]])); p.FR.rx -= up * 16; p.FL.rx += up * 16; p.H.rz += up * 7;
      burst(fx, t, 0.24, 0.65, 0, 0.1, 0, 12, 1.1, 0.2); if (t > 0.26 && t < 1.0) { const k = span(t, 0.26, 1.0); floor(fx, 0, 0, 0.4 + k * 1.6, '#ffc93c', 0.55 * (1 - k)); }
    },
  });
  // 엄마가 켜진 모습: 가슴을 펴고 버티며 금빛 기운이 오른다
  const power = (time, fx) => { for (let i = 0; i < 4; i++) { const k = (time * 0.9 + i / 4) % 1, c = i * 1.9 + 0.6; fx('puff', Math.cos(c) * 0.42, 0.5 + k * 1.1, Math.sin(c) * 0.42, 0.11 * Math.sin(k * PI)); } floor(fx, 0, 0, 0.95 + Math.sin(time * 5) * 0.05, '#ffc46a', 0.4, 0.5); }; // 발밑의 따뜻한 빛과 짧게 오르는 김
  M.define('heroToryMom', {
    ...same('heroTory'), id: 'heroToryMom', variant: true,
    always(p, time, s, fx) { if (s.clip === 'die') return; p.B.sx *= 1.08; p.B.sz *= 1.08; p.FR.rx -= 9; p.FL.rx += 9; if (s.clip !== 'skill' && s.clip !== 'attack') { p.A.rx -= 24; p.L.rx += 24; p.A.rz += 22; p.L.rz += 22; } power(time, fx); },
  });

  // ───────── 김앗씨: 네모 얼굴 패치의 연회색 비니, 빨간 눈, 검은 후드티, 볼의 반창고 ─────────
  const ASH = '#65666f', BEANIE = '#c9c9d0', CUFF = '#e2e2e8', HOOD = '#2d2d37';
  hero('heroKim', {
    name: '김앗씨', job: '치명타를 노리고 노래로 판을 바꾼다', line: '네모 얼굴 비니를 눌러썼다', look: '네모 얼굴 패치가 붙은 연회색 털실 비니, 빨간 눈, 검은 후드티, 볼의 반창고', skillName: '산나비',
    xParent: 'H', scarfOut: 0.14, dur: { skill: 2.0 }, rig: { ...RIG, X: at([0.29, 0.8, 0]), S: at([-0.18, 0.95, 0]) },
    wear(k) {
      legs(k, { pants: '#4a4a57', boot: '#f1f1f4' });
      // 품이 큰 후드티: 아래로 갈수록 넓고, 배 주머니와 끈, 등 뒤로 젖힌 모자가 있다
      k.on('B').add(k.lathe([[0, 0.24], [0.25, 0.24], [0.3, 0.275], [0.305, 0.34], [0.28, 0.43], [0.23, 0.53], [0.16, 0.61], [0, 0.63]], 18), HOOD).add(k.box(0.06, 0.11, 0.3, 0.035), '#40404d', [0.275, 0.335, 0]);
      for (const z of [-1, 1]) limb(k, [0.215, 0.56, z * 0.055], [0.268, 0.45, z * 0.07], 0.013, CUFF, 0.016, 5); // 후드 끈
      k.add(k.ring(0.17, 0.06, 16).rotateX(PI / 2).scale(1, 0.8, 1.1), HOOD, [-0.03, 0.615, 0], [0, 0, -10]); // 목 둘레에 접힌 후드
      face(k, { eyes: ['#e8202f', '#e8202f'], mouth: 'flat', patch: -1, lid: true });
      hairKim(k, ASH);
      // 털실 비니: 넓게 접은 단 위로 부드럽게 올라가 뒤로 축 처진다
      const tilt = [0, 0, 24], bc = [HC[0] - 0.03, HC[1] + 0.125, 0];
      k.on('T').add(k.lathe([[0.3, 0.02], [0.305, 0.09], [0.28, 0.18], [0.2, 0.25], [0.09, 0.275], [0, 0.28]], 20), BEANIE, bc, tilt).add(k.ball(0.2, [1.15, 0.7, 1.15], 10), BEANIE, [bc[0] - 0.13, bc[1] + 0.13, 0], [0, 0, 34]);
      k.add(k.lathe([[0.3, -0.03], [0.326, -0.012], [0.332, 0.045], [0.326, 0.1], [0.305, 0.115]], 22), CUFF, bc, tilt);
      // 네모 얼굴 패치: 단의 오른쪽 앞에 큼직하게. 검은 네모에 동그란 흰 눈 둘과 넓은 흰 입
      const F = -30 * RAD, c = Math.cos(24 * RAD), q = Math.sin(24 * RAD), P = (d, h, z) => { const lx = 0.33 + d, x = lx * Math.cos(F) + z * Math.sin(F), w = -lx * Math.sin(F) + z * Math.cos(F), y = 0.062 + h; return [bc[0] + x * c - y * q, bc[1] + x * q + y * c, w]; }, R = [0, -30, 24];
      k.add(k.box(0.03, 0.118, 0.19, 0.014), '#1b1b20', P(0, 0, 0), R); for (const z of [-1, 1]) k.add(k.ball(0.021, [0.4, 1, 1], 7), '#ffffff!', P(0.014, 0.024, z * 0.048), R); k.add(k.box(0.012, 0.026, 0.12, 0.005), '#ffffff!', P(0.012, -0.027, 0), R);
      arm(k, 1, [0.14, 0.38, 0.31], HOOD); arm(k, -1, [0.14, 0.38, -0.31], HOOD);
      // 마이크: 노래할 때만 보인다
      k.on('X').add(k.ball(0.06, [1, 1, 1], 8), '#8d93a8', [0.33, 0.78, 0]); limb(k, [0.33, 0.6, 0], [0.33, 0.74, 0], 0.028, '#3d3d4a', 0.028, 6);
    },
    always(p, time, s) { if (s.clip !== 'skill' && s.clip !== 'song') hideX(p); },
    skill(p, t, s, fx) { // 산나비: 한 손은 가슴에, 한 손은 앞으로 뻗고 몸을 흔들며 노래한다
      const on = key(t, [[0, 0], [0.2, 1, 'out'], [1.7, 1], [2.0, 0]]), sway = Math.sin(t * 6) * on;
      p.A.rz += on * 92 + sway * 8; p.A.rx -= on * 20; p.L.rz += on * 52; p.L.rx -= on * 34; p.L.x += on * 0.05; p.B.rx += sway * 9; p.H.rz += on * 17; p.H.rx -= sway * 11; p.E.sy = on > 0.5 ? 0.18 : 1; p.FR.rx -= on * 9; p.FL.rx += on * 9;
      size(p.X, Math.max(0.001, on * (0.75 + Math.abs(Math.sin(t * 11)) * 0.5)));
    },
  });
  M.UNITS.heroKim.song = M.UNITS.heroKim.skill;

  M.HIT_HEROES = HIT;

  // ───────── 비대위의 회색 토끼 ─────────
  const GRAY = '#a9adb8', PALE = '#e9ebf1';
  M.define('escortRabbit', {
    prop: true, r: 0.2, top: 0.72, rig: { B: [0, 0, 0], H: [0.08, 0.28, 0], T: [0.07, 0.5, 0], A: [0.1, 0.16, 0.09], L: [0.1, 0.16, -0.09], X: [-0.1, 0.12, 0] },
    build(k) { // 머리가 큰 통통한 회색 토끼. 눈과 볼은 머리 곡면에 붙은 얇은 조각이고 부대 색 목도리를 둘렀다
      const hc = [0.085, 0.37, 0], hr = 0.17, on = (az, el, out = 1) => { const e = el * RAD, a = az * RAD; return [hc[0] + Math.cos(e) * Math.cos(a) * hr * out, hc[1] + Math.sin(e) * hr * 0.94 * out, Math.cos(e) * Math.sin(a) * hr * 1.04 * out]; };
      k.on('B').add(k.ball(0.15, [1.05, 0.92, 1], 6), GRAY, [-0.01, 0.15, 0]).add(k.ring(0.09, 0.03, 8).rotateX(PI / 2), 'P', [0.05, 0.255, 0], [0, 0, -12]);
      k.on('H').add(k.ball(hr, [1, 0.94, 1.04], 7), GRAY, hc);
      for (const z of [-1, 1]) { const g = k.ball(0.034, [0.22, 1.25, 1], 5); g.rotateZ(8 * RAD).rotateY(-z * 27 * RAD); k.add(g, 'ink', on(z * 27, 8, 0.975)); const c = k.ball(0.03, [0.2, 0.7, 1.1], 5); c.rotateZ(-10 * RAD).rotateY(-z * 50 * RAD); k.add(c, 'cheek', on(z * 50, -10, 0.985)); k.on('T'); limb(k, [0.07, 0.5, z * 0.065], [0.02, 0.73, z * 0.1], 0.046, GRAY, 0.036, 5); if (k.near) limb(k, [0.088, 0.54, z * 0.068], [0.05, 0.69, z * 0.095], 0.022, '#f3b6c2!', 0.016, 4); k.on('H'); }
      k.add(k.ball(0.017, [0.8, 0.75, 1.2], 4), '#d98a9c!', on(0, -4, 1.0));
      for (const [b, z] of [['A', 1], ['L', -1]]) k.on(b).add(k.ball(0.052, [1.3, 1, 1], 5), PALE, [0.13, 0.07, z * 0.09]);
      k.on('X'); for (const z of [-1, 1]) k.add(k.ball(0.065, [1.6, 0.65, 0.9], 5), GRAY, [-0.07, 0.055, z * 0.115]); k.add(k.ball(0.06, [1, 1, 1], 5), PALE, [-0.17, 0.16, 0]);
    },
    pose(p, s, fx) { // clip 'run' 깡충, 'pounce' 뛰어드는 자세
      const time = (s.time || 0) + (s.seed || 0) * 3, k = (time / 0.34) % 1, up = Math.sin(k * PI);
      if (s.clip === 'pounce') { p.B.rz -= 24; p.A.x += 0.09; p.L.x += 0.09; p.A.y += 0.08; p.L.y += 0.08; p.X.x -= 0.09; p.T.rz += 46; return; }
      p.B.y = up * 0.19; p.B.rz += Math.cos(k * PI) * 12; squash(p.B, k < 0.16 ? 0.86 + k : 1); p.T.rz += 14 + up * 26; p.A.x += up * 0.05; p.L.x += up * 0.05; p.X.x -= up * 0.07;
    },
  });

  // ───────── 화면이 부르는 효과 ─────────
  const JUMP_SEC = 0.6, CHESTNUT_SEC = 0.9, SONG_SEC = 1.6, FALL = 0.14;
  const fxOf = (crowd) => (kind, x, y, z, s, hex, rot) => crowd.fx(kind, x, y, z, s, hex, rot);
  const escort = (crowd, { x, z, team = 0, time = 0, n = 6, age = 9, left = 9, jumps = [], radius = 1.15 }) => {
    const fx = fxOf(crowd), show = Math.max(0, Math.min(1, age / 0.25, left / 0.25)); if (show <= 0) return;
    for (let i = 0; i < n; i++) {
      const a = i / n * PI * 2 + time * 2.4, hx = x + Math.cos(a) * radius * show, hz = z - Math.sin(a) * radius * show;
      let px = hx, pz = hz, py = 0, yaw = a + PI / 2, clip = 'run';
      const j = jumps.find((q) => q.n % n === i && q.t >= 0 && q.t < JUMP_SEC);
      if (j) { // 0~0.25 뛰어들기, ~0.35 들이받기, ~0.6 돌아오기
        const go = j.t < 0.25 ? EASE.out(j.t / 0.25) : j.t < 0.35 ? 1 : 1 - EASE.io((j.t - 0.35) / 0.25), dx = j.x - hx, dz = j.z - hz;
        px = hx + dx * go; pz = hz + dz * go; py = Math.sin(Math.min(1, go) * PI) * 0.7 + go * 0.35; clip = 'pounce'; yaw = Math.atan2(-dz, dx) + (j.t > 0.35 ? PI : 0);
        const hit = span(j.t, 0.24, 0.48); if (hit > 0 && hit < 1) { fx('wave', j.x, 0.8, j.z, [0.2 + hit * 0.4, 1.3 * (1 - hit), 0.2 + hit * 0.4], '#ffffff', [0, 0, -80]); for (let q = 0; q < 5; q++) fx('puff', j.x + Math.cos(q * 1.26) * hit * 0.5, 0.7, j.z + Math.sin(q * 1.26) * hit * 0.5, 0.12 * (1 - hit)); }
      }
      crowd.add({ type: 'escortRabbit', team, x: px, y: py, z: pz, yaw, clip, time, seed: i / n, scale: 1.05 * show, marks: false });
    }
  };
  // 떨어질 띠: 반투명, 테두리 없음. 겹친 원은 진하게 쌓이지 않는다
  const band = (crowd, { x, z, dx, dy, len, width, t = 0, dur = 1 }) => {
    if (t < 0 || t >= dur) return; const d = Math.hypot(dx, dy) || 1, ux = dx / d, uz = dy / d, r = width / 2, n = Math.max(2, Math.min(24, Math.ceil(len / (r * 0.36)) + 1)), grow = span(t, 0, 0.25), a = 0.34 * Math.min(1, (dur - t) / 0.2);
    for (let i = 0; i < n; i++) { const q = i / (n - 1), at_ = Math.min(len, r + q * Math.max(0, len - width)); if (q > grow) break; crowd.fx('zone', x + ux * at_, 0, z + uz * at_, r * 1.08, '#c47a35', [a, 0, 0.86]); }
  };
  // 밤 한 송이: t=0 에 떨어지기 시작해 0.14초에 닿고, 껍질 조각이 튄다
  const chestnut = (crowd, { x, z, r = 1, t = 0, seed = 0 }) => {
    if (t < 0 || t >= CHESTNUT_SEC) return; const fx = fxOf(crowd), R = Math.min(0.5, 0.24 + r * 0.16);
    const nut = (px, py, pz, s, roll) => { fx('ball', px, py, pz, [s, s * 0.86, s], '#8a4320', [roll, 0, 0]); fx('ball', px, py - s * 0.5, pz, [s * 0.82, s * 0.42, s * 0.82], '#f0c988', [roll, 0, 0]); fx('shard', px, py + s * 0.95, pz, [s * 0.42, s * 2.1, s * 2.1], '#8a4320', [roll, 0, 90]); fx('ball', px, py + s * 1.34, pz, s * 0.12, '#f0c988'); };
    if (t < FALL) { const k = t / FALL; nut(x, lerp(3.2, R * 0.8, k * k), z, R, 0); fx('rope', x, lerp(3.2, R, k * k) + R + 0.35, z, [0.7, 0.05, 0.05], '#ffffff', [0, 0, 90]); return; }
    const u = (t - FALL) / (CHESTNUT_SEC - FALL);
    floor(fx, x, z, r * (0.55 + EASE.out(u) * 0.45), '#d99a50', 0.55 * (1 - u));
    if (u < 0.55) { const k = u / 0.55; nut(x, R * 0.8 + Math.sin(k * PI) * 0.3, z, R * (1 - k * k), Math.sin(seed * 7) * 25 * k); }
    for (let i = 0; i < 7; i++) { const c = i / 7 * PI * 2 + seed, e = EASE.out(u); fx(i % 2 ? 'shard' : 'puff', x + Math.cos(c) * r * 0.85 * e, 0.1 + Math.sin(u * PI) * 0.55, z + Math.sin(c) * r * 0.85 * e, i % 2 ? 0.2 * (1 - u) : 0.17 * (1 - u), i % 2 ? '#8a4320' : '#ffffff', [0, -c / RAD, 40]); }
  };
  const comboT = (n, last, t) => COMBO[last ? 4 : n % 4] + t;
  const blow = (crowd, { x, z, n = 0, last = false, t = 0 }) => { // 맞은 자리: 바람 고리와 눈가루(별은 쓰지 않는다)
    if (t < 0 || t >= 0.3) return; const fx = fxOf(crowd), k = t / 0.3, big = last ? 2 : 1, y = 0.6 + (n % 3) * 0.2;
    fx('wave', x, y, z, [(0.16 + k * 0.4) * big, 1.4 * (1 - k), (0.16 + k * 0.4) * big], '#ffffff', [0, 0, -80]); for (let i = 0; i < 6; i++) { const c = i * 1.05 + n; fx('puff', x + Math.cos(c) * k * 0.6 * big, y + Math.sin(c * 2) * k * 0.3, z + Math.sin(c) * k * 0.6 * big, 0.13 * big * (1 - k)); }
    if (last) floor(fx, x, z, 0.5 + k * 1.4, '#ffffff', 0.55 * (1 - k));
  };
  const hopY = (k) => Math.sin(Math.max(0, Math.min(1, k)) * PI) * 1.5;
  const song = (crowd, { x, z, r, t = 0 }) => {
    if (t < 0 || t >= SONG_SEC) return; const fx = fxOf(crowd), k = t / SONG_SEC, fade = 1 - k * k;
    floor(fx, x, z, r * EASE.out(span(t, 0, 0.45)) || 0.1, '#ff6f91', 0.26 * fade, 0.9);
    for (let i = 0; i < 2; i++) { const w = span(t, i * 0.28, i * 0.28 + 0.7); if (w > 0 && w < 1) floor(fx, x, z, r * w, '#ffffff', 0.45 * (1 - w), 0.92); } // 번지는 물결
    for (let i = 0; i < 10; i++) { const w = span(t, i * 0.06, i * 0.06 + 0.9), c = i * 2.4; if (w > 0 && w < 1) note(fx, x + Math.cos(c) * r * 0.75 * w, 0.8 + w * 0.9, z + Math.sin(c) * r * 0.75 * w, Math.sin(w * PI) * 1.2, i % 2 ? '#ffffff' : '#ff5a7a'); }
  };
  // 버프를 받은 아군: 발밑의 금빛과 위로 오르는 음표
  const cheered = (crowd, { x, z, t = 0 }) => { if (t < 0 || t >= SONG_SEC) return; const fx = fxOf(crowd), k = t / SONG_SEC; floor(fx, x, z, 0.75, '#ffd65a', 0.5 * (1 - k)); note(fx, x, 1.4 + k * 0.6, z, Math.sin(Math.min(1, k * 1.4) * PI) * 0.9, '#ffc93c'); };
  // 느려진 적: 머리 위에서 아래로 처지는 보랏빛 꺾쇠
  const dulled = (crowd, { x, z, t = 0 }) => { if (t < 0 || t >= SONG_SEC) return; const fx = fxOf(crowd), k = t / SONG_SEC; floor(fx, x, z, 0.7, '#6a35d9', 0.45 * (1 - k)); for (let i = 0; i < 2; i++) { const w = (t * 1.6 + i / 2) % 1; fx('bent', x, 1.9 - w * 0.5, z, 0.2 * Math.sin(w * PI) * (1 - k * k), '#5a2fa8', [0, 90, 0]); } };
  const crit = (crowd, { x, z, t = 0 }) => {
    if (t < 0 || t >= 0.6) return; const fx = fxOf(crowd), k = t / 0.6, pop = key(t, [[0, 0.2], [0.09, 1.25, 'out'], [0.18, 1], [0.45, 1], [0.6, 0.05]]);
    fx('wave', x, 0.9, z, [0.25 + k * 0.7, 2 * (1 - k), 0.25 + k * 0.7], '#ff3348', [0, 0, -80]); fx('ball', x, 1.5 + k * 0.3, z, 0.2 * pop, '#ff3348'); fx('ball', x, 1.5 + k * 0.3, z, [0.1 * pop, 0.24 * pop, 0.1 * pop], '#ffd21f');
    for (let i = 0; i < 8; i++) { const c = i / 8 * PI * 2; fx('shard', x + Math.cos(c) * (0.3 + k), 0.8, z + Math.sin(c) * (0.3 + k), 0.3 * (1 - k), '#ff3348', [0, -c / RAD, 0]); }
  };
  // 상시 둘레 버프: 옅은 면과 가장자리를 도는 작은 표시 몇 개
  const aura = (crowd, { x, z, radius, time = 0, kind = 'danmi' }) => {
    const fx = fxOf(crowd), tory = kind === 'tory', hex = tory ? '#5fd9a8' : '#ff8fb4';
    floor(fx, x, z, radius, hex, 0.2 + Math.sin(time * 2) * 0.03, 0.82);
    for (let i = 0; i < 6; i++) { const c = i / 6 * PI * 2 + time * 0.35, w = (time * 0.6 + i / 6) % 1, s = 0.13 * Math.sin(w * PI); fx(tory ? 'cross' : 'ball', x + Math.cos(c) * radius * 0.82, 0.15 + w * 0.7, z + Math.sin(c) * radius * 0.82, tory ? s : s * 0.6, hex, [0, 90, 0]); }
  };

  const BASE = { heroSakbi: { monkey: { type: 'heroSakbiMonkey', scale: 1.25 } }, heroTory: { mom: { type: 'heroToryMom', scale: 1.14 } } };
  const look = (type, heroOn) => (BASE[type] && BASE[type][heroOn]) || { type, scale: 1 };
  window.SnowHeroModels = {
    IDS: ['hatHero', 'heroUju', 'heroDanmi', 'heroBeji', 'heroSakbi', 'heroTory', 'heroKim'],
    TYPES: ['hatHero', 'heroUju', 'heroDanmi', 'heroBeji', 'heroSakbi', 'heroSakbiMonkey', 'heroTory', 'heroToryMom', 'heroKim', 'escortRabbit'], // warm 으로 미리 만들 것
    look, escort, band, chestnut, comboT, blow, hopY, song, cheered, dulled, crit, aura, COMBO, JUMP_SEC, CHESTNUT_SEC, SONG_SEC,
  };
})();
