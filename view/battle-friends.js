// 친구와 하기: 대기실을 열고 닫기, 함께 싸우는 사람의 이름과 색. 통신은 net/ 과 lobby* 가 한다.
// 게임을 열면 대기실이 첫 화면이다. ?practice 면 컴퓨터와 1:1 로 조작을 연습하는 준비 화면으로 바로 간다.
// 여는 것만으로는 바깥에 접속하지 않는다. 접속은 대기실에서 방을 만들거나 들어갈 때 lobby.js 가 시작한다.
(function (G) {
  'use strict';
  const $ = (id) => document.getElementById(id), TEAMS = G.M.TEAMS;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  // 색만으로 가르지 않게, 발밑 무늬(models.js 의 TEAMS)와 같은 모양을 이름 앞에 단다
  const MARK = ['<circle cx="8" cy="8" r="6.5"/>', '<path d="M2 2h12v12H2z"/>', '<path d="M8 1l7.500 13.500H.5z"/>', '<path d="M4.500 1.800h7L15 8l-3.500 6.200h-7L1 8z"/>']; MARK.push(MARK[2]); // 같은 편도 세모
  const mark = (hue) => `<svg class="mark" viewBox="0 0 16 16" style="fill:${TEAMS[hue].color}">${MARK[hue]}</svg>`;
  const net = () => (G.match && G.match.net) || null;
  const nameOf = (id) => { const m = net(), p = m && m.cfg.players[id]; return p ? p.name : ''; };
  // 이름 + 님. 이름이 '님'으로 끝나면 겹쳐 붙이지 않는다. bold: 이름만 굵게
  const sir = (id, bold) => { const n = nameOf(id); return n ? (bold ? `<b>${esc(n)}</b>` : n) + window.SnowNet.tail(n) : ''; };
  // 이름 이스터에그(looks.js): 이름이 정해진 여섯 가지와 같으면 그 사람의 영웅이 그 차림새가 된다. 겉모습뿐이라 엔진에는 아무것도 넘기지 않는다.
  // 혼자 하는 판에서는 대기실과 같은 저장값의 이름을 내 영웅에만 쓴다. 저장을 못 하는 브라우저에서는 이 창에서만 기억한다
  const KEY = 'jury-snow-name', LOOKS = window.SnowLooks, worn = new WeakMap(); let memo = '';
  const myName = () => { try { return localStorage.getItem(KEY) ?? memo; } catch (e) { return memo; } };
  const rename = (v) => { memo = window.SnowNet.cleanName(v); try { localStorage.setItem(KEY, memo); } catch (e) { /* 이 창에서만 기억한다 */ } };
  // 이 판에서 그 사람의 차림새. 무늬는 판 시드와 참가자로 정하므로 모든 화면에서 같다. 판마다 한 번만 정한다
  function lookOf(id) {
    const o = G.match; if (!o) return LOOKS.BASE; let l = worn.get(o); if (!l) worn.set(o, l = []);
    return l[id] || (l[id] = LOOKS.lookFor(o.net ? nameOf(id) : id === o.me ? myName() : '', LOOKS.rollFor(`${o.seed}:${(o.net && o.net.cfg.players[id].id) || id}`)));
  }
  // 병사를 다 잃었고 올 예비대도 없는 편
  const out = (b, team) => !(b.standing[team] > 0) && !b.hasReserve(team);

  // 그림판(canvas)에 같은 모양을 그린다
  function shape(c, hue, x, y, r) {
    const n = [0, 4, 3, 6, 3][hue]; c.fillStyle = TEAMS[hue].color; c.beginPath(); if (!n) c.arc(x, y, r, 0, 7);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - (n === 6 ? 0 : Math.PI / 2) + (n === 4 ? Math.PI / 4 : 0), k = n === 6 ? r : r * 1.2; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); c.fill();
  }
  // 이 사람의 병사가 다 쓰러졌고 더 올 병사도, 돌아올 영웅도 없다
  const down = (b, p) => out(b, p.team) || !b.units.some((u) => u.owner === p.id && !u.guide && (u.alive || u.inReserve || (u.hero && u.canReturn)));

  // 왼쪽 위의 이름표: 누가 어느 색인지, 누가 쓰러졌는지
  let key = '', full = null, fullOf = null;
  function legend(b, me) {
    const box = $('who'), m = net(); box.hidden = !m; if (!m) return;
    const l = m.cfg.players.map((p, i) => ({ i, name: p.name, hue: G.hue(b, me, i), gone: p.gone, out: down(b, b.players[i]), pal: i !== me && b.players[i].team === b.players[me].team })); { if (fullOf !== b) { fullOf = b; full = Math.max(...b.might()); } const m = b.might(), top = Math.max(...m); for (const q of l) { q.left = m[q.i] > 0 ? Math.max(5, Math.round(m[q.i] / full * 20) * 5) : 0; q.lead = b.teams > 2 && b.now > 900 && m[q.i] === top; const n = b.live.filter((u) => u.owner === q.i && !u.guide).length; q.few = !q.out && !b.hasReserve(b.players[q.i].team) && b.standing[b.players[q.i].team] <= b.R.fog.lastStandUnits ? n : 0; /* 이때부터는 자리도 모두에게 보인다 */ } } // 남은 부대의 막대. 셋 넷이 각자 싸우면 앞선 사람에게 왕관
    l.sort((x, y) => (y.i === me) - (x.i === me) || y.pal - x.pal || x.i - y.i);
    const can = (q) => G.watching && (G.noFog || q.pal); const now = JSON.stringify([l, G.watching, G.noFog]); if (now === key && box.firstChild) return; key = now;
    box.innerHTML = l.map((q) => `<${can(q) ? `button data-i="${q.i}"` : 'span'} class="${q.out ? 'out' : ''}">${mark(q.hue)}<b>${esc(q.name)}</b><i class="left"><i style="width:${q.left}%;background:${TEAMS[q.hue].color}"></i></i>${q.lead ? '<svg class="lead" viewBox="0 0 16 16"><path d="M1.500 12.500V4l3.700 3L8 2.500 10.800 7l3.700-3v8.500z"/></svg>' : ''}${q.i === me ? '나' : q.pal ? '같은 편' : ''}${q.few ? `<small>${q.few}명 남음</small>` : ''}${q.gone ? '<small>나가서 컴퓨터가 싸워요</small>' : ''}${q.out ? '<small>다 쓰러짐</small>' : ''}</${can(q) ? 'button' : 'span'}>`).join('');
    // 구경하는 동안에는 이름을 누르면 그 부대로 간다. 2대2 에서는 같은 편만: 안개 속 상대의 자리를 알려 주지 않는다
    for (const e of box.querySelectorAll('button')) e.onclick = () => follow(b, Number(e.dataset.i));
  }

  // 구경하는 동안: 이 사람의 부대를 화면이 따라간다. 화면을 직접 움직이면 풀린다
  // 다 쓰러진 뒤 싸움 따라 보기: 싸우는 병사가 가장 많이 모인 곳. 이리저리 튀지 않게 한 번 고른 곳을 3초는 보고, 가장 큰 싸움의 절반이 넘는 동안은 옮기지 않는다. 싸움이 없으면 가장 큰 부대
  function chase(b) {
    let at = -999, ids = [];
    const near = (l, u) => l.filter((o) => Math.hypot(o.x - u.x, o.y - u.y) < 9), most = (l) => l.reduce((m, u) => { const q = near(l, u); return q.length > m.length ? q : m; }, []);
    const pick = () => { if (b.now - at >= 90 || !ids.some((id) => b.units[id].alive)) { const all = b.live.filter((u) => !u.guide), hot = all.filter((u) => u.target >= 0 && (b.visible(b.players[G.V.player].team, u) || G.noFog)); at = b.now; const best = most(hot.length ? hot : all), stay = most(best.length && hot.length ? hot.filter((u) => ids.includes(u.id)) : []), kept = stay.length ? near(hot, stay[0]) : []; ids = (kept.length * 2 >= best.length && kept.length ? kept : best).map((u) => u.id); } return ids.map((id) => b.units[id]).filter((u) => u.alive); };
    pick.chase = true; G.Input.follow = pick; G.W.setZoom(1);
  }
  function follow(b, id) { look(b, id); G.Input.follow = () => b.live.filter((u) => u.owner === id && !u.guide); }
  // 이 사람의 가장 많이 모인 무리를 화면 가운데로
  function look(b, id) {
    const l = b.live.filter((u) => u.owner === id && !u.guide); if (!l.length) return; let best = l[0], most = 0;
    for (const u of l) { const n = l.filter((q) => Math.hypot(q.x - u.x, q.y - u.y) < 7).length; if (n > most) { most = n; best = u; } } G.Input.lookAt(best.x, best.y);
  }

  const box = () => $('lobby'), open = () => { const e = box(); return !!e && !e.hidden; };
  // 대기실이 덮고 있는 동안에는 뒤의 준비 화면을 자판으로도 못 누르게 하고, 대기실의 첫 화면이 준비 화면을 가린다(lobby.css)
  function mind() {
    const e = box(); $('setup').inert = open();
  }
  const eye = new MutationObserver(mind);
  function address(on) { const u = new URL(location.href); for (const k of ['room', 'invite', 'friends', 'net']) if (!on || k !== 'net') u.searchParams.delete(k); u.searchParams.delete('practice'); if (!on) u.searchParams.set('practice', '1'); history.replaceState(null, '', u); }
  function watch() { const e = box(); if (e) eye.observe(e, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); mind(); }
  // 새로고침 없이 연다. 고르던 부대가 그대로 남는다. 싣는 동안 또 누른 것은 넘긴다(대기실이 둘 생긴다)
  let loading = false;
  function show() {
    if (open() || loading) return; loading = true; address(true); const s = document.createElement('script'); s.src = 'lobby-battle.js?v=' + (window.SnowVersion || { name: '' }).name; s.onload = () => { loading = false; s.remove(); watch(); }; s.onerror = () => { loading = false; s.remove(); address(false); }; document.body.append(s);
  }
  function close() { const e = box(); eye.disconnect(); if (e) e.remove(); G.lobby = null; $('setup').inert = false; address(false); G.UI.setup(); }

  G.friends = { net, myName, rename, lookOf, nameOf, sir, out, down, legend, look, follow, chase, shape, mark, esc, open, show, close };
  addEventListener('load', watch);
})(window.SnowGame);
