// 방 하나. 들어오고 나가고, 준비하고, 시작하고, 방장이 나가면 이어받는다. 방 정보는 방장이 정하고 모두에게 나눠 준다.
//   const s = await SnowNet.open({ node, name, device, code(들어갈 때만), want(새 방에 쓰고 싶은 코드. 이미 있으면 kind 'taken' 오류), hooks, speed, rules, items(새 방의 하늘 선물 켬/끔) })
//   hooks: room(방 정보), match(match)(전투를 만들었다. 화면이 준비되면 match 를 읽기 시작한다), note(글), over(글)(방에서 나가게 됐다)
//          stale({ name, who })(방장: 판본이 다른 친구를 돌려보냈다. who 는 N.older 의 답)
//          army(종족) → 내 부대. 종족은 내가 랜덤일 때 방장이 정해 준 것이다. 그때는 부대를 고르는 화면이 뜨고, 고르면 끝나는 약속(Promise)을 돌려준다. 방장이 시작을 누른 뒤에야 불리고, 그때 처음으로 내 컴퓨터를 떠난다
//   s.setReady(참) · s.set({ size, map, pair, items, bot: [몇째 컴퓨터, 솜씨], kin: [몇째 컴퓨터, 종족] })(방장) · s.side(자리 id, 0|1)(편 옮기기. 방장은 누구든, 나머지는 자기만) · s.setKin(종족)(내가 고른 종족을 모두에게 보인다) · s.start()(방장) · s.loaded()(전투 화면이 준비됐다) · s.leave()
// 방 정보: { code, device, size, map, bots: [컴퓨터 자리마다의 솜씨], kin: [컴퓨터 자리마다의 종족. any 는 랜덤], pair(2대2 인지), items(하늘 선물이 나오나), hide(대기실에서 코드를 가리나), host(방장 id), picking([랜덤이 나와 부대를 고르는 중인 자리 id]), phase: 'lobby'|'battle', seats: [{ id, name, ready, addr, team, kin(고른 종족. any 는 랜덤. 부대는 안 알린다) }], build }
(function (N) {
  'use strict';
  const PULSE = 1000, SILENT_LOBBY = 20000, SILENT_BATTLE = 8000;   // 이만큼 소식이 없으면 나간 것으로 본다
  const GATHER = 6000, RETRY = 700, ARMY_WAIT = 8000, PICK_TIME = 30000, LOAD_WAIT = 30000;
  const wait = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };

  // 창을 뒤로 보내면 브라우저가 화면 갱신과 타이머를 늦춘다. 작업자(Worker)의 시계는 덜 늦으므로 박자는 거기서 받는다
  function clock(fn, ms) {
    try {
      const url = URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},' + ms + ')'], { type: 'text/javascript' })), w = new Worker(url);
      w.onmessage = fn;
      return function () { w.terminate(); URL.revokeObjectURL(url); };
    } catch (e) { const t = setInterval(fn, ms); return function () { clearInterval(t); }; }
  }

  N.PICK_TIME = PICK_TIME;
  class Session {
    constructor(o) {
      this.o = o; this.node = o.node; this.hooks = o.hooks; this.host = !o.code;
      this.id = N.newId(); this.build = N.build();
      this.links = new Map();       // 방장: id → { link, seen, machine }
      this.kicked = new Set();      // 방장: 내보낸 사람의 브라우저 표. 방장이 바뀌면 잊는다
      this.up = null; this.upSeen = 0;
      this.room = null; this.match = null; this.closed = false; this.moving = false;
      this.beat = 0;
      this.node.onLink = (link) => this.incoming(link);
      this.stopClock = clock(() => this.tick(), 20);
    }
    get mine() { return this.room && this.room.seats.find((s) => s.id === this.id); }

    // ── 열기와 들어가기 ──
    async create() {
      let code = '';
      if (this.o.want) { await this.node.claim(this.o.want); code = this.o.want; }
      for (let i = 0; i < 8 && !code; i++) {
        const c = N.newCode(this.o.device);
        try { await this.node.claim(c); code = c; } catch (e) { if (e.kind !== 'taken') throw e; }
      }
      if (!code) throw new Error('방을 만들지 못했어요. 다시 눌러 주세요.');
      this.room = { code: code, device: this.o.device, size: N.MAX, map: N.mapsFor(N.MAX, false)[0].id, bots: Array(3).fill(N.LEVELS.indexOf(this.o.level) >= 0 ? this.o.level : 'normal'), kin: Array(3).fill('any'), pair: false, picking: [], items: this.o.items === true, host: this.id, phase: 'lobby', build: this.build, seats: [this.seat(this.id, this.o.name, this.node.addr)] };
      this.hooks.room(this.room);
    }
    seat(id, name, addr) { return { id: id, name: name, ready: false, addr: addr, kin: 'snow', team: this.room ? N.emptier(this.room.seats) : 0 }; }
    async join() {
      const link = await this.node.dial(this.o.code);
      await new Promise((ok, no) => {
        const t = setTimeout(() => { link.close(); no(new Error('방장이 답하지 않아요. 잠시 뒤 다시 해 주세요.')); }, 10000);
        const fail = (msg, kind, build) => { clearTimeout(t); const e = new Error(msg); e.kind = kind; e.build = build; no(e); };
        link.onClose = () => fail('방장과 연결이 끊겼어요. 다시 해 주세요.');
        link.onData = (m) => {
          if (m.k === 'no') { link.close(); return fail(m.msg, m.kind, m.build); }
          if (m.k !== 'in') return;
          if (!m.room || m.room.build !== this.build) { link.send({ k: 'bye' }); link.close(); return fail('방장과 게임 판본이 달라요.', 'build', m.room && m.room.build); }
          clearTimeout(t); this.follow(link); this.room = N.readSides(m.room); this.hooks.room(this.room); ok();
        };
        link.send({ k: 'hi', id: this.id, name: this.o.name, device: this.o.device, build: this.build, addr: this.node.addr, machine: N.machine() });
      });
    }
    follow(link) {
      this.up = link; this.upSeen = performance.now();
      link.onData = (m) => { if (this.up !== link || !m) return; this.upSeen = performance.now(); this.fromHost(m); };
      link.onClose = () => { if (this.up === link) this.hostLost(); };
    }

    // ── 방장: 들어온 연결 ──
    incoming(link) {
      let id = null;
      link.onClose = () => { if (id) this.drop(id); };
      link.onData = (m) => {
        if (this.closed || !m || typeof m !== 'object') return;
        if (id) { const l = this.links.get(id); if (l && l.link === link) { l.seen = performance.now(); this.fromGuest(id, m); } return; }
        if (m.k === 'again') { if (this.welcomeBack(link, m)) id = m.id; return; }
        if (m.k !== 'hi') return;
        const no = this.refusal(m);
        if (no && no.kind === 'build' && this.hooks.stale) this.hooks.stale({ name: N.cleanName(m.name) || '친구', who: N.older(m.build) });
        if (no) { link.send(Object.assign({ k: 'no' }, no)); setTimeout(() => link.close(), 500); return; }
        id = m.id;
        this.links.set(id, { link: link, seen: performance.now(), machine: typeof m.machine === 'string' ? m.machine : '' });
        this.room.seats.push(this.seat(id, this.freeName(N.cleanName(m.name) || '친구'), String(m.addr)));
        this.room.size = Math.max(this.room.size, this.room.seats.length); this.fitMap();
        link.send({ k: 'in', room: this.room });
        this.tell();
      };
    }
    refusal(m) {
      const R = this.room;
      if (!this.host || !R) return { kind: 'missing', msg: '여기는 방장이 아니에요. 코드를 다시 확인해 주세요.' };
      if (m.device !== R.device) return { kind: 'device', msg: N.refuse(R.device) };
      if (m.build !== this.build) return { kind: 'build', build: this.build, msg: '친구와 게임 판본이 달라요. ' + (N.older(m.build) === 'them' ? '새로고침한 뒤 다시 들어와 주세요. 1분 뒤에도 같으면 Shift 를 누른 채 새로고침해 주세요.' : '방장과 함께 새로고침한 뒤 다시 들어와 주세요.') };   // 도장이 없던 옛 판은 이 글을 그대로 띄운다
      if (this.kicked.has(m.machine)) return { kind: 'kicked', msg: '방장이 내보낸 방이라 다시 들어갈 수 없어요.' };
      if (R.phase !== 'lobby' || this.asking) return { kind: 'busy', msg: '지금 싸우는 중이에요. 이 판이 끝나면 들어올 수 있어요.' };
      if (R.seats.length >= N.MAX) return { kind: 'full', msg: '방이 꽉 찼어요. 한 방에 ' + N.MAX + '명까지예요.' };
      if (typeof m.id !== 'string' || !m.id || R.seats.some((s) => s.id === m.id)) return { kind: 'twice', msg: '이미 들어와 있어요.' };
      return null;
    }
    freeName(name) { let out = name; for (let i = 2; this.room.seats.some((s) => s.name === out); i++) out = name.slice(0, 8) + i; return out; }
    all(m) { for (const l of this.links.values()) l.link.send(m); }
    tell() { if (!this.host) return; this.all({ k: 'room', room: this.room }); this.hooks.room(this.room); }

    fromGuest(id, m) {
      const seat = this.room.seats.find((s) => s.id === id), M = this.match;
      if (!seat) return;
      if (m.k === 'bye') { this.drop(id); return; }
      if (m.k === 'me' && this.room.phase === 'lobby') { seat.ready = m.ready === true; this.tell(); return; }
      if (m.k === 'side') { this.move(seat, m.team); return; }
      if (m.k === 'kin') { this.showKin(seat, m.kin); return; }
      if (m.k === 'army' && this.asking) { this.asking.got(id, N.cleanArmy(m.army)); return; }
      if (m.k === 'loaded' && this.loading) { this.loading.delete(id); this.tryGo(); return; }
      if (!M) return;
      if (m.k === 'c') M.fromGuest(M.cfg.players.findIndex((p) => p.id === id), m);
      if (m.k === 'at') M.fromGuestAt(id, m);
      if (m.k === 'miss' && Number.isInteger(m.n) && m.n >= 0) this.links.get(id).link.send({ k: 'f', n: m.n, l: M.frames.slice(m.n) });
    }
    drop(id) {
      const l = this.links.get(id);
      if (!l) return;
      this.links.delete(id); l.link.close();
      const seat = this.room.seats.find((s) => s.id === id);
      this.room.seats = this.room.seats.filter((s) => s.id !== id);
      if (this.asking) this.asking.got(id, null);
      if (this.loading) { this.loading.delete(id); }
      if (this.match && !this.match.battle.over) this.lose(id, seat ? seat.name : '친구');
      this.tell();
      this.tryGo();
    }
    // 방장이 대기실에서 내보낸다. 까닭을 받을 틈을 주고 연결을 닫는다
    kick(id) {
      const l = this.links.get(id);
      if (!this.host || !l || this.room.phase !== 'lobby' || this.asking) return;
      if (l.machine) this.kicked.add(l.machine);
      l.link.send({ k: 'kick' }); this.links.delete(id); setTimeout(() => l.link.close(), 500);
      this.room.seats = this.room.seats.filter((s) => s.id !== id);
      this.tell();
    }
    lose(id, name) { this.match.left(id); this.all({ k: 'gone', id: id }); this.notice(name + N.tail(name) + '이 나갔어요. 봇이 이어서 싸워요'); }
    notice(msg) { this.all({ k: 'note', msg: msg }); this.hooks.note(msg); }

    // ── 대기실 ──
    set(v) {
      if (!this.host || this.room.phase !== 'lobby' || this.asking) return;
      if (Number.isInteger(v.size)) this.room.size = Math.max(2, this.room.seats.length, Math.min(N.MAX, v.size));
      if (Array.isArray(v.bot) && this.room.bots[v.bot[0]] && N.LEVELS.indexOf(v.bot[1]) >= 0) this.room.bots[v.bot[0]] = v.bot[1];
      if (Array.isArray(v.kin) && this.room.kin[v.kin[0]] && N.KIN.indexOf(v.kin[1]) >= 0) this.room.kin[v.kin[0]] = v.kin[1];
      if (typeof v.items === 'boolean') this.room.items = v.items;
      if (typeof v.pair === 'boolean') { this.room.pair = v.pair; if (!N.sidesFit(this.room)) this.room.seats.forEach((s, i) => { s.team = i % 2; }); }
      if (typeof v.map === 'string' && N.mapFits(v.map, this.room.size, N.paired(this.room))) this.room.map = v.map;
      this.fitMap();
      this.tell();
    }
    fitMap() { const R = this.room; if (!N.mapFits(R.map, R.size, N.paired(R))) R.map = N.mapsFor(R.size, N.paired(R))[0].id; }   // 사람 수가 바뀌어 안 맞게 된 맵은 그 수의 첫 맵으로
    side(id, team) {
      if (!this.host) { this.up.send({ k: 'side', team: team }); return; }
      this.move(this.room.seats.find((s) => s.id === id), team);
    }
    move(seat, team) {
      if (!seat || (team !== 0 && team !== 1) || !N.paired(this.room) || this.room.phase !== 'lobby' || this.asking) return;
      seat.team = team; this.tell();
    }
    // 고른 종족은 대기실에서 모두에게 보인다. 랜덤은 'any' 그대로 보이고, 무엇이 나왔는지는 싸움이 시작돼야 안다
    setKin(kin) {
      if (!this.mine || this.mine.kin === kin) return;
      if (this.host) this.showKin(this.mine, kin); else this.up.send({ k: 'kin', kin: kin });
    }
    showKin(seat, kin) {
      if (this.asking || N.KIN.indexOf(kin) < 0 || seat.kin === kin) return;
      seat.kin = kin; this.tell();
    }
    setReady(on) {
      if (!this.mine) return;
      if (this.host) { this.mine.ready = on; this.tell(); } else this.up.send({ k: 'me', ready: on });
    }
    canStart() { return this.host && this.room.phase === 'lobby' && !this.asking && this.room.seats.every((s) => s.ready) && N.sidesFit(this.room); }

    // 부대는 시작을 누른 다음에 한꺼번에 걷는다. 그 전에는 방장의 컴퓨터에도 남의 부대가 없다
    async start() {
      if (!this.canStart()) return;
      const rand = function (n) { return crypto.getRandomValues(new Uint32Array(1))[0] % n; };
      // 사람의 랜덤도 컴퓨터처럼 아직 아무도 안 고른 종족부터 나온다. 서로 겹치지 않게 방장이 자리 차례로 정한다
      const fixed = this.room.kin.slice(0, this.room.size - this.room.seats.length).concat(this.room.seats.map((s) => s.kin)).filter((t) => t !== 'any'), lot = new Map();
      for (const s of this.room.seats) if (s.kin === 'any') { const pool = N.kinPool('any', fixed, this.room.size), t = pool[rand(pool.length)]; lot.set(s.id, t); fixed.push(t); }
      const armies = new Map(), alone = this.room.seats.length === 1, ids = this.room.seats.map((s) => s.id);
      await new Promise((ok) => {
        const check = () => { if (ids.every((id) => armies.has(id))) ok(); };
        this.asking = { got: (id, a) => { armies.set(id, a); if (this.room.picking.includes(id)) { this.room.picking = this.room.picking.filter((v) => v !== id); this.tell(); } check(); } };
        this.room.picking = Array.from(lot.keys()); if (lot.size) this.tell();
        for (const [id, l] of this.links) l.link.send({ k: 'ask', kin: lot.get(id) });   // 나온 종족은 그 사람에게만 알린다
        Promise.resolve(this.hooks.army(lot.get(this.id))).then((a) => { if (this.asking) this.asking.got(this.id, N.cleanArmy(a)); });
        if (!alone || !lot.size) setTimeout(ok, ARMY_WAIT + (lot.size ? N.PICK_TIME : 0));   // 혼자 랜덤이면 기다리게 할 사람이 없으니 서두르지 않는다
      });
      this.asking = null; this.room.picking = [];
      if (this.closed) return;
      let bad = false;
      for (const s of this.room.seats) {
        const a = armies.get(s.id), why = N.armyTrouble(a) || (a.tribe !== (lot.get(s.id) || s.kin) ? '대기실에 보인 종족과 부대의 종족이 달라요' : '');
        if (!why) continue;
        bad = true; s.ready = false;
        const msg = '부대를 다시 골라 주세요. ' + why, l = this.links.get(s.id);
        if (l) l.link.send({ k: 'note', msg: msg }); else this.hooks.note(msg);
      }
      if (bad) { this.tell(); return; }
      const pair = N.paired(this.room), players = this.room.seats.map((s) => Object.assign({ id: s.id, name: s.name, army: armies.get(s.id) }, pair ? { team: s.team } : null));
      const kin = this.room.kin.slice(0, this.room.size - players.length), taken = players.map((p) => p.army.tribe).concat(kin.filter((t) => t !== 'any'));
      for (let i = players.length, k = 1; i < this.room.size; i++, k++) players.push(Object.assign({ id: null, level: this.room.bots[k - 1], name: '봇' + (this.room.size - this.room.seats.length > 1 ? k : ''), army: N.cleanArmy(this.hooks.botArmy(rand(1e6), this.room.bots[k - 1], N.kinPool(kin[k - 1], taken, this.room.size))) }, pair ? { team: N.emptier(players) } : null)), taken.push(players[i].army.tribe);
      players.forEach((p, i) => { p.seat = i; const who = p.id === null ? '' : N.persona(p.name); if (who) p.persona = who; });   // 이름 영웅은 방장이 자리의 이름으로 정한다   // 대기실에서 선 차례. 싸움터의 색을 대기실과 같게 하는 데만 쓴다
      for (let i = players.length - 1; i > 0; i--) { const j = rand(i + 1), t = players[i]; players[i] = players[j]; players[j] = t; }   // 캠프 자리는 판마다 섞는다
      if (pair) { const left = rand(2); players.sort((a, b) => (a.team === left ? 0 : 1) - (b.team === left ? 0 : 1)); }   // 같은 편끼리 나란히(맵의 teams 가 [[0, 1], [2, 3]] 이다). 어느 편이 앞인지도 섞는다
      const cfg = { seed: 1 + rand(1e6), map: this.room.map, rules: Object.assign({}, this.o.rules, { items: this.room.items === true }), speed: this.o.speed || 1, players: players };
      if (pair) cfg.pair = true;
      this.room.phase = 'battle';
      this.all({ k: 'start', cfg: cfg });
      this.tell();
      this.begin(cfg);
    }
    begin(cfg) {
      if (this.match) this.match.close();
      const me = cfg.players.findIndex((p) => p.id === this.id);
      const m = this.match = new N.Match({ cfg: cfg, me: me, host: this.host, hooks: { note: (t) => this.hooks.note(t) },
        send: (v) => { if (this.host) this.all(v); else if (this.up) this.up.send(v); }, sendTo: (id, v) => { const l = this.links.get(id); if (l) l.link.send(v); } });
      if (this.host) { this.loading = new Set(cfg.players.filter((p) => p.id).map((p) => p.id)); this.loadBy = performance.now() + LOAD_WAIT; for (const id of this.links.keys()) m.addGuest(id, cfg.players.findIndex((p) => p.id === id)); }
      this.hooks.match(m);
    }
    loaded() { if (this.host) { if (this.loading) this.loading.delete(this.id); this.tryGo(); } else this.up.send({ k: 'loaded' }); }
    tryGo(force) {
      if (!this.host || !this.loading || (this.loading.size && !force)) return;
      this.loading = null; this.all({ k: 'go' }); this.match.go();
    }

    // ── 참가자: 방장의 말 ──
    fromHost(m) {
      const M = this.match;
      switch (m.k) {
        case 'room': this.room = N.readSides(m.room); this.hooks.room(this.room); return;
        case 'note': this.hooks.note(String(m.msg)); return;
        case 'ask': { const up = this.up; Promise.resolve(this.hooks.army(m.kin)).then((a) => { if (this.up === up) up.send({ k: 'army', army: a }); }); return; }
        case 'start': { const why = N.sidesTrouble(m.cfg) || N.mapTrouble(m.cfg) || m.cfg.players.map((p) => N.armyTrouble(N.cleanArmy(p && p.army))).find(Boolean); if (why) this.quit('방장이 보낸 판을 열지 못했어요. ' + why); else this.begin(m.cfg); return; }
        case 'go': if (M) M.go(); return;
        case 'gone': if (M) M.left(m.id); return;
        case 'close': this.hostLost(); return;
        case 'kick': this.end('방장이 방에서 내보냈어요.', true); return;
        default: if (M) M.fromHost(m);
      }
    }

    // ── 박자: 전투를 나아가게 하고, 살아 있다고 알리고, 조용해진 사람을 찾는다 ──
    tick() {
      if (this.closed || !this.room) return;
      if (this.match) this.match.pump();
      if (this.host && this.room.phase === 'battle' && this.match && this.match.battle.over && !this.moving) { this.room.phase = 'lobby'; for (const s of this.room.seats) s.ready = false; this.tell(); }
      const now = performance.now();
      if (now - this.beat < PULSE) return;
      const slept = this.beat && now - this.beat > 5000;   // 내가 잠들었다 깼다. 남이 조용했던 게 아니다
      this.beat = now;
      if (slept) { this.upSeen = now; for (const l of this.links.values()) l.seen = now; }
      // 전투 화면을 여는 동안은 컴퓨터가 한참 멈출 수 있다. 그때는 여는 시간만큼 기다린다
      const limit = (opening) => (this.room.phase !== 'battle' ? SILENT_LOBBY : opening ? LOAD_WAIT : SILENT_BATTLE);
      if (!this.host) { if (this.up) { this.up.send({ k: 'pulse' }); if (now - this.upSeen > limit(this.match && !this.match.running)) this.hostLost(); } return; }
      this.all({ k: 'pulse' });
      for (const [id, l] of Array.from(this.links)) if (now - l.seen > limit(this.loading && this.loading.has(id))) this.drop(id);
      if (this.loading && now > this.loadBy) this.tryGo(true);
    }

    // ── 방장이 사라졌다: 자리 순서로 다음 사람이 이어받고, 나머지는 그 사람에게 다시 붙는다 ──
    async hostLost() {
      if (this.closed || this.host || this.moving) return;
      this.moving = true;
      if (this.up) { const old = this.up; this.up = null; old.close(); }
      const M = this.match, fighting = M && !M.battle.over, oldId = this.room.host, was = this.room.seats.find((s) => s.id === oldId);
      if (fighting) { M.held = true; if (M.hooks.wait) M.hooks.wait('새 방장'); }
      this.room.seats = this.room.seats.filter((s) => s.id !== oldId);
      if (fighting) M.left(oldId);
      while (!this.closed) {
        const next = this.room.seats[0];
        if (next.id === this.id) return this.takeOver(was ? was.name : '방장');
        const got = await this.moveTo(next);
        if (got === 'in') { this.moving = false; if (M) M.held = false; return; }
        if (got === 'busy') return this.end('연결이 끊겼어요. 방에 다시 들어와 주세요.');   // 나만 끊겼고 방은 그대로다
        this.room.seats.shift();
        if (fighting) M.left(next.id);
      }
    }
    async moveTo(next) {
      const till = performance.now() + GATHER + 4000;
      let busy = false;
      while (performance.now() < till && !this.closed) {
        let link = null;
        try { link = await this.node.dial(next.addr); } catch (e) { busy = false; await wait(RETRY); continue; }
        const M = this.match, have = M ? M.frames.length : 0;
        const answer = await new Promise((ok) => {
          const t = setTimeout(() => ok(null), 3000);
          link.onClose = () => { clearTimeout(t); ok(null); };
          link.onData = (m) => { if (m.k === 'in' || m.k === 'later') { clearTimeout(t); ok(m); if (m.k === 'in') { this.follow(link); this.room = N.readSides(m.room); } } };
          link.send({ k: 'again', id: this.id, code: this.room.code, have: have, from: Math.max(0, have - 600), tail: M ? M.frames.slice(-600) : [] });
        });
        if (answer && answer.k === 'in') { this.hooks.room(this.room); return 'in'; }
        link.onClose = null; link.close();
        busy = !!answer;
        await wait(RETRY);
      }
      return busy ? 'busy' : 'gone';
    }
    async takeOver(name) {
      const M = this.match, fighting = M && !M.battle.over;
      this.expect = new Set(this.room.seats.map((s) => s.id).filter((id) => id !== this.id));
      this.room.host = this.id; this.host = true; this.back = new Map(); this.room.picking = [];
      const code = this.room.code;
      if (fighting) { const till = performance.now() + GATHER; while (this.expect.size && performance.now() < till && !this.closed) await wait(50); }
      if (this.closed) return;
      if (fighting) {
        for (const id of this.expect) M.left(id);
        for (const [id, have] of this.back) { M.addGuest(id, M.cfg.players.findIndex((p) => p.id === id), M.battle.now); this.links.get(id).link.send({ k: 'f', n: have, l: M.frames.slice(have) }); }
        this.room.seats = this.room.seats.filter((s) => !this.expect.has(s.id));
        this.expect = null;
        M.promote();
        if (!M.running) { this.loading = null; this.all({ k: 'go' }); M.go(); }
        this.all({ k: 'wait', name: '' });
      } else setTimeout(() => { if (!this.expect) return; this.room.seats = this.room.seats.filter((s) => !this.expect.has(s.id)); this.expect = null; this.tell(); }, GATHER);
      this.moving = false;
      this.notice(name + N.tail(name) + '이 나가서 ' + this.mine.name + N.tail(this.mine.name) + '이 방장이 됐어요');
      this.tell();
      // 같은 코드로 새 친구를 받을 수 있게 이름을 이어받는다. 중개 서버가 옛 방장을 놓아 줄 때까지 걸릴 수 있다
      for (let i = 0; i < 6 && !this.closed; i++) { try { await this.node.claim(code); return; } catch (e) { await wait(3000); } }
      if (!this.closed) this.hooks.note('이 코드로는 새 친구가 못 들어와요. 부르려면 방을 새로 만들어 주세요');
    }
    // 새 방장: 다시 붙은 사람. 서로 다르게 받은 명령 묶음을 맞춘다
    welcomeBack(link, m) {
      if (!this.host || !this.expect || !this.expect.has(m.id) || m.code !== this.room.code) { link.send({ k: 'later' }); return false; }
      this.expect.delete(m.id);
      this.links.set(m.id, { link: link, seen: performance.now() });
      if (this.match && Array.isArray(m.tail)) this.match.take(m.from, m.tail);
      this.back.set(m.id, m.have);
      link.send({ k: 'in', room: this.room });
      return true;
    }

    // ── 나가기 ──
    leave() { if (this.closed) return; if (this.host) this.all({ k: 'close' }); else if (this.up) this.up.send({ k: 'bye' }); this.shut(); }
    quit(msg) { if (this.up) this.up.send({ k: 'bye' }); this.end(msg); }
    end(msg, out) { if (this.closed) return; this.shut(); this.hooks.over(msg, out === true); }
    shut() { this.closed = true; this.stopClock(); if (this.match) this.match.close(); setTimeout(() => this.node.close(), 200); }
  }

  N.open = async function (o) {
    const s = new Session(o);
    try { if (s.host) await s.create(); else await s.join(); } catch (e) { s.shut(); throw e; }
    return s;
  };
})(window.SnowNet = window.SnowNet || {});
