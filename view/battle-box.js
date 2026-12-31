// 내가 짠 부대를 이 브라우저에 담아 둔다: 마지막에 짠 부대 하나, 종족마다 마지막에 짠 부대(kin), 이름 붙인 부대 셋. 준비 화면(battle-ui.js)과 대기실(lobby-battle.js)이 함께 쓴다.
// 규칙이 바뀌어 안 맞게 된 부대는 지우지 않는다. 무엇이 안 맞는지 말해 주고, 맞는 것만 추려 불러온다.
// 칸은 준비 화면과 같은 모양이다: [병종, 수, 스킬들, 저절로 쓰기를 끈 스킬들, 룬 [고유, 공통]]
(function (G) {
  'use strict';
  const KEY = 'jury-snow-armies', MOST = 3, { D } = G, A = D.RULES.army;
  const has = (w) => (w.charCodeAt(w.length - 1) - 0xAC00) % 28 > 0, quote = (w) => `‘${w}’${has(w) ? '이' : '가'}`;
  const words = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : undefined);

  // 읽은 것에서 모양이 맞는 것만 받는다. 저장소가 막혀 있으면 이 창에서만 기억한다
  function shaped(a) {
    if (!a || !Array.isArray(a.slots) || !a.slots.length || !a.slots.every((s) => Array.isArray(s) && typeof s[0] === 'string' && Number.isInteger(s[1]) && s[1] > 0)) return null;
    const runes = (v) => (Array.isArray(v) ? [0, 1].map((i) => (typeof v[i] === 'string' ? v[i] : null)) : undefined);
    return { name: window.SnowNet.cleanName(a.name), slots: a.slots.map((s) => [s[0], s[1], words(s[2]), words(s[3]), runes(s[4])]), buff: ['tough', 'strong', 'both'].includes(a.buff) ? a.buff : 'tough', flag: a.flag && typeof a.flag === 'object' ? { big: String(a.flag.big), small: words(a.flag.small) || [] } : undefined, words: a.words && typeof a.words === 'object' ? a.words : {} };
  }
  let memory = { last: null, kin: {}, saved: [] };
  const kinOf = (a) => window.SnowTribes.of(a.slots);
  function kins(o) { const out = {}; for (const id of window.SnowTribes.ids()) { const a = shaped(o && o[id]); if (a && kinOf(a) === id) out[id] = a; } return out; }
  function read() {
    try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) memory = { last: shaped(o.last), kin: kins(o.kin), saved: Array.from({ length: MOST }, (_, i) => shaped((o.saved || [])[i])) }; } catch (e) { /* 못 읽으면 이 창이 기억하는 것을 쓴다 */ }
    return memory;
  }
  function write() { try { localStorage.setItem(KEY, JSON.stringify(memory)); return true; } catch (e) { return false; } }

  // 저장할 모양. 나중에 병종이나 룬이 없어져도 이름을 말할 수 있게 지금 이름을 함께 적는다
  function pack(slots, buff, name, flag) {
    const say = {}; if (flag) for (const id of [flag.big].concat(flag.small)) { const r = G.runeById(id); if (r) say[id] = r.name; } for (const [id, , ids, , runes] of slots) { const u = D.byId[id]; say[id] = u.name; for (const k of G.skillsTaken(u, ids)) say[k.id] = k.name; for (const r of G.runesTaken(u, runes)) say[r.id] = r.name; }
    return shaped({ name: name || '', slots: JSON.parse(JSON.stringify(slots)), buff, flag: flag || undefined, words: say });
  }
  // 지금 규칙에 안 맞는 것들. 없으면 빈 목록
  function troubles(a) {
    const out = [], call = (id) => (typeof a.words[id] === 'string' ? a.words[id] : id), here = a.slots.filter(([id]) => G.usable.some((u) => u.id === id)); let heroes = 0;
    if (a.slots.length > A.slots) out.push(`칸은 ${A.slots}개까지예요`);
    for (const [id, n, ids, , runes] of a.slots) {
      const u = D.byId[id]; if (!u || !G.usable.includes(u)) { out.push(`${quote(call(id))} 없어졌어요`); continue; }
      if (u.hero) heroes += n;
      const l = G.skillsOf(u), L = G.runesOf(u);
      for (const k of ids || []) if (!l.some((s) => s.id === k)) out.push(`${u.name}의 스킬 ${quote(call(k))} 없어졌어요`);
      if (ids && ids.length > (u.skillSlots || 1)) out.push(`${u.name}의 스킬은 ${u.skillSlots || 1}개까지예요`);
      (runes || []).slice(0, G.Flag.on ? 1 : 2).forEach((r, i) => { if (r && !(i ? L.common : L.own).some((q) => q.id === r)) out.push(`${u.name}의 룬 ${quote(call(r))} 없어졌어요`); });
    }
    if (G.Flag.on && a.flag) { if (!G.Flag.big(a.flag.big)) out.push(`진영의 ${quote(call(a.flag.big))} 없어졌어요`); for (const r of a.flag.small) if (!G.Flag.small(r)) out.push(`진영의 ${quote(call(r))} 없어졌어요`); }
    const cost = G.costOf(here), many = G.countOf(here);
    if (cost > A.seed) out.push(`눈꽃이 ${cost - A.seed} 넘쳐요`);
    if (many > A.maxUnits) out.push(`병사가 ${many - A.maxUnits}명 많아요`);
    if (here.some(([id]) => D.tribeOf(id) !== D.tribeOf(here[0][0]))) out.push('두 진영의 병사가 섞였어요');
    if (heroes > 1) out.push('영웅은 한 마리뿐이에요');
    if (!here.some(([id]) => !D.byId[id].hero)) out.push('함께 싸울 병사가 없어요');
    return out;
  }
  // 불러올 칸. 없어진 병종, 스킬, 룬만 뺀다. 넘친 수는 그대로 두어 어디서 줄일지 직접 고르게 한다
  function mend(a) {
    return a.slots.filter(([id]) => G.usable.some((u) => u.id === id)).slice(0, A.slots).map(([id, n, ids, off, runes]) => {
      const u = D.byId[id], l = G.skillsOf(u), L = G.runesOf(u), keep = ids && ids.filter((k) => l.some((s) => s.id === k)).slice(0, u.skillSlots || 1);
      return [id, n, keep && keep.length ? keep : undefined, off && off.slice(), runes && runes.slice(0, G.Flag.on ? 1 : 2).map((r, i) => (r && (i ? L.common : L.own).some((q) => q.id === r) ? r : null))];
    });
  }
  // 그 부대의 진영. 진영이 생기기 전에 저장한 부대는 칸마다 끼던 룬에서 많이 끼던 것을 올린다. 고른 적이 없으면 null(기본값)
  function flagOf(a) {
    if (!G.Flag.on) return null; if (a.flag) return G.Flag.full(a.flag, window.SnowTribes.of(a.slots)); if (!a.slots.some((s) => s[4] && s[4][1])) return null;
    return G.Flag.full(window.SnowBattle.modernArmy({ slots: a.slots.map((s) => ({ unit: s[0], count: s[1], runes: s[4] || [] })) }).faction);
  }
  const summary = (a) => { const l = a.slots.map(([id, n]) => `${D.byId[id] ? D.byId[id].name : a.words[id] || '?'} ${n}`); return l.slice(0, 3).join(', ') + (l.length > 3 ? ` 외 ${l.length - 3}` : ''); };

  G.Box = {
    MOST, read, troubles, mend, flagOf, summary,
    // 인간은 랜덤으로만 나오니 '마지막에 짠 부대'로 삼지 않는다. 다음에 인간이 나오면 kin 에서 꺼낸다
    remember(slots, buff, flag) { read(); const a = pack(slots, buff, '', flag), id = kinOf(a); memory.kin[id] = a; if (id !== 'human') memory.last = a; write(); },
    // 저장에 성공했으면 true. false 면 이 창을 닫을 때 사라진다
    put(i, slots, buff, name, flag) { read(); memory.saved[i] = pack(slots, buff, window.SnowNet.cleanName(name) || `부대 ${i + 1}`, flag); return write(); },
    rename(i, name) { read(); const a = memory.saved[i]; if (a) a.name = window.SnowNet.cleanName(name) || a.name; return write(); },
    drop(i) { read(); memory.saved[i] = null; return write(); },
    get(key) { const m = read(); return key === 'last' ? m.last : String(key).startsWith('kin:') ? m.kin[key.slice(4)] || null : m.saved[Number(key)] || null; }
  };
})(window.SnowGame);
