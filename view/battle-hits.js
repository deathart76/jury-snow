// 손으로 쓴 기술이 몇 명을 맞히고 몇 명을 쓰러뜨렸는지 맞은 자리에 크게 띄운다. 저절로 나간 기술과 보통 공격은 말하지 않는다.
// 한 번 눌러 여럿이 함께 쓴 기술은 하나로 센다. 안 보이는 적이 맞은 것은 세지 않는다(안개 속을 알려 주지 않는다).
(function (G) {
  'use strict';
  const SPS = 30, H = {};
  // 기술이 나간 뒤 이만큼(스텝) 안에 맞은 것까지 그 기술의 몫이다. 날아가거나 이어지는 기술만 길게 잡는다
  const SPAN = { hopSlam: 45, bigBall: 70, tripleShot: 80, bigBoulder: 125, scatter: 140, tickBoulder: 220, tickBall: 125, blizzard: 130, roll: 90, earSpin: 100, bounce: 60 }, NORMAL = 40;
  const SHOTS = new Set(['packed', 'pierce', 'bounce', 'kick']), BOOMS = new Set(['bigBall', 'triple', 'bigBoulder', 'tickBoulder', 'scatter', 'leap', 'tick', 'bomb', 'flash']);
  let b = null, me = 0, casts = [], by = new Map();
  H.start = (battle, player) => { b = battle; me = player; casts = []; by = new Map(); };
  const mine = (e) => (e.how === 'atk' ? SHOTS.has(e.from) : e.how === 'boom' ? BOOMS.has(e.from) : true);
  H.event = (e) => {
    if (e.k === 'hand') {
      const u = b.units[e.id]; if (u.owner !== me) return;
      let c = casts.find((q) => q.skill === e.skill && q.slot === u.slot && b.now - q.t < SPS); // 1초 안에 잇따라 나간 같은 기술은 한 번 누른 것이다
      if (!c) { c = { skill: e.skill, slot: u.slot, t: b.now, ids: new Set(), down: new Set(), text: null, hero: !!u.def.hero, till: 0 }; casts.push(c); }
      c.till = b.now + (SPAN[e.skill] || NORMAL); by.set(e.id, c); return;
    }
    if (e.k !== 'hit' && e.k !== 'die') return;
    const v = b.units[e.id], c = by.get(e.by); if (!c || b.now > c.till || v.team === b.players[me].team || v.guide) return;
    if (e.k === 'die') { if (!c.ids.has(e.id)) return; c.down.add(e.id); } else { if (!mine(e) || !(G.noFog || b.visible(b.players[me].team, v))) return; c.ids.add(e.id); }
    c.fresh = true;
  };
  H.step = () => {
    for (const c of casts) if (c.fresh) {
      c.fresh = false; const n = c.ids.size, down = c.down.size; if (n < 2 && !down && !c.hero) continue; // 한 명 맞힌 것은 맞는 모습으로 충분하다
      const l = [...c.ids].map((id) => b.units[id]), x = l.reduce((s, u) => s + u.x, 0) / n, y = l.reduce((s, u) => s + u.y, 0) / n;
      const text = `${n}명 맞음!${down ? ` ${down}명 쓰러짐` : ''}`, size = Math.min(40, 22 + n * 1.6 + down * 2);
      if (c.text) G.V.texts = G.V.texts.filter((q) => q !== c.text);
      G.V.say(x, y - 0.8, text, down ? '#ffd23c' : '#ffffff', size, 1.5); c.text = G.V.texts[G.V.texts.length - 1];
    }
    casts = casts.filter((c) => b.now <= c.till); for (const [id, c] of by) if (b.now > c.till) by.delete(id);
  };
  G.Hits = H;
})(window.SnowGame);
