// 전투 화면의 고정 자료: 유닛 설명, 추천 구성, 상대 수준, 동작 시간표, 저장되는 설정.
// 병종 목록은 core/units.js 에서 읽고, 엔진이 실제로 만들 수 있는 것만 남긴다. 새 병종은 엔진과 모형에 더해지면 저절로 나온다.
window.SnowGame = window.SnowGame || {};
(function (G) {
  'use strict';
  const D = window.SnowUnits, M = window.SnowModels, T = window.SnowTribes;
  for (const u of D.all()) { D.byId[u.id] = u; if (!M.UNITS[u.id]) M.UNITS[u.id] = M.UNITS[T.STAND[u.id]]; } // 화면은 모든 진영의 병종을 번호로 찾는다. 엔진은 byId 를 읽지 않는다

  // 한 줄 설명. 없으면 모형 쪽 설명을 쓴다
  // 상성: 앞의 병종이 뒤의 병종에게 강하다(뚜렷한 것부터). 같은 뼈대에 같은 값(600)어치를 더해 16판씩 붙여,
  // 두 병종의 평소 힘을 빼고도 0.12 넘게(오차의 두 배 넘게) 앞서고 실제로도 이긴 짝만 적는다. 병종의 수치나 상성표를 바꾸면 다시 잰다(v29)
  const EDGE = 'healer>catapult healer>wolfRider sniper>captain thrower>healer wolfRider>sniper cannon>shovel shovel>sniper shovel>healer bomber>cannon shield>healer captain>shovel cannon>shield thrower>sniper shovel>thrower shield>thrower bomber>sniper healer>drummer fisher>catapult sled>sniper dogRider>healer catapult>shovel dogRider>thrower catapult>wolfRider thrower>trapper dogRider>trapper shield>dogRider captain>thrower bomber>thrower shovel>fisher catapult>drummer wolfRider>thrower fisher>blower sniper>drummer shield>shovel catapult>scout'.split(' ').map((q) => q.split('>'));
  const SAY = {
    thrower: '눈덩이를 던져요. 많이 모이면 세요', shovel: '빨리 달려가 삽으로 때려요', shield: '튼튼한 벽. 앞에 세워요',
    cannon: '멀리 쏴서 펑! 붙으면 못 쏴요', sniper: '큰 적을 멀리서 콕 맞혀요', healer: '다친 친구에게 눈을 붙여 고쳐요. 고친 친구의 불씨도 조금씩 꺼 줘요',
    sled: '멀리서 달려와 줄을 뚫고 적을 양옆으로 날려요', scout: '숨어들어 시한폭탄을 묻어요', bomber: '달려가 뻥 터져요. 한 번뿐이에요',
    blower: '찬바람으로 느리게, 치유도 막아요', trapper: '걸으면서 숨은 구덩이를 파요', captain: '크고 튼튼해요. 앞을 크게 쓸어요',
    fisher: '갈고리로 적을 끌어와요', drummer: '북을 쳐서 부대를 확 몰아붙여요', dogRider: '달리면서 눈덩이를 던져요',
    wolfRider: '빠르게 뒷줄을 덮쳐요', catapult: '아주아주 멀리 던져요. 자리 잡는 데 잠깐 걸려요', rabbitHero: '크고 아주 세요. 쓰러져도 돌아오지만, 영웅만 남으면 져요'
  };
  // {dur} 은 엔진의 수치에서, 낀 룬까지 셈해 'N초 동안'으로 바뀐다. 숫자를 글에 박지 않는다
  const SKILL_SAY = {
    backHop: '달라붙은 적에게서 뒤로 폴짝 뛰며 한 발 던져요', bail: '많이 다치면 꼬리를 내리고 뒤로 빠져요', shieldPush: '방패를 앞세워 적을 주르륵 밀어내요', tumble: '눈공이 되어 데굴데굴 굴러 적을 밀쳐요',
    snowFling: '앞의 적에게 눈을 끼얹어 느리게 해요', pointBlank: '코앞의 적을 뻥! 날려 보내요', hardBrake: '달리던 썰매를 세우며 앞의 적에게 눈을 끼얹어요', mittenGrab: '둘레 적의 장갑을 훔쳐요. 스킬을 늦게 쓰게 돼요',
    digOut: '둘레의 적 눈벽과 덫, 시한폭탄을 파헤쳐 치워요', bellTrap: '걸으면서 종 덫을 놓아요. 밟은 적은 오래 들켜요', springPad: '걸으면서 튕김 판을 놓아요. 밟은 적은 온 쪽으로 튕겨 나가요', throwTrap: '누른 자리에 눈구덩이 셋을 한 줄로 깔아요',
    snowBlade: '눈삽날을 내리고 {dur} 달려요. 눈구덩이를 메우고, 느려지거나 멈추지 않아요', jump: '길을 막은 눈벽이나 병사를 훌쩍 뛰어넘어요', drag: '곁의 적 하나를 물고 뒤로 끌고 나와요', scatter: '누른 자리 둘레에 작은 눈덩이 여덟을 흩뿌려요',
    patchUp: '{dur} 웅크려 제 몸에 눈을 붙이며 나아요. 맞으면 끊겨요. 낫기도 전에 끊기면 절반만 쉬고 다시 써요', lineFence: '누른 쪽 앞에 줄을 가로로 쳐요. 넘는 적은 걸려 넘어져요',
    smoke: '누른 자리에 {dur} 눈구름을 피워요. 구름 너머로는 곧게 던진 눈덩이가 코앞까지만 닿아요', decoy: '우리 병사처럼 보이는 눈사람들을 {dur} 세워요. 상대는 맞혀 봐야 가짜인 줄 알아요', offbeat: '둘레 적의 스킬을 끊고 {dur} 못 쓰게 해요',
    digIn: '눈 속에 숨었다가 적이 다가오면 튀어나와 터져요', tickBoulder: '누른 자리에 시한폭탄 바위를 던져요. 조금 뒤 크게 터져요', rescue: '줄을 던져 처음 닿은 친구를 끌어와요', snowTail: '달리는 뒤로 {dur} 눈을 뿌려 쫓아오는 적을 느리게 해요',
    packed: '단단한 눈덩이를 다 함께 던져요', shovelSlide: '앞으로 쭉 미끄러져 들어가요', snowWall: '누른 자리에 눈벽을 세워요', bigBall: '누른 자리에 아주 큰 눈뭉치를 쏴요',
    bigIcicle: '고른 적에게 큰 고드름을 쏴요', sprinkle: '함박눈을 내려 다친 친구들을 {dur} 고쳐요', spur: '썰매가 확 빨라져요', tickBall: '숨어들어 시한폭탄을 묻고 와요',
    lightFuse: '적 곁에 있는 폭죽을 바로 터뜨려요', blizzard: '앞쪽 넓은 띠에 {dur} 찬바람을 뿜어요. 느려지고 치유도 막혀요', flare: '누른 자리를 {dur} 밝혀요', plantFlag: '뽑아 온 깃발을 꽂아 내 진영으로 써요. 곁에서 쉬면 낫고, 예비대와 쓰러진 영웅이 이리로 와요',
    weakIcicle: '적 하나의 약한 곳을 찔러요', dreadDrum: '가까운 적 모두의 기를 꺾어요. 여러 번 치면 쌓여요', pierce: '한 줄로 선 적을 모두 꿰뚫어요', pit: '지금 발밑에 숨은 구덩이를 파요', roll: '눈덩이를 굴려 길 위의 적을 밀어내요', longLine: '멀리 있는 적을 낚아 끌어와요',
    chargeDrum: '둘레 친구들이 {dur} {twice}빨리 때리고 빨리 달려요. 치는 동안 북치기는 서 있어요', lap: '썰매개가 {dur} 확 빨라져요', pounce: '가까운 적에게 훌쩍 뛰어들어요', bigBoulder: '먼 곳에 아주 큰 눈바위를 던져요', hopSlam: '누른 자리로 뛰어 넓게 내려찍어요', ballKick: '눈덩이를 뻥 차요. 처음 맞은 적이 밀려나요', hindKick: '곁의 적 하나를 뒷발로 날려 보내요',
    bounce: '맞은 눈덩이가 곁의 적에게 또 튀어요', brace: '{dur} 자리를 지키며 뒤 친구 대신 맞아요', tripleShot: '작은 포탄 셋을 한 줄로 떨어뜨려요', iceArmor: '많이 맞은 친구들에게 {dur} 얼음 갑옷을 입혀요', shareSnow: '내 눈을 떼어 다친 친구 하나를 바로 고쳐요. 눈붙이는 그만큼 다쳐요',
    snowHeap: '곁에서 쉬는 친구들이 낫는 눈더미를 쌓아요. 싸우는 동안은 안 나아요', flash: '번쩍 터져 넓은 곳의 적을 멈춰 세워요. 조금만 아파요', tailwind: '바람 안의 친구들이 {dur} 빨리 달려요', headwind: '달라붙은 적을 앞으로 밀어내요', stomp: '발을 굴러 둘레의 적을 멈춰 세워요',
    holdDrum: '둘레 친구들이 {dur} 훨씬 덜 아프고 조금 빨리 걸어요. 멈칫한 친구도 바로 깨어나요', earSpin: '{dur} 귀를 돌리며 둘레의 적을 때려요. 날아오는 눈덩이도 덜 아파요'
  };
  // 고르는 칸의 한 줄: 언제 고르나. 하는 일은 설명 상자(SKILL_SAY)에 있다
  const WHY = {
    packed: '한 방이 센 큰 몸 상대에게', bounce: '뭉쳐 다니는 작은 무리에게', shovelSlide: '멀리서 쏘는 적에게 붙을 때', snowWall: '길을 막고 뒷줄을 가릴 때', brace: '뒷줄이 눈덩이를 맞을 때', bigBall: '꽉 뭉친 무리에게', tripleShot: '달아나는 적에게',
    bigIcicle: '비싼 적 하나를 잡을 때', weakIcicle: '영웅을 잡을 때', pierce: '한 줄로 오는 적에게', sprinkle: '여럿이 한꺼번에 다칠 때', iceArmor: '한 방이 센 상대에게', shareSnow: '영웅이나 큰 몸을 살릴 때', snowHeap: '치고 빠지는 부대에',
    spur: '줄을 뚫고 들어갈 때', tickBall: '자리 잡은 적의 뒤를 칠 때', lightFuse: '큰 몸을 크게 다치게 할 때', flash: '돌격 부대를 앞세울 때', blizzard: '몰려오는 적을 묶을 때', headwind: '달라붙은 적을 떼어 낼 때', tailwind: '돌격 부대와 함께 갈 때',
    pit: '길목을 지킬 때', roll: '길게 늘어선 적에게', stomp: '둘러싸였을 때', longLine: '뒷줄의 비싼 적을 끌어낼 때', chargeDrum: '한꺼번에 몰아칠 때', dreadDrum: '센 적과 영웅을 약하게 할 때', holdDrum: '길목을 지키거나 물러날 때', lap: '맴돌거나 빠져나올 때',
    pounce: '뒷줄에 뛰어들 때', bigBoulder: '멀리 뭉친 무리와 큰 몸에게', hopSlam: '무리 한가운데로 뛰어들 때', backHop: '근접 병사가 달라붙을 때', bail: '늑대를 고쳐서 다시 쓸 때', shieldPush: '근접 떼가 줄에 붙을 때', tumble: '뒷줄 사수에게 붙을 때', snowFling: '작은 사수를 쫓을 때', pointBlank: '대포에 달라붙는 적에게', hardBrake: '적 한가운데에 멈춰 싸울 때', mittenGrab: '스킬이 센 상대에게',
    digOut: '벽과 덫이 많은 상대에게', bellTrap: '스파이를 찾아낼 때', springPad: '돌격해 오는 상대에게', throwTrap: '싸우다가 길을 막을 때', digIn: '길목에서 기다릴 때', tickBoulder: '자리 잡은 적을 쫓아낼 때', rescue: '비싼 친구를 구할 때', snowTail: '쫓아오는 근접 병사에게',
    snowBlade: '덫이나 눈보라 너머를 칠 때', jump: '길이 자주 막힐 때', drag: '뒷줄의 비싼 적을 빼낼 때', scatter: '흩어져 오는 작은 병사에게', patchUp: '잠깐 빠져 숨을 돌릴 때', lineFence: '달려드는 적을 끊을 때', smoke: '멀리서 쏘는 상대에게 다가갈 때', decoy: '상대의 첫 공격을 헛되게 할 때', offbeat: '스킬이 센 상대에게',
    ballKick: '멀리 있는 적 하나를 밀어낼 때', hindKick: '센 적 하나를 떼어 낼 때', earSpin: '혼자 둘러싸였을 때'
  };
  // 저절로 쓰는 때(엔진 AUTO 표의 뜻 그대로). 없는 것은 그냥 '저절로'
  const AUTO_SAY = {
    blocked: '길이 막히면',    backline: '멈춰 선 비싼 적에게', big: '큰 적에게', flock: '뭉친 적에게', crowded: '적이 달라붙으면', near: '조금 떨어진 적에게', cone: '앞에 적이 모이면', clutter: '치울 것이 가까우면', pressed: '적 여럿이 달라붙으면', cover: '뒤 친구들이 맞으면', inside: '적이 코앞에 오면',
    prize: '크고 비싼 적에게', beaten: '크게 맞은 친구에게', precious: '크게 다친 큰 친구에게', run: '적에게 달려들 때', crowd: '가까이에 적이 모이면', rally: '친구 여럿이 적과 가까우면', gloom: '가까이에 적이 모이면', brunt: '친구 여럿이 맞으면', chased: '적이 뒤쫓아 오면', hurt: '많이 다치고 적이 가까우면',
    sprinkle: '친구 여럿이 다치면', pit: '걸으면서', bellTrap: '걸으면서', springPad: '걸으면서'
  };
  // 약점 한 줄: 이럴 때는 덜 듣는다. 꾸미기의 설명 자리에만 나온다
  const WEAK = {
    snowBlade: '방패지기와 눈벽에는 그대로 막혀요', jump: '바위는 못 넘어요', drag: '무거운 적은 조금만 끌려와요', scatter: '큰 몸에게는 약하고, 가까운 친구도 다쳐요', patchUp: '한 대만 맞아도 끊기고, 찬바람을 맞으면 안 나아요', lineFence: '줄이 보여서 돌아올 수 있고, 여럿이 걸리면 끊어져요',
    smoke: '우리 눈덩이도 막혀요. 높이 던지는 공격은 그대로 넘어오고, 맞바람에 날아가요. 하나만 피울 수 있어요', decoy: '한 대만 맞거나 적이 닿으면 들켜요. 새로 세우면 먼저 세운 것은 사라져요', offbeat: '치기 전에 소리가 나고, 치는 동안 맞으면 끊길 수 있어요',
    packed: '던지기 전 1초 동안 멈춰 서요', bounce: '흩어진 적에게는 한 명만 맞아요', backHop: '멀리서 쏘는 적에게는 소용없어요', shovelSlide: '혼자 깊이 들어가 둘러싸이기 쉬워요', snowFling: '거의 안 아프고, 바로 앞에만 닿아요', digOut: '벽과 덫이 없는 상대에게는 쓸모없어요',
    snowWall: '큰 공격에 부서지고, 돌아서 오면 못 막아요', shieldPush: '아주 무거운 적은 안 밀려요', brace: '그동안 못 때리고, 움직이면 풀려요', bigBall: '예고를 보고 비키면 안 맞아요. 가까운 친구도 다쳐요', pointBlank: '멀리 있는 적에게는 안 닿아요', tripleShot: '하나하나가 좁아서 옆으로 비키면 안 맞아요',
    bigIcicle: '오래 겨누는 동안 맞으면 끊겨요', pierce: '흩어진 적에게는 한 명만 맞아요', weakIcicle: '더 가까이 가서 오래 겨눠야 해요', sprinkle: '찬바람을 맞은 친구는 못 고쳐요', iceArmor: '여럿이 조금씩 다칠 때는 모자라요', shareSnow: '한 명만 고치고, 눈붙이도 다쳐요', snowHeap: '한자리에 있어서 앞으로 나간 부대는 못 써요',
    spur: '방패지기와 눈벽에 막혀요', hardBrake: '적 한가운데에 멈춰 서요', tickBall: '들키면 적이 치워 버려요. 가까운 친구도 다쳐요', mittenGrab: '곁까지 숨어 들어가야 해요', lightFuse: '흩어진 적에게는 한 명만 맞아요', flash: '혼자 가면 멈춰 세우기만 하고 끝나요', digIn: '적이 그 길로 안 오면 소용없어요',
    blizzard: '눈벽이 바람을 막고, 멀리서 쏘면 못 닿아요', tailwind: '바람 밖의 친구는 못 받아요', headwind: '아프게 하지는 못해요. 떼어 놓기만 해요', pit: '삽꾼이 금방 메우고, 스파이가 찾아내요', bellTrap: '알려 주기만 하고 멈춰 세우지 않아요', springPad: '밀어내기만 해서 곧 다시 와요', throwTrap: '놓는 것을 본 적은 돌아서 가요',
    roll: '곧게만 굴러서 옆으로 비키면 안 맞아요', stomp: '바로 둘레에만 닿아요', tumble: '방패지기처럼 무거운 적은 안 밀려요', longLine: '앞에 선 적이 대신 걸려요', rescue: '앞에 선 다른 친구가 대신 걸려요', chargeDrum: '치는 동안 북치기가 서 있어서 노려지면 끊겨요', dreadDrum: '적 가까이까지 가야 해요', holdDrum: '짧게 끝나고 한동안 다시 못 받아요. 그때 몰아치면 뚫려요',
    lap: '눈구덩이에 빠지면 멈춰요', snowTail: '멀리서 쏘는 적은 못 떼어 내요', pounce: '방패지기 앞에서 막혀요', bail: '빠져도 눈붙이가 없으면 다시 못 싸워요', bigBoulder: '걸어서 비키면 안 맞고, 가까운 곳에는 못 던져요', tickBoulder: '터지기 전에 비키거나 치울 수 있어요', hopSlam: '뛰어든 뒤 적 한가운데에 남아요', ballKick: '앞에 선 적이 대신 맞아요', hindKick: '바로 곁의 한 명에게만 써요', earSpin: '멀리서 쏘는 적에게는 안 닿아요'
  };
  Object.assign(SAY, T.SAY); Object.assign(SKILL_SAY, T.SKILL_SAY); Object.assign(WHY, T.WHY); Object.assign(WEAK, T.WEAK); Object.assign(AUTO_SAY, T.AUTO_SAY);
  // 카드 순서. 고른 순서가 아니라 병종마다 정해진 순서로 놓아, 같은 병종이 되도록 같은 숫자에 오게 한다: 앞줄 → 뒷줄 → 돕는 병종.
  // 화면에서만 쓰는 순서다. 엔진에는 늘 원래 칸 번호를 보낸다
  const RANK = ['shield', 'captain', 'shovel', 'wolfRider', 'sled', 'dogRider', 'bomber', 'thrower', 'sniper', 'cannon', 'catapult', 'blower', 'fisher', 'healer', 'drummer', 'trapper', 'scout', 'rabbitHero'].concat(T.RANK);
  const rank = (id) => { const i = RANK.indexOf(id); return D.byId[id].hero ? 99 : i < 0 ? RANK.length : i; }; // 영웅은 늘 맨 끝
  // 병종 이름들을 받아 카드 차례대로 원래 칸 번호를 돌려준다
  const cardOrder = (ids) => ids.map((id, i) => i).sort((a, b) => rank(ids[a]) - rank(ids[b]) || a - b);
  // 공중에 떠 있는 동안의 모형 시각 [뛰는 때, 내려앉는 때](초)
  const AIR = { rabbitHero: [0.22, 0.72], wolfRider: [0.2, 0.55] };
  // 모형 동작에서 때리거나 놓는 순간(초). view/models.js 의 동작과 맞춘 값이다. 엔진의 선딜을 여기까지 늘이거나 줄여 맞춘다
  const HIT = { sproutling: { attack: 0.2, skill: 0.27 }, mole: { attack: 0.2, skill: 0.2 }, reedPiper: { attack: 0.133, skill: 0.333 }, flowerHero: { attack: 0.2, skill: 0.4 }, willOWisp: { attack: 0.1, skill: 0.2 }, moth: { attack: 0.3, skill: 0.067 }, sootThrower: { attack: 0.167, skill: 0.467 }, fireHero: { attack: 0.267, skill: 0.133 },
    thrower: { attack: 0.2, skill: 0.5 }, shovel: { attack: 0.25, skill: 0.5 }, shield: { attack: 0.29, skill: 0.48 }, cannon: { attack: 0.4, skill: 0.9 }, sniper: { attack: 0.36, skill: 0.75 },
    healer: { attack: 0.26, skill: 0.4 }, sled: { attack: 0.24, skill: 0.34 }, scout: { attack: 0.18, skill: 1.15 }, bomber: { attack: 0.4, skill: 0.14 }, blower: { attack: 0.2, skill: 0.2 },
    trapper: { attack: 0.14, skill: 0.3 }, dogRider: { attack: 0.08, skill: 0.3 }, rabbitHero: { attack: 0.2, skill: 0.22 },
    captain: { attack: 0.42, skill: 1 }, fisher: { attack: 0.4, skill: 1 }, drummer: { attack: 0.267, skill: 0.27 }, wolfRider: { attack: 0.14, skill: 0.2 }, catapult: { attack: 0.68, skill: 1.28 },
    boss: { attack: 0.2, skill: 0.2 }, kid: { attack: 0.2, skill: 0.4 }, cocoa: { attack: 0.24, skill: 0.5 }, bigSling: { attack: 1, skill: 1.5 }, sledBros: { attack: 0.17, skill: 0.2 }, plow: { attack: 0.4, skill: 0.33 }
  };

  Object.assign(HIT, { torcher: { attack: 0.167, skill: 0.267 }, beaconKeeper: { attack: 0.133, skill: 0.667 }, fireworkCart: { attack: 1, skill: 1.5 } }); // models-fire2.js
  Object.assign(HIT, { spearman: { attack: 0.167, skill: 0.2 }, roser: { attack: 0.2, skill: 0.667 }, manurer: { attack: 0.133, skill: 0.5 } }); // models-sprout2.js
  Object.assign(HIT, M.HIT_HUMAN);
  Object.assign(HIT, M.HIT_HEROES); // 인간 영웅(models-heroes.js)
  for (const id in T.STAND) if (!HIT[id]) HIT[id] = HIT[T.STAND[id]];
  // 수는 예산 3000, 50명, 5칸에 맞춰 적었다. 규칙의 예산이나 사람 수가 이보다 작으면 같은 비율로 줄여 쓴다
  const WRITTEN = { seed: 3000, maxUnits: 50 };
  function fit(slots) {
    const A = D.RULES.army, k = Math.min(1, A.seed / WRITTEN.seed, A.maxUnits / WRITTEN.maxUnits), out = slots.slice(0, A.slots).map(([id, n, ...kit]) => [id, Math.max(1, Math.floor(n * k)), ...kit]);
    for (let i = 0; i < 200 && (out.reduce((s, [id, n]) => s + D.byId[id].price * n, 0) > A.seed || out.reduce((s, q) => s + q[1], 0) > A.maxUnits); i++) out.reduce((m, q) => (q[1] > m[1] ? q : m))[1]--; return out;
  }
  // 추천 부대. 목록은 armies.js 한 곳에 있고 대기실(lobby.js)도 같은 것을 읽는다
  const PRESETS = window.SnowArmies.concat(T.open ? T.ARMIES : []).map((p) => Object.assign({}, p, { slots: fit(p.slots) }));
  // 고를 수 있는 스킬과 추천 묶음은 엔진의 목록에서만 읽는다. 첫 묶음이 기본값이라, 안 만지면 이것을 끼고 나간다. 스킬 차례가 Q W E 차례다
  const skillsOf = (def) => window.SnowBattle.choices(def.id).skills.map((s) => def.skills.find((k) => k.id === s.id)), kitsOf = (def) => window.SnowBattle.choices(def.id).packs;
  // 이 칸이 들고 가는 스킬(글쇠 차례). ids 가 없으면 첫 추천 묶음, 그것도 없으면 엔진의 기본
  const skillsTaken = (def, ids) => { const k = kitsOf(def)[0], l = skillsOf(def); return (ids || (k ? k.skills : def.equipped)).map((id) => l.find((s) => s.id === id)).filter(Boolean); };

  const FOG_COLORS = [['#16244a', '남색'], ['#3a4a63', '회색'], ['#3b2a5e', '보라'], ['#e4eefb', '흰 안개']];
  // 전장 크기를 바꿔 시험할 때: battle.html?field=120x72. 보통은 엔진의 표준 전장을 그대로 쓴다
  const size = /[?&]field=(\d+)x(\d+)/.exec(location.search);
  if (size) { const w = Number(size[1]), h = Number(size[2]); G.testField = { w, h, camps: [[7, h / 2], [w - 7, h / 2]], flag: [w / 2, h / 2], rocks: [] }; }
  // 부대 색 번호(models.js 의 TEAMS 차례). 나는 늘 파랑, 상대는 차례로 빨강, 보라, 주황. 뒤의 둘은 색각 이상에도 밝기로 갈리게 여기서 고른 색이다(발밑 무늬는 세모와 육각)
  const COLOR = { me: 1, foe: 0, pal: 4 }, TINTS = [0, 2, 3];
  Object.assign(M.TEAMS[2], { name: '보라', color: '#c98bff' }); Object.assign(M.TEAMS[3], { name: '주황', color: '#ffb52e' });
  // mine: 내 번호, who: 알고 싶은 사람의 번호. 사람마다 색이 하나다. 편을 먹은 판에서는 같은 편이 하늘빛(내 파랑 쪽), 상대가 빨강과 주황(더운 색)
  // 상대의 차례는 대기실에서 선 차례(cfg 의 seat)다. 캠프 자리는 판마다 섞이므로 번호로 세면 대기실에서 본 색과 달라진다
  const seatOf = (b, i) => { const n = G.match && G.match.net; return n && n.battle === b && n.cfg.players[i].seat !== undefined ? n.cfg.players[i].seat : i; };
  const hue = (b, mine, who) => {
    const me = b.players[mine].team; if (who === mine) return COLOR.me;
    const free = b.teams === b.players.length; if (!free && b.players[who].team === me) return COLOR.pal;
    const at = seatOf(b, who); let n = 0; for (const p of b.players) if (p.team !== me && p.id !== who && seatOf(b, p.id) < at) n++;
    return free ? TINTS[n % TINTS.length] : [TINTS[0], TINTS[2]][n % 2];
  };

  // 저장되는 설정. 저장소를 못 쓰는 곳에서도 돌아야 한다
  const KEY = 'jury-snow-battle';
  const conf = { fogColor: 0, fogDark: 0.52, sound: true, level: 'normal', map: 'any', learned: {}, tipSeen: {}, buff: 'tough', scroll: 'normal', mouseTip: 0, zoom: 1 };
  try { Object.assign(conf, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { console.warn('설정을 읽지 못해 기본값을 씁니다'); }
  if (conf.sized !== 28) { conf.sized = 28; conf.zoom = 1; } // 기본 크기를 키운 판본부터는 예전에 저장한 배율이 맞지 않아 한 번만 되돌린다
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(conf)); } catch (e) { /* 저장 못 해도 계속한다 */ } };

  // 엔진과 모형이 모두 준비된 병종만
  // draft: 만드는 중이라 아직 고를 수 없는 병종. 내 컴퓨터에서 ?draft=1 로만 본다. 방에서는 net/room.js 의 armyTrouble 이 따로 막는다
  const drafts = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && /[?&]draft=1/.test(location.search);
  const usable = D.all().filter((u) => {
    if (u.draft && !drafts) return false;
    if (u.seat) return false; // 이름 영웅은 고르지 않는다. 이름으로 정해진다(players[].persona)
    if (!T.ids().includes(u.tribe || 'snow')) return false;
    if (!M.UNITS[u.id]) return false;
    const slots = [{ unit: u.id, count: 1 }]; if (u.hero) slots.push({ unit: D.all().find((q) => !q.hero && (q.tribe || 'snow') === (u.tribe || 'snow')).id, count: 1 }); // 영웅만으로는 시작할 수 없다(같은 진영 병사 하나를 함께 세워 본다)
    try { window.SnowBattle.create({ players: [0, 1].map((team) => ({ team, tribe: u.tribe || 'snow', slots })) }); return true; } catch (e) { return false; }
  });
  const ok = (id) => usable.some((u) => u.id === id);
  const costOf = (slots) => slots.reduce((s, [id, n]) => s + D.byId[id].price * n, 0);
  const countOf = (slots) => slots.reduce((s, [, n]) => s + n, 0);
  // 남는 돈으로 살 수 있는 버프 단(rules 16.2절)
  const buffTier = (slots) => {
    const spent = costOf(slots), B = D.RULES.buff;
    if (!spent) return 0;
    return Math.max(0, Math.min(B.maxTier, Math.floor((D.RULES.army.seed - spent) / Math.ceil(spent * B.tierCostPermille / 1000))));
  };
  const valid = (slots) => slots.length > 0 && slots.length <= D.RULES.army.slots && slots.every(([id, n]) => ok(id) && n > 0 && D.tribeOf(id) === T.of(slots)) && costOf(slots) <= D.RULES.army.seed && countOf(slots) <= D.RULES.army.maxUnits && slots.some(([id]) => !D.byId[id].hero) && slots.every(([id, n]) => n <= mostOf(id)) && slots.reduce((s, [id, n]) => s + (D.byId[id].hero ? n : 0), 0) <= 1; // 영웅은 하나뿐이고, 영웅만으로는 못 나간다
  const mostOf = (id) => (D.byId[id].hero ? 1 : D.RULES.army.maxUnits);

  // 스킬의 수치 하나. runes 는 그 칸이 낀 룬(번호만 있으면 된다). 룬이 바꾸는 값(set)까지 셈한다
  const skillNum = (sk, name, runes = []) => runes.reduce((v, r) => { for (const u of Object.values(D.byId)) for (const q of u.runes || []) if (q.id === r.id && q.set) { const w = q.set[`skill.${sk.id}.p.${name}`]; if (w !== undefined) return !Array.isArray(w) ? w : w[0] === 'x' ? v * w[1] : w[0] === '+' ? v + w[1] : Math.max(v, w[1]); } return v; }, sk.p && sk.p[name]);
  Object.assign(G, { D, M, SAY, SKILL_SAY, cardOrder, HIT, AIR, PRESETS: PRESETS.filter((p) => valid(p.slots)), LEVELS: window.SnowRivals.LEVELS, FOG_COLORS, COLOR, hue, conf, save, usable, costOf, countOf, buffTier, valid, mostOf, fit,
    strong: (id) => EDGE.filter((q) => q[0] === id).map((q) => q[1]), weak: (id) => EDGE.filter((q) => q[1] === id).map((q) => q[0]),
    say: (id) => SAY[id] || (M.UNITS[id] && M.UNITS[id].job) || '', skillWeak: (sk) => WEAK[sk.id] || '', autoSay: (sk) => `${AUTO_SAY[sk.autoWhen || sk.id] || ''} 저절로`.trim(), skillWhy: (sk, runes) => WHY[sk.id] || (sk.use ? sk.use.split('. ').pop() : G.skillSay(sk, runes)),
    skillSay: (sk, runes) => (SKILL_SAY[sk.id] || sk.use || sk.name).replace('{dur}', () => { const v = skillNum(sk, 'dur', runes) || (sk.p && sk.p.wall && sk.p.wall.life); return v ? `${Math.round(v / 3) / 10}초 동안` : '잠깐 동안'; }).replace('{twice}', () => (skillNum(sk, 'cooldownPermille', runes) <= 500 ? '두 배로 ' : '')),
    beatsHero: (sk) => !!(sk.p && ((sk.p.heroPermille && !sk.p.permille) || sk.p.takePermille)), // 영웅을 잡는 스킬: 영웅에게 더 아프거나, 하나만 크게 약하게 한다
    heroSay: (sk) => (G.beatsHero(sk) ? `${G.UI.crown}${sk.p.heroMult === 2 ? '영웅에게는 두 배로 들어요' : '영웅에게는 훨씬 더 세게 들어요'}` : ''), // 이 말은 스킬 설명(SKILL_SAY)에 되풀이하지 않는다
     skillsOf, kitsOf, skillsTaken,
    clamp: (v, a, b) => Math.min(b, Math.max(a, v)), lerp: (a, b, k) => a + (b - a) * k,
    phone: window.SnowNet.device() === 'phone' });
})(window.SnowGame);
