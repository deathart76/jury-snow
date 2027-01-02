// 화면 안의 설명 상자. 브라우저의 title 은 늦게 뜨고 놓치기 쉬워 쓰지 않는다.
// 설명을 다는 법: 요소.tip = html 또는 (() => html). 룬 그림(data-rune)과 스킬 이름(data-skill="병종/스킬/글쇠/낀 룬+룬")은 저절로 뜬다.
(function (G) {
  'use strict';
  const box = document.createElement('div'); box.id = 'tip'; box.hidden = true; box.setAttribute('role', 'tooltip'); document.body.append(box);
  let on = null, timer = 0;
  const rune = (id) => { const r = G.runeById(id); return r && `${r.kind === 'big' ? G.Flag.icon(r) : G.runeIcon(r)}<div><strong>${r.name}</strong><p>${r.use}</p><p><b class="up">▲</b> ${r.good}</p><p><b class="down">▼</b> ${r.bad}</p></div>`; };
  // 스킬을 쓰는 법 한 줄: 겨누나 바로 나가나, 얼마 만에 다시 쓰나
  const how = (sk) => `${sk.cast === 'instant' ? '누르면 바로 써요' : sk.cast === 'target' ? '누르고 적을 클릭해요' : sk.id === 'lineFence' ? '누르고 막을 쪽을 클릭해요' : sk.cast === 'dir' ? '누르고 쏠 쪽을 클릭해요' : '누르고 쓸 자리를 클릭해요'}${sk.cooldown ? ` · 다시 쓰기 ${Math.round(sk.cooldown / 30)}초` : ''}`;
  // 손으로 써서 여럿을 맞히면 더 빨리 돌아오는 기술(엔진의 skill.aim)
  const MANY = new Set(['bigBall', 'tripleShot', 'bigBoulder', 'tickBoulder', 'scatter', 'hopSlam', 'ballKick', 'hindKick', 'earSpin', 'pierce', 'bounce', 'roll', 'stomp', 'tickBall']), many = (sk) => (MANY.has(sk.id) && G.D.RULES.skill.aim ? `<p class="how">손으로 써서 ${G.D.RULES.skill.aim.min}명 이상 맞히면 더 빨리 다시 써요</p>` : '');
  const skill = (sk, key = '', runes) => `<div><strong>${key ? `<b class="key">${key}</b> ` : ''}${sk.name}</strong><p>${G.skillSay(sk, runes)}</p>${G.beatsHero(sk) ? `<p class="how">${G.heroSay(sk)}</p>` : ''}${many(sk)}<p class="how">${how(sk)}</p></div>`;
  // 꾸미기의 설명 자리: 하는 일, 어울리는 때, 약점, 쓰는 법
  const skillNote = (sk, key, runes) => `<div><strong>${key ? `<b class="key">${key}</b> ` : ''}${sk.name}</strong><p>${G.skillSay(sk, runes)} ${G.heroSay(sk)}</p><p><b class="up">▲</b> ${G.skillWhy(sk, runes)}</p>${G.skillWeak(sk) ? `<p><b class="down">▼</b> ${G.skillWeak(sk)}</p>` : ''}${many(sk)}<p class="how">${how(sk)}</p></div>`;
  function read(e) {
    for (; e && e !== document; e = e.parentNode) {
      if (e.tip) return [e, typeof e.tip === 'function' ? e.tip() : e.tip]; const d = e.dataset; if (!d) continue; if (d.rune) return [e, rune(d.rune)];
      if (d.skill) { const [u, id, key, runes = ''] = d.skill.split('/'), sk = G.D.byId[u].skills.find((k) => k.id === id); return [e, sk && skill(sk, key, runes.split('+').map((q) => ({ id: q })))]; }
    }
    return null;
  }
  function hide() { clearTimeout(timer); on = null; box.hidden = true; }
  // 가리킨 것의 위에, 자리가 없으면 아래에
  function show(e, html) {
    box.innerHTML = html; box.hidden = false; const r = e.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, y = r.top - h - 8 < 6 ? r.bottom + 8 : r.top - h - 8;
    box.style.left = `${G.clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8)}px`; box.style.top = `${Math.max(6, Math.min(y, innerHeight - h - 6))}px`;
  }
  function over(target) {
    const got = read(target); if (got && got[0] === on) return; hide(); if (!got || !got[1]) return; on = got[0]; const ask = on.classList.contains('ask'), fight = !ask && !!on.closest('#hud'); /* 스킬 칸의 ? 는 설명을 보려고 가리킨 것이라 바로 뜬다 */ // 싸우는 중에는 스쳐 지나갈 때 뜨지 않게 조금 기다린다
    timer = setTimeout(() => { if (on === got[0] && on.isConnected && !(G.Input.aim && fight)) show(on, got[1]); }, fight ? 280 : 60);
  }
  // 가만히 둔 마우스 밑으로 단추가 온 것은 가리킨 것이 아니다
  let mx = -1, my = -1; addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' && !on && !e.buttons && !document.getElementById('setup').hidden && (e.clientX !== mx || e.clientY !== my)) over(e.target); // 누른 뒤 화면을 다시 그려도, 마우스를 조금만 움직이면 설명이 다시 뜬다
    mx = e.clientX; my = e.clientY;
  });
  addEventListener('pointerover', (e) => { if (e.pointerType === 'touch' || (e.clientX === mx && e.clientY === my)) return; over(e.target); });
  addEventListener('focusin', (e) => { if (e.target.matches && e.target.matches(':focus-visible') && !document.getElementById('setup').hidden) over(e.target); });
  addEventListener('pointerdown', (e) => { mx = e.clientX; my = e.clientY; hide(); if (e.target.classList && e.target.classList.contains('ask')) over(e.target); }, true); addEventListener('keydown', hide, true); addEventListener('blur', hide); document.addEventListener('scroll', hide, true); document.addEventListener('mouseleave', hide);
  setInterval(() => { if (on && (!on.isConnected || on.hidden)) hide(); }, 200);
  // 단추가 아닌 것(땅에 놓인 선물): 그 자리에 세워 둔 빈 요소 e 의 설명을 같은 상자로 띄운다. null 이면 거둔다
  let spot = null; const point = (e) => { if (!e) { if (spot && on === spot) hide(); spot = null; return; } hide(); on = spot = e; timer = setTimeout(() => { if (on === e && !G.Input.aim) show(e, e.tip()); }, 280); };
  G.Tip = { point, skill, skillNote, rune, how, hide };
})(window.SnowGame);
