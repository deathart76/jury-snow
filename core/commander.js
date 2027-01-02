// Jury Snow! 자동 지휘(컴퓨터 상대와 밸런스 시험이 함께 쓴다).
// - 브라우저: core/units.js, core/battle.js 다음에 읽으면 window.SnowCommander. node: require('./core/commander.js')
// - 전장 전체가 아니라 battle.observe(사람) 이 주는 "그 편에게 보이는 것"만 받아 판단하고, 명령 목록을 돌려준다.
// - 시계를 쓰지 않고, 난수는 반응 지연에만 시드로 쓴다. 같은 시드와 같은 관측이면 같은 명령을 낸다.
//
//   const c = SnowCommander.create(player, 'full', { goal: 'center' });
//   매 스텝: if (b.now % c.every === 0) for (const cmd of c.think(b.observe(player))) b.command(cmd);
//
// 수준
//   idle  가만히 서서 자동 교전만
//   amove 어택땅만(balance-targets 의 K0)
//   kite  어택땅 + 병종별 치고 빠지기(K1). 스킬은 안 쓴다
//   full  치고 빠지기 + 집중 공격 + 스킬 + 흩어지기 + 째깍 눈덩이 피하기 + 스파이 + 길잡이 + 물러나 고치기
//   turtle 캠프에서 버티다 눈폭풍에 밀려 안으로만 옮긴다 / runner 싸우지 않고 달아나기만 한다(규칙 시험용)
// goal: 'center' 전장 한가운데로(한 판) / 'duel' 상대 캠프로 곧장(병종 대 병종)
// hunt: 25초 동안 적을 못 보면 찾아 나선다. 끄면 한가운데에서 기다린다
// 반응 지연: 적과 날아오는 것은 지금이 아니라 12~18스텝(400~600ms, 사람의 반응 시간) 전에 본 것으로 판단한다. 자기 유닛과 눈폭풍은 지금 것을 쓴다.
//   판단할 때마다 opts.seed 의 난수로 고른다(엔진의 난수와 따로다). opts.delay: [최소, 최대] 스텝. 0 이면 지금 본 것으로 바로 판단한다
// opts.heroAim: 상대 영웅(자료의 hero)을 다루는 법. 'avoid'(기본, 병사부터 잡고 약해지면 마무리) | 'only'(영웅부터, 비교 시험용)
// opts.off: ['skill','focus',...] 로 full 의 부분을 끌 수 있다(무엇이 값을 하는지 재려고)
(function (root) {
  'use strict';
  const B = (typeof module !== 'undefined' && module.exports) ? require('./battle.js') : root.SnowBattle;

  const KITE = { thrower: 4, sniper: 6, cannon: 5, trapper: 3.5, dogRider: 3.5, rabbitHero: 4.5, fisher: 3 };
  const CLOSE = { melee: 1, explode: 1, sweep: 1, burst: 1 };
  const FRONT = { melee: 1, ram: 1, spray: 1, sweep: 1, burst: 1 };
  const LONG = 7.5;   // 이보다 멀리서 쏘면 뒷줄로 본다(저격수·대포·투석기·새총·투호·홀씨포·풍등)
  const CHASE = 0.3;   // 곧게 쏘는 뒷줄은 물러나며 쏘므로 이만큼은 더 빨라야 쫓아간다. 못 따라잡으면 가다가 맞기만 한다
  const DELAY = [12, 18];
  // 각자 싸우기의 첫 상대. 누구나 꼭 한 명에게만 노려진다.
  // 넷은 가장 가까운 이웃과 서로를 친다(maps.js 의 넷용 맵은 모두 0·1번과 2·3번이 이웃이다). 전진 단추도 가까운 캠프로 가므로 사람이 전진하면 길 가운데에서 바로 만난다.
  // 넷이 모두 "내 다음 번호"를 치면 한 방향으로 돌며 빈집에만 닿아 첫 싸움이 1분 가까이 늦어진다. 셋은 짝을 지을 수 없어 차례로 돈다
  const firstFoe = (me, players, prey) => (players === 4 ? me ^ 1 : (me + 1 + (prey - 1) % (players - 1)) % players);
  const HUNT = 750;   // 이만큼(25초) 적을 못 보면 기다리지 않고 찾아 나선다. 상대가 캠프에서 버텨도 빈 시간이 길지 않게
  const TURNS = [[1, 0], [0.76, 0.65], [0.76, -0.65], [0.17, 0.985], [0.17, -0.985]];   // 깃발 꽂을 자리를 살피는 방향들: 곧장 뒤, 좌우 40도, 80도의 코사인과 사인
  const LEVELS = {
    idle: {}, turtle: {}, runner: {},
    amove: { push: 1, hunt: 1 },
    kite: { push: 1, hunt: 1, kite: 1 },
    full: { push: 1, hunt: 1, kite: 1, focus: 1, skill: 1, spread: 1, dodge: 1, spy: 1, guide: 1, retreat: 1, storm: 1, item: 1, raid: 1, steal: 1 }
  };
  function len(x, y) { return Math.sqrt(x * x + y * y); }
  function dist(a, b) { return len(a.x - b.x, a.y - b.y); }
  function gap(a, b) { return dist(a, b) - a.r - b.r; }
  function mid(list) { let x = 0, y = 0; for (const u of list) { x += u.x; y += u.y; } return { x: x / list.length, y: y / list.length }; }
  // 싸움에서의 값. 멀쩡한 영웅은 잡기 어렵고 다시 나오므로 낮게 보고, 약해지면 제값을 다 쳐서 마무리한다
  const HERO_WEAK = 0.3;
  // 우리 영웅이 물러나는 체력(back)과 다시 나서는 체력(full). 다시 나오는 영웅은 물러나지 않는다(back 0. 같은 부대끼리 384판에서 35% 에 빼는 쪽을 60% 이겼다). 부활하지 않는 영웅은 35~45% 에서 물러나면 자리를 비우는 손해가 더 커서(같은 부대끼리 140판에 56~62판) 늦게 물러나고 덜 찬 채로 나선다
  const HERO_CARE = { back: 0, full: 0.9 }, ONCE_CARE = { back: 0.2, full: 0.6 };
  const WON = 2.5, FEW = 3;   // 부활하지 않는 영웅이 물러나지 않는 때: 보이는 적보다 우리 값이 WON 배 넘게 많거나, 곁을 지킬 병사가 FEW 명도 안 남았거나(영웅만 남으면 진다)
  const HURTS = { bonfire: 1, firebed: 1, trail: 1, mothfire: 1, top: 1, kingTop: 1, thunder: 1 }, OUT_REST = 45;   // 밟고 서 있으면 아픈 적의 장판. 한 번 비켜선 병사는 OUT_REST 스텝 동안 다시 비키지 않는다(불길이 이어지면 춤만 추다 진다)
  const DRUM_NEAR = 5;   // 북치기가 적과 두려는 거리(몸 가장자리에서)
  function healthy(e) { return e.hero && e.hp >= e.maxHp * HERO_WEAK; }
  function val(e) { return healthy(e) ? 100 : e.price; }   // 100: 병사 두셋 값
  function worth(list) { let v = 0; for (const u of list) v += u.price * u.hp / u.maxHp; return v; }
  function ids(list) { return list.map(function (u) { return u.id; }); }
  function nearest(u, list) { let b = null, bd = Infinity; for (const e of list) { const d = dist(u, e); if (d < bd) { bd = d; b = e; } } return b; }

  class Commander {
    constructor(player, level, opts) {
      if (!LEVELS[level]) throw new Error('없는 지휘 수준입니다: ' + level);
      this.player = player; this.level = level;
      this.goalKind = (opts && opts.goal) || 'center';
      this.on = Object.assign({}, LEVELS[level]);
      for (const k of (opts && opts.off) || []) this.on[k] = 0;
      if (this.goalKind === 'duel') this.on.retreat = 0;
      const d = opts && opts.delay !== undefined ? opts.delay : DELAY;
      this.delay = Array.isArray(d) ? d : [d, d];
      this.rand = B.mulberry32(opts && opts.seed !== undefined ? opts.seed : 101 + player);
      this.heroAim = (opts && opts.heroAim) || 'avoid';   // 상대 영웅: 'avoid' 병사부터, 약해지면 마무리 | 'only' 영웅부터(비교 시험용)
      this.heroBack = {}; this.heroSeen = false; this.weakAt = -999; this.dreadAt = -999;
      this.memory = []; this.seenT = -1; this.errand = null;
      this.every = level === 'full' || level === 'kite' ? 3 : 6;
      this.busy = {}; this.fleeing = {}; this.outAt = {};
      this.goal = null; this.started = false; this.contact = 0; this.pushT = -999; this.sweep = 0; this.sweepT = 0; this.huntFrom = -1;
      this.prey = (opts && opts.prey) || 0;   // 셋 넷이 각자 싸울 때 맨 먼저 칠 사람을 정하는 수(1~3, 셋일 때 쓴다). 0 이면 한가운데로 간다
      this.lead = opts && opts.lead >= 0 ? opts.lead : -1; this.leadAt = null;   // 함께 움직일 같은 편 사람의 번호(2대2 에서 사람과 짝이 된 봇). -1 이면 제 갈 길을 간다
      this.home = false; this.homeT = 0; this.trips = 0; this.isSpread = false; this.out = [];
    }

    say(type, list, extra) {
      if (!list.length) return;
      this.out.push(Object.assign({ player: this.player, type: type, units: ids(list) }, extra));
    }
    free(v, u) { return !(this.busy[u.id] > v.now); }
    hold(v, u, n) { this.busy[u.id] = v.now + n; }

    // 조금 전에 본 것으로 바꾼 관측. 한번 본 것보다 옛것으로 되돌아가지는 않는다
    recall(v) {
      if (this.delay[1] <= 0) return v;
      const copy = function (o) { return Object.assign({}, o); };
      this.memory.push({ now: v.now, foes: v.foes, ghosts: v.ghosts.map(copy), shells: v.shells.map(copy), balls: v.balls.map(copy), slams: v.slams, aims: v.aims, walls: v.walls, prints: v.prints, pits: v.pits, rollers: v.rollers });
      const at = v.now - (this.delay[0] + Math.floor(this.rand() * (this.delay[1] - this.delay[0] + 1)));
      let i = 0;
      while (i + 1 < this.memory.length && this.memory[i + 1].now <= Math.max(at, this.seenT)) i++;
      this.memory.splice(0, i);
      const m = this.memory[0];
      this.seenT = m.now;
      return Object.assign({}, v, { foes: m.foes, ghosts: m.ghosts, shells: m.shells, balls: m.balls, slams: m.slams, aims: m.aims, walls: m.walls, prints: m.prints, pits: m.pits, rollers: m.rollers });
    }

    // 상대의 미끼는 진짜 병사로 안다. 드러나기 전에는 가릴 길이 없다
    fooled(v) {
      const fake = (v.decoys || []).filter(function (o) { return o.team !== v.team; });
      if (!fake.length) return v;
      return Object.assign({}, v, { foes: v.foes.concat(fake.map(function (o) { return Object.assign({ id: o.id, x: o.x, y: o.y, vx: 0, vy: 0, guide: false, stun: 0, immune: 0, tired: 0, dread: o.dread, dreadN: o.dreadN, brace: 0, coat: 0, hill: 0, skills: 0, cast: 0, beat: 0, mute: false }, o.as); })) });
    }

    think(now) {
      this.out = [];
      const v = this.recall(this.fooled(now));
      if (!v.own.length) return this.out;
      const foes = v.foes.filter(function (e) { return !e.guide; });
      if (foes.length) this.contact = v.now;
      if (this.level === 'idle') return this.out;
      if (this.level === 'turtle') { this.turtle(v); return this.out; }
      if (this.level === 'runner') { this.runner(v, foes); return this.out; }
      const army = this.on.spy ? v.own.filter(function (u) { return !u.stealth; }) : v.own;
      const spies = this.on.spy ? v.own.filter(function (u) { return u.stealth; }) : [];
      if (this.on.guide && v.guide) this.leadGuide(v, foes, army);
      if (this.on.dodge) this.dodge(v);
      if (this.on.retreat && this.pullBack(v, foes, army)) return this.out;
      if (this.on.storm) this.enterCircle(v, army);
      if (this.on.skill && this.rest(v, foes, army)) return this.out;
      if (this.on.retreat) this.careHero(v, foes, army);
      if (this.on.item && v.items.length) this.fetch(v, foes, army);
      if (army.length) this.push(v, foes, army);
      this.raiding = {};
      if (this.on.raid) this.raid(v, foes, army);
      if (this.on.spread) this.space(v, foes, army);
      if (this.on.skill) { this.drumsBack(v, foes, army); this.skills(v, foes, army); }
      if (this.on.kite) this.kite(v, foes, army);
      if (this.on.focus) { this.focus(v, foes, army); this.melee(v, foes, army); }
      if (spies.length) this.spy(v, foes, spies, army);
      return this.out;
    }

    // 곧 안전한 원의 반지름(좁아지기 5초 전부터는 다음 원을 본다)
    safeR(v) { const s = v.storm; return s.next && v.now >= s.next.from - 150 ? s.next.r : s.r; }

    // 같은 편 사람의 가장 큰 무리 곁에 머문다. 둘 가까이에 적이 있으면 하던 대로 싸운다. 그 사람의 병사가 셋보다 적거나, 45초 동안 한자리에 서 있기만 하면 혼자 간다
    beside(v, foes, army) {
      if (this.lead < 0) return false;
      const lead = this.lead, l = v.allies.filter(function (u) { return u.owner === lead && !u.stealth; });
      if (l.length < 3) return false;
      let core = l[0], most = 0;
      for (const u of l) { const n = l.filter(function (o) { return dist(o, u) < 7; }).length; if (n > most) { most = n; core = u; } }
      core = mid(l.filter(function (o) { return dist(o, core) < 7; }));
      if (!this.leadAt || dist(this.leadAt, core) > 4) this.leadAt = { x: core.x, y: core.y, t: v.now };
      const me = mid(army);
      if (foes.some(function (e) { return dist(e, core) < 16 || dist(e, me) < 14; })) { this.leadAt.t = v.now; return false; }
      if (v.now - this.leadAt.t > 1350) return false;
      this.started = true; this.contact = v.now;   // 곁에 있는 동안은 따로 찾아 나서지 않는다
      if (v.now - this.pushT < 30) return true;
      const gapNow = Math.max(0.1, dist(me, core)), k = Math.min(1, 7 / gapNow), side = { x: core.x + (me.x - core.x) * k, y: core.y + (me.y - core.y) * k };   // 겹쳐 서지 않고 오던 쪽 옆에 선다
      const away = army.filter((u) => this.free(v, u) && !u.job && u.target < 0 && u.stun <= 0 && dist(u, side) > 5 && !(u.order.type === 'amove' && len(u.order.x - side.x, u.order.y - side.y) < 8));
      if (away.length) { this.pushT = v.now; this.goal = side; this.say('amove', away, side); }
      return true;
    }

    // 처음에는 모두 목적지로. 싸움이 끝나 멈춰 선 유닛은 다시 보낸다
    push(v, foes, army) {
      if (this.beside(v, foes, army)) return;
      // 각자 싸우기에서는 저마다 다른 캠프로 간다. 모두 한가운데로 모이면 기다린 사람이 남은 것을 줍기만 해도 이긴다
      const n = v.foeCamps.length, ffa = this.prey && !v.pair && n > 1, first = ffa ? firstFoe(v.player, n + 1, this.prey) : 0, from = first > v.player ? first - 1 : first;
      const camps = ffa ? v.foeCamps.slice(from).concat(v.foeCamps.slice(0, from)) : [v.foeCamps[0]], center = ffa ? camps[0] : v.flag;
      if (!this.started) {
        this.started = true;
        this.goal = this.goalKind === 'duel' ? v.foeCamps[0] : center;
        this.say('amove', army, { x: this.goal.x, y: this.goal.y });
        return;
      }
      if (v.now - this.pushT < 30) return;
      const lazy = army.filter((u) => u.order.type === 'idle' && u.target < 0 && !u.pending && !u.job && !u.repos && this.free(v, u) && u.stun <= 0);
      if (!lazy.length) return;
      let to = null;
      if (foes.length) {
        to = nearest(mid(lazy), foes);
        // 이미 싸울 거리에 있으면 그대로 둔다
        const far = lazy.filter(function (u) { const e = nearest(u, foes); return gap(u, e) > Math.max(1, u.atk.kind === 'heal' || u.type === 'drummer' ? 6 : (u.atk.range || 1)) && !(u.siege && dist(u, v.camp) > 24); });
        if (!far.length) return;
        this.pushT = v.now;
        this.say('amove', far, { x: to.x, y: to.y });
        return;
      }
      if (this.goalKind === 'duel' || (this.on.hunt && v.now - this.contact > HUNT)) {
        const m = mid(army);
        let all = false;   // 새로 나설 때는 가던 병사도 함께 돌린다
        const g = v.ghosts.length ? nearest(m, v.ghosts) : null, dust = g ? null : nearest(m, v.dust());
        if (g || dust) to = g || dust;
        else {
          const r = this.safeR(v) - 2;
          // 네 귀퉁이는 상대 캠프 쪽부터 한 바퀴. 맵의 왼쪽 위부터 돌면 선 자리에 따라 유리함이 갈린다
          const ex = v.foeCamps[0].x - v.flag.x, ey = v.foeCamps[0].y - v.flag.y, W = v.field.w * 0.3, H = v.field.h * 0.3;
          const turn = [[-W, -H], [W, -H], [W, H], [-W, H]].map(function (q) { const far = q[0] * ex + q[1] * ey > 0, side = q[0] * ey - q[1] * ex; return { x: v.field.w / 2 + q[0], y: v.field.h / 2 + q[1], far: far, key: far ? side : -side }; })
            .sort(function (a, b) { return a.far === b.far ? a.key - b.key : a.far ? -1 : 1; });
          const spots = camps.concat(v.flag, turn, v.camp)
            .filter(function (p) { return dist(p, v.flag) <= r || p === v.flag; });
          // 새로 찾아 나설 때는 늘 상대 캠프부터 본다. 한 곳에 닿았거나, 길이 막혀 30초 넘게 못 닿으면 다음 자리로
          if (this.goalKind !== 'duel' && this.huntFrom !== this.contact) { this.huntFrom = this.contact; this.sweep = ffa ? this.sweep + 1 : 0; this.sweepT = v.now; all = true; }
          else if (lazy.length * 2 >= army.length && (dist(m, this.goal) < 5 || (this.goalKind !== 'duel' && v.now - this.sweepT > 900))) { this.sweep++; this.sweepT = v.now; }
          to = this.goal = spots[this.sweep % spots.length];
          if (all) { this.pushT = v.now; this.say('amove', army.filter((u) => this.free(v, u) && !u.job && u.target < 0), { x: to.x, y: to.y }); return; }
        }
      } else {
        to = this.goal = center;
        const far = lazy.filter(function (u) { return dist(u, to) > 6; });
        if (!far.length) return;
        this.pushT = v.now;
        this.say('amove', far, { x: to.x, y: to.y });
        return;
      }
      this.pushT = v.now;
      this.say('amove', lazy, { x: to.x, y: to.y });
    }

    // 원 밖이거나 곧 밖이 될 유닛을 안으로 옮긴다
    enterCircle(v, list) {
      const r = this.safeR(v), c = v.flag;
      for (const u of list) {
        const d = dist(u, c);
        if (d <= Math.max(0.5, r - 0.3) || !this.free(v, u) || r < 1.5) continue;
        const k = Math.max(0, r - 2) / d;
        this.say('move', [u], { x: c.x + (u.x - c.x) * k, y: c.y + (u.y - c.y) * k });
        this.hold(v, u, 15);
      }
    }

    // 맵 아이템: 다섯 넘게 모인 무리가 12초 안에 닿고 적이 더 가깝지 않으면 한가한 한 명만 보낸다. 싸우는 중이면 안 보낸다.
    // 나선 병사는 끝까지 간다. 적이 선물에 먼저 닿겠거나 곁(5칸)에 오면 그 선물은 포기한다
    fetch(v, foes, army) {
      const it = v.items[0], late = Math.max(0, it.landAt - v.now) / 30, near = foes.length ? nearest(it, foes) : null;
      const beaten = function (u) { return near && dist(near, it) < dist(u, it); };
      if (!this.errand || this.errand.item !== it.id) {
        const calm = army.filter(function (u) { const t = dist(u, it) / u.def.body.speed; return !u.hero && !u.siege && u.stun <= 0 && !u.job && u.target < 0 && u.act === '' && t <= 12 && t >= late - 3; });
        if (!calm.length) return;
        calm.sort(function (a, b) { return dist(a, it) - dist(b, it) || a.id - b.id; });
        const head = calm[0];
        if (beaten(head) || foes.length && dist(nearest(head, foes), head) < 9) return;
        if (army.filter(function (u) { return dist(u, head) < 8; }).length <= 5) return;
        this.errand = { item: it.id, id: head.id };
      }
      const id = this.errand.id, u = army.find(function (o) { return o.id === id; });
      if (!u) return;
      if (beaten(u) || foes.length && dist(nearest(u, foes), u) < 5) { this.errand.id = -1; return; }
      if (dist(u, it) - u.r > 0.6) this.say('move', [u], { x: it.x, y: it.y });
      this.hold(v, u, 24);
    }

    // ── 치고 빠지기 ──
    // 북치기는 북이 닿는 거리(10칸)에서 줄 뒤에 선다. 어택땅으로 함께 걸으면 앞줄에 섞여 먼저 쓰러진다
    drumsBack(v, foes, army) {
      const troops = army.filter(function (u) { return u.type !== 'drummer' && u.atk.kind !== 'heal'; });
      if (!foes.length || troops.length < 4) return;
      for (const u of army) {
        if (u.type !== 'drummer' || u.stun > 0 || u.act === 'windup' || u.job || !this.free(v, u)) continue;
        const e = nearest(u, foes), d = gap(u, e);
        if (d > DRUM_NEAR + 1.5) continue;
        if (d < DRUM_NEAR) {
          const k = dist(u, e) || 1, to = this.inside(v, u, u.x + (u.x - e.x) / k * 3, u.y + (u.y - e.y) / k * 3);
          if (to) { this.say('move', [u], to); this.hold(v, u, 12); continue; }
        }
        if (u.order.type !== 'idle') { this.say('stop', [u]); this.hold(v, u, 6); }
      }
    }
    // ── 뒷줄 노리기: 우리보다 훨씬 멀리서 쏘는 적이 많으면, 세워 두고 맞지 말고 가장 가까운 것부터 덮친다 ──
    raid(v, foes, army) {
      const far = foes.filter(function (e) { return !e.hero && e.range >= LONG; });
      if (!far.length || worth(far) < worth(foes) * 0.15 || worth(far) <= worth(army.filter(function (u) { return u.atk.range >= LONG; }))) return;
      const able = army.filter((u) => !u.hero && u.type !== 'drummer' && u.atk.damage > 0 && u.atk.kind !== 'heal' && u.atk.range < LONG && !u.job && u.stun <= 0 && this.free(v, u));
      this.mixed = this.mixed || able.some(function (u) { return !CLOSE[u.atk.kind]; });
      if (!this.mixed || !able.length) return;   // 처음부터 붙어 싸우는 병사뿐이면 이미 다가가는 중이다. 앞줄을 지나쳐 가면 오히려 진다
      const t = far.find((e) => e.id === this.raidId) || nearest(mid(able), far);
      // 못 따라잡을 병사는 안 간다. 포탄 앞에 몰려가면 함께 맞으므로 그때는 붙어 싸우는 병사만 간다
      const men = able.filter(function (u) { return t.kind === 'lob' ? CLOSE[u.atk.kind] && u.def.body.speed >= t.speed : u.def.body.speed >= t.speed + CHASE; });
      if (!men.length) return;
      this.raidId = t.id;
      for (const u of men) this.raiding[u.id] = true;
      this.say('attack', men.filter(function (u) { return u.act === '' && !(u.order.type === 'attack' && u.order.target === t.id); }), { target: t.id });
    }

    kite(v, foes, army) {
      // 우리 앞줄이 더 가까이서 맞붙고 있는 적에게서는 물러나지 않는다(앞줄만 두고 빠지면 진다)
      const front = army.filter(function (u) { return FRONT[u.atk.kind]; });
      const near = foes.filter(function (e) { return CLOSE[e.kind] && !front.some(function (u) { return gap(u, e) < 1.5; }); });
      for (const u of army) {
        if (this.raiding[u.id] || u.stun > 0 || u.job || (u.act === 'windup' && !u.atk.moving)) continue;
        const heal = u.atk.kind === 'heal';
        const kite = KITE[u.type] || u.atk.kite;   // 표에 있으면 표가 먼저, 없으면 병종 자료의 공격에 적은 kite
        if (!kite && !heal) continue;
        const lim = kite || 4;
        const e = near.length ? nearest(u, near) : null;
        const danger = e && gap(u, e) <= lim && (!heal || v.now - u.lastHurt < 15);
        const wait = u.type === 'cannon' || heal || u.atk.moving || u.cd > 7;
        if (danger && wait) {
          if (!this.free(v, u)) continue;
          let dx = 0, dy = 0;
          for (const o of near) { const d = dist(u, o); if (d < lim + 2 && d > 0.01) { dx += (u.x - o.x) / (d * d); dy += (u.y - o.y) / (d * d); } }
          const s = len(dx, dy);
          if (s < 1e-6) continue;
          const to = this.inside(v, u, u.x + dx / s * 3, u.y + dy / s * 3);
          if (!to) continue;
          this.say('move', [u], to);
          this.fleeing[u.id] = true;
          this.hold(v, u, 6);
          continue;
        }
        if (!this.fleeing[u.id]) continue;
        if (u.cd > 4 && danger) continue;
        this.fleeing[u.id] = false;
        this.say('stop', [u]);
        this.busy[u.id] = 0;
      }
    }
    // 맵과 안전한 원 안쪽으로 당긴다. 갈 데가 없으면 null
    inside(v, u, x, y) {
      const m = 1, c = v.flag, r = Math.max(1, v.storm.r - 1);
      x = Math.min(v.field.w - m, Math.max(m, x)); y = Math.min(v.field.h - m, Math.max(m, y));
      const d = len(x - c.x, y - c.y);
      if (d > r) { x = c.x + (x - c.x) * r / d; y = c.y + (y - c.y) * r / d; }
      return len(x - u.x, y - u.y) < 0.8 ? null : { x: x, y: y };
    }

    // ── 집중 공격: 쏠 준비가 된 원거리가 낭비 없이 하나씩 쓰러뜨린다 ──
    // 붙어 싸우는 병종이 멀쩡한 영웅을 붙들고 있으면 옆의 병사로 돌린다('only' 면 거꾸로)
    melee(v, foes, army) {
      const only = this.heroAim === 'only', hero = foes.find(function (e) { return e.hero; });
      if (!hero) return;
      for (const u of army) {
        if (this.raiding[u.id] || !CLOSE[u.atk.kind] || u.act !== '' || u.job || u.stun > 0 || !this.free(v, u) || u.order.type === 'move') continue;
        if (only) { if (gap(u, hero) < 8 && !(u.order.type === 'attack' && u.order.target === hero.id)) this.say('attack', [u], { target: hero.id }); continue; }
        const at = foes.find(function (e) { return e.id === u.target; });
        if (!at || !healthy(at)) continue;
        const near = foes.filter(function (e) { return !healthy(e) && gap(u, e) < 3; });
        if (near.length) this.say('attack', [u], { target: nearest(u, near).id });
      }
    }
    // 우리 영웅: 체력이 적으면 캠프로 물러나 고치고, 고칠 곳이 없으면 적에게서 떨어져 뒤에 선다
    careHero(v, foes, army) {
      for (const u of army) {
        if (!u.hero || u.job || (u.forced && u.forced.air)) continue;
        const near = foes.filter(function (e) { return dist(e, u) < 9; });
        // 약점 고드름이 겨누면, 다 겨누기 전에 사거리를 벗어날 수 있을 때만 물러난다
        const aim = v.aims.find(function (a) { return a.target === u.id && a.skill === 'weakIcicle'; });
        if (aim && this.free(v, u)) {
          const d = dist(u, aim) || 1, step = u.def.body.speed * aim.t / 30;
          const to = d + step > aim.range + 0.5 + u.r + 0.4 ? this.inside(v, u, u.x + (u.x - aim.x) / d * (step + 1), u.y + (u.y - aim.y) / d * (step + 1)) : null;
          if (to) { this.say('move', [u], to); this.hold(v, u, aim.t + 2); continue; }
        }
        // 기가 두 겹 넘게 꺾인 동안에는 적이 붙어 있으면 뒤로 빠져 있는다
        if (u.dreadN > 1 && u.dread > 30 && near.length > 1 && this.free(v, u)) {
          const c = mid(near), d = dist(u, c) || 1, to = this.inside(v, u, u.x + (u.x - c.x) / d * 4, u.y + (u.y - c.y) / d * 4);
          if (to) { this.say('move', [u], to); this.hold(v, u, 20); continue; }
        }
        const nest = this.nest(v, u, v.R.storm.stages[0].from - 300), heal = v.pileLeft > 0 && !!nest;
        const care = u.def.noReturn ? ONCE_CARE : HERO_CARE;
        if (u.hp < u.maxHp * care.back) this.heroBack[u.id] = true;
        if (u.def.noReturn && (army.length <= FEW || (foes.length && worth(army) > worth(foes) * WON))) this.heroBack[u.id] = false;
        if (!this.heroBack[u.id]) continue;
        if (u.hp >= u.maxHp * Math.min(care.full, v.R.camp.capPermille / 1000 - 0.02) || (!heal && !near.length)) { this.heroBack[u.id] = false; continue; }
        if (heal) {
          const wing = dist(u, nest) > 8 && !u.job && u.stun <= 0 && u.skills.find(function (k, i) { return k.bot && k.bot.travel && u.cds[i] <= 0; });   // 단숨에 멀리 가는 스킬이 있으면 그것으로 빠진다
          if (wing) this.say('skill', [u], { skill: wing.id, x: nest.x, y: nest.y });
          else if (dist(u, nest) > 2 && u.order.type !== 'move') this.say('move', [u], { x: nest.x, y: nest.y });
          this.hold(v, u, 6); continue;
        }
        const c = mid(near), d = dist(u, c) || 1;
        this.say('move', [u], { x: u.x + (u.x - c.x) / d * 4, y: u.y + (u.y - c.y) / d * 4 });
        this.hold(v, u, 20);
      }
    }

    focus(v, foes, army) {
      if (!foes.length) return;
      const booked = {};
      const dmg = function (u, e) { return B.damage10(v.R, u.atk.damage, u.atk.dtype, e.size, e.armor, 0, false, 1, 1); };
      const guns = army.filter(function (u) { return u.atk.kind === 'direct' && u.atk.acquire > 0; });
      for (const u of guns) if (u.act === 'windup' && u.actKind === 'atk') { const e = foes.find(function (f) { return f.id === u.actTarget; }); if (e) booked[e.id] = (booked[e.id] || 0) + dmg(u, e); }
      for (const u of guns) {
        if (this.raiding[u.id] || u.act !== '' || u.cd > 3 || u.stun > 0 || u.job || this.fleeing[u.id] || !this.free(v, u) || u.order.type === 'move') continue;
        let best = null, bs = 0;
        for (const e of foes) {
          if (gap(u, e) > u.atk.range) continue;
          const left = e.hp - (booked[e.id] || 0);
          if (left <= 0) continue;
          const s = Math.min(dmg(u, e), left) / e.maxHp * (this.heroAim === 'only' ? (e.hero ? 1e6 : e.price) : val(e)) * (1 + 2 * (1 - left / e.maxHp));
          if (s > bs + 1e-9) { bs = s; best = e; }
        }
        if (!best) { if (u.order.type === 'attack') { this.say('stop', [u]); } continue; }
        booked[best.id] = (booked[best.id] || 0) + dmg(u, best);
        if (u.order.type === 'attack' && u.order.target === best.id) continue;
        this.say('attack', [u], { target: best.id });
      }
    }

    // ── 흩어지기: 포탄이나 폭죽이 보이면 ──
    space(v, foes, army) {
      if (!foes.length || this.isSpread) return;
      let boom = 0;
      for (const e of foes) if (e.kind === 'lob' || e.kind === 'explode') boom += e.price;
      const all = foes.reduce(function (s, e) { return s + e.price; }, 0);
      if (boom < all * 0.3 || boom < 90) return;
      const list = army.filter(function (u) { return u.atk.kind === 'direct' || u.atk.kind === 'heal'; });
      if (list.length < 4) return;
      this.isSpread = true;
      this.say('spread', list);
    }

    // ── 째깍 눈덩이와 큰 눈뭉치 피하기. 알아채고 움직이는 데 1초 남짓 걸린다고 본다 ──
    dodge(v) {
      const zones = [], late = this.delay[1] > 0 ? 0 : 1;   // 반응 지연이 켜져 있으면 이미 늦게 본 것이라 더 기다리지 않는다
      for (const b of v.balls) if (b.dur - b.t >= 36 * late) zones.push(b);
      for (const s of v.shells) if ((s.kind === 'bigBall' || ((s.kind === 'boulder' || s.kind === 'bigBoulder') && s.team !== v.team)) && s.dur - s.t >= 15 * late) zones.push(s);
      for (const s of v.slams) if (s.team !== v.team) zones.push(Object.assign({ slam: true }, s));
      for (const o of v.rollers) if (o.team !== v.team) this.sidestep(v, o);
      this.leaveFire(v);
      if (!zones.length) return;
      zones.sort(function (a, b) { return (a.team === v.team ? 1 : 0) - (b.team === v.team ? 1 : 0); });   // 상대 것부터. 생긴 차례로 보면 첫 사람과 둘째 사람이 다르게 피한다
      for (const u of v.own) {
        if (u.job && u.stealth) continue;
        for (const z of zones) {
          let need = z.rOut + u.r + 0.3;
          const d = dist(u, z);
          if (d >= need) continue;
          if (z.slam) {   // 넓어서 다 못 벗어나면 한가운데만이라도 벗어나고, 그것도 안 되면 하던 싸움을 계속한다
            const can = d + u.def.body.speed * z.t / 30;
            if (can < need) need = z.rIn + u.r + 0.1;
            if (d >= need || can < need) continue;
          }
          if (!this.free(v, u)) break;
          // 한가운데에 서 있으면 우리 캠프 쪽으로 피한다. 늘 한쪽(+x)으로 피하면 왼쪽 부대만 적진으로 뛰어들어 진다(거울 대전 42%)
          const c = d > 0.05 ? null : dist(v.camp, z) > 0.05 ? v.camp : v.flag, k = 1 / Math.max(0.05, c ? dist(c, z) : d), from = c || u;
          this.say('move', [u], { x: z.x + (from.x - z.x) * k * (need + 0.4), y: z.y + (from.y - z.y) * k * (need + 0.4) });
          this.hold(v, u, Math.min(40, z.t + 3));
          break;
        }
      }
    }

    // 밟고 선 적의 불밭·팽이·번개구름에서 가까운 가장자리로 비켜선다. 던지는 병사만: 뿌리내린 병사는 뽑고 나가는 손해가 더 크고, 근접 병사는 싸우던 자리를 잃는다
    leaveFire(v) {
      const hot = (v.patches || []).filter(function (z) { return HURTS[z.kind]; });
      if (!hot.length) return;
      for (const u of v.own) {
        if (u.guide || u.rooted || u.job || !(u.atk.range > 2) || u.act === 'windup' || v.now < (this.outAt[u.id] || 0) || !this.free(v, u)) continue;
        const z = nearest(u, hot), d = dist(u, z), need = z.r + u.r + 0.2;
        if (d >= need) continue;
        const c = d > 0.05 ? u : v.camp, k = need / Math.max(0.05, dist(c, z));
        this.say('move', [u], { x: z.x + (c.x - z.x) * k, y: z.y + (c.y - z.y) * k });
        this.hold(v, u, Math.min(20, Math.ceil((need - d) / Math.max(0.5, u.def.body.speed) * 30) + 2)); this.outAt[u.id] = v.now + OUT_REST;
      }
    }

    // 구르는 눈덩이가 지나갈 길에서 옆으로 비킨다
    sidestep(v, o) {
      for (const u of v.own) {
        const x = u.x - o.x, y = u.y - o.y, a = x * o.dx + y * o.dy, b = y * o.dx - x * o.dy, need = o.to + u.r + 0.3;
        if (a < 0 || a > o.left + 1 || Math.abs(b) >= need || !this.free(v, u) || (u.job && u.stealth)) continue;
        const k = (b < 0 ? -1 : 1) * (need + 0.3 - Math.abs(b));
        this.say('move', [u], { x: u.x - o.dy * k, y: u.y + o.dx * k });
        this.hold(v, u, 15);
      }
    }

    // 쉬러 갈 내 진영: 빼앗기지 않은 캠프와 꽂은 깃발 가운데 눈폭풍에 안전하고 가장 가까운 곳. 없으면 null
    nest(v, u, until) {
      const s = v.storm, l = v.posts.filter(function (f) { return dist(f, s) < (s.next ? s.next.r : s.r) - 3; });
      if (v.campOpen && (!s.next ? s.r > dist(v.camp, v.flag) + 2 : v.now < until)) l.push(v.camp);
      return l.length ? nearest(u, l) : null;
    }

    // ── 물러나 고치기: 지고 있고 내 진영이 아직 안전할 때 ──
    pullBack(v, foes, army) {
      const pile = v.pileLeft > 0;
      const time = v.R.storm.stages[0].from;
      const camp = army.length ? this.nest(v, mid(army), time - 300) : null, campSafe = !!camp;
      if (this.home) {
        const hurt = army.filter(function (u) { return u.hp * 1000 < u.maxHp * (v.R.camp.capPermille - 10); });
        const close = camp ? foes.filter(function (e) { return dist(e, camp) < 9; }) : [];
        const danger = v.gauge.foe > v.R.flag.need * 0.6 && v.flagOn;
        if (close.length || !hurt.length || !pile || !campSafe || danger || v.now - this.homeT > HUNT) {
          this.home = false; this.contact = v.now - HUNT + 450; this.goal = v.flag;   // 15초 안에 못 만나면 찾아 나선다
          const to = close.length ? nearest(camp, close) : v.flag;
          this.say('amove', v.own, { x: to.x, y: to.y });
        }
        return true;
      }
      if (!pile || !campSafe || this.trips >= 2 || !foes.length || !army.length) return false;
      if (v.flagOn && v.gauge.foe > v.R.flag.need * 0.5) return false;
      const c = mid(army);
      const around = foes.filter(function (e) { return dist(e, c) < 14; });
      let hp = 0, max = 0;
      for (const u of army) { hp += u.hp; max += u.maxHp; }
      if (hp > max * 0.65 || worth(army) > worth(around) * 0.7 || army.length < 4) return false;
      this.home = true; this.homeT = v.now; this.trips++; this.fleeing = {}; this.isSpread = false;
      this.say('move', v.own, { x: camp.x, y: camp.y });
      return true;
    }

    // 작은 눈더미: 싸움이 끊긴 틈에 다친 병사가 많으면 그 자리에 놓고 잠깐 쉰다
    rest(v, foes, army) {
      const c = army.length ? mid(army) : null;
      if (!c || foes.some(function (e) { return dist(e, c) < 13; })) { this.heap = null; return false; }
      if (this.heap) {
        if (v.now < this.heap.until && army.some(function (u) { return u.hp < u.maxHp * 0.85; })) return true;
        this.heap = null;
        return false;
      }
      const all = army.filter(function (u) { return u.type === 'healer' && u.skills.some(function (k, i) { return k.id === 'snowHeap' && u.cds[i] <= 0; }) && !u.job; });
      if (!all.length || army.filter(function (u) { return u.hp < u.maxHp * 0.7; }).length < Math.max(3, army.length * 0.3)) return false;
      const sk = all[0].skills.find(function (k) { return k.id === 'snowHeap'; });
      this.heap = { x: c.x, y: c.y, until: v.now + sk.windup + sk.p.life };
      this.say('amove', army, { x: c.x, y: c.y });
      this.say('skill', all.slice(0, 1), { skill: 'snowHeap', x: c.x, y: c.y });
      return true;
    }

    // ── 스킬 ──
    skills(v, foes, army) {
      // 눈 뭉쳐 붙이기: 다친 영웅이 한숨 돌린 틈에
      for (const u of army) if (u.hero && u.hp < u.maxHp * 0.75 && !u.job && u.stun <= 0 && u.act === '' && v.now - u.lastHurt > 45 && !foes.some(function (e) { return gap(u, e) < 7; }) && u.skills.some(function (k, i) { return k.id === 'patchUp' && u.cds[i] <= 0; })) this.say('skill', [u], { skill: 'patchUp' });
      if (!foes.length) return;
      const by = {};
      for (const u of army) if (u.skills.length && !u.job && u.stun <= 0 && u.fuse < 0 && !(u.act === 'windup' && u.actKind === 'skill') && this.free(v, u)) for (let i = 0; i < u.skills.length; i++) if (u.cds[i] <= 0) (by[u.skills[i].id] = by[u.skills[i].id] || []).push(u);
      const at = function (u) { const e = nearest(u, foes); return gap(u, e); };
      const cast = (id, list, extra, min) => { if (list.length >= (min || 1)) this.say('skill', list, Object.assign({ skill: id }, extra)); };
      const ranks = army.length;
      if (by.packed) cast('packed', by.packed.filter(function (u) { return at(u) <= 6; }), {}, Math.min(4, Math.ceil(ranks / 5)));
      if (by.shovelSlide) cast('shovelSlide', by.shovelSlide.filter(function (u) { const d = at(u); return u.target >= 0 && d > 1 && d < 4.3; }));
      if (by.blizzard) cast('blizzard', by.blizzard.filter(function (u) { return foes.filter(function (e) { return gap(u, e) < 4; }).length >= 2; }));
      if (by.spur) cast('spur', by.spur.filter(function (u) { const d = at(u); return u.rp === '' && u.tired <= 0 && u.ramT < 0 && d > 4 && d < 12; }));
      if (by.lightFuse) cast('lightFuse', by.lightFuse.filter(function (u) { return u.hp < u.maxHp * 0.5 && foes.filter(function (e) { return gap(u, e) < 0.7; }).length >= 1; }));
      if (by.bigIcicle) {
        let best = null, bs = 0;
        for (const e of foes) if (e.size !== 'S' && e.hp > 250) { const s = val(e) * (e.size === 'L' ? 1.4 : 1); if (s > bs && by.bigIcicle.some(function (u) { return gap(u, e) < 11; })) { bs = s; best = e; } }
        if (best) cast('bigIcicle', by.bigIcicle.filter(function (u) { return gap(u, best) < 11; }), { target: best.id });
      }
      // 영웅을 잡는 스킬은 영웅을 위해 아낀다. 영웅을 본 적이 없으면 큰 적에게 쓴다
      const hero = foes.find(function (e) { return e.hero; });
      if (hero) this.heroSeen = true;
      const prey = (list, reach) => {
        if (hero) return list.some(function (u) { return gap(u, hero) < reach; }) ? hero : null;
        if (this.heroSeen) return null;
        let best = null, bs = 0;
        for (const e of foes) if (e.hp > 800) { const s = e.price * (e.size === 'L' ? 1.4 : 1); if (s > bs && list.some(function (u) { return gap(u, e) < reach; })) { bs = s; best = e; } }
        return best;
      };
      if (by.weakIcicle && !(v.now - this.weakAt < 32)) {   // 추가 피해가 1초에 한 번뿐이라 한 명씩 이어 쏜다
        const deep = by.weakIcicle[0].def.skills.find(function (k) { return k.id === 'weakIcicle'; }).range - 1.5, t = prey(by.weakIcicle, deep);   // 사거리 끝에서 쏘면 물러나는 것만으로 빗나간다
        if (t) { cast('weakIcicle', by.weakIcicle.filter(function (u) { return gap(u, t) < deep; }).slice(0, 1), { target: t.id }); this.weakAt = v.now; }
      }
      // 기 꺾는 북: 첫 겹은 저절로 걸린다(엔진의 자동). 영웅이 닿거나 적이 많이 몰렸으면 손으로 더 쌓는다
      if (by.dreadDrum && !(v.now - this.dreadAt < 40)) {
        const p = by.dreadDrum[0].skills.find(function (k) { return k.id === 'dreadDrum'; }).p;
        const drums = by.dreadDrum.filter(function (u) { return !(u.beat > 0); }).map(function (u) {
          return { u: u, n: foes.reduce(function (n, e) { return n + (dist(e, u) - e.r > p.radius || e.dreadN >= p.max ? 0 : e.hero ? 12 : 1); }, 0) };
        }).sort(function (a, b) { return b.n - a.n || a.u.id - b.u.id; });
        if (drums.length && drums[0].n >= 12) { cast('dreadDrum', [drums[0].u]); this.dreadAt = v.now; }
      }
      // 엇박 북: 상대가 스킬을 준비하거나 가락을 칠 때, 또는 스킬 있는 적이 많이 닿을 때
      if (by.offbeat) {
        const p = by.offbeat[0].skills.find(function (k) { return k.id === 'offbeat'; }).p;
        const best = by.offbeat.filter(function (u) { return !(u.beat > 0); }).map(function (u) {
          return { u: u, n: foes.reduce(function (n, e) { return n + (!e.skills || e.mute || dist(e, u) - e.r > p.radius ? 0 : (e.beat > 30 ? 10 : 0) + (e.cast > p.windup ? 6 : 0) + e.price / 60); }, 0) };
        }).sort(function (a, b) { return b.n - a.n || a.u.id - b.u.id; })[0];
        if (best && best.n >= 14) cast('offbeat', [best.u]);
      }
      if (by.bigBall) {
        const p = this.crowdAt(foes, army, 2.4, by.bigBall, 10);
        if (p && p.value >= 110) cast('bigBall', by.bigBall.filter(function (u) { return dist(u, p) < 10; }), { x: p.x, y: p.y });
      }
      if (by.tripleShot) {
        const p = this.crowdAt(foes, army, 2.6, by.tripleShot, 10);
        if (p && p.value >= 90) cast('tripleShot', by.tripleShot.filter(function (u) { return dist(u, p) < 10; }), { x: p.x, y: p.y });
      }
      // 등바람: 적에게 다가가는 아군이 여럿일 때 적 쪽으로. 바람길 안에 드는 아군이 가장 많은 한 명이 분다
      if (by.tailwind) {
        const p = by.tailwind[0].skills.find(function (k) { return k.id === 'tailwind'; }).p, need = Math.max(3, Math.min(7, Math.ceil(ranks * 0.35)));
        let best = null, bn = 0;
        for (const u of by.tailwind) {
          const e = nearest(u, foes), d = dist(u, e) || 1, dx = (e.x - u.x) / d, dy = (e.y - u.y) / d;
          const n = army.filter(function (o) {
            if (o === u || o.tailT > 0) return false;
            const x = o.x - u.x, y = o.y - u.y, a = x * dx + y * dy, g = at(o);
            return a >= 0 && a <= p.range && Math.abs(y * dx - x * dy) <= p.width / 2 && g > 0.8 && g < 9;
          }).length;
          if (n > bn) { bn = n; best = { u: u, e: e }; }
        }
        if (bn >= need) cast('tailwind', [best.u], { x: best.e.x, y: best.e.y });
      }
      // 눈 나눠 주기: 큰 몸은 저절로 나간다. 그 밖에는 가장 깎인 비싼 병사에게
      if (by.shareSnow) {
        const far = by.shareSnow[0].skills.find(function (k) { return k.id === 'shareSnow'; });
        let best = null, bs = 0;
        for (const o of army) { const s = o.hp < o.maxHp * 0.5 && o.chill <= 0 && o.maxHp - o.hp >= far.p.amount * 10 ? o.price : 0; if (s > bs && by.shareSnow.some(function (u) { return u !== o && u.hp > u.maxHp * 0.5 && dist(u, o) < far.range; })) { bs = s; best = o; } }
        if (best) cast('shareSnow', by.shareSnow.filter(function (u) { return u !== best && u.hp > u.maxHp * 0.5 && dist(u, best) < far.range; }), { x: best.x, y: best.y });
      }
      if (by.earSpin) cast('earSpin', by.earSpin.filter(function (u) { return foes.filter(function (e) { return gap(u, e) < 2.2; }).length >= Math.min(3, foes.length); }));
      if (by.flash) {
        const fp = by.flash[0].skills.find(function (k) { return k.id === 'flash'; }).p, u = by.flash.find(function (u) { return foes.filter(function (e) { return dist(u, e) - e.r < fp.rOut * 0.8 && !(e.stun > 0) && !(e.immune > 0); }).length >= Math.min(5, foes.length); });
        if (u) cast('flash', [u]);
      }
      if (by.tickBoulder) {
        const guns = by.tickBoulder.filter(function (u) { return u.siege.st === 'set'; }), p = guns.length ? this.crowdAt(foes, army, 3.2, guns, 28) : null;
        if (p && p.value >= 150) cast('tickBoulder', guns.filter(function (u) { const d = dist(u, p); return d > 10.5 && d < 28; }).slice(0, 1), { x: p.x, y: p.y });
      }
      // 달려오는 근접의 앞에 구덩이 줄을 깐다
      if (by.throwTrap) {
        const e = foes.filter(function (o) { return CLOSE[o.kind] && by.throwTrap.some(function (u) { const d = gap(u, o); return d > 3 && d < 10; }); });
        if (e.length >= 3) { const t = mid(e), u = nearest(t, by.throwTrap), d = dist(u, t) || 1, k = Math.min(5, d * 0.6) / d; cast('throwTrap', [u], { x: u.x + (t.x - u.x) * k, y: u.y + (t.y - u.y) * k }); }
      }
      // 적에게 붙들린 비싼 아군을 끌어온다
      if (by.lineFence) {
        const e = foes.filter(function (o) { return (CLOSE[o.kind] || o.kind === 'ram') && by.lineFence.some(function (u) { const d = gap(u, o); return d > 3 && d < 8; }); });
        if (e.length >= 2) { const t = mid(e); cast('lineFence', [nearest(t, by.lineFence)], { x: t.x, y: t.y }); }
      }
      if (by.scatter) {
        const guns = by.scatter.filter(function (u) { return u.siege.st === 'set'; }), p = guns.length ? this.crowdAt(foes, army, 4.5, guns, 28) : null;
        if (p && p.value >= 150) cast('scatter', guns.filter(function (u) { const d = dist(u, p); return d > 10.5 && d < 28; }).slice(0, 1), { x: p.x, y: p.y });
      }
      // 물고 끌기: 뒷줄이나 비싼 적을 문 늑대가 우리 쪽으로 빼낸다
      if (by.drag) cast('drag', by.drag.filter(function (u) { return foes.some(function (e) { return gap(u, e) < 0.6 && e.stun <= 0 && e.immune <= 0 && (e.line > 0 || e.price >= 80); }); }).slice(0, 1));
      if (by.rescue) {
        const o = army.filter(function (a) { return a.price >= 60 && a.w <= 6 && a.hp < a.maxHp * 0.45 && foes.some(function (e) { return gap(a, e) < 1.5; }); }).sort(function (a, b) { return b.price - a.price; })[0];
        const u = o && by.rescue.find(function (r) { const d = dist(r, o); return r !== o && d > 3 && d < 8; });
        if (u) cast('rescue', [u], { x: o.x, y: o.y });
      }
      if (by.hardBrake) cast('hardBrake', by.hardBrake.filter(function (u) { return (u.rp === 'run' || u.rp === 'line') && foes.filter(function (e) { return gap(u, e) < 2.5 && (e.x - u.x) * u.fx + (e.y - u.y) * u.fy > 0; }).length >= 3; }));
      if (by.stomp) cast('stomp', by.stomp.filter(function (u) { return foes.filter(function (e) { return gap(u, e) < 2; }).length >= Math.min(3, foes.length); }).slice(0, 1));
      if (by.snowWall) this.wall(v, foes, army, by.snowWall);
      // 2·3차 병종
      if (by.lap) cast('lap', by.lap.filter(function (u) { return at(u) < 5; }));
      if (by.pounce) cast('pounce', by.pounce.filter(function (u) { const d = at(u); return d > 0.8 && d < 3.2; }));
      // 돌격 가락: 여럿이 붙으려 하면 저절로 나간다(엔진의 자동). 남은 병사가 적어 그 수가 안 될 때만 손으로 친다. 받을 병사가 가장 많은 한 명만
      if (by.chargeDrum) {
        const some = Math.max(3, Math.min(8, Math.ceil(ranks * 0.6)));
        const drums = by.chargeDrum.filter(function (u) { return !(u.beat > 0); }).map(function (u) {
          const r = u.skills.find(function (k) { return k.id === 'chargeDrum'; }).p.radius;
          return { u: u, n: army.filter(function (o) { return o !== u && !(o.drumBar > v.now) && dist(o, u) - o.r <= r && foes.some(function (e) { return gap(o, e) <= 8; }); }).length };
        }).sort(function (a, b) { return b.n - a.n || a.u.id - b.u.id; });
        if (drums.length && drums[0].n >= some && !v.own.some(function (u) { return u.act === 'windup' && u.actKind === 'skill' && u.type === 'drummer'; })) cast('chargeDrum', [drums[0].u]);
      }
      if (by.roll) this.line('roll', by.roll, foes, 12, 1.0, 110, null);
      if (by.pierce) this.line('pierce', by.pierce, foes, 11, 0.25, 110, function (e) { return e.size === 'S' ? 0.5 : e.size === 'M' ? 0.75 : 1; });
      if (by.longLine) this.reel(by.longLine, foes);
      if (by.hopSlam) {
        const p = this.crowdAt(foes, [], 4.5, by.hopSlam, 13);
        if (p && p.value >= Math.min(130, ranks * 30)) cast('hopSlam', by.hopSlam.filter(function (u) { return dist(u, p) < 13; }), { x: p.x, y: p.y });
      }
      if (by.ballKick) this.kick(by.ballKick[0], foes);
      if (by.hindKick) {
        const u = by.hindKick[0], e = nearest(u, foes), pals = army.filter(function (o) { return o !== u; });
        if (e && gap(u, e) < 1.6 && !e.immune && !e.guide) {   // 값진 적은 우리 부대 쪽으로, 달라붙은 앞줄은 바깥으로 찬다
          const c = pals.length ? mid(pals) : u, inward = e.line !== 0 && pals.filter(function (o) { return dist(o, u) < 8; }).length >= 6;
          cast('hindKick', [u], inward ? { target: e.id, x: c.x, y: c.y } : { target: e.id, x: e.x + (e.x - c.x), y: e.y + (e.y - c.y) });
        }
      }
      if (by.bigBoulder) {
        const guns = by.bigBoulder.filter(function (u) { return u.siege.st === 'set'; });
        const p = guns.length ? this.crowdAt(foes, army, 3.2, guns, 30) : null;
        if (p && p.value >= 130) cast('bigBoulder', guns.filter(function (u) { const d = dist(u, p); return d > 10 && d < 30; }), { x: p.x, y: p.y });
      }
      // 쓰는 법이 자료에 적힌 스킬(새 진영의 손 스킬). sk.bot = { line: { reach, half, least } }(한 줄로 가장 값진 쪽) 또는 { crowd: { radius, reach, least } }(가장 몰린 자리) 또는 { near: { reach, least } }(닿는 적 하나)
      // crowd.pals 가 있으면 그 반지름(radius) 안에 우리 병사가 그 수만큼 있는 사람만 쓴다(둘레 아군을 돕는 스킬)
      // sk.bot.every 가 있으면 같은 스킬을 그 스텝에 한 번만 쓴다. 병사마다 따로 식는 스킬을 봇만 쉴 새 없이 쓰지 않게, 사람이 한 명씩 겨눠 쓰는 빠르기에 맞춘다
      const used = this.botCast || (this.botCast = {});
      for (const id in by) {
        const sk = by[id][0].skills.find(function (k) { return k.id === id; }), hint = sk && sk.bot;
        if (!hint) continue;
        if (hint.every && used[id] !== undefined && v.now - used[id] < hint.every) continue;
        const n0 = this.out.length;
        if (hint.line) this.line(id, by[id], foes, hint.line.reach, hint.line.half, hint.line.least, null);
        else if (hint.crowd) {
          const c = hint.crowd, p = this.crowdAt(foes, [], c.radius, by[id], c.reach);
          if (p && p.value >= c.least) cast(id, by[id].filter(function (u) { return dist(u, p) < c.reach && (!c.pals || army.filter(function (o) { return o !== u && dist(o, u) - o.r <= c.radius; }).length >= c.pals); }), { x: p.x, y: p.y });
        }
        else if (hint.travel) {   // 단숨에 멀리 가는 스킬: 무리에서 떨어졌으면 무리 한가운데로(합류할 때, 진지에서 나을 만큼 낫고 돌아올 때)
          const u = by[id][0], pals = army.filter(function (o) { return !o.hero && dist(o, v.camp) > 8; }), c = pals.length >= 3 && !(this.heroBack && this.heroBack[u.id]) ? mid(pals) : null;
          if (c && dist(u, c) > hint.travel.far) cast(id, [u], { x: c.x, y: c.y });
        }
        else if (hint.cold) cast(id, by[id].filter(function (u) { return u.slow > 0 || u.chill > 0 || (v.storm && v.storm.r > 0 && dist(u, v.storm) > v.storm.r); }));
        else if (hint.near) {   // 곁의 적 하나를 찍는 스킬: 닿는 적 가운데 가장 값진 쪽
          let who = null, prey = null;
          for (const u of by[id]) for (const e of foes) if (!e.guide && gap(u, e) <= hint.near.reach && (!prey || val(e) > val(prey))) { who = u; prey = e; }
          if (prey && val(prey) >= hint.near.least) cast(id, [who], { target: prey.id });
        }
        if (this.out.length > n0) used[id] = v.now;
      }
    }

    // 한 줄로 가장 값진 방향과 그 자리에 선 병사(굴리기, 꿰뚫는 고드름, 새 진영의 한 줄 스킬). 병사가 많으면 고르게 여덟만 살핀다
    line(id, list, foes, reach, half, least, worthOf) {
      let best = null, by = null, bs = least;
      const step = Math.max(1, Math.ceil(list.length / 8));
      for (let i = 0; i < list.length; i += step) {
        const u = list[i], near = foes.filter(function (e) { return dist(u, e) < reach + half + e.r; });
        for (const t of near) {
          const d = dist(u, t);
          if (d > reach * 0.8 || d < 0.5) continue;
          const dx = (t.x - u.x) / d, dy = (t.y - u.y) / d;
          let s = 0;
          for (const e of near) {
            const x = e.x - u.x, y = e.y - u.y, a = x * dx + y * dy;
            if (a > 0 && a < reach && Math.abs(y * dx - x * dy) <= half * 0.7 + e.r) s += val(e) * (worthOf ? worthOf(e) : 1);
          }
          if (s > bs) { bs = s; best = t; by = u; }
        }
      }
      if (best) this.say('skill', [by], { skill: id, x: best.x, y: best.y });
    }
    // 눈덩이 차기: 앞을 가리는 적이 없는 값진 적에게
    kick(u, foes) {
      let best = null, bs = 0;
      for (const t of foes) {
        const d = dist(u, t);
        if (d > 11 || d < 0.5 || t.guide) continue;
        const dx = (t.x - u.x) / d, dy = (t.y - u.y) / d;
        if (foes.some(function (e) { const x = e.x - u.x, y = e.y - u.y, a = x * dx + y * dy; return e !== t && a > 0 && a < d && Math.abs(y * dx - x * dy) < e.r + 0.4; })) continue;
        const s = val(t) * (t.line === 2 ? 2 : 1) * (d < 7 ? 1.3 : 1);
        if (s > bs) { bs = s; best = { x: t.x + (t.vx || 0) * d / 18, y: t.y + (t.vy || 0) * d / 18 }; }
      }
      if (best) this.say('skill', [u], { skill: 'ballKick', x: best.x, y: best.y });
    }
    // 긴 낚싯줄: 앞을 가리는 적이 없는, 끌 수 있는 뒷줄이나 값진 적
    reel(list, foes) {
      let best = null, bs = 0, by = null;
      for (const u of list) for (const t of foes) {
        const d = dist(u, t);
        if (t.w > 4 || d > 7.5 || d < 2.5) continue;
        const dx = (t.x - u.x) / d, dy = (t.y - u.y) / d;
        if (foes.some(function (e) { const x = e.x - u.x, y = e.y - u.y, a = x * dx + y * dy; return e !== t && a > 0 && a < d && Math.abs(y * dx - x * dy) < e.r + 0.3; })) continue;
        const s = val(t) * (t.line === 2 ? 2 : 1);
        if (s > bs) { bs = s; best = t; by = u; }
      }
      if (best) this.say('skill', [by], { skill: 'longLine', x: best.x, y: best.y });
    }

    // 적이 가장 몰린 자리. 아군이 걸치면 뺀다
    crowdAt(foes, own, r, from, reach) {
      let best = null;
      for (const c of foes) {
        if (len(c.vx, c.vy) > 1 || (from && !from.some(function (u) { return dist(u, c) < reach; }))) continue;
        let sum = 0;
        for (const e of foes) if (dist(e, c) - e.r <= r) sum += val(e) * (dist(e, c) - e.r <= r / 2 ? 1 : 0.5);
        for (const o of own) if (dist(o, c) - o.r <= r) sum -= o.price;
        if (!best || sum > best.value) best = { x: c.x, y: c.y, value: sum };
      }
      return best;
    }

    // 눈벽: 원거리끼리 마주 보면 우리 사수 바로 앞에 세운다(사수는 벽에 붙어 너머로 던진다)
    wall(v, foes, army, shields) {
      const guns = army.filter(function (u) { return u.atk.kind === 'direct'; });
      const theirs = foes.filter(function (e) { return e.kind === 'direct'; });
      if (guns.length < 4 || theirs.length < 4) return;
      const f = mid(theirs);
      let front = guns[0];
      for (const u of guns) if (dist(u, f) < dist(front, f)) front = u;
      const d = dist(front, f);
      if (d < 3 || d > 11) return;
      const x = front.x + (f.x - front.x) / d * 0.95, y = front.y + (f.y - front.y) / d * 0.95;
      if (v.walls.some(function (w) { return len(w.x - x, w.y - y) < 2.5; })) return;
      const s = shields.filter(function (u) { return len(u.x - x, u.y - y) < 5; });
      if (s.length) this.say('skill', s, { skill: 'snowWall', x: x, y: y });
    }

    // ── 스파이: 뭉쳐 선 적 옆에 째깍 눈덩이 ──
    spy(v, foes, spies, army) {
      const seen = foes.concat(v.ghosts.map(function (g) { return { x: g.x, y: g.y, vx: 0, vy: 0, r: 0.45, price: 50 }; }));
      const ready = spies.filter((u) => u.skillCd <= 0 && !u.job && u.stealth.cd <= 0 && u.act === '' && this.free(v, u));
      const rest = spies.filter((u) => !u.job && u.act === '' && u.order.type === 'idle' && this.free(v, u));
      const mine = v.balls.filter(function (b) { return b.owner === v.player; }).length + spies.filter(function (u) { return u.job; }).length;
      // 상대의 째깍 눈덩이 해체
      for (const b of v.balls) {
        if (b.team === v.team || b.t < 40) continue;
        const u = rest.find(function (o) { return dist(o, b) < (b.t - 25) / 30 * 4.5; });
        if (u) { this.say('move', [u], { x: b.x, y: b.y }); this.hold(v, u, b.t); return; }
      }
      if (ready.length && mine < 2 && seen.length) {
        const p = this.crowdAt(seen, army, 3, ready, 24);
        const u = p ? nearest(p, ready) : null;
        const others = v.balls.concat(spies.filter(function (o) { return o.job; }).map(function (o) { return { x: o.job.x, y: o.job.y }; }));
        if (p && p.value >= 80 && !others.some(function (b) { return dist(b, p) < 4.5; })) {
          const d = Math.max(0.01, dist(u, p)), k = Math.min(1, 1.1 / d);
          this.say('skill', [u], { skill: 'tickBall', x: p.x + (u.x - p.x) * k, y: p.y + (u.y - p.y) * k });
          return;
        }
      }
      // 묻을 눈덩이가 쉬는 동안에는 장갑을 훔치러 간다
      for (const u of rest) {
        const i = u.skills.findIndex(function (k) { return k.id === 'mittenGrab'; });
        if (i < 0 || u.cds[i] > 0 || u.skillCd < 90 || !foes.length || !u.stealth.on) continue;
        const near = foes.filter(function (o) { return gap(u, o) <= u.skills[i].p.radius - 0.3; }), worth = near.reduce(function (n, o) { return n + o.price; }, 0);
        if (worth >= 150) { this.say('skill', [u], { skill: 'mittenGrab' }); return; }
        const t = foes.slice().sort(function (a, b) { return b.price - a.price || dist(a, u) - dist(b, u); })[0];
        this.say('move', [u], { x: t.x, y: t.y }); this.hold(v, u, 20); return;
      }
      for (const u of rest) if (this.spyCloud(v, u, foes, army)) return;
      // 평소에는 부대 뒤를 따라다닌다
      const base = army.length ? mid(army) : null;
      const e = foes.length ? nearest(base || spies[0], foes) : v.flag;
      for (const u of rest) {
        if (!base) {   // 스파이만 남았다: 멀리 돌다가 준비되면 다시 묻는다
          if (foes.length && gap(u, nearest(u, foes)) < 9) { const n = nearest(u, foes), d = dist(u, n) || 1; const to = this.inside(v, u, u.x + (u.x - n.x) / d * 5, u.y + (u.y - n.y) / d * 5); if (to) { this.say('move', [u], to); this.hold(v, u, 15); } }
          else if (!foes.length && dist(u, v.flag) > 4) { this.say('move', [u], { x: v.flag.x, y: v.flag.y }); this.hold(v, u, 60); }
          continue;
        }
        const d = dist(base, e) || 1, to = this.inside(v, u, base.x + (base.x - e.x) / d * 3, base.y + (base.y - e.y) / d * 3);
        if (to && dist(u, to) > 3) { this.say('move', [u], to); this.hold(v, u, 20); }
      }
    }

    // 연막은 우리 근접이 붙는 던지는 무리 위에, 미끼는 맞붙기 바로 앞에 우리 앞줄보다 조금 앞에
    spyCloud(v, u, foes, army) {
      const up = function (id) { const i = u.skills.findIndex(function (k) { return k.id === id; }); return i >= 0 && u.cds[i] <= 0; };
      if (!foes.length || !army.length) return false;
      if (up('smoke')) {
        const far = foes.filter(function (o) { return o.kind === 'direct'; }), p = far.length ? this.crowdAt(far, [], 3, [u], 18) : null;
        const push = p ? army.filter(function (o) { return CLOSE[o.atk.kind] || o.atk.kind === 'ram'; }).filter(function (o) { const d = dist(o, p); return d > 3 && d < 10; }) : [];
        if (p && p.value >= 100 && push.length >= 2 && !v.smokes.some(function (o) { return dist(o, p) < 4; })) { this.say('skill', [u], { skill: 'smoke', x: p.x, y: p.y }); return true; }
      }
      if (up('decoy')) {
        const m = mid(army), e = nearest(m, foes), f = nearest(e, army), d = dist(f, e);
        if (d > 6 && d < 12) { this.say('skill', [u], { skill: 'decoy', x: f.x + (e.x - f.x) / d * 2.5, y: f.y + (e.y - f.y) / d * 2.5 }); return true; }
      }
      return false;
    }

    // ── 길잡이: 부대 앞에서 보고, 적이 가까우면 물러난다 ──
    leadGuide(v, foes, army) {
      const g = v.guide;
      if (this.busy[g.id] > v.now) return;
      for (const b of v.balls) if (b.team !== v.team && b.t > 75 + dist(g, b) / 5 * 30) { this.say('move', [g], { x: b.x, y: b.y }); this.busy[g.id] = v.now + b.t; return; }
      const lamp = g.skillCd <= 0 ? this.flareSpot(v, g, foes, army) : null;
      if (lamp) { this.say('skill', [g], { skill: 'flare', x: lamp.x, y: lamp.y }); this.busy[g.id] = v.now + 15; return; }   // 바로 다른 명령을 내려 쏘는 것을 지우지 않는다
      if (this.on.steal && this.stealFlag(v, foes, army)) return;
      const base = army.length ? mid(army) : v.camp;
      const to = foes.length ? nearest(base, foes) : (dist(base, v.flag) > 3 ? v.flag : v.foeCamps[0]);
      const d = dist(base, to) || 1, k = foes.length ? -1 : Math.min(8, d);
      const x = base.x + (to.x - base.x) / d * k, y = base.y + (to.y - base.y) / d * k;
      const p = this.inside(v, g, x, y);
      if (p && dist(g, p) > 1.5) { this.say('move', [g], p); this.busy[g.id] = v.now + 12; }
    }

    // 조명 폭죽을 쏠 자리: 적의 발자국이 먼저, 보이는 적이 없으면 마지막으로 본 적의 자리, 그것도 없으면 부대가 갈 앞쪽의 안개. 쏠 데가 없으면 null
    flareSpot(v, g, foes, army) {
      const far = g.skill.range, track = v.prints[v.prints.length - 1];
      if (track && dist(g, track) < far) return track;
      if (foes.length || !army.length || v.banners.some(function (f) { return f.who === g.id || f.by === g.id; })) return null;
      const base = mid(army), lit = g.body.sight, l = v.ghosts.filter(function (o) { return dist(g, o) < far && dist(base, o) > lit; });
      if (l.length) return nearest(base, l);
      const to = dist(base, v.flag) > lit ? v.flag : nearest(base, v.foeCamps), d = dist(base, to), k = Math.min(d, far - 4);
      if (d <= lit) return null;
      const p = { x: base.x + (to.x - base.x) / d * k, y: base.y + (to.y - base.y) / d * k };
      return dist(g, p) < far ? p : null;
    }

    // 깃발 훔치기: 빈 상대 캠프의 깃발을 뽑아 와 부대 뒤, 다음 안전지대 안에 꽂는다. 쓸 만한 것이 하나 서 있으면 더 욕심내지 않고 정찰로 돌아간다
    stealFlag(v, foes, army) {
      if (!v.banners.length || v.now < 90) return false;
      const g = v.guide, S = v.R.guide.steal, held = v.banners.find(function (f) { return f.by === g.id; }), base = army.length ? mid(army) : v.camp, ring = v.storm.next || v.storm;
      const safe = function (x, y, gapTo) { return len(x - v.storm.x, y - v.storm.y) < ring.r - gapTo; };
      const near = foes.filter(function (e) { return dist(e, g) < 5; });
      if (near.length) {   // 쫓기면 물러난다. 손대던 것은 놓는다
        const e = nearest(g, near), d = dist(g, e) || 1, to = this.inside(v, g, g.x + (g.x - e.x) / d * 5, g.y + (g.y - e.y) / d * 5) || base;
        this.say('move', [g], to); this.busy[g.id] = v.now + 15; return true;
      }
      if (held) {
        const back = dist(base, v.camp) || 1, spots = [];
        for (const k of [7, 10, 4]) for (const t of TURNS) {
          const ux = (v.camp.x - base.x) / back, uy = (v.camp.y - base.y) / back, x = base.x + (ux * t[0] - uy * t[1]) * k, y = base.y + (uy * t[0] + ux * t[1]) * k;
          if (!safe(x, y, 5) || dist({ x: x, y: y }, v.camp) < S.apart + 1 || v.foeCamps.concat(v.banners.filter(function (f) { return f !== held; })).some(function (o) { return len(o.x - x, o.y - y) < S.apart + 1; })) continue;
          const to = this.inside(v, g, x, y); if (to) spots.push(to);
        }
        const to = spots[this.planted ? this.planted % spots.length : 0] || (safe(base.x, base.y, 5) ? base : { x: v.storm.x, y: v.storm.y });
        if (dist(g, to) > 1.2) { this.say('move', [g], to); this.busy[g.id] = v.now + 15; return true; }
        this.planted = (this.planted || 0) + 1;   // 막힌 자리면 다음에는 옆자리를 고른다
        this.say('skill', [g], { skill: 'plantFlag', x: g.x, y: g.y }); this.busy[g.id] = v.now + S.plantSteps + 15; return true;
      }
      if (v.campOpen && v.posts.some(function (f) { return safe(f.x, f.y, 3); })) return false;
      const l = v.banners.filter(function (f) { return f.state !== 'held' && !f.ours && (f.team !== v.team || f.state !== 'home') && !foes.some(function (e) { return dist(e, f) < 8; }); });
      if (!l.length) return false;
      const f = l.find(function (o) { return o.owner === v.player; }) || nearest(g, l);   // 제 깃발을 되찾는 것이 먼저
      if (dist(g, f) > S.reach * 0.6) this.say('move', [g], { x: f.x, y: f.y });
      this.busy[g.id] = v.now + 15;
      return true;
    }

    // ── 규칙 시험용 ──
    turtle(v) {
      const c = v.flag, d = dist(v.camp, c), r = this.safeR(v);
      const k = Math.min(1, Math.max(0, r - 5) / d);
      const x = c.x + (v.camp.x - c.x) * k, y = c.y + (v.camp.y - c.y) * k;
      if (!this.goal) this.goal = { x: v.camp.x, y: v.camp.y };
      if (len(this.goal.x - x, this.goal.y - y) > 0.5) { this.goal = { x: x, y: y }; this.say('amove', v.own, this.goal); return; }
      if (v.now % 60 !== 0) return;
      this.say('amove', v.own.filter((u) => u.order.type === 'idle' && u.target < 0 && dist(u, this.goal) > 5), this.goal);
    }
    runner(v, foes) {
      if (v.now % 12 !== 0) return;
      const m = mid(v.own), c = v.flag, r = Math.max(0.5, this.safeR(v) - 3);
      let best = null, bs = -Infinity;
      // 열여섯 곳을 견주어 적에게서 가장 먼 안전한 자리로 달아난다
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        const x = Math.min(v.field.w - 4, Math.max(4, m.x + i * 5)), y = Math.min(v.field.h - 4, Math.max(4, m.y + j * 5));
        if (len(x - c.x, y - c.y) > r && len(m.x - c.x, m.y - c.y) <= r) continue;
        let s = -Math.max(0, len(x - c.x, y - c.y) - r) * 5;
        let near = 30;
        for (const e of foes) near = Math.min(near, len(e.x - x, e.y - y));
        s += near - len(x - m.x, y - m.y) * 0.05;
        if (s > bs + 1e-9) { bs = s; best = { x: x, y: y }; }
      }
      if (best && len(best.x - m.x, best.y - m.y) > 1) this.say('move', v.own, best);
    }
  }

  const api = { create: function (player, level, opts) { return new Commander(player, level, opts); }, LEVELS: Object.keys(LEVELS) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SnowCommander = api;
})(typeof window !== 'undefined' ? window : null);
