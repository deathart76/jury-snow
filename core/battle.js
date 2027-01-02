// Jury Snow! 전투 엔진(화면 없음). 규칙은 docs/rts/rules.md, 수치는 core/units.js 만 본다.
// - 브라우저: <script src="core/units.js"> 다음에 <script src="core/battle.js"> → window.SnowBattle
//   node: require('./core/battle.js')
// - 화면, DOM, 시계, Math.random 을 쓰지 않는다. 사칙연산과 제곱근만 쓴다. 같은 설정과 같은 명령이면 같은 결과가 나온다.
//
// ■ 만들기
//   const b = SnowBattle.create({
//     players: [                                   // 최대 4명, 한 사람 최대 50개체(칸 5개)
//       { team: 0, slots: [{ unit: 'thrower', count: 12, skills: ['고른 스킬 id', ...] (안 적으면 기본 장착. 병종의 skillSlots 개까지. 하나면 skill: 'id' 로도 된다), auto: ['저절로 쓸 스킬 id', ...](안 적으면 저절로 쓰는 스킬 전부), runes: [고유 룬 id 또는 null, 공통 룬 id 또는 null] }, ...], buff: { kind: 'strong'|'tough'|'both', tier: 1 } },
//       { team: 1, slots: [...], persona: 'uju' }   // persona: 기본 영웅(hatHero) 칸을 이름 영웅으로 바꿔 앉힌다(core/units-heroes.js). 모르는 값이면 기본 영웅
//     ],
//     field: 'open' | 'choke' | { w, h, camps: [[x,y]...], flag: [x,y], rocks: [{x0,y0,x1,y1}] },
//     rules: { storm, flag, guide, steal, reserve, autoReserve, fog, pile, hill, lastStand, matchSteps, items },  // 켜고 끄기. 안 적으면 units.js 의 기본값
//     army: 'small' | { seed, maxUnits, slots },   // 부대 제한. 안 적으면 기본(3000눈, 50명, 5칸). 'small' = 1000눈, 30명, 3칸
//     jitter: 시드(정수),       // 시작 자리를 조금 흔든다(시험용). 없으면 안 흔든다
//     data: { RULES, UNITS },   // 수치를 바꿔 시험할 때만
//     anyArmy: true,            // 시험·측정용: 부대 검사(돈, 개체 수, 칸, 중복)를 건너뛴다. 게임에서는 쓰지 않는다
//     drafts: true,             // 시험용: 공개 전(draft)인 이름 영웅도 players[].persona 로 앉힌다. 게임에서는 쓰지 않는다
//     events: true              // false 면 사건을 모으지 않는다(많이 돌릴 때)
//   });
//   부대가 규칙에 어긋나면(시드머니 초과, 개체 초과, 칸 초과, 영웅 둘, 없는 스킬이나 룬, 잘못된 수) 한국어 예외가 난다. 버프 값도 돈에 넣는다.
//   미리 보려면 SnowBattle.checkArmy({ slots, buff }, { RULES, UNITS }?, 부대 제한?) → 문제 설명 글 또는 ''. 제한 숫자는 SnowBattle.armyLimits(부대 제한?) → { seed, maxUnits, slots }
// ■ 돌리기: b.step() 한 번이 1/30초. b.over 가 참이면 끝.
//     b.result = { winner: 편 번호 또는 -1(비김), reason: 'wipe'|'heroOnly'(영웅이 남았거나 부활이나 등장을 기다리지만 병사가 없어 졌다)|'flag'|'time'|'both', byStorm: 마지막 유닛을 눈폭풍이 쓰러뜨렸나, step }
// ■ 명령: b.command({ player, type, ... }) → 다음 step() 에 들어간다. 모두 b.log 에 { step, ... } 로 남는다.
//     units: [유닛 번호...] 또는 slots: [칸 번호...]. 둘 다 없으면 그 사람의 눈사람 전부(길잡이 펭귄은 번호로만 고른다)
//     move {x,y} / amove {x,y} / attack {target} 또는 {wall} / stop / hold / spread / gather
//     skill {skill: '스킬 id'(안 적으면 유닛마다 첫 번째 스킬), x,y | target, slot?} / autoSkill {on, skill?(안 적으면 그 칸의 자동 스킬 전부)} / reserve {slot}      queue: true 면 뒤에 줄 세운다(최대 5)
//     follow {target}: 같은 편 병사를 따라간다(가는 동안 싸우지 않는다). 그 병사가 쓰러지면 그 자리에 선다. queue 를 듣는다. u.order = { type:'follow', target }
//     skill 에 queue: true 를 주면 앞 명령 뒤에 세운다. u.queue 와 u.order 에 { type:'cast', skill, x, y, target(없으면 -1) } 로 보인다. 차례가 왔을 때 쓸 수 없으면 건너뛰고 다음으로 간다. 하던 일이 없으면 바로 쓴다
//     patrol {x,y}: 지금 자리와 찍은 자리를 오간다. 가다가 적을 만나면 어택땅처럼 싸운다. u.order = { type:'patrol', x, y(지금 가는 끝), bx, by(다른 끝) }
//     move 는 가는 동안 싸우지 않는다. hold 는 쫓지 않고 사거리 안의 적만 친다. stop 은 그 자리에서 스스로 싸운다(7칸까지 쫓았다 돌아온다)
//     drive {dx,dy}: 전장 좌표의 방향으로 계속 간다(길이는 상관없다). 방향이 바뀔 때만 보내면 된다. {dx:0,dy:0} 이면 선다(idle, 스스로 싸운다)
//       같은 유닛들에게 다시 보내면 서로의 자리를 그대로 지킨다. 멈춤은 지금 몰리고 있는 유닛에게만 듣는다(그 사이 attack 등을 받은 유닛은 그대로).
//       queue 는 듣지 않는다. 모는 중인 유닛은 u.order.type === 'drive', 방향은 u.order.group.dx, dy
//   다시 돌리기: SnowBattle.replay(설정, b.log, 스텝 수)
// ■ 매 스텝 읽는 상태(읽기만 한다)
//   b.units[번호]: { id, owner, team, slot, type, x, y, vx, vy, fx, fy(바라보는 단위 벡터), r, hp, maxHp(10배 정수), alive,
//     act: ''|'windup'|'back', actKind: 'atk'|'alt'|'skill', actT(남은 스텝), actDur, actTarget, fuse(폭죽 심지 남은 스텝, 음수면 안 붙음),
//     stun, immune, slow(%), slowT, reveal, chill, pile, tired, rp(썰매 단계: run/line/return/rest), order, job, cd,
//     skills(들고 온 스킬들), cds(스킬마다 남은 재사용 스텝, skills 와 같은 차례), cast(지금 쓰는 중이거나 쓰러 가는 스킬. 없으면 null), skill·skillCd(첫 번째 스킬과 그 재사용),
//     stealth: { on, t, cd } | null, guide, ... }
//   b.pose(u) → { clip, k(0~1 진행도), winded }   화면 동작 고르기용. clip 이 'slide' 면 펭귄 스파이가 배로 미끄러지는 중(평소의 빠른 이동),
//     winded 가 참이면 은신이 풀린 직후라 느려진 동안(이때 이동은 'walk'. 남은 스텝은 u.winded)
//     clip: dead/stun/fuse/slide/walk/idle, atk·alt·skill 뒤에 -windup·-back, sled-run·line·return·rest
//   b.shots(날아가는 눈덩이), b.shells(곡사: 떨어질 자리 x,y, 남은 t), b.balls(째깍 눈덩이), b.walls(눈벽), b.flares
//   b.shots 의 kind: ball(유도) | packed | pierce(꿰뚫는 고드름, 여럿을 지나간다) | hook(낚싯줄 끝)
//   b.shells 의 kind: shell(눈대포) | bigBall | boulder(투석기) | bigBoulder. boulder 둘은 open: true 라 떨어질 자리(x, y, rOut)가 안개 속이어도 양쪽 모두에게 보인다
//     날아가는 바위의 자리 = (sx, sy) 에서 (x, y) 로 진행도 1 - t/dur. 상대 것의 쏜 자리(sx, sy)는 화면에 드러내지 말 것(마지막 구간만, 또는 보이는 자리에 왔을 때만 그린다)
//   b.pits(눈구덩이): { id, x, y, r, owner, team, open(드러났나), born, until, fill(메워진 정도 0~1) }. 숨은 것은 b.pitSeen(편, 구덩이) 가 참일 때만 그린다
//   b.lines(낚싯줄): { id, src(던진 유닛), team, x, y(갈고리 끝), back(감는 중), to(걸린 유닛 또는 -1), t, dur(감는 시간) }
//   b.rollers(구르는 눈덩이): { id, x, y, dx, dy, gone(굴러온 거리), dist(끝 거리), speed, r(지금 반지름), owner, team, src }
//   병종별 상태: u.siege(투석기) = { st: ''(접힘)|'deploy'(펴는 중)|'set'(자리 잡음)|'pack'(접는 중), t(남은 스텝) }, 아니면 null
//     u.beat(돌격 가락을 치는 남은 스텝. 북치기 자신. 그동안 제자리), u.drumT(돌격 가락을 받은 남은 스텝. 받은 유닛마다), u.drumBar(이 스텝까지 다시 못 받음), u.snowT(함박눈을 받는 남은 스텝), u.blizT(눈보라를 뿜는 남은 스텝)
//     u.pitIn(들어가 있는 구덩이 번호 또는 -1), u.shotSlow(썰매개 기수: 쏜 뒤 느린 남은 스텝), u.air(눈토끼 영웅이 공중에 있나), u.hero(영웅인가)
//     영웅의 내려앉을 자리 = 선딜 중 u.job.x, y / 공중에서는 u.x + u.forced.dx * u.forced.left (y 도 같다). 굴리기·낚싯줄·꿰뚫는 고드름의 방향 = 선딜 중 u.fx, fy
//     pose 의 clip 에 더해진 것: 'deploy' 'deployed' 'pack'(투석기. 쏘는 동안은 atk-windup 등이고 u.siege.st 는 'set'), 'skill-air'(덮치기·깡충 뛰는 동안)
//   b.prints(발자국: { x, y, team, born, until }. 상대에게는 b.printSeen(편, 발자국) 이 참인 동안만 보인다)
//   b.storm() → { x, y, r, permille, next: null | { r, from, to } }   눈폭풍의 안전한 원과 다음 원(모두에게 보인다)
//   b.events: 이번 스텝의 사건 [{ k: 'shot'|'lob'|'hit'|'die'|'heal'|'ram'|'ramStop'|'boom'|'whiff'|'stun'|'covered'|'skill'|'spray'|'fuse'
//     |'pit'(생김·사라짐은 on, 숨은 것을 파면 skill 사건만)|'trap'(빠짐: id, pit)|'sweep'|'burst'(id, r)|'rollEnd'|'siege'(id, on)|'find'(영웅 id 가 숨은 스파이 to 를 찾음)|'appear'(영웅이 다시 나옴)
//     |'hand'(손으로 쓴 기술이 나감: id, skill)|'plant'|'tick'|'defuse'|'wall'|'wallHit'|'stealth'|'sprinkle'|'flare'|'reserve'|'order'|'storm'|'end', ... }]
//   사건 { k: 'beat', what, id(북치기), team, x, y, r(닿는 거리), ... }: 돌격 가락 하나는 ready → on → (cut →) end 로 간다
//     ready: 예고 시작. t(켜질 때까지 스텝) / on: 켜짐. ids(받은 유닛 번호들. 비면 아무도 못 받음), dur
//     cut: 끊김. left(받은 유닛에게 남는 스텝), early(참이면 예고 중에 끊겨 켜지지도 않음: 이때는 end 가 없다)
//     end: 끝남. n(받은 수), hits(받은 유닛이 적을 때린 수), miss(참이면 헛침: 받은 유닛이 한 번도 적을 못 때림), cut(끊겨서 끝났나)
//   사건 { k: 'wind', what, id, team, x, y, dx, dy(뿜는 쪽 단위 벡터), len(유닛 가운데부터의 길이), width }: 눈보라. ready(예고 시작, t) → on(뿜기 시작, dur) → end(cut 이 참이면 예고 중에 끊겼거나 쓰러짐)
//     뿜는 동안 방향은 지금 적을 따라 돈다. 사건 'spray' 마다 그때의 dx, dy, len, width 가 있다
//   사건 'sprinkle'(함박눈이 내리기 시작)에는 r, dur, ids(받은 유닛). 사건 'spray' 의 len·width 는 눈보라 동안 커진다
//   b.gauge[편](깃발), b.piles[사람](남은 눈더미, 10배 정수), b.stats[사람][병종]
//     도운 몫의 장부(판정에는 안 쓴다): lent(가락과 기 꺾는 북 덕에 더 나간 피해. 가락의 몫은 받은 병사가 준 피해 × 줄어든 재사용의 비율이라 어림), guard(기 꺾는 북·대장 토끼·눈벽이 막아 준 피해),
//     heal(고친 양), hold(적을 멈칫시킨 스텝), slow(적을 느리게 한 스텝 × 느려진 비율), took(받은 피해), beats(친 가락), miss(헛친 가락), glooms(친 기 꺾는 북)
// ■ 편별 시야: b.visible(편, 유닛) / b.observe(사람) → 그 편에게 보이는 것만 담은 관측(자동 지휘와 화면이 함께 쓴다)
//   관측의 shells·walls 에서 상대 것은 그 자리가 우리 편 시야 안일 때만 들어 있고(b.seesPoint(편, x, y)), 상대 포탄에는 쏜 자리와 쏜 유닛이 없다
//   관측의 pits 는 보이는 구덩이만, rollers 는 시야 안의 것만, shells 의 boulder·bigBoulder 는 안개 속이어도 모두 들어 있다
// ■ 방향 스킬(cast 'dir': 굴리기, 긴 낚싯줄, 꿰뚫는 고드름)은 skill {x,y} 의 그 점 쪽으로 나간다. 거리는 상관없다(걸어가지 않는다)
// ■ 눈토끼 영웅(rules.md 13.8절): 한 사람에 한 마리, 영웅만 있는 부대는 못 만든다(checkArmy 가 까닭을 돌려준다). 병사(영웅과 길잡이를 뺀 유닛)가 없고 들어올 예비대도 없는 편은 바로 진다
//   영웅은 처음에 없고 첫 예비대로 온다(RULES.reserve.heroWave). 그 무리는 다른 부대의 첫 무리보다 일찍 온다(heroStep). 오기 전에는 b.reserves 에 unit 'rabbitHero' 로 들어 있고 b.heroes() 에는 없다
//   b.heroes() → [{ id, owner, team, alive, wait(부활까지 남은 스텝. 살아 있거나 부활이 없으면 0), total(부활에 걸리는 스텝), canReturn(부활을 기다리는 중) }]
//   b.skillState(사람, 유닛 번호 배열?) → 칸마다 스킬마다 한 줄 [{ slot(길잡이는 -1), unit, skill, name, ready(지금 쓸 수 있는 수), count(그 스킬을 든 수), wait(가장 먼저 되는 유닛의 남은 스텝, 0 이면 준비됨), cooldown, canAuto, auto }]
//   b.autoOn(사람, 칸, 스킬 id) → 자동으로 쓰는지. players[].auto[칸] 은 그 칸에서 하나라도 켜져 있으면 true
//   b.aims() → 한 적을 겨누는 스킬(큰 고드름, 약점 고드름) [{ id(쏘는 유닛), team, skill, target, x, y, range, t(남은 스텝), dur }]. 관측의 aims 에는 우리가 겨눈 것과 우리를 겨눈 것만 있다
//   사건 { k: 'no', player, skill, why }: 스킬 명령을 거절함(쿨타임을 안 쓴다). why: 'cool' 준비된 사람이 없다 | 'empty' 닿을 상대가 하나도 없다(북 둘) | 'busy' 곁에서 이미 돌격 가락을 치려는 중이다
//   u.dreadN(기가 꺾인 겹 수. 0 이면 안 걸림), u.dread(가장 오래 남은 겹의 남은 스텝), u.dreads([{ until, by, p }] 끝나는 차례), u.dreadP(모두 합친 수치: takePermille, givePermille, speedPermille)
//   사건 { k: 'gloom', what, ... }: 기 꺾는 북. ready(예고 시작: id 북치기, team, x, y, r, t) → on(걸림: list [{ id: 적, n: 이제 몇 겹 }], dur. list 가 비면 헛침) 또는 cut(예고 중에 끊겨 안 걸림)
//     less(겹이 줄어듦): to(적), n(남은 겹), why('time' 시간이 다 됨 | 'heal' 눈붙이가 털어 줌). 약점 고드름의 추가 피해는 hit 사건의 how 가 'weak'
//   고르는 스킬은 slots[].skills 로: 저격수 'pierce' | 'weakIcicle', 북치기 'dreadDrum'. 같은 병종을 두 칸에 넣어 다르게 꾸며도 된다(영웅은 모든 칸을 합쳐 한 마리)
//   SnowBattle.choices(병종 id) → 지금 고를 수 있는 것 { skillSlots, skills: [{ id, name, cast, auto, cooldown }], own·common: [{ id, name, use(한 줄 말), kind('own'|'common'), group, color('red'|'blue'|'green'), good(세다), bad(약하다) }], packs: [{ name, skills, runes }](첫째가 기본값) }
//   엔진은 안 적은 것을 채우지 않는다: 스킬은 equipped, 룬은 없음. 기본 묶음을 끼우는 것은 화면의 일이다
//   뒷발차기 명령은 target 과 함께 날려 보낼 자리 x, y 를 보낸다(없으면 바깥쪽)
//   b.runeState(u) → 룬마다 { id, name, on(지금 듣나: 첫눈·얼음 껍질의 준비, 숨 고르기, 외톨이), n(목덜미 물기의 쌓인 수) }. b.now - u.guardT <= 1 이면 대장 토끼 곁
//   사건 { k: 'shellBreak', id }(얼음 껍질이 깨짐), { k: 'hot', id }(첫눈 공격이 나감). shots 의 kind 'kick' 은 눈덩이 차기, hit 의 how 'spike' 는 가시 방패, pits 의 p.only 'L' 은 큰 발 덫
//   b.castStats[사람][칸] = { 스킬 id: 나간 횟수 }(끊긴 것은 뺀다. 한 번도 안 나간 스킬은 없다). 다시 뭉치는 눈으로 되살아난 병사 수는 b.players[사람].again
//   reserve 사건의 early: 전장의 병사가 모두 쓰러져 앞당겨 왔으면 참
//   b.runeStats[사람][칸] = { 룬 id: { n: 발동 수, dmg: 룬이 더한 피해, cut: 룬이 막은 피해, slow, push, stun } }(1배 수치. 판정에는 안 쓴다. 한 번도 안 나간 룬은 없다)
//     dmg: 첫눈(겨눈 적 기준), 꼬리 물기, 뒷줄 사냥꾼(앞줄을 물면 줄어 음수가 될 수 있다), 목덜미 물기, 가시 방패. cut: 얼음 껍질, 대장 토끼, 두꺼운 털(약점 고드름의 비율 피해). 수치만 바꾸는 룬은 기본 공격마다 n 만
//     slow(스텝): 발 묶는 고드름이 늘린 느려진 시간, 눈 범벅꾼이 쌓아 멈칫시킨 시간. push(번): 밀어붙이기에 정말 밀려난 수. stun(스텝): 촘촘한 덫·큰 발 덫이 묶은 시간
//   사건 { k: 'rune', rune, id(룬을 낀 유닛), to(맞은 유닛, 없으면 -1) }: 꼬리 물기(덤이 붙음), 대장 토끼(to 가 덜 아프게 맞음. 맞은 유닛마다 0.5초에 한 번까지), 밝은 눈(숨은 스파이를 찾음), 두꺼운 털(줄임)
//   b.slams() → 내려찍기 예고 [{ id(영웅), team, x, y, rIn, rOut, t(남은 스텝), dur }]. 선딜 시작부터 떨어질 때까지, 안개 속이어도 모두에게 보인다
// ■ 체력: 전장의 최대 체력 = body.hp × RULES.num.unitHpPermille ÷ 1000(지금 2.5배). u.maxHp 를 읽으면 이미 곱해져 있다(10배 정수)
// ■ 예비대(rules.md 15.5절): 엔진이 저절로 나누고 부른다. 부대는 count 만 적으면 된다. 시작 때 칸마다 30%(반올림, 적어도 1명)가 나오고, 나머지는 칸 차례로 48초, 138초, 228초에 캠프에 나타난다
//   전장에 병사가 없으면 다음 무리 하나가 바로 온다(그다음 무리는 거기서 90초 뒤). 영웅은 나누지 않는다. slots 에 reserve 를 직접 적으면 그 수를 남긴다(시험용)
//   명령 { type: 'reserve', player, slot } → 다음 무리에 그 칸의 병사를 먼저 부른다(leadWave. 무리의 값과 때는 그대로). 고른 칸은 b.players[사람].lead, 없으면 -1. 사건 { k: 'lead', player, slot }(제 것만 보일 것)
//   b.reserves(사람) → 앞으로 올 무리 [{ wave(몇째 무리), slot, unit, count, wait(나타날 때까지 남은 스텝) }], 가까운 차례부터. 없으면 []. 상대 것은 숨은 정보이니 화면에 내지 않는다. 관측에도 reserves 로 들어 있다(자기 것만)
//   온 무리: 본대가 캠프에서 12칸보다 먼 곳에 있거나 그리로 가는 중이면 그곳으로 어택땅, 아니면 캠프에서 기다린다. 캠프가 눈폭풍 원 밖이면 원 안으로 간다. 이 이동은 b.log 에 남지 않는다
//   사건 { k: 'reserve', player, n(온 수), list: [{ slot, unit, count }], slot, unit(list 의 첫 줄), ids: [온 유닛 번호], join: 합류하러 갔나, at: 본대의 뒤에서 나왔으면 { x, y, rear: true }, 캠프에 적이 많아 옆에서 나왔으면 { x, y }, 캠프면 null }. 아직 안 온 유닛도 b.units 에 있다(alive: false, inReserve: true)
// ■ 맵 아이템(rules.md 15.7절, 수치는 RULES.items): jitter(전투 시드)가 있는 판에만 나온다. rules.items 로 끄고 켠다
//   b.items: [{ id, kind(땅에 닿기 전 null, 물음표 상자는 집을 때까지 'dud'), x, y, landAt, goneAt, take: { player, from } | null }]. 한 번에 하나. 모두에게 보인다. 관측의 items 도 같다
//     kind: cocoa | clock | star | skates | snowman | letter | blizzard | dud. 집는 정도 = (b.now - take.from) / RULES.items.take. 적이 함께 있는 동안 from 이 한 스텝씩 밀린다
//   b.snowmen: [{ id, x, y, owner, team, hp, maxHp, until }]. b.walls 에도 doll: true 로 들어 있다(눈벽으로 그리지 말 것)
//   사건 { k: 'item', what: 'drop'|'land'|'take'|'gone', id, kind, x, y, player(-1 이면 없음) }. take 에는 unit(집은 병사), ids(효과를 받은 병사), until(끝나는 스텝)
//   눈보라 병: 집은 병사가 들고 다닌다. u.flask = { until(없어지는 스텝), aim(던지기까지 남은 스텝, 안 겨누면 -1), x, y(겨눈 자리) } | null. 양쪽 관측의 유닛에 그대로 보인다
//     사건 { k: 'flask', what: 'aim'(겨눔. t 스텝 뒤 x, y 에 r 칸) | 'burst'(터짐. ids 맞은 적, fell: 든 병사가 쓰러져 터졌나) | 'gone'(안 쓰고 없어짐), id(든 병사), team, x, y, r }
//   효과: b.players[사람].clock(재사용이 빨라지는 끝 스텝), b.starT[편](다 보이는 끝 스텝), u.skate(빨라지는 끝 스텝)
// ■ 골라 끼는 스킬 둘째 묶음(뛰고 밀기)
//   제 몸을 옮기는 것: 뒤로 폴짝 backHop, 꼬리 내리고 빠지기 bail, 방패 밀기 shieldPush, 데굴데굴 tumble → { k: 'dash', kind: 스킬 id, id, x, y, dx, dy, dist, t(스텝) }. 옮겨지는 동안 pose clip 이 그 스킬 id. 벽에 닿으면 멈춘다
//   앞 부채꼴에 끼얹는 것 → { k: 'fan', kind: 'fling'(눈 끼얹기 snowFling) | 'pointBlank'(코앞 뻥) | 'brake'(급정거 hardBrake), id, team, x, y, dx, dy, r, side(벌어진 각의 코사인), ids(맞은 적) }
//   장갑 훔치기 mittenGrab: { k: 'mitten', id, x, y, r, ids(당한 적) }. 당한 뒤 다시 당하지 않는 동안 u.mittenT(남은 스텝)
// ■ 골라 끼는 스킬 셋째 묶음(덫·숨기·째깍)
//   b.pits 의 kind: 'pit'(눈구덩이, 덫 던지기) | 'bell'(종 덫) | 'spring'(튕김 판). armAt 전에는 모두에게 보이고 걸리지 않는다. 종 덫과 튕김 판을 밟으면 { k: 'trap', id(밟은 적), pit, kind, x, y, dur } 뒤에 없어진다
//   눈 파헤치기: { k: 'digOut', id, x, y, r, walls, pits, balls, found(치운 수) }
//   숨어 기다리기: { k: 'dig', what: 'in' | 'pop'(곧 튀어나옴, t) | 'out'(why: pop | order | moved | found), id, x, y }. 숨어 있나: u.dug > 0(적에게는 보이지 않는다)
//   건져 오기: { k: 'rope', what: 'throw'(to 닿을 아군 또는 -1, dx, dy, dist, t 닿기까지) | 'pull'(to, t) | 'miss', id }
//   째깍 바위: 날아가는 동안 shells 의 kind 'tickBoulder', 떨어지면 plant 사건(kind 'boulder')과 b.balls(kind 'boulder'), 터지면 tick 사건
//   꼬리 눈보라: { k: 'trail', what: 'on', id, dur, every }, u.trailT(남은 스텝)
// ■ 되살아나는 병사와 땅속의 병사(core/skills-sprout.js)
//   새순 병정: 쓰러지면 u.alive 가 거짓이고 u.sprouting 이 참인 동안 묻혀서 기다린다. 자리와 남은 스텝은 b.sprouts(편) → [{ id(유닛), zone, owner, team, x, y, r, left, dur }](상대 것은 그 자리가 보일 때만)
//     사건: zone(kind 'seed', what 'on' | 'end', why: 'time' 돋음 | 'trample' 밟힘 | 'burn' | 'clear' | 'storm' | 'lost' 편이 졌다), rise(id, zone, x, y), rouse(깨우기: id, x, y, r, zones, ids). 아주 사라졌으면 alive·inReserve·sprouting 이 모두 거짓이다
//   두더지 굴꾼: u.under 가 1 이면 땅속이다(적에게는 visible 이 거짓). 흙 두둑은 b.mounds(편) → [{ id, owner, team, x, y, r, dx, dy, pop(솟는 중), left(솟기까지, 가는 중이면 -1) }]
//     솟을 자리의 예고는 b.slams() 의 bore: true 인 줄(그 자리가 보이는 편에게만 그릴 것). pose clip: 'bore'(가는 중) → 'borePop'(들썩임) → 'boreOut'(솟으며 치는 마지막 6 스텝)
//     사건 { k: 'bore', what: 'in' | 'back'(불밭이라 되돌아감) | 'pop'(r, t) | 'out'(why: 'pop' ids 맞은 적 | 'found' by 파낸 병사), id, x, y }
// ■ 진영(부대 전체의 성격): players[].faction = { big: 'vanguard' | 'regroup' | 'sneak' | null, small: [공통 룬 id 0~2개, 서로 다른 색] }. 안 적으면 옛 모양으로 보고 칸의 runes[1] 을 그 칸에만 듣게 한다(진영 특성은 없음)
//   진영이 있으면 칸의 runes 는 [고유] 하나다(runes[1] 이 차 있으면 거절). SnowBattle.factions() 는 고르기 목록, modernArmy(부대) 는 옛 모양을 새 모양으로 바꾼 사본
//   b.players[사람].faction 에 고른 것이 들어 있다. 싸우는 동안 상대에게는 big 만 보여 준다. 첫 스텝에 사건 { k: 'faction', list: [{ player, team, big }] }
//   다시 뭉치는 눈: 쓰러질 때 { k: 'regroup', id, x, y, player }(die 사건과 같은 스텝). 그 병사는 같은 번호로 다음 무리와 함께 다시 오고(reserve 사건의 ids) u.again 이 참이다
// ■ 골라 끼는 스킬 첫 묶음. 예고는 모두 skill 사건(id, skill, x, y)으로 시작하고, 예고 중에 끊기면 { k: 'skillCut', id, skill } 이 온다
//   튕기는 눈덩이: shots 의 kind 'bounce'(첫 눈덩이)와 'hop'(튄 눈덩이). { k: 'bounce', id(던진 유닛), from(처음 맞은 적), to: [튀어 갈 적], x, y }
//   버티기: { k: 'brace', what: 'on'(id, x, y, dx, dy(보는 쪽), r(대신 맞는 반지름), dur) | 'block'(id, to(원래 맞을 아군), by(쏜 적)) | 'end'(id, n(대신 맞은 수), cut) }. 지금 버티나: u.braceT(남은 스텝), pose 의 clip 'brace'. 이동 명령이나 멈칫·밀림에 풀린다(어택땅은 버티기가 끝난 뒤에 따른다)
//   작은 포탄 세 발: shells 의 kind 'triple' 셋(저마다 x, y, rIn, rOut, t). 터지면 'boom' 의 kind 도 'triple'
//   등바람: { k: 'tailwind', id, team, x, y, dx, dy, len, width, dur, ids(받은 유닛) }. 지금 받고 있나: u.tailT(남은 스텝). 안에 아군이 없으면 'no'(why 'empty')
//   얼음 갑옷: 자리를 고르는 스킬(둘레 p.radius 의 아군 최대 p.max 명). 입힌 병사마다 { k: 'armor', what: 'on'(id 입은 유닛, by, n, dur) | 'hit'(id, by, n(막은 피해), left) | 'break'(다 깨짐) | 'end'(시간이 다 됨) }. u.coat, u.coatMax(10배 정수), u.coatT
//   눈 나눠 주기: 자리를 고르는 스킬. 그 자리에서 p.radius 안의 가장 가까운 다친 아군이 받는다(없으면 'no', why 'empty'). { k: 'share', id(눈붙이), to, n(고친 양), cost(눈붙이가 잃은 양) }
//   작은 눈더미: b.heaps(관측에도 heaps) [{ id, x, y, r, team, until }]. { k: 'heap', what: 'on'(id, by, x, y, r, dur) | 'end'(id, why: 'time' | 'boom' 포탄에 흩어짐 | 'cap' 새것에 밀림) }. 회복은 캠프 눈더미처럼 사건 없이 체력만 오른다(쉬는 중인지는 lastHurt·lastAct 로 본다)
//   맞바람: { k: 'headwind', id, team, x, y, dx, dy(부는 쪽), r(유닛 가운데부터, 양옆 60도), ids(부채꼴 안의 적) }
//   번쩍 폭죽: fuse 사건의 flash 가 참이고, 터질 때 boom 의 kind 가 'flash'. 몸으로 닿아 터지면 flash 는 거짓이고 kind 는 'bomb' 그대로
//   버팀 가락: 돌격 가락과 같은 beat 사건이고 song 으로 가린다('chargeDrum' | 'holdDrum'). 받은 유닛은 u.drumT > 0 이고 u.drumP.cut 이 있으면 버팀 가락이다
//   빙글빙글 귀: { k: 'spin', what: 'on'(id, x, y, r, dur, every) | 'hit'(ids) | 'end'(cut) }. 지금 도나: u.spinT, pose 의 clip 'spin'. 이동 명령이나 멈칫에 그친다
//   발 구르기: { k: 'stomp', id, x, y, r(유닛 가운데부터), ids(맞은 적) }. 예고 동안의 원은 p.radius + u.r
//   터진 결과: boom 과 tick 사건에 by(던지거나 묻은 유닛), foes·pals(맞은 적·우리 편의 수), foeIds·palIds(그 번호들. 길잡이는 뺀다). tick 에는 player 도 있다
// ■ 골라 끼는 스킬 넷째 묶음(가)
//   눈삽날 snowBlade: { k: 'blade', what: 'on'(id, dur) | 'fill'(id, pit, x, y) | 'end'(id) }. u.bladeT(남은 스텝). 그동안 덫·느려짐·멈칫·밀림이 안 걸린다
//   뛰어넘기 jump: dash 사건의 kind 'jump', pose clip 'jump'. 눈벽과 몸은 넘고 바위에 막힌다. 뜬 동안 u.air 가 참이다
//   물고 끌기 drag: { k: 'drag', what: 'on'(id, to, dx, dy, dist, t) | 'end'(id, to, cut) | 'miss'(id) }. u.dragTo(끄는 적 또는 -1)
//   흩뿌리기 scatter: shells 의 kind 'scatter' 여덟(open 이라 모두에게 보인다), 터지면 boom 의 kind 'scatter'
//   눈 뭉쳐 붙이기 patchUp: { k: 'patch', what: 'on'(id, x, y, dur) | 'tick'(id, n) | 'end'(id, n, cut) }(n 은 10배 정수). u.patchT, pose clip 'patch'. 피해를 받거나 이동 명령이면 끊긴다
//   눈가루 연막: { k: 'smoke', what: 'on'(smoke, id, team, x, y, r, dur) | 'end'(smoke, why: 'time' | 'wind' 맞바람) }. b.smokes(관측에도 smokes, 양쪽에 보인다) [{ id, x, y, r, team, until }]
//   미끼 눈사람: { k: 'decoy', what: 'on'(decoy, id, team, x, y, look 흉내 낸 병종, dur) | 'hit'(decoy, x, y, by) | 'end'(decoy, x, y, why: 'time' | 'hit') }. b.decoys(관측에도 decoys) [{ id, x, y, team, look, until }].
//     상대 화면에는 진짜 look 병사로 그린다. 기 꺾는 북에 닿으면 dread·dreadN 이, 엇박 북에 닿으면 muteT·muteBar 가, 꼬리 눈보라에 닿으면 slowT 가 유닛처럼 바뀐다. 겹이 줄어도 gloom less 사건은 없다(겉모습만). 미끼를 치는 shot 사건의 to 와 b.shots 의 target 은 미끼 번호다. 공격 명령의 target 에 미끼 번호를 그대로 넣어도 된다
//   엇박 북: { k: 'offbeat', what: 'ready'(t) | 'on'(ids 걸린 적, cut 준비 중이던 스킬이나 가락이 끊긴 적, dur) | 'cut', id, team, x, y, r }. 걸린 유닛은 u.muteT(남은 스텝)
//   낚싯줄 울타리 lineFence: { k: 'fence', what: 'on'(fence, id, team, x0, y0, x1, y1, dur) | 'trip'(fence, id, x, y) | 'end'(fence, why: 'time' | 'full' | 'owner' | 'cut' 눈 파헤치기에 끊김) }. b.fences(관측에도 fences) [{ id, x0, y0, x1, y1, team, armAt, until, left }]
// ■ 바깥 모듈(진영 등)이 끼는 문: SnowBattle.extend({ skills, runes, methods, tribes, hooks: { 이름: 함수 } }). 같은 id 는 예외. 걸이는 등록한 차례로 부르고, 없으면 아무 일도 없다
//   player(b, 사람, 입력의 사람) / unit(b, 유닛, 사람, 병종 표 항목) / spawn(b, 유닛)(되살아남 같은 모듈이 부른다) / tick(b)(tickTimers 뒤) / hit(b, 맞는 유닛, 피해, 때린 쪽, how) → 피해(여럿이면 이어 준다)
//   speed(b, 유닛, 속도) → 속도 / fall(b, 유닛, 쓰러뜨린 쪽)(쓰러짐이 확정된 뒤) / hash(b, add) / observe(b, 유닛, 적 복사본)
//   effects(b, 맞는 유닛, 뒷일 낱말 h, 때린 쪽)(엔진이 제 낱말을 처리한 뒤. 모듈이 h.ember 같은 새 낱말을 받는다) / land(b, 포탄 s)(곡사 포탄이 폭발의 피해와 뒷일을 준 뒤. s.x, s.y, s.src, s.leave) / heal(b, 치유한 유닛, 치유받은 유닛, 양)(기본 치유가 들어간 뒤)
//   prey(b, 유닛) → 지금 그 유닛이 치도록 붙잡힌 적(없으면 null)(자동 교전과 공격 명령에서 부른다. 닿을 수 있는지는 preyOf 가 본다)
//   tribes: 맡는 종족. 눈사람이 아닌 종족의 사람이 있는데 맡은 모듈이 없으면 create 가 예외. 바깥 모듈이 쓸 작은 함수는 SnowBattle.util(len, edge, damage10, mulberry32, SPS)
// ■ 새 병종 더하기: 공격 방식은 fireAttack 의 갈래, 스킬은 SKILLS 표에 하나씩 더한다. 없는 방식의 병종을 넣으면 만들 때 예외가 난다.
(function (root) {
  'use strict';

  const BASE = (typeof module !== 'undefined' && module.exports) ? require('./units.js') : root.SnowUnits;
  const SPS = 30;
  const EPS = 1e-6;
  const LATE_WAVE = 99;   // 다시 뭉치는 눈이 마지막 무리 뒤에 새로 모으는 무리
  const MARK = { footFreeze: 'slow', snowCaker: 'pile', pushShield: 'push', denseTrap: 'stun', bigTrap: 'stun' };   // 기록만 하는 룬의 효과
  const TRIBES = ['snow', 'fire', 'sprout', 'human'];
  // 걸이(hook): 진영 같은 바깥 모듈이 엔진 흐름에 끼는 자리. SnowBattle.extend 로 등록한다. 등록이 없으면 아무 일도 없다
  const HOOKS = { player: [], unit: [], spawn: [], tick: [], hit: [], speed: [], fall: [], hash: [], observe: [], effects: [], land: [], heal: [], prey: [], launch: [], walk: [] };
  const MODULES = {};   // 진영 모듈이 맡겠다고 알린 종족
  const KINDS = { direct: 1, melee: 1, lob: 1, ram: 1, heal: 1, explode: 1, spray: 1, sweep: 1, hook: 1, burst: 1 };
  const TOUCH = { melee: 1, sweep: 1, burst: 1 };   // 붙어서 때리는 방식
  const GONE = { alive: false }, NONE = [];
  const DECOY_ID = 100000;   // 미끼 번호는 유닛 번호와 겹치지 않는다
  const LOCK = { shell: 0, bigBall: 1, bomb: 2, wind: 3, tick: 4, boulder: 5, bigBoulder: 6, leap: 7, triple: 8, scatter: 9, count: 10 };
  const SPRAY8 = [4, 12, 0, 3, 5, 8, 11, 13];   // 흩뿌리기의 여덟 방향(DIRS 의 번호). 앞의 둘은 안쪽, 여섯은 바깥쪽
  const SIZE_RANK = { S: 0, M: 1, L: 2 };
  const FOE_PRINT_DIV = 4;   // 발자국이 상대에게 보이는 시간은 4분의 1(brief.md, 사용자 확정)
  // 근접이 둘러설 때 보는 열여섯 방향(삼각함수 없이 제곱근으로 만든다)
  const DIRS = (function () {
    const a = Math.sqrt(2) / 2, c = Math.sqrt(2 + Math.sqrt(2)) / 2, s = Math.sqrt(2 - Math.sqrt(2)) / 2;
    const q = [[1, 0], [c, s], [a, a], [s, c]];
    const out = [];
    for (const p of q) out.push([p[0], p[1]]);
    for (const p of q) out.push([-p[1], p[0]]);
    for (const p of q) out.push([-p[0], -p[1]]);
    for (const p of q) out.push([p[1], -p[0]]);
    return out;
  })();

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function len(x, y) { return Math.sqrt(x * x + y * y); }
  // 공격이 닿는 거리(몸 가장자리끼리). 둘레 한 방은 반지름이 곧 닿는 거리다
  function reachOf(atk) { return atk.kind === 'burst' ? atk.radius : atk.range; }
  // 투석기의 비행 시간: 최소 사거리에서 flight, 사거리 끝에서 flightFar
  function flightOf(a, min, max, d) {
    if (!a.flightFar) return a.flight;
    return Math.round(a.flight + (a.flightFar - a.flight) * Math.max(0, Math.min(1, (d - min) / (max - min))));
  }
  function edge(a, b) { return len(a.x - b.x, a.y - b.y) - a.r - b.r; }
  // 높은 데서 던지면 더 멀리 닿는다: 던지고 쏘는 평타의 사거리에 더할 칸(올려 쏘면 음수). 몸이 아닌 것(눈벽, 미끼)에는 없다
  function lift(R, u, t, atk) {
    if (u.z === t.z || t.z === undefined || (atk.kind !== 'direct' && atk.kind !== 'lob')) return 0;
    return Math.max(-R.hill.reachMax, Math.min(R.hill.reachMax, (u.z - t.z) * R.hill.reachPer));
  }
  // 몸과 눈벽 위를 넘는 중인가. u.air 없이 넘는 뛰기(삭숭이)는 뜬 동안에도 맞는다
  function aloft(u) { return u.air || (u.forced !== null && u.forced.over === true); }
  // 이름 영웅 앉히기: 칸의 병종(자료의 seat)을 그 사람의 persona 병종으로 바꾼 칸들. 공개 전(draft)이면 drafts 일 때만 바꾼다. 바꿀 것이 없으면 받은 배열 그대로
  function seated(slots, persona, defs, drafts) {
    if (!persona) return slots;
    const def = Object.keys(defs).map(function (id) { return defs[id]; }).find(function (d) { return d.persona === persona; });
    if (!def || (def.draft && !drafts) || !slots.some(function (s) { return s.unit === def.seat; })) return slots;
    return slots.map(function (s) {
      if (s.unit !== def.seat) return s;
      const o = { unit: def.id, count: s.count };   // 고른 스킬과 룬은 기본 영웅의 것이라 버리고 이 병종의 기본 장착을 쓴다
      if (s.reserve !== undefined) o.reserve = s.reserve;
      return o;
    });
  }

  // 피해식(rules 9.1절). 돌려주는 값은 10배 정수
  function damage10(R, base, dtype, size, armor, buff, hill, num, den) {
    let q = base * 10 * R.typeMult[dtype][size] - armor * 40;
    if (q < 40) q = 40;
    let n = q * (1000 + buff) * num, d = 4000 * den;
    if (hill) { n *= R.hill.dmgNum; d *= R.hill.dmgDen; }
    return Math.max(R.num.minDamage10, Math.floor(n / d));
  }

  // 부대가 규칙에 맞나. 문제가 있으면 설명하는 글, 없으면 빈 글
  // 이 판의 부대 제한. size: 없으면 기본, 'small' 이면 작은 판, 또는 { seed, maxUnits, slots } 일부
  function armyLimits(R, size) {
    const A = R.army, o = size === undefined ? {} : size === 'small' ? A.small : size;
    if (!o || typeof o !== 'object') throw new Error('없는 부대 크기입니다: ' + size);
    return { seed: o.seed || A.seed, maxUnits: o.maxUnits || A.maxUnits, slots: o.slots || A.slots };
  }
  // 셈이 드는 룬(builds.md). 수치만 바꾸는 룬은 units.js 의 set 표로 끝나고 여기에 없다. 룬은 아래 자리에서만 끼어든다
  //   ready(b, u, p) → 지금 켜져 있나(화면 표시도 이것을 읽는다. 없으면 늘 켜짐), hot(b, u, p) → 이번 기본 공격의 피해 덤(‰)
  //   deal(b, u, p, 맞는 쪽) → 피해 덤(‰), flat(b, u, p, 맞는 쪽) → 기본 피해에 더할 값, cut(b, u, p) → 받는 피해 줄이기(‰, 가장 센 것 하나만)
  //   struck(b, u, p, 때린 쪽, 들이받기인가), speed(b, u, p, 속도) → 고친 속도, tick(b, u, p), fall(b, u, p, 때린 쪽), cast(b, u, p, 스킬), stack(u) → 쌓인 수
  const RUNES = {
    firstSnow: { ready(b, u, p) { return b.now - u.lastAct >= p.rest; }, hot(b, u, p) { return b.now - u.lastAct >= p.rest ? p.permille : 0; } },
    iceShell: {
      ready(b, u, p) { return b.now - Math.max(u.hurtT, u.shellT) >= p.rest; },
      cut(b, u, p) { if (b.now - Math.max(u.hurtT, u.shellT) < p.rest) return 0; u.shellT = b.now; b.ev({ k: 'shellBreak', id: u.id }); return p.cut; }
    },
    steadyAim: {
      ready(b, u) { return u.atk !== u.def.attack; },
      tick(b, u, p) {
        if (u.forced || len(u.vx, u.vy) > b.R.move.stopSpeed) u.still = 0; else u.still++;
        if (u.still < p.still) { u.atk = u.def.attack; return; }
        if (!u.farAtk) u.farAtk = Object.assign({}, u.def.attack, { range: u.def.attack.range + p.range, acquire: u.def.attack.acquire + p.range });
        u.atk = u.farAtk;
      }
    },
    spikeShield: { struck(b, u, p, by, ram) { const n = ram ? p.ramDamage : p.damage; const d = b.harm(u, by, n, p.dtype, b.dmgBuff(u), false, 1, 1); b.addDamage(by, d, u, 'spike', n); b.noteRune(u, 'spikeShield', d, 0, -1); } },
    tailShot: { deal(b, u, p, v) { const dx = v.x - u.x, dy = v.y - u.y, d = len(dx, dy) || 1; return (v.vx * dx + v.vy * dy) / d > p.speed ? p.permille : 0; } },
    backHunter: { deal(b, u, p, v) { return v.body.line === 2 ? p.back : v.body.line === 0 ? p.front : 0; } },
    neckBite: { stack(u) { return u.biteN; }, flat(b, u, p, v) { if (u.biteId !== v.id) { u.biteId = v.id; u.biteN = 0; } return Math.min(p.max, u.biteN++ * p.step); } },
    captainRabbit: { tick(b, u, p) { for (const o of b.bodies) if (o.team === u.team && o !== u && len(o.x - u.x, o.y - u.y) - o.r <= p.radius) { o.guardCut = o.guardT === b.now ? Math.max(o.guardCut, p.cut) : p.cut; o.guardT = b.now; o.guardBy = u.id; } } },
    loner: {
      ready(b, u) { return u.alone; },
      tick(b, u, p) {
        if ((b.now + u.phase) % 5 === 0) u.alone = !b.bodies.some(function (o) { return o !== u && o.team === u.team && len(o.x - u.x, o.y - u.y) - o.r <= p.radius; });
        if (!u.alone) return;
        u.extra += 1000 - p.cooldownPermille;   // 재사용이 줄어든 만큼 시계를 더 돌린다(750‰ 이면 세 스텝마다 한 스텝 더)
        if (u.extra >= p.cooldownPermille) { u.extra -= p.cooldownPermille; for (let i = 0; i < u.cds.length; i++) if (u.cds[i] > 0) u.cds[i]--; }
      },
      speed(b, u, p, v) { return u.alone ? v * p.speedPermille / 1000 : v; }
    }
  };
  // 던지고 쏘는 스킬: 평타처럼 높은 데서 더 멀리, 낮은 데서 덜 멀리 닿는다(reachTo). 뛰기, 바닥에 까는 것, 돌보기는 아니다
  const HURL = {};
  for (const id of ['bigBall', 'tripleShot', 'bigIcicle', 'weakIcicle', 'deepThorn', 'throwTrap', 'smoke', 'bigBoulder', 'tickBoulder', 'scatter', 'bigSpore', 'beeSwarm', 'bigLantern', 'bigPotato', 'barrage', 'signalFire', 'sootCloud', 'foxFire', 'kingMarble', 'fiveArrows', 'giantBall']) HURL[id] = 1;
  const AIMED = { bigIcicle: 1, weakIcicle: 1, deepThorn: 1, gunslinger: 1 };   // 적을 찍어 곧게 쏘는 스킬(연막에 막힌다)
  const SONG = { chargeDrum: 1, holdDrum: 1 };   // 가락(치는 동안 둘레 아군이 받는 것)
  // 돌격 가락을 받은 병사는 밀림·멈칫이 없다. 버팀 가락은 받는 순간 풀어 줄 뿐이다
  // 기세: 방향이 굳은 돌격과 뚫기. 이 동안 썰매는 작은 멈칫과 작은 밀림에 서지 않는다(12.3절)
  function rushing(u) { return !!u.ramHits && (u.plow || u.rp === 'line'); }
  function steady(u) { return u.drumT > 0 && !u.drumP.cut; }
  const DRUM = { chargeDrum: 1, dreadDrum: 1, holdDrum: 1, offbeat: 1 };   // 북으로 치는 스킬. 저절로는 한 번에 하나씩
  // 저절로 쓰는 스킬이 나가는 때(builds.md 2.1절). 쓸 대상 번호(대상이 없는 스킬은 자기 번호)나 -1 을 돌려준다
  const FRONT = { melee: true, sweep: true, ram: true, spray: true, burst: true, hook: true };   // 앞에서 맞붙는 공격
  const SPY_STOP = 9;   // 어택땅 중인 스파이가 적에게서 이만큼(칸) 떨어져 기다린다
  const AUTO = {
    near(b, u, sk) { const t = b.facing(u); if (!t || !t.alive) return -1; const d = edge(u, t); return d >= sk.p.autoMin && d <= sk.p.autoMax ? t.id : -1; },
    // 큰 몸이 먼저, 없으면 무게가 autoWeight 이상인 몸(꽉 뭉쳐 던지기)
    big(b, u, sk) { return b.autoPick(u, sk, sk.p.range, function (e) { return e.body.size === 'L' ? 1000 - edge(u, e) : e.w >= (sk.p.autoWeight || 99) ? 500 - edge(u, e) : 0; }); },
    prize(b, u, sk) { return b.autoPick(u, sk, sk.range, function (e) { return e.price + (e.body.size === 'L' ? 10000 : 0); }); },
    crowd(b, u, sk) { let n = b.marks(u.team).filter(function (w) { return edge(u, w) <= (sk.p.autoRange || u.atk.range); }).length; for (const e of b.bodies) if (e.team !== u.team && edge(u, e) <= (sk.p.autoRange || u.atk.range) && b.visible(u.team, e)) n++; return n >= sk.p.autoCount ? u.id : -1; },
    // 곁에 다른 적이 여럿 붙어 있는 적(튕기는 눈덩이). 많이 붙은 쪽부터
    flock(b, u, sk) {
      const p = sk.p;
      return b.autoPick(u, sk, p.range, function (e) { let n = 0; for (const o of b.bodies) if (o !== e && o.team === e.team && edge(e, o) <= p.hopRadius && b.visible(u.team, o)) n++; for (const w of b.marks(u.team)) if (w !== e && edge(e, w) <= p.hopRadius) n++; return n >= p.autoCount ? n : 0; });
    },
    // 1초 안에 직사를 맞은 둘레 아군이 여럿일 때(버티기). 적보다 앞에 나와 있어야 막아 주므로, 자기보다 적에게서 먼 아군만 센다
    cover(b, u, sk) {
      const e = u.braceT > 0 ? null : b.pickTarget(u, { kind: 'aim' }, 'near', u.body.sight, -9, 0);
      if (!e) return -1;
      const far = len(e.x - u.x, e.y - u.y);
      let n = 0;
      for (const o of b.bodies) if (o !== u && o.team === u.team && b.now - o.shotT <= SPS && len(o.x - u.x, o.y - u.y) <= sk.p.autoRadius && len(e.x - o.x, e.y - o.y) > far) n++;
      return n >= sk.p.autoCount ? u.id : -1;
    },
    // 요 몇 초 사이 가장 크게 맞은 아군(얼음 갑옷). 이미 갑옷을 입었거나 다른 눈붙이가 입히려는 아군은 뺀다
    beaten(b, u, sk) {
      let best = -1, bs = 0;
      for (const o of b.bodies) {
        if (o === u || o.team !== u.team || o.coatBar > b.now || o.lately <= bs || o.lately < o.maxHp * sk.p.autoHurt / 1000 || edge(u, o) > sk.range || b.autoAt[b.autoKey(u, sk, o.id)] > b.now) continue;
        best = o.id; bs = o.lately;
      }
      return best;
    },
    // 비싼 몸(큰 몸, 영웅)이 체력 autoBelow(‰) 아래로 깎였을 때(눈 나눠 주기)
    precious(b, u, sk) {
      let best = -1, bs = sk.p.autoBelow;
      if (u.hp < u.maxHp * 0.5) return -1;
      for (const o of b.bodies) {
        const k = o.hp * 1000 / o.maxHp;
        if (o === u || o.team !== u.team || o.body.size !== 'L' || o.chill > 0 || k >= bs || edge(u, o) > sk.range || b.autoAt[b.autoKey(u, sk, o.id)] > b.now) continue;
        best = o.id; bs = k;
      }
      return best;
    },
    // 붙어서 때리는 적이 곁에 왔을 때(뒤로 폴짝). 그 적의 번호
    crowded(b, u, sk) { const e = b.closest(u, sk.p.autoNear, function (o) { return TOUCH[o.atk.kind] || o.atk.kind === 'ram'; }); return e ? e.id : -1; },
    // 앞 부채꼴에 넣을 적이 모였을 때(눈 끼얹기). 가장 가까운 적 쪽으로 센다
    cone(b, u, sk) {
      const p = sk.p, t = b.closest(u, p.autoRange);
      return t && b.fan(u, t.x - u.x, t.y - u.y, p.range, p.side).filter(function (e) { return b.visible(u.team, e); }).length + b.fanMarks(u, t.x - u.x, t.y - u.y, p.range, p.side).length >= p.autoCount ? t.id : -1;
    },
    // 적이 코앞까지 들어왔을 때(코앞 뻥)
    inside(b, u, sk) { const e = b.closest(u, sk.p.autoRange); return e ? e.id : -1; },
    // 치울 것이 둘레에 있을 때(눈 파헤치기)
    clutter(b, u, sk) {
      const r = sk.p.radius, t = u.team;
      return b.walls.some(function (w) { return w.team !== t && !w.doll && boxDist(w, u.x, u.y) <= r; }) || b.fences.some(function (o) { return o.team !== t && len((o.x0 + o.x1) / 2 - u.x, (o.y0 + o.y1) / 2 - u.y) <= r; }) || b.pits.some(function (o) { return o.team !== t && len(o.x - u.x, o.y - u.y) <= r && b.pitSeen(t, o); })
        || b.balls.some(function (o) { return o.team !== t && len(o.x - u.x, o.y - u.y) <= r; }) ? u.id : -1;
    },
    // 달리는 뒤를 붙어서 때리는 적이 쫓아올 때(꼬리 눈보라)
    chased(b, u, sk) {
      if (len(u.vx, u.vy) <= b.R.move.stopSpeed) return -1;
      const e = b.closest(u, sk.p.autoNear, function (o) { return TOUCH[o.atk.kind] && (o.x - u.x) * u.vx + (o.y - u.y) * u.vy < 0; });
      return e ? e.id : -1;
    },
    // 많이 다쳤고 적이 곁에 있을 때(꼬리 내리고 빠지기)
    hurt(b, u, sk) { if (u.hp * 1000 >= u.maxHp * sk.p.hpBelow) return -1; const e = b.closest(u, sk.p.autoNear); return e ? e.id : -1; },
    // 붙어서 때리는 적 여럿이 곁에 왔을 때(맞바람)
    pressed(b, u, sk) { let n = b.marks(u.team).filter(function (w) { return TOUCH[w.atk.kind] && edge(u, w) <= sk.p.autoRange; }).length; for (const e of b.bodies) if (e.team !== u.team && (TOUCH[e.atk.kind] || e.atk.kind === 'ram') && edge(u, e) <= sk.p.autoRange && b.visible(u.team, e)) n++; return n >= sk.p.autoCount ? u.id : -1; },
    // 가락을 받을 수 있는 둘레 아군이 한꺼번에 맞거나 멈칫할 때(버팀 가락)
    brunt(b, u, sk) {
      if (u.beat > 0 || b.drumming(u, sk.p.radius)) return -1;
      let hurt = 0, held = 0;
      for (const o of b.bodies) if (b.canDrum(u, o, sk.p)) { if (b.now - o.lastHurt <= SPS) hurt++; if (o.stun > 0) held++; }
      return hurt >= sk.p.autoCount || held >= sk.p.autoStun ? u.id : -1;
    },
    // 가락을 받을 수 있는 둘레 아군 여럿이 적 가까이에 있을 때. 곁의 다른 북치기가 이미 치려는 중이면 기다린다
    rally(b, u, sk) { return u.beat <= 0 && !b.drumming(u, sk.p.radius) && b.drumFor(u, sk.p, true) >= sk.p.autoCount ? u.id : -1; },
    // 아직 한 겹도 안 걸린 적이 여럿이거나 영웅이 있을 때(저절로는 한 겹만 지킨다)
    gloom(b, u, sk) { return u.beat <= 0 && !b.drumming(u, sk.p.radius) && b.gloomFor(u, sk.p, true) >= sk.p.autoCount ? u.id : -1; },
    // 가던 길이 눈벽이나 몸에 막혀 제 속도를 못 낼 때(뛰어넘기)
    blocked(b, u, sk) {
      const p = sk.p, x = u.wdx, y = u.wdy;
      if (!(x || y) || u.vx * u.vx + u.vy * u.vy > u.body.speed * u.body.speed * p.autoSlow * p.autoSlow / 1000000) return -1;
      const wall = b.walls.some(function (w) { return segBox(w, u.x, u.y, u.x + x * (u.r + p.autoSee), u.y + y * (u.r + p.autoSee), 0) >= 0; });
      if (!wall && u.bnT < b.now - 1) return -1;
      return b.jumpRoom(u, x, y, p) ? u.id : -1;
    },
    run(b, u, sk) {
      if (u.rp !== '' || u.tired > 0 || u.ramT >= 0 || u.target < 0) return -1;
      const t = b.units[u.target], d = t.alive ? edge(u, t) : -1;
      return d > sk.p.autoMin && d < sk.p.autoMax ? u.id : -1;
    }
  };

  // 룬의 set 표를 입힌 병종 수치 사본. 원본은 그대로 둔다
  function dressed(def, runes) {
    const sets = runes.filter(function (r) { return r.set; });
    if (!sets.length) return def;
    const out = JSON.parse(JSON.stringify(def));
    for (const r of sets) for (const path of Object.keys(r.set)) {
      const keys = path.split('.'), v = r.set[path];
      let at = out;
      if (keys[0] === 'skill') { const id = keys[1]; at = out.skills.find(function (k) { return k.id === id; }); keys.splice(0, 2); }
      while (keys.length > 1) at = at[keys.shift()];
      const old = at[keys[0]];
      at[keys[0]] = !Array.isArray(v) ? v : v[0] === 'x' ? Math.round(old * v[1] * 100) / 100 : v[0] === '+' ? old + v[1] : Math.max(old || 0, v[1]);
    }
    return out;
  }
  // 병사가 끼는 룬. 진영이 있으면 공통 룬은 진영의 작은 것 둘, 없으면(옛 모양) 칸에 적힌 것 하나
  function pickedRunes(R, def, s, faction) {
    const ids = (s && s.runes) || [], small = faction ? faction.small || [] : [ids[1]];
    return [(def.runes || []).find(function (r) { return r.id === ids[0]; })].concat(small.map(function (id) { return R.commonRunes.find(function (r) { return r.id === id; }); })).filter(Boolean);
  }
  // 진영이 규칙에 맞나. 문제가 있으면 설명하는 글, 없으면 빈 글
  function badFaction(R, army) {
    const f = army.faction, F = R.faction;
    if (f === undefined || f === null) return '';
    if (typeof f !== 'object' || !Array.isArray(f.small)) return '진영은 { big, small } 이어야 합니다';
    if (f.big && !F.big.some(function (r) { return r.id === f.big; })) return '없는 진영 특성입니다: ' + f.big;
    if (f.big) { const r = F.big.find(function (q) { return q.id === f.big; }); if (r.tribe && r.tribe !== (army.tribe || 'snow')) return '다른 종족의 진영 특성입니다: ' + r.name; }
    if (f.small.length > F.smallSlots) return '진영의 작은 룬은 ' + F.smallSlots + '개까지입니다(' + f.small.length + '개)';
    const colors = [];
    for (const id of f.small) {
      const r = R.commonRunes.find(function (o) { return o.id === id; });
      if (!r) return '없는 진영 룬입니다: ' + id;
      if (colors.indexOf(r.color) >= 0) return '진영의 작은 룬은 서로 다른 색이어야 합니다: ' + r.name;
      colors.push(r.color);
    }
    for (const s of army.slots || []) if (Array.isArray(s.runes) && s.runes[1]) return '진영을 고른 부대의 칸에는 공통 룬을 낄 수 없습니다: ' + s.runes[1];
    return '';
  }
  // 옛 모양의 부대를 새 모양으로 바꾼 사본. 칸에 낀 공통 룬 가운데 병사가 많이 낀 것부터 서로 다른 색으로 진영에 올린다. 빈 자리는 기본값으로 채운다
  function modernArmy(army, data) {
    if (!army || !Array.isArray(army.slots) || army.faction) return army;
    const R = (data || BASE).RULES, F = R.faction, votes = {}, small = [], colors = [];
    for (const s of army.slots) if (s && Array.isArray(s.runes) && s.runes[1]) votes[s.runes[1]] = (votes[s.runes[1]] || 0) + (s.count > 0 ? s.count : 0);
    const order = R.commonRunes.map(function (r) { return r.id; });
    const worn = order.filter(function (id) { return votes[id]; }).sort(function (a, b) { return votes[b] - votes[a] || order.indexOf(a) - order.indexOf(b); });
    for (const id of worn.concat(F.defaults.small, order)) {
      const r = R.commonRunes.find(function (o) { return o.id === id; });
      if (small.length < F.smallSlots && colors.indexOf(r.color) < 0) { small.push(id); colors.push(r.color); }
    }
    return Object.assign({}, army, {
      slots: army.slots.map(function (s) { return s && Array.isArray(s.runes) ? Object.assign({}, s, { runes: [s.runes[0] || null] }) : s; }),
      faction: { big: F.defaults.big, small: small }
    });
  }
  // 고르기 화면이 읽는 진영의 목록
  function factions(data) {
    const R = (data || BASE).RULES, show = function (r) { return { id: r.id, name: r.name, color: r.color, group: r.group, use: r.use, good: r.good, bad: r.bad }; };
    return { big: R.faction.big.map(function (r) { const o = show(r); if (r.tribe) o.tribe = r.tribe; return o; }), small: R.commonRunes.map(show), smallSlots: R.faction.smallSlots, defaults: { big: R.faction.defaults.big, small: R.faction.defaults.small.slice() } };
  }
  function badRunes(R, def, s) {
    if (s.runes === undefined) return '';
    if (!Array.isArray(s.runes) || s.runes.length > R.loadout.runeSlots) return def.name + '의 룬은 [고유, 공통] 배열이어야 합니다';
    const lists = [def.runes || [], R.commonRunes], word = ['고유', '공통'];
    for (let i = 0; i < s.runes.length; i++) { const id = s.runes[i]; if (id && !lists[i].some(function (r) { return r.id === id; })) return def.name + '의 ' + word[i] + ' 룬 자리에 낄 수 없는 룬입니다: ' + id; }
    return '';
  }
  // 화면이 고를 수 있는 것을 읽는 목록(지금 엔진에 있는 것만)
  function choices(id, data) {
    const D = data || BASE, def = D.UNITS.find(function (u) { return u.id === id; }) || (D.unit ? D.unit(id) : null);   // 다른 진영의 병종은 units-tribes.js 가 찾는다
    if (!def) throw new Error('없는 병종입니다: ' + id);
    const show = function (kind) { return function (r) { return { id: r.id, name: r.name, use: r.use, kind: kind, group: r.group || '', color: r.color || '', good: r.good, bad: r.bad }; }; };
    return {
      unit: id, skillSlots: def.skillSlots, packs: def.packs || [], own: (def.runes || []).filter(function (r) { return !r.draft; }).map(show('own')), common: [],
      skills: def.skills.filter(function (k) { return !k.planned && SKILLS[k.id]; }).map(function (k) { return { id: k.id, name: k.name, use: k.use || '', cast: k.cast, auto: !!k.auto, cooldown: k.cooldown }; })
    };
  }

  // 칸이 고른 스킬 id 들. 옛 방식(skill 하나)도 받는다
  function pickedSkills(def, s) { return s && s.skills !== undefined ? s.skills : s && s.skill !== undefined ? [s.skill] : def.equipped; }
  function badSkills(def, s) {
    const ids = pickedSkills(def, s), max = def.skillSlots || 1;
    if (!Array.isArray(ids)) return def.name + '의 skills 는 배열이어야 합니다';
    if (ids.length > max) return def.name + '은(는) 스킬을 ' + max + '개까지 들고 갑니다(' + ids.length + '개)';
    for (let i = 0; i < ids.length; i++) {
      if (!def.skills.some(function (k) { return k.id === ids[i] && !k.planned; })) return def.name + '이(가) 고를 수 없는 스킬입니다: ' + ids[i];
      if (ids.indexOf(ids[i]) !== i) return def.name + '이(가) 같은 스킬을 두 번 들었습니다: ' + ids[i];
    }
    if (s && s.auto !== undefined) {
      if (!Array.isArray(s.auto)) return def.name + '의 auto 는 배열이어야 합니다';
      for (const id of s.auto) if (ids.indexOf(id) < 0 || !def.skills.some(function (k) { return k.id === id && k.auto; })) return def.name + '이(가) 저절로 쓸 수 없는 스킬입니다: ' + id;
    }
    return '';
  }
  // 병종 표. 데이터를 따로 주면 그 표 그대로, 안 주면(기본) 모든 진영의 병종을 합친 표
  function unitTable(D) { return D === BASE && BASE.all ? BASE.all() : D.UNITS; }
  function checkArmy(army, data, size) {
    const D = data || BASE, A = armyLimits(D.RULES, size), B = D.RULES.buff, slots = (army && army.slots) || [], table = unitTable(D);
    if (slots.length > A.slots) return '칸은 ' + A.slots + '개까지입니다(' + slots.length + '칸)';
    const wrong = army ? badFaction(D.RULES, army) : '';
    if (wrong) return wrong;
    let count = 0, cost = 0, troops = 0, heroes = 0;
    for (const s of slots) {
      const def = table.find(function (u) { return u.id === s.unit; });
      if (!def) return '없는 병종입니다: ' + s.unit;
      if (army && army.tribe !== undefined && (def.tribe || 'snow') !== army.tribe) return def.name + '은(는) ' + (def.tribe || 'snow') + ' 진영의 병종이라 ' + army.tribe + ' 부대에 넣을 수 없습니다';   // tribe 를 준 부대에만 건다
      if (!Number.isInteger(s.count) || s.count < 1) return def.name + '의 수는 1 이상의 정수여야 합니다: ' + s.count;
      const bad = badSkills(def, s);
      if (bad) return bad;
      const odd = badRunes(D.RULES, def, s);
      if (odd) return odd;
      if (def.hero) { heroes += s.count; if (D.RULES.hero.one && heroes > 1) return def.name + '은 모든 칸을 합쳐 한 마리까지입니다'; } else troops += s.count;
      const held = s.reserve === undefined ? 0 : s.reserve;
      if (!Number.isInteger(held) || held < 0 || held > s.count) return def.name + '의 예비대 수가 잘못되었습니다: ' + s.reserve;
      count += s.count; cost += s.count * def.price;
    }
    if (count > 0 && troops === 0) return '눈토끼 영웅만으로는 시작할 수 없습니다. 영웅만 남으면 지기 때문에 다른 병종이 한 명 이상 있어야 합니다';
    if (count > A.maxUnits) return '한 사람은 ' + A.maxUnits + '개체까지입니다(' + count + '개체)';
    const tier = army && army.buff ? army.buff.tier || 0 : 0;
    if (!Number.isInteger(tier) || tier < 0 || tier > B.maxTier) return '버프 단은 0~' + B.maxTier + ' 사이의 정수여야 합니다: ' + tier;
    const all = cost + tier * Math.ceil(cost * B.tierCostPermille / 1000);
    if (all > A.seed) return '부대 값이 시드머니를 넘습니다: ' + all + '눈 > ' + A.seed + '눈' + (tier ? '(버프 ' + (all - cost) + '눈 포함)' : '');
    return '';
  }

  // 전장이 표준(RULES.field)보다 몇 배 큰가(넓이의 제곱근). 눈폭풍의 반지름과 아이템 사이의 거리가 이만큼 는다. 표준이거나 더 작으면(시험용 작은 전장) 꼭 1 이다
  function fieldScale(R, field) { return Math.sqrt(Math.max(1, field.w * field.h / (R.field.w * R.field.h))); }
  function makeField(R, field, playerCount) {
    const F = R.field;
    if (field && typeof field === 'object') {
      return { w: field.w, h: field.h, camps: field.camps, flag: field.flag, rocks: field.rocks || [], land: field.land || [], slabs: field.slabs || [], paces: field.paces || [], bushes: field.bushes || [], itemSets: field.itemSets || null };
    }
    const camps = F.camps.slice();
    // 3·4명 자리는 맵 단계에서 정한다. 지금은 시험용 임시 자리다
    if (playerCount > 2) camps.push([F.w / 2, 5], [F.w / 2, F.h - 5]);
    const out = { w: F.w, h: F.h, camps: camps, flag: F.flag, rocks: [], land: [], slabs: [], paces: [], bushes: [] };
    if (field === 'choke') {
      const top = F.flag[1] - F.chokeGap / 2, bottom = F.flag[1] + F.chokeGap / 2;
      out.rocks.push({ x0: F.flag[0] - 1, y0: 0, x1: F.flag[0] + 1, y1: top });
      out.rocks.push({ x0: F.flag[0] - 1, y0: bottom, x1: F.flag[0] + 1, y1: F.h });
    }
    return out;
  }

  // ───────────────────────── 장애물(바위, 눈벽): 돌려진 네모 하나로 다룬다 ─────────────────────────
  // low: 강과 벼랑. 걷지는 못하지만 던지는 것은 위로 지나간다
  function boxOfRock(r, id) {
    return { id: id, kind: 'rock', low: r.kind === 'water' || r.kind === 'cliff', x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, ux: 1, uy: 0, hl: (r.x1 - r.x0) / 2, ht: (r.y1 - r.y0) / 2 };
  }
  function boxDist(o, x, y) {
    const dx = x - o.x, dy = y - o.y;
    let a = Math.abs(dx * o.ux + dy * o.uy) - o.hl, b = Math.abs(dy * o.ux - dx * o.uy) - o.ht;
    if (a < 0) a = 0;
    if (b < 0) b = 0;
    return Math.sqrt(a * a + b * b);
  }
  // 네모 밖으로 나가는 방향과 거리(안에 있으면 음수)
  function boxNormal(o, x, y) {
    const dx = x - o.x, dy = y - o.y;
    const lx = dx * o.ux + dy * o.uy, ly = dy * o.ux - dx * o.uy;
    const ax = Math.abs(lx) - o.hl, ay = Math.abs(ly) - o.ht;
    const sx = lx < 0 ? -1 : 1, sy = ly < 0 ? -1 : 1;
    let nx, ny, d;
    if (ax > 0 && ay > 0) { d = Math.sqrt(ax * ax + ay * ay); nx = sx * ax / d; ny = sy * ay / d; }
    else if (ax > ay) { d = ax; nx = sx; ny = 0; }
    else { d = ay; nx = 0; ny = sy; }
    return { d: d, nx: nx * o.ux - ny * o.uy, ny: nx * o.uy + ny * o.ux };
  }
  // 선분이 pad 만큼 부푼 네모를 처음 만나는 비율(0~1). 안 만나면 -1
  function segBox(o, x0, y0, x1, y1, pad) {
    const ax = x0 - o.x, ay = y0 - o.y, bx = x1 - o.x, by = y1 - o.y;
    const l0 = ax * o.ux + ay * o.uy, m0 = ay * o.ux - ax * o.uy;
    const l1 = bx * o.ux + by * o.uy, m1 = by * o.ux - bx * o.uy;
    let t0 = 0, t1 = 1;
    for (let i = 0; i < 2; i++) {
      const h = (i ? o.ht : o.hl) + pad, s = i ? m0 : l0, d = i ? m1 - m0 : l1 - l0;
      if (Math.abs(d) < 1e-12) { if (s < -h || s > h) return -1; continue; }
      let a = (-h - s) / d, b = (h - s) / d;
      if (a > b) { const c = a; a = b; b = c; }
      if (a > t0) t0 = a;
      if (b < t1) t1 = b;
      if (t0 > t1) return -1;
    }
    return t0;
  }

  // ───────────────────────── 스킬 표 ─────────────────────────
  // aim(b,u,p): 누를 때 대상이 있어야 하는 스킬 / canStart: 지금 쓸 수 있나 / fire(b,u,job,p,sk): 선딜이 끝나는 순간
  const SKILLS = {
    packed: {
      aim(b, u, p) { return b.aimTarget(u, p.range); },
      fire(b, u, job, p) {
        let dx = u.fx, dy = u.fy;
        const t = b.foeOf(job.target), d = t === GONE ? 0 : len(t.x - u.x, t.y - u.y);
        if (d > EPS) { dx = (t.x - u.x) / d; dy = (t.y - u.y) / d; }
        u.fx = dx; u.fy = dy;
        b.shots.push({ id: b.nextShot++, kind: 'packed', homing: false, x: u.x, y: u.y, dx: dx, dy: dy, speed: p.projSpeed,
          left: p.range + u.r, width: p.width, target: -1, owner: u.owner, team: u.team, src: u.id, type: u.type,
          base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0, hit: { knock: p.knock, stun: p.stun },
          wallMult: p.wallMult, lean: b.leanWalls(u) });
        b.expose(u);
      }
    },
    shovelSlide: {
      fire(b, u, job, p) {
        let dx = u.fx, dy = u.fy;
        const t = b.facing(u);
        if (t && t.alive) { const d = len(t.x - u.x, t.y - u.y); if (d > EPS) { dx = (t.x - u.x) / d; dy = (t.y - u.y) / d; } }
        const steps = Math.ceil(p.dist / p.speed * SPS);
        u.forced = { kind: 'slide', dx: dx * p.dist / steps, dy: dy * p.dist / steps, left: steps, p: p, bump: 0 };
        u.vx = u.vy = 0;
      }
    },
    backHop: {
      fire(b, u, job, p) {
        const t = b.closest(u, 99, function (o) { return TOUCH[o.atk.kind] || o.atk.kind === 'ram'; }) || b.closest(u, 99);
        if (t && edge(u, t) <= u.atk.range) b.throwBall(u, t, u.atk);
        b.dash(u, t ? u.x - t.x : -u.fx, t ? u.y - t.y : -u.fy, p, 'backHop', true);
      }
    },
    bail: {
      fire(b, u, job, p) {
        const t = b.closest(u, 99);
        u.tailT = p.hasteDur; u.tailP = { speedPermille: p.haste };
        b.dash(u, t ? u.x - t.x : -u.fx, t ? u.y - t.y : -u.fy, p, 'bail', true);
      }
    },
    shieldPush: {
      warn: true,
      fire(b, u, job, p) { const t = b.closest(u, 3); if (t) b.face(u, t.x, t.y); b.dash(u, u.fx, u.fy, p, 'shieldPush', false); }
    },
    tumble: {
      warn: true,
      fire(b, u, job, p) { const f = b.facing(u), t = f && f.alive ? f : b.closest(u, p.dist); if (t) b.face(u, t.x, t.y); b.dash(u, u.fx, u.fy, p, 'tumble', false); }
    },
    snowFling: { warn: true, fire(b, u, job, p) { b.splashFan(u, p, 'fling'); } },
    pointBlank: {
      warn: true,
      fire(b, u, job, p) { b.splashFan(u, p, 'pointBlank'); b.push(u, -u.fx, -u.fy, p.selfKnock); }
    },
    hardBrake: {
      fire(b, u, job, p) {
        b.splashFan(u, p, 'brake', true);
        u.rp = ''; u.ramT = -1; u.tired = 0; u.tiredNext = false; u.plow = false; u.spurT = 0; u.way = null; u.target = -1; u.ramHits.clear();
        u.vx = u.vy = 0; u.noRun = p.rest;
      }
    },
    mittenGrab: {
      warn: true,
      fit(b, u, p) { return b.mittens(u, p).length + b.nearMarks(u, p.radius).length > 0; },
      best(b, u, p) { return b.mittens(u, p).length + b.nearMarks(u, p.radius).length; },
      fire(b, u, job, p) {
        const list = b.mittens(u, p), fake = b.nearMarks(u, p.radius);
        for (const w of fake) b.damageWall(w, 1, u.id);   // 벗길 장갑이 없으니 가짜인 것이 드러난다
        if (!list.length && !fake.length) { b.ev({ k: 'whiff', id: u.id }); return 'half'; }
        for (const e of list) { for (let i = 0; i < e.cds.length; i++) e.cds[i] += e.hero ? p.heroAdd : p.add; e.mittenT = p.lock; }
        b.expose(u);
        b.ev({ k: 'mitten', id: u.id, x: u.x, y: u.y, r: p.radius + u.r, ids: list.map(function (e) { return e.id; }) });
      }
    },
    snowWall: {
      fire(b, u, job, p) {
        const mine = b.walls.filter(function (w) { return w.owner === u.owner && !w.doll; });
        if (mine.length >= b.R.skill.wallCap) b.dropWall(mine[0]);
        let nx = job.x - u.x, ny = job.y - u.y;
        const d = len(nx, ny);
        if (d < EPS) { nx = u.fx; ny = u.fy; } else { nx /= d; ny /= d; }
        const w = { id: b.nextWall++, kind: 'wall', x: job.x, y: job.y, ux: -ny, uy: nx, hl: p.length / 2, ht: p.thick / 2,
          hp: p.hp * 10, maxHp: p.hp * 10, owner: u.owner, team: u.team, src: u.id, until: b.now + p.life };
        b.walls.push(w);
        b.obstaclesChanged();
        b.ev({ k: 'wall', id: w.id, x: w.x, y: w.y, on: true });
      }
    },
    bigBall: {
      warn: true,
      fire(b, u, job, p) {
        b.shells.push({ id: b.nextShot++, kind: 'bigBall', x: job.x, y: job.y, sx: u.x, sy: u.y, t: p.flight, dur: p.flight, rIn: p.rIn, rOut: p.rOut,
          owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0,
          hit: { knock: p.knock, stun: p.stun }, lock: LOCK.bigBall, fn: p.friendlyNum, fd: p.friendlyDen, wallMult: 1, leave: p.leave });
        b.expose(u);
      }
    },
    bigIcicle: {
      fire(b, u, job, p, sk) {
        const t = b.units[job.target];
        if (!t.alive || t.hp - t.inst <= 0) return 'refund';
        b.expose(u);
        if (edge(u, t) > b.reachTo(u, sk, t.x, t.y) + b.R.attack.rangeSlack) { b.ev({ k: 'whiff', id: u.id }); return 'half'; }
        b.instantShot(u, t, p.damage, p.dtype, { stun: p.stun }, 1);
      }
    },
    // 약점 고드름: 한 적에게. 영웅이면 최대 체력에 비례해 더 아프다
    weakIcicle: {
      fire(b, u, job, p, sk) {
        const t = b.units[job.target];
        if (!t.alive || t.hp - t.inst <= 0) return 'refund';
        b.expose(u);
        if (edge(u, t) > b.reachTo(u, sk, t.x, t.y) + b.R.attack.rangeSlack) { b.ev({ k: 'whiff', id: u.id }); return 'half'; }
        const was = t.pd;
        b.from = 'weakIcicle';
        b.instantShot(u, t, p.damage, p.dtype, {}, 1);
        b.from = '';
        if (!t.hero || t.pd === was || b.now < t.weakT) return;   // 눈벽이나 바위가 막았으면 더 주지 않는다
        const full = Math.floor(t.maxHp * p.heroPermille / 1000), want = Math.floor(t.maxHp * p.heroPermille * b.halfFur(t) / 1000000), extra = b.ratioRoom(t, want);
        if (want < full) b.noteRune(t, 'thickFur', 0, full - want, t.id);
        if (extra <= 0) return;
        t.weakT = b.now + p.heroLock;
        const mid = t.pd;
        b.addDamage(t, extra, u, 'weak');
        t.inst += t.pd - mid;
      }
    },
    // 기 꺾는 북: 둘레의 보이는 적 모두에게 한 겹. 겹은 피해·치유를 넣는 때(settleHits)에 함께 걸린다
    dreadDrum: {
      warn: true,
      fit(b, u, p) { return b.gloomFor(u, p, false) > 0; },
      best(b, u, p) { return (u.beat > 0 ? -1000 : 0) + b.gloomFor(u, p, false); },
      fire(b, u, job, p) {
        const list = [];
        for (const v of b.live) if (b.canGloom(u, v, p)) { (v.pDread = v.pDread || []).push({ p: p, by: u.id }); list.push({ id: v.id, n: Math.min(p.max, v.dreads.length + v.pDread.length) }); }
        for (const w of b.nearMarks(u, p.radius, true)) { w.dreads = w.dreads.slice(w.dreads.length >= p.max ? 1 : 0).concat(b.now + p.dur); b.fadeDread(w); }
        b.count(u.owner, u.type, 'glooms', 1);
        b.gloomEv(u, 'on', { list: list, dur: p.dur });
      }
    },
    sprinkle: {
      fire(b, u, job, p) {
        const ids = [];
        for (const v of b.live) {
          if (v.team !== u.team || v.chill > 0 || v.sprinkleLock > 0) continue;
          if (len(v.x - job.x, v.y - job.y) - v.r > p.radius) continue;
          v.sprinkleLock = p.lock;
          v.snowT = p.dur; v.snowP = p; v.snowBy = u.id; v.snowMul = 1000 + b.dmgBuff(u);
          ids.push(v.id);
        }
        b.ev({ k: 'sprinkle', id: u.id, x: job.x, y: job.y, r: p.radius, dur: p.dur, ids: ids });
      }
    },
    // 꿰뚫는 고드름: 곧게 날아가며 선 위의 적을 모두 맞힌다. 뒷일은 처음 맞은 적에게만
    pierce: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        b.shots.push({ id: b.nextShot++, kind: 'pierce', homing: false, pierce: [], x: u.x, y: u.y, dx: u.fx, dy: u.fy, speed: p.projSpeed, left: p.range + u.r, width: p.width, target: -1,
          owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0, hit: { stun: p.stun }, wallMult: 1, lean: b.leanWalls(u) });
        b.expose(u);
      }
    },
    pit: { walk: true, canStart(b, u, job, p) { return b.pitAllowed(u, p); }, fire(b, u, job, p) { b.dig(u, p); } },
    bellTrap: { walk: true, canStart(b, u, job, p) { return b.pitAllowed(u, p); }, fire(b, u, job, p) { b.dig(u, p); } },
    springPad: { walk: true, canStart(b, u, job, p) { return b.pitAllowed(u, p); }, fire(b, u, job, p) { b.dig(u, p); } },
    throwTrap: {
      warn: true,
      fire(b, u, job, p) {
        const d = len(job.x - u.x, job.y - u.y) || 1, nx = -(job.y - u.y) / d, ny = (job.x - u.x) / d;
        for (let i = 0; i < p.count; i++) { const k = (i - (p.count - 1) / 2) * p.gap, to = b.clampSpot(job.x + nx * k, job.y + ny * k, p.radius); b.dig(u, p, to); }
        b.expose(u);
      }
    },
    smoke: {
      warn: true,
      fire(b, u, job, p) {
        const mine = b.smokes.filter(function (q) { return q.owner === u.owner; });
        if (mine.length >= p.cap) b.dropSmoke(mine[0], 'time');
        const o = { id: b.nextShot++, x: job.x, y: job.y, r: p.radius, reach: p.reach, owner: u.owner, team: u.team, until: b.now + p.dur };
        b.smokes.push(o); b.expose(u);
        b.ev({ k: 'smoke', what: 'on', smoke: o.id, id: u.id, team: u.team, x: o.x, y: o.y, r: o.r, dur: p.dur });
      }
    },
    decoy: { warn: true, fire(b, u, job, p) { b.setDecoys(u, job, p); b.expose(u); } },
    // 엇박 북: 같은 스텝에 나가는 스킬끼리 차례를 타지 않게 공격이 모두 끝난 뒤에 건다
    offbeat: {
      warn: true,
      fit(b, u, p) { return b.muteFor(u, p).length + b.muteMarks(u, p).length > 0; },
      best(b, u, p) { return (u.beat > 0 ? -1000 : 0) + b.muteFor(u, p).length + b.muteMarks(u, p).length; },
      fire(b, u, job, p) { b.mutes.push({ u: u, p: p }); }
    },
    digOut: { warn: true, fire(b, u, job, p) { b.clearOut(u, p); } },
    digIn: {
      warn: true,
      fire(b, u, job, p) {
        b.replaceOrder(u, { type: 'idle' });
        u.dug = 1; u.dugP = p; u.pop = 0; u.vx = u.vy = 0; u.reveal = 0; u.told.fill(0);
        b.ev({ k: 'dig', what: 'in', id: u.id, x: u.x, y: u.y });
      }
    },
    rescue: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        let to = null, bd = Infinity;
        for (const o of b.bodies) {
          if (o === u || o.team !== u.team || o.guide || o.forced) continue;
          const x = o.x - u.x, y = o.y - u.y, on = x * u.fx + y * u.fy;
          if (on <= 0 || on - o.r > p.range + u.r || Math.abs(x * u.fy - y * u.fx) > p.width / 2 + o.r || on >= bd) continue;
          bd = on; to = o;
        }
        const t = Math.max(1, Math.round((to ? bd : p.range) / p.projSpeed * SPS));
        b.ropes.push({ src: u.id, to: to ? to.id : -1, t: t, p: p });
        b.expose(u);
        b.ev({ k: 'rope', what: 'throw', id: u.id, to: to ? to.id : -1, x: u.x, y: u.y, dx: u.fx, dy: u.fy, dist: to ? bd : p.range, t: t });
        if (!to) return 'half';
      }
    },
    tickBoulder: {
      warn: true,
      canStart(b, u, job, p) { return len(job.x - u.x, job.y - u.y) >= p.minRange; },
      fire(b, u, job, p, sk) {
        const t = flightOf(p, p.minRange, sk.range, len(job.x - u.x, job.y - u.y));
        b.shells.push({ id: b.nextShot++, kind: 'tickBoulder', open: true, x: job.x, y: job.y, sx: u.x, sy: u.y, t: t, dur: t, rIn: p.rIn, rOut: p.rOut, owner: u.owner, team: u.team, src: u.id, type: u.type, base: 0, dtype: p.dtype, buff: b.dmgBuff(u), plant: p });
        b.expose(u);
        b.ev({ k: 'lob', id: u.id, x: job.x, y: job.y });
      }
    },
    snowTail: { fire(b, u, job, p) { u.trailT = p.dur; u.trailP = p; b.ev({ k: 'trail', what: 'on', id: u.id, dur: p.dur, every: p.every }); } },
    roll: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        b.rollers.push({ id: b.nextShot++, x: u.x + u.fx * u.r, y: u.y + u.fy * u.r, dx: u.fx, dy: u.fy, gone: 0, dist: p.dist, speed: p.speed, r: p.widthFrom / 2, from: p.widthFrom / 2, to: p.widthTo / 2,
          owner: u.owner, team: u.team, src: u.id, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0, hit: { knock: p.knock, stun: p.stun, slow: p.slow, slowDur: p.slowDur }, hits: [] });
        b.expose(u);
      }
    },
    longLine: { warn: true, fire(b, u, job, p) { b.face(u, job.x, job.y); b.throwLine(u, p, { stun: p.stun }, Infinity); b.expose(u); } },
    chargeDrum: {
      warn: true,
      solo: true,   // 같은 아군이 두 가락을 함께 받지 못하므로 곁에서 이미 치려는 중이면 거절한다
      fit(b, u, p) { return b.drumFor(u, p, false) > 0; },
      best(b, u, p) { return (u.beat > 0 ? -1000 : 0) + b.drumFor(u, p, false); },
      fire(b, u, job, p) {
        b.startBeat(u, p, 'chargeDrum');
      }
    },
    // 눈덩이 차기: 곧게 날아가 처음 맞은 적만 밀어낸다
    // 튕기는 눈덩이: 겨눈 적을 따라가 맞고, 그 둘레의 다른 적에게 튄다(튀는 일은 hopShot)
    bounce: {
      aim(b, u, p) { return b.aimTarget(u, p.range); },
      fire(b, u, job, p) {
        const t = b.foeOf(job.target);
        if (!t.alive) return 'refund';
        b.face(u, t.x, t.y);
        b.shots.push({ id: b.nextShot++, kind: 'bounce', homing: true, x: u.x, y: u.y, dx: u.fx, dy: u.fy, speed: p.projSpeed, left: 99, width: 0, target: t.id, hop: p,
          owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0, hit: { pile: p.pile }, splash: null, wallMult: 1, lean: b.leanWalls(u) });
        b.expose(u);
      }
    },
    brace: {
      fire(b, u, job, p) {
        const e = b.pickTarget(u, { kind: 'aim' }, 'near', u.body.sight, -9, 0);
        if (e) b.face(u, e.x, e.y);
        u.braceT = p.dur; u.braceP = p; u.braceN = 0; u.vx = u.vy = 0;
        b.ev({ k: 'brace', what: 'on', id: u.id, x: u.x, y: u.y, dx: u.fx, dy: u.fy, r: u.r + p.cover, dur: p.dur });
      }
    },
    tripleShot: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        for (let i = 0; i < p.shells; i++) {
          const k = (i - (p.shells - 1) / 2) * p.gap, x = job.x + u.fx * k, y = job.y + u.fy * k, t = p.flight + i * p.every;
          b.shells.push({ id: b.nextShot++, kind: 'triple', x: x, y: y, sx: u.x, sy: u.y, t: t, dur: t, rIn: p.rIn, rOut: p.rOut, owner: u.owner, team: u.team, src: u.id, type: u.type,
            base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0, hit: { knock: p.knock, stun: p.stun }, lock: LOCK.triple, fn: 0, fd: 1, wallMult: 1, leave: p.leave });
          b.ev({ k: 'lob', id: u.id, x: x, y: y });
        }
        b.expose(u);
      }
    },
    tailwind: {
      fit(b, u, p, at) { return b.windAt(u, p, at).length > 0; },
      best(b, u, p, at) { return b.windAt(u, p, at).length; },
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        const ids = [];
        for (const v of b.windAt(u, p, job)) { v.tailT = p.dur; v.tailP = p; v.slow = 0; v.slowT = 0; ids.push(v.id); }
        b.ev({ k: 'tailwind', id: u.id, team: u.team, x: u.x, y: u.y, dx: u.fx, dy: u.fy, len: p.range + u.r, width: p.width, dur: p.dur, ids: ids });
      }
    },
    iceArmor: {
      fit(b, u, p, at) { return b.coatable(u, p, at).length > 0; },
      fire(b, u, job, p) {
        for (const t of b.coatable(u, p, job).slice(0, p.max)) {
          t.coat = t.coatMax = Math.floor(t.maxHp * (t.hero ? p.heroPermille : p.permille) / 1000); t.coatT = p.dur; t.coatBy = u.id; t.coatBar = b.now + p.lock;
          b.ev({ k: 'armor', what: 'on', id: t.id, by: u.id, n: t.coat, dur: p.dur });
        }
      }
    },
    shareSnow: {
      fit(b, u, p, at) { return !!b.sharee(u, p, at); },
      fire(b, u, job, p, sk) {
        const t = job.target >= 0 ? b.units[job.target] : b.sharee(u, p, job);
        if (!t || !t.alive || t.hp >= t.maxHp || t.chill > 0 || edge(u, t) > sk.range + p.radius) return 'refund';
        b.addHeal(t, Math.floor(p.amount * (1000 + b.dmgBuff(u)) / 100), u);
        const n = Math.min(p.cost * 10, u.hp - u.pd - 10);
        if (n > 0) { u.pd += n; }
        b.ev({ k: 'share', id: u.id, to: t.id, n: p.amount * 10, cost: Math.max(0, n) });
      }
    },
    snowHeap: {
      fire(b, u, job, p) {
        const mine = b.heaps.filter(function (o) { return o.owner === u.owner; });
        if (mine.length >= p.cap) b.dropHeap(mine[0], 'cap');
        const o = { id: b.nextShot++, x: job.x, y: job.y, r: p.radius, owner: u.owner, team: u.team, src: u.id, until: b.now + p.life, p: p };
        b.heaps.push(o);
        b.ev({ k: 'heap', what: 'on', id: o.id, by: u.id, x: o.x, y: o.y, r: o.r, dur: p.life });
      }
    },
    headwind: {
      warn: true,
      fire(b, u, job, p) {
        const e0 = b.pickTarget(u, { kind: 'aim' }, 'near', p.range, -9, 0), ids = [];
        if (e0) b.face(u, e0.x, e0.y);
        b.reveal(b.fanMarks(u, u.fx, u.fy, p.range, 0.5), u);
        for (const e of b.live) {
          const x = e.x - u.x, y = e.y - u.y;
          if (e.team === u.team || edge(u, e) > p.range || x * u.fx + y * u.fy < len(x, y) * 0.5) continue;
          b.addEffects(e, { knock: p.knock, stun: p.stun }, x, y, u);
          e.snowT = 0;   // 함박눈도 날아간다
          ids.push(e.id);
        }
        for (const o of b.smokes.slice()) if (len(o.x - u.x, o.y - u.y) <= p.range + u.r + o.r) b.dropSmoke(o, 'wind');
        b.expose(u);
        b.ev({ k: 'headwind', id: u.id, team: u.team, x: u.x, y: u.y, dx: u.fx, dy: u.fy, r: p.range + u.r, ids: ids });
      }
    },
    flash: { fire(b, u, job, p) { if (u.fuse < 0) u.flashP = p; b.light(u); } },
    holdDrum: {
      warn: true,
      solo: true,
      fit(b, u, p) { return b.drumFor(u, p, false) > 0; },
      best(b, u, p) { return (u.beat > 0 ? -1000 : 0) + b.drumFor(u, p, false); },
      fire(b, u, job, p) { for (const id of b.startBeat(u, p, 'holdDrum')) { const v = b.units[id]; v.stun = 0; if (v.tiredNext) b.tire(v); v.slow = 0; v.slowT = 0; } }
    },
    earSpin: {
      warn: true,
      fire(b, u, job, p) { u.spinT = p.dur; u.spinP = p; u.vx = u.vy = 0; b.expose(u); b.ev({ k: 'spin', what: 'on', id: u.id, x: u.x, y: u.y, r: p.radius + u.r, dur: p.dur, every: p.every }); }
    },
    stomp: {
      warn: true,
      fire(b, u, job, p) {
        const ids = [];
        b.expose(u);
        b.reveal(b.nearMarks(u, p.radius), u);
        for (const e of b.live) {
          if (e.team === u.team || edge(u, e) > p.radius) continue;
          b.addDamage(e, b.harm(u, e, p.damage, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'stomp', p.damage);
          b.addEffects(e, { stun: p.stun, slow: p.slow, slowDur: p.slowDur }, e.x - u.x, e.y - u.y, u);
          ids.push(e.id);
        }
        b.ev({ k: 'stomp', id: u.id, x: u.x, y: u.y, r: p.radius + u.r, ids: ids });
      }
    },
    ballKick: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        b.shots.push({ id: b.nextShot++, kind: 'kick', homing: false, x: u.x, y: u.y, dx: u.fx, dy: u.fy, speed: p.projSpeed, left: p.range + u.r, width: p.width, target: -1,
          owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0, hit: { knock: p.knock, stun: p.stun }, wallMult: 1, lean: b.leanWalls(u) });
        b.expose(u);
      }
    },
    // 뒷발차기: 곁의 적 하나를 고른 자리 쪽으로 날린다. 멈칫 면역인 적은 날아가지 않는다(겹침 규칙 5)
    hindKick: {
      fire(b, u, job, p, sk) {
        const t = b.units[job.target];
        if (!t.alive) return 'refund';
        b.expose(u);
        if (edge(u, t) > sk.range + b.R.attack.meleeSlack) { b.ev({ k: 'whiff', id: u.id }); return 'half'; }
        let dx = job.ax === undefined ? t.x - u.x : job.ax - t.x, dy = job.ay === undefined ? t.y - u.y : job.ay - t.y;
        if (len(dx, dy) < EPS) { dx = t.x - u.x; dy = t.y - u.y; }
        b.strike(u, t, p.damage, p.dtype, { stun: p.stun, pull: { dist: t.w > p.heavyWeight ? p.heavyDist : p.dist, steps: p.steps, dx: dx, dy: dy, bump: { base: 0, stun: p.stun, src: u } } }, false, 1, 1);
      }
    },
    snowBlade: { fire(b, u, job, p) { u.bladeT = p.dur; u.slow = 0; u.slowT = 0; b.ev({ k: 'blade', what: 'on', id: u.id, dur: p.dur }); } },
    jump: {
      fire(b, u, job, p) {
        const go = u.wdx * u.wdx + u.wdy * u.wdy > 0.5 && u.order.type !== 'idle', x = go ? u.wdx : u.fx, y = go ? u.wdy : u.fy;
        b.dash(u, x, y, p, 'jump', true);
        u.forced.over = true; u.air = true;
      }
    },
    drag: {
      warn: true,
      fit(b, u, p) { return b.draggable(u, p.range) !== null; },
      best(b, u, p) { const t = b.draggable(u, p.range); return t ? t.price : -1; },
      fire(b, u, job, p) {
        const t = b.draggable(u, p.range + b.R.attack.meleeSlack);
        b.expose(u);
        if (t && t.look) { b.damageWall(t, 1, u.id); b.ev({ k: 'drag', what: 'miss', id: u.id }); return; }   // 물고 보니 눈사람이다
        if (!t || steady(t) || t.bladeT > 0) { b.ev({ k: 'drag', what: 'miss', id: u.id }); return 'half'; }
        const x = u.x - t.x, y = u.y - t.y, d = len(x, y) || 1, dist = t.w > p.heavyWeight ? p.heavyDist : p.dist;
        b.face(u, t.x, t.y);
        b.addDamage(t, b.harm(u, t, p.damage, p.dtype, b.dmgBuff(u), false, 1, 1), u, 'skill', p.damage);
        b.setStun(t, p.steps, false);
        b.push(t, x, y, dist, p.steps);
        u.forced = { kind: 'slide', name: 'drag', dx: x / d * dist / p.steps, dy: y / d * dist / p.steps, left: p.steps, total: p.steps, p: p, bump: 0, free: true, hits: [] };
        u.vx = u.vy = 0; u.dragTo = t.id; u.dragF = t.forced; u.dragEnd = b.now + p.steps;
        b.ev({ k: 'drag', what: 'on', id: u.id, to: t.id, dx: x / d, dy: y / d, dist: dist, t: p.steps });
      }
    },
    scatter: {
      warn: true,
      canStart(b, u, job, p) { return len(job.x - u.x, job.y - u.y) >= p.minRange; },
      fire(b, u, job, p, sk) {
        const t = flightOf(p, p.minRange, sk.range, len(job.x - u.x, job.y - u.y));
        for (let i = 0; i < SPRAY8.length; i++) {
          const d = DIRS[SPRAY8[i]], r = i < 2 ? p.inner : p.outer, x = job.x + d[0] * r, y = job.y + d[1] * r, n = t + i * p.every;
          b.shells.push({ id: b.nextShot++, kind: 'scatter', open: true, x: x, y: y, sx: u.x, sy: u.y, t: n, dur: n, rIn: p.rIn, rOut: p.rOut, owner: u.owner, team: u.team, src: u.id, type: u.type,
            base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0, hit: { knock: p.knock, stun: p.stun }, lock: LOCK.scatter, fn: p.friendlyNum, fd: p.friendlyDen, wallMult: 1, leave: p.leave });
          b.ev({ k: 'lob', id: u.id, x: x, y: y });
        }
        b.expose(u);
      }
    },
    patchUp: {
      warn: true,
      fire(b, u, job, p) { u.patchT = p.dur; u.patchP = p; u.patchN = 0; u.patchAt = b.now; u.vx = u.vy = 0; b.ev({ k: 'patch', what: 'on', id: u.id, x: u.x, y: u.y, dur: p.dur }); }
    },
    lineFence: {
      warn: true,
      fire(b, u, job, p) {
        b.face(u, job.x, job.y);
        const x = u.x + u.fx * p.ahead, y = u.y + u.fy * p.ahead, h = p.length / 2;
        const f = { id: b.nextShot++, x0: x - u.fy * h, y0: y + u.fx * h, x1: x + u.fy * h, y1: y - u.fx * h, owner: u.owner, team: u.team, src: u.id, born: b.now, armAt: b.now + p.arm, until: b.now + p.dur, left: p.trips, p: p, hits: [] };
        b.fences.push(f); b.expose(u);
        b.ev({ k: 'fence', what: 'on', fence: f.id, id: u.id, team: u.team, x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1, dur: p.dur });
      }
    },
    lap: { fire(b, u, job, p) { u.spurT = p.dur; u.spurMult = p.accelMult; } },
    pounce: {
      aim(b, u, p) { return b.aimTarget(u, p.dist); },
      fire(b, u, job, p) {
        const t = b.foeOf(job.target), steps = Math.ceil(p.dist / p.speed * SPS);
        if (t !== GONE) b.face(u, t.x, t.y);
        u.forced = { kind: 'slide', name: 'pounce', air: true, dx: u.fx * p.dist / steps, dy: u.fy * p.dist / steps, left: steps, total: steps, p: p, bump: 0 };
        u.vx = u.vy = 0;
      }
    },
    bigBoulder: {
      warn: true,
      canStart(b, u, job, p) { return len(job.x - u.x, job.y - u.y) >= p.minRange; },
      fire(b, u, job, p, sk) {
        const t = flightOf(p, p.minRange, sk.range, len(job.x - u.x, job.y - u.y));
        b.shells.push({ id: b.nextShot++, kind: 'bigBoulder', open: true, x: job.x, y: job.y, sx: u.x, sy: u.y, t: t, dur: t, rIn: p.rIn, rOut: p.rOut,
          owner: u.owner, team: u.team, src: u.id, type: u.type, base: p.damage, dtype: p.dtype, buff: b.dmgBuff(u), low: u.hill < 0,
          hit: { knock: p.knock, stun: p.stun }, lock: LOCK.bigBoulder, fn: p.friendlyNum, fd: p.friendlyDen, wallMult: 1, leave: p.leave });
        b.expose(u);
        b.ev({ k: 'lob', id: u.id, x: job.x, y: job.y });
      }
    },
    hopSlam: {
      warn: true,
      fire(b, u, job, p) {
        const to = b.clampSpot(job.x, job.y, u.r);
        u.forced = { kind: 'leap', name: 'leap', air: true, dx: (to.x - u.x) / p.flight, dy: (to.y - u.y) / p.flight, left: p.flight, total: p.flight, p: p, bump: 0 };
        u.air = true; u.vx = u.vy = 0;
      }
    },
    spur: { fire(b, u, job, p) { u.spurT = p.dur; u.spurMult = p.accelMult; } },
    lightFuse: { fire(b, u) { b.light(u); } },
    blizzard: { warn: true, fire(b, u, job, p) { u.blizT = p.dur; u.blizP = p; b.windEv(u, 'on', { dur: p.dur }); u.atk = Object.assign({}, u.def.attack, { range: p.range, acquire: Math.max(u.def.attack.acquire, p.range) }); } },
    tickBall: {
      canStart(b, u, job, p) {
        if (b.ballAllowed(u.owner, job.x, job.y, p) && (!job.auto || b.ballFair(u, job.x, job.y, p))) return true;
        if (job.auto) b.comeBack(u, job);   // 가는 사이에 우리 앞줄이 원 안에 들어왔으면 안 묻고 돌아 나온다
        return false;
      },
      fire(b, u, job, p) {
        if (!b.ballAllowed(u.owner, job.x, job.y, p)) { b.endSabotage(u); return 'refund'; }
        const ball = { id: b.nextShot++, x: job.x, y: job.y, t: p.fuse, dur: p.fuse, rIn: p.rIn, rOut: p.rOut, owner: u.owner, team: u.team,
          src: u.id, buff: b.dmgBuff(u), p: p, defuse: 0, defuser: -1 };
        b.balls.push(ball);
        b.count(u.owner, u.type, 'planted', 1);
        b.ev({ k: 'plant', id: ball.id, x: ball.x, y: ball.y });
        b.endSabotage(u);
        const then = u.then;   // 저절로 돌아서는 것이지 사람의 새 명령이 아니다. 이어 누른 스킬은 남긴다
        if (job.auto) b.comeBack(u, job); else b.replaceOrder(u, { type: 'return' });
        u.then = then;
      }
    },
    flare: {
      fire(b, u, job, p) {
        b.flares.push({ x: job.x, y: job.y, r: p.radius, team: u.team, until: b.now + p.dur });
        b.ev({ k: 'flare', x: job.x, y: job.y });
      }
    },
    plantFlag: {
      canStart(b, u, job) { return !!b.flagOf(u) && (!job || b.flagRoom(job.x, job.y, b.flagOf(u))); },
      fire(b, u, job) { b.raiseFlag(u, job.x, job.y); }
    }
  };

  function guideDef(R, steal) {
    const g = R.guide;
    return { id: 'guide', no: 0, name: '길잡이 펭귄', tier: 0, price: 0, hand: 1,
      body: { size: 'S', radius: g.radius, weight: g.weight, hp: g.hp, armor: 0, speed: g.speed, accel: g.accel, sight: g.sight, line: 2, slides: true },
      attack: { kind: 'none', acquire: 0, prefer: 'near' }, skillSlots: steal ? 2 : 1, equipped: steal ? ['flare', 'plantFlag'] : ['flare'],
      skills: [{ id: 'flare', name: '조명 폭죽', cast: 'point', who: 'one', range: g.flareRange, windup: 0, cooldown: g.flareCooldown,
        p: { radius: g.flareRadius, dur: g.flareDur } }].concat(steal ? [{ id: 'plantFlag', name: '진영 세우기', cast: 'point', who: 'one', range: g.steal.plantRange, windup: g.steal.plantSteps, cooldown: 0, p: {} }] : []) };
  }
  // 캠프 깃발이 서 있는 자리. 캠프의 바깥쪽(맵 끝 쪽)이라 병사들이 모이는 데를 비킨다
  function flagSpot(F, c) {
    const x = c[0], y = c[1], side = Math.min(x, F.w - x) <= Math.min(y, F.h - y);
    const k = (side ? x < F.w / 2 : y < F.h / 2) ? -1 : 1;   // 맵을 180도 돌려도 같은 자리가 되게 옆으로 비키는 쪽도 함께 뒤집는다
    return side ? { x: x + 4.4 * k, y: y + 3 * k } : { x: x - 3 * k, y: y + 4.4 * k };
  }

  // 기술로 던진 것과 기술로 터뜨린 것(보통 공격과 가른다). view/battle-hits.js 의 표와 같다
  const AIM_SHOTS = { packed: 1, pierce: 1, bounce: 1, kick: 1, slide: 1, weakIcicle: 1, marble: 1 }, AIM_BOOMS = { bigBall: 1, triple: 1, bigBoulder: 1, tickBoulder: 1, scatter: 1, leap: 1, tick: 1, bomb: 1, flash: 1, bigSpore: 1, bigLantern: 1, bigPotato: 1, fireworks: 1, kingMarble: 1, sootCloud: 1, giantBall: 1, foxFire: 1 };

  class Battle {
    constructor(cfg) {
      const data = cfg.data || BASE;
      const R = this.R = data.RULES;
      const rules = cfg.rules || {};
      const pick = function (k, d) { return rules[k] === undefined ? d : rules[k]; };
      this.opt = {
        storm: pick('storm', R.storm.enabled), flag: pick('flag', R.flag.enabled), guide: pick('guide', R.guide.enabled), steal: pick('guide', R.guide.enabled) && pick('steal', R.guide.steal.enabled), reserve: pick('reserve', R.reserve.enabled), autoReserve: pick('autoReserve', R.reserve.auto),
        fog: pick('fog', true), pile: pick('pile', true), hill: pick('hill', true), lastStand: pick('lastStand', true), matchSteps: pick('matchSteps', R.time.matchSteps),
        items: pick('items', R.items.enabled && cfg.jitter !== undefined && cfg.jitter !== null),   // 시드가 없는 판(시험장)에는 안 나온다
        events: cfg.events !== false
      };
      if (!cfg.players || cfg.players.length < 1 || cfg.players.length > 4) throw new Error('한 판은 1~4명이어야 합니다');
      if (!cfg.anyArmy) cfg.players.forEach(function (p, i) {
        const why = checkArmy(p, data, cfg.army);
        if (why) throw new Error((i + 1) + '번째 사람의 부대를 받을 수 없습니다. ' + why);
      });
      this.army = armyLimits(R, cfg.army);
      this.defs = {}; this.autoAt = {};
      for (const d of unitTable(data)) this.defs[d.id] = d;
      this.now = 0; this.seed = cfg.jitter | 0;   // seed: 치명타의 해시가 읽는 전투 시드(시드가 없는 판은 0)
      this.over = false; this.finale = -1;   // 마지막 결전이 시작된 스텝(-1: 아직)
      this.result = null;
      this.field = makeField(R, cfg.field, cfg.players.length);
      const fx = Math.max(this.field.flag[0], this.field.w - this.field.flag[0]), fy = Math.max(this.field.flag[1], this.field.h - this.field.flag[1]);
      this.stormFull = len(fx, fy); this.scale = fieldScale(R, this.field);
      this.rocks = this.field.rocks.map(boxOfRock);
      this.tall = this.rocks.filter(function (o) { return !o.low; });   // 눈덩이를 막는 것
      this.hilly = this.field.land.length > 0 || this.field.slabs.length > 0;
      this.walls = []; this.shots = []; this.hopped = []; this.bracers = []; this.heaps = []; this.shells = []; this.balls = []; this.flares = []; this.banners = []; this.prints = []; this.blasts = [];
      this.pits = []; this.rollers = []; this.lines = []; this.nextPit = 1; this.ropes = []; this.fences = []; this.smokes = []; this.decoys = []; this.mutes = [];
      this.nextShot = 1; this.nextWall = 1; this.nextGroup = 1;
      this.events = []; this.log = []; this.inbox = [];
      this.units = []; this.live = []; this.bodies = [];
      this.slid = []; this.broken = [];
      this.players = []; this.from = ''; this.stats = []; this.runeStats = []; this.castStats = []; this.piles = [];
      this.teams = 0;
      this.press = {};
      this.obsVersion = 0; this.grids = null;
      this.flagHolder = -1;
      const rand = cfg.jitter === undefined || cfg.jitter === null ? null : mulberry32(cfg.jitter);
      this.setupPlayers(cfg, rand);
      for (const u of this.units) u.told = new Int32Array(this.teams);   // 편마다 언제까지 드러나나. 편 수는 사람을 다 앉힌 뒤에야 안다
      this.items = []; this.snowmen = []; this.starT = [0, 0, 0, 0]; this.warm = [];
      if (this.opt.items) this.planItems(cfg.jitter || 0);
      this.gauge = new Array(this.teams).fill(0);
      this.seen = []; this.shown = []; this.known = []; this.ghosts = [];
      for (let t = 0; t < this.teams; t++) {
        this.seen.push(new Uint8Array(this.units.length)); this.shown.push(new Uint8Array(this.units.length));
        this.known.push(this.units.map(function (u) { return { x: u.x, y: u.y }; })); this.ghosts.push(new Map());
      }
      this.standing = new Array(this.teams).fill(0); this.last = new Array(this.teams).fill(false);
      this.lastFell = new Array(this.teams).fill(false);
      this.refreshLive();
      this.lastWorth = [];
      for (let t = 0; t < this.teams; t++) this.lastWorth.push(this.worth(t));
      this.look();
    }

    // ───────── 만들기 ─────────
    setupPlayers(cfg, rand) {
      const R = this.R;
      const self = this;
      cfg.players.forEach(function (p, i) {
        const team = p.team === undefined ? i : p.team;
        if (team + 1 > self.teams) self.teams = team + 1;
        const slots = seated(p.slots || [], p.persona, self.defs, cfg.drafts === true);
        if (slots.length > self.army.slots) throw new Error('칸은 ' + self.army.slots + '개까지입니다');
        const buff = { strong: 0, tough: 0 };
        if (p.buff && p.buff.tier > 0) {
          const k = Math.min(p.buff.tier, R.buff.maxTier) - 1;
          if (p.buff.kind === 'strong') buff.strong = R.buff.strongPermille[k];
          else if (p.buff.kind === 'tough') buff.tough = R.buff.toughPermille[k];
          else buff.strong = buff.tough = R.buff.bothPermille[k];
        }
        const camp = self.field.camps[i], wrong = badFaction(R, p);
        if (wrong) throw new Error(wrong);
        const tribe = p.tribe === undefined ? 'snow' : p.tribe;
        if (TRIBES.indexOf(tribe) < 0) throw new Error('없는 종족입니다: ' + tribe);
        if (tribe !== 'snow' && !MODULES[tribe]) throw new Error('종족 모듈이 읽히지 않았습니다(core/tribes.js): ' + tribe);   // 기기마다 다르게 읽혀 결정론이 깨지는 일을 막는다
        const bigRune = p.faction && p.faction.big ? R.faction.big.find(function (r) { return r.id === p.faction.big; }) : null, big = bigRune ? { id: bigRune.id, p: bigRune.p } : { id: '', p: {} };
        const V = big.id === 'vanguard' ? Object.assign({}, R.reserve, big.p) : R.reserve;   // 이 사람의 예비대 수치
        self.players.push({ id: i, team: team, camp: { x: camp[0], y: camp[1] }, buff: buff, slots: slots, faction: p.faction || null, tribe: tribe, big: big, waves: V, again: 0, late: false, lead: -1, reserveCall: [], nextCall: V.earliestStep, early: 0, clock: 0, guide: -1, auto: [], autoOff: [], hand: !!p.hand });
        self.callHooks('player', self.players[i], p);
        self.stats.push({}); self.runeStats.push(slots.map(function () { return {}; })); self.castStats.push(slots.map(function () { return {}; }));
        slots.forEach(function (s, si) {
          const def = self.defs[s.unit];
          if (!def) throw new Error('없는 병종입니다: ' + s.unit);
          if (!KINDS[def.attack.kind]) throw new Error('아직 만들지 않은 공격 방식입니다: ' + def.name + ' (' + def.attack.kind + ')');
          const off = {}, why = badRunes(R, def, s), worn = why ? null : dressed(def, pickedRunes(R, def, s, p.faction));
          if (why) throw new Error(why);
          if (s.auto) for (const k of def.skills) if (k.auto && s.auto.indexOf(k.id) < 0) off[k.id] = true;
          self.players[i].auto.push(!s.auto || s.auto.length > 0); self.players[i].autoOff.push(off);
          for (let n = 0; n < s.count; n++) self.makeUnit(self.players[i], si, worn, s);
        });
        const all = self.units.filter(function (u) { return u.owner === i; });
        if (all.length > self.army.maxUnits) throw new Error('한 사람은 ' + self.army.maxUnits + '개체까지입니다');
        if (self.opt.reserve) self.holdBack(all, slots, V);
        const mine = all.filter(function (u) { return u.alive; });
        let sum = 0;
        for (const u of all) sum += u.maxHp;
        self.piles.push(self.opt.pile ? Math.floor(sum * R.camp.pilePermille / 1000) : 0);
        self.place(mine, self.players[i], rand);
        if (p.positions) mine.forEach(function (u, k) { if (p.positions[k]) { u.x = p.positions[k][0]; u.y = p.positions[k][1]; self.settle(u); } });
      });
      if (!this.opt.guide) return;
      const gd = guideDef(R, this.opt.steal);
      for (const p of this.players) {
        const u = this.makeUnit(p, -1, gd);
        u.guide = true; u.x = p.camp.x; u.y = p.camp.y; p.guide = u.id;
        this.settle(u);
      }
      // 깃발: 주인(owner)은 늘 그대로다. state home 제자리 / held 길잡이 by 가 들고 있음 / drop 떨어짐 / up 사람 at 이 꽂음
      if (this.opt.steal) for (const p of this.players) { const s = flagSpot(this.field, [p.camp.x, p.camp.y]); this.banners.push({ owner: p.id, team: p.team, hx: s.x, hy: s.y, x: s.x, y: s.y, state: 'home', by: -1, at: -1, who: -1, work: 0, since: 0 }); }
    }

    // 예비대로 남길 유닛을 정한다. 칸에 직접 적었으면(reserve) 그 수대로, 아니면 부대의 값으로 나눈다
    holdBack(all, slots, V) {
      const hold = function (u, wave) { u.alive = false; u.inReserve = true; u.wave = wave; };
      if (!this.opt.autoReserve || slots.some(function (s) { return s.reserve !== undefined; })) {
        slots.forEach(function (s, si) { all.filter(function (u) { return u.slot === si; }).slice(s.count - (s.reserve || 0)).forEach(function (u) { hold(u, si); }); });
        return;
      }
      // 칸마다 첫 병사를 앞에 두고, 나머지는 칸의 비율대로 고르게 섞은 차례
      const at = {}, line = [], total = all.reduce(function (a, u) { return a + u.price; }, 0);
      for (const u of all) if (!u.hero) { const n = at[u.slot] = (at[u.slot] || 0) + 1; line.push({ u: u, key: n === 1 ? 0 : (n - 0.5) / slots[u.slot].count }); }
      line.sort(function (a, b) { return a.key - b.key || a.u.id - b.u.id; });
      let rest = line.map(function (o) { return o.u; }), heroes = all.filter(function (u) { return u.hero; }), sum = 0, wave = 0;
      for (let k = 0; k <= V.waves; k++) {
        const goal = total * (V.startPermille + (1000 - V.startPermille) * k / V.waves) / 1000, got = [];
        if (k >= V.heroWave) { for (const h of heroes) { got.push(h); sum += h.price; } heroes = []; }
        rest = rest.filter(function (u, i) {
          // 지금까지 나온 값이 목표에 가까워질 때만 넣는다. 처음에는 병사가 적어도 한 명, 영웅과 함께면 칸마다 한 명
          const must = k === V.waves || (k === 0 && (i === 0 || (V.heroWave === 0 && got.length > 0 && got[0].hero && at[u.slot] > 0)));
          if (!must && sum + u.price / 2 > goal) return true;
          at[u.slot] = 0; got.push(u); sum += u.price;
          return false;
        });
        if (k > 0 && got.length) { for (const u of got) hold(u, wave); wave++; }
      }
      // 영웅이 든 첫 무리는 일찍 온다. 당긴 만큼은 다음 무리에 되돌린다(썰매 편지와 같은 셈)
      const p = all.length ? this.players[all[0].owner] : null, first = V.heroStep;
      if (p && first < V.earliestStep && all.some(function (u) { return u.hero && u.inReserve && u.wave === 0; })) { p.nextCall = first; p.early = V.earliestStep - first; }
    }
    makeUnit(player, slot, def, pick) {
      const R = this.R, B = def.body;
      const maxHp = Math.floor(Math.round(B.hp * (slot < 0 ? 1000 : R.num.unitHpPermille) / 1000) * R.num.hpScale * (1000 + (slot < 0 ? 0 : player.buff.tough)) / 1000);
      const bad = badSkills(def, pick);
      if (bad) throw new Error(bad);
      const skills = pickedSkills(def, pick).map(function (id) { return def.skills.find(function (k) { return k.id === id; }); });
      for (const s of skills) if (!SKILLS[s.id]) throw new Error('아직 만들지 않은 스킬입니다: ' + s.name);
      const u = {
        id: this.units.length, owner: player.id, team: player.team, slot: slot, type: def.id, def: def, body: B, atk: def.attack, alt: def.alt || null, skills: skills, cds: skills.map(function (s) { return def.hero && R.skill.heroReady ? 0 : Math.floor(s.cooldown * R.skill.startCdPermille / 1000); }), castI: -1, blizP: null,
        get skill() { return this.skills[0] || null; }, get cast() { return this.castI >= 0 && (this.job || (this.act !== '' && this.actKind === 'skill')) ? this.skills[this.castI] : null; },
        get skillCd() { return this.cds.length ? this.cds[0] : 0; }, set skillCd(v) { if (this.cds.length) this.cds[0] = v; },
        phase: 0,   // 대상을 다시 고르는 박자. 전체 번호로 나누면 앞사람과 뒷사람의 박자가 달라져 한쪽이 유리하다(확인함)
        guide: false, inReserve: false, coming: false, again: false, wave: 0, gone: false, alive: true, x: 0, y: 0, vx: 0, vy: 0, fx: 1, fy: 0, r: B.radius, w: B.weight, hp: maxHp, maxHp: maxHp,
        price: def.price, hill: -1, z: 0, bush: -1,
        order: { type: 'idle' }, queue: [], pending: null, job: null, then: null, repos: null, homeX: 0, homeY: 0, wander: false, spread: false,
        target: -1, engX: 0, engY: 0, engT: 0, struck: -9999, hurtT: -9999, steer: false, side: 0, sideT: -9999, ignore: -1, ignoreT: 0, spot: null,
        skate: 0,
        jamX: 0, jamY: 0, jamT: 0, slipT: -9, sq: 0, sqN: 0, cramp: 0, palT: -9, inT: -9, free: 0, wdx: 0, wdy: 0, mvx: 0, mvy: 0, neck: false, turn: 0, turnT: -9,
        path: null, pathV: -1, pathT: -999, pathI: 0, pathX: 0, pathY: 0, pathFail: false, boxed: false,
        act: '', actKind: '', actT: 0, actDur: 0, actTarget: -1, actWall: -1, cd: 0,
        fuse: -1, aimed: null, sprayT: 0, blizT: 0, spurT: 0, spurMult: 1,
        stun: 0, stunLen: 0, immune: 0, slow: 0, slowT: 0, reveal: 0, chill: 0, healLock: 0, sprinkleLock: 0, pile: 0, pileT: 0, pileRest: 0,
        locks: new Int32Array(4 * LOCK.count), forced: null, lastHurt: -9999, lastAct: -9999,
        // 한 스텝 동안 모아 두는 것
        pd: 0, inst: 0, ph: 0, pBy: -1, healBy: null, pStun: 0, pKnock: 0, pkx: 0, pky: 0, pSlow: 0, pSlowT: 0, pChill: 0, pReveal: 0, told: null, showT: 0, pPile: 0,
        ox: 0, oy: 0, ovx: 0, ovy: 0,
        // 이동
        go: false, gx: 0, gy: 0, gstop: true, cap: 0, bnx: 0, bny: 0, bnT: -9, pgx: 0, pgy: 0, pgT: 0, ring: 0, stillT: 0, flask: null,
        // 썰매
        // 버티기, 등바람, 얼음 갑옷(10배 정수). shotT 는 직사를 맞은 때, lately 는 요 몇 초 맞은 피해(저절로 쓰는 스킬이 읽는다)
        bladeT: 0, dragTo: -1, dragF: null, dragEnd: 0, patchT: 0, patchP: null, patchN: 0, patchAt: 0, wdx: 0, wdy: 0,   // 눈삽날, 물고 끌기, 눈 뭉쳐 붙이기, 가려는 쪽
        braceT: 0, braceP: null, braceN: 0, tailT: 0, tailP: null, mittenT: 0, muteT: 0, muteBar: 0, mark: -1, markT: -99, ramAt: -1, dug: 0, dugP: null, pop: 0, trailT: 0, trailP: null, coat: 0, coatMax: 0, coatT: 0, coatBy: -1, coatBar: 0, song: '', spinT: 0, spinP: null, flashP: null, shotT: -9999, lately: 0,
        rp: '', ramT: -1, plow: false, tired: 0, tiredNext: false, noAccel: 0, ldx: 0, ldy: 0, lex: 0, ley: 0, lcx: 0, lcy: 0, rsx: 0, rsy: 0,
        hx: 0, hy: 0, hT: 0, way: null, jam: 0, noRun: 0, ramHits: def.attack.kind === 'ram' ? new Map() : null, runs: 0,
        winded: 0,
        drumT: 0, drumP: null, drumBy: -1, drumBar: 0, beat: 0, beatP: null, beatN: 0, beatHits: 0, snowT: 0, snowP: null, snowBy: -1, snowMul: 1000, dreads: [], efBy: -1, shotSlow: 0, pitIn: -1, pitSlow: 0, pPull: null, pDread: null, dread: 0, dreadN: 0, dreadP: null, weakT: -1, runeSet: slot >= 0 ? pickedRunes(R, def, pick, player.faction) : [], runes: [], farAtk: null, shellT: -9999, still: 0, biteId: -1, biteN: 0, alone: false, extra: 0, hot: 0, guardT: -9, guardCut: 0, ratio: null, air: false, hero: !!def.hero, canReturn: false,
        siege: def.siege ? { st: '', t: 0, useT: -9999 } : null,
        stealth: def.stealth ? { on: false, t: 0, off: -1, cd: 0, walk: 0 } : null, respawn: 0
      };
      u.runes = u.runeSet.filter(function (r) { return RUNES[r.id]; });
      for (const o of this.units) if (o.owner === u.owner) u.phase++;
      this.units.push(u);
      this.callHooks('unit', u, player, def);
      return u;
    }

    place(list, player, rand, side) {
      if (!list.length) return;
      const at = side || player.camp;
      let dx = this.field.flag[0] - at.x, dy = this.field.flag[1] - at.y;
      const d = len(dx, dy) || 1;
      dx /= d; dy /= d;
      const pos = this.formation(list, at.x, at.y, dx, dy, false);
      for (let i = 0; i < list.length; i++) {
        const u = list[i];
        u.x = pos[i].x; u.y = pos[i].y; u.fx = dx; u.fy = dy;
        if (rand) { u.x += (rand() - 0.5) * 0.8; u.y += (rand() - 0.5) * 0.8; }
        this.settle(u);
      }
    }

    settle(u) {
      this.keepInside(u);
      u.homeX = u.x; u.homeY = u.y; u.pgx = u.x; u.pgy = u.y; u.pgT = this.now;
      this.footing(u);
    }
    // 선 자리의 땅: 캠프 언덕, 높이, 덤불
    footing(u) {
      u.hill = this.hillAt(u.x, u.y);
      if (this.hilly) u.z = this.heightAt(u.x, u.y);
      if (this.field.bushes.length) u.bush = this.bushAt(u.x, u.y);
    }
    // 스킬이 그 자리에 닿는 거리(칸)
    reachTo(u, sk, x, y) {
      if (!this.hilly || !HURL[sk.id]) return sk.range;
      return sk.range + Math.max(-this.R.hill.reachMax, Math.min(this.R.hill.reachMax, (u.z - this.heightAt(x, y)) * this.R.hill.reachPer));
    }
    // 땅의 높이. 둥근 땅마다 위는 평평하고 둘레(skirt)는 곧은 비탈이다. 겹치면 더한다.
    // 네모난 땅(slabs: 고지대와 그 비탈)은 h0 에서 h1 로 고르게 오르내리고(up 이 x 면 왼쪽에서 오른쪽, y 면 위에서 아래), 겹치면 높은 쪽이다
    heightAt(x, y) {
      let z = 0;
      for (const o of this.field.land) { const d = len(x - o.x, y - o.y) - o.r; if (d < o.skirt) z += d <= 0 ? o.h : o.h * (1 - d / o.skirt); }
      let top = 0;
      for (const o of this.field.slabs) {
        if (x < o.x0 || x > o.x1 || y < o.y0 || y > o.y1) continue;
        const k = o.up === 'x' ? (x - o.x0) / (o.x1 - o.x0) : o.up === 'y' ? (y - o.y0) / (o.y1 - o.y0) : 0;
        top = Math.max(top, o.h0 + (o.h1 - o.h0) * k);
      }
      return z + top;
    }
    // 가려는 쪽의 비탈이 걸음에 곱하는 수(평지 1, 오르막은 작고 내리막은 크다)
    slope(u, wx, wy) {
      const H = this.R.hill, s = len(wx, wy), up = (this.heightAt(u.x + wx / s * 0.5, u.y + wy / s * 0.5) - this.heightAt(u.x, u.y)) * 2;
      return 1 - Math.max(-H.climbMax, Math.min(H.climbMax, up * H.climbPer)) / 1000;
    }
    // 바닥이 걸음에 곱하는 수: 얼음판은 빠르고 깊은 눈은 느리다(k ‰). 겹치면 먼저 적힌 것
    paceAt(x, y) {
      for (const o of this.field.paces) { const dx = x - o.x, dy = y - o.y; if (dx * dx + dy * dy <= o.r * o.r) return o.k / 1000; }
      return 1;
    }
    bushAt(x, y) {
      const L = this.field.bushes;
      for (let i = 0; i < L.length; i++) { const dx = x - L[i].x, dy = y - L[i].y; if (dx * dx + dy * dy <= L[i].r * L[i].r) return i; }
      return -1;
    }

    refreshLive() {
      this.live = this.units.filter(function (u) { return u.alive; });
      this.bodies = this.live.filter(function (u) { return !u.guide; });
      this.standing.fill(0);
      for (const u of this.bodies) if (!u.hero) this.standing[u.team]++;
      for (let t = 0; t < this.teams; t++) this.last[t] = this.teams < 3 && this.standing[t] <= this.R.fog.lastStandUnits && !this.hasReserve(t);   // 두 편일 때, 올 예비대도 없이 몇 명 안 남았나. 적은 수로 시작한 부대는 여기 들지 않는다
    }

    hillAt(x, y) {
      if (!this.opt.hill) return -1;
      const r = this.R.camp.hillRadius, P = this.players;
      for (let i = 0; i < P.length; i++) {
        const dx = x - P[i].camp.x, dy = y - P[i].camp.y;
        if (dx * dx + dy * dy <= r * r) return i;
      }
      return -1;
    }

    dmgBuff(u) { return u.guide ? 0 : this.players[u.owner].buff.strong + u.hot; }   // hot: 지금 나가는 기본 공격에만 얹는 룬 덤
    ev(e) { if (this.opt.events) this.events.push(e); }
    count(owner, type, key, n) {
      const S = this.stats[owner];
      const s = S[type] || (S[type] = { dmg: 0, value: 0, heal: 0, kills: 0, planted: 0, tickValue: 0, tickOwn: 0, tickDmg: 0, defused: 0, ram: 0, stormLoss: 0, dug: 0, trapped: 0, fell: 0, back: 0, lent: 0, guard: 0, hold: 0, slow: 0, took: 0, beats: 0, miss: 0, glooms: 0 });
      s[key] += n;
    }

    // ───────── 대형(3.5절) ─────────
    formation(list, x, y, dx, dy, spread) {
      const F = this.R.formation, n = list.length;
      const order = list.map(function (u, i) { return i; });
      order.sort(function (a, b) { return list[a].body.line - list[b].body.line || list[a].id - list[b].id; });
      const cols = Math.ceil(Math.sqrt(2 * n)), rows = [];
      for (let i = 0; i < n; i += cols) rows.push(order.slice(i, i + cols));
      const gaps = rows.map(function (row) {
        let dia = 0;
        for (const i of row) dia = Math.max(dia, list[i].r * 2);
        return spread ? Math.max(F.spreadSpacing, dia + F.spreadMinGap) : dia + F.tightGap;
      });
      let depth = 0;
      const at = gaps.map(function (g, i) { if (i > 0) depth += (gaps[i - 1] + g) / 2; return depth; });
      const out = new Array(n);
      for (let k = 0; k < rows.length; k++) {
        const row = rows[k], m = row.length, seats = [];
        for (let i = 0; i < m; i++) seats.push(i - (m - 1) / 2);
        seats.sort(function (a, b) { return Math.abs(a) - Math.abs(b) || a - b; });
        for (let i = 0; i < m; i++) {
          const side = seats[i] * gaps[k], back = depth / 2 - at[k];
          out[row[i]] = this.freeSpot(x + dx * back - dy * side, y + dy * back + dx * side, list[row[i]].r);
        }
      }
      return out;
    }
    freeSpot(x, y, r) {
      const p = this.clampSpot(x, y, r);
      for (const o of this.rocks) { const n = boxNormal(o, p.x, p.y); if (n.d < r + 0.2) { p.x += n.nx * (r + 0.2 - n.d); p.y += n.ny * (r + 0.2 - n.d); } }
      return this.clampSpot(p.x, p.y, r);
    }
    clampSpot(x, y, r) { return { x: Math.min(this.field.w - r, Math.max(r, x)), y: Math.min(this.field.h - r, Math.max(r, y)) }; }

    // ───────── 명령(6절) ─────────
    command(cmd) {
      if (this.over) return;
      if (!this.players[cmd.player]) throw new Error('없는 사람의 명령입니다: ' + cmd.player);
      this.inbox.push(cmd);
    }

    takeCommands() {
      if (!this.inbox.length) return;
      const box = this.inbox;
      this.inbox = [];
      box.sort(function (a, b) { return a.player - b.player; });
      for (const c of box) {
        this.log.push(Object.assign({}, c, { step: this.now }));
        this.runCommand(c);
      }
    }

    chosen(c) {
      const out = [];
      if (c.units) {
        for (const id of c.units) { const u = this.units[id]; if (u && u.alive && u.owner === c.player && out.indexOf(u) < 0) out.push(u); }
        return out;
      }
      for (const u of this.bodies) if (u.owner === c.player && (!c.slots || c.slots.indexOf(u.slot) >= 0)) out.push(u);
      return out;
    }

    runCommand(c) {
      const list = c.type === 'reserve' ? [] : this.chosen(c);
      switch (c.type) {
        case 'move': case 'amove': this.cmdGo(c, list); return;
        case 'patrol': this.cmdPatrol(c, list); return;
        case 'follow': this.cmdFollow(c, list); return;
        case 'drive': this.cmdDrive(c, list); return;
        case 'attack': this.cmdAttack(c, list); return;
        case 'stop': for (const u of list) this.give(u, { type: 'idle' }, false); return;
        case 'hold': for (const u of list) this.give(u, { type: 'hold' }, c.queue); return;
        case 'spread': case 'gather': this.cmdSpacing(c, list); return;
        case 'skill': this.cmdSkill(c, list); return;
        case 'autoSkill': this.cmdAuto(c, list); return;
        case 'reserve': if (this.opt.autoReserve) this.leadWave(c.player, c.slot); else this.callReserve(c.player, c.slot, false); return;
        default: throw new Error('없는 명령입니다: ' + c.type);
      }
    }

    centroid(list) {
      let x = 0, y = 0;
      for (const u of list) { x += u.x; y += u.y; }
      return { x: x / list.length, y: y / list.length };
    }

    // 강이나 집처럼 두꺼운 것의 안쪽을 찍으면 무리가 양쪽 강가로 갈라진다. 오던 쪽 가장자리로 옮긴다
    ashore(c, m) {
      const d = len(m.x - c.x, m.y - c.y), wet = this.rocks.filter(function (o) { return o.low || Math.min(o.hl, o.ht) > 1.5; });
      let x = c.x, y = c.y;
      for (let k = 0; k < d && wet.some(function (o) { return boxDist(o, x, y) <= 0; }); k += 0.5) { x = c.x + (m.x - c.x) * k / d; y = c.y + (m.y - c.y) * k / d; }
      return x === c.x && y === c.y ? c : Object.assign({}, c, { x: x, y: y });
    }
    cmdGo(c, list) {
      if (!list.length) return;
      const m = this.centroid(list);
      c = this.ashore(c, m);
      let dx = c.x - m.x, dy = c.y - m.y;
      const d = len(dx, dy);
      if (d < 0.01) { dx = list[0].fx; dy = list[0].fy; } else { dx /= d; dy /= d; }
      let spread = 0;
      for (const u of list) if (u.spread) spread++;
      const pos = list.length === 1 ? [this.freeSpot(c.x, c.y, list[0].r)] : this.formation(list, c.x, c.y, dx, dy, spread * 2 > list.length);
      const group = { id: this.nextGroup++, free: false, freeT: -9999, checkT: -1, cap: 0, fightT: -999, x: c.x, y: c.y, dx: dx, dy: dy, list: list };
      if (this.rocks.length && list.length > 1) { group.lead = true; group.way = null; group.wayV = -1; }
      const near = 8 + Math.sqrt(list.length);   // 이보다 멀리 떨어져 있던 유닛은 제 길로 간다
      for (let i = 0; i < list.length; i++) this.give(list[i], { type: c.type, x: pos[i].x, y: pos[i].y, group: group, alone: len(list[i].x - m.x, list[i].y - m.y) > near }, c.queue);
      this.ev({ k: 'order', type: c.type, player: c.player, x: c.x, y: c.y });
    }

    // 순찰: 지금 자리와 찍은 자리를 오간다. 가다가 적을 만나면 어택땅처럼 싸우고, 끝나면 다시 오간다
    cmdPatrol(c, list) {
      if (!list.length) return;
      const m = this.centroid(list);
      c = this.ashore(c, m);
      let dx = c.x - m.x, dy = c.y - m.y;
      const d = len(dx, dy), self = this;
      if (d < 0.01) { dx = list[0].fx; dy = list[0].fy; } else { dx /= d; dy /= d; }
      const wide = list.filter(function (u) { return u.spread; }).length * 2 > list.length;
      const leg = function (x, y, fx, fy) {
        const pos = list.length === 1 ? [self.clampSpot(x, y, list[0].r)] : self.formation(list, x, y, fx, fy, wide);
        return { pos: pos, group: { id: self.nextGroup++, free: false, freeT: -9999, checkT: -1, cap: 0, fightT: -999, x: x, y: y, dx: fx, dy: fy, list: list } };
      };
      const go = leg(c.x, c.y, dx, dy), back = leg(m.x, m.y, -dx, -dy);
      list.forEach(function (u, i) {
        self.give(u, { type: 'patrol', x: go.pos[i].x, y: go.pos[i].y, group: go.group, bx: back.pos[i].x, by: back.pos[i].y, bgroup: back.group }, c.queue);
      });
      this.ev({ k: 'order', type: 'patrol', player: c.player, x: c.x, y: c.y });
    }

    // 따라가기: 같은 편 병사 하나의 곁을 지킨다. 가는 동안 싸우지 않는다. 그 병사가 쓰러지면 줄 세운 다음 명령으로, 없으면 그 자리에 선다
    cmdFollow(c, list) {
      const t = this.units[c.target];
      if (!t || !t.alive || t.team !== this.players[c.player].team) return;
      const go = list.filter(function (u) { return u !== t; });
      if (!go.length) return;
      for (const u of go) this.give(u, { type: 'follow', target: t.id }, c.queue);
      this.ev({ k: 'order', type: 'follow', player: c.player, target: t.id });
    }
    follow(u) {
      const t = this.units[u.order.target], F = this.R.follow;
      if (!t.alive) { this.finishOrder(u); return; }
      const d = edge(u, t);
      if (d > (len(t.vx, t.vy) > this.R.move.stopSpeed ? F.near : F.far)) this.goTo(u, t.x, t.y, false);
    }

    // 줄 세운 스킬: 차례가 왔을 때 쓸 수 없으면(재사용 중, 대상이 없음, 자리가 막힘) 건너뛴다
    castOrder(u) {
      const o = u.order;
      if (o.begun) { this.finishOrder(u); return; }   // 쓰고 난 뒤이거나 끊겼다
      o.begun = true;
      const i = u.skills.findIndex(function (k) { return k.id === o.skill; }), sk = u.skills[i], rule = SKILLS[sk.id];
      if (u.cds[i] > 0) { this.finishOrder(u); return; }
      if (rule.walk) { if (rule.canStart(this, u, null, sk.p)) this.useNow(u, i); this.finishOrder(u); return; }
      const job = { x: u.x, y: u.y, target: -1 };
      if (sk.who === 'all') {
        if (rule.aim) { job.target = rule.aim(this, u, sk.p); if (job.target < 0) { this.finishOrder(u); return; } }
      } else {
        if (sk.cast !== 'instant') { job.x = o.x; job.y = o.y; }
        if (sk.cast === 'target') {
          const t = this.foeOf(o.target);
          if (!t.alive || !this.spots(u.team, t)) { this.finishOrder(u); return; }
          job.target = t.id; job.x = t.x; job.y = t.y;
          if (sk.aimed) { job.ax = o.ax; job.ay = o.ay; }
        }
        if (rule.canStart && !rule.canStart(this, u, job, sk.p)) { this.finishOrder(u); return; }
        if (rule.fit && !rule.fit(this, u, sk.p, job)) { this.finishOrder(u); return; }
      }
      u.job = job; u.castI = i;
      if (!this.doJob(u)) this.finishOrder(u);
    }
    // 하던 일이 있어 새 명령을 줄 뒤에 세워야 하나
    busy(u) { return u.order.type !== 'idle' || !!u.pending || !!u.job || u.queue.length > 0 || (u.act !== '' && u.actKind === 'skill'); }
    // Shift + 스킬. 한가하고 준비된 유닛이 있으면 평소처럼 바로 쓰고, 아니면 줄 뒤에 세운다. 한 명이 쓰는 스킬은 한 명에게만 세운다
    queueSkill(list, c, id) {
      const self = this, at = function (u) { return u.skills.findIndex(function (k) { return k.id === id; }); }, sk = list[0].skills[at(list[0])];
      const all = sk.who === 'all', busy = list.filter(function (u) { return self.busy(u); });
      const free = list.filter(function (u) { return !self.busy(u) && u.cds[at(u)] <= 0; });
      if (free.length) { this.useSkill(free, c, id); if (!all) return; }
      const o = { type: 'cast', skill: id, x: c.x, y: c.y, target: -1, ax: c.x, ay: c.y, begun: false };
      if (sk.cast === 'target') {
        const t = this.foeOf(c.target);
        if (!t.alive || t.team === list[0].team || !this.spots(list[0].team, t)) return;
        o.target = t.id; o.x = t.x; o.y = t.y;
      }
      let line = busy.filter(function (u) { return u.fuse < 0 && u.queue.length < self.R.queue.max; });
      if (!all && line.length > 1) {
        // 같은 스킬을 덜 세운 유닛, 지금 준비된 유닛, 줄 끝 자리가 가까운 유닛 차례로 고른다
        const rank = function (u) {
          const same = u.queue.filter(function (q) { return q.skill === id; }).length + (u.order.skill === id ? 1 : 0);
          const last = [u, u.order].concat(u.queue).filter(function (q) { return q.x !== undefined; }).pop();
          return same * 1e6 + (u.cds[at(u)] > 0 ? 1e4 : 0) + len(last.x - o.x, last.y - o.y);
        };
        let best = null, br = Infinity;
        for (const u of line) { const r = rank(u); if (r < br) { br = r; best = u; } }
        line = [best];
      }
      for (const u of line) u.queue.push(Object.assign({}, o));
    }

    // 방향으로 몰기(3.7절)
    drivenBy(u) { const o = u.pending || u.order; return o.type === 'drive' ? o.group : null; }
    cmdDrive(c, list) {
      let dx = +c.dx, dy = +c.dy;
      const self = this, d = len(dx, dy);
      if (!Number.isFinite(d)) throw new Error('방향이 잘못되었습니다: ' + c.dx + ', ' + c.dy);
      if (d < EPS) {
        for (const u of list) {
          if (!this.drivenBy(u)) continue;
          if (u.pending) { u.pending = { type: 'idle' }; if (u.order.type !== 'drive') continue; }
          u.order = { type: 'idle' }; u.homeX = u.x; u.homeY = u.y; u.wander = false; u.target = -1; u.path = null;   // 쓰던 스킬은 이어 간다
        }
        return;
      }
      if (!list.length) return;
      dx /= d; dy /= d;
      const g = this.drivenBy(list[0]);
      if (g && list.every(function (u) { return self.drivenBy(u) === g; }) && g.list.filter(function (u) { return u.alive && self.drivenBy(u) === g; }).length === list.length) {
        g.dx = dx; g.dy = dy; g.edgeX = g.edgeY = false;
        return;
      }
      const group = { id: this.nextGroup++, free: false, freeT: -9999, checkT: -1, cap: 0, fightT: -999, dx: dx, dy: dy, list: list, off: {}, calcT: -1, edgeX: false, edgeY: false, ax: 0, ay: 0, gx: 0, gy: 0 };
      this.keepOffsets(group, list);
      for (const u of list) this.give(u, { type: 'drive', group: group }, false);
      this.ev({ k: 'order', type: 'drive', player: c.player, dx: dx, dy: dy });
    }
    // 서로의 자리를 기억한다. 너무 먼 유닛은 무리 가장자리로 당겨 넣는다
    keepOffsets(g, list) {
      const far = 1.5 * Math.sqrt(list.length) + 1;
      let m = this.centroid(list);
      const near = list.filter(function (u) { return len(u.x - m.x, u.y - m.y) <= far; });
      if (near.length) m = this.centroid(near);
      for (const u of list) {
        const x = u.x - m.x, y = u.y - m.y, d = len(x, y), k = d > far ? far / d : 1;
        g.off[u.id] = [x * k, y * k];
      }
    }
    // 이번 스텝에 무리가 갈 방향과 가운데(움직이기 전에 한 번만 셈하므로 번호 순서와 상관없다)
    driveGroup(g) {
      if (g.calcT === this.now) return;
      g.calcT = this.now;
      const F = this.field;
      let n = 0, x = 0, y = 0, sx = Infinity, sy = Infinity;
      for (const u of g.list) {
        if (!u.alive || u.order.group !== g) continue;
        const o = g.off[u.id];
        n++; x += u.x - o[0]; y += u.y - o[1];
        sx = Math.min(sx, g.dx > 0 ? F.w - u.r - u.x : u.x - u.r); sy = Math.min(sy, g.dy > 0 ? F.h - u.r - u.y : u.y - u.r);
      }
      g.ax = x / n; g.ay = y / n;
      // 끝에 닿으면 무리 전체가 그쪽으로는 멈춘다. 조금 떨어진 것으로는 다시 밀지 않는다(떨지 않게)
      g.edgeX = Math.abs(g.dx) > EPS && sx < (g.edgeX ? 0.6 : 0.05); g.edgeY = Math.abs(g.dy) > EPS && sy < (g.edgeY ? 0.6 : 0.05);
      const a = g.edgeX ? 0 : g.dx, b = g.edgeY ? 0 : g.dy, d = len(a, b);
      g.gx = d < 0.2 ? 0 : a / d; g.gy = d < 0.2 ? 0 : b / d;
    }
    drive(u) {
      const g = u.order.group, V = this.R.drive;
      this.driveGroup(g);
      const o = g.off[u.id], cap = this.paceCap(u, g), v = cap || this.ownSpeed(u), slot = this.clampSpot(g.ax + o[0], g.ay + o[1], u.r);
      let ex = slot.x - u.x, ey = slot.y - u.y;
      const e = len(ex, ey), moving = g.gx !== 0 || g.gy !== 0;
      const wall = moving && (this.rocks.length || this.walls.length) ? this.around(u, g.gx, g.gy) : null;
      if (e > V.lostDist && (this.rocks.length || this.walls.length) && (wall || !this.lineClear(u.x, u.y, slot.x, slot.y, this.clearance(u)))) { this.goTo(u, slot.x, slot.y, false); return; }
      if (wall) { this.steer(u, wall[0] * v, wall[1] * v); return; }
      if (moving && !cap) {   // 제 속도로 가는 동안에는 앞선 유닛을 붙잡지 않는다
        const along = ex * g.gx + ey * g.gy;
        if (along < 0) { ex -= along * g.gx; ey -= along * g.gy; }
      }
      const d = len(ex, ey);
      let px = 0, py = 0;
      if (d > V.slack) { const p = Math.min(V.maxPull, (d - V.slack) * V.pull) / d; px = ex * p; py = ey * p; }
      this.steer(u, g.gx * v + px, g.gy * v + py);
    }
    steer(u, vx, vy) {
      const s = len(vx, vy);
      if (s < 0.05) return;
      this.goTo(u, u.x + vx / s * 4, u.y + vy / s * 4, false);
      u.steer = true; u.cap = s;
    }
    // 바위와 눈벽: 비스듬하면 따라 미끄러지고, 정면이면 가까운 끝으로 돌아간다. 막히지 않았으면 null
    around(u, dx, dy) {
      let hit = null, hn = null;
      for (const list of [this.rocks, this.walls]) for (const o of list) {
        const n = boxNormal(o, u.x, u.y);
        if (n.d - u.r < 0.2 && dx * n.nx + dy * n.ny < -0.02 && (!hn || n.d < hn.d)) { hit = o; hn = n; }
      }
      if (!hit) { if (this.now - u.sideT > 15) u.side = 0; return null; }
      const tx = -hn.ny, ty = hn.nx, t = dx * tx + dy * ty;
      if (Math.abs(t) >= 0.35) u.side = t > 0 ? 1 : -1;
      else if (!u.side) {
        // 접선 두 방향으로 이 네모의 끝까지 거리. 끝이 전장 밖이면 막힌 쪽이다
        const lx = (u.x - hit.x) * hit.ux + (u.y - hit.y) * hit.uy, ly = (u.y - hit.y) * hit.ux - (u.x - hit.x) * hit.uy;
        const al = tx * hit.ux + ty * hit.uy, at = ty * hit.ux - tx * hit.uy, flat = Math.abs(al) > Math.abs(at);
        const c = flat ? lx * (al < 0 ? -1 : 1) : ly * (at < 0 ? -1 : 1), h = flat ? hit.hl : hit.ht, F = this.field;
        const cost = function (k) { const q = h - k * c, x = u.x + tx * k * (q + 2 * u.r), y = u.y + ty * k * (q + 2 * u.r); return x < u.r || y < u.r || x > F.w - u.r || y > F.h - u.r ? 1e6 + q : q; };
        const a = cost(1), b = cost(-1);
        u.side = Math.abs(a - b) < 1e-9 ? ((u.phase & 1) ? 1 : -1) : a < b ? 1 : -1;
      }
      u.sideT = this.now;
      return [tx * u.side, ty * u.side];
    }

    cmdAttack(c, list) {
      const fake = this.decoys.find(function (w) { return w.id === c.target || w.id === c.wall; });   // 가짜인 줄 모르고 찍었다
      if (fake) {
        const side = this.players[c.player].team;
        if (fake.team === side || !this.seesPoint(side, fake.x, fake.y)) return;   // 진짜 병사처럼 보이는 적만 지정할 수 있다
        c = Object.assign({}, c, { wall: fake.id });
      }
      if (c.wall !== undefined) { for (const u of list) this.give(u, { type: 'wall', wall: c.wall }, c.queue); return; }
      const team = this.players[c.player].team, t = this.units[c.target];
      if (!t || !t.alive || t.team === team || !this.visible(team, t)) return;   // 보이는 적만 지정할 수 있다(5.1절)
      for (const u of list) this.give(u, { type: 'attack', target: t.id, lx: t.x, ly: t.y, lost: 0 }, c.queue);
      this.ev({ k: 'order', type: 'attack', player: c.player, target: t.id });
    }

    cmdSpacing(c, list) {
      if (!list.length) return;
      const on = c.type === 'spread', self = this;
      const m = this.centroid(list), g = list[0].order.group;
      if (g && g.off && list.every(function (u) { return self.drivenBy(u) === g; })) {   // 몰리는 중이면 서지 않고 지킬 자리만 바꾼다
        const p = this.formation(list, m.x, m.y, g.dx, g.dy, on);
        list.forEach(function (u, i) { u.spread = on; g.off[u.id] = [p[i].x - m.x, p[i].y - m.y]; });
        return;
      }
      const dx = g ? g.dx : list[0].fx, dy = g ? g.dy : list[0].fy;
      const pos = this.formation(list, m.x, m.y, dx, dy, on);
      const dest = g && !g.off ? this.formation(list, g.x, g.y, dx, dy, on) : null;
      for (let i = 0; i < list.length; i++) {
        const u = list[i];
        u.spread = on;
        this.dropWindup(u, 'refund');
        u.repos = { x: pos[i].x, y: pos[i].y, t: 90 };
        if (dest && u.order.group === g) u.order = Object.assign({}, u.order, { x: dest[i].x, y: dest[i].y });
        if (u.order.type === 'idle') { u.homeX = pos[i].x; u.homeY = pos[i].y; }
      }
    }

    cmdSkill(c, list) {
      const bySkill = {};
      for (const u of list) {
        if (c.slot !== undefined && c.slot !== u.slot) continue;
        const sk = c.skill === undefined ? u.skill : u.skills.find(function (k) { return k.id === c.skill; });
        if (sk) (bySkill[sk.id] = bySkill[sk.id] || []).push(u);
      }
      for (const id of Object.keys(bySkill)) {
        if (c.queue) { this.queueSkill(bySkill[id], c, id); continue; }
        const key = c.player + ':' + id;
        const sk = bySkill[id][0].skills.find(function (k) { return k.id === id; });
        // 겨누지 않고 한 명만 쓰는 스킬(북)은 이어 누르는 대로 다음 사람이 쓴다. 겹쳐 쌓으려고 빨리 누르는 것이라 버리지 않는다
        const each = sk.who === 'one' && sk.cast === 'instant';
        if (!each && this.press[key] !== undefined && this.now - this.press[key] < this.R.skill.pressGap) continue;
        if (this.useSkill(bySkill[id], c, id)) this.press[key] = this.now;
      }
    }

    // 칸마다 스킬마다 준비된 수와 남은 시간(화면의 명령 칸이 읽는다)
    skillState(player, ids) {
      const rows = [], at = {};
      for (const u of this.live) {
        if (u.owner !== player || (ids && ids.indexOf(u.id) < 0)) continue;
        for (let i = 0; i < u.skills.length; i++) {
          const sk = u.skills[i], key = u.slot + ':' + sk.id, busy = !!u.job || (u.act === 'windup' && u.actKind === 'skill') || u.fuse >= 0;
          const row = at[key] || (rows.push(at[key] = { slot: u.slot, unit: u.type, skill: sk.id, name: sk.name, ready: 0, count: 0, wait: Infinity, cooldown: sk.cooldown, canAuto: !!sk.auto, auto: !!sk.auto && this.autoOn(player, u.slot, sk.id) }), at[key]);
          row.count++;
          if (!busy && u.cds[i] <= 0) row.ready++;
          if (u.cds[i] < row.wait) row.wait = u.cds[i];
        }
      }
      return rows;
    }
    autoOn(player, slot, id) { return slot >= 0 && !this.players[player].autoOff[slot][id]; }
    cmdAuto(c, list) {
      const P = this.players[c.player];
      for (const u of list) {
        if (u.slot < 0) continue;
        for (const sk of u.skills) if (sk.auto && (c.skill === undefined || c.skill === sk.id)) P.autoOff[u.slot][sk.id] = !c.on;
        P.auto[u.slot] = u.skills.some(function (sk) { return sk.auto && !P.autoOff[u.slot][sk.id]; });
      }
    }
    useSkill(list, c, id) {
      const at = function (u) { return u.skills.findIndex(function (k) { return k.id === id; }); };
      const sk = list[0].skills[at(list[0])], rule = SKILLS[sk.id], self = this;
      if (rule.walk) {   // 걸으면서 바로 쓰는 스킬(눈구덩이)
        let used = 0;
        for (const u of list) if (u.cds[at(u)] <= 0 && u.stun <= 0 && !u.forced && rule.canStart(self, u, null, sk.p)) { this.useNow(u, at(u)); used++; }
        if (!used) this.ev({ k: 'no', player: c.player, skill: id, why: list.some(function (u) { return u.cds[at(u)] <= 0; }) ? 'cant' : 'cool' });
        return used > 0;
      }
      let ready = list.filter(function (u) { return u.cds[at(u)] <= 0 && (!u.job || (!u.job.hand && u.act !== 'windup')) && !(u.act === 'windup' && u.actKind === 'skill') && u.fuse < 0; });   // 저절로 쓰러 가던 일은 손으로 쓴 기술에 자리를 내준다
      const no = function (why) { self.ev({ k: 'no', player: c.player, skill: id, why: why }); return false; };
      if (!ready.length) {   // 다른 스킬을 쓰는 중인 병사뿐이면 그 동작이 끝나는 대로 잇는다. 잇는 것은 하나까지, 다른 명령을 받으면 버린다
        const wait = list.filter(function (u) { return u.cds[at(u)] <= 0 && u.fuse < 0 && u.castI >= 0 && u.skills[u.castI].id !== id; });
        if (!wait.length) return no('cool');
        for (const u of sk.who === 'all' ? wait : [wait.reduce(function (m, u) { return len(u.x - c.x, u.y - c.y) < len(m.x - c.x, m.y - c.y) ? u : m; })]) u.then = { id: id, c: { player: c.player, x: c.x, y: c.y, target: c.target } };
        return true;
      }
      if (rule.fit) {   // 닿을 상대가 하나도 없으면 쓰지 않고 까닭을 알린다(쿨타임도 안 쓴다)
        ready = ready.filter(function (u) { return rule.fit(self, u, sk.p, c); });
        if (!ready.length) return no('empty');
        if (rule.solo) ready = ready.filter(function (u) { return !self.readying(u, id, sk.p.radius); });
        if (!ready.length) return no('busy');
      }
      if (sk.who === 'all') {
        let used = 0;
        for (const u of ready) {
          const job = { x: u.x, y: u.y, target: -1, hand: true, till: this.now + this.R.skill.keep };
          if (rule.aim) { job.target = rule.aim(this, u, sk.p); if (job.target < 0) continue; }
          this.dropWindup(u, 'refund'); if (u.pending) this.replaceOrder(u, u.pending);
          u.job = job; u.castI = at(u); used++;
        }
        return used > 0 || no('far');
      }
      let x = c.x, y = c.y, target = -1;
      if (sk.cast === 'target') {
        const t = this.foeOf(c.target);
        if (!t.alive || t.team === list[0].team || !this.spots(list[0].team, t)) return no('lost');
        target = t.id; x = t.x; y = t.y;
      }
      if (rule.canStart) {   // 쓸 수 있는 병사가 하나라도 있으면 그가 쓴다(앞의 하나만 보고 포기하지 않는다)
        ready = ready.filter(function (u) { return rule.canStart(self, u, { x: x, y: y }, sk.p); });
        if (!ready.length) return no('cant');
      }
      let best = null, bd = Infinity;
      if (sk.cast === 'instant') { x = ready[0].x; y = ready[0].y; }
      for (const u of ready) { const d = rule.best ? -rule.best(this, u, sk.p, c) : len(u.x - x, u.y - y); if (d < bd) { bd = d; best = u; } }
      if (sk.cast === 'instant') { x = best.x; y = best.y; }
      this.dropWindup(best, 'refund');
      if (best.pending) this.replaceOrder(best, best.pending);   // 먼저 내린 명령이 아직 밀려 있으면 지금 갈아 둔다. 뒤늦게 갈리면서 이 스킬을 지우지 않게
      best.job = { x: x, y: y, target: target, hand: true, till: this.now + this.R.skill.keep, near: Infinity }; if (sk.aimed) { best.job.ax = c.x; best.job.ay = c.y; } best.castI = at(best);
      best.repos = null;
      return true;
    }

    // 곁의 다른 우리 병사가 같은 스킬을 쓰려는 중인가
    readying(u, id, r) { return this.live.some(function (o) { return o !== u && o.owner === u.owner && o.castI >= 0 && (!!o.job || (o.act === 'windup' && o.actKind === 'skill')) && (o.skills[o.castI].id === id || (SONG[id] && SONG[o.skills[o.castI].id])) && len(o.x - u.x, o.y - u.y) <= r; }); }

    // 선딜 없이, 하던 일을 끊지 않고 쓴다
    countCast(u, id) { const at = u.slot >= 0 && this.castStats[u.owner][u.slot]; if (at) at[id] = (at[id] || 0) + 1; }
    useNow(u, i) {
      const sk = u.skills[i];
      u.cds[i] = sk.cooldown;
      SKILLS[sk.id].fire(this, u, null, sk.p, sk);
      this.countCast(u, sk.id);
      this.ev({ k: 'skill', id: u.id, skill: sk.id, x: u.x, y: u.y, warn: false });
    }
    face(u, x, y) { const d = len(x - u.x, y - u.y); if (d > EPS) { u.fx = (x - u.x) / d; u.fy = (y - u.y) / d; } }

    // 새 명령을 준다(6.2절, 6.3절)
    give(u, o, queued) {
      if (queued && this.busy(u)) {
        if (u.queue.length < this.R.queue.max) u.queue.push(o);
        return;
      }
      u.queue.length = 0;
      if (u.fuse >= 0) return;   // 심지에 불이 붙은 폭죽은 되돌릴 수 없다
      if (u.act === 'windup' && u.actKind !== 'skill' && o.type === 'attack' && u.actTarget === o.target) {
        u.order = o; u.job = null; u.then = null; u.pending = null; u.target = o.target;
        return;
      }
      const going = o.type !== 'idle' && o.type !== 'hold';
      // 곧 나갈 기술은 뒤이은 이동·공격 명령이 지우지 않는다. 쓰고 나서 그 명령을 따른다. 멈춰·지켜는 바로 끊는다
      if (going && this.firm(u)) { u.job.first = true; u.pending = o; return; }
      // 때린 뒤의 동작은 이동 명령으로 바로 끊는다(스타크래프트의 무빙샷). 공격 쿨타임은 그대로 남는다
      if (u.act === 'back' && u.actKind !== 'skill' && u.beat <= 0 && u.stun <= 0 && !u.forced && (o.type === 'move' || o.type === 'follow' || o.type === 'drive')) this.toBack(u, 0);
      if (u.act === 'back' || u.stun > 0 || u.forced) { u.pending = o; return; }
      this.replaceOrder(u, o);
    }

    // 손으로 쓴 기술이 곧 나갈 참인가: 준비 중이거나, 멈칫·밀림·때린 뒤의 동작이 끝나기를 기다리는 중
    firm(u) {
      const j = u.job;
      if (!j || !j.hand || u.skills[u.castI].windup > this.R.skill.firm) return false;
      return !j.walk;   // 멀어서 걸어가는 중이면 새 명령이 이긴다
    }

    replaceOrder(u, o) {
      this.dropWindup(u, 'refund');
      if (u.stealth) this.endSabotage(u);
      u.job = null; u.then = null; u.pending = null; u.repos = null;
      if (u.dug > 0 && o.type !== 'hold' && o.type !== 'idle') this.undig(u, 'order');
      if (u.braceT > 0 && (o.type === 'move' || o.type === 'follow' || o.type === 'return')) this.endBrace(u, true);
      if (u.spinT > 0 && (o.type === 'move' || o.type === 'follow')) this.endSpin(u, true);
      if (u.patchT > 0 && (o.type === 'move' || o.type === 'follow' || o.type === 'drive')) this.endPatch(u, true);
      u.order = o; u.target = -1; u.spot = null; u.path = null; u.rp = ''; u.way = null; u.wander = false; u.hT = 0;
      u.homeX = u.x; u.homeY = u.y; u.pgx = u.x; u.pgy = u.y; u.pgT = this.now;
    }

    // 하던 명령이 끝났다
    finishOrder(u) {
      const rest = u.queue, o = u.order;
      if (o.type === 'patrol' && !rest.length) { this.replaceOrder(u, { type: 'patrol', x: o.bx, y: o.by, group: o.bgroup, bx: o.x, by: o.y, bgroup: o.group }); return; }
      const next = rest.length ? rest.shift() : { type: 'idle' };
      if (next.type === 'attack') { const t = this.units[next.target]; if (t.alive && this.visible(u.team, t)) { next.lx = t.x; next.ly = t.y; } }
      this.replaceOrder(u, next);
    }

    // 선딜 끊기(8.1절). how: refund 전부 돌려줌 / half 절반 남김
    dropWindup(u, how) {
      if (u.act !== 'windup') return;
      const skill = u.actKind === 'skill';
      const total = skill ? u.skills[u.castI].cooldown : (u.actKind === 'alt' ? u.alt : u.atk).cooldown;
      const left = how === 'refund' ? 0 : Math.floor(total / 2);
      if (skill) {
        const again = how === 'half' && u.job && u.job.hand;   // 멈칫이 풀리면 다시 쓴다. 쿨타임도 안 쓴다
        u.cds[u.castI] = again ? 0 : left; this.castCut(u); if (u.stealth) this.endSabotage(u);
        if (again) { u.job.cut = true; u.job.till = Math.max(u.job.till, this.now + this.R.skill.keep); } else u.job = null;
      } else u.cd = left;
      u.act = ''; u.actT = 0; u.actTarget = -1; u.actWall = -1;
      if (u.beat > 0) this.toBack(u, u.beat);   // 가락이 울리는 동안은 제자리
    }

    // ───────── 한 스텝(1절) ─────────
    step() {
      if (this.over) return;
      if (this.events.length) this.events = [];
      if (this.now === 0) this.ev({ k: 'faction', list: this.players.map(function (p) { return { player: p.id, team: p.team, big: p.big.id || null }; }) });
      this.takeCommands();
      this.tickTimers();
      this.callHooks('tick');
      if (this.now % this.R.fog.every === 0) this.look();
      for (const u of this.live) this.decide(u);
      for (const u of this.live) this.move(u);
      if (this.slid.length) this.endSlides();
      const rams = this.findRams();
      this.solveOverlap();
      for (const u of this.live) this.keepInside(u);
      this.applyRams(rams);
      if (this.pits.length) this.stepPits();
      if (this.fences.length) this.stepFences();
      if (this.decoys.length) this.touchDecoys();
      for (const o of this.smokes.slice()) if (this.now >= o.until) this.dropSmoke(o, 'time');
      this.runAttacks();
      if (this.opt.storm) this.blowStorm();
      if (this.opt.items) this.stepItems();
      this.settleHits();
      if (this.finale < 0 && this.players.length > 2 && this.now % 15 === 0) this.checkFinale();
      this.zones();
      this.judge();
      this.now++;
    }

    tickTimers() {
      const now = this.now, S = this.R.status;
      this.bracers = [];
      for (const u of this.live) {
        if (u.stun > 0) {
          u.stun--;
          if (u.stun === 0) {
            u.immune = Math.min(S.immuneMax, Math.max(S.immuneMin, u.stunLen * S.immuneMult));
            if (u.tiredNext) this.tire(u);
          }
        } else if (u.immune > 0) u.immune--;
        if (u.slowT > 0 && --u.slowT === 0) u.slow = 0;
        if (u.reveal > 0) u.reveal--;
        if (u.chill > 0) u.chill--;
        if (u.healLock > 0) u.healLock--;
        if (u.sprinkleLock > 0) u.sprinkleLock--;
        if (u.pileT > 0 && --u.pileT === 0) u.pile = 0;
        if (u.pileRest > 0) u.pileRest--;
        if (u.cd > 0) u.cd--;
        if (u.cd > 0 && u.skate > now && now % this.R.items.kinds.skates.every === 0) u.cd--;
        for (let i = 0; i < u.cds.length; i++) if (u.cds[i] > 0) u.cds[i]--;
        if (this.players[u.owner].clock > now && now % this.R.items.kinds.clock.every === 0) for (let i = 0; i < u.cds.length; i++) if (u.cds[i] > 0) u.cds[i]--;
        if (u.sprayT > 0) u.sprayT--;
        if (u.blizT > 0 && --u.blizT === 0) { u.atk = u.def.attack; this.windEv(u, 'end', { cut: false }); }
        if (u.snowT > 0) this.tickSnow(u);
        if (u.spurT > 0) u.spurT--;
        if (u.drumT > 0) u.drumT--;
        if (u.dreads.length) { u.dread--; if (u.dreads.some(function (o) { return o.until <= now; })) this.setDread(u, u.dreads.filter(function (o) { return o.until > now; }), 'time'); }
        if (u.runes.length) this.rune(u, 'tick');
        if (u.beat > 0) this.tickBeat(u);
        if (u.braceT > 0) { if (u.stun > 0 || u.forced) this.endBrace(u, true); else if (--u.braceT === 0) this.endBrace(u, false); else this.bracers.push(u); }
        if (u.spinT > 0) this.tickSpin(u);
        if (u.patchT > 0) this.tickPatch(u);
        if (u.bladeT > 0 && --u.bladeT === 0) this.ev({ k: 'blade', what: 'end', id: u.id });
        if (u.dragTo >= 0 && !(u.forced && u.forced.name === 'drag')) this.letDrag(u);
        if (u.tailT > 0) u.tailT--;
        if (u.mittenT > 0) u.mittenT--;
        if (u.muteT > 0) u.muteT--;
        if (u.dug > 0) this.waitDug(u);
        if (u.trailT > 0) {
          const p = u.trailP, v = len(u.vx, u.vy);
          if (u.trailT % p.every === 0 && v > this.R.move.stopSpeed) {
            const x = u.x - u.vx / v * p.back, y = u.y - u.vy / v * p.back;
            for (const e of this.live) if (e.team !== u.team && !e.air && len(e.x - x, e.y - y) - e.r <= p.radius) this.addEffects(e, { slow: p.slow, slowDur: p.slowDur, pile: p.pile }, 0, 0, u);
            for (const w of this.decoys) if (w.team !== u.team && len(w.x - x, w.y - y) - w.r <= p.radius) w.slowEnd = now + p.slowDur;   // 겉모습만
          }
          u.trailT--;
        }
        if (u.coatT > 0 && --u.coatT === 0) { u.coat = 0; this.ev({ k: 'armor', what: 'end', id: u.id }); }
        if (u.lately > 0) u.lately = u.lately < 1 ? 0 : u.lately * 0.98;
        if (u.shotSlow > 0) u.shotSlow--;
        if (u.flask) this.tickFlask(u);
        if (len(u.vx, u.vy) > this.R.move.stopSpeed) u.stillT = now;   // 마지막으로 움직인 때
        if (u.siege && u.stun <= 0) this.tickSiege(u.siege);
        if (u.ignoreT > 0 && --u.ignoreT === 0) u.ignore = -1;
        if (u.fuse > 0) u.fuse--;
        if (u.act !== '') { u.actT--; if (u.act === 'back' && u.actT <= 0) { u.act = ''; u.actT = 0; } }
        if (u.ramHits) this.tickSled(u);
        if (u.stealth) this.tickStealth(u);
      }
      if (this.walls.length) for (const w of this.walls.slice()) if (now >= w.until) this.dropWall(w);
      if (this.decoys.length) for (const w of this.decoys.slice()) { if (w.muteT > 0) w.muteT--; if (w.dreads.length) this.fadeDread(w); w.slowT = Math.max(0, w.slowEnd - now); if (now >= w.until) this.dropDecoy(w, 'time'); }
      if (this.flares.length) this.flares = this.flares.filter(function (f) { return f.until > now; });
      if (this.prints.length) this.prints = this.prints.filter(function (p) { return p.until > now; });
    }

    // ───────── 시야(5절) ─────────
    fogOpen() { return this.now >= this.R.fog.revealAllStep || this.finale >= 0; }   // 안개가 모두에게 걷혔나: 7분부터, 또는 마지막 결전부터
    visible(team, u) {
      if (u.team === team) return true;
      if (u.under > 0) return false;   // 땅속의 두더지는 무엇으로도 못 겨눈다. 적은 흙 두둑(mounds)만 본다
      if (this.teams > 2 ? u.told[team] > this.now : u.reveal > 0) return true;
      if (this.starT[team] > this.now) return true;
      if (this.opt.fog && this.fogOpen()) return true;
      if (this.opt.fog && this.opt.lastStand && !u.guide && this.last[u.team]) return true;
      return this.seen[team][u.id] === 1;
    }

    look() {
      const R = this.R, L = this.live;
      for (const u of L) this.footing(u);
      for (let t = 0; t < this.teams; t++) {
        const seen = this.seen[t], shown = this.shown[t], known = this.known[t], ghosts = this.ghosts[t];
        for (const e of L) {
          if (e.team === t) continue;
          seen[e.id] = this.sees(t, e, L) ? 1 : 0;
          if (e.stealth && e.stealth.on && seen[e.id] && !shown[e.id]) this.noticed(t, e, L);
          if (this.visible(t, e)) {
            shown[e.id] = 1; known[e.id].x = e.x; known[e.id].y = e.y;
            if (ghosts.size) ghosts.delete(e.id);
          } else if (shown[e.id]) {
            shown[e.id] = 0;
            if (!e.guide) ghosts.set(e.id, { id: e.id, type: e.type, x: known[e.id].x, y: known[e.id].y, until: this.now + (this.players[e.owner].big.p.ghostSteps || R.fog.ghostSteps) });
          }
        }
        for (const w of this.decoys) {
          if (w.team === t) continue;
          if (this.seesPoint(t, w.x, w.y)) { w.shown[t] = 1; ghosts.delete(w.id); }
          else if (w.shown[t]) { w.shown[t] = 0; ghosts.set(w.id, { id: w.id, type: w.look, x: w.x, y: w.y, until: this.now + (this.players[w.owner].big.p.ghostSteps || R.fog.ghostSteps) }); }
        }
        if (ghosts.size) for (const g of Array.from(ghosts.values())) if (g.until <= this.now) ghosts.delete(g.id);
      }
      // 뛰어도 되나: 보이는 적이 가까이 없을 때만. 숨은 적이 있어도 뛰므로 걸음으로 들키는 것은 없다
      const far = R.move.dash.clear;
      for (const u of L) u.dash = !u.guide && !u.stealth && !L.some((e) => e.team !== u.team && Math.abs(e.x - u.x) < far && Math.abs(e.y - u.y) < far && len(e.x - u.x, e.y - u.y) < far && this.visible(u.team, e));
    }

    // 눈토끼 영웅이 숨은 스파이를 찾아냈다(화면의 "찾아냄" 동작용)
    noticed(team, e, L) {
      for (const o of L) if (o.team === team && o.def.detect && len(o.x - e.x, o.y - e.y) - e.r <= o.def.detect) { this.ev({ k: 'find', id: o.id, to: e.id, x: e.x, y: e.y }); if (o.runeSet.some(function (r) { return r.id === 'brightEye'; })) this.noteRune(o, 'brightEye', 0, 0, e.id); return; }
    }

    sees(team, e, L) {
      const R = this.R, hidden = (e.stealth !== null && e.stealth.on) || e.dug > 0;
      for (const f of this.flares) if (f.team === team && len(f.x - e.x, f.y - e.y) - e.r <= f.r) return true;
      if (!this.opt.fog && !hidden) return true;
      for (const o of L) {
        if (o.team !== team) continue;
        const dx = o.x - e.x, dy = o.y - e.y;
        let s = o.body.sight;
        if (hidden) s = Math.max(this.detects(o) || R.vision.hiddenSeeDist, e.dug > 0 ? e.dugP.seeDist : 0);
        if (e.hill >= 0 && o.hill !== e.hill && s > R.hill.seeDist) s = R.hill.seeDist;
        if (e.bush >= 0 && o.bush !== e.bush && s > R.bush.seeDist) s = R.bush.seeDist;
        s += e.r;
        if (dx * dx + dy * dy <= s * s) return true;
      }
      return false;
    }

    // 숨은 것을 찾아내는 거리(길잡이 펭귄, 펭귄 스파이, 눈토끼 영웅). 없으면 0
    detects(o) { return o.guide ? this.R.guide.detect : o.stealth ? o.def.stealth.detect : o.def.detect || 0; }

    // 한 지점이 그 편의 시야 안인가(눈벽, 포탄이 떨어질 자리처럼 유닛이 아닌 것)
    seesPoint(team, x, y) {
      const R = this.R;
      if (!this.opt.fog || this.fogOpen() || this.starT[team] > this.now) return true;
      for (const f of this.flares) if (f.team === team && len(f.x - x, f.y - y) <= f.r) return true;
      const hill = this.hillAt(x, y), bush = this.field.bushes.length ? this.bushAt(x, y) : -1;
      for (const o of this.live) {
        if (o.team !== team) continue;
        let s = hill >= 0 && o.hill !== hill ? Math.min(o.body.sight, R.hill.seeDist) : o.body.sight;
        if (bush >= 0 && o.bush !== bush && s > R.bush.seeDist) s = R.bush.seeDist;
        if (len(o.x - x, o.y - y) <= s) return true;
      }
      return false;
    }

    // steps 동안 드러난다. 두 편이면 상대 모두에게. 편이 셋 이상이면 겨눠진 편에게만(맞은 편은 addDamage 와 addEffects 가 더한다). 싸움과 상관없는 편에게는 안 보인다
    unveil(u, steps) {
      if (this.teams < 3) { if (u.reveal < steps) u.reveal = steps; return; }
      u.showT = this.now + steps;
      for (const id of [u.actTarget, u.target, u.job ? u.job.target : -1]) if (id >= 0) this.tell(u, this.foeOf(id).team, u.showT);   // 미끼(decoys)를 겨누고 있을 수도 있다
    }
    // 편이 셋 이상일 때: team 편에게 until 스텝까지 보인다
    tell(u, team, until) { if (this.teams > 2 && u.told[team] < until) u.told[team] = until; }
    // 덤불 속에서 적에게 맞으면 때린 편에게 드러난다. 덤불은 눈과 저절로 잡는 과녁만 가린다
    rustle(v, by) {
      if (!(v.bush >= 0) || by.team === v.team) return;
      const n = this.R.vision.attackReveal;
      if (this.teams > 2) this.tell(v, by.team, this.now + n); else if (v.reveal < n) v.reveal = n;
    }
    showSteps(u) { return u.atk.reveal || this.players[u.owner].big.p.attackReveal || this.R.vision.attackReveal; }
    // 공격하면 드러난다(5.3절)
    expose(u) {
      this.unveil(u, this.showSteps(u));
      u.lastAct = this.now;
      if (u.stealth && u.stealth.on) this.stealthOff(u);
    }

    // 발자국은 주인 편에게는 끝까지, 상대에게는 짧게만 보인다
    printSeen(team, p) { return p.team === team || this.now < p.born + (p.until - p.born) / FOE_PRINT_DIV; }

    // ───────── 은신(5.6절) ─────────
    tickStealth(u) {
      const s = u.stealth;
      if (s.cd > 0) s.cd--;
      if (u.winded > 0) u.winded--;
      if (!s.on) return;
      s.t++;
      if (s.off > 0) s.off--;
      if (s.t >= u.def.stealth.maxSteps || s.off === 0) this.stealthOff(u);
    }
    stealthOff(u) {
      const s = u.stealth;
      if (!s.on) return;
      s.on = false; s.t = 0; s.off = -1; s.cd = u.def.stealth.cooldown; u.winded = u.def.stealth.windedSteps;
      this.ev({ k: 'stealth', id: u.id, on: false });
    }
    // 사보타주를 마쳤거나 그만뒀다: 잠시 뒤 은신이 풀린다
    endSabotage(u) { if (u.stealth.on && u.stealth.off < 0) u.stealth.off = u.def.stealth.afterSteps; }
    tryStealth(u) {
      const s = u.stealth;
      if (s.on || s.cd > 0) return;
      const far = u.def.stealth.onDist;
      let near = false;
      for (const e of this.live) {
        if (e.team === u.team || e.guide || len(e.x - u.x, e.y - u.y) - e.r > far) continue;
        if (this.visible(u.team, e)) { near = true; break; }
      }
      if (!near) for (const g of this.ghosts[u.team].values()) if (len(g.x - u.x, g.y - u.y) <= far) { near = true; break; }
      if (!near) return;
      s.on = true; s.t = 0; s.off = -1; s.walk = 0;
      for (let t = 0; t < this.teams; t++) if (t !== u.team) this.seen[t][u.id] = this.sees(t, u, this.live) ? 1 : 0;
      this.ev({ k: 'stealth', id: u.id, on: true });
    }
    ballAllowed(owner, x, y, p) {
      let mine = 0;
      for (const b of this.balls) {
        if (b.owner === owner && b.kind !== 'boulder') mine++;
        if (len(b.x - x, b.y - y) <= b.rOut) return false;
      }
      return mine < p.cap;
    }

    // ───────── 행동 정하기(4, 7, 13절) ─────────
    decide(u) {
      this.plan(u);
      if (u.siege) this.holdSiege(u);
      if (u.atk.moving && u.act === '' && u.cd <= 0 && u.stun <= 0 && !u.forced && !u.job) {   // 달리면서 쏜다(이동·몰기 중에도)
        const T = u.order.type;
        if (T === 'move' || T === 'follow' || T === 'drive') { const t = this.pickTarget(u, u.atk, 'near', u.atk.range, -9, 0); if (t && !this.rockBetween(u, t, u.atk)) this.start(u, t, 'atk'); }
      }
    }
    plan(u) {
      u.go = false; u.cap = 0; u.steer = false;
      const riding = u.atk.moving && u.actKind === 'atk' && u.actWall < 0;   // 쏘는 동작이 발을 묶지 않는다
      const song = u.beat > 0 && u.act === 'back';   // 가락이 울리는 동안에도 다음 북은 칠 수 있다
      if (u.then && !u.job && u.stun <= 0 && !u.forced && (u.act === '' || song)) { const t = u.then; u.then = null; this.useSkill([u], t.c, t.id); }
      if (u.stun > 0 || u.forced || (u.act === 'back' && !riding && !(song && u.job)) || u.fuse >= 0 || u.dug > 0) return;
      if (u.pending && !(u.job && u.job.first)) this.replaceOrder(u, u.pending);
      if (u.act === 'windup') {
        const good = this.windupStillGood(u);
        if (good && !riding) return;
        if (!good) this.dropWindup(u, 'refund');
      }
      if (u.job && u.job.hand) { if (u.braceT > 0) this.endBrace(u, true); if (u.spinT > 0) this.endSpin(u, true); if (u.patchT > 0) this.endPatch(u, true); }   // 손으로 쓴 기술이 먼저다
      if (u.braceT > 0 || u.spinT > 0 || u.patchT > 0) return;
      if (u.repos) {
        if (--u.repos.t <= 0 || len(u.repos.x - u.x, u.repos.y - u.y) <= this.R.move.arriveDist) u.repos = null;
        else { this.goTo(u, u.repos.x, u.repos.y, true); return; }
      }
      if (u.slot >= 0 && (this.now + u.phase) % 10 === 0) for (let i = 0; i < u.skills.length; i++) {
        if (!u.skills[i].auto || u.cds[i] > 0 || u.job || !this.autoOn(u.owner, u.slot, u.skills[i].id) || this.saved(u, i)) continue;
        if (u.skills[i].autoWhen === 'backline') this.autoBall(u, i); else if (u.skills[i].autoWhen) this.autoCast(u, i); else if (SKILLS[u.skills[i].id].walk) this.autoPit(u, i); else this.autoSprinkle(u, i);
      }
      if (u.job && this.doJob(u)) return;
      if (u.pending) this.replaceOrder(u, u.pending);   // 기술 뒤로 미뤄 둔 명령
      if (u.order.type === 'idle' && u.queue.length) { this.finishOrder(u); return; }   // 바로 쓴 스킬 뒤에 세운 명령
      switch (u.order.type) {
        case 'move': this.travel(u); return;
        case 'follow': this.follow(u); return;
        case 'cast': this.castOrder(u); return;
        case 'drive': this.drive(u); return;
        case 'return': this.goHome(u); return;
        case 'hold': this.fight(u, 'hold'); return;
        case 'attack': this.attackOrder(u); return;
        case 'wall': this.wallOrder(u); return;
        case 'amove': case 'patrol': if (!this.fight(u, 'amove')) this.travel(u); return;
        default: this.stand(u);
      }
    }

    // 명령 없이 서 있는 유닛: 싸우고, 쫓아갔으면 제자리로 돌아온다
    stand(u) {
      if (this.fight(u, 'idle') || !u.wander) return;
      if (len(u.homeX - u.x, u.homeY - u.y) <= this.R.move.arriveDist || this.stuck(u, u.homeX, u.homeY)) { u.wander = false; u.homeX = u.x; u.homeY = u.y; return; }
      this.goTo(u, u.homeX, u.homeY, true);
    }

    // ───────── 자리 잡기(눈덩이 투석기, 13.5절) ─────────
    tickSiege(s) { if (s.t > 0 && --s.t === 0) s.st = s.st === 'deploy' ? 'set' : ''; }
    // 쏠 준비가 됐나. 접혀 있으면 펴기 시작한다
    planted(u) {
      const s = u.siege;
      s.useT = this.now;
      if (s.st === 'set') return true;
      if (s.st === '' && len(u.vx, u.vy) <= this.R.move.stopSpeed) { s.st = 'deploy'; s.t = u.def.siege.deploySteps; this.ev({ k: 'siege', id: u.id, on: true }); }
      return false;
    }
    // 가려고 하면 먼저 접는다. 어택땅·대기 중에는 잠깐 상대가 안 보여도 자리를 지킨다
    holdSiege(u) {
      const s = u.siege, D = u.def.siege;
      if (!u.go || s.st === '') return;
      u.go = false;
      if (s.st === 'pack') return;
      if (!u.job && (u.order.type === 'amove' || u.order.type === 'patrol' || u.order.type === 'idle') && this.now - s.useT < D.linger) return;
      s.t = s.st === 'deploy' ? Math.max(1, Math.ceil(D.packSteps * (D.deploySteps - s.t) / D.deploySteps)) : D.packSteps;
      s.st = 'pack';
      this.ev({ k: 'siege', id: u.id, on: false });
    }

    windupStillGood(u) {
      if (u.actWall >= 0) return !!this.wallOf(u.actWall);
      if (u.actKind === 'skill') return u.skills[u.castI].cast !== 'target' || this.foeOf(u.actTarget).alive;
      const t = this.units[u.actTarget];
      if (!t.alive) return false;
      return u.actKind !== 'atk' || u.atk.kind !== 'heal' || this.needsHeal(t);
    }

    goTo(u, x, y, stop) { u.go = true; u.gx = x; u.gy = y; u.gstop = stop; }

    // 막혀서 못 나아가는가(3.4절)
    stuck(u, x, y) {
      const M = this.R.move;
      if (this.now - u.pgT < M.stuckSteps) return false;
      const moved = len(u.x - u.pgx, u.y - u.pgy);
      u.pgx = u.x; u.pgy = u.y; u.pgT = this.now;
      return moved < 0.3 && len(u.x - x, u.y - y) <= M.stuckDist;
    }

    // 먼저 닿은 아군이 자리를 채워 더 못 들어간다: 무리의 크기만큼 가까이 와서 한참 동안 더 다가가지 못했으면 닿은 것으로 친다.
    // 바위를 돌아가느라 잠시 못 다가가는 것과 가리려고, 곧장 보이지 않으면 더 기다린다
    seatTaken(u, o) {
      const M = this.R.move, d = len(o.x - u.x, o.y - u.y);
      if (o.near === undefined || d < o.near - 0.3) { o.near = d; o.nearT = this.now; return false; }
      if (u.act !== '' || u.stun > 0 || u.forced || u.target >= 0) { o.nearT = this.now; return false; }
      const wait = this.now - o.nearT, reach = M.stuckDist + M.crowdDist * Math.sqrt(o.group ? o.group.list.length : 1);
      if (wait < M.crowdSteps || d > reach) return false;
      return wait >= M.crowdSteps * 3 || this.lineClear(u.x, u.y, o.x, o.y, 0);
    }

    travel(u) {
      const o = u.order;
      if (len(o.x - u.x, o.y - u.y) <= this.R.move.arriveDist || this.stuck(u, o.x, o.y) || this.seatTaken(u, o)) { this.finishOrder(u); return; }
      if (o.group) u.cap = this.paceCap(u, o.group);
      if ((o.type === 'amove' || o.type === 'patrol') && (u.atk.kind === 'heal' || u.type === 'drummer' || (u.stealth && !u.stealth.on)) && this.followLine(u)) return;
      if ((o.type === 'amove' || o.type === 'patrol') && u.stealth && !u.stealth.on && this.foeNear(u, SPY_STOP)) return;   // 숨지 않은 스파이는 어택땅으로 적에게 걸어 들어가지 않는다
      if ((o.type === 'amove' || o.type === 'patrol') && u.type === 'shovel' && this.pits.length && this.fillAhead(u, o.x, o.y)) return;
      this.goTo(u, o.x, o.y, u.queue.length === 0);
    }

    // 함께 걷기(3.6절): 묶을 속도, 0이면 제 속도
    paceCap(u, g) {
      if (g.checkT <= this.now) this.checkPace(g, u.team);
      const P = this.R.pace;
      if (g.free || this.now - u.hurtT <= P.hitSteps || u.rp !== '') return 0;
      // 펭귄 스파이와 길잡이는 발을 맞추지 않는다. 다만 몰 때는 혼자 앞서 달아나지 않게 무리를 따른다
      if (u.stealth || u.guide) return g.off || (u.stealth && u.order.type === 'amove') ? g.slow : 0;
      return this.turning(u) ? 0 : g.cap;
    }
    // 벽 모서리를 도는 중인가. 이때는 발을 맞추지 않고 제 속도로 빠져나가 뒤에 자리를 내준다
    turning(u) {
      if (!u.path || u.pathV !== this.obsVersion || u.pathI >= u.path.length) return false;
      const M = this.R.move, k = u.pathI < u.path.length - 1 ? u.pathI : u.pathI - 1;
      return k >= 0 && len(u.path[k].x - u.x, u.path[k].y - u.y) < M.turnDist;
    }
    checkPace(g, team) {
      const P = this.R.pace;
      g.checkT = this.now + this.R.fog.every;
      const on = g.list.filter(function (o) { return o.alive && (o.order.group === g || o.queue.some(function (q) { return q.group === g; })); });
      let slow = Infinity;
      let n = 0;
      for (const o of on) if (!o.stealth && !o.guide) { slow = Math.min(slow, o.body.speed); n++; }
      g.slow = n ? slow : 0;
      g.cap = n > 1 ? slow : 0;
      if (!g.slow) return;
      const reach = g.free ? P.againDist : P.freeDist;
      for (const e of this.bodies) {
        if (e.team === team || !this.visible(team, e)) continue;
        for (const o of on) if (len(e.x - o.x, e.y - o.y) <= reach) { g.free = true; g.freeT = this.now; return; }
      }
      if (g.free && this.now - g.freeT >= P.againSteps) g.free = false;
    }

    // 눈붙이와 북치기는 무리가 싸우는 동안 대형의 뒷줄 자리를 따라간다(7.4절)
    followLine(u) {
      const g = u.order.group;
      if (!g || this.now - g.fightT > 60) return false;
      let x = 0, y = 0, n = 0;
      for (const o of g.list) if (o.alive && o.type !== 'drummer' && o.atk.kind !== 'heal' && o.atk.kind !== 'explode' && o.atk.kind !== 'ram' && !o.stealth && !o.siege) { x += o.x; y += o.y; n++; }
      if (!n) return false;
      x = x / n - g.dx * 2; y = y / n - g.dy * 2;
      if (len(x - u.x, y - u.y) > 1) this.goTo(u, x, y, true);
      return true;
    }

    // 돌아갈 자리(12.4절의 H): 다른 병종의 한가운데
    rally(u) {
      let x = 0, y = 0, n = 0;
      for (const o of this.bodies) if (o.owner === u.owner && o.type !== u.type) { x += o.x; y += o.y; n++; }
      return n ? { x: x / n, y: y / n } : null;
    }

    goHome(u) {
      if (u.hT <= this.now) {
        const h = this.rally(u) || this.players[u.owner].camp;
        u.hx = h.x; u.hy = h.y; u.hT = this.now + 30;
      }
      if (len(u.hx - u.x, u.hy - u.y) <= this.R.ram.homeRadius) { this.finishOrder(u); return; }
      this.goTo(u, u.hx, u.hy, true);
    }

    // ───────── 대상 고르기(7.2, 7.3절) ─────────
    pickTarget(u, atk, prefer, max, min, leash) {
      const team = u.team, list = this.live;
      let best = null, bk = 0, bd = 0, guide = null, gd = Infinity, fall = null, fallGap = -1;
      const pend = atk.kind === 'lob' ? this.pendingShells(u) : null;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (e.team === team || e.id === u.ignore) continue;
        const up = lift(this.R, u, e, atk), dx = e.x - u.x, dy = e.y - u.y, reach = Math.max(0, max + up + u.r + e.r);
        const d2 = dx * dx + dy * dy;
        if (d2 > reach * reach || !this.visible(team, e)) continue;
        const gap = Math.sqrt(d2) - u.r - e.r, d = gap - up;   // d: 높이까지 친 거리
        if (gap < min || (atk.kind === 'direct' && this.smoked(u, e))) continue;
        if (leash > 0 && len(e.x - u.homeX, e.y - u.homeY) - e.r - u.r - (reachOf(atk) || 0) > leash) continue;
        if (e.guide) { if (d < gd && atk.kind !== 'ram' && atk.kind !== 'explode') { gd = d; guide = e; } continue; }
        if (pend) {
          let near = Infinity;
          for (const p of pend) near = Math.min(near, len(p.x - e.x, p.y - e.y));
          if (near <= 1.5) { if (near > fallGap) { fallGap = near; fall = e; } continue; }
        }
        const k = prefer === 'big' ? SIZE_RANK[e.body.size] : prefer === 'cluster' ? this.crowd(e) : prefer === 'back' ? (e.body.line === 2 ? 1 : 0) : 0;
        if (!best || k > bk || (k === bk && (d < bd - 1e-9 || (d <= bd + 1e-9 && e.hp * best.maxHp < best.hp * e.maxHp)))) { best = e; bk = k; bd = d; }
      }
      if (atk.kind === 'aim') for (const w of this.marks(team)) { const d = edge(u, w); if (d <= max && d >= min && (!best || d < bd)) { best = w; bd = d; } }   // 스킬이 겨눌 때. 평타는 dollFor 가 고른다
      return best || fall || guide;
    }
    crowd(e) {
      let n = 0;
      for (const o of this.bodies) if (o.team === e.team && o !== e && Math.abs(o.x - e.x) < 2.4 && len(o.x - e.x, o.y - e.y) - o.r <= 1.5) n++;
      return n;
    }
    // 자기 편 포탄이 떨어질 자리(겨누는 중인 눈대포의 대상도 넣는다. 안 그러면 함께 겨눈 포탄이 한 점에 몰린다)
    pendingShells(u) {
      const out = [];
      for (const s of this.shells) if (s.team === u.team) out.push(s);
      for (const o of this.bodies) if (o !== u && o.team === u.team && o.atk.kind === 'lob' && o.act === 'windup' && o.actKind === 'atk' && o.actTarget >= 0) out.push(this.units[o.actTarget]);
      return out;
    }

    // 스킬이 겨눌 적: 지금 대상, 없으면 가장 가까운 보이는 적
    aimTarget(u, range) {
      const t = this.facing(u);
      if (t && t.alive && t.team !== u.team && this.spots(u.team, t) && edge(u, t) <= range) return t.id;
      const e = this.pickTarget(u, { kind: 'aim' }, 'near', range, -9, 0);
      return e ? e.id : -1;
    }

    // ───────── 자동 교전(7절) ─────────
    fight(u, mode) {
      const kind = u.atk.kind;
      if (kind === 'none') return false;
      if (kind === 'ram') return this.sled(u, mode);
      if (kind === 'heal') return this.heal(u, mode);
      if (u.atk.acquire <= 0) return false;
      // 북치기는 어택땅 중에 적을 쫓아 앞줄로 나가지 않는다. 닿는 적만 치고 뒤에서 북을 친다
      if (u.type === 'drummer' && (u.order.type === 'amove' || u.order.type === 'patrol') && u.order.group) mode = 'hold';
      const A = this.R.engage, atk = u.atk, hold = mode === 'hold';
      const min = atk.minRange || -9, reach = reachOf(atk);
      let t = u.target >= 0 ? this.units[u.target] : null;
      if (t && (!t.alive || t.id === u.ignore || !this.visible(u.team, t) || edge(u, t) < min || (atk.kind === 'direct' && this.smoked(u, t)))) { t = null; u.target = -1; }
      const held = HOOKS.prey.length ? this.preyOf(u, atk, hold) : null;
      if (held && held !== t) { if (!t) { u.engX = u.x; u.engY = u.y; u.engT = this.now; } t = held; u.target = held.id; u.spot = null; }
      let d = t ? edge(u, t) - lift(this.R, u, t, atk) : 0;
      if (!held && (!t || ((this.now + u.phase) % A.retargetEvery === 0 && d > reach))) {
        const e = this.pickTarget(u, atk, atk.prefer, hold ? reach : atk.acquire, min, mode === 'idle' ? A.leash : 0);
        if (e && e !== t && (!t || edge(u, e) - lift(this.R, u, e, atk) < d - A.switchNearer)) {
          if (!t) { u.engX = u.x; u.engY = u.y; u.engT = this.now; }
          t = e; u.target = e.id; u.spot = null; d = edge(u, t) - lift(this.R, u, t, atk);
        }
      }
      const doll = this.snowmen.length || this.decoys.length ? this.dollFor(u, atk, t, d, hold) : null;
      if (doll) { if (doll.look) { u.mark = doll.id; u.markT = this.now; } this.joinFight(u); this.hitWall(u, doll); return true; }
      if (!t) return min > 0 && mode === 'amove' && this.crowded(u, min);   // 너무 가까운 적만 있는 눈대포는 앞으로 걷지 않는다
      this.joinFight(u);
      if (atk.circle && mode === 'amove' && d <= atk.acquire && this.fronted(u, t, atk.circle) && !this.rockBetween(u, t, atk)) { this.circle(u, t, atk, d <= reach); return true; }
      if (d <= reach && !this.rockBetween(u, t, atk)) { this.start(u, t, 'atk'); return true; }
      if (u.siege) { u.target = -1; return false; }   // 투석기는 쫓지 않는다
      if (hold) { u.target = -1; return false; }
      const fromX = mode === 'idle' ? u.homeX : u.engX, fromY = mode === 'idle' ? u.homeY : u.engY;
      const lost = mode === 'idle' && this.now - Math.max(u.engT, u.struck) > A.giveUpSteps;
      if (lost || len(u.x - fromX, u.y - fromY) > A.leash) { this.letGo(u, t); return false; }
      if (mode === 'idle') u.wander = true;
      this.chase(u, t, atk, d);
      return true;
    }

    // 붙잡힌 적(걸이 prey)을 지금 칠 수 있으면 그 적, 아니면 null. hold 면 사거리 안일 때만
    preyOf(u, atk, hold) {
      for (const h of HOOKS.prey) {
        const t = h(this, u);
        if (!t || !t.alive || !this.visible(u.team, t) || (atk.minRange && edge(u, t) < atk.minRange) || (atk.kind === 'direct' && this.smoked(u, t))) continue;
        if (hold && (edge(u, t) - lift(this.R, u, t, atk) > reachOf(atk) || this.rockBetween(u, t, atk))) continue;
        return t;
      }
      return null;
    }

    // 대상과 맞붙은 아군 앞줄이 있나. 없으면 돌지 않고 서서 싸운다
    fronted(u, t, c) { for (const o of this.bodies) if (o.team === u.team && o !== u && !o.atk.moving && FRONT[o.atk.kind] && edge(o, t) <= c.front) return true; return false; }
    // 어택땅 중의 썰매개 기수: 대상 둘레를 돌며 쏜다. 앞길에 다른 적이나 막힌 곳이 있으면 도는 쪽을 바꾸고, 둘 다 막히면 물러난다
    circle(u, t, atk, near) {
      const c = atk.circle, R = atk.range - c.inside + u.r + t.r, dx = u.x - t.x, dy = u.y - t.y, d = len(dx, dy) || 1, F = this.field, b = this;
      if (!u.ring) u.ring = u.id % 2 ? 1 : -1;
      const foes = this.bodies.filter(function (e) { return e.team !== u.team && e !== t && Math.abs(e.x - u.x) < 8 && Math.abs(e.y - u.y) < 8 && b.visible(u.team, e); });
      const spot = function (side) {
        const px = dx / d * R - side * dy / d * c.step, py = dy / d * R + side * dx / d * c.step, k = R / len(px, py), x = t.x + px * k, y = t.y + py * k;
        if (x < u.r || y < u.r || x > F.w - u.r || y > F.h - u.r) return { x: x, y: y, room: -1 };
        for (const o of b.rocks) if (boxDist(o, x, y) < u.r) return { x: x, y: y, room: -1 };
        let room = c.away;
        for (const e of foes) room = Math.min(room, len(e.x - x, e.y - y) - e.r - u.r);
        return { x: x, y: y, room: room };
      };
      if (this.now - u.pgT >= 15) { if (len(u.x - u.pgx, u.y - u.pgy) < 0.5) u.ring = -u.ring; u.pgx = u.x; u.pgy = u.y; u.pgT = this.now; }
      let to = spot(u.ring);
      if (to.room < c.away) { const back = spot(-u.ring); if (back.room > to.room + 0.3) { u.ring = -u.ring; to = back; } }
      if (to.room < 0.5) { const e = foes.reduce(function (m, o) { return !m || len(o.x - u.x, o.y - u.y) < len(m.x - u.x, m.y - u.y) ? o : m; }, null) || t, k = len(u.x - e.x, u.y - e.y) || 1; to = { x: u.x + (u.x - e.x) / k * c.step, y: u.y + (u.y - e.y) / k * c.step }; }
      this.goTo(u, to.x, to.y, false);
      if (near && u.cd <= 0) { const x = u.pgx, y = u.pgy, n = u.pgT; this.start(u, t, 'atk'); u.pgx = x; u.pgy = y; u.pgT = n; }
    }

    joinFight(u) { const g = u.order.group; if (g) { g.fightT = this.now; g.free = true; g.freeT = this.now; } }
    letGo(u, t) { u.ignore = t.id; u.ignoreT = this.R.engage.blockedIgnore; u.target = -1; u.spot = null; }

    foeNear(u, r) { for (const e of this.bodies) if (e.team !== u.team && len(e.x - u.x, e.y - u.y) <= r && this.visible(u.team, e)) return true; return false; }
    crowded(u, min) {
      for (const e of this.bodies) if (e.team !== u.team && this.visible(u.team, e) && edge(u, e) < min) return true;
      return false;
    }

    // 바위나 우리 눈벽이 사이에 있어 던져도 헛일인가. 적의 눈벽은 던져서 허문다. 몸을 붙인 우리 벽은 너머로 던진다
    rockBetween(u, t, atk) {
      if (atk.kind === 'lob') return false;
      if (atk.kind === 'direct' && this.smoked(u, t)) return true;
      for (const o of this.tall) if (segBox(o, u.x, u.y, t.x, t.y, 0) >= 0) return true;
      if (atk.kind === 'direct') for (const w of this.walls) if (w.team === u.team && !w.open && boxDist(w, u.x, u.y) - u.r > this.R.wall.leanGap && segBox(w, u.x, u.y, t.x, t.y, 0) >= 0) return true;
      return false;
    }

    chase(u, t, atk, d) {
      const A = this.R.engage;
      if (!TOUCH[atk.kind]) { this.goTo(u, t.x, t.y, false); return; }
      if (this.now - u.pgT >= A.blockedSteps) {
        const moved = len(u.x - u.pgx, u.y - u.pgy);
        u.pgx = u.x; u.pgy = u.y; u.pgT = this.now;
        if (moved < 0.3) { u.spot = null; if (u.order.type !== 'attack') { this.letGo(u, t); return; } }
      }
      if (d > 3) { this.goTo(u, t.x, t.y, false); return; }
      if (!u.spot || (this.now + u.phase) % A.retargetEvery === 0) u.spot = this.openSpot(u, t);
      if (!u.spot) { this.goTo(u, t.x, t.y, false); return; }
      this.goTo(u, t.x + u.spot[0], t.y + u.spot[1], false);
    }

    // 대상 둘레에서 가장 가까운 빈 곳(7.3절)
    openSpot(u, t) {
      const R = u.r + t.r + 0.1, near = [];
      let best = null, bd = Infinity;
      for (const o of this.bodies) if (o !== u && o !== t && Math.abs(o.x - t.x) < 4 && Math.abs(o.y - t.y) < 4) near.push(o);
      const ux = u.x - t.x, uy = u.y - t.y, ud = len(ux, uy) || 1;
      for (let i = -1; i < 16; i++) {
        const dx = i < 0 ? ux / ud : DIRS[i][0], dy = i < 0 ? uy / ud : DIRS[i][1];
        const x = t.x + dx * R, y = t.y + dy * R;
        const d = len(x - u.x, y - u.y);
        if (d >= bd) continue;
        let free = true;
        for (const o of near) { const g = u.r + o.r - 0.1, ax = o.x - x, ay = o.y - y; if (ax * ax + ay * ay < g * g) { free = false; break; } }
        if (free) { bd = d; best = [dx * R, dy * R]; }
      }
      return best;
    }

    // 공격 시작 조건이 되면 선딜을 시작한다(8.1절)
    start(u, t, which) {
      const atk = which === 'alt' ? u.alt : u.atk;
      const d = len(t.x - u.x, t.y - u.y);
      if (d > EPS) { u.fx = (t.x - u.x) / d; u.fy = (t.y - u.y) / d; }
      if (atk.kind === 'explode') { this.light(u); return; }
      u.pgx = u.x; u.pgy = u.y; u.pgT = this.now;
      if (u.siege && !this.planted(u)) return;
      if (u.cd > 0 || (!atk.moving && len(u.vx, u.vy) > this.R.move.stopSpeed)) return;
      this.windUp(u, atk, which, t.id, -1);
    }
    windUp(u, atk, which, target, wall) {
      u.act = 'windup'; u.actKind = which; u.actT = atk.windup; u.actDur = atk.windup; u.actTarget = target; u.actWall = wall;
      // 돌격 가락(13.5절). 치유와 바람은 같은 대상 잠금이 재사용과 같아 빨라져도 얻는 것이 없어 뺀다
      u.cd = u.drumT > 0 && atk.kind !== 'heal' && atk.kind !== 'spray' ? Math.floor(atk.cooldown * (u.drumP.cooldownPermille || 1000) / 1000) : atk.cooldown;
    }

    // ───────── 돌격 가락(13.5절) ─────────
    // 이 북치기의 가락을 지금 받을 수 있나. 치는 북치기 자신은 받지 않는다
    canDrum(u, v, p) { return v.team === u.team && v !== u && !v.guide && v.drumBar <= this.now && len(v.x - u.x, v.y - u.y) - v.r <= p.radius; }
    // 받을 수 있는 아군 수. fight 면 보이는 적이 가까이 있는 아군만 센다
    // 가락을 시작한다. 받은 유닛 번호들을 돌려준다. 잠금(drumBar)은 가락 종류와 상관없이 함께 쓴다: 한 병사는 한 번에 한 가락만 받는다
    startBeat(u, p, song) {
      const ids = [];
      if (u.beat > 0) this.endBeat(u, false);
      this.toBack(u, p.dur);
      u.beat = p.dur; u.beatP = p; u.song = song; u.beatHits = 0; u.drumT = 0;
      for (const v of this.live) if (this.canDrum(u, v, p)) { v.drumT = p.dur; v.drumP = p; v.drumBy = u.id; v.drumBar = this.now + p.dur + p.lock; ids.push(v.id); }
      u.beatN = ids.length;
      this.count(u.owner, u.type, 'beats', 1);
      this.beatEv(u, 'on', { ids: ids, dur: p.dur });
      return ids;
    }
    drumFor(u, p, fight) {
      let n = 0;
      for (const v of this.bodies) {
        if (!this.canDrum(u, v, p)) continue;
        if (!fight || this.bodies.some((e) => e.team !== u.team && edge(v, e) <= p.autoNear && this.visible(u.team, e)) || this.marks(u.team).some((e) => edge(v, e) <= p.autoNear)) n++;
      }
      return n;
    }
    // 곁의 다른 북치기가 북(가락이든 기 꺾는 북이든)을 치려는 중인가. 저절로 쓸 때 함께 치지 않고 나누어 치려고 본다
    drumming(u, r) { return this.bodies.some(function (o) { return o !== u && o.team === u.team && o.act === 'windup' && o.actKind === 'skill' && !!DRUM[o.skills[o.castI].id] && len(o.x - u.x, o.y - u.y) <= r; }); }
    // ───────── 기 꺾는 북(13.4절) ─────────
    canGloom(u, v, p) { return v.team !== u.team && !v.guide && len(v.x - u.x, v.y - u.y) - v.r <= p.radius && this.visible(u.team, v); }
    // 닿는 적의 수. fresh 면 아직 안 걸린 적만 세고, 그 가운데 영웅이 있으면 그것만으로 충분한 것으로 친다
    gloomFor(u, p, fresh) {
      let n = this.nearMarks(u, p.radius, true).filter(function (w) { return !(fresh && w.dreadN); }).length;
      for (const v of this.bodies) if (this.canGloom(u, v, p) && !(fresh && v.dreads.length)) n += fresh && v.hero ? p.autoCount : 1;
      return n;
    }
    // 겹의 목록을 바꾼다. list 는 끝나는 차례로 선 [{ until, by, p }]. 세기는 겹 수 × 한 겹의 값이고 영웅은 heroMult 배, 두꺼운 털은 절반
    setDread(u, list, why) {
      const was = u.dreadN;
      u.dreads = list; u.dreadN = list.length;
      if (!list.length) { u.dread = 0; u.dreadP = null; } else {
        const k = this.halfFur(u) / 1000, sum = function (key) { return list.reduce(function (n, o) { return n + (o.p[key] - 1000) * (u.hero ? o.p.heroMult : 1) * k; }, 1000); }, low = list[0].p.floor;
        u.dread = list[list.length - 1].until - this.now;
        u.dreadP = { takePermille: sum('takePermille'), givePermille: Math.max(low, sum('givePermille')), speedPermille: Math.max(low, sum('speedPermille')) };
      }
      if (list.length < was) this.ev({ k: 'gloom', what: 'less', to: u.id, n: list.length, why: why });
    }
    gloomEv(u, what, more) { if (this.opt.events) this.ev(Object.assign({ k: 'gloom', what: what, id: u.id, team: u.team, x: u.x, y: u.y, r: u.skills.find(function (k) { return k.id === 'dreadDrum'; }).p.radius }, more)); }
    // 예고가 끝나기 전에 끊긴 스킬을 화면에 알린다
    castCut(u) {
      const id = u.skills[u.castI].id;
      if (SONG[id]) this.beatEv(u, 'cut', { left: 0, early: true });
      else if (id === 'dreadDrum') this.gloomEv(u, 'cut', {});
      else if (id === 'offbeat') this.offbeatEv(u, 'cut', {});
      else if (id === 'blizzard') this.windEv(u, 'end', { cut: true });
      else this.ev({ k: 'skillCut', id: u.id, skill: id });
    }
    beatEv(u, what, more) { if (this.opt.events) this.ev(Object.assign({ k: 'beat', what: what, song: u.song, id: u.id, team: u.team, x: u.x, y: u.y, r: u.skills.find(function (k) { return k.id === u.song; }).p.radius }, more)); }
    windEv(u, what, more) { if (this.opt.events) { const p = u.skills.find(function (k) { return k.id === 'blizzard'; }).p; this.ev(Object.assign({ k: 'wind', what: what, id: u.id, team: u.team, x: u.x, y: u.y, dx: u.fx, dy: u.fy, len: p.range + u.r, width: p.width }, more)); } }
    // ───────── 빙글빙글 귀, 얼음 갑옷, 눈 나눠 주기, 작은 눈더미, 버티기, 등바람(13.4절) ─────────
    tickSpin(u) {
      const p = u.spinP;
      if (u.stun > 0 || u.forced) { this.endSpin(u, true); return; }
      if (--u.spinT % p.every === 0) {
        const ids = [];
        this.reveal(this.nearMarks(u, p.radius), u);
        for (const e of this.live) {
          if (e.team === u.team || edge(u, e) > p.radius) continue;
          this.addDamage(e, this.harm(u, e, p.damage, p.dtype, this.dmgBuff(u), false, 1, 1), u, 'spin', p.damage);
          this.push2(e, u, p.knock);
          ids.push(e.id);
        }
        this.expose(u);
        this.ev({ k: 'spin', what: 'hit', id: u.id, ids: ids });
      }
      if (u.spinT <= 0) this.endSpin(u, false);
    }
    endSpin(u, cut) { u.spinT = 0; this.ev({ k: 'spin', what: 'end', id: u.id, cut: cut }); }
    // ───────── 눈 뭉쳐 붙이기, 물고 끌기, 뛰어넘기, 낚싯줄 울타리 ─────────
    tickPatch(u) {
      const p = u.patchP;
      if (u.lastHurt >= u.patchAt || u.stun > 0 || u.forced) { this.endPatch(u, true); return; }
      if (--u.patchT % p.every === 0) {
        const n = u.chill > 0 ? 0 : Math.min(u.maxHp - u.hp, Math.floor(u.maxHp * p.permille / 1000));
        if (n > 0) { u.patchN += n; this.addHeal(u, n, u); }
        this.ev({ k: 'patch', what: 'tick', id: u.id, n: n });
      }
      if (u.patchT <= 0) this.endPatch(u, false);
    }
    endPatch(u, cut) {
      u.patchT = 0;
      if (cut && u.patchN === 0) { const i = u.skills.findIndex(function (k) { return k.id === 'patchUp'; }); u.cds[i] = Math.min(u.cds[i], Math.floor(u.skills[i].cooldown / 2)); }   // 하나도 못 고치고 끊기면 헛친 스킬처럼 절반만 쉰다
      this.ev({ k: 'patch', what: 'end', id: u.id, n: u.patchN, cut: cut }); }
    // 물 수 있는 곁의 적. 겨누던 적이 먼저이고, 멈칫 중이거나 면역이면 안 물린다
    draggable(u, r) {
      const ok = function (e) { return !e.guide && !e.air && e.stun <= 0 && e.immune <= 0; }, t = u.target >= 0 ? this.units[u.target] : null;
      return t && t.alive && t.team !== u.team && ok(t) && edge(u, t) <= r && this.visible(u.team, t) ? t : this.closest(u, r, ok);
    }
    // 끌기가 끝났거나 끌던 늑대가 멈칫하거나 쓰러졌다. 도중이면 끌리던 적도 그 자리에 선다
    letDrag(u) {
      const t = this.units[u.dragTo], cut = this.now < u.dragEnd;
      if (cut && t.alive && t.forced === u.dragF) t.forced = null;
      this.ev({ k: 'drag', what: 'end', id: u.id, to: t.id, cut: cut });
      u.dragTo = -1; u.dragF = null;
    }
    // 뛰어 내릴 자리가 맵 안이고 가는 길에 바위가 없나
    jumpRoom(u, x, y, p) {
      const tx = u.x + x * p.dist, ty = u.y + y * p.dist, F = this.field;
      if (tx < u.r || ty < u.r || tx > F.w - u.r || ty > F.h - u.r) return false;
      return !this.rocks.some(function (o) { return segBox(o, u.x, u.y, tx, ty, u.r) >= 0; });
    }
    stepFences() {
      for (const f of this.fences.slice()) {
        const why = !this.units[f.src].alive ? 'owner' : this.now >= f.until ? 'time' : '';
        if (why) { this.dropFence(f, why); continue; }
        if (this.now < f.armAt) continue;
        const dx = f.x1 - f.x0, dy = f.y1 - f.y0, dd = dx * dx + dy * dy, by = this.units[f.src];
        for (const u of this.bodies) {
          if (u.team === f.team || u.air || (u.forced && u.forced.air) || u.bladeT > 0 || u.stun > 0 || u.immune > 0 || steady(u) || f.hits.indexOf(u.id) >= 0) continue;
          const k = Math.max(0, Math.min(1, ((u.x - f.x0) * dx + (u.y - f.y0) * dy) / dd));
          if (len(f.x0 + dx * k - u.x, f.y0 + dy * k - u.y) > u.r) continue;
          f.hits.push(u.id); f.left--;
          this.haltSlide(u);
          this.addEffects(u, { stun: f.p.stun }, 0, 0, by);
          this.count(by.owner, by.type, 'trapped', 1);
          this.ev({ k: 'fence', what: 'trip', fence: f.id, id: u.id, x: u.x, y: u.y });
          if (f.left <= 0) { this.dropFence(f, 'full'); break; }
        }
      }
    }
    // ───────── 연막, 미끼 눈사람, 엇박 북 ─────────
    // 둘 사이에 연막이 걸려 직사가 안 닿나
    smoked(u, t) {
      if (!this.smokes.length) return false;
      const dx = t.x - u.x, dy = t.y - u.y, dd = dx * dx + dy * dy || 1, d = Math.sqrt(dd) - u.r - (t.r || 0);
      for (const o of this.smokes) {
        if (d <= o.reach) continue;
        const k = Math.max(0, Math.min(1, ((o.x - u.x) * dx + (o.y - u.y) * dy) / dd));
        if (len(u.x + dx * k - o.x, u.y + dy * k - o.y) <= o.r) return true;
      }
      return false;
    }
    dropSmoke(o, why) { this.smokes.splice(this.smokes.indexOf(o), 1); this.ev({ k: 'smoke', what: 'end', smoke: o.id, why: why }); }
    // 겨눈 적: 진짜 유닛이거나 미끼. 사라졌으면 살아 있지 않은 것을 돌려준다
    foeOf(id) { return this.units[id] || this.decoys.find(function (w) { return w.id === id; }) || GONE; }
    // 그 편이 진짜 적으로 아는 미끼들. 적이 닿나를 묻는 검사는 진짜와 이것을 함께 센다
    marks(team) { const b = this; return this.decoys.length ? this.decoys.filter(function (w) { return w.team !== team && w.alive && b.broken.indexOf(w) < 0 && b.seesPoint(team, w.x, w.y); }) : NONE; }
    nearMarks(u, r, mid) { return this.decoys.length ? this.marks(u.team).filter(function (w) { return edge(u, w) <= r - (mid ? u.r : 0); }) : NONE; }   // mid: 내 몸 가운데부터 잰다(북)
    fanMarks(u, dx, dy, range, side) { const d = len(dx, dy) || 1; return this.marks(u.team).filter(function (w) { const x = w.x - u.x, y = w.y - u.y; return edge(u, w) <= range && (x * dx + y * dy) / d >= len(x, y) * side; }); }
    // 지금 상대하는 적. 미끼를 치는 중이면 그 미끼
    facing(u) { if (u.target >= 0) return this.units[u.target]; const w = this.now - u.markT <= 3 ? this.foeOf(u.mark) : GONE; return w.alive ? w : null; }
    reveal(list, by) { for (const w of list) this.damageWall(w, 1, by.id); }
    spots(team, t) { return t.look ? this.seesPoint(team, t.x, t.y) : this.visible(team, t); }
    wallOf(id) { const same = function (w) { return w.id === id; }; return this.walls.find(same) || this.decoys.find(same); }
    // 흉내 낼 병종: 이 사람의 살아 있는 병사 가운데 가장 많은 것(영웅·큰 몸·숨는 병종은 뺀다)
    lookOf(u) {
      const n = {};
      let best = null;
      for (const o of this.bodies) if (o.owner === u.owner && !o.hero && !o.stealth && o.body.size !== 'L') { n[o.type] = (n[o.type] || 0) + 1; if (!best || n[o.type] > n[best.type]) best = o; }
      return best || u;
    }
    setDecoys(u, job, p) {
      const mine = this.decoys.filter(function (w) { return w.owner === u.owner; }), sets = Array.from(new Set(mine.map(function (w) { return w.set; })));
      if (sets.length >= p.cap) for (const w of mine) if (w.set === sets[0]) this.dropDecoy(w, 'time');
      const o = this.lookOf(u), set = this.now, as = { type: o.type, r: o.r, hp: o.maxHp, maxHp: o.maxHp, size: o.body.size, armor: o.body.armor, price: o.price, kind: o.atk.kind, w: o.w, line: o.body.line };
      const d = len(job.x - u.x, job.y - u.y), fx = d > EPS ? (job.x - u.x) / d : u.fx, fy = d > EPS ? (job.y - u.y) / d : u.fy;
      for (let i = 0; i < p.count; i++) {
        const side = (i - (p.count - 1) / 2) * p.gap, back = i % 2 ? -0.35 : 0.35, at = this.freeSpot(job.x - fy * side + fx * back, job.y + fx * side + fy * back, o.r);
        const w = { id: DECOY_ID + this.nextWall++, look: o.type, as: as, set: set, alive: true, r: o.r, vx: 0, vy: 0, body: o.body, atk: o.def.attack, price: o.price, w: o.w, hp: o.maxHp, maxHp: o.maxHp, stillT: this.now, stun: 0, immune: 0, hill: 0, air: false, guide: false, hero: false, shown: [], dreads: [], dreadN: 0, dread: 0, slowT: 0, slowEnd: 0, muteT: 0, muteBar: 0, x: at.x, y: at.y, ux: 1, uy: 0, hl: o.r * 0.8, ht: o.r * 0.8, owner: u.owner, team: u.team, src: u.id, by: -1, until: this.now + p.dur };
        this.decoys.push(w);
        this.ev({ k: 'decoy', what: 'on', decoy: w.id, id: u.id, team: u.team, x: w.x, y: w.y, look: w.look, dur: p.dur });
      }
    }
    // 적의 몸이 닿으면 가짜인 것이 드러난다
    launchAtDecoy(u, atk, w) {
      this.expose(u); this.toBack(u, atk.backswing); u.struck = this.now;
      if (atk.kind === 'sweep' || atk.kind === 'burst') this.fireAround(u, atk);
      if (atk.kind === 'spray') { this.spray(u, w, atk); this.damageWall(w, 1, u.id); return; }
      if (atk.kind === 'lob') { this.lob(u, w, atk); return; }
      if (atk.kind === 'hook') { this.face(u, w.x, w.y); this.throwLine(u, atk, atk.onHit, atk.pull); return; }
      if (atk.moving) { u.shotSlow = atk.afterShotSteps; this.face(u, w.x, w.y); }
      if (atk.kind !== 'direct') { this.damageWall(w, 1, u.id); return; }
      this.ev(atk.projSpeed ? { k: 'shot', id: u.id, to: w.id } : { k: 'shot', id: u.id, to: w.id, instant: true });
      if (!atk.projSpeed) { this.damageWall(w, 1, u.id); return; }
      this.shots.push({ id: this.nextShot++, kind: 'ball', homing: true, x: u.x, y: u.y, dx: u.fx, dy: u.fy, speed: atk.projSpeed, left: 99, width: 0, target: w.id,
        owner: u.owner, team: u.team, src: u.id, type: u.type, base: atk.damage, dtype: atk.dtype, buff: 0, low: false, hit: null, splash: null, wallMult: atk.wallMult || 1, lean: this.walls.length ? this.leanWalls(u) : null });
    }
    // 적 하나를 겨누는 스킬을 미끼에 썼다: 나가고, 쿨타임도 돌고, 가짜인 것이 드러난다
    castAtDecoy(u, job, sk) {
      const w = this.foeOf(job.target);
      if (!w.alive) return 'refund';
      this.expose(u);
      if (AIMED[sk.id]) this.ev({ k: 'shot', id: u.id, to: w.id, instant: true });
      this.damageWall(w, 1, u.id);
    }
    touchDecoys() {
      for (const w of this.decoys) if (!this.broken.includes(w)) for (const u of this.bodies) if (u.team !== w.team && !u.air && Math.abs(u.x - w.x) < 2 && boxDist(w, u.x, u.y) < u.r) { this.damageWall(w, 1, u.id); break; }
    }
    dropDecoy(w, why) { const i = this.decoys.indexOf(w); if (i < 0) return; this.decoys.splice(i, 1); w.alive = false; this.ev({ k: 'decoy', what: 'end', decoy: w.id, x: w.x, y: w.y, why: why }); }
    muteFor(u, p) { const b = this; return this.live.filter(function (e) { return e.team !== u.team && !e.guide && e.skills.length > 0 && e.muteBar <= b.now && len(e.x - u.x, e.y - u.y) - e.r <= p.radius && b.visible(u.team, e); }); }
    // 미끼의 기 꺾인 겹. dreads 는 겹마다 끝나는 스텝이고, 진짜처럼 하나씩 따로 끝난다
    fadeDread(w) { const now = this.now; w.dreads = w.dreads.filter(function (t) { return t > now; }); w.dreadN = w.dreads.length; w.dread = w.dreadN ? w.dreads[w.dreadN - 1] - now : 0; }
    // 엇박 북에 걸릴 미끼. 진짜처럼 풀린 뒤 한동안은 다시 안 걸린다
    muteMarks(u, p) { const now = this.now; return this.nearMarks(u, p.radius, true).filter(function (w) { return w.muteBar <= now; }); }
    mute(u, p) {
      const list = this.muteFor(u, p), cut = [];
      for (const w of this.muteMarks(u, p)) { w.muteT = p.dur; w.muteBar = this.now + p.dur + p.ward; }
      for (const e of list) {
        const busy = e.act === 'windup' && e.actKind === 'skill', song = e.beat > 0;
        if (busy) this.dropWindup(e, 'half');
        if (song) this.cutBeat(e);
        if (busy || song) cut.push(e.id);
        for (let i = 0; i < e.cds.length; i++) e.cds[i] = Math.max(e.cds[i], p.dur);
        e.muteT = p.dur; e.muteBar = this.now + p.dur + p.ward;
      }
      this.offbeatEv(u, 'on', { ids: list.map(function (e) { return e.id; }), cut: cut, dur: p.dur });
    }
    offbeatEv(u, what, more) { if (this.opt.events) this.ev(Object.assign({ k: 'offbeat', what: what, id: u.id, team: u.team, x: u.x, y: u.y, r: u.skills.find(function (k) { return k.id === 'offbeat'; }).p.radius }, more)); }
    dropFence(f, why) { this.fences.splice(this.fences.indexOf(f), 1); this.ev({ k: 'fence', what: 'end', fence: f.id, why: why }); }
    // 멈칫 없이 밀기만 한다. 밀림은 멈칫과 함께만 걸리므로(멈칫 면역을 함께 쓴다) 가장 짧은 멈칫 하나를 붙인다
    push2(e, u, knock) { this.addEffects(e, { knock: knock, stun: 1 }, e.x - u.x, e.y - u.y, u); }
    coatable(u, p, at) {
      const now = this.now;
      return this.live.filter(function (v) { return v.team === u.team && !v.guide && v.coatBar <= now && len(v.x - at.x, v.y - at.y) - v.r <= p.radius; })
        .sort(function (a, b) { return b.lately - a.lately || a.hp / a.maxHp - b.hp / b.maxHp || a.id - b.id; });
    }
    // 고른 자리에서 가장 가까운 다친 아군
    sharee(u, p, at) {
      let best = null, bd = p.radius;
      for (const v of this.live) {
        if (v.team !== u.team || v === u || v.guide || v.hp >= v.maxHp || v.chill > 0) continue;
        const d = len(v.x - at.x, v.y - at.y) - v.r;
        if (d < bd) { bd = d; best = v; }
      }
      return best;
    }
    dropHeap(o, why) { const i = this.heaps.indexOf(o); if (i >= 0) { this.heaps.splice(i, 1); this.ev({ k: 'heap', what: 'end', id: o.id, why: why }); } }
    tickHeaps() {
      for (const o of this.heaps.slice()) {
        if (this.now >= o.until) { this.dropHeap(o, 'time'); continue; }
        if ((o.until - this.now) % o.p.every) continue;
        for (const v of this.bodies) {
          if (v.team !== o.team || v.hp >= v.maxHp || v.chill > 0 || v.heapT === this.now || Math.max(v.lastHurt, v.lastAct) > this.now - o.p.restSteps || len(v.x - o.x, v.y - o.y) - v.r > o.r) continue;
          v.heapT = this.now;   // 눈더미가 겹쳐도 한 번만
          const n = Math.min(v.maxHp - v.hp, this.healed(v, Math.floor(v.maxHp * (v.hero ? o.p.heroPermille : o.p.permille) / 1000))), by = this.units[o.src];
          v.hp += n; this.count(by.owner, by.type, 'heal', n / 10);
        }
      }
    }
    // ───────── 버티기, 등바람 ─────────
    endBrace(u, cut) { u.braceT = 0; this.ev({ k: 'brace', what: 'end', id: u.id, n: u.braceN, cut: cut }); }
    // 직사가 (x0,y0)에서 (x1,y1)까지 가는 길에, t 를 대신해 맞을 버티는 아군. 날아온 쪽을 보고 있어야 하고 가장 먼저 만나는 하나다
    coverFor(t, x0, y0, x1, y1) {
      if (t.braceT > 0) return null;   // 버티는 병사끼리는 서로 대신 맞지 않는다
      const dx = x1 - x0, dy = y1 - y0, dd = dx * dx + dy * dy || 1;
      let best = null, bk = Infinity;
      for (const o of this.bracers) {
        if (o.team !== t.team || !o.alive || o.fx * dx + o.fy * dy >= 0) continue;
        const k = Math.max(0, Math.min(1, ((o.x - x0) * dx + (o.y - y0) * dy) / dd));
        if (k < bk && len(x0 + dx * k - o.x, y0 + dy * k - o.y) <= o.r + o.braceP.cover) { bk = k; best = o; }
      }
      return best;
    }
    blocked(o, t, src, base, dtype, buff) {
      o.braceN++;
      this.credit(o.id, 'guard', this.harm(src, t, base, dtype, buff, false, 1, 1) / 10);
      this.ev({ k: 'brace', what: 'block', id: o.id, to: t.id, by: src.id });
    }
    windAt(u, p, at) {
      let dx = at.x - u.x, dy = at.y - u.y;
      const d = len(dx, dy);
      if (!(d > EPS)) { dx = u.fx; dy = u.fy; } else { dx /= d; dy /= d; }
      return this.live.filter(function (v) {
        if (v.team !== u.team || v === u || v.guide) return false;
        const x = v.x - u.x, y = v.y - u.y, a = x * dx + y * dy;
        return a >= -v.r && a <= p.range + u.r + v.r && Math.abs(y * dx - x * dy) <= p.width / 2 + v.r;
      });
    }
    tickBeat(u) {
      if (u.stun > 0 || u.forced) { this.cutBeat(u); return; }
      if (--u.beat === 0) this.endBeat(u, false);
    }
    // 북치기가 멈칫하거나 끌려가거나 쓰러지면 가락은 잠깐 뒤에 끊긴다
    cutBeat(u) {
      const left = Math.min(u.beat, u.beatP.fade);
      for (const v of this.units) if (v.drumBy === u.id && v.drumT > left) v.drumT = left;
      if (u.act === 'back') { u.act = ''; u.actT = 0; }
      this.beatEv(u, 'cut', { left: left, early: false });
      this.endBeat(u, true);
    }
    endBeat(u, cut) {
      const miss = u.beatHits === 0;
      u.beat = 0;
      if (miss) this.count(u.owner, u.type, 'miss', 1);
      this.beatEv(u, 'end', { n: u.beatN, hits: u.beatHits, miss: miss, cut: cut });
    }

    // 함박눈: every 스텝마다 나누어 고친다. 찬바람을 맞는 동안의 몫은 그냥 사라진다
    tickSnow(u) {
      const p = u.snowP;
      if (--u.snowT % p.every === 0 && u.chill <= 0) this.addHeal(u, Math.floor(u.maxHp * p.permille * p.every / p.dur * u.snowMul / 1000000), this.units[u.snowBy]);
    }

    light(u) {
      if (u.fuse >= 0) return;
      u.fuse = u.atk.windup;
      this.ev({ k: 'fuse', id: u.id, flash: !!u.flashP });
    }

    attackOrder(u) {
      const o = u.order, ram = u.atk.kind === 'ram';
      let t = this.units[o.target];
      if (u.guide) { this.finishOrder(u); return; }
      if (!t.alive) {
        if (ram && u.rp !== '') { this.sled(u, 'attack'); if (u.rp === '') this.finishOrder(u); return; }
        this.toAmove(u, u.x, u.y);
        return;
      }
      if (this.visible(u.team, t)) { o.lx = t.x; o.ly = t.y; o.lost = 0; } else {
        if (ram && u.rp !== '' && u.rp !== 'run') { this.sled(u, 'attack'); return; }
        if (++o.lost > this.R.fog.chaseSteps) { this.toAmove(u, o.lx, o.ly); return; }
        this.goTo(u, o.lx, o.ly, true);
        return;
      }
      if (ram) { this.sled(u, 'attack'); return; }
      if (HOOKS.prey.length && u.atk.kind !== 'heal') t = this.preyOf(u, u.atk, false) || t;   // 명령한 대상은 그대로 두고 이번 스텝만 붙잡은 적을 친다
      u.target = t.id;
      const which = u.atk.kind === 'heal' ? 'alt' : 'atk', atk = which === 'alt' ? u.alt : u.atk;
      const d = edge(u, t);
      this.joinFight(u);
      if (atk.minRange && d < atk.minRange) return;
      if (d - lift(this.R, u, t, atk) <= reachOf(atk) && !this.rockBetween(u, t, atk)) { this.start(u, t, which); return; }
      this.chase(u, t, atk, d);
    }

    toAmove(u, x, y) {
      if (u.queue.length) { this.finishOrder(u); return; }
      this.replaceOrder(u, { type: 'amove', x: x, y: y, group: null });
    }

    wallOrder(u) {
      if (u.guide) { this.finishOrder(u); return; }   // 길잡이는 싸우지 않는다. 진짜 병사를 찍었을 때와 같아야 미끼를 가려내지 못한다
      const w = this.wallOf(u.order.wall);
      if (u.atk.kind === 'ram' && u.order.wall >= DECOY_ID) {   // 미끼를 찍은 썰매도 진짜에게처럼 달려가 들이받는다
        if (u.rp !== '' || (w && edge(u, w) >= this.R.ram.minRun && u.tired <= 0 && u.ramT < 0 && u.noRun <= 0)) { this.sled(u, 'attack'); return; }
      }
      if (!w) { this.toAmove(u, u.x, u.y); return; }
      this.hitWall(u, w);
    }

    hitWall(u, w) {
      const own = u.atk.kind !== 'heal' && u.atk.kind !== 'ram', atk = own ? u.atk : u.alt;
      if (boxDist(w, u.x, u.y) - u.r > Math.max(reachOf(atk), 0.4)) { this.goTo(u, w.x, w.y, false); return; }
      if (atk.kind === 'explode') { this.light(u); return; }
      if (u.siege && !this.planted(u)) return;
      if (u.cd > 0 || len(u.vx, u.vy) > this.R.move.stopSpeed) return;
      this.windUp(u, atk, own ? 'atk' : 'alt', -1, w.id);
    }

    // ───────── 눈붙이(11.1절) ─────────
    heal(u, mode) {
      const A = u.atk;
      // 홀린(lureT) 치유 병종은 치유를 멈추고 붙잡은 적을 쫓아 alt 로 친다(도깨비불). lureT 가 없는 판에서는 아무 일도 없다
      const bait = u.lureT >= this.now && u.alt ? this.preyOf(u, u.alt, mode === 'hold') : null;
      if (bait) { u.target = bait.id; if (edge(u, bait) <= u.alt.range) this.start(u, bait, 'alt'); else { this.goTo(u, bait.x, bait.y, false); if (mode === 'idle') u.wander = true; } return true; }
      let t = u.target >= 0 ? this.units[u.target] : null;
      if (t && (t.team !== u.team || !this.needsHeal(t))) t = null;
      if (!t || (this.now + u.phase) % 10 === 0) {
        t = null;
        let br = 2, bd = 0;
        for (const o of this.bodies) {
          if (o.team !== u.team || o === u || !this.needsHeal(o)) continue;
          const d = edge(u, o);
          if (d > (mode === 'hold' ? A.range : A.acquire)) continue;
          const r = o.hp / o.maxHp;
          if (r < br - 1e-9 || (r <= br + 1e-9 && d < bd)) { br = r; bd = d; t = o; }
        }
      }
      if (t) {
        u.target = t.id;
        if (edge(u, t) <= A.range) { this.start(u, t, 'atk'); return true; }
        this.goTo(u, t.x, t.y, false);
        if (mode === 'idle') u.wander = true;
        return true;
      }
      u.target = -1;
      const e = this.pickTarget(u, u.alt, u.alt.prefer, u.alt.range, -9, 0);
      if (!e) return false;
      u.target = e.id;
      this.joinFight(u);
      this.start(u, e, 'alt');
      return true;
    }
    needsHeal(o) { return o.alive && !(o.under > 0) && o.hp < o.maxHp && o.chill <= 0 && o.healLock <= 0; }

    // 저절로 쓰기. 같은 칸의 병사는 같은 대상에게 한꺼번에 쓰지 않는다(겹침 규칙 9)
    // 사람이 지휘하는 부대(players[].hand)는 저절로 쓰는 스킬도 한 명 몫을 남긴다. 글쇠를 눌렀는데 병사들이 벌써 다 써 버려 못 쓰는 일이 없게. 셋이 안 되면 남기지 않는다
    saved(u, i) {
      if (!this.players[u.owner].hand || SKILLS[u.skills[i].id].walk) return false;
      let n = 0;
      for (const o of this.live) if (o.owner === u.owner && o.slot === u.slot) { n++; if (o !== u && o.cds[i] <= 0 && !o.job && !(o.act === 'windup' && o.actKind === 'skill')) return false; }
      return n >= 3;
    }
    autoCast(u, i) {
      const sk = u.skills[i];
      if (u.stun > 0 || u.forced || u.fuse >= 0 || u.act === 'windup' || u.order.type === 'move' || u.order.type === 'follow') return;
      const t = AUTO[sk.autoWhen](this, u, sk);
      if (t < 0) return;
      if (t !== u.id) {
        const key = this.autoKey(u, sk, t);
        if (this.autoAt[key] > this.now) return;
        this.autoAt[key] = this.now + sk.windup + 30;
      }
      const o = this.foeOf(t);
      u.job = { x: o.x, y: o.y, target: t === u.id ? -1 : t }; u.castI = i;
    }
    // 스파이가 저절로 다녀오기. 어택땅 중에만 나서고, 묻고 돌아온 뒤에는 하던 어택땅을 잇는다. 한 무리에 한 명, 함께 cap 개까지
    autoBall(u, i) {
      const sk = u.skills[i], p = sk.p, o = u.order, b = this;
      if (u.stun > 0 || u.forced || u.act !== '' || u.then || o.type !== 'amove' && o.type !== 'patrol') return;
      if (!u.stealth.on && u.stealth.cd > 0) return;
      const out = this.live.filter(function (v) { return v.owner === u.owner && v !== u && v.job && v.skills[v.castI].id === sk.id; }).map(function (v) { return v.job; });
      let mine = out.length; for (const q of this.balls) if (q.owner === u.owner && q.kind !== 'boulder') mine++;
      if (mine >= p.cap) return;
      const seen = this.bodies.filter(function (e) { return e.team !== u.team && b.visible(u.team, e) && len(e.x - u.x, e.y - u.y) <= p.autoRange + p.rIn; }).concat(this.marks(u.team).filter(function (e) { return len(e.x - u.x, e.y - u.y) <= p.autoRange + p.rIn; }));
      let best = null, bs = 0;
      for (const e of seen) {
        if (this.now - e.stillT < p.autoStill || len(e.x - u.x, e.y - u.y) > p.autoRange || !this.ballAllowed(-1, e.x, e.y, { cap: 1 }) || out.some(function (j) { return len(j.x - e.x, j.y - e.y) <= p.rOut; })) continue;
        let n = 0, worth = 0; for (const v of seen) if (len(v.x - e.x, v.y - e.y) - v.r <= p.rIn) { n++; worth += v.price; }
        if (n < p.autoCount && e.price < p.autoPrice) continue;
        worth += e.price >= p.autoPrice && e.body.line >= 1 ? 10000 + e.price * 10 : 0;   // 눈대포·투석기·북치기 같은 비싼 뒷줄 먼저
        if (worth <= bs) continue;
        const way = this.sneakWay(u, e, seen, p);
        if (way) { bs = worth; best = way; }
      }
      if (best) { u.job = { x: best.x, y: best.y, target: -1, auto: true, via: best.via, back: (best.via ? [best.via] : []).concat({ x: u.x, y: u.y }) }; u.castI = i; }
    }
    // 저절로 다녀온 스파이는 온 길을 되짚어 나와 하던 어택땅을 잇는다
    comeBack(u, job) {
      const o = u.order, back = job.back.map(function (p) { return { type: 'move', x: p.x, y: p.y, group: null }; });
      this.replaceOrder(u, back.shift()); u.queue.unshift.apply(u.queue, back.concat(o));
    }
    // 저절로 묻어도 되는 자리인가: 터질 원 안에 우리 병사가 둘 이상이거나, 값으로 쳐서 우리가 더 다치면 안 된다
    ballFair(u, x, y, p) {
      let n = 0, own = 0, foe = 0;
      for (const w of this.marks(u.team)) { const d = len(w.x - x, w.y - y) - w.r; if (d <= p.rOut) foe += w.price * (d <= p.rIn ? 2 : 1); }
      for (const v of this.bodies) {
        const d = len(v.x - x, v.y - y) - v.r;
        if (v === u || d > p.rOut) continue;
        const w = v.price * (d <= p.rIn ? 2 : 1);
        if (v.team !== u.team) { if (this.visible(u.team, v)) foe += w; } else { own += w * p.friendlyNum / p.friendlyDen; if (++n >= 2) return false; }
      }
      return foe > own;
    }
    // 숨어 다가갈 길: 대상 곁의 자리와 거기까지 곧은 길(또는 옆으로 한 번 도는 길)에서 아무 적에게도 들키지 않는 가장 짧은 것. 없으면 null
    sneakWay(u, t, seen, p) {
      const far = this.R.vision.hiddenSeeDist + u.r + 0.1, F = this.field, b = this;
      const open = function (x0, y0, x1, y1) {
        const dx = x1 - x0, dy = y1 - y0, q = dx * dx + dy * dy || 1;
        for (const e of seen) { const k = Math.max(0, Math.min(1, ((e.x - x0) * dx + (e.y - y0) * dy) / q)); if (len(x0 + dx * k - e.x, y0 + dy * k - e.y) < far) return false; }
        return b.lineClear(x0, y0, x1, y1, u.r);
      };
      let best = null, bl = Infinity;
      for (let i = 0; i < 16; i += 2) {
        const x = t.x + DIRS[i][0] * far, y = t.y + DIRS[i][1] * far, d = len(x - u.x, y - u.y) || 1;
        if (x < 1 || y < 1 || x > F.w - 1 || y > F.h - 1 || !this.ballAllowed(-1, x, y, { cap: 1 }) || !this.ballFair(u, x, y, p)) continue;
        if (d < bl && open(u.x, u.y, x, y)) { best = { x: x, y: y, via: null }; bl = d; continue; }
        for (const s of [-7, 7]) {
          const vx = (u.x + x) / 2 - (y - u.y) / d * s, vy = (u.y + y) / 2 + (x - u.x) / d * s, l = len(vx - u.x, vy - u.y) + len(x - vx, y - vy);
          if (l < bl && vx > 1 && vy > 1 && vx < F.w - 1 && vy < F.h - 1 && open(u.x, u.y, vx, vy) && open(vx, vy, x, y)) { best = { x: x, y: y, via: { x: vx, y: vy } }; bl = l; }
        }
      }
      return best;
    }
    autoKey(u, sk, t) { return u.owner + ':' + u.slot + ':' + sk.id + ':' + t; }
    autoPick(u, sk, range, score) {
      let best = -1, bs = 0;
      for (const e of this.bodies) {
        if (e.team === u.team || edge(u, e) > range || !this.visible(u.team, e) || this.autoAt[this.autoKey(u, sk, e.id)] > this.now) continue;
        const s = score(e);
        if (s > bs) { bs = s; best = e.id; }
      }
      for (const w of this.marks(u.team)) { if (edge(u, w) > range || this.autoAt[this.autoKey(u, sk, w.id)] > this.now) continue; const s = score(w); if (s > bs) { bs = s; best = w.id; } }
      return best;
    }
    autoSprinkle(u, i) {
      if (u.order.type === 'move' || u.order.type === 'follow') return;   // 물러나는 중에는 서지 않는다(13.3절)
      const sk = u.skills[i], p = sk.p, need = p.autoMissing * 10, hurt = [];
      // 다른 눈붙이가 지금 뿌리려는 자리의 아군은 뺀다
      const spots = this.bodies.filter(function (o) { return o.team === u.team && o !== u && o.job && o.skills[o.castI] && o.skills[o.castI].id === sk.id; }).map(function (o) { return o.job; });
      for (const o of this.bodies) if (o.team === u.team && !spots.some(function (s) { return len(o.x - s.x, o.y - s.y) - o.r <= p.radius; }) && o.maxHp - o.hp > need && o.chill <= 0 && o.sprinkleLock <= 0) hurt.push(o);
      if (hurt.length < p.autoCount) return;
      let best = null, bn = 0;
      for (const c of hurt) {
        if (len(c.x - u.x, c.y - u.y) > sk.range) continue;
        let n = 0;
        for (const o of hurt) if (len(o.x - c.x, o.y - c.y) - o.r <= p.radius) n++;
        if (n > bn) { bn = n; best = c; }
      }
      if (bn >= p.autoCount) { u.job = { x: best.x, y: best.y, target: -1 }; u.castI = i; }
    }

    // ───────── 스킬 진행(13절). 참을 돌려주면 이 스텝은 스킬에 쓴다 ─────────
    doJob(u) {
      const sk = u.skills[u.castI], job = u.job, rule = SKILLS[sk.id], self = this;
      const drop = function (why) { u.job = null; if (job.hand) self.ev({ k: 'no', player: u.owner, skill: sk.id, why: why }); return false; };   // 못 쓰고 버릴 때는 까닭을 알린다
      if (job.hand && this.now > job.till) return drop('late');
      if (sk.cast !== 'instant') {
        const t = job.target >= 0 ? this.foeOf(job.target) : null;
        if (t) {
          if (!t.alive || !this.spots(u.team, t)) return drop('lost');
          job.x = t.x; job.y = t.y;
        }
        if (sk.id === 'tickBall') this.tryStealth(u);
        if (job.via) { if (len(job.via.x - u.x, job.via.y - u.y) > 1) { this.goTo(u, job.via.x, job.via.y, false); return true; } job.via = null; }
        let reach = t ? edge(u, t) : len(job.x - u.x, job.y - u.y);
        if (sk.clamp && !t && reach > sk.range) {   // 뛰는 기술은 멀리 찍어도 걸어가지 않는다. 그쪽으로 닿는 데까지 바로 뛴다
          const k = (sk.range - 0.01) / reach; job.x = u.x + (job.x - u.x) * k; job.y = u.y + (job.y - u.y) * k; reach = sk.range - 0.01;
        }
        job.walk = false;
        const far = this.reachTo(u, sk, job.x, job.y);
        if (reach > far && job.first) { u.job = null; return false; }
        if (reach > far || (t && AIMED[sk.id] && this.smoked(u, t))) { job.walk = true; if (job.hand && reach < job.near - 0.3) { job.near = reach; job.till = this.now + this.R.skill.keep; } this.goTo(u, job.x, job.y, !t); return true; }   // 다가가고 있는 동안은 버리지 않는다. 지점 스킬은 지점을 지나쳐 미끄러지지 않게 멈추며 다가간다
        if (rule.canStart && !rule.canStart(this, u, job, sk.p)) { if (u.stealth) this.endSabotage(u); return drop('cant'); }
        if (len(u.vx, u.vy) > this.R.move.stopSpeed) return true;
        if (u.siege && !this.planted(u)) return true;
        const d = len(job.x - u.x, job.y - u.y);
        if (d > EPS) { u.fx = (job.x - u.x) / d; u.fy = (job.y - u.y) / d; }
      }
      u.act = 'windup'; u.actKind = 'skill'; u.actT = sk.windup; u.actDur = sk.windup; u.actTarget = job.target; u.actWall = -1; u.cds[u.castI] = sk.cooldown;
      this.ev({ k: 'skill', id: u.id, skill: sk.id, x: job.x, y: job.y, warn: !!rule.warn });
      if (SONG[sk.id]) { u.song = sk.id; this.beatEv(u, 'ready', { t: sk.windup }); } else if (sk.id === 'dreadDrum') this.gloomEv(u, 'ready', { t: sk.windup }); else if (sk.id === 'offbeat') this.offbeatEv(u, 'ready', { t: sk.windup }); else if (sk.id === 'blizzard') this.windEv(u, 'ready', { t: sk.windup });
      return true;
    }

    // ───────── 썰매(12절) ─────────
    tickSled(u) {
      const Q = this.R.ram;
      if (u.noAccel > 0) u.noAccel--;
      if (u.noRun > 0) u.noRun--;
      if (u.tired > 0 && --u.tired === 0) { u.ramT = -1; u.ramHits.clear(); }
      if (u.ramT < 0) return;
      u.ramT++;
      if (u.ramT === Q.window && !u.tiredNext && u.tired === 0) { if (u.stun > 0) u.tiredNext = true; else this.tire(u); }
      if (!u.plow) return;
      let near = false;
      if (u.ramT < Q.clearSteps) for (const e of this.bodies) if (e.team !== u.team && Math.abs(e.x - u.x) < 3 && edge(u, e) <= 1) { near = true; break; }
      if (!near) u.plow = false;
    }

    sled(u, mode) {
      const Q = this.R.ram;
      if (mode === 'hold') return this.sledPunch(u, u.alt.range, true);
      if ((u.rp === 'run' || u.rp === 'line') && u.ramT < 0 && this.jammed(u)) { u.rp = ''; u.target = -1; u.jam = 0; u.noRun = 60; }
      if (u.rp === 'run') {
        const t = u.ramAt >= 0 ? this.foeOf(u.ramAt) : this.units[u.target];
        if (!t || !t.alive || !this.spots(u.team, t)) { u.rp = ''; u.target = -1; } else {
          const dx = t.x - u.x, dy = t.y - u.y, d = len(dx, dy);
          if (d > Q.lockDist || d < EPS) { this.goTo(u, t.x, t.y, false); return true; }
          this.lockLine(u, dx / d, dy / d, t.x, t.y);
        }
      }
      if (u.rp === 'line') {
        const hit = u.ramT >= 0;
        const px = hit ? u.lcx + u.ldx * Q.exitDist : u.lex, py = hit ? u.lcy + u.ldy * Q.exitDist : u.ley;
        const m = u.r + 0.8;   // 맵 끝에 스스로 부딪치지 않게 조금 안쪽에서 멈춘다
        const tx = Math.min(this.field.w - m, Math.max(m, px)), ty = Math.min(this.field.h - m, Math.max(m, py));
        const past = (u.x - tx) * u.ldx + (u.y - ty) * u.ldy >= -0.3 || (hit && u.ramT > 150);
        if (!past) { this.goTo(u, tx, ty, tx !== px || ty !== py); return true; }
        if (hit) this.sledBack(u); else { u.rp = ''; u.target = -1; }
      }
      const spent = u.tired > 0 || u.ramT >= 0;
      if (u.rp === 'return') {
        if (u.hT <= this.now) { const h = this.rally(u); u.hx = h ? h.x : u.rsx; u.hy = h ? h.y : u.rsy; u.hT = this.now + 30; }
        if (u.way && len(u.way.x - u.x, u.way.y - u.y) <= 2) u.way = null;
        // 다 쉬었어도 찍어 준 적이 달릴 거리보다 가까우면 더 물러난다. 적 속에 서서 박치기만 하지 않게
        const foe = !spent && mode === 'attack' ? this.foeOf(u.order.type === 'wall' ? u.order.wall : u.order.target) : null;
        const back = spent || !!foe && foe.alive && edge(u, foe) < Q.minRun;
        if (back && u.way) { this.goTo(u, u.way.x, u.way.y, false); return true; }
        if (back && len(u.hx - u.x, u.hy - u.y) > Q.homeRadius) { this.goTo(u, u.hx, u.hy, true); return true; }
        u.rp = 'rest';
      }
      if (u.rp === 'rest') {
        if (spent) { this.sledPunch(u, u.alt.acquire, false); return true; }
        u.rp = ''; u.target = -1;
        if (mode === 'idle') { u.homeX = u.x; u.homeY = u.y; }
      }
      if (!spent && u.noRun <= 0) {   // 새 돌격 고르기
        let t = null;
        if (mode === 'attack') { t = this.foeOf(u.order.type === 'wall' ? u.order.wall : u.order.target); if (!t.alive) return false; if (edge(u, t) < Q.minRun) t = null; }
        else t = this.pickTarget(u, u.atk, u.atk.prefer, u.atk.acquire, Q.minRun, 0);
        if (t) {
          u.rp = 'run'; u.target = t.look ? -1 : t.id; u.ramAt = t.look ? t.id : -1; u.rsx = u.x; u.rsy = u.y; u.runs++;
          this.joinFight(u);
          this.goTo(u, t.x, t.y, false);
          return true;
        }
      }
      return this.sledPunch(u, u.alt.acquire, false);
    }

    // 충돌할 속도를 못 낸 채 적의 몸에 막혀 비비고 있나(느려짐이 걸렸을 때). 그러면 돌격을 접고 잠시 박치기로 싸운다
    jammed(u) {
      if (u.vx * u.vx + u.vy * u.vy >= 4) { u.jam = 0; return false; }
      for (const e of this.bodies) if (e.team !== u.team && Math.abs(e.x - u.x) < 2 && edge(u, e) <= 0.2) return ++u.jam > 15;
      return false;
    }

    lockLine(u, dx, dy, x, y) {
      u.rp = 'line'; u.ldx = dx; u.ldy = dy;
      u.lex = x + dx * this.R.ram.exitDist; u.ley = y + dy * this.R.ram.exitDist;
    }

    // 복귀 길(12.4절): 적 무리를 피해 한 점을 거친다
    sledBack(u) {
      const Q = this.R.ram;
      u.rp = 'return'; u.way = null; u.target = -1; u.hT = this.now + 30;
      const h = this.rally(u);
      u.hx = h ? h.x : u.rsx; u.hy = h ? h.y : u.rsy;
      const foes = [];
      for (const e of this.bodies) if (e.team !== u.team && len(e.x - u.x, e.y - u.y) <= 12 && this.visible(u.team, e)) foes.push(e);
      if (!foes.length) return;
      const c = this.centroid(foes);
      let rho = 0;
      for (const e of foes) rho = Math.max(rho, len(e.x - c.x, e.y - c.y));
      const margin = rho + Q.returnMargin;
      const dx = u.hx - u.x, dy = u.hy - u.y, L = len(dx, dy);
      if (L < EPS) return;
      const ex = dx / L, ey = dy / L;
      const along = Math.max(0, Math.min(L, (c.x - u.x) * ex + (c.y - u.y) * ey));
      if (len(u.x + ex * along - c.x, u.y + ey * along - c.y) >= margin) return;
      let best = null, bl = Infinity;
      for (const s of [-1, 1]) {
        const x = c.x - ey * margin * s, y = c.y + ex * margin * s;
        const inside = x > u.r && y > u.r && x < this.field.w - u.r && y < this.field.h - u.r;
        const cost = len(x - u.x, y - u.y) + len(u.hx - x, u.hy - y) + (inside ? 0 : 1000);
        if (cost < bl - 1e-9) { bl = cost; best = this.clampSpot(x, y, 1); }
      }
      u.way = best;
    }

    // 보조 공격(박치기)
    sledPunch(u, max, hold) {
      const alt = u.alt;
      let t = null;
      if (u.order.type === 'attack') { t = this.units[u.order.target]; if (!t.alive || (max < 9 && edge(u, t) > max)) t = null; }
      if (!t) t = this.pickTarget(u, alt, alt.prefer, max, -9, 0);
      if (!t) return false;
      u.target = t.id;
      this.joinFight(u);
      if (edge(u, t) <= alt.range) { this.start(u, t, 'alt'); return true; }
      if (hold) return false;
      this.goTo(u, t.x, t.y, false);
      return true;
    }

    // 돌격 충돌 찾기(12.2절). 겹침을 풀기 전에 찾아야 속도가 남아 있다. 상대가 받는 결과는 겹침 뒤에 넣는다
    findRams() {
      const out = [], Q = this.R.ram;
      for (const u of this.bodies) {
        if (!u.ramHits || u.tired > 0 || u.stun > 0 || u.forced || u.ramT >= Q.window) continue;
        if (u.vx * u.vx + u.vy * u.vy < Q.minSpeed10 * Q.minSpeed10 / 100 - 1e-6) continue;
        const wx = u.vx, wy = u.vy;
        let blocked = false;
        for (const e of this.bodies) {
          if (e.team === u.team || e.under > 0) continue;
          const dx = e.x - u.x, dy = e.y - u.y, rr = u.r + e.r + 0.02;
          if (dx * dx + dy * dy > rr * rr) continue;
          const last = u.ramHits.get(e.id);
          if (last !== undefined && this.now - last < 45) continue;
          const d = len(dx, dy) || 1, nx = dx / d, ny = dy / d;
          const v10 = Math.floor((u.vx * nx + u.vy * ny) * 10 + 1e-6);
          if (v10 < Q.minSpeed10) continue;
          const P = u.body.weight * v10, stop = e.w >= u.body.weight;
          u.ramHits.set(e.id, this.now);
          const side = wx * ny - wy * nx >= 0 ? 1 : -1, w = len(wx, wy) || 1;   // 달리는 쪽의 왼편과 오른편 가운데 그 적이 있는 편
          out.push({ u: u, e: e, P: P, nx: nx, ny: ny, sx: -wy / w * side, sy: wx / w * side, stop: stop });
          this.markRam(u, e, wx, wy);
          if (stop) { blocked = true; this.ramStop(u, P, nx, ny); break; }
          const k = u.body.weight / (u.body.weight + e.w * Q.dragPer / 1000);
          u.vx *= k; u.vy *= k; u.noAccel = Q.noAccelSteps;
        }
        if (blocked) continue;
        const hit = this.obstacleHit(u);
        if (!hit) continue;
        const v10 = Math.floor(-(u.vx * hit.nx + u.vy * hit.ny) * 10 + 1e-6);
        if (v10 < Q.minSpeed10) continue;
        const P = u.body.weight * v10;
        this.markRam(u, null, wx, wy);
        if (hit.wall) this.damageWall(hit.wall, Math.floor(P / Q.blockDmgDiv) * 10);
        this.ramStop(u, P, -hit.nx, -hit.ny);
      }
      return out;
    }

    markRam(u, e, wx, wy) {
      if (u.ramT < 0) { u.ramT = 0; u.plow = true; }
      u.lcx = e ? e.x : u.x; u.lcy = e ? e.y : u.y;
      if (u.rp !== 'run') return;
      const d = len(wx, wy) || 1;
      this.lockLine(u, wx / d, wy / d, u.x, u.y);
    }

    ramStop(u, P, nx, ny) {
      const Q = this.R.ram;
      u.vx = u.vy = 0; u.plow = false; u.tiredNext = true;
      if (u.rp === 'line' || u.rp === 'run') this.sledBack(u);   // 먼저 돌격을 접어야 튕겨 난다(기세에 막히지 않게)
      this.setStun(u, Math.min(Q.selfStunMax, Math.floor(P / Q.selfStunDiv)), true);
      this.push(u, -nx, -ny, P / Q.bounceDiv);
      u.pd += Math.floor(P / Q.selfDmgDiv) * 10;
      this.ev({ k: 'ramStop', id: u.id, P: P });
    }

    obstacleHit(u) {
      const F = this.field, r = u.r + 0.02;
      if (u.x < r) return { nx: 1, ny: 0 };
      if (u.x > F.w - r) return { nx: -1, ny: 0 };
      if (u.y < r) return { nx: 0, ny: 1 };
      if (u.y > F.h - r) return { nx: 0, ny: -1 };
      for (const o of this.rocks) { const n = boxNormal(o, u.x, u.y); if (n.d < r) return n; }
      for (const o of this.walls) { const n = boxNormal(o, u.x, u.y); if (n.d < r) { n.wall = o; return n; } }
      return null;
    }

    applyRams(list) {
      const Q = this.R.ram;
      for (const h of list) {
        const u = h.u, e = h.e, P = h.P;
        const base = Math.floor(P / (h.stop ? Q.blockDmgDiv : Q.dmgDiv));
        const dull = e.stun > 0 || e.immune > 0, steady_ = steady(e);   // 돌격 가락: 피해는 그대로 받고 밀림·멈칫만 없다
        const dmg = this.harm(u, e, base, u.atk.dtype, this.dmgBuff(u), false, 1, dull ? 2 : 1);
        this.addDamage(e, dmg, u, 'ram');
        if (e.runes.length) this.rune(e, 'struck', u, true);
        this.ev({ k: 'ram', id: u.id, to: e.id, P: P, stop: h.stop, dmg: dmg });
        if (dull || steady_) continue;
        const knock = Math.min(Q.knockMax, (h.stop ? 1 : Q.passKnockMul) * P / e.w / Q.knockDiv);
        const stun = Math.min(Q.stunMax, Math.floor(P / ((h.stop ? Q.blockStunDiv : Q.passStunDiv) * e.w)));
        this.setStun(e, stun, false);
        const moved = this.push(e, h.nx + h.sx * Q.partPer / 1000, h.ny + h.sy * Q.partPer / 1000, knock);
        if (moved && knock >= Q.bumpMinKnock) e.forced.bump = { base: base / 2, stun: Math.floor(stun / 2), src: u, pass: Q.passOnPer };
      }
    }

    // ───────── 이동(3절) ─────────
    move(u) {
      if (u.forced) { this.slide(u); return; }
      if (u.stun > 0) { u.vx = u.vy = 0; return; }
      for (const h of HOOKS.walk) if (h(this, u)) return;   // 걷기 대신 다른 움직임을 했다(삭숭이의 뛰기)
      const M = this.R.move, Q = this.R.ram;
      if (this.rocks.length) this.unjam(u);
      const gone = (u.x - u.mvx) * u.wdx + (u.y - u.mvy) * u.wdy;   // 지난 스텝에 가려던 쪽으로 나아간 거리
      let wx = 0, wy = 0, walk = 0;
      if (u.go) {
        let max = this.ownSpeed(u) * Math.max(M.slowFloorPermille / 1000, (1 - u.slow / 100) * (u.pitSlow > 0 ? u.pitSlow / 1000 : 1));
        if (u.sprayT > 0) max *= 1 - u.atk.selfSlow / 100;
        if (u.tired > 0) max = Math.min(max, Q.tiredSpeed);
        if (u.shotSlow > 0) max = Math.min(max, u.atk.afterShotSpeed);
        if (u.cap > 0) max = Math.min(max, u.cap);
        let gx = u.gx, gy = u.gy, last = true;
        if (!u.steer && (this.rocks.length || this.walls.length)) { const w = this.route(u); if (w) { gx = w.x; gy = w.y; last = w.last; } else if (!u.go) max = 0; }
        if (this.pits.length && !u.steer && u.rp !== 'run' && u.rp !== 'line') { const w = this.aroundPit(u, gx, gy); if (w) { gx = w.x; gy = w.y; last = false; } }
        if (!u.steer && !u.plow && u.rp === '') { const w = this.skirt(u, gx, gy); if (w) { gx = w.x; gy = w.y; last = false; } }
        let dx = gx - u.x, dy = gy - u.y;
        const d = len(dx, dy);
        const brake = u.gstop && last && d <= (u.vx * u.vx + u.vy * u.vy) / (2 * u.body.accel * M.brakeMult);
        if (d > EPS && max > 0 && !brake) {
          dx /= d; dy /= d; walk = max; u.wdx = dx; u.wdy = dy;
          if (u.bnT >= this.now - 1 && !u.plow) {   // 앞이 막혔으면 막은 몸을 따라 비켜 간다
            const into = dx * u.bnx + dy * u.bny;
            if (into > 0) {
              let sx = dx - into * u.bnx, sy = dy - into * u.bny;
              const s = len(sx, sy);
              if (s < 0.2) { const k = u.palT === u.bnT || (u.phase & 1) ? 1 : -1; sx = -u.bny * k; sy = u.bnx * k; } else { sx /= s; sy /= s; }
              if (!(u.turnT >= this.now)) { const h = this.obstacleHit(u); if (h && sx * h.nx + sy * h.ny < -0.05) { u.turn = -sx * u.bny + sy * u.bnx > 0 ? -1 : 1; u.turnT = this.now + 45; } }
              if (u.turnT >= this.now) { sx = -u.bny * u.turn; sy = u.bnx * u.turn; }
              dx = sx; dy = sy;
            }
          }
          wx = dx * max; wy = dy * max;
        }
      }
      this.squeeze(u, walk, gone);
      if (this.hilly && (wx || wy)) { const k = this.slope(u, wx, wy); wx *= k; wy *= k; }
      if (this.field.paces.length && (wx || wy)) { const k = this.paceAt(u.x, u.y); wx *= k; wy *= k; }
      let accel = u.noAccel > 0 ? 0 : u.body.accel * (u.spurT > 0 ? u.spurMult : 1);
      if (wx * wx + wy * wy < u.vx * u.vx + u.vy * u.vy - 1e-9) accel *= M.brakeMult;
      const step = accel / SPS;
      const ax = wx - u.vx, ay = wy - u.vy, a = len(ax, ay);
      if (a <= step) { u.vx = wx; u.vy = wy; } else { u.vx += ax / a * step; u.vy += ay / a * step; }
      if (u.plow) {
        const s = len(u.vx, u.vy);
        if (s < Q.floorSpeed) { const kx = s > EPS ? u.vx / s : u.ldx, ky = s > EPS ? u.vy / s : u.ldy; u.vx = kx * Q.floorSpeed; u.vy = ky * Q.floorSpeed; }
      }
      const s2 = u.vx * u.vx + u.vy * u.vy;
      if (s2 < 1e-12) return;
      u.x += u.vx / SPS; u.y += u.vy / SPS;
      if (u.act === '' && s2 > 0.09) { const s = Math.sqrt(s2); u.fx = u.vx / s; u.fy = u.vy / s; }
      if (u.stealth && u.stealth.on) this.footprint(u, Math.sqrt(s2) / SPS);
    }

    // 스파이는 다 묻고 은신이 풀리기를 기다리는 동안(afterSpeed)과 풀린 직후(windedSpeed) 느리다(5.6절)
    ownSpeed(u) {
      let v = this.bareSpeed(u);
      if (u.drumT > 0 || u.tailT > 0) v = v * Math.max(u.drumT > 0 ? u.drumP.speedPermille || 1000 : 0, u.tailT > 0 ? u.tailP.speedPermille : 0) / 1000;   // 빨라지는 것끼리는 센 하나만
      if (u.dash) v = v * this.R.move.dash.permille / 1000;
      if (u.skate > this.now) v = v * this.R.items.kinds.skates.speedPermille / 1000;
      if (u.dread > 0) v = v * u.dreadP.speedPermille / 1000;
      for (const r of u.runes) if (RUNES[r.id].speed) v = RUNES[r.id].speed(this, u, r.p, v);
      for (const h of HOOKS.speed) v = h(this, u, v);
      return v;
    }
    bareSpeed(u) {
      if (u.urged) return u.body.speed * this.R.guide.steal.urgeSpeed / 1000;
      if (!u.stealth) return u.body.speed;
      const T = u.def.stealth;
      if (u.winded > 0) return T.windedSpeed;
      return u.stealth.on && u.stealth.off >= 0 ? T.afterSpeed : u.body.speed;
    }

    footprint(u, d) {
      const st = u.def.stealth;
      u.stealth.walk += d;
      if (u.stealth.walk < st.footEvery) return;
      u.stealth.walk -= st.footEvery;
      this.prints.push({ x: u.x, y: u.y, team: u.team, born: this.now, until: this.now + st.footSteps });
    }

    // 강제 이동(3.2절)
    slide(u) {
      const f = u.forced, x0 = u.x, y0 = u.y, F = this.field;
      u.vx = u.vy = 0;
      u.x += f.dx; u.y += f.dy;
      f.left--;
      if (f.kind === 'leap') { if (f.left <= 0) this.landLeap(u, f.p); return; }   // 벽과 눈사람 위를 넘는다
      let stop = u.x < u.r || u.y < u.r || u.x > F.w - u.r || u.y > F.h - u.r;
      if (!stop) for (const o of this.rocks) if (boxDist(o, u.x, u.y) < u.r) stop = true;
      if (!stop && !f.over) for (const o of this.walls) if (boxDist(o, u.x, u.y) < u.r) stop = true;
      if (stop) { u.x = x0; u.y = y0; }
      this.slid.push({ u: u, f: f, stop: stop });
    }
    // 미끄러지다 닿았는지는 모두 움직인 다음에 한꺼번에 본다. 움직이는 대로 보면 나중에 움직이는 편이 늘 먼저 때린다
    endSlides() {
      const L = this.slid, pushes = [];
      this.slid = [];
      for (const o of L) if ((o.stop || o.f.left <= 0) && o.u.forced === o.f) o.f.done = true;   // 부딪힘을 보기 전에 먼저 적는다. 앞 차례의 부딪힘이 멈칫을 걸어도 병사 번호에 따라 달라지지 않게
      for (const o of L) {
        const u = o.u, f = o.f;
        let stop = o.stop;
        if (!stop && f.bump) stop = this.bumpFriend(u, f, pushes);
        if (!stop && f.kind === 'slide') stop = this.slideHit(u, f);
        if ((stop || f.left <= 0) && u.forced === f) { f.done = true; u.forced = null; if (f.over) u.air = u.under > 0; }   // done: 엔진이 제 힘으로 끝낸 미끄러짐(다 갔거나 막혔다). 멈칫이나 밀림에 끊긴 것과 가릴 때 본다
      }
      // 도미노: 부딪힌 아군이 남은 밀림을 이어받는다. 여럿이 한 병사를 밀면 가장 센 것만(병사 번호에 따라 달라지지 않게 한꺼번에)
      const top = new Map();
      for (const p of pushes) { const q = top.get(p.o); if (!q || p.dist > q.dist) top.set(p.o, p); }
      for (const [o, p] of top) { if (!o.alive || o.forced || !this.push(o, p.dx, p.dy, p.dist)) continue; o.forced.bump = { base: 0, stun: 0, src: p.src, pass: p.pass }; this.ev({ k: 'domino', id: o.id, x: o.x, y: o.y }); }
    }

    landLeap(u, p) {
      u.forced = null; u.air = false;
      this.expose(u); u.struck = this.now;
      this.blasts.push({ kind: 'leap', x: u.x, y: u.y, rIn: p.rIn, rOut: p.rOut, base: p.damage, dtype: p.dtype, buff: this.dmgBuff(u), team: u.team, owner: u.owner, src: u.id, type: u.type,
        hit: { stun: p.stun }, edge: { knock: p.edgeKnock, stun: p.edgeStun }, lock: LOCK.leap, fn: 0, fd: 1, wallMult: 1, low: false });
    }
    slams() {
      const out = [];
      for (const u of this.bodies) {
        if (u.under > 0 && u.forced && u.forced.name === 'borePop') { const f = u.forced, r = f.p.radius + u.r; out.push({ id: u.id, team: u.team, x: u.x, y: u.y, rIn: r, rOut: r, t: f.left, dur: f.total, bore: true }); continue; }   // 두더지가 솟을 자리. 그 자리가 보이는 편에게만 그린다
        const sk = u.hero ? u.skills.find(function (k) { return k.id === 'hopSlam' || k.id === 'descend'; }) : null;
        if (!sk) continue;
        const p = sk.p, f = u.forced, dur = sk.windup + p.flight;
        if (f && f.kind === 'leap') out.push({ id: u.id, team: u.team, x: u.x + f.dx * f.left, y: u.y + f.dy * f.left, rIn: p.rIn, rOut: p.rOut, t: f.left, dur: dur });
        else if (u.act === 'windup' && u.cast === sk && u.job) { const to = this.clampSpot(u.job.x, u.job.y, u.r); out.push({ id: u.id, team: u.team, x: to.x, y: to.y, rIn: p.rIn, rOut: p.rOut, t: u.actT + p.flight, dur: dur }); }
      }
      return out;
    }
    // 지금 한 적을 겨누고 있는 스킬. 겨눠진 편에게는 안개 속의 겨눈 쪽도 보인다(조준선)
    aims() {
      const out = [];
      for (const u of this.live) if (u.act === 'windup' && u.actKind === 'skill' && u.cast.cast === 'target' && u.actTarget >= 0) out.push({ id: u.id, team: u.team, skill: u.cast.id, target: u.actTarget, x: u.x, y: u.y, range: u.cast.range, t: u.actT, dur: u.actDur });
      return out;
    }
    heroes() {
      const b = this;
      return this.units.filter(function (u) { return u.hero && !u.inReserve; }).map(function (u) { return { id: u.id, owner: u.owner, team: u.team, alive: u.alive, wait: !u.alive && u.canReturn ? Math.max(0, u.respawn - b.now) : 0, total: b.R.hero.respawnSteps, canReturn: !u.alive && u.canReturn }; });
    }

    // 밀려나다 뒤 눈사람과 부딪힘(12.5절)
    bumpFriend(u, f, pushes) {
      for (const o of this.bodies) {
        if (o === u || o.team !== u.team || o.under > 0 || edge(u, o) > 0) continue;
        if ((o.x - u.x) * f.dx + (o.y - u.y) * f.dy <= 0) continue;
        const b = f.bump, s = b.src;
        if (b.base > 0) this.addDamage(o, this.harm(s, o, b.base, 'impact', this.dmgBuff(s), false, 1, 1), s, 'bump');
        if (b.pass > 0 && o.immune <= 0 && !steady(o) && !o.air) {
          const dist = len(f.dx, f.dy) * f.left * b.pass / 1000 * Math.min(1, u.w / o.w);
          if (dist >= this.R.ram.passOnMin) pushes.push({ o: o, dx: f.dx, dy: f.dy, dist: dist, src: s, pass: b.pass });
        }
        if (b.stun > 0 && o.stun <= 0 && o.immune <= 0) this.setStun(o, b.stun, false);
        return true;
      }
      return false;
    }

    // 가장 가까운 보이는 적(몸 가장자리에서 r 칸 안). ok 로 고른다
    closest(u, r, ok) {
      let best = null, bd = r;
      for (const e of this.bodies) {
        if (e.team === u.team || e.guide || (ok && !ok(e))) continue;
        const d = edge(u, e);
        if (d <= bd && (d < bd || !best) && this.visible(u.team, e)) { bd = d; best = e; }
      }
      for (const w of this.marks(u.team)) { const d = edge(u, w); if ((!ok || ok(w)) && d <= bd && (d < bd || !best)) { bd = d; best = w; } }
      return best;
    }
    // u 에서 (dx, dy) 쪽 부채꼴 안의 적. side 는 벌어진 각의 코사인
    fan(u, dx, dy, range, side) {
      const d = len(dx, dy) || 1;
      return this.live.filter(function (e) { const x = e.x - u.x, y = e.y - u.y; return e.team !== u.team && !e.air && edge(u, e) <= range && (x * dx + y * dy) / d >= len(x, y) * side; });
    }
    // 앞 부채꼴의 적에게 한꺼번에(눈 끼얹기, 코앞 뻥, 급정거). keep 이면 보는 쪽 그대로, 아니면 가장 가까운 적을 보고
    splashFan(u, p, kind, keep) {
      const t = keep ? null : this.closest(u, p.range), ids = [];
      if (t) this.face(u, t.x, t.y);
      this.reveal(this.fanMarks(u, u.fx, u.fy, p.range, p.side), u);
      for (const e of this.fan(u, u.fx, u.fy, p.range, p.side)) {
        if (p.damage) this.addDamage(e, this.harm(u, e, p.damage, p.dtype, this.dmgBuff(u), false, 1, 1), u, 'skill', p.damage);
        this.addEffects(e, { knock: p.knock, stun: p.stun, slow: p.slow, slowDur: p.slowDur, pile: p.pile }, e.x - u.x, e.y - u.y, u);
        ids.push(e.id);
      }
      this.expose(u);
      this.ev({ k: 'fan', kind: kind, id: u.id, team: u.team, x: u.x, y: u.y, dx: u.fx, dy: u.fy, r: p.range + u.r, side: p.side, ids: ids });
    }
    // 제 몸을 (dx, dy) 쪽으로 p.dist 칸 옮긴다. free 면 적에게 닿아도 아무 일이 없다(물러나는 뛰기)
    dash(u, dx, dy, p, name, free) {
      const d = len(dx, dy) || 1, steps = Math.ceil(p.dist / p.speed * SPS);
      u.forced = { kind: 'slide', name: name, dx: dx / d * p.dist / steps, dy: dy / d * p.dist / steps, left: steps, total: steps, p: p, bump: 0, free: free, hits: [] };
      u.vx = u.vy = 0;
      this.ev({ k: 'dash', kind: name, id: u.id, x: u.x, y: u.y, dx: dx / d, dy: dy / d, dist: p.dist, t: steps });
    }
    // 평타와 같은 눈덩이 한 발(스킬이 덤으로 던질 때)
    throwBall(u, t, atk) {
      this.shots.push({ id: this.nextShot++, kind: 'ball', homing: true, x: u.x, y: u.y, dx: u.fx, dy: u.fy, speed: atk.projSpeed, left: 99, width: 0, target: t.id,
        owner: u.owner, team: u.team, src: u.id, type: u.type, base: atk.damage, dtype: atk.dtype, buff: this.dmgBuff(u), low: u.hill < 0, hit: atk.onHit, splash: null, wallMult: 1, lean: this.walls.length ? this.leanWalls(u) : null });
      this.expose(u);
      this.ev({ k: 'shot', id: u.id, to: t.id });
    }
    // 장갑을 훔칠 수 있는 적: 스킬이 있고 요즘 안 당한 적
    mittens(u, p) { const b = this; return this.live.filter(function (e) { return e.team !== u.team && !e.guide && e.cds.length > 0 && !(e.mittenT > 0) && edge(u, e) <= p.radius && b.visible(u.team, e); }); }
    // 밀치며 나아가는 돌진(방패 밀기, 데굴데굴): 닿은 적마다 한 번씩. 무거운 몸에 닿으면 멈춘다
    plowHit(u, f) {
      const p = f.p;
      let stop = false;
      for (const e of this.bodies) {
        if (e.team === u.team || e.under > 0 || f.hits.indexOf(e.id) >= 0 || edge(u, e) > 0.1) continue;
        const x = e.x - u.x, y = e.y - u.y, on = x * f.dx + y * f.dy;
        if (on <= 0) continue;
        f.hits.push(e.id);
        const side = f.dx * y - f.dy * x >= 0 ? 1 : -1, tumble = f.name === 'tumble';
        this.addDamage(e, this.harm(u, e, p.damage, p.dtype, this.dmgBuff(u), false, 1, 1), u, 'skill', p.damage);
        this.addEffects(e, { knock: p.knock, stun: p.stun }, tumble ? -f.dy * side : f.dx, tumble ? f.dx * side : f.dy, u);
        this.expose(u); u.struck = this.now;
        if (e.w > p.maxWeight) stop = true;
      }
      return stop;
    }

    // 삽 타고 미끄러지기: 처음 닿는 적 앞에서 멈춘다
    slideHit(u, f) {
      if (f.free) return false;
      if (f.hits) return this.plowHit(u, f);
      for (const e of this.bodies) {
        if (e.team === u.team || e.under > 0 || edge(u, e) > 0.1) continue;
        if ((e.x - u.x) * f.dx + (e.y - u.y) * f.dy <= 0) continue;
        const p = f.p;
        this.from = 'slide';   // 화면용: 기술로 맞힌 것
        this.strike(u, e, p.damage, p.dtype, { slow: p.slow, slowDur: p.slowDur, stun: p.stun }, false, 1, 1);
        this.from = '';
        this.expose(u);
        u.struck = this.now;
        return true;
      }
      return false;
    }

    // ───────── 길찾기(3.3절) ─────────
    obstaclesChanged() { this.obsVersion++; this.grids = null; }

    lineClear(x0, y0, x1, y1, pad) {
      for (const o of this.rocks) if (segBox(o, x0, y0, x1, y1, pad) >= 0) return false;
      for (const o of this.walls) if (segBox(o, x0, y0, x1, y1, pad) >= 0) return false;
      return true;
    }
    clearance(u) {
      let c = u.r;
      for (const o of this.rocks) c = Math.min(c, boxDist(o, u.x, u.y) * 0.7);
      for (const o of this.walls) c = Math.min(c, boxDist(o, u.x, u.y) * 0.7);
      return Math.max(0, c);
    }

    // 아군에게 막혀 제 빠르기를 못 내고 있으면 몸을 작게 보고, 풀리면 돌려놓는다. walk 는 내려는 속도(안 걸으면 0), gone 은 지난 스텝에 나아간 거리
    squeeze(u, walk, gone) {
      const M = this.R.move, cast = !!u.job && u.job.hand && u.job.walk === true, on = walk > 0 && u.act === '' && (u.target < 0 || cast) && !u.plow && u.rp === '';   // 손으로 쓴 스킬을 쓰러 가는 병사는 노리던 적이 있어도 비집고 간다
      u.mvx = u.x; u.mvy = u.y;
      if (!on) { u.cramp = 0; u.free = len(u.vx, u.vy); if (u.sq > 0) u.sq = Math.max(0, u.sq - M.squeezeOut); if (u.sq === 0) u.sqN = 0; return; }
      const held = u.palT >= this.now - 1 && gone * SPS < u.free * M.slackPermille / 1000;
      u.free = Math.min(walk, u.free + u.body.accel / SPS);
      u.cramp = held ? u.cramp + 1 : 0;
      const inside = u.inT >= this.now - 1;
      if (u.sq > 0) { u.sqN++; u.neck = this.byWall(u); }
      if (u.sqN > M.squeezeMax) { u.sq = Math.max(0, u.sq - M.squeezeOut); u.cramp = 0; if (u.sq === 0) u.sqN = 0; return; }
      if (u.cramp >= M.squeezeAfter && !this.nearSeat(u)) u.sq = Math.min(1, u.sq + M.squeezeIn);
      else if (u.sq > 0 && !inside) { u.sq = Math.max(0, u.sq - M.squeezeOut); if (u.sq === 0) u.sqN = 0; }
    }
    // 양쪽이 바위나 눈벽으로 막힌 좁은 목 안인가. 한쪽이 트인 벽 끝은 목이 아니다
    byWall(u) {
      const near = [], wide = this.R.move.neckGap;
      for (const list of [this.rocks, this.walls]) for (const o of list) {
        const n = boxNormal(o, u.x, u.y);
        if (n.d > wide) continue;
        for (const m of near) if (m.d + n.d < wide && m.nx * n.nx + m.ny * n.ny < -0.3) return true;
        near.push(n);
      }
      return false;
    }
    // 좁은 목에서 같은 쪽으로 가는 둘은 몸을 줄이지 않는다. 좁은 길목이 부대를 늦추는 값은 남긴다
    inFile(a, b) { return (a.neck && a.sq > 0 || b.neck && b.sq > 0) && a.go && b.go && a.wdx * b.wdx + a.wdy * b.wdy > 0.5; }
    // 제 목적지에 거의 다 왔나. 여럿이 한 점에 포개지지 않게 여기서는 몸을 줄이지 않는다
    nearSeat(u) {
      const o = u.order, M = this.R.move;
      return o.x !== undefined && !u.queue.length && len(o.x - u.x, o.y - u.y) <= M.stuckDist + M.crowdDist * Math.sqrt(o.group ? o.group.list.length : 1) * 0.5;
    }

    // 바위와 서 있는 아군 사이에 끼어 1.5초 동안 못 나아갔으면 잠깐 아군 몸을 비집고 지나간다. 적의 몸은 못 지나간다
    unjam(u) {
      const M = this.R.move;
      if (!u.go || u.act !== '' || len(u.x - u.jamX, u.y - u.jamY) > 0.5) { u.jamX = u.x; u.jamY = u.y; u.jamT = this.now; return; }
      if (this.now - u.jamT < M.jamSteps) return;
      u.jamT = this.now;
      if (this.rocks.some(function (o) { return boxDist(o, u.x, u.y) < u.r + 0.4; })) u.slipT = this.now + M.slipSteps;
    }

    route(u) {
      if (this.lineClear(u.x, u.y, u.gx, u.gy, this.clearance(u))) { u.path = null; u.pathFail = false; return null; }
      const stale = u.pathV !== this.obsVersion || len(u.pathX - u.gx, u.pathY - u.gy) > 1.5 || this.now - u.pathT > 90;
      if (u.pathFail && !stale) return this.breakThrough(u);
      if (!u.path || stale) {
        u.path = this.groupPath(u) || this.findPath(u.x, u.y, u.gx, u.gy, u.r); u.pathV = this.obsVersion; u.pathT = this.now; u.pathI = 0; u.pathX = u.gx; u.pathY = u.gy;
        u.pathFail = !u.path; u.boxed = u.pathFail && this.pocket;
        if (!u.path) return this.breakThrough(u);
      }
      while (u.pathI < u.path.length - 1 && (len(u.path[u.pathI].x - u.x, u.path[u.pathI].y - u.y) < 0.4 || this.lineClear(u.x, u.y, u.path[u.pathI + 1].x, u.path[u.pathI + 1].y, u.r * 0.9))) u.pathI++;
      const p = u.path[u.pathI];
      return { x: p.x, y: p.y, last: u.pathI === u.path.length - 1 };
    }

    // 적 몸 돌아가기: 이동·따라가기·지정 공격·기술을 쓰러 가는 걸음이 적의 몸에 걸리면, 둘레의 작은 격자에서 몸 사이로 빠질 길을 찾는다.
    // 적의 몸은 여전히 못 지나간다. 틈이 없으면 적은 쪽으로 돌아간다. 돌아갈 일이 없으면 null
    skirt(u, gx, gy) {
      const K = this.R.move.skirt, o = u.order.type;
      if (!(o === 'move' || o === 'follow' || o === 'attack' || u.job)) { u.sk = null; return null; }
      const goal = u.job ? u.job.target : o === 'attack' ? u.order.target : -1, gd = len(gx - u.x, gy - u.y);
      if (gd < K.near) { u.sk = null; return null; }
      let s = u.sk;
      if (!s || this.now >= s.t || len(s.gx - gx, s.gy - gy) > 1.5) {
        s = u.sk = { t: this.now + K.every, gx: gx, gy: gy, way: null };
        const far = Math.min(gd, K.look), dx = (gx - u.x) / gd, dy = (gy - u.y) / gd, R = K.half * K.cell, foes = [], pals = [];
        let hit = false;
        for (const e of this.bodies) {
          if (e === u || e.id === goal || e.air) continue;
          const x = e.x - u.x, y = e.y - u.y;
          if (Math.abs(x) > R + 1 || Math.abs(y) > R + 1) continue;
          if (e.team === u.team) { if (e.act !== '' || e.order.type === 'hold') pals.push(e); continue; }
          if (!this.visible(u.team, e)) continue;
          foes.push(e);
          const on = x * dx + y * dy, off = Math.abs(x * dy - y * dx);
          if (on > -0.2 && on < far && off < e.r + u.r + 0.1) hit = true;
        }
        if (hit) s.way = this.skirtWay(u, u.x + dx * Math.min(gd, R - 1), u.y + dy * Math.min(gd, R - 1), foes, pals);
      }
      const w = s.way;
      if (!w) return null;
      while (w.i < w.pts.length - 1 && len(w.pts[w.i].x - u.x, w.pts[w.i].y - u.y) < 0.6) w.i++;
      return w.pts[w.i];
    }
    skirtWay(u, tx, ty, foes, pals) {
      const K = this.R.move.skirt, n = K.half * 2 + 1, N = n * n, c = K.cell, F = this.field, x0 = u.x - K.half * c, y0 = u.y - K.half * c;
      if (!this.skirtBuf) this.skirtBuf = { w: new Int32Array(N), cost: new Int32Array(N), from: new Int32Array(N), done: new Uint8Array(N) };
      const B = this.skirtBuf, W = B.w; W.fill(0); B.cost.fill(0x7fffffff); B.from.fill(-1); B.done.fill(0);
      const G = this.rocks.length || this.walls.length ? this.grid(u.r > 0.5) : null;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = x0 + i * c, y = y0 + j * c;
        if (x < u.r || y < u.r || x > F.w - u.r || y > F.h - u.r) W[j * n + i] = -1;
        else if (G && G.g[Math.min(G.h - 1, Math.floor(y / G.c)) * G.w + Math.min(G.w - 1, Math.floor(x / G.c))]) W[j * n + i] = -1;
      }
      const stamp = function (list, pay, slack) {
        for (const e of list) {
          const r = e.r + u.r - slack, i0 = Math.max(0, Math.ceil((e.x - r - x0) / c)), i1 = Math.min(n - 1, Math.floor((e.x + r - x0) / c)), j0 = Math.max(0, Math.ceil((e.y - r - y0) / c)), j1 = Math.min(n - 1, Math.floor((e.y + r - y0) / c));
          for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const k = j * n + i, x = x0 + i * c - e.x, y = y0 + j * c - e.y;
            if (W[k] >= 0 && x * x + y * y < r * r) W[k] = Math.max(W[k], pay);
          }
        }
      };
      stamp(pals, K.pal, 0.15); stamp(foes, K.foe, 0.05);
      const s = K.half * n + K.half, ei = Math.max(0, Math.min(n - 1, Math.round((tx - x0) / c))), ej = Math.max(0, Math.min(n - 1, Math.round((ty - y0) / c)));
      W[s] = 0;
      const guess = function (k) { const x = Math.abs(k % n - ei), y = Math.abs(((k / n) | 0) - ej); return x > y ? 10 * x + 4 * y : 10 * y + 4 * x; };
      const heap = [];   // 값과 칸 번호를 한 수로 묶는다: 같은 값이면 번호가 작은 칸부터라 어느 기계에서나 같다
      const put = function (v) { let i = heap.length; heap.push(v); while (i > 0) { const p = (i - 1) >> 1; if (heap[p] <= v) break; heap[i] = heap[p]; i = p; } heap[i] = v; };
      const pop = function () {
        const top = heap[0], v = heap.pop(), m = heap.length;
        if (!m) return top;
        let i = 0;
        for (;;) { let q = 2 * i + 1; if (q >= m) break; if (q + 1 < m && heap[q + 1] < heap[q]) q++; if (heap[q] >= v) break; heap[i] = heap[q]; i = q; }
        heap[i] = v; return top;
      };
      B.cost[s] = 0; put(guess(s) * N + s);
      let best = s, bg = guess(s);
      while (heap.length) {
        const k = pop() % N;
        if (B.done[k]) continue;
        B.done[k] = 1;
        const x = k % n, y = (k / n) | 0, q = guess(k);
        if (q < bg) { bg = q; best = k; }
        if (q === 0) break;
        for (let b = Math.max(0, y - 1); b <= Math.min(n - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(n - 1, x + 1); a++) {
          const j = b * n + a;
          if (B.done[j] || W[j] < 0) continue;
          const v = B.cost[k] + (a !== x && b !== y ? 14 : 10) + W[j];
          if (v < B.cost[j]) { B.cost[j] = v; B.from[j] = k; put((v + guess(j)) * N + j); }
        }
      }
      if (best === s) return null;
      const line = [];
      for (let k = best; k !== -1; k = B.from[k]) line.push(k);
      line.reverse();
      // 곧게 갈 수 있는 데까지 줄인다. 몸이 놓인 칸(값이 있는 칸)은 건너뛰지 않는다
      const clear = function (p, q) {
        const px = p % n, py = (p / n) | 0, dx = q % n - px, dy = ((q / n) | 0) - py, m = Math.max(Math.abs(dx), Math.abs(dy)) * 2;
        for (let i = 1; i <= m; i++) if (W[Math.round(py + dy * i / m) * n + Math.round(px + dx * i / m)] !== 0) return false;
        return true;
      };
      const pts = [];
      let at = 0;
      while (at < line.length - 1) {
        let q = at + 1;
        while (q + 1 < line.length && clear(line[at], line[q + 1])) q++;
        pts.push({ x: x0 + (line[q] % n) * c, y: y0 + ((line[q] / n) | 0) * c }); at = q;
      }
      return { pts: pts, i: 0 };
    }

    // 길이 완전히 막혔으면 가장 가까운 눈벽을 때린다(7.2절)
    breakThrough(u) {
      let best = null, bd = Infinity;
      for (const w of this.walls) { const d = boxDist(w, u.x, u.y); if (d < bd) { bd = d; best = w; } }
      if (!best || u.atk.kind === 'none' || ((u.order.type === 'move' || u.order.type === 'follow') && !u.boxed) || u.order.type === 'drive' || bd - u.r > 0.4) return null;
      u.go = false;
      if (u.act === '') this.hitWall(u, best);
      return null;
    }

    grid(big) {
      if (!this.grids) this.grids = [null, null];
      const k = big ? 1 : 0;
      if (this.grids[k]) return this.grids[k];
      const c = this.R.move.gridCell, w = Math.ceil(this.field.w / c), h = Math.ceil(this.field.h / c), pad = big ? 0.65 : 0.5;
      const g = new Uint8Array(w * h), all = this.rocks.concat(this.walls);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        for (const o of all) if (boxDist(o, (x + 0.5) * c, (y + 0.5) * c) < pad) { g[y * w + x] = 1; break; }
      }
      this.grids[k] = { g: g, w: w, h: h, c: c };
      return this.grids[k];
    }

    nearestFree(G, x, y) {
      const cx = Math.min(G.w - 1, Math.max(0, Math.floor(x / G.c))), cy = Math.min(G.h - 1, Math.max(0, Math.floor(y / G.c)));
      if (!G.g[cy * G.w + cx]) return cy * G.w + cx;
      for (let r = 1; r < 24; r++) {
        let best = -1, bd = Infinity;
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
          const a = cx + i, b = cy + j;
          if (a < 0 || b < 0 || a >= G.w || b >= G.h || G.g[b * G.w + a]) continue;
          const d = len((a + 0.5) * G.c - x, (b + 0.5) * G.c - y);
          if (d < bd) { bd = d; best = b * G.w + a; }
        }
        if (best >= 0) return best;
      }
      return -1;
    }

    // 한 명령으로 함께 간 무리는 길을 하나만 정해 나눠 쓴다(3.3절). 저마다 찾으면 벽 앞에서 위아래로 쪼개진다.
    // 명령을 받을 때 이미 멀리 떨어져 있던 유닛, 다른 데로 새어 길이 안 보이는 유닛, 적을 쫓는 유닛은 null(제 길을 찾는다)
    groupPath(u) {
      const o = u.order, g = o.group;
      if (!g || !g.lead || o.alone || len(u.gx - o.x, u.gy - o.y) > 0.01) return null;
      if (g.wayV !== this.obsVersion) {
        // 길은 무리 한가운데의 유닛이 선 자리에서 시작한다. 눈벽이 생기거나 없어지면 그때의 한가운데에서 다시 찾는다
        const on = g.list.filter(function (q) { return q.alive && q.order.group === g && !q.order.alone; }), m = this.centroid(on);
        let lead = u, big = 0;
        for (const q of on) { if (len(q.x - m.x, q.y - m.y) < len(lead.x - m.x, lead.y - m.y)) lead = q; big = Math.max(big, q.r); }
        g.way = this.findPath(lead.x, lead.y, g.x, g.y, big); g.wayV = this.obsVersion;
      }
      if (!g.way) return null;
      // 마지막 점은 무리의 목적지라 저마다의 자리로 바꾼다. 이미 지난 점으로는 되돌아가지 않는다(o.at: 지난 점의 수)
      const last = g.way.length - 2;
      if (o.atV !== g.wayV) { o.atV = g.wayV; o.at = 0; } else if (u.path && o.base !== null) o.at = Math.max(o.at, o.base + u.pathI);
      o.base = null;   // 아래에서 null 로 끝나면 제 길을 가는 동안이라 지난 점을 세지 않는다
      if (o.at > last) return null;
      let k = last;
      while (k >= o.at && !this.lineClear(u.x, u.y, g.way[k].x, g.way[k].y, Math.min(u.r * 0.9, this.clearance(u)))) k--;
      let out;
      if (k >= o.at) { o.base = k; out = g.way.slice(k, -1); } else {
        // 다음 점이 안 보이면 거기까지만 제 길을 찾는다. 첫 점도 마찬가지다(통째로 제 길을 찾으면 벽의 반대쪽으로 돌 수 있다)
        const to = this.findPath(u.x, u.y, g.way[o.at].x, g.way[o.at].y, u.r);
        if (!to) return null;
        o.base = o.at - to.length + 1; out = to.concat(g.way.slice(o.at + 1, -1));
      }
      const end = g.way[last];
      if (!this.lineClear(end.x, end.y, u.gx, u.gy, u.r * 0.9)) { const more = this.findPath(end.x, end.y, u.gx, u.gy, u.r); if (!more) o.base = null; return more ? out.concat(more) : null; }
      out.push({ x: u.gx, y: u.gy });
      return out;
    }

    findPath(x0, y0, x1, y1, r) {
      const G = this.grid(r > 0.5), W = G.w, H = G.h;
      const s = this.nearestFree(G, x0, y0), e = this.nearestFree(G, x1, y1);
      this.pocket = false;
      if (s < 0 || e < 0) return null;
      const N = W * H, cost = new Int32Array(N).fill(0x7fffffff), from = new Int32Array(N).fill(-1), done = new Uint8Array(N);
      const ex = e % W, ey = (e - ex) / W;
      const guess = function (i) { const x = Math.abs(i % W - ex), y = Math.abs(((i / W) | 0) - ey); return x > y ? 10 * x + 4 * y : 10 * y + 4 * x; };
      const heap = [], key = [];
      const less = function (a, b) { return key[a] < key[b] || (key[a] === key[b] && heap[a] < heap[b]); };
      const swap = function (a, b) { let t = heap[a]; heap[a] = heap[b]; heap[b] = t; t = key[a]; key[a] = key[b]; key[b] = t; };
      const put = function (i, k) { let n = heap.length; heap.push(i); key.push(k); while (n > 0) { const p = (n - 1) >> 1; if (!less(n, p)) break; swap(n, p); n = p; } };
      const pop = function () {
        const top = heap[0], li = heap.pop(), lk = key.pop();
        if (!heap.length) return top;
        heap[0] = li; key[0] = lk;
        let n = 0;
        for (;;) {
          let c = 2 * n + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && less(c + 1, c)) c++;
          if (!less(c, n)) break;
          swap(c, n); n = c;
        }
        return top;
      };
      cost[s] = 0; put(s, guess(s));
      while (heap.length) {
        const i = pop();
        if (done[i]) continue;
        done[i] = 1;
        if (i === e) break;
        const x = i % W, y = (i / W) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const a = x + dx, b = y + dy;
          if (a < 0 || b < 0 || a >= W || b >= H) continue;
          const j = b * W + a;
          if (G.g[j] || done[j]) continue;
          if (dx && dy && (G.g[y * W + a] || G.g[b * W + x])) continue;
          const c = cost[i] + (dx && dy ? 14 : 10);
          if (c < cost[j]) { cost[j] = c; from[j] = i; put(j, c + guess(j)); }
        }
      }
      // 갈 수 있는 칸을 다 보고도 못 닿았다. 본 칸이 적으면 출발한 쪽이 눈벽에 갇힌 것이다
      if (!done[e]) { let n = 0; for (let i = 0; i < N; i++) n += done[i]; this.pocket = n < N / 8; return null; }
      const pts = [];
      for (let i = e; i !== -1; i = from[i]) pts.push({ x: (i % W + 0.5) * G.c, y: (((i / W) | 0) + 0.5) * G.c });
      pts.reverse();
      const out = [], pad = r * 0.9;
      let at = 0;
      while (at < pts.length - 1) {
        let n = pts.length - 1;
        while (n > at + 1 && !this.lineClear(pts[at].x, pts[at].y, pts[n].x, pts[n].y, pad)) n--;
        out.push(pts[n]); at = n;
      }
      if (!out.length) out.push(pts[0]);
      return out;
    }

    // ───────── 겹침(4절) ─────────
    // 짝마다 그 자리에서 고치면 앞 번호 편의 결과가 먼저 반영돼 대칭이 깨진다.
    // 그래서 한 번 훑는 동안 모아 두었다가 한꺼번에 옮긴다
    solveOverlap() {
      const L = this.bodies, n = L.length;
      for (let pass = 0; pass < this.R.overlap.passes; pass++) {
        let any = false;
        for (let i = 0; i < n; i++) {
          const a = L[i];
          if (aloft(a)) continue;
          for (let j = i + 1; j < n; j++) {
            const b = L[j];
            if (aloft(b)) continue;
            const dx = b.x - a.x;
            let rr = a.r + b.r;
            if (dx >= rr || dx <= -rr) continue;
            const dy = b.y - a.y;
            if (dy >= rr || dy <= -rr) continue;
            const d2 = dx * dx + dy * dy;
            if (a.team === b.team && (a.sq > 0 || b.sq > 0) && d2 < rr * rr - EPS && !this.inFile(a, b)) { if (a.sq > 0) a.inT = this.now; if (b.sq > 0) b.inT = this.now; rr *= 1 - this.R.move.squeezeDepth * Math.max(a.sq, b.sq); }
            if (d2 < rr * rr - EPS && !(a.team === b.team && (a.slipT >= this.now || b.slipT >= this.now))) { this.separate(a, b, dx, dy, Math.sqrt(d2), rr); any = true; }
          }
        }
        if (!any) return;
        for (const u of L) {
          u.x += u.ox; u.y += u.oy;
          const vx = u.vx + u.ovx, vy = u.vy + u.ovy;
          // 여러 몸에 한꺼번에 막히면 멈출 뿐, 뒤로 튀지 않는다
          if (vx * u.vx + vy * u.vy < 0) { u.vx = 0; u.vy = 0; } else { u.vx = vx; u.vy = vy; }
          u.ox = u.oy = u.ovx = u.ovy = 0;
        }
      }
    }

    separate(a, b, dx, dy, d, rr) {
      let nx = 1, ny = 0;
      if (d > EPS) { nx = dx / d; ny = dy / d; }
      const depth = rr - d;
      const va = a.vx * nx + a.vy * ny, vb = -(b.vx * nx + b.vy * ny);
      let sa;   // a 가 물러나는 몫
      if (a.team === b.team) {
        const fa = a.order.type === 'hold' || a.act !== '' || a.fuse >= 0 || (a.siege !== null && a.siege.st !== ''), fb = b.order.type === 'hold' || b.act !== '' || b.fuse >= 0 || (b.siege !== null && b.siege.st !== '');
        sa = fa === fb ? b.w / (a.w + b.w) : (fa ? 0 : 1);
        a.palT = b.palT = this.now;
      } else if (a.plow && b.w < a.w) sa = 0;
      else if (b.plow && a.w < b.w) sa = 1;
      else if ((a.order.type === 'hold') !== (b.order.type === 'hold') && (a.order.type === 'hold' ? a.w >= b.w : b.w >= a.w)) sa = a.order.type === 'hold' ? 0 : 1;   // 지키는 줄은 더 무겁지 않은 적에게 안 밀린다
      else if ((a.stun > 0) !== (b.stun > 0) && (a.stun > 0 ? vb : va) > 0) sa = a.stun > 0 ? 1 : 0;
      else {
        const pa = va > 0 ? va : 0, pb = vb > 0 ? vb : 0;
        sa = pa + pb > 1e-9 ? pa / (pa + pb) : b.w / (a.w + b.w);
      }
      const sb = 1 - sa;
      a.ox -= nx * depth * sa; a.oy -= ny * depth * sa;
      b.ox += nx * depth * sb; b.oy += ny * depth * sb;
      // 서로 파고드는 속도만 잃는다(나란히 걷는 아군끼리 서로를 세우지 않게)
      const close = va + vb;
      if (close <= EPS) return;   // 같은 빠르기로 나란히 갈 때의 끝자리 오차를 막힘으로 보지 않는다
      a.ovx -= nx * close * sa; a.ovy -= ny * close * sa;
      b.ovx += nx * close * sb; b.ovy += ny * close * sb;
      if (sa > 0.4) { a.bnx = nx; a.bny = ny; a.bnT = this.now; }
      if (sb > 0.4) { b.bnx = -nx; b.bny = -ny; b.bnT = this.now; }
    }

    keepInside(u) {
      if (aloft(u)) return;
      const F = this.field, r = u.r;
      if (u.x < r) { u.x = r; if (u.vx < 0) u.vx = 0; } else if (u.x > F.w - r) { u.x = F.w - r; if (u.vx > 0) u.vx = 0; }
      if (u.y < r) { u.y = r; if (u.vy < 0) u.vy = 0; } else if (u.y > F.h - r) { u.y = F.h - r; if (u.vy > 0) u.vy = 0; }
      if (this.rocks.length) for (const o of this.rocks) this.pushOut(u, o);
      if (this.walls.length) for (const o of this.walls) this.pushOut(u, o);
    }
    pushOut(u, o) {
      const n = boxNormal(o, u.x, u.y);
      if (n.d >= u.r) return;
      u.x += n.nx * (u.r - n.d); u.y += n.ny * (u.r - n.d);
      const v = u.vx * n.nx + u.vy * n.ny;
      if (v < 0) { u.vx -= n.nx * v; u.vy -= n.ny * v; }
    }

    // ───────── 공격 진행(8절) ─────────
    runAttacks() {
      for (const u of this.live) {
        if (u.fuse === 0) { this.burst(u); continue; }
        if (u.act !== 'windup' || u.actT > 0 || u.stun > 0) continue;
        if (u.actKind === 'skill') this.fireSkill(u); else this.fireAttack(u, u.actKind === 'alt' ? u.alt : u.atk);
      }
      this.moveShots();
      if (this.lines.length) this.reelLines();
      if (this.ropes.length) this.pullRopes();
      if (this.rollers.length) this.moveRollers();
      this.dropShells();
      this.tickBalls();
      if (this.blasts.length) { const B = this.blasts; this.blasts = []; for (const b of B) this.blast(b); }
      if (this.broken.length) { for (const w of this.broken) if (w.look) { this.ev({ k: 'decoy', what: 'hit', decoy: w.id, x: w.x, y: w.y, by: w.by }); this.dropDecoy(w, 'hit'); } else this.dropWall(w); this.broken = []; }
      if (this.mutes.length) { const M = this.mutes; this.mutes = []; for (const o of M) this.mute(o.u, o.p); }
    }

    toBack(u, n) {
      u.act = n > 0 ? 'back' : ''; u.actT = n; u.actDur = n; u.actWall = -1;
    }

    fireSkill(u) {
      const sk = u.skills[u.castI], job = u.job;
      u.job = null;
      this.toBack(u, sk.p.backswing || 0);
      if (job && job.hand) { this.ev({ k: 'hand', id: u.id, skill: sk.id }); u.aimed = { i: u.castI, t: this.now, ids: [], n: 0 }; }
      const r = job && job.target >= DECOY_ID ? this.castAtDecoy(u, job, sk) : SKILLS[sk.id].fire(this, u, job, sk.p, sk);
      if (u.runes.length && r !== 'refund') this.rune(u, 'cast', sk);
      if (r === 'half') u.cds[u.castI] = Math.floor(sk.cooldown / 2);
      if (r === 'refund') u.cds[u.castI] = 0; else this.countCast(u, sk.id);
      if (u.beat > 0 && u.act === '') this.toBack(u, u.beat);
    }

    fireAttack(u, atk) {
      if (u.runes.length && atk.kind !== 'heal') u.hot = this.rune(u, 'hot');
      if (u.hot) {
        this.ev({ k: 'hot', id: u.id });
        const t = u.target >= 0 ? this.units[u.target] : null, up = this.players[u.owner].buff.strong, d = function (b) { return damage10(R0, atk.damage || 0, atk.dtype, t.body.size, t.body.armor, b, false, 1, 1); }, R0 = this.R;
        this.noteRune(u, 'firstSnow', t && atk.damage ? d(up + u.hot) - d(up) : 0, 0, -1);
      }
      for (const r of u.runeSet) if (!RUNES[r.id] && r.id !== 'brightEye' && r.id !== 'thickFur') this.noteRune(u, r.id, 0, 0, -1);
      for (const h of HOOKS.launch) u.hot += h(this, u, atk);   // 이번 한 대에만 얹는 덤(치명타)
      this.launch(u, atk);
      u.hot = 0;
    }
    launch(u, atk) {
      if (u.actWall >= 0) {
        const w = this.wallOf(u.actWall);
        if (w && w.look) { this.launchAtDecoy(u, atk, w); return; }
        this.expose(u); this.toBack(u, atk.backswing);
        if (w) this.damageWall(w, atk.damage * 10 * (atk.wallMult || 1), u.id);
        return;
      }
      const t = this.units[u.actTarget];
      if (!t.alive || t.hp - t.inst <= 0) { this.dropWindup(u, 'refund'); return; }   // 같은 스텝에 앞사람이 이미 쓰러뜨렸다
      const d = edge(u, t), A = this.R.attack;
      if (atk.kind === 'heal') { this.fireHeal(u, t, atk, d); return; }
      if (atk.kind === 'sweep' || atk.kind === 'burst') { this.fireAround(u, atk); return; }
      if (atk.kind === 'melee') {
        this.expose(u); this.toBack(u, atk.backswing);
        if (d > atk.range + A.meleeSlack) { this.ev({ k: 'whiff', id: u.id }); return; }
        this.strike(u, t, atk.damage, atk.dtype, atk.onHit, false, 1, 1);
        u.struck = this.now;
        return;
      }
      if (d - lift(this.R, u, t, atk) > atk.range + A.rangeSlack || (atk.minRange && d < atk.minRange - 0.5)) {
        this.toBack(u, atk.backswing); u.cd = Math.floor(atk.cooldown / 2);
        this.ev({ k: 'whiff', id: u.id });
        return;
      }
      this.expose(u); this.toBack(u, atk.backswing);
      u.struck = this.now;
      if (atk.kind === 'spray') { this.spray(u, t, atk); return; }
      if (atk.kind === 'lob') { this.lob(u, t, atk); return; }
      if (atk.kind === 'hook') { this.face(u, t.x, t.y); this.throwLine(u, atk, atk.onHit, atk.pull); return; }
      if (atk.moving) { u.shotSlow = atk.afterShotSteps; if (d > EPS) this.face(u, t.x, t.y); }
      if (!atk.projSpeed) { this.instantShot(u, t, atk.damage, atk.dtype, atk.onHit, atk.wallMult || 1); return; }
      this.shots.push({ id: this.nextShot++, kind: 'ball', homing: true, x: u.x, y: u.y, dx: u.fx, dy: u.fy, speed: atk.projSpeed, left: 99, width: 0, target: t.id,
        owner: u.owner, team: u.team, src: u.id, type: u.type, base: atk.damage, dtype: atk.dtype, buff: this.dmgBuff(u), low: u.hill < 0, hit: atk.onHit, splash: atk.splash || null,
        wallMult: atk.wallMult || 1, lean: this.walls.length ? this.leanWalls(u) : null });
      this.ev({ k: 'shot', id: u.id, to: t.id });
    }

    // 휩쓸기(앞쪽 반원)와 둘레 한 방: 몸 가장자리에서 radius 칸 안의 적 전부(8.7절)
    fireAround(u, atk) {
      this.expose(u); this.toBack(u, atk.backswing);
      let n = 0;
      for (const w of this.nearMarks(u, atk.radius)) if (atk.kind !== 'sweep' || (w.x - u.x) * u.fx + (w.y - u.y) * u.fy >= 0) { this.damageWall(w, 1, u.id); n++; }
      for (const e of this.live) {
        if (e.team === u.team || edge(u, e) > atk.radius) continue;
        if (atk.kind === 'sweep' && (e.x - u.x) * u.fx + (e.y - u.y) * u.fy < 0) continue;
        this.strike(u, e, atk.damage, atk.dtype, atk.onHit, false, 1, 1);
        n++;
      }
      if (n) u.struck = this.now; else this.ev({ k: 'whiff', id: u.id });
      this.ev({ k: atk.kind, id: u.id, r: atk.radius + u.r });
    }

    // 낚싯줄(8.7절). pull 이 Infinity 면 던진 유닛 바로 앞까지 끌어온다
    throwLine(u, a, onHit, pull) {
      const s = { id: this.nextShot++, kind: 'hook', homing: false, x: u.x, y: u.y, dx: u.fx, dy: u.fy, speed: a.projSpeed, left: a.range + u.r, width: a.width, target: -1, owner: u.owner, team: u.team, src: u.id, type: u.type,
        base: a.damage, dtype: a.dtype, buff: this.dmgBuff(u), low: u.hill < 0, hit: onHit, wallMult: 1, lean: this.leanWalls(u), pull: { dist: pull, steps: a.pullSteps, max: a.pullMaxWeight } };
      this.shots.push(s);
      this.lines.push({ id: s.id, src: u.id, team: u.team, x: s.x, y: s.y, back: false, to: -1, t: 0, dur: a.pullSteps });
      this.ev({ k: 'shot', id: u.id, to: -1, line: true });
    }
    reelLines() {
      const keep = [];
      for (const l of this.lines) {
        if (!l.back) {
          const s = this.shots.find(function (o) { return o.id === l.id; });
          if (s) { l.x = s.x; l.y = s.y; keep.push(l); continue; }
          l.back = true; l.t = l.dur; l.fx = l.x; l.fy = l.y;
        }
        const u = this.units[l.src], v = l.to >= 0 ? this.units[l.to] : null;
        if (--l.t <= 0 || !u.alive) continue;
        if (v && v.alive) { l.x = v.x; l.y = v.y; } else { const k = l.t / l.dur; l.x = u.x + (l.fx - u.x) * k; l.y = u.y + (l.fy - u.y) * k; }
        keep.push(l);
      }
      this.lines = keep;
    }

    // 구르는 눈덩이(13.4절): 커지며 굴러가 닿은 적마다 한 번씩 때린다. 바위와 눈벽에서 멈춘다
    moveRollers() {
      const keep = [];
      for (const o of this.rollers) {
        const step = o.speed / SPS, nx = o.x + o.dx * step, ny = o.y + o.dy * step, F = this.field;
        o.gone += step; o.r = o.from + (o.to - o.from) * Math.min(1, o.gone / o.dist);
        let stop = nx < 0 || ny < 0 || nx > F.w || ny > F.h || o.gone >= o.dist - EPS;
        for (const b of this.rocks) if (boxDist(b, nx, ny) < o.r) stop = true;
        for (const w of this.walls.slice()) if (boxDist(w, nx, ny) < o.r) { stop = true; this.damageWall(w, o.base * 10); break; }
        o.x = nx; o.y = ny;
        for (const e of this.live) {
          if (e.team === o.team || e.air || o.hits.indexOf(e.id) >= 0 || len(e.x - nx, e.y - ny) > e.r + o.r) continue;
          o.hits.push(e.id);
          this.addDamage(e, this.harm(this.units[o.src], e, o.base, o.dtype, o.buff, o.low && e.hill >= 0, 1, 1), this.units[o.src], 'roll', o.base);
          this.addEffects(e, o.hit, o.dx, o.dy);
        }
        for (const w of this.decoys) if (w.team !== o.team && len(w.x - nx, w.y - ny) <= w.r + o.r) this.damageWall(w, 1, o.src);   // 미끼는 드러나고 공은 진짜를 칠 때처럼 그대로 굴러간다
        if (stop) this.ev({ k: 'rollEnd', id: o.id, x: nx, y: ny, r: o.r }); else keep.push(o);
      }
      this.rollers = keep;
    }

    // ───────── 눈구덩이(14.4절) ─────────
    pitAllowed(u, p0) {
      const gap = p0.gap;
      return !this.pits.some(function (p) { return (p.open || p.team === u.team) && len(p.x - u.x, p.y - u.y) <= gap; });
    }
    autoPit(u, i) { if (u.stun <= 0 && !u.forced && len(u.vx, u.vy) > this.R.move.stopSpeed && this.pitAllowed(u, u.skills[i].p)) this.useNow(u, i); }
    dig(u, p, at) {
      const mine = this.pits.filter(function (o) { return o.owner === u.owner && o.slot === u.slot; });
      if (mine.length >= (p.cap || this.R.skill.trapCap)) this.closePit(mine[0]);
      this.pits.push({ id: this.nextPit++, x: at ? at.x : u.x, y: at ? at.y : u.y, r: p.radius, kind: p.once || 'pit', armAt: this.now + (p.arm || 0), owner: u.owner, slot: u.slot, team: u.team, src: u.id, open: false, born: this.now, until: this.now + p.hiddenLife, work: 0, fill: 0, p: p });
      this.count(u.owner, u.type, 'dug', 1);
    }
    closePit(o) { const i = this.pits.indexOf(o); if (i >= 0) { this.pits.splice(i, 1); for (const u of this.live) if (u.pitIn === o.id) { u.pitIn = -1; u.pitSlow = 0; } this.ev({ k: 'pit', id: o.id, x: o.x, y: o.y, on: false }); } }
    // 그 편에게 보이는 구덩이인가(5.6절). 드러난 것은 모두에게 보인다
    pitSeen(team, o) {
      if (o.open || o.team === team || this.now < o.armAt || this.starT[team] > this.now) return true;
      for (const f of this.flares) if (f.team === team && len(f.x - o.x, f.y - o.y) - o.r <= f.r) return true;
      for (const u of this.live) if (u.team === team && len(u.x - o.x, u.y - o.y) <= Math.max(o.p.seeDist, o.p.sly && u.hero ? 0 : this.detects(u))) return true;
      return false;
    }
    stepPits() {
      for (const u of this.bodies) u.pitSlow = 0;
      for (const o of this.pits.slice()) {
        if (this.now >= o.until) { this.closePit(o); continue; }
        if (this.now < o.armAt) continue;
        let fell = false, rate = 0;
        for (const u of this.bodies) {
          if (u.air || (u.forced && u.forced.air) || (o.p.only && u.body.size !== o.p.only)) continue;
          const d = len(u.x - o.x, u.y - o.y);
          if (u.bladeT > 0) {   // 눈삽날: 밟은 상대 구덩이와 드러난 구덩이를 메우고 지나간다
            if (d > o.r || (!o.open && u.team === o.team)) continue;
            this.ev({ k: 'blade', what: 'fill', id: u.id, pit: o.id, x: o.x, y: o.y });
            this.closePit(o); fell = false; rate = 0;
            break;
          }
          if (d > o.r) {
            if (u.pitIn === o.id) u.pitIn = -1;
            if (o.open && u.act === '' && u.stun <= 0 && d <= o.r + u.r + 0.3 && len(u.vx, u.vy) <= this.R.move.stopSpeed) rate = Math.max(rate, 1 / (u.type === 'shovel' ? o.p.fillShovel : o.p.fillOther));
            continue;
          }
          if (!o.open) {
            if (u.team === o.team) continue;
            if (o.p.once) { this.springTrap(o, u); break; }
            fell = true; u.pitIn = o.id;
            this.addEffects(u, { stun: o.p.stun, reveal: o.p.reveal || 0 }, 0, 0, this.units[o.src]);
            if (u.body.slides) this.haltSlide(u);
            this.count(o.owner, this.units[o.src].type, 'trapped', 1);
            this.ev({ k: 'trap', id: u.id, pit: o.id });
            continue;
          }
          u.pitSlow = o.p.slowPermille;
          if (u.pitIn === o.id) continue;
          u.pitIn = o.id;
          if (u.body.slides) { this.haltSlide(u); this.addEffects(u, { stun: o.p.slideStun }, 0, 0); }
        }
        if (fell) { o.open = true; o.until = this.now + o.p.openLife; this.ev({ k: 'pit', id: o.id, x: o.x, y: o.y, on: true }); }
        if (rate > 0) { o.work += rate; o.fill = Math.min(1, o.work); if (o.work >= 1 - 1e-9) this.closePit(o); }
      }
    }
    // 한 번 쓰고 없어지는 덫: 종 덫은 드러내고, 튕김 판은 온 쪽으로 튕긴다
    springTrap(o, u) {
      const p = o.p, by = this.units[o.src], v = len(u.vx, u.vy), away = v > EPS;
      if (p.knock) { if (u.body.slides) this.haltSlide(u); this.addEffects(u, { knock: p.knock, stun: p.stun }, away ? -u.vx : u.x - o.x, away ? -u.vy : u.y - o.y, by); }
      if (p.reveal) this.addEffects(u, { reveal: p.reveal }, 0, 0, by);
      this.count(o.owner, by.type, 'trapped', 1);
      this.ev({ k: 'trap', id: u.id, pit: o.id, kind: o.kind, x: o.x, y: o.y, dur: p.reveal || 0 });
      this.closePit(o);
    }
    // 눈 파헤치기
    clearOut(u, p) {
      const r = p.radius, t = u.team, n = { walls: 0, pits: 0, balls: 0, found: 0 };
      this.expose(u);
      for (const w of this.walls.slice()) if (w.team !== t && !w.doll && boxDist(w, u.x, u.y) <= r) { this.damageWall(w, p.wallDamage * 10); n.walls++; }
      for (const o of this.pits.slice()) if (o.team !== t && len(o.x - u.x, o.y - u.y) <= r) { this.closePit(o); n.pits++; }
      for (const o of this.balls.slice()) if (o.team !== t && len(o.x - u.x, o.y - u.y) <= r) { this.balls.splice(this.balls.indexOf(o), 1); this.ev({ k: 'defuse', id: o.id, by: u.id }); n.balls++; }
      for (const e of this.live) if ((e.dug > 0 || e.under > 0) && e.team !== t && edge(u, e) <= r) { if (e.under > 0) this.digUp(e, u); else this.undig(e, 'found'); n.found++; }
      for (const o of this.fences.slice()) if (o.team !== t) {   // 줄에서 가장 가까운 곳까지의 거리
        const dx = o.x1 - o.x0, dy = o.y1 - o.y0, k = Math.max(0, Math.min(1, ((u.x - o.x0) * dx + (u.y - o.y0) * dy) / (dx * dx + dy * dy)));
        if (len(o.x0 + dx * k - u.x, o.y0 + dy * k - u.y) <= r) this.dropFence(o, 'cut');
      }
      if (this.clearZonesAt) n.zones = this.clearZonesAt(u.x, u.y, r, t);   // 모닥불·꽃밭 같은 적의 장판(core/tribes.js)
      this.ev(Object.assign({ k: 'digOut', id: u.id, x: u.x, y: u.y, r: r }, n));
    }
    undig(u, why) { u.dug = 0; u.pop = 0; if (why === 'found') this.unveil(u, 60); this.ev({ k: 'dig', what: 'out', id: u.id, why: why, x: u.x, y: u.y }); }
    // 숨어 기다리는 폭죽: 적이 가까이 오면 조금 뒤 튀어나와 불이 붙는다
    waitDug(u) {
      if (u.forced || u.stun > 0) { this.undig(u, 'moved'); return; }
      u.dug++;
      if (u.pop > 0) { if (--u.pop === 0) { this.undig(u, 'pop'); this.expose(u); this.light(u); } return; }
      const near = function (e) { return e.team !== u.team && !(e.stealth && e.stealth.on) && !(e.under > 0) && edge(u, e) <= u.dugP.trigger; };
      if (this.bodies.some(near) || this.decoys.some(near)) { u.pop = u.dugP.popSteps; this.ev({ k: 'dig', what: 'pop', id: u.id, x: u.x, y: u.y, t: u.pop }); return; }
    }
    // 건져 오기의 줄이 닿으면 아군을 던진 쪽으로 옮긴다. 적의 밀기가 아니라 멈칫과 면역은 상관없다
    pullRopes() {
      const keep = [];
      for (const o of this.ropes) {
        if (--o.t > 0) { keep.push(o); continue; }
        const u = this.units[o.src], v = o.to >= 0 ? this.units[o.to] : null;
        if (!u.alive || !v || !v.alive || v.forced || v.w > o.p.pullMaxWeight) { this.ev({ k: 'rope', what: 'miss', id: o.src }); continue; }
        const far = len(u.x - v.x, u.y - v.y), dist = far - u.r - v.r - 0.2;
        if (dist <= 0) continue;
        this.dropWindup(v, 'refund');
        this.push(v, u.x - v.x, u.y - v.y, dist, o.p.pullSteps);
        this.ev({ k: 'rope', what: 'pull', id: u.id, to: v.id, t: o.p.pullSteps });
      }
      this.ropes = keep;
    }
    haltSlide(u) { u.vx = u.vy = 0; if (u.ramHits && (u.immune > 0 || u.stun > 0 || steady(u))) this.sledStunned(u); }
    // 드러난 구덩이가 길을 막으면 가까운 쪽 가장자리로 돌아간다
    aroundPit(u, gx, gy) {
      let dx = gx - u.x, dy = gy - u.y;
      const d = len(dx, dy);
      if (d < 0.3) return null;
      dx /= d; dy /= d;
      let best = null, ba = Infinity;
      for (const o of this.pits) {
        if (!o.open) continue;
        const px = o.x - u.x, py = o.y - u.y, a = px * dx + py * dy, b = px * dy - py * dx;   // b: 길에서 구덩이가 벗어난 쪽
        if (a <= 0 || a > 3 || a > d || a >= ba || Math.abs(b) >= o.r + 0.05 || px * px + py * py <= o.r * o.r) continue;
        if (len(gx - o.x, gy - o.y) <= o.r) continue;   // 갈 곳이 구덩이 안이면 그냥 들어간다
        const side = Math.abs(b) < 0.05 ? ((u.phase & 1) ? 1 : -1) : b > 0 ? 1 : -1, off = o.r + 0.35;
        const to = this.clampSpot(o.x - dy * side * off, o.y + dx * side * off, u.r);
        if ((this.rocks.length || this.walls.length) && !this.lineClear(u.x, u.y, to.x, to.y, this.clearance(u))) continue;
        ba = a; best = to;
      }
      return best;
    }
    // 어택땅 중인 삽꾼은 길 위의 드러난 구덩이를 메우고 간다
    fillAhead(u, gx, gy) {
      let dx = gx - u.x, dy = gy - u.y;
      const d = len(dx, dy) || 1;
      dx /= d; dy /= d;
      for (const o of this.pits) {
        if (!o.open) continue;
        const px = o.x - u.x, py = o.y - u.y, a = px * dx + py * dy;
        if (a <= 0 || a > 3 || Math.abs(px * dy - py * dx) >= o.r + 0.05) continue;
        if (len(px, py) > o.r + u.r + 0.2) this.goTo(u, o.x, o.y, true);
        return true;
      }
      return false;
    }

    fireHeal(u, t, atk, d) {
      if (t.healLock > 0 || t.chill > 0) { this.dropWindup(u, 'refund'); return; }
      this.toBack(u, atk.backswing);
      if (d > atk.range + this.R.attack.rangeSlack) return;
      t.healLock = this.R.heal.lock;
      if (atk.cleanse) {   // 털어 주기: 느려짐을 풀고, 기가 꺾인 겹은 가장 오래 남은 것부터 하나 벗긴다
        t.slow = 0; t.slowT = 0;
        if (t.dreads.length) this.setDread(t, t.dreads.slice(0, -1), 'heal');
      }
      const n = Math.floor(atk.amount * 10 * (1000 + this.dmgBuff(u)) / 1000);
      this.addHeal(t, n, u);
      this.callHooks('heal', u, t, n);
    }

    lob(u, t, atk) {
      const far = !!atk.flightFar, flight = flightOf(atk, atk.minRange, atk.range, edge(u, t));
      let x = t.x + t.vx * flight / SPS, y = t.y + t.vy * flight / SPS;
      const dx = x - u.x, dy = y - u.y, d = len(dx, dy), max = atk.range + lift(this.R, u, t, atk) + u.r + t.r;
      if (d > max) { x = u.x + dx / d * max; y = u.y + dy / d * max; }
      this.shells.push({ id: this.nextShot++, kind: far ? 'boulder' : 'shell', open: far, x: x, y: y, sx: u.x, sy: u.y, t: flight, dur: flight, rIn: atk.rIn, rOut: atk.rOut, owner: u.owner, team: u.team, src: u.id,
        type: u.type, base: atk.damage, dtype: atk.dtype, buff: this.dmgBuff(u), low: u.hill < 0, hit: atk.onHit, lock: far ? LOCK.boulder : LOCK.shell, fn: 0, fd: 1, wallMult: atk.wallMult || 1, leave: atk.leave });
      this.ev({ k: 'lob', id: u.id, x: x, y: y });
    }

    // 바람(8.7절)
    spray(u, t, atk) {
      const bliz = u.blizT > 0 ? u.blizP : null;
      const width = bliz ? bliz.width : atk.width, base = bliz ? bliz.damage : atk.damage;
      const hit = bliz ? { slow: bliz.slow, slowDur: atk.onHit.slowDur, chill: bliz.chill } : atk.onHit;
      u.sprayT = atk.cooldown;
      const L = atk.range + u.r;
      for (const e of this.live) {
        if (e.team === u.team) continue;
        const dx = e.x - u.x, dy = e.y - u.y;
        const a = dx * u.fx + dy * u.fy, b = Math.abs(dy * u.fx - dx * u.fy);
        if (a < -e.r || a > L + e.r || b > width / 2 + e.r) continue;
        const w = this.walls.length ? this.wallBetween(u, e.x, e.y) : null;
        if (w) { this.damageWall(w, base * 10); continue; }
        if (this.takeLock(e, u.team, LOCK.wind, this.R.skill.aoeLock)) this.strike(u, e, base, atk.dtype, hit, true, 1, 1);
      }
      this.ev({ k: 'spray', id: u.id, width: width, len: L, dx: u.fx, dy: u.fy });
    }

    // 같은 대상 잠금(8.6절)
    takeLock(v, team, kind, steps) {
      const i = team * LOCK.count + kind;
      if (v.locks[i] > this.now) return false;
      v.locks[i] = this.now + steps;
      return true;
    }

    // 몸을 붙인 벽은 막지 않는다(14.2절)
    leanWalls(u) {
      const out = [];
      for (const w of this.walls) if (boxDist(w, u.x, u.y) - u.r <= this.R.wall.leanGap) out.push(w.id);
      return out;
    }
    wallBetween(u, x, y) {
      const lean = this.leanWalls(u);
      let best = null, bt = 2;
      for (const w of this.walls) { if (w.open || lean.indexOf(w.id) >= 0) continue; const k = segBox(w, u.x, u.y, x, y, 0); if (k >= 0 && k < bt) { bt = k; best = w; } }
      return best;
    }

    instantShot(u, t, base, dtype, onHit, wallMult) {
      this.ev({ k: 'shot', id: u.id, to: t.id, instant: true });
      for (const o of this.tall) if (segBox(o, u.x, u.y, t.x, t.y, 0) >= 0) return;
      const w = this.walls.length ? this.wallBetween(u, t.x, t.y) : null;
      if (w) { this.damageWall(w, base * 10 * wallMult); return; }
      const o = this.bracers.length ? this.coverFor(t, u.x, u.y, t.x, t.y) : null;
      if (o) { this.blocked(o, t, u, base, dtype, this.dmgBuff(u)); t = o; }
      t.shotT = this.now;
      const before = t.pd;
      this.direct = true;
      this.strike(u, t, base, dtype, onHit, true, 1, 1);
      this.direct = false;
      t.inst += t.pd - before;
    }

    // 때린 결과를 모아 둔다. 뒷일은 9단계에서 한꺼번에 넣는다
    strike(u, v, base, dtype, onHit, ranged, num, den) {
      const hill = ranged && u.hill < 0 && v.hill >= 0;
      const dmg = this.harm(u, v, base, dtype, this.dmgBuff(u), hill, num, den);
      this.addDamage(v, dmg, u, 'atk', base);
      if (!ranged && v.runes.length) this.rune(v, 'struck', u, false);
      if (onHit) this.addEffects(v, onHit, v.x - u.x, v.y - u.y, u);
    }

    addEffects(v, h, dx, dy, by) {
      if (v.under > 0) return;   // 땅속
      const id = by && by.runeSet.length ? by.runeSet[0].id : '';   // 고유 룬이 효과로 한 일을 적어 두려고(판정에는 안 쓴다)
      if (id && MARK[id] && v.team !== by.team) (v.marks = v.marks || {})[MARK[id]] = by;
      if (by) this.rustle(v, by);
      if (by && by.team !== v.team) { v.efBy = by.id; if (by.showT > this.now) this.tell(by, v.team, by.showT); }
      if (h.pull && (!v.pPull || h.pull.dist > v.pPull.dist)) v.pPull = h.pull;
      if (h.stun > v.pStun) v.pStun = h.stun;
      if (h.knock > v.pKnock) { v.pKnock = h.knock; v.pkx = dx; v.pky = dy; }
      if (h.slow && (h.slow > v.pSlow || (h.slow === v.pSlow && h.slowDur > v.pSlowT))) { v.pSlow = h.slow; v.pSlowT = h.slowDur; }
      if (h.chill > v.pChill) v.pChill = h.chill;
      if (h.reveal && this.teams > 2) { if (by) this.tell(v, by.team, this.now + h.reveal); }
      else if (h.reveal > v.pReveal) v.pReveal = h.reveal;
      if (h.pile) v.pPile += h.pile;
      this.callHooks('effects', v, h, by);
    }

    // 룬을 부르는 단 한 곳. 값을 돌려주는 자리는 더한다
    rune(u, when, x, y) {
      let sum = 0;
      for (const r of u.runes) { const f = RUNES[r.id][when]; if (f) sum += f(this, u, r.p, x, y) || 0; }
      return sum;
    }
    // 화면이 읽는 룬 상태: 켜졌나(첫눈·얼음 껍질의 준비, 숨 고르기, 외톨이), 쌓인 수(목덜미 물기)
    runeState(u) {
      const b = this;
      return u.runeSet.map(function (r) { const f = RUNES[r.id]; return { id: r.id, name: r.name, on: f && f.ready ? !!f.ready(b, u, r.p) : true, n: f && f.stack ? f.stack(u) : 0 }; });
    }
    // 때리는 쪽의 덤(버프, 룬)을 더해 피해를 셈한다. 합은 정해진 만큼까지만(겹침 규칙 4)
    harm(u, v, base, dtype, buff, hill, num, den) {
      const b = this, calc = function (n, k) { return damage10(b.R, n, dtype, v.body.size, v.body.armor, Math.max(-900, Math.min(b.R.stacking.bonusMax, k)), hill && b.R.camp.hillCover, num, den); };   // 지금 언덕은 캠프 언덕뿐이다
      if (!u.runes.length) return calc(base, buff);
      const flat = this.rune(u, 'flat', v), deal = this.rune(u, 'deal', v), dmg = calc(base + flat, buff + deal);
      if (flat || deal) { const own = u.runes.find(function (r) { return RUNES[r.id].flat || RUNES[r.id].deal; }).id; this.noteRune(u, own, dmg - calc(base, buff), 0, own === 'tailShot' ? v.id : -1); }
      return dmg;
    }
    // 룬 기록(화면과 결과표만 읽는다. 판정에는 쓰지 않는다). 값은 10배 정수로 받는다. to 가 0 이상이면 사건도 남긴다
    noteRune(u, id, dmg, cut, to) {
      if (u.guide) return;
      const at = this.runeStats[u.owner][u.slot], o = at[id] || (at[id] = { n: 0, dmg: 0, cut: 0, slow: 0, push: 0, stun: 0 });
      o.n++; o.dmg += dmg / 10; o.cut += cut / 10;
      if (to >= 0) this.ev({ k: 'rune', rune: id, id: u.id, to: to });
    }
    // 고유 룬이 효과로 한 일(slow·stun 은 스텝, push 는 번). 발동 수 n 은 늘리지 않는다
    runeSum(u, key, v) { const at = this.runeStats[u.owner][u.slot]; if (!at) return; const id = u.runeSet[0].id, o = at[id] || (at[id] = { n: 0, dmg: 0, cut: 0, slow: 0, push: 0, stun: 0 }); o[key] += v; }
    // 최대 체력의 몇 ‰ 로 주는 피해가 지금 얼마나 더 들어갈 수 있나(겹침 규칙 3). 들어갈 만큼을 적어 두고 돌려준다
    ratioRoom(v, n) {
      const O = this.R.stacking, now = this.now;
      v.ratio = (v.ratio || []).filter(function (o) { return now - o.t < O.ratioWindow; });
      const used = v.ratio.reduce(function (a, o) { return a + o.n; }, 0), room = Math.min(n, Math.floor(v.maxHp * O.ratioPermille / 1000) - used);
      if (room <= 0) return 0;
      v.ratio.push({ t: now, n: room });
      return room;
    }
    halfFur(u) { const r = u.runeSet.find(function (o) { return o.id === 'thickFur'; }); return r ? r.p.half : 1000; }
    // 걸이를 부른다(등록된 것이 없으면 아무 일도 없다)
    callHooks(name, a, b, c) { const L = HOOKS[name]; for (let i = 0; i < L.length; i++) L[i](this, a, b, c); }
    // 진영 '눈폭풍의 아이'가 지금 더하는 피해(‰). 화면도 읽는다
    stormMight(player) {
      const F = this.players[player].big.p;
      if (!F.stormStep) return 0;
      let more = F.stormBase;
      for (const q of this.R.storm.stages) if (this.now >= q.from) more += F.stormStep;
      return more;
    }
    // 받는 피해 +, 받는 피해 -, 주는 피해 - 는 저마다 가장 센 것 하나만 듣는다(겹침 규칙 1). 비율 피해('weak')는 받는 피해 +로 커지지 않는다
    addDamage(v, dmg, src, how, base) {
      if (v.under > 0 || (v.forced && v.forced.name === 'descend')) return;   // 땅속과 하늘 높이 뛰어오른 몸(강림)에는 눈폭풍 말고는 안 닿는다
      for (const h of HOOKS.hit) dmg = h(this, v, dmg, src, how);
      if (this.finale >= 0) dmg = Math.floor(dmg * this.R.finale.permille / 1000);
      if (src && src.owner >= 0) { const more = this.stormMight(src.owner); if (more) dmg = Math.floor(dmg * (1000 + more) / 1000); }
      const raw = dmg;
      if (src.dread > 0) { dmg = Math.max(1, Math.floor(dmg * src.dreadP.givePermille / 1000)); if (src.team !== v.team) for (const o of src.dreads) this.credit(o.by, 'guard', (raw - dmg) / 10 / src.dreadN); }
      const weak = dmg;
      if (v.dread > 0 && how !== 'weak') dmg = Math.floor(dmg * v.dreadP.takePermille / 1000);
      const more = dmg - weak;
      const guard = this.now - v.guardT <= 1 ? v.guardCut : 0, shell = v.runes.length ? this.rune(v, 'cut') : 0,
        brace = v.braceT > 0 && (src.x - v.x) * v.fx + (src.y - v.y) * v.fy > 0 ? v.braceP.cut : 0,
        song = v.drumT > 0 && v.drumP.cut ? v.drumP.cut : 0, spin = v.spinT > 0 && this.direct ? v.spinP.directCut : 0, cut = Math.max(guard, shell, brace, song, spin);
      if (cut > 0) {
        const was = dmg;
        dmg = Math.max(1, Math.floor(dmg * (1000 - cut) / 1000));
        if (shell > 0) this.noteRune(v, 'iceShell', 0, shell >= guard ? was - dmg : 0, -1);
        if (song > Math.max(guard, shell, brace, spin)) {
          if (src.team !== v.team) { this.credit(v.drumBy, 'guard', (was - dmg) / 10); if (this.units[v.drumBy].beat > 0) this.units[v.drumBy].beatHits++; }
        } else if (Math.max(brace, spin) > Math.max(guard, shell)) { if (src.team !== v.team) this.credit(v.id, 'guard', (was - dmg) / 10); } else if (guard > shell) { const say = this.now - (v.guardSay || -99) >= 15; if (say) v.guardSay = this.now; if (src.team !== v.team) this.credit(v.guardBy, 'guard', (was - dmg) / 10); this.noteRune(this.units[v.guardBy], 'captainRabbit', 0, was - dmg, say ? v.id : -1); }
      }
      if (v.coat > 0) {
        const n = Math.min(dmg, v.coat);
        dmg -= n; v.coat -= n;
        if (src.team !== v.team) this.credit(v.coatBy, 'guard', n / 10);
        if (v.coat <= 0) v.coatT = 0;
        this.ev({ k: 'armor', what: v.coat > 0 ? 'hit' : 'break', id: v.id, by: src.id, n: n, left: v.coat });
      }
      const before = v.pd;
      v.pd += dmg; v.pBy = src.id;
      this.rustle(v, src);
      if (src.team !== v.team && how !== 'zone' && how !== 'ember') this.tell(src, v.team, this.now + this.showSteps(src));   // 장판과 불씨는 때린 뒤에도 오래 타므로 빼고, 맞은 편은 때린 병사를 본다
      if (src.team !== v.team && !v.guide) {
        const real = Math.max(0, Math.min(dmg, v.hp - before));
        if (src.aimed) this.wellAimed(src, v, how);
        this.count(src.owner, src.type, 'dmg', real / 10);
        this.count(src.owner, src.type, 'value', real / v.maxHp * v.price);
        if (how === 'ram') this.count(src.owner, src.type, 'ram', 1);
        this.count(v.owner, v.type, 'took', real / 10);
        if (more > 0 && dmg > 0) for (const o of v.dreads) this.credit(o.by, 'lent', real / 10 * more / dmg / v.dreadN);
        if (src.drumT > 0 && src.drumP.cooldownPermille) {
          const o = this.units[src.drumBy], P = src.drumP;
          if (o.beat > 0) o.beatHits++;
          if ((how === 'atk' || how === 'boom') && src.atk.kind !== 'heal' && src.atk.kind !== 'spray') this.credit(src.drumBy, 'lent', real / 10 * (1000 - P.cooldownPermille) / 1000);
        }
      }
      if (this.opt.events) this.events.push({ k: 'hit', id: v.id, by: src.id, dmg: dmg, how: how, from: this.from, ting: base ? dmg <= base * 5 : false });
    }
    // 손으로 쓴 기술이 여럿을 맞히면 그 기술이 더 빨리 돌아온다
    wellAimed(u, v, how) {
      const A = this.R.skill.aim, a = u.aimed;
      if (!A || this.now - a.t > A.span) { u.aimed = null; return; }
      // 불씨의 지속 피해는 기술로 맞힌 것이 아니다(앞서 붙여 둔 불씨가 타는 것까지 세게 된다)
      if (how === 'ember' || (how === 'atk' && !AIM_SHOTS[this.from]) || (how === 'boom' && !AIM_BOOMS[this.from]) || a.ids.includes(v.id)) return;
      a.ids.push(v.id);
      if (a.ids.length < A.min) return;
      const sk = u.skills[a.i], all = Math.floor(Math.min(A.cap, (a.ids.length - A.min + 1) * A.permille) * (u.hero ? A.heroPermille : 1000) / 1000), cut = Math.floor(sk.cooldown * (all - a.n) / 1000);
      if (cut <= 0) return;
      a.n = all; u.cds[a.i] = Math.max(0, u.cds[a.i] - cut);
      this.ev({ k: 'aimed', id: u.id, skill: sk.id, hits: a.ids.length, cut: Math.floor(sk.cooldown * all / 1000) });
    }
    // 도운 병사의 장부에 적는다(결과표와 측정만 읽는다. 판정에는 쓰지 않는다)
    credit(id, key, n) { const o = this.units[id]; this.count(o.owner, o.type, key, n); }
    addHeal(v, n, src) { v.ph += n; v.healBy = src; }
    // 마른 열기에 든 몸은 덜 낫는다. 나머지는 모아 두어 조금씩 나을 때도 정확히 그 비율이 된다
    healed(u, n) {
      if (!this.parchOn || !(u.parchT >= this.now)) return n;
      const lost = n * u.parchP + u.parchN;
      u.parchN = lost % 1000;
      return n - Math.floor(lost / 1000);
    }

    moveShots() {
      if (!this.shots.length) return;
      const keep = [];
      this.hopped = [];
      for (const s of this.shots) if (this.moveShot(s)) keep.push(s);
      this.shots = keep.concat(this.hopped);
    }

    moveShot(s) {
      const step = s.speed / SPS;
      let nx, ny, hit = null, line = null;
      if (s.homing) {
        const t = this.foeOf(s.target);
        if (!t.alive || t.under > 0) return false;   // 땅속으로 들어간 적을 쫓던 탄은 없어진다
        const dx = t.x - s.x, dy = t.y - s.y, d = len(dx, dy);
        if (d <= t.r + step) { hit = t; nx = t.x; ny = t.y; } else { s.dx = dx / d; s.dy = dy / d; nx = s.x + s.dx * step; ny = s.y + s.dy * step; }
      } else {
        nx = s.x + s.dx * step; ny = s.y + s.dy * step;
        let bd = Infinity;
        for (const e of this.live) {
          if (e.team === s.team || e.under > 0 || (s.pierce && s.pierce.indexOf(e.id) >= 0) || (s.pull && e.guide)) continue;
          const dx = e.x - s.x, dy = e.y - s.y, a = dx * s.dx + dy * s.dy;
          if (a < 0 || a > step + e.r || Math.abs(dy * s.dx - dx * s.dy) > s.width / 2 + e.r) continue;
          if (s.pierce) { (line = line || []).push(e); continue; }
          if (a < bd) { bd = a; hit = e; }
        }
      }
      for (const o of this.tall) if (segBox(o, s.x, s.y, nx, ny, 0) >= 0) return false;
      if (!s.homing) {
        s.flown = (s.flown || 0) + step;
        for (const o of this.smokes) if (s.flown > o.reach && len(nx - o.x, ny - o.y) <= o.r) return false;
        for (const w of this.decoys) if (w.team !== s.team && segBox(w, s.x, s.y, nx, ny, s.width / 2) >= 0) { this.damageWall(w, 1, s.src); if (!s.pierce) return false; }
      }
      for (const w of this.walls) {
        if (w.open || (s.lean && s.lean.indexOf(w.id) >= 0)) continue;   // open: 몸은 막고 탄은 지나가는 벽(죽순 벽)
        if (segBox(w, s.x, s.y, nx, ny, 0) >= 0) { this.damageWall(w, s.base * 10 * s.wallMult); return false; }
      }
      if (hit && hit.look) { this.damageWall(hit, 1, s.src); return false; }
      if (s.homing && this.bracers.length && !(s.target >= DECOY_ID)) {
        const t = this.units[s.target], o = this.coverFor(t, s.x, s.y, nx, ny);
        if (o) { this.blocked(o, t, this.units[s.src], s.base, s.dtype, s.buff); hit = o; }
      }
      if (line) for (const e of line) { this.shotHit(s, e, s.pierce.length ? null : s.hit); s.pierce.push(e.id); }
      if (hit) { this.shotHit(s, hit, s.pull ? this.hooked(s, hit) : s.hit); return false; }
      s.x = nx; s.y = ny; s.left -= step;
      return s.left > 0;
    }
    shotHit(s, v, onHit) {
      const dmg = this.harm(this.units[s.src], v, s.base, s.dtype, s.buff, s.low && v.hill >= 0, 1, 1);
      this.direct = true; this.from = s.kind;
      this.addDamage(v, dmg, this.units[s.src], 'atk', s.base);
      this.direct = false;
      v.shotT = this.now;
      if (s.hop) this.hopShot(s, v);
      if (onHit) this.addEffects(v, onHit, s.dx, s.dy, this.units[s.src]);
      if (s.splash) for (const e of this.live) {   // 맞은 자리 둘레의 적은 덜 맞는다(뒷일 없음)
        if (e === v || e.team === s.team || len(e.x - v.x, e.y - v.y) - e.r > s.splash.radius) continue;
        this.addDamage(e, this.harm(this.units[s.src], e, s.base, s.dtype, s.buff, s.low && e.hill >= 0, s.splash.num, s.splash.den), this.units[s.src], 'atk', s.base);
      }
      this.from = '';
    }
    // 튕기는 눈덩이가 맞은 자리에서 가까운 다른 적에게 튄다. 튄 것은 다시 튀지 않는다
    hopShot(s, v) {
      const p = s.hop, near = this.live.filter(function (e) { return e !== v && e.team === v.team && edge(v, e) <= p.hopRadius; });
      near.sort(function (a, b) { return edge(v, a) - edge(v, b) || a.id - b.id; });
      const to = near.slice(0, p.hops);
      for (const e of to) {
        const d = len(e.x - v.x, e.y - v.y) || 1;
        this.hopped.push(Object.assign({}, s, { id: this.nextShot++, kind: 'hop', hop: null, base: s.base * p.falloff / 1000, x: v.x, y: v.y, dx: (e.x - v.x) / d, dy: (e.y - v.y) / d, target: e.id, lean: null }));
      }
      this.ev({ k: 'bounce', id: s.src, from: v.id, to: to.map(function (e) { return e.id; }), x: v.x, y: v.y });
    }
    // 낚싯줄에 걸렸다: 가벼우면 던진 유닛 쪽으로 끌려온다. 몸이 닿기 직전까지만
    hooked(s, v) {
      const l = this.lines.find(function (o) { return o.id === s.id; }), u = this.units[s.src];
      const far = len(u.x - v.x, u.y - v.y), dist = Math.min(s.pull.dist, far - u.r - v.r - 0.2);
      if (l) { l.x = v.x; l.y = v.y; l.to = v.id; }
      if (v.w > s.pull.max || dist <= 0) return s.hit;
      return Object.assign({}, s.hit, { pull: { dist: dist, steps: s.pull.steps, dx: u.x - v.x, dy: u.y - v.y } });
    }

    dropShells() {
      if (!this.shells.length) return;
      const keep = [];
      for (const s of this.shells) { if (s.t <= 0) { if (s.plant) this.plantBoulder(s); else this.blast(s); } else { s.t--; keep.push(s); } }
      this.shells = keep;
    }

    // 째깍 바위가 떨어졌다: 째깍 눈덩이와 같은 것이 되어 fuse 스텝 뒤에 터진다. 스파이의 눈덩이 수(cap)에는 들지 않는다
    plantBoulder(s) {
      const p = s.plant;
      this.balls.push({ id: s.id, kind: 'boulder', x: s.x, y: s.y, t: p.fuse, dur: p.fuse, rIn: p.rIn, rOut: p.rOut, owner: s.owner, team: s.team, src: s.src, buff: s.buff, p: p, defuse: 0, defuser: -1 });
      this.ev({ k: 'plant', id: s.id, x: s.x, y: s.y, kind: 'boulder' });
    }
    bombOf(u) {
      const a = u.atk, f = u.flashP;
      if (f) return { kind: 'flash', x: u.x, y: u.y, rIn: f.rIn, rOut: f.rOut, base: f.damage, dtype: f.dtype, buff: this.dmgBuff(u), team: u.team, owner: u.owner, src: u.id, type: u.type,
        hit: { stun: f.stun }, edge: { stun: f.edgeStun }, lock: LOCK.bomb, fn: 0, fd: 1, wallMult: 1, low: false };
      return { kind: 'bomb', x: u.x, y: u.y, rIn: a.rIn, rOut: a.rOut, base: a.damage, dtype: a.dtype, buff: this.dmgBuff(u), team: u.team, owner: u.owner, src: u.id, type: u.type,
        hit: a.onHit, single: !!a.single, lock: LOCK.bomb, fn: 0, fd: 1, wallMult: a.wallMult || 1, low: false };
    }
    // 폭죽 눈덩이가 터진다(8.6절)
    burst(u) { this.blast(this.bombOf(u)); u.fuse = -2; u.gone = true; }

    // 범위 피해 한 번(8.6절)
    blast(s) {
      const A = this.R.attack, src = this.units[s.src];
      const boom = { k: 'boom', x: s.x, y: s.y, r: s.rOut, kind: s.kind, by: s.src, foes: 0, pals: 0, foeIds: [], palIds: [] };
      this.ev(boom);
      let only = null;
      // 한 명에게만 꽂힐 때는 방금 같은 폭발을 맞아 피해를 안 받을 적을 건너뛰고 그다음 가까운 적을 고른다
      if (s.single) for (const v of this.live) if (v.team !== s.team && !(v.under > 0) && v.locks[s.team * LOCK.count + s.lock] <= this.now && (!only || len(v.x - s.x, v.y - s.y) - v.r < len(only.x - s.x, only.y - s.y) - only.r)) only = v;
      for (const v of this.live) {
        const own = v.team === s.team;
        if ((own && !s.fn) || (s.single && v !== only) || v.under > 0) continue;
        const dx = v.x - s.x, dy = v.y - s.y;
        const d = len(dx, dy) - v.r;
        if (d > s.rOut || !this.takeLock(v, s.team, s.lock, s.lockSteps || this.R.skill.aoeLock)) continue;
        const inner = d <= s.rIn;
        const num = (inner ? 1 : A.outerNum) * (own ? s.fn : 1), den = (inner ? 1 : A.outerDen) * (own ? s.fd : 1);
        const dmg = this.harm(src, v, s.base, s.dtype, s.buff, s.low && v.hill >= 0, num, den);
        if (s.tick && !v.guide) {
          const real = Math.max(0, Math.min(dmg, v.hp - v.pd));
          this.count(s.owner, src.type, own ? 'tickOwn' : 'tickValue', real / v.maxHp * v.price);
          if (!own) this.count(s.owner, src.type, 'tickDmg', real / 10);
        }
        this.from = s.kind; this.addDamage(v, dmg, src, 'boom'); this.from = '';
        if (!v.guide) { if (own) { boom.pals++; boom.palIds.push(v.id); } else { boom.foes++; boom.foeIds.push(v.id); } }
        if (inner && s.hit) this.addEffects(v, s.hit, dx, dy);
        else if (!inner && s.edge) this.addEffects(v, s.edge, dx, dy);
      }
      for (const o of this.heaps.slice()) if (o.team !== s.team && len(o.x - s.x, o.y - s.y) <= s.rOut) this.dropHeap(o, 'boom');   // 눈더미 한가운데가 폭발에 들면 흩어진다
      for (const w of this.walls.slice()) {
        const d = boxDist(w, s.x, s.y);
        if (d <= s.rOut) this.damageWall(w, s.base * 10 * s.wallMult / (d <= s.rIn ? 1 : A.outerDen));
      }
      for (const w of this.decoys) if (w.team !== s.team && boxDist(w, s.x, s.y) <= s.rOut) this.damageWall(w, 1, s.src);
      this.callHooks('land', s);
      return boom;
    }

    tickBalls() {
      if (!this.balls.length) return;
      const keep = [];
      for (const b of this.balls) {
        b.t--;
        if (this.defuse(b)) continue;
        if (b.t > 0) { keep.push(b); continue; }
        const tick = { k: 'tick', id: b.id, x: b.x, y: b.y, by: b.src, player: b.owner };
        this.ev(tick);
        const boom = this.blast({ kind: 'tick', tick: true, x: b.x, y: b.y, rIn: b.rIn, rOut: b.rOut, base: b.p.damage, dtype: b.p.dtype, buff: b.buff, team: b.team, owner: b.owner, src: b.src,
          hit: { knock: b.p.knock, stun: b.p.stun }, lock: LOCK.tick, lockSteps: b.p.lock, fn: b.p.friendlyNum, fd: b.p.friendlyDen, wallMult: b.p.wallMult, low: false });
        tick.foes = boom.foes; tick.pals = boom.pals; tick.foeIds = boom.foeIds; tick.palIds = boom.palIds;
      }
      this.balls = keep;
    }
    defuse(b) {
      let by = null, need = 0;
      for (const u of this.live) {
        if (u.team === b.team || !(u.guide || u.stealth) || len(u.x - b.x, u.y - b.y) > 1 || len(u.vx, u.vy) > this.R.move.stopSpeed) continue;
        const n = u.guide ? this.R.guide.defuseSteps : b.p.defuse;
        if (!by || n < need) { by = u; need = n; }
      }
      if (!by) { b.defuse = 0; b.defuser = -1; return false; }
      if (b.defuser !== by.id) { b.defuser = by.id; b.defuse = 0; }
      if (++b.defuse < need) return false;
      this.count(b.owner, this.units[b.src].type, 'defused', 1);
      this.ev({ k: 'defuse', id: b.id, by: by.id });
      return true;
    }

    damageWall(w, dmg10, by) {
      if (w.look) { w.by = by === undefined ? -1 : by; if (!this.broken.includes(w)) this.broken.push(w); return; }
      if (w.src >= 0) this.credit(w.src, 'guard', Math.max(0, Math.min(dmg10, w.hp)) / 10);
      w.hp -= dmg10;
      this.ev({ k: 'wallHit', id: w.id, dmg: dmg10 });
      if (w.hp <= 0 && !this.broken.includes(w)) this.broken.push(w);   // 이 스텝의 공격이 모두 끝난 뒤에 없앤다. 바로 없애면 나중에 쏘는 편의 공격만 지나간다
    }
    dropWall(w) {
      const i = this.walls.indexOf(w);
      if (i < 0) return;
      this.walls.splice(i, 1);
      this.obstaclesChanged();
      if (w.doll) this.snowmen = this.snowmen.filter(function (o) { return o !== w; });
      this.ev({ k: 'wall', id: w.id, x: w.x, y: w.y, on: false, doll: !!w.doll });
    }

    // ───────── 상태 효과(10절) ─────────
    setStun(v, n, force) {
      if (v.under > 0) return;
      if (n <= 0 || (!force && ((v.air && v.forced && v.forced.kind === 'leap') || v.stun > 0 || v.immune > 0 || v.bladeT > 0 || steady(v) || (rushing(v) && n <= this.R.ram.shrugStun)))) return;
      this.dropWindup(v, 'half');
      v.stun = n; v.stunLen = n; v.vx = v.vy = 0;
      if (v.forced && (v.forced.kind === 'slide' || v.forced.kind === 'leap')) { v.forced = null; v.air = false; }
      if (v.ramHits && !force) this.sledStunned(v);
      this.ev({ k: 'stun', id: v.id, n: n });
    }
    // 들이받은 썰매가 지친다. 멈칫한 동안 미뤄 둔 것(tiredNext)도 여기서 푼다. 안 풀면 다시는 돌격하지 못한다
    tire(u) { u.tiredNext = false; u.tired = u.def.tiredSteps || this.R.ram.tiredSteps; }
    sledStunned(u) {
      u.plow = false;
      const charging = u.rp === 'line' || u.rp === 'run';
      if (u.ramT >= 0 && u.tired <= 0) { if (u.stun > 0) u.tiredNext = true; else this.tire(u); if (charging) this.sledBack(u); return; }   // 멈칫에 안 걸리는 썰매는 바로 지친다
      if (charging) { u.rp = ''; u.target = -1; }
    }
    // 밀리지 않는 몸이면 거짓을 돌려준다. 밀림에 무엇을 더 붙일 때는 꼭 참인지 보고 붙인다
    push(v, dx, dy, dist, steps) {
      if (v.under > 0) return false;
      if (v.air && v.forced && v.forced.kind === 'leap') return false;   // 높이 뛴 영웅은 땅에서 밀고 당기는 것에 안 걸린다
      if (rushing(v) && dist <= this.R.ram.shrugKnock) return false;
      const d = len(dx, dy) || 1, n = steps || this.R.status.knockSteps;
      v.air = false;
      v.forced = { kind: 'knock', dx: dx / d * dist / n, dy: dy / d * dist / n, left: n, bump: 0 };
      return true;
    }

    // ───────── 눈폭풍(15.6절) ─────────
    storm(at) {
      const S = this.R.storm, f = this.field.flag, now = at === undefined ? this.now : at;
      let r = this.stormFull, permille = 0, next = null;
      if (this.opt.storm) for (const s of S.stages) {
        if (now < s.notice) break;
        if (now >= s.from) permille = s.permille;
        const to = s.radius * this.scale;
        if (now >= s.to) { r = to; continue; }
        next = { r: to, from: s.from, to: s.to };
        if (now >= s.from) r = r + (to - r) * (now - s.from) / (s.to - s.from);
        break;
      }
      return { x: f[0], y: f[1], r: r, permille: permille, next: next };
    }

    blowStorm() {
      const S = this.R.storm;
      if (this.now < S.stages[0].from || this.now % S.every !== 0) return;
      const s = this.storm();
      for (const u of this.live) {
        if (len(u.x - s.x, u.y - s.y) <= s.r || u.stormProof >= this.now) continue;   // stormProof: 눈보라를 견디는 몸(안티프리즈)
        const dmg = Math.max(1, Math.floor(u.maxHp * s.permille * S.every / (1000 * SPS)));
        if (!u.guide) this.count(u.owner, u.type, 'stormLoss', Math.max(0, Math.min(dmg, u.hp - u.pd)) / u.maxHp * u.price);
        u.pd += dmg; u.ph = 0;   // 폭풍 속에서는 같은 스텝에 받은 치유도 붙지 않는다
        if (S.chill > u.pChill) u.pChill = S.chill;
        this.ev({ k: 'storm', id: u.id, dmg: dmg });
      }
    }

    // ───────── 맵 아이템(15.6절) ─────────
    planItems(seed) {
      const I = this.R.items, rand = this.itemRand = mulberry32((seed ^ 0x2F6E2B1) >>> 0);
      this.itemLeft = I.countMin + Math.floor(rand() * (I.countMax - I.countMin + 1));
      this.itemAt = I.firstMin + Math.floor(rand() * (I.firstMax - I.firstMin + 1));
      this.itemId = 1; this.itemTry = 0; this.itemHide = null; this.itemLast = null;   // itemHide: 아직 드러나지 않은 종류. b.items 와 관측에는 넣지 않는다
    }
    stepItems() {
      const I = this.R.items, S = this.R.storm.stages, now = this.now;
      if (this.warm.length) this.warmUp();
      const it = this.items[0];
      if (!it) {
        if (this.itemLeft <= 0 || now < this.itemAt) return;
        if (this.opt.storm && now + I.fall >= S[S.length - 1].notice) { this.itemLeft = 0; return; }
        const at = this.itemSpot();   // 한 스텝에 몇 자리만 보고, 못 찾으면 다음 스텝에 이어서 찾는다
        if (!at) return;
        const kind = this.itemKind();
        this.itemHide = kind; this.itemLeft--; this.itemTry = 0;
        this.itemLast = { x: at.x, y: at.y, kind: kind };
        this.items.push({ id: this.itemId++, kind: null, x: at.x, y: at.y, landAt: now + I.fall, goneAt: now + I.fall + I.life, take: null });
        this.itemEvent('drop', this.items[0], null, -1);
        return;
      }
      if (now < it.landAt) return;
      if (now === it.landAt) { it.kind = this.itemHide; this.itemEvent('land', it, it.kind, -1); }
      if (now >= it.goneAt && !it.take) { this.itemEvent('gone', it, it.kind, -1); this.itemDone(); return; }
      let best = null, bd = Infinity, crowd = false, stay = null;
      for (const u of this.bodies) {
        if (u.air || (u.stealth && u.stealth.on)) continue;
        const d = len(u.x - it.x, u.y - it.y) - u.r;
        if (d > I.reach) continue;
        if (best && best.team !== u.team) crowd = true;
        if (d < bd) { bd = d; best = u; }
        if (it.take && u.owner === it.take.player && (!stay || d < stay.d)) stay = { d: d, u: u };
      }
      if (!best) { it.take = null; return; }
      if (crowd) { if (it.take) it.take.from++; return; }   // 적이 함께 있으면 둘 다 못 집는다
      if (!stay) { it.take = { player: best.owner, from: now }; return; }
      if (now - it.take.from >= I.take) this.takeItem(it, stay.u);
    }
    itemDone() {
      const I = this.R.items;
      this.items = []; this.itemHide = null;
      this.itemAt = this.now + I.gapMin + Math.floor(this.itemRand() * (I.gapMax - I.gapMin + 1));
    }
    // 눈보라 병을 든 병사: 보이는 적이 던질 거리에 들어오면 그 자리를 겨누고, 잠시 뒤 던진다. 멈칫하면 겨누던 것을 놓친다
    tickFlask(u) {
      const f = u.flask, k = this.R.items.kinds.blizzard, now = this.now;
      if (u.stun > 0 || u.forced) { f.aim = -1; return; }
      if (f.aim > 0) { if (--f.aim === 0) this.breakFlask(u, f.x, f.y, false); return; }
      if (now >= f.until) { u.flask = null; this.flaskEv('gone', u, u.x, u.y); return; }
      let best = null, bd = k.throwRange;
      for (const e of this.bodies) { const d = e.team === u.team ? Infinity : edge(u, e); if (d <= bd && this.visible(u.team, e)) { bd = d; best = e; } }
      if (!best) return;
      f.aim = k.aim; f.x = best.x; f.y = best.y;
      this.flaskEv('aim', u, f.x, f.y, { t: k.aim });
    }
    breakFlask(u, x, y, fell) {
      const k = this.R.items.kinds.blizzard, hit = this.bodies.filter(function (o) { return o.team !== u.team && o.alive && len(o.x - x, o.y - y) - o.r <= k.radius; });
      for (const o of hit) if (!(o.stormProof >= this.now) && (k.slow > o.pSlow || (k.slow === o.pSlow && k.dur > o.pSlowT))) { o.pSlow = k.slow; o.pSlowT = k.dur; }   // 눈보라를 견디는 몸은 느려지지도 얼지도 않는다. 맞는 피해는 같다
      for (const o of hit) { if (!(o.stormProof >= this.now)) o.pStun = Math.max(o.pStun, k.stun); this.addDamage(o, this.harm(u, o, k.damage, 'impact', 0, false, 1, 1), u, 'flask'); }
      u.flask = null;
      this.flaskEv('burst', u, x, y, { ids: hit.map(function (o) { return o.id; }), fell: fell });
    }
    flaskEv(what, u, x, y, more) { this.ev(Object.assign({ k: 'flask', what: what, id: u.id, team: u.team, x: x, y: y, r: this.R.items.kinds.blizzard.radius }, more)); }
    itemEvent(what, it, kind, player, more) { this.ev(Object.assign({ k: 'item', what: what, id: it.id, kind: kind, x: it.x, y: it.y, player: player }, more)); }
    // 썰매 편지는 살아 있는 모든 사람에게 올 예비대가 남았을 때만
    letterOk() {
      const b = this;
      return this.opt.reserve && this.opt.autoReserve && this.players.every(function (p) { return b.reserveLeft(p.id).length > 0 || !b.units.some(function (u) { return u.owner === p.id && u.alive && !u.guide; }); });
    }
    itemKind() {
      const K = this.R.items.kinds, b = this, last = this.itemLast ? this.itemLast.kind : '';
      const list = Object.keys(K).filter(function (k) { return k !== last && (k !== 'letter' || b.letterOk()); });
      let n = this.itemRand() * list.reduce(function (s, k) { return s + K[k].weight; }, 0);
      for (const k of list) { n -= K[k].weight; if (n < 0) return k; }
      return list[list.length - 1];
    }
    // 두 부대 사이에 내릴 자리: 한가운데에서 nearMin~nearMax 칸 떨어지고 두 부대가 걷는 거리가 비슷한 곳
    itemNear(later) {
      const I = this.R.items, F = this.field, last = this.itemLast, s = this.storm(), b = this;
      const mid = [0, 1].map(function (t) { const l = b.bodies.filter(function (u) { return u.team === t; }); return l.length ? b.centroid(l) : null; });
      if (!mid[0] || !mid[1]) return null;
      const cx = (mid[0].x + mid[1].x) / 2, cy = (mid[0].y + mid[1].y) / 2;
      for (let k = 0; k < 6; k++) {
        const x = cx + (this.itemRand() * 2 - 1) * I.nearMax, y = cy + (this.itemRand() * 2 - 1) * I.nearMax, d = len(x - cx, y - cy);
        if (d < I.nearMin || d > I.nearMax || x < I.border || y < I.border || x > F.w - I.border || y > F.h - I.border || len(x - s.x, y - s.y) > later - 1) continue;
        if (last && len(x - last.x, y - last.y) <= I.apart * this.scale) continue;
        if (this.rocks.concat(this.walls).some(function (o) { return boxDist(o, x, y) <= I.rockGap; })) continue;
        if (Math.abs(this.walk(mid[0].x, mid[0].y, x, y) - this.walk(mid[1].x, mid[1].y, x, y)) <= I.fairArmy) return { x: x, y: y };
      }
      return null;
    }
    itemSpot() {
      const I = this.R.items, F = this.field, last = this.itemLast, s = this.storm(), later = this.opt.storm ? Math.min(s.r, this.storm(this.now + I.stormAhead).r) : Infinity;
      // 맵이 짝지은 자리(itemSets)를 주면 한 묶음에서 고르게 뽑아 조금 흩는다. 묶음 전체가 모두에게 같으므로 거리는 재지 않는다. 쓸 자리가 없으면 둘레에서 뽑는다
      const sets = F.itemSets || [], open = [];
      if (!sets.length && this.teams === 2 && this.itemTry < I.nearTries) { this.itemTry++; return this.itemNear(later); }
      for (const set of sets) if (set.every(function (q) { return len(q[0] - s.x, q[1] - s.y) <= later - 1 - I.setSpread * 1.5; })) open.push(set);
      for (let k = 0; k < 6; k++) {
        const set = open.length ? open[Math.floor(this.itemRand() * open.length)] : null, q = set && set[Math.floor(this.itemRand() * set.length)];
        const x = q ? q[0] + (this.itemRand() * 2 - 1) * I.setSpread : I.border + this.itemRand() * (F.w - 2 * I.border), y = q ? q[1] + (this.itemRand() * 2 - 1) * I.setSpread : I.border + this.itemRand() * (F.h - 2 * I.border);
        if (len(x - s.x, y - s.y) > later - 1 || (last && len(x - last.x, y - last.y) <= I.apart * this.scale)) continue;
        if (this.rocks.concat(this.walls).some(function (o) { return boxDist(o, x, y) <= I.rockGap; })) continue;
        if (q) return { x: x, y: y };
        let lo = Infinity, hi = 0;
        for (const p of this.players) { const d = this.walk(p.camp.x, p.camp.y, x, y); lo = Math.min(lo, d); hi = Math.max(hi, d); }
        if (hi < Infinity && (hi - lo) * 1000 <= hi * (this.players.length > 2 ? I.fairMany : I.fairTwo)) return { x: x, y: y };
      }
      return null;
    }
    // 걷는 거리(칸). 길이 없으면 Infinity
    walk(x0, y0, x, y) {
      if (!this.rocks.length || this.lineClear(x0, y0, x, y, 0.5)) return len(x - x0, y - y0);
      const way = this.findPath(x0, y0, x, y, 0.5);
      if (!way) return Infinity;
      let d = 0, px = x0, py = y0;
      for (const q of way) { d += len(q.x - px, q.y - py); px = q.x; py = q.y; }
      return d;
    }
    takeItem(it, u) {
      const I = this.R.items, K = I.kinds, now = this.now;
      let kind = this.itemHide;
      if (kind === 'dud' && this.itemRand() * 1000 >= I.boxDud) {
        const b = this, list = Object.keys(K).filter(function (k) { return k !== 'dud' && (k !== 'letter' || b.letterOk()); });
        kind = list[Math.floor(this.itemRand() * list.length)];
      }
      const p = this.players[u.owner], k = K[kind], near = function (o) { return !k.radius || len(o.x - it.x, o.y - it.y) - o.r <= k.radius; };   // radius 0: 우리 편 모두
      let hit = [], until = now, early = 0;
      if (kind === 'cocoa') {
        hit = this.bodies.filter(function (o) { return o.team === u.team && near(o); }); until = now + k.ticks * k.every;
        this.warm.push({ from: now, list: hit.map(function (o) { return { id: o.id, n: Math.floor(o.maxHp * (o.hero ? k.heroPermille : k.permille) / (1000 * k.ticks)) }; }) });
      } else if (kind === 'clock') { p.clock = until = now + k.dur; hit = this.bodies.filter(function (o) { return o.owner === p.id; }); if (k.ready) for (const o of hit) o.cds.fill(0); }
      else if (kind === 'star') this.starT[u.team] = until = now + k.dur;
      else if (kind === 'skates') { until = now + k.dur; hit = this.bodies.filter(function (o) { return o.team === u.team && near(o); }); for (const o of hit) o.skate = until; }
      else if (kind === 'snowman') { until = now + k.dur; this.addDoll(it, u, k, until); }
      else if (kind === 'letter') { early = Math.min(k.early, Math.max(0, p.nextCall - now)); p.nextCall -= early; p.early += early; }   // 실제로 당긴 만큼만 다음 무리에서 되돌린다
      else if (kind === 'blizzard') {
        until = now + k.hold; hit = [u]; u.flask = { until: until, aim: -1, x: 0, y: 0 };
      } else { hit = [u]; until = now + k.stun; u.pStun = Math.max(u.pStun, k.stun); }
      this.itemEvent('take', it, kind, u.owner, { unit: u.id, ids: hit.map(function (o) { return o.id; }), until: until, early: early });
      this.itemDone();
    }
    warmUp() {
      const k = this.R.items.kinds.cocoa, b = this, now = this.now;
      for (const w of this.warm) {
        const t = now - w.from;
        if (t <= 0 || t % k.every !== 0) continue;
        for (const o of w.list) { const u = b.units[o.id]; if (u.alive && u.hp < u.maxHp) u.ph += o.n; }
      }
      this.warm = this.warm.filter(function (w) { return now - w.from < k.ticks * k.every; });
    }
    // 눈사람 친구는 눈벽처럼 막고 맞는다(b.walls 에 doll: true 로도 들어 있다). 적의 자동 교전이 이것을 먼저 친다
    addDoll(it, u, k, until) {
      const at = this.dollSpot(it, u, k);
      const w = { id: this.nextWall++, kind: 'wall', doll: true, x: at.x, y: at.y, ux: 1, uy: 0, hl: k.size / 2, ht: k.size / 2, hp: k.hp * 10, maxHp: k.hp * 10, owner: u.owner, team: u.team, until: until };
      this.walls.push(w); this.snowmen.push(w); this.obstaclesChanged();
      this.ev({ k: 'wall', id: w.id, x: w.x, y: w.y, on: true, doll: true });
    }
    // 싸우는 중이면 적과 가장 가까운 내 병사 앞으로 온다. 아니면 선물이 있던 자리
    dollSpot(it, u, k) {
      let best = null, bd = k.join, foe = null;
      for (const o of this.bodies) {
        if (o.owner !== u.owner || (o.stealth && o.stealth.on)) continue;
        for (const e of this.bodies) { if (e.team === u.team || !this.visible(u.team, e)) continue; const d = len(e.x - o.x, e.y - o.y); if (d < bd) { bd = d; best = o; foe = e; } }
      }
      if (!best) return it;
      const s = Math.min(k.ahead, bd / 2) / (bd || 1), x = best.x + (foe.x - best.x) * s, y = best.y + (foe.y - best.y) * s;
      return this.lineClear(best.x, best.y, x, y, k.size / 2) ? { x: x, y: y } : it;
    }
    // 이 유닛의 눈길을 끄는 상대 눈사람. 손으로 찍은 공격은 끌리지 않는다. 지금 대상이 눈사람보다 가까우면 하던 싸움을 한다
    dollFor(u, atk, t, d, hold) {
      if (u.order.type === 'attack' || atk.minRange) return null;
      const max = hold ? reachOf(atk) : Math.min(atk.acquire, this.R.items.kinds.snowman.lure);
      let best = null, bd = t ? Math.min(d, max) : max;
      for (const w of this.snowmen) {
        if (w.team === u.team) continue;
        const e = boxDist(w, u.x, u.y) - u.r;
        if (e <= bd && this.seesPoint(u.team, w.x, w.y)) { best = w; bd = e; }
      }
      // 미끼는 진짜 병사처럼 가까운 차례로 겨눈다
      const far = hold ? reachOf(atk) : atk.acquire;
      if (!best) bd = t ? Math.min(d, far) : far;
      for (const w of this.decoys) {
        if (w.team === u.team || this.broken.includes(w)) continue;
        const e = boxDist(w, u.x, u.y) - u.r;
        if (e < bd && this.seesPoint(u.team, w.x, w.y) && !(atk.kind === 'direct' && this.smoked(u, w))) { best = w; bd = e; }
      }
      return best;
    }

    checkFinale() {
      const n = this.live.reduce(function (s, u) { return s + (u.alive && !u.guide ? 1 : 0); }, 0);
      if (n > this.R.finale.count || this.units.some(function (u) { return u.inReserve || u.coming; })) return;
      this.finale = this.now;
      this.ev({ k: 'finale', left: n });
    }

    // ───────── 피해·치유 넣기(1절 9단계) ─────────
    settleHits() {
      let fell = false;
      for (const u of this.live) {
        if (u.gone) { u.alive = false; u.hp = 0; if (u.flask) this.breakFlask(u, u.x, u.y, true); fell = true; this.lastFell[u.team] = false; this.ev({ k: 'die', id: u.id, self: true }); continue; }
        if (!u.pd && !u.ph && !u.pStun && !u.pSlow && !u.pChill && !u.pPile && !u.pReveal && !u.pPull && !u.pDread) continue;
        if (u.pd > 0) u.hurtT = this.now;
        if (u.ph > 0 && u.chill <= 0) {
          const h = Math.min(this.healed(u, u.ph), u.maxHp - (u.hp - u.pd));
          u.hp += h;
          if (u.healBy) this.count(u.healBy.owner, u.healBy.type, 'heal', h / 10);
          this.ev({ k: 'heal', id: u.id, by: u.healBy ? u.healBy.id : -1, n: h });
        }
        if (u.pd > 0) {
          u.hp -= u.pd; u.lastHurt = this.now; u.lately += u.pd;
          if (u.stealth && u.stealth.on) this.stealthOff(u);
        }
        const by = u.pBy >= 0 ? this.units[u.pBy] : null;
        if (u.hp <= 0) { this.fall(u, by); fell = true; } else {
          this.applyEffects(u);
          if (u.pd > 0 && by && by.team !== u.team) this.respond(u, by);
        }
        u.pd = u.inst = u.ph = 0; u.pBy = -1; u.healBy = null;
      }
      if (fell) this.refreshLive();
    }

    fall(u, by) {
      if (u.runes.length) this.rune(u, 'fall', by);
      u.hp = 0; u.alive = false;
      if (u.job && u.job.hand && u.castI >= 0 && u.skills[u.castI].who === 'one') this.ev({ k: 'no', player: u.owner, skill: u.skills[u.castI].id, why: 'down', id: u.id });   // 쓰러 가다 쓰러졌다. 말이 없으면 스킬이 안 먹은 줄 안다
      if (by && by.team !== u.team && !u.guide) this.count(by.owner, by.type, 'kills', 1);
      if (!u.guide && !u.hero) this.lastFell[u.team] = !by;
      this.ev({ k: 'die', id: u.id, by: u.pBy });
      if (u.flask) this.breakFlask(u, u.x, u.y, true);   // 든 병사가 쓰러지면 그 자리에서 터진다
      if (u.beat > 0) this.cutBeat(u);
      if (u.braceT > 0) this.endBrace(u, true);
      if (u.spinT > 0) this.endSpin(u, true);
      if (u.patchT > 0) this.endPatch(u, true);
      if (u.dragTo >= 0) this.letDrag(u);
      u.bladeT = 0;
      if (u.coat > 0) { u.coat = 0; u.coatT = 0; this.ev({ k: 'armor', what: 'end', id: u.id }); }
      if (u.act === 'windup' && u.actKind === 'skill') this.castCut(u);
      if (u.blizT > 0) { u.blizT = 0; this.windEv(u, 'end', { cut: true }); }
      if (u.fuse >= 0) this.blasts.push(this.bombOf(u));   // 불이 붙은 폭죽은 쓰러져도 터진다
      if (u.guide) u.respawn = this.now + this.R.guide.respawnSteps;
      if (this.R.hero.respawn && u.hero && !u.def.noReturn) { u.respawn = this.now + this.R.hero.respawnSteps; u.canReturn = u.respawn < this.R.hero.respawnUntil; }
      if (u.hero) this.count(u.owner, u.type, 'fell', 1);
      this.regroup(u);
      this.callHooks('fall', u, by);
    }
    // 다시 뭉치는 눈: 쓰러진 싼 병사를 다음 무리에 넣는다. 자폭한 폭죽, 이미 다시 온 병사, 영웅은 아니다. 남은 무리가 없으면 한 번만 새로 모은다
    regroup(u) {
      if (u.guide || u.hero || u.again || u.rose || u.fuse !== -1 || !this.opt.reserve) return;
      const p = this.players[u.owner], F = p.big.p;
      if (p.big.id !== 'regroup' || u.price > F.priceMax || p.again >= F.cap) return;
      const left = this.reserveLeft(p.id);
      if (!left.length) {
        if (p.late) return;
        p.late = true; p.nextCall = this.now + F.lateWave;
      }
      p.again++;
      u.again = true; u.inReserve = true; u.wave = left.length ? left.reduce(function (m, o) { return Math.min(m, o.wave); }, Infinity) : LATE_WAVE;
      this.ev({ k: 'regroup', id: u.id, x: u.x, y: u.y, player: p.id });
    }

    applyEffects(u) {
      const S = this.R.status;
      if (u.under > 0) { u.pStun = u.pKnock = u.pSlow = u.pSlowT = u.pChill = u.pPile = u.pReveal = 0; u.pPull = null; u.pDread = null; u.marks = null; u.efBy = -1; return; }   // 땅속으로 들어간 바로 그 스텝에 맞은 것의 뒷일은 안 듣는다(땅속에서 밀리지 않게)
      const mark = u.marks, was = u.slowT; u.marks = null;
      const from = u.efBy >= 0 ? u.efBy : u.pBy >= 0 && this.units[u.pBy].team !== u.team ? u.pBy : -1, slowed = u.slow * u.slowT;   // 누가 묶었나(장부용)
      u.efBy = -1;
      if (u.tailT > 0 || u.bladeT > 0) { u.pSlow = 0; u.pSlowT = 0; }
      if (u.bladeT > 0) { u.pStun = 0; u.pKnock = 0; u.pPull = null; }
      if (u.pSlow) {
        if (u.pSlow > u.slow) { u.slow = u.pSlow; u.slowT = u.pSlowT; } else if (u.pSlow === u.slow && u.pSlowT > u.slowT) u.slowT = u.pSlowT;
        u.pSlow = 0; u.pSlowT = 0;
        if (mark && mark.slow && u.slowT > was) this.runeSum(mark.slow, 'slow', u.slowT - was);
        if (from >= 0 && u.slow * u.slowT > slowed) this.credit(from, 'slow', (u.slow * u.slowT - slowed) / 100);
      }
      if (u.pChill) { if (u.pChill > u.chill) u.chill = u.pChill; u.pChill = 0; }
      if (u.pReveal) { if (u.pReveal > u.reveal) u.reveal = u.pReveal; u.pReveal = 0; }
      if (u.pDread) {
        let list = u.dreads;
        for (const o of u.pDread) {
          if (list.length >= o.p.max) list = list.slice(1);   // 꽉 찼으면 가장 먼저 끝날 겹이 새 겹으로 바뀐다
          list = list.concat({ until: this.now + o.p.dur, by: o.by, p: o.p });
        }
        u.pDread = null;
        if (this.halfFur(u) < 1000) this.noteRune(u, 'thickFur', 0, 0, u.id);
        this.setDread(u, list, '');
      }
      if (u.pPile) {
        if (u.pileRest <= 0) {
          u.pile += u.pPile; u.pileT = S.pileWindow;
          if (u.pile >= S.pileNeed[u.body.size]) { u.pile = 0; u.pileT = 0; u.pileRest = S.pileRest; if (S.pileStun > u.pStun) { u.pStun = S.pileStun; if (mark && mark.pile && u.stun <= 0 && u.immune <= 0 && !steady(u)) this.runeSum(mark.pile, 'slow', S.pileStun); } this.ev({ k: 'covered', id: u.id }); }
        }
        u.pPile = 0;
      }
      if (u.pStun && u.stun <= 0 && u.immune <= 0 && !steady(u)) {
        this.setStun(u, u.pStun, false);
        if (from >= 0) this.credit(from, 'hold', u.stun);
        if (mark && mark.stun) this.runeSum(mark.stun, 'stun', u.pStun);
        if (mark && mark.push && u.pKnock && !u.pPull) this.runeSum(mark.push, 'push', 1);
        if (u.pPull) { const moved = this.push(u, u.pPull.dx, u.pPull.dy, u.pPull.dist, u.pPull.steps); if (moved && u.pPull.bump) u.forced.bump = u.pPull.bump; }
        else if (u.pKnock) this.push(u, u.pkx, u.pky, u.pKnock * S.knockRefWeight / u.w);
      }
      u.pStun = 0; u.pKnock = 0; u.pPull = null;
    }

    // 맞았을 때 스스로 반응(7.1절)
    respond(u, by) {
      const E = this.R.engage;
      if (u.order.type !== 'idle' || u.target >= 0 || u.guide || !by.alive || by.guide) return;
      if (edge(u, by) > E.respondRange || !this.visible(u.team, by)) return;
      for (const o of this.bodies) {
        if (o.owner !== u.owner || o.order.type !== 'idle' || o.target >= 0 || o.atk.acquire <= 0 || o.atk.kind === 'heal' || o.atk.kind === 'ram') continue;
        if (o !== u && len(o.x - u.x, o.y - u.y) - o.r > E.helpRadius) continue;
        o.target = by.id; o.engX = o.x; o.engY = o.y; o.engT = this.now; o.spot = null;
      }
    }

    // ───────── 구역(1절 10단계) ─────────
    zones() {
      if (this.opt.pile && this.now % this.R.camp.regenEvery === 0) this.regen();
      if (this.heaps.length) this.tickHeaps();
      if (this.opt.flag) this.holdFlag();
      if (this.opt.reserve) this.runReserve();
      if (this.opt.guide) for (const p of this.players) this.revive(p, this.units[p.guide]);
      for (const f of this.banners) this.stepFlag(f);
      if (this.banners.length) for (const p of this.players) this.urgeGuide(p);
      if (this.R.hero.respawn) for (const u of this.units) if (u.canReturn && !u.alive) this.revive(this.players[u.owner], u);
    }

    // ───────── 깃발 훔치기(5.9절) ─────────
    flagOf(u) { return this.banners.find(function (f) { return f.state === 'held' && f.by === u.id; }) || null; }
    // 이 사람이 꽂아 캠프처럼 쓰는 깃발들
    posts(owner) { return this.banners.filter(function (f) { return f.state === 'up' && f.at === owner; }); }
    // 제 캠프를 쓸 수 있나: 제 깃발이 제자리에 있을 때만. 빼앗긴 동안에는 길잡이만 나온다
    campOpen(p) { const f = this.banners[p.id]; return !f || f.state === 'home'; }
    // 깃발을 빼앗긴 사람의 예비대와 다시 나온 영웅·길잡이가 나올 데: 부대의 뒤, 거기가 막혔으면 부대 한가운데 병사의 곁. 깃발이 제자리이거나 싸우는 이가 없으면 null
    armySide(p) {
      if (this.campOpen(p)) return null;
      const all = this.bodies.filter(function (u) { return u.owner === p.id && !(u.stealth && u.stealth.on); }), men = all.filter(function (u) { return !u.hero; }), own = men.length ? men : all;
      if (!own.length) return null;
      const rear = this.rearOf(p), m = this.centroid(own);
      if (rear) return rear;
      let mid = own[0], bd = Infinity;
      for (const u of own) { const d = len(u.x - m.x, u.y - m.y); if (d < bd) { bd = d; mid = u; } }
      const dx = p.camp.x - mid.x, dy = p.camp.y - mid.y, d = len(dx, dy) || 1;
      return { x: mid.x + dx / d * 1.5, y: mid.y + dy / d * 1.5, rear: true };
    }
    // 진영이 하나도 없는 사람의 길잡이는 빠르고 튼튼하다. 체력은 비율을 지키며 늘고 준다
    urgeGuide(p) {
      const g = this.units[p.guide], on = !this.campOpen(p) && !this.posts(p.id).length;
      if (!g || !!g.urged === on) return;
      g.urged = on;
      const was = g.maxHp;
      if (on) { g.plainHp = was; g.maxHp = Math.floor(was * this.R.guide.steal.urgeHp / 1000); } else g.maxHp = g.plainHp;
      if (g.alive) g.hp = Math.max(1, Math.floor(g.hp * g.maxHp / was));
    }
    // 꽂을 수 있는 자리인가: 맵 안쪽, 바위에서 조금 떨어진 곳, 모든 캠프와 다른 깃발에서 떨어진 곳
    flagRoom(x, y, own) {
      const F = this.field, far = this.R.guide.steal.apart;
      if (x < 4 || y < 4 || x > F.w - 4 || y > F.h - 4 || this.rocks.some(function (o) { return boxDist(o, x, y) < 1; })) return false;
      return !this.players.some(function (p) { return len(p.camp.x - x, p.camp.y - y) < far; }) && !this.banners.some(function (f) { return f !== own && f.state !== 'held' && len(f.x - x, f.y - y) < far; });
    }
    raiseFlag(u, x, y) {
      const f = this.flagOf(u);
      if (!f) return;
      f.state = 'up'; f.at = u.owner; f.by = -1; f.x = x; f.y = y; f.who = -1; f.work = 0;
      this.ev({ k: 'banner', what: 'up', flag: f.owner, player: u.owner, x: x, y: y });
    }
    sendFlagHome(f, player) {
      const at = f.at;   // 사건의 at: 그때까지 그 깃발을 꽂아 쓰던 사람(없으면 -1)
      f.state = 'home'; f.by = f.at = f.who = -1; f.work = 0; f.x = f.hx; f.y = f.hy;
      this.ev({ k: 'banner', what: 'home', flag: f.owner, player: player, at: at, x: f.x, y: f.y });
    }
    stepFlag(f) {
      const S = this.R.guide.steal;
      if (f.state === 'held') {
        const g = this.units[f.by];
        if (g.alive) { f.x = g.x; f.y = g.y; return; }
        f.state = 'drop'; f.by = f.who = -1; f.work = 0; f.since = this.now; f.x = g.x; f.y = g.y;
        this.ev({ k: 'banner', what: 'drop', flag: f.owner, player: g.owner, x: f.x, y: f.y });
        return;
      }
      if (f.state === 'drop' && f.who < 0 && this.now - f.since >= S.homeSteps) { this.sendFlagHome(f, -1); return; }
      // 손대는 길잡이: 하던 이가 먼저, 없으면 가장 가까운 이. 제 깃발은 집에 없을 때만(되찾기), 제 편이 꽂은 것은 건드리지 않는다
      let who = null, bd = Infinity;
      for (const p of this.players) {
        const g = p.guide >= 0 ? this.units[p.guide] : null;
        if (!g || !g.alive || (p.team === f.team && f.state === 'home') || (f.state === 'up' && this.players[f.at].team === p.team)) continue;
        if (p.team !== f.team && this.flagOf(g)) continue;   // 드는 것은 한 번에 하나
        const d = len(g.x - f.x, g.y - f.y) - g.r;
        if (d > S.reach) continue;
        const k = g.id === f.who ? -1 : d;
        if (k < bd) { bd = k; who = g; }
      }
      if (!who) { if (f.who >= 0) { f.who = -1; f.work = 0; f.since = this.now; } return; }
      if (who.id !== f.who || who.hurtT === this.now) {   // 새로 손댔거나 맞았다. 처음부터
        if (who.id !== f.who) this.ev({ k: 'banner', what: 'touch', flag: f.owner, player: who.owner, at: f.at, x: f.x, y: f.y });
        f.who = who.id; f.work = 0;
        return;
      }
      if (++f.work < S.steps) return;
      if (who.team === f.team) { this.sendFlagHome(f, who.owner); return; }
      const at = f.at;
      f.state = 'held'; f.by = who.id; f.at = f.who = -1; f.work = 0;
      this.ev({ k: 'banner', what: 'take', flag: f.owner, player: who.owner, at: at, x: f.x, y: f.y });
    }
    // 예비대와 다시 나온 영웅·길잡이가 나올, 꽂은 깃발 자리. 눈폭풍 안전지대이고 적이 차지하지 않은 곳 가운데 본대에 가장 가까운 것. 없으면 null
    postFor(p) {
      const l = this.posts(p.id);
      if (!l.length) return null;
      const V = this.R.reserve, s = this.storm(), safe = this.opt.storm ? (s.next ? s.next.r : s.r) - 3 : Infinity, self = this;
      const own = this.bodies.filter(function (u) { return u.owner === p.id; }), m = own.length ? this.centroid(own) : p.camp;
      let best = null, bd = Infinity;
      for (const f of l) {
        if (len(f.x - s.x, f.y - s.y) > safe || this.bodies.filter(function (e) { return e.team !== p.team && len(e.x - f.x, e.y - f.y) <= V.dangerDist; }).length >= V.dangerCount) continue;
        const d = len(f.x - m.x, f.y - m.y);
        if (d < bd) { bd = d; best = { x: f.x, y: f.y, post: true }; }
      }
      return best;
    }
    // 쓸 수 있는 캠프나 꽂은 깃발 가운데 가장 가까운 것까지의 거리. 하나도 없으면 무한대
    homeDist(p, x, y) { return this.posts(p.id).reduce(function (m, f) { return Math.min(m, len(x - f.x, y - f.y)); }, this.campOpen(p) ? len(x - p.camp.x, y - p.camp.y) : Infinity); }

    regen() {
      const C = this.R.camp;
      for (const u of this.bodies) {
        const p = this.players[u.owner];
        if (this.piles[u.owner] <= 0 || u.chill > 0 || Math.max(u.lastHurt, u.lastAct) > this.now - C.restSteps) continue;
        if (this.homeDist(p, u.x, u.y) - u.r > C.radius) continue;
        const top = Math.floor(u.maxHp * C.capPermille / 1000);
        if (u.hp >= top) continue;
        const n = Math.min(top - u.hp, this.healed(u, Math.floor(u.maxHp * C.regenPermille / 1000)), this.piles[u.owner]);
        u.hp += n; this.piles[u.owner] -= n;
      }
    }

    holdFlag() {
      const F = this.R.flag, fx = this.field.flag[0], fy = this.field.flag[1];
      let who = -1;
      for (const u of this.bodies) {
        if ((u.stealth && u.stealth.on) || u.under > 0 || len(u.x - fx, u.y - fy) - u.r > F.radius) continue;
        if (who < 0) who = u.team; else if (who !== u.team) { who = -2; break; }
      }
      this.flagHolder = who;
      if (who >= 0) this.gauge[who]++;
    }

    // 쓰러졌던 병사가 예비대로 다시 온다(다시 뭉치는 눈). 걸려 있던 것은 모두 지운다
    wake(u) {
      this.freshen(u);
      u.hp = Math.floor(u.maxHp * this.players[u.owner].big.p.hpPermille / 1000);
      u.target = -1; u.lastHurt = u.lastAct = -9999; u.hurtT = -9999; u.shotT = -9999; u.locks.fill(0); u.pile = 0; u.pileT = 0; u.gone = false; u.drumBar = 0; u.cd = 0; u.actT = 0; u.ratio = null;
      u.vx = u.vy = 0; u.rp = ''; u.ramT = -1; u.tired = 0; u.tiredNext = false; u.spurT = 0; u.sprayT = 0; u.atk = u.def.attack;
      this.replaceOrder(u, { type: 'idle' });
    }
    revive(p, g) {
      if (g.alive || this.now < g.respawn || this.standing[p.team] === 0) return;
      const at = this.armySide(p) || this.postFor(p) || (g.hero && this.inRing(p)) || p.camp; g.alive = true; g.hp = g.maxHp; g.x = at.x; g.y = at.y;
      this.freshen(g);
      this.replaceOrder(g, { type: 'idle' });
      this.settle(g);
      if (g.hero) { for (let i = 0; i < g.cds.length; i++) g.cds[i] = Math.floor(g.skills[i].cooldown * this.R.skill.startCdPermille / 1000); this.count(g.owner, g.type, 'back', 1); this.ev({ k: 'appear', id: g.id }); }
      this.refreshLive();
    }
    freshen(g) {
      g.vx = g.vy = 0; g.stun = 0; g.immune = 0; g.forced = null;
      g.barb = 0; g.barbT = -1; g.lullWard = 0; g.daredT = -9999; g.daredBy = -1;   // 가시, 자장가, 붙잡힘도 남기지 않는다
      g.pStun = g.pKnock = g.pSlow = g.pChill = g.pPile = g.pReveal = 0; g.slow = 0; g.slowT = 0; g.reveal = 0; g.chill = 0; g.queue.length = 0;
      g.then = null; g.pPull = null; g.pDread = null; g.dreads = []; g.dread = 0; g.dreadN = 0; g.dreadP = null; g.ratio = null; g.biteN = 0; g.drumT = 0; g.snowT = 0; g.tailT = 0; g.mittenT = 0; g.muteT = 0; g.muteBar = 0; g.dug = 0; g.pop = 0; g.trailT = 0; g.coat = 0; g.coatT = 0; g.coatBar = 0; g.spinT = 0; g.bladeT = 0; g.patchT = 0; g.dragTo = -1; g.dragF = null; g.lately = 0; g.pitIn = -1; g.pitSlow = 0; g.air = false; g.job = null; g.act = ''; g.fuse = -1; g.canReturn = false;
    }

    // ───────── 예비대(15.5절) ─────────
    reserveLeft(owner, slot) { return this.units.filter(function (u) { return u.owner === owner && u.inReserve && !u.coming && (slot === undefined || u.slot === slot); }); }
    callReserve(owner, slot, forced, wave) {
      const p = this.players[owner], V = p.waves;
      if (!this.opt.reserve || (!forced && this.now < p.nextCall)) return false;
      const list = this.reserveLeft(owner, slot).filter(function (u) { return wave === undefined || u.wave === wave; });
      if (!list.length) return false;
      for (const u of list) u.coming = true;
      p.lead = -1;
      p.reserveCall.push({ at: this.now + (forced ? 0 : V.arriveDelay), list: list, early: !!forced && this.now < p.nextCall });
      if (forced && this.now < p.nextCall) p.early = 0;   // 전장이 비어 어차피 바로 왔다. 편지로 당긴 것이 아니다
      p.nextCall = this.now + V.callCooldown + p.early; p.early = 0;   // 썰매 편지로 당긴 만큼은 다음 무리에 되돌린다(한 무리만 일찍 온다)
      return true;
    }
    // 다음 무리에 이 칸의 병사를 먼저 부른다. 무리마다의 값과 오는 때는 그대로이고 누가 오는지만 바뀐다. 이미 부른 무리, 영웅, 다시 뭉친 병사는 그대로 둔다
    leadWave(owner, slot) {
      const p = this.players[owner];
      if (!this.opt.reserve || !p || !p.slots[slot]) return false;
      const left = this.reserveLeft(owner).filter(function (u) { return !u.hero && !u.again; }), waves = Array.from(new Set(left.map(function (u) { return u.wave; }))).sort(function (a, b) { return a - b; });
      if (waves.length < 2 || !left.some(function (u) { return u.slot === slot; })) return false;
      const goal = waves.map(function (k) { return left.reduce(function (n, u) { return n + (u.wave === k ? u.price : 0); }, 0); });
      let rest = left.slice().sort(function (a, b) { return (a.slot === slot ? 0 : 1) - (b.slot === slot ? 0 : 1) || a.wave - b.wave || a.id - b.id; });
      const moved = [];
      let want = 0, sum = 0;   // 여기까지 나올 값과 지금까지 넣은 값
      waves.forEach(function (k, i) {
        want += goal[i];
        rest = rest.filter(function (u) { if (i < waves.length - 1 && sum + u.price / 2 > want) return true; moved.push([u, k]); sum += u.price; return false; });
      });
      for (const [u, k] of moved) u.wave = k;
      p.lead = slot;   // 화면이 읽는다. 무리를 부르면 지운다
      this.ev({ k: 'lead', player: owner, slot: slot });
      return true;
    }
    runReserve() {
      const auto = this.opt.autoReserve;
      for (const p of this.players) {
        const left = this.reserveLeft(p.id);
        const empty = !this.bodies.some(function (u) { return u.owner === p.id && !u.hero; });
        if (empty && p.reserveCall.length) { const c = p.reserveCall[0]; if (c.at > this.now) { c.at = this.now; c.early = true; } }   // 전장이 비면 오던 무리가 바로 온다
        else if (left.length && (empty || (auto && this.now >= p.nextCall))) this.callReserve(p.id, undefined, empty, left.reduce(function (m, u) { return Math.min(m, u.wave); }, Infinity));
        const V = p.waves;
        for (const c of p.reserveCall.slice()) {
          if (c.at > this.now) continue;
          p.reserveCall.splice(p.reserveCall.indexOf(c), 1);
          const to = this.whereToJoin(p);
          for (const u of c.list) { if (u.again) this.wake(u); else if (V.latePermille) u.hp = Math.floor(u.maxHp * V.latePermille / 1000); }
          for (const u of c.list) { u.alive = true; u.inReserve = false; u.coming = false; }
          const side = this.armySide(p) || this.postFor(p) || this.rearOf(p) || this.sideDoor(p) || this.inRing(p);
          this.place(c.list, p, null, side);
          this.refreshLive();
          const kinds = this.bySlot(c.list);
          this.ev({ k: 'reserve', player: p.id, n: c.list.length, list: kinds, slot: kinds[0].slot, unit: kinds[0].unit, ids: c.list.map(function (u) { return u.id; }), join: !!to, early: c.early, at: side });
          if (to) this.cmdGo({ type: 'amove', player: p.id, x: to.x, y: to.y }, c.list);
        }
      }
    }
    // 온 무리가 갈 곳. 본대(숨은 스파이와 길잡이를 뺀 유닛)의 가운데쯤에 있는 유닛이 가려는 곳이 캠프에서 멀면 그리로, 아니면 null(캠프에서 기다린다).
    // 캠프가 안전한 원 밖이면 기다리지 않고 원 안으로 들어간다
    whereToJoin(p) {
      const all = this.bodies.filter(function (u) { return u.owner === p.id && !(u.stealth && u.stealth.on); });
      if (all.length) {
        const spots = all.map(function (u) {
          const o = u.order;
          if (o.type === 'move' || o.type === 'amove' || o.type === 'patrol') return { x: o.x, y: o.y };
          return { x: u.x, y: u.y };
        });
        let mx = 0, my = 0, best = null, bd = Infinity;
        for (const s of spots) { mx += s.x / spots.length; my += s.y / spots.length; }
        for (const s of spots) { const d = len(s.x - mx, s.y - my); if (d < bd) { bd = d; best = s; } }
        if (this.homeDist(p, best.x, best.y) > this.R.reserve.joinDist) return best;
      }
      if (!this.opt.storm || this.postFor(p)) return null;
      const s = this.storm(), r = Math.max(0, (s.next ? s.next.r : s.r) - 3), dx = p.camp.x - s.x, dy = p.camp.y - s.y, d = len(dx, dy);
      return d <= r ? null : { x: s.x + dx / d * r, y: s.y + dy / d * r };
    }
    // 본대가 나가 있으면 온 무리가 나올 본대의 뒤. 본대는 나온 무리를 뺀 병사들의 한가운데에 가장 가까운 병사다. 캠프 가까이에 있거나 뒤가 막혔거나 적이 가까우면 null(캠프로 온다)
    rearOf(p) {
      const V = this.R.reserve, c = p.camp, F = this.field, own = this.bodies.filter(function (u) { return u.owner === p.id && !u.hero && !(u.stealth && u.stealth.on); });
      if (!own.length || !V.rearDists.length) return null;
      const m = this.centroid(own), s = this.storm(), safe = this.opt.storm ? (s.next ? s.next.r : s.r) - 3 : Infinity;
      let mid = null, bd = Infinity;
      for (const u of own) { const d = len(u.x - m.x, u.y - m.y); if (d < bd) { bd = d; mid = u; } }
      const d = len(c.x - mid.x, c.y - mid.y), self = this;
      if (d <= V.joinDist) return null;
      for (const r of V.rearDists) {
        const x = mid.x + (c.x - mid.x) / d * Math.min(r, d), y = mid.y + (c.y - mid.y) / d * Math.min(r, d);
        if (x < 4 || y < 4 || x > F.w - 4 || y > F.h - 4 || len(x - s.x, y - s.y) > safe || this.rocks.some(function (o) { return boxDist(o, x, y) < 3; })) continue;
        if (this.bodies.some(function (e) { return e.team !== p.team && len(e.x - x, e.y - y) <= self.R.reserve.rearSafe; })) continue;
        return { x: x, y: y, rear: true };
      }
      return null;
    }
    // 캠프를 적이 차지하고 있으면 온 무리가 나올 옆자리. 둘레에 적이 없고 안전한 원 안이며 우리 부대 쪽에 가까운 곳. 캠프가 괜찮거나 자리가 없으면 null
    sideDoor(p) {
      const V = this.R.reserve, c = p.camp, F = this.field, foes = this.bodies.filter(function (u) { return u.team !== p.team; });
      if (foes.filter(function (e) { return len(e.x - c.x, e.y - c.y) <= V.dangerDist; }).length < V.dangerCount) return null;
      const own = this.bodies.filter(function (u) { return u.team === p.team; }), m = own.length ? this.centroid(own) : c, s = this.storm(), safe = this.opt.storm ? (s.next ? s.next.r : s.r) - 3 : Infinity;
      let best = null, bs = Infinity;
      for (let k = 0; k < V.sideRings; k++) for (const q of DIRS) {
        const r = V.sideMin + k * V.sideStep, x = c.x + q[0] * r, y = c.y + q[1] * r;
        if (x < 4 || y < 4 || x > F.w - 4 || y > F.h - 4 || len(x - s.x, y - s.y) > safe) continue;
        if (this.rocks.some(function (o) { return boxDist(o, x, y) < 3; }) || foes.some(function (e) { return len(e.x - x, e.y - y) <= V.dangerDist; })) continue;
        const score = r + len(x - m.x, y - m.y) * 0.5;
        if (score < bs - 1e-9) { bs = score; best = { x: x, y: y }; }
      }
      return best;
    }
    // 캠프가 눈폭풍에 들었으면 온 무리와 다시 나온 영웅이 설, 원 안에서 캠프에 가장 가까운 곳. 캠프가 안전하거나 자리가 없으면 null
    inRing(p) {
      if (!this.opt.storm) return null;
      const s = this.storm(), r = Math.max(0, (s.next ? s.next.r : s.r) - 3), dx = p.camp.x - s.x, dy = p.camp.y - s.y, d = len(dx, dy), F = this.field;
      if (d <= s.r - 1 || d <= r) return null;
      for (let q = r; q >= 0; q -= 2) for (const [cx, cy] of [[dx, dy], [dx - dy * 0.35, dy + dx * 0.35], [dx + dy * 0.35, dy - dx * 0.35]]) {
        const k = len(cx, cy), x = s.x + cx / k * q, y = s.y + cy / k * q;
        if (x < 4 || y < 4 || x > F.w - 4 || y > F.h - 4 || this.rocks.some(function (o) { return boxDist(o, x, y) < 3; }) || this.bodies.some(function (e) { return e.team !== p.team && len(e.x - x, e.y - y) <= 6; })) continue;
        return { x: x, y: y };
      }
      return null;
    }
    bySlot(list) {
      const out = [];
      for (const u of list) { let r = out.find(function (x) { return x.slot === u.slot; }); if (!r) out.push(r = { slot: u.slot, unit: u.type, count: 0 }); r.count++; }
      return out;
    }
    // 앞으로 올 예비대. 가까운 차례부터
    reserves(owner) {
      const p = this.players[owner], V = p.waves, out = [], b = this;
      if (!this.opt.reserve) return out;
      let wave = 0;
      const row = function (list, wait) { for (const r of b.bySlot(list)) out.push({ wave: wave, slot: r.slot, unit: r.unit, count: r.count, wait: wait }); wave++; };
      for (const c of p.reserveCall) row(c.list, Math.max(0, c.at + 1 - this.now));
      if (!this.opt.autoReserve) return out;
      let wait = Math.max(0, p.nextCall - this.now), late = p.early;   // late: 당겨 온 만큼 그다음 무리에 되돌릴 몫
      const left = b.reserveLeft(owner), last = Array.from(new Set(left.map(function (u) { return u.wave; }))).sort(function (x, y) { return x - y; });
      for (const k of last) { const l = left.filter(function (u) { return u.wave === k; }); if (l.length) { row(l, wait + V.arriveDelay + 1); wait += V.callCooldown + late; late = 0; } }
      return out;
    }

    // ───────── 승패(15.3, 15.4절) ─────────
    // 남은 값 = 살아 있는 유닛과 부르지 않은 예비대의 가격 × 체력 비율
    worth(team) {
      let v = 0;
      for (const u of this.units) if (u.team === team && !u.guide && (u.alive || u.inReserve)) v += u.price * u.hp / u.maxHp;
      return v;
    }
    hasReserve(team) { return this.opt.reserve && this.units.some(function (u) { return u.team === team && u.inReserve && !u.hero; }); }
    // 살아 있거나 부활을 기다리거나 아직 안 온 영웅이 있나(진 까닭을 말할 때)
    heroLeft(team) { return this.units.some(function (u) { return u.hero && u.team === team && (u.alive || u.canReturn || u.inReserve); }); }
    judge() {
      if (this.blasts.length || this.teams < 2) { if (this.now + 1 >= this.opt.matchSteps) this.finish(this.compare(), 'time'); return; }
      const up = [];
      for (let t = 0; t < this.teams; t++) if (this.standing[t] > 0 || this.hasReserve(t)) up.push(t);
      if (up.length === 1) {
        let hero = false;
        for (let t = 0; t < this.teams; t++) if (t !== up[0] && this.heroLeft(t)) hero = true;
        this.finish(up[0], hero ? 'heroOnly' : 'wipe'); return;
      }
      // 셋 이상이 싸울 때 병사를 다 잃은 편은 영웅도 함께 물러난다
      if (up.length > 1) {
        const out = this.bodies.filter(function (u) { return u.hero && u.alive && up.indexOf(u.team) < 0; });
        for (const u of out) this.fall(u, null);
        if (out.length) this.refreshLive();   // 안 그러면 다음 스텝에 또 쓰러진다
      }
      if (up.length === 0) { this.finish(this.compare(), 'both'); return; }
      if (this.opt.flag) for (let t = 0; t < this.teams; t++) if (this.gauge[t] >= this.R.flag.need) { this.finish(t, 'flag'); return; }
      if (this.now + 1 >= this.opt.matchSteps) { this.finish(this.compare(), 'time'); return; }
      for (let t = 0; t < this.teams; t++) this.lastWorth[t] = this.worth(t);
    }
    // 판정 순서: 깃발 게이지(켰을 때) → 남은 값(함께 전멸했으면 바로 앞 스텝의 값) → 상대에게서 빼앗은 값. 다 같으면 비긴다
    compare() {
      const score = [];
      let any = 0;
      for (let t = 0; t < this.teams; t++) any += this.standing[t];
      for (let t = 0; t < this.teams; t++) {
        let took = 0;
        this.players.forEach((p, i) => { if (p.team === t) for (const k of Object.keys(this.stats[i])) took += this.stats[i][k].value; });
        score.push([this.opt.flag ? this.gauge[t] : 0, any ? this.worth(t) : this.lastWorth[t], took]);
      }
      let best = 0, tie = false;
      for (let t = 1; t < this.teams; t++) {
        let c = 0;
        for (let k = 0; k < 3 && c === 0; k++) { const d = score[t][k] - score[best][k]; if (Math.abs(d) > 1e-9) c = d; }
        if (c > 0) { best = t; tie = false; } else if (c === 0) tie = true;
      }
      return tie ? -1 : best;
    }
    finish(winner, reason) {
      let byStorm = false;
      if (reason === 'wipe' || reason === 'heroOnly') for (let t = 0; t < this.teams; t++) if (t !== winner && this.lastFell[t]) byStorm = true;
      this.over = true;
      this.result = { winner: winner, reason: reason, byStorm: byStorm, step: this.now + 1 };
      this.ev({ k: 'end', winner: winner, reason: reason });
    }

    // ───────── 읽기 ─────────
    pose(u) {
      if (!u.alive) return { clip: 'dead', k: 1 };
      const k = u.actDur > 0 ? 1 - u.actT / u.actDur : 1;
      if (u.stun > 0) return { clip: 'stun', k: 1 - u.stun / u.stunLen };
      if (u.under > 0 && u.forced) { const f = u.forced, n = f.p.strike; return f.name === 'borePop' && f.left <= n ? { clip: 'boreOut', k: 1 - f.left / n } : { clip: f.name, k: 1 - f.left / f.total }; }
      if (u.fuse >= 0) return { clip: 'fuse', k: 1 - u.fuse / u.atk.windup };
      if (u.forced && u.forced.air) return { clip: 'skill-air', k: 1 - u.forced.left / u.forced.total };
      if (u.forced && u.forced.kind === 'slide' && u.forced.hits) return { clip: u.forced.name, k: 1 - u.forced.left / u.forced.total };
      if (u.patchT > 0) return { clip: 'patch', k: 1 - u.patchT / u.patchP.dur };
      if (u.spinT > 0) return { clip: 'spin', k: 1 - u.spinT / u.spinP.dur };
      if (u.braceT > 0) return { clip: 'brace', k: 1 - u.braceT / u.braceP.dur };
      if (u.act === 'windup') return { clip: u.actKind + '-windup', k: k };
      if (u.act === 'back') return { clip: u.actKind + '-back', k: k };
      if (u.siege && u.siege.st !== '') {
        const s = u.siege, D = u.def.siege;
        return s.st === 'set' ? { clip: 'deployed', k: 0 } : { clip: s.st, k: 1 - s.t / (s.st === 'pack' ? D.packSteps : D.deploySteps) };
      }
      if (u.rp !== '') return { clip: 'sled-' + u.rp, k: 0 };
      return { clip: len(u.vx, u.vy) <= this.R.move.stopSpeed ? 'idle' : u.stealth && u.winded <= 0 ? 'slide' : 'walk', k: 0, winded: u.winded > 0 };
    }

    // 그 사람 편에게 보이는 것만(5절). own 은 유닛 그대로, 적은 겉으로 보이는 것만 베껴 준다
    // 사람마다 남은 부대의 크기: 서 있는 병사는 값 × 남은 체력, 올 예비대는 제값. 왼쪽 위의 막대가 읽는다
    might() {
      const m = this.players.map(function () { return 0; });
      for (const u of this.units) if (!u.guide && (u.alive || u.inReserve)) m[u.owner] += u.alive ? u.price * u.hp / u.maxHp : u.price;
      return m;
    }

    observe(player) {
      const p = this.players[player], team = p.team, self = this;
      const own = [], allies = [], foes = [];
      for (const u of this.live) {
        if (u.team === team) { if (!u.guide) (u.owner === player ? own : allies).push(u); continue; }
        if (!this.visible(team, u)) continue;
        foes.push({ id: u.id, type: u.type, x: u.x, y: u.y, vx: u.vx, vy: u.vy, r: u.r, hp: u.hp, maxHp: u.maxHp, size: u.body.size, armor: u.body.armor, price: u.price, kind: u.atk.kind, range: u.atk.range, speed: u.body.speed,
          hero: !!u.hero, guide: u.guide, stun: u.stun, immune: u.immune, tired: u.tired, dread: u.dread, dreadN: u.dreadN, brace: u.braceT, coat: u.coat, hill: u.hill, z: u.z, bush: u.bush, w: u.w, line: u.body.line,
          skills: u.skills.length, cast: u.act === 'windup' && u.actKind === 'skill' ? u.actT : 0, beat: u.beat, mute: u.muteBar > this.now });
        for (const h of HOOKS.observe) h(this, u, foes[foes.length - 1]);
      }
      const g = p.guide >= 0 ? this.units[p.guide] : null;
      let rival = 0;
      for (let t = 0; t < this.teams; t++) if (t !== team) rival = Math.max(rival, this.gauge[t]);
      const prints = this.prints.filter(function (f) { return f.team !== team && self.printSeen(team, f) && self.live.some(function (o) { return o.team === team && len(o.x - f.x, o.y - f.y) <= o.body.sight; }); });
      const walls = this.walls.filter(function (w) { return w.team === team || self.seesPoint(team, w.x, w.y); });
      const shells = [];
      for (const s of this.shells) {
        if (s.team === team) shells.push(s);
        else if (s.open || this.seesPoint(team, s.x, s.y)) shells.push({ id: s.id, kind: s.kind, x: s.x, y: s.y, t: s.t, dur: s.dur, rIn: s.rIn, rOut: s.rOut, team: s.team });
      }
      return {
        now: this.now, player: player, team: team, pair: this.players.some(function (o) { return o.id !== player && o.team === team; }), R: this.R, own: own, allies: allies, foes: foes, ghosts: Array.from(this.ghosts[team].values()), guide: g && g.alive ? g : null,
        pits: this.pits.filter(function (o) { return self.pitSeen(team, o); }).map(function (o) { return { id: o.id, kind: o.kind, x: o.x, y: o.y, r: o.r, team: o.team, open: o.open, until: o.until }; }),
        patches: (this.patches || []).filter(function (o) { return o.team !== team && self.seesPoint(team, o.x, o.y); }).map(function (o) { return { id: o.id, kind: o.kind, x: o.x, y: o.y, r: o.r, team: o.team, until: o.until }; }),   // 보이는 적의 장판(불밭·팽이 등)
        heaps: this.heaps.filter(function (o) { return o.team === team || self.seesPoint(team, o.x, o.y); }).map(function (o) { return { id: o.id, x: o.x, y: o.y, r: o.r, team: o.team, until: o.until }; }),
        fences: this.fences.filter(function (o) { return o.team === team || self.seesPoint(team, (o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2); }).map(function (o) { return { id: o.id, x0: o.x0, y0: o.y0, x1: o.x1, y1: o.y1, team: o.team, until: o.until, armAt: o.armAt, left: o.left }; }),
        smokes: this.smokes.map(function (o) { return { id: o.id, x: o.x, y: o.y, r: o.r, team: o.team, until: o.until }; }),
        decoys: this.decoys.filter(function (o) { return o.team === team || self.seesPoint(team, o.x, o.y); }).map(function (o) { return { id: o.id, x: o.x, y: o.y, team: o.team, look: o.look, until: o.until, dread: o.dread, dreadN: o.dreadN, mute: o.muteT, as: o.as }; }),
        rollers: this.rollers.filter(function (o) { return o.team === team || self.seesPoint(team, o.x, o.y); }).map(function (o) { return { id: o.id, x: o.x, y: o.y, dx: o.dx, dy: o.dy, r: o.r, to: o.to, left: o.dist - o.gone, speed: o.speed, team: o.team }; }),
        aims: this.aims().filter(function (a) { return a.team === team || self.foeOf(a.target).team === team; }), reserves: this.reserves(player), slams: this.slams().filter(function (q) { return !q.bore || q.team === team || self.seesPoint(team, q.x, q.y); }), shells: shells, balls: this.balls, walls: walls, prints: prints, items: this.items.map(function (o) { return { id: o.id, kind: o.kind, x: o.x, y: o.y, landAt: o.landAt, goneAt: o.goneAt, take: o.take ? { player: o.take.player, from: o.take.from } : null }; }), storm: this.storm(),
        gauge: { mine: this.gauge[team], foe: rival }, flagOn: this.opt.flag, camp: p.camp, campOpen: this.campOpen(p), posts: this.posts(player).map(function (f) { return { x: f.x, y: f.y }; }), pileLeft: this.piles[player],
        // 깃발: 제 깃발은 어디 있든 안다. 남의 것은 제자리이거나 보일 때만
        banners: this.banners.filter(function (f) { return f.team === team || f.state === 'home' || (f.by >= 0 && self.units[f.by].team === team) || (f.at >= 0 && self.players[f.at].team === team) || self.seesPoint(team, f.x, f.y); }).map(function (f) { return { owner: f.owner, team: f.team, x: f.x, y: f.y, state: f.state, by: f.by, at: f.at, who: f.who, work: f.work, ours: f.at >= 0 && self.players[f.at].team === team }; }),
        foeCamps: this.players.filter(function (o) { return o.team !== team; }).map(function (o) { return o.camp; }), flag: { x: this.field.flag[0], y: this.field.flag[1] },
        field: { w: this.field.w, h: this.field.h }, dust: function () { return self.dust(team); }
      };
    }

    // 눈먼지(5.4절)
    dust(team) {
      const R = this.R, c = R.fog.dustCell, cells = new Map();
      for (const e of this.bodies) {
        if (e.team === team || this.visible(team, e) || (e.stealth && e.stealth.on) || e.dug > 0 || e.under > 0 || this.players[e.owner].big.id === 'sneak') continue;
        let near = false;
        for (const o of this.live) if (o.team === team && len(o.x - e.x, o.y - e.y) - e.r <= o.body.sight + R.vision.dustExtra && (e.hill < 0 || o.hill === e.hill)) { near = true; break; }
        if (!near) continue;
        const i = Math.floor(e.x / c), j = Math.floor(e.y / c), k = j * 1000 + i;
        const d = cells.get(k) || { x: (i + 0.5) * c, y: (j + 0.5) * c, n: 0, fast: false };
        d.n++;
        if (len(e.vx, e.vy) >= R.fog.dustFastSpeed) d.fast = true;
        cells.set(k, d);
      }
      for (const w of this.decoys) {   // 멀리 선 미끼도 눈먼지를 일으킨다
        if (w.team === team || this.seesPoint(team, w.x, w.y) || !this.live.some(function (o) { return o.team === team && len(o.x - w.x, o.y - w.y) - w.as.r <= o.body.sight + R.vision.dustExtra; })) continue;
        const i = Math.floor(w.x / c), j = Math.floor(w.y / c), k = j * 1000 + i, d = cells.get(k) || { x: (i + 0.5) * c, y: (j + 0.5) * c, n: 0, fast: false };
        d.n++; cells.set(k, d);
      }
      return Array.from(cells.values()).map(function (d) { return { x: d.x, y: d.y, size: d.n <= 3 ? 1 : d.n <= 9 ? 2 : 3, fast: d.fast }; });
    }

    // 상태를 숫자 하나로(같은 결과인지 견줄 때)
    hash() {
      let h = 2166136261;
      const f = new Float64Array(1), b = new Int32Array(f.buffer);
      const add = function (v) { f[0] = v; h = Math.imul(h ^ b[0], 16777619); h = Math.imul(h ^ b[1], 16777619); };
      add(this.now);
      for (const p of this.players) add(p.lead);
      for (const u of this.units) { add(u.alive ? 1 : 0); add(u.x); add(u.y); add(u.vx); add(u.vy); add(u.hp); add(u.cd); for (const cd of u.cds) add(cd); add(u.stun); add(u.target); }
      for (const g of this.gauge) add(g);
      for (const f of this.banners) { add(f.x); add(f.y); add(f.by); add(f.at); add(f.who); add(f.work); }
      add(this.shots.length); add(this.shells.length);
      for (const o of this.pits) { add(o.x); add(o.y); add(o.open ? 1 : 0); }
      for (const o of this.rollers) { add(o.x); add(o.y); }
      for (const o of this.heaps) { add(o.x); add(o.y); }
      for (const o of this.fences) { add(o.x0); add(o.y0); add(o.left); }
      for (const o of this.smokes) { add(o.x); add(o.y); add(o.until); }
      for (const o of this.decoys) { add(o.x); add(o.y); }
      for (const o of this.items) { add(o.x); add(o.y); add(o.take ? o.take.from : -1); }
      for (const o of this.snowmen) add(o.hp);
      for (const h of HOOKS.hash) h(this, add);
      return h >>> 0;
    }
  }

  // 같은 설정과 명령 기록으로 다시 돌린다
  function replay(cfg, log, steps) {
    const b = new Battle(cfg);
    let i = 0;
    while (!b.over && b.now < steps) {
      while (i < log.length && log[i].step === b.now) { const c = Object.assign({}, log[i]); delete c.step; b.command(c); i++; }
      b.step();
    }
    return b;
  }

  // 바깥 모듈(진영 등)이 엔진에 끼어드는 문. spec: { skills: {id: 항목}, runes: {id: 항목}, hooks: {이름: 함수}, methods: {이름: 함수}, tribes: [맡는 종족] }
  // 이미 있는 스킬·룬·메서드 id 나 모르는 걸이 이름이면 예외. 걸이 이름과 부르는 자리는 HOOKS 와 callHooks 를 본다
  function extend(spec) {
    const hooks = spec.hooks || {}, proto = Battle.prototype;
    for (const k of Object.keys(hooks)) if (!HOOKS[k] || typeof hooks[k] !== 'function') throw new Error('없는 걸이입니다: ' + k);
    for (const [table, add, what] of [[SKILLS, spec.skills, '스킬'], [RUNES, spec.runes, '룬'], [proto, spec.methods, '메서드']]) for (const id of Object.keys(add || {})) if (id in table) throw new Error('이미 있는 ' + what + '입니다: ' + id);
    for (const t of spec.tribes || []) if (TRIBES.indexOf(t) < 0 || t === 'snow') throw new Error('맡을 수 없는 종족입니다: ' + t);
    for (const [table, add] of [[SKILLS, spec.skills], [RUNES, spec.runes], [proto, spec.methods]]) Object.assign(table, add || {});
    for (const k of Object.keys(hooks)) HOOKS[k].push(hooks[k]);
    for (const t of spec.tribes || []) MODULES[t] = true;
  }
  const util = { len: len, edge: edge, damage10: damage10, mulberry32: mulberry32, SPS: SPS };

  const api = { extend: extend, util: util, create: function (cfg) { return new Battle(cfg); }, replay: replay, fieldScale: function (field, data) { return fieldScale((data || BASE).RULES, field); }, checkArmy: checkArmy, armyLimits: function (size, data) { return armyLimits((data || BASE).RULES, size); }, choices: choices, factions: factions, modernArmy: modernArmy, badFaction: function (army, data) { return badFaction((data || BASE).RULES, army); }, damage10: damage10, edge: edge, mulberry32: mulberry32, LOCK: LOCK };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SnowBattle = api;
})(typeof window !== 'undefined' ? window : null);
