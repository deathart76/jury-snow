// Jury Snow! 불꽃 진영의 병종 자료(docs/rts/roster-fire.md). 첫 여섯에 둘째·셋째·넷째 묶음을 더했다. 수치는 2026-12-26 의 맞춤 값이다(측정 경과는 docs/rts/tribes.md 6.5절).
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
      runes: [
        { id: 'thickEmber', name: '짙은 불씨', use: '한 번에 불씨 두 겹을 붙인다. 덜 아프게 때린다', good: '큰 몸, 오래 버티는 적, 새싹', bad: '금방 쓰러지는 작은 무리, 눈사람(찬 몸)', set: { 'attack.onHit.ember': 2, 'attack.damage': ['x', 0.86] } },
        { id: 'ankleBite', name: '발목 잡기', use: '불씨를 붙이지 않고 맞은 적을 느리게 한다', good: '달아나며 쏘는 적, 빠른 적 붙잡기', bad: '오래 태워야 하는 큰 몸, 새싹', set: { 'attack.onHit.ember': 0, 'attack.onHit.slow': 30, 'attack.onHit.slowDur': 40 } }
      ],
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
      runes: [
        { id: 'longMatch', name: '긴 성냥', use: '더 멀리 던지고 더 뜸하게 던진다', good: '물러나며 싸우기, 근접 상대', bad: '맞서서 쏘는 싸움', set: { 'attack.range': 4.8, 'attack.acquire': 5.8, 'attack.cooldown': 26 } },
        { id: 'sulfurMatch', name: '유황 성냥', use: '불씨를 붙이지 않는 대신 한 발이 아프다', good: '눈사람(불씨가 약하게 탄다), 봄비를 쓰는 새싹, 작은 몸', bad: '큰 몸, 오래 끄는 싸움', set: { 'attack.onHit.ember': 0, 'attack.damage': ['x', 1.7] } }
      ],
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
      runes: [
        { id: 'quickFire', name: '잦은 모닥불', use: '작은 모닥불을 자주 피운다', good: '옮겨 다니는 싸움, 밀고 나가는 부대', bad: '크게 뭉쳐 자리 잡은 싸움', set: { 'skill.bonfire.p.dur': 150, 'skill.bonfire.p.radius': 2.4, 'skill.bonfire.cooldown': 450 } },
        { id: 'longFire', name: '오래 타는 모닥불', use: '모닥불이 오래 탄다. 다시 피우는 데 오래 걸린다', good: '자리 잡고 싸우기', bad: '옮겨 다니는 싸움', set: { 'skill.bonfire.p.dur': 360, 'skill.bonfire.cooldown': 1050 } }
      ],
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
      runes: [
        { id: 'lowLantern', name: '낮은 풍등', use: '풍등이 빨리 닿는다. 멀리 못 간다', good: '움직이는 적, 달려드는 병종', bad: '멀리 자리 잡은 포격', set: { 'attack.flight': 70, 'attack.range': 9, 'attack.acquire': 9 } },
        { id: 'oilLantern', name: '기름 풍등', use: '불밭이 넓고 오래 간다. 터질 때는 덜 아프다', good: '길목, 뿌리내린 새싹', bad: '빠른 적, 삽꾼(치운다)', set: { 'attack.damage': ['x', 0.55], 'attack.leave.radius': 2.4, 'attack.leave.dur': 170 } }
      ],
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
      runes: [
        { id: 'thickTrail', name: '짙은 발자국', use: '불 자국이 촘촘하고 오래 남는다. 덜 아프게 문다', good: '느리고 뭉친 무리', bad: '맞붙어 싸우기', set: { 'trail.dur': 120, 'trail.every': 6, 'attack.damage': ['x', 0.95] } },
        { id: 'huntFox', name: '사냥 여우', use: '불 자국을 남기지 않는 대신 더 아프게 문다', good: '뒷줄의 사수와 치유 병종', bad: '뭉친 근접 무리', set: { 'trail.minSpeed': 99, 'attack.damage': ['x', 1.12] } }
      ],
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
      runes: [
        { id: 'bigClub', name: '큰 방망이', use: '더 넓게 휩쓸고 더 뜸하게 휘두른다', good: '작은 몸 떼', bad: '큰 몸 하나', set: { 'attack.radius': 1.8, 'attack.cooldown': 43 } },
        { id: 'slam', name: '내려찍기', use: '좁게 세게 내려찍어 오래 멈칫하게 한다. 큰 적부터 노린다', good: '큰 몸, 영웅, 방패', bad: '작은 몸 떼', set: { 'attack.radius': 0.9, 'attack.damage': ['x', 1.25], 'attack.onHit.stun': 12, 'attack.prefer': 'big' } }
      ],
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
    },
    // ───────── 셋째 묶음 ─────────
    // 사수: 맞은 적 뒤로 한 줄을 꿰뚫는다(뒤의 적 max 명까지 피해의 permille‰ 와 불씨). 손 스킬로 길게 꿰뚫는 큰 불꽃을 쏘고 반동으로 물러난다
    {
      id: 'rocketeer', no: 209, name: '불꽃 쏘기꾼', tier: 1, price: 75, hand: 2, tribe: 'fire', group: 'shot',
      body: { size: 'S', radius: 0.40, weight: 2, hp: 52, armor: 0, speed: 3.3, accel: 16, sight: 8, line: 1, slides: false },
      attack: { kind: 'direct', dtype: 'impact', damage: 8.5, range: 5.5, cooldown: 60, windup: 10, backswing: 8,
        projSpeed: 16, acquire: 6.5, prefer: 'near', onHit: { ember: 1, pierce: { reach: 2.6, half: 0.45, permille: 600, ember: 1, max: 3 } }, kite: 4 },
      skillSlots: 1, equipped: ['bigRocket'],
      runes: [],
      packs: [{ name: '큰 불꽃', skills: ['bigRocket'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다(저절로 없음). 고른 쪽 range 칸의 줄 위 모두에게 피해와 불씨 ember 겹, 짧은 멈칫. 적의 벽에 닿으면 거기서 터지고(그 뒤로는 안 간다) 벽이 wall 만큼 깎인다. 쏜 뒤 recoil 칸 물러난다
        { id: 'bigRocket', name: '큰 불꽃', use: '고른 쪽으로 길게 꿰뚫는 불꽃을 쏜다. 줄지어 선 적에게, 뿌리내린 줄에', cast: 'dir', who: 'one', windup: 18, cooldown: 600, bot: { every: 300, line: { reach: 9, half: 0.6, least: 150 } },
          p: { range: 9, width: 1.1, dtype: 'impact', damage: 15, ember: 2, stun: 6, wall: 300, recoil: 1.2, recoilSpeed: 9, backswing: 12 } }
      ]
    },
    // 기동: 불 깡통을 돌리며 둘레를 계속 친다. 쉬지 않고 칠수록 빨라지고(whirl: 회전 단), 멈칫하거나 떠밀리면 처음부터다. 손 스킬로 그동안의 단만큼 큰 불 고리를 터뜨린다
    {
      id: 'whirler', no: 210, name: '쥐불꾼', tier: 1, price: 80, hand: 2, tribe: 'fire', group: 'move',
      body: { size: 'M', radius: 0.46, weight: 4, hp: 105, armor: 0, speed: 4.0, accel: 14, sight: 7, line: 0, slides: false },
      attack: { kind: 'sweep', dtype: 'impact', damage: 4.0, range: 0.5, cooldown: 36, windup: 6, backswing: 6,
        radius: 1.2, acquire: 5, prefer: 'near', onHit: { ember: 1 } },
      whirl: { per: 3, max: 6, rest: 75 },   // 평타를 칠 때마다 한 단(여섯 단까지), 단마다 다음 평타가 3스텝 빨리 나온다(36 → 18스텝). 2.5초 동안 못 치면 0 단
      skillSlots: 1, equipped: ['fireRing'],
      runes: [],
      packs: [{ name: '불 고리', skills: ['fireRing'], runes: [null] }],
      skills: [
        // 때를 맞춰 쓴다: 둘레 radius 칸에 피해 damage + per × 회전 단, 불씨 ember 겹(단이 emberAt 이상이면 한 겹 더), 밀침과 짧은 멈칫. 쓰고 나면 0 단. 저절로는 둘레에 적 autoCount 명이 모이면(단을 기다리지 않는다)
        { id: 'fireRing', name: '불 고리', use: '그동안 돌린 만큼 큰 불 고리를 터뜨린다. 한참 돌린 뒤, 적 한가운데에서', cast: 'instant', who: 'all', windup: 6, cooldown: 450, auto: true, autoWhen: 'crowd',
          p: { radius: 2.2, dtype: 'impact', damage: 5, per: 2.5, ember: 1, emberAt: 3, knock: 0.5, stun: 4, autoCount: 4, autoRange: 1.8, backswing: 8 } }
      ]
    },
    // ───────── 넷째 묶음 ─────────
    // 앞줄(성장형): 처음에는 값보다 약하다. 적 병사를 쓰러뜨릴 때마다 달아올라(streak) 평타가 빨라지고 걸음이 는다. 얼마 동안 못 쓰러뜨리면 모두 식는다
    {
      id: 'torcher', no: 211, name: '횃불싸움꾼', tier: 1, price: 70, hand: 2, tribe: 'fire', group: 'front',
      body: { size: 'M', radius: 0.48, weight: 4, hp: 115, armor: 0, speed: 3.9, accel: 16, sight: 7, line: 0, slides: false },
      attack: { kind: 'melee', dtype: 'impact', damage: 7, range: 0.5, cooldown: 24, windup: 5, backswing: 5,
        acquire: 5, prefer: 'near', onHit: { ember: 1 } },
      streak: { max: 4, dur: 300, cooldownPermille: 850, speedPermille: 1060 },   // 겹마다 평타 재사용 ×0.85, 걸음 ×1.06(곱). 10초 안에 또 쓰러뜨려야 이어진다
      skillSlots: 1, equipped: ['torchSwing'],
      runes: [],
      packs: [{ name: '횃불 휘두르기', skills: ['torchSwing'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다(저절로 없음). 고른 쪽 부채꼴(앞 range 칸, 좌우 45도)의 적에게 피해와 불씨. 이것으로 쓰러뜨려도 겹이 오른다
        { id: 'torchSwing', name: '횃불 휘두르기', use: '고른 쪽으로 횃불을 크게 휘둘러 불씨를 붙인다. 쓰러질 듯한 적이 모인 쪽에 쓰면 더 달아오른다', cast: 'dir', who: 'one', windup: 8, cooldown: 480, bot: { every: 240, crowd: { radius: 1.5, reach: 2.6, least: 60 } },
          p: { dtype: 'impact', damage: 12, range: 2.2, ember: 2, backswing: 8 } }
      ]
    },
    // 사수: 맞은 적이 고구마를 들고 곁의 적에게 떠넘긴다(onHit.pass). 뭉친 적일수록 끝까지 넘어간다
    {
      id: 'potatoSeller', no: 212, name: '군고구마 장수', tier: 1, price: 55, hand: 2, tribe: 'fire', group: 'shot',
      body: { size: 'S', radius: 0.42, weight: 3, hp: 62, armor: 0, speed: 3.2, accel: 20, sight: 8, line: 2, slides: false },
      attack: { kind: 'direct', dtype: 'impact', damage: 5.0, range: 5, cooldown: 45, windup: 5, backswing: 6,
        projSpeed: 13, acquire: 6, prefer: 'cluster', kite: 3, onHit: { ember: 1, pass: { n: 3, r: 1.3, steps: 20, permille: 700, body: { snow: 1 } } } },
      skillSlots: 1, equipped: ['bigPotato'],
      runes: [],
      packs: [{ name: '왕고구마', skills: ['bigPotato'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다. 떨어진 자리의 적이 맞고, 그 가운데 split 명까지 저마다 고구마를 든다
        { id: 'bigPotato', name: '왕고구마', use: '고른 자리에 큰 고구마를 던져 여럿에게 뜨거운 고구마를 안긴다. 적이 뭉친 한가운데에', cast: 'point', who: 'one', range: 6, windup: 14, cooldown: 600, bot: { every: 360, crowd: { radius: 2.0, reach: 6, least: 120 } },
          p: { dtype: 'impact', damage: 9, flight: 30, rOut: 1.6, ember: 1, split: 4, backswing: 8, pass: { n: 2, r: 1.8, steps: 20, permille: 700, body: { snow: 1 } } } }
      ]
    },
    // 포격: 느린 수레. 평타는 작은 곡사(불씨), 손 스킬과 저절로 쓰기로 여덟 발을 흩뿌린다
    {
      id: 'fireworkCart', no: 213, name: '불꽃놀이 수레', tier: 1, price: 120, hand: 2, tribe: 'fire', group: 'siege',
      body: { size: 'L', radius: 0.70, weight: 9, hp: 150, armor: 0, speed: 2.0, accel: 6, sight: 8, line: 2, slides: false },
      // 곡사의 폭발은 엔진이 때린 쪽을 넘기지 않아 뒷일의 ember 가 안 듣는다. core/skills-fire.js 의 land 걸이가 폭발 원 안의 적에게 붙인다
      attack: { kind: 'lob', dtype: 'impact', damage: 9, range: 9, minRange: 4, cooldown: 110, windup: 30, backswing: 12,
        flight: 45, rIn: 0.6, rOut: 1.4, acquire: 9, prefer: 'cluster', reveal: 60, onHit: { ember: 1 } },
      skillSlots: 1, equipped: ['barrage'],
      runes: [],
      packs: [{ name: '여덟 발', skills: ['barrage'], runes: [null] }],
      skills: [
        { id: 'barrage', name: '여덟 발', use: '고른 자리 둘레에 불꽃 여덟 발을 흩뿌린다. 쏘는 동안 수레는 못 움직인다. 적이 두껍게 모인 곳에', cast: 'point', who: 'one', range: 10, windup: 45, cooldown: 720, auto: true,
          p: { autoLob: true, autoCount: 4, minRange: 4, count: 8, every: 8, spread: 3.5, dtype: 'impact', damage: 7, flight: 40, rIn: 0.5, rOut: 1.2, ember: 1, friendlyNum: 1, friendlyDen: 2, backswing: 12 } }
      ]
    },
    // 지원: 봉화를 올려 고른 곳을 밝힌다. 드러난 적은 불꽃의 곡사와 던지기에 더 아프게 맞는다. 평타는 약한 던지기
    {
      id: 'beaconKeeper', no: 214, name: '봉화지기', tier: 1, price: 65, hand: 2, tribe: 'fire', group: 'help',
      body: { size: 'S', radius: 0.42, weight: 3, hp: 68, armor: 0, speed: 3.0, accel: 15, sight: 8, line: 2, slides: false },
      attack: { kind: 'direct', dtype: 'snow', damage: 3.1, range: 4, cooldown: 30, windup: 4, backswing: 6,
        projSpeed: 15, acquire: 5, prefer: 'near', kite: 3, onHit: { ember: 1 } },
      skillSlots: 1, equipped: ['signalFire'],
      runes: [],
      packs: [{ name: '봉화 올리기', skills: ['signalFire'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다(저절로 없음). 사람마다 하나. boomPermille: 드러난 적이 불꽃의 폭발(곡사)에 맞는 배율, hitPermille: 불꽃이 던져 맞힌 것의 배율
        { id: 'signalFire', name: '봉화 올리기', use: '고른 곳에 봉화를 올려 환히 밝힌다. 그 안의 적은 숨지 못하고 불꽃의 공격에 더 아프게 맞는다. 풍등과 불꽃을 쏟기 전에', cast: 'point', who: 'one', range: 10, windup: 20, cooldown: 720, bot: { every: 360, crowd: { radius: 3.0, reach: 10, least: 150 } },
          p: { radius: 4, dur: 180, linger: 15, boomPermille: 1350, hitPermille: 1150, backswing: 8 } }
      ]
    }
  ];

  U.addUnits('fire', FIRE);

  // ───────── 다섯째 묶음(215~218): 도깨비불, 불나방 떼, 숯검댕이, 불여우 영웅. v33.3 에 공개. 장치는 core/skills-fire.js 의 다섯째 묶음 블록 ─────────
  var FIRE5 = [
    // 기동: 깜빡이며 빠르게 다니는 미끼. 홀리면 둘레의 적이 도깨비불만 쫓는다
    {
      id: 'willOWisp', no: 215, name: '도깨비불', tier: 1, price: 70, hand: 3, tribe: 'fire', group: 'move',
      body: { size: 'S', radius: 0.36, weight: 1, hp: 62, armor: 0, speed: 6.2, accel: 30, sight: 9, line: 0, slides: false },
      attack: { kind: 'direct', dtype: 'impact', damage: 4.0, range: 3, cooldown: 24, windup: 3, backswing: 3,
        projSpeed: 16, acquire: 6, prefer: 'back', onHit: { ember: 1 } },
      skillSlots: 1, equipped: ['lure'],
      runes: [],
      packs: [{ name: '홀리기', skills: ['lure'], runes: [null] }],
      skills: [
        // 즉시: 둘레 radius 칸의 적이 dur 스텝 동안 도깨비불을 친다(걸이 prey). 쓴 도깨비불은 드러난다. 한 명이 쓰면 다른 도깨비불은 share 스텝 동안 못 쓴다
        { id: 'lure', name: '홀리기', use: '둘레의 적을 홀려 잠깐 이쪽만 쫓게 한다. 사수와 치유꾼을 앞줄 밖으로 끌어낼 때', cast: 'instant', who: 'one', windup: 6, cooldown: 600, auto: true, autoWhen: 'crowd',
          p: { radius: 4, dur: 90, share: 300, autoCount: 4, autoRange: 3.5 } }
      ]
    },
    // 기동: 싼 자폭. 붙어 타오르며 터지고, 닿기 전에 쓰러지면 작은 불밭이 남는다. 드러난 적에게는 더 빨리 날아든다
    {
      id: 'moth', no: 216, name: '불나방 떼', tier: 1, price: 22, hand: 2, tribe: 'fire', group: 'move',
      body: { size: 'S', radius: 0.32, weight: 1, hp: 28, armor: 0, speed: 5.2, accel: 16, sight: 7, line: 0, slides: false },
      attack: { kind: 'explode', dtype: 'impact', damage: 30, range: 0.3, cooldown: 0, windup: 9, backswing: 0,
        rIn: 0.7, rOut: 1.4, acquire: 8, prefer: 'cluster', wallMult: 1, onHit: {} },
      moth: { ember: 2, litPermille: 1350, zone: 'mothfire', radius: 1.0, dur: 90 },
      skillSlots: 1, equipped: ['mothDash'],
      runes: [],
      packs: [{ name: '날아들기', skills: ['mothDash'], runes: [null] }],
      skills: [
        // 와락(불씨 꼬마의 rush)과 같은 틀: 짧게 날아들어 적에게 붙는다. id 는 따로다(화면이 스킬 글을 id 로 찾는다)
        { id: 'mothDash', name: '날아들기', use: '짧게 날아들어 적에게 붙는다. 사수에게 닿기 전에 맞아 떨어질 때', cast: 'instant', who: 'all', windup: 2, cooldown: 360, auto: true, autoWhen: 'near',
          p: { dist: 3, autoMin: 1.2, autoMax: 3.2, speed: 11, dtype: 'impact', damage: 1, ember: 1 } }
      ]
    },
    // 지원: 재를 던져 치유를 끊는다(낱말은 찬바람과 같은 chill). 재가 묻은 적은 불씨가 오래 간다
    {
      id: 'sootThrower', no: 217, name: '숯검댕이', tier: 1, price: 65, hand: 1, tribe: 'fire', group: 'help',
      body: { size: 'S', radius: 0.42, weight: 3, hp: 60, armor: 0, speed: 3.2, accel: 16, sight: 8, line: 2, slides: false },
      attack: { kind: 'direct', dtype: 'impact', damage: 4.5, range: 4.5, cooldown: 36, windup: 5, backswing: 6,
        projSpeed: 13, acquire: 6, prefer: 'near', kite: 3, onHit: { chill: 120, soot: 120, ember: 1 } },
      skillSlots: 1, equipped: ['sootCloud'],
      runes: [],
      packs: [{ name: '재 뿌리기', skills: ['sootCloud'], runes: [null] }],
      skills: [
        // 손으로 겨눠 쓴다: 고른 자리에 재 덩이를 던진다. 원(rOut) 안의 적은 chill·soot 스텝 동안 낫지 못하고 불씨가 붙는다
        { id: 'sootCloud', name: '재 뿌리기', use: '고른 자리에 재를 뿌려 여럿의 치유를 끊는다. 치유꾼과 뿌리내린 줄이 모인 곳에', cast: 'point', who: 'one', range: 6, windup: 14, cooldown: 600, bot: { every: 300, crowd: { radius: 2.0, reach: 6, least: 100 } },
          p: { dtype: 'impact', damage: 6, flight: 24, rOut: 2.0, chill: 180, soot: 180, ember: 1, backswing: 8 } }
      ]
    },
    // 고유(영웅): 돌진형. 달린 자리에 불 자국이 남는다. 스킬로 불길을 끝까지 올리고, 끝나면 한동안 불씨만 남아 약해진다
    {
      id: 'fireHero', no: 218, name: '불여우 영웅', tier: 3, price: 1300, hand: 3, tribe: 'fire', group: 'own', hero: true,
      body: { size: 'L', radius: 0.65, weight: 5, hp: 580, armor: 1, speed: 4.6, accel: 22, sight: 9, line: 0, slides: false },
      attack: { kind: 'sweep', dtype: 'impact', damage: 30, range: 0.6, cooldown: 26, windup: 8, backswing: 8,
        radius: 1.2, acquire: 6, prefer: 'near', onHit: { knock: 0.4, stun: 4, ember: 2 } },
      trail: { minSpeed: 4.0, every: 6, zone: 'trail', radius: 0.8, dur: 60 },
      // 마른 열기: 늘 켜져 있다. 몸에서 radius 칸 안의 적은 체력 회복이 cut ‰(tribeCut 에 적힌 진영은 그 값) 만큼 줄어든다(치유, 뿌리, 삼키기 가리지 않고). 여우가 둘이어도 겹치지 않는다
      parch: { radius: 4.5, cut: 250, tribeCut: { sprout: 500, snow: 125 } },
      skillSlots: 3, equipped: ['blaze'],
      runes: [],
      packs: [{ name: '재빠른 불여우', skills: ['blaze', 'tailDash', 'foxFire'], runes: [null] }],
      skills: [
        // 즉시: dur 스텝 동안 불길이 끝까지 차 있고 걸음 ×speedPermille, 주는 피해 ×dmgPermille. 끝나면 cool 스텝 동안 불길 0, 걸음 ×coolSpeed, 주는 피해 ×coolDmg
        { id: 'blaze', name: '불타오르기', use: '잠깐 불길을 끝까지 올려 빠르고 세게 몰아친다. 끝나면 한동안 약해지니 때를 골라서', cast: 'instant', who: 'one', windup: 4, cooldown: 900, auto: true, autoWhen: 'crowd',
          p: { dur: 150, cool: 240, speedPermille: 1300, dmgPermille: 1300, coolSpeed: 850, coolDmg: 800, autoCount: 3, autoRange: 3 } },
        // 불꼬리 질주: 고른 쪽으로 길이 range(몸 가장자리에서), 너비 width 의 줄에 선 적을 치고 불씨를 ember 겹 붙인 뒤, 그 줄을 따라 dist 칸 달려 끝에 선다(눈벽과 몸을 넘는다). 길에는 불 자국 장판을 zones 개 남긴다
        { id: 'tailDash', name: '불꼬리 질주', use: '고른 쪽으로 적 사이를 꿰뚫고 내달리며 할퀴고 불씨를 붙인다. 지나간 길에는 불길이 남는다. 뭉친 무리를 들락날락할 때', cast: 'dir', who: 'one', windup: 4, cooldown: 270, bot: { line: { reach: 6, half: 0.9, least: 120 } },
          p: { dtype: 'impact', damage: 26, range: 6, width: 1.6, ember: 2, dist: 6, speed: 18, zone: 'trail', zones: 3, zoneR: 0.8, zoneDur: 90, backswing: 0 } },
        // 여우불: 고른 자리에 떨어져 rOut 칸 안의 적을 치고, 붙어 있던 불씨를 한 겹에 pop 만큼 한꺼번에 터뜨린다. 터진 불씨는 사라진다. 불씨가 없던 적까지 sear 스텝 동안 치유가 막힌다
        { id: 'foxFire', name: '여우불', use: '고른 자리에 여우불을 떨어뜨려 적의 몸에 붙은 불씨를 한꺼번에 터뜨린다. 데인 적은 한동안 치유를 받지 못한다. 서로 고쳐 주며 버티는 무리에게', cast: 'point', who: 'one', range: 8, windup: 9, cooldown: 360, bot: { crowd: { radius: 2.2, reach: 8, least: 120 } },
          p: { dtype: 'impact', damage: 24, flight: 18, rIn: 2.5, rOut: 2.5, pop: 11, sear: 120, backswing: 6 } }
      ]
    }
  ];
  U.addUnits('fire', FIRE5);
  if (typeof module !== 'undefined' && module.exports) module.exports = U;
  if (root) root.SnowUnits = U;
})(typeof window !== 'undefined' ? window : null);
