// Jury Snow! 인간 진영의 첫 여섯 병종 자료(docs/rts/roster-human.md). 처음 값은 닮은 눈사람 병종(core/units.js)에서 잡았고, 2026-12-31 에 봇끼리 재서 맞췄다(1:1 두 시드: 눈사람 46.0, 새싹 54.7, 불꽃 54.3%. roster-human.md 0.1절).
// - 브라우저: <script src="core/units-tribes.js"> 다음에 이 파일 → SnowUnits.addUnits('human', ...) 로 더한다. node: require('./units-human.js')
// - 스킬 코드와 장판 종류 등록(cocoa, plowed)은 core/skills-human.js 에 있다(core/tribes.js 다음에 읽는다)
// - 자료로 움직이는 장치는 core/tribes.js 가 읽는다: attack.buddy, attack.warm, toss, clears, trail
// - 인간은 게이지가 없고, 눈덩이를 던져도 불길을 식히거나 새싹을 키우지 않는다(닿음 표에 human 이 없다)
// - 여섯 모두 draft: true(공개 전 표시. 균형과 그림이 갖춰지면 뗀다)
// - 스크립트 순서: units.js, units-tribes.js, units-human.js, battle.js, tribes.js, skills-human.js, ...
(function (root) {
  'use strict';

  var U = (typeof module !== 'undefined' && module.exports) ? require('./units-tribes.js') : root.SnowUnits;

  // ───────── 장판 종류 자료(SnowTribes.addZoneKinds 가 읽는 모양) ─────────
  var ZONES = {
    // 코코아: 코코아 수레의 장판. 1초마다 안의 아군이 5% 낫고(5초에 네 번, 20%) 느려짐·찬바람·불씨가 풀린다. 놓는 순간에도 한 번 푼다. 병사 하나에 하나
    cocoa: { every: 30, cap: 1, capPer: 'unit', burn: false, clear: true, start: { warm: true }, allies: { healPermille: 30 } },
    // 눈 치운 길: 제설차가 지나간 자리. 안의 아군(제설차는 빼고)이 1.2배로 빨라진다. 병사 하나에 열 토막
    plowed: { every: 10, cap: 10, capPer: 'unit', burn: false, clear: true, allies: { haste: 15, hastePermille: 1200, hasteSkip: 'plow' } }
  };
  U.TRIBE_ZONES = U.TRIBE_ZONES || {};
  U.TRIBE_ZONES.human = ZONES;

  var HUMAN = [
    // 앞줄: 냄비 뚜껑 방패. "다 덤벼!" 로 둘레의 적을 저만 치게 한다(방패지기와 닮은 몸)
    {
      id: 'boss', no: 301, name: '골목대장', tier: 1, price: 100, hand: 1, tribe: 'human', group: 'front', draft: true,
      body: { size: 'L', radius: 0.60, weight: 6, hp: 200, armor: 1, speed: 2.2, accel: 8, sight: 7, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 10, range: 0.5, cooldown: 30, windup: 6, backswing: 8,
        acquire: 5, prefer: 'near', onHit: { knock: 0.4, stun: 6 } },
      skillSlots: 1, equipped: ['dare'],
      runes: [],
      packs: [{ name: '다 덤벼', skills: ['dare'], runes: [null] }],
      skills: [
        // 둘레의 적이 dur 스텝 동안 이 병사만 치고, 그동안 이 병사는 cut(‰) 만큼 덜 맞는다. 한 명이 쓰면 다른 골목대장은 share 스텝 동안 못 쓴다
        { id: 'dare', name: '다 덤벼!', use: '둘레의 적이 잠깐 골목대장만 치게 하고 그동안 덜 맞는다. 뒷줄이 위험할 때', cast: 'instant', who: 'one', windup: 6, cooldown: 480, auto: true, autoWhen: 'crowd',
          p: { radius: 3.0, dur: 75, cut: 250, share: 300, autoRange: 2.5, autoCount: 3 } }
      ]
    },
    // 사수: 눈덩이를 던진다. 곁에 다른 눈싸움 꼬마가 있으면 더 빨리 던진다(던지기꾼과 닮은 몸)
    {
      id: 'kid', no: 302, name: '눈싸움 꼬마', tier: 1, price: 40, hand: 1, tribe: 'human', group: 'shot', draft: true,
      body: { size: 'S', radius: 0.40, weight: 2, hp: 50, armor: 0, speed: 3.0, accel: 30, sight: 8, line: 1, slides: false },
      // buddy: radius 칸 안에 같은 병종의 아군이 있으면 every 스텝마다 재사용이 한 스텝 더 준다(33 이 약 28 이 된다)
      attack: { kind: 'direct', dtype: 'snow', damage: 6, range: 5, cooldown: 36, windup: 4, backswing: 6,
        projSpeed: 15, acquire: 6, prefer: 'near', onHit: { pile: 1 }, kite: 4, buddy: { radius: 2.0, every: 12 } },
      skillSlots: 1, equipped: ['volley'],
      runes: [],
      packs: [{ name: '한꺼번에 던지기', skills: ['volley'], runes: [null] }],
      skills: [
        { id: 'volley', name: '한꺼번에 던지기', use: '저마다 노리는 적에게 큰 눈덩이를 던져 잠깐 멈춰 세운다. 달려드는 순간에', cast: 'instant', who: 'all', windup: 12, cooldown: 450, auto: true, autoWhen: 'near',
          p: { dtype: 'snow', damage: 8, range: 6, projSpeed: 13, stun: 5, backswing: 8, autoMin: -1, autoMax: 6 } }
      ]
    },
    // 지원: 코코아를 나눠 준다. 고친 아군의 방해를 풀고, 지점에 코코아를 놓는다(눈붙이와 닮은 몸)
    {
      id: 'cocoa', no: 303, name: '코코아 수레', tier: 1, price: 65, hand: 1, tribe: 'human', group: 'help', draft: true,
      body: { size: 'S', radius: 0.42, weight: 3, hp: 80, armor: 0, speed: 2.7, accel: 15, sight: 8, line: 2, slides: false },
      // warm: 고친 아군의 불씨·느려짐·찬바람을 풀고, 그 곁 radius 칸의 아군은 찬바람을 푼다(찬바람을 맞은 아군은 기본 치유의 대상이 못 되어서 곁을 타고 풀린다)
      attack: { kind: 'heal', amount: 4, range: 4, cooldown: 30, windup: 3, backswing: 3,
        acquire: 6, prefer: 'hurtAlly', cleanse: true, warm: { radius: 1.2 } },
      alt: { kind: 'direct', dtype: 'snow', damage: 3, range: 4, cooldown: 30, windup: 4, backswing: 6,
        projSpeed: 15, acquire: 5, prefer: 'near', onHit: { pile: 1 } },
      skillSlots: 1, equipped: ['cocoaCup'],
      runes: [],
      packs: [{ name: '코코아 한 잔', skills: ['cocoaCup'], runes: [null] }],
      skills: [
        // 함박눈과 같은 틀(저절로 쓰는 조건도 같다)
        { id: 'cocoaCup', name: '코코아 한 잔', use: '지점에 코코아를 놓아 아군을 고치고 방해를 푼다. 여럿이 다치거나 불씨가 붙었을 때', cast: 'point', who: 'one', range: 6, windup: 15, cooldown: 900, auto: true,
          p: { zone: 'cocoa', radius: 3.0, dur: 150, share: 600, autoCount: 5, autoMissing: 30 } }
      ]
    },
    // 포격: 둘이 당기는 큰 새총(눈대포와 닮은 몸. 원소 없는 충격)
    {
      id: 'bigSling', no: 304, name: '큰 새총조', tier: 1, price: 100, hand: 2, tribe: 'human', group: 'siege', draft: true,
      body: { size: 'M', radius: 0.50, weight: 4, hp: 70, armor: 0, speed: 2.1, accel: 6, sight: 8, line: 2, slides: false },
      attack: { kind: 'lob', dtype: 'impact', damage: 22, range: 10, minRange: 3.5, cooldown: 95, windup: 30, backswing: 12,
        flight: 33, rIn: 0.5, rOut: 1.35, acquire: 10, prefer: 'cluster', reveal: 60, onHit: { knock: 1.0, stun: 10 }, kite: 5 },
      skillSlots: 1, equipped: ['kingMarble'],
      runes: [],
      packs: [{ name: '왕구슬', skills: ['kingMarble'], runes: [null] }],
      skills: [
        // 큰 눈뭉치와 같은 틀. 저절로 쓰지 않는다
        { id: 'kingMarble', name: '왕구슬', use: '고른 자리에 왕구슬을 날려 크게 친다. 적이 몰리거나 자리 잡았을 때', cast: 'point', who: 'one', range: 10, windup: 45, cooldown: 600, bot: { every: 600, crowd: { radius: 2.4, reach: 10, least: 130 } },
          p: { dtype: 'impact', damage: 30, flight: 45, rIn: 1.0, rOut: 2.6, knock: 1.5, stun: 12, friendlyNum: 1, friendlyDen: 2 } }
      ]
    },
    // 기동: 형이 끌어 들이받고, 지나가며 동생이 눈을 던진다(썰매꾼과 닮은 몸)
    {
      id: 'sledBros', no: 305, name: '눈썰매 형제', tier: 1, price: 75, hand: 2, tribe: 'human', group: 'move', draft: true,
      body: { size: 'M', radius: 0.55, weight: 5, hp: 235, armor: 0, speed: 6.0, accel: 3, sight: 7, line: 0, slides: true },
      attack: { kind: 'ram', dtype: 'impact', acquire: 9, prefer: 'cluster' },
      alt: { kind: 'melee', dtype: 'impact', damage: 9, range: 0.5, cooldown: 30, windup: 5, backswing: 7,
        acquire: 3.5, prefer: 'near', onHit: { knock: 0.3, stun: 6 } },
      // toss: minSpeed(칸/초) 이상으로 달리는 동안 every 스텝마다 range 칸 안의 가장 가까운 적에게 눈덩이 하나
      toss: { minSpeed: 3.0, every: 36, range: 3.0, damage: 5.5, dtype: 'snow', projSpeed: 15 },
      skillSlots: 1, equipped: ['broDash'],
      runes: [],
      packs: [{ name: '형제 돌진', skills: ['broDash'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다. 고른 쪽으로 dist 칸 밀고 나가며 닿은 적을 앞으로 밀친다(방패 밀기와 같은 길). 무게가 maxWeight 를 넘으면 멈춘다. 달리는 중이면 멈춘 뒤에 나간다
        { id: 'broDash', name: '형제 돌진', use: '고른 쪽으로 다시 밀고 나가 적을 밀친다. 붙잡혀 섰을 때 뚫고 나가거나 사수에게 뛰어들 때', cast: 'dir', who: 'one', windup: 6, cooldown: 420, bot: { every: 300, line: { reach: 6, half: 0.8, least: 100 } },
          p: { dist: 6, speed: 10, width: 1.6, dtype: 'impact', damage: 14, knock: 1.2, stun: 10, maxWeight: 5 } }   // width 는 화면이 겨누는 줄을 그릴 때 읽는다(판정은 몸으로 한다)
      ]
    },
    // 고유: 제설차. 닿는 적의 장판과 벽을 치우고 지나간 길에서 아군이 빨라진다(눈굴리기 대장과 닮은 값과 몸)
    {
      id: 'plow', no: 306, name: '제설차', tier: 1, price: 260, hand: 2, tribe: 'human', group: 'own', draft: true,
      body: { size: 'L', radius: 0.80, weight: 10, hp: 340, armor: 2, speed: 2.2, accel: 6, sight: 7, line: 0, slides: false },
      attack: { kind: 'sweep', dtype: 'impact', damage: 18, range: 0.6, cooldown: 40, windup: 12, backswing: 12,
        radius: 1.2, acquire: 5, prefer: 'near', onHit: { knock: 0.8, stun: 8 } },
      // clears: every 스텝마다 몸에서 pad 칸 안의 적 장판(치울 수 있는 것)과 적의 벽을 치운다. trail: 지나간 자리에 눈 치운 길
      clears: { every: 3, pad: 0.3 },
      trail: { minSpeed: 1.0, every: 12, zone: 'plowed', radius: 1.0, dur: 120 },
      skillSlots: 1, equipped: ['bulldoze'],
      runes: [],
      packs: [{ name: '밀고 나가기', skills: ['bulldoze'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다. 고른 쪽으로 dist 칸 밀고 나가며 길 위의 적을 옆으로 밀치고, 적의 장판·벽·덫·낚싯줄 울타리·째깍 눈덩이를 치운다. reach 는 몸 둘레 몇 칸까지인가
        { id: 'bulldoze', name: '밀고 나가기', use: '고른 쪽으로 밀고 나가 길 위의 적을 옆으로 밀치고 땅 위의 것을 치운다. 벽과 장판이 깔렸을 때', cast: 'dir', who: 'one', windup: 10, cooldown: 480, bot: { every: 600, line: { reach: 6, half: 1.2, least: 110 } },
          p: { dist: 6, speed: 6, width: 2.6, reach: 0.5, dtype: 'impact', damage: 16, knock: 1.6, stun: 10 } }   // width 는 화면용(몸 0.8 + 둘레 0.5 의 두 배)
      ]
    }
  ];

  U.addUnits('human', HUMAN);
  if (typeof module !== 'undefined' && module.exports) module.exports = U;
  if (root) root.SnowUnits = U;
})(typeof window !== 'undefined' ? window : null);
