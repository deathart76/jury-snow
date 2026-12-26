// 눈토끼 영웅의 차림새. 다른 Jury 게임의 이름 이스터에그를 옮긴 것이다.
//  원본: cotton-hop/game/easter-egg.js. 거기 없는 옷(가디건, 후드티)은 jury-run/dash/character.js 를 따랐다. 색 값은 원본 그대로다.
//  쓰는 법: crowd.add({ type: 'rabbitHero', look: SnowLooks.lookFor(닉네임, SnowLooks.rollFor(판 시드 + ':' + 참가자 id)), ... })
//  차림새는 겉모습만 바꾼다. 기본 눈토끼의 목도리는 부대 색이고, 이름 차림새의 목도리는 저마다의 색이다. 그때는 방울, 자락 끝단, 발밑 표시가 부대 색을 맡는다.
(() => {
  'use strict';
  // id 모형 구분, fur 털, mark 귀 끝, scarf 목도리, edge 목도리의 줄, belly 배 색(없으면 털색), eyes 마주 볼 때 [왼쪽, 오른쪽], blush 볼, place 무늬 자리, trim 소품 바탕색, outfit 옷
  const BASE = Object.freeze({ id: 'base', name: '눈토끼 영웅', note: '눈으로 빚은 하얀 토끼' });
  const BLUSH = '#ec9eaf', CREAM = '#fff7eb'; // 원본에서 볼·배를 따로 정하지 않은 토끼의 색
  const LOOKS = Object.freeze({
    우주리: { id: 'ujuri', note: '파랑·초록 눈, 배에 토끼나 별', fur: '#fedbe0', mark: '#c2446b', scarf: '#c2446b', edge: '#fff1f3', eyes: ['#2f7bff', '#2fbf4f'], blush: '#ff8fa9', place: 'belly', emblems: [{ shape: 'rabbit', ink: '#c2446b' }, { shape: 'star', ink: '#ffc800', outline: '#c98a00' }] },
    삭비: { id: 'sakbi', note: '네잎 클로버 머리핀', fur: '#a661c5', mark: '#3b1552', scarf: '#3b1552', edge: '#d9b8f0', belly: CREAM, blush: BLUSH, place: 'hairpin', emblems: [{ shape: 'clover', ink: '#3ccf24' }] },
    베지: { id: 'veji', note: '배에 노란 번개', fur: '#2b2b30', mark: '#ffd21f', scarf: '#ffd21f', edge: '#fffaf1', blush: BLUSH, place: 'belly', emblems: [{ shape: 'bolt', ink: '#ffd21f' }] },
    단미: { id: 'danmi', note: '스페이드 핸드백', fur: '#f8cdd0', mark: '#2a2340', scarf: '#2a2340', edge: '#ffd9df', belly: CREAM, blush: BLUSH, place: 'handbag', trim: '#d98a78', emblems: [{ shape: 'spade', ink: '#d98a78', plate: '#ffffff' }] },
    토랴몽: { id: 'toryamong', note: '가디건, 그물에 담은 수박', fur: '#8fdcff', mark: '#2f8fd0', scarf: '#2f8fd0', edge: '#eaf7ff', belly: CREAM, blush: BLUSH, place: 'watermelon', trim: '#4fae45', net: '#e5483f', outfit: 'cardigan', emblems: [{ shape: 'melonStripes', ink: '#1f6b2e' }] },
    김앗씨: { id: 'gimatssi', note: '비니와 후드티, 볼에 반창고', fur: '#65666f', mark: '#1b1b20', scarf: '#c4c4ca', edge: '#ffffff', eyes: ['#e8202f', '#e8202f'], blush: BLUSH, place: 'beanie', trim: '#c4c4ca', outfit: 'hoodie', emblems: [{ shape: 'patchFace', ink: '#f2f1f4', plate: '#1b1b20' }] },
  });

  // 문자열에서 0 이상 1 미만의 값을 만든다. 같은 문자열이면 모든 화면에서 같은 값이다(원본과 같은 셈).
  function rollFor(id) { let h = 0x811c9dc5; for (const ch of String(id)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193); } return (h >>> 0) / 4294967296; }

  // 이름에 맞는 차림새. 앞뒤 공백과 풀어 쓴 한글은 무시한다. 맞는 이름이 없으면 기본 눈토끼다.
  // roll(0 이상 1 미만)은 무늬가 여럿일 때 하나를 고른다. 난수를 쓰지 않으며, 넘기지 않으면 첫 무늬다.
  function lookFor(name, roll = 0) {
    const key = typeof name === 'string' ? name.normalize('NFC').trim() : '';
    if (!Object.prototype.hasOwnProperty.call(LOOKS, key)) return BASE;
    const { emblems, ...look } = LOOKS[key], r = roll >= 0 && roll < 1 ? roll : 0, emblem = emblems[Math.floor(r * emblems.length)];
    return { ...look, name: key, id: emblems.length > 1 ? `${look.id}-${emblem.shape}` : look.id, emblem };
  }
  // 부관이 된 토끼: 우주리라는 이름을 쓰는 사람의 부관은 안경을 낀 회색 토끼다
  const AIDE = Object.freeze({ 우주리: Object.freeze({ id: 'aide-gray', fur: '#a9adb8', mark: '#7c818e', scarf: '#5b6fa8', edge: '#eef1f7', belly: '#f1f2f6', blush: '#f0a3b1', glasses: '#c8862b' }) });
  const aideFor = (name) => { const key = typeof name === 'string' ? name.normalize('NFC').trim() : ''; return Object.prototype.hasOwnProperty.call(AIDE, key) ? AIDE[key] : null; };
  window.SnowLooks = { aideFor, BASE, NAMES: Object.keys(LOOKS), lookFor, rollFor };
})();
