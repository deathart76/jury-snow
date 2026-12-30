// 진영 깃발: 부대 전체의 성격. 큰 것 하나와 작은 것 둘(서로 다른 색)을 고른다. 이름과 말은 엔진의 목록(SnowBattle.factions)에서 온다.
// 엔진에 목록이 없으면(옛 엔진) on 이 거짓이고, 화면 어디에도 나오지 않는다.
// 큰 것은 판이 시작되면 양쪽에 보인다. 작은 것은 끝날 때까지 상대에게 보이지 않게 화면에 내지 않는다.
(function (G) {
  'use strict';
  const S = window.SnowBattle, on = typeof S.factions === 'function', L = on ? S.factions() : { big: [], small: [], smallSlots: 0, defaults: { big: null, small: [] } }, T = window.THREE;
  const line = (d) => `<path d="${d}"/>`, dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
  const ART = {
    vanguard: line('M7 6l5 4-5 4M12.500 6l5 4-5 4'), // 앞으로 앞으로
    regroup: line('M17 8.500A5.600 5.600 0 1 0 17.500 12M17.600 5v3.800h-3.800') + dot(12, 10.500, 1.900), // 되돌아온다
    sneak: line('M6 10.500s2.500-4 6-4 6 4 6 4-2.500 3.500-6 3.500-6-3.500-6-3.500zM7 15L17 6'), // 가린 눈
    stormborn: line('M12 4.500v11M7.200 7.200l9.600 5.600M16.800 7.200l-9.600 5.600') // 눈송이
  };
  // 고르는 자리의 한 줄: 언제 고르나
  const WHY = { vanguard: '첫 싸움에서 끝내고 싶을 때', regroup: '값싼 병사가 많을 때', sneak: '돌아가거나 숨어서 칠 때', stormborn: '끝까지 버텨서 이길 때' };
  const art = (r) => ART[r.id] || `<text x="12" y="14" text-anchor="middle" font-size="11" font-weight="800" fill="currentColor" stroke="none">${r.name[0]}</text>`, CLOTH = 'M3 1.500h18V21l-9-3.800L3 21z';
  // 깃발 모양의 그림. 고르는 화면에서는 갈래 색, 싸움터에서는 그 사람의 부대 색(hex)이다
  const icon = (r, hex) => `<svg class="rune flag ${hex ? '' : r.color}" data-rune="${r.id}" viewBox="0 0 24 24" role="img" aria-label="${r.name}"><path class="bg" d="${CLOTH}"${hex ? ` style="fill:${hex}"` : ''}/>${art(r)}</svg>`;
  const big = (id) => L.big.find((r) => r.id === id), small = (id) => L.small.find((r) => r.id === id);
  // 고른 것을 쓸 수 있는 모양으로. 안 골랐거나 없어진 것은 기본값, 작은 것은 서로 다른 색만
  // tribe 를 주면 다른 종족의 깃발은 기본값으로 바꾼다
  const fits = (r, tribe) => !!r && (!r.tribe || !tribe || r.tribe === tribe);
  function full(f, tribe) {
    if (!f) return { big: L.defaults.big, small: L.defaults.small.slice() };
    const out = []; for (const id of (f.small || []).concat(L.defaults.small)) { const r = small(id); if (r && out.length < L.smallSlots && !out.some((q) => small(q).color === r.color)) out.push(id); }
    return { big: fits(big(f.big), tribe) ? f.big : L.defaults.big, small: out };
  }
  // 작은 것 하나를 누르면: 이미 낀 것이면 그대로, 같은 색이 있으면 그것과, 아니면 먼저 낀 것과 바뀐다
  function put(f, id) {
    const r = small(id), now = full(f).small; if (!r || now.includes(id)) return now; const twin = now.findIndex((q) => small(q).color === r.color);
    if (twin >= 0) return now.map((q, i) => (i === twin ? id : q)); return (now.length < L.smallSlots ? now : now.slice(1)).concat(id);
  }
  const bigOf = (p) => (p.faction && p.faction.big ? big(p.faction.big) : null), hexOf = (b, me, p) => G.M.TEAMS[G.hue(b, me, p.id)].color;
  // 캠프 깃발의 천에 큰 것의 그림을 그린다
  function raise(b, me) {
    for (const p of b.players) {
      const r = bigOf(p), f = G.W.flags && G.W.flags[p.id]; if (!r || !f) continue; const hex = hexOf(b, me, p), img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); c.width = 192; c.height = 128; const x = c.getContext('2d'); x.fillStyle = hex; x.fillRect(0, 0, 192, 128); x.drawImage(img, 32, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; f.material.map = t; f.material.color.set('#ffffff'); f.material.needsUpdate = true; };
      img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="4 2.500 16 16" color="#ffffff" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${art(r)}</svg>`)}`; f.scale.set(1.5, 1.5, 1);
    }
  }
  // 시계 양옆의 깃발. 왼쪽이 우리 편, 오른쪽이 상대다. names: 판을 시작할 때 이름까지
  function shown(b, me, ours, names) {
    const team = b.players[me].team; return b.players.filter((p) => (p.team === team) === ours && bigOf(p)).sort((p, q) => (q.id === me) - (p.id === me)).map((p) => `<span>${icon(bigOf(p), hexOf(b, me, p))}${names ? `<b>${bigOf(p).name}</b>` : ''}</span>`).join('');
  }
  // 끝난 뒤의 결과표: 큰 것과 작은 것 모두
  const told = (p) => (bigOf(p) ? `<span class="flags"><span>${icon(bigOf(p))}${G.Deeds.flag(p) ? `<small>${G.Deeds.flag(p)}</small>` : ''}</span>${smallsOf(p).map((r) => `<span>${G.runeIcon(r)}<small>${G.RuneFx.whole(p.id, r.id)}</small></span>`).join('')}</span>` : '');
  const smallsOf = (p) => (p.faction ? p.faction.small.map(small).filter(Boolean).map((r) => Object.assign({ kind: 'common' }, r)) : []);
  // 예비대가 오는 방식. 큰 것이 바꾸는 값까지 본다
  const reserve = (f) => Object.assign({}, G.D.RULES.reserve, on && f && f.big ? (G.D.RULES.faction.big.find((r) => r.id === f.big) || {}).p : null);
  G.Flag = { on, list: L, big, small, icon, full, put, raise, shown, told, reserve, why: (r) => WHY[r.id] || r.good, listFor: (tribe) => L.big.filter((r) => fits(r, tribe)), same: (a, b, tribe) => JSON.stringify(full(a, tribe)) === JSON.stringify(full(b, tribe)) };
})(window.SnowGame);
