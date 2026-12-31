// 영웅의 새 스킬(모양 표: hero-kit/SPEC.md)을 하나씩 끼우는 틀. 스킬마다의 몸짓과 효과는 herokit-*.js 가 HeroKit.add 로 적는다. 그림과 소리만 있고 판정은 없다.
//   몸짓: 선딜(windup)에서는 hit 초에 놓는 순간이 오게 늘이거나 줄이고, 놓은 뒤에는 hit 부터 sec 까지 잇는다. while 이 0 이상을 돌려주는 동안에는 그 초로 튼다
(function () {
  'use strict';
  const M = window.SnowModels, KIT = {}, SPS = 30;
  // o: { type, sec, hit, clip(p, t, s, fx, out), event?(e, u, A), frame?(t, A), while?(u, A) → 초 또는 -1, dress?(u, look, A), start?() }
  window.HeroKit = { KIT, add(id, o) { KIT[id] = o; const u = M.UNITS[o.type]; if (!u) throw new Error('모형이 없습니다: ' + o.type); (u.kits || (u.kits = {}))[id] = o; } };
  const G = window.SnowGame; if (!G) return;   // 동작만 보는 페이지에서는 몸짓만 쓴다
  const V = G.V, W = G.W, casts = new Map(), list = () => Object.entries(KIT); let b = null, me = 0, on = false;
  const A = {
    crowd: W.crowd, floor: null, V, W, G, SPS,
    get b() { return b; }, get me() { return me; },
    sec: () => b.now / SPS + V.alpha / SPS,
    shown: (u) => u.team === me || G.noFog || b.visible(me, u), seen: (x, y) => G.noFog || b.seesPoint(me, x, y),
    loud: (x, y) => G.clamp(1.3 - Math.hypot(x - W.x, y - W.y) / Math.max(24, W.w / W.px * 0.75), 0, 1),
    hue: (u) => G.hue(b, V.player, u.owner), hex: (u) => M.TEAMS[G.hue(b, V.player, u.owner)].color,
    at: (u) => { const s = V.units.get(u.id); return s && s.rx !== undefined ? { x: s.rx, z: s.ry } : { x: u.x, z: u.y }; }   // 그려진 자리(겹침을 벌린 자리)
  };
  const R = G.HeroKit = {
    start(battle, team) { b = battle; me = team; casts.clear(); on = b.units.some((u) => u.skills && u.skills.some((k) => KIT[k.id])); for (const [, o] of list()) if (o.start) o.start(); },
    event(e) {
      if (!on) return;
      for (const [id, o] of list()) if (o.event) o.event(e, e.id >= 0 ? b.units[e.id] : null, A, id);
    },
    // 할 말이 없으면 null
    pose(u, s) {
      if (!on || !u.hero && !u.def.hero) return null;
      const play = (id, t, moving) => { s.clip = ''; return { clip: 'kit', kit: id, t, moving }; }, moving = Math.hypot(u.vx, u.vy) > 0.35;
      for (const k of u.skills) { const o = KIT[k.id]; if (o && o.while) { const t = o.while(u, A); if (t >= 0) return play(k.id, t, moving); } }
      if (u.stun > 8) { casts.delete(u.id); return null; }
      const w = u.act === 'windup' && u.actKind === 'skill' && u.cast && KIT[u.cast.id];
      if (w) casts.set(u.id, { skill: u.cast.id, t0: A.sec() });   // 놓은 때는 선딜이 끝난 때다. skill 사건은 선딜이 시작할 때 난다
      if (w) return play(u.cast.id, G.clamp(1 - (u.actT - V.alpha) / Math.max(1, u.actDur), 0, 1) * w.hit, moving);
      const c = casts.get(u.id); if (!c) return null;
      const o = KIT[c.skill], t = o.hit + Math.max(0, A.sec() - c.t0);
      if (t >= o.sec || (moving && !o.walk && t > o.hit + 0.25)) { casts.delete(u.id); return null; }
      return play(c.skill, t, moving);
    },
    dress(u, look) { if (on && u.skills) for (const k of u.skills) { const o = KIT[k.id]; if (o && o.dress) o.dress(u, look, A); } return look; },
    frame(floor, t) { if (!on) return; A.floor = floor; for (const [, o] of list()) if (o.frame) o.frame(t, A); }
  };
})();
