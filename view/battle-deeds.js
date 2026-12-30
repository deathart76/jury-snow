// 고른 것이 한 일: 스킬마다 몇 번 썼나(엔진의 castStats, 끊긴 것은 뺀다), 큰 깃발이 무엇을 했나. 끝난 뒤의 결과표만 읽는다.
// 스킬마다 준 피해는 엔진이 적지 않으므로 말하지 않는다.
(function (G) {
  'use strict';
  const D = {}, first = new Map(); let b = null;
  D.start = (battle) => { b = battle; first.clear(); for (const p of b.players) { const l = b.units.filter((u) => u.owner === p.id && !u.guide); first.set(p.id, [l.filter((u) => !u.inReserve).length, l.length]); } };
  // 스킬 이름 뒤에 붙는 말
  D.skill = (owner, slot, id) => { const l = b.castStats; if (!l) return ''; const n = (l[owner][slot] || {})[id] || 0; if (n) return `${n}번`; const q = b.players[owner].slots[slot], sk = G.D.byId[q.unit].skills.find((k) => k.id === id), when = sk && sk.auto && b.autoOn(owner, slot, id) ? G.autoSay(sk).replace(/ ?저절로$/, '') : ''; return `<i>${when ? `0번 · ${when} 나가요` : '안 썼어요'}</i>`; }; // 저절로 쓰는데 한 번도 안 나갔으면 언제 나가는지를 적는다. 까닭이 없으면 고장으로 읽힌다
  // 큰 깃발 뒤에 붙는 말. 살금살금이 한 일은 엔진에 기록이 없어 비워 둔다
  D.flag = (p) => {
    const big = p.faction && p.faction.big, [n, all] = first.get(p.id) || [0, 0];
    if (big === 'vanguard') return `처음에 ${all}명 중 ${n}명`; if (big === 'regroup') return p.again ? `${p.again}명 다시 뭉침` : '<i>다시 온 병사 없음</i>'; if (big === 'stormborn') return `공격 +${b.stormMight(p.id) / 10}%까지`; return '';
  };
  G.Deeds = D;
})(window.SnowGame);
