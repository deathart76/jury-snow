// 방에 관한 순수한 규칙: 기기 종류, 방 코드, 이름, 부대와 명령 검사, 방 정보. 통신도 화면도 모른다.
(function (N) {
  'use strict';
  const VERSION = 6, MAX = 4, LEVELS = ['easy', 'normal', 'hard']; // LEVELS: 컴퓨터 자리에서 고를 수 있는 솜씨
  // 코드의 첫 글자가 기기 종류다. 그래서 PC 방과 휴대폰 방의 코드는 겹치지 않는다
  const KIND = { pc: 'P', phone: 'M' };

  // 판본을 모르던 때(v22)의 battle.html 이 남아 있는데 이 파일만 새로 온 경우다. 한 번만 새로 연다
  if (!window.SnowVersion && /^http/.test(location.protocol) && /battle\.html$/.test(location.pathname)) {
    try { if (!sessionStorage.getItem('jury-snow-old')) { sessionStorage.setItem('jury-snow-old', '1'); location.reload(); } } catch (e) { /* 적어 둘 수 없으면 다시 열지 않는다. 방에 들어갈 때 막힌다 */ }
  }

  // 휴대폰과 태블릿은 phone, 터치가 되는 노트북은 pc(brief.md "방도 따로"). 주소가 아니라 기기 자체를 본다
  function device() {
    const ua = navigator.userAgent, pad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;   // 아이패드는 Mac 이라고 말한다
    if (pad || /Android|iPhone|iPad|iPod/.test(ua)) return 'phone';
    return matchMedia('(any-pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches ? 'phone' : 'pc';
  }
  // 보낼 주소: 발행한 곳의 맨 앞(짧고, 미리 보기 그림이 붙는다). 맨 앞이 없는 file:// 에서는 지금 화면의 주소다
  // hide: 코드를 가린 방. 받은 사람의 첫 화면에서도 가린다
  function homeUrl(room, local, hide) {
    const u = new URL(location.href); if (/^http/.test(u.protocol)) u.pathname = u.pathname.replace(/view\/battle\.html$/, '');
    u.search = u.hash = ''; if (room) { u.searchParams.set('room', room); u.searchParams.set('invite', '1'); } if (room && hide) u.searchParams.set('hide', '1'); if (local) u.searchParams.set('net', 'local'); return u.href;
  }
  // 글을 복사한다. 새 방식이 막힌 브라우저에서는 옛 방식으로 → Promise<됐나>
  function copy(text) {
    const old = function () { const e = document.createElement('textarea'); e.value = text; e.style.cssText = 'position:fixed;opacity:0'; document.body.append(e); e.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) { /* 못 하면 못 했다고 알린다 */ } e.remove(); return ok; };
    if (!navigator.clipboard) return Promise.resolve(old());
    return navigator.clipboard.writeText(text).then(function () { return true; }, old);
  }
  function refuse(host) { return host === 'phone' ? '휴대폰에서 만든 방이에요. 휴대폰으로 열어 주세요' : 'PC 에서 만든 방이에요. PC 로 열어 주세요'; }

  function newCode(dev) { return KIND[dev] + String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0'); }
  // 사람이 친 코드를 다듬는다. 숫자 네 자리만 쳤으면 내 기기의 방으로 본다. 틀리면 ''
  function readCode(text, dev) {
    const s = String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (/^\d{4}$/.test(s)) return KIND[dev] + s;
    return /^[PM]\d{4}$/.test(s) ? s : '';
  }
  function codeDevice(code) { return code[0] === KIND.phone ? 'phone' : 'pc'; }
  function cleanName(v) { return typeof v === 'string' ? v.replace(/[\u0000-\u001f<>&"]/g, '').trim().slice(0, 10) : ''; }
  // 이름 뒤에 붙일 말. 이름이 '님'으로 끝나면 겹쳐 붙이지 않는다
  function tail(name) { return /님$/.test(name) ? '' : ' 님'; }

  // ── 편(2대2). 네 사람 방에서만 쓴다. 방 정보의 pair 와 자리의 team(0 또는 1) ──
  function paired(R) { return R.size === 4 && R.pair === true; }
  function onSide(seats, team) { return seats.filter(function (s) { return s.team === team; }).length; }
  function emptier(seats) { return onSide(seats, 1) < onSide(seats, 0) ? 1 : 0; }
  // 한 편에 셋이 모이면 시작할 수 없다. 모자란 자리는 컴퓨터가 채운다
  function sidesFit(R) { return !paired(R) || (onSide(R.seats, 0) <= 2 && onSide(R.seats, 1) <= 2); }
  const KIN = ['any', 'snow', 'sprout', 'fire'];   // 컴퓨터의 종족. any 는 랜덤
  // 컴퓨터마다 나올 수 있는 종족들. 랜덤은 넷이 싸울 때 아직 아무도 안 고른 종족부터 나온다. taken: 사람들과 정해진 컴퓨터의 종족
  function kinPool(kin, taken, size) {
    if (kin !== 'any') return [kin];
    const picks = KIN.slice(1), all = humanOpen() ? picks.concat('human') : picks;
    if (size !== 4) return all;   // 둘·셋 싸움은 종족마다 같은 확률
    const free = picks.filter(function (t) { return taken.indexOf(t) < 0; });
    return free.length ? free : humanOpen() ? ['human'] : all;   // 셋이 다 찼으면 인간
  }
  // 인간은 고르는 목록에 없고 랜덤으로만 나온다. 공개된 병종이 하나라도 있으면 열린다
  function humanOpen() { const l = window.SnowUnits.all().filter(function (u) { return u.tribe === 'human'; }); return l.some(function (u) { return !u.draft; }); }
  // 이름 영웅(docs/rts/human-names.md): 이름은 looks.js 와 같은 함수로 읽는다(앞뒤 공백, 풀어 쓴 한글). 해당이 없으면 ''
  const PERSONA = { '우주리': 'uju', '단미': 'danmi', '베지': 'beji', '삭비': 'sakbi', '토랴몽': 'tory', '김앗씨': 'kim' };
  function persona(name) { const L = window.SnowLooks, key = L ? L.lookFor(name).name : ''; return Object.prototype.hasOwnProperty.call(PERSONA, key) ? PERSONA[key] : ''; }
  function readSides(R) { R.pair = R.pair === true; R.items = R.items === true; R.hide = R.hide === true; R.picking = Array.isArray(R.picking) ? R.picking.map(String) : []; R.bots = [0, 1, 2].map(function (i) { const v = Array.isArray(R.bots) && R.bots[i]; return LEVELS.indexOf(v) >= 0 ? v : 'normal'; }); R.kin = [0, 1, 2].map(function (i) { const v = Array.isArray(R.kin) && R.kin[i]; return KIN.indexOf(v) >= 0 ? v : 'any'; }); for (const s of R.seats) { s.team = s.team === 1 ? 1 : 0; s.kin = KIN.indexOf(s.kin) >= 0 ? s.kin : 'snow'; } return R; }   // 받은 방 정보
  // 사람 수(와 2대2 인지)에 맞는 맵들. 둘이면 1대1 맵, 셋 넷이면 MANY 에서
  function mapsFor(size, pair) { const M = window.SnowMaps; return size < 3 ? M.MAPS : M.MANY.filter(function (m) { return m.players.indexOf(size) >= 0 && (!pair || m.teams); }); }
  function mapFits(id, size, pair) { return mapsFor(size, pair).some(function (m) { return m.id === id; }); }
  // 받은 시작 정보의 편이 맞는지. 문제가 있으면 설명하는 글, 없으면 ''
  function sidesTrouble(cfg) {
    if (!cfg || !Array.isArray(cfg.players) || cfg.players.length < 2 || cfg.players.length > MAX) return '시작 정보를 읽지 못했어요';
    if (cfg.pair !== true) return cfg.pair === undefined && cfg.players.every(function (p) { return p.team === undefined; }) ? '' : '편을 읽지 못했어요';
    return cfg.players.length === 4 && onSide(cfg.players, 0) === 2 && onSide(cfg.players, 1) === 2 ? '' : '편이 두 명씩이 아니에요';
  }
  // 컴퓨터가 앉을 편. 시작할 때(session.js)와 대기실의 그림이 같은 차례로 정한다
  function botSides(R) { const l = R.seats.map(function (s) { return { team: s.team }; }), out = []; while (l.length < R.size) { const t = emptier(l); out.push(t); l.push({ team: t }); } return out; }
  function mapTrouble(cfg) { return mapFits(cfg.map, cfg.players.length, cfg.pair === true) ? '' : '사람 수에 맞지 않는 맵이에요'; }
  // 이 브라우저의 표. 내보낸 사람이 같은 방에 다시 들어오는 것을 막는 데만 쓴다. 뜻 없는 난수라 사람을 알 수 없다
  function machine() { try { let v = localStorage.getItem('jury-snow-machine'); if (!v) localStorage.setItem('jury-snow-machine', v = newId()); return v; } catch (e) { return ''; } }
  function newId() { return Array.from(crypto.getRandomValues(new Uint32Array(3)), function (n) { return n.toString(36); }).join(''); }

  // 받은 부대에서 아는 칸만 옮겨 담는다. 시험용 항목(reserve, positions 등)은 버린다
  function cleanArmy(a) {
    if (!a || !Array.isArray(a.slots)) return null;
    const out = { slots: a.slots.slice(0, 10).map(function (s) {
      const q = { unit: String(s && s.unit), count: s && s.count };
      for (const k of ['skills', 'auto', 'runes']) if (s && Array.isArray(s[k])) q[k] = s[k].slice(0, 6).map(function (v) { return v === null ? null : String(v); });   // 룬의 빈자리는 null
      return q;
    }) };
    if (a.buff && a.buff.tier) out.buff = { kind: ['strong', 'tough'].indexOf(a.buff.kind) >= 0 ? a.buff.kind : 'both', tier: a.buff.tier };
    const f = a.faction;   // 진영: 큰 것 하나와 작은 것 둘까지
    if (f && typeof f === 'object') out.faction = { big: f.big ? String(f.big) : null, small: (Array.isArray(f.small) ? f.small : []).slice(0, 4).map(String) };
    out.tribe = ['sprout', 'fire', 'human'].indexOf(a.tribe) >= 0 ? a.tribe : 'snow';   // 늘 적어야 엔진이 다른 진영의 병종이 섞였는지 본다
    return window.SnowBattle.modernArmy(out);
  }
  // 문제가 있으면 설명하는 글, 없으면 ''
  function armyTrouble(a) {
    if (!a || !a.slots.length) return '부대를 받지 못했어요';
    if (a.slots.some(function (s) { const u = window.SnowUnits.all().find(function (q) { return q.id === s.unit; }); return u && u.draft; })) return '아직 나오지 않은 병종이 있어요';
    if (a.slots.some(function (s) { const u = window.SnowUnits.all().find(function (q) { return q.id === s.unit; }); return u && u.seat; })) return '이름 영웅은 이름으로만 나와요';   // 부대에는 늘 그 자리의 병종(seat)으로 적는다
    if (a.slots.some(function (s) { const u = window.SnowUnits.all().find(function (q) { return q.id === s.unit; }); return u && (u.runes || []).some(function (r) { return r.draft && (s.runes || []).indexOf(r.id) >= 0; }); })) return '아직 나오지 않은 룬이 있어요';
    try { const why = window.SnowBattle.checkArmy(a); if (!why) window.SnowBattle.create({ players: [a, a], events: false }); return why; } catch (e) { return '부대를 읽지 못했어요'; }
  }

  // core/battle.js 의 runCommand 에 새 명령이 생기면 아래 표에도 넣어야 한다(표에 없으면 버리고 경고를 남긴다).
  // 명령은 모두의 계산에 그대로 들어가므로, 아는 모양과 유한한 수만 통과시킨다
  const SPOT = { move: 1, amove: 1, patrol: 1, skill: 1 }, BARE = { stop: 1, hold: 1, spread: 1, gather: 1, autoSkill: 1, reserve: 1, attack: 1, follow: 1, drive: 1 };
  const has = function (o, k) { return typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k); };   // 'constructor' 처럼 모든 객체에 있는 이름은 명령이 아니다
  const near = function (v, m) { return Number.isFinite(v) ? Math.max(-m, Math.min(m, v)) : null; };
  function cleanCommand(c) {
    if (!c || typeof c !== 'object' || (!has(SPOT, c.type) && !has(BARE, c.type))) return null;
    const o = { type: c.type };
    for (const k of ['units', 'slots']) if (c[k] !== undefined) { if (!Array.isArray(c[k])) return null; o[k] = c[k].slice(0, 80).filter(Number.isInteger); }
    for (const k of ['target', 'wall', 'slot']) if (c[k] !== undefined && c[k] !== null) { if (!Number.isInteger(c[k])) return null; o[k] = c[k]; }
    for (const k of ['x', 'y', 'dx', 'dy']) if (c[k] !== undefined) { o[k] = near(c[k], 1000); if (o[k] === null) return null; }
    if (SPOT[c.type] && (o.x === undefined || o.y === undefined)) { if (c.type !== 'skill') return null; o.x = o.y = 0; }   // 자리가 필요 없는 스킬
    if (c.type === 'drive' && (o.dx === undefined || o.dy === undefined)) return null;
    if (c.type === 'attack' && o.target === undefined && o.wall === undefined) return null;
    if (c.type === 'follow' && o.target === undefined) return null;
    if (typeof c.skill === 'string') o.skill = c.skill.slice(0, 40);
    if (c.queue === true) o.queue = true;
    if (c.type === 'autoSkill') o.on = c.on === true;
    return o;
  }

  // 규칙과 수치가 같은 판본인지. 새로고침을 안 한 사람이 섞이면 계산이 어긋나므로 들어올 때 막는다
  function build() {
    const text = JSON.stringify([window.SnowUnits.RULES, window.SnowUnits.all(), window.SnowMaps.MAPS, window.SnowMaps.MANY]) +
      window.SnowBattle.create({ players: [{ slots: [{ unit: 'thrower', count: 1 }] }], events: false }).constructor;
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return (window.SnowVersion ? window.SnowVersion.name + '/' : '') + VERSION + '-' + (h >>> 0).toString(36);
  }
  // 상대의 build 와 견줘 누가 옛 판인가: 'me' 나, 'them' 상대, 'both' 이름은 같은데 속이 다르다(둘 다 새로 열어야 한다). 이름이 없으면 도장이 없던 때의 판이다
  function older(theirs) {
    const num = function (b) { const m = /^v([\d.]+)\//.exec(String(b || '')); return m ? m[1].split('.').map(Number) : [0]; }, a = num(build()), b = num(theirs);
    for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) < (b[i] || 0) ? 'me' : 'them';
    return 'both';
  }

  Object.assign(N, { MAX: MAX, LEVELS: LEVELS, KIN: KIN, kinPool: kinPool, humanOpen: humanOpen, persona: persona, botSides: botSides, device: device, homeUrl: homeUrl, machine: machine, copy: copy, refuse: refuse, newCode: newCode, readCode: readCode, codeDevice: codeDevice, cleanName: cleanName, tail: tail, paired: paired, onSide: onSide, emptier: emptier, sidesFit: sidesFit, readSides: readSides, sidesTrouble: sidesTrouble, mapsFor: mapsFor, mapFits: mapFits, mapTrouble: mapTrouble, newId: newId, cleanArmy: cleanArmy, armyTrouble: armyTrouble, cleanCommand: cleanCommand, build: build, older: older });
})(window.SnowNet = window.SnowNet || {});
