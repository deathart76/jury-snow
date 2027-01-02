// 그리기: 유닛 동작 고르기, 눈덩이와 효과, 체력 막대와 글자, 미니맵. 전투 상태는 읽기만 하고, 내 편에게 보이는 것만 그린다.
(function (G) {
  'use strict';
  const T = window.THREE, W = G.W, crowd = W.crowd, PI = Math.PI, clamp = G.clamp, lerp = G.lerp, SPS = 30;
  const over = document.getElementById('over'), o2 = over.getContext('2d');
  const V = { units: new Map(), fx: [], texts: [], walls: new Map(), pits: new Map(), prints: new Map(), marks: [], pings: [], hits: [], lost: [], seen: null, near: 1, waiting: new Set() }; // waiting: 캠프에 와서 아직 아무 명령도 못 받은 병사
  let b = null, me = 0, now = 0, wall = 0; // now 는 전투 속의 초(느리게·멈춤을 따른다), wall 은 실제 초

  // ───────── 바닥 원판: 테두리 없는 반투명. solo 면 겹친 곳이 진해지지 않는다 ─────────
  // foe 면 빗금: 상대가 깐 자리. 겹쳐 깔아도 줄이 어긋나지 않게 전장의 자리로 긋는다
  const laid = [];
  function discs(cap, order, solo, foe) {
    const plain = new T.CircleGeometry(1, 40).rotateX(-PI / 2), fine = new T.RingGeometry(0, 1, 40, 5).rotateX(-PI / 2), m = new T.InstancedMesh(plain, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: crowd.land.uniforms, stencilWrite: solo > 0, stencilRef: solo, stencilFunc: solo ? T.NotEqualStencilFunc : T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp,
      vertexShader: crowd.land.glsl + 'attribute float aA; varying vec4 vC; varying vec2 vP; void main() { vC = vec4(instanceColor, aA); vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); w.y += landH(w.xz); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `${crowd.land.cut}varying vec4 vC; varying vec2 vP; void main() { landCut(vP); gl_FragColor = vC; ${foe ? 'gl_FragColor.a *= 0.42 + 0.58 * smoothstep(0.42, 0.52, abs(fract((vP.x + vP.y) * 0.9) - 0.5) * 2.0);' : ''} }` }), cap);
    m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3); const a = new T.InstancedBufferAttribute(new Float32Array(cap), 1); plain.setAttribute('aA', a); fine.setAttribute('aA', a); m.drape = (on) => { m.geometry = on ? fine : plain; }; /* 지형이 있는 판에서만 고리로 나눈 원판을 써서 비탈을 따라 눕힌다 */ laid.push(m); m.frustumCulled = false; m.renderOrder = order; m.count = 0; W.stage.add(m);
    const M4 = new T.Matrix4(), col = {};
    m.lay = (x, y, r, hex, alpha, h = 0.01) => { if (m.count >= cap || r <= 0) return; const c = col[hex] || (col[hex] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)); m.instanceColor.setXYZ(m.count, c[0], c[1], c[2]); a.setX(m.count, alpha); m.setMatrixAt(m.count++, M4.makeScale(r, 1, r).setPosition(x, h, y)); };
    m.seal = () => { if (!m.count) return; for (const q of [m.instanceMatrix, m.instanceColor, a]) { q.clearUpdateRanges(); q.addUpdateRange(0, m.count * q.itemSize); q.needsUpdate = true; } }; // 쓴 만큼만 GPU 로
    return m;
  }
  const floor = discs(900, -4, 0), chosen = discs(220, -1.7, 9), gust = discs(120, -3.9, 7), crest = discs(160, -1.6, 0), strip = discs(240, -3.95, 0, true), extent = discs(80, -4.1, 5); // crest: 영웅이 내려앉은 고리. 고름 표시 위에 놓인다. strip: 상대의 것이 떨어질 자리(빗금). extent: 겨누는 스킬이 닿는 데
  // 상대의 것이 떨어질 자리: 옅은 빗금 안에서 짙은 빗금이 안쪽부터 차오르고, 다 차면 떨어진다. 내 병사가 안에 있으면 더 짙다. 테두리는 없다
  const doom = (x, y, r, k) => { const hot = b.live.some((u) => u.team === me && Math.hypot(u.x - x, u.y - y) - u.r <= r) ? 1 : 0.7; strip.lay(x, y, r, '#ff3d1f', (0.4 + 0.12 * k) * hot, 0.012); strip.lay(x, y, r * Math.max(0.12, k), '#e01e08', (0.45 + 0.4 * k * k) * hot, 0.014); }

  V.doom = doom; V.hatch = (...a) => strip.lay(...a); // 상대 것이 떨어질 자리와 상대의 빗금 바닥. 다른 파일도 쓴다

  V.start = (battle, player) => { b = battle; V.player = player; G.Flags.start(b); for (const m of laid) m.drape(b.hilly); if (G.Heroes) G.Heroes.start(b, b.players[player].team); G.HeroKit.start(b, b.players[player].team); V.stormSaid = null; G.M.warm(b.units.map((u) => u.type).concat('scout')); /* 싸우다 처음 나온 병종 때문에 멈칫하지 않게 */ me = b.players[player].team; V.player = player; for (const m of [V.units, V.walls, V.pits, V.prints]) m.clear(); V.fx.length = V.texts.length = V.marks.length = V.pings.length = V.hits.length = V.lost.length = V.spots.length = 0; V.loss = V.arrive = V.king = null; planted.clear(); blew = null; met.clear(); arcs.clear(); V.focus = null; V.flare = null; said.clear(); V.waiting.clear(); V.come = null; G.RuneFx.start(b, me); G.Deeds.start(b); G.Hits.start(b, player); G.Sneak.start(b, player); G.Song.start(b, me); G.Moves.start(battle, me); G.Ruse.start(battle, me); G.Items.start(b, me); if (G.Tribe) G.Tribe.start(b, me); G.Human.start(b, me); G.More.start(b, me); for (const u of b.units) V.units.set(u.id, { ox: 0, oy: 0, x: u.x, y: u.y, px: u.x, py: u.y, yaw: Math.atan2(-u.fy, u.fx), seed: (u.id * 0.377) % 1, clip: 'idle', t0: 0, hop: -9, free: -9, drop: -9, landed: -9, leap: 0, find: -9, appear: -9, hit: -9, pop: -9, seen: false, dead: -1, hide: 0, bar: u.hp }); now = 0; V.view = b.observe(player); V.look(true); for (const p of b.players) if (p.slots.some((q) => G.D.byId[q.unit].hero)) G.M.heroOf(G.friends.lookOf(p.id)); }; // 차림새 모형은 미리 만들어, 영웅이 나오는 순간 멈칫하지 않게 한다

  // 시야를 다시 읽는다(엔진이 시야를 고치는 3스텝마다)
  V.look = (snap) => {
    const eyes = []; for (const u of b.live) if (u.team === me) eyes.push({ x: u.x, y: u.y, r: u.body.sight, hill: u.hill }); for (const f of b.flares) if (f.team === me) eyes.push({ x: f.x, y: f.y, r: f.r, hill: -1, sky: true });
    for (const u of b.live) if (u.team !== me && b.visible(me, u)) eyes.push({ x: u.x, y: u.y, r: u.r + 1.1, hill: u.hill, sky: true }); // 시야 밖에서 드러난 적은 둘레 안개를 조금 걷는다. 안개 속에 그냥 비치면 고장으로 보인다
    W.fog.see(eyes, b.fogOpen() || G.Items.bright()); if (snap) W.fog.frame(0, true);
  };
  const seenAt = (x, y) => W.fog.at(x, y), mine = (id) => b.units[id].team === me, shown = (u) => G.noFog || b.visible(me, u);
  const say = (x, y, text, color = '#ffffff', size = 15, life = 0.9) => { if (V.texts.length < 24) V.texts.push({ x, y, text, color, size, life, t: wall }); };
  // 한 부대가 같은 말을 겹쳐 하지 않게 한 번만 띄운다
  const said = new Map(); function tell(u, text, color, size, life = 0.9, x = u.x, y = u.y) { const k = `${u.owner}/${u.guide ? 'g' : u.slot}/${text}`; if (wall - (said.get(k) ?? -9) < Math.max(1.6, life + 0.5)) return; said.set(k, wall); say(x, y, text, color, size, life); }
  // 겹쳐 선 유닛은 그리는 자리만 살짝 벌린다. 엔진의 자리는 그대로이고, 누르기와 끌어 고르기는 그린 자리(rx, ry)를 본다
  const LOOK = V.tune = { size: 1.03, loose: 1, gap: 1.9, hurt: 0.85, calm: 1 }; // 뭉쳐도 하나하나 보이게: 그리는 크기, 벌리는 한도(칸), 벌리는 사이, 이보다 많이 남은 병사의 막대는 숨긴다
  // 스쳐 지나느라 몸이 겹친 둘은 겹친 만큼 덜 벌린다. 늘 같은 사이로 벌리면 둘이 엇갈리는 순간 미는 쪽이 뒤집혀 옆으로 튄다. 나란히 걷거나 함께 선 둘은 그대로 벌려 둘 다 보이게 한다
  const herd = [], near = [], nearBy = []; // 장마다 새로 만들지 않고 다시 쓰는 자리. near 는 둘씩, nearBy 는 그 둘이 떨어져야 할 사이
  function loosen(alpha, real) {
    let m = 0, w = 0;
    for (const u of b.live) { const s = V.units.get(u.id); if (u.team !== me && !shown(u)) { s.ox = s.oy = 0; continue; } const o = herd[m] || (herd[m] = { s: null, x: 0, y: 0, r: 0, i: 0, tx: 0, ty: 0 }); m++; o.s = s; o.x = lerp(s.px, s.x, alpha); o.y = lerp(s.py, s.y, alpha); o.r = u.r; o.i = u.id; o.vx = u.vx || 0; o.vy = u.vy || 0; o.tx = o.ty = 0; }
    for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) { const a = herd[i], c = herd[j], sum = a.r + c.r, pass = Math.min(1, Math.hypot(a.vx - c.vx, a.vy - c.vy) / 1.2), need = (sum * LOOK.gap + 0.08) * (1 - pass * (1 - Math.min(1, Math.hypot(a.x - c.x, a.y - c.y) / sum))); if (Math.abs(a.x - c.x) < need + LOOK.loose && Math.abs(a.y - c.y) < need + LOOK.loose) { near[w * 2] = a; near[w * 2 + 1] = c; nearBy[w++] = need; } }
    for (let n = 0; n < 4; n++) {
      for (let i = 0; i < w; i++) { const a = near[i * 2], c = near[i * 2 + 1], need = nearBy[i]; let dx = c.x + c.tx - a.x - a.tx, dy = c.y + c.ty - a.y - a.ty, q = Math.hypot(dx, dy); if (q >= need) continue; if (q < 0.02) { dx = Math.cos(a.i * 2.4); dy = Math.sin(a.i * 2.4); q = 1; } const f = (need - Math.min(q, need)) * 0.3 / q; a.tx -= dx * f; a.ty -= dy * f; c.tx += dx * f; c.ty += dy * f; }
      for (let i = 0; i < m; i++) { const o = herd[i], q = Math.hypot(o.tx, o.ty); if (q > LOOK.loose) { o.tx *= LOOK.loose / q; o.ty *= LOOK.loose / q; } }
    }
    const k = 1 - Math.exp(-real * 6); for (let i = 0; i < m; i++) { const o = herd[i]; o.s.ox += (o.tx - o.s.ox) * k; o.s.oy += (o.ty - o.s.oy) * k; }
  }
  // 엉킨 곳(calm 1): 병사가 빽빽한 자리에서는 튀는 눈, 치유 십자, 별, 고드름을 작게 그려 몸과 모자가 보이게 한다. 날아가는 눈덩이, 예고, 바닥 표시는 그대로 둔다
  let press = null, pw = 0, ph = 0; const SOFT = { puff: 0.55, cross: 0.7, star: 0.7, shard: 0.7, mist: 0.7 };
  function crush() {
    pw = Math.ceil(W.field.w) + 1; ph = Math.ceil(W.field.h) + 1; if (!press || press.length !== pw * ph) press = new Uint8Array(pw * ph); else press.fill(0);
    for (const u of b.live) { if (u.team !== me && !shown(u)) continue; for (let y = Math.max(0, Math.round(u.y) - 2); y <= Math.min(ph - 1, Math.round(u.y) + 2); y++) for (let x = Math.max(0, Math.round(u.x) - 2); x <= Math.min(pw - 1, Math.round(u.x) + 2); x++) press[y * pw + x]++; }
  }
  // 그 자리가 얼마나 빽빽한가: 0(다섯 칸 네모 안에 다섯 이하) ~ 1(열 이상)
  const busy = (x, y) => { x = Math.round(x); y = Math.round(y); return !LOOK.calm || !press || x < 0 || y < 0 || x >= pw || y >= ph ? 0 : clamp((press[y * pw + x] - 5) / 5, 0, 1); }; V.busy = busy;
  const rawFx = crowd.fx; crowd.fx = (kind, x, y, z, s, hex, rot, m) => {
    const soft = SOFT[kind]; if (soft && LOOK.calm) { const e = m && m.elements, q = e ? busy(e[12] + e[0] * x + e[8] * z, e[14] + e[2] * x + e[10] * z) : busy(x, z); if (q > 0) { const k = 1 - (1 - soft) * q; s = Array.isArray(s) ? s.map((v) => v * k) : s * k; } }
    rawFx(kind, x, y, z, s, hex, rot, m);
  };
  const loud = (x, y) => { const d = Math.hypot(x - W.x, y - W.y); return clamp(1.25 - d / Math.max(22, W.w / W.px * 0.7), 0, 1); };
  // 상성: 고른 부대 가운데 앞에 선 병종이 이 적을 잘 때리나(1), 못 때리나(-1), 보통인가(0). 공격 종류와 몸 크기의 배율표에서 바로 읽는다
  let hunter = null;
  function hunting() { // 적에게 마우스를 댔거나 공격할 곳을 겨누는 동안만 표시한다. 늘 띄우면 싸움이 안 보인다
    const I = G.Input, h = G.hover !== undefined && b.units[G.hover], on = G.playing && !G.watching && !b.over && ((h && h.team !== me && !h.guide) || (I.aim && I.aim.kind === 'amove')), slot = on ? I.front() : null, u = slot === null || slot === 'guide' ? null : b.bodies.find((o) => o.owner === V.player && o.slot === slot && G.sel.has(o.id) && !o.guide);
    const row = u && u.def.attack.damage && G.D.RULES.typeMult[u.def.attack.dtype]; if (!row) { hunter = null; return; } const l = Object.values(row), top = Math.max(...l), low = Math.min(...l); hunter = top === low ? null : { name: u.def.name, row, top, low };
  }
  const suits = (u) => (!hunter ? 0 : hunter.row[u.body.size] === hunter.top ? 1 : hunter.row[u.body.size] === hunter.low ? -1 : 0);
  function edgeMark(x, y, k) { o2.save(); o2.translate(x, y); o2.beginPath(); if (k > 0) { o2.moveTo(0, -9); o2.lineTo(9, 2); o2.lineTo(4, 2); o2.lineTo(4, 9); o2.lineTo(-4, 9); o2.lineTo(-4, 2); o2.lineTo(-9, 2); } else { o2.moveTo(-7, -3); o2.lineTo(7, -3); o2.lineTo(7, 3); o2.lineTo(-7, 3); } o2.closePath(); o2.lineWidth = 5; o2.lineJoin = 'round'; o2.strokeStyle = '#1d2a4d'; o2.stroke(); o2.fillStyle = k > 0 ? '#4dff9d' : '#c3cbe0'; o2.fill(); o2.restore(); }
  // 눈폭풍 속에 있는 내 병사: 발밑이 붉게 깜빡이고, 위쪽 시계가 몇 명인지 알린다
  function exposed(t) {
    V.outside = 0; const s = b.storm(); if (!s.permille || b.over || G.watching) return;
    for (const u of b.live) { if (u.owner !== V.player || u.guide || Math.hypot(u.x - s.x, u.y - s.y) <= s.r) continue; V.outside++; const q = V.units.get(u.id); floor.lay(q.rx, q.ry, u.r + 0.5, '#ff3d1f', 0.4 + 0.3 * Math.sin(t * 9), 0.0135); }
  }
  V.now = () => now; V.say = say; V.focus = null; V.ring = (x, y, r, hex, life) => { if (V.fx.length < 260) V.fx.push({ k: 'ring', x, y, r, hex, life, t: now }); }; V.puff = (x, y, h, n, spread, r, hex = '#ffffff', life = 0.42) => { if (V.fx.length < 260) V.fx.push({ k: 'puff', x, y, h, n, spread, r, hex, life, t: now, s: Math.random() * 9 }); };

  // ───────── 한 스텝이 끝난 뒤: 자리 적기와 사건 읽기 ─────────
  // 상대 영웅을 처음 본 때 한 번만 알린다. 안개 속에 있는 동안은 알리지 않는다
  const met = new Set(); V.king = null;
  // 이름 뒤의 조사: 받침이 없으면 '가'("우주리이"가 되지 않게)
  const iga = (w) => ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 > 0 ? '이' : '가');
  function kings() { for (const o of b.heroes()) { const u = b.units[o.id]; if (o.team === me || !o.alive || met.has(o.id) || !b.visible(me, u)) continue; met.add(o.id); V.king = { u, t: wall }; const w = G.friends.sir(u.owner); G.UI.toast(`${w ? `${w}의` : '상대'} ${u.def.name}${iga(u.def.name)} 나타났어요!`, true); G.sound('foe'); } }
  let read = '';
  V.step = () => {
    now = b.now / SPS;
    for (const u of b.units) { const s = V.units.get(u.id); if (!u.alive) continue; s.px = s.x; s.py = s.y; s.x = u.x; s.y = u.y; if (Math.hypot(s.x - s.px, s.y - s.py) > 2) { s.px = s.x; s.py = s.y; } if (s.dead >= 0) { s.dead = -1; s.pop = now; } }
    if (b.now % 3 === 1 || b.now < 3) { V.view = b.observe(V.player); V.view.foes.push(...G.Ruse.list()); /* 상대의 미끼는 화면이 가짜인 줄 모르는 채 적으로 다룬다 */ V.look(); if (!G.watching) kings(); }
    const again = read === (read = `${b.now}:${b.over}`); // 판이 끝나면 엔진이 멈춰 마지막 사건이 그대로 남는다. 두 번 읽지 않는다
    if (!again) for (const e of b.events) { event(e); G.RuneFx.event(e); G.Moves.event(e); G.Ruse.event(e); G.Items.event(e); G.Flags.event(e); if (G.Tribe) G.Tribe.event(e); if (G.Heroes) G.Heroes.event(e); G.HeroKit.event(e); G.Human.event(e); G.More.event(e); if (e.k === 'die') G.UI.fell(e); G.Hits.event(e); } G.Hits.step(); G.RuneFx.step(); G.Ruse.step(); G.Sneak.step(); if (G.Tribe) G.Tribe.step(); if (G.Heroes) G.Heroes.step(); G.Rocks.step(b, me);
    if (V.waiting.size) { const own = b.bodies.filter((u) => u.owner === V.player); for (const id of V.waiting) { const u = b.units[id]; if (!u.alive || u.order.type !== 'idle' || u.target >= 0 || own.some((o) => !V.waiting.has(o.id) && Math.hypot(o.x - u.x, o.y - u.y) < 12)) V.waiting.delete(id); } }
    for (const s of b.shells) if (s.team !== me) arcs.set(`${s.x},${s.y}`, { sx: s.sx, sy: s.sy, r: s.rOut, till: b.now + s.t + 2 }); for (const [k, a] of arcs) if (b.now > a.till) arcs.delete(k);
    // 눈구덩이: 내 편에게 보이는 것만 적어 둔다. 드러나는 데 0.2초를 들인다
    const holes = new Set(); for (const o of b.pits) if (b.pitSeen(me, o) || G.noFog) { holes.add(o.id); const q = V.pits.get(o.id) || { open: o.open ? 1 : 0 }; q.o = o; q.open += (o.open ? 1 - q.open : 0) * 0.35; V.pits.set(o.id, q); } for (const id of V.pits.keys()) if (!holes.has(id)) V.pits.delete(id);
    // 발자국: 방향은 앞 발자국에서 셈한다
    for (const p of b.prints) if (!V.prints.has(p)) { let from = null; for (const [q, i] of V.prints) if (q.team === p.team && Math.hypot(q.x - p.x, q.y - p.y) < 1.6 && (!from || q.born > from.born)) from = { x: q.x, y: q.y, born: q.born, yaw: i.yaw, side: i.side }; V.prints.set(p, { yaw: from ? Math.atan2(-(p.y - from.y), p.x - from.x) : 0, side: from ? -from.side : 1 }); }
    if (V.prints.size > b.prints.length) { const live = new Set(b.prints); for (const p of V.prints.keys()) if (!live.has(p)) V.prints.delete(p); }
    // 눈벽: 적의 벽은 마지막으로 본 모습으로 남긴다
    const have = new Set(); for (const w of b.walls) { have.add(w.id); if (w.team === me || seenAt(w.x, w.y) || G.noFog) { const o = V.walls.get(w.id) || { t: now }; Object.assign(o, { x: w.x, y: w.y, ux: w.ux, uy: w.uy, hl: w.hl, ht: w.ht, hp: w.hp / w.maxHp, team: w.team, owner: w.owner, doll: !!w.doll, skin: w.skin, seen: b.now }); V.walls.set(w.id, o); } }
    for (const [id, w] of V.walls) if ((!have.has(id) && (w.team === me || seenAt(w.x, w.y) || G.noFog)) || (!w.doll && b.now - w.seen > 450)) V.walls.delete(id); // 못 본 지 15초(눈벽이 서 있는 시간)가 지나면 이미 녹았을 벽이다
  };

  // 맞은 자리에 어느 쪽에서 날아왔는지 잠깐 보인다. 쏜 자리를 짚어 낼 수 없게 여덟 방향으로만 알린다. 가까운 자리에 겹치면 하나만
  const arcs = new Map(); V.loss = null;
  function struck(e) {
    const a = arcs.get(`${e.x},${e.y}`); if (!a || !b.live.some((u) => u.team === me && Math.hypot(u.x - e.x, u.y - e.y) - u.r <= a.r + 0.4) || V.hits.some((h) => wall - h.t < 1.3)) return;
    const q = Math.round(Math.atan2(a.sy - e.y, a.sx - e.x) / (PI / 4)) * PI / 4; const ux = Math.cos(q), uy = Math.sin(q); let edge = 0; for (const u of b.live) if (u.team === me && Math.hypot(u.x - e.x, u.y - e.y) < a.r + 2.5 && Math.abs((u.y - e.y) * ux - (u.x - e.x) * uy) < 1.2) edge = Math.max(edge, (u.x - e.x) * ux + (u.y - e.y) * uy + u.r); // 꺾쇠가 지나갈 줄에 선 내 유닛의 바깥
    V.hits.push({ x: e.x, y: e.y, ux, uy, edge, t: wall });
  }
  // 짧은 사이에 가까운 데서 셋 넘게 쓰러지면 그 자리를 한 번 짚는다. 이름은 눈에 보인 적이나 날아온 포탄일 때만 댄다
  function fallen(u, e) {
    const by = e.by >= 0 && b.units[e.by]; V.lost = V.lost.filter((q) => b.now - q.t < 75); V.lost.push({ x: u.x, y: u.y, t: b.now, by: by && by.team !== me && (shown(by) || by.atk.kind === 'lob') ? `${b.players.length > 2 && G.friends.nameOf(by.owner) ? `${G.friends.sir(by.owner)}의 ` : ''}${by.def.name}` : '' });
    const l = V.lost.filter((q) => Math.hypot(q.x - u.x, q.y - u.y) < 7); if (l.length < 3 || (V.loss && wall - V.loss.t < 6) || !W.onScreen(W.toScreen(u.x, u.y))) return; const n = {}; for (const q of l) if (q.by) n[q.by] = (n[q.by] || 0) + 1; const top = Object.keys(n).sort((p, q) => n[q] - n[p])[0];
    V.loss = { x: l.reduce((v, q) => v + q.x, 0) / l.length, y: l.reduce((v, q) => v + q.y, 0) / l.length, t: wall, text: top && n[top] * 2 >= l.length ? `${top}에게 당하고 있어요!` : '여기서 많이 쓰러졌어요!' }; V.lost.length = 0; G.UI.toast(V.loss.text, true);
  }
  const ROCK = { boulder: 0.34, bigBoulder: 0.56, tickBoulder: 0.5 }; // 투석기 바위의 크기(칸)
  // 일이 벌어진 자리(스페이스로 가 본다). 가까운 곳에서 이어지는 일은 하나로 친다. calm: 캠프에 온 일처럼 급하지 않은 것이라 싸우는 곳 다음에 보인다
  V.spots = []; V.note = (x, y, calm = false) => { const q = V.spots.find((o) => Math.hypot(o.x - x, o.y - y) < 8 && wall - o.t < 10); if (q) { q.t = wall; q.calm = q.calm && calm; return; } V.spots.push({ x, y, t: wall, calm }); if (V.spots.length > 6) V.spots.shift(); };
  const song = (id) => { const q = id === 'chargeDrum' || id === 'holdDrum' ? G.Input.deaf(id) : null; return q && (q.on ? `이미 가락을 듣고 있어요 (${q.sec}초 뒤)` : `방금 가락을 들었어요 (${q.sec}초 뒤)`); };
  const NONE = { drag: '물 수 있는 적이 곁에 없어요', dreadDrum: '닿는 적이 없어요. 더 다가가서 쳐요', offbeat: '스킬을 막을 적이 곁에 없어요', shareSnow: '그 자리에 다친 아군이 없어요', iceArmor: '갑옷을 입힐 아군이 없어요', tailwind: '바람 안에 아군이 없어요', yutRun: '그 자리에 아군이 없어요', lure: '홀릴 적이 곁에 없어요', rouse: '둘레에 깨울 씨앗이 없어요', fullBloom: '꽃 피울 친구가 곁에 없어요' }, NO = { empty: (id) => (id === 'offbeat' && G.Input.spent() ? '곁의 적은 벌써 막혔어요' : NONE[id]) || song(id) || '힘을 받을 아군이 곁에 없어요', cool: () => '아직 다시 쓸 수 없어요', busy: (id) => (id === 'redLight' ? '다른 술래가 외치는 중이에요' : '다른 북치기가 치는 중이에요'), far: () => '적이 더 가까워야 해요', lost: () => '노리던 적이 사라졌어요', cant: (id) => CANT[id] || '그 자리에는 쓸 수 없어요', late: () => '길이 막혀 쓰지 못했어요', down: (id, u) => { const n = G.D.byId[u.type].name; return `${n}${(n.charCodeAt(n.length - 1) - 0xAC00) % 28 > 0 ? '이' : '가'} 쓰러져서 못 썼어요`; } }, CANT = { tickBall: '그 자리에는 눈덩이를 묻을 수 없어요', pit: '지금은 덫을 놓을 수 없어요', bellTrap: '지금은 덫을 놓을 수 없어요', springPad: '지금은 덫을 놓을 수 없어요', plantFlag: '그 자리에는 못 꽂아요. 캠프, 바위, 다른 깃발에서 떨어진 곳에 꽂아요', hatWhirl: '모은 모자가 없어요', yutRun: '그 자리에 아군이 없어요', lure: '홀릴 적이 곁에 없어요', rouse: '깨울 씨앗이 곁에 없어요' };
  // 스파이의 은신이 풀렸을 때 할 말. 맞았거나 던졌거나 코앞(5칸)에 적이 보이면 들킨 것이고, 묻고 빠져나왔으면 돌아온 것이다. 둘 다 아니면 말하지 않는다
  const back = (u, s) => (b.now - u.lastHurt < 3 || u.act || b.live.some((o) => o.team !== u.team && !o.guide && shown(o) && Math.hypot(o.x - u.x, o.y - u.y) < 5) ? '모습이 드러났다' : s.did ? '돌아왔다' : '');
  // 내가 심은 시한폭탄이 터졌다. 작은 지도의 반짝임은 늘, 한 줄은 화면 밖일 때만. 잇따라 터지면 하나로 합친다. 맞은 수(foes, pals)는 엔진이 줄 때만 쓴다
  const planted = new Map(); let blew = null;
  function burst(e, kind) {
    V.pings.push({ x: e.x, y: e.y, t: wall, boom: true }); V.note(e.x, e.y, true); if (W.onScreen(W.toScreen(e.x, e.y), -20)) return;
    if (!blew || wall - blew.t > 3) blew = { n: 0, foes: 0, pals: 0, known: false, rock: true }; blew.t = wall; blew.n++; blew.rock = blew.rock && kind === 'boulder'; if (e.foes !== undefined) { blew.known = true; blew.foes += e.foes; blew.pals += e.pals || 0; }
    const q = blew; G.UI.news(`${q.rock ? '째깍 바위가' : '눈덩이가'} 터졌어요${q.n > 1 ? ` ×${q.n}` : ''}${q.known ? ` · ${q.foes ? `적 ${q.foes}명 맞음` : '맞은 적 없음'}${q.pals ? `, 우리 ${q.pals}명도 맞음` : ''}` : ''}`, 'burst');
  }
  // 상성 타격: 유리한 진영이 때린 것. 금빛은 우리가 세게 친 것, 다홍은 우리가 아프게 맞은 것. 글은 쪽마다 4초에 한 번만
  const EDGE = window.SnowTribes.EDGE, edged = [-9, -9];
  function edgeHit(e, u, x, y) {
    const by = e.how === 'ember' ? null : b.units[e.by]; if (!EDGE || !by || by.guide || u.guide || EDGE.beats[by.tribe] !== u.tribe) return;
    const hurt = u.team === me, ours = by.team === me; if (!hurt && !ours) return;
    const hex = hurt ? '#ff7a5c' : '#ffd23c'; V.puff(x, y, 0.8, 4, 0.55, 0.1, hex, 0.5);
    if (wall - edged[+hurt] < 4) return; edged[+hurt] = wall; say(x, y - 0.4, hurt ? '상성! 아파요' : '상성 타격!', hex, 20, 1);
  }
  function event(e) {
    if (e.k === 'finale') { G.UI.toast('마지막 결전! 안개가 걷히고 모든 공격이 두 배로 아파요', true, 4200); G.sound('alarm'); return; }
    if (e.k === 'no') { if (e.player === V.player && NO[e.why]) { G.UI.toast(NO[e.why](e.skill, e.id === undefined ? null : b.units[e.id])); G.sound('no'); } return; } // 엔진이 받지 않은 스킬의 까닭
    const u = e.id !== undefined && e.k !== 'heap' && e.k !== 'wall' && e.k !== 'wallHit' && e.k !== 'plant' && e.k !== 'tick' && e.k !== 'defuse' && e.k !== 'pit' && e.k !== 'rollEnd' ? b.units[e.id] : null, s = u ? V.units.get(u.id) : null, see = u ? shown(u) || (s.seen && e.k === 'die') : false, x = u ? u.x : e.x, y = u ? u.y : e.y, vol = loud(x || 0, y || 0);
    switch (e.k) {
      case 'hit': {
        if (u.team === me) { alarm(u); if (!u.guide && u.owner === V.player) V.note(x, y); }
        if (!see) return; s.bar = Math.max(s.bar, u.hp + e.dmg);
        if (e.ting) { if (G.Heroes.comboing(e.id)) return; V.puff(x, y, 0.7, 3, 0.35, 0.06, '#b9c8e2', 0.3); if (Math.random() < 0.2) tell(u, '팅!', '#dbe6f8', 12, 0.6); G.sound('ting', vol); }
        else if (e.how === 'weak') { V.puff(x, y, 1.1, 14, 1.3, 0.2, '#ffc21a', 0.6); V.fx.push({ k: 'ring', x, y, r: u.r + 1.6, hex: '#ffc21a', life: 0.5, t: now }); say(x, y - 0.5, `약점! ${Math.round(e.dmg / 10)}`, '#ffd23c', 26, 1.2); G.sound('ice', vol); G.sound('ram', vol); } // 약점 고드름이 영웅에게 더 준 피해
        else if (e.how === 'spike') { V.puff(x, y, 0.6, 5, 0.5, 0.1, '#86e2ff'); G.sound('ice', vol * 0.6); } // 가시 방패에 찔림
        else { const big = e.dmg >= 180; V.puff(x, y, 0.65, big ? 9 : 5, big ? 0.75 : 0.45, big ? 0.17 : 0.11); if (big && e.how !== 'boom' && !G.Heroes.comboing(e.id) && Math.random() < 0.3) tell(u, '퍽!', '#fff3c4', 17, 0.7); G.sound(e.how === 'ram' ? 'ram' : big ? 'thump' : 'hit', vol); }
        edgeHit(e, u, x, y); if (now - s.hit > 0.85) s.hit = now; return;
      }
      case 'die': {
        s.dead = now; s.deadSeen = see; if (u.owner === V.player && !u.guide && !e.self) fallen(u, e); if (!see) return; s.x = u.x; s.y = u.y; V.puff(x, y, 0.4, 15, 1.15, 0.2, '#ffffff', 0.7); V.puff(x, y, 0.7, 5, 1, 0.12, tint(u), 0.6); G.Hits.fell(u, tint(u), now); G.sound('down', vol); if (u.team === me) V.pings.push({ x, y, t: wall, die: true }); return;
      }
      case 'heal': if (e.by < 0 && !u.rooted) { if (see && Math.random() < 0.18) V.fx.push({ k: 'heal', id: u.id, x, y, life: 0.7, t: now }); return; }   // 스스로 낫는 것은 여럿이 초마다 내므로 드물게, 소리 없이
        if (see && Math.random() < 0.7) V.fx.push({ k: 'heal', id: u.id, x, y, life: 0.7, t: now }); if (see) G.sound('heal', vol); return;
      case 'shot': if (see || (e.to >= 0 && G.Ruse.open(G.Ruse.any(e.to)))) { G.sound(e.instant ? 'ice' : 'throw', vol); if (e.instant) { const v = G.Ruse.any(e.to); const p = G.Rocks.block(b, u, v) || v; if (p !== v) G.Rocks.splat(p.x, p.y, (v.x - x) / (Math.hypot(v.x - x, v.y - y) || 1), (v.y - y) / (Math.hypot(v.x - x, v.y - y) || 1)); V.fx.push({ k: 'streak', x, y, x2: p.x, y2: p.y, life: 0.22, t: now, big: u.actKind === 'skill' }); } } return;
      case 'lob': if (see) { G.sound('thump', vol * 0.7); V.puff(x + u.fx * 0.9, y + u.fy * 0.9, 1.1, 7, 0.5, 0.16); } return;
      case 'spray': G.Song.event(e); if (see) G.sound('spray', vol); return;
      case 'skill': if (see) { const sk = u.skills.find((o) => o.id === e.skill) || u.skill, dig = sk && sk.id === 'pit'; if (dig) V.puff(x, y, 0.15, 6, 0.6, 0.13); else if (u.owner === V.player) G.sound('skill', 0.8); if (dig || (sk && (sk.id === 'lap' || G.Moves.free(sk.id)))) s.free = now; if (sk && sk.who === 'one' && u.owner === V.player) tell(u, sk.name, '#ffffff', 13, 1); s.skillT = now; } return;
      // 새 병종의 사건. 숨은 상대 구덩이는 본 적이 있는 것만 알린다
      case 'pit': if (V.pits.has(e.id) && (seenAt(x, y) || G.noFog)) { V.puff(x, y, 0.1, e.on ? 14 : 6, 0.9, 0.17); if (e.on) G.sound('thump', vol); } return;
      case 'trap': if (see && e.kind && e.kind !== 'pit') { tell(u, e.kind === 'bell' ? '딸랑! 들켰어요' : '띠용!', u.team === me ? '#ffd0c4' : '#ffffff', 18, 1.1); if (u.team === me) alarm(u); return; } if (see) tell(u, '덫에 푹!', u.team === me ? '#ffd0c4' : '#ffffff', 18, 1.1); if (u.team === me) alarm(u); return;
      case 'sweep': case 'burst': if (see) G.sound('thump', vol * (e.k === 'burst' ? 0.5 : 0.9)); return;
      case 'rollEnd': if (seenAt(x, y) || G.noFog) { V.puff(x, y, 0.6, 14, 1.3, 0.26, '#ffffff', 0.6); G.sound('ram', vol); } return;
      case 'siege': if (see && u.owner === V.player) tell(u, e.on ? '자리 잡는 중' : '접는 중', '#ffffff', 13, 1.2); return;
      case 'find': if (see) { s.find = now; s.aim = Math.atan2(-(e.y - y), e.x - x); if (u.team === me) { tell(u, '찾았다!', '#ffe58a', 17, 1.3); G.sound('found', 0.8); } } return;
      case 'beat': case 'wind': case 'gloom': case 'offbeat': G.Song.event(e); return;
      // 룬: 첫눈 공격과 얼음 껍질이 깨짐은 소리로만 알린다(battle-runefx.js 가 큰 몸의 것만 그린다)
      case 'hot': if (see) G.sound('thump', vol * 0.6); return;
      case 'shellBreak': if (see) G.sound('ice', vol * 0.5); return;
      case 'appear': if (u.hero) s.drop = now; else if (see) s.appear = now; if (u.hero && u.owner === V.player) { G.UI.toast(`${u.def.name}${iga(u.def.name)} ${b.campOpen(b.players[V.player]) ? G.Flags.place(x, y) || '캠프에' : '부대 곁에'} 돌아왔어요!`); G.UI.herald(u.type, u.slot, '돌아왔어요!'); G.sound('hero'); V.arrive = { x, y, t: wall }; V.note(x, y, true); } return;
      case 'lead': G.UI.lead(e); return;
      case 'reserve': { // 예비대가 왔다. 상대 것은 숨은 정보라 알리지 않는다
        for (const id of e.ids) if (b.units[id].hero) V.units.get(id).drop = now; // 영웅은 하늘에서 뛰어내린다. 상대 영웅은 우리에게 보일 때만 그려진다
        if (e.player !== V.player) return; G.Input.join(e.ids); const l = e.ids.map((id) => b.units[id]).sort((p, q) => !!q.hero - !!p.hero); let cx = 0, cy = 0; for (const o of l) { cx += o.x / l.length; cy += o.y / l.length; }
        const alone = !b.bodies.some((u) => u.owner === V.player && !e.ids.includes(u.id)); if (alone) V.come = e.ids.slice(); /* 싸우던 부대가 다 쓰러졌다: 합류할 곳이 없다 */ const kings = l.filter((o) => o.hero).map((o) => o.def.name), many = l.length - kings.length; G.UI.news([many ? `예비대 ${many}명` : '', ...kings].filter(Boolean).join(', ') + (alone ? `${many ? '이' : ''} ${e.at && e.at.post ? '깃발에' : e.at ? '캠프가 막혀 옆으로' : '캠프에'} 왔어요 <button onclick="SnowGame.Input.gather()">고르고 보기</button>` : ` 도착! ${e.at && e.at.rear ? '부대 뒤로 왔어요' : e.at && e.at.post ? '꽂은 깃발로 왔어요' : e.at ? '캠프가 막혀 옆으로 왔어요' : e.join ? '합류하러 가요' : '캠프에서 기다려요'}`), 'reserve'); for (const o of l) if (o.hero) G.UI.herald(o.type, o.slot, '왔어요!'); if (!e.join && !(e.at && e.at.rear)) for (const id of e.ids) V.waiting.add(id); if (kings.length) G.sound('hero'); else G.sound('found', 0.8); if (e.at) { cx = e.at.x; cy = e.at.y; } V.arrive = { x: cx, y: cy, t: wall, side: !!e.at }; V.note(cx, cy, true); G.UI.dirty = true; return;
      }
      case 'boom': struck(e); if (G.Moves.boom(e)) return; if (e.kind === 'leap') { if (seenAt(x, y) || G.noFog) { G.sound('ram', vol); G.sound('boom', vol * 0.8); V.puff(x, y, 0.2, 22, e.r || 3, 0.34, '#ffffff', 0.75); V.puff(x, y, 0.5, 12, 1.6, 0.24, '#eaf4ff', 0.6); if (W.onScreen(W.toScreen(x, y), -60)) W.shake(1); } return; } if (!(seenAt(x, y) || G.noFog || e.kind === 'tick' || ROCK[e.kind])) return; if (e.kind === 'chestnut') { V.puff(x, y, 0.12, 5, e.r * 0.8, 0.13, '#c98a4e', 0.35); G.sound('thump', vol); return; } /* 밤이 보이게 눈보라를 일으키지 않는다 */ { const m = stuff(e.by); if (m) { V.puff(x, y, 0.15, 14, e.r * 0.85, 0.2, m.bits, 0.4); V.puff(x, y, 0.35, 8, e.r * 0.6, 0.15, m.more, 0.45); G.sound(e.kind === 'shell' ? 'pop' : 'thump', vol); return; } } /* 큰 눈 폭발은 싸움을 가리므로 낮게 흩어지기만 한다 */ V.fx.push({ k: ['shell', 'bigBall', 'bomb', 'tick', 'triple'].includes(e.kind) ? 'blast' : 'crash', x, y, r: e.r, life: e.kind === 'tick' ? 0.95 : 0.6, t: now }); G.sound('boom', vol * (e.kind === 'shell' || e.kind === 'triple' ? 0.6 : 1)); return;
      case 'domino': if (see) V.puff(x, y, 0.3, 7, 0.7, 0.18, '#ffffff', 0.45); return;   // 밀려난 병사에게 밀려 함께 밀린다
      case 'ram': if (see) { V.puff(x, y, 0.5, 12, 1.1, 0.24, '#ffffff', 0.55); tell(u, '쾅!', '#fff3c4', 20, 0.7); } return;
      case 'ramStop': if (see) tell(u, '막혔다!', '#ffd0c4', 14, 0.9); return;
      case 'covered': if (see) { V.puff(x, y, 0.8, 8, 0.5, 0.16); } return;
      case 'tick': if (planted.has(e.id)) burst(e, planted.get(e.id)); planted.delete(e.id); return;
      case 'plant': { const q = b.balls.find((o) => o.id === e.id), d = q && V.units.get(q.src); if (d) d.did = true; if (q && q.owner === V.player) planted.set(q.id, q.kind); } G.sound('alarm', 0.6); V.pings.push({ x, y, t: wall }); return;
      case 'defuse': { const d = b.units[e.by]; if (d.team === me || shown(d)) tell(d, '째깍 해체!', '#c9ffe9', 15, 1.2); return; }
      case 'wall': if (seenAt(x, y) || G.noFog) { V.puff(x, y, 0.4, 10, 1.4, 0.2); G.sound('thump', vol); } return;
      case 'wallHit': { const w = V.walls.get(e.id); if (w && seenAt(w.x, w.y)) { V.puff(w.x + (Math.random() - 0.5) * 2 * w.ux, w.y + (Math.random() - 0.5) * 2 * w.uy, 0.6, 3, 0.4, 0.09); G.sound('hit', loud(w.x, w.y) * 0.6); } return; }
      case 'sprinkle': G.Song.event(e); return;
      case 'stealth': if (see) { V.puff(x, y, 0.5, 8, 0.6, 0.14); if (u.owner === V.player) { const w = e.on ? '숨었다' : back(u, s); if (w) tell(u, w, '#dff2ff', 13, 1.1); } if (e.on) s.did = false; } return;
      case 'flare': { const f = b.flares.find((q) => q.team === me && q.x === e.x && q.y === e.y); if (f) { const g = b.units[b.players[V.player].guide]; V.flare = { x: f.x, y: f.y, r: f.r, t: wall, till: f.until, from: { x: g.x, y: g.y }, at: wall }; } return; }
      case 'storm': if (!b.over && !G.watching && u.owner === V.player && now - (V.stormSaid || -9) > 9) { V.stormSaid = now; G.UI.toast('눈폭풍에 휩쓸리고 있어요! 원 안으로'); G.sound('alarm'); } return;
    }
  }
  // 화면 밖에서 내 유닛이 맞으면 알린다
  function alarm(u) { const s = V.units.get(u.id); if (W.onScreen(W.toScreen(s.x, s.y), -10)) return; const p = V.pings.find((q) => !q.die && !q.boom && Math.hypot(q.x - u.x, q.y - u.y) < 8 && wall - q.t < 2.5); if (p) return; V.pings.push({ x: u.x, y: u.y, t: wall }); if (u.owner === V.player) G.sound('alarm', 0.5); }

  // ───────── 유닛의 동작 고르기 ─────────
  const OWN = new Set(['fullBloom', 'blaze']);   // 범위(rOut)가 없어도 제 스킬 몸짓이 있는 영웅 스킬
  function pose(u, s) {
    const kit = G.HeroKit.pose(u, s); if (kit) return kit;
    const own = G.Heroes && G.Heroes.pose(u, s); if (own) return own; // 인간 영웅의 몸짓(battle-heroes.js)
    const dug = G.More.pose(u, s, now + V.alpha / SPS); if (dug) return dug; // 땅굴을 파고 솟는 두더지(battle-more.js)
    const song = u.stun > 8 ? undefined : G.Song.pose(u); if (song) { s.clip = 'song'; return song; }
    const def = G.M.UNITS[u.guide ? 'scout' : u.type], hit = G.HIT[u.guide ? 'scout' : u.type] || { attack: 0.25, skill: 0.5 }, speed = Math.hypot(u.vx, u.vy), out = {}, moving = speed > 0.35, set = (clip, t) => { out.clip = clip; out.t = t; return out; };
    const frac = V.alpha / SPS, st = u.siege ? u.siege.st : ''; if (st === 'set') out.deployed = true; s.deployed = st === 'set';
    if (b.over && u.def.hero && def.dur.win && b.result.winner === u.team) return set('win', (wall + s.seed) % 1.2);
    if (u.forced && u.forced.air) { const [from, to] = G.AIR[u.type] || [0.2, 0.6], t = lerp(from, to, clamp(1 - (u.forced.left - V.alpha) / u.forced.total, 0, 1)); s.clip = 'skill'; s.t0 = now + frac - t; out.radius = u.forced.p.radius; return set('skill', t); } // 덮치기와 깡충: 떠 있는 동안을 엔진에 맞춘다
    if (u.calmT > 0) { s.clip = 'calm'; return set('idle', now); }   // 큰언니: 멍하니 서 있다. 머리 위 별 대신 꽃을 herokit 이 그린다
    if (u.stun > 8 || (u.stun > 0 && s.clip === 'stun')) { if (s.clip !== 'stun') s.t0 = now; s.clip = 'stun'; return set('stun', now - s.t0); }
    { const j = G.Moves.leap(u); if (j >= 0) { s.clip = ''; return Object.assign(set('jump', j * 0.5), { moving: true }); } } // 뛰어넘는 중
    if (u.dragTo >= 0) { s.clip = 'attack'; s.t0 = now + frac - 0.5; return set('attack', 0.2 + 0.3 * clamp(1 - (u.dragEnd - b.now - V.alpha) / 18, 0, 1)); } // 문 채로 머리를 흔들며 물러난다
    if (u.patchT > 0 || (u.act === 'windup' && u.cast && u.cast.id === 'patchUp')) { if (s.clip !== 'patch') s.t0 = now; s.clip = 'patch'; return set('patch', now + frac - s.t0); }
    if (u.fuse >= 0) { s.clip = 'fuse'; return set('attack', clamp(1 - (u.fuse - V.alpha) / Math.max(1, u.atk.windup), 0, 1) * hit.attack); }
    if (G.Moves.still(u)) { s.clip = ''; return set('idle', now); }
    if (u.act === 'windup') {
      const k = clamp(1 - (u.actT - V.alpha) / Math.max(1, u.actDur), 0, 1), skill = u.actKind === 'skill', clip = skill && !G.Moves.plain(u) && u.type !== 'thrower' && !(u.hero && u.cast && !u.cast.p.rOut && !OWN.has(u.cast.id)) ? 'skill' : 'attack', at = hit[clip];
      s.clip = clip; s.t0 = now + frac - at; s.done = at; // 놓는 순간이 엔진과 맞게 준비 동작을 늘이거나 줄인다. 준비가 짧으면 뒤쪽만 보인다
      const need = u.actDur / SPS; return set(clip === 'skill' && u.type === 'scout' ? 'plant' : clip, need > at * 1.6 && k < 0.75 ? Math.min(at * 0.72, k * need) : k * at);
    }
    if (st === 'deploy' || st === 'pack') { s.clip = st; return set(st, clamp(1 - (u.siege.t - V.alpha) / u.def.siege[st + 'Steps'], 0, 1) * def.dur[st]); } // 투석기가 자리를 잡거나 접는 중
    if (now - s.free < def.dur.skill) return Object.assign(set('skill', now - s.free + frac), { moving }); // 걸음을 멈추지 않는 스킬
    if (u.sprayT > 0) { s.clip = 'spray'; return Object.assign(set(u.blizT > 0 ? 'skill' : 'attack', now - (s.sprayAt ??= now)), { hold: true, moving }); }
    s.sprayAt = undefined;
    if (u.forced && u.forced.kind === 'slide') { s.clip = 'slide'; if (Math.random() < 0.5) V.puff(u.x, u.y, 0.1, 2, 0.4, 0.14); return Object.assign(set('attack', 0.2), { moving: true }); }
    if ((s.clip === 'attack' || s.clip === 'skill') && !(moving && u.act === '' && !def.runAttack)) { const t = now + frac - s.t0; if (t < def.dur[s.clip]) return set(s.clip === 'skill' && u.type === 'scout' ? 'plant' : s.clip, t); }
    s.clip = ''; if (!moving && now - s.appear < def.dur.appear) return set('appear', now - s.appear + frac); if (!moving && now - s.find < def.dur.find) return Object.assign(set('find', now - s.find + frac), { aim: s.aim });
    if (now - s.hit < 0.3 && !moving) return set('hit', now - s.hit + frac);
    if (moving) return Object.assign(set(u.stealth && u.stealth.on ? 'sneak' : 'move', now + (s.stride || 0)), { slide: u.type === 'scout' && speed > 4.6 && !(u.stealth && u.stealth.on) ? 1 : 0 });
    return set(st === 'set' ? 'deployed' : 'idle', now);
  }
  // 낚싯줄 길이: 날아가는 동안은 끝까지, 걸리면 걸린 자리까지. 모형의 줄 빠르기가 엔진과 같아 때가 맞는다
  function reach(u, s, l) { const long = u.actKind === 'skill'; if (u.act === 'windup') s.reach = (long && u.cast && (u.cast.p.range || u.cast.p.ahead) ? u.cast.p.range || u.cast.p.ahead : u.atk.range) + u.r; else if (l && l.back && !s.hooked) s.reach = Math.hypot(l.x - u.x, l.y - u.y); s.hooked = !!(l && l.back); return s.reach; }
  const turn = (from, to, k) => { let d = (to - from) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return from + d * k; };
  // 눈이 아닌 것을 던지는 진영의 색: 날아가는 것과 터질 때 흩어지는 것. 눈사람이면 없다
  const STUFF = { sprout: { shot: '#9be36f', shell: '#fff3cf', bits: '#7ccb57', more: '#fff8e6' }, fire: { shot: '#ffe27a', shell: '#ffe9a0', bits: '#ffe27a', more: '#fffbe6' } }, stuff = (id) => { const u = b.units[id]; return u && u.def && STUFF[u.def.tribe]; };
  const color = (o) => G.hue(b, V.player, o.owner ?? o.id), tint = (o) => G.M.TEAMS[color(o)].color; // o: 주인(owner)이 적힌 것이나 사람

  // 영웅이 내려앉은 자리: 짧고 굵게. 화면은 그 자리가 보일 때만 흔들린다
  function splash(x, y, s) {
    s.landed = now; V.puff(x, y, 0.2, 34, 4.6, 0.46, '#ffffff', 0.34); V.puff(x, y, 0.5, 20, 2.8, 0.38, '#ffffff', 0.32); V.puff(x, y, 1, 12, 1.4, 0.26, '#eaf4ff', 0.3); V.fx.push({ k: 'ring', x, y, r: 4.6, hex: '#ffffff', life: 0.32, t: now });
    for (const u of b.live) { const q = V.units.get(u.id), d = Math.hypot(u.x - x, u.y - y); if (q !== s && d < 5.5 && (u.team === me || shown(u))) { q.hop = wall + d * 0.022; q.leap = 0.75 - d * 0.08; } } // 둘레가 들썩인다(그림만)
    G.sound('ram', loud(x, y)); G.sound('boom', loud(x, y) * 0.8); if (W.onScreen(W.toScreen(x, y))) W.shake(1.3);
  }

  // ───────── 한 장면 ─────────
  const HERO = 1.5; // 영웅은 그림만 크게 그린다. 맞는 크기는 엔진의 반지름 그대로다
  V.after = 0; // 판이 끝난 뒤 흐른 시간(초). 마지막 병사가 끝까지 쓰러지게 화면 시계만 더 간다
  // 지금 쓰러지는 병사가 다 쓰러질 때까지 남은 시간(초)
  V.falling = () => b.units.reduce((m, u) => { const s = V.units.get(u.id); return u.alive || (u.inReserve && !u.again) || s.dead < 0 ? m : Math.max(m, s.dead + G.M.UNITS[u.guide ? 'scout' : u.type].dur.die - b.now / SPS); }, 0.5);
  V.frame = (alpha, dt, real) => {
    V.alpha = alpha; wall += real; now = (b.now - 1 + alpha) / SPS + V.after; const t = now, sel = G.sel, bars = [], heads = [], rest = [], dreads = [], huffs = new Set(), part = sel.size < b.bodies.filter((u) => u.owner === V.player).length; // 일부만 골랐을 때만 다치지 않은 유닛의 체력도 보인다
    const lead = G.playing ? G.Input.front() : null, many = lead !== null && G.Input.kinds().length > 1;
    if (LOOK.calm) crush(); loosen(alpha, real); crowd.begin(W.cam, W.h); floor.count = chosen.count = gust.count = strip.count = extent.count = 0; G.Paths.frame(b, floor, crowd, real, t);
    const targets = new Map(), holds = [], landed = [], lines = new Map(b.lines.map((l) => [l.src, l])); // 고른 부대가 노리는 적, 지키는 중인 내 유닛
    for (const u of b.units) {
      const s = V.units.get(u.id); let x = lerp(s.px, s.x, alpha) + s.ox + (s.fallX || 0), y = lerp(s.py, s.y, alpha) + s.oy + (s.fallY || 0); const held = G.Tribe && u.alive && G.Tribe.carry(u.id, x, y); if (held) ({ x, y } = held); s.rx = x; s.ry = y;
      // 묻힌 새순의 싹과 상대 두더지의 흙무더기: 병사는 안 보여도 자리는 보인다
      const low_ = G.More.buried(u, s, t); if (low_) { crowd.add(Object.assign({ team: color(u), x, z: y, yaw: s.yaw, scale: LOOK.size, time: t, seed: s.seed, marks: false }, low_)); s.seen = false; continue; }
      if (!u.alive) {
        if (s.dead < 0 || (u.inReserve && !u.again)) continue; const a = t - s.dead, type = u.guide ? 'scout' : u.type;
        if (s.deadSeen && u.type !== 'bomber' && !G.More.popped(u) && a < G.M.UNITS[type].dur.die) crowd.add({ type, team: color(u), x, z: y, yaw: s.yaw, scale: LOOK.size * (u.hero ? HERO : 1), clip: 'die', t: Math.max(0, a), time: t, seed: s.seed, marks: false, deployed: s.deployed });
        s.seen = false; continue;
      }
      const vis = u.team === me || shown(u); if (!vis) { s.seen = false; continue; }
      if (!s.seen) { s.seen = true; s.pop = t; s.yaw = Math.atan2(-u.fy, u.fx); }
      const sp = Math.hypot(u.vx, u.vy), fx = sp > 0.5 && u.act === '' ? u.vx : u.fx, fy = sp > 0.5 && u.act === '' ? u.vy : u.fy; 
      // 아군에 막혀 비비는 동안은 걷는 쪽을 뭉뚱그려 본다. 옆으로 비킬 때마다 홱홱 돌아보지 않게. 새 명령을 받은 직후와 때리는 동안은 바로 돌아본다
      const o0 = u.order, od = `${o0.type}/${o0.x}/${o0.y}/${o0.target}`; if (s.od !== od) { s.od = od; s.odT = t; } if (u.palT >= b.now - 3 || u.sq > 0) s.rub = t;
      const calm = u.act === '' && t - s.rub < 0.3 && t - s.odT > 0.3, kh = calm ? 1 - Math.exp(-dt * 4) : 1; s.hx = lerp(s.hx ?? fx, fx, kh); s.hy = lerp(s.hy ?? fy, fy, kh); if (Math.hypot(s.hx, s.hy) > 0.05) s.yaw = turn(s.yaw, Math.atan2(-s.hy, s.hx), 1 - Math.exp(-dt * 14));
      const hidden = u.stealth && u.stealth.on, bushed = u.team === me && u.bush >= 0 && !(u.reveal > 0) ? 0.5 : 0; /* 덤불에 숨은 우리 병사는 은신처럼 비쳐 보인다 */ s.hide += ((hidden ? 1 : Math.max(bushed, u.owner === V.player ? G.Sneak.hide(u) : 0)) - s.hide) * (1 - Math.exp(-real * 9));
      // 영웅이 나올 때: 0.26초 동안 뛰어내리고, 닿는 순간 눈이 튄다. 그림만 움직이고 엔진의 자리와 조작은 그대로다
      const fall = u.hero && t - s.drop < 0.6 ? (t - s.drop) / 0.26 : 2; if (fall < 1) s.land = true; else if (s.land) { s.land = false; if (fall < 2) splash(x, y, s); }
      const hop = clamp((wall - s.hop) / 0.24, 0, 1), up = fall < 1 ? 9 * (1 - fall * fall) : hop < 1 && u.stun <= 0 ? Math.sin(hop * PI) * (s.leap || 0.26) : 0, type = u.guide ? 'scout' : u.type;
      if (hop >= 1) s.leap = 0; { const k = t - s.landed; if (k >= 0 && k < 1) landed.push([x, y, 1.5 + 0.35 * Math.min(1, k * 5), u.owner === V.player ? '#ffd23e' : tint(u), Math.min(1, (1 - k) * 3), 0.2]); } // 영웅이 내려앉은 발밑의 굵은 고리
      { const o = u.pitIn >= 0 && V.pits.get(u.pitIn), to = !o || !o.o.open || o.o.fill > 0.6 ? 0 : u.stun > 0 ? 0.34 : 0.18, in_ = to > 0.3 ? 0.65 : 0, k = 1 - Math.exp(-dt * 14); s.sink = (s.sink || 0) + (to - (s.sink || 0)) * k; s.fallX = (s.fallX || 0) + ((in_ ? (o.o.x - u.x) * in_ : 0) - (s.fallX || 0)) * k; s.fallY = (s.fallY || 0) + ((in_ ? (o.o.y - u.y) * in_ : 0) - (s.fallY || 0)) * k; } // 덫에 빠진 병사는 구덩이 안쪽으로 미끄러져 몸이 잠긴다(그림만. 엔진의 자리는 그대로다). 못 움직이는 동안은 허리까지, 기어 나오는 동안은 무릎까지
      const z = G.Song.of(u); s.stride = (s.stride || 0) + dt * 0.8 * z.zeal;
      const act = G.Moves.body(u);
      crowd.add(G.HeroKit.dress(u, G.Heroes.dress(u, Object.assign({ ...G.Human.of(u, s, dt), ...G.More.of(u, s), type, team: color(u), x, y: up + act.up + G.Heroes.lift(u) - s.sink + (held ? held.up : 0), z: y, yaw: s.yaw + act.turn + 0.55 * G.Ruse.off(u), firm: act.firm, time: t, seed: s.seed, pale: 1 - 0.6 * busy(x, y), stealth: u.team === me ? s.hide : s.hide * 0.55, cheer: z.zeal > 0.3, sag: G.Song.sag(u), band: u.blizT > 0, warm: G.Items.warm(u), frost: G.Items.frost(u), hoist: G.Items.hoist(u), toss: G.Items.toss(u), zeal: z.zeal, beat: z.beat, radius: u.hero ? (u.skills.find((o) => o.p.rOut) || u.skill).p.rOut : undefined, reach: u.atk.kind === 'hook' ? reach(u, s, lines.get(u.id)) : undefined, empty: u.guide || (type === 'scout' && u.skillCd > 0), look: u.hero ? G.friends.lookOf(u.owner) : undefined, scale: LOOK.size * (u.guide ? 0.92 : u.hero ? HERO : 1) * (1 + G.Song.plump(u)) * act.scale }, pose(u, s), u.owner === V.player && !u.guide && (part || sel.has(u.id)) ? { marks: false } : null))));
      // 느려짐과 찬바람: 몸을 물들이면 뭉쳤을 때 누가 누군지 안 보인다. 발밑의 얼음판으로만 알린다(찬바람은 치유도 막으므로 더 짙다)
      const iced = u.chill > 0 && !window.HeroKit.seared.has(u.id); if (u.slowT > 0 || iced) { const deep = iced; floor.lay(x, y, u.r + 0.3, deep ? '#6db9f5' : '#a5e0ff', 0.55, 0.0125); for (let q = 0; q < 3; q++) { const a = s.seed * 6 + q * 2.1; crowd.fx('shard', x + Math.cos(a) * (u.r + 0.3), 0.1, y + Math.sin(a) * (u.r + 0.3), 0.34, deep ? '#8fd0ff' : '#c9f0ff', [0, a * 57, 60]); } }
      if (u.hero) { floor.lay(x, y, u.r * 1.9, u.owner === V.player ? '#2f6cf5' : tint(u), 0.34, 0.01); if (u.team !== me) for (let q = 0; q < 10; q++) floor.lay(x + Math.cos(q * PI / 5) * u.r * 1.9, y + Math.sin(q * PI / 5) * u.r * 1.9, 0.17, tint(u), 0.8, 0.011); } // 영웅은 발밑 빛으로 내 편과 상대를 가른다. 상대 것은 둘레에 점이 돋아 흑백으로 봐도 갈린다
      if (u.guide) { crowd.fx('block', x, 1.55 + up, y, [0.05, 0.75, 0.05], '#a0683c'); crowd.fx('block', x + 0.24, 1.78 + up, y, [0.42, 0.26, 0.05], G.M.TEAMS[color(u)].color, [0, Math.sin(t * 5) * 14, 0]); }
      const own = u.owner === V.player, on = own && sel.has(u.id); if (own && !on && !u.guide) floor.lay(x, y, u.r + 0.06, '#1f6bff', 0.5, 0.012); /* 고르지 않은 내 병사도 늘 파란 판 위에 선다. 다른 셋만 판이 있으면 난전에서 내 병사가 가장 안 보인다 */ if (own && u.order.type === 'hold') { const h = holds[u.slot + 1] || (holds[u.slot + 1] = [0, 0, 0]); h[0] += x; h[1] += y; h[2]++; }
      if (on) { if (many && (u.guide ? 'guide' : u.slot) === lead) heads.push([x, y, u.r]); else rest.push([x, y, u.r]); const o = u.order; if (o.type === 'attack' || (o.type === 'wall' && G.Ruse.unit(o.wall))) { const id = o.type === 'wall' ? o.wall : o.target; targets.set(id, (targets.get(id) || 0) + 1); } }
      // 썰매가 지쳤거나 겨누는 중이라는 표시
      if (u.act === 'windup' && u.atk.aimLine && u.actTarget >= 0 && G.Ruse.spot(u.actTarget)) { const q = G.Ruse.spot(u.actTarget), g = { x: q.rx ?? q.x, y: q.ry ?? q.y }, d = Math.hypot(g.x - x, g.y - y); if (d > 0.1) crowd.fx('rope', (x + g.x) / 2, 0.6, (y + g.y) / 2, [d, 0.05, 0.05], u.team === me ? '#aeeaff' : '#ff9a86', [0, Math.atan2(-(g.y - y), g.x - x) * 180 / PI, 0]); }
      if (u.hero && G.Song.sag(u) > 0.4) dreads.push([u, x, y]);
      s.bar += (u.hp - s.bar) * (1 - Math.exp(-real * 5)); const huff = own && u.tired > 0 && !huffs.has(u.slot); if (huff) huffs.add(u.slot); const low = G.Items.warm(u) > 0.5 ? u.maxHp : u.maxHp * (LOOK.hurt - (u.hero ? 0 : 0.25 * busy(x, y))); if (u.hp < low || G.hover === u.id || huff || (own && (hidden || u.hero))) bars.push([u, s, x, y, on, huff, low]); // 막대는 꽤 다친 유닛만, 헉헉은 부대마다 하나만
      if (u.guide && own && u.job && u.skill.id === 'flare') { V.flare = { x: u.job.x, y: u.job.y, r: u.skill.p.radius, t: wall, till: b.now + 27 }; }
    }
    for (const [x, y, r] of heads) chosen.lay(x, y, r + 0.24, '#8dffc4', 0.9, 0.0145); for (const [x, y, r] of heads) chosen.lay(x, y, r + 0.46, '#2f6cf5', 0.75, 0.0135); for (const [x, y, r] of rest) chosen.lay(x, y, r + 0.28, '#8dffc4', 0.85, 0.012); // 앞에 선 병종은 녹색 둘레에 파란 겹이 하나 더 있다. 색이 아니라 겹으로 가른다. 명령 칸의 얼굴에도 같은 겹이 있다. 먼저 깐 것이 남으므로(겹친 곳을 두 번 칠하지 않는다) 앞 병종부터 깐다
    for (const [id] of targets) { const u = G.Ruse.find(id); if (!u || !u.alive || !(u.decoy || shown(u))) continue; const s = V.units.get(id), k = 0.5 + Math.sin(wall * 9) * 0.5; G.Paths.target(floor, s.rx, s.ry, u.r + k * 0.1, 1); }
    if (V.focus) { const u = G.Ruse.find(V.focus.id), s = u && V.units.get(u.id), k = (wall - V.focus.t) / 2.4; if (k >= 1 || !u || !u.alive || !(u.decoy || shown(u))) V.focus = null; else { const pop = 1 + 0.8 * (1 - Math.min(1, k * 7)) ** 2 + Math.sin(wall * 8) * 0.05, a = Math.min(1, (1 - k) * 3); chosen.lay(s.rx, s.ry, (u.r + 0.7) * pop, '#ff3d1f', 0.75 * a, 0.02); chosen.lay(s.rx, s.ry, (u.r + 1.6) * pop, '#ff3d1f', 0.5 * a, 0.016); targets.set(u.id, targets.get(u.id) || 1); } } // 방금 찍은 적: 큰 반투명 원판
    if (G.hover !== undefined && G.Ruse.find(G.hover) && G.Ruse.find(G.hover).alive && !targets.has(G.hover)) { const u = G.Ruse.find(G.hover), s = V.units.get(u.id); if (u.team !== me && s.seen) floor.lay(s.rx, s.ry, u.r + 0.4, '#ff7a4f', 0.42); }

    { const u = G.hover !== undefined && G.Ruse.unit(G.hover); if (u) bars.push([u, V.units.get(u.id), u.x, u.y, false, false, 0]); }
    for (const u of b.bodies) if (u.owner === V.player && u.runeSet.some((r) => r.id === 'captainRabbit')) { const s = V.units.get(u.id); floor.lay(s.rx, s.ry, u.runeSet.find((r) => r.id === 'captainRabbit').p.radius, '#58c7ff', 0.16, 0.008); } // 대장 토끼: 이 안의 병사가 덜 아프다
    const O = V.view; // 마지막으로 본 자리와 눈먼지
    if (!G.noFog) { for (const [id, g] of b.ghosts[me]) crowd.add({ type: g.type, team: G.Ruse.from(id) ? color(G.Ruse.from(id)) : G.COLOR.foe, x: g.x, z: g.y, yaw: b.players[V.player].camp.x < W.field.w / 2 ? PI : 0, clip: 'idle', time: 0, seed: 0.5, stealth: 1, marks: false }); for (const d of O.dust()) for (let i = 0; i < d.size * 3 + 1; i++) { const k = (t * 0.7 + i * 0.37) % 1, a = i * 2.4 + d.x; crowd.fx('puff', d.x + Math.cos(a) * (0.3 + d.size * 0.35) * (0.5 + k), 0.2 + k * 0.9, d.y + Math.sin(a) * (0.3 + d.size * 0.3) * (0.5 + k), 0.3 * Math.sin(k * PI) * (0.7 + d.size * 0.15), '#dfe8f7'); if (d.fast && i < 5) crowd.fx('puff', d.x + 0.6 + i * 0.35 + k, 0.2, d.y, 0.18 * (1 - k), '#dfe8f7'); } }

    if (V.flare) { // 조명 폭죽이 터질 자리: 길잡이가 쏘러 가는 동안부터 꺼질 때까지. 날아가는 불꽃이 눈을 그리로 데려간다
      const f = V.flare, left = (f.till - b.now) / SPS; if (left <= 0) V.flare = null; else { const a = Math.min(1, left * 2), k = f.from ? (wall - f.at) / 0.5 : 0; floor.lay(f.x, f.y, f.r, '#ffe07a', (k < 1 ? 0.34 : 0.12) * a, 0.012); floor.lay(f.x, f.y, 0.5 + 0.1 * Math.sin(wall * 9), '#ff9d2f', 0.75 * a, 0.016);
        if (f.from && k < 1) for (let i = 0; i < 6; i++) { const q = clamp(k - i * 0.05, 0, 1); crowd.fx(i ? 'puff' : 'ball', lerp(f.from.x, f.x, q), 1.4 + Math.sin(q * PI) * 3.2, lerp(f.from.y, f.y, q), 0.3 - i * 0.04, i ? '#ffd38a' : '#ffb52e'); } }
    }
    if (V.arrive && V.arrive.side) { // 캠프가 막혀 옆에서 나온 예비대: 나온 자리 바닥에 푸른 빛이 3초 번지고 눈가루가 인다
      const f = V.arrive, age = (wall - f.t) / 3, k = 1 - (1 - Math.min(1, age * 4)) ** 2; if (age < 1) { floor.lay(f.x, f.y, 1 + 4 * k, '#58c7ff', 0.3 * Math.min(1, (1 - age) * 2), 0.013); if (age < 0.25) for (let i = 0; i < 14; i++) { const t = i * PI / 7; crowd.fx('puff', f.x + Math.cos(t) * 5 * k, 0.3 + k * 0.9, f.y + Math.sin(t) * 5 * k, 0.4 * (1 - age * 4), '#ffffff'); } }
    }
    if (V.loss) { const age = wall - V.loss.t; if (age >= 2.4) V.loss = null; else floor.lay(V.loss.x, V.loss.y, 2.2 + 0.25 * Math.sin(age * 9), '#ff3d1f', 0.32 * Math.min(1, age * 8, (2.4 - age) * 2), 0.013); } // 많이 잃은 자리는 바닥에만
    if (V.king && wall - V.king.t < 2.4 && V.king.u.alive && shown(V.king.u)) { const u = V.king.u, q = V.units.get(u.id); for (const o of [0, 0.5]) { const p = ((wall - V.king.t) / 1.2 + o) % 1; floor.lay(q.rx, q.ry, u.r + 0.4 + p * 2.8, '#ff3d1f', 0.4 * (1 - p), 0.013); } } // 처음 본 상대 영웅: 발밑에서 붉은 빛이 번진다
    for (const q of b.slams()) { if (q.bore && q.team !== me && !G.noFog && !b.seesPoint(me, q.x, q.y)) continue; /* 두더지가 솟을 자리는 그 자리가 보일 때만 */ const own = q.team === me, k = 1 - Math.max(0, q.t - alpha) / q.dur, hex = '#58c7ff'; if (own) { floor.lay(q.x, q.y, q.rOut, hex, 0.26); floor.lay(q.x, q.y, q.rIn, hex, 0.3, 0.013); floor.lay(q.x, q.y, q.rOut * k, hex, 0.24, 0.015); } else { doom(q.x, q.y, q.rOut, k); crowd.target({ x: q.x, z: q.y, radius: q.rOut, k }); } } // 영웅이 내려찍을 자리는 모두에게 보인다
    // 하나만 노리는 스킬이 겨누는 중: 우리가 겨눈 것과 우리를 겨눈 것만. 원이 좁아져 닿으면 맞는다. 안 보이는 적이 겨누면 맞을 쪽에만 보인다
    for (const q of b.aims()) {
      const o = G.Ruse.any(q.target), own = q.team === me; if (!o || !o.alive || !(own ? G.Ruse.open(o) : o.team === me)) continue; const s = G.Ruse.spot(o.id), k = clamp((q.t - alpha) / q.dur, 0, 1), hex = own ? '#58c7ff' : '#ff3d1f'; floor.lay(s.rx, s.ry, o.r + 0.35 + 1.7 * k, hex, 0.34, 0.016); floor.lay(s.rx, s.ry, o.r + 0.35, hex, 0.4, 0.018);
      if (own || shown(b.units[q.id])) { const a = V.units.get(q.id), d = Math.hypot(s.rx - a.rx, s.ry - a.ry); if (d > 0.1) crowd.fx('rope', (a.rx + s.rx) / 2, 0.7, (a.ry + s.ry) / 2, [d, 0.07, 0.07], hex, [0, Math.atan2(-(s.ry - a.ry), s.rx - a.rx) * 180 / PI, 0]); }
    }
    projectiles(t, alpha); effects(t); exposed(t); hunting(); G.RuneFx.frame(floor, t); G.Song.frame(floor, t); G.Moves.frame(floor, t); G.Heroes.frame(t); G.HeroKit.frame(floor, t); G.Hits.frame(crowd, t); G.Ruse.frame(floor, t); G.Items.frame(floor, t, wall); G.Flags.frame(floor, crowd, t, wall); if (G.Tribe) G.Tribe.frame(floor, t); G.Human.frame(floor, t); G.More.frame(floor, t); G.Rocks.frame(b, crowd, alpha - 1); ground(t); G.Input.trace(); G.Input.preview(floor, crowd, extent);
    crest.count = 0; for (const q of landed) G.RuneFx.ring(crest, ...q);
    floor.seal(); strip.seal(); extent.seal(); chosen.seal(); gust.seal(); crest.seal(); crowd.end(); W.fog.frame(real); paint(bars, targets, holds, dreads);
  };

  function projectiles(t, alpha) {
    for (const s of b.shots) {
      if (s.team !== me && !seenAt(s.x, s.y) && !G.noFog) continue; if (s.kind === 'hook') { if (!shown(b.units[s.src])) crowd.fx('ball', s.x, 0.62, s.y, 0.12, '#ffc93c'); continue; } // 줄은 던진 유닛의 모형이 그린다
      const x = s.x + s.dx * s.speed / SPS * (alpha - 1), y = s.y + s.dy * s.speed / SPS * (alpha - 1), big = s.kind === 'packed';
      if (G.Human.shot(s, x, y, t)) continue;
      if (s.kind === 'kick') { crowd.fx('ball', x, 0.55, y, 0.42, '#ffffff'); for (let i = 1; i < 4; i++) crowd.fx('puff', x - s.dx * i * 0.5, 0.45, y - s.dy * i * 0.5, 0.3 - i * 0.06); continue; } // 눈토끼가 찬 눈덩이
      if (s.kind === 'pierce') { const yaw = Math.atan2(-s.dy, s.dx) * 180 / PI; crowd.fx('shard', x, 0.62, y, 0.95, '#86e2ff', [0, yaw, 0]); crowd.fx('rope', x - s.dx * 0.9, 0.62, y - s.dy * 0.9, [1.6, 0.1, 0.1], '#cdf3ff', [0, yaw, 0]); continue; }
      if (s.kind === 'bounce' || s.kind === 'hop') { const h = 0.35 + 0.75 * Math.abs(Math.sin(t * 13 + s.id)); crowd.fx('ball', x, h, y, 0.2); floor.lay(x, y, 0.22, '#2c4176', 0.5, 0.016); continue; } // 통통 튀며 간다
      const m = big ? null : stuff(s.src); if (m) crowd.fx('ball', x, 0.62, y, 0.17, m.shot); else crowd.fx('ball', x, 0.62, y, big ? 0.27 : 0.19, big || s.team === me ? '#ffffff' : '#ffeae4'); if (big) for (let i = 1; i < 5; i++) crowd.fx('puff', x - s.dx * i * 0.24, 0.62, y - s.dy * i * 0.24, 0.17 * (1 - i * 0.2));
      else for (let i = 1; i < 3; i++) crowd.fx('puff', x - s.dx * i * 0.27, 0.62, y - s.dy * i * 0.27, 0.2 - i * 0.05, s.team === me ? '#6b9ff0' : '#f0826c'); // 흰 꼬리는 눈밭에 묻혀서 편 색으로. 막대로 그리면 병사에게 꽂힌 것처럼 보인다
    }
    for (const s of b.shells) {
      const own = s.team === me, see = own || s.open || seenAt(s.x, s.y) || G.noFog, k = clamp((s.dur - s.t + alpha) / s.dur, 0, 1), big = s.kind === 'bigBall' || s.kind === 'bigSpore' || s.kind === 'bigLantern' || s.kind === 'kingMarble'; if (!see) continue;
      if (own) { floor.lay(s.x, s.y, s.rOut, '#58c7ff', 0.2); floor.lay(s.x, s.y, s.rOut * k, '#58c7ff', 0.3, 0.014); } else doom(s.x, s.y, s.rOut, k); if (!own && s.kind !== 'scatter') crowd.target({ x: s.x, z: s.y, radius: s.rOut, k }); if (ROCK[s.kind]) { if (own || G.noFog || k > 0.82 || seenAt(lerp(s.sx, s.x, k), lerp(s.sy, s.y, k))) crowd.rock({ fromX: s.sx, fromZ: s.sy, x: s.x, z: s.y, k, radius: ROCK[s.kind] }); continue; } // 상대 바위는 보이는 곳과 마지막 구간에서만. 쏜 자리를 드러내지 않는다
      if (s.kind === 'chestnut') { window.SnowHeroModels.chestnut(crowd, { x: s.x, z: s.y, r: s.rOut, t: Math.min(-0.001, (alpha - s.t) / SPS), seed: s.x * 3 + s.y }); continue; } // 밤은 하늘에서 떨어진다. 마지막 1/3초
      if (!own && !G.noFog && k < 0.7 && !seenAt(lerp(s.sx, s.x, k), lerp(s.sy, s.y, k))) continue; // 안개 속의 쏜 자리는 드러내지 않는다
      const by = b.units[s.src] && b.units[s.src].type;
      if (s.kind === 'foxFire' || s.kind === 'giantBall' || G.Human.shell(s, k, floor) || G.More.shell(s, k)) continue;   // 앞의 둘은 herokit 이 그린다
      if (by === 'bambooPlanter') { for (let i = 0; i < 3; i++) { const q = clamp(k * 1.1 - i * 0.05, 0, 1); crowd.fx('ball', lerp(s.sx, s.x, q), 0.04, lerp(s.sy, s.y, q), [0.24 - i * 0.05, 0.13 - i * 0.03, 0.24 - i * 0.05], '#8a6344'); } continue; } // 죽순은 날아가지 않는다. 땅속으로 흙이 들썩이며 간다
      if (by === 'beeKeeper') { const many = s.kind === 'beeSwarm' ? 12 : 4, yaw = Math.atan2(s.y - s.sy, s.x - s.sx), far = Math.hypot(s.x - s.sx, s.y - s.sy); for (let i = 0; i < many; i++) { const q = clamp(k * 1.12 - i * 0.12 / many, 0, 1), g = i * 2.4 + t * 9; G.Tribe.bee(lerp(s.sx, s.x, q) + Math.cos(g) * 0.25, 0.8 + Math.sin(q * PI) * (0.9 + far * 0.1) + 0.12 * Math.sin(g * 1.7), lerp(s.sy, s.y, q) + Math.sin(g) * 0.25, 1.25, yaw, t, i); } continue; }
      const d = Math.hypot(s.x - s.sx, s.y - s.sy), h = 1.1 * (1 - k) + Math.sin(k * PI) * (2 + d * 0.22), x = lerp(s.sx, s.x, k), y = lerp(s.sy, s.y, k); crowd.fx('ball', x, h, y, big ? 0.62 : s.kind === 'scatter' ? 0.25 : own ? 0.26 : 0.36, s.kind === 'chestnut' ? '#8a4b2a' : s.kind === 'kingMarble' ? '#5fc6b8' : (stuff(s.src) || { shell: '#ffffff' }).shell); if (s.kind === 'kingMarble') crowd.fx('ball', x + 0.2 * Math.cos(t * 9), h + 0.2, y + 0.2 * Math.sin(t * 9), 0.46, '#c9fff3'); floor.lay(x, y, big ? 0.55 : 0.28, '#2c4176', 0.5, 0.016);
      for (let i = 1; i < (own ? 4 : 8); i++) { const q = Math.max(0, k - i * (own ? 0.05 : 0.032)); if (!own && !G.noFog && !seenAt(lerp(s.sx, s.x, q), lerp(s.sy, s.y, q))) break; crowd.fx('puff', lerp(s.sx, s.x, q), 1.1 * (1 - q) + Math.sin(q * PI) * (2 + d * 0.22), lerp(s.sy, s.y, q), (big ? 0.34 : own ? 0.15 : 0.24) * (1 - i * (own ? 0.22 : 0.11)), own ? '#ffffff' : '#ff8a5c'); }
    }
    for (const q of b.balls) { // 째깍 눈덩이는 모두에게, 안개 속에서도 보인다. 터질 자리의 판은 battle-moves.js 가 깐다
      const left = Math.max(0, (q.t - alpha) / SPS), total = q.dur / SPS; if (q.kind !== 'boulder') crowd.bomb({ x: q.x, z: q.y, team: color(q), left, total });
      const beat = Math.floor(left * (left < 1.5 ? 3 : 1)); if (beat !== q.vBeat) { V.beats = V.beats || new WeakMap(); if (V.beats.get(q) !== beat) { V.beats.set(q, beat); G.sound('tick', loud(q.x, q.y)); } }
    }
    for (const { o, open } of V.pits.values()) if (!o.kind || o.kind === 'pit') { crowd.pit({ x: o.x, z: o.y, team: color(o), foe: o.team !== me, open, fill: o.fill, seen: true, time: t }); } // 둘레의 판(누가 깔았나)은 battle-song.js 가 깐다
    for (const o of b.rollers) if (o.team === me || seenAt(o.x, o.y) || G.noFog) { const back = o.speed / SPS * (1 - alpha); crowd.roller({ x: o.x - o.dx * back, z: o.y - o.dy * back, yaw: Math.atan2(-o.dy, o.dx), dist: o.gone - back, radius: o.r }); if (o.team !== me) strip.lay(o.x + o.dx * 0.9, o.y + o.dy * 0.9, o.r + 0.15, '#ff5a3c', 0.34); }
    for (const w of V.walls.values()) { if (w.doll) continue; /* 눈사람 친구는 battle-items.js 가 그린다 */ // 눈벽. 밑단의 띠와 작은 깃발이 쌓은 편의 색이다
      { const a = Math.atan2(-w.uy, w.ux) * 180 / PI, hex = tint(w), px = w.x + w.ux * (w.hl - 0.25), py = w.y + w.uy * (w.hl - 0.25); const old = b.now - w.seen > 3; /* 안개 속의 기억: 편 색과 깃발 없이 눈에 묻힌 모습 */ crowd.fx('block', w.x, 0.1, w.y, [w.hl * 2 + 0.3, 0.2, w.ht * 2 + 0.34], old ? '#a9b9d6' : hex, [0, a, 0]); if (!old) crowd.fx('block', px, 1.15, py, [0.07, 1.1, 0.07], '#8a6a52'); if (!old) crowd.fx('block', px + 0.32, 1.52, py, [0.6, 0.36, 0.05], hex, [0, Math.sin(t * 4 + w.x) * 10, 0]); }
      w.low = (w.low || 0) + ((behind(w) ? 1 : 0) - (w.low || 0)) * 0.12; const n = Math.max(3, Math.round(w.hl * 2 / 0.6)), yaw = Math.atan2(-w.uy, w.ux) * 180 / PI, up = clamp((t - w.t) / 0.2, 0.05, 1) * (1 - 0.55 * w.low) * (b.now - w.seen > 3 ? 0.55 : 1), rows = w.hp > 0.55 ? 2 : 1; // 벽 뒤에 병사가 있으면 벽을 낮춰 몸이 보이게 한다(그림만)
      if (w.skin === 'bamboo') { const old = b.now - w.seen > 3, m = Math.max(4, Math.round(w.hl * 2 / 0.3)), high = 1.3 * up * (0.55 + 0.45 * w.hp); for (let i = 0; i < m; i++) { const k = ((i + 0.5) / m - 0.5) * 2 * w.hl, h = high * (i % 2 ? 1 : 0.84), x = w.x + w.ux * k, y = w.y + w.uy * k; crowd.fx('block', x, h / 2, y, [0.2, h, 0.2], old ? '#a9bfae' : i % 2 ? '#7fbf5a' : '#94cf6c', [0, yaw, 0]); crowd.fx('block', x, h * 0.62, y, [0.23, 0.05, 0.23], old ? '#93a898' : '#4f8f3c', [0, yaw, 0]); } crowd.fx('block', w.x, high * 0.42, w.y, [w.hl * 2, 0.09, w.ht * 1.5], '#b98d58', [0, yaw, 0]); continue; } // 대나무 벽: 세운 대나무를 가로대 하나로 묶었다
      for (let j = 0; j < rows; j++) for (let i = 0; i < n - (j ? 1 : 0); i++) { const k = ((i + 0.5 + j * 0.5) / n - 0.5) * 2 * w.hl; crowd.fx('block', w.x + w.ux * k, (0.27 + j * 0.46) * up * (w.hp < 0.25 ? 0.7 : 1), w.y + w.uy * k, [w.hl * 2 / n * 0.98, 0.5 * up, w.ht * 1.9], b.now - w.seen > 3 ? ((i + j) % 2 ? '#c3d2ea' : '#cddaf0') : (i + j) % 2 ? '#e3eefc' : '#ffffff', [0, yaw, 0]); }
    }
    for (const [p, i] of V.prints) { const foe = p.team !== me; if (foe && !(b.printSeen(me, p) && (seenAt(p.x, p.y) || G.noFog))) continue; crowd.foot(p.x, p.y, i.yaw, i.side, 1 - (b.now + alpha - p.born) / (p.until - p.born), foe); }
    for (const f of b.flares) if (f.team === me && !b.patches.some((z) => z.flare === f)) crowd.zone({ x: f.x, z: f.y, radius: f.r * 1.1, hex: '#fff3c4', alpha: 0.5 * clamp((f.until - b.now) / 20, 0, 1) });
  }

  // 화면에서 보아 벽 바로 뒤에 선 병사가 있나
  function behind(w) {
    const p = W.toScreen(w.x - w.ux * w.hl, w.y - w.uy * w.hl), q = W.toScreen(w.x + w.ux * w.hl, w.y + w.uy * w.hl), wide = q.x - p.x; if (Math.abs(wide) < W.px * 0.5 || !W.onScreen(p, -200)) return false;
    return b.live.some((u) => { if (Math.abs(u.x - w.x) + Math.abs(u.y - w.y) > w.hl + 4 || !shown(u)) return false; const s = V.units.get(u.id), o = W.toScreen(s.rx, s.ry), k = (o.x - p.x) / wide, far = (p.y + (q.y - p.y) * k - o.y) / W.px; return k > -0.08 && k < 1.08 && far > 0.1 && far < 1.4; });
  }

  function effects(t) {
    const keep = [];
    for (const f of V.fx) {
      const k = (t - f.t) / f.life; if (k >= 1 || k < -0.5) continue; keep.push(f); if (k < 0) continue; const e = 1 - (1 - k) ** 3;
      if (f.k === 'puff') for (let i = 0; i < f.n; i++) { const a = i / f.n * PI * 2 + f.s, h = 0.55 + ((i * 7 + 3) % 5) / 7; crowd.fx('puff', f.x + Math.cos(a) * f.spread * e * h, Math.max(0.03, f.h + (h * k * 1.2 - k * k * 1.5) * f.spread), f.y + Math.sin(a) * f.spread * e * h, f.r * (1 - k) * h, f.hex); }
      else if (f.k === 'chip') { for (let i = 0; i < 9; i++) { const a = Math.atan2(-f.dy, -f.dx) + ((i * 5 % 9) / 8 - 0.5) * 2.6, h = 0.5 + ((i * 7 + f.s * 3) % 5) / 6; crowd.fx('block', f.x + Math.cos(a) * e * h * 1.15, Math.max(0.05, 0.75 + h * k * 2.2 - k * k * 3.4), f.y + Math.sin(a) * e * h * 1.15, 0.17 * h * (1 - k * 0.6), i % 3 ? '#ffffff' : '#5f86c4', [a * 50 + k * 400, i * 40, k * 300]); } }
      else if (f.k === 'blast') crowd.blast(f.x, f.y, k, f.r);
      else if (f.k === 'crash') crowd.crash({ x: f.x, z: f.y, k, radius: f.r });
      else if (f.k === 'heal') { const s = V.units.get(f.id), dry = b.units[f.id].parchT >= b.now; /* 마른 열기에 덜 낫는 중이면 작고 누런 표시 */ for (let i = 0; i < 3; i++) if (i === 1 || busy(s.rx, s.ry) < 0.5) crowd.fx('cross', s.rx + (i - 1) * 0.28, 0.9 + k * 0.8 + i % 2 * 0.2, s.ry + 0.1, (dry ? 0.075 : 0.12) * Math.sin(k * PI), dry ? '#c8a24a' : '#22d6a0', [0, W.yaw * 180 / PI - 90, 0]); }
      else if (f.k === 'ring') floor.lay(f.x, f.y, f.r * (0.4 + 0.6 * e), f.hex, 0.6 * (1 - k), 0.019);
      else if (f.k === 'streak') { const d = Math.hypot(f.x2 - f.x, f.y2 - f.y), q = Math.min(1, k * 3), yaw = Math.atan2(-(f.y2 - f.y), f.x2 - f.x) * 180 / PI, w = (f.big ? 0.16 : 0.08) * (1 - k); crowd.fx('rope', (f.x + f.x2) / 2, 0.62, (f.y + f.y2) / 2, [d, w, w], '#cdf3ff', [0, yaw, 0]); if (q < 1) crowd.fx('shard', lerp(f.x, f.x2, q), 0.62, lerp(f.y, f.y2, q), f.big ? 0.7 : 0.45, '#86e2ff', [0, yaw, 0]); }
    }
    V.fx = keep;
  }

  // 명령 표시: 바닥에서 조여드는 원판과 내려앉는 화살
  const MARK = { move: '#1fc46e', home: '#39d98a', patrol: '#1fc46e', amove: '#ff3d1f', attack: '#ff3d1f', skill: '#58c7ff' };
  V.mark = (type, x, y, id, wide = 0) => { V.marks.push({ type, x, y, id, wide, t: wall, life: type === 'skill' ? 1.3 : 0.5 }); if (V.marks.length > 12) V.marks.shift(); };
  function ground() {
    V.marks = V.marks.filter((m) => wall - m.t < m.life);
    for (const m of V.marks) {
      if (m.wide) floor.lay(m.x, m.y, m.wide, MARK.skill, 0.5 * (1 - ((wall - m.t) / m.life) ** 2), 0.012); // 스킬이 닿을 자리
      const k = (wall - m.t) / m.life, e = 1 - (1 - k) ** 3, hex = MARK[m.type] || MARK.move, u = m.id !== undefined ? V.units.get(m.id) : null, x = u ? u.rx : m.x, y = u ? u.ry : m.y, r = u ? 1.35 : 1.0;
      floor.lay(x, y, r * (1.25 - e * 0.95), hex, 0.75 * (1 - k * k)); floor.lay(x, y, 0.16, hex, 0.9 * (1 - k * k), 0.016);
    }
  }

  // ───────── 위에 덧그리는 것: 체력, 글자, 화면 밖 화살, 끌어서 고르는 네모 ─────────
  let ratio = 1;
  V.resize = () => { ratio = Math.min(W.tier ? 1 : 2, devicePixelRatio || 1); over.width = W.w * ratio; over.height = W.h * ratio; };
  function text(str, x, y, size, fill, alpha = 1) { o2.globalAlpha = alpha; o2.font = `800 ${size}px "Apple SD Gothic Neo","Malgun Gothic",sans-serif`; o2.textAlign = 'center'; o2.lineJoin = 'round'; o2.lineWidth = Math.max(3, size * 0.22); o2.strokeStyle = 'rgba(24,36,74,0.85)'; o2.strokeText(str, x, y); o2.fillStyle = fill; o2.fillText(str, x, y); o2.globalAlpha = 1; }
  // 어두운 바탕 위의 한 줄. 난전에서도 읽히고, 두 줄로 병사를 덮지 않는다
  function chip(l, x, y) {
    o2.font = '800 13px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; const w = l.map((q) => o2.measureText(q[0]).width), all = w.reduce((a, v) => a + v, 0) + (l.length - 1) * 12 + 20; let at = x - all / 2 + 10;
    o2.fillStyle = 'rgba(29,42,77,0.88)'; o2.beginPath(); o2.roundRect(x - all / 2, y - 14, all, 20, 10); o2.fill(); o2.textAlign = 'left'; l.forEach((q, i) => { o2.fillStyle = q[1]; o2.fillText(q[0], at, y); at += w[i] + 12; });
  }
  // 날아온 쪽을 알리는 작은 꺾쇠. 맞은 무리의 바깥 가장자리에 옅게, 한 번에 한 방향만
  function whence() {
    V.hits = V.hits.filter((h) => wall - h.t < 1.3); const h = V.hits[0]; if (!h) return; const age = wall - h.t; o2.globalAlpha = 0.6 * Math.max(0, Math.min(1, age * 10, (1.3 - age) * 2)); o2.fillStyle = '#ffd93d'; const z = Math.max(1, 40 / W.px);
    for (let i = 0; i < 2; i++) { const s = h.edge + 1.05 - i * 0.55 - (age * 0.8) % 0.55, w = 0.36, P = [[-0.32, 0], [0.12, w], [0.34, w], [-0.02, 0], [0.34, -w], [0.12, -w]].map(([f, g]) => W.toScreen(h.x + (h.ux * (s + f) - h.uy * g) * z + h.ux * h.edge * (1 - z), h.y + (h.uy * (s + f) + h.ux * g) * z + h.uy * h.edge * (1 - z), 0.5)); o2.beginPath(); P.forEach((p, j) => (j ? o2.lineTo(p.x, p.y) : o2.moveTo(p.x, p.y))); o2.closePath(); o2.fill(); } o2.globalAlpha = 1;
  }
  // 화면 가장자리의 화살표
  function edge(q, color, size, alpha) { const I = W.inset, cx = (I.l + W.w - I.r) / 2, cy = (I.t + W.h - I.b) / 2, p = W.toScreen(q.x, q.y), dx = p.x - cx, dy = p.y - cy, m = Math.min(((W.w - I.l - I.r) / 2 - 22 - size) / Math.max(1, Math.abs(dx)), ((W.h - I.t - I.b) / 2 - 22 - size) / Math.max(1, Math.abs(dy))), x = cx + dx * m, y = cy + dy * m; o2.save(); o2.translate(x, y); o2.rotate(Math.atan2(dy, dx)); o2.scale(1 + size / 15, 1 + size / 15); o2.fillStyle = color; o2.globalAlpha = alpha; o2.beginPath(); o2.moveTo(15, 0); o2.lineTo(-8, -12); o2.lineTo(-3, 0); o2.lineTo(-8, 12); o2.fill(); o2.restore(); return { x, y }; }
  // 처음 몇 번: 빈 눈밭을 왼쪽으로 누르면 오른쪽 단추가 눌리는 마우스를 보여 준다
  function mouse(m) {
    const k = (performance.now() - m.t) / 1700; if (k >= 1) { G.Input.mouseTip = null; return; } const a = Math.min(1, k * 8, (1 - k) * 4), down = Math.sin(k * 20) > 0; o2.save(); o2.globalAlpha = a; o2.translate(m.x, m.y - 36); o2.fillStyle = 'rgba(29,42,77,0.92)'; o2.beginPath(); o2.roundRect(-66, -32, 132, 58, 14); o2.fill(); o2.translate(-42, -3);
    o2.fillStyle = '#ffffff'; o2.beginPath(); o2.roundRect(-13, -20, 26, 38, 13); o2.fill(); o2.save(); o2.clip(); o2.fillStyle = down ? '#ff7a2f' : '#ffc58f'; o2.fillRect(1, -20, 13, 17); o2.restore(); o2.fillStyle = '#1d2a4d'; o2.fillRect(-13, -3, 26, 2); o2.fillRect(-1, -20, 2, 18); o2.restore();
    o2.globalAlpha = a; o2.textAlign = 'left'; o2.font = '800 13px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; o2.fillStyle = '#ffffff'; o2.fillText('오른쪽', m.x - 18, m.y - 40); o2.fillText('클릭으로 가요', m.x - 18, m.y - 23); o2.globalAlpha = 1;
  }
  // 기 꺾인 유닛의 머리 위: 갈라진 북과 줄어드는 고리, 남은 초
  function broken([u, x, y]) {
    // 영웅만: 아래로 처진 꺾쇠 세 칸. 찬 칸이 겹 수, 둘레가 남은 시간
    const m = G.Song.sunk.get(u.id), n = Math.round(G.Song.sag(u)), p = W.toScreen(x, y, (G.M.UNITS[u.type].top || 1.3) * HERO + 0.6), r = 20, py = p.y - r - (G.hover === u.id ? 24 : 8), left = clamp((m.till - now) / m.sec, 0, 1), hex = u.team === me ? '#ff5aa5' : '#b68cff';
    o2.beginPath(); o2.arc(p.x, py, r + 3, 0, 7); o2.fillStyle = 'rgba(29,20,64,0.94)'; o2.fill(); o2.beginPath(); o2.arc(p.x, py, r + 1, -PI / 2, -PI / 2 + PI * 2 * left); o2.lineWidth = 4; o2.strokeStyle = hex; o2.stroke();
    o2.lineCap = o2.lineJoin = 'round'; for (let i = 0; i < 3; i++) { const y0 = py - 10 + i * 8; o2.beginPath(); o2.moveTo(p.x - 9, y0); o2.lineTo(p.x, y0 + 5); o2.lineTo(p.x + 9, y0); o2.lineWidth = i < n ? 4.5 : 2; o2.strokeStyle = i < n ? '#ffffff' : 'rgba(255,255,255,0.28)'; o2.stroke(); }
  }
  // 친구의 부대 위에 이름표를 단다. 보이는 병사가 가장 많이 모인 무리의 위쪽에 하나씩
  const plates = new Map(), $top = () => document.getElementById('top').getBoundingClientRect().bottom + 16; // 위쪽의 시계와 막대에 가리지 않게
  function names() {
    const rows = [];
    for (const p of b.players) {
      const name = G.friends.nameOf(p.id); if (!name || p.id === V.player) continue; const l = b.live.filter((u) => u.owner === p.id && !u.guide && shown(u)).map((u) => V.units.get(u.id)).filter((s) => s.rx !== undefined && W.onScreen(W.toScreen(s.rx, s.ry, 0.5)));
      if (!l.length) { plates.delete(p.id); continue; } let best = l; if (l.length > 1) { best = []; for (const c of l) { const q = l.filter((s) => Math.hypot(s.rx - c.rx, s.ry - c.ry) < 6); if (q.length > best.length) best = q; } }
      const at = best.map((s) => W.toScreen(s.rx, s.ry, 1.9)), x = at.reduce((v, q) => v + q.x, 0) / at.length, y = Math.max(W.inset.t + 24, $top(), Math.min(...at.map((q) => q.y)) - 20), o = plates.get(p.id) || { x, y }; o.x += (x - o.x) * 0.12; o.y += (y - o.y) * 0.12; plates.set(p.id, o);
      rows.push({ p, name, o });
    }
    // 두 무리가 붙어 싸우면 이름표가 겹친다. 뒤의 것을 위로, 자리가 없으면 아래로 비킨다
    o2.font = '800 13px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; const put = [], top = $top();
    for (const { p, name, o } of rows.sort((q, r) => r.o.y - q.o.y)) {
      const wide = o2.measureText(name).width + 28, hit = (y) => put.find((q) => Math.abs(q.x - o.x) < (q.wide + wide) / 2 + 3 && Math.abs(q.y - y) < 25); let y = o.y, q; for (let i = 0; i < 4 && (q = hit(y)); i++) y = q.y - 26; if (y < top) { y = o.y; for (let i = 0; i < 4 && (q = hit(y)); i++) y = q.y + 26; } put.push({ x: o.x, y, wide });
      const pal = p.team === me; o2.globalAlpha = 0.92; o2.fillStyle = '#1d2a4d'; o2.beginPath(); o2.roundRect(o.x - wide / 2, y - 11, wide, 22, 11); o2.fill(); if (pal) { o2.lineWidth = 2; o2.strokeStyle = '#3fdc7f'; o2.stroke(); } // 같은 편은 녹색 테두리
      G.friends.shape(o2, color(p), o.x - wide / 2 + 12, y, 6); o2.fillStyle = '#ffffff'; o2.textAlign = 'left'; o2.fillText(name, o.x - wide / 2 + 21, y + 4.5); o2.globalAlpha = 1;
    }
  }
  let hovered; V.hoverAt = 0; // 가리킨 적에 마우스가 머문 때. 지나가는 마우스마다 말풍선이 떠 싸움을 가리지 않게 한다
  function paint(bars, targets, holds, dreads) {
    if (G.hover !== hovered) { hovered = G.hover; V.hoverAt = wall; }
    o2.setTransform(ratio, 0, 0, ratio, 0, 0); o2.clearRect(0, 0, W.w, W.h); G.Moves.paint(o2); G.Ruse.paint(o2); whence();
    for (const h of holds) { if (!h) continue; const p = W.toScreen(h[0] / h[2], h[1] / h[2], 2), k = 15; o2.beginPath(); o2.moveTo(p.x, p.y - k); o2.lineTo(p.x + k * 0.8, p.y - k * 0.7); o2.quadraticCurveTo(p.x + k * 0.8, p.y + k * 0.5, p.x, p.y + k); o2.quadraticCurveTo(p.x - k * 0.8, p.y + k * 0.5, p.x - k * 0.8, p.y - k * 0.7); o2.closePath(); o2.fillStyle = '#ffffff'; o2.fill(); o2.save(); o2.translate(p.x, p.y); o2.scale(0.68, 0.68); o2.translate(-p.x, -p.y); o2.fillStyle = '#1f55d8'; o2.fill(); o2.restore(); } // 지키는 중인 부대마다 방패 하나
    for (const [u, s, x, y, on, huff, low] of bars) {
      const top = (G.M.UNITS[u.guide ? 'scout' : u.type].top || 1.3) * (u.hero ? HERO : 1) * LOOK.size + 0.16, p = W.toScreen(x, y, top); if (p.x < -30 || p.y < -10 || p.x > W.w + 30 || p.y > W.h + 10) continue;
      const slim = u.hero ? 0 : busy(x, y), w = clamp(u.r * (1.6 - 0.4 * slim) * W.px, 14, 64), h = Math.max(2.5, clamp(W.px * 0.085, 3, 4) * (1 - 0.25 * slim)), k = clamp(u.hp / u.maxHp, 0, 1), q = clamp(s.bar / u.maxHp, 0, 1), foe = u.team !== me, px = p.x - w / 2, py = p.y - h;
      const king = u.hero && u.owner === V.player; // 내 영웅은 멀쩡해도 막대와 꼬리표를 늘 띄운다. 발밑 고리만으로는 뭉쳤을 때 가려진다
      if (u.hp < low || G.hover === u.id || king) { o2.fillStyle = 'rgba(16,24,52,0.92)'; o2.fillRect(px - 1, py - 1, w + 2, h + 2); if (q > k) { o2.fillStyle = '#ffffff'; o2.fillRect(px, py, w * q, h); }
      o2.fillStyle = foe ? '#ff5a3c' : '#3fdc7f'; /* 색은 편만 알린다. 남은 양은 길이로 본다 */ o2.fillRect(px, py, w * k, h); o2.globalAlpha = 1; }
      if (u.owner === V.player && u.stealth && u.stealth.on) { const left = 1 - u.stealth.t / u.def.stealth.maxSteps; o2.fillStyle = '#9fe4ff'; o2.fillRect(px, py - h - 1, w * left, h * 0.7); }
      if (king) { const y1 = py - 5; o2.beginPath(); o2.moveTo(p.x - 13, y1 - 17); o2.lineTo(p.x - 5.5, y1 - 11); o2.lineTo(p.x, y1 - 20); o2.lineTo(p.x + 5.5, y1 - 11); o2.lineTo(p.x + 13, y1 - 17); o2.lineTo(p.x + 9.5, y1 - 2); o2.lineTo(p.x - 9.5, y1 - 2); o2.closePath(); o2.lineJoin = 'round'; o2.lineWidth = 5; o2.strokeStyle = '#ffffff'; o2.stroke(); o2.fillStyle = '#1f6bff'; o2.fill(); } // 파란 왕관: 노리는 적의 붉은 화살과 꼴이 다르다
      if (huff) text('헉헉', p.x, py - 4, 11, '#dbe6f8', 0.9);
      if (G.hover === u.id && foe) text(`${G.friends.nameOf(u.owner) ? `${G.friends.nameOf(u.owner)} · ` : ''}${u.guide ? '길잡이 펭귄' : u.def.name}`, p.x, py - 6, 13, '#ffffff');
      if (!hunter && G.hover === u.id && foe && !u.guide && wall - V.hoverAt > 0.8 && wall - V.hoverAt < 3.4) { const mine = [...new Set(b.bodies.filter((o) => o.owner === V.player && !o.guide && o.def.attack.damage).map((o) => o.type))], l = [], put = (list, say, hex) => { const id = list.find((q) => mine.includes(q)); if (id) l.push([`내 ${G.D.byId[id].name} ${say}`, hex]); }; put(G.weak(u.type), '강해요', '#7dffb0'); put(G.strong(u.type), '약해요', '#ffc79c'); if (l.length) chip(l, p.x, Math.max(148, py - 30)); } // 싸우는 중의 상성
    }
    const near = new Set(); if (hunter) { const m = G.Input.cursor, d = (u) => { const q = V.units.get(u.id), p = q ? W.toScreen(q.rx, q.ry) : { x: 1e6, y: 0 }; return Math.hypot(p.x - m.x, p.y - m.y); }; b.live.filter((u) => u.team !== me && !u.guide && b.visible(me, u) && suits(u) > 0).map((u) => [d(u), u.id]).sort((x, y) => x[0] - y[0]).slice(0, 5).forEach((q) => near.add(q[1])); }
    if (hunter) for (const u of b.live) { // 잘 통하는 적은 마우스에서 가까운 다섯만(모두 띄우면 큰 싸움이 화살표로 덮인다), 안 통하는 적은 마우스를 댔을 때만
      const k = u.team === me || u.guide || !b.visible(me, u) ? 0 : suits(u), on = G.hover === u.id; if (!k || (!on && !near.has(u.id))) continue; const q = V.units.get(u.id); if (!q) continue;
      const p = W.toScreen(q.rx, q.ry, G.M.UNITS[u.type].top + 0.25); edgeMark(p.x, p.y - (on ? 32 : 12), k); if (on) chip([[`내 ${hunter.name}${(hunter.name.charCodeAt(hunter.name.length - 1) - 0xAC00) % 28 ? '이' : '가'} ${k > 0 ? '강해요' : '약해요'}`, k > 0 ? '#7dffb0' : '#ffc79c']], p.x, Math.max(148, p.y - 58)); }
    for (const q of dreads) broken(q);
    if (!G.noFog) for (const g of b.ghosts[me].values()) { const p = W.toScreen(g.x, g.y, 1.5); text('?', p.x, p.y, 17, '#ffd7cf', 0.9); }
    for (const [id] of targets) { const u = G.Ruse.find(id), s = V.units.get(id); if (!u || !u.alive || !s.seen) continue; const p = W.toScreen(s.rx, s.ry, (G.M.UNITS[u.guide ? 'scout' : u.type].top || 1.3) + 0.45), y = p.y - (G.hover === id ? 26 : 8) - Math.abs(Math.sin(wall * 5)) * 6; o2.fillStyle = '#ff3d1f'; o2.strokeStyle = '#ffffff'; o2.lineWidth = 3; o2.lineJoin = 'round'; o2.beginPath(); o2.moveTo(p.x - 9, y - 11); o2.lineTo(p.x + 9, y - 11); o2.lineTo(p.x, y); o2.closePath(); o2.stroke(); o2.fill(); } // 노리는 적 위의 화살
    G.Items.paint(o2, text);
    if (G.friends.net() && !b.over) names();
    V.texts = V.texts.filter((m) => wall - m.t < m.life); for (const m of V.texts) { const k = (wall - m.t) / m.life, p = W.toScreen(m.x, m.y, 1.5 + k * 0.7); if (p.y > -40 && p.y < 128 && Math.abs(p.x - W.w / 2) < 270) p.y = 128; /* 위의 시계와 예비대 줄에 가리지 않게 */ text(m.text, p.x, p.y, m.size * (k < 0.15 ? 0.7 + k * 2 : 1), m.color, 1 - k * k); }
    G.Flags.over(o2, text, edge);
    for (const q of b.balls) { const p = W.toScreen(q.x, q.y, 1.25), left = Math.ceil(q.t / SPS); if (W.onScreen(p)) text(String(left), p.x, p.y, left < 2 ? 24 : 19, q.team === me ? '#ffe08a' : '#ffb3a3'); }
    G.Input.overlay(o2, text); G.Sneak.draw(o2); if (G.Input.mouseTip) mouse(G.Input.mouseTip);
    if (V.flare && !W.onScreen(W.toScreen(V.flare.x, V.flare.y), 20)) { const p = edge(V.flare, '#ffc93c', 7, 0.95); text('조명 폭죽', clamp(p.x, 50, W.w - 50), p.y + (p.y > W.h / 2 ? -26 : 34), 13, '#ffffff'); }
    // 부대가 다음 원 밖에 있으면 안전한 쪽을 가리킨다
    const st = b.storm(), at = G.Input.core(), safe = st.next ? st.next.r : st.permille ? st.r : -1, away = at && safe >= 0 && G.playing && !b.over && b.live.some((u) => u.owner === V.player && !u.guide) ? /* 다 쓰러진 뒤에는 갈 부대가 없다 */ Math.hypot(at.x - st.x, at.y - st.y) - safe : -1;
    V.homeAt = V.stormAt = null; if (away > 0) { const p = W.toScreen(at.x, at.y, 0.3), q = W.toScreen(at.x + (st.x - at.x) * 0.1, at.y + (st.y - at.y) * 0.1, 0.3), a = Math.atan2(q.y - p.y, q.x - p.x), l = W.inset.l + 60, r = W.w - W.inset.r - 60, t = W.inset.t + 60, d = W.h - W.inset.b - 60, cx = (l + r) / 2, cy = (t + d) / 2, far = Math.min((r - l) / 2 / Math.max(0.01, Math.abs(Math.cos(a))), (d - t) / 2 / Math.max(0.01, Math.abs(Math.sin(a)))) + Math.sin(wall * 6) * 6, x = cx + Math.cos(a) * far, y = cy + Math.sin(a) * far; // 화면 가장자리에 둔다. 부대 앞에 두면 상대 무리에 겹쳐 적 표시로 보인다
      V.stormAt = { x, y }; o2.save(); o2.translate(x, y); o2.rotate(a); o2.fillStyle = '#ffffff'; o2.strokeStyle = '#1d2a4d'; o2.lineWidth = 5; o2.lineJoin = 'round'; o2.beginPath(); o2.moveTo(24, 0); o2.lineTo(2, -19); o2.lineTo(2, -8); o2.lineTo(-20, -8); o2.lineTo(-20, 8); o2.lineTo(2, 8); o2.lineTo(2, 19); o2.closePath(); o2.stroke(); o2.fill(); o2.restore(); text('원 안으로', x, y + 36, 14, '#ffffff'); }
    // 내 병사가 한 명도 화면에 없으면 어느 쪽에 있는지 가장자리에 작게 알린다. 화면을 저절로 옮기지는 않는다
    if (at && G.playing && !G.watching && !b.over && !b.bodies.some((u) => { if (u.owner !== V.player || u.guide) return false; const p = W.toScreen(u.x, u.y, 0.5); return p.x > 0 && p.x < W.w && p.y > 0 && p.y < W.h; })) {
      const c = { x: W.w / 2, y: (W.inset.t + W.h - W.inset.b) / 2 }, p = W.toScreen(at.x, at.y), g = Math.atan2(p.y - c.y, p.x - c.x), far = Math.min((W.w / 2 - 34) / Math.max(0.01, Math.abs(Math.cos(g))), ((W.h - W.inset.b - W.inset.t) / 2 - 44) / Math.max(0.01, Math.abs(Math.sin(g))));
      let x = c.x + Math.cos(g) * far, y = c.y + Math.sin(g) * far; if (V.stormAt && Math.hypot(V.stormAt.x - x, V.stormAt.y - y) < 100) { if (Math.abs(Math.cos(g)) * (W.h - W.inset.b) > Math.abs(Math.sin(g)) * W.w) y = V.stormAt.y + (y < V.stormAt.y && V.stormAt.y - 78 > W.inset.t + 20 ? -78 : 84); else x = V.stormAt.x + (x < V.stormAt.x ? -96 : 96); } // 눈폭풍 화살표와 비켜 놓는다
      V.homeAt = { x, y }; o2.save(); o2.translate(x, y); o2.rotate(g); o2.beginPath(); o2.moveTo(24, 0); o2.lineTo(-15, -15); o2.lineTo(-7, 0); o2.lineTo(-15, 15); o2.closePath(); o2.lineJoin = 'round'; o2.strokeStyle = '#ffffff'; o2.lineWidth = 6; o2.stroke(); o2.fillStyle = '#1f55d8'; o2.fill(); o2.restore(); // 뒤가 파인 긴 촉이라 끝이 하나로 읽힌다
      text('내 부대', clamp(x, 34, W.w - 34), y + (Math.sin(g) > 0.35 ? -24 : 32), 12, '#ffffff'); // 글은 촉의 뒤쪽에
    }
    V.pings = V.pings.filter((p) => wall - p.t < 2.6); // 화면 밖에서 맞는 것은 작은 지도와 소리로만 알린다
  }

  // ───────── 미니맵. 세로 화면에서는 본 화면처럼 돌려 그린다 ─────────
  const mini = document.getElementById('mini'), m2 = mini.getContext('2d'); let fogCv = null, fogC = null, fogI = null;
  const MM = { k: 1 };
  V.miniSize = () => { const F = W.field, r = Math.min(2, devicePixelRatio || 1); mini.style.aspectRatio = W.tall ? `${F.h}/${F.w}` : `${F.w}/${F.h}`; const box = mini.getBoundingClientRect(); mini.width = Math.round(box.width * r); mini.height = Math.round(box.height * r); MM.k = W.tall ? mini.width / F.h : mini.width / F.w; MM.r = r; };
  // 전장 좌표 ↔ 미니맵 좌표(0~1)
  V.miniTo = (nx, ny) => { const F = W.field; return W.tall ? { x: (1 - ny) * F.w, y: nx * F.h } : { x: nx * F.w, y: ny * F.h }; };
  V.minimap = () => {
    const F = W.field, k = MM.k, c = m2, crowded = b.players.length > 2; if (!mini.width) return; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, mini.width, mini.height);
    if (W.tall) c.setTransform(0, -k, k, 0, 0, mini.height); else c.setTransform(k, 0, 0, k, 0, 0);
    c.fillStyle = '#b4cbea'; c.fillRect(0, 0, F.w, F.h);
    if (F.land.length || F.bushes.length || F.slabs.length || F.paces.length) { c.save(); c.beginPath(); c.rect(0, 0, F.w, F.h); c.clip(); c.fillStyle = 'rgba(255,255,255,0.34)'; for (const o of F.slabs) c.fillRect(o.x0, o.y0, o.x1 - o.x0, o.y1 - o.y0); for (const o of F.paces) { c.fillStyle = o.k > 1000 ? 'rgba(150,218,248,0.7)' : 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(o.x, o.y, o.r, 0, 7); c.fill(); } for (const o of F.land) { c.fillStyle = o.h > 0 ? 'rgba(255,255,255,0.3)' : 'rgba(70,104,168,0.28)'; for (const r of [o.r + o.skirt, o.r]) { c.beginPath(); c.arc(o.x, o.y, r, 0, 7); c.fill(); } } c.fillStyle = 'rgba(96,170,134,0.6)'; for (const o of F.bushes) { c.beginPath(); c.arc(o.x, o.y, o.r, 0, 7); c.fill(); } c.restore(); } // 지형: 언덕은 밝게, 분지는 어둡게(비탈과 윗면 두 겹), 덤불은 초록. 병사 점보다 옅게 깐다
    for (const [i, [x, y]] of F.camps.entries()) { if (crowded && !b.players[i]) continue; c.globalAlpha = 0.45; c.fillStyle = b.players[i] ? tint(b.players[i]) : '#e8432e'; if (crowded) G.friends.shape(c, color(b.players[i]), x, y, 6.5); else { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); } c.globalAlpha = 1; } for (const o of b.rocks) { c.fillStyle = o.low ? (F.rocks[o.id].kind === 'water' ? '#3f6faa' : '#8ea3c8') : '#4f648f'; c.fillRect(o.x - o.hl - 0.4, o.y - o.ht - 0.4, o.hl * 2 + 0.8, o.ht * 2 + 0.8); }
    if (W.fog.on) { const { n, m, data } = W.fog; if (!fogCv || fogCv.width !== n) { fogCv = document.createElement('canvas'); fogCv.width = n; fogCv.height = m; fogC = fogCv.getContext('2d'); fogI = fogC.createImageData(n, m); } const d = fogI.data, col = new T.Color(G.FOG_COLORS[G.conf.fogColor][0]); for (let i = 0; i < data.length; i++) { d[i * 4] = col.r * 255; d[i * 4 + 1] = col.g * 255; d[i * 4 + 2] = col.b * 255; d[i * 4 + 3] = (255 - data[i]) * 0.55; } fogC.putImageData(fogI, 0, 0); c.drawImage(fogCv, 0, 0, F.w, F.h); }
    const s = b.storm(); if (s.next || s.permille) { c.save(); c.beginPath(); c.rect(0, 0, F.w, F.h); c.clip(); c.beginPath(); c.rect(-5, -5, F.w + 10, F.h + 10); c.moveTo(s.x + Math.max(0.01, s.r), s.y); c.arc(s.x, s.y, Math.max(0.01, s.r), 0, Math.PI * 2, true); c.fillStyle = 'rgba(240,240,255,0.8)'; if (s.permille || s.next) c.fill('evenodd'); if (s.next) { c.beginPath(); c.arc(s.x, s.y, Math.max(0.01, s.r), 0, Math.PI * 2); c.moveTo(s.x + Math.max(0.01, s.next.r), s.y); c.arc(s.x, s.y, Math.max(0.01, s.next.r), 0, Math.PI * 2, true); c.fillStyle = 'rgba(255,140,70,0.45)'; c.fill('evenodd'); } c.restore(); }
    const small = MM.r / k, dot = (x, y, r, col) => { r = Math.max(r, (r < 1 ? 1.3 : 1.9) * small); // 넓은 전장의 작은 지도에서도 점이 사라지지 않게 화면 크기로 받친다
      c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    if (!G.noFog) { for (const d of V.view.dust()) dot(d.x, d.y, 0.8 + d.size * 0.5, 'rgba(255,255,255,0.75)'); for (const g of b.ghosts[me].values()) dot(g.x, g.y, 0.9, 'rgba(255,120,100,0.5)'); }
    G.Ruse.mini(c); G.Paths.mini(c, small);
    for (const u of b.live) if (u.team === me && G.sel.has(u.id)) dot(u.x, u.y, 1.5 * Math.max(1.05, 1.9 * small), '#ffffff'); // 고른 부대는 흰 받침
    if (crowded) { for (const mine of [false, true]) for (const u of b.live.concat(G.Ruse.list())) if ((u.owner === V.player) === mine && (u.team === me || u.decoy || shown(u))) G.friends.shape(c, color(u), u.x, u.y, Math.max(u.guide ? 0.9 : 1.3, (u.guide ? 1.7 : 2.7) * small)); } // 셋 넷이면 색에 모양을 더한다. 내 것이 맨 위
    else for (const u of b.live.concat(G.Ruse.list())) if (u.team === me) dot(u.x, u.y, u.guide ? 0.8 : 1.05, u.guide ? '#9ed0ff' : '#1f63ee'); else if (u.decoy || shown(u)) dot(u.x, u.y, u.guide ? 0.8 : 1.15, tint(u));
    for (const q of b.balls) { dot(q.x, q.y, 3, 'rgba(255,201,60,0.55)'); dot(q.x, q.y, 1.2, '#ff8a1f'); } for (const p of V.pings) { const a = (wall - p.t) / 2.6; if (p.boom) { const z = Math.max(0, 1 - a * 1.5); c.save(); c.translate(p.x, p.y); c.fillStyle = `rgba(255,255,255,${z})`; c.strokeStyle = `rgba(255,138,31,${1 - a})`; c.lineWidth = 2.4 * small; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 5 * small * z, 0, 7); c.fill(); c.beginPath(); for (let i = 0; i < 8; i++) { const g = i * Math.PI / 4, r = (6 + a * 8) * small; c.moveTo(Math.cos(g) * r, Math.sin(g) * r); c.lineTo(Math.cos(g) * (r + 6 * small * (1 - a)), Math.sin(g) * (r + 6 * small * (1 - a))); } c.stroke(); c.restore(); continue; } /* 내 시한폭탄이 터진 자리: 여덟 갈래 반짝임 */ dot(p.x, p.y, (3 + (a * 3 % 1) * 9) * small, `rgba(255,60,30,${0.7 * (1 - a)})`); }
    for (const h of b.shells) if (h.team !== me && (h.open || seenAt(h.x, h.y))) dot(h.x, h.y, h.rOut, 'rgba(255,90,60,0.5)');
    { const c0 = G.Input.core(); if (c0) { const p = (wall * 0.7) % 1; dot(c0.x, c0.y, (5 + p * 9) * small, `rgba(160,255,205,${0.55 * (1 - p)})`); } } // 내 부대가 있는 곳은 늘 번진다
    if (V.king) { const { u, t } = V.king, age = wall - t; if (age > 5 || !u.alive) V.king = null; else if (shown(u)) { const p = age * 1.4 % 1; c.beginPath(); c.arc(u.x, u.y, (5 + p * 12) * small, 0, 7); c.lineWidth = 3 * small; c.strokeStyle = `rgba(214,30,10,${1 - p})`; c.stroke(); dot(u.x, u.y, 5 * small, '#ffffff'); dot(u.x, u.y, 3.6 * small, tint(u)); } } // 처음 본 상대 영웅
    G.Items.mini(c, small); G.Flags.mini(c, small);
    if (V.waiting.size && (wall * 1.6) % 1 < 0.6) { const l = [...V.waiting].map((id) => b.units[id]), x = l.reduce((v, u) => v + u.x, 0) / l.length, y = l.reduce((v, u) => v + u.y, 0) / l.length; dot(x, y, 7 * small, '#ffffff'); dot(x, y, 5 * small, '#ffb300'); } // 캠프에서 명령을 기다리는 병사
    if (V.arrive) { const age = (wall - V.arrive.t) / 3; if (age < 1) dot(V.arrive.x, V.arrive.y, (3 + (age * 3 % 1) * 13) * small, `rgba(${V.arrive.side ? '88,199,255' : '255,214,90'},${(0.95 * (1 - age * 3 % 1)).toFixed(3)})`); else V.arrive = null; } // 예비대나 영웅이 온 자리
    mini.parentNode.classList.toggle('alarm', !G.watching && V.pings.some((p) => !p.die && !p.boom && wall - p.t < 1.6));
    // 지금 보고 있는 곳
    const q = [[W.inset.l, W.inset.t], [W.w - W.inset.r, W.inset.t], [W.w - W.inset.r, W.h - W.inset.b], [W.inset.l, W.h - W.inset.b]].map(([x, y]) => W.toField(x, y)).map((p) => ({ x: p.x, y: p.y })); c.beginPath(); q.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); c.fillStyle = 'rgba(255,255,255,0.22)'; c.fill(); c.lineWidth = 1.6 * MM.r / k; c.strokeStyle = 'rgba(255,255,255,0.95)'; c.stroke();
  };

  // 병종 얼굴 그림. 시작할 때 한 번만 찍어 둔다
  const album = {}; V.faces = album[G.COLOR.me] = {}; V.foes = album[G.COLOR.foe] = {};
  // 셋 넷이 겨룬 결과 화면에서만 쓰는 색은 그때 찍는다
  // look: 영웅의 차림새(looks.js). 기본이 아니면 따로 한 장 찍는다
  V.face = (id, k, look, size) => { const own = look && look.fur && G.D.byId[id].hero ? look : null, key = (own ? `${id}:${own.id}` : id) + (size ? `@${size}` : ''); if (!album[k]) album[k] = {}; if (!album[k][key]) V.shoot([id], [k], own, size); return album[k][key]; };
  V.shoot = (ids, hues = [G.COLOR.me, G.COLOR.foe], look = null, size = 0) => {
    const N = size || 168, gl = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); gl.outputColorSpace = T.LinearSRGBColorSpace; gl.setSize(N, N); gl.setClearColor(0, 0); const sc = new T.Scene(), c = G.M.createCrowd(sc, { max: 2 }), cam = new T.PerspectiveCamera(26, 1, 0.1, 50); c.force = 0;
    for (const team of hues) for (const id of ids) { const u = G.M.UNITS[id], top = u.top, need = Math.max(top + 0.35, u.long > 1 ? 1.9 : 1.6), d = need / (2 * Math.tan(13 * PI / 180)); cam.position.set(Math.sin(0.5) * Math.cos(0.32) * d, top * 0.5 + Math.sin(0.32) * d, Math.cos(0.5) * Math.cos(0.32) * d); cam.lookAt(0, top * 0.5, 0); cam.updateMatrixWorld(); c.begin(cam, N); c.add({ type: id, team, look: look || undefined, x: 0, z: 0, yaw: -0.55, time: 0.3, seed: 0.5, clip: 'idle', marks: false }); c.end(); gl.render(sc, cam); album[team][(look ? `${id}:${look.id}` : id) + (size ? `@${size}` : '')] = gl.domElement.toDataURL(); }
    c.dispose(); gl.dispose(); gl.forceContextLoss();
  };
  // 여럿이 함께 선 움직이는 한 장면(대기실의 큰 그림). tick(t, crowd) 가 t 초의 병사 목록을 주고 날아가는 것도 직접 그린다. 화면에서 빠지면 스스로 치우고, 안 보이는 동안은 쉰다
  // eye: 카메라 { from, at, fov }. 안 주면 대기실 그림의 것
  V.stage = (w, h, max, tick, eye = { from: [1, 3.6, 10.6], at: [0.25, 0.72, 0], fov: 24 }) => {
    const gl = new T.WebGLRenderer({ antialias: true, alpha: true }); gl.outputColorSpace = T.LinearSRGBColorSpace; gl.setSize(w, h, false); gl.setClearColor(0, 0); const sc = new T.Scene(), c = G.M.createCrowd(sc, { max: max + 2 }), cam = new T.PerspectiveCamera(eye.fov, w / h, 0.1, 80), box = gl.domElement; c.force = 0;
    cam.position.set(...eye.from); cam.lookAt(...eye.at); cam.updateMatrixWorld(); let t = 0, last = 0, been = false;
    const draw = () => { c.begin(cam, h); for (const [i, o] of tick(t, c).entries()) c.add(Object.assign({ time: 0.3 + i + t, seed: i / max, marks: false }, o)); c.end(); gl.render(sc, cam); };
    const loop = (now) => {
      if (box.isConnected) been = true; else if (been) { c.dispose(); gl.dispose(); gl.forceContextLoss(); return; }
      requestAnimationFrame(loop); if (now - last < 30 || !box.offsetParent) return; t += Math.min(0.1, (now - last) / 1000); last = now; draw();
    };
    draw(); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { requestAnimationFrame(loop); return box; }
    // 움직임을 줄인 컴퓨터: 한 장만 남기고 바로 치운다. 안 치우면 대기실을 열 때마다 쌓여 싸움터 그림이 사라진다
    const still = document.createElement('canvas'); still.width = w; still.height = h; still.getContext('2d').drawImage(box, 0, 0, w, h); c.dispose(); gl.dispose(); gl.forceContextLoss(); return still;
  };
  V.wall = () => wall;
  G.V = V;
})(window.SnowGame);
