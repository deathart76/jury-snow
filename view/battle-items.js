// 맵 아이템: 하늘에서 내려오는 선물, 여덟 가지 물건, 집는 중 고리, 집었을 때의 모양, 걸린 효과와 남은 시간, 작은 지도 표시.
// 전투의 상태(b.items)와 사건('item')을 읽기만 한다. b.items 가 없는 판에서는 아무것도 하지 않는다.
//   b.items: [{ id, kind(땅에 닿기 전 null), x, y, landAt, goneAt, take: { player, from } | null }]  때는 모두 스텝
//   사건: { k: 'item', what: 'drop'|'land'|'take'|'gone', id, kind, x, y, player }
//   take 사건에 ids(효과를 받은 병사 번호들)와 until(끝나는 스텝)이 있으면 걸린 표시와 남은 시간도 그린다. 없으면 그 둘만 빠진다
//   눈보라 병(규칙에 kinds.blizzard.hold 가 있는 엔진): 집은 병사가 들고 다닌다. u.flask = { until, aim(던지기까지 남은 스텝, 아니면 -1), x, y } | null
//     사건 { k: 'flask', what: 'aim'|'burst'|'gone', id, team, x, y, r }. hold 가 없는 옛 엔진에서는 집은 자리에서 터진다
//   b.snowmen(눈사람 친구): [{ x, y, team, hp, maxHp }]
(function (G) {
  'use strict';
  const T = window.THREE, V = G.V, W = G.W, crowd = W.crowd, PI = Math.PI, SPS = 30, X = {}, $ = (id) => document.getElementById(id), clamp = G.clamp;
  const { take: TAKE, reach: REACH, fall: FALL } = G.D.RULES.items; // 집는 데 걸리는 스텝, 집는 거리(칸), 내려오는 스텝
  let b = null, me = 0, now = 0, wall = 0, boons = [], bits = [], boonKey = '', over = -1, called = null, hinted = '', mood = new Map(), pops = [], hurry = -9, gain = 0, lured = new Map(); const trails = new Map(); /* over: 마우스를 올린 물건, called: 방금 병사를 보낸 물건 */ const lain = new Map(); // 땅에 놓였던 물건의 종류. 상자에서 나온 것인지 안다

  // ───────── 여덟 가지의 이름과 작은 그림 ─────────
  const INK = '#1d2a4d', p = (d, fill = 'none', w = 1.6, ink = INK) => `<path d="${d}" fill="${fill}" stroke="${ink}" stroke-width="${w}"/>`, o = (x, y, r, fill, w = 1.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
  const KINDS = {
    cocoa: { name: '따뜻한 코코아', hex: '#ff9d4d', art: p('M16 11h2.500a2.600 2.600 0 0 1 0 6H16', 'none', 2.4) + p('M4 9h12.500v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z', '#fff3df') + p('M4 9h12.500v3H4z', '#8a4a24') + p('M8 6c-1-1.500 1-2 0-3.700M12.500 6c-1-1.500 1-2 0-3.700', 'none', 1.6) },
    clock: { name: '똑딱 시계', hex: '#ffc23c', art: o(6, 5.5, 2.8, '#ffc23c') + o(18, 5.5, 2.8, '#ffc23c') + o(12, 13, 8.4, '#ffffff', 2.4) + p('M12 8v5l3.500 2', 'none', 2.2) },
    star: { name: '큰 별', hex: '#ffe14a', art: p('M12 1.800l3 6.700 7.200.8-5.400 4.900 1.500 7.200L12 17.700l-6.300 3.700 1.500-7.200L1.800 9.300 9 8.500z', '#ffd83a') },
    skates: { name: '빠른 스케이트', hex: '#2fd6b8', art: p('M6 3h6v7l6.500 2.300c1.300.5 1.500 1.700 1.500 4.200H6z', '#2fd6b8') + p('M3 21h17.500c1 0 1.500-.8 1.500-1.800M8 16.500V21M17 16.500V21', 'none', 2) + p('M9 6h3M9 9h3', 'none', 1.4) },
    snowman: { name: '눈사람 친구', hex: '#6fa8e8', art: o(12, 16.500, 6, '#ffffff') + o(12, 8, 4.2, '#ffffff') + p('M8.500 4.600h7M9.700 4.600V1.500h4.600v3.100z', INK) + p('M12 8.300l4.500 1-4.500.9z', '#ff8a1f', 1) + '<circle cx="10.600" cy="7.200" r=".8" fill="#1d2a4d"/><circle cx="13.400" cy="7.200" r=".8" fill="#1d2a4d"/>' },
    letter: { name: '썰매 편지', hex: '#ff8fc0', art: p('M3 5h18v11H3z', '#fff6e6') + p('M3 5l9 6.500L21 5') + '<circle cx="12" cy="11" r="2.300" fill="#ff5fa2" stroke="#1d2a4d" stroke-width="1.200"/>' + p('M2 20.500h17.500c1.800 0 2.500-1 2.500-2.500M7 16v4.500M17 16v4.500', 'none', 2, '#8a5a34') },
    blizzard: { name: '눈보라 병', hex: '#7fdcff', art: p('M9.500 5.500h5V9c3 1.300 4.500 3.500 4.500 6.300C19 19.500 16 22 12 22s-7-2.500-7-6.700C5 12.500 6.500 10.300 9.500 9z', '#8fe0ff') + p('M9.300 2h5.400v3.500H9.300z', '#a9713f') + p('M12 11.500v8M8.500 13.500l7 4M15.500 13.500l-7 4', 'none', 1.7, '#ffffff') },
    dud: { name: '물음표 상자', hex: '#b98cff', art: p('M3.500 9h17v12h-17z', '#d9a066') + p('M2 9l4-5M22 9l-4-5', 'none', 2.4) + p('M9.300 13.200c0-3.600 5.500-3.300 5.300-.2-.1 1.800-2.600 1.700-2.600 3.500', 'none', 2.1) + '<circle cx="12" cy="18.700" r="1.300" fill="#1d2a4d"/>' }
  };
  const WORD = { clock: '스킬 빠름', star: '다 보임', skates: '빨라짐', cocoa: '회복', blizzard: '느려짐' }; // 걸린 효과의 뜻
  const FOR = { cocoa: '체력 회복', clock: '스킬 빨리', star: '눈밭이 다 보임', skates: '빨리 걷기', snowman: '대신 맞아 줌', letter: '예비대 일찍', blizzard: '적을 느리게', dud: '열어 봐야 알아요' }; // 땅에 놓인 물건 아래에 늘 적는 말
  // 하는 일 한 줄. 숫자는 units.js 의 값에서 읽는다
  const RI = G.D.RULES.items, K = RI.kinds, sec = (n) => (n % (60 * SPS) ? `${Math.round(n / SPS)}초` : `${n / SPS / 60}분`);
  const SHORT = { cocoa: '코코아', clock: '시계', star: '큰 별', skates: '스케이트', snowman: '눈사람', letter: '편지', blizzard: '눈보라 병', dud: '꽝!' };
  const ALL = !K.cocoa.radius; // 코코아와 스케이트가 우리 편 모두에게 가는 규칙인가
  // 집은 순간의 한 줄. 상대나 같은 편이 집었을 때도 같은 말로 무엇이 좋아졌는지 알린다
  const GAIN = {
    cocoa: `${ALL ? '모두' : '둘레가'} 체력을 되찾아요`, clock: K.clock.ready ? '스킬이 모두 준비됐어요' : '스킬이 빨리 돌아와요', star: `${sec(K.star.dur)} 동안 눈밭을 다 봐요`, skates: `${ALL ? '모두' : '둘레가'} ${sec(K.skates.dur)} 동안 빨라요`,
    snowman: `${K.snowman.join ? '앞에 서서' : '적의 눈길을 끌고'} 대신 맞아 줘요`, letter: `예비대가 ${sec(K.letter.early)} 일찍 와요`, blizzard: K.blizzard.hold ? '적이 가까우면 저절로 던져요' : '둘레의 적이 느려져요'
  };
  const USE = {
    cocoa: ALL ? `우리 편 모두가 체력의 ${K.cocoa.permille / 10}%를 ${sec(K.cocoa.ticks * K.cocoa.every)}에 걸쳐 되찾아요` : `둘레 아군이 잃은 체력의 ${K.cocoa.permille / 10}%를 되찾아요`, clock: `${K.clock.ready ? '내 스킬이 모두 바로 준비되고, ' : ''}${sec(K.clock.dur)} 동안 ${K.clock.ready ? '' : '내 스킬이 '}${Math.round(100 / (K.clock.every + 1))}% 빨리 돌아와요`, star: `${sec(K.star.dur)} 동안 눈밭이 다 보여요`,
    skates: `${ALL ? '우리 편 모두가' : '둘레 아군이'} ${sec(K.skates.dur)} 동안 ${Math.round(K.skates.speedPermille / 10 - 100)}% 빨리 걷${K.skates.every ? '고, 더 자주 던져요' : '어요'}`, snowman: `${sec(K.snowman.dur)} 동안 ${K.snowman.join ? '앞에 서서 ' : ''}적의 눈길을 끌어 줘요`, letter: `예비대가 ${sec(K.letter.early)} 일찍 와요`, blizzard: K.blizzard.hold ? '들고 다니다가 적이 가까우면 저절로 던져요' : '둘레의 적이 느려져요', dud: '연 병사가 잠깐 멈춰요'
  };
  const TRAIL = ALL ? 0.5 : 0.9, CARRY = K.blizzard.hold || 0, throws = new Map(); // CARRY: 병을 들고 다니는 스텝(옛 규칙이면 0). throws: 던지는 중인 병
  const about = (kind) => `<div><strong>${of(kind).name}</strong><p>${!kind ? '땅에 닿으면 무엇인지 보여요' : kind === 'dud' ? '열어 봐야 알아요. 좋은 것이 나오거나 꽝이에요' : USE[kind]}</p>${kind === 'cocoa' && ALL ? '<p>영웅은 절반만 되찾아요</p>' : ''}${kind === 'blizzard' && CARRY ? `<p>맞은 적은 ${K.blizzard.stun ? `${K.blizzard.stun / SPS}초 멈칫한 뒤 ` : ''}${sec(K.blizzard.dur)} 동안 느려져요. 든 병사가 쓰러지면 그 자리에서 터져요</p>` : ''}<p class="how">병사를 보내면 집어요</p></div>`;
  const GIFT = { name: '선물', hex: '#a45bff', art: p('M3 9h18v12H3z', '#a45bff') + p('M10 9h4v12h-4z', '#ffe14a', 1.2) + p('M2 6.500h20V11H2z', '#b980ff') + p('M10 6.500h4V11h-4z', '#ffe14a', 1.2) + p('M12 6.500C8 6.500 6 4.500 7.500 2.700S11 3 12 6.500C13 3 15 1 16.500 2.700S16 6.500 12 6.500z', '#ffe14a', 1.4) };
  const of = (kind) => KINDS[kind] || GIFT, svg = (k) => `<svg viewBox="-1 -1 26 26" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">${k.art}</svg>`, pics = new Map();
  const pic = (kind) => { const k = of(kind); if (!pics.has(k)) { const i = new Image(); i.src = `data:image/svg+xml,${encodeURIComponent(svg(k).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" '))}`; pics.set(k, i); } return pics.get(k); };
  const wa = (t, a, c) => t + (/[013678]$/.test(t) || (t.charCodeAt(t.length - 1) - 0xac00) % 28 > 0 ? a : c); // 받침이 있으면 앞의 것. 숫자는 읽는 소리로(봇1이, 봇2가)

  // ───────── 물건의 모양. 늘 카메라를 보고 선다: 오른쪽 x, 위 y, 앞 z ─────────
  const M = new T.Matrix4(), TILT = new T.Matrix4(), S3 = new T.Vector3(), FACE = [0, -90, 49], UP = [0, 0, 90];
  // lean: 뒤로 눕히는 각도. 납작한 것은 눕혀야 내려다보는 카메라에 앞면이 보인다
  const stand = (x, h, y, s, lean = 0) => {
    M.makeRotationY(W.yaw).multiply(TILT.makeRotationX(-lean)).scale(S3.set(s, s, s)).setPosition(x, h, y); const f = (kind, px, py, pz, size, hex, rot) => crowd.fx(kind, px, py, pz, size, hex, rot, M);
    f.drum = (px, py, pz, size, hex, rot) => { for (const a of [0, 20]) f('rope', px, py, pz, size, hex, [rot[0] + a, rot[1], rot[2]]); }; return f; // 둥근 통: 각진 대롱 둘을 어긋나게 겹친다
  };
  const wrap = (f, paper, band) => { f('block', 0, 0.42, 0, [1, 0.8, 1], paper); f('block', 0, 0.43, 0, [0.22, 0.84, 1.05], band); f('block', 0, 0.43, 0, [1.05, 0.84, 0.22], band); for (const i of [-1, 1]) f('ball', i * 0.2, 0.95, 0, [0.23, 0.13, 0.15], band, [0, 0, i * 30]); };
  const SHAPE = {
    gift: (f) => wrap(f, '#a45bff', '#ffe14a'),
    cocoa: (f, t) => { f.drum(0, 0.5, 0, [0.95, 1.05, 1.05], '#fff3df', UP); f.drum(0, 0.62, 0, [0.2, 1.09, 1.09], '#ff8a3c', UP); f.drum(0, 0.96, 0, [0.06, 0.88, 0.88], '#7a3e1c', UP); for (const [x, z] of [[-0.16, 0.08], [0.15, -0.1], [0.12, 0.22]]) f('block', x, 1.04, z, 0.2, '#ffffff', [0, x * 200, 0]); for (let i = 0; i < 7; i++) { const a = -1.4 + i * 0.47; f('ball', 0.52 + Math.cos(a) * 0.27, 0.5 + Math.sin(a) * 0.28, 0, 0.1, '#fff3df'); } for (let i = 0; i < 3; i++) { const k = (t * 0.5 + i / 3) % 1; f('puff', Math.sin(k * 6 + i * 2) * 0.14, 1.2 + k * 0.9, 0, 0.17 * Math.sin(k * PI), '#ffffff'); } },
    clock: (f, t) => { const r = Math.sin(t * 26) * (t % 2 < 0.5 ? 0.05 : 0); f.drum(r, 0.72, 0, [0.3, 1.36, 1.36], '#ffb51f', [0, -90, 40]); f.drum(r, 0.8, 0.1, [0.16, 1.12, 1.12], '#ffffff', [0, -90, 40]); f('block', r, 0.99, 0.13, [0.09, 0.4, 0.07], INK, [-45, 0, 0]); f('block', r + 0.13, 0.88, 0.26, [0.3, 0.09, 0.07], '#e8432e', [-45, 0, 0]); for (const i of [-1, 1]) { f('ball', r + i * 0.44, 1.3, -0.3, [0.25, 0.2, 0.25], '#ffb51f', [0, 0, -i * 30]); f('ball', r + i * 0.42, 0.12, 0.2, 0.13, INK); } },
    star: (f, t) => { f('star', 0, 0.95 + Math.sin(t * 2.4) * 0.08, 0, 0.95, '#ffd21f', [0, -90 + Math.sin(t * 1.7) * 16, 49]); for (let i = 0; i < 4; i++) { const k = (t * 0.7 + i / 4) % 1, a = i * 1.9 + 0.6; f('star', Math.cos(a) * 1.05, 0.8 + Math.sin(a) * 0.7, 0.2, 0.2 * Math.sin(k * PI), '#fff6b8', FACE); } },
    skates: (f) => { const c = '#1fc7a8'; f('block', -0.22, 0.95, 0, [0.62, 0.95, 0.4], c); f('block', 0.08, 0.6, 0, [1.22, 0.46, 0.44], c); f('ball', 0.62, 0.58, 0, [0.28, 0.24, 0.22], c); f('block', -0.22, 1.42, 0, [0.72, 0.2, 0.5], '#ffffff'); for (const i of [-0.32, 0.42]) f('block', i, 0.3, 0, [0.14, 0.26, 0.14], '#5f7399'); f('block', 0.08, 0.13, 0, [1.65, 0.15, 0.14], '#5f7399'); f('block', 0.92, 0.22, 0, [0.15, 0.26, 0.14], '#5f7399', [0, 0, -30]); for (const i of [0, 1, 2]) f('block', -0.04, 0.78 + i * 0.21, 0.2, [0.36, 0.09, 0.08], '#ffffff', [0, 0, -12]); },
    snowman: (f, t, scarf = '#2fae6a') => { f('ball', 0, 0.45, 0, [0.62, 0.56, 0.62], '#ffffff'); f('ball', 0, 1.18, 0, 0.42, '#ffffff'); f.drum(0, 0.88, 0, [0.16, 0.82, 0.82], scarf, UP); f('block', 0.26, 0.68, 0.42, [0.17, 0.4, 0.1], scarf, [-15, 0, 8]); f.drum(0, 1.54, -0.04, [0.08, 0.84, 0.84], '#33405f', UP); f.drum(0, 1.74, -0.04, [0.4, 0.54, 0.54], '#33405f', UP); f('shard', 0, 1.2, 0.56, 0.42, '#ff8a1f', [0, -90, 0]); for (const i of [-1, 1]) { f('ball', i * 0.16, 1.32, 0.35, 0.06, INK); f('rope', i * 0.72, 0.78, 0, [0.6, 0.08, 0.08], '#8a5a34', [0, 0, i * 32]); } },
    letter: (f) => { f('block', 0, 0.85, 0, [1.55, 1.0, 0.16], '#fff6e6'); for (const i of [-1, 1]) f('block', i * 0.37, 1.08, 0.09, [0.92, 0.08, 0.06], '#8a5a34', [0, 0, i * 32]); for (const i of [-1, 1]) f('ball', i * 0.1, 0.84, 0.12, [0.16, 0.15, 0.1], '#ff3f92'); f('block', 0, 0.76, 0.12, [0.21, 0.21, 0.12], '#ff3f92', [0, 0, 45]); f('block', 0.05, 0.12, 0.05, [1.85, 0.13, 0.16], '#a9642c'); f('block', 1.0, 0.25, 0.05, [0.13, 0.32, 0.16], '#a9642c', [0, 0, -20]); for (const i of [-0.5, 0.5]) f('block', i, 0.27, 0.02, [0.13, 0.24, 0.13], '#a9642c'); },
    blizzard: (f, t) => { f('ball', 0, 0.55, 0, [0.6, 0.56, 0.6], '#6fd2ff'); f.drum(0, 1.1, 0, [0.4, 0.42, 0.42], '#a9e6ff', UP); f.drum(0, 1.4, 0, [0.26, 0.5, 0.5], '#a9713f', UP); for (const a of [0, 60, 120]) f('block', 0, 0.55, 0.56, [0.74, 0.12, 0.08], '#ffffff', [0, 0, a]); for (let i = 0; i < 8; i++) { const a = t * 2.6 + i * PI / 4; f('puff', Math.cos(a) * 0.95, 0.35 + (i % 4) * 0.28, Math.sin(a) * 0.95, 0.1 + (i % 3) * 0.03, '#ffffff'); } },
    dud: (f, t, open = 0) => { const j = t % 1.6 < 0.4 ? Math.sin(t * 40) * 5 : 0; f('block', 0, 0.55, 0, [1.2, 1.1, 0.7], '#e0a96c', [0, 0, j]); for (const i of [-1, 1]) f('block', i * (0.62 + 0.18 * open), 1.2 - 0.12 * open, 0, [0.5, 0.1, 0.62], '#b97b42', [0, 0, i * (35 - 75 * open) + j]); for (const [x, y] of [[-0.2, 0.82], [-0.1, 0.94], [0.07, 0.95], [0.19, 0.84], [0.16, 0.69], [0.03, 0.58], [0, 0.45], [0, 0.22]]) f('ball', x, y, 0.37, 0.11, INK); }
  };
  const LEAN = { skates: 0.6, letter: 0.7, blizzard: 0.5, dud: 0.6 };
  const draw = (kind, x, h, y, s, t, scarf) => (SHAPE[kind] || SHAPE.gift)(stand(x, h, y, s, LEAN[kind]), t, scarf);

  // ───────── 바닥의 고리. part 만큼만, 화면 위쪽에서 시계 방향으로 ─────────
  const arc = (floor, x, y, r, hex, a, w, part) => { const n = Math.ceil(r * PI * 2 / (w * 0.8)); for (let i = 0; i < n * part; i++) { const q = i / n * PI * 2 - PI / 2; floor.lay(x + Math.cos(q) * r, y + Math.sin(q) * r, w, hex, a, 0.022); } };
  const act = (life, f) => { if (bits.length < 40) bits.push({ t: now, life, f }); }, out = (k) => 1 - (1 - k) ** 3, round = (n, f) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2; f(Math.cos(a), Math.sin(a), i); } };
  const open = (x, y) => G.noFog || W.fog.at(x, y), shown = (u) => u.team === me || G.noFog || b.visible(me, u), hue = (who) => G.M.TEAMS[G.hue(b, V.player, who)].color, at = (u) => { const s = V.units.get(u.id); return { x: s.rx ?? u.x, y: s.ry ?? u.y }; };

  // 집었을 때: 물건은 위로 튀어 오르며 사라지고, 종류마다 다른 것이 퍼진다
  const BURST = {
    cocoa: (x, y) => act(1.1, (k, floor) => { if (!ALL) floor.lay(x, y, 7 * out(Math.min(1, k * 2)), '#ffb066', 0.4 * (1 - k), 0.02); round(12, (c, s, i) => { const r = 1 + (i % 3) * 1.9; crowd.fx('cross', x + c * r, 0.5 + 1.5 * k, y + s * r, 0.24 * Math.sin(k * PI), '#22d6a0', [0, W.yaw * 180 / PI - 90, 0]); }); }),
    clock: (x, y) => act(0.9, (k) => round(12, (c, s, i) => crowd.fx('block', x + c * (0.8 + 2.4 * out(k)), 0.9, y + s * (0.8 + 2.4 * out(k)), [i % 3 ? 0.3 : 0.55, 0.12, 0.13].map((v) => v * (1 - k * k)), '#ffc23c', [0, -Math.atan2(s, c) * 180 / PI, 0]))),
    star: (x, y) => act(1.2, (k) => { crowd.fx('star', x, 1 + 5 * out(k), y, 0.95 * (1 - k * k), '#ffd21f', [0, W.yaw * 180 / PI - 90 + k * 200, 49]); round(12, (c, s) => crowd.fx('star', x + c * 5 * out(k), 0.6 + 2 * Math.sin(k * PI), y + s * 5 * out(k), 0.34 * (1 - k), '#fff6b8', [0, W.yaw * 180 / PI - 90, 49])); }),
    skates: (x, y) => act(0.7, (k) => round(10, (c, s) => crowd.fx('rope', x + c * (0.8 + 4 * out(k)), 0.35, y + s * (0.8 + 4 * out(k)), [1.7 * (1 - k), 0.14, 0.14], '#1fc7a8', [0, -Math.atan2(s, c) * 180 / PI, 0]))),
    snowman: (x, y, e) => { const q = e && doll(e), d = q ? Math.hypot(q.x - x, q.y - y) : 0, rise = () => { if (q && (q.team === me || open(q.x, q.y))) V.puff(q.x, q.y, 0.4, 26, 1.7, 0.42, '#ffffff', 0.8); }; if (d < 1) { V.puff(x, y, 0.4, 22, 1.6, 0.4, '#ffffff', 0.7); return; } V.puff(x, y, 0.4, 12, 1, 0.3, '#ffffff', 0.5); rolling.set(q.id, now + ROLL); act(ROLL, (k) => { const X1 = x + (q.x - x) * k, Y1 = y + (q.y - y) * k; if (q.team === me || open(X1, Y1)) crowd.fx('ball', X1, 0.45 + 1.6 * Math.abs(Math.sin(k * PI * 2)), Y1, 0.35 + 0.25 * k, '#ffffff'); }); later(ROLL, rise); }, // 눈덩이가 앞줄까지 통통 굴러가 그 자리에 선다
    letter: (x, y) => act(1.1, (k) => { for (let i = 0; i < 6; i++) { const q = clamp(k * 1.5 - i * 0.08, 0, 1); crowd.fx('ball', x + (i % 2 - 0.5) * 0.5, 0.8 + 6 * q * q, y, 0.16 * (1 - q), '#ff5fa2'); } draw('letter', x, 6 * k * k, y, 1.2 * (1 - k * k), now); }),
    blizzard: (x, y, R = K.blizzard.radius) => act(1.2, (k, floor) => { const r = R * out(Math.min(1, k * 1.8)); floor.lay(x, y, r, '#7fdcff', 0.5 * (1 - k), 0.02); round(26, (c, s, i) => { const a = i / 26 * PI * 2 + k * 3, q = r * (0.45 + (i % 4) * 0.18); crowd.fx(i % 3 ? 'puff' : 'shard', x + Math.cos(a) * q, 0.4 + (i % 5) * 0.3, y + Math.sin(a) * q, (i % 3 ? 0.3 : 0.6) * (1 - k), i % 3 ? '#ffffff' : '#7fdcff', [0, -a * 57 - 90, 0]); }); }),
    dud: (x, y) => { V.puff(x, y, 0.8, 26, 1.9, 0.42, '#ffffff', 0.8); act(0.9, (k) => { const h = 0.9 + 1.5 * Math.abs(Math.sin(k * PI * 1.5)) * (1 - k * 0.5); for (let i = 0; i < 9; i++) crowd.fx('ball', x + Math.sin(i * 1.6) * 0.17, 0.2 + h * i / 9, y + Math.cos(i * 1.6) * 0.17, 0.09, '#8fa3c8'); crowd.fx('ball', x, 0.3 + h, y, 0.42 * Math.min(1, (1 - k) * 4), '#ffffff'); }); }
  };
  const ROLL = 0.45, FRONT = 42; // ROLL: 눈사람이 앞줄까지 굴러가는 초. FRONT: 물결이 1초에 가는 칸
  const rolling = new Map(); // 굴러가는 중인 눈사람: 다 가면 쑥 커진다
  const doll = (e) => (b.snowmen || []).filter((q) => q.owner === e.player && q.until === e.until).pop();
  // 우리 편이 다 함께 좋아졌다: 집은 자리에서 물결이 한 번 퍼지고, 물결이 닿은 병사부터 폴짝 뛰며 발밑이 잠깐 빛난다
  const wave = (e, foe) => {
    const l = (e.ids || []).map((id) => b.units[id]).filter((u) => u.alive && shown(u)).map((u) => ({ u, d: Math.hypot(at(u).x - e.x, at(u).y - e.y) })), hex = of(e.kind).hex; if (!l.length) return; const far = Math.max(8, ...l.map((q) => q.d)) + 4;
    for (const q of l) { const s = V.units.get(q.u.id); s.hop = wall + q.d / FRONT; s.leap = 0.6; }
    if (!foe) act(far / FRONT + 0.35, (k, floor) => { const r = Math.min(far, k * (far + 0.35 * FRONT)); floor.lay(e.x, e.y, r, hex, 0.42 * (1 - k * k), 0.019); });
    const life = far / FRONT + 0.7; act(life, (k, floor) => { for (const q of l) { const z = (k * life - q.d / FRONT) / 0.6; if (z <= 0 || z >= 1 || !q.u.alive) continue; const c = at(q.u); floor.lay(c.x, c.y, q.u.r + 0.2 + 0.4 * out(z), hex, 0.85 * (1 - z), 0.0212); } });
  };
  // 아래 판도 함께: 받은 병종의 카드가 한 번 빛난다. 시계는 스킬 점과 단추가 한꺼번에 차오른다
  const lit = (e) => {
    const own = new Set((e.ids || []).map((id) => b.units[id]).filter((u) => u.owner === V.player && u.alive).map((u) => u.slot)); if (!own.size || !G.playing) return;
    const S = $('squads'), C = $('cmds'), full = e.kind === 'clock' && K.clock.ready; S.style.setProperty('--gift', of(e.kind).hex); G.UI.glow(own); for (const q of [S, C]) q.classList.remove('charged'); if (!full) return;
    void S.offsetWidth; for (const q of [S, C]) q.classList.add('charged'); setTimeout(() => { for (const q of [S, C]) q.classList.remove('charged'); }, 900);
  };
  // 효과가 가는 곳으로 그림이 날아간다: 편지는 '오는 중' 시간으로, 시계는 스킬 칸으로. 닿으면 그 칸이 튄다
  const bump = (e) => { e.classList.remove('hurry'); void e.offsetWidth; e.classList.add('hurry'); };
  const fly = (e, to, done) => {
    const r = to && to.getBoundingClientRect(); if (!r || !r.width || !G.playing || matchMedia('(prefers-reduced-motion:reduce)').matches) { done(); return; }
    const a = W.toScreen(e.x, e.y, 1), x0 = clamp(a.x, 20, W.w - 20), y0 = clamp(a.y, 20, W.h - 20), x1 = r.left + r.width / 2, y1 = r.top + r.height / 2, el = document.createElement('div'); el.className = 'giftFly'; el.innerHTML = svg(of(e.kind)); $('hud').append(el);
    const at = (x, y, s) => `translate(${x}px,${y}px) scale(${s})`, go = el.animate([{ transform: at(x0, y0, 0.7) }, { transform: at(x0, y0 - 34, 1.25), offset: 0.28, easing: 'ease-in' }, { transform: at(x1, y1, 0.6) }], { duration: FLIGHT * 1000, easing: 'ease-out' }), end = () => { el.remove(); done(); }; go.onfinish = end; go.oncancel = end;
  };
  const FLIGHT = 0.8, FLY = {
    letter: (e) => { hurry = wall + FLIGHT - 0.2; fly(e, $('waveAt'), () => bump($('wave'))); },
    clock: (e) => { if (K.clock.ready) return; const l = [...document.querySelectorAll('#cmds .skill:not(.none)')]; fly(e, l.find((q) => q.classList.contains('cooling')) || l[0] || $('cmds'), () => l.forEach(bump)); }
  };
  const SOUND = { dud: 'dud' }, OPEN = 0.4, later = (wait, run) => { if (wait) bits.push({ t: now + wait, run }); else run(); }; // OPEN: 상자가 열리는 데 걸리는 초

  // 작은 지도의 그 자리에서 한 번 튄다. foe: 상대가 집었다(상대 색), 아니면 녹아 사라졌다
  const pop = (e, foe) => pops.push({ x: e.x, y: e.y, kind: e.kind, foe, hex: foe ? hue(e.player) : '#8fb4dc', t: wall });
  // 이 선물로 내 병사를 보냈나: 부른 물건이고, 누군가 아직 그리로 가거나 곁에 있다
  const sent = (e) => called && called.id === e.id && b.live.some((u) => u.owner === V.player && (Math.hypot(u.x - e.x, u.y - e.y) < 6 || Math.hypot((u.order.x ?? 1e9) - e.x, (u.order.y ?? 1e9) - e.y) < 6));
  const told = (e, text) => { if (!sent(e)) return; V.say(e.x, e.y, text, '#ffffff', 18, 2.2); if (!W.onScreen(W.toScreen(e.x, e.y, 1.5))) G.UI.news(`${svg(of(e.kind))}<span>${text}</span>`, 'item'); G.sound('no'); };

  X.start = (battle, team) => { throws.clear(); b = battle; me = team; boons = []; bits = []; boonKey = ''; over = -1; hinted = ''; G.Tip.point(null); called = null; rolling.clear(); mood.clear(); pops = []; hurry = -9; lured.clear(); trails.clear(); spot.hidden = true; for (const k in KINDS) pic(k); pic(null); $('cmds').classList.remove('quick'); lain.clear(); $('boons').replaceChildren(); $('boons').hidden = true; };
  // 큰 별이 내 편을 밝히는 동안인가
  X.bright = () => b.starT[me] > b.now;
  X.event = (e) => {
    if (e.k === 'flask') { flask(e); return; } if (e.k !== 'item') return;
    if (e.what === 'drop') { G.UI.news(`${svg(GIFT)}<span>하늘에서 선물이 내려와요</span>`, 'item'); G.sound('gift'); return; }
    if (e.what === 'land') { lain.set(e.id, e.kind); V.puff(e.x, e.y, 0.2, 14, 1.2, 0.34, '#ffffff', 0.6); if (W.onScreen(W.toScreen(e.x, e.y, 0.5))) G.sound('pick'); G.UI.news(`${svg(of(e.kind))}<span><b>${of(e.kind).name}:</b> ${FOR[e.kind]}</span>`, 'item'); return; }
    if (e.what === 'gone') { V.puff(e.x, e.y, 0.4, 16, 0.8, 0.34, '#ffffff', 0.9); act(1.6, (k, floor) => { floor.lay(e.x, e.y, 0.9 + 0.5 * out(k), '#6fb4e6', 0.6 * (1 - k * k), 0.02); if (k < 0.35) draw(e.kind, e.x, -0.5 * k, e.y, MELT * (1 - k / 0.35), now); }); pop(e, false); told(e, '선물이 녹아 버렸어요'); return; } // 물웅덩이만 남는다
    if (e.what !== 'take') return;
    const who = b.players[e.player], k = of(e.kind), mine = e.player === V.player, foe = who.team !== me; if (G.tale) (G.tale.gifts = G.tale.gifts || []).push({ at: b.now, kind: e.kind, player: e.player }); const name = G.friends.nameOf(e.player), dud = e.kind === 'dud';
    const carry = CARRY && e.kind === 'blizzard'; if (e.until > b.now && !carry) boons.push({ kind: e.kind, player: e.player, team: who.team, ids: e.ids || [], from: b.now, until: e.until });
    if (foe) { pop(e, true); act(1.3, (q, floor) => floor.lay(e.x, e.y, 1.1 + 1.2 * out(q), hue(e.player), 0.45 * (1 - q), 0.021)); told(e, '상대가 먼저 집었어요'); }
    if (e.kind === 'star' && !foe) act(1.5, (q, floor) => floor.lay(e.x, e.y, 30 * out(q), '#fff3b0', 0.42 * (1 - q), 0.019)); // 빛이 퍼지며 안개가 걷힌다
    if (['clock', 'skates', 'cocoa'].includes(e.kind)) { wave(e, foe); if (!foe) lit(e); }
    if (foe && e.kind === 'clock' && K.clock.ready) charged.push({ b, player: e.player, x: e.x, y: e.y, t: now + (lain.get(e.id) === 'dud' ? OPEN : 0), hex: hue(e.player) });
    const box = dud || lain.get(e.id) === 'dud', wait = box ? OPEN : 0, { x, y } = e; lain.delete(e.id);
    if (box) act(OPEN + 0.5, (q) => { const s = q * (OPEN + 0.5); SHAPE.dud(stand(x, 0, y, 1.25 * Math.min(1, (1 - q) * 5), LEAN.dud), s < OPEN ? 0.1 + s : 1, clamp(s / OPEN, 0, 1)); }); // 덜컹거리다 뚜껑이 젖혀지고, 속의 것이 튀어나온다
    later(wait, () => { if (mine && FLY[e.kind]) FLY[e.kind](e); if (BURST[e.kind] && !carry && !(mine && e.kind === 'letter')) BURST[e.kind](x, y, e.kind === 'snowman' ? e : undefined); G.sound(SOUND[e.kind] || (who.team === me ? 'got' : 'found')); if (dud) return; if (box) V.puff(x, y, 1, 12, 0.9, 0.26, '#ffffff', 0.5); if (e.kind !== 'snowman' && (e.kind !== 'letter' || (box && !mine))) act(box ? 0.75 : 0.35, (q) => draw(e.kind, x, box ? 0.5 + 2 * Math.sin(Math.min(1, q * 1.4) * PI / 2) : 1.2 * out(q), y, 1.25 * Math.min(1, q * 6 + (box ? 0.3 : 1)) * (1 - q ** (box ? 6 : 2)), now)); });
    const by = `${G.friends.mark(G.hue(b, V.player, who.id))}<b>${mine ? '내가' : name ? G.friends.esc(wa(name, '이', '가')) : '상대가'}</b>`;
    G.UI.news(mine ? `${svg(k)}<span>${G.friends.mark(G.hue(b, V.player, who.id))}<b>${box && !dud ? `상자에서 ${SHORT[e.kind]}` : SHORT[e.kind]}${dud ? '' : ':'}</b> ${dud ? USE.dud : ['cocoa', 'skates'].includes(e.kind) && ALL ? `우리 편 ${GAIN[e.kind]}` : GAIN[e.kind]}</span>` : `${svg(k)}<span>${by} ${dud ? '물음표 상자를 열었어요. 꽝!' : `${box ? `상자에서 ${wa(SHORT[e.kind], '을', '를')} 꺼냈어요` : `${wa(SHORT[e.kind], '을', '를')} 집었어요`}. ${foe && carry ? '가까이 가면 던져요' : `${ALL && ['cocoa', 'skates'].includes(e.kind) && !foe ? '우리 편 ' : ['cocoa', 'skates', 'clock', 'letter'].includes(e.kind) ? (foe && !name ? '상대 ' : '그쪽 ') : ''}${GAIN[e.kind]}`}`}</span>`, 'item');
    if (e.kind === 'letter' && mine) { hurry = wall + wait + FLIGHT - 0.2; gain = e.early; } // 날아간 편지가 닿을 때까지는 시간을 줄이지 않는다
  };

  // 엔진과 같은 눈: 길잡이, 숨은 스파이, 하늘을 나는 병사는 못 집고 막지도 못한다
  const near = (it) => b.live.filter((u) => !u.guide && !u.air && !(u.stealth && u.stealth.on) && Math.hypot(u.x - it.x, u.y - it.y) - u.r <= REACH && shown(u));
  X.frame = (floor, t, w) => {
    now = t; wall = w; const step = t * SPS, list = b.items;
    const due = []; bits = bits.filter((q) => { if (q.run) { if (t < q.t) return q.t - t < 2; due.push(q.run); return false; } const k = (t - q.t) / q.life; if (k >= 1 || k < -0.5) return false; if (k >= 0) q.f(k, floor); return true; }); for (const run of due) run();
    boons = boons.filter((q) => step < q.until); mood.clear(); for (const q of boons) if (q.kind === 'cocoa' || q.kind === 'blizzard') for (const id of q.ids) { const m = mood.get(id) || {}; m[q.kind] = Math.min(q.kind === 'cocoa' && ALL && step - q.from > 45 ? 0.4 : 1, (step - q.from) / 9, (q.until - step) / 12); mood.set(id, m); }
    for (const [id, l] of trails) { while (l.length && t - l[0].t > TRAIL) l.shift(); if (!l.length) trails.delete(id); for (const q of l) floor.lay(q.x, q.y, 0.17, '#1c9fc4', 0.6 * (1 - (t - q.t) / TRAIL), 0.0205); }
    if (list) for (const it of list) if (W.onScreen(W.toScreen(it.x, it.y, 2), -420)) { if (step < it.landAt) fall(floor, it, clamp((it.landAt - step) / FALL, 0, 1), t); else lie(floor, it, (step - it.landAt) / SPS, (it.goneAt - step) / SPS, t); }
    if (b.snowmen) for (const q of b.snowmen) if (q.team === me || open(q.x, q.y)) { const rest = q.until ? clamp((q.until - step) / b.R.items.kinds.snowman.dur, 0, 1) : 1; const up = rolling.has(q.id) ? clamp((t - rolling.get(q.id)) / 0.3, 0, 1) : 1; if (!up) continue; lure(q, t); floor.lay(q.x, q.y, 1.05 * up, hue(q.owner ?? b.players.find((p) => p.team === q.team).id), 0.55, 0.02); draw('snowman', q.x, -0.35 * (1 - rest), q.y, (1.05 + 0.4 * rest) * up * (1 + 0.35 * Math.sin(up * PI)), t, hue(q.owner ?? b.players.find((p) => p.team === q.team).id)); }
    for (const q of boons) marks(floor, q, t); if (CARRY) for (const u of b.live) if (u.flask) bottle(floor, u, step, t);
  };
  // 낙하산 선물. k 는 1(하늘) → 0(땅)
  function fall(floor, it, k, t) {
    const h = 8.5 * k, x = it.x + Math.sin(t * 1.5) * 0.7 * Math.min(1, k * 3), tilt = Math.cos(t * 1.5) * 9 * Math.min(1, k * 3), f = stand(x, h, it.y, 1.25);
    floor.lay(it.x, it.y, 1.5 - 0.5 * k, '#7a35d8', 0.2 + 0.3 * (1 - k), 0.02); SHAPE.gift(f);
    for (let i = 0; i < 7; i++) { const a = (i - 3) / 3; f('ball', a * 0.86 + tilt * 0.012, 2.5 - a * a * 0.26, 0, [0.31, 0.66 - Math.abs(a) * 0.24, 0.95 - Math.abs(a) * 0.38], i % 2 ? '#ffffff' : '#ff8fc0', [0, 0, -a * 24]); }
    for (const [a, z] of [[-1, 0.3], [1, 0.3], [-0.4, 0.5], [0.4, 0.5]]) { const dx = a * 0.75, dy = 1.35, l = Math.hypot(dx, dy); f('rope', a * 0.22 + dx / 2, 0.85 + dy / 2, z, [l, 0.05, 0.05], '#5b6b91', [0, 0, Math.atan2(dy, dx) * 180 / PI]); }
  }
  // 눈사람 친구에게 눈길을 빼앗긴 적: 돌아보는 순간 한 번 '!'
  function lure(q, t) {
    for (const u of b.live) { if (u.team === q.team || u.guide || !shown(u)) continue; const key = `${q.id}/${u.id}`; if (u.act !== 'windup' || u.actWall !== q.id || lured.has(key)) continue;
      lured.set(key, t); if ([...lured.values()].filter((v) => t - v < 0.8).length <= 6) V.say(at(u).x, at(u).y, '!', '#ffffff', 26, 1); }
  }
  // ───────── 들고 다니는 눈보라 병 ─────────
  const HAND = 0.42, cold = '#7fdcff'; // HAND: 던지기 시간 가운데 손에 들고 젖히는 몫. 나머지 동안 날아간다
  const tossing = (u) => { const q = u.flask && u.flask.aim >= 0 && throws.get(u.id); return q ? clamp((now * SPS - q.from) / q.t, 0, 1) : 0; };
  X.hoist = (u) => (CARRY && u.flask ? 1 : 0); X.toss = (u) => (CARRY && u.flask ? tossing(u) : 0);
  function flask(e) {
    const u = b.units[e.id], see = u.team === me || open(e.x, e.y) || (u.alive && shown(u));
    if (e.what === 'aim') { throws.set(e.id, { from: b.now, t: e.t }); if (see) G.sound(u.team === me ? 'skill' : 'found'); return; }
    throws.delete(e.id); if (!see) return;
    if (e.what === 'gone') { const c = at(u), h = topOf(u); act(0.9, (k, floor) => { floor.lay(c.x, c.y, 0.35 + 0.45 * out(k), '#6fb4e6', 0.55 * (1 - k * k), 0.0205); for (let i = 0; i < 5; i++) { const q = clamp(k * 1.7 - i * 0.12, 0, 1); if (q > 0 && q < 1) crowd.fx('puff', c.x + Math.cos(i * 2.4) * 0.2, h * (1 - q * q) + 0.1, c.y + Math.sin(i * 2.4) * 0.2, 0.09, '#8fd6ff'); } }); if (u.owner === V.player && W.onScreen(W.toScreen(c.x, c.y, 1))) V.say(c.x, c.y, '병이 녹았어요', '#ffffff', 15, 1.6); return; } // 물방울로 흘러내린다. 터지는 모양과 소리는 내지 않는다
    BURST.blizzard(e.x, e.y, e.r); V.puff(e.x, e.y, 0.5, 22, 2.2, 0.42, '#ffffff', 0.6); act(0.5, (k) => round(9, (c, s, i) => crowd.fx('block', e.x + c * (0.3 + 2 * out(k)), 0.5 + Math.sin(k * PI) * (0.6 + i % 3 * 0.4), e.y + s * (0.3 + 2 * out(k)), 0.2 * (1 - k), i % 3 ? '#8fe0ff' : '#a9713f', [i * 50, k * 300, 0]))); // 병 조각
    G.sound('flash'); if (e.ids.length) boons.push({ kind: 'blizzard', player: u.owner, team: u.team, ids: e.ids, from: b.now, until: b.now + K.blizzard.dur });
  }
  const topOf = (u) => ((G.M.UNITS[u.type] || {}).top || 1.25) * (u.hero ? 1.15 : 1);
  // 병은 머리 위로 치켜든다: 무리 속에서도 모자 위로 보인다. 발밑에는 옅은 찬 빛과 도는 눈가루
  function bottle(floor, u, step, t) {
    const f = u.flask, foe = u.team !== me; if (f.aim < 0) throws.delete(u.id); const k = tossing(u), see = shown(u);
    if (f.aim >= 0 && (see || !foe || open(f.x, f.y))) { if (foe) V.doom(f.x, f.y, K.blizzard.radius, k); else { floor.lay(f.x, f.y, K.blizzard.radius, '#58c7ff', 0.26, 0.012); floor.lay(f.x, f.y, K.blizzard.radius * Math.max(0.1, k), '#58c7ff', 0.26, 0.014); } }
    if (!see) return; const c = at(u), left = (f.until - step) / SPS, h = topOf(u), last = clamp(left / 4, 0, 1), s = 0.62 * (0.55 + 0.45 * last);
    if (foe && f.aim < 0 && b.live.some((o) => o.team === me && Math.hypot(o.x - u.x, o.y - u.y) < K.blizzard.throwRange + 5)) V.hatch(c.x, c.y, K.blizzard.throwRange + u.r, '#ff3d1f', 0.17, 0.0115); // 이 안에 들어가면 던진다
    if (k >= HAND) { const q = (k - HAND) / (1 - HAND), x = c.x + (f.x - c.x) * q, y = c.y + (f.y - c.y) * q, z = h * (1 - q) + 0.2 + Math.sin(q * PI) * 1.7; SHAPE.blizzard(stand(x, z, y, 0.75, 0.5 + q * 7), t); for (let i = 1; i < 5; i++) { const o = Math.max(0, q - i * 0.07); crowd.fx('puff', c.x + (f.x - c.x) * o, h * (1 - o) + 0.5 + Math.sin(o * PI) * 1.7, c.y + (f.y - c.y) * o, 0.22 - i * 0.035, '#dff6ff'); } floor.lay(x, y, 0.35, INK, 0.25, 0.02); return; }
    const back = k > 0 ? Math.sin(k / HAND * PI / 2) : 0; floor.lay(c.x, c.y, u.r + 0.42, cold, 0.5 + 0.1 * Math.sin(t * 4), 0.0135);
    for (let i = 0; i < 6; i++) { const a = t * 2.2 + i * PI / 3, r = u.r + 0.38; crowd.fx('puff', c.x + Math.cos(a) * r, 0.12 + (i % 2) * 0.1, c.y + Math.sin(a) * r, 0.1, '#ffffff'); }
    draw('blizzard', c.x - u.fx * 0.35 * back, h + 0.05 + 0.04 * Math.sin(t * 5) + 0.12 * back, c.y - u.fy * 0.35 * back, s * (1 + 0.25 * back), t);
    if (last < 1) for (let i = 0; i < 3; i++) { const q = (t * 1.1 + i / 3) % 1; crowd.fx('puff', c.x + Math.cos(i * 2.1) * 0.22, h * (1 - q * q), c.y + Math.sin(i * 2.1) * 0.22, 0.07, '#8fd6ff'); } // 마지막 4초: 녹아 작아지며 물방울이 떨어진다
  }
  // 땅에 놓인 물건. 25초에 걸쳐 녹아 작아지고, 마지막 5초는 깜박인다
  const MELT = 0.7, LIFE = G.D.RULES.items.life / SPS;
  function lie(floor, it, age, left, t) {
    const pop = clamp(age / 0.45, 0, 1), rest = clamp(left / LIFE, 0, 1), last = clamp(left / 5, 0, 1), s = (MELT + (1.25 - MELT) * rest) * (pop < 1 ? pop * (1 + 0.5 * Math.sin(pop * PI)) : 1) * (over === it.id ? 1.18 : 1), all = near(it), clash = new Set(all.map((u) => u.team)).size > 1;
    // 내 병사가 가까이 오거나 이리로 보내면 반가워 뛴다. 집는 동안에는 차오르는 고리와 함께 떠오른다
    const holds = !clash && it.take && (b.players[it.take.player].team === me || open(it.x, it.y)) ? clamp((now * SPS - it.take.from) / TAKE, 0, 1) : 0, sent = called && called.id === it.id ? (performance.now() - called.t) / 1000 : 9, eager = sent < 1.3 || over === it.id || b.live.some((u) => u.owner === V.player && !u.guide && Math.hypot(u.x - it.x, u.y - it.y) < 6), leap = holds ? 0.75 * holds : eager && !clash ? 0.42 * Math.abs(Math.sin(t * 6)) : 0;
    if (sent < 0.7) { const k = sent / 0.7; arc(floor, it.x, it.y, 3.4 - 2 * out(k), '#ffffff', 0.9 * (1 - k * k), 0.2, 1); } // 보낸 순간: 고리가 물건으로 모인다
    floor.lay(it.x, it.y, REACH + 0.35, of(it.kind).hex, (over === it.id ? 0.6 : 0.34) + 0.12 * Math.sin(t * 3), 0.02);
    if (rest < 0.98) floor.lay(it.x, it.y, 0.35 + 0.75 * (1 - rest), '#4b9fdc', 0.62, 0.0215); // 녹은 물이 발밑에 고인다
    if (left > 5 || it.take || (t * (left > 2 ? 2 : 3)) % 1 > 0.35) draw(it.kind, it.x, leap - 0.12 * (1 - rest), it.y, s, t);
    if (last < 1) for (let i = 0; i < 5; i++) { const k = (t * 0.8 + i / 5) % 1; crowd.fx('puff', it.x + Math.sin(i * 2.4) * 0.8, 0.2 + 0.8 * k, it.y + Math.cos(i * 2.4) * 0.8, 0.2 * Math.sin(k * PI) * (1.2 - last), '#ffffff'); }
    if (pop < 1) for (let i = 0; i < 7; i++) { const a = (i - 3) / 3, f = stand(it.x, 0, it.y, 1.25); f('ball', a * (0.86 + pop), 2.4 * (1 - pop) + 0.1, -0.5 * pop, [0.31 * (1 - pop), 0.5 * (1 - pop), 0.9 * (1 - pop)], i % 2 ? '#ffffff' : '#ff8fc0'); }
    const q = it.take, team = q ? b.players[q.player].team : me, R = REACH + 0.6; if (!clash && (!q || (team !== me && !open(it.x, it.y)))) return; // 안개 속에서 누가 집는 중인지는 알리지 않는다
    if (clash) { const shake = Math.sin(t * 34) * 0.05, n = 22; for (let i = 0; i < n; i++) { const a = i / n * PI * 2; if (i % 2) floor.lay(it.x + Math.cos(a) * R + shake, it.y + Math.sin(a) * R, 0.17, '#33405f', 0.95, 0.022); } return; } // 멈춤: 끊긴 고리
    arc(floor, it.x, it.y, R, '#ffffff', 0.75, 0.17, 1); arc(floor, it.x, it.y, R, hue(q.player), 1, 0.17, clamp((now * SPS - q.from) / TAKE, 0, 1));
  }
  // 효과가 걸린 병사의 발밑. 모두에게 걸린 것은 작고 짧게만 남긴다
  function marks(floor, q, t) {
    if (q.kind !== 'skates' && q.kind !== 'cocoa') return;
    for (const id of q.ids) {
      const u = b.units[id]; if (!u || !u.alive || !shown(u)) continue; const c = at(u); if (!W.onScreen(W.toScreen(c.x, c.y, 0.5), -40)) continue;
      if (q.kind === 'cocoa') { floor.lay(c.x, c.y, u.r + (ALL ? 0.12 : 0.28), '#ffa14d', ALL ? 0.3 : 0.45, 0.021); continue; }
      const v = Math.hypot(u.vx, u.vy); if (v < 0.5) { crowd.fx('block', c.x, 0.05, c.y, [u.r * 1.7, 0.06, 0.09], '#1fc7a8', [0, 0, 0]); continue; } const x = u.vx / v, y = u.vy / v, k = (t * 2.4 + id * 0.3) % 1;
      { const l = trails.get(id) || []; const z = l[l.length - 1]; if (!z || Math.hypot(z.x - c.x, z.y - c.y) > 0.32) { const i = l.length && z.side > 0 ? -1 : 1; l.push({ x: c.x - y * i * 0.16, y: c.y + x * i * 0.16, side: i, t }); trails.set(id, l); } } // 달린 자리에 얼음 자국
      if (!ALL) for (const i of [-1, 1]) crowd.fx('rope', c.x - x * (0.45 + k * 0.45) - y * i * 0.2, 0.05, c.y - y * (0.45 + k * 0.45) + x * i * 0.2, [0.55 * (1 - k), 0.05, 0.08], '#1fc7a8', [0, Math.atan2(-y, x) * 180 / PI, 0]);
    }
  }

  // 화면 위의 그림: 둘레만 걸린 효과는 그 무리 위에 하나, 집기가 막힌 물건 위에 하나
  // 상대가 시계를 집었다: 스킬이 찬 병종마다 한 명의 머리 위에 번개가 잠깐 찬다. 보이는 병사에게만
  let charged = [];
  function charge(c) {
    charged = charged.filter((q) => q.b === b && now - q.t < 1.9); for (const q of charged) {
      const best = new Map(), a = now - q.t; if (a < 0) continue; for (const u of b.bodies) if (u.owner === q.player && u.alive && !u.guide && u.skills.length && shown(u)) { const s = at(u), d = Math.hypot(s.x - q.x, s.y - q.y), o = best.get(u.type); if (!o || d < o.d) best.set(u.type, { d, s, u }); }
      for (const { s, u } of best.values()) { const p = W.toScreen(s.x, s.y, (u.hero ? 1.9 : 1.35) + 0.35), k = Math.min(1, a / 0.45), r = 13 * (1 + 0.35 * Math.sin(clamp((a - 0.45) / 0.25, 0, 1) * PI)); c.save(); c.translate(p.x, p.y - 12); c.globalAlpha = Math.min(1, (1.9 - a) * 3); c.fillStyle = '#1d2a4d'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.fillStyle = q.hex; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, -PI / 2, -PI / 2 + PI * 2 * k); c.closePath(); c.fill(); c.scale(r / 13, r / 13); c.fillStyle = '#ffffff'; c.beginPath(); [[2.5, -9], [-6, 1.5], [-0.8, 1.5], [-2.5, 9], [6, -2], [0.8, -2]].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); c.restore(); }
    }
  }
  X.paint = (c, text) => {
    charge(c);
    const step = now * SPS;
    for (const q of boons) {
      if (!['skates', 'cocoa', 'blizzard'].includes(q.kind) || (q.kind !== 'blizzard' && q.team === me)) continue; const l = q.ids.map((id) => b.units[id]).filter((u) => u && u.alive && shown(u)).map(at); if (!l.length) continue;
      const x = l.reduce((v, s) => v + s.x, 0) / l.length, y = l.reduce((v, s) => v + s.y, 0) / l.length, s = l.reduce((m, s1) => (Math.hypot(s1.x - x, s1.y - y) < Math.hypot(m.x - x, m.y - y) ? s1 : m)), pt = W.toScreen(s.x, s.y, 2.4); if (!W.onScreen(pt)) continue;
      const py = pt.y - 14; c.beginPath(); c.arc(pt.x, py, 20, 0, 7); c.fillStyle = INK; c.fill(); c.beginPath(); c.arc(pt.x, py, 15.500, 0, 7); c.fillStyle = '#ffffff'; c.fill(); c.beginPath(); c.arc(pt.x, py, 17.500, -PI / 2, -PI / 2 + PI * 2 * clamp((q.until - step) / (q.until - q.from), 0, 1)); c.lineWidth = 4; c.strokeStyle = of(q.kind).hex; c.stroke();
      const i = pic(q.kind); if (i.complete) c.drawImage(i, pt.x - 12, py - 12, 24, 24); text(`${WORD[q.kind]} ${Math.ceil((q.until - step) / SPS)}`, pt.x + 58, py + 6, 15, '#ffffff');
    }
    if (b.items) for (const it of b.items) if (step >= it.landAt) { const pt = W.toScreen(it.x, it.y, 0); if (W.onScreen(pt)) { text(of(it.kind).name, pt.x, pt.y + W.px * 0.95 + 8, 15, '#ffffff'); text(FOR[it.kind], pt.x, pt.y + W.px * 0.95 + 26, 14, '#ffe58a'); } }
    if (b.items) for (const it of b.items) {
      const down = step >= it.landAt, all = down ? near(it) : []; if (new Set(all.map((u) => u.team)).size < 2) continue; const pt = W.toScreen(it.x, it.y, 3.5); if (!W.onScreen(pt)) continue; const foe = all.find((u) => u.team !== me) || all[0], g = 3 + Math.abs(Math.sin(wall * 7)) * 4;
      for (const [i, hex] of [[-1, hue(V.player)], [1, hue(foe.owner)]]) { c.beginPath(); c.moveTo(pt.x + i * g, pt.y); c.lineTo(pt.x + i * (g + 17), pt.y - 12); c.lineTo(pt.x + i * (g + 17), pt.y + 12); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = '#ffffff'; c.stroke(); c.fillStyle = hex; c.fill(); } // 두 편이 맞서 있다
    }
    if (b.snowmen) for (const q of b.snowmen) if ((q.team === me || open(q.x, q.y)) && !(rolling.get(q.id) > now)) { const pt = W.toScreen(q.x, q.y, 3.5); c.fillStyle = 'rgba(16,24,52,0.92)'; c.fillRect(pt.x - 27, pt.y - 1, 54, 7); c.fillStyle = q.team === me ? '#3fdc7f' : '#ff5a3c'; c.fillRect(pt.x - 26, pt.y, 52 * clamp(q.hp / q.maxHp, 0, 1), 5);
      const x = pt.x + 40, y = pt.y + 2, k = clamp((q.until - step) / b.R.items.kinds.snowman.dur, 0, 1); c.beginPath(); c.arc(x, y, 10, 0, 7); c.fillStyle = INK; c.fill(); c.beginPath(); c.moveTo(x, y); c.arc(x, y, 7.5, -PI / 2, -PI / 2 + PI * 2 * k); c.closePath(); c.fillStyle = '#ffffff'; c.fill(); } // 남은 때: 줄어드는 시계판
    if (CARRY) for (const u of b.live) if (u.flask && u.flask.aim < 0 && shown(u)) { const c0 = at(u), pt = W.toScreen(c0.x, c0.y, topOf(u) + 0.75); if (!W.onScreen(pt)) continue; const x = pt.x + 17, y = pt.y, k = clamp((u.flask.until - step) / CARRY, 0, 1); c.beginPath(); c.arc(x, y, 7, 0, 7); c.fillStyle = INK; c.fill(); c.beginPath(); c.moveTo(x, y); c.arc(x, y, 5, -PI / 2, -PI / 2 + PI * 2 * k); c.closePath(); c.fillStyle = '#ffffff'; c.fill(); } // 병이 녹기까지: 작은 시계판
    aside();
  };
  // ───────── 화면 밖이거나 단추에 가린 선물: 가장자리의 화살표. 누르면 그 자리를 본다(화면을 저절로 옮기지는 않는다) ─────────
  const remain = (it) => (b.now < it.landAt ? 1 : clamp((it.goneAt - b.now) / RI.life, 0, 1)); // 녹기까지 남은 몫
  const spot = $('giftAt'), peg = $('giftPeg'); spot.tip = () => (aim ? about(b.now < aim.landAt ? null : aim.kind).replace('병사를 보내면 집어요', '오른쪽 클릭은 병사 보내기, 왼쪽 클릭은 보기') : ''); peg.tip = () => about(peg.kind);
  let boxes = [], boxAt = -1, spotKey = '', aim = null;
  spot.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); if (!aim) return; if (G.Input.fetch(e, aim)) { const s = spot.lastElementChild; s.classList.add('hop'); setTimeout(() => s.classList.remove('hop'), 1100); return; } if (!e.button) G.Input.lookAt(aim.x, aim.y); }; spot.oncontextmenu = (e) => e.preventDefault();
  const solid = () => { if (wall - boxAt < 0.2 && wall >= boxAt) return boxes; boxAt = wall; boxes = [...document.querySelectorAll('#clock,#who,#flagsUp,#wave,#boons,#toast.on,#tools,#map,#squads>*,#cmds,#hint,#aimBar,#kills')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0); return boxes; };
  function aside() {
    const it = !b.over && G.playing && b.items ? b.items[0] : null, hide = () => { if (!spot.hidden) spot.hidden = true; aim = null; }; if (!it) return hide();
    const p = W.toScreen(it.x, it.y, 0.6), R = 0.75 * W.px, l = solid(), over = (r) => Math.max(0, Math.min(p.x + R, r.right) - Math.max(p.x - R, r.left)) * Math.max(0, Math.min(p.y + R, r.bottom) - Math.max(p.y - R, r.top)), hid = l.reduce((v, r) => v + over(r), 0) / (4 * R * R);
    if (hid < 0.3 && p.x > R * 0.4 && p.x < W.w - R * 0.4 && p.y > R * 0.4 && p.y < W.h - R * 0.4) return hide();
    let x = clamp(p.x, 42, W.w - 42), y = clamp(p.y, 42, W.h - 42); const free = () => { for (let i = 0; i < 6; i++) for (const r of l) if (x > r.left - 36 && x < r.right + 36 && y > r.top - (r.top + r.bottom < W.h ? 36 : 55) && y < r.bottom + 36) y = r.top + r.bottom < W.h ? r.bottom + 37 : r.top - 56; }; /* 아래쪽 것은 화살표가 아래로 나오므로 카드에서 더 띄운다 */ free();
    for (const q of [V.stormAt, V.homeAt]) if (q && Math.hypot(q.x - x, q.y - y) < 80) { x += (x < W.w / 2 ? 1 : -1) * 96; free(); }
    const down = b.now >= it.landAt, blink = down && it.goneAt - b.now < 5 * SPS && !it.take && (wall * 2) % 1 < 0.35, key = `${it.id}/${down ? it.kind : ''}`; aim = it; if (key !== spotKey) { spotKey = key; spot.lastElementChild.innerHTML = svg(of(down ? it.kind : null)); } spot.hidden = false; spot.classList.toggle('falling', !down); spot.style.opacity = blink ? 0.45 : 1; spot.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; const p1 = `${Math.round(100 * (1 - remain(it)))}%`; if (spot.style.getPropertyValue('--p') !== p1) spot.style.setProperty('--p', p1); spot.style.setProperty('--a', `${Math.atan2(p.y - y, p.x - x)}rad`);
  }
  // 작은 지도: 편의 색 점과 헷갈리지 않게 흰 바탕의 그림으로. 내려오는 동안은 보라 고리가 번진다
  // 지도 끝에 내린 것도 그림이 잘리지 않게 안쪽으로 들인다
  const inset = (q, r) => ({ id: q.id, kind: q.kind, x: clamp(q.x, r, W.field.w - r), y: clamp(q.y, r, W.field.h - r) }); let unit = 1;
  // 그림의 테: 꼭대기에서 시계 방향으로 지워지며 남은 때를 보인다
  const rim = (c, q, r, small, k) => {
    const f = r * 0.45, len = 8 * r - 8 * f + 2 * PI * f, path = () => { c.beginPath(); c.moveTo(q.x, q.y - r); c.arcTo(q.x + r, q.y - r, q.x + r, q.y + r, f); c.arcTo(q.x + r, q.y + r, q.x - r, q.y + r, f); c.arcTo(q.x - r, q.y + r, q.x - r, q.y - r, f); c.arcTo(q.x - r, q.y - r, q.x + r, q.y - r, f); c.closePath(); };
    c.lineWidth = 2.8 * small; path(); c.strokeStyle = '#cfc3e6'; c.stroke(); if (k <= 0) return; path(); c.strokeStyle = '#7a35d8'; if (k < 1) { c.setLineDash([len * k, len]); c.lineDashOffset = -len * (1 - k); } c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
  };
  X.mini = (c, small) => {
    if (!b.items) return; unit = small;
    for (const o of b.snowmen || []) if (o.team === me) { const r = 8.5 * small, q = inset(o, r * 1.15), i = pic('snowman'); c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 3 * small; c.strokeStyle = hue(o.owner ?? V.player); c.stroke(); if (i.complete) c.drawImage(i, q.x - r * 0.72, q.y - r * 0.72, r * 1.44, r * 1.44); } // 우리 눈사람 친구: 선물(네모)과 달리 편 색 동그라미
    if (CARRY) for (const u of b.live) if (u.flask && shown(u)) { const r = 8 * small, q = inset(u, r * 1.15), i = pic('blizzard'); c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 3 * small; c.strokeStyle = hue(u.owner); c.stroke(); if (i.complete) c.drawImage(i, q.x - r * 0.75, q.y - r * 0.75, r * 1.5, r * 1.5); } // 병을 든 병사: 편 색 동그라미
    for (const o of b.items) {
      const down = b.now >= o.landAt, hop = down ? 0 : Math.abs(Math.sin(wall * 5.5)), r = (down ? 9 : 9.5 + 2 * hop) * small, k = (wall * 0.8) % 1, it = inset(o, r * 1.12); it.goneAt = o.goneAt; if (!down) { it.y = Math.max(r * 1.12, it.y - 5 * hop * small); c.beginPath(); c.arc(it.x, it.y, (8 + 13 * k) * small, 0, 7); c.lineWidth = 2.5 * small; c.strokeStyle = `rgba(150,60,240,${1 - k})`; c.stroke(); }
      if (it.goneAt - b.now < 150 && (wall * 2) % 1 < 0.35) continue; const i = pic(down ? it.kind : null), q = r * 0.86;
      c.beginPath(); c.roundRect(it.x - r, it.y - r, r * 2, r * 2, r * 0.45); c.fillStyle = '#ffffff'; c.fill(); rim(c, it, r, small, remain(o)); if (i.complete) c.drawImage(i, it.x - q, it.y - q, q * 2, q * 2);
    }
    pops = pops.filter((q) => wall - q.t < (q.foe ? 1.8 : 1)); for (const o of pops) { // 상대가 집었다: 상대 색 바탕으로 크게 튀었다 사라진다. 녹았다: 작아지며 옅어진다
      const k = (wall - o.t) / (o.foe ? 1.8 : 1), r = (o.foe ? 9 + 7 * Math.sin(Math.min(1, k * 1.6) * PI) : 9 * (1 - k)) * small, q = inset(o, Math.min(r * 1.12, 17 * small)), i = pic(o.kind), w = r * 0.72; if (r <= 0) continue; c.globalAlpha = o.foe ? Math.min(1, (1 - k) * 3) : 1 - k;
      if (o.foe) { c.beginPath(); c.arc(q.x, q.y, (10 + 26 * k) * small, 0, 7); c.fillStyle = o.hex; c.globalAlpha *= 0.45 * (1 - k); c.fill(); c.globalAlpha = Math.min(1, (1 - k) * 3); } c.beginPath(); c.roundRect(q.x - r, q.y - r, r * 2, r * 2, r * 0.45); c.fillStyle = o.hex; c.fill(); c.beginPath(); c.arc(q.x, q.y, r * 0.8, 0, 7); c.fillStyle = '#ffffff'; c.fill(); if (i.complete) c.drawImage(i, q.x - w, q.y - w, w * 2, w * 2); c.globalAlpha = 1;
    }
  };
  // 화면 위의 '오는 중' 옆: 내 부대 전체에 걸린 효과와 남은 초
  X.hud = () => {
    const l = b.over ? [] : [{ kind: 'clock', until: b.players[V.player].clock }, { kind: 'star', until: b.starT[me] }, { kind: 'blizzard', until: CARRY ? Math.max(0, ...b.live.filter((u) => u.flask && u.owner === V.player).map((u) => u.flask.until)) : 0 }, ...['skates', 'cocoa'].map((kind) => ({ kind, until: Math.max(0, ...boons.filter((q) => q.kind === kind && q.team === me && q.ids.some((id) => b.units[id].alive && b.units[id].owner === V.player)).map((q) => q.until)) }))].filter((q) => q.until > b.now), k = l.map((q) => `${svg(of(q.kind))}<span>${q.kind === 'blizzard' ? '들고 있어요' : WORD[q.kind]}</span><b>${Math.ceil((q.until - b.now) / SPS)}</b>`).map((s) => `<div>${s}</div>`).join('');
    $('cmds').classList.toggle('quick', !b.over && b.players[V.player].clock > b.now);
    if (k !== boonKey) { boonKey = k; $('boons').innerHTML = k; $('boons').hidden = !k; }
  };
  // ───────── 가서 집는 것을 물건이 알려 준다 ─────────
  // 찍은 자리가 물건 위면 그 물건. 물건 한가운데로 보내야 무리의 누군가가 집는 거리에 선다. wide: 작은 지도
  X.at = (p, wide) => (b && b.items && !b.over ? b.items.find((it) => (!wide && it.id === over) || (wide ? Math.hypot(inset(it, 10 * unit).x - p.x, inset(it, 10 * unit).y - p.y) <= Math.max(5, 9 * unit) : Math.hypot(it.x - p.x, it.y - p.y) <= 1.9)) || null : null);
  X.call = (it) => { called = { id: it.id, t: performance.now() }; };
  // 마우스가 그림 위에 있나(그림은 바닥보다 위로 서 있다)
  X.hover = (c) => {
    over = -1; let hit = null; if (c && b.items) for (const it of b.items) { const q = W.toScreen(it.x, it.y, 0.6); if (Math.hypot(q.x - c.x, q.y - c.y) < 1.7 * W.px) hit = it; }
    const key = hit ? `${hit.id}/${hit.kind}` : ''; if (key !== hinted) { hinted = key; if (hit) { const q = W.toScreen(hit.x, hit.y, 3.3); peg.kind = hit.kind; peg.style.height = `${Math.max(0, Math.round(W.toScreen(hit.x, hit.y, 0).y + W.px * 0.9 - q.y))}px`; /* 위에 자리가 없으면 물건 아래에 뜨게 */ peg.style.transform = `translate(${Math.round(q.x)}px,${Math.round(q.y)}px)`; } G.Tip.point(hit && peg); } // 올려 두면 이름과 하는 일
    if (!hit || !G.sel.size) return false; over = hit.id; return true;
  };
  X.warm = (u) => { const m = mood.get(u.id); return (m && m.cocoa) || 0; }; X.frost = (u) => { const m = mood.get(u.id); return (m && m.blizzard) || 0; };
  // 편지를 집은 뒤 '오는 중' 시간이 눈앞에서 줄어들게, 아직 덜 줄인 스텝
  X.early = () => { const k = clamp((wall - hurry - 0.25) / 1.3, 0, 1); return k < 1 ? gain * (1 - k * k * (3 - 2 * k)) : 0; };
  X.pic = pic; X.KINDS = Object.keys(KINDS); X.GIFT = svg(GIFT);
  G.Items = X;
})(window.SnowGame);
