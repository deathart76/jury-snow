// 룬 그림. 고유 룬은 금색 마름모, 공통 룬은 갈래 색(몰아치기 빨강, 버티기 파랑, 눈치 초록)의 동그라미다.
// 룬의 이름과 말은 엔진의 목록(SnowBattle.choices)에서 온다. 그림이 없는 새 룬은 이름 첫 글자로 보인다.
(function (G) {
  'use strict';
  const dot = (x, y, r, fill = true) => `<circle cx="${x}" cy="${y}" r="${r}"${fill ? ' fill="currentColor" stroke="none"' : ''}/>`, line = (d) => `<path d="${d}"/>`;
  const ART = {
    firstSnow: line('M12 6v12M6.8 9l10.4 6M17.2 9L6.8 15'),
    iceShell: line('M12 5.5l5.5 3.2v6.6L12 18.5l-5.5-3.2V8.7zM13 8.5l-2.5 3.5h3L11 15.5'),
    brightEye: line('M5 12s2.8-4.5 7-4.5 7 4.5 7 4.5-2.8 4.5-7 4.5S5 12 5 12z') + dot(12, 12, 2),
    longArm: line('M7 17l9-9M11 7.5h5.5V13') + dot(7, 17, 1.8),
    snowCaker: dot(9, 14.5, 3) + dot(15, 14.5, 3) + dot(12, 9.5, 3),
    pushShield: line('M7.5 7v10M10.5 12H17M14 9l3 3-3 3'),
    spikeShield: line('M8 7v10M8 8l6 1-6 1.5M8 11l9 1-9 1M8 13.5l6 1.5-6 1'),
    directShot: dot(12, 12, 5.5, false) + dot(12, 12, 2.2),
    steadyAim: dot(12, 12, 3.5, false) + line('M12 5.5v4M12 14.5v4M5.5 12h4M14.5 12h4'),
    footFreeze: line('M9.5 6.5v6l6 2v3h-8v-11M6 19.5h11'),
    steelSled: line('M7 9h9M8.5 9v4.5M14 9v4.5M6 15.5h10c2 0 2.8-1.8 2-3.5'),
    lightSled: line('M7.5 17L16 8.5c-5-1-8 2-7.5 7M11.5 13H15'),
    cleanEscape: line('M6 9h3M5.5 12H9M6 15h3M11.5 12H18M15 9l3 3-3 3'),
    stickFire: line('M7 17l6.5-6.5M11.5 8.5l4 4M16.5 5.5v2.5M18.5 9.5H17M18.5 6l-1 1'),
    walkBlizzard: line('M6 10h7.5c2.5 0 2.5-3.5 0-3.5M6 13h10c2.5 0 2.5 3.5 0 3.5M6 16h5'),
    denseTrap: dot(12, 12, 1.7) + dot(8, 9, 1.7) + dot(16, 9, 1.7) + dot(8, 15, 1.7) + dot(16, 15, 1.7),
    bigTrap: line('M6.5 9.5c0 8.5 11 8.5 11 0M8 13l1.3-3 1.4 4 1.3-4 1.3 4 1.4-4L16 13'),
    thickLine: line('M14.5 6v8a3.3 3.3 0 0 1-6.6 0l2.3 1.2'),
    bigDrum: '<ellipse cx="12" cy="9.5" rx="4.5" ry="2"/>' + line('M7.5 9.5V15c0 2.7 9 2.7 9 0V9.5M5 8v6M19 8v6'),
    strafe: line('M16.8 12a4.8 4.8 0 1 1-1.6-3.6M15.7 5.5v3.2h-3.2'),
    tailShot: line('M6 12h5M9 9l3 3-3 3M14 9l3 3-3 3'),
    backHunter: line('M9 6.5c.5 4-.2 7.5-1.5 10.5M12.7 6.5c.5 4 0 7.5-1 11M16.5 6.5c.5 4 .2 7.5-.5 10.5'),
    neckBite: line('M6.5 8.5h11M8 8.5l1.3 4 1.4-4 1.3 4 1.3-4 1.4 4 1.3-4M8.5 16.5h7'),
    quickSet: line('M13 6l-4.5 6.5H12L11 18l4.5-6.5H12z'),
    captainRabbit: line('M10 11c-2-1-2-5-.8-5S11 8 11 10.5h2C13 8 13.5 6 14.8 6s1.2 4-.8 5') + dot(12, 14, 3.4),
    loner: dot(12, 12, 2.3) + '<circle cx="12" cy="12" r="5.5" stroke-dasharray="2.5 3"/>',
    thickFur: line('M8 17.5c-2-5 0-10 4-11 4 1 6 6 4 11M9 12l1.5 2.5L12 11.5l1.5 3L15 12')
  };
  const listOf = (def) => { const c = window.SnowBattle.choices(def.id); return { own: c.own, common: c.common }; };
  // 그 칸이 낀 룬 [고유, 공통]. ids 가 없으면 첫 추천 묶음의 것. 빈자리는 뺀다
  const taken = (def, ids) => { const L = listOf(def), p = window.SnowBattle.choices(def.id).packs[0]; return (ids || (p && p.runes) || []).map((id) => L.own.concat(L.common).find((r) => r.id === id)).filter(Boolean); };
  const icon = (r) => `<svg class="rune ${r.kind === 'own' ? 'own' : r.color}" data-rune="${r.id}" viewBox="0 0 24 24" role="img" aria-label="${r.name}">${r.kind === 'own' ? '<path class="bg" d="M12 .8L23.2 12 12 23.2.8 12z"/>' : '<circle class="bg" cx="12" cy="12" r="11"/>'}${ART[r.id] || `<text x="12" y="16.5" text-anchor="middle" font-size="12" font-weight="800" fill="currentColor" stroke="none">${r.name[0]}</text>`}</svg>`;
  // 룬 번호로 찾기
  let all = null; const byId = (id) => { if (!all) { all = new Map(); if (G.Flag.on) for (const [k, l] of [['big', G.Flag.list.big], ['common', G.Flag.list.small]]) for (const r of l) all.set(r.id, Object.assign({ kind: k }, r)); for (const u of G.usable) { const L = listOf(u); for (const r of L.own.concat(L.common)) all.set(r.id, r); } } return all.get(id); };
  // 싸움터 위에 그릴 그림
  const pics = new Map(), HEX = { red: '#dd4330', blue: '#2a6fe0', green: '#17915f' };
  function picture(id) {
    if (pics.has(id)) return pics.get(id); const r = byId(id); if (!r) return null; const own = r.kind === 'own', ink = own ? '#4a2c00' : '#ffffff', img = new Image();
    img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="-1 -1 26 26" color="${ink}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${own ? '<path stroke="#ffffff" stroke-width="1.6" fill="#ffc23c" d="M12 .8L23.2 12 12 23.2.8 12z"/>' : `<circle stroke="#ffffff" stroke-width="1.6" fill="${HEX[r.color]}" cx="12" cy="12" r="11"/>`}${ART[id] || ''}</svg>`)}`; pics.set(id, img); return img;
  }
  Object.assign(G, { runesOf: listOf, runesTaken: taken, runeIcon: icon, runeById: byId, runePicture: picture });
})(window.SnowGame);
