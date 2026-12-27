// Jury Snow! 새싹 진영 병종 자료: 첫 여섯 병종(docs/rts/roster-sprout.md 의 수치 그대로)과 장판 종류 자료.
// - 브라우저: <script src="core/units-tribes.js"> 다음에 이 파일 → SnowUnits.addUnits('sprout', ...) 로 더한다. node: require('./units-sprout.js')
// - 스크립트 순서: units.js, units-tribes.js, units-sprout.js, battle.js, tribes.js, skills-sprout.js, ...
// - 장판 종류(봄비 rain, 꽃밭 meadow, 나무 그늘 grove)의 자료는 SnowUnits.TRIBE_ZONES.sprout 에 둔다. 등록(SnowTribes.addZoneKinds)은 core/skills-sprout.js 가 tribes.js 뒤에서 한다
// - 길이는 칸, 시간은 스텝(30스텝 = 1초), 속도는 칸/초. 수치는 2026-12-26 의 맞춤 값이다(docs/rts/roster-sprout.md, 측정 경과는 docs/rts/tribes.md 6.5절)
(function (root) {
  'use strict';

  var BASE = (typeof module !== 'undefined' && module.exports) ? require('./units-tribes.js') : root.SnowUnits;

  // ───────── 장판 종류 자료(SnowTribes.addZoneKinds 가 읽는 모양) ─────────
  // every 스텝마다 안의 유닛에게 적용. walls 는 내부 10 배 정수(보이는 값 40 → 400)
  var ZONES = {
    // 봄비: 물뿌리개꾼의 장판. 아군 회복 18‰ · 자람 +3000 · 불씨 끔, 적의 눈벽을 깎는다. 병사 하나에 하나
    rain: { every: 30, cap: 1, capPer: 'unit', burn: false, clear: false, allies: { healPermille: 18, grow: 3000, clearEmber: true }, walls: 400 },
    // 꽃밭: 홀씨포가 남긴다. 아군 회복 6‰ · 자람 +1500, 적은 느려진다. 불이 닿으면, 치우면 사라진다. 병사 하나에 셋
    meadow: { every: 30, cap: 3, capPer: 'unit', burn: true, clear: true, allies: { healPermille: 6, grow: 1500 }, foes: { slow: 25, slowDur: 35 } },
    // 나무 그늘: 어미 나무가 뿌리내리면 따라붙는 장판. 안의 아군이 싸우는 중에도 초마다 4‰ 낫고 자람 +1500(찬바람을 맞으면 안 낫는다). 뿌리 장판이라 cap 을 두지 않는다
    grove: { every: 30, allies: { healPermille: 4, grow: 1500 } },
    // 벌 떼: 꿀벌지기의 벌 떼 풀기가 남긴다. 안의 적은 치유를 못 받고(찬바람) 조금씩 쏘인다(hurt 는 내부 정수, 보이는 값 0.8). 불이 닿으면 사라진다. 병사 하나에 하나
    bees: { every: 15, cap: 1, capPer: 'unit', burn: true, clear: false, foes: { chill: 20, hurt: 20 } }
  };
  BASE.TRIBE_ZONES = BASE.TRIBE_ZONES || {};
  BASE.TRIBE_ZONES.sprout = ZONES;

  // ───────── 병종 ─────────
  var UNITS = [
    // 앞줄: 멈춰 서면 뿌리내려 밀리지 않는 말뚝이 된다
    {
      id: 'stump', no: 101, name: '그루터기지기', tier: 1, price: 100, hand: 1, tribe: 'sprout', group: 'front',
      body: { size: 'M', radius: 0.60, weight: 7, hp: 300, armor: 1, speed: 1.9, accel: 8, sight: 7, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 8.5, range: 0.5, cooldown: 30, windup: 6, backswing: 8,
        acquire: 5, prefer: 'near', onHit: { slow: 30, slowDur: 30 } },
      // 1초 서 있으면 뿌리내린다: 무게 ×8, 초당 최대 체력의 1% 회복. 움직이려면 뽑는 데 1초
      root: { after: 30, weightMult: 8, regenEvery: 30, regenPermille: 10, uproot: 30 },
      skillSlots: 1, equipped: ['rootSpread'],
      runes: [],
      packs: [{ name: '말뚝 박기', skills: ['rootSpread'], runes: [null] }, { name: '줄 끊기', skills: ['rootLine'], runes: [null] }],
      skills: [
        { id: 'rootSpread', name: '뿌리 뻗기', use: '둘레의 적을 느리게 한다. 둘러싸였을 때', cast: 'instant', who: 'all', windup: 12, cooldown: 450, auto: true, autoWhen: 'crowd',
          p: { radius: 2.5, dtype: 'impact', damage: 5.8, slow: 40, slowDur: 75, autoRange: 2.3, autoCount: 2 } },
        // 손으로 겨눠 쓴다(저절로 없음). 한 줄의 적을 모두 느리게 하고 멈칫시킨다(core/tribes.js 의 한 줄 치기)
        { id: 'rootLine', name: '뿌리 줄기', use: '고른 쪽으로 뿌리를 뻗어 한 줄의 적을 느리게 한다. 몰려오는 줄을 끊을 때', cast: 'dir', who: 'one', windup: 18, cooldown: 600, bot: { every: 600, line: { reach: 7, half: 0.55, least: 120 } },
          p: { dtype: 'impact', damage: 7, range: 7, width: 1.1, slow: 50, slowDur: 90, stun: 8, backswing: 10 } }
      ]
    },
    // 사수: 작은 콩알을 쉬지 않고 쏜다
    {
      id: 'pea', no: 102, name: '완두콩 사수', tier: 1, price: 40, hand: 1, tribe: 'sprout', group: 'shot',
      body: { size: 'S', radius: 0.38, weight: 2, hp: 58, armor: 0, speed: 2.9, accel: 28, sight: 8, line: 1, slides: false },
      attack: { kind: 'direct', dtype: 'snow', damage: 3.05, range: 4.5, cooldown: 15, windup: 2, backswing: 3,
        projSpeed: 16, acquire: 5.5, prefer: 'near', onHit: {}, kite: 3.5 },
      skillSlots: 1, equipped: ['podBurst'],
      runes: [],
      packs: [{ name: '콩알 퍼붓기', skills: ['podBurst'], runes: [null] }, { name: '줄 꿰기', skills: ['peaLance'], runes: [null] }],
      skills: [
        // 앞 부채꼴(삽꾼의 눈 끼얹기와 같은 틀)
        { id: 'podBurst', name: '콩깍지 터뜨리기', use: '앞의 적에게 콩알을 흩뿌려 늦춘다. 가까이 붙었을 때', cast: 'instant', who: 'all', windup: 10, cooldown: 360, auto: true, autoWhen: 'cone',
          p: { range: 3.5, side: 0.6, dtype: 'snow', damage: 5.1, slow: 20, slowDur: 30, autoRange: 3.2, autoCount: 2 } },
        // 손으로 겨눠 쓴다(저절로 없음). 한 줄의 적을 꿰뚫어 조금 아프게 하고 느리게 한다. 한 번에 한 명만 쏘지만 사수가 많아 잇달아 쏠 수 있다
        { id: 'peaLance', name: '콩깍지 창', use: '고른 쪽으로 콩알을 한 줄로 쏘아 꿰뚫는다. 한 줄로 오는 적에게', cast: 'dir', who: 'one', windup: 10, cooldown: 600, bot: { every: 600, line: { reach: 8, half: 0.35, least: 110 } },
          p: { dtype: 'snow', damage: 8.1, range: 8, width: 0.7, slow: 25, slowDur: 45, backswing: 8 } }
      ]
    },
    // 지원: 아군을 고치고, 봄비로 여럿을 한 번에 살리며 빨리 자라게 한다
    {
      id: 'waterer', no: 103, name: '물뿌리개꾼', tier: 1, price: 65, hand: 1, tribe: 'sprout', group: 'help',
      body: { size: 'S', radius: 0.42, weight: 3, hp: 98, armor: 0, speed: 2.7, accel: 15, sight: 8, line: 2, slides: false },
      attack: { kind: 'heal', amount: 2.5, range: 4, cooldown: 30, windup: 3, backswing: 3,
        acquire: 6, prefer: 'hurtAlly', cleanse: true },
      alt: { kind: 'direct', dtype: 'snow', damage: 2.2, range: 4, cooldown: 30, windup: 4, backswing: 6,
        projSpeed: 15, acquire: 5, prefer: 'near', onHit: {} },
      skillSlots: 1, equipped: ['springRain'],
      runes: [],
      packs: [{ name: '봄비 내리기', skills: ['springRain'], runes: [null] }],
      skills: [
        // 지점에 봄비 장판(rain). 5초 동안 안의 아군이 15% 낫고 자람이 15% 오르고 불씨가 꺼진다. 적의 눈벽은 녹는다. 저절로는 눈붙이의 함박눈과 같은 조건
        { id: 'springRain', name: '봄비', use: '지점에 비를 내려 아군을 고치고 빨리 자라게 한다. 여럿이 다쳤을 때', cast: 'point', who: 'one', range: 6, windup: 15, cooldown: 750, auto: true,
          p: { zone: 'rain', radius: 4, dur: 150, autoCount: 4, autoMissing: 25 } }
      ]
    },
    // 포격: 느린 홀씨를 넓게 떨어뜨려 꽃밭을 깐다
    {
      id: 'sporer', no: 104, name: '홀씨포', tier: 1, price: 100, hand: 2, tribe: 'sprout', group: 'siege',
      body: { size: 'M', radius: 0.50, weight: 4, hp: 83, armor: 0, speed: 2.1, accel: 6, sight: 8, line: 2, slides: false },
      attack: { kind: 'lob', dtype: 'snow', damage: 11.6, range: 11, minRange: 4, cooldown: 100, windup: 30, backswing: 12,
        flight: 60, rIn: 1.0, rOut: 2.2, acquire: 11, prefer: 'cluster', reveal: 60, onHit: { slow: 30, slowDur: 45 }, kite: 5,
        leave: { zone: 'meadow', radius: 2.0, dur: 120 } },
      skillSlots: 1, equipped: ['bigSpore'],
      runes: [],
      packs: [{ name: '꽃밭 깔기', skills: ['bigSpore'], runes: [null] }],
      skills: [
        // 큰 곡사(눈대포의 큰 눈뭉치와 같은 틀). 떨어진 자리에 큰 꽃밭
        { id: 'bigSpore', name: '큰 홀씨', use: '큰 홀씨를 떨어뜨려 넓은 꽃밭을 깐다. 자리 잡은 적을 상대할 때', cast: 'point', who: 'one', range: 11, windup: 40, cooldown: 900, auto: true,
          p: { autoLob: true, autoCount: 3, minRange: 4, dtype: 'snow', damage: 19.1, flight: 75, rIn: 1.5, rOut: 3.0, slow: 40, slowDur: 60, friendlyNum: 1, friendlyDen: 2,
            leave: { zone: 'meadow', radius: 3.2, dur: 180 } } }
      ]
    },
    // 기동: 눈벽과 병사를 뛰어넘어 뒷줄에 내려앉는다
    {
      id: 'frogRider', no: 105, name: '개구리 기수', tier: 1, price: 85, hand: 2, tribe: 'sprout', group: 'move',
      body: { size: 'M', radius: 0.50, weight: 3, hp: 172, armor: 0, speed: 4.6, accel: 12, sight: 8, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 12.3, range: 0.5, cooldown: 24, windup: 4, backswing: 6,
        acquire: 7, prefer: 'back', onHit: { knock: 0.3, stun: 4 } },
      skillSlots: 1, equipped: ['leap'],
      runes: [],
      packs: [{ name: '뒷줄 덮치기', skills: ['leap'], runes: [null] }, { name: '골라 뛰기', skills: ['leapTo'], runes: [null] }],
      skills: [
        { id: 'leap', name: '폴짝', use: '눈벽과 병사를 뛰어넘어 내려앉으며 둘레를 밀친다. 뒷줄을 노릴 때', cast: 'instant', who: 'all', windup: 6, cooldown: 300, auto: true, autoWhen: 'near',
          p: { dist: 5, autoMin: 2, autoMax: 5, speed: 10, dtype: 'impact', damage: 12.3, radius: 1.2, knock: 0.8, stun: 6 } },
        // 손으로 자리를 찍어 쓴다(저절로 없음). 폴짝보다 멀리 뛰고 더 넓게 밀친다
        { id: 'leapTo', name: '멀리 뛰기', use: '고른 자리로 뛰어 내려앉으며 둘레를 밀친다. 뒷줄 한가운데를 노릴 때', cast: 'point', who: 'one', range: 7, clamp: true, windup: 6, cooldown: 420, bot: { every: 300, crowd: { radius: 1.6, reach: 7, least: 90 } },
          p: { dist: 7, speed: 11, dtype: 'impact', damage: 13.9, radius: 1.6, knock: 1.2, stun: 10 } }
      ]
    },
    // 고유: 걸어가 뿌리내리면 그 둘레가 작은 캠프가 된다(되살리기는 넣지 않았다)
    {
      id: 'elderTree', no: 106, name: '어미 나무', tier: 1, price: 260, hand: 2, tribe: 'sprout', group: 'own',
      body: { size: 'L', radius: 0.85, weight: 12, hp: 520, armor: 1, speed: 1.8, accel: 5, sight: 7, line: 0, slides: false },
      attack: { kind: 'sweep', dtype: 'impact', damage: 18, range: 0.8, cooldown: 45, windup: 14, backswing: 12,
        radius: 1.4, acquire: 5, prefer: 'near', onHit: { knock: 0.8, stun: 8 } },
      root: { after: 45, weightMult: 8, regenEvery: 30, regenPermille: 6, uproot: 60, zone: { kind: 'grove', radius: 4 } },
      skillSlots: 1, equipped: ['branchSlam'],
      runes: [],
      packs: [{ name: '작은 캠프', skills: ['branchSlam'], runes: [null] }, { name: '밀어내기', skills: ['branchSweep'], runes: [null] }],
      skills: [
        // 둘레 내려치기(대장의 발 구르기와 같은 틀)
        { id: 'branchSlam', name: '가지 내려치기', use: '둘레의 적을 내려쳐 멈칫시킨다. 둘러싸였을 때', cast: 'instant', who: 'all', windup: 20, cooldown: 480, auto: true, autoWhen: 'crowd',
          p: { radius: 3.0, dtype: 'impact', damage: 16.2, knock: 1.2, stun: 14, backswing: 12, autoRange: 2.8, autoCount: 3 } },
        // 손으로 겨눠 쓴다(저절로 없음). 고른 쪽 부채꼴의 적을 멀리 밀어낸다. side 는 부채꼴 반각의 코사인(0.5 = 60도)
        { id: 'branchSweep', name: '가지 휩쓸기', use: '고른 쪽의 적을 멀리 밀어낸다. 달라붙은 떼를 떼어 낼 때', cast: 'dir', who: 'one', windup: 16, cooldown: 420, bot: { line: { reach: 3.4, half: 1.6, least: 80 } },
          p: { range: 3.4, side: 0.5, dtype: 'impact', damage: 16.2, knock: 2.2, stun: 8, backswing: 12 } }
      ]
    },
    // 사수: 벌 떼가 눈벽과 아군 머리 위를 넘어가 쏜다(작고 빠른 곡사). 쏘인 적은 잠깐 치유를 못 받는다(찬바람). 뒷줄부터 노린다
    {
      id: 'beeKeeper', no: 107, name: '꿀벌지기', tier: 1, price: 60, hand: 2, tribe: 'sprout', group: 'shot', draft: true,   // 아직 공개 전: 화면의 직접 짜기와 봇 부대·추천 부대에 넣지 않는다. 균형과 그림이 갖춰지면 뗀다
      body: { size: 'S', radius: 0.40, weight: 2, hp: 62, armor: 0, speed: 2.8, accel: 20, sight: 8, line: 1, slides: false },
      attack: { kind: 'lob', dtype: 'snow', damage: 4.2, range: 6.5, minRange: 1.5, cooldown: 40, windup: 8, backswing: 6,
        flight: 24, rIn: 0.5, rOut: 0.9, acquire: 7, prefer: 'back', onHit: { chill: 60 }, kite: 4 },
      skillSlots: 1, equipped: ['beeSwarm'],
      runes: [],
      packs: [{ name: '벌 떼 풀기', skills: ['beeSwarm'], runes: [null] }],
      skills: [
        // 큰 곡사(큰 홀씨와 같은 틀). 떨어진 자리에 벌 떼 장판이 남아 그 안의 적은 치유를 못 받는다. 아군은 안 쏜다
        { id: 'beeSwarm', name: '벌 떼 풀기', use: '고른 자리에 벌 떼를 풀어 그 둘레의 적이 치유를 못 받게 한다. 눈붙이가 모인 곳이나 몰아칠 자리에', cast: 'point', who: 'one', range: 7, windup: 20, cooldown: 660, auto: true,
          p: { autoLob: true, autoCount: 3, minRange: 2, dtype: 'snow', damage: 6, flight: 36, rIn: 1.2, rOut: 2.6, chill: 60, friendlyNum: 0, friendlyDen: 1,
            leave: { zone: 'bees', radius: 2.8, dur: 150 } } }
      ]
    },
    // 포격: 땅에서 죽순이 솟아 적을 멈칫시킨다(느린 곡사와 같은 틀. 곡사는 한가운데 맞은 적을 밀지 못해 밀침은 손 스킬에만 둔다). 손 스킬로 줄을 갈라 잠깐 대나무 벽을 세운다
    {
      id: 'bambooPlanter', no: 108, name: '죽순 심기꾼', tier: 1, price: 90, hand: 3, tribe: 'sprout', group: 'siege', draft: true,   // 아직 공개 전: 화면의 직접 짜기와 봇 부대·추천 부대에 넣지 않는다. 균형과 그림이 갖춰지면 뗀다
      body: { size: 'M', radius: 0.48, weight: 4, hp: 88, armor: 0, speed: 2.3, accel: 8, sight: 8, line: 2, slides: false },
      attack: { kind: 'lob', dtype: 'impact', damage: 9.5, range: 8, minRange: 2.5, cooldown: 90, windup: 24, backswing: 10,
        flight: 36, rIn: 0.7, rOut: 1.3, acquire: 8, prefer: 'cluster', reveal: 30, onHit: { stun: 10 }, kite: 4 },
      skillSlots: 1, equipped: ['bambooLine'],
      runes: [],
      packs: [{ name: '줄 가르기', skills: ['bambooLine'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다(저절로 없음). 고른 쪽 near 칸 앞에서부터 range 칸의 줄에 delay 스텝 뒤 죽순이 솟는다: 줄 위의 적을 옆으로 밀치고 멈칫시키며,
        // 대나무 벽 count 토막(토막 length 칸, 사이 gap 칸)이 life 스텝 남는다. 벽은 눈벽과 같은 틀이고(엔진의 b.walls) 불 장판에 탄다. 한 사람에 cap 토막까지
        { id: 'bambooLine', name: '죽순 줄', use: '고른 쪽에 죽순을 줄지어 솟게 해 적을 밀치고, 잠깐 대나무 벽으로 적의 줄을 가른다. 뭉쳐 오는 적에게', cast: 'dir', who: 'one', windup: 20, cooldown: 660, bot: { every: 600, line: { reach: 7, half: 0.7, least: 110 } },
          p: { near: 1.0, range: 6.4, width: 1.4, delay: 45, dtype: 'impact', damage: 12, knock: 1.1, stun: 12, backswing: 10,
            wall: { count: 3, length: 1.8, gap: 0.5, thick: 0.5, hp: 70, life: 180, cap: 6 } } }
      ]
    }
  ];
  BASE.addUnits('sprout', UNITS);

  if (typeof module !== 'undefined' && module.exports) module.exports = BASE;
  if (root) root.SnowUnits = BASE;
})(typeof window !== 'undefined' ? window : null);
