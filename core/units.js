// Jury Snow! 유닛 수치와 전역 상수의 유일한 원본.
// - 빌드 없이 <script src="core/units.js"> 로 읽으면 window.SnowUnits, node 에서는 require('./core/units.js').
// - 이 파일의 모든 필드는 docs/rts/rules.md 17절 "필드 표"에 쓰이는 규칙이 적혀 있다.
//   필드를 더하거나 빼면 tools/gen_docs.js 가 표와 어긋난 곳을 알려 준다(node tools/gen_docs.js).
// - 단위: 길이 = 칸(눈사람 지름이 약 1칸), 시간 = 스텝(30스텝 = 1초), 속도 = 칸/초, 가속 = 칸/초².
//   체력과 피해는 여기서는 보이는 값(정수)으로 적고, 전투 계산은 10배 한 정수로 한다(rules.md 9절).
// - 문서(roster.md, rules.md, balance-targets.md)의 수치는 tools/gen_docs.js 가 이 파일에서 뽑아 넣는다.
(function (root) {
  'use strict';

  // ───────────────────────── 전역 상수 ─────────────────────────
  var RULES = {
    // 시간
    time: {
      stepsPerSec: 30,      // 1초 = 30스텝
      matchSteps: 14400     // 한 판 상한 8분
    },
    // 수 다루기
    num: {
      hpScale: 10,          // 체력·피해 내부 정수 배율(0.1 단위까지 계산)
      minDamage10: 10,      // 최소 피해 1.0
      unitHpPermille: 2500  // 전장에서의 체력 배율. 모든 병종의 body.hp 에 곱한다(2.5배, 사용자 확정). 판 길이를 바꿀 때는 이것만 고친다. 길잡이 펭귄·눈벽은 곱하지 않는다
    },
    // 부대 구성
    army: {
      seed: 3000,           // 시드머니(눈꽃)
      maxUnits: 50,         // 한 사람 최대 개체 수(사용자 확정)
      slots: 5,             // 칸 수(한 칸에 한 병종)
      small: { seed: 1000, maxUnits: 30, slots: 3 }   // 작은 판. create({ army: 'small' }) 로 고른다
    },
    // 남는 돈 → 버프
    buff: {
      maxTier: 4,                       // 최대 단
      tierCostPermille: 50,             // 1단 값 = 유닛에 쓴 돈의 5%(올림)
      strongPermille: [45, 90, 135, 180], // 세게(피해·치유량): 단별 +‰
      toughPermille: [35, 70, 105, 140],  // 튼튼하게(체력): 단별 +‰. 타수의 문턱 때문에 세게보다 조금 낮게 둔다
      bothPermille: [18, 36, 54, 72]     // 둘 다: 단별 각각 +‰
    },
    // 피해 유형 × 맞는 쪽 크기 (4분의 몇)
    typeMult: {
      snow:   { S: 5, M: 3, L: 2 },   // 눈덩이: 작은 몸에 세고 큰 몸에 약하다
      ice:    { S: 1, M: 3, L: 6 },   // 고드름: 큰 몸에 세고 작은 몸에 약하다
      impact: { S: 3, M: 5, L: 4 }    // 충격: 중간 몸에 세고 작은 몸에 약하다
    },
    // 언덕
    hill: {
      dmgNum: 3, dmgDen: 4,   // 낮은 곳에서 높은 곳을 원거리로 치면 피해 3/4
      seeDist: 2.5,           // 낮은 곳에서는 언덕 위 유닛이 이 거리 안에서만 보인다
      reachPer: 1,            // 지형의 높이 차이 1마다 던지고 쏘는 평타가 이만큼(칸) 더 멀리 닿는다. 올려 쏘면 그만큼 짧다
      reachMax: 2,            // 그 한도(칸)
      climbPer: 600,          // 비탈을 오르면 느려지고 내리면 빨라진다: 걷는 쪽의 기울기(한 칸에 오르는 높이) 1마다 속도의 이 ‰
      climbMax: 350           // 그 한도(‰)
    },
    // 덤불: 안에 숨은 병사는 같은 덤불의 적이나 이 거리(칸) 안의 적에게만 보인다
    bush: { seeDist: 2.5 },
    // 이동
    move: {
      brakeMult: 2,           // 멈출 때는 가속의 2배
      dash: { permille: 1350, clear: 15 },   // 보이는 적이 clear 칸 안에 없으면 뛴다. 싸움터로 가는 빈 시간을 줄인다(스파이와 길잡이는 빼고)
      stopSpeed: 0.3,         // 이 속도 이하면 멈춘 것으로 본다(선딜을 시작할 수 있다)
      arriveDist: 0.2,        // 목적지 도착 판정 거리
      stuckSteps: 30,         // 이만큼 못 나아가고
      stuckDist: 2,           // 목적지가 이 거리 안이면 도착으로 친다
      crowdSteps: 25,         // 먼저 닿은 아군에 막혀 이만큼 더 다가가지 못하고
      crowdDist: 1,           // 목적지가 (stuckDist + 이 값 × 무리 수의 제곱근) 안이면 도착으로 친다
      jamSteps: 45,           // 바위와 아군 사이에 끼어 이만큼 못 움직이면
      slipSteps: 40,          // 이만큼 아군 몸을 비집고 지나간다
      // 아군끼리 부딪쳐 막히면 몸을 잠깐 작게 보아 스쳐 지나간다. 제 빠르기의 slackPermille 아래로 squeezeAfter 스텝 막히면 시작해 스텝마다 squeezeIn 씩,
      // 몸 거리의 squeezeDepth 까지. 겹친 채로는 squeezeMax 스텝까지 버티고, 벗어나면 스텝마다 squeezeOut 씩 돌아온다. 적과 멈춘 병사끼리는 그대로다
      slackPermille: 700, squeezeAfter: 2, squeezeIn: 0.34, squeezeOut: 0.08, squeezeDepth: 0.7, squeezeMax: 60,
      slowFloorPermille: 400, // 느려짐이 겹쳐도 속도는 원래의 40% 아래로 내려가지 않는다
      neckGap: 7,             // 양쪽이 막힌 틈이 이보다 좁으면 좁은 목이다. 그 안에서는 아군끼리 몸을 줄여 비집지 않는다
      // 적 몸 돌아가기: near 칸 안의 목적지에는 안 쓰고, look 칸 앞까지 보고, every 스텝마다 다시 찾는다. 격자는 cell 칸짜리로 앞뒤 half 개.
      // foe 는 적의 몸을 뚫고 가는 칸의 값(평지 한 칸이 10), pal 은 서서 싸우는 아군 몸의 값
      skirt: { near: 0.8, look: 6, every: 10, cell: 0.35, half: 24, foe: 90, pal: 12 },
      turnDist: 6,            // 벽 모서리에서 이만큼 안에서는 무리와 발을 맞추지 않고 제 속도로 돈다
      gridCell: 0.5           // 길찾기 격자 한 칸
    },
    // 함께 걷기: 이동·어택땅을 함께 받은 무리는 가장 느린 유닛에 맞춰 걷는다
    pace: {
      freeDist: 13,           // 보이는 적이 무리의 누구에게든 이 거리 안이면 모두 제 속도로
      againDist: 16,          // 적이 이 거리 밖으로 나가야(경계에서 떨지 않게 더 멀다)
      againSteps: 45,         // 그리고 이만큼 지나야 다시 발을 맞춘다
      hitSteps: 60            // 맞은(눈폭풍 포함) 유닛은 이만큼 동안 제 속도로
    },
    // 방향으로 몰기(WASDX)
    drive: {
      slack: 0.25,            // 제자리에서 이만큼 벗어난 것은 고치지 않는다(멈췄을 때 떨지 않게)
      pull: 1.5,              // 벗어난 1칸마다 이 속도(칸/초)로 제자리를 찾아간다
      maxPull: 2,             // 제자리를 찾아가는 속도의 상한(칸/초)
      lostDist: 5             // 이보다 뒤처졌고 앞이 막혔으면 길을 찾아 돌아간다
    },
    // 대형
    formation: {
      tightGap: 0.15,         // 모여: 몸 사이 틈
      spreadSpacing: 1.8,     // 흩어져: 중심 사이 간격
      spreadMinGap: 0.6       // 흩어져: 큰 몸끼리도 이만큼은 틈을 둔다
    },
    // 겹침
    overlap: {
      passes: 2               // 한 스텝에 밀어내기 2회
    },
    // 시야
    vision: {
      dustExtra: 6,           // 시야 밖 이 거리까지는 눈먼지(병종 모름, 지정 불가)만 보인다
      hiddenSeeDist: 1.5,     // 숨은 유닛은 적이 이 거리 안에 있으면 들킨다
      attackReveal: 45        // 공격하면 이 스텝 동안 적에게 드러난다. 편이 셋 이상이면 겨눠진 편과 맞은 편에게만
    },
    // 자동 교전
    engage: {
      retargetEvery: 10,      // 대상 다시 고르기 주기(스텝)
      switchNearer: 2,        // 쫓는 중에 이만큼 더 가까운 적이 있으면 바꾼다
      leash: 7,               // 서 있던 자리에서 이 거리 넘게는 쫓지 않는다
      giveUpSteps: 90,        // 이만큼 못 때리면 제자리로
      helpRadius: 3,          // 맞은 아군 둘레 이 거리 안의 아군도 함께 반응
      respondRange: 10,       // 반응 거리 밖에서 맞았을 때 때린 적이 이 거리 안이면 반격
      blockedSteps: 20,       // 근접이 대상에 못 닿고 이만큼 막혀 있으면
      blockedIgnore: 60       // 그 대상을 이만큼 동안 고르지 않는다
    },
    // 공격 공통
    attack: {
      rangeSlack: 1.0,        // 발사 순간 대상이 사거리 + 이 값 안이면 나간다
      meleeSlack: 0.5,        // 근접은 닿는 거리 + 이 값 안이면 맞는다
      outerNum: 1, outerDen: 2 // 범위 공격의 바깥 원은 피해 절반(뒷일 없음)
    },
    // 상태 효과
    status: {
      knockSteps: 6,          // 밀림은 6스텝에 걸쳐 미끄러진다
      knockRefWeight: 2,      // 밀림 거리 = 기준 밀림 × 2 ÷ 무게
      immuneMult: 2,          // 멈칫이 끝나면 받은 멈칫의 2배 동안 면역
      immuneMin: 12,          // 면역 최소
      immuneMax: 60,          // 면역 최대
      pileNeed: { S: 4, M: 6, L: 10 }, // 눈 쌓임이 이만큼 모이면 눈 범벅
      pileWindow: 60,         // 눈 쌓임은 새로 안 쌓이면 이 스텝 뒤 사라진다
      pileStun: 6,            // 눈 범벅 = 멈칫 6
      pileRest: 60            // 눈 범벅 뒤 이 스텝 동안은 눈이 쌓이지 않는다
    },
    // 치유
    heal: {
      lock: 30                // 기본 치유를 받은 눈사람은 이 스텝 동안 다시 기본 치유를 받지 못한다
    },
    // 눈벽·장애물
    wall: {
      leanGap: 0.7            // 몸 가장자리가 벽에서 이 거리 안이면 "붙었다"(벽 너머로 던질 수 있다)
    },
    // 썰매 충돌
    ram: {
      minSpeed10: 30,         // 속도 3.0 미만은 충돌이 아니다
      dmgDiv: 10,             // 기본 피해 = 충격량 ÷ 10
      blockDmgDiv: 20,        // 막혔을 때 상대가 받는 기본 피해 = 충격량 ÷ 20
      passKnockMul: 5,        // 뚫을 때 밀림 = 이 값 × 충격량 ÷ 무게 ÷ 100 칸
      knockDiv: 100,
      knockMax: 7,            // 밀림 최대(칸)
      passStunDiv: 5,         // 뚫을 때 멈칫 = 충격량 ÷ (5 × 무게)
      blockStunDiv: 10,       // 막혔을 때 상대 멈칫 = 충격량 ÷ (10 × 무게)
      stunMax: 30,
      noAccelSteps: 15,       // 충돌 뒤 이 스텝 동안 가속 0
      dragPer: 200,           // 뚫을 때 상대의 무게가 썰매를 늦추는 정도(‰). 낮을수록 줄을 깊이 뚫는다
      window: 75,             // 첫 충돌부터 이 스텝 동안만 더 들이받을 수 있다
      floorSpeed: 3.5,        // 뚫는 동안 속도는 이 아래로 떨어지지 않는다(빠져나갈 힘)
      clearSteps: 90,         // 첫 충돌 뒤 헤치고 나갈 수 있는 최대 시간
      tiredSteps: 140,        // 지침: 이 스텝 동안 충돌 불가·속도 제한
      tiredSpeed: 3.3,        // 지친 썰매의 최고 속도
      exitDist: 9,            // 마지막으로 닿은 적을 지나 이만큼 더 나아간 뒤 돈다
      lockDist: 3,            // 대상에 이만큼 다가가면 돌격 방향이 굳는다
      minRun: 3.5,            // 자동 돌격은 이 거리 이상 떨어진 적을 고른다
      bounceDiv: 300,         // 막혔을 때 썰매가 튕기는 거리 = 충격량 ÷ 300 칸
      selfStunDiv: 10,        // 막혔을 때 썰매 멈칫 = 충격량 ÷ 10
      selfStunMax: 30,
      selfDmgDiv: 30,         // 막혔을 때 썰매가 받는 피해 = 충격량 ÷ 30
      bumpMinKnock: 1.0,      // 예정 밀림이 이 이상인 눈사람이 뒤 아군에 닿으면 부딪힘
      partPer: 1000,          // 가르기: 밀림의 방향에 섞는 옆쪽 몫(‰). 클수록 줄이 양옆으로 갈라져 길이 열린다
      passOnPer: 900,         // 도미노: 밀려난 병사가 아군에 부딪히면 남은 밀림의 이만큼(‰)을 그 아군이 이어받는다. 무거운 몸은 덜 받는다
      shrugStun: 12,          // 기세: 방향이 굳은 돌격과 뚫는 동안 이 스텝까지의 멈칫에는 서지 않는다
      shrugKnock: 1,          // 기세: 이 칸까지의 밀림에도 서지 않는다
      passOnMin: 0.3,         // 이어받는 밀림이 이보다 짧으면 거기서 그친다(칸)
      returnMargin: 5,        // 복귀 길은 적 무리 가장자리에서 이만큼 떨어져 돈다
      homeRadius: 2           // 돌아갈 자리에서 이 거리 안에 오면 멈춘다
    },
    // 스킬 공통
    skill: {
      startCdPermille: 500,   // 판 시작 때 스킬 재사용은 절반만 찬 상태
      heroReady: true,        // 영웅은 처음 올 때 스킬이 모두 준비되어 있다. 부활해 올 때는 위의 비율만큼 남는다
      pressGap: 15,           // 같은 스킬을 다시 누를 수 있는 최소 간격
      firm: 15,               // 손으로 쓴 기술의 선딜이 이보다 길지 않으면 뒤이은 이동 명령이 지우지 않고 기술 다음으로 미뤄진다
      keep: 150,              // 손으로 쓴 기술이 멈칫하거나 길이 막혀도 이만큼은 다시 쓰려고 한다. 넘기면 까닭을 알리고 버린다
      // 손으로 쓴 기술 하나가 적 min 명째부터 맞힐 때마다 그 기술의 재사용이 permille 만큼 줄어든다(모두 합쳐 cap 까지). span: 나간 뒤 이만큼 안에 맞은 것까지. 저절로 나간 기술은 돌려받지 않는다. 영웅은 혼자 여럿을 맞히기 쉬워 heroPermille 만큼만
      aim: { min: 3, permille: 80, cap: 480, span: 140, heroPermille: 500 },
      aoeLock: 15,            // 같은 범위 공격은 한 눈사람에게 이 스텝에 한 번만 피해
      wallCap: 3,             // 한 사람이 세워 둘 수 있는 눈벽 수
      trapCap: 6              // 한 사람이 깔아 둘 수 있는 덫 수
    },
    // 캠프와 눈더미
    camp: {
      radius: 5,              // 눈더미 둘레 이 거리 안에서 회복
      hillRadius: 6,          // 캠프 언덕 반지름
      hillCover: false,       // 캠프 언덕이 아래에서 쏜 피해를 줄이나(버티기만 해서 이기지 않게 끔. 안 보이는 것은 그대로)
      restSteps: 60,          // 이만큼 때리지도 맞지도 않아야 회복 시작
      regenEvery: 12,         // 회복 주기
      regenPermille: 40,      // 한 번에 최대 체력의 4% (초당 10%)
      capPermille: 1000,      // 최대 체력의 100%까지
      pilePermille: 1000      // 눈더미의 양 = 부대 시작 체력 합의 100%(예비대 포함)
    },
    // 눈폭풍(기본 규칙): 안전한 원이 단계별로 좁아져 8분 안에 판이 끝난다
    // 마지막 결전: 셋 이상이 시작한 판에서 올 병사가 없고 남은 병사(길잡이 빼고)가 count 이하가 되면, 끝날 때까지 모든 병사의 피해가 permille 로 커지고 안개가 걷힌다
    finale: { count: 20, permille: 2000 },
    storm: {
      enabled: true,
      every: 15,              // 이 스텝마다 원 밖의 유닛이 피해를 입는다
      chill: 45,              // 원 밖에서는 찬바람이 걸려 치유와 눈더미 회복을 받지 못한다
      // notice 알림 시작, from 좁아지기 시작, to 다 좁아짐(다음 단계까지 멈춤), radius 그때의 반지름,
      // permille from 부터의 피해(초당 최대 체력의 ‰. 방어·버프와 상관없다)
      stages: [
        // 가장 빨리 좁아질 때가 초당 0.65칸이라, 가장 느린 병종(속도 2.1, 느려짐 50%면 1.05)도 원보다 빨리 걷는다
        { notice: 4500,  from: 5100,  to: 6300,  radius: 44, permille: 20 },
        { notice: 6900,  from: 7350,  to: 8550,  radius: 30, permille: 30 },
        { notice: 8550,  from: 8850,  to: 9750, radius: 18, permille: 40 },
        { notice: 10050, from: 10350, to: 11550, radius: 8,  permille: 50 },
        { notice: 11700, from: 12000, to: 13200, radius: 0,  permille: 60 }
      ]
    },
    // 맵 아이템(15.7절). 때·자리·종류는 전투 시드로 정한다. 한 번에 하나만 있다
    items: {
      enabled: false,                   // 승률에 주는 영향을 재기 전이라 꺼 둔다. 판마다 rules.items = true 로 켠다
      countMin: 2, countMax: 4,         // 한 판에 나오는 수
      firstMin: 1200, firstMax: 2400,   // 첫 선물이 하늘에 보이는 때
      gapMin: 1050, gapMax: 2100,       // 앞의 것이 집히거나 사라진 뒤 다음까지
      fall: 180,                        // 하늘에 보인 뒤 땅에 닿을 때까지
      life: 750,                        // 땅에 닿은 뒤 사라질 때까지
      take: 45,                         // 이만큼 곁에 머물면 집는다
      reach: 1,                         // 곁(몸 가장자리까지)
      apart: 12, rockGap: 2, border: 3, // 앞의 자리와의 거리, 바위와의 거리, 맵 끝과의 거리
      setSpread: 1.5,                   // 맵이 정한 짝자리(field.itemSets)에서 흩어지는 거리(가로세로 따로)
      stormAhead: 240,                  // 이만큼 뒤의 눈폭풍 원 안에도 들어야 한다
      nearMin: 8, nearMax: 20, fairArmy: 5, nearTries: 20,   // 둘이 싸울 때: 두 부대 한가운데에서 이만큼 떨어진 고리에 내리고, 두 부대에서 걷는 거리의 차는 fairArmy 칸까지. 자리가 없으면 캠프로 잰다
      fairTwo: 100, fairMany: 150,      // 캠프마다 걷는 거리의 차(‰). 둘일 때 / 셋 넷일 때
      boxDud: 500,                      // 물음표 상자가 꽝일 몫(‰)
      // weight 는 나올 몫
      kinds: {
        cocoa: { name: '따뜻한 코코아', weight: 2, radius: 0, permille: 300, heroPermille: 150, ticks: 10, every: 30 },   // 최대 체력의 몫을 나누어 되찾는다. radius 0 이면 우리 편 모두
        clock: { name: '똑딱 시계', weight: 2, dur: 1800, every: 2, ready: true },          // ready: 집는 순간 모든 스킬이 준비된다. 그 뒤 every 스텝마다 재사용이 한 스텝 더 준다(2면 33% 빨리 돌아온다)
        star: { name: '큰 별', weight: 2, dur: 150 },
        skates: { name: '빠른 스케이트', weight: 2, radius: 0, dur: 600, speedPermille: 1200, every: 5 },   // every 스텝마다 기본 공격의 쉬는 시간도 한 스텝 더 준다
        snowman: { name: '눈사람 친구', weight: 2, hp: 2000, dur: 3600, size: 1.2, lure: 8, join: 14, ahead: 1.5 },   // lure: 적이 이 거리 안에서 이쪽을 먼저 친다. join: 집을 때 보이는 적과 이만큼 가까운 내 병사가 있으면 그 병사의 ahead 칸 앞에 선다
        letter: { name: '썰매 편지', weight: 2, early: 750 },
        blizzard: { name: '눈보라 병', weight: 2, radius: 6, slow: 60, dur: 210, stun: 45, damage: 60, throwRange: 6, aim: 30, hold: 1350 },   // 집은 병사가 hold 스텝까지 들고 다니다 throwRange 칸 안에 적이 보이면 aim 스텝 겨누고 던진다
        dud: { name: '물음표 상자', weight: 1, stun: 45 }
      }
    },
    // 깃발(선택 규칙)
    flag: {
      enabled: false,         // 기본은 꺼짐. 켜고 끄며 비교한다
      radius: 6,              // 깃발 둘레
      need: 3000              // 3000스텝(100초)을 먼저 채우면 승리
    },
    // 예비대(선택 규칙)
    // 예비대(15.5절). 병사 수가 아니라 값으로 나눈다. 시작 때 부대 값의 startPermille 만 나오고, 나머지는 waves 무리로 저절로 온다
    reserve: {
      enabled: true,
      auto: true,             // 엔진이 나누고 부른다. false 면 slots[].reserve 와 reserve 명령으로 직접(시험용)
      startPermille: 300,     // 시작 때 나오는 값의 몫
      waves: 3,               // 나머지 무리의 수. 무리마다 값이 비슷하고 병종이 섞인다
      heroWave: 1,            // 영웅이 오는 무리(1 = 첫 예비대). 0 이면 처음부터 나오고 병사는 칸마다 한 명쯤만 함께 나온다
      heroStep: 810,          // 영웅이 든 첫 무리를 부르는 때(27초). 그다음 무리의 때는 영웅이 없는 부대와 같다
      earliestStep: 1350,     // 첫 무리를 부르는 때(45초)
      callCooldown: 2700,     // 한 칸을 부른 뒤 90초가 지나면 다음 칸
      arriveDelay: 90,        // 부른 뒤 3초에 캠프에 나타난다
      dangerDist: 12, dangerCount: 5,   // 캠프에서 이 거리 안에 적이 이만큼 있으면 온 무리가 안전한 옆자리에서 한꺼번에 나온다
      sideMin: 14, sideStep: 6, sideRings: 3,   // 옆자리를 찾는 거리: 캠프에서 sideMin 칸부터 sideStep 칸씩 sideRings 번
      rearDists: [9, 13], rearSafe: 6,   // 본대가 캠프에서 joinDist 보다 멀리 나가 있으면 온 무리가 본대의 뒤(캠프 쪽) 이만큼에서 나온다. rearSafe 칸 안에 적이 있으면 그 자리는 쓰지 않는다. 빈 배열이면 늘 캠프
      joinDist: 12            // 본대가 캠프에서 이보다 먼 곳에 있거나 그리로 가는 중이면 온 무리가 뒤따라 합류한다
    },
    // 눈토끼 영웅(13.8절). 영웅만 남으면 진다
    hero: {
      one: true,              // 한 사람에 한 마리까지만
      respawn: true,          // 쓰러지면 자기 캠프에서 체력 가득 다시 나온다
      respawnSteps: 900,      // 30초 뒤
      respawnUntil: 12600     // 7분부터는 다시 나오지 않는다
    },
    // 장착(대기실에서 병종마다 고른다. 같은 병종은 모두 같은 장착)
    loadout: {
      runeSlots: 2            // 룬 수: 첫째 자리는 병종 고유 룬, 둘째 자리는 공통 룬
    },
    // 겹침 규칙(docs/rts/builds.md 1.5절)
    stacking: {
      bonusMax: 800,          // 버프와 룬의 "피해 +"는 더하고, 합은 +80%까지
      ratioWindow: 300,       // 최대 체력의 몇 ‰ 로 주는 피해는 이 스텝 동안
      ratioPermille: 200      // 최대 체력의 20%까지만
    },
    // 공통 룬: 어느 병종이나 하나
    commonRunes: [
      { id: 'firstSnow', name: '첫눈', group: '몰아치기', color: 'red', use: '한참 쉬다가 때린 첫 공격이 더 아프다', good: '치고 빠지기, 매복, 첫 맞붙음', bad: '길게 끄는 싸움, 얼음 껍질', p: { rest: 240, permille: 500 } },
      { id: 'iceShell', name: '얼음 껍질', group: '버티기', color: 'blue', use: '한참 안 맞았으면 다음 한 번을 크게 덜 아프게 맞는다', good: '저격수, 눈대포, 내려찍기, 첫눈', bad: '눈보라꾼과 던지기꾼의 잦은 공격', p: { rest: 180, cut: 300 } },
      { id: 'brightEye', name: '밝은 눈', group: '눈치', color: 'green', use: '더 멀리 보고, 가까이 숨은 것을 찾아낸다', good: '스파이, 덫꾼, 투석기의 눈', bad: '숨는 것이 없는 상대', set: { 'body.sight': ['+', 5], 'detect': ['max', 6] } }
    ],
    // 종족 시험판: 사람마다 tribe('snow'|'fire'|'sprout'|'human')를 주면 불꽃은 불길, 새싹은 자람 게이지를 얻는다. 수치는 모두 정수(‰ 는 천분율)
    tribe: {
      enabled: true,
      // 아래 수치는 2026-12-27 에 새 상성표(typeMult)와 게임의 봇 부대(core/rivals.js 의 army. 눈사람은 룬 있음, 새 병종은 룬 없음)로 다시 맞춘 값이다(docs/rts/tribes.md 6.6절).
      // 같은 날 밤 눈사람의 새 값(꽉 뭉쳐 던지기, 방패지기, 썰매개 기수, 늑대 기수)과 썰매 9 봇 부대에 맞춰 종족이 만났을 때만 듣는 규칙을 더하고 고쳤다(6.7절): 언 뿌리, 녹는 눈덩이, 쓰러진 몸에 따른 불쏘시개, 냉기 890 → 850
      // 2026-12-30 에 상성의 피해 차등(edge)을 넣으면서 숨은 보정을 걷어 냈다(6.13절): 눈을 맞으면 자람 2500 → 0, 불에 맞으면 자람이 줆 −150 → 0, 새싹 몸의 불씨 지속 1300 → 1000, 새싹 몸의 불쏘시개 1400 → 1000, 냉기 770 → 880, 언 뿌리 12 → 30
      // 기준: 넷이 각자 싸울 때 진영마다 1등 20~30%, 1:1 상성 58~70%. 새 병종에 룬이 생기거나 본편 규칙이 바뀌면 다시 맞춘다
      // 상성의 피해 차등: 우위인 진영이 먹이를 때리면 deal‰, 먹이가 우위를 때리면 take‰ 가 들어간다(beats: { 때리는 진영: 그 진영의 먹이 }). 인간은 해당 없음. 1000 이면 차등이 없다.
      // 지금은 주는 쪽만 +10% 다. 받는 쪽까지 깎으면(±5% 씩만 넣어도) 1:1 승률이 15%p 움직여 58~70% 안에 둘 수 없었다
      // 평타·스킬·폭발에 곱하고, 불씨의 지속 피해에는 곱하지 않는다(그쪽은 몸의 지속 배율과 냉기가 맡는다)
      edge: { beats: { sprout: 'snow', snow: 'fire', fire: 'sprout' }, deal: 1100, take: 1000 },
      combatWindow: 150,    // 이 스텝 안에 피해를 주었거나 받았으면 "싸우는 중"
      contactEvery: 15,     // 한 유닛이 닿음을 치는 최소 간격(스텝)
      flame: { max: 100000, start: 100000, decay: 133, recover: 333, dmgLow: 860, dmgHigh: 1100, speedLow: 930, speedHigh: 1050, contact: { snow: -4000, sprout: 750 },
        // 불쏘시개: 적이 쓰러지면 둘레 radius 칸의 불꽃 병사가 최대 체력의 (permille × 쓰러진 적의 값 / 100)‰ 를 되찾는다. 한 번에 cap‰ 까지.
        // 쓰러진 몸의 진영에 따라 다르다(bodyPermille ‰, 없으면 1000): 눈사람은 젖어서 덜 탄다. 새싹 몸은 1400 이었다가 상성의 피해 차등으로 옮기며 1000 이 됐다
        kindle: { radius: 4, permille: 160, cap: 200, bodyPermille: { sprout: 1000, snow: 600 } },
        // 녹는 눈덩이: 눈사람이 멀리서 던진 눈은 불길이 센 불꽃 병사에게 덜 아프다. 불길 0 에서 low‰, 가득에서 high‰.
        // 평타가 눈 공격인 병종(던지기꾼, 썰매개 기수 ...)이 던져서 맞힌 것이 모두 해당한다(꽉 뭉쳐 던지기 같은 던지는 스킬도). 붙어서 때리는 병종, 고드름, 대포에는 듣지 않는다.
        // 맞을 때마다 불길이 식으므로(contact.snow) 계속 맞으면 녹이는 힘이 사라진다
        snowball: { low: 1000, high: 700 } },
      // contact(맞을 때 자람이 바뀌는 양): 눈을 맞으면 자라던 것(2500)과 불에 맞으면 줄던 것(−150)은 상성의 피해 차등이 맡으면서 0 이 됐다. 값을 주면 다시 듣는다
      // 생나무(emberHigh, 2026-12-31): 불씨의 지속 피해에는 받는 피해 배율의 위 끝으로 takeHigh 대신 이 값을 쓴다. 자람 0 에서 takeLow‰, 가득에서 emberHigh‰. 덜 자란 새싹은 그대로 타고, 자랄수록 물이 올라 덜 탄다
      grow: { max: 100000, start: 0, rate: 55, dmgLow: 920, dmgHigh: 1080, takeLow: 1040, takeHigh: 960, emberHigh: 750, contact: { snow: 0, fire: 0 } },
      // 공용 틀(core/tribes.js)
      // 불씨: per 는 겹 하나가 한 번에 주는 피해(내부 정수, 보이는 값은 1/10. 9 면 한 번에 0.9, every 15 라 겹 하나가 초당 1.8). 맞는 몸의 진영에 따라 지속(bodyPermille)과 피해(hurtPermille)가 다르다(‰, 없으면 1000).
      // 냉기: 눈사람의 찬 몸에서는 불씨가 빨리 꺼지고 약하게 탄다(겹마다 9 → 7.92). 불꽃의 피해 수치를 내리지 않고 눈사람과 만났을 때만 듣게 한 것이다
      ember: { per: 9, every: 15, dur: 90, max: 5, spreadAt: 3, spreadR: 1.2, spreadLock: 30, bodyPermille: { sprout: 1000, snow: 750 }, hurtPermille: { snow: 880 }, fanR: 1.8, douse: { snow: 1 } },   // fanR: 부채 바람이 불씨를 옮기는 거리(칸). douse: 그 진영의 기본 치유가 고친 아군의 불씨를 이 겹만큼 끈다(찬 손. 정수. 새싹 꿀꺽의 p.douse 는 간격 스텝으로 다른 값이다)
      // 언 뿌리: 그 진영의 붙어서 때리는 병종(평타가 근접)이 몸으로 친 뿌리는 이 스텝 동안 뿌리로 낫지 못한다(진영: 스텝). 던진 눈에는 그대로 낫는다.
      // 삽꾼의 평타가 24스텝마다라 30 이면 한 명만 붙어도 뿌리 회복이 다 막힌다(12 일 때는 한 명이 반, 둘이 거의 다). 새싹에게 맞는 차등을 눈사람이 붙어서 받아치는 길이다
      rootCold: { snow: 30 },
      // 되살아남: 씨앗 장판이 dur 스텝 남으면 hpPermille 의 체력으로 일어난다. 적이 trample 스텝 넘게 이어서 안에 서 있으면 밟혀 못 일어난다
      rise: { dur: 150, hpPermille: 500, trample: 30 }
    },
    // 진영(부대 전체의 성격, faction-runes.md): 큰 것 하나와 작은 것 둘. 작은 것은 위의 commonRunes 이고 서로 다른 색에서 고른다. 부대의 faction: { big, small } 로 고른다
    // p 는 다른 규칙의 수치를 그 사람에게만 덮어쓰는 값이다
    faction: {
      smallSlots: 2,
      defaults: { big: 'regroup', small: ['firstSnow', 'iceShell'] },   // 안 고른 부대와 옛 모양의 저장된 부대가 받는 것
      big: [
        // 선발대: reserve 의 수치를 덮어쓴다. earliestStep 은 부르는 때라 arriveDelay 뒤에 나타난다
        { id: 'vanguard', name: '선발대', group: '몰아치기', color: 'red', use: '처음부터 부대의 절반쯤이 나온다. 영웅도 처음부터. 나머지는 3분까지 두 번에 오는데, 뛰어오느라 지쳐 있다', good: '첫 싸움에서 끝내려는 돌격 부대', bad: '첫 싸움을 버티고 물러나 고치는 상대', p: { startPermille: 450, waves: 2, heroWave: 0, earliestStep: 3960, callCooldown: 1350, latePermille: 600 } },
        // 다시 뭉치는 눈: 값이 priceMax 이하인 병사가 쓰러지면 다음 예비대와 함께 체력 hpPermille 로 다시 온다. 한 판에 cap 명, 한 병사는 한 번. 남은 무리가 없으면 lateWave 스텝 뒤에 한 번 더 모여 온다
        { id: 'regroup', name: '다시 뭉치는 눈', group: '버티기', color: 'blue', use: '쓰러진 싼 병사가 다음 무리와 함께 체력 절반으로 다시 온다', good: '던지기꾼·삽꾼 같은 싼 병종 떼', bad: '비싼 병종과 영웅, 짧게 끝나는 판', p: { priceMax: 60, hpPermille: 500, cap: 5, lateWave: 2700 } },
        // 살금살금: 눈먼지가 안 나고, 때린 뒤 드러나는 시간(병종이 따로 정한 reveal 은 그대로)과 마지막 자리 표시가 짧다
        { id: 'sneak', name: '살금살금', group: '눈치', color: 'green', use: '멀리서 눈먼지로 들키지 않고, 때린 뒤에도 금방 숨는다', good: '옆으로 돌아가기, 매복, 스파이', bad: '정면으로 맞붙는 싸움', p: { attackReveal: 25, ghostSteps: 60 } },
        // 눈폭풍의 아이(눈사람만): 주는 피해가 처음부터 stormBase(‰) 더하고, 눈폭풍의 단계가 좁아지기 시작할 때마다 stormStep(‰) 씩 더 는다. tribe: 그 종족만 고를 수 있다
        { id: 'stormborn', tribe: 'snow', name: '눈폭풍의 아이', group: '버티기', color: 'sky', use: '모든 공격이 10% 세고, 눈폭풍이 좁아지기 시작할 때마다 7%씩 더 세진다', good: '오래 버티며 끝까지 가는 판', bad: '눈폭풍이 오기 전에 몰아치는 상대', p: { stormBase: 100, stormStep: 70 } }
      ]
    },
    // 표준 시험장(맵 단계 전의 기준 전장)
    field: {
      w: 120, h: 72,
      camps: [[10, 36], [110, 36]],
      flag: [60, 36],
      spawnRadius: 4,
      chokeGap: 5             // "길목" 변형: 가운데에 폭 5칸만 열어 둔다
    },
    // 명령 예약
    // 따라가기: 대상이 움직이면 near 칸, 서 있으면 far 칸보다 벌어졌을 때 다가간다(가장자리 사이)
    follow: { near: 0.4, far: 1.2 },
    queue: { max: 5 },
    // 전장의 안개
    fog: {
      every: 3,               // 시야는 3스텝마다 다시 계산한다
      ghostSteps: 150,        // 시야에서 사라진 적의 마지막 자리 표시가 남는 시간
      chaseSteps: 30,         // 쫓던 대상이 이만큼 안 보이면 마지막으로 본 자리로 어택땅
      dustCell: 3,            // 눈먼지는 이 크기의 칸으로 뭉뚱그려 보인다
      dustFastSpeed: 4,       // 이 속도 이상으로 움직이는 무리는 눈먼지에 꼬리가 붙는다
      lastStandUnits: 6,      // 두 편이 싸울 때, 남은 눈사람이 이 수 이하인 쪽은 늘 보인다
      revealAllStep: 12600    // 7분부터는 전장 전체가 모두에게 보인다
    },
    // 길잡이 펭귄(선택 규칙): 모두에게 주는 정찰용 한 마리. 칸·돈·개체 수에 안 든다
    guide: {
      enabled: true,          // 켜고 끄며 비교한다
      model: 'scout',         // 화면 모델은 펭귄을 쓴다
      radius: 0.35, weight: 1, hp: 40, speed: 5.1, accel: 12, sight: 12,
      respawnSteps: 600,      // 쓰러지면 20초 뒤 캠프에서 다시 나온다
      detect: 5,              // 이 거리 안의 숨은 적·덫을 드러낸다
      defuseSteps: 60,        // 째깍 눈덩이를 해체하는 데 걸리는 시간(스파이는 20)
      flareRange: 12, flareRadius: 6, flareDur: 180, flareCooldown: 600, // 조명 폭죽
      // 깃발 훔치기: 남의 캠프 깃발에 맞지 않고 steps 스텝 닿아 있으면 뽑아 든다. 한 번에 하나. 꽂은 자리는 제 캠프처럼 쓴다
      steal: {
        enabled: true, steps: 150, reach: 1.2,
        plantRange: 1.5, plantSteps: 20,   // 꽂기: 이 거리 안에, 이만큼 준비해서
        apart: 6,                          // 캠프나 다른 깃발과 이보다 가까이는 못 꽂는다
        homeSteps: 900,                    // 떨어진 깃발은 이만큼 아무도 안 집으면 제자리로 돌아간다
        urgeSpeed: 1500, urgeHp: 1500      // 진영이 하나도 없는 사람의 길잡이: 이동 속도와 체력(천분율)
      }
    }
  };

  // ───────────────────────── 유닛 ─────────────────────────
  // body: size 크기(S 소 / M 중 / L 대), radius 반지름, weight 무게, hp 체력, armor 방어,
  //       speed 속도, accel 가속, sight 시야, line 대형에서 서는 줄(0 앞 / 1 가운데 / 2 뒤),
  //       slides 미끄러져 다니는 몸(눈구덩이에 빠지면 멈춘다)
  // attack: kind 방식, dtype 유형, damage 피해, range 사거리(몸 가장자리끼리), cooldown 재사용,
  //         windup 선딜, backswing 후딜, acquire 스스로 적을 고르는 거리, prefer 고르는 기준,
  //         onHit 맞은 쪽의 뒷일 { knock 밀림(칸), stun 멈칫, slow 느려짐(%), slowDur, reveal 드러남, chill 찬바람(치유 불가), pile 눈 쌓임 }
  // runes: 고유 룬 목록(하나를 고른다. 공통 룬은 RULES.commonRunes). set 은 그 칸 병사의 수치 사본에 덮어쓰는 표(값, 또는 ['x', 배수] ['+', 더하기] ['max', 적어도]. 'skill.id.…' 는 스킬 수치), p 는 셈이 드는 룬의 수치
  // packs: 추천 묶음. 첫 번째가 병종을 살 때 껴지는 기본값(builds.md 2.1절과 6.5절). runes 는 [고유]이고 null 은 빈 자리(공통 룬은 칸이 아니라 진영에서 고른다)
  // skills: 고를 수 있는 스킬 목록. auto: true 는 저절로 쓰는 스킬(끌 수 있음), autoWhen 은 저절로 쓰는 때. equipped: 들고 가는 스킬(기본값). skillSlots: 들고 갈 수 있는 수(부대 칸의 skills 로 고른다).
  //         planned: true 인 것은 이름과 쓰임만 정한 다음 단계 선택지다(수치 없음, 아직 고를 수 없다).
  //         cast 지정 방식(instant 즉시 / point 지점 / dir 방향 / target 대상), who 쓰는 사람(one 한 명 / all 고른 전원),
  //         windup 선딜, cooldown 재사용(개체마다. 판에 몇 번이든 다시 쓴다), p 스킬별 수치
  // stealth(펭귄 스파이): 사보타주 명령 중 저절로 켜지는 은신의 수치, aura(북치기): 둘레 효과, siege(눈덩이 투석기): 자리 잡기, detect(눈토끼 영웅): 숨은 것을 찾아내는 거리
  // hand: 손 가는 정도(1 낮음 / 2 중간 / 3 높음)
  var UNITS = [
    // ── 1차 ──
    {
      id: 'thrower', no: 1, name: '던지기꾼', tier: 1, price: 40, hand: 1,
      body: { size: 'S', radius: 0.40, weight: 2, hp: 44, armor: 0, speed: 3.0, accel: 30, sight: 8, line: 1, slides: false },
      attack: { kind: 'direct', dtype: 'snow', damage: 6, range: 5.425, cooldown: 30, windup: 4, backswing: 6,
        projSpeed: 15, acquire: 6.425, prefer: 'near', onHit: { pile: 1 } },
      skillSlots: 1, equipped: ['packed'],
      runes: [
        { id: 'longArm', name: '긴 팔', use: '더 멀리 던지고 더 뜸하게 던진다', good: '물러나며 싸우기, 근접과 영웅 상대', bad: '달라붙는 늑대와 썰매, 맞서서 쏘는 싸움', set: { 'attack.range': 7.053, 'attack.acquire': 8.053, 'attack.cooldown': 41 } },
        { id: 'snowCaker', name: '눈 범벅꾼', use: '눈이 두 배로 쌓여 적을 빨리 멈칫시킨다', good: '눈대포·저격수·투석기의 동작 끊기', bad: '체력 싸움, 큰 몸', set: { 'attack.onHit.pile': 2 } }
      ],
      packs: [{ name: '멀리서 퍼붓기', skills: ['packed'], runes: ['longArm'] }, { name: '범벅 만들기', skills: ['packed'], runes: ['snowCaker'] }],
      skills: [
        { id: 'packed', name: '꽉 뭉쳐 던지기', cast: 'instant', who: 'all', windup: 30, cooldown: 360, auto: true, autoWhen: 'big',
          p: { dtype: 'impact', damage: 14, range: 7.425, projSpeed: 12, width: 0.5, backswing: 10, wallMult: 2, knock: 0.8, stun: 8, autoWeight: 4 } },
        // 처음 맞은 적의 둘레 hopRadius 안의 다른 적 hops 명에게 튄다. 튄 눈덩이의 피해는 falloff(‰)
        { id: 'bounce', name: '튕기는 눈덩이', use: '맞은 적 옆의 둘에게도 튄다. 뭉친 작은 적을 상대할 때', cast: 'instant', who: 'all', windup: 20, cooldown: 330, auto: true, autoWhen: 'flock',
          p: { dtype: 'snow', damage: 15, range: 7.425, projSpeed: 13, hops: 2, hopRadius: 2.5, falloff: 700, backswing: 8, pile: 1, autoCount: 2 } },
        // 가장 가까운 근접 적의 반대쪽으로 dist 칸 뛰며 그 적에게 평타 한 발을 던진다
        { id: 'backHop', name: '뒤로 폴짝', use: '달라붙은 적에게서 뒤로 뛰며 한 발 던진다. 근접 떼를 상대할 때', cast: 'instant', who: 'all', windup: 4, cooldown: 360, auto: true, autoWhen: 'crowded',
          p: { dist: 2.5, speed: 9, autoNear: 1.5 } }
      ]
    },
    {
      id: 'shovel', no: 2, name: '삽꾼', tier: 1, price: 40, hand: 1,
      body: { size: 'M', radius: 0.45, weight: 3, hp: 80, armor: 0, speed: 3.9, accel: 18, sight: 7, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 7, range: 0.5, cooldown: 24, windup: 5, backswing: 5,
        acquire: 5, prefer: 'near', wallMult: 3, onHit: { slow: 30, slowDur: 30 } },
      skillSlots: 1, equipped: ['shovelSlide'],
      runes: [],
      packs: [{ name: '큰 놈 묻기', skills: ['shovelSlide'], runes: [null] }],
      skills: [
        { id: 'shovelSlide', name: '삽 타고 미끄러지기', cast: 'instant', who: 'all', windup: 6, cooldown: 360, auto: true, autoWhen: 'near',
          p: { dist: 4.5, autoMin: 1, autoMax: 4.3, speed: 9, dtype: 'impact', damage: 8, slow: 30, slowDur: 45 } },
        // 앞 부채꼴(양옆 45도)에 눈을 끼얹는다
        { id: 'snowFling', name: '눈 끼얹기', use: '앞의 적에게 눈을 끼얹어 늦춘다. 작은 사수에게 붙었을 때', cast: 'instant', who: 'all', windup: 8, cooldown: 360, auto: true, autoWhen: 'cone',
          p: { range: 2.5, side: 0.7, dtype: 'snow', damage: 3, pile: 3, slow: 30, slowDur: 45, autoRange: 2.2, autoCount: 2 } },
        // 둘레의 눈벽을 깎고, 적의 눈구덩이·덫을 메우고, 적의 째깍 눈덩이를 치우고, 눈 속에 숨은 폭죽을 드러낸다
        { id: 'digOut', name: '눈 파헤치기', use: '둘레의 적 눈벽·덫·째깍 눈덩이를 한 번에 치운다. 자리 잡은 상대를 상대할 때', cast: 'instant', who: 'all', windup: 20, cooldown: 450, auto: true, autoWhen: 'clutter',
          p: { radius: 3, wallDamage: 200 } }
      ]
    },
    {
      id: 'shield', no: 3, name: '방패지기', tier: 1, price: 100, hand: 1,
      body: { size: 'L', radius: 0.60, weight: 6, hp: 200, armor: 1, speed: 2.1, accel: 8, sight: 7, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 10, range: 0.5, cooldown: 30, windup: 6, backswing: 8,
        acquire: 5, prefer: 'near', onHit: { knock: 0.4, stun: 6 } },
      skillSlots: 1, equipped: ['snowWall'],
      runes: [
        { id: 'pushShield', name: '밀어붙이기', use: '때릴 때마다 멀리 밀고 더 세게 때린다. 뜸하게 때린다', good: '근접 무리를 밀어 뒷줄에 틈 주기', bad: '원거리, 무거운 몸', set: { 'attack.onHit.knock': 0.8, 'attack.onHit.stun': 12, 'attack.damage': ['x', 1.24], 'attack.cooldown': 36 } },
        { id: 'spikeShield', name: '가시 얼음 방패', use: '몸으로 때린 적이 고드름에 찔린다', good: '삽꾼·늑대·썰매 떼', bad: '원거리에는 아무 일도 없음', p: { damage: 1, ramDamage: 5, dtype: 'ice' } }
      ],
      packs: [{ name: '밀고 가는 벽', skills: ['snowWall'], runes: ['pushShield'] }, { name: '가시 울타리', skills: ['snowWall'], runes: ['spikeShield'] }],
      skills: [
        { id: 'snowWall', name: '눈벽 쌓기', cast: 'point', who: 'one', range: 4, windup: 15, cooldown: 540,
          p: { length: 3, thick: 0.6, hp: 120, life: 450 } },
        // dist 칸 밀고 나가며 닿은 적을 앞으로 밀어낸다. 무게가 maxWeight 를 넘는 적에게 닿으면 멈춘다
        { id: 'shieldPush', name: '방패 밀기', use: '방패로 앞의 적을 밀어낸다. 근접 떼가 줄에 붙었을 때', cast: 'instant', who: 'all', windup: 10, cooldown: 450, auto: true, autoWhen: 'pressed',
          p: { dist: 2, speed: 6, dtype: 'impact', damage: 6, knock: 1.5, stun: 8, maxWeight: 5, autoRange: 1, autoCount: 2 } },
        // 보는 쪽에서 와서 몸 둘레 cover 칸을 지나는 직사를 대신 맞고, 앞에서 맞는 피해는 cut(‰) 만큼 덜 받는다. 그동안 걷지도 때리지도 않는다
        { id: 'brace', name: '버티기', use: '잠깐 뒤 아군 대신 맞는다. 직사를 막을 때', cast: 'instant', who: 'all', windup: 6, cooldown: 480, auto: true, autoWhen: 'cover',
          p: { dur: 120, cover: 1.0, cut: 300, autoRadius: 6, autoCount: 2 } }
      ]
    },
    {
      id: 'cannon', no: 4, name: '눈대포', tier: 1, price: 100, hand: 2,
      body: { size: 'M', radius: 0.50, weight: 4, hp: 70, armor: 0, speed: 2.1, accel: 6, sight: 8, line: 2, slides: false },
      attack: { kind: 'lob', dtype: 'impact', damage: 28, range: 10.85, minRange: 3.5, cooldown: 95, windup: 30, backswing: 12,
        flight: 30, rIn: 0.5, rOut: 1.2, acquire: 10.85, prefer: 'cluster', reveal: 60, onHit: { knock: 1.0, stun: 10 } },
      skillSlots: 1, equipped: ['bigBall'],
      runes: [
        { id: 'directShot', name: '직격탄', use: '넓게 터지지 않는 대신 한가운데가 훨씬 아프다', good: '큰 몸, 영웅, 자리 잡은 투석기', bad: '뭉친 작은 무리', set: { 'attack.rOut': 0.5, 'attack.damage': ['x', 1.3] } }
      ],
      packs: [{ name: '큰 놈 맞히기', skills: ['bigBall'], runes: ['directShot'] }],
      skills: [
        { id: 'bigBall', name: '큰 눈뭉치', cast: 'point', who: 'one', range: 10.85, windup: 45, cooldown: 600,
          p: { dtype: 'impact', damage: 40, flight: 45, rIn: 1.0, rOut: 2.4, knock: 1.5, stun: 12, friendlyNum: 1, friendlyDen: 2 } },
        // 포신을 내려 바로 앞 부채꼴(양옆 40도)에 터뜨리고 저도 selfKnock 칸 밀린다
        { id: 'pointBlank', name: '코앞 뻥', use: '코앞의 적을 날려 보낸다. 뒷줄로 뛰어드는 상대를 상대할 때', cast: 'instant', who: 'all', windup: 10, cooldown: 540, auto: true, autoWhen: 'inside',
          p: { range: 3, side: 0.76, dtype: 'impact', damage: 12, knock: 2, stun: 10, selfKnock: 0.8, autoRange: 2.2 } },
        // 고른 자리를 가운데로, 쏘는 쪽으로 늘어선 원 shells 개. 가까운 것부터 every 스텝마다 떨어진다
        { id: 'tripleShot', name: '작은 포탄 세 발', use: '작은 포탄 셋을 한 줄로 쏜다. 달아나는 줄을 상대할 때', cast: 'point', who: 'one', range: 10.85, windup: 36, cooldown: 540,
          p: { dtype: 'impact', damage: 18, flight: 30, every: 8, shells: 3, gap: 2, rIn: 0.5, rOut: 1.0, knock: 0.6, stun: 8 } }
      ]
    },
    {
      id: 'sniper', no: 5, name: '고드름 저격수', tier: 1, price: 110, hand: 2,
      body: { size: 'S', radius: 0.38, weight: 2, hp: 40, armor: 0, speed: 2.7, accel: 12, sight: 10, line: 2, slides: false },
      attack: { kind: 'direct', dtype: 'ice', damage: 30, range: 8.68, cooldown: 98, windup: 10, backswing: 8,
        projSpeed: 0, acquire: 9.68, prefer: 'big', reveal: 60, aimLine: true, onHit: { stun: 6 } },
      skillSlots: 2, equipped: ['bigIcicle'],
      runes: [
        { id: 'steadyAim', name: '숨 고르기', use: '2초 동안 가만히 있으면 더 멀리 쏜다', good: '자리 지키는 싸움, 투석기 잡기', bad: '계속 옮겨야 하는 판, 눈폭풍', p: { still: 60, range: 0.8 } },
        { id: 'footFreeze', name: '발 묶는 고드름', use: '맞은 적이 느려진다. 피해는 준다', good: '달려드는 근접, 도망가는 영웅', bad: '한 방에 큰 몸 잡기', set: { 'attack.damage': ['x', 0.97], 'attack.onHit.slow': 45, 'attack.onHit.slowDur': 45 } }
      ],
      packs: [{ name: '영웅 사냥', skills: ['weakIcicle', 'bigIcicle'], runes: ['steadyAim'] }, { name: '한 줄 꿰기', skills: ['pierce', 'bigIcicle'], runes: ['footFreeze'] }],
      skills: [
        { id: 'bigIcicle', name: '큰 고드름', cast: 'target', who: 'one', range: 11.68, windup: 45, cooldown: 600, auto: true, autoWhen: 'prize',
          p: { dtype: 'ice', damage: 45, backswing: 15, stun: 12 } },
        // 기본은 큰 고드름이고 이것은 골라 다는 스킬이다(부대 칸의 skill: 'pierce'). 수치는 새로 정한 시작값
        { id: 'pierce', name: '꿰뚫는 고드름', cast: 'dir', who: 'one', windup: 30, cooldown: 600,
          p: { dtype: 'ice', damage: 30, range: 11.68, projSpeed: 24, width: 0.5, backswing: 15, stun: 8 } },
        // 영웅을 잡는 스킬(brief.md "영웅은 모두 사도 좋다"). heroPermille = 영웅이면 최대 체력의 이만큼을 더 준다, heroLock = 같은 영웅이 다시 더 받기까지
        { id: 'weakIcicle', name: '약점 고드름', cast: 'target', who: 'one', range: 9.68, windup: 50, cooldown: 600,
          p: { dtype: 'ice', damage: 60, heroPermille: 100, heroLock: 30, backswing: 15 } }
      ]
    },
    {
      id: 'healer', no: 6, name: '눈붙이', tier: 1, price: 65, hand: 1,
      body: { size: 'S', radius: 0.42, weight: 3, hp: 80, armor: 0, speed: 2.7, accel: 15, sight: 8, line: 2, slides: false },
      attack: { kind: 'heal', amount: 5, range: 4.34, cooldown: 30, windup: 3, backswing: 3,
        acquire: 6.34, prefer: 'hurtAlly', cleanse: true },
      alt: { kind: 'direct', dtype: 'snow', damage: 3, range: 4.34, cooldown: 30, windup: 4, backswing: 6,
        projSpeed: 15, acquire: 5, prefer: 'near', onHit: { pile: 1 } },
      skillSlots: 2, equipped: ['sprinkle', 'iceArmor'],
      runes: [],
      packs: [{ name: '털어 주는 손', skills: ['sprinkle', 'iceArmor'], runes: [null] }],
      skills: [
        // 함박눈: dur 스텝 동안 every 스텝마다 나누어, 모두 합쳐 최대 체력의 permille 만큼 고친다
        { id: 'sprinkle', name: '함박눈', cast: 'point', who: 'one', range: 6, windup: 15, cooldown: 900, auto: true,
          p: { radius: 5, dur: 120, every: 30, permille: 200, lock: 450, autoCount: 5, autoMissing: 30 } },
        // 고른 자리 둘레의 아군 가운데 요즘 많이 맞은 순으로 최대 max 명. dur 스텝 동안 최대 체력의 permille 만큼 피해를 대신 받는다(영웅은 heroPermille). lock 스텝 동안 다시 못 입는다
        { id: 'iceArmor', name: '얼음 갑옷', use: '아군 셋에게 피해를 막는 얼음을 입힌다. 한 방이 센 상대를 상대할 때', cast: 'point', who: 'one', range: 6, windup: 10, cooldown: 600, auto: true, autoWhen: 'beaten',
          p: { radius: 2.5, max: 3, permille: 250, heroPermille: 125, dur: 150, lock: 450, autoHurt: 200 } },
        // 커서에서 radius 칸 안의 가장 가까운 다친 아군을 amount 만큼 고치고 눈붙이는 cost 를 잃는다(1 밑으로는 안 내려간다). 치유 잠금과 상관없지만 찬바람이면 안 된다
        { id: 'shareSnow', name: '눈 나눠 주기', use: '제 눈을 떼어 크게 고친다. 비싼 큰 아군을 살릴 때', cast: 'point', who: 'one', range: 5, windup: 8, cooldown: 420, auto: true, autoWhen: 'precious',
          p: { radius: 1.5, amount: 60, cost: 30, autoBelow: 500 } },
        // 고른 자리에 life 스텝 동안 남는 눈더미. radius 안에서 restSteps 동안 때리지도 맞지도 않은 아군이 every 스텝마다 permille 씩 회복한다. 한 사람에 cap 개까지
        { id: 'snowHeap', name: '작은 눈더미', use: '쉬는 아군이 낫는 작은 눈더미를 놓는다. 치고 빠지는 부대에', cast: 'point', who: 'one', range: 5, windup: 20, cooldown: 900,
          p: { radius: 3, life: 360, restSteps: 60, every: 12, permille: 16, heroPermille: 8, cap: 6 } }
      ]
    },
    {
      id: 'sled', no: 7, name: '썰매꾼', tier: 1, price: 75, hand: 3,
      body: { size: 'M', radius: 0.55, weight: 5, hp: 225, armor: 0, speed: 6.0, accel: 3, sight: 7, line: 0, slides: true },
      attack: { kind: 'ram', dtype: 'impact', acquire: 9, prefer: 'cluster' },
      alt: { kind: 'melee', dtype: 'impact', damage: 9, range: 0.5, cooldown: 30, windup: 5, backswing: 7,
        acquire: 3.5, prefer: 'near', onHit: { knock: 0.3, stun: 6 } },
      skillSlots: 1, equipped: ['spur'],
      runes: [
        { id: 'steelSled', name: '쇠날 썰매', use: '무거워져 잘 뚫는다. 빨라지는 데 오래 걸린다', good: '방패 줄 뚫기, 큰 몸 밀기', bad: '짧은 거리, 구덩이', set: { 'body.weight': 6, 'body.accel': 2.2 } },
        { id: 'lightSled', name: '가벼운 썰매', use: '금방 빨라지고 금방 다시 달린다. 가벼워서 잘 막힌다', good: '뒷줄을 여러 번 찌르기', bad: '방패 줄', set: { 'body.weight': 4.5, 'body.accel': 4.5, 'tiredSteps': 90 } }
      ],
      packs: [{ name: '한 방에 뚫기', skills: ['spur'], runes: ['steelSled'] }, { name: '여러 번 찌르기', skills: ['spur'], runes: ['lightSled'] }],
      skills: [
        { id: 'spur', name: '박차기', cast: 'instant', who: 'all', windup: 30, cooldown: 450, auto: true, autoWhen: 'run',
          p: { accelMult: 3, dur: 90, autoMin: 4, autoMax: 12 } },
        // 바로 멈추며 앞 부채꼴(양옆 60도)에 눈을 끼얹는다. 지치지 않고 몸싸움으로 넘어가며, rest 스텝 동안 새로 돌격하지 않는다
        { id: 'hardBrake', name: '급정거', use: '돌격을 멈추고 앞의 적을 늦춘다. 뒷줄 한가운데에 멈춰 싸울 때', cast: 'instant', who: 'all', windup: 0, cooldown: 450,
          p: { range: 3, side: 0.5, knock: 0.8, stun: 6, slow: 40, slowDur: 60, pile: 2, rest: 60 } },
        // 눈삽날: dur 스텝 동안 덫과 느려짐과 멈칫(밀림 포함)이 안 걸리고, 밟은 상대 구덩이를 메운다. 무거운 몸과 눈벽에는 그대로 막힌다
        { id: 'snowBlade', name: '눈삽날', use: '잠깐 덫과 느려짐, 멈칫을 무시하고 구덩이를 메우며 달린다. 덫이나 눈보라 너머를 칠 때', cast: 'instant', who: 'all', windup: 0, cooldown: 450, auto: true, autoWhen: 'run',
          p: { dur: 90, autoMin: 1, autoMax: 12 } },
        { id: 'drift', name: '옆으로 미끄러지기', planned: true, use: '돌격 중에 한 번 방향을 꺾는다. 흩어진 적을 상대할 때' }
      ]
    },
    {
      id: 'scout', no: 8, name: '펭귄 스파이', tier: 1, price: 40, hand: 3,
      body: { size: 'S', radius: 0.35, weight: 1, hp: 55, armor: 0, speed: 8, accel: 12, sight: 11, line: 2, slides: true },
      attack: { kind: 'direct', dtype: 'snow', damage: 3, range: 2, cooldown: 30, windup: 3, backswing: 5,
        projSpeed: 15, acquire: 0, prefer: 'near', onHit: { reveal: 90 } },
      // 은신이 풀린 순간부터 windedSteps 동안 최고 속도가 windedSpeed 로 떨어진다(스파이를 잡을 기회)
      stealth: { windedSteps: 90, windedSpeed: 3.8, onDist: 13, maxSteps: 240, afterSteps: 30, afterSpeed: 3.8, cooldown: 450, detect: 6, footEvery: 1, footSteps: 90 },
      skillSlots: 2, equipped: ['tickBall', 'mittenGrab'],
      runes: [
        { id: 'cleanEscape', name: '빈손 탈출', use: '눈덩이를 묻은 뒤 더 오래 숨는다. 폭발은 약해진다', good: '살아 돌아와 또 묻기', bad: '한 번에 크게 터뜨리기', set: { 'stealth.afterSteps': 75, 'skill.tickBall.p.damage': ['x', 0.75] } }
      ],
      packs: [{ name: '폭탄 배달', skills: ['tickBall', 'mittenGrab'], runes: ['cleanEscape'] }],
      skills: [
        { id: 'tickBall', name: '째깍 눈덩이', cast: 'point', who: 'one', range: 1, windup: 30, cooldown: 600, auto: true, autoWhen: 'backline',
          // 저절로: 어택땅 중에만, autoRange 칸 안에 autoStill 스텝 넘게 서 있는 비싼 적(autoPrice 이상)이나 autoCount 넘게 뭉친 적에게
          p: { fuse: 105, dtype: 'impact', damage: 90, rIn: 1.5, rOut: 3.0, knock: 1.5, stun: 12, wallMult: 3,
            friendlyNum: 1, friendlyDen: 2, lock: 90, defuse: 20, cap: 2, autoRange: 12, autoStill: 60, autoPrice: 100, autoCount: 3 } },
        // 둘레 적의 스킬 재사용을 add 스텝(영웅은 heroAdd) 늦춘다. 당한 적은 lock 스텝 동안 다시 당하지 않는다
        { id: 'mittenGrab', name: '장갑 훔치기', use: '둘레 적의 스킬을 늦춘다. 스킬이 센 상대를 상대할 때', cast: 'instant', who: 'one', windup: 20, cooldown: 750,
          p: { radius: 2.5, add: 180, heroAdd: 90, lock: 360 } },
        { id: 'pileRaid', name: '눈더미 털기', planned: true, use: '적 캠프 눈더미의 눈을 덜어 낸다. 물러나 고치는 상대를 상대할 때' },
        // 한 사람이 함께 cap 개까지(넘으면 가장 오래된 것이 걷힌다). 반지름 radius 의 구름을 dur 스텝 동안 깐다. 구름 안이나 구름 너머로는 직사가 reach 칸까지만 닿는다(양쪽 모두)
        { id: 'smoke', name: '눈가루 연막', use: '구름에 걸린 직사는 코앞까지만 닿는다. 사거리가 긴 상대를 상대할 때', cast: 'point', who: 'one', range: 5, windup: 15, cooldown: 900,
          p: { radius: 3, dur: 180, reach: 3, cap: 1 } },
        // 가짜 병사 count 명을 gap 칸 사이로 세운다. 한 사람이 함께 cap 무리까지(넘으면 가장 오래된 무리가 사라진다). 상대에게는 진짜로 보이고, 맞거나 적의 몸이 닿으면 눈사람으로 드러나 사라진다
        { id: 'decoy', name: '미끼 눈사람', use: '진짜 같은 가짜 병사를 세워 적의 첫 공격을 헛되게 한다. 먼저 맞붙거나 정찰을 속일 때', cast: 'point', who: 'one', range: 4, windup: 15, cooldown: 900,
          p: { count: 4, gap: 1.1, dur: 300, cap: 1 } }
      ]
    },
    {
      id: 'bomber', no: 9, name: '폭죽 눈덩이', tier: 1, price: 25, hand: 2,
      body: { size: 'S', radius: 0.38, weight: 2, hp: 60, armor: 0, speed: 4.8, accel: 9, sight: 6, line: 0, slides: true },
      attack: { kind: 'explode', dtype: 'snow', damage: 90, range: 0.3, cooldown: 0, windup: 12, backswing: 0,
        rIn: 0.5, rOut: 1.2, acquire: 7, prefer: 'cluster', wallMult: 3, onHit: { knock: 1.2, stun: 12 } },
      skillSlots: 1, equipped: ['lightFuse'],
      runes: [
        { id: 'stickFire', name: '꽂히는 폭죽', use: '한 적에게만 꽂혀 크게 터진다', good: '큰 몸, 영웅, 방패지기', bad: '작은 무리', set: { 'attack.single': true, 'attack.damage': 170, 'attack.dtype': 'impact', 'attack.rIn': 1.2, 'attack.onHit.knock': 0 } }
      ],
      packs: [{ name: '큰 놈 터뜨리기', skills: ['lightFuse'], runes: ['stickFire'] }],
      skills: [
        { id: 'lightFuse', name: '지금 터져', cast: 'instant', who: 'all', windup: 0, cooldown: 0, p: {} },
        // 누르면 번쩍으로 터진다. 몸으로 닿아 터지는 것은 평소 폭발 그대로다
        { id: 'flash', name: '번쩍 폭죽', use: '피해는 작고 넓게 멈칫시킨다. 뒤따르는 아군이 있을 때', cast: 'instant', who: 'all', windup: 0, cooldown: 0,
          p: { dtype: 'snow', damage: 15, rIn: 1.5, rOut: 3.5, stun: 24, edgeStun: 12 } },
        // 제자리에서 눈 속에 숨는다. 적이 trigger 칸 안에 오면 popSteps 뒤에 튀어나와 심지에 불이 붙는다. 다른 명령을 받으면 나온다
        { id: 'digIn', name: '숨어 기다리기', use: '눈 속에 숨어 있다가 적이 다가오면 튀어나와 터진다. 길목을 지킬 때', cast: 'instant', who: 'all', windup: 45, cooldown: 180,
          p: { trigger: 1.5, seeDist: 2.5, popSteps: 12 } }
      ]
    },
    {
      id: 'blower', no: 10, name: '눈보라꾼', tier: 1, price: 85, hand: 1,
      body: { size: 'M', radius: 0.50, weight: 5, hp: 120, armor: 0, speed: 2.7, accel: 9, sight: 7, line: 0, slides: false },
      attack: { kind: 'spray', dtype: 'snow', damage: 3, range: 4.2, cooldown: 15, windup: 6, backswing: 0,
        width: 2.4, selfSlow: 50, acquire: 5.7, prefer: 'near', onHit: { slow: 30, slowDur: 20, chill: 15 } }, // chill: 바람을 맞는 동안만 치유가 끊긴다(15스텝마다 뿜는다). 10 아래로 줄이면 눈붙이를 잡는 힘이 사라진다
      skillSlots: 2, equipped: ['blizzard', 'tailwind'],
      runes: [
        { id: 'walkBlizzard', name: '눈보라 걷기', use: '뿜으면서도 느려지지 않는다. 바람은 가늘어진다', good: '쫓아가며 뿌리기', bad: '넓게 선 적', set: { 'attack.selfSlow': 0, 'attack.width': 1.7 } }
      ],
      packs: [{ name: '밀어 주는 바람', skills: ['blizzard', 'tailwind'], runes: ['walkBlizzard'] }],
      skills: [
        { id: 'blizzard', name: '눈보라', cast: 'instant', who: 'all', windup: 15, cooldown: 900, auto: true, autoWhen: 'crowd',
          p: { dur: 120, range: 10, width: 8, autoCount: 3, autoRange: 7.5, dtype: 'snow', damage: 4, slow: 50, chill: 60 } },
        // 고른 쪽으로 부는 네모(길이 range, 폭 width) 안의 아군이 빨라지고 느려짐이 풀리며 그동안 다시 느려지지 않는다
        { id: 'tailwind', name: '등바람', use: '앞으로 부는 바람을 받은 아군이 빨라진다. 함께 달려들 때', cast: 'dir', who: 'one', windup: 15, cooldown: 750,
          p: { range: 12, width: 9, dur: 120, speedPermille: 1350 } },
        // 앞쪽 부채꼴(양옆 60도)의 적을 밀어낸다. 저절로는 붙어서 때리는 적이 autoRange 안에 autoCount 이상일 때
        { id: 'headwind', name: '맞바람', use: '다가온 근접 적을 밀어낸다. 뒷줄을 지킬 때', cast: 'instant', who: 'all', windup: 8, cooldown: 450, auto: true, autoWhen: 'pressed',
          p: { range: 5, knock: 2, stun: 9, autoRange: 2.5, autoCount: 3 } }
      ]
    },
    // ── 2차 ──
    {
      id: 'trapper', no: 11, name: '덫꾼', tier: 2, price: 50, hand: 2,
      body: { size: 'S', radius: 0.40, weight: 2, hp: 90, armor: 0, speed: 3.0, accel: 20, sight: 8, line: 1, slides: false },
      attack: { kind: 'direct', dtype: 'snow', damage: 5.5, range: 4.34, cooldown: 30, windup: 4, backswing: 6,
        projSpeed: 15, acquire: 5.34, prefer: 'near', onHit: { reveal: 30, pile: 1 } },
      skillSlots: 1, equipped: ['pit'],
      runes: [
        { id: 'denseTrap', name: '촘촘한 덫', use: '덫을 더 많이, 더 촘촘히 깐다. 묶는 시간은 짧다', good: '떼로 달려드는 작은 근접', bad: '큰 몸 한둘, 삽꾼', set: { 'skill.pit.p.cap': 9, 'skill.pit.p.gap': 1.2, 'skill.pit.p.stun': 15 } },
        { id: 'bigTrap', name: '큰 발 덫', use: '큰 몸만 걸리는 덫. 오래 묶이고 드러난다', good: '영웅, 대장, 방패지기', bad: '작은 몸 떼에는 아무 일도 없음', set: { 'skill.pit.p.cap': 3, 'skill.pit.p.only': 'L', 'skill.pit.p.stun': 60, 'skill.pit.p.reveal': 90, 'skill.pit.p.sly': true } }
      ],
      packs: [{ name: '덫밭', skills: ['pit'], runes: ['denseTrap'] }, { name: '큰 발 덫', skills: ['pit'], runes: ['bigTrap'] }],
      skills: [
        { id: 'pit', name: '눈구덩이', cast: 'instant', who: 'all', windup: 0, cooldown: 150, auto: true,
          p: { radius: 0.8, stun: 30, seeDist: 2.5, hiddenLife: 1800, openLife: 900, slowPermille: 400,
            slideStun: 15, fillShovel: 30, fillOther: 150, gap: 2 } },
        // 걸으며 깐다. 밟은 적이 reveal 스텝 동안 모두에게 보인다. 한 번 울리면 없어진다
        { id: 'bellTrap', name: '종 덫', use: '묶는 대신 밟은 적을 오래 드러낸다. 스파이와 돌아오는 적을 상대할 때', cast: 'instant', who: 'all', windup: 0, cooldown: 150, auto: true,
          p: { radius: 0.8, seeDist: 2.5, hiddenLife: 1800, gap: 2, stun: 0, reveal: 240, ring: 12, once: 'bell' } },
        // 걸으며 깐다. 밟은 적을 온 쪽으로 knock 칸 튕겨 낸다. 한 번 튕기면 없어진다
        { id: 'springPad', name: '튕김 판', use: '밟은 적을 온 쪽으로 튕겨 낸다. 돌격해 오는 상대를 상대할 때', cast: 'instant', who: 'all', windup: 0, cooldown: 150, auto: true,
          p: { radius: 0.8, seeDist: 2.5, hiddenLife: 1800, gap: 2, stun: 6, knock: 3, once: 'spring' } },
        // 고른 자리에 눈구덩이 셋을 가로로 한 줄 던진다. arm 스텝 동안은 모두에게 보이고 아직 걸리지 않는다
        { id: 'throwTrap', name: '덫 던지기', use: '고른 자리에 눈구덩이 셋을 한 줄로 깐다. 싸우는 중에 길을 막을 때', cast: 'point', who: 'one', range: 6, windup: 15, cooldown: 600,
          p: { radius: 0.8, stun: 30, seeDist: 2.5, hiddenLife: 1800, openLife: 900, slowPermille: 400, slideStun: 15, fillShovel: 30, fillOther: 150, gap: 2, count: 3, arm: 30 } }
      ]
    },
    {
      id: 'captain', no: 12, name: '눈굴리기 대장', tier: 2, price: 260, hand: 2,
      body: { size: 'L', radius: 0.80, weight: 10, hp: 340, armor: 2, speed: 2.4, accel: 6, sight: 7, line: 0, slides: false },
      attack: { kind: 'sweep', dtype: 'impact', damage: 20, range: 0.6, cooldown: 40, windup: 12, backswing: 12,
        radius: 1.2, acquire: 5, prefer: 'near', onHit: { knock: 0.8, stun: 8 } },
      skillSlots: 1, equipped: ['roll'],
      runes: [],
      packs: [{ name: '뒷줄 돌파', skills: ['roll'], runes: [null] }],
      skills: [
        { id: 'roll', name: '눈덩이 굴리기', cast: 'dir', who: 'one', windup: 30, cooldown: 450,
          p: { dist: 12, speed: 6, widthFrom: 0.8, widthTo: 1.6, dtype: 'impact', damage: 30, knock: 1.5, stun: 12, slow: 40, slowDur: 60 } },
        { id: 'stomp', name: '발 구르기', use: '둘레의 적을 멈칫시킨다. 둘러싸였을 때', cast: 'instant', who: 'all', windup: 15, cooldown: 540, auto: true, autoWhen: 'crowd',
          p: { radius: 2.8, dtype: 'impact', damage: 12, knock: 0.6, stun: 20, backswing: 10, autoRange: 2.5, autoCount: 3 } },
        // 굴러서 dist 칸 달려든다. 길 위의 가벼운 몸은 옆으로 밀치고, 무게가 maxWeight 를 넘는 몸에 닿으면 멈춘다
        { id: 'tumble', name: '데굴데굴', use: '굴러서 달려들며 적을 밀친다. 느린 대장이 사수에게 붙을 때', cast: 'instant', who: 'all', windup: 12, cooldown: 420, auto: true, autoWhen: 'near',
          p: { dist: 6, autoMin: 3, autoMax: 6, speed: 8, dtype: 'impact', damage: 20, knock: 1, stun: 8, maxWeight: 3 } }
      ]
    },
    {
      id: 'fisher', no: 13, name: '얼음낚시꾼', tier: 2, price: 70, hand: 2,
      body: { size: 'M', radius: 0.45, weight: 4, hp: 110, armor: 0, speed: 2.7, accel: 15, sight: 8, line: 1, slides: false },
      attack: { kind: 'hook', dtype: 'impact', damage: 10, range: 4.883, cooldown: 90, windup: 12, backswing: 10,
        projSpeed: 12, width: 0.5, pull: 1.5, pullSteps: 10, pullMaxWeight: 4, acquire: 6.383, prefer: 'near', onHit: { stun: 8 } },
      skillSlots: 1, equipped: ['longLine'],
      runes: [
        { id: 'thickLine', name: '굵은 줄', use: '무거운 적도 끌어오고 더 아프다. 조금 뜸하게 던진다', good: '투석기와 방패지기 뽑아내기', bad: '작은 몸 떼', set: { 'attack.pullMaxWeight': 10, 'attack.cooldown': 100, 'attack.damage': ['x', 1.2], 'attack.onHit.stun': 14, 'skill.longLine.p.pullMaxWeight': 10 } }
      ],
      packs: [{ name: '큰 고기 낚기', skills: ['longLine'], runes: ['thickLine'] }],
      skills: [
        { id: 'longLine', name: '긴 낚싯줄', cast: 'dir', who: 'one', windup: 30, cooldown: 450,
          p: { range: 8, projSpeed: 12, width: 0.5, dtype: 'impact', damage: 7, stun: 15, pullSteps: 15, pullMaxWeight: 4, backswing: 10 } },
        // 줄을 던져 처음 닿은 아군을 끌어온다. 무게가 pullMaxWeight 를 넘는 아군은 못 끈다
        { id: 'rescue', name: '건져 오기', use: '줄에 처음 닿은 아군을 끌어와 구한다. 비싼 아군을 지킬 때', cast: 'dir', who: 'one', windup: 15, cooldown: 600,
          p: { range: 8, projSpeed: 14, width: 0.6, pullSteps: 15, pullMaxWeight: 6 } },
        // 낚싯줄 울타리: 고른 쪽 ahead 칸 앞에 가로로 length 칸. arm 스텝 뒤부터 넘는 적이 걸려 넘어지고 trips 명이 걸리면 끊어진다
        { id: 'lineFence', name: '낚싯줄 울타리', use: '앞에 줄을 가로로 쳐서 넘어오는 적을 넘어뜨린다. 돌격을 끊을 때', cast: 'dir', who: 'one', windup: 15, cooldown: 540,
          p: { ahead: 3, length: 6, arm: 15, dur: 150, trips: 5, stun: 24 } }
      ]
    },
    // ── 3차 ──
    {
      id: 'drummer', no: 14, name: '북치기', tier: 3, price: 100, hand: 1,
      body: { size: 'M', radius: 0.50, weight: 6, hp: 150, armor: 0, speed: 3.0, accel: 12, sight: 8, line: 1, slides: false },
      attack: { kind: 'burst', dtype: 'impact', damage: 5, range: 0, cooldown: 45, windup: 8, backswing: 6,
        radius: 1.6, acquire: 3, prefer: 'near', onHit: { knock: 0.4, stun: 6 } },
      skillSlots: 2, equipped: ['chargeDrum'],
      runes: [
        { id: 'bigDrum', name: '큰 북', use: '가락이 더 멀리 닿는다. 대신 1초 짧다', good: '넓게 선 큰 부대', bad: '모여 싸우는 작은 부대', set: { 'skill.chargeDrum.p.radius': 14, 'skill.chargeDrum.p.dur': 120, 'skill.holdDrum.p.radius': 14, 'skill.holdDrum.p.dur': 90 } }
      ],
      packs: [{ name: '돌격대 북', skills: ['chargeDrum', 'dreadDrum'], runes: ['bigDrum'] }, { name: '기 꺾기', skills: ['dreadDrum', 'chargeDrum'], runes: [null] }],
      skills: [
        // 돌격 가락: 치는 동안 제자리. 둘레 아군이 dur 스텝 동안 빨라진다(cooldownPermille = 공격 재사용, speedPermille = 속도).
        // lock: 가락이 끝난 뒤 다시 못 받는 스텝, fade: 북치기가 끊긴 뒤 남는 스텝, autoCount 명이 적 autoNear 칸 안이면 저절로 친다
        { id: 'chargeDrum', name: '돌격 가락', cast: 'instant', who: 'one', windup: 24, cooldown: 600, auto: true, autoWhen: 'rally',
          p: { dur: 150, radius: 10, cooldownPermille: 500, speedPermille: 1400, lock: 300, fade: 15, autoCount: 8, autoNear: 8 } },
        // 기 꺾는 북: 둘레의 보이는 적 모두에게 약화 한 겹. takePermille = 받는 피해, givePermille = 주는 피해, speedPermille = 속도(모두 한 겹의 값).
        // 겹마다 dur 스텝을 따로 세고 max 겹까지. 영웅은 heroMult 배로 듣는다. floor: 겹쳐도 주는 피해와 속도가 이 밑으로는 안 내려간다
        { id: 'dreadDrum', name: '기 꺾는 북', cast: 'instant', who: 'one', windup: 24, cooldown: 900, auto: true, autoWhen: 'gloom',
          p: { dur: 180, radius: 10, takePermille: 1100, givePermille: 900, speedPermille: 900, heroMult: 2, max: 3, floor: 300, autoCount: 8, backswing: 10 } },
        // 버팀 가락: 받는 순간 멈칫과 느려짐이 풀리고, dur 스텝 동안 받는 피해가 cut(‰) 만큼 준다. 돌격 가락과 잠금(lock)을 함께 써서 한 병사는 한 번에 한 가락만 받는다
        // 저절로는 1초 안에 맞은 둘레 아군이 autoCount 명이거나 멈칫한 아군이 autoStun 명일 때
        { id: 'holdDrum', name: '버팀 가락', use: '둘레 아군이 훨씬 덜 아프고 조금 빨라지며 멈칫에서 풀린다. 버티거나 물러날 때', cast: 'instant', who: 'one', windup: 15, cooldown: 600, auto: true, autoWhen: 'brunt',
          p: { dur: 180, radius: 10, cut: 750, speedPermille: 1250, lock: 300, fade: 15, autoCount: 5, autoStun: 3 } },
        // 엇박 북: 둘레 적의 준비 중인 스킬과 울리는 가락을 끊고 dur 스텝 동안 스킬을 못 쓰게 한다. 끝난 뒤 ward 스텝은 다시 안 걸린다
        { id: 'offbeat', name: '엇박 북', use: '둘레 적의 준비 중인 스킬을 끊고 잠깐 스킬을 막는다. 스킬에 기대는 상대를 상대할 때', cast: 'instant', who: 'one', windup: 24, cooldown: 900,
          p: { radius: 10, dur: 60, ward: 120, backswing: 10 } }
      ]
    },
    {
      id: 'dogRider', no: 15, name: '썰매개 기수', tier: 3, price: 80, hand: 3,
      body: { size: 'M', radius: 0.50, weight: 2, hp: 88, armor: 0, speed: 4.2, accel: 6, sight: 8, line: 1, slides: true },
      attack: { kind: 'direct', dtype: 'snow', damage: 9, range: 5.425, cooldown: 30, windup: 2, backswing: 2,
        projSpeed: 15, moving: true, afterShotSpeed: 3.6, afterShotSteps: 20, acquire: 6.925, prefer: 'near', onHit: { pile: 1 },
        // 어택땅으로 싸우는 동안 대상 둘레를 저절로 돈다. inside: 사거리 끝에서 안쪽으로 이만큼에서, away: 다른 적이 이만큼 가까우면 벌린다, front: 대상에게 이만큼 가까이 맞붙은 아군 앞줄이 있어야 돈다, step: 한 번에 보는 앞길(칸)
        circle: { inside: 0.5, away: 2.5, step: 1.5, front: 2 } },
      skillSlots: 1, equipped: ['lap'],
      runes: [
        { id: 'strafe', name: '돌며 쏘기', use: '쏘고도 느려지지 않는다', good: '느린 근접을 끌고 다니기', bad: '사거리 긴 적, 구덩이', set: { 'attack.afterShotSteps': 0 } },
        { id: 'tailShot', name: '꼬리 물기 사격', use: '달아나는 적이 더 아프게 맞는다', good: '물러나는 적, 치고 빠지는 적', bad: '버티고 선 적', p: { permille: 400, speed: 0.6 } }
      ],
      packs: [{ name: '돌며 쏘기', skills: ['lap'], runes: ['strafe'] }, { name: '쫓아가 쏘기', skills: ['lap'], runes: ['tailShot'] }],
      skills: [
        { id: 'lap', name: '한 바퀴', cast: 'instant', who: 'all', windup: 0, cooldown: 450,
          p: { accelMult: 3, dur: 90 } },
        // dur 스텝 동안 뒤 back 칸 자리의 둘레 radius 에 눈을 뿌린다
        { id: 'snowTail', name: '꼬리 눈보라', use: '달리는 뒤로 눈을 뿌려 쫓아오는 적을 늦춘다. 느린 근접을 끌고 다닐 때', cast: 'instant', who: 'all', windup: 0, cooldown: 450, auto: true, autoWhen: 'chased',
          p: { dur: 90, every: 9, back: 1.2, radius: 1.2, slow: 35, slowDur: 30, pile: 1, autoNear: 3 } },
        // 뛰어넘기: 가던 쪽으로 dist 칸. 눈벽과 몸은 넘고 바위에는 막힌다
        { id: 'jump', name: '뛰어넘기', use: '눈벽과 눈사람을 한 번 뛰어넘는다. 길이 막혔을 때', cast: 'instant', who: 'all', windup: 0, cooldown: 360, auto: true, autoWhen: 'blocked',
          p: { dist: 4, speed: 8, autoSlow: 500, autoSee: 1.5 } }
      ]
    },
    {
      id: 'wolfRider', no: 16, name: '늑대 기수', tier: 3, price: 85, hand: 2,
      body: { size: 'M', radius: 0.55, weight: 4, hp: 125, armor: 0, speed: 5.4, accel: 10, sight: 8, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 12.5, range: 0.5, cooldown: 24, windup: 4, backswing: 6,
        acquire: 7, prefer: 'back', onHit: { slow: 40, slowDur: 30 } },
      skillSlots: 1, equipped: ['pounce'],
      runes: [
        { id: 'backHunter', name: '뒷줄 사냥꾼', use: '뒷줄 병종은 더 아프게, 앞줄 병종은 덜 아프게 문다', good: '저격수, 눈대포, 눈붙이, 투석기', bad: '방패 줄에 막힐 때', p: { back: 1000, front: -50 } },
        { id: 'neckBite', name: '목덜미 물기', use: '같은 적을 이어서 물수록 더 아프다', good: '영웅, 대장, 방패지기', bad: '금방 쓰러지는 작은 무리', p: { step: 0.3, max: 0.6 } }
      ],
      packs: [{ name: '뒷줄 털기', skills: ['pounce'], runes: ['backHunter'] }, { name: '영웅 물기', skills: ['pounce'], runes: ['neckBite'] }],
      skills: [
        { id: 'pounce', name: '덮치기', cast: 'instant', who: 'all', windup: 6, cooldown: 360, auto: true, autoWhen: 'near',
          p: { dist: 3.5, autoMin: 0.8, autoMax: 3.2, speed: 10, dtype: 'impact', damage: 9, stun: 8 } },
        // 체력이 hpBelow(‰) 아래면 가장 가까운 적의 반대쪽으로 뛰고 hasteDur 스텝 동안 빨라진다
        { id: 'bail', name: '꼬리 내리고 빠지기', use: '많이 다친 늑대가 뒤로 빠진다. 고쳐서 다시 싸울 때', cast: 'instant', who: 'all', windup: 0, cooldown: 600, auto: true, autoWhen: 'hurt',
          p: { dist: 4, speed: 10, hpBelow: 400, haste: 1300, hasteDur: 60, autoNear: 3 } },
        // 물고 끌기: 곁의 적 하나를 물고 뒤로 물러난다. 무거운 몸은 조금만 끌린다. 멈칫 면역이면 안 끌린다
        { id: 'drag', name: '물고 끌기', use: '곁의 적 하나를 물고 뒤로 끌고 나온다. 뒷줄을 우리 쪽으로 빼낼 때', cast: 'instant', who: 'one', windup: 15, cooldown: 360,
          p: { range: 0.8, dist: 2.5, heavyDist: 1.2, heavyWeight: 4, steps: 18, dtype: 'impact', damage: 8, backswing: 0 } },
        { id: 'howl', name: '울부짖기', planned: true, use: '둘레의 적이 잠깐 이쪽만 보게 한다(자동 대상이 늑대로 쏠린다). 뒷줄을 지킬 때' }
      ]
    },
    // 아래 둘의 수치는 사거리·시야·자리 잡기·비행 시간(brief.md)과 동작 시간(view/models.js)만 정해져 있었고 나머지는 새로 정한 시작값이다
    {
      id: 'catapult', no: 17, name: '눈덩이 투석기', tier: 3, price: 130, hand: 2,
      body: { size: 'L', radius: 0.70, weight: 8, hp: 150, armor: 0, speed: 2.1, accel: 4, sight: 8, line: 2, slides: false },
      attack: { kind: 'lob', dtype: 'impact', damage: 28, range: 30, minRange: 10, cooldown: 115, windup: 20, backswing: 55,
        flight: 45, flightFar: 105, rIn: 1.0, rOut: 2.2, acquire: 30, prefer: 'cluster', reveal: 60, onHit: { knock: 1.5, stun: 14 } },
      // 자리를 잡아야 쏘고, 잡은 동안은 못 움직인다. linger: 쏠 상대가 없어져도 이만큼은 자리를 지킨다(시야가 깜빡일 때 접었다 펴지 않게)
      siege: { deploySteps: 60, packSteps: 36, linger: 90 },
      skillSlots: 1, equipped: ['bigBoulder'],
      runes: [
        { id: 'quickSet', name: '빨리 펴기', use: '금방 자리 잡고 금방 떠난다. 사거리는 준다', good: '쫓기는 판, 눈폭풍', bad: '먼 거리 싸움', set: { 'siege.deploySteps': 40, 'siege.packSteps': 24, 'attack.range': 19, 'attack.acquire': 19, 'attack.flightFar': 72, 'skill.bigBoulder.range': 19, 'skill.bigBoulder.p.flightFar': 72 } }
      ],
      packs: [{ name: '옮겨 다니는 포', skills: ['bigBoulder'], runes: ['quickSet'] }],
      skills: [
        { id: 'bigBoulder', name: '큰 눈바위', cast: 'point', who: 'one', range: 30, windup: 38, cooldown: 900,
          p: { minRange: 10, dtype: 'impact', damage: 40, flight: 45, flightFar: 105, rIn: 1.5, rOut: 3.2, knock: 2, stun: 18, friendlyNum: 1, friendlyDen: 2, backswing: 58 } },
        // 떨어져서 fuse 스텝 뒤에 터진다. 째깍 눈덩이처럼 길잡이와 스파이가 defuse 스텝 동안 곁에 서면 치울 수 있다
        { id: 'tickBoulder', name: '째깍 바위', use: '떨어진 뒤 3초를 기다렸다 크게 터진다. 자리 잡은 상대를 쫓아낼 때', cast: 'point', who: 'one', range: 30, windup: 38, cooldown: 1050,
          p: { minRange: 10, dtype: 'impact', damage: 50, flight: 45, flightFar: 105, fuse: 90, rIn: 2, rOut: 4.5, knock: 3, stun: 15, wallMult: 1, friendlyNum: 1, friendlyDen: 2, lock: 90, defuse: 30, backswing: 58 } },
        // 흩뿌리기: 고른 자리 둘레 inner 와 outer 칸에 작은 눈덩이 여덟. every 스텝마다 하나씩 떨어진다
        { id: 'scatter', name: '흩뿌리기', use: '작은 눈덩이 여덟을 넓게 흩뿌린다. 흩어져 다가오는 작은 몸 떼를 상대할 때', cast: 'point', who: 'one', range: 30, windup: 38, cooldown: 900,
          p: { minRange: 10, dtype: 'impact', damage: 22, flight: 45, flightFar: 105, every: 3, inner: 1.3, outer: 3.6, rIn: 0.8, rOut: 1.7, knock: 0.6, stun: 8, friendlyNum: 1, friendlyDen: 2, backswing: 58 } }
      ]
    },
    // 값 비싼 단 하나의 영웅. 수치는 brief.md "눈토끼 영웅 다시 정함"의 시작값이고, 무게·가속·시야·선딜·둘레의 작은 멈칫은 새로 정했다
    {
      id: 'rabbitHero', no: 18, name: '눈토끼 영웅', tier: 3, price: 1300, hand: 3, hero: true,
      body: { size: 'L', radius: 0.70, weight: 4, hp: 700, armor: 2, speed: 3.6, accel: 24, sight: 9, line: 1, slides: false },
      attack: { kind: 'direct', dtype: 'snow', damage: 36, range: 6.51, cooldown: 24, windup: 6, backswing: 6,
        projSpeed: 15, acquire: 7.51, prefer: 'near', onHit: { pile: 1 }, splash: { radius: 1, num: 1, den: 2 } },
      detect: 5,   // 쫑긋 귀: 이 거리 안의 숨은 스파이와 눈구덩이를 찾아낸다
      skillSlots: 3, equipped: ['hopSlam'],
      runes: [
        { id: 'captainRabbit', name: '대장 토끼', use: '곁의 아군이 덜 아프게 맞는다', good: '부대 한가운데에서 함께 싸우기', bad: '영웅이 먼저 잡힐 때', p: { radius: 4, cut: 150 } },
        { id: 'loner', name: '외톨이 사냥꾼', use: '곁에 아군이 없으면 빨라지고 스킬이 자주 돈다', good: '옆으로 돌아 뒷줄 치기', bad: '혼자라서 낚시·덫·늑대에 잡힘', p: { radius: 5, speedPermille: 1130, cooldownPermille: 800 } },
        { id: 'thickFur', name: '두꺼운 털', use: '영웅을 잡는 스킬이 절반만 듣는다. 조금 느리다', good: '약점 고드름, 기 꺾는 북', bad: '영웅 사냥을 안 하는 상대', set: { 'body.speed': ['x', 0.96] }, p: { half: 500 } }
      ],
      packs: [{ name: '앞장서는 대장', skills: ['hopSlam', 'ballKick', 'hindKick'], runes: ['captainRabbit'] }, { name: '혼자 다니는 사냥꾼', skills: ['ballKick', 'hopSlam', 'hindKick'], runes: ['loner'] }],
      skills: [
        { id: 'hopSlam', name: '깡충 내려찍기', cast: 'point', who: 'one', range: 14, clamp: true, windup: 6, cooldown: 600,
          p: { flight: 16, rIn: 2, rOut: 4.5, dtype: 'impact', damage: 60, stun: 30, edgeKnock: 2, edgeStun: 6, backswing: 12 } },
        // 처음 맞은 적 하나에게만 듣는다. 튕기는 것은 나중(builds.md 6.4절)
        { id: 'ballKick', name: '눈덩이 차기', cast: 'dir', who: 'one', windup: 9, cooldown: 240,
          p: { dtype: 'impact', damage: 50, range: 12, projSpeed: 18, width: 0.8, knock: 1.5, stun: 6, backswing: 8 } },
        // aimed: 대상과 함께 날려 보낼 자리(x, y)도 받는다
        { id: 'hindKick', name: '뒷발차기', cast: 'target', aimed: true, who: 'one', range: 1.5, windup: 6, cooldown: 360,
          p: { dtype: 'impact', damage: 20, dist: 6, heavyDist: 3, heavyWeight: 6, steps: 15, stun: 12, backswing: 8 } },
        // 제자리에서 돌며 every 스텝마다 둘레를 친다. 도는 동안 직사 피해는 directCut(‰) 만큼 덜 받는다. 이동 명령이나 멈칫에 그친다
        { id: 'earSpin', name: '빙글빙글 귀', use: '둘레의 적을 잇따라 친다. 둘러싸였을 때', cast: 'instant', who: 'one', windup: 6, cooldown: 540,
          p: { dur: 90, every: 15, radius: 2.5, dtype: 'impact', damage: 15, knock: 0.5, directCut: 500 } },
        // 눈 뭉쳐 붙이기: 웅크린 dur 스텝 동안 every 스텝마다 최대 체력의 permille(‰)씩 낫는다. 피해를 받으면 바로 끊긴다
        { id: 'patchUp', name: '눈 뭉쳐 붙이기', use: '3초 웅크려 제 체력을 채운다. 한 대만 맞아도 끊긴다. 잠깐 빠져 숨을 돌릴 때', cast: 'instant', who: 'one', windup: 6, cooldown: 900,
          p: { dur: 90, every: 15, permille: 34 } }
      ]
    }

  ];

  // 이름표(화면과 문서가 함께 쓴다)
  var LABEL = {
    size: { S: '소', M: '중', L: '대' },
    dtype: { snow: '눈덩이', ice: '고드름', impact: '충격' },
    kind: {
      direct: '직사', melee: '근접', lob: '곡사', ram: '들이받기', heal: '치유', explode: '자폭',
      spray: '분사', sweep: '휩쓸기', hook: '갈고리', burst: '둘레 한 방'
    },
    cast: { instant: '즉시', point: '지점', dir: '방향', target: '대상' },
    who: { one: '한 명씩', all: '고른 전원' },
    hand: { 1: '낮음', 2: '중간', 3: '높음' },
    line: { 0: '앞줄', 1: '가운데', 2: '뒷줄' }
  };

  var byId = {};
  for (var i = 0; i < UNITS.length; i++) byId[UNITS[i].id] = UNITS[i];

  // 병종이 지금 들고 있는 스킬(장착 첫 칸)
  function skillOf(u) {
    for (var k = 0; k < u.skills.length; k++) if (u.skills[k].id === u.equipped[0]) return u.skills[k];
    return null;
  }

  var api = { RULES: RULES, UNITS: UNITS, LABEL: LABEL, byId: byId, skillOf: skillOf };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SnowUnits = api;
})(typeof window !== 'undefined' ? window : null);
