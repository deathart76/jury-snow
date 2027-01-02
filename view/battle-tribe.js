// 진영의 모습: 불길과 자람(머리 위), 불씨, 뿌리내림, 장판 여섯(봄비·꽃밭·나무 그늘·모닥불·불밭·불 자국), 폴짝이 내려앉은 자리.
//   상태는 읽기만 한다(core/tribes.js). 눈사람만 있는 판에서는 아무 일도 하지 않는다
//   게이지는 막대가 아니라 몸으로 보인다. 불길은 머리 위 불꽃의 높이, 자람은 떡잎 → 잎 넷 → 꽃
//   불의 색은 흰 노랑이다. 주황과 빨강은 부대의 색이라 쓰지 않는다
(function (G) {
  'use strict';
  const V = G.V, W = G.W, crowd = W.crowd, PI = Math.PI, DEG = 180 / PI, SPS = 30, clamp = G.clamp;
  const FIRE = '#ffe27a', CORE = '#fffbe6', LEAF = '#5fb84a', YOUNG = '#8fd66a', ROOT = '#8a6344', PETAL = '#ffffff', HEART = '#ffd84d', ICE = '#6fc3fa', PLANK = '#fbeecb';
  let b = null, me = 0, on = false, zones = new Map(), hops = [], lands = [], lines = [], roots = new Map(), kindles = [], fed = new Map(), cold = new Map(), steams = [], winds = new Map(), pops = [], dares = [], tosses = [], lifts = [], rings = [], swings = [], barks = new Map(), chips = [], pullSaid = -99; // barks: 나무껍질이 생긴 때, chips: 떨어져 나가는 껍질 조각, tosses: 넘어가는 고구마, lifts: 개미가 든 적, rings: 불 고리, swings: 방망이, winds: 바람길이 부는 쪽, pops: 죽순이 솟은 자리, cold: 뿌리가 언 때, steams: 눈덩이가 녹은 자리의 김, kindles: 쓰러진 자리에서 날아가는 불, fed: 기운을 얻은 때
  const seen = (x, y) => G.noFog || b.seesPoint(me, x, y), loud = (x, y) => clamp(1.25 - Math.hypot(x - W.x, y - W.y) / Math.max(22, W.w / W.px * 0.7), 0, 1);
  const hash = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };
  const R = G.Tribe = {
    start(battle, team) { b = battle; me = team; zones = new Map(); hops = []; lands = []; lines = []; roots = new Map(); kindles = []; fed = new Map(); cold = new Map(); steams = []; winds = new Map(); pops = []; dares = []; tosses = []; lifts = []; rings = []; swings = []; barks = new Map(); chips = []; pullSaid = -99; on = !!b.patches && b.players.some((p) => p.tribe && p.tribe !== 'snow'); }
  };

  // 불꽃 하나. h 는 높이(칸). 반투명한 노란 물방울 세 겹 안에 붉은 심을 넣는다(Jury Run 의 로켓 불꽃과 같은 방식). 겹칠수록 짙어진다
  const GLOW = '#ffcf33', EMBER = '#ff5224', SHEETS = [[1.12, 1], [0.9, 0.84], [0.68, 0.68]];
  function flame(x, y, z, h, t, seed) {
    if (h < 0.04) return; const f = 1 + 0.16 * Math.sin(t * 17 + seed * 9) + 0.09 * Math.sin(t * 29 + seed * 5), lean = [Math.sin(t * 5 + seed * 4) * 7, 0, -Math.sin(t * 7 + seed * 6) * 9], w = 0.2 + h * 0.46;
    for (const [tall, wide] of SHEETS) crowd.fx('flame', x, y, z, [w * wide, (h * 1.05 + 0.12) * tall * f, w * wide], GLOW, lean);
    crowd.fx('flameCore', x, y + 0.02, z, [w * 0.4, (h * 0.5 + 0.06) * f, w * 0.4], EMBER, lean);
  }
  // 머리 위의 새싹: k 는 자란 정도(0~1)
  function sprout(x, y, z, k, t, seed, hue) {
    const n = k < 0.34 ? 2 : 4, big = 0.15 + 0.13 * k, sway = Math.sin(t * 2.4 + seed * 6) * 0.05; crowd.fx('ball', x, y + 0.1, z, [0.04, 0.14, 0.04], LEAF);
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + W.yaw + sway; crowd.fx('ball', x + Math.cos(a) * big, y + 0.2 + (i % 2 && n > 2 ? 0.08 : 0), z + Math.sin(a) * big, [big, 0.05, big * 0.55], i % 2 ? LEAF : YOUNG, [0, -a * DEG, 0]); }
    if (k < 0.67) return;
    const o = clamp((k - 0.67) * 6, 0.35, 1) * 0.15; for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + sway * 3; crowd.fx('ball', x + Math.cos(a) * o, y + 0.36, z + Math.sin(a) * o, [o * 0.95, 0.07, o * 0.95], hue || PETAL); } crowd.fx('ball', x, y + 0.4, z, o * 0.6, HEART); // 꽃이 피면 다 자란 것. 꽃잎은 부대 색이다(흰 꽃이 모자를 덮어 편이 안 갈렸다)
  }

  // 벌 하나. yaw 는 날아가는 쪽(라디안)
  function bee(x, y, z, k, yaw, t, i) {
    if (k <= 0) return; const r = [0, -yaw * DEG, 0], f = Math.abs(Math.sin(t * 40 + i)) * 0.06;
    crowd.fx('ball', x, y, z, [0.13 * k, 0.09 * k, 0.09 * k], '#ffc53d', r); crowd.fx('ball', x + Math.cos(yaw) * 0.09 * k, y, z + Math.sin(yaw) * 0.09 * k, 0.07 * k, '#4a3626'); crowd.fx('ball', x, y + (0.1 + f) * k, z, [0.05 * k, 0.02, 0.15 * k], '#ffffff', r);
  }
  R.bee = bee;
  // 죽순 하나: 굵은 밑동과 뾰족한 끝. up 은 솟은 정도(0~1)
  function shoot(x, y, h, up, i) { if (up <= 0) return; const g = h * up; crowd.fx('ball', x, g * 0.36, y, [0.17, g * 0.42, 0.17], i % 2 ? '#a98a5a' : '#94774b'); crowd.fx('ball', x, g * 0.82, y, [0.09, g * 0.3, 0.09], YOUNG); }
  R.shoot = shoot; R.flame = flame;

  // 장판마다의 바닥색과 그 위의 것. a 는 나타나고 사라지는 세기, k 는 나이(초)
  const LOOK = {
    rain(z, a, t) { for (let i = 0; i < 16; i++) { const g = hash(z.id * 31 + i) * PI * 2, d = Math.sqrt(hash(z.id * 17 + i * 3)) * z.r * 0.92, q = (t * 1.6 + hash(i * 7 + z.id)) % 1; crowd.fx('block', z.x + Math.cos(g) * d, 2.6 * (1 - q), z.y + Math.sin(g) * d, [0.035, 0.42 * a, 0.035], '#7cc8f2'); } },
    meadow(z, a, t) { const n = Math.min(22, Math.round(z.r * z.r * 1.7)); for (let i = 0; i < n; i++) { const g = i * 2.4 + z.id, d = Math.sqrt((i + 0.5) / n) * z.r * 0.92, x = z.x + Math.cos(g) * d, y = z.y + Math.sin(g) * d, h = 0.26 * a, s = Math.sin(t * 2 + i) * 0.03; crowd.fx('ball', x, h * 0.5, y, [0.03, h * 0.5, 0.03], LEAF); crowd.fx('ball', x + s, h + 0.03, y, [0.11 * a, 0.05, 0.11 * a], i % 3 ? PETAL : '#fff0a8'); crowd.fx('ball', x + s, h + 0.07, y, 0.04 * a, HEART); } },
    grove(z, a, t) { for (let i = 0; i < 7; i++) { const q = (t * 0.22 + hash(i * 5 + z.id)) % 1, g = i * 0.9 + z.id + q, d = z.r * (0.35 + 0.5 * hash(i + z.id * 3)); crowd.fx('ball', z.x + Math.cos(g) * d, 1.7 * (1 - q), z.y + Math.sin(g) * d, [0.1 * a, 0.02, 0.06 * a], i % 2 ? LEAF : YOUNG, [q * 200, i * 50, 0]); } },
    bonfire(z, a, t) { for (let i = 0; i < 3; i++) { const g = i / 3 * PI; crowd.fx('block', z.x, 0.12, z.y, [0.95, 0.17, 0.17], '#8a5a34', [0, g * DEG, 8]); } flame(z.x, 0.12, z.y, 1.15 * a, t, z.id); for (let i = 0; i < 3; i++) { const g = i / 3 * PI * 2 + z.id; flame(z.x + Math.cos(g) * 0.3, 0.1, z.y + Math.sin(g) * 0.3, 0.55 * a, t, z.id + i); } },
    firebed(z, a, t) { const n = Math.min(12, Math.max(4, Math.round(z.r * z.r * 1.3))); for (let i = 0; i < n; i++) { const g = i * 2.4 + z.id, d = Math.sqrt((i + 0.5) / n) * z.r * 0.88; flame(z.x + Math.cos(g) * d, 0.02, z.y + Math.sin(g) * d, (0.3 + 0.2 * hash(i + z.id)) * a, t, i + z.id); } },
    trail(z, a, t) { for (let i = 0; i < 2; i++) { const g = z.id * 2.4 + i * PI; flame(z.x + Math.cos(g) * z.r * 0.4, 0.02, z.y + Math.sin(g) * z.r * 0.4, 0.3 * a, t, i + z.id); } },
    // 벌 떼: 작은 벌이 낮게 맴돈다. 병사를 가리지 않게 작고 성기다
    bees(z, a, t) { for (let i = 0; i < 14; i++) { const g = i * 2.4 + z.id + t * (1.5 + hash(i) * 1.4) * (i % 2 ? 1 : -1), d = z.r * (0.25 + 0.65 * hash(i * 3 + z.id)); bee(z.x + Math.cos(g) * d, 0.7 + 0.5 * hash(i * 7) + 0.14 * Math.sin(t * 9 + i), z.y + Math.sin(g) * d, a, g + PI / 2 * (i % 2 ? 1 : -1), t, i); } },
    // 재 구름: 바닥에 깔린 반투명한 연기와 떠오르는 재. 병사를 가리지 않는다
    ash(z, a, t, floor) { for (let i = 0; i < 16; i++) { const g = i / 16 * PI * 2 + t * 0.18 * (i % 2 ? 1 : -1) + z.id, d = z.r * (i % 2 ? 0.78 : 0.5), w = z.r * (0.2 + 0.12 * hash(i + z.id)) * (1 + 0.1 * Math.sin(t * 1.5 + i)); floor.lay(z.x + Math.cos(g) * d, z.y + Math.sin(g) * d, w, i % 3 ? '#6d7280' : '#f2f3f6', (i % 3 ? 0.2 : 0.34) * a, 0.0095 + i * 0.00005); } for (let i = 0; i < 14; i++) { const q = (t * 0.35 + hash(i * 5 + z.id)) % 1, g = i * 2.4 + z.id + q, d = z.r * 0.85 * Math.sqrt(hash(i * 3 + 1)); crowd.fx('ball', z.x + Math.cos(g) * d, 0.2 + q * 1.4, z.y + Math.sin(g) * d, 0.05 * a * Math.sin(q * PI), i % 2 ? '#6d7280' : '#9aa0ad'); } },
    // 바람길: 하얀 바람 줄기가 부는 쪽으로 흐른다
    wind(z, a, t) { const w = winds.get(z.id) || { dx: 1, dy: 0 }, yaw = Math.atan2(-w.dy, w.dx) * DEG; for (let i = 0; i < 4; i++) { const q = (t * 1.5 + hash(i * 5 + z.id)) % 1, o = (i - 1.5) / 2 * z.r * 0.8, l = (q - 0.5) * z.r * 1.8; crowd.fx('ball', z.x + w.dx * l - w.dy * o, 0.35 + 0.15 * (i % 2), z.y + w.dy * l + w.dx * o, [0.5 * Math.sin(q * PI) * a, 0.035, 0.05], '#ffffff', [0, yaw, 0]); } }
  };
  const STEAM = '#fff6e6';
  // 가시밭: 낮게 엉킨 찔레 줄기와 뾰족한 가시. 병사를 가리지 않게 낮고 성기다
  LOOK.thorns = (z, a) => { const n = Math.min(20, Math.round(z.r * z.r * 2.6)); for (let i = 0; i < n; i++) { const g = i * 2.4 + z.id, d = Math.sqrt((i + 0.5) / n) * z.r * 0.9, x = z.x + Math.cos(g) * d, y = z.y + Math.sin(g) * d, yaw = hash(i + z.id) * 360; crowd.fx('block', x, 0.09, y, [0.62 * a, 0.07, 0.07], '#4d6b35', [0, yaw, 14]); for (const k of [-1, 1]) crowd.fx('shard', x + k * 0.13, 0.2 * a, y - k * 0.09, 0.24 * a, i % 4 ? '#8a5b3c' : '#e0607a', [k * 28, yaw, k * 24]); } };
  // 꽃가루: 낮게 떠도는 노란 안개와 알갱이
  // 꽃가루 송이: 솜털 같은 덩이가 떠서 둥실거리고, 지나온 쪽으로 가루가 흘러내린다(z.drift.h 는 떠가는 방향, 22.5도 단위)
  LOOK.pollen = (z, a, t, floor) => {
    const go = z.drift ? z.drift.h * PI / 8 : 0, bx = z.drift ? -Math.cos(go) : 0, by = z.drift ? -Math.sin(go) : 0, bob = Math.sin(t * 1.5 + z.id) * 0.12;
    for (let i = 0; i < 6; i++) { const g = i / 6 * PI * 2 + t * 0.2 * (i % 2 ? 1 : -1) + z.id, d = z.r * (i % 2 ? 0.62 : 0.3); floor.lay(z.x + Math.cos(g) * d, z.y + Math.sin(g) * d, z.r * (0.26 + 0.1 * hash(i + z.id)), '#ffe97a', 0.22 * a, 0.0095 + i * 0.00005); }
    for (let i = 0; i < 5; i++) { const g = i * 2.4 + z.id + t * 0.25, d = z.r * (0.14 + 0.1 * i), r = (0.52 - i * 0.05) * a * (1 + 0.08 * Math.sin(t * 2 + i)); crowd.fx('smoke', z.x + Math.cos(g) * d, 0.95 + bob + 0.16 * Math.sin(t * 1.1 + i * 1.7), z.y + Math.sin(g) * d, r, i % 2 ? '#ffe36b' : '#fff0a0'); }
    for (let i = 0; i < 9; i++) { const q = (t * 0.22 + hash(i * 5 + z.id)) % 1, g = i * 2.4 + z.id + q, d = z.r * 0.75 * Math.sqrt(hash(i * 3 + 1)), l = q * 1.3; crowd.fx('ball', z.x + Math.cos(g) * d + bx * l, 1.05 + bob - q * 0.85, z.y + Math.sin(g) * d + by * l, 0.08 * a * Math.sin(q * PI), i % 3 ? '#ffd83d' : '#fff3a6'); }
  };
  // 꽃길: 납작한 꽃과 잎. 꽃잎은 깐 편의 부대 색이라 누구의 길인지 보인다
  LOOK.bloom = (z, a) => { const u = b.units[z.by], hue = u ? G.M.TEAMS[G.hue(b, V.player, u.owner)].color : PETAL; for (let i = 0; i < 4; i++) { const g = i * 2.4 + z.id, d = z.r * (i ? 0.62 : 0.1), x = z.x + Math.cos(g) * d, y = z.y + Math.sin(g) * d, w = (i % 2 ? 0.09 : 0.12) * a; for (let j = 0; j < 5; j++) { const c = j / 5 * PI * 2 + i; crowd.fx('ball', x + Math.cos(c) * w, 0.1, y + Math.sin(c) * w, [w * 0.85, 0.04, w * 0.85], i % 2 ? PETAL : hue); } crowd.fx('ball', x, 0.13, y, w * 0.55, HEART); } };
  LOOK.mothfire = (z, a, t) => { for (let i = 0; i < 3; i++) { const g = i / 3 * PI * 2 + z.id; flame(z.x + Math.cos(g) * z.r * 0.45, 0.02, z.y + Math.sin(g) * z.r * 0.45, 0.34 * a, t, i + z.id); } };
  // 코코아: 가운데의 김 나는 솥과 둘레의 컵
  LOOK.cocoa = (z, a, t) => { crowd.fx('ball', z.x, 0.2, z.y, [0.42 * a, 0.3 * a, 0.42 * a], '#8a5a34'); crowd.fx('ball', z.x, 0.42 * a, z.y, [0.32 * a, 0.06, 0.32 * a], STEAM); for (let i = 0; i < 8; i++) { const g = i / 8 * PI * 2 + z.id, d = z.r * 0.66, x = z.x + Math.cos(g) * d, y = z.y + Math.sin(g) * d, q = (t * 0.5 + hash(i * 5 + z.id)) % 1; crowd.fx('ball', x, 0.1 * a, y, [0.13 * a, 0.12 * a, 0.13 * a], '#b9764a'); crowd.fx('ball', x, 0.25 + q * 0.7, y, 0.08 * a * (1 - q), STEAM); } };
  const HEX = { seed: '#a9865f', bloom: '#a9dd86', mothfire: '#ffd54a', hatFlag: '#ffe9a8', cocoa: '#c98f5a', plowed: '#dcecff', bees: '#c9a35a', ash: '#8a8f9c', wind: '#d9f3ff', rain: '#8fdcc0', meadow: '#8fd66a', grove: '#79c25f', bonfire: '#ffe27a', firebed: '#ffd54a', trail: '#ffd54a', thorns: '#3f7a3a', pollen: '#f2dc5a' }, BURNS = new Set(['mothfire', 'bonfire', 'firebed', 'trail', 'bees', 'thorns', 'pollen']);

  // 나무껍질의 판이 서는 자리. 판의 수가 곧 남은 겹이다. 얼굴과 부대 색 주먹을 가리지 않게 낮다
  const plankAt = (u, i) => { const a = (i + 0.5) / u.def.root.bark.stacks * PI * 2 - u.id; return [Math.cos(a), Math.sin(a), a]; };
  function bark(e) {
    const s = V.units.get(e.id), u = b.units[e.id], t = b.now / SPS, full = u.def.root.bark.stacks;
    if (e.what === 'on') { barks.set(e.id, { t, n: e.n }); if (s && s.seen) V.puff(s.rx, s.ry, 0.12, 5, u.r + 0.35, 0.12, PLANK, 0.35); return; }
    const o = barks.get(e.id), had = o ? o.n : full, left = e.what === 'hit' ? e.n : 0; if (left) o && (o.n = left); else barks.delete(e.id);
    if (!s || !s.seen) return;
    for (let i = left; i < had && chips.length < 60; i++) { const [x, y, a] = plankAt(u, i); chips.push({ x: s.rx + x * (u.r + 0.2), y: s.ry + y * (u.r + 0.2), dx: x, dy: y, a, t, hot: e.why !== 'root' }); }
    if (e.why === 'burn') V.puff(s.rx, s.ry, 0.3, 8, u.r + 0.5, 0.15, PLANK, 0.45);
  }
  function plank(x, y, z, a, k, tilt) { const r = [0, -a * DEG, tilt]; crowd.fx('block', x, y, z, [0.12, 0.62 * k, 0.5], PLANK, r); crowd.fx('block', x + Math.cos(a) * 0.05, y + 0.1 * k, z + Math.sin(a) * 0.05, [0.05, 0.07, 0.3 * k], '#6d5442', r); }

  R.event = (e) => {
    if (!on || extra(e)) return;
    if (e.k === 'ember' && e.what === 'spread') { if (hops.length < 40) hops.push({ a: e.from, b: e.to, t: b.now / SPS }); return; }
    // 찬 손: 눈붙이가 고친 병사의 불씨가 꺼지며 하얀 김이 조금 난다
    if (e.k === 'ember' && e.what === 'douse') { const s = V.units.get(e.to); if (s && s.seen) V.puff(s.rx, s.ry, 0.9, 3, 0.35, 0.12, '#dff1fb', 0.5); return; }
    // 나무껍질: 불씨를 막을 때마다 판이 떨어져 나간다. 다 벗겨지거나 뿌리가 뽑히면 남은 판이 흩어진다
    if (e.k === 'bark') { bark(e); return; }
    // 눈사람이 붙어서 때려 뿌리가 얼었다: 녹을 때까지 뿌리가 얼음빛이고 회복이 멈춘다
    if (e.k === 'root' && e.what === 'cold') { const s = V.units.get(e.id), u = b.units[e.id]; if (!s || !s.seen) return; cold.set(e.id, b.now / SPS); V.puff(s.rx, s.ry, 0.15, 6, u.r + 0.3, 0.13, ICE, 0.35); G.sound('ice', loud(s.rx, s.ry) * 0.4); return; }
    // 걸으려고 뿌리를 뽑는다: 흙이 튀고 뿌리가 줄어든다. 내 병사면 글로도 알린다(명령이 안 들은 것으로 보이지 않게). 글은 1.5초에 한 번
    if (e.k === 'root' && e.what === 'off' && e.why === 'move') { cold.delete(e.id); const s = V.units.get(e.id), u = b.units[e.id]; if (!s || !s.seen) return; V.puff(s.rx, s.ry, 0.15, 8, u.r + 0.5, 0.17, ROOT, 0.5); if (u.owner === V.player && u.order.type === 'move' && b.now - pullSaid > 45) { pullSaid = b.now; V.say(s.rx, s.ry - 1, '뿌리 뽑는 중', '#ffffff', 17, u.def.root.uproot / SPS); } return; }
    if (e.k === 'root') { cold.delete(e.id); return; }
    // 멀리서 던진 눈덩이가 센 불길에 녹았다
    if (e.k === 'melt') { const s = V.units.get(e.id); if (s && s.seen && steams.length < 24) steams.push({ id: e.id, t: b.now / SPS }); return; }
    // 적이 쓰러져 둘레의 불꽃 병사가 기운을 얻었다. 한꺼번에 많이 쓰러지면 가까운 넷까지만 그린다
    if (e.k === 'kindle') { if (!seen(e.x, e.y)) return; const l = e.ids.filter((id) => V.units.get(id)).sort((p, q) => Math.hypot(b.units[p].x - e.x, b.units[p].y - e.y) - Math.hypot(b.units[q].x - e.x, b.units[q].y - e.y)); for (const id of l.slice(0, 4)) if (kindles.length < 32) kindles.push({ x: e.x, y: e.y, id, t: b.now / SPS }); for (const id of l) fed.set(id, b.now / SPS + 0.35); if (l.length) V.puff(e.x, e.y, 0.3, 6, 0.5, 0.14, FIRE, 0.4); return; }
    if (e.k === 'zone' && e.what === 'end' && e.why === 'wash') { if (e.team === me || seen(e.x, e.y)) { V.puff(e.x, e.y, 0.5, 18, e.r * 0.85, 0.24, '#7cc8f2', 0.6); G.sound('breeze', loud(e.x, e.y)); } return; } // 봄비가 재 구름을 씻어 냈다
    if (e.k === 'zone' && e.what === 'on' && (e.team === me || seen(e.x, e.y))) { if (e.kind === 'rain' || e.kind === 'meadow') { V.puff(e.x, e.y, 0.3, 10, e.r * 0.8, 0.22, YOUNG, 0.5); G.sound('breeze', loud(e.x, e.y) * 0.7); } else if (e.kind === 'bonfire' || e.kind === 'firebed') { V.puff(e.x, e.y, 0.3, 12, e.r * 0.8, 0.24, FIRE, 0.45); G.sound('smoke', loud(e.x, e.y) * 0.8); } return; }
    if (e.k === 'land') { const u = b.units[e.id], s = V.units.get(e.id); if (u.team !== me && !s.seen) return; lands.push({ x: e.x, y: e.y, r: e.r, t: b.now / SPS, own: u.team === me }); V.puff(e.x, e.y, 0.2, 18, e.r, 0.3, '#ffffff', 0.38); G.sound('thump', loud(e.x, e.y)); return; }
    if (e.k === 'boom' && e.kind === 'shell' && b.units[e.by] && b.units[e.by].type === 'bambooPlanter' && seen(e.x, e.y)) { if (pops.length < 24) pops.push({ x: e.x, y: e.y, r: e.r, t: b.now / SPS }); return; }
    // 바람길은 장판이 그린다. 부는 쪽만 적어 둔다
    if (e.k === 'line' && e.kind === 'fanWind') { for (const z of b.patches) if (z.kind === 'wind' && !winds.has(z.id) && z.team === e.team && Math.abs((z.x - e.x) * e.dy - (z.y - e.y) * e.dx) < 0.6) winds.set(z.id, { dx: e.dx, dy: e.dy }); if (e.team === me || seen(e.x, e.y)) G.sound('breeze', loud(e.x, e.y)); return; }
    // 솟기 전의 예고: 흙이 들썩이고 바닥 띠가 차오른다
    if (e.k === 'line' && e.kind === 'bambooWarn') { if (e.team === me || seen(e.x, e.y) || seen(e.x + e.dx * e.r, e.y + e.dy * e.r)) { lines.push(Object.assign({}, e, { t: b.now / SPS, own: e.team === me, wait: e.t / SPS })); G.sound('thump', loud(e.x, e.y) * 0.5); } return; }
    if (e.k === 'line') { const u = b.units[e.id], s = V.units.get(e.id); if (u.team !== me && !s.seen && !seen(e.x, e.y)) return; lines.push(Object.assign({}, e, { t: b.now / SPS, own: e.team === me })); V.puff(e.x + e.dx * e.r / 2, e.y + e.dy * e.r / 2, 0.2, 14, e.r / 2, 0.22, /^(fire|spark|bigRocket|tailDash)/.test(e.kind) ? FIRE : e.kind === 'peaLance' ? YOUNG : '#ffffff', 0.4); G.sound(e.kind === 'fireLine' || e.kind === 'sparkDash' || e.kind === 'bigRocket' ? 'smoke' : e.kind === 'peaLance' ? 'throw' : 'thump', loud(e.x, e.y)); return; }
    // 다 덤벼!: 골목대장에게 끌린 적마다 짧은 줄이 이어진다. 제설차: 눈가루가 튄다
    if (e.k === 'dare') { const u = b.units[e.id], s = V.units.get(e.id); if (u.team !== me && !s.seen) return; dares.push({ id: e.id, ids: e.ids, r: e.r, own: u.team === me, t: b.now / SPS, sec: e.dur / SPS }); G.sound('clang', loud(s.rx, s.ry)); return; }
    if (e.k === 'plow') { const s = V.units.get(e.id), u = b.units[e.id]; if (u.team !== me && !s.seen) return; if (e.what !== 'hit') V.puff(s.rx, s.ry, 0.3, e.what === 'push' ? 16 : 10, u.r + 0.8, 0.26, '#ffffff', 0.6); if (e.what === 'push') G.sound('ram', loud(s.rx, s.ry) * 0.7); return; }
    if (e.k === 'rise') { const u = b.units[e.id]; if (u.team === me || seen(e.x, e.y)) { V.puff(e.x, e.y, 0.4, 14, 0.9, 0.24, YOUNG, 0.5); V.say(e.x, e.y - 1.2, '다시 돋아났어요!', '#ffffff', 18, 1.2); } }
  };
  // 군고구마가 옆 적에게 튄다 · 개미의 영차 · 불 고리 · 방망이. 안 보이는 것은 적어 두지 않는다
  const TOSS = 0.35, TOSSED = 0.6, RING = 0.55, SWING = 0.4, SKIN = '#8e4560', FLESH = '#ffd25a';
  function extra(e) {
    const t = b.now / SPS;
    if (e.k === 'potato') { const u = b.units[e.from], v = b.units[e.to], p = V.units.get(e.from), q = V.units.get(e.to); if (!u || !v || !q || !(v.team === me || q.seen)) return true; tosses.push({ to: e.to, x: p.rx, y: p.ry, arc: u.team === me || p.seen, t }); G.sound('throw', loud(q.rx, q.ry) * 0.5); return true; }
    if (e.k === 'heave') {
      const u = b.units[e.id], v = b.units[e.target], q = V.units.get(e.target); if (!q || !(v.team === me || q.seen)) return true;
      if (e.what === 'hot') { if (u.team === me) V.say(q.rx, q.ry - 1, '뜨거워서 못 들어요', '#ffffff', 17, 1.2); return true; }
      lifts.push({ id: e.target, ids: e.ids.slice(), t, sec: u.skills.find((k) => k.id === 'heave').p.steps / SPS }); G.sound('thump', loud(q.rx, q.ry)); return true;
    }
    if (e.k === 'ring' && e.kind === 'fireRing') { const s = V.units.get(e.id); if (e.team === me || (s && s.seen)) { rings.push({ id: e.id, x: e.x, y: e.y, r: e.r, own: e.team === me, t }); G.sound('smoke', loud(e.x, e.y) * 0.7); } return true; }
    if (e.k === 'swing') { const s = V.units.get(e.id); if (e.team === me || (s && s.seen)) { swings.push(Object.assign({}, e, { own: e.team === me, t })); G.sound('smoke', loud(e.x, e.y) * 0.7); } return true; }
    return false;
  }
  // 들려 가는 동안의 그림 자리: 들린 적은 머리 위로 오르고, 함께 든 개미는 그 밑에 모여 따라간다. 판정의 자리는 그대로다
  R.carry = (id, x, y) => {
    if (!on || !lifts.length) return null;
    for (const q of lifts) {
      const i = q.ids.indexOf(id); if (q.id !== id && i < 0) continue;
      const age = b.now / SPS - q.t, o = V.units.get(q.id); if (age > q.sec || !b.units[q.id].alive || !o || !(b.units[q.id].team === me || o.seen)) continue;
      const w = clamp(age / 0.18, 0, 1) * clamp((q.sec - age) / 0.25, 0, 1);
      if (q.id === id) return { x, y, up: 1.25 * w + 0.08 * Math.abs(Math.sin(age * 16)) * w };
      const g = i / q.ids.length * PI * 2, d = q.ids.length > 1 ? 0.38 : 0;
      return { x: x + (o.rx + Math.cos(g) * d - x) * w, y: y + (o.ry + Math.sin(g) * d - y) * w, up: 0 };
    }
    return null;
  };
  function extras(floor, t) {
    // 김이 나는 고구마가 포물선으로 튄다. 닿으면 짧은 김과 열기
    tosses = tosses.filter((q) => t - q.t < TOSSED);
    for (const q of tosses) {
      const o = V.units.get(q.to), age = t - q.t; if (!o || !(b.units[q.to].team === me || o.seen)) continue;
      if (age < TOSS) {
        if (!q.arc) continue; const k = clamp(age / TOSS, 0, 1), x = q.x + (o.rx - q.x) * k, z = q.y + (o.ry - q.y) * k, h = 0.8 + Math.sin(k * PI) * 1.1;
        crowd.fx('ball', x, h, z, [0.42, 0.26, 0.26], SKIN, [0, 0, k * 540]); crowd.fx('ball', x, h + 0.11, z, [0.18, 0.12, 0.18], FLESH);
        for (let i = 1; i < 4; i++) { const v = clamp(k - i * 0.09, 0, 1); crowd.fx('ball', q.x + (o.rx - q.x) * v, 0.95 + Math.sin(v * PI) * 1.1 + i * 0.09, q.y + (o.ry - q.y) * v, 0.11 - i * 0.02, '#ffffff'); }
      } else {
        const k = (age - TOSS) / (TOSSED - TOSS); floor.lay(o.rx, o.ry, 0.4 + 0.45 * k, FIRE, 0.55 * (1 - k), 0.0132);
        for (let i = 0; i < 5; i++) { const g = i * 2.4 + q.to; crowd.fx('ball', o.rx + Math.cos(g) * (0.15 + 0.3 * k), 0.9 + 0.8 * k + 0.1 * (i % 2), o.ry + Math.sin(g) * (0.15 + 0.3 * k), 0.17 * (1 - k), i % 2 ? '#ffffff' : FLESH); }
      }
    }
    lifts = lifts.filter((q) => t - q.t < q.sec);
    // 불 고리: 세 갈래의 불꽃 꼬리가 닿는 둘레를 한 바퀴 반 돈다
    rings = rings.filter((q) => t - q.t < RING);
    for (const q of rings) {
      const age = t - q.t, k = age / RING, a = clamp((1 - k) / 0.35, 0, 1), o = V.units.get(q.id), x = o && o.seen ? o.rx : q.x, y = o && o.seen ? o.ry : q.y, grow = 0.55 + 0.45 * clamp(age / 0.1, 0, 1), head = k * PI * 3;
      floor.lay(x, y, q.r * grow, q.own ? FIRE : '#ff3d1f', 0.26 * a, 0.0124);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 13; i++) { const g = head + j / 3 * PI * 2 - i * 0.12, d = q.r * grow - 0.1; flame(x + Math.cos(g) * d, 0.12, y + Math.sin(g) * d, (0.9 - i * 0.06) * a, t, i + j * 13); }
    }
    // 방망이 내려치기: 앞의 부채꼴(가운데에서 좌우 45도)을 불꽃이 쓸고 간다
    swings = swings.filter((q) => t - q.t < SWING);
    for (const q of swings) {
      const k = (t - q.t) / SWING, a = clamp((1 - k) / 0.4, 0, 1), mid = Math.atan2(q.dy, q.dx), sweep = clamp(k / 0.45, 0, 1);
      for (let i = 0; i < 5; i++) { const g = mid + (i / 4 - 0.5) * PI / 2 * 0.8; if (i / 4 > sweep) continue; for (const [f, w] of [[0.45, 0.17], [0.78, 0.29]]) floor.lay(q.x + Math.cos(g) * q.r * f, q.y + Math.sin(g) * q.r * f, q.r * w, q.own ? '#58c7ff' : '#ff7a4f', 0.2 * a, 0.0124 + i * 0.00005); }
      for (let i = 0; i < 6; i++) { const g = mid + (sweep - 0.5 - i * 0.1) * PI / 2; if (sweep - i * 0.1 < 0) break; flame(q.x + Math.cos(g) * q.r * 0.8, 0.45, q.y + Math.sin(g) * q.r * 0.8, (0.8 - i * 0.1) * a, t, i + q.id); }
    }
  }
  R.step = () => {
    if (!on) return;
    const live = new Set(); for (const z of b.patches) { live.add(z.id); const q = zones.get(z.id) || { t: b.now / SPS }; if (z.team === me || seen(z.x, z.y)) { q.z = z; q.x = z.x; q.y = z.y; } zones.set(z.id, q); }
    for (const [id, q] of zones) if (!live.has(id)) { if (!q.end) q.end = b.now / SPS; else if (b.now / SPS - q.end > 0.4) zones.delete(id); }
  };
  // 불여우의 마른 열기: 늘 켜져 있는 둘레. 옅은 노란 바닥빛 위로 더운 물결이 안에서 바깥으로 번진다. 테두리는 없다
  function parch(floor, t) {
    for (const u of b.live) {
      const p = u.def.parch, s = p && V.units.get(u.id); if (!s || !(u.team === me || G.noFog || b.visible(me, u))) continue;
      floor.lay(s.rx, s.ry, p.radius, GLOW, 0.13, 0.008);
      for (let i = 0; i < 2; i++) { const k = (t / 2.2 + i / 2) % 1; floor.lay(s.rx, s.ry, p.radius * (0.25 + 0.75 * k), GLOW, 0.14 * Math.sin(k * PI), 0.0085); }
    }
  }
  R.frame = (floor, t) => {
    if (!on) return;
    extras(floor, t); parch(floor, t);
    for (const q of zones.values()) {
      const z = q.z; if (!z || !(z.team === me || seen(z.x, z.y))) continue; const a = clamp((t - q.t) / 0.35, 0, 1) * (q.end ? clamp(1 - (t - q.end) / 0.4, 0, 1) : clamp((z.until / SPS - t) / 0.8, 0.25, 1)); if (a <= 0) continue;
      floor.lay(z.x, z.y, z.r, HEX[z.kind] || '#ffffff', 0.34 * a, 0.009); if (BURNS.has(z.kind) && z.team !== me) V.hatch(z.x, z.y, z.r, '#ff3d1f', 0.26 * a, 0.012); // 밟으면 안 되는 상대의 불과 벌 떼에는 붉은 빗금이 깔린다
      if (LOOK[z.kind]) LOOK[z.kind](z, a, t, floor);
    }
    for (const u of b.live) {
      const s = V.units.get(u.id); if (!s || !s.seen || u.guide || (u.stealth && u.stealth.on && u.team !== me)) continue; const x = s.rx, y = s.ry, big = u.hero ? 1.5 : 1, top = ((G.M.UNITS[u.type] || {}).top || 1.3) * big; // 영웅은 그림이 1.5배다
      if (u.gk === 'flame') { const g = fed.has(u.id) ? clamp(1 - Math.abs(t - fed.get(u.id) - 0.15) / 0.3, 0, 1) : 0; const at = (G.M.UNITS[u.type] || {}).flameAt, c = at ? Math.cos(s.yaw || 0) : 0, n = at ? Math.sin(s.yaw || 0) : 0; /* 모형이 불 붙는 자리를 알려 주면 거기에(성냥 머리, 꼬리 끝), 아니면 머리 위에 */ flame(at ? x + (at[0] * c + at[2] * n) * big : x, at ? at[1] * big : top - 0.06, at ? y - (at[0] * n - at[2] * c) * big : y, 0.16 + 0.75 * u.flame / b.R.tribe.flame.max + 0.55 * g, t, s.seed); if (g > 0) floor.lay(x, y, u.r + 0.35 * g, FIRE, 0.5 * g, 0.0126); }
      else if (u.gk === 'grow') sprout(x, top - 0.04, y, u.grow / b.R.tribe.grow.max, t, s.seed, G.M.TEAMS[G.hue(b, V.player, u.owner)].color);
      if (u.rooted || u.uprootT > 0) { const o = roots.get(u.id) || roots.set(u.id, { t }).get(u.id), k = u.rooted ? clamp((t - o.t) / 0.4, 0, 1) : u.uprootT / u.def.root.uproot, pull = u.rooted ? 0 : 1; const c = cold.has(u.id), ck = c ? clamp((t - cold.get(u.id)) / 0.12, 0, 1) : 0; floor.lay(x, y, u.r + 0.5 * k, c ? '#7cc4f2' : '#a98565', c ? 0.6 : 0.42, 0.011); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + s.seed * 6 + pull * 0.16 * Math.sin(t * 34 + i * 2), l = (0.55 + 0.2 * (i % 2)) * k, d = u.r * 0.8 + l / 2; crowd.fx('ball', x + Math.cos(a) * d, 0.06 + pull * 0.22 * (1 - k), y + Math.sin(a) * d, [l * 0.6, 0.075, 0.09], c ? ICE : ROOT, [0, -a * DEG, 0]); if (c && i % 2) crowd.fx('shard', x + Math.cos(a) * (u.r + 0.32), 0.16, y + Math.sin(a) * (u.r + 0.32), 0.42 * ck, ICE, [Math.sin(a) * 24, 0, -Math.cos(a) * 24]); } } else if (roots.size) roots.delete(u.id);
      if (u.wetT >= b.now) { const k = clamp((u.wetT - b.now) / 30, 0.35, 1); for (let i = 0; i < 4; i++) { const q = (t * 1.3 + i * 0.25 + s.seed) % 1, g = i * PI / 2 + s.seed * 6; crowd.fx('ball', x + Math.cos(g) * (u.r + 0.06), top * (1 - q) + 0.05, y + Math.sin(g) * (u.r + 0.06), [0.09 * k, 0.16 * k, 0.09 * k], '#4fb0ec'); } } // 비에 젖었다: 물방울이 흘러내리는 동안 불씨가 안 붙는다
      if (u.bark > 0) { const o = barks.get(u.id), k = o ? clamp((t - o.t) / 0.3, 0, 1) : 1, up = k + Math.sin(k * PI) * 0.25; for (let i = 0; i < u.bark; i++) { const [px, py, a] = plankAt(u, i); plank(x + px * (u.r + 0.2), 0.31 * up, y + py * (u.r + 0.2), a, up, 7); } } // 판의 수가 곧 남은 겹이다
      if (u.ember > 0) { floor.lay(x, y, u.r + 0.22, FIRE, 0.4, 0.0125); for (let i = 0; i < u.ember; i++) { const a = i / u.ember * PI * 2 + t * 1.6 + s.seed * 6; flame(x + Math.cos(a) * (u.r + 0.12), 0.25 + 0.12 * Math.sin(t * 5 + i), y + Math.sin(a) * (u.r + 0.12), 0.34, t, i + s.seed); } } // 불꽃의 수가 곧 겹이다
    }
    hops = hops.filter((h) => t - h.t < 0.35); for (const h of hops) { const p = V.units.get(h.a), q = V.units.get(h.b), k = clamp((t - h.t) / 0.35, 0, 1); if (!p.seen || !q.seen) continue; for (let i = 0; i < 3; i++) { const v = clamp(k - i * 0.1, 0, 1); flame(p.rx + (q.rx - p.rx) * v, 0.6 + Math.sin(v * PI) * 0.9, p.ry + (q.ry - p.ry) * v, 0.4 - i * 0.1, t, i); } }
    kindles = kindles.filter((h) => t - h.t < 0.4); for (const h of kindles) { const q = V.units.get(h.id), k = clamp((t - h.t) / 0.4, 0, 1); if (!q || !q.seen) continue; for (let i = 0; i < 2; i++) { const v = clamp(k - i * 0.12, 0, 1); flame(h.x + (q.rx - h.x) * v, 0.3 + Math.sin(v * PI) * 1.1 + v * 0.6, h.y + (q.ry - h.y) * v, 0.5 - i * 0.18, t, i + h.id); } }
    chips = chips.filter((q) => t - q.t < 0.55); for (const q of chips) { const k = (t - q.t) / 0.55, y = 0.24 + 1.5 * k - 2.4 * k * k; plank(q.x + q.dx * k * 0.9, Math.max(0.05, y), q.y + q.dy * k * 0.9, q.a, 1 - k * 0.55, 9 + k * 260); if (q.hot && k < 0.5) crowd.fx('puff', q.x, 0.4 + k * 0.6, q.y, 0.13 * (1 - k * 2), CORE); } // 불씨를 막은 판은 김을 내며 튀어 나간다
    steams = steams.filter((h) => t - h.t < 0.55); for (const h of steams) { const q = V.units.get(h.id), k = clamp((t - h.t) / 0.55, 0, 1); if (!q || !q.seen) continue; for (let i = 0; i < 3; i++) { const v = clamp(k * 1.2 - i * 0.12, 0, 1), w = 0.13 * Math.sin(v * PI); if (w > 0.01) crowd.fx('ball', q.rx + Math.sin(i * 2.4 + h.id + k * 3) * 0.28, 1.35 + v * 0.8, q.ry + Math.cos(i * 2.4 + h.id) * 0.2, w, '#ffffff'); } } // 하얀 김 세 덩이가 피어오른다
    dares = dares.filter((q) => t - q.t < q.sec && b.units[q.id].alive); for (const q of dares) {
      const s = V.units.get(q.id), age = t - q.t, hex = q.own ? '#58c7ff' : '#ff7a4f'; if (!s || !(q.own || s.seen)) continue; floor.lay(s.rx, s.ry, q.r * clamp(age / 0.2, 0.2, 1), hex, 0.24 * clamp((q.sec - age) / 0.4, 0, 1), 0.012);
      for (const id of q.ids) { const o = V.units.get(id); if (!b.units[id].alive || !o || !o.seen) continue; for (let i = 0; i < 3; i++) { const k = (age * 1.4 + i / 3) % 1; crowd.fx('ball', o.rx + (s.rx - o.rx) * k, 0.55, o.ry + (s.ry - o.ry) * k, 0.09 * (1 - k * 0.5), hex); } }
    }
    lands = lands.filter((q) => t - q.t < 0.4); for (const q of lands) { const k = clamp((t - q.t) / 0.4, 0, 1); floor.lay(q.x, q.y, q.r * (0.5 + 0.5 * k), q.own ? '#58c7ff' : '#ff7a4f', 0.4 * (1 - k), 0.013); }
    // 한 줄로 치는 스킬: 쓴 병사에게서 먼 쪽으로 차례로 솟았다가 가라앉는다. 바닥 띠의 너비가 맞는 너비다
    for (const q of pops = pops.filter((o) => t - o.t < 0.6)) { const age = t - q.t, up = clamp(age / 0.08, 0, 1) * clamp((0.6 - age) / 0.25, 0, 1); for (let i = 0; i < 5; i++) { const g = i * 1.4 + q.x, d = i ? q.r * 0.5 : 0; shoot(q.x + Math.cos(g) * d, q.y + Math.sin(g) * d, i ? 0.6 : 1, up, i); } }
    lines = lines.filter((q) => t - q.t < (q.wait || 0.75)); for (const q of lines) {
      if (q.wait) { const k = clamp((t - q.t) / q.wait, 0, 1), m = Math.ceil(q.r / 0.5); for (let i = 0; i <= m; i++) { const d = i / m * q.r, x = q.x + q.dx * d, y = q.y + q.dy * d; floor.lay(x, y, q.w, q.own ? '#58c7ff' : '#ff3d1f', 0.2 + 0.16 * k, 0.012); if (i % 2) crowd.fx('ball', x + Math.sin(t * 40 + i) * 0.03, 0.05, y, [0.2 + 0.1 * k, 0.08 + 0.12 * k, 0.2 + 0.1 * k], ROOT); } continue; }
      const n = Math.max(3, Math.round(q.r / 0.7)), age = t - q.t; for (let i = 0; i < n; i++) {
        const d = (i + 0.5) / n * q.r, up = clamp((age - i / n * 0.22) / 0.1, 0, 1) * clamp((0.75 - age) / 0.3, 0, 1); if (up <= 0) continue; const x = q.x + q.dx * d, y = q.y + q.dy * d, side = (i % 2 ? 1 : -1) * q.w * 0.4;
        floor.lay(x, y, q.w, q.own ? '#58c7ff' : '#ff7a4f', 0.3 * up, 0.013);
        if (q.kind === 'tailDash') continue;   // 불길은 herokit 이 그린다
        if (q.kind === 'peaLance') { const g = clamp(age / 0.3, 0, 1) * q.r; if (i < 5 && g < q.r) crowd.fx('ball', q.x + q.dx * Math.max(0, g - i * 0.42), 0.62, q.y + q.dy * Math.max(0, g - i * 0.42), 0.24 - i * 0.03, YOUNG); } // 콩알 다섯이 줄지어 꿰뚫고 지나간다
        else if (q.kind === 'bambooLine') { shoot(x - q.dy * side, y + q.dx * side, 0.95, up, i); shoot(x + q.dy * side, y - q.dx * side, 0.7, up, i + 1); }
        else if (q.kind === 'fireLine' || q.kind === 'sparkDash' || q.kind === 'bigRocket') { flame(x - q.dy * side, 0.02, y + q.dx * side, 0.85 * up, t, i + q.id); flame(x + q.dy * side, 0.02, y - q.dx * side, 0.5 * up, t, i * 3 + q.id); }
        else for (const v of [side, -side * 0.7]) crowd.fx(q.kind === 'quake' ? 'block' : 'ball', x - q.dy * v, 0.28 * up, y + q.dx * v, q.kind === 'quake' ? [0.3, 0.42 * up, 0.24] : [0.1, 0.55 * up, 0.1], ROOT, [q.dy * 26, i * 47, -q.dx * 26]);
      }
    }
  };
})(window.SnowGame);
