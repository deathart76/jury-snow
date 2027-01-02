// Jury Snow! 전투 맵(1대1 은 MAPS, 셋·넷은 MANY). 설계 까닭과 측정값은 docs/rts/maps.md, 재는 도구는 tools/maps.cjs.
// - 브라우저: <script src="core/maps.js"> → window.SnowMaps, node: require('./core/maps.js'). 다른 core 파일이 없어도 읽힌다.
// - 쓰기: SnowBattle.create({ field: SnowMaps.byId(id).field, ... }). 엔진은 field 를 읽기만 한다.
// - 맵 하나: { id, name, desc, field: { w, h, camps, flag, rocks: [{ x0, y0, x1, y1 }] }, items: [[x, y]...] }
//     지형은 field 에 더 적는다(docs/rts/terrain.md): land [{ x, y, r, skirt, h }] 둥근 언덕과 분지, slabs [{ x0, y0, x1, y1, h0, h1, up }] 고지대와 그 비탈,
//     bushes [{ x, y, r }] 덤불, paces [{ x, y, r, k }] 얼음판과 깊은 눈. 바위의 kind 는 pillar, wood, house 와, 위로 던질 수 있는 water, cliff 다
//     단위는 칸, x 는 오른쪽, y 는 아래쪽. 1대1 은 144 x 86 이고 첫 사람의 캠프가 왼쪽, 둘째 사람이 오른쪽이다.
//     캠프는 끝에서 17칸, 벽을 돌아가는 두 갈래 길은 20칸, 굽은 길은 21칸이다(첫 교전이 25초를 넘지 않게).
//     items 는 나중에 아이템이 나타날 후보 자리다. 두 캠프에서 걸어가는 거리가 비슷하고(차이 5% 이하) 바위에서 2칸 넘게 떨어져 있다.
//     어디에 무엇이 언제 나타날지는 여기서 정하지 않는다(고정 등장 금지, 판의 시드로 뽑는다).
// - MAPS 의 맵은 모두 한가운데 (72, 43)을 중심으로 반 바퀴 돌리면 자기 자신과 같다(두 진영에 공평).
//   눈폭풍의 마지막 원(반지름 9.6)은 바위로 끊기지 않게 한다. kind 가 없는 바위의 짧은 변은 3칸 이하다(까닭은 maps.md).
// - 셋·넷용 맵(MANY)의 약속은 아래 그 자리에 적었다. 1대1 로 뽑히면 안 되므로 MAPS 에 섞지 않는다. byId 는 둘 다 찾는다.
(function (root) {
  'use strict';

  var W = 144, H = 86;   // 1대1 맵의 크기

  function rock(x0, y0, x1, y1) { return { x0: x0, y0: y0, x1: x1, y1: y1 }; }
  // camp: 왼쪽 캠프가 끝에서 떨어진 거리
  function field(camp, rocks) { return { w: W, h: H, camps: [[camp, H / 2], [W - camp, H / 2]], flag: [W / 2, H / 2], rocks: rocks }; }

  // 막는 것의 모양(kind). water 와 cliff 는 걷지 못하지만 던지는 것은 위로 지나간다. 없으면 맵의 모습(theme)을 따르는 바위다
  function as(kind, list) { list.forEach(function (r) { r.kind = kind; if (kind === 'pillar') r.pillar = true; }); return list; }
  function land(x, y, r, skirt, h) { return { x: x, y: y, r: r, skirt: skirt, h: h }; }
  function bush(x, y, r) { return { x: x, y: y, r: r }; }
  // 바닥: 얼음판은 빠르고 깊은 눈은 느리다(k ‰)
  function ice(x, y, r) { return { x: x, y: y, r: r, k: 1200 }; }
  function deep(x, y, r) { return { x: x, y: y, r: r, k: 750 }; }
  // 고지대: 네모난 땅 하나와 비탈들. 비탈이 아닌 가장자리는 벼랑으로 막는다. 비탈의 양옆도 막아 옆으로 올라서지 못한다
  // ramps: [쪽(w e n s), 그 변에서의 가운데 자리, 폭, 길이]
  function mesa(x0, y0, x1, y1, h, ramps) {
    var IN = 0.8, OUT = 0.4, slabs = [{ x0: x0, y0: y0, x1: x1, y1: y1, h0: h, h1: h, up: '' }], rocks = [];
    [['w', y0, y1], ['e', y0, y1], ['n', x0, x1], ['s', x0, x1]].forEach(function (s) {
      var side = s[0], upright = side === 'w' || side === 'e', from = s[1] - OUT, own = ramps.filter(function (q) { return q[0] === side; }).sort(function (a, b) { return a[1] - b[1]; });
      var edge = { w: x0, e: x1, n: y0, s: y1 }[side], out = side === 'w' || side === 'n' ? -1 : 1, a = out < 0 ? edge - OUT : edge - IN, b = out < 0 ? edge + IN : edge + OUT;
      var wall = function (p, q) { if (q - p > 0.01) rocks.push(upright ? rock(a, p, b, q) : rock(p, a, q, b)); };
      own.forEach(function (q) {
        var p0 = q[1] - q[2] / 2, p1 = q[1] + q[2] / 2, far = edge + out * q[3], lo = Math.min(edge, far), hi = Math.max(edge, far);
        wall(from, p0); from = p1;
        slabs.push(upright ? { x0: lo, y0: p0, x1: hi, y1: p1, h0: out < 0 ? 0 : h, h1: out < 0 ? h : 0, up: 'x' } : { x0: p0, y0: lo, x1: p1, y1: hi, h0: out < 0 ? 0 : h, h1: out < 0 ? h : 0, up: 'y' });
        if (upright) { rocks.push(rock(lo, p0 - IN, hi, p0), rock(lo, p1, hi, p1 + IN)); } else { rocks.push(rock(p0 - IN, lo, p0, hi), rock(p1, lo, p1 + IN, hi)); }
      });
      wall(from, s[2] + OUT);
    });
    return { slabs: slabs, rocks: as('cliff', rocks) };
  }
  // 1대1 맵 하나. half: 왼쪽 절반에 놓는 것(반 바퀴 돌린 짝을 더한다), mid: 한가운데처럼 스스로 짝인 것
  //   { rocks, mesas, land, bushes, paces }
  function plan(camp, half, mid) {
    half = half || {}; mid = mid || {};
    var get = function (o, k) { return o[k] || []; }, hills = function (o) { return get(o, 'mesas').reduce(function (l, m) { return l.concat(m.rocks); }, []); }, slabs = function (o) { return get(o, 'mesas').reduce(function (l, m) { return l.concat(m.slabs); }, []); };
    var copy = function (o, more) { var q = {}, k; for (k in o) q[k] = o[k]; for (k in more) q[k] = more[k]; return q; };
    var boxes = function (l) { return l.concat(l.map(function (r) { return copy(r, { x0: W - r.x1, y0: H - r.y1, x1: W - r.x0, y1: H - r.y0 }); })); };
    var rounds = function (l) { return l.concat(l.map(function (o) { return copy(o, { x: W - o.x, y: H - o.y }); })); };
    var turnedSlabs = boxes(slabs(half)); turnedSlabs.forEach(function (o, i) { if (i >= turnedSlabs.length / 2 && o.up) { var t = o.h0; o.h0 = o.h1; o.h1 = t; } });
    var f = field(camp, boxes(get(half, 'rocks').concat(hills(half))).concat(get(mid, 'rocks'), hills(mid)));
    f.land = rounds(get(half, 'land')).concat(get(mid, 'land')); f.slabs = turnedSlabs.concat(slabs(mid));
    f.paces = rounds(get(half, 'paces')).concat(get(mid, 'paces')); f.bushes = rounds(get(half, 'bushes')).concat(get(mid, 'bushes'));
    return f;
  }

  // theme: 화면의 모습(바위의 생김새, 바닥과 둘레의 꾸밈)
  var MAPS = [
    {
      id: 'open', name: '넓은 들', theme: 'field', desc: '막는 것이 없는 눈밭. 어디로든 돌아갈 수 있다.',
      field: field(17, []),
      items: [[72, 9.5], [72, 24], [72, 62], [72, 76.5], [72, 43]]
    },
    {
      id: 'pass', name: '고갯길', theme: 'mountain', desc: '바위산 사이의 고개 하나. 고개를 내려다보는 고지대에 오르거나, 깊은 눈이 쌓인 샛길로 돌아 뒤를 친다.',
      field: plan(17, {
        rocks: [rock(70.5, 17, 73.5, 33), rock(63, 15.5, 70.5, 18)].concat(as('wood', [rock(36, 9, 43, 12), rock(50, 66, 56, 69), rock(30, 66, 34, 69)])),
        mesas: [mesa(45, 24, 58, 36, 1.5, [['w', 30, 7, 4], ['s', 53, 7, 4]])],
        bushes: [bush(56, 8, 3), bush(45, 52, 3), bush(62, 56, 2.5)], paces: [deep(68, 7.5, 5), deep(60, 77, 4)]
      }),
      items: [[72, 7], [72, 79], [72, 37.5], [72, 48.5], [72, 43]]
    },
    {
      id: 'forks', name: '얼음 강', theme: 'river', desc: '언 강이 가운데를 가른다. 걸어서 건너는 곳은 셋뿐이지만 눈덩이는 강을 넘어간다. 가운데 넓은 다리와 위아래 얼음 여울.',
      field: plan(17, {
        rocks: as('water', [rock(71, 0, 77.5, 3.5), rock(69.5, 3.5, 76, 7), rock(68.5, 7, 75, 10.5), rock(66, 21.5, 72.5, 26), rock(67, 26, 74, 30), rock(66, 30, 72.5, 34)]).concat(as('wood', [rock(36, 8, 42, 11), rock(52, 62, 55, 68), rock(36, 72, 43, 75)])),
        mesas: [mesa(46, 22, 57, 33, 1.5, [['s', 51.5, 7, 4]])],
        bushes: [bush(59, 14, 3), bush(61, 75, 3), bush(41, 50, 2.5)], paces: [ice(71, 16, 5.5)]
      }),
      items: [[72, 15.5], [72, 70.5], [72, 38], [72, 48], [72, 43]]
    },
    {
      id: 'stones', name: '기둥 유적', theme: 'ruins', desc: '무너진 옛 성터. 가운데 단은 네 방향 비탈로 오른다. 먼저 올라가면 멀리 던지고, 부서진 벽 뒤에 서면 눈덩이를 피한다.',
      field: plan(17, {
        rocks: [rock(40, 20, 52, 22), rock(40, 22, 42, 30), rock(42, 62, 44, 71), rock(44, 69, 52, 71)].concat(as('pillar', [rock(38, 37, 40, 39), rock(38, 47, 40, 49), rock(47, 33, 49, 35), rock(47, 51, 49, 53), rock(60, 11, 62, 13), rock(62, 73, 64, 75)])),
        bushes: [bush(47, 27, 3), bush(49, 64, 2.5), bush(66, 22, 2.5)]
      }, { mesas: [mesa(61, 32.5, 83, 53.5, 1.2, [['w', 43, 9, 4], ['e', 43, 9, 4], ['n', 72, 8, 4], ['s', 72, 8, 4]])] }),
      items: [[72, 9.5], [72, 23], [72, 63], [72, 76.5], [72, 43]]
    },
    {
      id: 'bend', name: '굽은 협곡', theme: 'canyon', desc: '긴 벽 둘을 끼고 S자로 돌아 만난다. 벽 뒤 고지대에서는 돌아오는 적을 내려다본다. 벽 너머로는 높이 던지는 것만 닿는다.',
      field: plan(21, {
        rocks: [rock(49, 0, 51.5, 54)].concat(as('wood', [rock(25, 14, 32, 17), rock(30, 72, 34, 75)])),
        mesas: [mesa(51.5, 0, 66, 14, 1.5, [['s', 60, 7, 4]])],
        bushes: [bush(41, 64, 3), bush(64, 50, 2.5), bush(40, 30, 3)], paces: [ice(50, 69, 6)]
      }),
      items: [[62, 25], [66, 33], [78, 53], [82, 61], [72, 43]]
    },
    {
      id: 'hills', name: '두 고지', theme: 'pine', desc: '집 앞마다 고지대가 하나씩. 앞뒤 비탈로만 오르내린다. 가운데는 얼어붙은 호수가 있는 분지라 빨리 지나지만 내려다보인다.',
      field: plan(17, {
        rocks: as('wood', [rock(64, 12, 72, 15), rock(33, 14, 39, 17), rock(33, 69, 39, 72)]).concat(as('pillar', [rock(58, 62, 60, 64)])),
        mesas: [mesa(37, 34, 51, 52, 1.5, [['w', 43, 8, 4], ['e', 43, 8, 4]])],
        bushes: [bush(52, 22, 3), bush(48, 64, 3), bush(64, 24, 2.5)], paces: [deep(44, 24, 3.5)]
      }, { land: [land(72, 43, 8, 4, -1.2)], paces: [ice(72, 43, 7.5)] }),
      items: [[72, 7], [72, 28], [72, 58], [72, 79], [72, 43]]
    },
    {
      id: 'village', name: '눈 마을', theme: 'village', desc: '집 사이 골목으로 싸우는 마을. 큰길은 넓지만 훤히 보이고, 골목에서는 모퉁이를 돌면 바로 만난다. 가운데는 썰매장.',
      field: plan(17, {
        rocks: as('house', [rock(33, 12, 40, 17), rock(33, 27, 40, 32), rock(33, 55, 40, 60), rock(33, 69, 40, 74), rock(50, 19, 57, 24), rock(50, 36, 55, 42), rock(50, 63, 57, 68)]).concat(as('wood', [rock(52, 0, 58, 3), rock(50, 83, 56, 86)])),
        bushes: [bush(45, 29, 2.5), bush(46, 58, 2.5), bush(63, 15, 3)]
      }, { paces: [ice(72, 43, 7)] }),
      items: [[72, 9.5], [72, 25], [72, 61], [72, 76.5], [72, 43]]
    },
    {
      id: 'forest', name: '겨울 숲', theme: 'forest', desc: '나무와 덤불이 우거져 앞이 잘 안 보인다. 숨어 기다리기 좋고, 깊은 눈에 빠지면 느려진다.',
      field: plan(17, {
        rocks: as('wood', [rock(32, 21, 39, 24), rock(33, 60, 40, 63), rock(42, 37, 45, 44), rock(47, 8, 54, 11), rock(46, 72, 53, 75), rock(55, 22, 58, 30), rock(56, 54, 59, 62), rock(66, 13, 72, 16)]),
        bushes: [bush(46, 20, 3), bush(37, 42, 2.5), bush(51, 50, 3), bush(61, 36, 2.5), bush(46, 62, 3), bush(63, 20, 2.5), bush(64, 68, 3)], paces: [deep(50, 33, 4.5), deep(60, 76, 5)]
      }),
      items: [[72, 7], [72, 28], [72, 58], [72, 79], [72, 43]]
    }
  ];

  // ───────── 셋·넷이 하는 맵 ─────────
  // MAPS 와 따로 둔다(MAPS 는 1대1 의 "아무거나"가 통째로 뽑아 쓴다). 위의 형식에 세 가지를 더한다.
  //   players: [4]          몇 사람용인가. 캠프의 수와 같다. i 번째 사람이 camps[i] 에 선다
  //   teams: [[0, 1], [2, 3]]  2대2 의 편 짝(캠프 번호). 이웃한 캠프끼리 한 편이다. 셋용에는 없다
  //   items 는 모든 캠프에서 걷는 거리의 차이가 15% 이하인 자리다. 캠프가 셋 넷이면 가운데 둘레뿐이다.
  //   field.itemSets: [[[x, y]...]...]  짝지은 자리. 하나하나는 가까운 사람이 있지만 한 묶음 전체는 모두에게 같다. 묶음에서 하나를 고르게 뽑거나 함께 떨어뜨리면 공평하다
  // 넷용은 좌우·위아래 거울이나 네 번 돌리기로 자기 자신과 같다. 셋용은 좌우 거울이고, 나머지 한 자리는 걷는 거리로 맞췄다.
  // 전장의 크기와 깃발(눈폭풍의 가운데)이 맵마다 다르다. field.w, field.h, field.flag 를 읽어 써야 한다.
  function like(r, x0, y0, x1, y1) { var q = {}; for (var k in r) q[k] = r[k]; q.x0 = x0; q.y0 = y0; q.x1 = x1; q.y1 = y1; return q; }   // 모양은 같고 자리만 다른 바위
  function mirrored(w, h, list) {   // 왼쪽 위의 바위만 적는다. 가운데 줄에 걸친 바위는 겹치는 짝을 뺀다
    var out = [];
    list.forEach(function (r) {
      [r, like(r, w - r.x1, r.y0, w - r.x0, r.y1), like(r, r.x0, h - r.y1, r.x1, h - r.y0), like(r, w - r.x1, h - r.y1, w - r.x0, h - r.y0)].forEach(function (q) {
        if (!out.some(function (o) { return o.x0 === q.x0 && o.y0 === q.y0 && o.x1 === q.x1 && o.y1 === q.y1; })) out.push(q);
      });
    });
    return out;
  }
  // 점(둥근 땅, 덤불)의 짝: 거울로 넷, 네 번 돌려 넷
  function at(o, x, y) { var q = {}; for (var k in o) q[k] = o[k]; q.x = x; q.y = y; return q; }
  function four(w, h, o) { return [o, at(o, w - o.x, o.y), at(o, o.x, h - o.y), at(o, w - o.x, h - o.y)]; }
  function four90(n, o) { for (var k = 0, q = o, out = []; k < 4; k++) { out.push(q); q = at(o, n - q.y, q.x); } return out; }
  function spun(n, list) {   // 정사각형 전장에서 90도씩 돌린 넷
    var out = [];
    list.forEach(function (r) { for (var k = 0, q = r; k < 4; k++) { out.push(q); q = like(q, n - q.y1, q.x0, n - q.y0, q.x1); } });
    return out;
  }

  // 셋용의 좌우 짝
  function beside(w, list) { return list.concat(list.map(function (r) { return like(r, w - r.x1, r.y0, w - r.x0, r.y1); })); }

  var KEEP = mesa(60, 33, 84, 53, 1.2, [['w', 43, 9, 4], ['e', 43, 9, 4], ['n', 72, 9, 4], ['s', 72, 9, 4]]);      // 네 마당의 가운데 단
  var FORT = mesa(49, 37, 75, 63, 1.5, [['w', 50, 9, 4], ['e', 50, 9, 4], ['n', 62, 9, 4], ['s', 62, 9, 4]]);      // 눈 성의 성채
  var MANY = [
    {
      id: 'rooms', name: '네 마당', theme: 'village', desc: '언 개울과 숲이 네 마당을 나눈다. 개울 너머로는 던질 수 있다. 가운데 단에 먼저 오르면 네 길이 다 보인다.',
      players: [4], teams: [[0, 1], [2, 3]],
      field: {
        w: 144, h: 86, camps: [[22, 16], [22, 70], [122, 16], [122, 70]], flag: [72, 43],
        rocks: mirrored(144, 86, as('water', [rock(0, 40.5, 15, 45.5), rock(15, 39.75, 29, 46.25), rock(29, 40.5, 42, 45.5)]).concat(as('wood', [rock(70, 0, 74, 16)]), as('house', [rock(42, 20, 48, 25)]), as('pillar', [rock(48, 32, 50, 34)]))).concat(KEEP.rocks),
        slabs: KEEP.slabs, land: [], bushes: four(144, 86, bush(58, 20, 3)).concat(four(144, 86, bush(36, 33, 2.5))), paces: [ice(72, 43, 6)],
        itemSets: [[[72, 24], [72, 62]], [[50, 43], [94, 43]]]
      },
      items: [[72, 43], [69, 43], [75, 43], [72, 40], [72, 46]]
    },
    {
      id: 'mill', name: '바람개비', theme: 'canyon', desc: '가운데 얼음 분지로 갈까, 덤불 난 바깥 샛길로 옆집을 칠까. 네 이웃이 모두 같은 거리에 있다.',
      players: [4], teams: [[0, 1], [2, 3]],
      field: {
        w: 116, h: 116, camps: [[18, 18], [98, 18], [98, 98], [18, 98]], flag: [58, 58],
        rocks: spun(116, [rock(46, 16, 48, 40)].concat(as('wood', [rock(28, 36, 34, 39), rock(56, 12, 62, 15)]), as('pillar', [rock(36, 50, 38, 52)]), as('water', [rock(57, 25, 64, 28), rock(58.5, 23.5, 62.5, 25), rock(58.5, 28, 62.5, 29.5)]))),
        land: [land(58, 58, 9, 5, -1.2)], bushes: four90(116, bush(47, 8, 3)).concat(four90(116, bush(38, 26, 3))), paces: [ice(58, 58, 8)].concat(four90(116, deep(70, 8, 4.5))),
        itemSets: [[[58, 35], [81, 58], [58, 81], [35, 58]], [[58, 7.3], [108.8, 58], [58, 108.8], [7.3, 58]]]
      },
      items: [[58, 58], [55, 58], [61, 58], [58, 55], [58, 61]]
    },
    {
      id: 'castle', name: '눈 성', theme: 'ruins', desc: '가운데 성채에 비탈이 넷. 저마다 제 쪽 모퉁이에서 온다. 먼저 올라갈까, 성벽 밖에서 기다릴까.',
      players: [4], teams: [[0, 1], [2, 3]],
      field: {
        w: 124, h: 100, camps: [[17, 16], [17, 84], [107, 16], [107, 84]], flag: [62, 50],
        rocks: mirrored(124, 100, [rock(52, 20, 72, 22), rock(32, 42, 34, 58)].concat(as('pillar', [rock(36, 26, 38, 28)]), as('wood', [rock(36, 0, 42, 3), rock(8, 36, 11, 41)]))).concat(FORT.rocks),
        slabs: FORT.slabs, land: [], bushes: four(124, 100, bush(42, 33, 3)).concat(four(124, 100, bush(46, 14, 2.5))), paces: four(124, 100, deep(22, 40, 4)),
        itemSets: [[[62, 14], [62, 86]], [[62, 42], [62, 58]], [[22, 50], [102, 50]]]
      },
      items: [[62, 50], [59, 50], [65, 50], [62, 47], [62, 53]]
    },
    {
      id: 'trio', name: '세 고개', theme: 'mountain', desc: '세 사람 사이마다 언 강과 숲이 하나씩. 강 너머로는 던질 수 있다. 길이 모이는 가운데 언덕에서 셋이 부딪친다.',
      players: [3],
      field: {
        w: 144, h: 86, camps: [[72, 10], [34, 76], [110, 76]], flag: [72, 54],
        rocks: beside(144, as('water', [rock(24, 43.75, 35, 48.75), rock(35, 43, 46, 48), rock(46, 42.25, 57, 47.25)]).concat(as('wood', [rock(44, 24, 51, 27), rock(8, 56, 14, 59)]), as('pillar', [rock(50, 60, 52, 62)]))).concat(as('wood', [rock(70, 67, 74, 86)])),
        land: [land(72, 54, 6, 4, 1)], bushes: [bush(62, 37, 3), bush(82, 37, 3), bush(60, 70, 2.5), bush(84, 70, 2.5), bush(40, 36, 3), bush(104, 36, 3)], paces: [deep(22, 34, 5), deep(122, 34, 5)],
        itemSets: [[[72, 63.6], [63.6, 49.2], [80.4, 49.2]]]
      },
      items: [[72, 54], [72, 52], [72, 56]]
    },
    {
      id: 'fork3', name: '세 갈래 길', theme: 'forest', desc: '집 앞을 벽이 막는다. 왼쪽 이웃에게 갈지 오른쪽 이웃에게 갈지 고른다. 가운데는 얼어붙은 호수.',
      players: [3],
      field: {
        w: 134, h: 100, camps: [[67, 14.5], [24, 88], [110, 88]], flag: [67, 63],
        rocks: [rock(62, 32, 72, 34)].concat(beside(134, [rock(43, 56, 45, 75)].concat(as('wood', [rock(36, 34, 43, 37), rock(20, 60, 26, 63), rock(46, 12, 49, 18)]), as('water', [rock(10, 41.25, 24, 44.75), rock(12, 40, 22, 41.25), rock(12, 44.75, 22, 46)])))),
        land: [land(67, 63, 9, 5, -1.2)], bushes: [bush(54, 42, 2.5), bush(80, 42, 2.5), bush(67, 88, 3), bush(33, 50, 3), bush(101, 50, 3), bush(52, 24, 2.5), bush(82, 24, 2.5)], paces: [ice(67, 63, 8)],
        itemSets: [[[67, 85.7], [46.7, 51], [87.3, 51]], [[67, 72], [57, 59], [77, 59]]]
      },
      items: [[67, 63], [67, 60], [67, 66]]
    }
  ];

  function byId(id) {
    var all = MAPS.concat(MANY);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    throw new Error('없는 맵입니다: ' + id);
  }

  var api = { MAPS: MAPS, MANY: MANY, byId: byId };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SnowMaps = api;
})(typeof window !== 'undefined' ? window : null);
