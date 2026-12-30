// 골라 끼는 스킬의 모습과 소리. 상태는 읽기만 한다.
// 바닥에 까는 것은 옅게, 우리 것은 민무늬, 상대 것은 빗금(battle-song.js 의 판). 병사마다 뜨는 표시는 두지 않고 몸으로 보인다:
//   얼음 갑옷 = 몸에 붙은 얼음판(남은 만큼), 눈 나눠 주기 = 눈붙이가 줄고 받은 병사가 통통해짐, 버팀 가락·버티기 = 낮게 버틴 몸과 발목까지 쌓인 눈
(function (G) {
  'use strict';
  const V = G.V, W = G.W, crowd = W.crowd, PI = Math.PI, SPS = 30, clamp = G.clamp, lerp = G.lerp, OUR = '#2a7de0', FOE = '#f0482c', DEG = 180 / PI;
  let b = null, me = 0, now = 0, bits = [], warns = new Map(), swell = new Map(), heaps = new Map(), hops = new Map(), pants = new Map(), ropes = new Map(), tugs = new Map(), lines = new Map(), trailed = 0;
  const M = G.Moves = { start(battle, team) { b = battle; me = team; bits = []; warns.clear(); swell.clear(); heaps.clear(); hops.clear(); pants.clear(); ropes.clear(); tugs.clear(); lines.clear(); trailed = 0; } };
  const shown = (u) => u.team === me || G.noFog || b.visible(me, u), seen = (x, y) => G.noFog || W.fog.at(x, y), hue = (foe) => (foe ? FOE : OUR);
  const loud = (o) => clamp(1.25 - Math.hypot(o.x - W.x, o.y - W.y) / Math.max(22, W.w / W.px * 0.7), 0, 1), at = (u) => { const s = V.units.get(u.id); return { x: s.rx ?? u.x, y: s.ry ?? u.y }; };
  const add = (k, life, o) => { if (bits.length < 40) bits.push(Object.assign({ k, life, t: now }, o)); };
  // 제 모형의 '스킬' 동작이 다른 스킬의 모습인 것들. 평소 던지는 동작으로 쓴다
  const PLAIN = new Set(['bounce', 'shareSnow', 'iceArmor', 'snowHeap', 'tripleShot', 'headwind', 'tailwind', 'stomp', 'brace', 'snowFling', 'digOut', 'pointBlank', 'mittenGrab', 'tumble', 'throwTrap', 'rescue', 'tickBoulder', 'shieldPush', 'drag', 'scatter', 'lineFence', 'smoke', 'decoy']); M.plain = (u) => !!u.cast && PLAIN.has(u.cast.id);
  M.still = (u) => u.dug > 0 || (!!u.cast && u.cast.id === 'digIn'); // 눈 속으로 들어가는 폭죽은 터지려는 몸짓을 하지 않는다
  const FREE = new Set(['bellTrap', 'springPad', 'hardBrake', 'snowTail']); M.free = (id) => FREE.has(id); // 걸음을 멈추지 않고 제 '스킬' 동작을 하는 것

  M.event = (e) => {
    now = b.now / SPS; const u = e.k === 'heap' ? null : b.units[e.id];
    switch (e.k) {
      case 'reserve': if (b.players[e.player].waves.latePermille) for (const id of e.ids) pants.set(id, now + ((id * 0.37) % 1) * 0.3); return; // 뛰어오느라 지친 무리
      case 'skill': if (e.skill === 'stomp') { const sk = u.skills.find((o) => o.id === 'stomp'); warns.set(u.id, { t: now, sec: sk.windup / SPS, r: sk.p.radius + u.r }); } else if (e.skill === 'drag' || e.skill === 'lineFence') { const sk = u.skills.find((o) => o.id === e.skill), t = e.skill === 'drag' ? b.draggable(u, sk.p.range) : null; if (e.skill === 'drag' && !t) return; warns.set(u.id, { t: now, sec: sk.windup / SPS, kind: e.skill, p: sk.p, to: t ? t.id : -1, x: e.x, y: e.y }); if (shown(u) && (u.team !== me || t)) G.sound(t ? 'growl' : 'throw', loud(u)); } return;
      case 'skillCut': warns.delete(e.id); if (shown(u)) { V.puff(u.x, u.y, 0.9, 7, 0.7, 0.13, '#8d97ad', 0.5); G.sound('cutOff', loud(u)); } return;
      case 'stomp': warns.delete(e.id); if (!shown(u)) return; add('ring', 0.45, { x: u.x, y: u.y, r: e.r, foe: u.team !== me }); V.puff(u.x, u.y, 0.15, 20, e.r, 0.26, '#ffffff', 0.55); G.sound('ram', loud(u)); G.sound('thump', loud(u)); if (e.ids.length && W.onScreen(W.toScreen(u.x, u.y))) W.shake(0.5); return;
      case 'bounce': if (seen(e.x, e.y)) { V.puff(e.x, e.y, 0.8, 5, 0.6, 0.1); G.sound('boing', loud(e)); } return;
      case 'armor': if (!shown(u)) return; if (e.what === 'on') G.sound('coat', loud(u)); else if (e.what === 'hit') G.sound('ting', loud(u)); else if (e.what === 'break') { add('split', 0.5, { id: u.id, x: u.x, y: u.y }); G.sound('ice', loud(u)); } return;
      case 'share': if (shown(u) || shown(b.units[e.to])) { add('gift', 0.42, { id: u.id, to: e.to }); swell.set(u.id, { t: now, sec: 1.4, k: -0.17 }); swell.set(e.to, { t: now + 0.4, sec: 1.1, k: 0.24, pop: true }); G.sound('throw', loud(u)); } return;
      case 'heap': if (e.what === 'on') { const o = b.heaps.find((q) => q.id === e.id); if (o && (o.team === me || seen(o.x, o.y))) { V.puff(o.x, o.y, 0.3, 12, 1.1, 0.22); G.sound('thump', loud(o)); } } else { const o = heaps.get(e.id); heaps.delete(e.id); if (o && (o.team === me || seen(o.x, o.y))) V.puff(o.x, o.y, 0.3, e.why === 'boom' ? 18 : 8, e.why === 'boom' ? 1.8 : 0.8, 0.22); } return;
      case 'tailwind': if (shown(u)) { add('tail', 1, { x: e.x + e.dx * e.len / 2, y: e.y + e.dy * e.len / 2, len: e.len, wide: e.width, yaw: Math.atan2(-e.dy, e.dx), foe: e.team !== me }); G.sound('breeze', loud(u)); } return;
      case 'headwind': if (shown(u)) { add('gale', 0.5, { x: e.x, y: e.y, dx: e.dx, dy: e.dy, r: e.r, yaw: Math.atan2(-e.dy, e.dx), foe: e.team !== me }); G.sound('gale', loud(u)); } return;
      case 'spin': if (shown(u)) { if (e.what === 'on') G.sound('whirl', loud(u)); else if (e.what === 'hit' && e.ids.length) G.sound('thump', loud(u)); } return;
      case 'dash': if (!shown(u)) return; hops.set(u.id, { t: now, sec: Math.max(0.2, e.t / SPS), kind: e.kind }); V.puff(e.x, e.y, 0.15, e.kind === 'tumble' ? 14 : 8, 0.9, 0.2); G.sound({ backHop: 'boing', bail: 'breeze', shieldPush: 'thump', tumble: 'ram', jump: 'boing' }[e.kind] || 'boing', loud(u)); return;
      case 'fan': if (!shown(u)) return; add('fan', e.kind === 'pointBlank' ? 0.5 : 0.4, { x: e.x, y: e.y, dx: e.dx, dy: e.dy, r: e.r, half: Math.acos(clamp(e.side, 0, 1)), yaw: Math.atan2(-e.dy, e.dx), big: e.kind === 'pointBlank', foe: e.team !== me }); if (e.kind === 'brake') hops.set(u.id, { t: now, sec: 0.7, kind: 'brake' }); G.sound({ fling: 'throw', pointBlank: 'boom', brake: 'gale' }[e.kind] || 'throw', loud(u) * (e.kind === 'pointBlank' ? 0.7 : 1)); return;
      case 'mitten': if (!shown(u)) return; add('ring', 0.5, { x: e.x, y: e.y, r: e.r, foe: u.team !== me }); e.ids.forEach((id, i) => { const v = b.units[id]; if (shown(v)) add('mitten', 0.55 + i * 0.05, { x: v.x, y: v.y, id: u.id, hex: G.M.TEAMS[G.hue(b, V.player, v.owner)].color }); }); G.sound('coat', loud(u)); if (e.ids.some((id) => b.units[id].owner === V.player)) V.say(e.x, e.y - 1, '장갑을 뺏겼어요! 스킬이 늦어져요', '#ffd0c4', 18, 1.4); return;
      case 'digOut': if (!shown(u)) return; add('ring', 0.5, { x: e.x, y: e.y, r: e.r, foe: u.team !== me, soft: 0.5 }); add('dug', 0.7, { x: e.x, y: e.y, r: e.r }); V.puff(e.x, e.y, 0.1, 7, e.r * 0.8, 0.16); G.sound('thump', loud(u)); return;
      case 'dig': if (!shown(u)) return; V.puff(u.x, u.y, 0.1, e.what === 'out' ? 16 : 9, 0.9, 0.2); G.sound(e.what === 'in' ? 'coat' : 'pop', loud(u)); return;
      case 'rope': if (e.what === 'miss') { ropes.delete(e.id); return; } if (e.what === 'throw') { if (shown(u)) { ropes.set(e.id, { t: now, sec: Math.max(0.1, e.t / SPS), to: e.to, dx: e.dx, dy: e.dy, dist: e.dist }); G.sound('throw', loud(u)); } } else if (shown(u)) { ropes.set(e.id, { t: now, sec: e.t / SPS, to: e.to, pull: true }); G.sound('boing', loud(u)); } return;
      case 'trail': if (shown(u)) G.sound('breeze', loud(u)); return;
      case 'trap': if (!e.kind || e.kind === 'pit') return; if (shown(u) || seen(e.x, e.y)) { add(e.kind === 'bell' ? 'bell' : 'sprung', e.kind === 'bell' ? 1.2 : 0.5, { x: e.x, y: e.y, id: u.id }); G.sound(e.kind === 'bell' ? 'gift' : 'boing', loud(e)); } return;
      case 'regroup': if (u.team === me || seen(e.x, e.y)) { const c = b.players[e.player].camp, d = Math.hypot(c.x - e.x, c.y - e.y) || 1; add('home', 1.5, { x: e.x, y: e.y, dx: (c.x - e.x) / d, dy: (c.y - e.y) / d }); } return; // 다시 뭉치는 눈: 쓰러진 자리에서 눈송이가 제 캠프 쪽 하늘로
      case 'blade': if (e.what === 'fill') { if (shown(u) || seen(e.x, e.y)) { V.puff(e.x, e.y, 0.2, 14, 1, 0.24); add('filled', 1.6, { x: e.x, y: e.y }); G.sound('thump', loud(e)); } return; } if (!shown(u)) return; if (e.what === 'on') { V.puff(u.x + u.fx * u.r * 1.6, u.y + u.fy * u.r * 1.6, 0.2, 8, 0.8, 0.18); G.sound('clang', loud(u)); } return;
      case 'drag': warns.delete(e.id); if (e.what === 'on') { tugs.set(u.id, { t: now, sec: e.t / SPS, to: e.to, dx: e.dx, dy: e.dy, dist: e.dist, x: b.units[e.to].x, y: b.units[e.to].y }); if (shown(u)) { V.puff(b.units[e.to].x, b.units[e.to].y, 0.5, 9, 0.8, 0.18); G.sound('hit', loud(u)); G.sound('growl', loud(u)); } } else { const g = tugs.get(u.id), v = g && b.units[g.to]; tugs.delete(u.id); if (g && (shown(u) || shown(v))) { const q = at(v); add('haul', 1.2, { x0: g.x, y0: g.y, x1: q.x, y1: q.y, foe: u.team !== me, hex: hue(u.team !== me) }); } if (e.what === 'miss' && shown(u)) { V.puff(u.x + u.fx * 0.8, u.y + u.fy * 0.8, 0.5, 5, 0.5, 0.11, '#8d97ad', 0.5); G.sound('cutOff', loud(u) * 0.6); } } return;
      case 'patch': if (!shown(u)) return; if (e.what === 'on') G.sound('coat', loud(u)); else if (e.what === 'tick') { if (e.n > 0) { V.puff(u.x, u.y, 0.6, 6, 0.55, 0.13); G.sound('pat', loud(u)); } } else if (e.cut) { V.puff(u.x, u.y, 0.5, 16, 1.1, 0.2); G.sound('cutOff', loud(u)); if (u.owner === V.player) V.say(u.x, u.y - 1, '맞아서 끊겼어요', '#ffd0c4', 16, 1.1); } else { swell.set(u.id, { t: now, sec: 0.7, k: 0.18, pop: true }); G.sound('heal', loud(u)); } return;
      case 'fence': if (e.what === 'on') { warns.delete(e.id); if (shown(u) || seen((e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2)) { for (const [x, y] of [[e.x0, e.y0], [e.x1, e.y1]]) V.puff(x, y, 0.15, 7, 0.6, 0.16); G.sound('thump', loud(u) * 0.8); } } else if (e.what === 'trip') { const l = lines.get(e.fence); if (l) { l.shake = now; } if (shown(u) || seen(e.x, e.y)) { V.puff(e.x, e.y, 0.15, 12, 1, 0.22); hops.set(u.id, { t: now, sec: 0.5, kind: 'trip' }); G.sound('twang', loud(e)); } } else { const l = lines.get(e.fence); lines.delete(e.fence); if (l && (l.team === me || seen((l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2))) { add('snap', 0.45, l); if (e.why !== 'time') G.sound('cutOff', loud({ x: (l.x0 + l.x1) / 2, y: (l.y0 + l.y1) / 2 })); } } return;
      case 'brace': if (!shown(u)) return; if (e.what === 'on') { V.puff(u.x, u.y, 0.1, 8, 0.7, 0.16); G.sound('thump', loud(u) * 0.7); } else if (e.what === 'block') { V.puff(u.x + u.fx * 0.7, u.y + u.fy * 0.7, 0.75, 4, 0.4, 0.09); G.sound('ting', loud(u)); } return;
    }
  };
  // 번쩍 폭죽: 하얗게 번쩍. 터지는 눈덩이(검은 연기와 파편)와 다르다. 그렸으면 참
  M.boom = (e) => { now = b.now / SPS; if (e.kind === 'scatter') { if (seen(e.x, e.y)) { V.puff(e.x, e.y, 0.1, 9, e.r * 0.75, 0.24); add('splat', 0.4, { x: e.x, y: e.y, r: e.r }); G.sound('patter', loud(e)); } return true; } if (e.kind !== 'flash') return false; if (seen(e.x, e.y)) { add('flash', 0.5, { x: e.x, y: e.y, r: e.r }); G.sound('flash', loud(e)); } return true; };

  M.leap = (u) => { const h = hops.get(u.id); return h && h.kind === 'jump' ? clamp((now - h.t) / h.sec, 0, 1) : -1; };
  // 흩뿌린 눈덩이가 떨어질 여덟 자리. 엔진의 SPRAY8 과 같은 자리: 앞의 둘은 안쪽, 여섯은 바깥쪽
  M.spray = (p, P) => [4, 12, 0, 3, 5, 8, 11, 13].map((d, i) => ({ x: p.x + Math.cos(d * PI / 8) * (i < 2 ? P.inner : P.outer), y: p.y + Math.sin(d * PI / 8) * (i < 2 ? P.inner : P.outer) }));
  // 낚싯줄 울타리: 양 끝 말뚝과, 줄에 매단 편 색 깃발 조각. up 줄이 팽팽한 정도(0 바닥에 늘어짐, 1 다 섬), sway 걸려서 흔들리는 정도
  M.fence = (x0, y0, x1, y1, hex, up = 1, sway = 0, bare = false) => {
    const d = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / d, uy = (y1 - y0) / d, yaw = Math.atan2(-uy, ux) * DEG, n = Math.max(4, Math.round(d / 0.75)), h = 0.14 + 0.5 * up;
    for (const [x, y] of [[x0, y0], [x1, y1]]) { crowd.fx('block', x, 0.45, y, [0.17, 0.95, 0.17], '#8a5a34', [0, yaw, 0]); crowd.fx('ball', x, 0.96, y, 0.15, hex); crowd.fx('ball', x, 0.03, y, [0.34, 0.16, 0.34]); }
    if (bare) return; crowd.fx('rope', (x0 + x1) / 2, h, (y0 + y1) / 2, [d, 0.07, 0.07], '#5a4636', [0, yaw, 0]);
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n * d, w = Math.sin(now * 5 + i * 1.7) * 9 + Math.sin(now * 38 + i) * 40 * sway; crowd.fx('block', x0 + ux * k, h - 0.17, y0 + uy * k, [0.42, 0.38, 0.05], i % 2 ? '#ffffff' : hex, [w, W.yaw * DEG, 0]); }
  };

  // 친 울타리의 줄과 깃발, 끌려간 자취는 병사 위에 그린다. 난전에서도 가려지지 않는다
  M.paint = (c) => {
    c.save(); c.lineCap = c.lineJoin = 'round';
    for (const o of b.fences || []) {
      const l = lines.get(o.id); if (!l || (o.team !== me && !seen((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2))) continue; const up = clamp(1 - (o.armAt - b.now) / Math.max(1, o.armAt - o.born), 0, 1) ** 2, sway = Math.max(0, 1 - (now - l.shake) * 2), h = 0.2 + 0.6 * up, d = Math.hypot(o.x1 - o.x0, o.y1 - o.y0), n = Math.max(4, Math.round(d / 0.75)), z = W.px / 30;
      const p = (k, dip = 0) => W.toScreen(o.x0 + (o.x1 - o.x0) * k, o.y0 + (o.y1 - o.y0) * k, h - dip), rope = () => { c.beginPath(); for (let i = 0; i <= n; i++) { const q = p(i / n, 0.05 * Math.sin(i / n * PI) + (i % 2 ? 0.12 : -0.12) * sway * Math.sin(now * 40)); if (i) c.lineTo(q.x, q.y); else c.moveTo(q.x, q.y); } c.stroke(); };
      c.globalAlpha = Math.min(1, (o.until - b.now) / 15); c.strokeStyle = '#ffffff'; c.lineWidth = 4.5 * z; rope(); c.strokeStyle = '#5a4636'; c.lineWidth = 2 * z; rope();
      for (let i = 0; i < n; i++) { const q = p((i + 0.5) / n), w = 4.6 * z, t = Math.sin(now * 5 + i * 1.7) * 1.5 * z; c.fillStyle = i % 2 ? '#ffffff' : l.hex; c.beginPath(); c.moveTo(q.x - w, q.y); c.lineTo(q.x + w, q.y); c.lineTo(q.x + t, q.y + 10 * z); c.closePath(); c.fill(); }
    }
    for (const q of bits) if (q.k === 'haul') { // 어디서 어디로 끌려갔나
      const k = (now - q.t) / q.life, a = W.toScreen(q.x0, q.y0, 0.5), e = W.toScreen(q.x1, q.y1, 0.5), d = Math.hypot(e.x - a.x, e.y - a.y); if (d < 12) continue; const x = (e.x - a.x) / d, y = (e.y - a.y) / d, w = 7 * W.px / 30; c.globalAlpha = 0.85 * Math.min(1, (1 - k) * 2.5); c.fillStyle = q.hex;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(e.x - x * w * 2.2 - y * w * 0.6, e.y - y * w * 2.2 + x * w * 0.6); c.lineTo(e.x - x * w * 2.2 - y * w * 1.5, e.y - y * w * 2.2 + x * w * 1.5); c.lineTo(e.x, e.y); c.lineTo(e.x - x * w * 2.2 + y * w * 1.5, e.y - y * w * 2.2 - x * w * 1.5); c.lineTo(e.x - x * w * 2.2 + y * w * 0.6, e.y - y * w * 2.2 - x * w * 0.6); c.closePath(); c.fill(); // 끌려간 쪽으로 굵어지는 화살
    }
    c.restore();
  };

  // 몸짓: 크기, 뜬 높이, 도는 각도, 낮게 버틴 정도
  const out = { scale: 1, up: 0, turn: 0, firm: 0 };
  M.body = (u) => {
    out.scale = 1; out.up = out.turn = out.firm = 0; const q = swell.get(u.id);
    if (q) { const a = (now - q.t) / q.sec; if (a >= 1) swell.delete(u.id); else if (a > 0) { out.scale = 1 + q.k * (q.pop ? Math.sin(Math.min(1, a * 2.2) * PI * 0.5) * (1 - a) * 1.4 : Math.min(1, a * 8) * (1 - a * a)); if (q.pop && !q.said) { q.said = true; V.puff(u.x, u.y, 0.8, 7, 0.55, 0.13); G.sound('pop', loud(u)); } } }
    const w = warns.get(u.id); if (w && !w.kind) out.up = 0.8 * Math.sin(clamp((now - w.t) / w.sec, 0, 1) * PI);
    const h = hops.get(u.id); if (h) { const a = (now - h.t) / h.sec; if (a >= 1) { hops.delete(u.id); if (h.kind === 'jump') { V.puff(u.x, u.y, 0.12, 13, 1.1, 0.24); G.sound('thump', loud(u)); } } else if (a >= 0) { const s = Math.sin(a * PI); if (h.kind === 'backHop') out.up = 0.75 * s; else if (h.kind === 'jump') out.up = 1.5 * s; else if (h.kind === 'trip') out.up = 0.35 * s; else if (h.kind === 'bail') out.up = 0.4 * Math.abs(Math.sin(a * PI * 2)); else if (h.kind === 'tumble') { out.up = 0.5 * Math.min(1, a * 6, (1 - a) * 6); out.turn = a * PI * 4; } else if (h.kind === 'brake') out.turn = 1.35 * Math.min(1, a * 5, (1 - a) * 3); } }
    if (u.dug > 0 && !u.def.hide) out.up = u.pop > 0 ? -0.45 : -0.95; else if (u.cast && u.cast.id === 'digIn' && u.act === 'windup') out.up = -0.95 * clamp(1 - u.actT / Math.max(1, u.actDur), 0, 1); // 눈 속으로 쏙
    if (u.patchT > 0) out.scale *= 1 + 0.18 * (1 - u.patchT / u.patchP.dur); // 붙인 눈만큼 통통해진다
    for (const g of tugs.values()) if (g.to === u.id) out.turn += Math.sin(now * 24) * 0.4; // 끌려가며 버둥거린다
    if (u.spinT > 0) out.turn = now * 24; out.firm = Math.max(u.braceT > 0 || (h && h.kind === 'shieldPush') ? 1 : 0, G.Song.firm(u));
    const p = pants.get(u.id); if (p !== undefined) { const a = (now - p) / 3; if (a >= 1 || u.act !== '') pants.delete(u.id); else if (a > 0) { const s = 0.5 - 0.5 * Math.cos(a * 3 * 1.7 * PI * 2); out.scale *= 1 + 0.05 * s * (1 - a); out.firm = Math.max(out.firm, (0.75 - 0.5 * s) * Math.min(1, (1 - a) * 2)); } } // 숨 고르기: 몸을 숙이고 들썩인다
    return out;
  };

  // 덫꾼의 두 가지 덫: 말뚝에 매단 종, 눈판 밑의 용수철
  function bell(x, y, tilt, s = 1) { crowd.fx('block', x - 0.3 * s, 0.4 * s, y, [0.07 * s, 0.85 * s, 0.07 * s], '#8a5a34'); crowd.fx('block', x, 0.8 * s, y, [0.66 * s, 0.07 * s, 0.07 * s], '#8a5a34'); crowd.fx('ball', x + 0.12 * s + tilt * 0.003, 0.55 * s, y, [0.2 * s, 0.22 * s, 0.2 * s], '#e0a030', [0, 0, tilt]); crowd.fx('block', x + 0.12 * s + tilt * 0.005, 0.38 * s, y, [0.44 * s, 0.07 * s, 0.44 * s], '#e0a030', [0, 45, tilt]); crowd.fx('ball', x + 0.12 * s + tilt * 0.008, 0.3 * s, y, 0.07 * s, '#5a3d1c'); }
  function coil(x, y, h, s = 1) { for (let i = 0; i < 9; i++) { const a = i * 1.1, z = i / 8; crowd.fx('ball', x + Math.cos(a) * 0.3 * s, 0.06 + z * h, y + Math.sin(a) * 0.3 * s, 0.085 * s, '#7a8cb0'); } crowd.fx('ball', x, 0.1 + h, y, [0.52 * s, 0.09 * s, 0.52 * s], '#c4d6f0'); }
  const gadget = (o) => (o.kind === 'bell' ? bell(o.x, o.y, Math.sin(now * 1.7 + o.id) * 6) : coil(o.x, o.y, 0.3));
  M.frame = (floor, t) => {
    now = t; const plate = G.Song.plate;
    for (const [id, w] of warns) { const u = b.units[id], k = (now - w.t) / w.sec; if (k > 1.3 || !u.alive || u.stun > 0) { warns.delete(id); continue; } if (!shown(u)) continue; const p = at(u), foe = u.team !== me;
      if (w.kind === 'lineFence') { const d = Math.hypot(w.x - u.x, w.y - u.y) || 1, ux = (w.x - u.x) / d, uy = (w.y - u.y) / d; plate(p.x + ux * w.p.ahead, p.y + uy * w.p.ahead, w.p.length / 2, 0.75, Math.atan2(-ux, -uy), 1, clamp(k, 0.05, 1), hue(foe), foe ? 0.85 : 0.4, foe); continue; } // 줄을 칠 자리
      if (w.kind === 'drag') { const v = G.Ruse.find(w.to); if (!v || !v.alive || !(v.decoy || shown(v))) continue; const q = at(v), d = Math.hypot(p.x - q.x, p.y - q.y) || 1, x = (p.x - q.x) / d, y = (p.y - q.y) / d, l = d + (v.w > w.p.heavyWeight ? w.p.heavyDist : w.p.dist); plate(q.x + x * l / 2, q.y + y * l / 2, l / 2, 0.6, Math.atan2(-y, x), 1, clamp(k, 0.05, 1), hue(foe), foe ? 0.75 : 0.35, foe); plate(q.x, q.y, v.r + 0.7, v.r + 0.7, 0, 5, v.r + 0.7, hue(foe), foe ? 0.9 : 0.4, foe); continue; } // 누구를 물어 어디로 끌지
      plate(p.x, p.y, w.r, w.r, 0, 5, w.r, hue(foe), foe ? 0.5 : 0.22, foe); plate(p.x, p.y, w.r, w.r, 0, 5, w.r * clamp(k, 0.05, 1), hue(foe), 0.25, foe); }
    for (const o of b.heaps || []) { // 작은 눈더미: 봉긋한 눈과 쌓은 편의 깃발
      if (!heaps.has(o.id)) heaps.set(o.id, { x: o.x, y: o.y, team: o.team, t: now }); if (o.team !== me && !seen(o.x, o.y)) continue; const q = heaps.get(o.id), foe = o.team !== me, left = (o.until - b.now) / SPS, k = Math.min(1, (now - q.t) * 4 + 0.1) * (0.55 + 0.45 * clamp(left / 4, 0, 1)), hex = G.M.TEAMS[G.hue(b, V.player, o.owner)].color;
      plate(o.x, o.y, o.r, o.r, 0, 5, o.r, hue(foe), (foe ? 0.3 : 0.17) * Math.min(1, left * 2), foe);
      crowd.fx('ball', o.x, 0.05, o.y, [0.52 * k, 0.46 * k, 0.5 * k]); crowd.fx('ball', o.x + 0.42 * k, 0.02, o.y + 0.15, [0.3 * k, 0.24 * k, 0.3 * k]); crowd.fx('ball', o.x - 0.4 * k, 0.02, o.y + 0.18, [0.33 * k, 0.26 * k, 0.3 * k]);
      crowd.fx('block', o.x, 0.75 * k, o.y - 0.1, [0.06, 0.8, 0.06], '#8a6a52'); crowd.fx('block', o.x + 0.24, 1.02 * k, o.y - 0.1, [0.44, 0.28, 0.05], hex, [0, Math.sin(now * 4) * 12, 0]);
      for (const u of b.live) if (u.team === o.team && !u.guide && u.hp < u.maxHp && !(u.chill > 0) && Math.max(u.lastHurt, u.lastAct) <= b.now - o.p.restSteps && Math.hypot(u.x - o.x, u.y - o.y) - u.r <= o.r && shown(u)) { // 쉬는 병사는 눈을 떠다 제 몸에 붙인다
        const p = at(u), a = (now * 1.4 + u.id * 0.37) % 1, s = 0.75; crowd.fx('ball', p.x + Math.cos(u.id) * s * (1 - a), 0.1 + a * 0.6 + Math.sin(a * PI) * 0.35, p.y + Math.sin(u.id) * s * (1 - a) + 0.2, 0.15 * (a < 0.9 ? 1 : (1 - a) * 10)); }
    }
    for (const u of b.live) {
      if (!(u.coatT > 0 || u.tailT > 0 || u.spinT > 0) || !shown(u)) continue; const p = at(u);
      if (u.coatT > 0 && u.coat > 0) { const n = Math.max(1, Math.ceil(6 * u.coat / u.coatMax)), yaw = V.units.get(u.id).yaw; for (let i = 0; i < n; i++) { const a = -yaw + [0, 1, -1, 2, -2, 3][i] * PI / 3, r = u.r * 1.02; crowd.fx('block', p.x + Math.cos(a) * r, 0.48, p.y + Math.sin(a) * r, [0.07, 0.3, u.r * 0.55], i % 2 ? '#8edcff' : '#c4f0ff', [0, -a * DEG, 8]); } }
      if (u.tailT > 0) { const v = Math.hypot(u.vx, u.vy); if (v > 0.6) for (const z of [-1, 1]) { const a = (now * 3.2 + u.id * 0.31 + z * 0.2) % 1, g = u.r + 0.35 + a * 0.5, x = u.vx / v, y = u.vy / v; crowd.fx('rope', p.x - x * g - y * z * 0.28, 0.45 + z * 0.12, p.y - y * g + x * z * 0.28, [0.6 * (1 - a), 0.05, 0.05], '#ffffff', [0, Math.atan2(-y, x) * DEG, 0]); } }
      if (u.spinT > 0) { const r = u.spinP.radius + u.r, foe = u.team !== me; plate(p.x, p.y, r, r, 0, 9, r, hue(foe), 0.55 * Math.min(1, u.spinT / 6), foe); for (let i = 0; i < 6; i++) { const a = now * 11 + i * PI / 3; crowd.fx('puff', p.x + Math.cos(a) * r * 0.8, 0.35, p.y + Math.sin(a) * r * 0.8, 0.2); } }
    }
    for (const o of b.fences || []) { // 낚싯줄 울타리: 팽팽해지면 걸린다
      let l = lines.get(o.id); if (!l) lines.set(o.id, l = { x0: o.x0, y0: o.y0, x1: o.x1, y1: o.y1, team: o.team, hex: G.M.TEAMS[G.hue(b, V.player, o.owner)].color, shake: -9 }); const x = (o.x0 + o.x1) / 2, y = (o.y0 + o.y1) / 2, foe = o.team !== me; if (foe && !seen(x, y)) continue;
      const up = clamp(1 - (o.armAt - b.now) / Math.max(1, o.armAt - o.born), 0, 1), left = (o.until - b.now) / SPS; if (up >= 1 && !l.set) { l.set = true; G.sound('taut', loud({ x, y })); }
      plate(x, y, Math.hypot(o.x1 - o.x0, o.y1 - o.y0) / 2, 0.75, Math.atan2(o.y0 - o.y1, o.x1 - o.x0), 1, up, hue(foe), (foe ? 0.62 : 0.3) * Math.min(1, left * 2), foe); M.fence(o.x0, o.y0, o.x1, o.y1, l.hex, up * up, 0, true);
    }
    for (const [id, g] of tugs) { // 물고 끌기: 문 목도리와 끌린 자국
      const u = b.units[id], v = b.units[g.to], a = (now - g.t) / g.sec; if (a > 1.2 || !u.alive || !v.alive) { tugs.delete(id); continue; } if (!shown(u) || !shown(v)) continue; const p = at(u), q = at(v), foe = u.team !== me, d = Math.hypot(p.x - q.x, p.y - q.y) || 1, x = (p.x - q.x) / d, y = (p.y - q.y) / d, m = Math.max(0.3, d - 0.75);
      plate(g.x + g.dx * g.dist / 2, g.y + g.dy * g.dist / 2, g.dist / 2 + 0.3, 0.6, Math.atan2(-g.dy, g.dx), 6, 1, hue(foe), 0.5 * clamp((1.2 - a) * 4, 0, 1), foe); crowd.fx('rope', q.x + x * m / 2, 0.72, q.y + y * m / 2, [m, 0.13, 0.17], G.M.TEAMS[G.hue(b, V.player, v.owner)].color, [0, Math.atan2(-y, x) * DEG, 0]);
      for (let i = 0; i < 4; i++) { const z = (now * 4 + i / 4) % 1, w = i % 2 ? 0.35 : -0.35; crowd.fx('puff', q.x - g.dx * (0.2 + z * 0.9) - g.dy * w, 0.08 + Math.sin(z * PI) * 0.25, q.y - g.dy * (0.2 + z * 0.9) + g.dx * w, 0.2 * (1 - z)); }
    }
    for (const u of b.live) { // 눈삽날과 눈 뭉쳐 붙이기
      if (!(u.bladeT > 0 || u.patchT > 0) || !shown(u)) continue; const p = at(u), foe = u.team !== me;
      if (u.bladeT > 0) { // 앞에 비스듬히 세운 쇠 삽날 두 짝과 양옆으로 갈라지는 눈
        const yaw = V.units.get(u.id).yaw, fx = Math.cos(yaw), fy = -Math.sin(yaw), g = u.r + 0.42, k = Math.min(1, u.bladeT / 6), run = Math.hypot(u.vx, u.vy) > 1; for (const z of [-1, 1]) { crowd.fx('block', p.x + fx * g - fy * z * 0.36, 0.05 + 0.22 * k, p.y + fy * g + fx * z * 0.36, [0.1, 0.44 * k, 0.86], '#6f8fc4', [0, yaw * DEG - z * 32, 0]); crowd.fx('block', p.x + fx * (g + 0.03) - fy * z * 0.36, 0.08, p.y + fy * (g + 0.03) + fx * z * 0.36, [0.13, 0.13, 0.9], '#dff0ff', [0, yaw * DEG - z * 32, 0]); if (run) for (let i = 0; i < 3; i++) { const a = (now * 3.4 + i / 3) % 1; crowd.fx('puff', p.x + fx * (g - 0.2 - a * 0.9) - fy * z * (0.7 + a * 0.8), 0.12 + Math.sin(a * PI) * 0.5, p.y + fy * (g - 0.2 - a * 0.9) + fx * z * (0.7 + a * 0.8), 0.27 * (1 - a)); } }
      }
      if (u.patchT > 0) { const k = 1 - u.patchT / u.patchP.dur, r = u.r + 1.1; plate(p.x, p.y, r, r, 0, 5, r, hue(foe), foe ? 0.4 : 0.18, foe); plate(p.x, p.y, r, r, 0, 5, r * k, hue(foe), foe ? 0.4 : 0.25, foe); for (let i = 0; i < 7; i++) { const a = (now * 1.6 + i / 7) % 1, c = i * 2.4, d = 1.5 * (1 - a) + 0.35; crowd.fx('ball', p.x + Math.cos(c) * d, 0.08 + a * 0.6 + Math.sin(a * PI) * 0.4, p.y + Math.sin(c) * d, 0.17 * Math.min(1, a * 6, (1 - a) * 8)); } } // 바닥의 눈이 몸으로 모여든다. 판이 다 차면 끝난다
    }
    for (const u of b.live) if (u.dug > 0 && !u.def.hide && shown(u)) { const p = at(u), hot = u.pop > 0; crowd.fx('ball', p.x, 0, p.y, [0.44, 0.13, 0.4]); crowd.fx('block', p.x + 0.08, 0.3, p.y, [0.05, 0.32, 0.05], '#8a6a52', [0, 0, -12]); crowd.fx(hot ? 'star' : 'ball', p.x + 0.12, 0.48, p.y, hot ? 0.3 : 0.07, G.M.TEAMS[G.hue(b, V.player, u.owner)].color); } // 숨은 폭죽: 봉긋한 눈과 삐져나온 심지
    for (const [id, h] of hops) if (h.kind === 'tumble') { const u = b.units[id], a = (now - h.t) / h.sec; if (a > 1 || !u.alive || !shown(u)) continue; const p = at(u); crowd.fx('ball', p.x, 0.42, p.y, 0.62 * Math.min(1, a * 6, (1 - a) * 6 + 0.2)); for (let i = 0; i < 4; i++) { const r = now * 13 + i * PI / 2; crowd.fx('puff', p.x + Math.cos(r) * 0.6, 0.45 + Math.sin(r) * 0.4, p.y + 0.3, 0.16); } } // 큰 눈공을 타고 구른다
    for (const [id, r] of ropes) { // 건져 오기: 던진 줄과 끌려오는 줄
      const u = b.units[id], a = clamp((now - r.t) / r.sec, 0, 1); if (now - r.t > r.sec + 0.1 || !u.alive) { ropes.delete(id); continue; } if (!shown(u)) continue; const p = at(u), v = r.to >= 0 && b.units[r.to].alive ? at(b.units[r.to]) : { x: p.x + r.dx * r.dist, y: p.y + r.dy * r.dist }, k = r.pull ? 1 : a, x = p.x + (v.x - p.x) * k, y = p.y + (v.y - p.y) * k, d = Math.hypot(x - p.x, y - p.y), yaw = Math.atan2(p.y - y, x - p.x) * DEG;
      crowd.fx('rope', (p.x + x) / 2, 0.75, (p.y + y) / 2, [d, 0.07, 0.07], u.team === me ? '#fffaf1' : '#ffd9cf', [0, yaw, 0]); for (let i = 0; i < 6; i++) { const c = i * PI / 3; crowd.fx('ball', x + Math.cos(c) * 0.4, 0.6, y + Math.sin(c) * 0.4, 0.1, u.team === me ? '#2a7de0' : FOE); }
    }
    if (now - trailed > 0.07) { trailed = now; for (const u of b.live) if (u.trailT > 0 && shown(u)) { const v = Math.hypot(u.vx, u.vy) || 1, p = at(u); V.puff(p.x - u.vx / v * (u.r + 0.5), p.y - u.vy / v * (u.r + 0.5), 0.15, 3, 0.7, 0.24, '#ffffff', 0.8); } }
    for (const { o } of V.pits.values()) if (o.kind && o.kind !== 'pit') gadget(o); else if (o.armAt > b.now) { const foe = o.team !== me, k = clamp(1 - (o.armAt - b.now) / (o.p && o.p.arm || 30), 0, 1); plate(o.x, o.y, o.r + 0.35, o.r + 0.35, 0, 5, (o.r + 0.35) * k, hue(foe), foe ? 0.75 : 0.45, foe); } // 던진 덫은 다 차오르면 걸린다
    for (const q of b.balls) { const left = q.t / SPS, foe = q.team !== me; plate(q.x, q.y, q.rOut, q.rOut, 0, 5, q.rOut, hue(foe), (foe ? 0.5 : 0.24) + (left < 1.5 ? 0.14 * Math.abs(Math.sin(left * 9)) : 0), foe); plate(q.x, q.y, q.rOut, q.rOut, 0, 5, q.rOut * clamp(1 - q.t / q.dur, 0.05, 1), hue(foe), foe ? 0.4 : 0.25, foe); } // 시한폭탄이 터질 자리와 남은 때
    for (const q of b.balls) if (q.kind === 'boulder') { const left = q.t / SPS, s = 1 + (left < 1.5 ? 0.05 : 0.02) * Math.sin(now * (left < 1.5 ? 28 : 12)); crowd.fx('ball', q.x, 0.55, q.y, [0.78 * s, 0.72 * s, 0.76 * s], '#e4edfb'); crowd.fx('ball', q.x - 0.5, 0.15, q.y + 0.36, 0.24, '#ffffff'); crowd.fx('ball', q.x + 0.52, 0.12, q.y + 0.33, 0.2, '#ffffff'); crowd.fx('rope', q.x, 1.36, q.y, [0.42, 0.09, 0.09], '#8a6a52', [0, 0, 78]); crowd.fx('star', q.x + 0.06, 1.62, q.y, 0.24 + 0.09 * Math.sin(now * 40), '#ff8a1f', [0, 0, now * 300]); } // 째깍 바위
    bits = bits.filter((q) => now - q.t < q.life);
    for (const q of bits) {
      const k = Math.max(0, (now - q.t) / q.life), e = 1 - (1 - k) ** 2;
      if (q.k === 'ring') plate(q.x, q.y, q.r, q.r, 0, 5, q.r * (0.4 + 0.6 * e), hue(q.foe), 0.5 * (q.soft || 1) * (1 - k), q.foe);
      else if (q.k === 'tail') { plate(q.x, q.y, q.len / 2, q.wide / 2, q.yaw, 6, 1, q.foe ? FOE : '#12a594', (q.foe ? 0.5 : 0.42) * Math.min(1, k * 8, (1 - k) * 3), q.foe); }
      else if (q.k === 'gale') { plate(q.x, q.y, q.r, q.r, q.yaw, 7, q.r * Math.min(1, 0.35 + e), hue(q.foe), 0.7 * (1 - k * k), q.foe); for (let i = 0; i < 14; i++) { const a = -q.yaw + ((i + 0.5) / 14 - 0.5) * PI * 0.62, d = 0.6 + (q.r - 0.4) * clamp(e * (0.75 + (i * 7 % 5) * 0.1), 0, 1); crowd.fx('puff', q.x + Math.cos(a) * d, 0.35 + (i % 3) * 0.2, q.y + Math.sin(a) * d, 0.24 * (1 - k)); } }
      else if (q.k === 'fan') { // 앞으로 끼얹은 눈
        plate(q.x, q.y, q.r, q.r, q.yaw, q.half > 0.95 ? 7 : q.half > 0.75 ? 10 : 11, q.r * Math.min(1, 0.35 + e), hue(q.foe), 0.55 * (1 - k * k), q.foe); const n = q.big ? 20 : 13; for (let i = 0; i < n; i++) { const a = -q.yaw + ((i + 0.5) / n - 0.5) * 2 * q.half * 0.92, d = 0.5 + (q.r - 0.5) * clamp(e * (0.65 + (i * 7 % 5) * 0.12), 0, 1); crowd.fx(i % 3 ? 'puff' : 'ball', q.x + Math.cos(a) * d, 0.35 + Math.sin(k * PI) * (0.35 + (i % 4) * 0.12), q.y + Math.sin(a) * d, (q.big ? 0.34 : 0.2) * (1 - k * 0.8)); }
      } else if (q.k === 'mitten') { const p = at(b.units[q.id]), x = lerp(q.x, p.x, e), y = lerp(q.y, p.y, e), h = 0.7 + Math.sin(k * PI) * 1.1; for (const z of [-1, 1]) { crowd.fx('ball', x + z * 0.17, h, y, [0.14, 0.17, 0.1], q.hex); crowd.fx('ball', x + z * 0.05, h + 0.02, y + 0.03, 0.06, q.hex); crowd.fx('block', x + z * 0.17, h - 0.17, y, [0.2, 0.08, 0.16], '#ffffff'); } }
      else if (q.k === 'dug') for (let i = 0; i < 8; i++) { const a = i * PI / 4 + 0.2, d = q.r * (0.25 + 0.7 * e) * (i % 2 ? 1 : 0.65); crowd.fx(i % 3 ? 'ball' : 'puff', q.x + Math.cos(a) * d, 0.1 + Math.sin(k * PI) * (0.9 + (i % 3) * 0.35), q.y + Math.sin(a) * d, 0.2 * (1 - k)); }
      else if (q.k === 'bell') { const s = Math.sin(k * 60) * (1 - k) * 35, g = Math.min(1, (1 - k) * 4), p = at(b.units[q.id]); bell(q.x, q.y, s, g); for (let i = 0; i < 2; i++) { const z = (k * 3 + i * 0.5) % 1; G.RuneFx.ring(floor, p.x, p.y, 0.6 + z * 1.4, '#ffffff', (1 - z) * g, 0.1); } } // 딸랑딸랑. 밟은 적의 둘레로 소리가 퍼진다
      else if (q.k === 'sprung') coil(q.x, q.y, 0.25 + 1.2 * Math.abs(Math.sin(k * PI * 2.5)) * (1 - k), 1 - k * 0.5);
      else if (q.k === 'home') for (let i = 0; i < 5; i++) { const z = clamp(k * 1.35 - i * 0.08, 0, 1), a = z * 9 + i * 1.3, w = 0.35 * Math.sin(z * PI); crowd.fx('ball', q.x + q.dx * z * z * 3.5 + Math.cos(a) * w, 0.3 + z * 3.2, q.y + q.dy * z * z * 3.5 + Math.sin(a) * w, 0.15 * Math.sin(Math.min(1, z * 1.02 + 0.02) * PI)); }
      else if (q.k === 'gift') { const u = at(b.units[q.id]), v = at(b.units[q.to]); crowd.fx('ball', lerp(u.x, v.x, k), 0.9 + Math.sin(k * PI) * 1.3, lerp(u.y, v.y, k), 0.34); for (let i = 1; i < 4; i++) { const z = Math.max(0, k - i * 0.07); crowd.fx('puff', lerp(u.x, v.x, z), 0.9 + Math.sin(z * PI) * 1.3, lerp(u.y, v.y, z), 0.2 - i * 0.045); } }
      else if (q.k === 'split') for (let i = 0; i < 9; i++) { const a = i * 0.7; crowd.fx('shard', q.x + Math.cos(a) * (0.4 + e * 0.9), Math.max(0.05, 0.6 + Math.sin(k * PI) * 0.6 - k * 0.5), q.y + Math.sin(a) * (0.4 + e * 0.9), 0.42 * (1 - k), i % 2 ? '#8edcff' : '#e2f8ff', [0, -a * DEG, k * 200]); }
      else if (q.k === 'splat') floor.lay(q.x, q.y, q.r * (0.5 + 0.5 * e), '#ffffff', 0.7 * (1 - k), 0.019);
      else if (q.k === 'filled') { const s = Math.min(1, k * 8, (1 - k) * 3); crowd.fx('ball', q.x, 0, q.y, [0.8 * s, 0.12 * s, 0.8 * s]); } // 메운 구덩이: 다져진 눈
      else if (q.k === 'haul') { const dx = q.x1 - q.x0, dy = q.y1 - q.y0, d = Math.hypot(dx, dy); if (d > 0.4) plate((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, d / 2 + 0.3, 0.6, Math.atan2(-dy, dx), 6, 1, hue(q.foe), 0.6 * Math.min(1, (1 - k) * 2.5), q.foe); }
      else if (q.k === 'snap') for (const [x, y, z] of [[q.x0, q.y0, 1], [q.x1, q.y1, -1]]) { const l = Math.hypot(q.x1 - q.x0, q.y1 - q.y0), ux = (q.x1 - q.x0) / l * z, uy = (q.y1 - q.y0) / l * z, m = l * 0.42 * (1 - e); crowd.fx('rope', x + ux * m / 2, 0.5 * (1 - k), y + uy * m / 2, [m, 0.07, 0.07], '#5a4636', [0, Math.atan2(-uy, ux) * DEG, 0]); crowd.fx('block', x, 0.45 * (1 - e), y, [0.17, 0.95, 0.17], '#8a5a34'); for (let i = 0; i < 3; i++) crowd.fx('block', x + ux * m * (i + 0.5) / 3, 0.4 + Math.sin(k * PI) * 0.5, y + uy * m * (i + 0.5) / 3, 0.28 * (1 - k), i % 2 ? '#ffffff' : q.hex, [k * 300, i * 50, k * 200]); }
      else if (q.k === 'flash') { floor.lay(q.x, q.y, q.r * Math.min(1, 0.5 + e), '#ffffff', 0.95 * (1 - k) ** 1.5, 0.021); for (let i = 0; i < 12; i++) { const a = i * PI / 6, l = q.r * 0.75 * (1 - k), d = 0.5 + q.r * e * 0.65; if (k < 0.7) crowd.fx('rope', q.x + Math.cos(a) * d, 0.7, q.y + Math.sin(a) * d, [l * (i % 2 ? 0.45 : 0.8), 0.09, 0.09], '#ffffff', [0, -a * DEG, 0]); } }
    }
  };
})(window.SnowGame);
