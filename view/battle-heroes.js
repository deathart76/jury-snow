// 인간 영웅 일곱의 화면(docs/rts/human-names.md 10절). 사건({k:'hero'})과 상태(u.heroOn, u.heroT)를 읽어 그림, 글, 소리만 낸다. 판정은 없다.
//   모형과 효과는 models-heroes.js(SnowHeroes)가 그린다. 인간 영웅이 없는 판에서는 아무 일도 하지 않는다
(function (G) {
  'use strict';
  const V = G.V, W = G.W, crowd = W.crowd, SPS = 30, clamp = G.clamp, H = window.SnowHeroModels;
  const LOW_PERMILLE = 300, CRIT_SEC = 0.6, TOSS_SEC = 10 / 30, DOWN_SEC = 18 / 30, C = window.SnowCombo;
  let b = null, me = 0, on = false, match = null, warned = new Set();
  let casts = new Map(), combos = new Map(), hurt = new Map(), arms = new Map(), jumps = [], bands = [], drops = [], songs = [], crits = [];

  const human = (u) => !!u && u.def.tribe === 'human' && !!u.def.hero;
  const sec = () => b.now / SPS;
  // 안개와 은신: 있는 가리기 함수(b.visible, b.seesPoint)를 그대로 쓴다
  const shown = (u) => u.team === me || G.noFog || b.visible(me, u), seen = (x, y) => G.noFog || b.seesPoint(me, x, y);
  const loud = (x, y) => clamp(1.3 - Math.hypot(x - W.x, y - W.y) / Math.max(24, W.w / W.px * 0.75), 0, 1);
  const hue = (u) => G.hue(b, V.player, u.owner);
  // 그려진 자리(겹침을 벌린 자리). 아직 없으면 엔진의 자리
  const at = (u) => { const s = V.units.get(u.id); return s && s.rx !== undefined ? { x: s.rx, z: s.ry } : { x: u.x, z: u.y }; };

  const R = G.Heroes = {
    start(battle, team) {
      b = battle; me = team; on = !!H && b.units.some(human);
      casts = new Map(); combos = new Map(); hurt = new Map(); arms = new Map(); jumps = []; bands = []; drops = []; songs = []; crits = [];
      if (match !== G.match) { match = G.match; warned = new Set(); } // 맞추느라 전투를 다시 만들어도 위험 알림은 한 판에 한 번
      if (on) G.M.warm(H.TYPES);
    }
  };

  // 스킬 몸짓을 지금부터(off 초 지점부터) 튼다
  const cast = (id, off) => casts.set(id, { t0: sec(), off: off || 0 });

  const ON = {
    on(e, u) {
      cast(u.id);
      if (e.skill === 'mom' && shown(u)) V.say(u.x, u.y - 1.6, '엄마는 강하다', '#ffe08a', 24, 1.8);
    },
    off() {},
    counter(e) { jumps.push({ id: e.id, to: e.to, n: e.n, t0: sec() }); },
    warn(e, u) {
      if (!(u.team === me || seen(e.x, e.y) || seen(e.x + e.dx * e.len, e.y + e.dy * e.len))) return;
      cast(u.id, (G.HIT[u.type] || {}).skill); // 준비 동작은 선딜에서 이미 보였다. 놓는 순간부터 잇는다
      bands.push({ x: e.x, z: e.y, dx: e.dx, dy: e.dy, len: e.len, width: e.width, dur: e.dur / SPS, t0: sec() });
    },
    drop(e, u) { if (u.team === me || seen(e.x, e.y)) drops.push({ x: e.x, z: e.y, r: e.r, seed: e.x * 3 + e.y, t0: sec() }); }, // 하늘에서 내려오는 동안은 battle-draw.js 가 그렸다
    // 격겜빙의(12절): 연속기 몸짓은 시작 사건의 차례를 따르고, 맞는 쪽은 맞았다는 사건마다 반응한다
    combo(e, u) {
      const t = b.units[e.to], dx = t.x - u.x, dy = t.y - u.y, d = Math.hypot(dx, dy);
      combos.set(e.id, { to: e.to, moves: e.moves, t0: sec(), yaw: Math.atan2(-dy, dx), d, r: t.r, n: 0, text: null });
      hurt.set(e.to, { by: e.id, t0: sec(), yaw: Math.atan2(dy, -dx), hit: null, toss: null });
    },
    blow(e, u) {
      const c = combos.get(e.id), q = hurt.get(e.to); if (!c || !q) return;
      const t = b.units[e.to], seenIt = shown(u) && shown(t), p = at(t);
      // 멈칫 면역이라 안 붙잡힌 적은 넘어가지 않는다. 메치는 때의 피해는 바닥을 내리친 것으로 그린다
      if (e.m !== 'slam') { q.held = t.stun > 0; q.hit = { m: e.m, t0: sec() }; }
      else if (q.toss) q.lie = t.stun / SPS; else q.hit = { m: 'dive', t0: sec() };
      if (!seenIt) return;
      c.n++; if (c.text) V.texts = V.texts.filter((o) => o !== c.text); // 콤보 수는 머리 위에 하나만
      V.say(t.x, t.y - 1.0, `${c.n} HIT`, '#ffd23c', e.last ? 30 : 22, e.last ? 1.2 : 0.7); c.text = V.texts[V.texts.length - 1];
      if (e.m !== 'slam') { V.puff(p.x, p.z, 0.06, 4, 0.45, 0.11, '#ffffff', 0.3); return; }
      V.puff(p.x, p.z, 0.1, 22, 1.7, 0.34, '#ffffff', 0.6); V.puff(p.x, p.z, 0.35, 10, 1.0, 0.24, '#eaf4ff', 0.5); G.sound('thump', loud(p.x, p.z));
      if (W.onScreen(W.toScreen(p.x, p.z))) W.shake(0.8);
    },
    toss(e) {
      const q = hurt.get(e.to); if (!q) return;
      q.toss = { x: e.x, y: e.y, tx: e.tx, ty: e.ty, dur: e.dur ? e.dur / SPS : TOSS_SEC, t0: sec(), landed: -1 };
    },
    comboEnd(e) {
      if (e.cut) { combos.delete(e.id); hurt.delete(e.to); } // 끊기면 그 자리에서 둘 다 풀린다. 들려 있던 적은 엔진의 자리에 바로 보인다
    },
    hop() {}, // 뛰는 몸짓은 상태(u.forced)로 그린다
    song(e, u) {
      cast(u.id);
      songs.push({ id: e.id, x: e.x, z: e.y, r: e.r, ids: e.ids, foes: e.foes, ring: shown(u), t0: sec() });
      // 온 전장에 거는 스킬이라 우리 편이 썼거나 우리가 걸렸으면 어디에 있든 들린다
      const near = u.team === me || e.foes.some((id) => b.units[id].team === me) ? 1 : shown(u) ? loud(e.x, e.y) : 0;
      G.sound('sanabi', near);
    },
    crit(e) { crits.push({ to: e.to, t0: sec() }); }
  };

  R.event = (e) => {
    if (!on) return;
    if (e.k === 'skill' && e.skill === 'hatFlag') { cast(e.id); return; }
    if (e.k !== 'hero' || !ON[e.what]) return;
    ON[e.what](e, b.units[e.id]);
  };

  // 내 영웅의 체력이 처음으로 30% 아래로 내려가면 한 번 알린다
  R.step = () => {
    if (!on || !G.playing) return;
    for (const u of b.live) {
      if (!human(u) || u.owner !== V.player || warned.has(u.id) || u.hp * 1000 >= u.maxHp * LOW_PERMILLE) continue;
      warned.add(u.id); G.UI.toast('영웅이 위험해요!', true);
    }
  };

  // 켜진 스킬의 모습(삭숭이, 엄마)으로 바꾼다. o 는 crowd.add 에 넣을 것
  R.dress = (u, o) => {
    if (!on) return o;
    const q = hurt.get(u.id); if (q) victim(u, o, q);
    if (!human(u)) return o;
    const c = combos.get(u.id); if (c && o.clip === 'raise') { o.yaw = c.yaw; o.moves = c.moves; aimAt(c, o); o.miss = hurt.get(c.to)?.held === false; }
    if (u.heroOn === 'monkey') o.side = swings(u.id, o);
    const v = H.look(u.type, u.heroOn); o.type = v.type; o.scale *= v.scale;
    return o;
  };
  // 삭숭이가 두 팔을 번갈아 쓰게, 치거나 뛰는 몸짓이 새로 시작될 때마다 하나씩 센다. 그림만의 값이다
  function swings(id, o) {
    let a = arms.get(id); if (!a) arms.set(id, a = { n: 0, clip: '', t: 0 });
    if ((o.clip === 'attack' || o.clip === 'jump') && (o.clip !== a.clip || o.t < a.t - 0.05)) a.n++;
    a.clip = o.clip; a.t = o.t; return a.n;
  }
  // 베지의 몸짓이 볼 상대의 자리(모형 단위): 거리, 머리 높이, 업어치기로 들린 몸통. 그림만의 값이다
  function aimAt(c, o) {
    const t = b.units[c.to], q = hurt.get(c.to), far = c.d / o.scale;
    const big = (t.def.hero ? 1.5 : 1) * 1.03, top = (G.M.UNITS[t.type] || {}).top || 1.2;
    o.lunge = clamp(far - c.r * (t.def.hero ? 0.15 : 0.7) / o.scale, 0, 3.5); o.center = far; o.head = top * (t.def.hero ? 0.66 : 0.82) * big / o.scale; // 영웅의 top 은 귀·모자까지다
    if (!q || q.held === false) return;
    const T = q.toss, k = T ? clamp((sec() - T.t0) / T.dur, 0, 1) : 0; if (T && k >= 1) return;
    const x = T ? T.x + (T.tx - T.x) * k : t.x, z = T ? T.y + (T.ty - T.y) * k : t.y, y = (top * 0.48 + Math.sin(k * Math.PI) * C.ARC) * big;
    const dx = x - o.x, dz = z - o.z, cos = Math.cos(o.yaw), sin = Math.sin(o.yaw);
    o.hold = [(dx * cos - dz * sin) / o.scale, (y - o.y) / o.scale, (dx * sin + dz * cos) / o.scale];
  }
  // 맞는 쪽의 자리와 몸. 그림만 바꾼다
  function victim(u, o, q) {
    const h = G.M.UNITS[u.type].top || 1.2, T = q.toss;
    if (q.held !== false) o.yaw = q.yaw;
    C.wire(o.look && o.look.fur ? `${o.type}:${o.look.id}` : o.type);
    if (!T) { if (q.hit) o.react = { m: q.hit.m, dt: sec() - q.hit.t0 + Math.max(0, V.alpha - 1) / SPS, h }; return; }
    const since = sec() - T.t0, k = clamp(since / T.dur, 0, 1);
    if (k < 1) { o.x = T.x + (T.tx - T.x) * k; o.z = T.y + (T.ty - T.y) * k; o.react = { k, h }; return; }
    o.react = { down: since - T.dur, lie: q.lie || DOWN_SEC, h };
  }
  // 연속기에 걸려 있는가. 멈칫 별, "맞음!", "퍽!", "팅!" 을 띄우지 않는다
  R.comboing = (id) => on && (hurt.has(id) || combos.has(id));
  const hopping = (u) => (u.forced && u.forced.name === 'hop' ? clamp(1 - (u.forced.left - V.alpha) / u.forced.total, 0, 1) : -1);
  // 삭숭이가 뛰는 높이
  R.lift = (u) => { const k = on ? hopping(u) : -1; return k < 0 ? 0 : H.hopY(k); };
  // 영웅 몸짓. 할 말이 없으면 null(원래 고르기를 따른다)
  R.pose = (u, s) => {
    if (!on) return null;
    const now = V.now();
    const q0 = hurt.get(u.id);
    if (q0) { // 맞는 동안은 제 몸짓과 멈칫 별 대신 반응만 보인다
      const T = q0.toss, over = T ? sec() - T.t0 > T.dur + (q0.lie || DOWN_SEC) + C.RISE_SEC : sec() - q0.t0 > C.SEC + 0.2;
      // 안 붙잡힌 적은 맞은 직후만 반응하고 제 할 일을 한다
      const free = q0.held === false && !(q0.hit && sec() - q0.hit.t0 < 0.45);
      if (over) hurt.delete(u.id); else if (!free) { s.clip = ''; return { clip: 'idle', t: now, moving: false }; }
    }
    if (u.forced && u.forced.name === 'tossed') { s.clip = ''; return { clip: 'idle', t: now, moving: false }; }
    if (!human(u)) return null;
    const c = combos.get(u.id);
    if (c) {
      const t = sec() - c.t0;
      if (t < C.SEC) { s.clip = 'raise'; return { clip: 'raise', t: Math.max(0, t), moving: false }; }
      combos.delete(u.id);
    }
    const k = hopping(u);
    if (k >= 0) { s.clip = ''; return { clip: 'jump', t: k * 0.5, moving: true }; }
    if (u.stun > 8) return null;
    const moving = Math.hypot(u.vx, u.vy) > 0.35;
    const play = (t) => { s.clip = 'skill'; s.t0 = now - t; return { clip: 'skill', t, moving }; };
    const q = casts.get(u.id);
    if (!q) return null;
    const t = q.off + Math.max(0, sec() - q.t0), def = G.M.UNITS[H.look(u.type, u.heroOn).type];
    if (t < def.dur.skill) return play(t);
    casts.delete(u.id);
    return null;
  };

  // 깃발 꽂기의 장판 위에 선 깃발
  function flags(t) {
    for (const z of b.patches || []) {
      if (z.kind !== 'hatFlag' || !(z.team === me || seen(z.x, z.y))) continue;
      const hex = G.M.TEAMS[G.hue(b, V.player, z.owner)].color;
      crowd.fx('block', z.x, 0.95, z.y, [0.08, 1.9, 0.08], '#8a5a34');
      crowd.fx('block', z.x + 0.38, 1.6, z.y, [0.68, 0.44, 0.05], hex, [0, Math.sin(t * 5 + z.id) * 12, 0]);
      crowd.fx('ball', z.x, 1.95, z.y, 0.11, '#ffe08a');
    }
  }

  // crowd.begin 과 crowd.end 사이에서 부른다
  R.frame = (t) => {
    if (!on) return;
    const age = (q) => Math.max(0, t - q.t0);
    flags(t);
    jumps = jumps.filter((q) => age(q) < H.JUMP_SEC);
    for (const u of b.live) {
      if (!human(u) || !shown(u)) continue;
      const p = at(u);
      if (u.def.aura && !(u.boon && u.boon.care && u.boon.care.t >= b.now)) H.aura(crowd, { x: p.x, z: p.z, radius: u.def.aura.radius, time: t, kind: u.def.persona });
      if (u.heroOn !== 'escort') continue;
      const P = u.skills[0].p, left = Math.max(0, (u.heroT - b.now) / SPS);
      const list = jumps.filter((q) => q.id === u.id && shown(b.units[q.to])).map((q) => Object.assign({ n: q.n, t: age(q) }, at(b.units[q.to])));
      H.escort(crowd, { x: p.x, z: p.z, team: hue(u), time: t, n: P.count, age: Math.max(0, P.dur / SPS - left), left, jumps: list });
    }
    bands = bands.filter((q) => age(q) < q.dur); for (const q of bands) H.band(crowd, Object.assign({ t: age(q) }, q));
    drops = drops.filter((q) => age(q) < H.CHESTNUT_SEC); for (const q of drops) H.chestnut(crowd, Object.assign({ t: age(q) }, q));
    crits = crits.filter((q) => age(q) < CRIT_SEC);
    for (const q of crits) { const u = b.units[q.to]; if (shown(u)) H.crit(crowd, Object.assign({ t: age(q) }, at(u))); }
    songs = songs.filter((q) => age(q) < H.SONG_SEC);
    for (const q of songs) {
      if (q.ring) H.song(crowd, { x: q.x, z: q.z, r: q.r, t: age(q) });
      for (const [ids, draw] of [[q.ids, H.cheered], [q.foes, H.dulled]]) {
        for (const id of ids) { const u = b.units[id]; if (u.alive && shown(u)) draw(crowd, Object.assign({ t: age(q) }, at(u))); }
      }
    }
  };
})(window.SnowGame);
