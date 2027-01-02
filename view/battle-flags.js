// 깃발 훔치기(rules.md 5.9절)의 그림과 알림: 캠프 깃발, 뽑는 중 고리, 길잡이가 진 깃발, 꽂은 자리의 바닥, 작은 지도.
// 전투의 상태(b.banners)와 사건('banner')을 읽기만 한다. 깃발 규칙을 끈 판에서는 캠프 깃발이 제자리에 서 있기만 한다.
(function (G) {
  'use strict';
  const T = window.THREE, V = G.V, W = G.W, PI = Math.PI, SPS = 30, X = {};
  let b = null, me = 0, wall = 0; const rung = new Map(), gone = new Set(); // gone: 비어 있는 것을 우리가 눈으로 본 캠프. 못 본 일은 그림으로 새어 나가지 않는다
  const tint = (id) => G.M.TEAMS[G.hue(b, V.player, id)].color, who = (id) => G.friends.nameOf(id) || (b.players.length > 2 ? `${id + 1}번` : '상대'), list = () => b.banners || [];
  const sees = (f) => G.noFog || b.players[f.owner].team === me || (f.at >= 0 && b.players[f.at].team === me) || W.fog.at(f.x, f.y);
  const mate = (id) => id >= 0 && b.players[id].team === me;
  X.start = (battle) => { b = battle; me = b.players[V.player].team; gone.clear(); rung.clear(); };
  X.room = (p) => { const g = b.units[b.players[V.player].guide]; return b.flagRoom(p.x, p.y, g && b.flagOf(g)); };
  X.held = () => { const g = b && b.units[b.players[V.player].guide]; return g ? b.flagOf(g) : null; };
  // 가장 가까운 내 진영(빼앗기지 않은 캠프와 꽂은 깃발). 눈폭풍에 먹힌 깃발은 뺀다
  X.home = (x, y) => { const s = b.storm(), p = b.players[V.player], c = p.camp; let best = c, d = b.campOpen(p) ? Math.hypot(c.x - x, c.y - y) : Infinity; for (const f of list()) { const k = Math.hypot(f.x - x, f.y - y); if (f.state === 'up' && f.at === V.player && k < d && Math.hypot(f.x - s.x, f.y - s.y) < (s.next ? s.next.r : s.r) - 3) { best = { x: f.x, y: f.y }; d = k; } } return best; };
  X.place = (x, y) => (list().some((f) => f.state === 'up' && f.at === V.player && Math.hypot(f.x - x, f.y - y) < 10) ? '깃발에' : '');

  X.event = (e) => {
    if (e.k !== 'banner') return; const mine = e.player === V.player, ours = mate(e.flag), near = { x: e.x, y: e.y };
    const warn = (msg) => { G.UI.toast(msg, true); G.sound('alarm'); V.note(near.x, near.y); };
    if (e.what === 'touch' && !mate(e.player)) { const last = rung.get(e.flag); if (last !== undefined && b.now - last < 300 && b.now >= last) return; if (ours || mate(e.at)) rung.set(e.flag, b.now); } // 맞고 떨어졌다 다시 붙기를 되풀이해도 10초에 한 번만 알린다
    if (mate(e.at) && !mate(e.player)) { if (e.what === 'touch') warn('꽂아 둔 깃발을 상대 길잡이가 뽑고 있어요!'); else warn('꽂아 둔 깃발을 잃었어요'); return; }
    if (e.what === 'touch') { if (ours && !mate(e.player)) warn(e.flag === V.player ? '상대 길잡이가 내 깃발을 뽑고 있어요!' : `${who(e.flag)} 깃발을 뽑고 있어요!`); return; }
    if (e.what === 'take') { if (mine) { G.UI.toast(`깃발을 뽑았어요! ${G.Input.keyName.skill(1)} 를 누르고 꽂을 곳을 골라요`); G.sound('found'); V.say(e.x, e.y - 1, '뽑았다!', '#ffffff', 20); } else if (ours) warn(e.flag === V.player ? `내 깃발을 빼앗겨 캠프에서 못 쉬어요! ${b.units[b.players[V.player].guide].urged ? '빨라진 ' : ''}길잡이로 5초 닿으면 되찾아요` : `${who(e.flag)} 깃발을 빼앗겼어요!`); return; }
    if (e.what === 'up') { if (G.noFog || mate(e.player) || ours || W.fog.at(e.x, e.y)) { V.puff(e.x, e.y, 0.2, 16, 1.6, 0.24); V.ring(e.x, e.y, G.D.RULES.camp.radius, tint(e.player), 0.9); } if (mine) { G.UI.toast('여기도 내 진영이에요! 곁에서 쉬면 낫고, 예비대가 이리로 와요'); G.sound('found'); } else if (ours && !mate(e.player)) warn('상대가 내 깃발을 꽂았어요! 길잡이로 5초 닿으면 되찾아요'); return; }
    if (e.what === 'drop') { if (mine) G.UI.toast('길잡이가 쓰러져 깃발을 떨어뜨렸어요', true); else if (ours) { G.UI.toast('깃발이 떨어졌어요! 길잡이로 5초 닿으면 되찾아요'); V.note(near.x, near.y, true); } return; }
    if (e.what === 'home' && ours) { G.UI.toast(e.flag === V.player ? '깃발이 제자리로 돌아왔어요! 캠프에서 다시 쉴 수 있어요' : '깃발이 제자리로 돌아왔어요'); G.sound('found'); }
  };

  // 캠프 깃발(battle-world 가 만든 깃대와 천)을 지금 자리로 옮긴다. 든 깃발은 길잡이 등에 그린다
  X.frame = (floor, crowd, t, real) => {
    wall = real; const R = G.D.RULES.camp.radius;
    for (const f of list()) {
      const cloth = W.flags[f.owner], pole = W.poles[f.owner]; if (!cloth) continue; const home = f.state === 'home', see = sees(f); if (W.fog.at(f.hx, f.hy) || G.noFog) { if (home) gone.delete(f.owner); else gone.add(f.owner); }
      if (!home && mate(f.owner)) gone.add(f.owner); if (home && mate(f.owner)) gone.delete(f.owner);
      const still = !home && !see && !gone.has(f.owner), on = home ? true : still || (see && f.state !== 'held'), x = still || home ? f.hx : f.x, y = still || home ? f.hy : f.y, z = W.high(x, y), lie = f.state === 'drop' && !still ? 0.45 : 0;
      pole.visible = cloth.visible = on; pole.position.set(x - lie * 1.2, 1.7 + z - lie, y); pole.rotation.z = lie * 1.6; cloth.position.set(x - lie * 3.6, 2.85 + z - lie * 3, y);
      const own = f.at >= 0 && !still ? f.at : f.owner, m = cloth.material; if (cloth.userData.own !== own) { if (cloth.userData.own === undefined || cloth.userData.own === f.owner) cloth.userData.look = [m.map, m.color.clone()]; if (own === f.owner) { m.map = cloth.userData.look[0]; m.color.copy(cloth.userData.look[1]); } else { m.map = null; m.color.set(tint(own)); } m.needsUpdate = true; cloth.userData.own = own; }
      if (see && f.state === 'up') { floor.lay(f.x, f.y, R, tint(f.at), 0.2 + 0.04 * Math.sin(t * 2), 0.0115); crowd.fx('puff', f.x, -0.05, f.y, 0.42, '#ffffff'); }
      if (see && f.state === 'held') { const s = V.units.get(f.by), gx = s.rx, gy = s.ry; if (gx !== undefined) { const c = tint(f.owner); crowd.fx('block', gx - 0.1, 1.75, gy, [0.1, 2.3, 0.1], '#8a6a52'); for (let i = 0; i < 4; i++) crowd.fx('block', gx + 0.15 + i * 0.32, 2.5 + Math.sin(t * 6 - i * 0.9) * 0.05, gy, [0.33, 0.8, 0.07], c, [0, Math.sin(t * 6 - i * 0.9) * 16, 0]); } }
    }
  };
  // 화면 위 글과 고리: 뽑는 데 남은 시간, 화면 밖에서 벌어지는 일의 방향
  X.over = (c, text, edge) => {
    const S = G.D.RULES.guide.steal;
    for (const f of list()) {
      if (f.who < 0) { if (f.state === 'held' && mate(f.owner) && !G.noFog && !W.onScreen(W.toScreen(f.x, f.y), 20)) edge(f, '#ff5a3c', 7, 0.9); continue; }
      const g = b.units[f.who], ours = g.team === me; if (!ours && !mate(f.owner) && !mate(f.at) && !(sees(f) && b.visible(me, g))) continue; const p = W.toScreen(f.x, f.y, 3.9); if (!W.onScreen(p, 10)) { if (!ours) edge(f, '#ff5a3c', 8, 0.95); continue; }
      const k = f.work / S.steps; c.globalAlpha = 1; c.beginPath(); c.arc(p.x, p.y, 17, 0, 7); c.fillStyle = 'rgba(29,42,77,0.82)'; c.fill(); c.beginPath(); c.arc(p.x, p.y, 13.5, -PI / 2, -PI / 2 + PI * 2 * k); c.lineWidth = 5; c.strokeStyle = ours ? '#5fe3a1' : '#ff6a4a'; c.stroke(); text(String(Math.max(1, Math.ceil((S.steps - f.work) / SPS))), p.x, p.y + 5, 14, '#ffffff');
      if (ours && g.owner === V.player) text(mate(f.owner) ? '되찾는 중' : '깃발 뽑는 중', p.x, p.y - 24, 13, '#ffffff');
    }
  };
  X.mini = (c, small) => { for (const f of list()) { if (f.state === 'home' || !sees(f)) continue; const s = 4.6 * small, col = f.at >= 0 ? tint(f.at) : tint(f.owner); if (f.state === 'up') { c.globalAlpha = 0.45; c.fillStyle = col; c.beginPath(); c.arc(f.x, f.y, 5, 0, 7); c.fill(); c.globalAlpha = 1; } c.save(); c.translate(f.x, f.y); if (W.tall) c.rotate(PI / 2); c.strokeStyle = '#1d2a4d'; c.lineWidth = 1.3 * small; c.fillStyle = col; c.beginPath(); c.moveTo(0, s); c.lineTo(0, -s); c.lineTo(s * 1.3, -s * 0.5); c.lineTo(0, 0); c.stroke(); c.fill(); c.restore(); } };
  G.Flags = X;
})(window.SnowGame);
