// Jury Snow! 인간 진영의 영웅 일곱 자료(docs/rts/human-names.md): 기본 영웅 하나와 이름 영웅 여섯.
// - 브라우저: <script src="core/units-human.js"> 다음에 이 파일. node: require('./units-heroes.js')
// - 부대에는 늘 hatHero 로 적는다. players[].persona 가 맞으면 엔진(battle.js 의 seated)이 자료의 seat 를 보고 그 병종으로 앉힌다
// - 스킬과 늘 있는 능력의 코드는 core/skills-heroes.js 가 이 자료를 읽어 움직인다: aura, regen, crit
// - 일곱 모두 값 1500, 부활하지 않는다(noReturn). 수치는 1차 값이다(2026-12-31). 네 종족의 병종이 다 찬 뒤에 한 번에 다시 맞춘다. 봇은 멀쩡한 영웅을 안 노려서 승률은 거의 피해가 정한다
(function (root) {
  'use strict';

  var U = (typeof module !== 'undefined' && module.exports) ? require('./units-human.js') : root.SnowUnits;

  // 일곱이 함께 쓰는 틀. 영웅마다 다른 것만 적는다
  function hero(o) {
    var sk = o.skill;
    var def = {
      id: o.id, no: o.no, name: o.name, tier: 3, price: 1500, hand: 3, hero: true, noReturn: true, tribe: 'human', group: 'own',
      body: Object.assign({ size: 'L', radius: 0.70, weight: 4, armor: 2, accel: 24, sight: 9, line: 1, slides: false }, o.body),
      attack: o.attack,
      skillSlots: 1, equipped: [sk.id], runes: [], packs: [{ name: sk.name, skills: [sk.id], runes: [null] }], skills: [sk]
    };
    if (o.persona) { def.persona = o.persona; def.seat = 'hatHero'; }
    if (o.aura) def.aura = o.aura;
    if (o.regen) def.regen = o.regen;
    if (o.crit) def.crit = o.crit;
    return def;
  }
  // 둘 다 좁게 맞는다: 넓으면 작은 병사가 많은 새싹과 불꽃만 크게 이긴다
  // 던지는 평타(눈토끼 영웅과 같은 틀. kite: 봇이 붙는 적과 두려는 거리)와 붙어서 휩쓰는 평타
  function ball(damage, range, cooldown) {
    return { kind: 'direct', dtype: 'snow', damage: damage, range: range, cooldown: cooldown, windup: 6, backswing: 6, projSpeed: 15, acquire: 7, kite: 4.5, prefer: 'near', onHit: { pile: 1 }, splash: { radius: 0.5, num: 1, den: 2 } };
  }
  function swing(damage, radius, cooldown) {
    return { kind: 'sweep', dtype: 'impact', damage: damage, range: 0.6, radius: radius, cooldown: cooldown, windup: 5, backswing: 6, acquire: 7, prefer: 'near', onHit: { knock: 0.3, stun: 4 } };
  }

  var HEROES = [
    // 눈싸움 영웅. 튼튼한 앞줄 지휘관: 붙어서 휩쓸고, 선 자리에 깃발을 꽂아 둘레 아군을 세게 하고 스킬을 빨리 돌린다
    hero({
      id: 'hatHero', no: 318, name: '눈싸움 영웅', body: { hp: 1250, armor: 3, speed: 3.6, line: 0 }, attack: swing(66, 0.5, 24),
      // 깃발은 장판(kind hatFlag)이다. every 스텝마다 안의 아군이 give(‰) 만큼 더 아프게 치고 스킬 재사용이 clock(‰) 만큼 더 돈다. 적의 삽꾼과 제설차가 치운다
      skill: { id: 'hatFlag', name: '깃발 꽂기', use: '선 자리에 깃발을 꽂아 둘레 아군을 세게 하고 스킬을 빨리 돌린다. 싸움이 붙은 자리에서', cast: 'instant', who: 'one', windup: 9, cooldown: 750, bot: { crowd: { radius: 5, reach: 8, least: 150, pals: 3 } },
        p: { radius: 5, dur: 300, give: 250, clock: 400, backswing: 6 } }
    }),
    // 아주 빠르고 평타는 약하다. 맞아 주면서 비대위의 토끼로 되받아친다
    hero({
      id: 'heroUju', no: 319, name: '우주리', persona: 'uju', body: { hp: 1200, speed: 7.0, accel: 40, line: 0 },
      attack: { kind: 'melee', dtype: 'impact', damage: 35, range: 0.5, cooldown: 24, windup: 5, backswing: 6, acquire: 7, prefer: 'near', onHit: { knock: 0.2, stun: 4 } },
      regen: { every: 30, permille: 4 },   // 1초마다 최대 체력의 0.4%. 새싹의 뿌리(6~10‰)와 봄비(18‰)보다 작다
      // dur 동안 cut(‰) 만큼 덜 맞는다. 때린 적이 몸 가장자리에서 reach 칸 안이면 쉬지 않는 토끼 하나가 fly 스텝 뒤에 친다. 그 토끼는 rest 스텝을 쉰다
      skill: { id: 'escort', name: '비대위', use: '회색 토끼 여섯이 둘레를 지킨다. 덜 맞고, 가까이서 때린 적을 되받아친다. 적 한가운데서 맞아 줄 때', cast: 'instant', who: 'one', windup: 4, cooldown: 780, bot: { crowd: { radius: 3, reach: 3.5, least: 120 } },
        p: { dur: 240, cut: 400, count: 6, reach: 3.5, rest: 60, fly: 6, dtype: 'impact', damage: 16, knock: 0.4, stun: 6 } }
    }),
    // 둘레 버프. 곁의 아군(자신 포함)이 늘 조금 세고 빠르다
    hero({
      id: 'heroDanmi', no: 320, name: '단미', persona: 'danmi', body: { hp: 1080, speed: 3.8 }, attack: ball(32, 6, 24),
      aura: { radius: 4.5, give: 160, speedPermille: 1080 },
      // 겨눈 쪽으로 길이 len, 너비 width 의 띠. lead 스텝 뒤부터 rows 줄이 every 스텝마다 앞에서 차례로, 한 줄에 양옆으로 side 칸 벌어진 둘씩 떨어진다. lock 스텝 안에는 한 적이 한 번만 맞는다
      skill: { id: 'chestnut', name: '단밤투하', use: '고른 쪽의 넓은 띠에 밤이 앞에서부터 차례로 떨어진다. 줄지어 오거나 자리 잡은 적에게', cast: 'dir', who: 'one', windup: 8, cooldown: 540, bot: { line: { reach: 16, half: 2.2, least: 160 } },
        p: { len: 16, width: 4.8, lead: 18, rows: 9, every: 4, side: 1.1, rIn: 0.7, rOut: 1.3, lock: 9, dtype: 'impact', damage: 54, knock: 0.6, stun: 10, backswing: 10 } }
    }),
    // 고루 조금씩 높다
    hero({
      id: 'heroBeji', no: 321, name: '베지', persona: 'beji', body: { hp: 1200, speed: 4.3, accel: 30, line: 0 }, attack: swing(65, 0.5, 24),
      // moves: 시작부터 at 스텝째에 맞는 동작들. 피해가 없는 throw 는 잡아서 다음 동작(slam)까지 등 뒤로 넘기는 것. 첫 대가 적을 붙잡아 둔다(멈칫 면역이면 안 붙잡히고 안 넘어간다)
      // reach: 이보다 멀어지면 끝. gap: 떨어지는 자리의 몸 사이. stun: 떨어진 뒤 멈칫(heavyWeight 를 넘는 무게와 영웅은 절반). end: 콤보가 끝나는 스텝(그동안 걷지도 치지도 않는다)
      skill: { id: 'combo', name: '격겜빙의', use: '붙은 적 하나를 발차기·주먹·뒤돌려차기·찍기로 잇달아 치고 업어치기로 메친다. 멈칫하면 끊긴다. 비싼 적 하나에게 붙었을 때', cast: 'target', who: 'one', range: 1.5, windup: 5, cooldown: 360, bot: { near: { reach: 1.4, least: 60 } },
        p: { moves: [{ m: 'kick', at: 6, damage: 24 }, { m: 'jab', at: 13, damage: 16 }, { m: 'cross', at: 18, damage: 16 }, { m: 'spin', at: 28, damage: 34 }, { m: 'dive', at: 44, damage: 40 }, { m: 'throw', at: 60 }, { m: 'slam', at: 70, damage: 50 }],
          end: 78, reach: 2.2, gap: 0.5, dtype: 'impact', stun: 18, heavyWeight: 6, backswing: 78 } }
    }),
    // 빠른 편이고 스킬이 자주 돈다
    hero({
      id: 'heroSakbi', no: 322, name: '삭비', persona: 'sakbi', body: { hp: 1050, speed: 5.0, accel: 34, line: 0 }, attack: swing(51, 0.5, 22),
      // dur 동안 몸(size ‰)과 무게(weight ‰)와 피해(give ‰)가 커지고 걷기가 뛰기가 된다: hop 칸까지 flight 스텝에 뛰고 rest 스텝 쉰다. least 칸보다 가까우면 걷는다
      skill: { id: 'monkey', name: '삭숭이', use: '잠깐 몸이 커지고 세지며 깡충깡충 뛰어다닌다. 병사와 눈벽을 넘어 뒷줄로 뛰어들 때', cast: 'instant', who: 'one', windup: 4, cooldown: 360, bot: { crowd: { radius: 4, reach: 7, least: 110 } },
        p: { dur: 150, give: 300, cut: 150, size: 1250, weight: 1500, hop: 3.4, least: 0.9, flight: 12, rest: 3 } }
    }),
    // 둘레 아군이 늘 조금씩 낫는다
    hero({
      id: 'heroTory', no: 323, name: '토랴몽', persona: 'tory', body: { hp: 1080, speed: 3.8 }, attack: ball(35, 5.5, 24),
      aura: { radius: 4.5, every: 30, healPermille: 8 },   // 1초마다 최대 체력의 0.8%
      skill: { id: 'mom', name: '엄마', use: '일정 시간 더 아프게 치고 빨라지고 덜 맞는다. 앞에 나서서 버틸 때', cast: 'instant', who: 'one', windup: 4, cooldown: 840, bot: { crowd: { radius: 5, reach: 7, least: 150 } },
        p: { dur: 270, give: 450, cut: 350, speedPermille: 1300 } }
    }),
    // 체력이 일곱 가운데 가장 낮고 치명타가 잦다
    hero({
      id: 'heroKim', no: 324, name: '김앗씨', persona: 'kim', body: { hp: 950, speed: 4.0 }, attack: ball(32, 6, 22),
      crit: { permille: 350, more: 700 },   // 평균 스무 번에 일곱 번, 피해 1.7배
      // 누르는 순간: 온 전장의 아군이 dur 동안 세지고 빨라지며, radius 칸 안의 적은 slowDur 동안 걸음이 slow(%) 느려지고 공격 재사용이 lag(‰) 만큼 덜 돈다
      skill: { id: 'sanabi', name: '산나비', use: '노래로 모든 아군을 잠깐 세고 빠르게 하고, 둘레의 적은 공격과 걸음을 늦춘다. 큰 싸움이 붙는 순간에', cast: 'instant', who: 'one', windup: 0, cooldown: 840, bot: { crowd: { radius: 6, reach: 6, least: 200 } },
        p: { dur: 210, give: 220, speedPermille: 1150, radius: 7, slowDur: 120, slow: 30, lag: 350 } }
    })
  ];

  U.addUnits('human', HEROES);
  if (typeof module !== 'undefined' && module.exports) module.exports = U;
  if (root) root.SnowUnits = U;
})(typeof window !== 'undefined' ? window : null);
