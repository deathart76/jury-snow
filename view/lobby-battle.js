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
      return { key: key, name: name, say: B.summary(a), army: p && Object.assign({ slots: p.slots, buff: p.buff }, p.faction ? { faction: p.faction } : null), why: bad[0] + (bad.length > 1 ? ' 외 ' + (bad.length - 1) + '가지' : '') };
    };
    return (M.last ? [one('last', '내가 짠 부대', M.last)] : []).concat(M.saved.map(function (a, i) { return a && one(String(i), a.name, a); }).filter(Boolean));
  }
  // 첫 화면의 그림: 네 사람의 부대를 저마다의 색으로
  function crew() { return [['thrower', 'shield'], ['rabbitHero', 'shovel'], ['sled', 'healer'], ['sniper', 'drummer']].map(function (l, i) { return l.map(function (id) { return G.V.face(id, i); }); }); }
  G.lobby = window.SnowLobby.mount(box, { crew: crew, practice: function () { G.friends.close(); }, play: play, edit: edit, editEnd: function () { G.UI.undress(false); }, mates: function (list, note) { G.UI.mates(list, note); }, armies: armies, toast: function (t) { G.UI.toast(t); }, // 글로만 넣는다(toast 가 태그를 막는다)
    // 자리의 그림: 사람은 눈토끼 영웅(이름 이스터에그 여섯 가지면 그 차림새), 컴퓨터는 던지기꾼. 전투와 같이 나는 파랑, 같은 편은 보라(2), 상대는 빨강이다. 어떤 부대인지는 알려 주지 않는다
    art: function (kind, name) { const C = G.COLOR; if (kind === 'bot') return G.V.face('thrower', C.foe); return G.V.face('rabbitHero', kind === 'pal' ? 2 : C[kind], window.SnowLooks.lookFor(name)); },
    unit: function (id) { return G.V.face(id, G.COLOR.me); }
  });
})(window.SnowGame);
