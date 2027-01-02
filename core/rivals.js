// 컴퓨터 상대의 자료: 난이도마다 부대 목록과 지휘. 화면(혼자 하기)과 통신(대기실의 컴퓨터)이 함께 읽는다. 읽기만 한다.
// - 브라우저: units.js, battle.js, commander.js 다음에 <script src="core/rivals.js"> → window.SnowRivals
//   SnowRivals.LEVELS                      [{ id, name, say, every(몇 스텝마다 생각하나), mind, off, delay(보고 나서 움직이기까지 [최소, 최대] 스텝), spend(돈을 쓰는 몫) }]
//   SnowRivals.army(난이도 id, 시드, 진영들) → { tribe, slots: [{ unit, count, skills, runes }], buff, faction }  SnowBattle.create 의 players 에 team 만 더해 그대로 넣는다. 같은 시드면 같은 부대
//   SnowRivals.commander(난이도 id, 사람 번호, 시드, 함께 움직일 사람 번호(없으면 -1)) → { every, mind }   if (b.now % every === 0) for (const c of mind.think(b.observe(사람))) b.command(c)
// 상대에게 체력이나 피해를 몰래 더 주지 않는다. 차이는 부대 구성, 룬, 판단의 빠르기와 솜씨뿐이다. 승률은 node tools/levels.cjs 로 잰다(docs/rts/balance-log.md)
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const D = node ? require('./units.js') : root.SnowUnits, B = node ? require('./battle.js') : root.SnowBattle, C = node ? require('./commander.js') : root.SnowCommander;

  const LEVELS = [
    { id: 'idle', name: '허수아비', say: '가만히 서서 덤비면 싸워요', mind: 'idle', every: 30, delay: [12, 18], spend: 1 },
    { id: 'easy', name: '쉬움', say: '룬 없는 부대로 와서 가끔 스킬을 써요', mind: 'full', every: 30, delay: [24, 36], off: ['kite', 'focus', 'dodge', 'retreat', 'spread', 'spy', 'item', 'guide', 'raid'], spend: 1 },
    { id: 'normal', name: '보통', say: '스킬을 쓰고 물러날 줄 알아요', mind: 'full', every: 3, delay: [0, 0], off: ['kite', 'focus', 'raid'], hand: 1, spend: 1 },
    { id: 'hard', name: '어려움', say: '손이 빠르고, 뒤에서 쏘는 병사부터 덮쳐요', mind: 'full', every: 3, delay: [0, 0], off: ['kite', 'focus', 'dodge'], hand: 0.25, spend: 1 }
  ];
  // [병종, 수, 묶음 번호(안 적으면 첫 추천 묶음, -1 이면 룬 없음)]
  const ARMIES = {
    // 쉬움: 룬과 진영이 없다. 전진하며 스킬만 쓴다. 손을 놓고 있으면 지기도 한다
    easy: [
      [['cannon', 8, -1], ['shovel', 30, -1], ['thrower', 10, -1]],
      [['shovel', 26, -1], ['thrower', 14, -1], ['healer', 4, -1], ['drummer', 2, -1]],
      [['thrower', 26, -1], ['shield', 7, -1], ['healer', 5, -1], ['shovel', 8, -1]],
      [['shovel', 26, -1], ['thrower', 16, -1], ['healer', 5, -1]],
      [['captain', 3, -1], ['shovel', 20, -1], ['healer', 5, -1], ['thrower', 10, -1]]
    ],
    // 보통: 어느 추천 부대로도 비슷하게 어렵도록 시뮬레이션으로 고른 목록(balance-log.md)
    normal: [
      [['thrower', 21], ['shield', 10], ['healer', 4], ['shovel', 11], ['sniper', 4]],
      [['cannon', 9], ['shield', 9], ['trapper', 7], ['shovel', 14], ['healer', 4]],
      [['captain', 3], ['shovel', 18], ['thrower', 22], ['healer', 7]],
      [['shovel', 22], ['thrower', 4], ['healer', 4], ['wolfRider', 20]],
      [['catapult', 3], ['shield', 8], ['thrower', 21], ['healer', 5], ['shovel', 13]],
      [['sled', 10], ['shield', 8], ['thrower', 20], ['healer', 5], ['cannon', 3]],
      [['scout', 5], ['shovel', 8], ['thrower', 18], ['healer', 5], ['shield', 14]]
    ],
    // 어려움: 같은 방법으로 고른 더 센 목록
    hard: [
      [['thrower', 27], ['shield', 8], ['healer', 5], ['sniper', 5], ['shovel', 5]],
      [['sniper', 9], ['shield', 7], ['thrower', 24], ['healer', 5]],
      [['sled', 10], ['shield', 8], ['thrower', 20], ['healer', 5], ['cannon', 3]],
      [['cannon', 10], ['shield', 8], ['trapper', 9], ['shovel', 12], ['healer', 4]],
      [['scout', 5], ['shovel', 8], ['thrower', 18], ['healer', 5], ['shield', 14]],
      [['cannon', 9], ['shield', 9], ['trapper', 7], ['shovel', 14], ['healer', 4]],
      [['captain', 2], ['shovel', 16], ['thrower', 25], ['healer', 5], ['drummer', 2]]
    ]
  };

  // 새 진영의 부대. 솜씨마다 같은 목록이고, 쉬움은 수를 줄여 온다
  const TRIBES = {
    sprout: [
      [['stump', 14], ['pea', 32], ['waterer', 4]],
      [['sporer', 4], ['stump', 12], ['pea', 22], ['waterer', 8]],
      [['elderTree', 2], ['stump', 10], ['pea', 22], ['waterer', 4], ['sporer', 3]],
      [['frogRider', 16], ['pea', 27], ['waterer', 7]],
      [['stump', 13], ['pea', 28], ['beeKeeper', 4], ['waterer', 5]],
      [['stump', 10], ['sproutling', 9], ['pea', 24], ['waterer', 4], ['elderTree', 2]],
      [['stump', 6], ['spearman', 9], ['pea', 28], ['waterer', 4], ['elderTree', 2]],
      [['stump', 10], ['ant', 9], ['pea', 23], ['waterer', 4], ['elderTree', 2]],
      [['stump', 6], ['bramble', 7], ['pea', 28], ['waterer', 4], ['elderTree', 2]],
      [['stump', 12], ['pea', 20], ['reedPiper', 5], ['waterer', 4], ['sporer', 4]]
    ],
    fire: [
      [['emberKid', 25], ['matcher', 11], ['logger', 5], ['fireGoblin', 4], ['lanterner', 5]],
      [['matcher', 30], ['emberKid', 8], ['logger', 4], ['fireGoblin', 3], ['lanterner', 5]],
      [['foxRider', 12], ['emberKid', 20], ['logger', 4], ['fireGoblin', 3], ['lanterner', 4]],
      [['matcher', 34], ['coalGuard', 7], ['logger', 5], ['fireGoblin', 2], ['lanterner', 2]],
      [['moth', 21], ['matcher', 16], ['logger', 4], ['fireGoblin', 4], ['lanterner', 5]],
      [['emberKid', 29], ['rocketeer', 9], ['logger', 4], ['fireGoblin', 3], ['lanterner', 5]],
      [['emberKid', 32], ['fireworkCart', 5], ['logger', 4], ['fireGoblin', 3], ['lanterner', 5]]
    ],
    human: [
      [['boss', 8], ['kid', 25], ['cocoa', 4], ['hopper', 8], ['plow', 2]],
      [['hider', 4], ['hopper', 10], ['boss', 12], ['cocoa', 5], ['plow', 2]],
      [['sledBros', 12], ['kid', 20], ['boss', 6], ['cocoa', 4], ['hopper', 8]],
      [['slinger', 5], ['hopper', 10], ['boss', 11], ['cocoa', 5], ['plow', 2]],
      [['pusher', 5], ['hopper', 10], ['boss', 12], ['cocoa', 5], ['plow', 2]],
      [['tuho', 4], ['hopper', 10], ['boss', 13], ['cocoa', 4], ['plow', 2]],
      [['yutGran', 4], ['hopper', 10], ['boss', 13], ['cocoa', 5], ['plow', 2]],
      [['spinner', 8], ['hopper', 10], ['boss', 10], ['cocoa', 5], ['plow', 2]],
      [['hatHero', 1], ['kid', 21], ['boss', 4], ['cocoa', 4]]
    ]
  };
  const unit = function (id) { return D.byId[id] || D.unit(id); };

  function level(id) { return LEVELS.find(function (l) { return l.id === id; }) || LEVELS[2]; }
  // tribes: 나올 수 있는 진영들. 안 주면 늘 눈사람이고, 그때는 예전과 같은 부대가 나온다
  function army(id, seed, tribes) {
    const L = level(id), r = B.mulberry32((seed * 7 + 13) >>> 0), tribe = !tribes || !tribes.length ? 'snow' : tribes.length > 1 ? tribes[Math.floor(r() * tribes.length)] : tribes[0], R = D.RULES.buff;
    const all = TRIBES[tribe] || ARMIES[L.id] || ARMIES.normal, list = L.id === 'easy' ? all.filter(function (p) { return !p.some(function (q) { return unit(q[0]).hero; }); }) : all;   // 쉬움은 영웅을 데려오지 않는다
    const few = TRIBES[tribe] && L.id === 'easy' ? 0.75 : 1, pick = list[Math.floor(r() * list.length)];
    const most = pick.reduce(function (a, q) { return q[1] > a[1] ? q : a; }), less = L.id === 'normal' ? 1 : 0;   // 보통은 가장 많은 병종에서 한 명을 덜 데려온다
    const slots = pick.map(function (q) {
      const u = unit(q[0]), k = q[2] === -1 ? null : u.packs[q[2] || 0];
      return { unit: q[0], count: Math.max(1, Math.floor(q[1] * few) - (q === most ? less : 0)), skills: k ? k.skills.slice() : u.equipped.slice(), runes: k ? k.runes.slice() : [null] };
    });
    const cost = slots.reduce(function (s, q) { return s + q.count * unit(q.unit).price; }, 0);
    const tier = Math.max(0, Math.min(R.maxTier, Math.floor((D.RULES.army.seed * L.spend - cost) / Math.ceil(cost * R.tierCostPermille / 1000))));
    const buff = { kind: ['tough', 'strong', 'both'][Math.floor(r() * 3)], tier: tier }, F = B.factions(), any = function (list) { return list[Math.floor(r() * list.length)]; };
    // 진영: 쉬움과 허수아비는 없음. 나머지는 큰 것 하나와 서로 다른 색의 작은 것 둘을 시드로 고른다
    if (L.id === 'easy' || L.id === 'idle') return { tribe: tribe, slots: slots, buff: buff, faction: { big: null, small: [] } };
    const first = any(F.small), second = any(F.small.filter(function (q) { return q.color !== first.color; }));
    return { tribe: tribe, slots: slots, buff: buff, faction: { big: any(F.big.filter(function (f) { return f.id !== 'sneak' && (!f.tribe || f.tribe === tribe); })).id, small: [first.id, second.id] } };
  }
  // 사람의 손: 하고 싶은 일 가운데 급한 것 하나씩만 한다. 알아보고 정하고 누르는 데 걸리는 시간이 지나야 명령이 나간다
  // scale 은 보통 사람이 1. 저절로 쓰는 스킬은 손이 들지 않으므로 뺀다. 한두 명만 골라 치게 하지 않는다(영웅은 된다)
  const HAND = { skill: [30, 48], aim: [12, 21], order: [24, 36], miss: 1 }, FIRST = { skill: 0, move: 1, stop: 2, attack: 3, amove: 4, spread: 5 };
  function handed(mind, scale, rnd) {
    const think = mind.think, time = function (k) { return Math.round((HAND[k][0] + rnd() * (HAND[k][1] - HAND[k][0])) * scale); };
    const nearTo = function (v, c) { return v.foes.reduce(function (a, e) { const d = Math.hypot(e.x - c.x, e.y - c.y); return d < a.d ? { d: d, e: e } : a; }, { d: 4, e: null }).e; };
    let doing = null, last = '';
    mind.think = function (v) {
      const own = new Map(v.own.map(function (u) { return [u.id, u]; })), seen = function (id) { return v.foes.find(function (e) { return e.id === id; }); };
      if (doing) {
        const c = doing.cmd;
        if (!doing.aimed && v.now >= doing.look) {   // 겨누기 바로 앞에 다시 본다. 손은 조금 빗나간다
          doing.aimed = true;
          const e = doing.mark && seen(doing.mark.id);
          if (e) { c.x = e.x + doing.mark.dx; c.y = e.y + doing.mark.dy; }
          if (c.x !== undefined) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * HAND.miss; c.x += Math.cos(a) * r; c.y += Math.sin(a) * r; }
        }
        if (v.now < doing.end) return [];
        doing = null;
        c.units = c.units.filter(function (id) { return own.has(id); });
        return !c.units.length || (c.target !== undefined && !seen(c.target) && !own.has(c.target)) ? [] : [c];
      }
      const rank = function (c) { return FIRST[c.type] + (c.type !== 'skill' && c.type === last ? 10 : 0); };   // 같은 부대 명령만 되풀이하지 않는다
      const all = think.call(mind, v), lead = function (c) { return !!v.guide && c.units[0] === v.guide.id; };
      const free = all.filter(lead);   // 길잡이: 사람의 길잡이도 저절로 부대를 따라다니고, 깃발 심부름은 한두 번 누르면 된다. 손이 드는 것으로 치지 않는다
      const want = all.filter(function (c) {
        if (lead(c)) return false;
        if (c.type === 'attack') return c.units.length >= 3 || c.units.some(function (id) { return own.get(id) && own.get(id).hero; });
        const u = own.get(c.units[0]), k = c.type === 'skill' && u && u.skills.find(function (q) { return q.id === c.skill; });
        return c.type !== 'skill' || (k && (!k.auto || !!u.stealth));   // 숨어 다니는 병사는 공격 이동을 안 하므로 저절로 쓰지 못한다. 손으로 보낸다
      }).sort(function (a, b) { return rank(a) - rank(b) || b.units.length - a.units.length; });   // 급한 정도가 같으면 많은 병사가 걸린 것부터
      const cmd = want[0];
      if (!cmd) return free;
      if (cmd.type !== 'skill') { last = cmd.type; doing = { cmd: cmd, aimed: true, end: v.now + time('order') }; return free; }
      const aim = cmd.x !== undefined || cmd.target !== undefined, look = v.now + time('skill'), e = cmd.x !== undefined ? nearTo(v, cmd) : null;
      doing = { cmd: cmd, aimed: !aim, look: look, end: look + (aim ? time('aim') : 0), mark: e && { id: e.id, dx: cmd.x - e.x, dy: cmd.y - e.y } };
      return free;
    };
    return mind;
  }
  // lead: 짝이 된 같은 편 사람의 번호. 주면 그 사람의 부대와 함께 움직인다
  function commander(id, player, seed, lead) {
    const L = level(id);
    const mind = C.create(player, L.mind, { goal: 'center', off: L.off, delay: L.delay, seed: seed + player * 7 + 1, prey: 1 + (seed >>> 0) % 3, lead: lead });
    return { every: L.every, mind: L.hand ? handed(mind, L.hand, B.mulberry32((seed * 31 + player * 977 + 5) >>> 0)) : mind };
  }

  const api = { LEVELS: LEVELS, ARMIES: ARMIES, army: army, commander: commander };
  if (node) module.exports = api; else root.SnowRivals = api;
})(typeof window !== 'undefined' ? window : globalThis);
