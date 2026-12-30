// 새 진영(새싹, 불꽃)의 화면 자료: 진영 고르기, 카드 글, 추천 부대, 아직 모형이 없는 병종의 대역. battle-info.js 와 lobby.js 가 함께 읽는다.
// 글의 원본은 docs/rts/cards-tribes.md 다. 규칙과 수치는 core/units-*.js 에 있다
(function (root) {
  'use strict';
  const E = root.SnowUnits.RULES.tribe.edge, EDGE = E && E.deal > 1000 ? E : null, more = function (prey) { return EDGE ? '. ' + prey + ' 때리면 피해 +' + Math.round(EDGE.deal / 10 - 100) + '%' : ''; };
  const T = root.SnowTribes = {
    // 새 진영을 고를 수 있나. v29 부터 모두에게 연다
    open: true,
    // 상성 피해(RULES.tribe.edge). 규칙이 꺼져 있으면(1000‰) 표시도 글도 없다
    EDGE: EDGE,
    LIST: [
      { id: 'snow', name: '눈사람', face: 'thrower', say: '고르게 튼튼해요. 몸이 차가워 불씨가 약하게 타고, 붙어서 때리면 새싹의 뿌리가 얼어요', edge: '불꽃에 강하고 새싹에 약해요' + more('불꽃을') },
      { id: 'sprout', name: '새싹', face: 'pea', say: '오래 싸울수록 자라서 세져요. 멈춰 서면 뿌리내려 나아요', edge: '눈사람에 강하고 불꽃에 약해요' + more('눈사람을') },
      { id: 'fire', name: '불꽃', face: 'matcher', say: '빠르고 세요. 곁에서 적이 쓰러지면 활활 타올라요. 불길이 세면 던진 눈덩이가 녹아요', edge: '새싹에 강하고 눈사람에 약해요' + more('새싹을') }
    ],
    // 추천 부대. 모양은 armies.js 와 같다
    ARMIES: [
      { id: 'peaBasic', tribe: 'sprout', name: '콩밭 정석', say: '그루터기가 막고 콩알을 퍼부어요', hand: 1, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['stump', 12], ['pea', 28], ['waterer', 4, undefined, ['springRain']]] },
      { id: 'meadow', tribe: 'sprout', name: '꽃밭 깔기', say: '꽃밭을 깔고 봄비로 고치며 싸워요', hand: 2, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['sporer', 3, undefined, ['bigSpore']], ['stump', 11], ['pea', 22], ['waterer', 7, undefined, ['springRain']]] },
      { id: 'grove', tribe: 'sprout', name: '어미 나무 숲', say: '어미 나무 곁에서 나으며 버텨요', hand: 2, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['elderTree', 2], ['stump', 8], ['pea', 24], ['waterer', 4, undefined, ['springRain']], ['sporer', 3, undefined, ['bigSpore']]] },
      { id: 'frogs', tribe: 'sprout', name: '개구리 뜀뛰기', say: '뒷줄로 뛰어들어 사수부터 잡아요', hand: 2, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['frogRider', 14], ['pea', 24], ['waterer', 6, undefined, ['springRain']]] },
      { id: 'beeField', tribe: 'sprout', name: '벌 떼 콩밭', say: '벌 떼로 치유를 끊고 콩을 쏴요', hand: 2, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['stump', 12], ['pea', 26], ['beeKeeper', 3, undefined, ['beeSwarm']], ['waterer', 4, undefined, ['springRain']]] },
      { id: 'matches', tribe: 'fire', name: '성냥 소나기', say: '성냥을 던져 불씨를 겹겹이 쌓아요', hand: 1, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['matcher', 30], ['emberKid', 12], ['logger', 4, undefined, ['bonfire']], ['fireGoblin', 2], ['lanterner', 2]] },
      { id: 'emberBasic', tribe: 'fire', name: '불씨 정석', say: '달라붙어 불씨를 붙여요', hand: 2, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['emberKid', 24], ['matcher', 14], ['logger', 4, undefined, ['bonfire']], ['fireGoblin', 2], ['lanterner', 4, undefined, ['bigLantern']]] },
      { id: 'foxes', tribe: 'fire', name: '불여우 몰이', say: '둘러 달려 불 울타리를 쳐요', hand: 2, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['foxRider', 14, undefined, ['foxLap']], ['matcher', 18], ['logger', 4, undefined, ['bonfire']], ['fireGoblin', 2]] },
      { id: 'coalShield', tribe: 'fire', name: '연탄 방패', say: '재 구름으로 가리고 성냥을 퍼부어요', hand: 2, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['matcher', 30], ['coalGuard', 6, undefined, ['ashCloud']], ['logger', 4, undefined, ['bonfire']], ['fireGoblin', 2], ['lanterner', 2]] }
    ],
    // 인간: 고르는 목록(LIST)에 없고 랜덤으로만 나온다. 병종이 모두 공개되기 전에는 내 컴퓨터의 ?draft=1 에서만 보인다
    HUMAN: { id: 'human', name: '인간', face: 'kid', say: '겨울 놀이 나온 골목 아이들이에요. 적의 눈길을 끌고, 뭉쳐서 던지고, 땅 위의 것을 치워요', edge: '강한 상대도 약한 상대도 없어요' },
    HUMAN_ARMIES: [
      { id: 'alley', tribe: 'human', name: '골목 정석', say: '골목대장이 버티고 뒤에서 던져요', hand: 1, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['boss', 8], ['kid', 24], ['cocoa', 4], ['bigSling', 4], ['plow', 2]] },
      { id: 'snowfight', tribe: 'human', name: '눈싸움 대장', say: '꼬마들이 뭉쳐서 눈덩이를 퍼부어요', hand: 1, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['kid', 33], ['boss', 8], ['cocoa', 5], ['plow', 2]] },
      { id: 'sleds', tribe: 'human', name: '눈썰매 돌격', say: '눈썰매로 뚫고 들어가 뒷줄을 흔들어요', hand: 2, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['sledBros', 12], ['kid', 24], ['boss', 6], ['cocoa', 4], ['bigSling', 2]] }
    ],
    // 모형이 아직 없는 병종은 비슷한 눈사람으로 대신 세운다. view/models-*.js 가 진짜 모형을 넣으면 쓰지 않는다
    STAND: { stump: 'shield', pea: 'thrower', waterer: 'healer', sporer: 'cannon', frogRider: 'wolfRider', elderTree: 'captain', emberKid: 'bomber', matcher: 'thrower', logger: 'healer', lanterner: 'catapult', foxRider: 'wolfRider', fireGoblin: 'captain' },
    // 카드 차례: 앞줄, 뒷줄, 돕는 병종
    RANK: ['elderTree', 'stump', 'frogRider', 'pea', 'beeKeeper', 'sporer', 'bambooPlanter', 'waterer', 'fireGoblin', 'coalGuard', 'emberKid', 'foxRider', 'matcher', 'lanterner', 'fanner', 'logger', 'boss', 'plow', 'sledBros', 'kid', 'bigSling', 'cocoa'],
    SAY: {
      stump: '멈춰 서면 뿌리내려요. 안 밀리고 조금씩 나아요',
      pea: '작은 콩알을 쉬지 않고 쏴요',
      waterer: '물을 뿌려 다친 친구를 고쳐요',
      sporer: '홀씨를 멀리 쏘아 꽃밭을 깔아요. 친구는 낫고 적은 느려져요',
      frogRider: '눈벽과 병사를 폴짝 넘어 뒷줄을 덮쳐요',
      elderTree: '아주 크고 튼튼해요. 뿌리내리면 둘레의 친구가 조금씩 나아요',
      emberKid: '작고 빠르고 아주 싸요. 달라붙어 불씨를 붙여요',
      matcher: '성냥을 빨리 던져 불씨를 겹겹이 붙여요',
      logger: '다친 친구를 고치고 불길을 다시 올려 줘요',
      lanterner: '풍등을 아주 멀리 띄워요. 내린 자리가 불밭이 돼요',
      foxRider: '아주 빨라요. 달린 자리에 불 자국이 남아요',
      fireGoblin: '크고 아주 세요. 적을 쓰러뜨리면 다시 활활 타올라요',
      beeKeeper: '벌이 벽과 친구 머리 위를 넘어가 쏴요. 벌 떼를 풀면 그 자리의 적은 치유를 못 받아요',
      bambooPlanter: '땅에서 죽순이 솟아 적을 멈춰 세워요. 대나무 벽으로 적의 줄을 갈라요',
      coalGuard: '든든한 앞줄이에요. 불길이 천천히 줄고, 재 구름으로 날아오는 것을 가려요',
      fanner: '부채 바람으로 적의 불씨를 옆으로 옮겨 붙여요. 바람길로 친구를 빠르게 해요',
      boss: '냄비 뚜껑으로 막아요. 둘레의 적을 저한테 덤비게 해요',
      kid: '눈덩이를 던져요. 친구와 붙어 있으면 더 빨리 던져요',
      cocoa: '코코아로 친구를 고치고 느려짐과 불씨를 풀어 줘요',
      bigSling: '큰 새총으로 멀리 쏘아 뭉친 적을 맞혀요',
      sledBros: '썰매로 들이받고, 지나가며 동생이 눈을 던져요',
      plow: '적의 장판과 벽을 치워요. 지나간 길에서 친구가 빨라져요'
    },
    UNIT_WEAK: {
      stump: '눈사람이 붙어서 때리면 뿌리가 얼어 뿌리로는 못 나아요. 멀리서 쏘는 적은 못 쫓아가요',
      pea: '한 발 한 발이 약해서 튼튼한 적은 오래 걸려요',
      waterer: '혼자서는 거의 못 싸워요. 찬바람을 맞은 친구는 못 고쳐요',
      sporer: '붙으면 못 쏴요. 꽃밭은 불이 닿으면 타 버려요',
      frogRider: '뛰어든 뒤 혼자 남으면 금방 쓰러져요',
      elderTree: '아주 느려요. 뿌리내리면 날아오는 것을 못 피해요',
      emberKid: '아주 약해서 닿기 전에 맞으면 금방 쓰러져요',
      matcher: '가까이 가야 던질 수 있고, 몸이 약해요',
      logger: '혼자서는 거의 못 싸워요',
      lanterner: '풍등이 느려서 움직이는 적은 못 맞혀요. 붙으면 못 쏴요',
      foxRider: '느려지면 불 자국이 안 남아요. 멈춰서 싸우면 약해요',
      fireGoblin: '오래 끌면 불길이 줄어요. 눈에 닿으면 더 빨리 식어요',
      beeKeeper: '한 방은 약해요. 벌 떼는 불이 닿으면 흩어져요',
      bambooPlanter: '붙으면 못 써요. 죽순 벽은 우리 편 길도 막고 불에 타요',
      coalGuard: '대포처럼 위에서 떨어지는 것과 붙어서 때리는 것은 못 가려요',
      fanner: '혼자서는 불씨를 못 붙여요. 몸이 약해요',
      boss: '느려서 멀리서 쏘는 적에게 다가가기 어려워요',
      kid: '몸이 약해요. 흩어지면 느리게 던져요',
      cocoa: '혼자서는 거의 못 싸워요',
      bigSling: '붙으면 못 쏴요. 움직이는 적은 맞히기 어려워요',
      sledBros: '달릴 자리가 없으면 약해요. 들이받은 뒤에는 잠깐 지쳐요',
      plow: '아주 비싸고 느려요. 멀리서 쏘면 못 따라가요'
    },
    SKILL_SAY: {
      rootSpread: '뿌리를 뻗어 둘레의 적을 느리게 해요',
      podBurst: '앞의 적에게 콩알을 흩뿌려 느리게 해요',
      springRain: '누른 자리에 {dur} 봄비를 내려요. 친구는 낫고 빨리 자라고 불씨가 꺼져요. 내릴 때 젖은 친구는 잠깐 불씨가 안 붙어요. 적의 눈벽은 녹고 재 구름은 씻겨요',
      bigSpore: '누른 자리에 큰 홀씨를 떨어뜨려 넓은 꽃밭을 깔아요',
      leap: '눈벽과 병사를 뛰어넘어 내려앉으며 둘레를 밀쳐요',
      branchSlam: '가지를 내려쳐 둘레의 적을 멈춰 세워요',
      rush: '가까운 적에게 와락 달려들어 불씨를 붙여요',
      matchbox: '성냥갑을 던져요. 맞은 적과 곁의 둘에게 튀며 불씨가 두 겹씩 붙어요',
      bonfire: '누른 자리에 {dur} 모닥불을 피워요. 친구는 불길이 오르고 조금 나아요. 들어온 적은 불씨가 붙어요',
      bigLantern: '누른 자리에 큰 풍등을 띄워요. 내린 자리가 넓은 불밭이 돼요',
      foxLap: '불여우가 {dur} 확 빨라져요. 적을 둘러 달리면 불 울타리가 돼요',
      wrestle: '곁의 적 하나를 잡아 우리 쪽으로 던져요',
      rootLine: '고른 쪽으로 뿌리를 뻗어요. 한 줄로 선 적이 모두 느려지고 멈칫해요',
      leapTo: '누른 자리로 멀리 뛰어 내려앉으며 둘레를 밀쳐요',
      branchSweep: '고른 쪽의 적을 가지로 쓸어 멀리 밀어내요',
      fireLine: '고른 쪽으로 불 자국을 한 줄 그어요. 밟은 적은 불씨가 붙어요',
      quake: '고른 쪽으로 땅을 울려요. 한 줄로 선 적이 모두 멈춰 서고 불씨가 붙어요',
      peaLance: '고른 쪽으로 콩알을 한 줄로 쏘아 꿰뚫어요. 맞은 적은 조금 느려져요',
      sparkDash: '고른 쪽으로 적 사이를 튀어 넘으며 지나친 적 모두에게 불씨를 붙여요',
      beeSwarm: '누른 자리에 벌 떼를 풀어요. {dur} 동안 그 둘레의 적은 치유를 못 받고 조금씩 쏘여요',
      bambooLine: '누른 자리에 가로로 죽순이 솟아 적을 밀치고, 대나무 벽이 {dur} 길을 막아요. 눈덩이는 지나가요',
      ashCloud: '제 둘레에 {dur} 재 구름을 둘러요. 곁의 친구는 멀리서 날아오는 것을 덜 맞아요',
      fanWind: '고른 쪽으로 센 바람을 일으켜 적을 날려 보내요. {dur} 친구는 그 길에서 빨라지고 적의 불씨는 번져요',
      dare: '둘레의 적이 {dur} 골목대장만 쳐요. 그동안 골목대장은 덜 아파요',
      volley: '저마다 큰 눈덩이를 한꺼번에 던져요. 맞은 적은 멈칫해요',
      cocoaCup: '누른 자리에 {dur} 코코아를 놓아요. 친구는 낫고 느려짐과 불씨가 풀려요',
      kingMarble: '누른 자리에 왕구슬을 떨어뜨려 뭉친 적을 크게 쳐요',
      broDash: '고른 쪽으로 썰매를 밀고 나가며 적을 앞으로 밀쳐요',
      bulldoze: '고른 쪽으로 밀고 나가며 적을 옆으로 밀치고 장판과 벽을 치워요'
    },
    WHY: {
      rootSpread: '근접 떼가 달라붙을 때',
      podBurst: '적이 코앞까지 왔을 때',
      springRain: '여럿이 한꺼번에 다칠 때',
      bigSpore: '자리 잡고 버티는 적에게',
      leap: '뒷줄 사수를 노릴 때',
      branchSlam: '둘러싸였을 때',
      rush: '느리고 뭉친 줄에 붙을 때',
      matchbox: '뭉쳐 다니는 무리에게',
      bonfire: '길게 끄는 싸움에서',
      bigLantern: '뿌리내린 큰 몸과 자리 잡은 포에게',
      foxLap: '느린 무리를 둘러쌀 때',
      wrestle: '줄 안의 적을 끌어낼 때',
      rootLine: '몰려오는 줄을 끊을 때',
      leapTo: '뒷줄 한가운데를 노릴 때',
      branchSweep: '달라붙은 떼를 떼어 낼 때',
      fireLine: '길을 막거나 달아나는 길을 끊을 때',
      quake: '뭉쳐 오는 줄에',
      peaLance: '한 줄로 오는 적에게',
      sparkDash: '뭉친 줄을 가로지를 때',
      beeSwarm: '눈붙이가 모인 곳, 몰아칠 자리에',
      bambooLine: '달려오는 적의 앞에, 적의 줄 한가운데에',
      ashCloud: '사수 떼에게 다가갈 때',
      fanWind: '달려드는 순간, 달라붙은 줄을 떼어 낼 때',
      dare: '뒷줄이 얻어맞고 있을 때',
      volley: '적이 달려드는 순간에',
      cocoaCup: '여럿이 다치거나 불씨가 붙었을 때',
      kingMarble: '적이 몰리거나 자리 잡았을 때',
      broDash: '붙잡혀 섰을 때, 사수에게 뛰어들 때',
      bulldoze: '벽과 장판이 길을 막을 때'
    },
    WEAK: {
      rootSpread: '바로 둘레에만 닿고, 거의 안 아파요',
      podBurst: '바로 앞에만 닿아요',
      springRain: '찬바람을 맞은 친구는 못 고쳐요. 한 번에 하나만 내려요',
      bigSpore: '예고를 보고 비키면 안 맞아요. 가까운 친구도 다쳐요. 꽃밭은 불에 타요',
      leap: '뛰어든 뒤 적 한가운데에 남아요',
      branchSlam: '내려치기 전에 잠깐 멈춰 서요',
      rush: '혼자 깊이 들어가 둘러싸이기 쉬워요',
      matchbox: '흩어진 적에게는 한 명만 맞아요',
      bonfire: '한자리에 있어서 앞으로 나간 친구는 못 받아요. 한 번에 하나만 피워요',
      bigLantern: '아주 천천히 날아가서 걸어서 비키면 안 맞아요. 가까운 친구도 다쳐요',
      foxLap: '느려지면 불 자국이 안 남아요',
      wrestle: '무거운 적은 조금만 끌려와요. 바로 곁의 한 명에게만 써요',
      rootLine: '줄 밖의 적은 그대로예요. 거의 안 아파요',
      leapTo: '뛰어든 뒤 적 한가운데에 남아요. 멀리는 못 뛰어요',
      branchSweep: '바로 앞 부채꼴에만 닿아요. 아주 무거운 적은 조금만 밀려요',
      fireLine: '바로 아프지는 않아요. 돌아가면 안 밟아요',
      quake: '곧게만 나가서 옆으로 비키면 안 맞아요',
      peaLance: '한 번에 한 명만 쏴요. 한 발은 약해요',
      sparkDash: '넘어간 끝에서 적 한가운데에 혼자 남아요',
      beeSwarm: '벌 떼 밖으로 나가면 다시 나아요. 불이 닿으면 사라지고, 한 번에 하나만 풀어요',
      bambooLine: '솟기 전에 예고가 보여서 빠른 적은 비켜요. 우리 편 길도 막아요',
      ashCloud: '위에서 떨어지는 것(대포)과 붙어서 때리는 것은 못 막아요. 한 번에 하나만 떠요. 두른 병사가 쓰러지면 걷히고 봄비에 씻겨요',
      fanWind: '거의 안 아파요. 무거운 적은 조금만 밀려요',
      dare: '가까운 적에게만 들어요. 움직이는 명령을 받은 적은 안 끌려요',
      volley: '한 명씩만 맞아요. 멀리 있는 적에게는 안 닿아요',
      cocoaCup: '한자리에 있어서 앞으로 나간 친구는 못 받아요',
      kingMarble: '천천히 날아가서 비키면 안 맞아요. 가까운 친구도 다쳐요',
      broDash: '무거운 적에게 부딪히면 멈춰요',
      bulldoze: '곧게만 나가요. 적 한가운데에 혼자 남기 쉬워요'
    },
    AUTO_SAY: {
      springRain: '친구 여럿이 다치면',
      bigSpore: '적 여럿이 모이면',
      bonfire: '친구 여럿이 다치면',
      bigLantern: '적 여럿이 모이면',
      beeSwarm: '적 여럿이 모이면',
      ashCloud: '친구 여럿이 다치면',
      cocoaCup: '친구 여럿이 다치면'
    }
  };
  T.of = (slots) => (slots && slots.length && root.SnowUnits.tribeOf(slots[0].unit || slots[0][0])) || 'snow'; // 부대의 진영은 병종이 말해 준다. 따로 저장하지 않는다
  const people = root.SnowUnits.all().filter((u) => u.tribe === 'human'), drafts = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && /[?&]draft=1/.test(location.search);
  T.human = people.length > 0 && (drafts || people.every((u) => !u.draft)); if (T.human) T.ARMIES.push(...T.HUMAN_ARMIES);
  T.find = (id) => (id === 'human' ? T.HUMAN : T.LIST.find((t) => t.id === id)); // 고를 수 없는 종족(인간)까지 찾는다
  T.name = (id) => (T.find(id) || T.LIST[0]).name;
  T.ids = () => (T.open ? T.LIST.map((t) => t.id).concat(T.human ? 'human' : []) : ['snow']);
})(window);
