// 속임수 스킬의 모습과 소리: 눈가루 연막, 미끼 눈사람, 엇박 북에 걸린 몸. 상태는 읽기만 한다.
//   연막: 양쪽에 똑같이 듣는 것이라 편 색이 없는 흰 구름이다. 안의 병사는 비쳐 보인다
//   미끼: 우리 것은 눈사람, 상대 것은 흉내 낸 병종의 진짜 병사로 보인다. 맞거나 닿으면 눈사람으로 드러난다
//         상대 것을 화면이 진짜와 똑같이 다루도록, 유닛처럼 생긴 가짜(list)를 만들어 고르기·겨누기·작은 지도가 함께 쓴다
(function (G) {
  'use strict';
  const V = G.V, W = G.W, crowd = W.crowd, PI = Math.PI, DEG = 180 / PI, SPS = 30, clamp = G.clamp, WHITE = '#ffffff', PALE = '#dfeaf8';
  let b = null, me = 0, now = 0, bits = [], clouds = new Map(), dolls = new Map(), fakes = new Map(), owners = new Map(), said = -9;
  const R = G.Ruse = { start(battle, team) { b = battle; me = team; now = 0; said = -9; bits = []; clouds.clear(); dolls.clear(); fakes.clear(); owners.clear(); } };
  const seen = (x, y) => G.noFog || b.seesPoint(me, x, y), loud = (x, y) => clamp(1.25 - Math.hypot(x - W.x, y - W.y) / Math.max(22, W.w / W.px * 0.7), 0, 1);
  const hash = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); }, hexOf = (o) => G.M.TEAMS[G.hue(b, V.player, o.owner)].color;
  const add = (k, life, o) => { if (bits.length < 30) bits.push(Object.assign({ k, life, t: now }, o)); };

  // 상대의 미끼를 유닛처럼 읽는다. 지금 보이는 것만
  function fake(w) {
    let u = fakes.get(w.id); if (u) { u.muteT = w.muteT; u.muteBar = w.muteBar; u.slowT = w.slowT; return u; } const c = b.players[w.owner].camp, a = w.as, f = Math.sign(W.field.w / 2 - c.x) || 1;
    u = { id: w.id, decoy: true, type: w.look, def: G.D.byId[w.look], owner: w.owner, team: w.team, x: w.x, y: w.y, vx: 0, vy: 0, fx: f, fy: 0, r: a.r, hp: a.hp, maxHp: a.maxHp, w: a.w, price: a.price, alive: true, hero: false, guide: false, stun: 0, act: '', skills: [], order: { type: 'idle' }, queue: [], target: -1, muteT: w.muteT, muteBar: w.muteBar, slowT: w.slowT };
    fakes.set(w.id, u); V.units.set(w.id, { ox: 0, oy: 0, x: w.x, y: w.y, px: w.x, py: w.y, rx: w.x, ry: w.y, yaw: Math.atan2(0, f), seed: (w.id * 0.377) % 1, bar: a.hp, hide: 0, seen: true }); return u;
  }
  R.list = () => (b && b.decoys && b.decoys.length ? b.decoys.filter((w) => w.team !== me && seen(w.x, w.y)).map(fake) : []); // 엇박 북에 걸린 시간은 fake 가 그때그때 옮겨 온다
  R.unit = (id) => { const w = b && b.decoys && b.decoys.find((o) => o.id === id && o.team !== me); return w && seen(w.x, w.y) ? fake(w) : undefined; };
  R.find = (id) => b.units[id] || R.unit(id);
  // 엔진이 알려 준 번호(shot 의 to, 겨누는 표시, '?' 자리)로 찾기. 미끼면 그 미끼, 이 스텝에 막 사라졌어도 마지막 모습
  R.any = (id) => b.units[id] || dolls.get(id) || (b.decoys || []).find((o) => o.id === id);
  R.open = (o) => !!o && (o.look || o.decoy ? seen(o.x, o.y) : G.noFog || b.visible(me, o));
  R.spot = (id) => { const s = V.units.get(id); if (s) return s; const o = R.any(id); return o && { x: o.x, y: o.y, rx: o.x, ry: o.y }; };
  R.from = (id) => b.units[id] || (owners.has(id) ? { owner: owners.get(id) } : undefined); // '?' 자리의 편 색: 미끼가 사라진 뒤에도 남는다

  // 눈사람: 아래 두 덩이, 당근 코, 흉내 낸 병사의 편 색 목도리. k 크기, tilt 넘어지는 각도
  R.doll = (x, y, hex, k = 1, tilt = 0, up = 0) => {
    if (k < 0.05) return; const yaw = W.yaw, sx = Math.sin(yaw), sy = Math.cos(yaw), lean = Math.sin(tilt / DEG);
    const at = (h, side, front) => [x + (lean * h + side) * k * sy + front * k * sx, up + h * Math.cos(tilt / DEG) * k, y - (lean * h + side) * k * sx + front * k * sy], put = (kind, h, side, front, s, c, rot) => { const p = at(h, side, front); crowd.fx(kind, p[0], p[1], p[2], Array.isArray(s) ? s.map((v) => v * k) : s * k, c, rot); };
    put('ball', 0.3, 0, 0, [0.46, 0.4, 0.44]); put('ball', 0.92, 0, 0, [0.33, 0.32, 0.32]); put('ball', 0.64, 0, 0, [0.36, 0.1, 0.35], hex); put('block', 0.47, 0.2, 0.34, [0.15, 0.32, 0.07], hex, [0, yaw * DEG, 0]);
    for (const z of [-1, 1]) { put('ball', 0.98, z * 0.12, 0.29, 0.045, '#22304f'); put('rope', 0.62, z * 0.52, 0, [0.42, 0.06, 0.06], '#8a5a34', [0, yaw * DEG, z * 32]); } put('shard', 0.88, 0, 0.42, 0.17, '#ff8a2a', [0, yaw * DEG - 90, 0]);
    put('block', 1.24, 0, 0, [0.4, 0.1, 0.36], '#7a6a5c', [0, yaw * DEG, 6]); put('block', 1.36, 0.02, 0, [0.26, 0.2, 0.24], '#7a6a5c', [0, yaw * DEG, 6]); // 낡은 양동이 모자: 진짜 병사와 헷갈리지 않게
  };

  R.event = (e) => {
    now = b.now / SPS;
    if (e.k === 'smoke') {
      if (e.what === 'on') { V.puff(e.x, e.y, 0.5, 30, e.r * 0.8, 0.5, WHITE, 0.6); G.sound('smoke', loud(e.x, e.y)); return; }
      const c = clouds.get(e.smoke); clouds.delete(e.smoke); if (c && e.why === 'wind') { add('blown', 0.8, { x: c.x, y: c.y, r: c.r }); G.sound('breeze', loud(c.x, c.y)); } return;
    }
    if (e.k === 'gloom' && e.what === 'on' && e.team === me) for (const w of b.decoys) if (w.team !== me && w.dreadN && Math.hypot(w.x - e.x, w.y - e.y) - w.r <= e.r) G.Song.sink(w.id, w.dreadN, Math.hypot(w.x - e.x, w.y - e.y) / e.r, w.dread / SPS); // 기 꺾는 북: 사건에는 없지만 진짜처럼 처진다
    if (e.k !== 'decoy') return; if (e.what === 'on') owners.set(e.decoy, b.units[e.id].owner);
    if (e.what === 'on') { const n = b.decoys.find((o) => o.id === e.decoy); if (n) dolls.set(n.id, n); if (e.team === me) { V.puff(e.x, e.y, 0.3, 9, 0.8, 0.2); G.sound('pat', loud(e.x, e.y)); } return; } // 상대가 세우는 것은 알리지 않는다
    const w = b.decoys.find((o) => o.id === e.decoy), o = w || dolls.get(e.decoy) || fakes.get(e.decoy); if (!o || !(o.team === me || seen(e.x, e.y))) return;
    if (e.what === 'hit') {
      const by = e.by >= 0 ? b.units[e.by] : null;
      add('fool', 1.15, { x: e.x, y: e.y, hex: hexOf(o), side: by && by.x > e.x ? -1 : 1 }); V.puff(e.x, e.y, 0.8, 14, 1, 0.24); G.sound('fooled', loud(e.x, e.y));
      if (now - said > 4 && W.onScreen(W.toScreen(e.x, e.y))) { said = now; V.say(e.x, e.y - 1.2, o.team === me ? '미끼에 속았어요!' : '가짜 눈사람이었어요!', WHITE, 18, 1.4); }
    } else if (e.why === 'time') { add('melt', 0.9, { x: e.x, y: e.y, hex: hexOf(o) }); V.puff(e.x, e.y, 0.4, 8, 0.6, 0.18); }
  };
  // 이 스텝이 끝난 뒤: 사라진 가짜를 잊는다
  R.step = () => { for (const w of b.decoys || []) { const q = w.team !== me && G.Song.sunk.get(w.id); if (q && w.dreadN < q.n) G.Song.lift(w.id, w.dreadN); } /* 기 꺾인 겹은 하나씩 끝난다. 미끼에는 'gloom less' 사건이 없다 */ for (const w of b.decoys || []) dolls.set(w.id, w); if (fakes.size || dolls.size) { const live = new Set((b.decoys || []).map((w) => w.id)); for (const m of [fakes, dolls]) for (const id of m.keys()) if (!live.has(id)) { m.delete(id); V.units.delete(id); } } };

  // 엇박 북에 걸린 병사의 몸짓: 엇나간 박자로 움찔거린다
  R.off = (u) => (u.muteT > 0 ? Math.sin(now * 31) * Math.max(0, Math.sin(now * 13 + u.id)) * Math.min(1, u.muteT / 8) : 0);

  // 스킬이 막힌 동안 머리 위의 표시: 금이 간 번개. 뭉쳐 있으면 겹치지 않을 만큼만 그린다. 미끼도 똑같이
  R.paint = (c) => {
    const put = []; for (const u of b.live.concat(R.list())) {
      if (!(u.muteT > 0) || !(u.decoy || u.team === me || G.noFog || b.visible(me, u))) continue; const s = V.units.get(u.id), p = W.toScreen(s.rx, s.ry, (u.hero ? 1.9 : 1.35) + 0.4), y = p.y - 11; if (!W.onScreen(p) || put.some((q) => Math.hypot(q.x - p.x, q.y - y) < 21)) continue; put.push({ x: p.x, y });
      c.save(); c.translate(p.x, y); c.globalAlpha = Math.min(1, u.muteT / 8); c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fillStyle = '#ffffff'; c.fill(); c.beginPath(); c.arc(0, 0, 9.3, 0, 7); c.fillStyle = '#34416a'; c.fill();
      c.beginPath(); [[1.8, -6.6], [-4.4, 1.1], [-0.6, 1.1], [-1.8, 6.6], [4.4, -1.5], [0.6, -1.5]].forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z))); c.closePath(); c.fillStyle = '#c4d3f3'; c.fill(); c.lineCap = 'round'; for (const [w, hex] of [[5, '#34416a'], [2.4, '#ffffff']]) { c.beginPath(); c.moveTo(-6, -6); c.lineTo(6, 6); c.lineWidth = w; c.strokeStyle = hex; c.stroke(); } c.restore();
    }
  };

  R.cloud = (x, y, r, k, t, id = 0, plan = false) => { // 둥근 덩이 여럿이 한 겹으로 겹친 구름. 겹쳐도 짙어지지 않는다
    if (!plan) { crowd.fx('mist', x, 0.1, y, [r * 0.93 * k, 1.75 * k, r * 0.93 * k], WHITE); for (let i = 0; i < 11; i++) { const a = i * PI * 2 / 11 + id, w = 0.86 + 0.06 * Math.sin(t * 1.3 + i * 2), s = (0.75 + 0.35 * hash(i + id)) * k; crowd.fx('mist', x + Math.cos(a) * r * w * k, 0.35 + 0.3 * hash(i + 9), y + Math.sin(a) * r * w * k, [s, s * 0.85, s], WHITE); } }
    for (let i = 0; i < 12; i++) { const a = i * PI / 6 + t * 0.12 + id, s = (0.2 + 0.14 * hash(i + 20)) * k; crowd.fx('puff', x + Math.cos(a) * r * k, 0.12 + 0.05 * Math.sin(t * 2 + i), y + Math.sin(a) * r * k, s, i % 3 ? WHITE : PALE); } // 어디까지인지는 가장자리의 눈뭉치가 알린다
  };
  R.frame = (floor, t) => {
    now = t;
    for (const o of b.smokes || []) { if (!clouds.has(o.id)) clouds.set(o.id, { x: o.x, y: o.y, r: o.r, t: now }); const c = clouds.get(o.id), left = (o.until - b.now) / SPS, k = clamp((now - c.t) * 5 + 0.25, 0, 1) * clamp(left * 1.2 + 0.15, 0, 1); floor.lay(o.x, o.y, o.r * k, WHITE, 0.4 * k, 0.0135); R.cloud(o.x, o.y, o.r, k, t, o.id % 7); }
    for (const w of b.decoys || []) if (w.team === me) { const left = (w.until - b.now) / SPS; floor.lay(w.x, w.y, 0.62, '#58c7ff', 0.3, 0.012); R.doll(w.x, w.y, hexOf(w), 0.78 + 0.22 * clamp(left / 5, 0, 1), Math.sin(t * 1.6 + w.id) * 2); } // 녹을수록 작아진다
    for (const u of R.list()) { const s = V.units.get(u.id); crowd.add({ type: u.type, team: G.hue(b, V.player, u.owner), x: u.x, y: 0, z: u.y, yaw: s.yaw + 0.55 * R.off(u), time: t, seed: s.seed, pale: 1 - 0.6 * V.busy(u.x, u.y), scale: V.tune.size, clip: 'idle', t, sag: G.Song.sag(u) });
      if (u.slowT > 0) { floor.lay(s.rx, s.ry, u.r + 0.3, '#a5e0ff', 0.55, 0.0125); for (let q = 0; q < 3; q++) { const a = s.seed * 6 + q * 2.1; crowd.fx('shard', s.rx + Math.cos(a) * (u.r + 0.3), 0.1, s.ry + Math.sin(a) * (u.r + 0.3), 0.34, '#c9f0ff', [0, a * 57, 60]); } } } // 느려진 발밑의 얼음: battle-draw.js 의 진짜 병사와 같은 모양
    for (const u of b.live.concat(R.list())) if (u.muteT > 0 && (u.decoy || u.team === me || G.noFog || b.visible(me, u))) { const s = V.units.get(u.id); floor.lay(s.rx, s.ry, u.r + 0.22, '#1d2a4d', 0.4 * Math.min(1, u.muteT / 8), 0.0142); }
    bits = bits.filter((q) => now - q.t < q.life);
    for (const q of bits) {
      const k = Math.max(0, (now - q.t) / q.life), e = 1 - (1 - k) ** 2;
      if (q.k === 'fool') { const s = 1 + 0.25 * Math.sin(Math.min(1, k * 4) * PI); R.doll(q.x, q.y, q.hex, s * (k < 0.75 ? 1 : (1 - k) * 4), k < 0.35 ? 0 : q.side * 80 * Math.min(1, (k - 0.35) * 3.2) ** 2, k < 0.35 ? 0.45 * Math.sin(k / 0.35 * PI) : 0); } // 폴짝 놀라 드러나고 뒤로 넘어진다
      else if (q.k === 'melt') R.doll(q.x, q.y, q.hex, 1 - e, 0);
      else if (q.k === 'blown') for (let i = 0; i < 26; i++) { const a = i * 2.4, d = q.r * Math.sqrt(hash(i)) * (1 + e * 0.9); crowd.fx(i % 2 ? 'mist' : 'puff', q.x + Math.cos(a) * d, 0.4 + e * 1.3 + hash(i + 5) * 0.5, q.y + Math.sin(a) * d, (i % 2 ? 0.8 : 0.26) * (1 - k)); }
    }
  };
  // 작은 지도의 구름
  R.mini = (c) => { for (const o of b.smokes || []) { c.beginPath(); c.arc(o.x, o.y, o.r, 0, 7); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill(); } for (const w of b.decoys || []) if (w.team === me) { c.beginPath(); c.arc(w.x, w.y, 0.8, 0, 7); c.fillStyle = '#e8f2ff'; c.fill(); } };
})(window.SnowGame);
