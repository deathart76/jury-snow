// Jury Snow! 불꽃 진영의 첫 여섯 병종 자료(docs/rts/roster-fire.md). 수치는 2026-12-26 의 맞춤 값이다(측정 경과는 docs/rts/tribes.md 6.5절).
// - 브라우저: <script src="core/units-tribes.js"> 다음에 이 파일 → SnowUnits.addUnits('fire', ...) 로 더한다. node: require('./units-fire.js')
// - 스킬 코드와 장판 종류(bonfire, firebed, trail)는 core/skills-fire.js 에 있다(core/tribes.js 다음에 읽는다)
// - 자료로 움직이는 장치는 core/tribes.js 머리말을 본다: onHit.ember, attack.leave, trail, onFall, onKill, gauge, attack.healFlame
// - 스크립트 순서: units.js, units-tribes.js, units-fire.js, battle.js, tribes.js, skills-fire.js, ...
(function (root) {
  'use strict';

  var U = (typeof module !== 'undefined' && module.exports) ? require('./units-tribes.js') : root.SnowUnits;

  var FIRE = [
    // ── 앞줄: 가장 싼 떼. 달라붙어 불씨를 붙이고, 꺼지면서 곁의 아군에게 불을 넘긴다 ──
    {
      id: 'emberKid', no: 201, name: '불씨 꼬마', tier: 1, price: 25, hand: 1, tribe: 'fire', group: 'front',
      body: { size: 'M', radius: 0.34, weight: 1, hp: 34, armor: 0, speed: 5.3, accel: 20, sight: 7, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 4.05, range: 0.4, cooldown: 20, windup: 3, backswing: 4,
        acquire: 6, prefer: 'near', onHit: { ember: 1 } },
      onFall: { flame: 25000, radius: 2.5, count: 2 },   // 쓰러질 때 가까운 아군 둘의 불길이 25% 오른다
      skillSlots: 1, equipped: ['rush'],
      runes: [],
      packs: [{ name: '와락 달라붙기', skills: ['rush'], runes: [null] }, { name: '줄 가로지르기', skills: ['sparkDash'], runes: [null] }],
      skills: [
        // 삽 타고 미끄러지기와 같은 틀: 가까운 적에게 달려들어 한 번 치고 불씨를 붙인다
        { id: 'rush', name: '와락', use: '짧게 달려들며 불씨를 붙인다. 느리고 뭉친 줄과 사수 떼를 상대할 때', cast: 'instant', who: 'all', windup: 4, cooldown: 360, auto: true, autoWhen: 'near',
          p: { dist: 3.5, autoMin: 1, autoMax: 3.3, speed: 9, dtype: 'impact', damage: 4.05, ember: 1 } },
        // 손으로 겨눠 쓴다(저절로 없음). 고른 쪽으로 적 사이를 달려 지나친 적 모두에게 불씨를 붙인다. 달린 끝에서 적 한가운데에 남는다
        { id: 'sparkDash', name: '불똥 달리기', use: '고른 쪽으로 적 사이를 달리며 불씨를 붙인다. 뭉친 줄을 가로지를 때', cast: 'dir', who: 'one', windup: 4, cooldown: 480, bot: { every: 450, line: { reach: 5, half: 0.5, least: 100 } },
          p: { dtype: 'impact', damage: 2.65, range: 5, width: 1.0, ember: 2, dist: 5, speed: 12 } }
      ]
    },
    // ── 사수: 짧은 거리에서 빠르게 던져 불씨를 겹겹이 붙인다 ──
    {
      id: 'matcher', no: 202, name: '성냥 던지기꾼', tier: 1, price: 40, hand: 1, tribe: 'fire', group: 'shot',
      body: { size: 'S', radius: 0.38, weight: 2, hp: 36, armor: 0, speed: 3.7, accel: 30, sight: 8, line: 1, slides: false },
      attack: { kind: 'direct', dtype: 'snow', damage: 3.25, range: 4, cooldown: 22, windup: 3, backswing: 4,
        projSpeed: 16, acquire: 5, prefer: 'near', onHit: { ember: 1 }, kite: 3 },
      skillSlots: 1, equipped: ['matchbox'],
      runes: [],
      packs: [{ name: '불씨 겹겹이', skills: ['matchbox'], runes: [null] }, { name: '불 울타리', skills: ['fireLine'], runes: [null] }],
      skills: [
        // 튕기는 눈덩이와 같은 틀: 맞은 적과 그 옆의 둘에게 불씨 두 겹
        { id: 'matchbox', name: '성냥갑 던지기', use: '맞은 적과 옆의 둘에게 튀며 불씨를 두 겹씩 붙인다. 뭉친 줄을 상대할 때', cast: 'instant', who: 'all', windup: 20, cooldown: 360, auto: true, autoWhen: 'flock',
          p: { dtype: 'snow', damage: 5.7, range: 5, projSpeed: 13, hops: 2, hopRadius: 2.2, falloff: 700, backswing: 8, ember: 2, autoCount: 2 } },
        // 손으로 겨눠 쓴다(저절로 없음). 고른 쪽으로 불 자국 장판을 한 줄 깐다. 직접 피해는 없다
        { id: 'fireLine', name: '불 긋기', use: '고른 쪽으로 불 자국을 한 줄 긋는다. 길을 막거나 달아나는 길을 끊을 때', cast: 'dir', who: 'one', windup: 12, cooldown: 600, bot: { every: 600, line: { reach: 6, half: 0.8, least: 120 } },
          p: { count: 6, gap: 1.0, zone: 'trail', radius: 0.8, dur: 150, backswing: 8 } }
      ]
    },
    // ── 지원: 아군을 고치며 불길을 채우고, 모닥불을 피워 둘레의 아군을 고친다 ──
    {
      id: 'logger', no: 203, name: '장작지기', tier: 1, price: 65, hand: 1, tribe: 'fire', group: 'help',
      body: { size: 'S', radius: 0.42, weight: 3, hp: 68, armor: 0, speed: 3.2, accel: 15, sight: 8, line: 2, slides: false },
      attack: { kind: 'heal', amount: 4, range: 4, cooldown: 30, windup: 3, backswing: 3,
        acquire: 6, prefer: 'hurtAlly', healFlame: 8000 },   // 고친 아군의 불길 +8%
      alt: { kind: 'direct', dtype: 'snow', damage: 3.1, range: 4, cooldown: 30, windup: 4, backswing: 6,
        projSpeed: 15, acquire: 5, prefer: 'near', onHit: { ember: 1 } },
      skillSlots: 1, equipped: ['bonfire'],
      runes: [],
      packs: [{ name: '둘레 고치기', skills: ['bonfire'], runes: [null] }],
      skills: [
        // 함박눈과 같은 틀(저절로 쓰는 조건도 같다): 8초 동안 안의 아군은 불길이 오르고 조금 낫는다. 안에 들어온 적은 불씨가 붙는다
        { id: 'bonfire', name: '모닥불', use: '불길을 채우고 조금 고치는 모닥불을 피운다. 들어온 적은 불씨가 붙는다. 길게 끄는 싸움에서', cast: 'point', who: 'one', range: 5, windup: 20, cooldown: 750, auto: true,
          p: { zone: 'bonfire', radius: 3, dur: 240, autoCount: 4, autoMissing: 25 } }
      ]
    },
    // ── 포격: 풍등을 천천히 띄워 보내 내린 자리를 불밭으로 만든다. 가만히 선 적만 맞는다 ──
    {
      id: 'lanterner', no: 204, name: '풍등지기', tier: 1, price: 110, hand: 2, tribe: 'fire', group: 'siege',
      body: { size: 'M', radius: 0.50, weight: 4, hp: 58, armor: 0, speed: 2.5, accel: 6, sight: 8, line: 2, slides: false },
      // 곡사의 폭발은 불씨를 붙이지 못한다(엔진이 폭발의 뒷일에 때린 쪽을 넘기지 않는다). 불씨는 남은 불밭이 붙인다
      attack: { kind: 'lob', dtype: 'impact', damage: 12.3, range: 14, minRange: 5, cooldown: 120, windup: 30, backswing: 12,
        flight: 105, rIn: 1.0, rOut: 2.0, acquire: 14, prefer: 'cluster', reveal: 60, kite: 5,
        leave: { zone: 'firebed', radius: 2.0, dur: 120 } },
      skillSlots: 1, equipped: ['bigLantern'],
      runes: [],
      packs: [{ name: '큰 풍등', skills: ['bigLantern'], runes: [null] }],
      skills: [
        // 큰 눈뭉치와 같은 틀에 불밭을 더했다. 저절로 쓰기는 core/tribes.js 의 큰 곡사 길(autoLob)
        { id: 'bigLantern', name: '큰 풍등', use: '크게 날려 넓은 불밭을 남긴다. 뿌리내린 큰 몸과 자리 잡은 포를 상대할 때', cast: 'point', who: 'one', range: 14, windup: 40, cooldown: 900, auto: true,
          p: { autoLob: true, autoCount: 3, minRange: 5, dtype: 'impact', damage: 17.6, flight: 120, rIn: 1.5, rOut: 3.0, friendlyNum: 1, friendlyDen: 2, leave: { zone: 'firebed', radius: 3.0, dur: 180 } } }
      ]
    },
    // ── 기동: 빠르게 달리며 지나간 자리에 불 자국을 남긴다. 적을 둘러 달리면 불 울타리가 된다 ──
    {
      id: 'foxRider', no: 205, name: '불여우 기수', tier: 1, price: 85, hand: 3, tribe: 'fire', group: 'move',
      body: { size: 'M', radius: 0.50, weight: 3, hp: 108, armor: 0, speed: 6.4, accel: 10, sight: 8, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 8.8, range: 0.5, cooldown: 22, windup: 4, backswing: 5,
        acquire: 7, prefer: 'back', onHit: { ember: 1 } },
      trail: { minSpeed: 4.0, every: 9, zone: 'trail', radius: 0.8, dur: 60 },   // 빠르게(4칸/초 이상) 달리면 자국이 남는다
      skillSlots: 1, equipped: ['foxLap'],
      runes: [],
      packs: [{ name: '불 울타리', skills: ['foxLap'], runes: [null] }],
      skills: [
        // 썰매개 기수의 한 바퀴와 같은 틀(저절로도 쓴다: 노리는 적까지 4~12칸일 때)
        { id: 'foxLap', name: '한 바퀴', use: '잠깐 빨라져 적을 둘러 달린다. 느리고 뭉친 무리를 상대할 때', cast: 'instant', who: 'all', windup: 0, cooldown: 450, auto: true, autoWhen: 'run',
          p: { accelMult: 3, dur: 90, autoMin: 4, autoMax: 12 } }
      ]
    },
    // ── 고유: 불꽃 진영에서 오래 싸우는 하나뿐인 버팀목. 쓰러뜨릴 때마다 다시 타오른다 ──
    {
      id: 'fireGoblin', no: 206, name: '불도깨비', tier: 1, price: 260, hand: 2, tribe: 'fire', group: 'own',
      body: { size: 'L', radius: 0.80, weight: 9, hp: 300, armor: 1, speed: 3.2, accel: 8, sight: 7, line: 0, slides: false },
      attack: { kind: 'sweep', dtype: 'impact', damage: 21, range: 0.6, cooldown: 38, windup: 12, backswing: 12,
        radius: 1.3, acquire: 5, prefer: 'near', onHit: { knock: 0.6, stun: 6, ember: 1 } },
      gauge: { decayPermille: 600 },   // 불길이 남보다 천천히 준다
      onKill: { flame: 100000 },       // 적을 쓰러뜨리면 불길이 가득 찬다
      skillSlots: 1, equipped: ['wrestle'],
      runes: [],
      packs: [{ name: '끌어내기', skills: ['wrestle'], runes: [null] }, { name: '줄 세워 치기', skills: ['quake'], runes: [null] }],
      skills: [
        // 뒷발차기와 같은 틀. 가장 가까운 적 하나를 잡아 제 캠프 쪽으로 던진다(던질 자리는 스킬이 정한다)
        { id: 'wrestle', name: '씨름', use: '가장 가까운 적을 잡아 우리 쪽으로 던진다. 줄 한가운데의 사수를 끌어낼 때', cast: 'instant', who: 'all', windup: 8, cooldown: 360, auto: true, autoWhen: 'near',
          p: { range: 1.5, autoMin: 0, autoMax: 1.5, dist: 5, heavyDist: 2.5, heavyWeight: 6, steps: 15, dtype: 'impact', damage: 15.4, stun: 12, backswing: 8 } },
        // 손으로 겨눠 쓴다(저절로 없음). 한 줄의 적을 멈춰 세우고 불씨를 붙인다(core/tribes.js 의 한 줄 치기)
        { id: 'quake', name: '방망이 내려치기', use: '고른 쪽으로 땅을 울려 한 줄의 적을 멈춰 세우고 불씨를 붙인다. 뭉쳐 오는 줄에', cast: 'dir', who: 'one', windup: 14, cooldown: 420, bot: { line: { reach: 6, half: 0.7, least: 110 } },
          p: { dtype: 'impact', damage: 14.1, range: 6, width: 1.4, knock: 0.8, stun: 18, ember: 2, backswing: 12 } }
      ]
    },
    // 앞줄: 불길이 천천히 주는 든든한 몸. 재 구름으로 멀리서 곧게 날아오는 것을 가린다
    {
      id: 'coalGuard', no: 207, name: '연탄 병정', tier: 1, price: 70, hand: 2, tribe: 'fire', group: 'front',
      body: { size: 'M', radius: 0.52, weight: 6, hp: 115, armor: 0, speed: 3.4, accel: 10, sight: 7, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 6.5, range: 0.5, cooldown: 28, windup: 5, backswing: 6,
        acquire: 5, prefer: 'near', onHit: { ember: 1 } },
      gauge: { decayPermille: 500 },   // 불길이 남의 절반 빠르기로 준다
      skillSlots: 1, equipped: ['ashCloud'],
      runes: [],
      packs: [{ name: '재 날리기', skills: ['ashCloud'], runes: [null] }],
      skills: [
        // 즉시 쓴다: 쓴 병사를 따라다니는 재 구름(장판 ash, follow). 그 안의 아군은 멀리서 곧게 날아온 것(직사 평타)을 coverPermille‰ 만 맞는다. 곡사는 못 막는다.
        // 한 사람에 하나(장판의 cap), 한 명이 쓰면 다른 연탄 병정도 share 스텝 동안 못 쓴다. 저절로는 제 둘레에 아직 가려지지 않은 다친 아군이 count 명 모였을 때(autoCover)
        { id: 'ashCloud', name: '재 두르기', use: '제 둘레에 재 구름을 일으켜 곁의 아군이 멀리서 날아오는 것을 덜 맞게 한다. 구름은 연탄 병정을 따라다닌다. 사수 떼에게 다가갈 때', cast: 'instant', who: 'one', windup: 10, cooldown: 720, auto: true,
          p: { zone: 'ash', radius: 3.0, dur: 150, share: 360, autoCover: { count: 3, missing: 20 } } }
      ]
    },
    // 지원: 부채 바람으로 적의 불씨를 곁으로 옮겨 붙인다. 손 스킬로 바람길을 내어 아군을 빠르게 한다
    {
      id: 'fanner', no: 208, name: '부채꾼', tier: 1, price: 60, hand: 2, tribe: 'fire', group: 'help',
      body: { size: 'S', radius: 0.40, weight: 2, hp: 52, armor: 0, speed: 3.6, accel: 18, sight: 8, line: 2, slides: false },
      // fan: 맞은 적에게 붙어 있던 불씨를 곁의 같은 편 한 명에게 한 겹 옮긴다(core/tribes.js 의 fanEmber). 제 손으로는 불씨를 붙이지 않는다
      attack: { kind: 'direct', dtype: 'impact', damage: 4.2, range: 4.5, cooldown: 30, windup: 4, backswing: 5,
        projSpeed: 14, acquire: 5.5, prefer: 'near', onHit: { fan: 1 }, kite: 3 },   // 밀침은 뺐다: 엔진의 밀침은 멈칫과 함께일 때만 듣는다(멈칫 없는 knock 은 아무 일도 없다)
      skillSlots: 1, equipped: ['fanWind'],
      runes: [],
      packs: [{ name: '부채질', skills: ['fanWind'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다(저절로 없음). 고른 쪽으로 바람길 장판을 count 개 깐다(불 긋기와 같은 틀): 안의 아군은 빨라지고 불길이 오르며, 안의 적에게 붙은 불씨는 곁으로 번진다.
        // 쓰는 순간 줄 위의 적은 부는 쪽으로 knock 칸 밀리고 stun 스텝 멈칫한다
        { id: 'fanWind', name: '부채질', use: '고른 쪽으로 바람길을 내어 아군을 빠르게 하고 적의 불씨를 번지게 한다. 달려들 때', cast: 'dir', who: 'one', windup: 10, cooldown: 600, bot: { every: 450, line: { reach: 7, half: 1.2, least: 100 } },
          p: { count: 4, gap: 1.7, zone: 'wind', radius: 1.5, dur: 105, spread: 1, knock: 1.2, stun: 8, backswing: 8 } }
      ]
    }
  ];

  U.addUnits('fire', FIRE);
  if (typeof module !== 'undefined' && module.exports) module.exports = U;
  if (root) root.SnowUnits = U;
})(typeof window !== 'undefined' ? window : null);
