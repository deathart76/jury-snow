// 한 판의 흐름: 만들기, 1초 30스텝으로 돌리기, 화면은 그 사이를 이어 그리기, 끝내기.
(function (G) {
  'use strict';
  const { W, V, Input: I, UI, conf } = G, STEP = 1 / 30;
  Object.assign(G, { battle: null, playing: false, paused: false, speed: 1, noFog: false, seed: 0, level: conf.level });
  let army = null, minds = [], bank = 0, last = performance.now(), hud = 0, trend = [], endAt = 0, said = false, look = 0;
  const SAY = 2000; // 마지막 병사가 쓰러지는 것을 다 보여 준 뒤 승패를 알리고, 그다음 결과 화면을 연다(ms)
  // 고르는 화면의 칸 [병종, 수, 스킬들, 저절로 쓰기를 끈 스킬들, 룬 [고유, 공통]] → 엔진의 칸. 안 만진 것은 첫 추천 묶음으로 채운다
  const pair = (slots) => slots.map(([unit, count, ids, off, runes]) => { const def = G.D.byId[unit], l = G.skillsTaken(def, ids), r = G.runesTaken(def, runes), at = (kind) => (r.find((o) => o.kind === kind) || { id: null }).id; return { unit, count, skills: l.map((s) => s.id), auto: l.filter((s) => s.auto && !(off || []).includes(s.id)).map((s) => s.id), runes: G.Flag.on ? [at('own')] : [at('own'), at('common')] }; });
  G.pack = (slots, kind, team, flag) => Object.assign({ team, tribe: window.SnowTribes.of(slots), slots: pair(slots), buff: { kind, tier: G.buffTier(slots) } }, G.Flag.on ? { faction: G.Flag.full(flag, window.SnowTribes.of(slots)) } : null); // flag: 진영에서 고른 것. 없으면 기본값

  // 상대 지휘: 컴퓨터가 맡은 사람마다 하나. 난이도와 부대는 모두 core/rivals.js 의 것이다
  G.setLevel = (id) => { G.level = G.LEVELS.some((l) => l.id === id) ? id : 'normal'; minds = G.match.bots.map((who) => Object.assign({ who }, window.SnowRivals.commander(G.level, who, G.match.seed))); };
  // 판 하나의 설정(match):
  //   players: 엔진의 players 와 같다(G.pack 이 만든다). 모두에게 같은 것을 주어야 같은 판이 된다
  //   me: 내 번호, bots: [이 화면이 지휘할 컴퓨터 번호들](비면 사람끼리의 판이라 멈추기와 시험 도구가 없다), seed, field(안 적으면 넓은 들), rules(엔진의 규칙. items: 하늘 선물), leave: 결과 화면에서 나갈 때 부를 것
  //   통신이 붙은 판은 battle(이미 만든 전투)과 net(net/match.js 의 Match)도 온다. 그때는 net 이 스텝을 돌리고 b.command 를 바꿔 끼운다
  G.gifts = () => conf.items ?? window.SnowMapPick.ITEMS; // 하늘 선물을 켰나. 고른 적이 없으면 기본값
  const make = (o) => window.SnowBattle.create({ players: o.players, field: o.field || G.testField || 'open', jitter: o.seed, rules: o.rules });
  // 캠프에서 전장 가운데 쪽으로 k 칸 나간 곳
  const front = (k) => { const c = G.battle.players[V.player].camp, [x, y] = W.field.flag, d = Math.hypot(x - c.x, y - c.y) || 1; return [c.x + (x - c.x) / d * k, c.y + (y - c.y) / d * k]; };
  G.watching = false;
  // G.tale: 이 판의 이야기. out[사람]: 다 쓰러진 스텝, by[누가][누구를]: 쓰러뜨린 수, storm[누구]: 눈폭풍에 쓰러진 수. 맞추느라 전투를 다시 만들어도(net 의 rebuilt) 이어 간다
  function enter(o) { const same = o.net && o === G.match; G.watching = false; if (G.lifted) { G.lifted = G.noFog = false; W.fog.on = true; } /* 구경하느라 걷은 안개를 되돌린다 */ const b = o.battle || make(o); G.match = o; G.battle = b; W.build(b, o.me); if (!same) W.setZoom(conf.zoom || 1); V.start(b, o.me); I.reset(); G.sel.clear(); G.hover = undefined; W.jump(...front(3)); bank = 0; if (!same) { trend = []; G.tale = { out: [], by: b.players.map(() => b.players.map(() => 0)), storm: b.players.map(() => 0) }; } endAt = 0; said = false; V.after = 0; }
  G.start = (o) => {
    G.pilot.reset(); G.seed = o.seed; enter(o); G.setLevel(conf.level); if (!o.bots.length) { G.speed = 1; if (o.alone) o.net.held = false; G.noFog = false; W.fog.on = true; }
    G.playing = true; G.paused = false; G.Ease.start(); document.getElementById('paused').hidden = true; I.all(); UI.battle(); I.lookAt(...front(4)); { const map = window.SnowMapPick.of(W.field), [x, y] = front(11), at = front(4)[1]; if (map) V.say(x, Math.max(at - 2.5, y), map.name, '#ffffff', 32, 2.6); }
  };
  // 혼자 하는 판: 나는 0번, 1번은 컴퓨터
  const solo = (a, seed, map) => { return { players: [Object.assign(G.pack(a.slots, a.buff, 0, a.flag), { hand: true, persona: window.SnowNet.persona(G.friends.myName()) }), Object.assign({ team: 1 }, window.SnowRivals.army(conf.level, seed, window.SnowTribes.ids()))], me: 0, bots: [1], seed, rules: { items: G.gifts() }, field: G.testField || window.SnowMaps.byId(map).field }; };
  G.begin = (a, seed = 1 + Math.floor(Math.random() * 99999)) => { army = a; G.start(solo(a, seed, window.SnowMapPick.settle(conf.map, seed))); };
  G.again = (same) => (same ? G.start(G.match) : army ? G.begin(army) : G.quit());
  G.quit = () => { G.playing = false; UI.setup(); };

  // 사람의 명령은 모두 여기를 지난다. 통신이 붙은 판에서는 b.command 가 방장에게 보낸다
  G.command = (c) => { if (c.units) G.pilot.touch(c.units); return G.battle.command(c); };

  // 남은 부대의 크기: 값 × 남은 체력. 두 편이면 [우리 편, 상대], 셋 넷이 겨루면 편마다 하나
  const mine = (b) => b.players[V.player].team, sizes = (b) => { const s = new Array(b.teams).fill(0); for (const u of b.units) if (u.alive && !u.guide) s[u.team] += u.price * u.hp / u.maxHp; return b.teams === 2 && mine(b) ? s.reverse() : s; };
  // 셋 넷이 하는 판에서 누가 다 쓰러졌는지 적고 알린다
  function falls(b) {
    for (const p of b.players) {
      if (G.tale.out[p.id] !== undefined || !G.friends.down(b, p)) continue; G.tale.out[p.id] = b.now; const name = G.friends.nameOf(p.id), left = b.players.filter((q) => G.tale.out[q.id] === undefined).length;
      if (p.id !== V.player && name && !b.over) UI.news(`${G.friends.mark(G.hue(b, V.player, p.id))}${G.friends.sir(p.id, true)}이 다 쓰러졌어요. ${['', '한', '두', '세'][left]} 명 남았어요`, 'out');
    }
  }
  function step() {
    const b = G.battle; for (const o of minds) if (b.now % o.every === 0) for (const c of o.mind.think(b.observe(o.who))) b.command(c);
    G.net.before(); b.step(); G.net.after(b);
  }
  // 통신이 붙은 판(G.match.net)은 스텝을 net 이 돌린다. 스텝의 앞뒤에 할 일을 내준다. pick: 대기실에서 부대를 꾸미러 왔을 때 돌아갈 길
  G.net = { pick: null, before: () => { if (!G.pilot.on) I.lead(); I.step(); G.pilot.step(G.battle); }, after: (b) => { V.step(); if (b.players.length > 2) falls(b); if (b.now % 30 === 1) trend.push(sizes(b)); } };
  // 셋 넷이 겨루다 내 병사가 다 쓰러지면 끝날 때까지 전장 전체를 본다. 같은 편이 남아 있으면 그대로 우리 편 시야다
  let rushed = null;
  function spectate(b) {
    if (G.watching && G.match.net.fast && rushed !== b && !b.over) { rushed = b; UI.watch('봇끼리 남았어요. 끝까지 네 배로 빨리 보여 줘요'); }
    if (G.watching || !G.match.net || b.over || b.players.length < 3 || !G.friends.down(b, b.players[V.player])) return; const pal = b.teams < 3 && b.players.find((p) => p.id !== V.player && p.team === mine(b));
    if (pal) { G.watching = true; I.cancel(); G.sel.clear(); UI.watch(`내 병사는 다 쓰러졌어요. ${G.friends.sir(pal.id, true)}이 아직 싸우고 있어요`); G.friends.follow(b, pal.id); return; }
    G.lifted = !G.noFog; G.watching = G.noFog = true; W.fog.on = false; I.cancel(); G.sel.clear(); W.zoom = W.far(); W.jump(...W.field.flag); UI.watch('다 쓰러졌어요. 왼쪽 위의 이름을 누르면 그 부대를 볼 수 있어요'); }
  function frame(at) {
    requestAnimationFrame(frame); const t0 = performance.now(); const real = Math.min(0.1, Math.max(0, (at - last) / 1000)); last = at; if (G.playing && G.match.net) G.match.net.pump(); const b = G.battle; if (!b) return; W.time += real;
    let dt = 0; if (G.playing && G.match.net) { dt = b.over ? 0 : real; bank = G.match.net.alpha() * STEP; spectate(b); } else if (G.playing && !G.paused && !b.over) { dt = real * G.speed; bank += dt; let n = 0; while (bank >= STEP && !b.over && n < 12) { step(); bank -= STEP; n++; } if (n === 12) bank = 0; } // 뒤처지면 따라잡지 않고 버린다. 멈칫한 뒤 갑자기 빨라지지 않게
    G.Ease.frame(at, performance.now() - t0); if (b.over && G.playing) { if (!endAt) { endAt = at + V.falling() * 1000 + SAY; trend.push(sizes(b)); I.cancel(); } if (!said && at > endAt - SAY) finish(); if (at > endAt) { G.playing = false; UI.result(trend); } }
    if (G.playing) { I.frame(); I.camera(real); } else { look += real; W.aim(b.over ? W.x : W.field.w / 2 + Math.sin(look * 0.05) * W.field.w * 0.3, b.over ? W.y : W.field.h / 2 + Math.sin(look * 0.037) * W.field.h * 0.14, real, false); }
    if (b.over) V.after += real;
    V.frame(b.over ? 1 : Math.min(1, bank / STEP), dt || (b.over ? real : 0), real); W.render(b);
    if (G.playing && at - hud > 90) { hud = at; UI.frame(); UI.hint(); }
  }
  // 방장과 상태가 어긋난 채 끝났으면 결과는 방장 것을 따른다
  G.result = () => (G.match.net && G.match.net.summary ? G.match.net.summary.result : G.battle.result);
  function finish() { said = true; const r = G.result(), win = r.winner === mine(G.battle); V.say(W.x, W.y, win ? '이겼다!' : r.winner < 0 ? '비겼다' : '졌다…', win ? '#ffe08a' : '#ffffff', 44, 2.4); G.sound(win ? 'win' : 'lose'); }
  // 다른 창에 다녀오면 멈춰 둔다
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.playing && !G.battle.over && (G.match.bots.length || G.match.alone)) UI.pause(true); last = performance.now(); });

  if (G.phone) { // 휴대폰용은 따로 만든다. 컴퓨터로 옮겨 갈 주소만 건넨다
    const N = window.SnowNet, room = new URLSearchParams(location.search).get('room'), box = document.getElementById('phone'), url = N.homeUrl(room), tap = box.querySelector('button'); box.hidden = false; box.querySelector('small').textContent = url;
    if (room) box.querySelector('span').textContent = '컴퓨터에서 하는 게임이에요. 이 주소를 컴퓨터에서 열면 친구 방으로 들어가요.';
    tap.onclick = () => N.copy(url).then((ok) => { tap.textContent = ok ? '복사했어요' : '아래 주소를 길게 눌러 복사해 주세요'; }); return;
  }
  W.resize(); V.shoot(G.usable.map((u) => u.id)); UI.layout(); V.resize();
  enter(solo({ slots: G.PRESETS[0].slots, buff: 'tough' }, 7, 'open')); UI.setup(); requestAnimationFrame(frame);
})(window.SnowGame);
