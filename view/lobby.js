// 대기실 화면. SnowLobby.mount(자리, 설정) 하나로 붙인다.
//   설정.play(자리, match, done)  전투 화면을 연다. 준비가 끝나면 match.ready() 를 부르고, 결과를 다 보여 준 뒤 done() 을 부른다. → { stop() }
//   설정.armies() → [{ key, name, say, army(안 맞으면 null), why }]   내가 짠 부대들. 추천 부대 앞에 놓는다
//   설정.edit(key, kin, 남은 초) → Promise<'made'|'same'|''>   부대 짜기 화면. 다 짜면 armies() 에 나온다. kin 이 있으면 그 종족만 짠다. 설정.editEnd(keep) 는 밖에서 닫을 때(keep 이면 짜던 것을 쓴다), 설정.clock(초) 는 남은 시간
//   설정.mates(사람들, 알림)        짜는 동안 방의 소식을 그 화면에 보인다
//   위가 없으면 추천 부대에서만 고른다
//   설정.toast(글)                 전투 중의 알림을 전투 화면의 방식으로 보일 때
//   설정.phoneBattle: true         휴대폰 전투 화면이 준비됐을 때
// 주소: ?room=P1234 들어갈 방, ?net=local 같은 컴퓨터의 창끼리. 시험용(net=local 에서만): lag, jitter(ms), speed(배속), steps(판 길이)
(function (root) {
  'use strict';
  const N = root.SnowNet, KEY = 'jury-snow-name', AGAIN = 'jury-snow-again';
  const MAP = root.SnowMapPick;
  const TRIBES = root.SnowTribes, PICKS = root.SnowArmies.concat(TRIBES.open ? TRIBES.ARMIES : []); // 추천 부대(armies.js). 준비 화면과 같은 목록이다
  const LEVELS = root.SnowRivals.LEVELS.filter(function (o) { return N.LEVELS.indexOf(o.id) >= 0; }).map(function (o) { return [o.id, o.name]; });
  // 병종 값이 바뀌어 돈을 넘으면 많은 칸부터 한 명씩 줄이고, 돈이 남으면 낼 수 있는 가장 높은 버프를 붙인다
  const base = root.SnowBattle.factions && root.SnowBattle.factions().defaults; // 진영이 없는 옛 엔진이면 없다
  function fit(list, own) {
    const flag = own || base, tribe = TRIBES.of(list), whole = function (army) { army.tribe = tribe; return base ? Object.assign(army, { faction: { big: flag.big, small: flag.small.slice() } }) : army; };
    const slots = list.map(function (s) {
      const c = root.SnowBattle.choices(s[0]), kit = c.packs[0], ids = s[2] || kit.skills, off = s[3] || [];
      return { unit: s[0], count: s[1], skills: ids.slice(), auto: c.skills.filter(function (k) { return k.auto && ids.indexOf(k.id) >= 0 && off.indexOf(k.id) < 0; }).map(function (k) { return k.id; }), runes: kit.runes.slice() };
    });
    for (let i = 0; i < 200 && N.armyTrouble(whole({ slots: slots })); i++) slots.reduce(function (m, s) { return s.count > m.count ? s : m; }).count--;
    for (let tier = root.SnowUnits.RULES.buff.maxTier; tier > 0; tier--) { const army = whole({ slots: slots, buff: { kind: 'tough', tier: tier } }); if (!N.armyTrouble(army)) return army; }
    return whole({ slots: slots });
  }
  const ICONS = { book: 'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1z M12 6v14', flag: 'M5 21V3m0 1q4-3 8 0t7 0v9q-4 2-7-1t-8 0', users: 'M4 20v-2a5 5 0 0 1 10 0v2 M18 14q3 1 3 6 M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0m4-3q5 0 3 6', timer: 'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M9 2h6m-3 0v4m0 4v4l3 1',
    bunny: 'M6 12Q2 0 6 2q3 0 5 8h2q2-9 5-8 3 1-1 10 5 3 2 7-2 3-7 3t-7-3q-2-4 1-7z M8 16h.1m7.9 0h.1m-5.2 2q1.2 1 2.4 0', gamepad: 'M7 6h10q3 0 4 5l1 6q0 4-3 3l-4-4H9l-4 4q-3 1-3-3l1-6q1-5 4-5z M5.5 11h5m-2.5-2.5v5m7-3h.2m3 2h.2', plus: 'M12 5v14m-7-7h14', key: 'M14 3a6 6 0 1 1-2 11l-7 7H2v-4l7-7a6 6 0 0 1 5-7z M16 7h.1', copy: 'M8 8h12v13H8z M5 16H3V3h13v2',
    snow: 'M12 2v20M3.300 7l17.400 10M3.300 17l17.400-10M9.500 3.500 12 6l2.500-2.500M9.500 20.500 12 18l2.500 2.500', target: 'M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0 M12 1v6m0 10v6M1 12h6m10 0h6' };
  const BADGE = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#bfe6ff"/><g stroke="#2b2340" stroke-width="2.400" stroke-linejoin="round" stroke-linecap="round"><circle cx="24" cy="31" r="11" fill="#fff"/><circle cx="24" cy="17" r="8" fill="#fff"/><path d="M15.500 21.500q8.500 5 17 0l-1 4q-7.500 3.500-15 0z" fill="#d74f7f"/><path d="M21 16h.1m5.800 0h.1" stroke-width="3.200"/></g><path d="m24 18 6 1.500-6 1.300z" fill="#ff8a3d"/></svg>';
  const HOW = [[['전진'], '적을 찾아가 싸워요. 처음엔 이것만 눌러도 돼요'], [['후퇴'], '밀리면 캠프로. 고치고 예비대와 합쳐 다시 나가요'], [['부관에게 맡기기'], '대신 지휘해 줘요. 언제든 돌려받아요'], [['왼쪽 끌기'], '병사 고르기'], [['A', '왼쪽 클릭'], '가다가 적을 만나면 싸우기'], [['오른쪽 클릭'], '이동. 적을 누르면 그 적만 공격'], [['Q', 'W', 'E', 'R'], '고른 병사의 스킬'], [['1', '2', '3'], '부대 부르기. 두 번 누르면 그리로 화면'], [[/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl', 'A'], '모두 고르기']];
  const NICK = '눈토끼'; // 이름을 안 적은 사람. 겹치면 방장이 뒤에 숫자를 붙인다
  const TIP = '친구와 같은 와이파이에서 해 보세요. VPN 은 끄고, 회사 인터넷이면 다른 인터넷으로 바꿔 보세요.';
  const read = function () { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  // 봇 솜씨는 마지막에 고른 것으로 시작한다. 처음 온 사람은 쉬움
  const LEVEL = 'jury-snow-bot', keepLevel = function (v) { try { localStorage.setItem(LEVEL, v); } catch (e) { /* 저장 못 해도 계속한다 */ } }, lastLevel = function () { try { return localStorage.getItem(LEVEL) || 'easy'; } catch (e) { return 'easy'; } };
  const keep = function (v) { try { localStorage.setItem(KEY, v); } catch (e) { /* 저장 못 해도 계속한다 */ } };

  function mount(box, opt) {
    const url = new URL(location.href), q = url.searchParams, isLocal = q.get('net') === 'local', dev = N.device();
    const asked = q.get('hide') === '1';   // 가린 방의 초대 링크로 왔다(표시는 아래에서 주소창에서 뺀다)
    const num = function (k, d) { const v = Number(q.get(k)); return isLocal && v > 0 ? v : d; };
    const L = { solo: false, clash: null, session: null, match: null, screen: '' };
    const HIDE = 'jury-snow-hide', BEEN = 'jury-snow-been'; let hideNext = null; // 접속 코드 가리기
    let tribe = 'snow'; // 고른 진영. 'any' 면 랜덤
    let choice = null, editing = false, name = read(), view = null, turn = 0, stopWait = null, toastT = 0, sureT = 0;
    const el = function (tag, props, kids) { const e = Object.assign(document.createElement(tag), props || {}); for (const k of kids || []) if (k) e.append(k); return e; };
    const btn = function (text, on, cls) { return el('button', { type: 'button', textContent: text, onclick: on, className: cls || '' }); };
    // 그림 표시. 선 모양은 Jury Run 의 game/ui.js 와 같다
    const icon = function (id) { const e = el('span', { className: 'ico', innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[id] + '"/></svg>' }); return e; };
    const act = function (id, text, on, cls) { const b = btn('', on, cls); b.append(icon(id), text); return b; };
    const title = function (id, text, tag) { return el('div', { className: 'title' }, [icon(id), el(tag || 'h2', { textContent: text })]); };
    // 어느 화면이든 맨 위에는 같은 줄이 있다: 이름표와 게임 방법
    // 같은 화면을 다시 그릴 때는 떠 있는 알림과 창을 건드리지 않고, 보던 자리와 초점을 되살린다
    const FOCUS = 'button,select,input', called = function (e) { return e.id || e.getAttribute('aria-label') || e.textContent; };
    function spot() { const e = document.activeElement; if (!e || !e.matches(FOCUS) || !box.contains(e) || e.closest('dialog')) return null; const k = called(e); return { k: k, n: like(k).indexOf(e) }; }
    function like(k) { return Array.from(box.querySelectorAll(FOCUS)).filter(function (e) { return called(e) === k; }); }
    function show(id, kids, small) {
      const same = L.screen === id, was = same ? spot() : null, at = same ? box.scrollTop : 0;
      L.screen = id; const s = el('main', { className: (id === 'home' ? 'home' : 'sheet') + (small ? ' small' : '') }, kids); s.dataset.screen = id;
      const brand = el('div', { className: 'brand', innerHTML: BADGE + '<span>Jury Snow<i>!</i></span>' });
      for (const e of Array.from(box.children)) if (!e.matches('.toast,dialog')) e.remove();
      box.prepend(el('header', { className: 'bar-top' }, [el('div', {}, [brand, el('div', {}, [opt.book ? act('snow', '스킬 도감', opt.book, 'text') : null, act('book', '게임 방법', how, 'text')])])]), s);
      // 긴 이름은 자르지 않고 글자를 줄여 다 보인다
      for (const e of s.querySelectorAll('.nick')) for (let px = 14; e.scrollWidth > e.clientWidth && px >= 9; px--) e.style.fontSize = px + 'px';
      box.scrollTop = at; const e = was && like(was.k)[was.n]; if (e) e.focus({ preventScroll: true });
    }
    // 게임 방법: 처음 온 사람이 첫 판에 쓸 것만. 나머지는 전투 중 F1 에 있다
    function how() {
      const d = el('dialog', { className: 'how' }, [title('book', '게임 방법'), el('p', { textContent: '상대의 병사를 모두 쓰러뜨리면 이겨요. 싸우는 것은 병사가 알아서 하고, 어디서 싸울지는 내가 정해요. 눈폭풍이 오면 하얀 원 안으로 들어가세요.' }),
        el('ul', {}, HOW.map(function (o) { return el('li', {}, [el('span', {}, o[0].map(function (k) { return el('kbd', { textContent: k }); })), el('b', { textContent: o[1] })]); })), btn('알겠어요', function () { d.close(); }, 'go')]);
      d.onclose = function () { d.remove(); }; d.onclick = function (e) { if (e.target === d) d.close(); }; box.append(d); d.showModal(); d.scrollTop = 0; // 낮은 화면에서 아래 단추에 초점이 가며 밀린 채 열리지 않게
    }
    function toast(text) { if (editing) { opt.mates(null, text); return; } if (view && opt.toast) { opt.toast(text); return; } const old = box.querySelector('.toast'); if (old) old.remove(); const t = el('div', { className: 'toast', textContent: text }); t.setAttribute('role', 'status'); box.append(t); clearTimeout(toastT); toastT = setTimeout(function () { t.remove(); }, 4500); }

    // ── 첫 화면 ──
    // typed: 방을 못 찾았을 때 친 코드. 지우지 않고 남겨 틀린 글자만 고치게 한다
    function home(err, typed) {
      L.clash = null; L.solo = false;
      const veil = secret(), link = N.readCode(q.get('room') || veil, dev), mine = link && been(link), old = mine || (link && !asked && q.get('invite') !== '1') ? link : '', code = old ? '' : link, who = el('input', { id: 'lobby-who', value: name, maxLength: 10, placeholder: NICK, autocomplete: 'off' });
      if (link && N.codeDevice(link) !== dev) return refused(N.refuse(N.codeDevice(link)));
      const at = el('input', { id: 'lobby-code', value: code || typed || '', placeholder: (dev === 'pc' ? 'P' : 'M') + '1234', maxLength: 6, autocomplete: 'off' }), bad = el('p', { className: 'err', textContent: err || '', hidden: !err });
      bad.setAttribute('role', 'alert');
      const say = function (t) { bad.textContent = t; bad.hidden = !t; };
      const go = function (make) {
        name = N.cleanName(who.value); keep(name);
        if (make) return enter('');
        const c = N.readCode(at.value, dev);
        if (!c) { say('방 코드는 ' + (dev === 'pc' ? 'P' : 'M') + '1234 처럼 글자 하나와 숫자 네 자리예요.'); at.focus(); return; }
        if (N.codeDevice(c) !== dev) return refused(N.refuse(N.codeDevice(c)));
        enter(c);
      };
      at.onkeydown = function (e) { if (e.key === 'Enter' && !e.isComposing) go(false); };
      who.onkeydown = function (e) { if (e.key === 'Enter' && !e.isComposing) go(!at.value); }; // 링크로 온 사람은 그 방으로, 아니면 새 방으로
      const solo = function () { name = N.cleanName(who.value); keep(name); enter('', '', true); }, practice = function () { name = N.cleanName(who.value); keep(name); opt.practice(); };
      at.setAttribute('aria-label', '접속 코드'); if (veil && at.value === veil) at.type = 'password';   // 가린 방의 코드는 돌아올 때도 가린다
      // 코드 칸은 '코드로 참가'를 누른 뒤에 나온다. 링크로 온 사람에게는 처음부터 나와 있다
      const make = act('plus', '방 만들기', function () { go(true); }, 'go'), type = act('key', '코드로 참가', function () { ways.replaceChildren(enterRow); at.focus(); }, 'sub');
      const enterRow = el('div', { className: 'join' }, [at, btn('들어가기', function () { go(false); }, 'go'), btn(code ? '새로 만들기' : '뒤로', function () { say(''); if (code) { forget(); home(); } else ways.replaceChildren(...first); }, 'sub')]);
      const veilBox = el('input', { type: 'checkbox', id: 'lobby-hide', checked: veiled(), onchange: function () { try { localStorage.setItem(HIDE, veilBox.checked ? '1' : '0'); } catch (e) { /* 저장 못 해도 이번 방에는 듣는다 */ } hideNext = veilBox.checked; } }), veilRow = el('label', { className: 'veil', htmlFor: 'lobby-hide' }, [veilBox, '접속 코드 가리기']);
      // 초대 화면은 초대 링크(invite)로 왔을 때만. 주소에 코드만 남아 있으면(들어가 봤던 방, 자동 완성된 옛 주소) 새로 만들기가 먼저이고, 그 방으로 가는 길은 따로 둔다
      const again = old ? act('users', mine ? '아까 그 방으로 돌아가기' : veil === old ? '그 방에 들어가기' : old + ' 방에 들어가기', function () { name = N.cleanName(who.value); keep(name); enter(old); }, 'sub wide') : null, first = [make, type, again, veilRow].filter(Boolean);
      const ways = el('div', { className: 'ways' }, code || typed ? [enterRow] : first);
      const pic = opt.portrait ? el('img', { className: 'me-pic', src: opt.portrait('me', name), alt: '' }) : null;
      if (pic) who.oninput = function () { const src = opt.portrait('me', N.cleanName(who.value)); if (pic.src !== src) pic.src = src; };
      show('home', [
        el('section', { className: 'hero' }, [
          el('div', { className: 'copy' }, [el('div', { className: 'tagline' }, [icon('snow'), '네 부대의 눈싸움']), el('h1', { innerHTML: 'Jury Snow<span>!</span>' }), el('p', { className: 'subtitle', textContent: '눈사람 부대 눈싸움' }),
            el('p', { textContent: '눈덩이는 병사가 알아서 던져요. 부대를 짜고, 어디서 싸울지 정해 이겨 보세요.' }), el('div', { className: 'traits' }, [el('span', {}, [icon('users'), '최대 4명']), el('span', {}, [icon('timer'), '한 판 약 5분'])])]),
          opt.poster ? opt.poster() : null]),
        el('div', { className: 'grid' }, [
          el('section', { className: 'paper' }, [title('bunny', '내 캐릭터'), el('div', { className: 'me-card' }, [pic, el('div', {}, [el('label', { textContent: '닉네임', htmlFor: 'lobby-who' }), who])])]),
          el('section', { className: 'paper' }, [title('gamepad', code ? '초대받은 방' : '플레이'), ways, bad, el('div', { className: 'links' }, [act('snow', '혼자 싸우기 (봇과)', solo, 'sub'), opt.practice ? act('target', '1:1 조작 연습', practice, 'text') : null])])])
      ]);
      if (typed) { at.focus(); at.select(); } else if (!name) who.focus();
    }
    function refused(msg) {
      show('refused', [el('h1', { textContent: msg }), el('p', { textContent: '컴퓨터는 컴퓨터끼리, 휴대폰은 휴대폰끼리 겨뤄요.' }), btn('방 만들기', function () { forget(); home(); }, 'go')], true);
    }
    // 끝내 붙지 못했다
    function failed(code, msg) {
      show('failed', [el('h1', { textContent: code ? '방에 들어가지 못했어요' : '방을 만들지 못했어요' }), el('p', { textContent: msg }), el('p', { textContent: TIP }),
        el('div', { className: 'row' }, [btn('다시 해 보기', function () { enter(code); }, 'go'), btn('처음으로', function () { home(); })])], true);
    }
    // 방장과 판본이 다르다. 누가 무엇을 하면 되는지 말한다. build 가 없으면 도장이 없던 옛 판이라 방장 화면에는 아무 말도 안 뜬다
    function differ(code, build) {
      const who = N.older(build), re = btn('새로고침', function () { reopen(code, 'guest'); }, 'go');
      show('version', [el('h1', { textContent: '친구와 게임 판본이 달라요' }),
        el('p', { textContent: who === 'me' ? '내 게임이 옛 판이에요. 새로고침하면 맞춰지고, 이 방으로 바로 다시 들어가요.' : who === 'both' ? '방장과 내가 함께 새로고침하면 맞춰져요. 방 코드는 그대로예요.' :
          build ? '방장의 게임이 옛 판이에요. 방장이 새로고침하면 같은 코드로 다시 들어갈 수 있어요.' : '방장의 게임이 옛 판이에요. 방장에게 새로고침한 뒤 방을 새로 만들고, 새 코드를 보내 달라고 해 주세요.' }),
        el('div', { className: 'row' }, [who !== 'them' ? re : build ? btn('다시 들어가기', function () { enter(code); }, 'go') : null, btn(who === 'them' && !build ? '새 코드 넣기' : '처음으로', function () { if (!build) forget(); home(); }, who === 'them' && !build ? 'go' : '')])], true);
    }
    // 새로고침해도 보던 방으로 돌아온다. how: 'guest' 들어가던 사람, 'host' 혼자 있던 방장(같은 코드로 다시 만든다), 'moved' 친구가 남아 방을 이어받을 방장
    function reopen(code, how) {
      if (secret() !== code) { q.set('room', code); history.replaceState(null, '', url); }
      try { sessionStorage.setItem(AGAIN, how + ' ' + code); } catch (e) { /* 못 적으면 코드가 적힌 첫 화면으로 돌아온다 */ }
      location.reload();
    }
    function back() {
      let v = ''; try { v = sessionStorage.getItem(AGAIN) || ''; sessionStorage.removeItem(AGAIN); } catch (e) { /* 없는 것과 같다 */ }
      const code = N.readCode(q.get('room') || secret(), dev), at = v.split(' ');
      if (!code || at[1] !== code || N.codeDevice(code) !== dev) return home();
      enter(code, at[0]);
    }
    // 접속 코드 가리기: 방을 만들 때 고르고 이 기기에 기억한다. 가린 방은 모두의 대기실과 주소창에서 코드가 안 보인다. 새로고침해도 돌아오게 이 창에만 적어 둔다
    function secret() { try { return sessionStorage.getItem(HIDE) || ''; } catch (e) { return ''; } }
    function veiled() { if (hideNext !== null) return hideNext; try { return localStorage.getItem(HIDE) === '1'; } catch (e) { return false; } }
    function address(R) { let kept = false; if (R.hide) try { sessionStorage.setItem(HIDE, R.code); kept = true; } catch (e) { /* 못 적으면 새로고침 뒤 링크로 다시 들어온다 */ } if (!kept) unveil(); q.delete('invite'); if (R.hide) q.delete('room'); else q.set('room', R.code); history.replaceState(null, '', url); }
    function unveil() { try { sessionStorage.removeItem(HIDE); } catch (e) { /* 없는 것과 같다 */ } }
    // 이 기기에서 들어가 봤거나 없어진 것을 본 방. 같은 컴퓨터의 창끼리 할 때는 창마다 따로 적는다
    function visits() { try { return (isLocal ? sessionStorage : localStorage).getItem(BEEN) || ''; } catch (e) { return ''; } }
    function been(code) { return visits().split(' ').includes(code); }
    function visit(code) { try { (isLocal ? sessionStorage : localStorage).setItem(BEEN, [code].concat(visits().split(' ').filter(function (c) { return c && c !== code; })).slice(0, 20).join(' ')); } catch (e) { /* 못 적으면 초대로 여긴다 */ } }
    function forget() { unveil(); q.delete('room'); q.delete('invite'); history.replaceState(null, '', url); }

    async function enter(code, again, solo) {
      if (stopWait) return;
      L.solo = solo === true;
      if (root.SnowVersion && root.SnowVersion.mixed) return home('새 판이 올라오는 중이라 게임 파일이 섞였어요. 1분쯤 뒤에 새로고침해 주세요.');
      const my = ++turn, live = function () { return my === turn; }, only = function (f) { return function (v, w) { if (live()) f(v, w); }; }; // 그만둔 뒤에 온 소식은 버린다
      let node = null;
      const more = el('p', { textContent: TIP, hidden: true }), slow = setTimeout(function () { more.hidden = false; }, 8000);
      stopWait = function () { clearTimeout(slow); stopWait = null; };
      show('wait', [el('h1', { textContent: code ? '방에 들어가는 중…' : '방을 만드는 중…' }), el('p', { textContent: '잠깐이면 돼요.' }), more, btn('그만두기', function () { turn++; stopWait(); if (node) node.close(); home(); })], true);
      try {
        let S = null, made = !code;
        // 다시 연 뒤에는 중개 서버가 옛 연결을 놓을 때까지, 남은 친구가 방을 이어받을 때까지 몇 번 더 해 본다
        for (let i = 0; !S; i++) { try {
        made = !code || (again === 'host' && i % 2 === 0) || (again === 'moved' && i > 5 && i % 2 === 0);
        node = await (isLocal || L.solo ? N.transports.local() : N.transports.peer());
        if (!live()) { node.close(); return; }
        if (num('lag', 0) || num('jitter', 0)) N.transports.lag(node, num('lag', 0), num('jitter', 0));
        S = await N.open({ node: node, code: made ? '' : code, want: made ? code : '', name: name || NICK, device: dev, speed: num('speed', 1), items: dev === 'pc' && MAP.ITEMS, level: lastLevel(), rules: num('steps', 0) ? { matchSteps: num('steps', 0) } : undefined,
          hooks: { room: only(room), match: only(battle), note: only(toast), stale: only(function (v) { L.clash = v; if (L.session) room(L.session.room); }), over: only(function (msg, out) { if (out) forget(); shut(); stop(); L.session = null; home(msg); }), army: army, botArmy: function (n, level, kin) { return root.SnowRivals.army(level, n, TRIBES.open ? kin : TRIBES.ids()); } } });
        } catch (e) { if (!again || i > 9 || !live() || (e.kind !== 'taken' && e.kind !== 'missing')) throw e; node.close(); await new Promise(function (ok) { setTimeout(ok, 1200); }); if (!live()) return; } }
        if (!live()) { S.leave(); return; }
        L.session = S; const now = S.room;
        if (made) now.hide = !L.solo && (veiled() || secret() === now.code);   // 새로고침해 같은 코드로 다시 만든 방은 가린 채로
        if (made) now.anyMap = true; // 방 정보에 함께 실려 모두에게 보인다. 처음에는 아무거나
        if (!L.solo) { address(now); visit(now.code); }
        room(now);
      } catch (e) {
        if (node) node.close();
        if (!live()) return;
        L.session = null;
        if (e.kind === 'device') refused(e.message); else if (e.kind === 'build') differ(code, e.build); else if (!e.kind || e.kind === 'network' || e.kind === 'webrtc') failed(code, e.message); else { if (e.kind === 'missing' && code) visit(code); home(e.message, code); }
      } finally { if (live() && stopWait) stopWait(); }
    }
    // 고를 수 있는 부대: 내가 짠 것이 먼저, 그다음 추천 부대. 고른 것은 choice 에 통째로 들고 있어 다른 창에서 지워도 남는다
    function cards() { return (opt.armies ? opt.armies() : []).concat(PICKS.map(function (p) { return { key: p.id, name: p.name, say: p.say, tribe: p.tribe || 'snow', army: fit(p.slots, p.flag) }; })); }
    // 추천 부대 카드들. now: 고른 것, pick(카드)
    function pickCards(list, now, lock, pick) {
      return list.map(function (p) {
        const b = el('button', { type: 'button', disabled: lock, className: p.army ? '' : 'bad', onclick: function () { pick(p); } }, [el('b', { textContent: p.name }), el('small', { textContent: p.army ? p.say : '안 맞아요: ' + p.why + '. 눌러서 고쳐요' }),
          p.army && opt.unit ? el('span', { className: 'men' }, p.army.slots.map(function (s) { return el('i', {}, [el('img', { src: opt.unit(s.unit), alt: '' }), el('em', { textContent: s.count })]); })) : null]);
        b.setAttribute('aria-pressed', String(!!now && p.key === now.key)); return b;
      });
    }
    // 랜덤은 시작을 누른 뒤에 종족이 나온다. 그때 그 종족의 부대를 고르는 화면을 띄운다
    function army(kin) {
      if (tribe !== 'any') return choice && choice.army;
      const list = cards().filter(function (c) { return c.army && c.tribe === kin; });
      if (!list.length) return null;
      return new Promise(function (ok) {
        const P = L.pick = { kin: kin, list: list, now: list[0], done: false, till: L.session.room.seats.length > 1 ? performance.now() + N.PICK_TIME : 0, take: function () { if (P.done) return; P.done = true; if (L.pick === P) draw(); ok(P.now.army); } };
        draw();
        const t = setInterval(function () {
          if (L.pick !== P || P.done || !P.till) { clearInterval(t); return; }
          const left = Math.max(0, Math.ceil((P.till - performance.now()) / 1000)), e = box.querySelector('.count'); if (e) e.textContent = left + '초';
          if (editing) opt.clock(left);
          if (left > 0) return;
          if (editing) { P.late = true; opt.editEnd(true); } else P.take();   // 짜던 중이면 짜던 부대로 싸운다
        }, 200);
      });
    }
    function draw() {
      const P = L.pick, R = L.session.room, me = L.session.mine, about = TRIBES.find(P.kin) || { name: TRIBES.name(P.kin), say: '', edge: '' };
      const word = function (k) { return k === 'any' ? '랜덤' : TRIBES.name(k); };
      const rest = R.seats.filter(function (s) { return s.id !== me.id; }).map(function (s) { return [s.name, word(s.kin)]; }).concat(R.kin.slice(0, R.size - R.seats.length).map(function (k, i, l) { return ['봇' + (l.length > 1 ? i + 1 : ''), word(k)]; }));
      const go = Object.assign(act('flag', P.done ? '다른 친구를 기다려요' : '이 부대로 싸우기', P.take, 'go'), { id: 'lobby-take', disabled: P.done });
      show('pick', [
        el('div', { className: 'top' }, [title('flag', about.name + '이 나왔어요! 부대를 골라요', 'h1'), P.till && !P.done ? el('strong', { className: 'count', textContent: Math.max(0, Math.ceil((P.till - performance.now()) / 1000)) + '초' }) : null]),
        about.say ? el('p', { className: 'tribe-say', textContent: about.say + '. ' + about.edge }) : null,
        el('div', { className: 'rest' }, [el('b', { textContent: '이번 판의 다른 자리' })].concat(rest.map(function (r) { return el('span', { textContent: r[0] + ' · ' + r[1] }); }))),
        opt.edit && !P.done ? el('div', { className: 'deck' }, [el('h2', { textContent: '추천 부대를 고르거나 직접 짜요' }), btn('직접 짜기', make, 'sub edit')]) : null,
        el('div', { className: 'picks' }, pickCards(P.list, P.now, P.done, function (p) { P.now = p; draw(); })),
        el('div', { className: 'foot' }, [go, btn('나가기', leave, 'sub')])]);
    }
    // 나온 종족의 부대를 직접 짠다. 다 짜면 바로 그 부대로 싸운다
    function make() {
      const P = L.pick; if (editing || !P || P.done) return;
      editing = true; const go = opt.edit(P.now.key, P.kin, P.till ? Math.max(0, Math.ceil((P.till - performance.now()) / 1000)) : null); room(L.session.room);
      go.then(function (how) {
        if (L.pick !== P) return;   // 그 사이 방이 없던 일로 했거나 나갔다
        editing = false; P.list = cards().filter(function (c) { return c.army && c.tribe === P.kin; });
        P.now = (how === 'made' ? null : P.list.find(function (c) { return c.key === P.now.key; })) || P.list[0];
        if (how || P.late) P.take(); else draw();
      });
    }
    function edit(key) {
      const S = L.session; if (editing || !S || !S.mine) return;
      editing = true; const go = opt.edit(key);
      if (S.mine.ready) S.setReady(false); // 짜는 동안에는 준비 전이다
      room(S.room);
      go.then(function (done) { editing = false; if (done === 'made') { choice = null; const made = opt.armies()[0]; if (made) tribe = made.tribe; } if (L.session) room(L.session.room); });
    }
    function shut() { L.pick = null; if (editing) { opt.editEnd(); editing = false; } }

    // ── 방 ──
    function room(R) {
      const S = L.session;
      if (L.held) { L.late = true; return; }   // 솜씨 막대를 끄는 중이다. 놓은 뒤에 그린다
      if (!S || view || !S.mine) return;   // 싸우는 중이거나 결과를 보는 중이면 화면을 바꾸지 않는다
      if (editing && L.pick && !R.picking.length) shut();   // 랜덤 부대를 짜는 사이 방장이 바뀌어 없던 일이 됐다
      if (editing && L.pick) { opt.mates(R.seats.map(function (s) { return { name: s.name, ready: R.picking.indexOf(s.id) < 0, me: s.id === S.mine.id }; })); return; }
      if (editing) { opt.mates(R.seats.map(function (s) { return { name: s.name, ready: s.ready || s.id === R.host, me: s.id === S.mine.id }; })); return; }
      const busy = R.picking.length > 0;
      if (L.pick && !busy) L.pick = null;   // 다 골랐거나 방장이 바뀌어 없던 일이 됐다
      if (L.pick) { draw(); return; }
      if (S.mine.kin !== tribe && !S.asking) { S.setKin(tribe); if (S.host) return; }   // 고른 종족을 방에 알린다. 방장은 알리는 순간 이 화면이 다시 그려진다
      const mine = S.mine, host = S.host, rule = host && !busy && !S.asking, pair = N.paired(R), fit2 = N.sidesFit(R), calm = R.phase === 'lobby' && !busy, left = R.seats.filter(function (s) { return !s.ready && s.id !== R.host; }).length;
      // 색은 이 판의 전투에서 내가 볼 색이다(battle-info.js 의 hue 와 같은 차례): 나, 같은 편, 상대 1·2·3
      let foes = 0; const kindOf = function (team, me) { if (me) return 'me'; if (pair) return team === mine.team ? 'pal' : foes++ % 2 ? 'foe3' : 'foe1'; return 'foe' + (++foes); };
      const art = function (kind, name, bot) { return opt.portrait ? el('img', { className: 'art', src: opt.portrait(kind, name, bot), alt: '' }) : null; };
      const tag = function (kind, name, note, cls) { return el('div', { className: 'tag ' + (cls || '') }, [el('i', { className: kind }), el('b', { className: 'nick', textContent: name }), note ? el('small', { textContent: note }) : null]); };
      // 자리 넷. 방장은 준비가 따로 없고 시작을 누르면 그대로 나간다
      const seats = R.seats.map(function (s) {
        const me = s.id === mine.id, boss = s.id === R.host, kind = kindOf(s.team, me);
        const card = el('div', { className: 'seat' + (me ? ' me' : '') + (s.ready && !boss ? ' set' : '') }, [art(kind, s.name), TRIBES.open ? el('span', { className: 'kin', textContent: s.kin === 'any' ? '랜덤' : TRIBES.name(s.kin) }) : null, tag(kind, s.name, boss ? '방장' : s.ready ? '준비 완료' : '고르는 중', me ? 'mine' : '')]);
        // 2대2: 방장은 누구든, 나머지는 자기만 옮긴다
        if (pair && calm && (host || me) && R.seats.length > 1 /* 사람이 혼자면 옮겨도 짝과 상대가 봇 그대로다 */) card.append(btn('편 바꾸기', function () { S.side(s.id, 1 - s.team); }, 'mini move'));
        // 내보낸 사람은 이 방에 다시 못 들어오므로 한 번 더 눌러야 나간다
        if (rule && calm && !me) { const sure = L.sure === s.id, out = btn(sure ? '정말요?' : '내보내기', function () { if (sure) { L.sure = null; S.kick(s.id); return; } L.sure = s.id; clearTimeout(sureT); sureT = setTimeout(function () { L.sure = null; if (L.session) room(L.session.room); }, 3000); room(S.room); }, 'mini out' + (sure ? ' sure' : '')); out.setAttribute('aria-label', s.name + ' 내보내기'); card.append(out); }
        return card;
      });
      // 컴퓨터 자리: 솜씨는 그 자리에서 고른다. 친구가 들어오면 앞 컴퓨터부터 자리를 내준다
      const nBots = Math.max(0, R.size - R.seats.length), botTeam = pair ? N.botSides(R) : [];
      const bots = Array.from({ length: nBots }, function (_, i) {
        const label = '봇' + (nBots > 1 ? i + 1 : ''), kind = kindOf(botTeam[i], false), at = Math.max(0, LEVELS.findIndex(function (o) { return o[0] === R.bots[i]; })), name = el('small', { textContent: LEVELS[at][1] });
        // 솜씨는 막대 하나로. 끄는 동안에는 이름만 바뀌고, 놓으면 방에 알린다
        const s = el('input', { type: 'range', min: 0, max: LEVELS.length - 1, step: 1, disabled: !rule, oninput: function () { name.textContent = LEVELS[s.value][1]; }, onchange: function () { const v = LEVELS[s.value][0]; keepLevel(v); S.set({ bot: [i, v] }); } });
        s.onpointerdown = function () { if (!s.disabled) L.held = true; };
        s.value = at; s.setAttribute('aria-label', label + ' 솜씨'); s.setAttribute('aria-valuetext', LEVELS[at][1]);
        const off = rule && !pair && R.size > 2 ? btn('×', function () { S.set({ size: R.size - 1 }); }, 'off') : null;
        if (off) off.setAttribute('aria-label', label + ' 빼기');
        // 종족은 방장이 자리마다 고른다. 나머지는 보기만 한다
        const race = TRIBES.open ? el('select', { className: 'race', disabled: !rule, onchange: function () { S.set({ kin: [i, race.value] }); } }, [{ id: 'any', name: '랜덤' }].concat(TRIBES.LIST).map(function (t) { return el('option', { value: t.id, textContent: t.name }); })) : null;
        if (race) { race.value = R.kin[i]; race.setAttribute('aria-label', label + ' 종족'); }
        const breed = TRIBES.LIST.find(function (t) { return t.id === R.kin[i]; });
        return el('div', { className: 'seat bot' + (breed ? '' : ' any') }, [off, art(kind, '', breed ? breed.face : 'thrower'), race, el('div', { className: 'tag' }, [el('i', { className: kind }), el('b', { className: 'nick', textContent: label }), s, name])]);
      });
      if (!pair) {
        seats.push.apply(seats, bots);
        for (let i = R.size; i < N.MAX; i++) seats.push(rule ? act('plus', '봇', function () { S.set({ size: R.size + 1 }); }, 'seat none') : el('div', { className: 'seat none', textContent: '빈자리' }));
      }
      const side = function (t) {
        const l = seats.filter(function (e, i) { return R.seats[i].team === t; });
        l.push.apply(l, bots.filter(function (e, i) { return botTeam[i] === t; }));
        return el('div', { className: 'side' + (mine.team === t ? ' mine' : '') }, [el('h3', { textContent: (mine.team === t ? '우리 편' : '상대 편') })].concat(l));
      };
      const all = cards().filter(function (p) { return p.tribe === tribe; });
      if (tribe !== 'any' && (!mine.ready || !choice)) choice = (choice && all.find(function (p) { return p.key === choice.key && p.army; })) || all.find(function (p) { return p.army; });
      const lock = (mine.ready && !host) || busy;
      const tribeRow = TRIBES.open ? el('div', { className: 'seg tribes', id: 'lobby-tribe' }, TRIBES.LIST.concat({ id: 'any', name: '랜덤' }).map(function (t) {
        const b = btn(t.name, function () { tribe = t.id; choice = null; room(L.session.room); }); b.disabled = lock; b.setAttribute('aria-pressed', String(t.id === tribe)); return b;
      })) : null, about = TRIBES.LIST.find(function (t) { return t.id === tribe; });
      const tribeSay = TRIBES.open ? el('p', { className: 'tribe-say', textContent: about ? about.say + '. ' + about.edge : '경기를 시작하면 종족이 나오고, 그때 부대를 골라요. 넷이 싸우면 아무도 안 고른 종족부터 나와요' + (TRIBES.human ? '. 인간은 랜덤에서만 나와요' : '') }) : null;
      const pickRow = pickCards(all, choice, lock, function (p) { if (!p.army) { edit(p.key); return; } choice = p; room(L.session.room); });
      // 둘 가운데 하나를 고르는 단추. 방장만 누른다
      const seg = function (id, list, value) { const e = el('div', { className: 'seg', id: id }, list.map(function (o) { const b = btn(o[1], function () { S.set(o[0]); }); b.disabled = !rule; b.setAttribute('aria-pressed', String(o[2] === value)); return b; })); return e; };
      const maps = MAP.listFor(N.mapsFor(R.size, pair)).map(function (o) {
        const b = el('button', { type: 'button', disabled: !rule, innerHTML: MAP.pic(o.id) + '<span>' + o.name + '</span>', onclick: function () { S.room.anyMap = o.id === MAP.ANY; S.set(S.room.anyMap ? {} : { map: o.id }); } });
        b.setAttribute('aria-pressed', String(o.id === (R.anyMap ? MAP.ANY : R.map))); b.setAttribute('aria-label', o.name + '. ' + o.say); return b;
      });
      const noPhone = dev === 'phone' && !opt.phoneBattle, can = host && calm && !S.asking && !left && fit2 && !noPhone;
      const start = host ? Object.assign(act('flag', '경기 시작', function () {
        start.disabled = true; S.setReady(true);
        if (S.room.anyMap) { const l = N.mapsFor(S.room.size, N.paired(S.room)); S.set({ map: l[Math.floor(Math.random() * l.length)].id }); }
        S.start().then(function () { if (!view && L.session) room(L.session.room); });
      }, 'go'), { disabled: !can, id: 'lobby-start' }) : Object.assign(btn(mine.ready ? '준비 취소' : '준비 완료', function () { S.setReady(!mine.ready); }, mine.ready ? 'go ok' : 'go'), { id: 'lobby-ready', disabled: busy });
      const say = noPhone ? '휴대폰 전투는 아직 만드는 중이에요' : busy ? '랜덤을 고른 친구가 부대를 정하는 중이에요. 다 정하면 시작돼요' : !calm ? '친구들이 아직 싸우는 중이에요' : !fit2 ? '한 편에 두 명씩이어야 시작해요. 편을 바꿔 주세요' : host ? (left ? '친구 ' + left + '명이 부대를 고르는 중이에요' : R.seats.length > 1 ? '모두 준비됐어요!' : L.solo ? '함께 싸울 봇과 솜씨를 정하고 시작하세요' : '링크를 보내 친구를 불러요. 친구가 오면 봇이 자리를 비켜 줘요') : mine.ready ? '방장이 시작하기를 기다려요' : '부대를 고르고 준비를 눌러요';
      show('room', [clash(R),
        el('div', { className: 'top' }, [
          title('flag', '게임 대기실', 'h1'),
          R.size === N.MAX ? seg('lobby-pair', [[{ pair: false }, '각자 싸우기', false], [{ pair: true }, '2대2', true]], pair) : null,
          L.solo ? null : el('div', { className: 'ticket' }, [el('div', {}, [el('small', { textContent: '접속 코드' }), el('strong', { className: 'code', textContent: R.hide ? '••••' : R.code, ariaLabel: R.hide ? '가려진 접속 코드' : null })]), act('copy', '초대 링크 복사', share, 'sub invite')])]),
        el('p', { className: 'say' + (fit2 ? '' : ' bad'), textContent: say }),
        pair ? el('div', { className: 'sides' }, [side(mine.team), el('b', { className: 'vs', textContent: 'VS' }), side(1 - mine.team)]) : el('div', { className: 'seats' }, seats),
        el('div', { className: 'two' }, [
          el('section', {}, [
            el('div', { className: 'deck' }, [el('h2', { textContent: '내 부대' }), L.solo ? null : el('small', { textContent: '친구에게는 종족만 보여요' }), opt.edit && tribe !== 'any' && !busy ? btn('직접 짜기', function () { edit(choice.key); }, 'sub edit') : null]),
            tribeRow, tribeSay, el('div', { className: 'picks' }, pickRow)]),
          el('section', {}, [
            el('div', { className: 'deck' }, [el('h2', { textContent: '맵' }), host ? null : el('small', { textContent: '방장이 골라요' })]),
            el('div', { className: 'maps' + (maps.length < 5 ? ' few' : '') }, maps),
            dev === 'pc' ? el('div', { className: 'gift' }, [el('span', { textContent: '하늘 선물' }), seg('lobby-items', [[{ items: true }, '켬', true], [{ items: false }, '끔', false]], R.items)]) : null])]), // 휴대폰 전투 화면은 아직 선물을 그리지 않는다
        el('div', { className: 'foot' }, [start, btn('나가기', leave, 'sub')])
      ]);
    }
    // 방장: 판본이 다른 친구를 돌려보낸 뒤 방 위에 남겨 두는 알림. 그 친구가 들어오거나 닫으면 없어진다
    function clash(R) {
      const c = L.clash; if (!c) return null;
      if (R.seats.some(function (s) { return s.name === c.name && s.id !== R.host; })) { L.clash = null; return null; }
      const who = c.name + N.tail(c.name), mine = c.who !== 'them', b = el('div', { className: 'clash' }, [
        el('div', {}, [el('b', { textContent: '친구와 게임 판본이 달라요' }), el('span', { textContent: c.who === 'me' ? '내 게임이 옛 판이라 ' + who + '이 못 들어왔어요. 새로고침하면 맞춰져요. 방 코드는 그대로예요.' : mine ? who + '이 못 들어왔어요. 둘 다 새로고침하면 맞춰져요. 방 코드는 그대로예요.' : who + '의 게임이 옛 판이라 못 들어왔어요. 친구에게 새로고침한 뒤 다시 들어오라고 해 주세요.' })]),
        mine ? btn('새로고침', function () { reopen(R.code, R.seats.length > 1 ? 'moved' : 'host'); }, 'go') : null, btn('닫기', function () { L.clash = null; room(L.session.room); })]);
      b.setAttribute('role', 'alert'); return b;
    }
    function share() {
      N.copy(N.homeUrl(L.session.room.code, isLocal, L.session.room.hide)).then(function (ok) { toast(ok ? '링크를 복사했어요' : L.session.room.hide ? '복사하지 못했어요. 한 번 더 눌러 주세요' : '복사하지 못했어요. 주소창의 주소를 보내 주세요'); });
    }
    function leave() { const S = L.session; L.session = null; L.clash = null; shut(); stop(); if (S) S.leave(); forget(); home(); }

    // ── 전투 ──
    function stop() { if (view && view.stop) view.stop(); view = null; L.match = null; }
    function battle(m) {
      shut(); stop(); L.match = m; L.screen = 'battle';
      const stage = el('div', { className: 'play' });
      box.replaceChildren(stage);
      // 첫 장면을 그리는 동안 느린 컴퓨터는 한참 멈춘다. 그 장면이 나온 뒤에 다 열었다고 알려야 방장이 기다려 준다. 안 보이는 창은 장면을 안 그리므로 시간으로도 넘어간다
      m.ready = function () {
        let told = false; const tell = function () { if (told) return; told = true; if (L.session && L.match === m) L.session.loaded(); };
        requestAnimationFrame(function () { requestAnimationFrame(tell); }); setTimeout(tell, document.hidden ? 0 : 2000);
      };
      m.leave = leave;
      view = { stop: null };
      view = opt.play(stage, m, function () { stop(); if (L.session) room(L.session.room); }, L.solo) || view;
    }

    // 놓은 값이 방에 전해진 뒤에 미뤄 둔 그리기를 한다
    const drop = function () { if (L.held) setTimeout(function () { L.held = false; if (L.late) { L.late = false; if (L.session) room(L.session.room); } }); };
    for (const k of ['pointerup', 'pointercancel', 'blur']) root.addEventListener(k, drop);
    // 가린 방의 초대 링크로 왔다. 코드를 주소창에서 바로 빼고 이 창에만 적어 둔다
    if (q.get('hide') === '1') { const c = N.readCode(q.get('room'), dev); if (c) try { sessionStorage.setItem(HIDE, c); q.delete('room'); } catch (e) { /* 못 적으면 코드가 보여도 들어갈 수는 있게 둔다 */ } q.delete('hide'); history.replaceState(null, '', url); }
    root.addEventListener('pagehide', function () { if (L.session) L.session.leave(); });
    back();
    return L;
  }
  root.SnowLobby = { mount: mount, PICKS: PICKS };
})(window);
