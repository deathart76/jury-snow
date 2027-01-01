// 맵 고르기의 자료: 이름, 한 줄 말, 작은 그림. 준비 화면(battle-ui.js)과 대기실(lobby.js)이 함께 쓴다. 맵은 core/maps.js 의 것이다.
window.SnowMapPick = (function () {
  'use strict';
  const MAPS = window.SnowMaps.MAPS, ALL = MAPS.concat(window.SnowMaps.MANY), ANY = 'any', ITEMS = true; // ITEMS: 하늘 선물(맵 아이템)의 기본값. 컴퓨터와 하기와 새 방이 함께 쓴다. 켜려면 여기만 true 로
  const SAY = { any: '판마다 다른 맵이 나와요', open: '바위가 없어요. 어디로든 돌아갈 수 있어요', pass: '가운데 고개에서 부딪쳐요. 양 끝에 샛길이 있어요', forks: '얼음 벽이 앞을 막아요. 위와 아래로 길이 갈려요', stones: '바위가 흩어져 있어요. 바위 뒤에 서면 눈덩이가 안 와요', bend: '긴 통나무 벽을 돌아 S자로 만나요', hills: '언덕 위에서는 더 멀리 던져요. 덤불에 숨을 수 있어요',
    rooms: '벽이 네 마당을 나눠요. 가운데로 나가야 만나요', mill: '가운데 광장과 바깥 샛길이 있어요. 이웃까지 모두 같은 거리예요', castle: '가운데 얼음 성에 문이 넷 있어요', trio: '세 사람 사이마다 벽이 있어요. 가운데에서 부딪쳐요', fork3: '집 앞을 얼음 벽이 막아요. 왼쪽이나 오른쪽으로 돌아가요' };
  const LOOK = { pass: '#66789f', forks: '#5fb4e0', stones: '#66789f', bend: '#9a6a45', hills: '#66789f', rooms: '#66789f', mill: '#9a6a45', castle: '#5fb4e0', trio: '#66789f', fork3: '#5fb4e0' };
  const listFor = (maps) => [{ id: ANY, name: '아무거나' }].concat(maps.map((m) => ({ id: m.id, name: m.name }))).map((m) => Object.assign(m, { say: SAY[m.id] || '' })), list = listFor(MAPS); // list: 1대1 맵
  const byId = (id) => ALL.find((m) => m.id === id) || null, HUES = ['#2f7bff', '#f0402c', '#9b5de5', '#ff9d1f'];
  // 위에서 본 작은 그림
  function pic(id) {
    const m = byId(id), { w, h } = m ? m.field : { w: 120, h: 72 }, wide = Math.max(w, h * 5 / 3), dot = ([x, y], hex) => `<circle cx="${x}" cy="${y}" r="7" fill="${hex}"/>`;
    return `<svg class="mapPic" viewBox="${(w - wide) / 2} 0 ${wide} ${wide * 0.6}" aria-hidden="true"><rect width="${w}" height="${h}" rx="8" fill="#c3d6f0"/>${m ? land(m.field) + m.field.rocks.map((o) => `<rect x="${o.x0 - 0.8}" y="${o.y0 - 0.8}" width="${o.x1 - o.x0 + 1.6}" height="${o.y1 - o.y0 + 1.6}" rx="1.500" fill="${LOOK[id]}"/>`).join('') + m.field.camps.map((c, i) => dot(c, HUES[i])).join('') : '<path d="M48 27a12 12 0 1 1 17 11c-4 2-5 4-5 8" fill="none" stroke="#1d2a4d" stroke-width="6" stroke-linecap="round"/><circle cx="60" cy="57" r="4" fill="#1d2a4d"/>'}</svg>`;
  }
  // 작은 그림의 지형: 언덕은 밝게, 분지는 어둡게(비탈과 윗면 두 겹), 덤불은 초록
  function land(f) { const ring = (o, r, fill) => `<circle cx="${o.x}" cy="${o.y}" r="${r}" fill="${fill}"/>`; return (f.land || []).map((o) => { const fill = o.h > 0 ? 'rgba(255,255,255,0.45)' : 'rgba(70,104,168,0.32)'; return ring(o, o.r + o.skirt, fill) + ring(o, o.r, fill); }).join('') + (f.bushes || []).map((o) => ring(o, o.r, '#74b596')).join(''); }
  // 고른 것 → 실제 맵 번호. 아무거나면 시드로 정한다
  const settle = (id, seed) => (MAPS.some((m) => m.id === id) ? id : MAPS[Math.floor(seed / 7) % MAPS.length].id);
  // 전투가 쓰는 맵. 바위 목록이 같은 것으로 찾는다
  const of = (field) => ALL.find((m) => m.field === field) || ALL.find((m) => m.field.rocks === field.rocks || (m.field.rocks.length === field.rocks.length && m.field.rocks.every((o, i) => o.x0 === field.rocks[i].x0 && o.y0 === field.rocks[i].y0 && o.x1 === field.rocks[i].x1 && o.y1 === field.rocks[i].y1))) || null;
  return { ANY, ITEMS, list, listFor, byId, pic, settle, of };
})();
