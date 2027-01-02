// Jury Snow! 인간 진영의 병종 자료(docs/rts/roster-human.md). 첫 여섯(301~306), 둘째 묶음 여섯(307~312), 셋째 묶음 다섯(313~317). 처음 값은 닮은 눈사람 병종(core/units.js)에서 잡았다.
// - 첫 여섯은 2026-12-31 에 봇끼리 재서 맞췄다(1:1 두 시드: 눈사람 46.0, 새싹 54.7, 불꽃 54.3%. roster-human.md 0.1절)
// - 둘째·셋째 묶음은 스킬을 손으로 쓸 때 이득이 있는지 재서 고쳤다(roster-human.md 9절). 몸과 평타는 봇 부대에 바꿔 넣어 재며 고쳤다(10절). 새총잡이·기마전 기수·넉가래꾼·투호꾼은 판을 늘려 확인했고, 나머지 일곱은 56판 안팎의 어림이다. 네 종족의 병종이 다 찬 뒤에 한 번에 다시 맞춘다
// - 브라우저: <script src="core/units-tribes.js"> 다음에 이 파일 → SnowUnits.addUnits('human', ...) 로 더한다. node: require('./units-human.js')
// - 스킬 코드와 장판 종류 등록(cocoa, plowed, top, kingTop)은 core/skills-human.js 에 있다(core/tribes.js 다음에 읽는다)
// - 자료로 움직이는 장치는 core/tribes.js 가 읽는다: attack.buddy, attack.warm, toss, clears, trail
// - 인간만 쓰는 자료는 core/skills-human.js 가 읽는다: onHit.bump(닭싸움꾼), onHit.snatch 와 hats(기마전 기수), attack.streak(투호꾼), 스킬 redLight 의 p.hurt(무궁화 술래), onHit.top(팽이꾼), hide(숨바꼭질꾼), chase 와 스킬 fetch 의 p.gang(강아지 산책꾼), yut(윷놀이 할머니)
// - 인간은 게이지가 없고, 눈덩이를 던져도 불길을 식히거나 새싹을 키우지 않는다(닿음 표에 human 이 없다)
// - 첫 여섯은 v32.0 에서 열었다. 고르는 목록에는 없고 랜덤으로만 나온다(net/room.js 의 kinPool)
// - 둘째·셋째 묶음도 모두 열었다. 새로 만드는 병종은 draft: true 를 달아 두고, 갖춰지면 뗀다
// - 스크립트 순서: units.js, units-tribes.js, units-human.js, battle.js, tribes.js, skills-human.js, ...
(function (root) {
  'use strict';

  var U = (typeof module !== 'undefined' && module.exports) ? require('./units-tribes.js') : root.SnowUnits;

  // ───────── 장판 종류 자료(SnowTribes.addZoneKinds 가 읽는 모양) ─────────
  var ZONES = {
    // 코코아: 코코아 수레의 장판. 1초마다 안의 아군이 5% 낫고(5초에 네 번, 20%) 느려짐·찬바람·불씨가 풀린다. 놓는 순간에도 한 번 푼다. 병사 하나에 하나
    cocoa: { every: 30, cap: 1, capPer: 'unit', burn: false, clear: true, start: { warm: true }, allies: { healPermille: 30 } },
    // 눈 치운 길: 제설차가 지나간 자리. 안의 아군(제설차는 빼고)이 1.2배로 빨라진다. 병사 하나에 열 토막
    plowed: { every: 10, cap: 10, capPer: 'unit', burn: false, clear: true, allies: { haste: 15, hastePermille: 1200, hasteSkip: 'plow' } },
    // 팽이: 팽이꾼의 평타가 맞은 자리. 0.5초마다 안의 적이 hurt(체력의 10분의 1 단위)만큼, 채찍질 한 번마다 more 씩 더 다친다. 병사 하나에 하나
    // kno 는 hash 에 들어가는 종류 번호다. 뒤에 더하는 종류는 꼭 적는다(안 적으면 등록한 차례라 앞서 있던 종류의 번호가 밀린다)
    top: { kno: 110, every: 15, cap: 1, capPer: 'unit', burn: false, clear: true, foes: { hurt: 17, more: 5 } },
    // 왕팽이: 닿은 적을 치고 온 쪽으로 튕겨 낸다(core/skills-human.js 의 kingTick). 병사 하나에 하나
    kingTop: { kno: 111, every: 10, cap: 1, capPer: 'unit', burn: false, clear: true }
  };
  U.TRIBE_ZONES = U.TRIBE_ZONES || {};
  U.TRIBE_ZONES.human = ZONES;

  var HUMAN = [
    // 앞줄: 냄비 뚜껑 방패. "다 덤벼!" 로 둘레의 적을 저만 치게 한다(방패지기와 닮은 몸)
    {
      id: 'boss', no: 301, name: '골목대장', tier: 1, price: 100, hand: 1, tribe: 'human', group: 'front',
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
      id: 'kid', no: 302, name: '눈싸움 꼬마', tier: 1, price: 40, hand: 1, tribe: 'human', group: 'shot',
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
      id: 'cocoa', no: 303, name: '코코아 수레', tier: 1, price: 65, hand: 1, tribe: 'human', group: 'help',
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
      id: 'bigSling', no: 304, name: '큰 새총조', tier: 1, price: 100, hand: 2, tribe: 'human', group: 'siege',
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
      id: 'sledBros', no: 305, name: '눈썰매 형제', tier: 1, price: 75, hand: 2, tribe: 'human', group: 'move',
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
      id: 'plow', no: 306, name: '제설차', tier: 1, price: 260, hand: 2, tribe: 'human', group: 'own',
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
    },
    // ───────── 둘째 묶음 ─────────
    // 앞줄: 한 발로 뛰어 무릎으로 받는다. 세 번째 타마다 둘 다 밀리고 가벼운 쪽이 더 멀리 간다(삽꾼과 닮은 몸)
    {
      id: 'hopper', no: 307, name: '닭싸움꾼', tier: 1, price: 50, hand: 2, tribe: 'human', group: 'front',
      body: { size: 'M', radius: 0.45, weight: 3, hp: 105, armor: 0, speed: 3.6, accel: 18, sight: 7, line: 0, slides: false },
      // bump: 맞힌 타를 세어 every 번째마다 받는다. push 칸을 두 몸의 무게로 나눠 적과 제가 서로 밀린다
      attack: { kind: 'melee', dtype: 'impact', damage: 12, range: 0.5, cooldown: 30, windup: 6, backswing: 6,
        acquire: 5, prefer: 'near', onHit: { bump: { every: 3, push: 0.8, stun: 6 } } },
      skillSlots: 1, equipped: ['kneeBump'],
      runes: [],
      packs: [{ name: '힘껏 받기', skills: ['kneeBump'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다. 한 명이 이끌고 gangReach 칸 안의 준비된 닭싸움꾼이 gang 명까지 함께 뛴다. 저마다 dist 칸까지 뛰어가 처음 닿은 적을 받는다. push 칸을 무게로 나누고, 밀려난 적이 제 편과 부딪히면 그 적도 crash 만큼 다치고 멈칫한다
        { id: 'kneeBump', name: '힘껏 받기', use: '고른 쪽으로 곁의 닭싸움꾼과 함께 뛰어들어 처음 닿은 적을 날려 보낸다. 날아간 적은 제 편과 부딪힌다. 적이 줄지어 섰을 때', cast: 'dir', who: 'one', windup: 8, cooldown: 420, bot: { every: 240, line: { reach: 4.5, half: 0.6, least: 70 } },
          p: { gang: 4, gangReach: 2.5, dist: 4, speed: 10, reach: 0.35, width: 0.9, dtype: 'impact', damage: 22, push: 5, brace: 250, steps: 8, stun: 15, crash: 16, crashStun: 15, share: 45 } }
      ]
    },
    // 앞줄: 넓은 넉가래로 앞을 함께 민다(방패지기보다 가볍고 빠르고 약하다)
    {
      id: 'pusher', no: 308, name: '넉가래꾼', tier: 1, price: 85, hand: 2, tribe: 'human', group: 'front',
      body: { size: 'M', radius: 0.55, weight: 5, hp: 170, armor: 1, speed: 2.6, accel: 10, sight: 7, line: 0, slides: false },
      attack: { kind: 'sweep', dtype: 'impact', damage: 10, range: 0.5, cooldown: 36, windup: 8, backswing: 8,
        radius: 0.9, acquire: 5, prefer: 'near', onHit: { knock: 0.4, stun: 5 } },
      skillSlots: 1, equipped: ['longPush'],
      runes: [],
      packs: [{ name: '쭉 밀기', skills: ['longPush'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다. dist 칸을 밀고 나가며 폭 width 칸의 띠에 닿은 적을 끝까지 싣고 간다. heavyWeight 보다 무거운 몸은 heavyPermille 만큼만 밀린다. 지나는 자리의 적 장판과 벽을 치운다
        { id: 'longPush', name: '쭉 밀기', use: '고른 쪽으로 밀고 나가며 앞의 적을 한데 싣고 간다. 밀려난 적은 눈더미에 잠깐 파묻힌다. 우리 사수 앞에 모인 적을 한 줄로 밀어붙일 때', cast: 'dir', who: 'one', windup: 10, cooldown: 480, bot: { every: 300, line: { reach: 3.5, half: 1.2, least: 100 } },
          p: { dist: 3, speed: 6, width: 1.9, reach: 0.6, dtype: 'impact', damage: 24, tail: 30, slow: 35, slowDur: 60, heavyWeight: 6, heavyPermille: 400, share: 160 } }
      ]
    },
    // 사수: 큰 몸을 노리고, 맞은 적이 드러난다(고드름 저격수와 닮은 몸. 원소 없는 충격)
    {
      id: 'slinger', no: 309, name: '새총잡이', tier: 1, price: 95, hand: 2, tribe: 'human', group: 'shot',
      body: { size: 'S', radius: 0.38, weight: 2, hp: 45, armor: 0, speed: 2.8, accel: 14, sight: 9, line: 2, slides: false },
      attack: { kind: 'direct', dtype: 'impact', damage: 22, range: 7.5, cooldown: 90, windup: 12, backswing: 8,
        projSpeed: 22, acquire: 8.5, prefer: 'big', reveal: 60, onHit: { reveal: 90 }, kite: 6 },
      skillSlots: 1, equipped: ['threeMarbles'],
      runes: [],
      packs: [{ name: '구슬 세 알', skills: ['threeMarbles'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다. 구슬 셋이 gap 칸 사이를 두고 나란히 날아간다. 몸이 넓으면 셋을 다 맞고 좁으면 하나만 맞는다
        { id: 'threeMarbles', name: '구슬 세 알', use: '고른 쪽으로 구슬 셋을 나란히 쏜다. 몸이 큰 적은 셋을 다 맞는다. 큰 적이 트여 보일 때', cast: 'dir', who: 'one', windup: 15, cooldown: 480, bot: { every: 200, line: { reach: 8, half: 0.7, least: 90 } },
          p: { dtype: 'impact', damage: 17, range: 8.5, projSpeed: 20, ball: 0.3, gap: 0.65, width: 1.6, reveal: 150, backswing: 10 } }
      ]
    },
    // 기동(성장형): 쓰러뜨릴 때마다 모자를 쌓고 한 번에 돌려 터뜨린다. 부대에 서넛만 두는 병종(늑대 기수를 값만큼 키운 몸. 모자가 없을 때는 값보다 약하다)
    {
      id: 'hatRider', no: 310, name: '기마전 기수', tier: 1, price: 130, hand: 3, tribe: 'human', group: 'move',
      body: { size: 'M', radius: 0.60, weight: 5, hp: 180, armor: 0, speed: 5.2, accel: 10, sight: 8, line: 0, slides: false },
      // snatch: 맞은 적은 dur 스텝 동안 스킬을 못 쓴다. 풀린 뒤 ward 스텝은 다시 안 걸린다(엇박 북과 같은 상태)
      attack: { kind: 'melee', dtype: 'impact', damage: 17, range: 0.5, cooldown: 24, windup: 4, backswing: 6,
        acquire: 7, prefer: 'back', onHit: { snatch: { dur: 45, ward: 240 } } },
      // hats: 제가 쓰러뜨렸거나 reach 칸 안에서 쓰러진 적의 모자를 줍는다(하나를 한 기수만). max 까지. 쓰러지면 사라진다. keep 은 마지막으로 모은 뒤 이 스텝이 지나면 사라지는 시간(0 이면 안 사라진다)
      hats: { max: 10, reach: 3, keep: 0 },
      skillSlots: 1, equipped: ['hatWhirl'],
      runes: [],
      packs: [{ name: '모자 회오리', skills: ['hatWhirl'], runes: [null] }],
      skills: [
        // 모은 모자를 모두 써서 dur 스텝 동안 몸 둘레로 돌린다. every 스텝마다 둘레의 적이 맞는다. 모자 하나마다 radiusPer 칸 넓어지고(가득 모아도 눈굴리기 대장의 발 구르기까지다) damagePer 만큼 더 아프다. 그동안 걸음이 빠르다
        { id: 'hatWhirl', name: '모자 회오리', use: '모은 모자를 모두 {dur} 돌려 둘레의 적을 친다. 모자가 많을수록 넓고 세다. 모자를 모아 적 한가운데로 뛰어들 때', cast: 'instant', who: 'one', windup: 6, cooldown: 300, bot: { every: 60, crowd: { radius: 2.2, reach: 4, least: 120 } },
          p: { dur: 150, every: 10, radius: 1.6, radiusPer: 0.12, dtype: 'impact', damage: 2, damagePer: 3, speedPermille: 1200, mute: 60, ward: 240 } }
      ]
    },
    // 지원: 외치고 돌아본다. 그 순간 걷거나 치거나 던지던 적이 걸린다. 곁의 숨은 적도 찾는다
    {
      id: 'tagger', no: 311, name: '무궁화 술래', tier: 1, price: 70, hand: 3, tribe: 'human', group: 'help',
      body: { size: 'S', radius: 0.42, weight: 3, hp: 100, armor: 0, speed: 2.9, accel: 15, sight: 9, line: 1, slides: false },
      attack: { kind: 'direct', dtype: 'snow', damage: 6.5, range: 4.5, cooldown: 30, windup: 4, backswing: 6,
        projSpeed: 15, acquire: 5.5, prefer: 'near', onHit: { pile: 1 }, kite: 4 },
      detect: 4,
      skillSlots: 1, equipped: ['redLight'],
      runes: [],
      packs: [{ name: '무궁화 꽃이 피었습니다', skills: ['redLight'], runes: [null] }],
      skills: [
        // 선딜이 곧 외치는 시간이다. 끝나는 순간 radius 칸 안에서 걷거나 치거나 던지거나 스킬을 쓰던 적만 걸린다. 걸린 적은 stun 동안 굳고, 굳은 동안 hurt(‰)만큼 더 아프게 맞는다
        { id: 'redLight', name: '무궁화 꽃이 피었습니다', use: '외치고 돌아보는 순간 걷거나 치거나 던지던 적을 굳히고 드러낸다. 굳은 적은 더 아프게 맞고, 가만히 있던 적은 안 걸린다. 적이 달려들거나 한창 싸울 때', cast: 'instant', who: 'one', windup: 45, cooldown: 720, bot: { every: 240, crowd: { radius: 5, reach: 5, least: 260 } },
          p: { radius: 7, stun: 60, hurt: 400, reveal: 150, share: 240 } }
      ]
    },
    // 포격: 한 자리를 좁게 노린다. 같은 자리에 잇달아 넣을수록 아프다(눈대포와 닮은 몸과 사거리)
    {
      id: 'tuho', no: 312, name: '투호꾼', tier: 1, price: 105, hand: 3, tribe: 'human', group: 'siege',
      body: { size: 'M', radius: 0.45, weight: 3, hp: 70, armor: 0, speed: 2.3, accel: 8, sight: 8, line: 2, slides: false },
      // streak: 제 앞의 화살이 떨어진 자리에서 radius 칸 안에 또 떨어지면 한 겹마다 step(‰) 더 아프다. max 겹까지, rest 스텝을 쉬면 처음부터
      attack: { kind: 'lob', dtype: 'impact', damage: 16, range: 10, minRange: 4, cooldown: 72, windup: 20, backswing: 10,
        flight: 38, rIn: 0.35, rOut: 0.7, acquire: 10, prefer: 'big', reveal: 60, lockSteps: 4, onHit: {}, kite: 5, streak: { radius: 1.0, step: 250, max: 4, rest: 240 } },
      skillSlots: 1, equipped: ['fiveArrows'],
      runes: [],
      packs: [{ name: '연달아 던지기', skills: ['fiveArrows'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다. 고른 자리에 count 대가 every 스텝 사이로 떨어지고, 뒤로 갈수록 step(‰)씩 더 아프다
        { id: 'fiveArrows', name: '연달아 던지기', use: '고른 자리에 화살을 잇달아 넣는다. 뒤로 갈수록 아프다. 가만히 서 있는 적에게', cast: 'point', who: 'one', range: 10, windup: 30, cooldown: 600, bot: { every: 450, crowd: { radius: 0.9, reach: 10, least: 95 } },
          p: { minRange: 4, count: 5, every: 8, flight: 38, dtype: 'impact', damage: 14, rIn: 0.4, rOut: 0.8, step: 250, lockSteps: 4, backswing: 24 } }
      ]
    },
    // ── 셋째 묶음(2026-12-30) ──
    // 사수: 팽이를 쳐 보낸다. 맞은 자리에 팽이가 남아 둘레를 친다
    {
      id: 'spinner', no: 313, name: '팽이꾼', tier: 1, price: 80, hand: 2, tribe: 'human', group: 'shot',
      body: { size: 'S', radius: 0.40, weight: 2, hp: 60, armor: 0, speed: 2.9, accel: 16, sight: 8, line: 1, slides: false },
      // top: 맞은 자리에 장판 zone 을 남긴다. 제 팽이에서 near 칸 안을 또 맞히면 새로 두지 않고 채찍질한다: whip 스텝 더 돌고(지금부터 max 까지) 한 번마다 더 아프다(times 번까지)
      attack: { kind: 'direct', dtype: 'impact', damage: 7, range: 5, cooldown: 75, windup: 8, backswing: 8,
        projSpeed: 14, acquire: 6, prefer: 'near', onHit: { top: { zone: 'top', radius: 0.9, dur: 90, near: 1.2, whip: 90, max: 180, times: 3 } }, kite: 4 },
      skillSlots: 1, equipped: ['kingTop'],
      runes: [],
      packs: [{ name: '왕팽이', skills: ['kingTop'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다. 고른 자리에 큰 팽이가 dur 스텝 돈다. 닿은 적은 다치고 온 쪽으로 튕겨 난다(팽이 바깥 out 칸까지, 많아야 most 칸). 무거운 몸은 heavyPermille(‰)만
        { id: 'kingTop', name: '왕팽이', use: '고른 자리에 큰 팽이를 {dur} 돌린다. 닿은 적은 다치고 온 쪽으로 튕겨 난다. 우리 편은 그냥 지나간다. 길목이나 우리 사수 앞에', cast: 'point', who: 'one', range: 7, windup: 15, cooldown: 540, bot: { every: 240, crowd: { radius: 1.5, reach: 7, least: 120 } },
          p: { zone: 'kingTop', radius: 1.5, dur: 120, dtype: 'impact', damage: 4, out: 0.3, most: 2.5, steps: 6, stun: 8, heavyWeight: 6, heavyPermille: 400, share: 150 } }
      ]
    },
    // 기동: 가만히 있으면 숨고, 뛰쳐나와 덮친다. 숨은 적도 찾는다
    {
      id: 'hider', no: 314, name: '숨바꼭질꾼', tier: 1, price: 55, hand: 3, tribe: 'human', group: 'move',
      body: { size: 'S', radius: 0.38, weight: 2, hp: 90, armor: 0, speed: 4.4, accel: 20, sight: 9, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 11, range: 0.5, cooldown: 24, windup: 4, backswing: 6,
        acquire: 5, prefer: 'back', onHit: {} },
      detect: 5,
      // hide: after 스텝 동안 안 움직이고 안 싸우고 안 맞으면 숨는다(엔진의 u.dug). 적은 seeDist 칸 안에 와야 본다. 명령 없이 서 있으면 적이 near 칸 안에 올 때 저절로 덮치고, 위치 사수면 시킬 때까지 숨어 있는다.
      //   나와서 fresh 스텝 안에 치는 첫 타는 permille(‰)로 아프고 stun 스텝 멈칫시킨다. trigger, popSteps 는 엔진이 읽는 값이다(폭죽처럼 저절로 터지는 것을 끈다)
      hide: { after: 60, seeDist: 2.2, near: 1.8, fresh: 45, permille: 2000, stun: 15, trigger: -99, popSteps: 0 },
      skillSlots: 1, equipped: ['foundYou'],
      runes: [],
      packs: [{ name: '찾았다!', skills: ['foundYou'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다. 고른 쪽으로 뛰어 처음 닿은 적 하나를 덮친다. 숨어 있다가 쓰면 hidden 의 값으로 바뀐다. 닿은 자리(안 닿으면 멈춘 자리) 둘레 reveal.radius 칸의 숨은 적(은신, 숨기, 땅속, 쓴 순간 안 보이던 덤불 속)이 dur 스텝 드러나고 stun 스텝 멈칫, slowDur 스텝 동안 slow % 느려진다
        { id: 'foundYou', name: '찾았다!', use: '고른 쪽으로 뛰어 처음 닿은 적을 붙잡고 둘레의 숨은 적을 드러낸다. 들킨 적은 놀라 멈칫하고 한동안 느려진다. 덤불 속의 적도 찾아낸다. 숨어 있다가 쓰면 훨씬 아프고 오래 붙잡는다. 숨은 곁으로 적이 지나갈 때, 수상한 덤불 앞에서', cast: 'dir', who: 'one', windup: 5, cooldown: 360, bot: { every: 200, line: { reach: 5, half: 0.4, least: 45 } },
          p: { dist: 5, speed: 13, width: 0.8, reach: 0.35, dtype: 'impact', damage: 14, stun: 18, share: 60, hidden: { permille: 2000, stun: 30, share: 90 }, reveal: { radius: 5, dur: 150, stun: 9, slow: 30, slowDur: 75 } } }
      ]
    },
    // 기동: 큰 개가 움직이는 적을 보면 끌고 달려가 문다(늑대 기수와 닮은 몸)
    {
      id: 'dogWalker', no: 315, name: '강아지 산책꾼', tier: 1, price: 90, hand: 2, tribe: 'human', group: 'move',
      body: { size: 'M', radius: 0.55, weight: 4, hp: 165, armor: 0, speed: 4.4, accel: 12, sight: 8, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 14.5, range: 0.6, cooldown: 27, windup: 4, backswing: 6,
        acquire: 6, prefer: 'near', onHit: {} },
      // chase: see 칸 안에 초속 min 칸 넘게 움직이는 적이 있으면 그 적을 먼저 문다. 멈춘 뒤에도 hold 스텝은 쫓는다. 쫓는 동안 빠르고, 움직이는 적은 더 아프게 문다(‰)
      chase: { see: 4, min: 1.0, hold: 30, speedPermille: 1300, bitePermille: 1500 },
      skillSlots: 1, equipped: ['fetch'],
      runes: [],
      packs: [{ name: '물어 와!', skills: ['fetch'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다. 공을 던진 자리까지 개만 달려간다. 지나는 길의 적은 한 번씩 물려 느려지고, 공에서 radius 칸 안의 가장 가까운 적 하나를 물고 온다(pull 칸, 무거운 몸은 heavyPermille ‰). 물려 온 적은 놓인 자리에서 tail 스텝 주저앉고, 곁(gang.radius 칸)의 아군이 gang.dur 스텝 동안 그 적부터 친다. 개가 나가 있는 동안(backswing) 산책꾼은 못 싸운다
        { id: 'fetch', name: '물어 와!', use: '고른 자리로 공을 던진다. 개가 적 사이를 빠져나가 공 곁의 적 하나를 물고 온다. 물려 온 적은 잠깐 주저앉고, 곁의 아군이 함께 달려든다. 뒷줄에 선 사수에게', cast: 'point', who: 'one', range: 7, windup: 8, cooldown: 540, bot: { every: 240, crowd: { radius: 1.2, reach: 7, least: 60 } },
          p: { speed: 10, width: 0.9, dtype: 'impact', damage: 10, slow: 30, slowDur: 45, radius: 1.2, bite: 30, pull: 5.5, steps: 18, tail: 30, gang: { radius: 3, dur: 75 }, heavyWeight: 6, heavyPermille: 400, backswing: 30, share: 150 } }
      ]
    },
    // 지원: 윷을 던져 나온 끗만큼 아군이 빨라지고 세진다. 다음 끗은 늘 보인다
    {
      id: 'yutGran', no: 316, name: '윷놀이 할머니', tier: 1, price: 75, hand: 3, tribe: 'human', group: 'help',
      body: { size: 'M', radius: 0.48, weight: 4, hp: 125, armor: 0, speed: 2.5, accel: 10, sight: 8, line: 1, slides: false },
      attack: { kind: 'direct', dtype: 'snow', damage: 8, range: 4.5, cooldown: 36, windup: 6, backswing: 6,
        projSpeed: 14, acquire: 5.5, prefer: 'near', onHit: {}, kite: 4 },
      // yut: 도 개 걸 윷 모가 나올 몫(합 16. 네 가락을 똑같이 던질 때와 같다)
      yut: { odds: [4, 6, 4, 1, 1] },
      skillSlots: 1, equipped: ['yutRun'],
      runes: [],
      packs: [{ name: '말 달리기', skills: ['yutRun'], runes: [null] }],
      skills: [
        // 손이 고르는 것은 어느 끗을 언제 어디에 쓸지다. 고른 자리 둘레의 아군이 dur 스텝 동안 끗 하나마다 speed·power(‰)만큼 빨라지고 세진다. 겹치지 않고 큰 끗만 듣는다. 끗이 again 이상이면(윷, 모) 쿨타임 없이 한 번 더
        { id: 'yutRun', name: '말 달리기', use: '고른 자리의 아군이 {dur} 윷 끗만큼 빨라지고 세진다. 다음 끗은 미리 보이고, 윷이나 모면 한 번 더 쓴다. 큰 끗이 나왔을 때 큰 싸움에', cast: 'point', who: 'one', range: 6, windup: 8, cooldown: 420, bot: { every: 150, crowd: { radius: 2.8, reach: 6, least: 120 } },
          p: { radius: 4.5, dur: 150, speed: 70, power: 120, again: 4 } }
      ]
    },
    // 지원: 밧줄에 걸린 적 여럿을 당긴다. 무거운 쪽으로 끌려간다(방패지기와 닮은 몸)
    {
      id: 'tugTeam', no: 317, name: '줄다리기 패', tier: 1, price: 95, hand: 2, tribe: 'human', group: 'help',
      body: { size: 'L', radius: 0.60, weight: 7, hp: 200, armor: 0, speed: 2.4, accel: 8, sight: 8, line: 0, slides: false },
      attack: { kind: 'sweep', dtype: 'impact', damage: 9.5, range: 0.6, cooldown: 36, windup: 8, backswing: 8,
        radius: 1.0, acquire: 5, prefer: 'near', onHit: { slow: 20, slowDur: 20 } },
      skillSlots: 1, equipped: ['tugRope'],
      runes: [],
      packs: [{ name: '줄다리기', skills: ['tugRope'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다. 한 줄의 적을 가까운 쪽부터 max 명까지 건다. 합 pull 칸을 우리 무게(제 몸 + 곁 help.radius 칸 아군, help.max 까지)와 걸린 적의 무게로 나눠, 가벼운 쪽이 더 많이 끌려간다
        { id: 'tugRope', name: '줄다리기', use: '고른 쪽으로 밧줄을 던져 한 줄의 적 여럿을 당긴다. 곁에 아군이 많을수록 세게 당기고, 무거운 적을 걸면 우리가 끌려간다. 적이 한 줄로 늘어섰을 때', cast: 'dir', who: 'one', windup: 12, cooldown: 480, bot: { every: 240, line: { reach: 6.5, half: 0.6, least: 100 } },
          p: { range: 6.5, width: 1.2, max: 4, pull: 6, steps: 20, tail: 6, dtype: 'impact', damage: 6, help: { radius: 1.8, max: 12 }, backswing: 20, share: 100 } }
      ]
    }
  ];

  U.addUnits('human', HUMAN);
  if (typeof module !== 'undefined' && module.exports) module.exports = U;
  if (root) root.SnowUnits = U;
})(typeof window !== 'undefined' ? window : null);
