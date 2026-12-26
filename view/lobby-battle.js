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
    const o = { players: m.battle.players.map(function (p, i) { return Object.assign({ team: p.team }, m.cfg.players[i].army); }), me: m.me, bots: [], seed: m.cfg.seed, battle: m.battle, net: m, alone: alone,
      leave: function () { box.hidden = false; done(); } };
    m.hooks.before = G.net.before; m.hooks.after = G.net.after;
    m.hooks.rebuilt = function (b) { G.start(Object.assign(o, { battle: b })); };
    m.hooks.wait = function (name) { if (name) G.UI.toast(name === '새 방장' ? '새 방장과 잇는 중이에요' : name + window.SnowNet.tail(name) + '을 기다리는 중이에요'); };
    box.hidden = true;
    G.start(o);
    m.ready();
    return { stop: function () { G.playing = false; box.hidden = false; } };
  }
  // 부대 짜기: 준비 화면을 그대로 연다. 방에는 남아 있고, 시작 단추가 이 부대를 들고 돌아온다. → 짰으면 true
  function edit(key) {
    return new Promise(function (ok) {
      box.hidden = true;
      G.net.pick = function (army) { G.net.pick = null; box.hidden = false; ok(!!army); };
      G.UI.dress(key);
    });
  }
  // 내가 짠 부대들(마지막에 짠 것이 맨 앞). 지금 규칙에 안 맞으면 army 가 null 이고 why 에 까닭이 있다
  function armies() {
    const B = G.Box, M = B.read(), one = function (key, name, a) {
      const bad = B.troubles(a), p = bad.length ? null : G.pack(B.mend(a), a.buff, 0, B.flagOf(a));
      return { key: key, name: name, say: B.summary(a), tribe: window.SnowTribes.of(a.slots), army: p && Object.assign({ slots: p.slots, buff: p.buff }, p.faction ? { faction: p.faction } : null, { tribe: p.tribe }), why: bad[0] + (bad.length > 1 ? ' 외 ' + (bad.length - 1) + '가지' : '') };
    };
    return (M.last ? [one('last', '내가 짠 부대', M.last)] : []).concat(M.saved.map(function (a, i) { return a && one(String(i), a.name, a); }).filter(Boolean));
  }
  // 첫 화면의 큰 그림: 눈토끼 부대와 상대가 눈싸움하는 한 장면. 한 번만 찍는다
  let shot = ''; const FIGHT = [['rabbitHero', 1, -0.6, 1.7, -0.75, 'idle', 0], ['thrower', 1, -2.2, 1.1, -0.35, 'attack', 0.1], ['shield', 1, 1.1, 0.4, -0.45, 'idle', 0], ['sled', 2, -2.7, -1.5, -0.3, 'idle', 0], ['drummer', 3, 0.3, -1.7, -0.8, 'idle', 0], ['healer', 2, -1, -0.9, -0.6, 'idle', 0], ['thrower', 0, 2.9, 1.3, -2.5, 'attack', 0.1], ['sniper', 0, 3, -0.9, -2.6, 'idle', 0]];
  function poster() { return shot || (shot = G.V.scene(1080, 600, FIGHT.map(function (o) { return { type: o[0], team: o[1], x: o[2], z: o[3], yaw: o[4], clip: o[5], t: o[6] }; }))); }
  // 사람과 봇의 모습. 색은 전투에서 볼 색이고, 어떤 부대인지는 알려 주지 않는다. 사람은 눈토끼(이름 이스터에그 여섯 가지면 그 차림새), 봇은 눈사람이다
  const HUE = { me: G.COLOR.me, pal: G.COLOR.pal, foe1: 0, foe2: 2, foe3: 3 };
  function portrait(kind, name, bot) { return G.V.face(bot ? 'thrower' : 'rabbitHero', HUE[kind], bot ? null : window.SnowLooks.lookFor(name), 340); }
  G.lobby = window.SnowLobby.mount(box, { poster: poster, portrait: portrait, practice: function () { G.friends.close(); }, play: play, edit: edit, editEnd: function () { G.UI.undress(false); }, mates: function (list, note) { G.UI.mates(list, note); }, armies: armies, toast: function (t) { G.UI.toast(t); }, // 글로만 넣는다(toast 가 태그를 막는다)
    unit: function (id) { return G.V.face(id, G.COLOR.me); }
  });
})(window.SnowGame);
