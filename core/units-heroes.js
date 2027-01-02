// Jury Snow! 인간 진영의 영웅 일곱 자료(docs/rts/human-names.md): 기본 영웅 하나와 이름 영웅 여섯.
// - 브라우저: <script src="core/units-human.js"> 다음에 이 파일. node: require('./units-heroes.js')
// - 부대에는 늘 hatHero 로 적는다. players[].persona 가 맞으면 엔진(battle.js 의 seated)이 자료의 seat 를 보고 그 병종으로 앉힌다
// - 스킬과 늘 있는 능력의 코드는 core/skills-heroes.js 가 이 자료를 읽어 움직인다: aura, regen, crit
// - 일곱 모두 값 1500, 부활하지 않는다(noReturn). 수치는 네 종족의 영웅 부대끼리(값 3000, 사람 손 흉내) 서로 비슷하게 이기도록 맞춘 값이다(2026-12-31). 이름 영웅의 스킬 이름과 하는 일, 시간은 사용자가 정했다. 봇은 멀쩡한 영웅을 안 노려서 승률은 거의 피해가 정한다
(function (root) {
  'use strict';

  var U = (typeof module !== 'undefined' && module.exports) ? require('./units-human.js') : root.SnowUnits;

  // 일곱이 함께 쓰는 틀. 영웅마다 다른 것만 적는다
  function hero(o) {
    var list = [o.skill].concat(o.more || []), ids = list.map(function (k) { return k.id; });   // more: 함께 지니는 다른 스킬
    var def = {
      id: o.id, no: o.no, name: o.name, tier: 3, price: 1500, hand: 3, hero: true, noReturn: true, tribe: 'human', group: 'own',
      body: Object.assign({ size: 'L', radius: 0.70, weight: 4, armor: 2, accel: 24, sight: 9, line: 1, slides: false }, o.body),
      attack: o.attack,
      skillSlots: list.length, equipped: o.persona ? ids : [ids[0]], runes: [], packs: [{ name: o.pack || list[0].name, skills: ids, runes: [null] }], skills: list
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
      id: 'hatHero', no: 318, name: '눈싸움 영웅', body: { hp: 1250, armor: 3, speed: 3.8, line: 0 }, attack: swing(80, 0.5, 24),
      // 깃발은 장판(kind hatFlag)이다. every 스텝마다 안의 아군이 give(‰) 만큼 더 아프게 치고 스킬 재사용이 clock(‰) 만큼 더 돈다. 적의 삽꾼과 제설차가 치운다
      skill: { id: 'hatFlag', name: '깃발 꽂기', use: '선 자리에 깃발을 꽂아 둘레 아군을 세게 하고 스킬을 빨리 돌린다. 싸움이 붙은 자리에서', cast: 'instant', who: 'one', windup: 9, cooldown: 750, bot: { crowd: { radius: 5, reach: 11, least: 110, pals: 2 } },
        p: { radius: 5, dur: 300, give: 330, clock: 400, backswing: 6 } },
      pack: '앞장서는 기사',
      more: [
        // 왕눈덩이: 큰 곡사 하나. 안쪽(rIn)은 제값, 바깥(rOut)은 절반이고 안쪽의 적은 밀려나며 잠깐 멈칫한다
        { id: 'giantBall', name: '왕눈덩이', use: '머리 위로 번쩍 든 커다란 눈덩이를 고른 자리에 던져 크게 치고 밀어낸다. 적이 몰렸을 때', cast: 'point', who: 'one', range: 9, windup: 14, cooldown: 390, bot: { crowd: { radius: 2.4, reach: 9, least: 130 } },
          p: { dtype: 'impact', damage: 80, flight: 26, rIn: 1.4, rOut: 2.6, knock: 1.5, stun: 12, backswing: 8 } },
        // 앞장서 돌격: 고른 쪽으로 dist 칸 달리며 몸에서 reach 칸 안에 닿은 적을 옆으로 밀친다(한 번씩). 떠나는 순간 radius 칸 안의 아군은 hasteDur 스텝 동안 걸음 ×speedPermille
        { id: 'leadCharge', name: '앞장서 돌격', use: '방패를 앞세워 고른 쪽으로 내달리며 길 위의 적을 옆으로 밀친다. 둘레의 아군도 잠깐 빨라져 뒤따른다. 다 같이 붙을 때', cast: 'dir', who: 'one', windup: 8, cooldown: 450, bot: { line: { reach: 6, half: 1.1, least: 130 } },
          p: { dist: 6, speed: 9, reach: 0.5, dtype: 'impact', damage: 56, knock: 1.5, stun: 15, radius: 5, speedPermille: 1250, hasteDur: 120, backswing: 0 } }
      ]
    }),
    // 아주 빠르고 평타는 약하다. 맞아 주면서 비대위의 토끼로 되받아친다
    hero({
      id: 'heroUju', no: 319, name: '우주리', persona: 'uju', body: { hp: 1200, speed: 7.3, accel: 40, line: 0 },
      attack: { kind: 'melee', dtype: 'impact', damage: 37, range: 0.5, cooldown: 24, windup: 5, backswing: 6, acquire: 7, prefer: 'near', onHit: { knock: 0.2, stun: 4 } },
      regen: { every: 30, permille: 8 },   // 1초마다 최대 체력의 0.8%. 새싹의 뿌리(6~10‰)와 봄비(18‰)보다 작다
      // dur 동안 cut(‰) 만큼 덜 맞는다. 때린 적이 몸 가장자리에서 reach 칸 안이면 쉬지 않는 토끼 하나가 fly 스텝 뒤에 친다. 그 토끼는 rest 스텝을 쉰다
      skill: { id: 'escort', name: '비대위', use: '회색 토끼 여섯이 둘레를 지킨다. 덜 맞고, 가까이서 때린 적을 되받아친다. 적 한가운데서 맞아 줄 때', cast: 'instant', who: 'one', windup: 4, cooldown: 780, bot: { crowd: { radius: 3, reach: 3.5, least: 120 } },
        p: { dur: 240, cut: 500, count: 6, reach: 5, rest: 46, fly: 6, dtype: 'impact', damage: 33, knock: 0.6, stun: 6 } },
      more: [
        // 용기의 물약: dur 동안 걸음 ×speedPermille, 공격 재사용이 haste(‰) 만큼 더 돌고, cut(‰) 만큼 덜 맞는다(dur 과 cut 은 사용자가 정한 값)
        { id: 'bravePotion', name: '용기의 물약', use: '파랗고 투명한 물약을 마셔 한동안 빨리 걷고 빨리 치고 덜 아프게 맞는다. 적 한가운데로 뛰어들기 앞서', cast: 'instant', who: 'one', windup: 9, cooldown: 750, bot: { crowd: { radius: 3, reach: 6, least: 120 } },
          p: { dur: 300, speedPermille: 1400, haste: 380, cut: 200 } },
        // 안티프리즈: dur 동안 느려짐·시림·눈투성이가 안 걸리고(걸려 있던 것도 풀린다) 눈폭풍 속에서도 안 아프다
        { id: 'antifreeze', name: '안티프리즈', use: '한동안 추위를 타지 않는다. 느려지지도 얼지도 않고 눈보라 속도 걸어 다닌다. 눈보라로 돌아가 뒤를 칠 때', cast: 'instant', who: 'one', windup: 4, cooldown: 600, bot: { cold: true },
          p: { dur: 300 } }
      ]
    }),
    // 둘레 버프. 곁의 아군(자신 포함)이 늘 조금 세고 빠르다
    hero({
      id: 'heroDanmi', no: 320, name: '단미', persona: 'danmi', body: { hp: 1080, speed: 4 }, attack: ball(62, 6, 24),
      aura: { radius: 5.5, give: 350, speedPermille: 1110 },
      // 겨눈 쪽으로 길이 len, 너비 width 의 띠. lead 스텝 뒤부터 rows 줄이 every 스텝마다 앞에서 차례로, 한 줄에 양옆으로 side 칸 벌어진 둘씩 떨어진다. lock 스텝 안에는 한 적이 한 번만 맞는다
      skill: { id: 'chestnut', name: '단밤투하', use: '고른 쪽의 넓은 띠에 밤이 앞에서부터 차례로 떨어진다. 줄지어 오거나 자리 잡은 적에게', cast: 'dir', who: 'one', windup: 8, cooldown: 480, bot: { line: { reach: 16, half: 2.2, least: 160 } },
        p: { len: 16, width: 4.8, lead: 18, rows: 9, every: 4, side: 1.1, rIn: 0.7, rOut: 1.3, lock: 9, dtype: 'impact', damage: 105, knock: 0.6, stun: 10, backswing: 10 } },
      more: [
        // 겉날개: 고른 자리로 초당 fly 칸씩 난다(병사·눈벽·바위를 넘는다). 나는 동안 이동 명령으로 방향을 바꿀 수 있고, 닿거나 dur 이 지나면 내려앉는다. 나는 동안은 던지지 못한다(dur 과 재사용은 사용자가 정한 값)
        { id: 'elytra', name: '겉날개', use: '등에 겉날개를 달고 아주 먼 자리까지 단숨에 날아간다. 나는 동안에도 이동 명령으로 방향을 바꾼다. 멀리 돌아가 뒷줄을 치거나 위험할 때 빠질 때', cast: 'point', who: 'one', range: 36, clamp: true, windup: 6, cooldown: 300, bot: { travel: { far: 12 } },
          p: { dur: 90, fly: 12 } },
        // 큰언니: radius 칸 안의 적을 hold 스텝 동안 멈춰 세운다. 맞은 적은 바로 깨어난다(hold 와 깨어남은 사용자가 정한 값)
        { id: 'bigSister', name: '큰언니', use: '평화를 불러 둘레의 적을 잠시 멍하니 멈춰 세운다. 한 대라도 맞으면 바로 깨어난다. 몰려드는 적을 끊거나 한쪽부터 잡을 때', cast: 'instant', who: 'one', windup: 10, cooldown: 420, bot: { crowd: { radius: 6, reach: 6, least: 250 } },
          p: { radius: 9.5, hold: 60, backswing: 6 } }
      ]
    }),
    // 고루 조금씩 높다
    hero({
      id: 'heroBeji', no: 321, name: '베지', persona: 'beji', body: { hp: 1200, speed: 4.5, accel: 30, line: 0 }, attack: swing(44, 0.5, 24),
      // moves: 시작부터 at 스텝째에 맞는 동작들. 피해가 없는 throw 는 잡아서 다음 동작(slam)까지 등 뒤로 넘기는 것. 첫 대가 적을 붙잡아 둔다(멈칫 면역이면 안 붙잡히고 안 넘어간다)
      // reach: 이보다 멀어지면 끝. gap: 떨어지는 자리의 몸 사이. stun: 떨어진 뒤 멈칫(heavyWeight 를 넘는 무게와 영웅은 절반). end: 콤보가 끝나는 스텝(그동안 걷지도 치지도 않는다)
      skill: { id: 'combo', name: '격겜빙의', use: '붙은 적 하나를 발차기·주먹·뒤돌려차기·찍기로 잇달아 치고 업어치기로 메친다. 멈칫하면 끊긴다. 비싼 적 하나에게 붙었을 때', cast: 'target', who: 'one', range: 1.5, windup: 5, cooldown: 315, bot: { near: { reach: 1.4, least: 60 } },
        p: { moves: [{ m: 'kick', at: 6, damage: 24 }, { m: 'jab', at: 13, damage: 16 }, { m: 'cross', at: 18, damage: 16 }, { m: 'spin', at: 28, damage: 34 }, { m: 'dive', at: 44, damage: 40 }, { m: 'throw', at: 60 }, { m: 'slam', at: 70, damage: 50 }],
          end: 78, reach: 2.2, gap: 0.5, dtype: 'impact', stun: 18, heavyWeight: 6, backswing: 78 } },
      more: [
        // 강림: 화면 밖까지 뛰어올라 flight 스텝 뒤 고른 자리에 떨어진다. 안쪽(rIn)은 제값, 바깥(rOut)은 절반. 뜬 동안은 안 맞는다. 떨어질 자리는 적에게도 보인다
        { id: 'descend', name: '강림', use: '하늘 높이 뛰어올랐다가 고른 자리로 내리꽂혀 넓고 세게 친다. 떨어질 자리는 적에게도 보인다. 발이 묶였거나 뭉친 무리에게', cast: 'point', who: 'one', range: 13, clamp: true, windup: 8, cooldown: 720, bot: { crowd: { radius: 4.5, reach: 13, least: 200 } },
          p: { flight: 37, rIn: 2.7, rOut: 4.8, dtype: 'impact', damage: 105, stun: 28, edgeKnock: 2.3, edgeStun: 11, backswing: 12 } },
        // 번개: 고른 자리에 dur 동안 먹구름(장판)을 띄운다. every 스텝마다 안의 적 하나를 골라 치고 splash 칸 안의 적도 함께 맞는다
        { id: 'thunder', name: '번개', use: '고른 자리에 번개구름을 불러 아래의 적에게 번개를 잇달아 내리친다. 구름은 적에게도 보인다. 자리를 지키는 무리에게', cast: 'point', who: 'one', range: 10, windup: 9, cooldown: 600, bot: { crowd: { radius: 3, reach: 10, least: 160 } },
          p: { radius: 3, dur: 120, splash: 0.9, dtype: 'impact', damage: 16, stun: 5, backswing: 6 } }
      ]
    }),
    // 빠른 편이고 스킬이 자주 돈다
    hero({
      id: 'heroSakbi', no: 322, name: '삭비', persona: 'sakbi', body: { hp: 1050, speed: 5.2, accel: 34, line: 0 }, attack: swing(62, 0.5, 22),
      // dur 동안 몸(size ‰)과 무게(weight ‰)와 피해(give ‰)가 커지고 걷기가 뛰기가 된다: hop 칸까지 flight 스텝에 뛰고 rest 스텝 쉰다. least 칸보다 가까우면 걷는다
      skill: { id: 'monkey', name: '삭숭이', use: '잠깐 몸이 커지고 세지며 깡충깡충 뛰어다닌다. 병사와 눈벽을 넘어 뒷줄로 뛰어들 때', cast: 'instant', who: 'one', windup: 4, cooldown: 360, bot: { crowd: { radius: 4, reach: 7, least: 110 } },
        p: { dur: 195, give: 500, cut: 320, size: 1400, weight: 1700, hop: 4.6, least: 0.9, flight: 12, rest: 3 } },
      more: [
        // 시그댄스: dur 동안 제자리에서 춤춘다(걷지도 치지도 않는다). 춤추는 동안 radius 칸 안에 있던 아군은 그 뒤로 heat 스텝 동안 공격 재사용이 haste(‰) 만큼 더 돈다(heat 은 사용자가 정한 값). 이동 명령이나 멈칫에 춤이 그친다
        { id: 'sigDance', name: '시그댄스', use: '제자리에서 신나게 춤을 춰 둘레 아군을 후끈하게 만든다. 후끈한 아군은 춤이 끝난 뒤에도 한동안 더 빨리 던지고 친다. 우리 줄 한가운데에서', cast: 'instant', who: 'one', windup: 6, cooldown: 620, bot: { crowd: { radius: 6, reach: 9, least: 150, pals: 5 } },
          p: { dur: 90, heat: 300, radius: 6.5, haste: 800 } },
        // 이끼야: 선 자리에 dur 동안 네잎클로버 밭(장판)을 깐다. 안의 아군은 give(‰) 만큼 더 아프게 친다
        { id: 'cloverField', name: '이끼야', use: '둘레에 초록 네잎클로버 밭을 넓게 깐다. 밭 위의 아군은 더 아프게 친다. 싸울 자리를 정했을 때', cast: 'instant', who: 'one', windup: 9, cooldown: 620, bot: { crowd: { radius: 6, reach: 9, least: 150, pals: 5 } },
          p: { radius: 6.5, dur: 300, give: 430, backswing: 6 } }
      ]
    }),
    // 둘레 아군이 늘 조금씩 낫는다
    hero({
      id: 'heroTory', no: 323, name: '토랴몽', persona: 'tory', body: { hp: 1080, speed: 4 }, attack: ball(38, 5.5, 24),
      aura: { radius: 5.5, every: 30, healPermille: 16 },   // every 스텝마다 최대 체력의 healPermille(‰)
      skill: { id: 'mom', name: '엄마', use: '일정 시간 더 아프게 치고 빨라지고 덜 맞는다. 앞에 나서서 버틸 때', cast: 'instant', who: 'one', windup: 4, cooldown: 750, bot: { crowd: { radius: 5, reach: 7, least: 150 } },
        p: { dur: 270, give: 450, cut: 350, speedPermille: 1300 } },
      more: [
        // 수박아: 수박이 dur 동안 커다란 아이가 되어 스스로 싸운다. 가까운 적에게 걸어가(speed) every 스텝마다 앞을 크게 휩쓴다(radius). 아이는 안 맞는다. 적이 없으면 토랴몽을 따라다닌다
        { id: 'melonKid', name: '수박아', use: '들고 있던 수박이 수박껍질 모자를 쓴 커다란 아이로 변해 한동안 함께 싸운다. 앞줄이 모자랄 때', cast: 'instant', who: 'one', windup: 12, cooldown: 900, bot: { crowd: { radius: 4, reach: 9, least: 120 } },
          p: { dur: 300, speed: 5.4, size: 0.8, seek: 12, reach: 0.6, radius: 1.3, windup: 9, every: 30, dtype: 'impact', damage: 37, knock: 1.2, stun: 9, backswing: 6 } },
        // 언니같은 막내: dur 동안 늘 있는 치유(aura)의 넓이가 아홉 배(반지름 wide 배)가 된다(dur 과 아홉 배는 사용자가 정한 값)
        { id: 'wideCare', name: '언니같은 막내', use: '한동안 둘레를 낫게 하는 힘이 훨씬 멀리까지 닿는다. 아군이 넓게 퍼져 다쳤을 때', cast: 'instant', who: 'one', windup: 4, cooldown: 900, bot: { crowd: { radius: 6, reach: 12, least: 150, pals: 4 } },
          p: { dur: 450, wide: 3 } }
      ]
    }),
    // 체력이 일곱 가운데 가장 낮고 치명타가 잦다
    hero({
      id: 'heroKim', no: 324, name: '김앗씨', persona: 'kim', body: { hp: 950, speed: 4.2 }, attack: ball(52, 6, 22),
      crit: { permille: 420, more: 800 },   // 평균 다섯 번에 두 번 남짓, 피해 1.8배(더하는 피해의 상한 bonusMax 와 같다. 더 적어도 안 늘어난다)
      // 누르는 순간: 온 전장의 아군이 dur 동안 세지고 빨라지며, radius 칸 안의 적은 slowDur 동안 걸음이 slow(%) 느려지고 공격 재사용이 lag(‰) 만큼 덜 돈다
      skill: { id: 'sanabi', name: '산나비', use: '노래로 모든 아군을 잠깐 세고 빠르게 하고, 둘레의 적은 공격과 걸음을 늦춘다. 큰 싸움이 붙는 순간에', cast: 'instant', who: 'one', windup: 0, cooldown: 840, bot: { crowd: { radius: 6, reach: 6, least: 200 } },
        p: { dur: 210, give: 220, speedPermille: 1150, radius: 7, slowDur: 120, slow: 30, lag: 350 } },
      more: [
        // 총잡이: 보이는 적이면 어디에 있든 겨눈다. windup 동안 겨눈 줄이 적에게도 보이고, 바위와 눈벽에 막힌다. 맞으면 최대 체력의 permille(‰)이 깎인다(절반은 사용자가 정한 값)
        { id: 'gunslinger', name: '총잡이', use: '저격총을 꺼내 보이는 적이면 아무리 멀어도 겨눈다. 맞은 적은 온 체력의 절반이 깎인다. 바위와 눈벽에는 막힌다. 영웅이나 큰 병사에게', cast: 'target', who: 'one', range: 200, windup: 33, cooldown: 720, bot: { near: { reach: 200, least: 90 } },
          p: { dtype: 'impact', damage: 1, permille: 500, backswing: 12 } },
        // 계획적: radius 칸 안의 아군(자신은 빼고)의 스킬 재사용을 모두 없앤다
        { id: 'allPlanned', name: '계획적', use: '넓은 둘레의 아군이 스킬을 바로 다시 쓸 수 있게 한다. 자신은 빠진다. 다 같이 스킬을 쏟아부은 바로 뒤에', cast: 'instant', who: 'one', windup: 9, cooldown: 720, bot: { crowd: { radius: 7, reach: 12, least: 110, pals: 4 } },
          p: { radius: 9, backswing: 6 } }
      ]
    })
  ];

  U.addUnits('human', HEROES);
  if (typeof module !== 'undefined' && module.exports) module.exports = U;
  if (root) root.SnowUnits = U;
})(typeof window !== 'undefined' ? window : null);
