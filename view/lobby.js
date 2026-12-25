// 대기실 화면. SnowLobby.mount(자리, 설정) 하나로 붙인다.
//   설정.play(자리, match, done)  전투 화면을 연다. 준비가 끝나면 match.ready() 를 부르고, 결과를 다 보여 준 뒤 done() 을 부른다. → { stop() }
//   설정.armies() → [{ key, name, say, army(안 맞으면 null), why }]   내가 짠 부대들. 추천 부대 앞에 놓는다
//   설정.edit(key) → Promise<짰나>   부대 짜기 화면. 다 짜면 armies() 의 'last' 로 나온다. 설정.editEnd() 는 밖에서 닫을 때
//   설정.mates(사람들, 알림)        짜는 동안 방의 소식을 그 화면에 보인다
//   위가 없으면 추천 부대에서만 고른다
//   설정.toast(글)                 전투 중의 알림을 전투 화면의 방식으로 보일 때
//   설정.phoneBattle: true         휴대폰 전투 화면이 준비됐을 때
// 주소: ?room=P1234 들어갈 방, ?net=local 같은 컴퓨터의 창끼리. 시험용(net=local 에서만): lag, jitter(ms), speed(배속), steps(판 길이)
(function (root) {
  'use strict';
  const N = root.SnowNet, KEY = 'jury-snow-name';
  const MAP = root.SnowMapPick;
  const PICKS = root.SnowArmies; // 추천 부대(armies.js). 준비 화면과 같은 목록이다
  const LEVELS = root.SnowRivals.LEVELS.filter(function (o) { return o.id !== 'idle'; }).map(function (o) { return [o.id, o.name]; });
  // 병종 값이 바뀌어 돈을 넘으면 많은 칸부터 한 명씩 줄이고, 돈이 남으면 낼 수 있는 가장 높은 버프를 붙인다
  const base = root.SnowBattle.factions && root.SnowBattle.factions().defaults; // 진영이 없는 옛 엔진이면 없다
  function fit(list, own) {
    const flag = own || base, whole = function (army) { return base ? Object.assign(army, { faction: { big: flag.big, small: flag.small.slice() } }) : army; };
    const slots = list.map(function (s) {
      const c = root.SnowBattle.choices(s[0]), kit = c.packs[0], ids = s[2] || kit.skills, off = s[3] || [];
      return { unit: s[0], count: s[1], skills: ids.slice(), auto: c.skills.filter(function (k) { return k.auto && ids.indexOf(k.id) >= 0 && off.indexOf(k.id) < 0; }).map(function (k) { return k.id; }), runes: kit.runes.slice() };
    });
    for (let i = 0; i < 200 && N.armyTrouble(whole({ slots: slots })); i++) slots.reduce(function (m, s) { return s.count > m.count ? s : m; }).count--;
    for (let tier = root.SnowUnits.RULES.buff.maxTier; tier > 0; tier--) { const army = whole({ slots: slots, buff: { kind: 'tough', tier: tier } }); if (!N.armyTrouble(army)) return army; }
    return whole({ slots: slots });
  }
  const TIP = '친구와 같은 와이파이에서 해 보세요. VPN 은 끄고, 회사 인터넷이면 다른 인터넷으로 바꿔 보세요.';
  const read = function () { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const keep = function (v) { try { localStorage.setItem(KEY, v); } catch (e) { /* 저장 못 해도 계속한다 */ } };

  function mount(box, opt) {
    const url = new URL(location.href), q = url.searchParams, isLocal = q.get('net') === 'local', dev = N.device();
    const num = function (k, d) { const v = Number(q.get(k)); return isLocal && v > 0 ? v : d; };
    const L = { session: null, match: null, screen: '' };
    let choice = null, editing = false, name = read(), view = null, turn = 0, stopWait = null, toastT = 0;
    const el = function (tag, props, kids) { const e = Object.assign(document.createElement(tag), props || {}); for (const k of kids || []) if (k) e.append(k); return e; };
    const btn = function (text, on, cls) { return el('button', { type: 'button', textContent: text, onclick: on, className: cls || '' }); };
    // 이름 이스터에그 여섯 가지면 그 차림새의 얼굴을 이름 앞에 둔다
    const face = function (who) { const src = opt.heroFace && opt.heroFace(who); return src ? el('img', { src: src, alt: '' }) : null; };
    function show(id, kids, small) { L.screen = id; const s = el('div', { className: 'sheet' + (small ? ' small' : '') }, kids); s.dataset.screen = id; box.replaceChildren(s); }
    function toast(text) { if (editing) { opt.mates(null, text); return; } if (view && opt.toast) { opt.toast(text); return; } const old = box.querySelector('.toast'); if (old) old.remove(); const t = el('div', { className: 'toast', textContent: text }); t.setAttribute('role', 'status'); box.append(t); clearTimeout(toastT); toastT = setTimeout(function () { t.remove(); }, 4500); }

    // ── 첫 화면 ──
    function home(err) {
      const code = N.readCode(q.get('room'), dev), who = el('input', { id: 'lobby-who', value: name, maxLength: 10, placeholder: '친구들이 볼 이름', autocomplete: 'off' });
      if (code && N.codeDevice(code) !== dev) return refused(N.refuse(N.codeDevice(code)));
      const at = el('input', { id: 'lobby-code', value: code, placeholder: (dev === 'pc' ? 'P' : 'M') + '1234', maxLength: 6, autocomplete: 'off' }), bad = el('p', { className: 'err', textContent: err || '', hidden: !err });
      bad.setAttribute('role', 'alert');
      const say = function (t) { bad.textContent = t; bad.hidden = !t; };
      const go = function (make) {
        name = N.cleanName(who.value);
        if (!name) { say('이름을 먼저 적어 주세요.'); who.focus(); return; }
        keep(name);
        if (make) return enter('');
        const c = N.readCode(at.value, dev);
        if (!c) { say('방 코드는 ' + (dev === 'pc' ? 'P' : 'M') + '1234 처럼 글자 하나와 숫자 네 자리예요.'); at.focus(); return; }
        if (N.codeDevice(c) !== dev) return refused(N.refuse(N.codeDevice(c)));
        enter(c);
      };
      at.onkeydown = function (e) { if (e.key === 'Enter' && !e.isComposing) go(false); };
      who.onkeydown = function (e) { if (e.key === 'Enter' && !e.isComposing && at.value) go(false); }; // 링크로 온 사람은 이름만 적고 Enter
      show('home', [
        el('h1', { textContent: 'Jury Snow! 친구와 한 판' }), el('p', { textContent: '둘에서 넷까지. 빈자리는 컴퓨터가 채워요.' }),
        el('label', { textContent: '이름', htmlFor: 'lobby-who' }), who,
        el('label', { textContent: '받은 방 코드', htmlFor: 'lobby-code' }), el('div', { className: 'row' }, [at, btn('들어가기', function () { go(false); }, code ? 'go' : '')]), bad,
        el('h2', { textContent: '코드가 없으면' }), btn('새 방 만들기', function () { go(true); }, code ? '' : 'go')
      ], true);
      if (!name) who.focus();
    }
    function refused(msg) {
      show('refused', [el('h1', { textContent: msg }), el('p', { textContent: '컴퓨터는 컴퓨터끼리, 휴대폰은 휴대폰끼리 겨뤄요.' }), btn('새 방 만들기', function () { forget(); home(); }, 'go')], true);
    }
    // 끝내 붙지 못했다
    function failed(code, msg) {
      show('failed', [el('h1', { textContent: code ? '방에 들어가지 못했어요' : '방을 만들지 못했어요' }), el('p', { textContent: msg }), el('p', { textContent: TIP }),
        el('div', { className: 'row' }, [btn('다시 해 보기', function () { enter(code); }, 'go'), btn('처음으로', function () { home(); })])], true);
    }
    function forget() { q.delete('room'); history.replaceState(null, '', url); }

    async function enter(code) {
      if (stopWait) return;
      const my = ++turn, live = function () { return my === turn; }, only = function (f) { return function (v) { if (live()) f(v); }; }; // 그만둔 뒤에 온 소식은 버린다
      let node = null;
      const more = el('p', { textContent: TIP, hidden: true }), slow = setTimeout(function () { more.hidden = false; }, 8000);
      stopWait = function () { clearTimeout(slow); stopWait = null; };
      show('wait', [el('h1', { textContent: code ? '방에 들어가는 중…' : '방을 만드는 중…' }), el('p', { textContent: '잠깐이면 돼요.' }), more, btn('그만두기', function () { turn++; stopWait(); if (node) node.close(); home(); })], true);
      try {
        node = await (isLocal ? N.transports.local() : N.transports.peer());
        if (!live()) { node.close(); return; }
        if (num('lag', 0) || num('jitter', 0)) N.transports.lag(node, num('lag', 0), num('jitter', 0));
        const S = await N.open({ node: node, code: code, name: name, device: dev, speed: num('speed', 1), items: dev === 'pc' && MAP.ITEMS, rules: num('steps', 0) ? { matchSteps: num('steps', 0) } : undefined,
          hooks: { room: only(room), match: only(battle), note: only(toast), over: only(function (msg) { shut(); stop(); L.session = null; home(msg); }), army: army, botArmy: function (n) { return root.SnowRivals.army(L.session.room.level, n); } } });
        if (!live()) { S.leave(); return; }
        L.session = S; const now = S.room;
        if (!code) now.anyMap = true; // 방 정보에 함께 실려 모두에게 보인다. 처음에는 아무거나
        q.set('room', now.code); history.replaceState(null, '', url);
        room(now);
      } catch (e) {
        if (node) node.close();
        if (!live()) return;
        L.session = null;
        if (e.kind === 'device') refused(e.message); else if (!e.kind || e.kind === 'network' || e.kind === 'webrtc') failed(code, e.message); else home(e.message);
      } finally { if (live() && stopWait) stopWait(); }
    }
    // 고를 수 있는 부대: 내가 짠 것이 먼저, 그다음 추천 부대. 고른 것은 choice 에 통째로 들고 있어 다른 창에서 지워도 남는다
    function cards() { return (opt.armies ? opt.armies() : []).concat(PICKS.map(function (p) { return { key: p.id, name: p.name, say: p.say, army: fit(p.slots, p.flag) }; })); }
    function army() { return choice && choice.army; }
    function edit(key) {
      const S = L.session; if (editing || !S || !S.mine) return;
      editing = true; const go = opt.edit(key);
      if (S.mine.ready) S.setReady(false); // 짜는 동안에는 준비 전이다
      room(S.room);
      go.then(function (done) { editing = false; if (done) choice = null; if (L.session) room(L.session.room); });
    }
    function shut() { if (editing) { opt.editEnd(); editing = false; } }

    // ── 방 ──
    function room(R) {
      const S = L.session;
      if (!S || view || !S.mine) return;   // 싸우는 중이거나 결과를 보는 중이면 화면을 바꾸지 않는다
      if (editing) { opt.mates(R.seats.map(function (s) { return { name: s.name, ready: s.ready, me: s.id === S.mine.id }; })); return; }
      const mine = S.mine, host = S.host, pair = N.paired(R), fit2 = N.sidesFit(R), left = R.seats.filter(function (s) { return !s.ready; }).length;
      const seats = R.seats.map(function (s) {
        const mark = el('small', { textContent: s.ready ? '골랐어요' : '고르는 중', className: s.ready ? 'yes' : '' });
        // 2대2 면 누르는 자리다. 방장은 누구든, 나머지는 자기만 옮긴다
        const can = pair && (host || s.id === mine.id) && R.phase === 'lobby';
        return el(can ? 'button' : 'div', Object.assign({ className: 'seat' + (s.id === mine.id ? ' me' : '') }, can ? { type: 'button', title: '누르면 ' + (2 - s.team) + '팀으로 옮겨요', onclick: function () { S.side(s.id, 1 - s.team); } } : null), [face(s.name), el('span', { textContent: s.name + (s.id === R.host ? ' (방장)' : '') + (s.id === mine.id ? ' · 나' : '') }), mark]);
      });
      const empty = function () { return el('div', { className: 'seat bot' }, [el('span', { textContent: '빈자리' }), el('small', { textContent: '안 오면 컴퓨터가 싸워요' })]); };
      if (!pair) for (let i = R.seats.length; i < R.size; i++) seats.push(empty());
      const side = function (t) {
        const l = seats.filter(function (e, i) { return R.seats[i].team === t; }), n = l.length;
        if (fit2) while (l.length < 2) l.push(empty());
        return el('div', { className: 'side' + (mine.team === t ? ' mine' : '') }, [el('h3', {}, [document.createTextNode((t + 1) + '팀'), mine.team === t ? el('b', { textContent: '우리 편' }) : n ? null : el('small', { textContent: '컴퓨터끼리' })])].concat(l));
      };
      const all = cards();
      if (!mine.ready || !choice) choice = (choice && all.find(function (p) { return p.key === choice.key && p.army; })) || all.find(function (p) { return p.army; });
      const pickRow = all.map(function (p) {
        const b = el('button', { type: 'button', disabled: mine.ready, className: p.army ? '' : 'bad', onclick: function () { if (!p.army) { edit(p.key); return; } choice = p; room(L.session.room); } }, [el('b', { textContent: p.name }), el('small', { textContent: p.army ? p.say : '안 맞아요: ' + p.why + '. 눌러서 고쳐요' })]);
        b.setAttribute('aria-pressed', String(p.key === choice.key)); return b;
      });
      const choose = function (label, list, value, key) {
        const s = el('select', { disabled: !host, onchange: function () { S.set({ [key]: key === 'size' ? Number(s.value) : key === 'pair' || key === 'items' ? s.value === 'true' : s.value }); } }, list.map(function (o) { return el('option', { value: o[0], textContent: o[1] }); }));
        s.value = value; return el('label', {}, [document.createTextNode(label), s]);
      };
      const maps = MAP.listFor(N.mapsFor(R.size, pair)).map(function (o) {
        const b = el('button', { type: 'button', disabled: !host, innerHTML: MAP.pic(o.id) + '<span>' + o.name + '</span>', onclick: function () { S.room.anyMap = o.id === MAP.ANY; S.set(S.room.anyMap ? {} : { map: o.id }); } });
        b.setAttribute('aria-pressed', String(o.id === (R.anyMap ? MAP.ANY : R.map))); b.setAttribute('aria-label', o.name + '. ' + o.say); return b;
      });
      const noPhone = dev === 'phone' && !opt.phoneBattle, can = S.canStart() && !noPhone;
      const start = host ? Object.assign(btn('시작', function () { start.disabled = true; if (S.room.anyMap) { const l = N.mapsFor(S.room.size, N.paired(S.room)); S.set({ map: l[Math.floor(Math.random() * l.length)].id }); }; S.start().then(function () { if (!view && L.session) room(L.session.room); }); }, 'go'), { disabled: !can, id: 'lobby-start' }) : null;
      const say = noPhone ? '휴대폰 전투는 아직 만드는 중이에요' : R.phase === 'battle' ? '친구들이 아직 싸우는 중이에요' : left ? left + '명이 부대를 고르는 중' : !fit2 ? '두 명씩 편을 나눠 주세요' : host ? '모두 골랐어요' : '방장이 시작하기를 기다려요';
      const at = box.scrollTop, focus = box.contains(document.activeElement) ? Array.from(box.querySelectorAll('button,select')).indexOf(document.activeElement) : -1;
      show('room', [
        el('div', { className: 'row' }, [el('div', { className: 'code', textContent: R.code }), btn('초대 링크 복사', share), btn('나가기', leave), el('p', { textContent: '친구에게 코드나 링크를 보내 주세요. ' + (R.device === 'pc' ? '컴퓨터' : '휴대폰') + '로만 들어올 수 있어요.' })]),
        el('div', { className: 'two' }, [
          el('section', {}, [
            pair ? el('div', { className: 'sides' }, [side(0), side(1)]) : el('div', { className: 'seats' }, seats),
            pair ? el('p', { className: 'hint' + (fit2 ? '' : ' bad'), textContent: fit2 ? (host ? '이름을 누르면 다른 편으로 옮겨요.' : '내 이름을 누르면 다른 편으로 옮겨요.') : '한 편에 두 명씩이어야 시작해요. 이름을 눌러 옮겨 주세요.' }) : null,
            el('h2', { textContent: host ? '이번 판' : '이번 판 (방장이 정해요)' }),
            el('div', { className: 'row opts' }, [
              choose('인원', [2, 3, 4].map(function (n) { return [n, n + '명']; }), R.size, 'size'),
              R.size === 4 ? choose('편', [[false, '각자 싸우기'], [true, '2대2']], R.pair, 'pair') : null,
              R.size > R.seats.length ? choose('컴퓨터', LEVELS, R.level, 'level') : null,
              dev === 'pc' ? choose('하늘 선물', [[true, '켬'], [false, '끔']], R.items, 'items') : null]), // 휴대폰 전투 화면은 아직 선물을 그리지 않는다
            el('div', { className: 'maps' + (maps.length < 5 ? ' few' : '') }, maps)]),
          el('section', {}, [
            el('div', { className: 'deck' }, [el('h2', { textContent: '내 부대 (친구에게는 안 보여요)' }), opt.edit ? btn('직접 짜기', function () { edit(choice.key); }, 'edit') : null]),
            el('div', { className: 'picks' }, pickRow)])
        ]),
        el('div', { className: 'foot' }, [btn(mine.ready ? '다시 고르기' : '이 부대로 할래요', function () { S.setReady(!mine.ready); }, mine.ready ? '' : 'go'), el('span', { textContent: say }), start])
      ]);
      box.scrollTop = at; if (focus >= 0) { const e = box.querySelectorAll('button,select')[focus]; if (e) e.focus({ preventScroll: true }); }
      box.querySelector('.foot button').id = 'lobby-ready';
    }
    function share() {
      N.copy(N.homeUrl(L.session.room.code, isLocal)).then(function (ok) { toast(ok ? '링크를 복사했어요' : '복사하지 못했어요. 주소창의 주소를 보내 주세요'); });
    }
    function leave() { const S = L.session; L.session = null; shut(); stop(); if (S) S.leave(); forget(); home(); }

    // ── 전투 ──
    function stop() { if (view && view.stop) view.stop(); view = null; L.match = null; }
    function battle(m) {
      shut(); stop(); L.match = m; L.screen = 'battle';
      const stage = el('div', { className: 'play' });
      box.replaceChildren(stage);
      m.ready = function () { if (L.session && L.match === m) L.session.loaded(); };
      m.leave = leave;
      view = { stop: null };
      view = opt.play(stage, m, function () { stop(); if (L.session) room(L.session.room); }) || view;
    }

    root.addEventListener('pagehide', function () { if (L.session) L.session.leave(); });
    home();
    return L;
  }
  root.SnowLobby = { mount: mount, PICKS: PICKS };
})(window);
