// 맵 고르기의 자료: 이름, 한 줄 말, 작은 그림. 준비 화면(battle-ui.js)과 대기실(lobby.js)이 함께 쓴다. 맵은 core/maps.js 의 것이다.
window.SnowMapPick = (function () {
  'use strict';
  const MAPS = window.SnowMaps.MAPS, ALL = MAPS.concat(window.SnowMaps.MANY), ANY = 'any', ITEMS = true; // ITEMS: 하늘 선물(맵 아이템)의 기본값. 컴퓨터와 하기와 새 방이 함께 쓴다. 켜려면 여기만 true 로
  const SAY = { any: '판마다 다른 맵이 나와요', open: '막는 것이 없어요. 어디로든 돌아갈 수 있어요', pass: '가운데 고개에서 부딪쳐요. 고지대에 오르거나 샛길로 돌아가요', forks: '언 강을 세 곳에서 건너요. 눈덩이는 강을 넘어가요', stones: '가운데 단에 먼저 오르면 멀리 던져요. 벽 뒤는 안전해요', bend: '긴 벽을 돌아 S자로 만나요. 벽 뒤 고지대에서 내려다봐요', hills: '집 앞마다 고지대가 있어요. 가운데는 미끄러운 언 호수예요', village: '집 사이 골목에서 싸워요. 모퉁이를 돌면 바로 만나요', forest: '나무와 덤불에 숨기 좋아요. 깊은 눈에서는 느려져요',
    rooms: '언 개울과 숲이 네 마당을 나눠요. 가운데 단에서 다 보여요', mill: '가운데 얼음 분지와 바깥 샛길이 있어요. 이웃까지 모두 같은 거리예요', castle: '가운데 성채에 비탈이 넷 있어요. 먼저 오를까요, 기다릴까요', trio: '사이마다 언 강과 숲이 있어요. 가운데 언덕에서 부딪쳐요', fork3: '집 앞을 벽이 막아요. 왼쪽이나 오른쪽 이웃에게 가요' };
  // 작은 그림의 색: kind 없는 바위는 맵의 모습(theme)을 따른다
  const ROCK = { mountain: '#66789f', ruins: '#7c88a6', canyon: '#9a6a45', forest: '#9a6a45', river: '#5fb4e0' }, KIND = { wood: '#3f8a72', house: '#a06a44', pillar: '#55668f', water: '#4f9fe0', cliff: '#8096c2' };
  const listFor = (maps) => [{ id: ANY, name: '아무거나' }].concat(maps.map((m) => ({ id: m.id, name: m.name }))).map((m) => Object.assign(m, { say: SAY[m.id] || '' })), list = listFor(MAPS); // list: 1대1 맵
  const byId = (id) => ALL.find((m) => m.id === id) || null, HUES = ['#2f7bff', '#f0402c', '#9b5de5', '#ff9d1f'];
  // 위에서 본 작은 그림. 아래부터: 고지대와 비탈, 둥근 언덕과 분지, 얼음판과 깊은 눈, 덤불, 막는 것, 캠프
  function pic(id) {
    const m = byId(id), { w, h } = m ? m.field : { w: 120, h: 72 }, wide = Math.max(w, h * 5 / 3), dot = ([x, y], hex) => `<circle cx="${x}" cy="${y}" r="7" fill="${hex}"/>`;
    return `<svg class="mapPic" viewBox="${(w - wide) / 2} 0 ${wide} ${wide * 0.6}" aria-hidden="true"><rect width="${w}" height="${h}" rx="8" fill="#c3d6f0"/>${m ? land(m.field) + m.field.rocks.map((o) => block(o, m.theme)).join('') + m.field.camps.map((c, i) => dot(c, HUES[i])).join('') : '<path d="M48 27a12 12 0 1 1 17 11c-4 2-5 4-5 8" fill="none" stroke="#1d2a4d" stroke-width="6" stroke-linecap="round"/><circle cx="60" cy="57" r="4" fill="#1d2a4d"/>'}</svg>`;
  }
  // 막는 것 하나: 강은 파랑, 숲은 초록(나무 점), 집은 갈색(흰 지붕), 벼랑은 가는 줄, 바위는 맵의 모습대로
  function block(o, theme) {
    const box = (pad, fill, rx) => `<rect x="${o.x0 - pad}" y="${o.y0 - pad}" width="${o.x1 - o.x0 + pad * 2}" height="${o.y1 - o.y0 + pad * 2}" rx="${rx}" fill="${fill}"/>`, w = o.x1 - o.x0, h = o.y1 - o.y0;
    if (o.kind === 'cliff') return box(0.2, KIND.cliff, 0.6);
    if (o.kind === 'water') return box(0, KIND.water, 1.5) + `<rect x="${o.x0 + 1}" y="${o.y0 + 1}" width="${Math.max(0, w - 2)}" height="${Math.max(0, h - 2)}" rx="1" fill="#9fd2f4"/>`;
    if (o.kind === 'house') return box(0.6, KIND.house, 1.2) + (w >= h ? `<rect x="${o.x0 + 0.4}" y="${o.y0 + 0.2}" width="${w - 0.8}" height="${h * 0.62}" rx="1" fill="#f4f8ff"/>` : `<rect x="${o.x0 + 0.2}" y="${o.y0 + 0.4}" width="${w * 0.62}" height="${h - 0.8}" rx="1" fill="#f4f8ff"/>`);
    if (o.kind === 'wood') { const n = Math.max(1, Math.round(Math.max(w, h) / 3)); return box(0.8, KIND.wood, 2) + Array.from({ length: n }, (_, i) => `<circle cx="${w >= h ? o.x0 + w * (i + 0.5) / n : o.x0 + w / 2}" cy="${w >= h ? o.y0 + h / 2 : o.y0 + h * (i + 0.5) / n}" r="1.100" fill="#e9f4ee"/>`).join(''); }
    return box(0.8, KIND[o.kind] || ROCK[theme] || '#66789f', 1.5);
  }
  // 작은 그림의 지형: 고지대는 밝은 네모, 비탈은 오르는 쪽으로 밝아지는 줄무늬. 언덕은 밝게, 분지는 어둡게(비탈과 윗면 두 겹). 얼음판은 하늘색, 깊은 눈은 흰 점무늬, 덤불은 초록
  function land(f) {
    const ring = (o, r, fill, more = '') => `<circle cx="${o.x}" cy="${o.y}" r="${r}" fill="${fill}"${more}/>`;
    const slab = (o) => { const w = o.x1 - o.x0, h = o.y1 - o.y0; if (!o.up) return `<rect x="${o.x0}" y="${o.y0}" width="${w}" height="${h}" fill="#e9f1fc"/>`; const n = 3, rise = o.h1 > o.h0; return Array.from({ length: n }, (_, i) => { const k = (rise ? i + 1 : n - i) / (n + 1), fill = `rgba(233,241,252,${(0.25 + k * 0.75).toFixed(2)})`; return o.up === 'x' ? `<rect x="${o.x0 + w * i / n}" y="${o.y0}" width="${w / n}" height="${h}" fill="${fill}"/>` : `<rect x="${o.x0}" y="${o.y0 + h * i / n}" width="${w}" height="${h / n}" fill="${fill}"/>`; }).join(''); };
    return (f.slabs || []).map(slab).join('') + (f.land || []).map((o) => { const fill = o.h > 0 ? 'rgba(255,255,255,0.45)' : 'rgba(70,104,168,0.32)'; return ring(o, o.r + o.skirt, fill) + ring(o, o.r, fill); }).join('')
      + (f.paces || []).map((o) => (o.k > 1000 ? ring(o, o.r, '#a9dcf7', ' stroke="#ffffff" stroke-width="1"') : ring(o, o.r, '#dfe9f8', ' stroke="#f6faff" stroke-width="1.6" stroke-dasharray="0.1 3" stroke-linecap="round"'))).join('') + (f.bushes || []).map((o) => ring(o, o.r, '#74b596')).join('');
  }
  // 고른 것 → 실제 맵 번호. 아무거나면 시드로 정한다
  const settle = (id, seed) => (MAPS.some((m) => m.id === id) ? id : MAPS[Math.floor(seed / 7) % MAPS.length].id);
  // 전투가 쓰는 맵. 바위 목록이 같은 것으로 찾는다
  const of = (field) => ALL.find((m) => m.field === field) || ALL.find((m) => m.field.rocks === field.rocks || (m.field.rocks.length === field.rocks.length && m.field.rocks.every((o, i) => o.x0 === field.rocks[i].x0 && o.y0 === field.rocks[i].y0 && o.x1 === field.rocks[i].x1 && o.y1 === field.rocks[i].y1))) || null;
  return { ANY, ITEMS, list, listFor, byId, pic, settle, of };
})();
