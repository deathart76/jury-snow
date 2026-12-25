// 살금살금 깃발: 내 병사가 적에게 안 보이는 동안 몸이 옅어지고, 들키는 순간 무리 위에 눈 모양이 한 번 뜬다.
// 병사 하나하나가 아니라 가까이 모인 무리마다 말한다. 누가 먼저 들켰는지까지 보이면 안개 속 적이 선 자리를 되짚을 수 있기 때문이다.
(function (G) {
  'use strict';
  const S = {}, NEAR = 9, PALE = 0.52, state = new Map(); let b = null, me = 0, on = false, pale = new Set(), eyes = [], last = -9;
  S.start = (battle, player) => { b = battle; me = player; const p = b.players[me]; on = !!p.faction && p.faction.big === 'sneak'; state.clear(); pale = new Set(); eyes = []; last = -9; };
  const seenBy = (u) => { for (let t = 0; t < b.teams; t++) if (t !== u.team && b.visible(t, u)) return true; return false; };
  // 다섯 스텝마다: 가까운 병사끼리 무리로 묶고, 무리에서 하나라도 보이면 모두 보이는 것으로 친다
  S.step = () => {
    if (!on || b.over || b.now % 5) return; const left = b.bodies.filter((u) => u.owner === me); pale = new Set();
    while (left.length) {
      const l = [left.pop()]; for (let i = 0; i < l.length; i++) for (let j = left.length - 1; j >= 0; j--) if (Math.hypot(left[j].x - l[i].x, left[j].y - l[i].y) < NEAR) l.push(...left.splice(j, 1));
      const seen = l.some(seenBy); let long = 0; for (const u of l) { const o = state.get(u.id) || { hid: 0 }; long = Math.max(long, o.hid); o.hid = seen ? 0 : o.hid + 5; state.set(u.id, o); if (o.hid >= 20) pale.add(u.id); }
      if (seen && long >= 60 && b.now > 30) { const x = l.reduce((v, u) => v + u.x, 0) / l.length, y = l.reduce((v, u) => v + u.y, 0) / l.length; eyes.push({ x, y, t: performance.now() }); if (performance.now() - last > 4000) G.sound('found', 0.5); last = performance.now(); }
    }
  };
  S.hide = (u) => (pale.has(u.id) ? PALE : 0);
  // 눈 모양 한 번: 떴다가 사라진다
  S.draw = (c) => {
    eyes = eyes.filter((e) => performance.now() - e.t < 1400); for (const e of eyes) {
      const k = (performance.now() - e.t) / 1400, p = G.W.toScreen(e.x, e.y, 2.4), s = 1.5 * (k < 0.12 ? 0.5 + k * 4.2 : 1), open = Math.min(1, k * 7); if (!G.W.onScreen(p)) continue;
      c.save(); c.globalAlpha = Math.min(1, (1 - k) * 3); c.translate(p.x, p.y); c.scale(s, s); c.beginPath(); c.moveTo(-17, 0); c.quadraticCurveTo(0, -15 * open, 17, 0); c.quadraticCurveTo(0, 15 * open, -17, 0); c.closePath(); c.fillStyle = '#ffffff'; c.strokeStyle = '#1d2a4d'; c.lineWidth = 3; c.lineJoin = 'round'; c.fill(); c.stroke(); c.beginPath(); c.arc(0, 0, 5.2 * open, 0, 7); c.fillStyle = '#1d2a4d'; c.fill(); c.restore();
    }
  };
  G.Sneak = S;
})(window.SnowGame);
