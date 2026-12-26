// Jury Snow! 진영별 병종 표 나누기. 눈사람 18종은 core/units.js 에 그대로 두고, 다른 진영의 병종은 여기로 더한다.
// - 브라우저: <script src="core/units.js"> 다음에 이 파일 → window.SnowUnits 에 덧붙는다. node: require('./units-tribes.js')
// - SnowUnits.UNITS 와 byId 는 건드리지 않는다(눈사람 18종 그대로). 모든 진영에서 찾으려면 SnowUnits.unit(id), 모두 합친 목록은 SnowUnits.all()
// - 스크립트 순서: units.js, units-tribes.js(와 units-*.js), battle.js, tribes.js, ...
(function (root) {
  'use strict';

  var BASE = (typeof module !== 'undefined' && module.exports) ? require('./units.js') : root.SnowUnits;

  var TRIBE_UNITS = { snow: BASE.UNITS, sprout: [], fire: [], human: [] };
  // 눈사람 18종의 역할군. 다른 진영의 병종도 같은 역할군 이름을 쓴다
  var GROUPS = {
    front: ['shovel', 'shield', 'blower'],
    shot: ['thrower', 'sniper', 'dogRider'],
    move: ['sled', 'wolfRider', 'scout', 'bomber'],
    help: ['healer', 'drummer', 'trapper', 'fisher'],
    siege: ['cannon', 'catapult'],
    own: ['captain', 'rabbitHero']
  };

  // 모든 진영의 병종을 합친 목록(눈사람, 새싹, 불꽃, 인간 차례)
  function all() {
    var out = [];
    for (var t in TRIBE_UNITS) out = out.concat(TRIBE_UNITS[t]);
    return out;
  }
  // 병종이 어느 진영 것인가. tribe 필드가 없으면 눈사람. 없는 병종이면 ''
  function tribeOf(id) {
    for (var t in TRIBE_UNITS) for (var i = 0; i < TRIBE_UNITS[t].length; i++) if (TRIBE_UNITS[t][i].id === id) return TRIBE_UNITS[t][i].tribe || t;
    return '';
  }
  // 모든 진영에서 병종 하나를 찾는다
  function unit(id) {
    for (var t in TRIBE_UNITS) for (var i = 0; i < TRIBE_UNITS[t].length; i++) if (TRIBE_UNITS[t][i].id === id) return TRIBE_UNITS[t][i];
    return null;
  }
  // 한 진영에 병종을 더한다. 같은 id 가 어느 진영에든 있거나, tribe·group 이 맞지 않으면 예외
  function addUnits(tribe, list) {
    if (!TRIBE_UNITS[tribe] || tribe === 'snow') throw new Error('병종을 더할 수 없는 진영입니다: ' + tribe);
    var seen = {};
    for (var i = 0; i < list.length; i++) {
      var u = list[i];
      if (unit(u.id) || seen[u.id]) throw new Error('이미 있는 병종입니다: ' + u.id);
      if (u.tribe !== tribe) throw new Error(u.id + '의 tribe 가 ' + tribe + ' 이어야 합니다: ' + u.tribe);
      if (!GROUPS[u.group]) throw new Error(u.id + '의 group 이 없습니다: ' + u.group);
      seen[u.id] = true;
    }
    for (var k = 0; k < list.length; k++) TRIBE_UNITS[tribe].push(list[k]);
  }

  BASE.TRIBE_UNITS = TRIBE_UNITS;
  BASE.GROUPS = GROUPS;
  BASE.all = all;
  BASE.tribeOf = tribeOf;
  BASE.unit = unit;
  BASE.addUnits = addUnits;

  if (typeof module !== 'undefined' && module.exports) module.exports = BASE;
  if (root) root.SnowUnits = BASE;
})(typeof window !== 'undefined' ? window : null);
