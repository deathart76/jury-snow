// 대기실을 진짜 전투 화면(battle.html)에 잇는다. battle.html 에서 battle-main.js 다음에 읽는다.
// battle-main.js 와 battle-ui.js 에 연결점이 있어야 한다(docs/rts/network.md 5절). 없으면 아무 일도 하지 않는다.
(function (G) {
  'use strict';
  const q = new URLSearchParams(location.search);
  if (!G || !G.net || G.phone || (q.has('practice') && !q.has('room'))) return;
  const box = document.createElement('div');
  box.id = 'lobby';
  document.body.append(box);

  function play(stage, m, done, alone) {
    const o = { players: m.battle.players.map(function (p, i) { return Object.assign({ team: p.team }, m.cfg.players[i].army, { persona: m.cfg.players[i].persona }); }), me: m.me, bots: [], seed: m.cfg.seed, battle: m.battle, net: m, alone: alone,
      leave: function () { box.hidden = false; done(); } };
    m.hooks.before = G.net.before; m.hooks.after = G.net.after;
    m.hooks.rebuilt = function (b) { G.start(Object.assign(o, { battle: b })); };
    m.hooks.wait = function (name) { if (name) G.UI.toast(name === '새 방장' ? '새 방장과 잇는 중이에요' : name + window.SnowNet.tail(name) + '을 기다리는 중이에요'); };
    box.hidden = true;
    G.start(o);
    m.ready();
    return { stop: function () { G.playing = false; box.hidden = false; } };
  }
  // 부대 짜기: 준비 화면을 그대로 연다. 방에는 남아 있고, 시작 단추가 이 부대를 들고 돌아온다. → 짰으면 'made', 추천 부대를 그대로 쓰면 'same', 접었으면 ''
  // kin: 랜덤으로 나온 종족. 있으면 그 종족의 부대만 짠다
  function edit(key, kin, left) {
    return new Promise(function (ok) {
      box.hidden = true;
      G.net.pick = function (army, sure) { G.net.pick = null; box.hidden = false; ok(army ? 'made' : sure ? 'same' : ''); };
      G.UI.dress(key, kin, left);
    });
  }
  // 내가 짠 부대들(마지막에 짠 것이 맨 앞). 지금 규칙에 안 맞으면 army 가 null 이고 why 에 까닭이 있다
  function armies() {
    const B = G.Box, M = B.read(), one = function (key, name, a) {
      const bad = B.troubles(a), p = bad.length ? null : G.pack(B.mend(a), a.buff, 0, B.flagOf(a));
      return { key: key, name: name, say: B.summary(a), tribe: window.SnowTribes.of(a.slots), army: p && Object.assign({ slots: p.slots, buff: p.buff }, p.faction ? { faction: p.faction } : null, { tribe: p.tribe }), why: bad[0] + (bad.length > 1 ? ' 외 ' + (bad.length - 1) + '가지' : '') };
    };
    return (M.last ? [one('last', '내가 짠 부대', M.last)] : []).concat(Object.keys(M.kin).filter(function (id) { return !M.last || window.SnowTribes.of(M.last.slots) !== id; }).map(function (id) { return one('kin:' + id, '내가 짠 부대', M.kin[id]); }), M.saved.map(function (a, i) { return a && one(String(i), a.name, a); }).filter(Boolean));
  }
  // 첫 화면의 큰 그림: 눈토끼 부대와 상대가 눈싸움하는 한 장면이 10초마다 되풀이된다. 차례: [병종, 편, x, z, 보는 쪽]
  const FIGHT = [['rabbitHero', 1, -0.6, 1.7, -0.75], ['thrower', 1, -2.2, 1.1, -0.35], ['shield', 1, 1.1, 0.4, -0.45], ['sled', 2, -2.7, -1.5, -0.3], ['drummer', 3, 0.3, -1.7, -0.8], ['healer', 2, -1, -0.9, -0.6], ['thrower', 0, 2.9, 1.3, -2.5], ['sniper', 0, 3, -0.9, -2.6]];
  // [던지는 때, 던지는 병사, 맞는 병사, 날아가는 시간]. 번호는 FIGHT 의 차례
  const LOOP = 10, THROWS = [[0.6, 1, 6, 0.75], [2.3, 6, 2, 0.6], [4.0, 1, 7, 0.8], [5.4, 7, 2, 0.35], [7.6, 6, 0, 0.7]], CHEER = [8.5, 9.9];
  const FLAKES = Array.from({ length: 26 }, function (_, i) { const h = function (k) { const v = Math.sin(i * 12.9 + k * 78.2) * 43758.5; return v - Math.floor(v); }; return [h(1) * 7.4 - 2.6, h(2) * 4 - 3, h(3), 0.045 + h(4) * 0.04, h(5) * 6]; });
  function scene(clock, crowd) {
    const t = clock % LOOP, U = G.M.UNITS, cast = FIGHT.map(function (o) { return { type: o[0], team: o[1], x: o[2], z: o[3], yaw: o[4], clip: 'idle', t: 0 }; });
    const act = function (n, clip, from) { const k = t - from; if (k >= 0 && k < (U[cast[n].type].dur[clip] || 0)) { cast[n].clip = clip; cast[n].t = k; } };
    if (t > 1.4 && t < 7) { cast[4].clip = 'attack'; cast[4].hold = true; cast[4].t = t - 1.4; }
    act(5, 'attack', 3.1); act(3, 'win', 6.2);
    if (t > CHEER[0] && t < CHEER[1]) for (const n of [0, 1, 3, 5]) { cast[n].clip = 'win'; cast[n].t = t - CHEER[0]; }
    for (const [at, a, b, fly] of THROWS) {
      const p = cast[a], q = cast[b], ice = p.type === 'sniper', lead = ice ? 0.35 : 0.22, k = (t - at) / fly; act(a, 'attack', at - lead); act(b, 'hit', at + fly);
      if (k >= 0 && k < 1) { const x = p.x + (q.x - p.x) * k, z = p.z + (q.z - p.z) * k, y = 0.75 + (ice ? 0 : Math.sin(k * Math.PI) * 1.15);
        if (ice) crowd.fx('shard', x, y, z, 0.6, '#86e2ff', [0, Math.atan2(-(q.z - p.z), q.x - p.x) * 180 / Math.PI, 0]); else crowd.fx('ball', x, y, z, 0.17); }
      const s = (t - at - fly) / 0.45; if (s >= 0 && s < 1) for (let i = 0; i < 9; i++) { const g = i * 2.4; crowd.fx(i % 3 ? 'puff' : 'ball', q.x + Math.cos(g) * s * 0.75, 0.75 + Math.sin(g * 1.7) * 0.25 + s * (0.5 - s), q.z + 0.35 + Math.sin(g) * s * 0.4, 0.13 * (1 - s)); }
    }
    for (const f of FLAKES) { const k = (f[2] + clock * 0.09) % 1; crowd.fx('puff', f[0] + Math.sin(clock * 0.8 + f[4]) * 0.3, 4.2 - k * 4.4, f[1], f[3]); }
    return cast;
  }
  function poster() { const c = G.V.stage(1080, 600, FIGHT.length, scene); c.className = 'poster'; c.setAttribute('aria-hidden', 'true'); return c; }
  // 사람과 봇의 모습. 색은 전투에서 볼 색이고, 어떤 부대인지는 알려 주지 않는다. 사람은 눈토끼(이름 이스터에그 여섯 가지면 그 차림새), 봇은 눈사람이다
  const HUE = { me: G.COLOR.me, pal: G.COLOR.pal, foe1: 0, foe2: 2, foe3: 3 };
  function portrait(kind, name, bot) { return G.V.face(bot || 'rabbitHero', HUE[kind], bot ? null : window.SnowLooks.lookFor(name), 340); }
  G.lobby = window.SnowLobby.mount(box, { poster: poster, portrait: portrait, practice: function () { G.friends.close(); }, book: function () { G.Book.open(); }, play: play, edit: edit, editEnd: function (keep) { G.UI.undress(!!keep && G.UI.ready()); }, clock: function (left) { G.UI.clock(left); }, mates: function (list, note) { G.UI.mates(list, note); }, armies: armies, toast: function (t) { G.UI.toast(t); }, // 글로만 넣는다(toast 가 태그를 막는다)
    unit: function (id) { return G.V.face(id, G.COLOR.me); }
  });
})(window.SnowGame);
