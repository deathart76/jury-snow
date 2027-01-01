// Jury Snow! 전투 맵(1대1 은 MAPS, 셋·넷은 MANY). 설계 까닭과 측정값은 docs/rts/maps.md, 재는 도구는 tools/maps.cjs.
// - 브라우저: <script src="core/maps.js"> → window.SnowMaps, node: require('./core/maps.js'). 다른 core 파일이 없어도 읽힌다.
// - 쓰기: SnowBattle.create({ field: SnowMaps.byId(id).field, ... }). 엔진은 field 를 읽기만 한다.
// - 맵 하나: { id, name, desc, field: { w, h, camps, flag, rocks: [{ x0, y0, x1, y1 }] }, items: [[x, y]...] }
//     지형이 있는 맵은 field 에 land: [{ x, y, r, skirt, h }], bushes: [{ x, y, r }] 가 더 있고, 돌기둥인 바위에는 pillar: true 가 붙는다(docs/rts/terrain.md)
//     단위는 칸, x 는 오른쪽, y 는 아래쪽. 1대1 은 144 x 86 이고 첫 사람의 캠프가 왼쪽, 둘째 사람이 오른쪽이다.
//     캠프는 끝에서 17칸, 벽을 돌아가는 두 갈래 길은 20칸, 굽은 길은 21칸이다(첫 교전이 25초를 넘지 않게).
//     items 는 나중에 아이템이 나타날 후보 자리다. 두 캠프에서 걸어가는 거리가 비슷하고(차이 5% 이하) 바위에서 2칸 넘게 떨어져 있다.
//     어디에 무엇이 언제 나타날지는 여기서 정하지 않는다(고정 등장 금지, 판의 시드로 뽑는다).
// - MAPS 의 맵은 모두 한가운데 (72, 43)을 중심으로 반 바퀴 돌리면 자기 자신과 같다(두 진영에 공평).
//   눈폭풍의 마지막 원(반지름 9.6)은 바위로 끊기지 않게 한다. 바위의 짧은 변은 3칸 이하다(까닭은 maps.md).
// - 셋·넷용 맵(MANY)의 약속은 아래 그 자리에 적었다. 1대1 로 뽑히면 안 되므로 MAPS 에 섞지 않는다. byId 는 둘 다 찾는다.
(function (root) {
  'use strict';

  var W = 144, H = 86;   // 1대1 맵의 크기

  // 왼쪽 절반의 바위만 적고, 반 바퀴 돌린 짝을 더한다
  function turned(list) {
    return list.concat(list.map(function (r) { return { x0: W - r.x1, y0: H - r.y1, x1: W - r.x0, y1: H - r.y0 }; }));
  }
  function rock(x0, y0, x1, y1) { return { x0: x0, y0: y0, x1: x1, y1: y1 }; }
  // camp: 왼쪽 캠프가 끝에서 떨어진 거리
  function field(camp, rocks) { return { w: W, h: H, camps: [[camp, H / 2], [W - camp, H / 2]], flag: [W / 2, H / 2], rocks: rocks }; }

  // 지형을 얹는다. half: 왼쪽 절반의 둥근 땅(반 바퀴 돌린 짝을 더한다), mid: 한가운데처럼 짝이 없는 것, bushes: 왼쪽 절반의 덤불
  function terrain(f, half, mid, bushes) {
    function pair(list) { return list.concat(list.map(function (o) { var q = {}; for (var k in o) q[k] = o[k]; q.x = W - o.x; q.y = H - o.y; return q; })); }
    f.land = pair(half).concat(mid); f.bushes = pair(bushes);
    return f;
  }
  function land(x, y, r, skirt, h) { return { x: x, y: y, r: r, skirt: skirt, h: h }; }
  function bush(x, y, r) { return { x: x, y: y, r: r }; }
  function pillars(list) { list.forEach(function (r) { r.pillar = true; }); return list; }

  var MAPS = [
    {
      id: 'open', name: '넓은 들', desc: '바위가 없는 눈밭. 어디로든 돌아갈 수 있다.',
      field: field(17, []),
      items: [[72, 9.5], [72, 24], [72, 62], [72, 76.5], [72, 43]]
    },
    {
      id: 'pass', name: '고갯길', desc: '가운데 고개를 내려다보는 언덕이 양쪽에 하나씩. 덤불 우거진 샛길로 돌아 뒤를 칠 수 있다.',
      field: terrain(field(17, turned([rock(71, 18, 73, 34)])), [land(59, 27, 5, 4, 1.2)], [], [bush(63, 9, 3)]),
      items: [[72, 6.5], [72, 79.5], [72, 37], [72, 49], [72, 43]]
    },
    {
      id: 'forks', name: '두 갈래 길', desc: '큰 바위가 앞을 막는다. 위아래 길목에는 덤불, 가운데는 움푹한 분지.',
      field: terrain(field(20, turned([rock(49.5, 29, 51.5, 57)])), [], [land(72, 43, 8, 5, -1.2)], [bush(56, 17, 3), bush(56, 69, 3)]),
      items: [[72, 9.5], [72, 24], [72, 62], [72, 76.5], [72, 43]]
    },
    {
      id: 'stones', name: '바위밭', desc: '바위와 돌기둥이 흩어져 있다. 가운데 낮은 언덕을 먼저 차지하면 멀리 던진다.',
      field: terrain(field(17, turned([
        rock(37.5, 32.5, 40.5, 35.5), rock(37.5, 50.5, 40.5, 53.5),
        rock(48.5, 20.5, 51.5, 23.5), rock(48.5, 62.5, 51.5, 65.5),
        rock(61.5, 30, 64.5, 33), rock(61.5, 53, 64.5, 56),
        rock(26, 17.5, 29, 20.5), rock(26, 65.5, 29, 68.5)
      ].concat(pillars([rock(62.5, 11, 65.5, 14), rock(62.5, 72, 65.5, 75)])))), [], [land(72, 43, 5, 4, 1)], [bush(51, 31, 2.5), bush(51, 55, 2.5)]),
      items: [[72, 9.5], [72, 22.5], [72, 63.5], [72, 76.5], [72, 43]]
    },
    {
      id: 'bend', name: '굽은 길', desc: '긴 바위 벽 둘을 끼고 S자로 돌아 만난다. 길모퉁이에 덤불, 벽 뒤에 언덕. 벽 너머로는 높이 던지는 눈대포와 투석기만 닿는다.',
      field: terrain(field(21, turned([rock(49.5, 0, 51.5, 55)])), [land(63, 15, 5, 4, 1.2)], [], [bush(43, 66, 3), bush(64, 48, 2.5)]),
      items: [[56, 19], [60, 26], [84, 60], [88, 67], [72, 43]]
    },
    {
      id: 'hills', name: '언덕과 분지', desc: '언덕 위에서는 눈덩이가 더 멀리 간다. 가운데는 움푹한 분지, 곳곳에 덤불과 돌기둥이 있다.',
      field: terrain(field(17, pillars(turned([rock(57, 50, 59, 52), rock(63, 15, 65, 17), rock(38, 42, 40, 44)]))),
        [land(46, 25, 7, 4, 1.5), land(50, 65, 5, 3, 1)], [land(72, 43, 8, 4, -1.2)],
        [bush(43, 23, 2.5), bush(60, 31, 3), bush(36, 57, 3), bush(72, 21, 2.5), bush(66, 46, 2.5)]),
      items: [[72, 9.5], [72, 28], [72, 58], [72, 76.5], [72, 43]]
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
  function mirrored(w, h, list) {   // 왼쪽 위의 바위만 적는다. 가운데 줄에 걸친 바위는 겹치는 짝을 뺀다
    var out = [];
    list.forEach(function (r) {
      [r, rock(w - r.x1, r.y0, w - r.x0, r.y1), rock(r.x0, h - r.y1, r.x1, h - r.y0), rock(w - r.x1, h - r.y1, w - r.x0, h - r.y0)].forEach(function (q) {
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
    list.forEach(function (r) { for (var k = 0, q = r; k < 4; k++) { out.push(q); q = rock(n - q.y1, q.x0, n - q.y0, q.x1); } });
    return out;
  }

  var MANY = [
    {
      id: 'rooms', name: '네 마당', desc: '벽이 네 마당을 나눈다. 어귀의 덤불을 지나 가운데 언덕으로 나가야 남을 만난다.',
      players: [4], teams: [[0, 1], [2, 3]],
      field: { w: 144, h: 86, camps: [[22, 16], [22, 70], [122, 16], [122, 70]], flag: [72, 43], rocks: mirrored(144, 86, [rock(0, 42, 52, 44), rock(71, 0, 73, 22)]), land: [land(72, 43, 7, 5, 1)], bushes: four(144, 86, bush(61, 29, 3)), itemSets: [[[72, 28.6], [72, 57.4]], [[60, 43], [84, 43]]] },
      items: [[72, 43], [69, 43], [75, 43], [72, 40], [72, 46]]
    },
    {
      id: 'mill', name: '바람개비', desc: '가운데 분지로 갈까, 덤불 난 바깥 샛길로 옆집을 칠까. 네 이웃이 모두 같은 거리에 있다.',
      players: [4], teams: [[0, 1], [2, 3]],
      field: { w: 116, h: 116, camps: [[18, 18], [98, 18], [98, 98], [18, 98]], flag: [58, 58], rocks: spun(116, [rock(46, 16, 48, 42)]), land: [land(58, 58, 8, 5, -1.2)], bushes: four90(116, bush(47, 8, 3)), itemSets: [[[58, 24.2], [91.8, 58], [58, 91.8], [24.2, 58]], [[58, 7.3], [108.8, 58], [58, 108.8], [7.3, 58]]] },
      items: [[58, 58], [55, 58], [61, 58], [58, 55], [58, 61]]
    },
    {
      id: 'castle', name: '눈 성', desc: '언덕 위의 성에 문이 넷. 저마다 제 문 앞에 선다. 먼저 들어갈까, 밖에서 기다릴까.',
      players: [4], teams: [[0, 1], [2, 3]],
      field: { w: 124, h: 100, camps: [[17, 16], [17, 84], [107, 16], [107, 84]], flag: [62, 50], rocks: mirrored(124, 100, [rock(51, 28, 73, 30), rock(37, 41, 39, 59)]), land: [land(62, 50, 7, 5, 1.2)], bushes: four(124, 100, bush(42, 33, 3)), itemSets: [[[62, 16.6], [62, 83.4]], [[62, 39.3], [62, 60.7]], [[23.8, 50], [100.2, 50]]] },
      items: [[62, 50], [59, 50], [65, 50], [62, 47], [62, 53]]
    },
    {
      id: 'trio', name: '세 고개', desc: '세 사람 사이마다 벽이 하나씩. 벽 끝이 모이는 가운데에서 셋이 부딪친다.',
      players: [3],
      field: { w: 144, h: 86, camps: [[72, 10], [34, 76], [110, 76]], flag: [72, 54], rocks: [rock(28, 45, 58, 47), rock(86, 45, 116, 47), rock(71, 67, 73, 86)], land: [land(72, 54, 6, 4, 1)], bushes: [bush(64, 41, 2.5), bush(80, 41, 2.5), bush(62, 63, 2.5), bush(82, 63, 2.5)], itemSets: [[[72, 63.6], [63.6, 49.2], [80.4, 49.2]]] },
      items: [[72, 54], [72, 52], [72, 56]]
    },
    {
      id: 'fork3', name: '세 갈래 길', desc: '집 앞을 벽이 막는다. 왼쪽 이웃에게 갈지 오른쪽 이웃에게 갈지 고른다.',
      players: [3],
      field: { w: 134, h: 100, camps: [[67, 14.5], [24, 88], [110, 88]], flag: [67, 63], rocks: [rock(63, 32, 71, 34), rock(43, 56, 45, 75), rock(89, 56, 91, 75)], land: [land(67, 63, 8, 5, -1.2)], bushes: [bush(54, 42, 2.5), bush(80, 42, 2.5), bush(67, 88, 3)], itemSets: [[[67, 85.7], [46.7, 51], [87.3, 51]], [[67, 72], [57, 59], [77, 59]]] },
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
