// 옛 파일과 새 파일이 섞였는지 본다. 섞였으면 그 파일만 새로 받아 한 번만 다시 열고, 그래도 섞였으면 알린다.
// battle.html 에서 맨 마지막에 읽는다. 컴퓨터에서 바로 연 것(file://)은 섞일 수 없어 보지 않고, 개발용 주소(localhost)에서는 적어만 둔다.
(function (root) {
  'use strict';
  const V = root.SnowVersion, KEY = 'jury-snow-fresh', G = root.SnowGame;
  if (!V || !/^http/.test(location.protocol)) return;
  const home = new URL('../', location.href), dev = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // tools/stamp.cjs 의 셈과 같아야 한다
  function sum(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
  const tags = Array.from(document.querySelectorAll('script[src],link[rel=stylesheet]')).map(function (e) { return new URL(e.src || e.href); });
  const pathOf = function (u) { return u.pathname.slice(home.pathname.length); };

  // 방금 불러온 것과 같은 사본(브라우저가 갖고 있는 것)을 읽어 도장과 견준다. 못 읽은 것은 섞였다고 보지 않는다
  async function look() {
    const bad = tags.filter(function (u) { return u.searchParams.get('v') !== V.name; });
    await Promise.all(tags.map(async function (u) {
      const want = V.files[pathOf(u)];
      if (!want || bad.indexOf(u) >= 0) return;
      try { const r = await fetch(u.href, { cache: 'force-cache' }); if (r.ok && sum(await r.text()) !== want) bad.push(u); } catch (e) { /* 인터넷이 끊긴 것이다 */ }
    }));
    return bad;
  }
  const busy = function () { return !!G && (G.playing || !!(G.lobby && G.lobby.session)); };
  function tell() {
    if (busy()) { setTimeout(tell, 2000); return; }   // 싸우는 화면은 가리지 않는다
    const e = document.createElement('div'), b = document.createElement('button');
    e.id = 'mixed'; e.setAttribute('role', 'alert'); e.textContent = '새 판이 올라오는 중이라 게임 파일이 섞였어요. 1분쯤 뒤에 새로고침해 주세요. ';
    e.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:60;background:#1d2a4d;color:#fff;border-radius:14px;padding:10px 12px 10px 18px;font-weight:700;max-width:calc(100% - 32px);box-sizing:border-box;word-break:keep-all';
    b.type = 'button'; b.textContent = '새로고침'; b.style.cssText = 'font:inherit;border:0;border-radius:10px;padding:6px 14px;margin-left:6px;background:#ffc58f;color:#1d2a4d;cursor:pointer';
    b.onclick = function () { try { sessionStorage.removeItem(KEY); } catch (x) { /* 못 지우면 그냥 연다 */ } location.reload(); };
    e.append(b); document.body.append(e);
  }
  async function check() {
    const bad = await look();
    if (!bad.length) { try { sessionStorage.removeItem(KEY); } catch (e) { /* 적어 둔 것도 없다 */ } return; }
    const names = bad.map(pathOf).join(', ');
    if (dev) { console.info('판본 도장(' + V.name + ')과 다른 파일: ' + names); return; }
    V.mixed = true;   // 이 상태로는 친구와 겨룰 수 없다(lobby.js)
    console.warn('게임 파일의 판본이 섞였습니다(' + V.name + '): ' + names);
    let first = false;
    try { first = !sessionStorage.getItem(KEY); if (first) sessionStorage.setItem(KEY, V.name); } catch (e) { /* 적어 둘 수 없으면 끝없이 열 수 있으니 다시 열지 않는다 */ }
    if (!first || busy()) { tell(); return; }
    await Promise.all([location.pathname].concat(bad.map(function (u) { return u.href; })).map(function (u) { return fetch(u, { cache: 'reload' }).catch(function () { /* 다시 열 때 또 받는다 */ }); }));
    if (busy()) { tell(); return; }
    location.reload();
  }
  if (document.readyState === 'complete') check(); else root.addEventListener('load', check);
})(window);
