// Jury Snow! 새싹 진영 병종 자료: 첫 여섯 병종과 둘째~넷째 묶음(docs/rts/roster-sprout.md 의 수치 그대로)과 장판 종류 자료.
// 2026-12-31: 새싹 전체의 걸음 ×0.8, 체력 ×1.05(잠정. 네 종족이 18종씩 찬 뒤 다시 맞춘다)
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
    rain: { every: 30, cap: 1, capPer: 'unit', burn: false, clear: false, washes: true, start: { clearEmber: true, wet: 90 }, allies: { healPermille: 18, grow: 3000, clearEmber: true }, walls: 400 },   // washes: 비가 적의 재 구름을 씻어 낸다. start: 비가 내리는 순간 그 안의 아군은 불씨가 꺼지고 wet 스텝 동안 새 불씨가 안 붙는다(한 번만. 그 뒤로는 틱마다 불씨만 끈다)
    // 꽃밭: 홀씨포가 남긴다. 아군 회복 6‰ · 자람 +1500, 적은 느려진다. 불이 닿으면, 치우면 사라진다. 병사 하나에 셋
    meadow: { every: 30, cap: 3, capPer: 'unit', burn: true, clear: true, allies: { healPermille: 6, grow: 1500 }, foes: { slow: 25, slowDur: 35 } },
    // 나무 그늘: 어미 나무가 뿌리내리면 따라붙는 장판. 안의 아군이 싸우는 중에도 초마다 4‰ 낫고 자람 +1500(찬바람을 맞으면 안 낫는다). 뿌리 장판이라 cap 을 두지 않는다
    grove: { every: 30, allies: { healPermille: 4, grow: 1500 } },
    // 벌 떼: 꿀벌지기의 벌 떼 풀기가 남긴다. 안의 적은 치유를 못 받고(찬바람) 조금씩 쏘인다(hurt 는 내부 정수, 보이는 값 0.5. 벌 떼의 몫은 피해가 아니라 치유를 끊는 것이다). 불이 닿으면 사라진다. 한 사람에 하나(새로 풀면 앞의 것이 사라진다)
    bees: { every: 15, cap: 1, burn: true, clear: false, foes: { chill: 20, hurt: 12 } },
    // 가시밭: 찔레지기의 가시밭 깔기가 남긴다. 안의 적은 느려지고, 움직이는 동안 찔린다(hurtMove 는 내부 정수, 보이는 값 2). 서 있으면 안 찔린다. 불이 닿으면 타고 삽으로 치운다. 병사 하나에 하나
    thorns: { kno: 101, every: 10, cap: 1, capPer: 'unit', burn: true, clear: true, foes: { slow: 35, slowDur: 15, hurtMove: 50 } },
    // 꽃가루 구름: 꽃가루꾼이 날린 송이. 떠 있는 동안 그 편에게 둘레(r + sight 칸)가 보인다. 병사 하나에 cap 송이, 한 사람에 모두 합쳐 capAll 송이. 안의 적은 every 스텝마다 재채기한다(멈칫과 드러남). 불이 닿으면 다치게 하지 않고 사라진다(2027-01-01 사용자)
    pollen: { kno: 100, every: 45, cap: 3, capPer: 'unit', capAll: 12, burn: true, clear: true, foes: { stun: 5, reveal: 60 }, sight: 2.4 },
    // 씨앗: 새순 병정이 쓰러진 자리. 하는 일은 되살아남뿐이다(core/tribes.js 의 rise). 불이 닿으면 타고 삽으로 치운다
    seed: { kno: 140, every: 30, burn: true, clear: true }
  };
  BASE.TRIBE_ZONES = BASE.TRIBE_ZONES || {};
  BASE.TRIBE_ZONES.sprout = ZONES;

  // ───────── 병종 ─────────
  var UNITS = [
    // 앞줄: 멈춰 서면 뿌리내려 밀리지 않는 말뚝이 된다
    {
      id: 'stump', no: 101, name: '그루터기지기', tier: 1, price: 100, hand: 1, tribe: 'sprout', group: 'front',
      body: { size: 'M', radius: 0.60, weight: 7, hp: 315, armor: 1, speed: 1.52, accel: 8, sight: 7, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 8.5, range: 0.5, cooldown: 30, windup: 6, backswing: 8,
        acquire: 5, prefer: 'near', onHit: { slow: 30, slowDur: 30 } },
      // 1초 서 있으면 뿌리내린다: 무게 ×8, 초당 최대 체력의 1% 회복. 움직이려면 뽑는 데 1초
      root: { after: 30, weightMult: 8, regenEvery: 30, regenPermille: 10, uproot: 30, bark: { after: 30, stacks: 8, regrow: 120 } },
      skillSlots: 1, equipped: ['rootSpread'],
      runes: [
        { id: 'deepRoot', draft: true, name: '깊은 뿌리', use: '뿌리내리고 뽑는 데 오래 걸린다. 뿌리내린 동안 두 배로 낫는다', good: '자리 지키는 싸움, 길목', bad: '계속 옮겨야 하는 판, 눈폭풍, 포격', set: { 'root.after': 75, 'root.uproot': 60, 'root.regenPermille': 12 } },
        { id: 'shallowRoot', draft: true, name: '얕은 뿌리', use: '금방 뿌리내리고 금방 뽑는다. 뿌리내린 동안 덜 낫는다', good: '계속 옮겨야 하는 판, 달아나는 적 쫓기, 눈폭풍', bad: '한자리에서 버티는 싸움', set: { 'root.after': 10, 'root.uproot': 10, 'root.regenPermille': 10 } }
      ],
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
      body: { size: 'S', radius: 0.38, weight: 2, hp: 61, armor: 0, speed: 2.32, accel: 28, sight: 8, line: 1, slides: false },
      attack: { kind: 'direct', dtype: 'snow', damage: 3.05, range: 4.5, cooldown: 15, windup: 2, backswing: 3,
        projSpeed: 16, acquire: 5.5, prefer: 'near', onHit: {}, kite: 3.5 },
      skillSlots: 1, equipped: ['podBurst'],
      runes: [
        { id: 'longPod', name: '긴 콩깍지', use: '더 멀리 쏘고 더 뜸하게 쏜다', good: '물러나며 싸우기, 근접 상대', bad: '맞서서 쏘는 싸움', set: { 'attack.range': 5.2, 'attack.acquire': 6.2, 'attack.cooldown': 17 } },
        { id: 'stickyPea', name: '끈끈한 콩', use: '맞은 적이 느려진다. 피해는 준다', good: '달려드는 근접, 달아나는 적', bad: '체력 싸움', set: { 'attack.onHit.slow': 25, 'attack.onHit.slowDur': 30, 'attack.damage': ['x', 1] } }
      ],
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
      body: { size: 'S', radius: 0.42, weight: 3, hp: 103, armor: 0, speed: 2.16, accel: 15, sight: 8, line: 2, slides: false },
      attack: { kind: 'heal', amount: 2.5, range: 4, cooldown: 30, windup: 3, backswing: 3,
        acquire: 6, prefer: 'hurtAlly', cleanse: true },
      alt: { kind: 'direct', dtype: 'snow', damage: 2.2, range: 4, cooldown: 30, windup: 4, backswing: 6,
        projSpeed: 15, acquire: 5, prefer: 'near', onHit: {} },
      skillSlots: 1, equipped: ['springRain'],
      runes: [
        { id: 'bigCan', name: '큰 물뿌리개', use: '더 멀리서 고치고 더 뜸하게 고친다', good: '넓게 선 부대, 앞줄이 멀리 나간 싸움', bad: '한 명을 살려야 할 때', set: { 'attack.range': 6, 'attack.acquire': 8, 'attack.cooldown': 32 } },
        { id: 'drizzle', name: '가랑비', use: '봄비가 넓게 내리고 금방 그친다', good: '넓게 선 부대, 불씨가 여럿에게 붙었을 때', bad: '뭉쳐 버티는 싸움', set: { 'skill.springRain.p.radius': 5.5, 'skill.springRain.p.dur': 135 } }
      ],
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
      body: { size: 'M', radius: 0.50, weight: 4, hp: 87, armor: 0, speed: 1.68, accel: 6, sight: 8, line: 2, slides: false },
      attack: { kind: 'lob', dtype: 'snow', damage: 11.6, range: 11, minRange: 4, cooldown: 100, windup: 30, backswing: 12,
        flight: 48, rIn: 1.0, rOut: 2.2, acquire: 11, prefer: 'cluster', reveal: 60, onHit: { slow: 30, slowDur: 45 }, kite: 5,
        leave: { zone: 'meadow', radius: 2.3, dur: 144 } },
      skillSlots: 1, equipped: ['bigSpore'],
      runes: [
        { id: 'fastSpore', name: '빠른 홀씨', use: '홀씨가 빨리 떨어진다. 좁게 터지고 꽃밭이 금방 진다', good: '빠른 적, 움직이는 무리', bad: '자리 지키는 싸움(꽃밭이 없다)', set: { 'attack.flight': 36, 'attack.rOut': 2.2, 'attack.leave.dur': 130 } },
        { id: 'wideMeadow', name: '넓은 꽃밭', use: '꽃밭이 넓고 오래 간다. 덜 아프다', good: '길목, 버티는 싸움', bad: '불꽃(꽃밭이 탄다), 빠른 적', set: { 'attack.damage': ['x', 0.8], 'attack.leave.radius': 3.0, 'attack.leave.dur': 180 } }
      ],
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
      body: { size: 'M', radius: 0.50, weight: 3, hp: 181, armor: 0, speed: 3.68, accel: 12, sight: 8, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 12.3, range: 0.5, cooldown: 24, windup: 4, backswing: 6,
        acquire: 7, prefer: 'back', onHit: { knock: 0.3, stun: 4 } },
      skillSlots: 1, equipped: ['leap'],
      runes: [
        { id: 'springLegs', draft: true, name: '용수철 다리', use: '더 멀리 뛰고 더 뜸하게 뛴다', good: '깊이 숨은 뒷줄', bad: '여러 번 뛰어야 하는 싸움', set: { 'skill.leap.p.dist': 7, 'skill.leap.p.autoMax': 6, 'skill.leap.cooldown': 300 } },
        { id: 'heavyLanding', draft: true, name: '묵직한 착지', use: '가까이 뛰어 넓게 밀치고 오래 멈칫시킨다', good: '달라붙은 근접 떼', bad: '멀리 선 뒷줄', set: { 'skill.leap.p.dist': 3.5, 'skill.leap.p.autoMax': 3.5, 'skill.leap.p.radius': 1.8, 'skill.leap.p.stun': 12 } }
      ],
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
      body: { size: 'L', radius: 0.85, weight: 12, hp: 464, armor: 1, speed: 1.44, accel: 5, sight: 7, line: 0, slides: false },   // 546 에서 15% 내렸다(같은 값의 부대보다 너무 세서. 한 그루·세 그루 512판에 승률 −8.6)
      attack: { kind: 'sweep', dtype: 'impact', damage: 18, range: 0.8, cooldown: 45, windup: 14, backswing: 12,
        radius: 1.4, acquire: 5, prefer: 'near', onHit: { knock: 0.8, stun: 8 } },
      root: { after: 45, weightMult: 8, regenEvery: 30, regenPermille: 6, uproot: 60, zone: { kind: 'grove', radius: 4 } },
      skillSlots: 1, equipped: ['branchSlam'],
      runes: [
        { id: 'wideShade', draft: true, name: '넓은 그늘', use: '나무 그늘이 넓다. 뿌리내리고 뽑는 데 오래 걸린다', good: '크게 뭉쳐 버티는 부대', bad: '계속 옮겨야 하는 판', set: { 'root.zone.radius': 5.5, 'root.after': 60, 'root.uproot': 60 } },
        { id: 'walkingTree', draft: true, name: '걷는 나무', use: '뿌리를 내리지 않고 빨리 걷는다. 그늘과 회복이 없다', good: '밀고 나가는 부대, 눈폭풍', bad: '버티는 싸움', set: { 'root.after': 99999, 'body.speed': 2.72 } }
      ],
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
    // 사수: 벌 떼가 눈벽과 아군 머리 위를 넘어가 쏜다(작고 빠른 곡사). 뒷줄부터 노린다. 치유를 끊는 것(찬바람)은 스킬 벌 떼 풀기만 한다(평타에도 붙였더니 콩밭 부대의 힘이 너무 불어났다)
    {
      id: 'beeKeeper', no: 107, name: '꿀벌지기', tier: 1, price: 60, hand: 2, tribe: 'sprout', group: 'shot',
      body: { size: 'S', radius: 0.40, weight: 2, hp: 65, armor: 0, speed: 2.24, accel: 20, sight: 8, line: 1, slides: false },
      attack: { kind: 'lob', dtype: 'snow', damage: 4.8, range: 5.5, minRange: 1.5, cooldown: 40, windup: 8, backswing: 6,
        flight: 24, rIn: 0.5, rOut: 0.9, acquire: 7, prefer: 'back', onHit: {}, kite: 4, lockSteps: 1 },   // lockSteps: 벌은 여럿이 같은 적을 잇달아 쏴도 헛치지 않는다(core/tribes.js 의 tickSting)
      skillSlots: 1, equipped: ['beeSwarm'],
      runes: [],
      packs: [{ name: '벌 떼 풀기', skills: ['beeSwarm'], runes: [null] }],
      skills: [
        // 큰 곡사(큰 홀씨와 같은 틀). 떨어진 자리에 벌 떼 장판이 남아 그 안의 적은 치유를 못 받는다. 아군은 안 쏜다
        { id: 'beeSwarm', name: '벌 떼 풀기', use: '고른 자리에 벌 떼를 풀어 그 둘레의 적이 치유를 못 받게 한다. 눈붙이가 모인 곳이나 몰아칠 자리에', cast: 'point', who: 'one', range: 7, windup: 20, cooldown: 660, auto: true,
          p: { autoLob: true, autoCount: 3, minRange: 2, dtype: 'snow', damage: 3, flight: 36, rIn: 1.2, rOut: 2.6, chill: 60, friendlyNum: 0, friendlyDen: 1,
            leave: { zone: 'bees', radius: 3.0, dur: 150 }, share: 300 } }
      ]
    },
    // 포격: 땅에서 죽순이 솟아 적을 멈칫시킨다(느린 곡사와 같은 틀. 곡사는 한가운데 맞은 적을 밀지 못해 밀침은 손 스킬에만 둔다). 손 스킬로 줄을 갈라 잠깐 대나무 벽을 세운다
    {
      id: 'bambooPlanter', no: 108, name: '죽순 심기꾼', tier: 1, price: 90, hand: 3, tribe: 'sprout', group: 'siege',
      body: { size: 'M', radius: 0.48, weight: 4, hp: 92, armor: 0, speed: 1.84, accel: 8, sight: 8, line: 2, slides: false },
      attack: { kind: 'lob', dtype: 'impact', damage: 15, range: 6.5, minRange: 2.5, cooldown: 90, windup: 24, backswing: 10,
        flight: 36, rIn: 0.7, rOut: 1.3, acquire: 8, prefer: 'cluster', reveal: 30, onHit: { stun: 10 }, kite: 4 },
      skillSlots: 1, equipped: ['bambooLine'],
      runes: [],
      packs: [{ name: '줄 가르기', skills: ['bambooLine'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다(저절로 없음). 고른 자리를 가운데로, 쓴 병사가 보는 쪽에 가로로 length 칸의 줄에 delay 스텝 뒤 죽순이 솟는다:
        // 줄 위의 적을 줄 밖(가까운 쪽)으로 밀치고 멈칫시키며, 대나무 벽 count 토막(토막 length 칸, 사이 gap 칸)이 life 스텝 남는다.
        // 벽은 엔진의 눈벽과 같은 틀(b.walls)이되 몸만 막고 탄은 지나간다(open). 불 장판에 탄다. 한 사람에 cap 토막까지.
        // 달려오는 적의 앞을 막고 그 사이로 쏘거나, 적의 앞줄과 뒷줄 사이를 가른다
        { id: 'bambooLine', name: '죽순 줄', use: '고른 자리에 가로로 죽순을 줄지어 솟게 해 적을 밀치고, 잠깐 대나무 벽으로 길을 막는다. 달려오는 적의 앞에, 적의 줄 한가운데에', cast: 'point', who: 'one', range: 7, windup: 20, cooldown: 660, bot: { every: 600, crowd: { radius: 2.4, reach: 7, least: 110 } },
          p: { minRange: 2.5, length: 6.4, width: 1.4, delay: 45, dtype: 'impact', damage: 12, knock: 1.1, stun: 12, backswing: 10,
            wall: { count: 3, length: 1.8, gap: 0.5, thick: 0.5, hp: 70, life: 180, cap: 6 } } }
      ]
    },
    // ───────── 셋째 묶음 ─────────
    // 앞줄: 가시 덤불 몸. 붙어서 때린 적이 때릴 때마다 찔린다(thorn). 불씨가 붙어 있는 동안은 가시가 타서 안 찔린다. 손 스킬로 가시밭을 깐다
    {
      id: 'bramble', no: 109, name: '찔레지기', tier: 1, price: 70, hand: 2, tribe: 'sprout', group: 'front',
      body: { size: 'M', radius: 0.50, weight: 6, hp: 240, armor: 0, speed: 2, accel: 10, sight: 7, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 9, range: 0.5, cooldown: 30, windup: 6, backswing: 6,
        acquire: 5, prefer: 'near', onHit: { slow: 25, slowDur: 30 } },
      thorn: { damage: 2.4, dtype: 'impact' },
      skillSlots: 1, equipped: ['thornPatch'],
      runes: [],
      packs: [{ name: '가시밭 깔기', skills: ['thornPatch'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다(저절로 없음). 고른 자리에 가시밭 장판: 지나는 적이 느려지고 움직이는 동안 찔린다
        { id: 'thornPatch', name: '가시밭 깔기', use: '고른 자리에 가시밭을 깔아 지나는 적을 늦추고 찌른다. 달려드는 적의 길목에', cast: 'point', who: 'one', range: 5, windup: 15, cooldown: 600, bot: { every: 240, crowd: { radius: 2.4, reach: 5, least: 120 } },
          p: { zone: 'thorns', radius: 2.4, dur: 210, backswing: 8 } }
      ]
    },
    // 기동: 작고 빠른 떼. 혼자서는 약하다. 스킬 영차로 곁의 개미들이 함께 적 하나를 들어 우리 캠프 쪽으로 옮긴다(손을 보탠 개미가 많을수록 멀리)
    {
      id: 'ant', no: 110, name: '개미 일꾼', tier: 1, price: 30, hand: 2, tribe: 'sprout', group: 'move',
      body: { size: 'S', radius: 0.30, weight: 1, hp: 59, armor: 0, speed: 4, accel: 24, sight: 7, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 4.4, range: 0.4, cooldown: 18, windup: 3, backswing: 4,
        acquire: 5.5, prefer: 'near' },
      skillSlots: 1, equipped: ['heave'],
      runes: [],
      packs: [{ name: '영차', skills: ['heave'], runes: [null] }],
      skills: [
        // 고른 적 곁(reach 칸)의 준비된 개미가 모두 함께 든다: 한 마리마다 per 칸, max 칸까지 우리 캠프 쪽으로 옮기고 그동안 멈칫. 보탠 개미는 모두 쿨타임을 쓴다.
        // 무거운 적(heavyWeight 초과)은 heavyPermille‰ 만, 불길이 hot % 넘게 남은 불꽃 병사는 뜨거워서 못 든다. 저절로는 값 price 이상의 적 곁에 count 마리가 모였을 때
        { id: 'heave', name: '영차', use: '곁의 개미들이 함께 적 하나를 들어 우리 쪽으로 옮긴다. 개미가 많이 모였을 때, 적의 뒷줄을 끌어낼 때', cast: 'target', who: 'one', range: 1.0, windup: 8, cooldown: 540, auto: true,
          p: { reach: 2.0, per: 1.1, max: 5.5, steps: 36, stun: 40, dtype: 'impact', damage: 2, heavyWeight: 6, heavyPermille: 400, hot: 50, autoHeave: { count: 3, price: 60 }, backswing: 6 } }
      ]
    },
    // ───────── 넷째 묶음 ─────────
    // 앞줄: 적 병사를 쓰러뜨릴 때마다 창에 마디가 하나 늘어 창이 길어지고 세진다(grows). 처음에는 값보다 약하고 마디 2 가 제값이다. 그루터기지기 뒤에서 찌른다
    {
      id: 'spearman', no: 111, name: '대나무 창꾼', tier: 1, price: 55, hand: 1, tribe: 'sprout', group: 'front',
      body: { size: 'M', radius: 0.45, weight: 4, hp: 150, armor: 0, speed: 2.24, accel: 12, sight: 7, line: 1, slides: false },
      // 평타는 마디 0 의 값이다(사거리 reach[0], 피해 grows.damage × dmgPermille[0] ÷ 1000). 되살아나면 엔진이 이 값으로 돌려놓는다
      attack: { kind: 'melee', dtype: 'impact', damage: 7.04, range: 0.8, cooldown: 28, windup: 5, backswing: 6,
        acquire: 5, prefer: 'near', onHit: {} },
      grows: { by: 'kill', max: 4, damage: 8, reach: [0.8, 1.15, 1.5, 1.85, 2.2], dmgPermille: [880, 940, 1000, 1060, 1120] },
      skillSlots: 1, equipped: ['thrustAll'],
      runes: [],
      packs: [{ name: '일제히 찌르기', skills: ['thrustAll'], runes: [null] }],
      skills: [
        { id: 'thrustAll', name: '일제히 찌르기', use: '창이 닿는 적을 한꺼번에 세게 찌르고 멈칫시킨다. 적이 벽에 붙었을 때, 쓰러뜨릴 적이 코앞일 때', cast: 'instant', who: 'all', windup: 6, cooldown: 330, auto: true,
          p: { reachPlus: 0.8, damagePermille: 1500, stun: 6, dtype: 'impact', backswing: 8, autoThrust: 3 } }
      ]
    },
    // 지원: 꽃가루를 날려 보낸다. 꽃가루는 스스로 떠가며 퍼지고(어디로 갈지는 고를 수 없다) 지나는 둘레를 보여 준다. 닿은 적은 재채기한다. 평타에 맞은 적은 드러난다
    {
      id: 'pollener', no: 112, name: '꽃가루꾼', tier: 1, price: 60, hand: 2, tribe: 'sprout', group: 'help',
      body: { size: 'S', radius: 0.40, weight: 2, hp: 101, armor: 0, speed: 2.24, accel: 16, sight: 8, line: 2, slides: false },
      attack: { kind: 'direct', dtype: 'snow', damage: 3.2, range: 4.5, cooldown: 36, windup: 4, backswing: 6,
        projSpeed: 14, acquire: 5.5, prefer: 'near', onHit: { reveal: 90 }, kite: 3.5 },
      skillSlots: 1, equipped: ['pollenCloud'],
      runes: [],
      packs: [{ name: '꽃가루 날리기', skills: ['pollenCloud'], runes: [null] }],
      skills: [
        // 겨누지 않는다(저절로도 쓴다: core/skills-sprout.js 의 autoPollen). 제 둘레에서 송이 puffs 개가 서로 다른 쪽으로 drift 칸/초로 떠가며 퍼지고 dur 스텝 남는다.
        // 어디로 갈지는 판의 난수가 정하고 turn 스텝마다 조금씩 틀어진다(플레이어가 고르지 못한다). 송이마다 그 편에게 둘레가 보인다(장판 pollen 의 sight)
        { id: 'pollenCloud', name: '꽃가루 구름', use: '꽃가루를 날려 보낸다. 꽃가루는 둥실둥실 떠가며 퍼지고, 지나는 곳이 환히 보인다. 닿은 적은 재채기한다. 어디로 갈지는 고를 수 없다. 불이 닿으면 사라진다', cast: 'instant', who: 'one', windup: 12, cooldown: 900, auto: true,
          p: { zone: 'pollen', radius: 2.0, dur: 900, puffs: 3, drift: 0.45, turn: 60, start: 1.0, autoPollen: 1, backswing: 8 } }
      ]
    },
    // 사수: 큰 몸 잡이. 같은 적에게 가시가 박힐수록 더 아프다(barb)
    {
      id: 'roser', no: 113, name: '가시 장미꾼', tier: 1, price: 90, hand: 2, tribe: 'sprout', group: 'shot',
      body: { size: 'S', radius: 0.40, weight: 2, hp: 58, armor: 0, speed: 2.16, accel: 14, sight: 9, line: 2, slides: false },
      attack: { kind: 'direct', dtype: 'ice', damage: 6, range: 5.5, cooldown: 30, windup: 6, backswing: 6,
        projSpeed: 18, acquire: 7.5, prefer: 'big', onHit: { barb: 1 }, kite: 4 },
      // 맞을 때마다 한 겹(max 까지). 겹마다 이 병종의 평타가 permille‰ 더 아프다. dur 스텝 안에 다시 안 박히면 모두 빠진다. 겹은 적에게 붙어서 여러 장미꾼이 함께 쌓는다
      barb: { max: 4, dur: 120, permille: 150 },
      skillSlots: 1, equipped: ['deepThorn'],
      runes: [],
      packs: [{ name: '깊이 박기', skills: ['deepThorn'], runes: [null] }],
      skills: [
        // 적을 겨눠 쓴다. 저절로는 큰 고드름과 같은 고르기(큰 몸과 비싼 적)
        { id: 'deepThorn', name: '가시 깊이 박기', use: '고른 적에게 큰 가시를 박아 가시를 가득 쌓는다. 다른 장미꾼이 쏘는 큰 적에게', cast: 'target', who: 'one', range: 8, windup: 20, cooldown: 600, auto: true, autoWhen: 'prize',
          p: { dtype: 'ice', damage: 16, barb: 4, stun: 6, backswing: 10 } }
      ]
    },
    // 지원: 거름을 뿌려 둘레 아군을 바로 한 단계 자라게 한다. 평타는 약하다
    {
      id: 'manurer', no: 114, name: '거름꾼', tier: 1, price: 55, hand: 2, tribe: 'sprout', group: 'help',
      body: { size: 'S', radius: 0.42, weight: 3, hp: 89, armor: 0, speed: 2.16, accel: 15, sight: 8, line: 2, slides: false },
      attack: { kind: 'direct', dtype: 'snow', damage: 2.4, range: 4.5, cooldown: 30, windup: 4, backswing: 6,
        projSpeed: 15, acquire: 5.5, prefer: 'near', onHit: {}, kite: 3.5 },
      skillSlots: 1, equipped: ['manure'],
      runes: [],
      packs: [{ name: '거름 뿌리기', skills: ['manure'], runes: [null] }],
      skills: [
        // grow 34000 = 자람 한 단계(화면의 떡잎 → 잎 → 꽃 은 가득의 3분의 1마다 바뀐다. view/battle-tribe.js)
        { id: 'manure', name: '거름 뿌리기', use: '고른 자리에 거름을 뿌려 둘레 아군을 바로 한 단계 자라게 한다. 싸우기 앞서 뭉쳐 있을 때', cast: 'point', who: 'one', range: 6, windup: 15, cooldown: 750, auto: true,
          p: { radius: 3, grow: 34000, autoGrow: 5, backswing: 8 } }
      ]
    },
    // 앞줄: 싼 근접 떼. 쓰러지면 씨앗이 남아 8초 뒤 한 번만 다시 돋는다(seed). 밟히거나 타거나 삽에 치워지면 못 돋는다
    {
      id: 'sproutling', no: 117, name: '새순 병정', tier: 1, price: 25, hand: 1, tribe: 'sprout', group: 'front',
      body: { size: 'S', radius: 0.34, weight: 2, hp: 59, armor: 0, speed: 2, accel: 18, sight: 7, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 3.6, range: 0.5, cooldown: 24, windup: 6, backswing: 5,
        acquire: 5, prefer: 'near', onHit: {} },
      // dur 스텝 뒤 최대 체력의 hpPermille‰ 로 돋는다. 적이 trample 스텝 넘게 이어서 밟고 서 있으면 못 돋는다. r 은 씨앗의 반지름
      seed: { r: 0.45, dur: 240, hpPermille: 500, trample: 30 },
      skillSlots: 1, equipped: ['rouse'],
      runes: [],
      packs: [{ name: '깨우기', skills: ['rouse'], runes: [null] }],
      skills: [
        { id: 'rouse', name: '깨우기', use: '둘레의 씨앗을 바로 돋운다. 적이 씨앗을 밟거나 태우기 전에', cast: 'instant', who: 'one', windup: 15, cooldown: 600, auto: true,
          p: { radius: 3.5, max: 3, autoRouse: 1, backswing: 6 } }
      ]
    },
    // 기동: 땅 위에서는 느리고, 스킬로 땅속을 지나 적의 발밑에서 솟는다. 상대는 흙 두둑과 솟을 자리를 보고 비키거나, 준비할 때 끊거나, 삽으로 파낸다
    {
      id: 'mole', no: 118, name: '두더지 굴꾼', tier: 1, price: 85, hand: 3, tribe: 'sprout', group: 'move',
      body: { size: 'M', radius: 0.50, weight: 4, hp: 173, armor: 0, speed: 2.24, accel: 12, sight: 7, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 11.5, range: 0.5, cooldown: 26, windup: 6, backswing: 6,
        acquire: 6, prefer: 'back', onHit: {} },
      skillSlots: 1, equipped: ['burrow'],
      runes: [],
      packs: [{ name: '땅굴 파기', skills: ['burrow'], runes: [null] }],
      skills: [
        // speed 칸/초로 땅속을 가서 pop 스텝 들썩인 뒤 솟아 radius 칸 안의 적을 친다. rest: 솟은 뒤 못 움직이는 스텝. foundStun·foundReveal: 파내졌을 때
        { id: 'burrow', name: '땅굴 파기', use: '고른 자리까지 땅속으로 가서 솟으며 둘레를 멈칫시킨다. 눈벽 너머, 자리 잡은 뒷줄 밑으로', cast: 'point', who: 'one', range: 9, clamp: true, windup: 15, cooldown: 480, bot: { every: 150, crowd: { radius: 1.6, reach: 9, least: 80 } },
          p: { minRange: 1.5, speed: 6, pop: 18, strike: 6, dtype: 'impact', damage: 14, radius: 1.4, stun: 14, rest: 12, foundStun: 20, foundReveal: 60 } }
      ]
    }
  ];
  BASE.addUnits('sprout', UNITS);

  // ───────── 다섯째 묶음(풀피리꾼, 슬라임 영웅). v33.3 에 공개 ─────────
  // 새 장판: 꽃길(슬라임 영웅이 지나간 자리). 불이 닿으면 타고 삽으로 치운다
  ZONES.bloom = { kno: 121, every: 30, cap: 8, capPer: 'unit', burn: true, clear: true, allies: { healPermille: 6, grow: 3000 } };
  BASE.addUnits('sprout', [
    // 지원: 자장가. 둘레의 적이 겹겹이 느려지고 세 겹이면 존다
    {
      id: 'reedPiper', no: 115, name: '풀피리꾼', tier: 1, price: 65, hand: 2, tribe: 'sprout', group: 'help',
      body: { size: 'S', radius: 0.40, weight: 2, hp: 108, armor: 0, speed: 2.2, accel: 14, sight: 8, line: 2, slides: false },
      attack: { kind: 'direct', dtype: 'snow', damage: 3.6, range: 4, cooldown: 36, windup: 4, backswing: 6,
        projSpeed: 14, acquire: 5, prefer: 'near', onHit: {}, kite: 3.5 },
      skillSlots: 1, equipped: ['lullaby'],
      runes: [],
      packs: [{ name: '자장가', skills: ['lullaby'], runes: [null] }],
      skills: [
        // 켜면 dur 스텝 동안 걸어 다니며 분다. every 스텝마다 radius 칸의 적에게 한 겹(겹마다 slow 만큼 더 느려짐). max 겹이면 sleep 스텝 존다.
        // hold 스텝 동안 새 겹이 없으면 겹이 사라진다. 한 번 졸았던 적은 ward 스텝 동안 겹이 안 쌓인다. 불길이 hot % 넘게 남은 불꽃 병사는 졸지 않는다
        { id: 'lullaby', name: '자장가', use: '자장가를 불어 둘레의 적을 점점 느리게 하고 끝내 졸게 한다. 때리면 깨니 졸린 적은 남겨 둔다', cast: 'instant', who: 'one', windup: 10, cooldown: 600, auto: true,   // 저절로는 core/skills-sprout.js 의 tickLullAuto(곁의 아군이 불면 기다린다)
          p: { radius: 4.5, dur: 150, every: 30, slow: 20, max: 3, hold: 60, sleep: 60, ward: 150, hot: 50, autoRange: 4.2, autoCount: 3 } }
      ]
    },
    // 고유(영웅): 지나간 자리에 꽃길이 남고, 둘레 아군을 한 번에 꽃 피운다
    {
      id: 'flowerHero', no: 116, name: '슬라임 영웅', tier: 3, price: 1300, hand: 3, hero: true, tribe: 'sprout', group: 'own',
      body: { size: 'L', radius: 0.70, weight: 5, hp: 850, armor: 2, speed: 3.5, accel: 24, sight: 9, line: 1, slides: false },
      attack: { kind: 'direct', dtype: 'snow', damage: 37, range: 5.5, cooldown: 24, windup: 6, backswing: 6,
        projSpeed: 15, acquire: 7, prefer: 'near', onHit: { slow: 20, slowDur: 30 }, splash: { radius: 1, num: 1, den: 2 }, kite: 4 },
      trail: { minSpeed: 1, every: 18, zone: 'bloom', radius: 1.2, dur: 210 },
      skillSlots: 3, equipped: ['fullBloom'],
      runes: [],
      packs: [{ name: '말랑 대장', skills: ['fullBloom', 'gulp', 'boing'], runes: [null] }],
      skills: [
        // 둘레의 아군(자람 게이지)을 바로 가득 자라게 하고 조금 고친다. 저절로는 덜 자란 아군이 autoBloom 명 넘게 둘레에 있고 적이 foeNear 칸 안에 있을 때
        { id: 'fullBloom', name: '활짝 피우기', use: '둘레의 아군을 한꺼번에 꽃 피운다. 크게 맞붙기 바로 앞에', cast: 'instant', who: 'one', windup: 12, cooldown: 900, auto: true,
          p: { radius: 5, healPermille: 80, autoBloom: 4, young: 66000, foeNear: 8, backswing: 8 } },
        // 꿀꺽 삼키기: dur 스텝 동안 몸에서 radius 칸 안으로 들어온 적의 눈덩이(직사, dtype 'snow')를 max 개까지 삼킨다. 불씨가 붙은 것·고드름·구슬은 못 삼킨다
        // 하나마다 제 체력이 heal 만큼 찬다. 그동안에도 걷고 던진다. 멈칫하면 끊긴다
        // 그동안 douse 스텝마다 몸에서 wet 칸 안의 아군(저도)에게 붙은 불씨를 꺼 준다
        { id: 'gulp', name: '꿀꺽 삼키기', use: '몸을 부풀려 둘레로 날아오는 눈덩이를 삼키고 그만큼 기운을 차린다. 불붙은 것은 못 삼키지만, 촉촉한 몸으로 둘레 아군의 불씨를 꺼 준다. 끝나면 끈적하게 뱉어 둘레의 적을 치고 한동안 공격을 느리게 한다. 눈덩이가 쏟아지는 앞줄에서', cast: 'instant', who: 'one', windup: 8, cooldown: 600, bot: { crowd: { radius: 4, reach: 7, least: 200, pals: 3 } },
          p: { dur: 150, radius: 3, max: 40, heal: 4, douse: 8, wet: 6.5, spitR: 3.5, dtype: 'impact', damage: 24, per: 1, slow: 30, slowDur: 90, glue: 350, glueDur: 120, backswing: 0 } },
        // 통통 튀기: 고른 쪽으로 dist 칸씩 hops 번 튄다(눈벽과 몸을 넘는다). 내려앉을 때마다 몸에서 radius 칸 안의 적을 치고 느리게 하고, 그 자리에 꽃길(장판 zone)을 둔다
        { id: 'boing', name: '통통 튀기', use: '고른 쪽으로 통통 튀어 들어가며 내려앉을 때마다 둘레를 치고 끈적하게 느리게 한다. 내려앉은 자리에는 꽃길이 남는다. 앞줄을 밀고 들어갈 때', cast: 'dir', who: 'one', windup: 8, cooldown: 420, bot: { line: { reach: 7, half: 1.4, least: 140 } },
          p: { hops: 3, dist: 2.3, speed: 7, radius: 1.5, dtype: 'impact', damage: 24, slow: 40, slowDur: 45, glue: 500, glueDur: 150, zone: 'bloom', zoneR: 1.4, zoneDur: 210, backswing: 0 } }
      ]
    }
  ]);


  if (typeof module !== 'undefined' && module.exports) module.exports = BASE;
  if (root) root.SnowUnits = BASE;
})(typeof window !== 'undefined' ? window : null);
