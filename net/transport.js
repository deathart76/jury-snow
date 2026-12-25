// 전송 계층. 둘 다 같은 모양이라 갈아 끼운다.
//   const node = await SnowNet.transports.local() 또는 .peer()
//   node.addr                     내 주소(방장이 나갔을 때 남은 사람끼리 다시 붙는 데 쓴다)
//   await node.claim(code)        이 코드로 오는 연결도 받는다. 이미 쓰는 코드면 { kind: 'taken' } 오류
//   const link = await node.dial(코드 또는 주소)   못 찾으면 { kind: 'missing' } 오류
//   node.onLink = (link) => {}    들어온 연결
//   link.send(값) · link.onData = (값) => {} · link.onClose = () => {} · link.close()
// 순서대로, 빠짐없이 온다고 본다. 조용히 사라진 상대는 여기서 모른다(session.js 가 소식이 끊긴 시간으로 안다).
(function (N) {
  'use strict';
  const fault = function (kind, message) { const e = new Error(message); e.kind = kind; return e; };
  const NO_ROOM = '그 코드로 열린 방을 찾지 못했어요. 코드를 다시 확인해 주세요.';

  // ── (가) 같은 컴퓨터의 창끼리: BroadcastChannel ──
  async function local() {
    const bus = new BroadcastChannel('jury-snow-v1'), names = new Set(), links = new Map(), waits = new Map();
    const addr = 'w-' + N.newId();
    names.add(addr);
    const node = { addr: addr, onLink: null, claim: claim, dial: dial, close: close };
    function makeLink(id) {
      const link = { onData: null, onClose: null,
        send: function (v) { if (links.has(id)) bus.postMessage({ t: 'data', link: id, from: addr, text: JSON.stringify(v) }); },
        close: function () { if (!links.has(id)) return; links.delete(id); bus.postMessage({ t: 'bye', link: id, from: addr }); } };
      links.set(id, link);
      return link;
    }
    bus.onmessage = function (e) {
      const m = e.data;
      if (m.t === 'who' && names.has(m.name)) return bus.postMessage({ t: 'here', ask: m.ask });
      if (m.t === 'dial' && names.has(m.name)) {
        if (!node.onLink) return;
        const link = makeLink(m.link);
        bus.postMessage({ t: 'here', ask: m.link });
        node.onLink(link);
        return;
      }
      if (m.t === 'here' && waits.has(m.ask)) { waits.get(m.ask)(true); waits.delete(m.ask); return; }
      const link = m.link && m.from !== addr && links.get(m.link);
      if (!link) return;
      if (m.t === 'data' && link.onData) link.onData(JSON.parse(m.text));
      if (m.t === 'bye') { links.delete(m.link); if (link.onClose) link.onClose(); }
    };
    function ask(id, msg, ms) {
      return new Promise(function (done) { waits.set(id, done); bus.postMessage(msg); setTimeout(function () { if (waits.delete(id)) done(false); }, ms); });
    }
    async function claim(code) {
      const id = N.newId();
      if (await ask(id, { t: 'who', name: code, ask: id }, 250)) throw fault('taken', '이미 쓰는 코드예요');
      names.add(code);
    }
    async function dial(name) {
      const id = N.newId(), link = makeLink(id);
      if (await ask(id, { t: 'dial', name: name, link: id }, 1500)) return link;
      links.delete(id);
      throw fault('missing', NO_ROOM);
    }
    function close() { for (const l of Array.from(links.values())) l.close(); names.clear(); setTimeout(function () { bus.close(); }, 50); }
    window.addEventListener('pagehide', close);
    return node;
  }

  // ── (나) 인터넷: PeerJS. 서로를 찾는 데만 공용 중개 서버를 쓰고, 그다음은 직접 붙는다 ──
  const PREFIX = 'jury-snow-v1-', HERE = document.currentScript ? document.currentScript.src : '';
  const SAY = {
    'browser-incompatible': '이 브라우저에서는 친구와 연결할 수 없어요. 최신 브라우저로 열어 주세요.',
    network: '연결을 맺어 주는 서버에 닿지 못했어요. 인터넷을 확인해 주세요.',
    webrtc: '두 컴퓨터 사이에 길을 열지 못했어요.'
  };
  function script() {
    if (window.Peer) return Promise.resolve();
    return new Promise(function (ok, no) {
      const s = document.createElement('script');
      s.src = new URL('vendor/peerjs.min.js' + new URL(HERE).search, HERE).href;
      s.onload = ok; s.onerror = function () { no(fault('network', '통신 파일을 읽지 못했어요. 새로고침해 주세요.')); };
      document.head.append(s);
    });
  }
  // jury-run 과 같은 방식: PeerJS 기본값에서 이미 닫힌 무료 TURN 을 빼고, Worker 주소가 있으면 그쪽 값을 쓴다
  async function ice() {
    const base = window.peerjs && window.peerjs.util && window.peerjs.util.defaultConfig;
    if (!base || !Array.isArray(base.iceServers)) return undefined;
    const stun = Object.assign({}, base, { iceServers: base.iceServers.filter(function (s) { return !String([].concat(s.urls)[0]).startsWith('turn'); }) });
    if (!N.config || !N.config.iceUrl) return stun;
    const stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, 3000);
    try {
      const got = await (await fetch(N.config.iceUrl, { cache: 'no-store', signal: stop.signal })).json();
      return Array.isArray(got.iceServers) && got.iceServers.length ? Object.assign({}, base, { iceServers: got.iceServers }) : stun;
    } catch (e) { return stun; } finally { clearTimeout(t); }
  }
  async function peer() {
    await script();
    const config = await ice(), peers = [], dials = new Map();
    let closed = false;
    const addr = 'g-' + N.newId(), node = { addr: addr, onLink: null, claim: claim, dial: dial, close: close };
    // 이름 하나마다 Peer 하나. 방장은 자기 주소와 방 코드 둘을 연다
    function register(name) {
      return new Promise(function (ok, no) {
        const p = new window.Peer(PREFIX + name, config ? { debug: 0, config: config } : { debug: 0 });
        let up = false;
        const t = setTimeout(function () { if (!up) { p.destroy(); no(fault('network', SAY.network)); } }, 15000);
        p.on('open', function () { if (up) return; up = true; clearTimeout(t); peers.push(p); ok(p); });
        p.on('connection', function (c) { const link = wrap(c); c.on('open', function () { if (node.onLink && !closed) node.onLink(link); else c.close(); }); });
        // 중개 서버와만 끊긴 것이다. 이미 붙은 사람과는 계속되고, 새 사람을 받으려고 다시 붙는다
        p.on('disconnected', function () { if (up && !closed) setTimeout(function () { if (!closed && !p.destroyed && p.disconnected) p.reconnect(); }, 3000); });
        p.on('error', function (e) {
          if (e.type === 'peer-unavailable') { for (const [k, d] of dials) if (String(e.message).includes(k)) d.no(fault('missing', NO_ROOM)); return; }
          if (up) return;
          clearTimeout(t); p.destroy();
          no(e.type === 'unavailable-id' ? fault('taken', '이미 쓰는 코드예요') : fault('network', SAY[e.type] || SAY.network));
        });
      });
    }
    function wrap(c) {
      let gone = false;
      const link = { onData: null, onClose: null,
        // 글로 바꿔 보낸다. 좌표(배정밀도 수)가 방장과 참가자에서 한 비트도 달라지지 않게
        send: function (v) { if (c.open) c.send(JSON.stringify(v)); },
        close: function () { gone = true; setTimeout(function () { c.close(); }, 200); } };   // 마지막 말이 나갈 틈
      c.on('data', function (text) { if (gone || typeof text !== 'string' || !link.onData) return; let v; try { v = JSON.parse(text); } catch (e) { return; } link.onData(v); });
      const lost = function () { if (gone) return; gone = true; if (link.onClose) link.onClose(); };
      c.on('close', lost); c.on('error', lost);
      return link;
    }
    const mine = await register(addr);
    async function claim(code) { await register(code); }
    function dial(name) {
      return new Promise(function (ok, no) {
        const id = PREFIX + name, c = mine.connect(id, { reliable: true, serialization: 'binary' });
        if (!c) return no(fault('network', SAY.network));
        const link = wrap(c), end = function (f, v) { clearTimeout(t); dials.delete(id); f(v); };
        const t = setTimeout(function () { c.close(); end(no, fault('webrtc', SAY.webrtc)); }, 30000);
        dials.set(id, { no: function (e) { end(no, e); } });
        c.on('open', function () { end(ok, link); });
        c.on('error', function () { end(no, fault('webrtc', SAY.webrtc)); });
      });
    }
    function close() { closed = true; for (const p of peers) p.destroy(); }
    window.addEventListener('pagehide', close);
    return node;
  }

  // 시험용: 보내는 쪽에서 늦춘다. 흔들려도 순서는 지킨다(순서를 지키는 채널과 같게)
  function lag(node, ms, jitter) {
    const slow = function (link) {
      const send = link.send, line = []; let last = 0;
      link.send = function (v) {
        const now = performance.now(), at = Math.max(last, now + ms + Math.random() * jitter);
        last = at; line.push(JSON.stringify(v));
        setTimeout(function () { send(JSON.parse(line.shift())); }, at - now);   // 타이머끼리는 앞뒤가 바뀔 수 있어, 늘 줄의 맨 앞 것을 보낸다
      };
      return link;
    };
    const dial = node.dial; let hook = null;
    node.dial = async function (name) { return slow(await dial(name)); };
    Object.defineProperty(node, 'onLink', { get: function () { return hook && function (link) { hook(slow(link)); }; }, set: function (f) { hook = f; } });
    return node;
  }

  N.transports = { local: local, peer: peer, lag: lag };
})(window.SnowNet = window.SnowNet || {});
