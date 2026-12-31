// 전투 맞추기. 명령만 주고받고, 모두가 같은 스텝에 같은 명령을 넣어 각자 똑같이 계산한다.
// - 방장이 스텝마다 "이 스텝에 들어갈 명령 묶음"을 정해 나눠 준다. 참가자는 받은 묶음까지만 나아간다.
//   그래서 한 사람이 느려도 나머지는 멈추지 않는다. 뒤처진 사람은 빨리 돌려 따라온다.
// - 화면은 match.battle 을 읽고, 명령은 평소대로 battle.command(...) 로 준다. 그 함수를 여기서 바꿔 끼워 방장에게 보낸다.
//   화면을 그리는 쪽은 매 화면마다 match.pump() 를 부르고, match.alpha() 만큼 스텝 사이를 이어 그린다.
// - 방장이 나가면 남은 사람이 promote() 로 이어받는다. 전투 상태는 모두가 갖고 있어 옮길 것이 없다.
(function (N) {
  'use strict';
  const STEP = 1000 / 30, CHECK = 60;          // 상태 요약값은 2초마다 견준다
  const LATE = 60, CAUGHT = 15, BUDGET = 12000; // 2초 넘게 뒤처지면 기다려 준다. 한 사람에게 한 판에 모두 12초까지
  const RUSH = 4;                               // 사람이 모두 쓰러지고 봇끼리 남으면 이만큼 빨리 돌린다
  const MAX_CMDS = 20;                          // 한 사람이 한 스텝에 넣을 수 있는 명령 수
  // 시작 정보 하나로 모두가 같은 전투를 만든다
  function battleOf(cfg) {
    return window.SnowBattle.create({
      players: cfg.players.map(function (p, i) { return Object.assign({ team: cfg.pair ? p.team : i }, p.army, { hand: !p.level, persona: p.persona }); }),   // persona 는 방장이 정한 것만 쓴다. 부대 자료의 것은 덮는다
      field: window.SnowMaps.byId(cfg.map).field,
      jitter: cfg.seed, rules: cfg.rules
    });
  }

  class Match {
    // o: { cfg, me(내 번호), host, send(msg)(참가자 → 방장, 방장 → 모두), sendTo(id, msg), hooks }
    // hooks: before(b), after(b): 스텝 앞뒤 / wait(이름 또는 ''): 누구를 기다리나 / rebuilt(b): 다시 만든 전투 / note(글) / over(결과)
    constructor(o) {
      this.cfg = o.cfg; this.me = o.me; this.host = o.host; this.pace = this.speed = o.cfg.speed || 1; this.fast = false;
      this.send = o.send; this.sendTo = o.sendTo; this.hooks = o.hooks || {};
      this.frames = [];               // frames[스텝] = [[사람, 표, 명령], ...]
      this.running = false; this.held = false; this.closed = false;
      this.bank = 0; this.last = 0;
      this.queue = [];                // 방장: 아직 안 넣은 명령
      this.ais = new Map();           // 방장: 사람 번호 → 자동 지휘
      this.guests = new Map();        // 방장: 참가자 id → { p, n(어디까지 왔나), budget }
      this.sums = new Map();          // 내 상태 요약값
      this.waiting = null; this.waitName = ''; this.waitSaid = 0;
      this.buffer = 2; this.calm = 0; // 참가자: 흔들림을 받아 낼 여유 스텝
      this.sent = new Map(); this.tag = 0; this.delay = 100; this.delays = [];
      this.hostDelay = 2; this.trust = true; this.bad = 0; this.hostResult = null; this.told = false; this.asked = -1000;
      this.stat = { starved: 0, rebuilt: 0, waited: 0 };
      this.build();
      if (this.host) this.cfg.players.forEach((p, i) => { if (p.id === null) this.addAi(i, p.level); });
    }

    build() {
      const b = this.battle = battleOf(this.cfg);
      this.put = b.command.bind(b);
      b.command = (c) => this.order(c);
    }
    addAi(p, level) {
      const P = this.cfg.players, lead = this.cfg.pair ? P.findIndex((q, i) => i !== p && q.team === P[p].team && q.id !== null && !q.gone) : -1;   // 2대2 에서 짝이 사람이면 그 사람과 함께 움직인다
      this.ais.set(p, window.SnowRivals.commander(level, p, this.cfg.seed, lead));   // 부대와 솜씨는 core/rivals.js 의 것
    }
    go() { this.running = true; this.last = performance.now(); this.bank = 0; }
    close() { this.closed = true; }
    // 스텝 사이의 어디쯤인가(0~1). 이어 그리기용
    alpha() { return Math.min(1, this.bank / STEP); }
    get behind() { return this.frames.length - this.battle.now; }

    // ── 명령 ──
    order(raw) {
      if (this.closed || this.battle.over) return;
      const c = N.cleanCommand(raw);
      if (!c) { console.warn('보낼 수 없는 명령을 버렸습니다: ' + (raw && raw.type)); return; }
      const tag = ++this.tag;
      this.sent.set(tag, performance.now());
      if (this.host) this.queue.push({ p: this.me, tag: tag, c: c, due: this.battle.now + this.hostDelay }); else this.send({ k: 'c', tag: tag, c: c });
    }
    // 방장: 참가자의 명령을 받았다. 누구 것인지는 보낸 연결로 정한다(남의 부대를 움직일 수 없게)
    fromGuest(p, m) {
      const c = N.cleanCommand(m.c);
      if (c && Number.isInteger(m.tag)) this.queue.push({ p: p, tag: m.tag, c: c, due: 0 });
    }
    makeFrame() {
      const now = this.battle.now, out = [], later = [], count = {};
      for (const q of this.queue) {
        if (q.due > now) { later.push(q); continue; }
        count[q.p] = (count[q.p] || 0) + 1;
        if (count[q.p] <= MAX_CMDS) out.push([q.p, q.tag, q.c]);
      }
      this.queue = later;
      for (const [p, a] of this.ais) {
        if (now % a.every !== 0) continue;
        for (const raw of a.mind.think(this.battle.observe(p))) { const c = N.cleanCommand(raw); if (c) out.push([p, 0, c]); }
      }
      return JSON.parse(JSON.stringify(out));
    }

    // ── 한 스텝 ──
    step(quiet) {
      const b = this.battle, n = b.now;
      for (const [p, tag, c] of this.frames[n]) {
        this.put(Object.assign({ player: p }, c));
        if (!quiet && p === this.me && this.sent.has(tag)) this.landed(tag);
      }
      if (!quiet && this.hooks.before) this.hooks.before(b);
      b.step();
      if (!quiet && this.hooks.after) this.hooks.after(b);
      if (b.now % CHECK === 0 || b.over) this.sums.set(b.now, b.hash());
      if (quiet || this.host) return;
      if (b.now % 10 === 0 || b.over) this.send({ k: 'at', n: b.now, h: this.sums.get(b.now), d: Math.round(this.delay) });
    }
    landed(tag) {
      const ms = performance.now() - this.sent.get(tag);
      this.sent.delete(tag);
      this.delays.push(Math.round(ms));
      this.delay += (Math.min(1000, ms) - this.delay) * 0.2;
    }

    pump() {
      const now = performance.now(), real = Math.min(1000, now - this.last);
      this.last = now;
      if (!this.running || this.closed || this.held) return;
      if (this.battle.over) return this.finish();
      if (!this.fast && this.battle.now % 15 === 0 && this.spare()) { this.fast = true; this.speed = this.pace * RUSH; }
      if (this.host) this.pumpHost(real); else this.pumpGuest(real);
      if (this.battle.over) this.finish();
    }
    // 아직 싸우는 사람이 없나(영웅만 남은 편은 진 것이다). 전투 상태만 보므로 모두가 같은 때에 안다
    spare() {
      const b = this.battle, live = new Set();
      if (b.players.length < 3) return false;
      for (const u of b.units) if (!u.guide && (b.standing[u.team] > 0 || b.hasReserve(u.team)) && (u.alive || u.inReserve || (u.hero && u.canReturn) || u.sprouting)) live.add(u.owner);
      return this.cfg.players.every(function (p, i) { return p.id === null || p.gone || !live.has(i); });
    }
    pumpHost(real) {
      if (this.waitFor(real)) return;
      this.bank += real * this.speed;
      const first = this.frames.length, room = 15 * Math.ceil(this.speed);
      let n = 0;
      for (; this.bank >= STEP && n < room && !this.battle.over; n++) {
        this.bank -= STEP;
        if (this.battle.now >= this.frames.length) this.frames.push(this.makeFrame());
        else if (this.frames.length - this.battle.now > 3) this.bank += STEP * 0.75;   // 이어받은 직후: 밀린 것을 빨리 돌린다
        this.step();
      }
      if (n >= room) this.bank = 0;
      if (this.frames.length > first) this.send({ k: 'f', n: first, l: this.frames.slice(first) });
    }
    // 많이 뒤처진 사람이 있으면 잠깐 기다린다. 기다리는 동안 참이다
    waitFor(real) {
      const now = this.battle.now;
      if (!this.waiting) for (const [id, g] of this.guests) if (now - g.n > LATE * this.speed && g.budget > 0) { this.waiting = id; this.say(this.cfg.players[g.p].name); break; }
      if (!this.waiting) return false;
      const g = this.guests.get(this.waiting);
      if (g) { g.budget -= real; this.stat.waited += real; }
      if (g && g.budget > 0 && now - g.n > CAUGHT * this.speed) { if (performance.now() - this.waitSaid > 1000) this.say(this.waitName); return true; }
      this.waiting = null; this.say(''); this.bank = 0;
      return false;
    }
    say(name) { this.waitName = name; this.waitSaid = performance.now(); this.send({ k: 'wait', name: name }); if (this.hooks.wait) this.hooks.wait(name); }

    pumpGuest(real) {
      const have = this.behind, room = 60 * Math.ceil(this.speed);
      const extra = have - this.buffer * Math.ceil(this.speed);
      // 여유보다 많이 쌓였으면 조금 빠르게, 아주 많으면 몰아서 돌린다. 5% 차이는 눈에 띄지 않는다
      const rate = extra > 30 * this.speed ? 8 : extra > 8 * this.speed ? 2 : extra > 1 ? 1.05 : extra < 0 ? 0.95 : 1;
      this.bank += real * this.speed * rate;
      let n = 0;
      while (this.bank >= STEP && this.behind > 0 && n < room && !this.battle.over) { this.bank -= STEP; this.step(); n++; }
      if (this.bank < STEP || this.battle.over) { this.calm += real; if (this.calm > 10000 && this.buffer > 1) { this.buffer--; this.calm = 0; } return; }
      this.bank = n >= room ? 0 : STEP;
      if (n >= room || this.waitName || this.behind > 0) return;
      if (this.battle.now > 30 && this.calm > 0) { this.stat.starved++; if (this.calm > 200) this.buffer = Math.min(8, this.buffer + 1); }   // 끊긴 한 번을 한 번으로 센다
      this.calm = 0;
    }

    // ── 받은 것(참가자) ──
    fromHost(m) {
      if (m.k === 'f') { this.take(m.n, m.l); return; }
      if (m.k === 'wait') { this.waitName = m.name; if (this.hooks.wait) this.hooks.wait(m.name); return; }
      if (m.k === 'off') { this.mismatch(m.n); return; }
      if (m.k === 'end') { this.hostResult = m.result; if (this.battle.over) this.finish(); }
    }
    take(n, list) {
      list.forEach((f, i) => { if (n + i === this.frames.length) this.frames.push(f); });
      if (this.host || n <= this.frames.length || performance.now() - this.asked < 500) return;
      this.asked = performance.now(); this.send({ k: 'miss', n: this.frames.length });   // 사이가 비면 영영 멈추므로 다시 달라고 한다
    }

    // 방장과 상태가 다르다. 처음 두 번은 판을 처음부터 다시 돌려 맞추고, 그래도 다르면 그냥 두고 결과만 방장 것을 따른다
    mismatch(n) {
      this.bad++;
      console.warn('방장과 상태가 어긋났습니다: ' + n + '스텝, ' + this.bad + '번째');
      if (this.bad > 2) { if (this.trust && this.hooks.note) this.hooks.note('화면이 방장과 조금 다를 수 있어요. 결과는 방장 것을 따라요'); this.trust = false; return; }
      const to = this.battle.now;
      this.build(); this.sums.clear(); this.stat.rebuilt++;
      while (this.battle.now < to && !this.battle.over) this.step(true);
      if (this.hooks.rebuilt) this.hooks.rebuilt(this.battle);
    }

    // ── 받은 것(방장) ──
    addGuest(id, p, n) { this.guests.set(id, { p: p, n: n || 0, budget: BUDGET, off: 0, d: 100 }); }
    fromGuestAt(id, m) {
      const g = this.guests.get(id);
      if (!g || !Number.isInteger(m.n)) return;
      g.n = Math.max(g.n, m.n);
      if (Number.isFinite(m.d)) { g.d = m.d; let sum = 0; for (const q of this.guests.values()) sum += q.d; this.hostDelay = Math.max(1, Math.min(5, Math.round(sum / this.guests.size / STEP * this.speed))); }   // 방장만 손이 빠르지 않게, 참가자들의 지연만큼 늦춘다(167ms 까지)
      if (m.h === undefined || !this.sums.has(m.n) || this.sums.get(m.n) === m.h || m.n <= g.off) return;
      g.off = this.frames.length;   // 다시 맞추는 동안 온 옛 보고는 세지 않는다
      this.sendTo(id, { k: 'off', n: m.n });
    }
    // 나간 사람의 부대는 자동 지휘가 이어받는다
    left(id) {
      const p = this.cfg.players.findIndex(function (q) { return q.id === id; });
      if (p < 0 || this.cfg.players[p].gone) return;
      this.cfg.players[p].gone = true; this.guests.delete(id);
      if (this.host) { this.addAi(p, 'normal'); if (this.waiting === id) { this.waiting = null; this.say(''); this.bank = 0; } }
    }
    // 방장을 이어받는다. gone: 이미 나간 사람들
    promote() {
      this.host = true; this.held = false; this.trust = true; this.bank = 0; this.last = performance.now(); this.waitName = '';
      this.cfg.players.forEach((p, i) => { if (p.id === null) this.addAi(i, p.level); else if (p.gone && !this.ais.has(i)) this.addAi(i, 'normal'); });
      if (this.hooks.wait) this.hooks.wait('');
    }

    finish() {
      if (this.told) return;
      if (!this.host && !this.trust && !this.hostResult) return;
      this.told = true;
      const b = this.battle, result = this.trust || !this.hostResult ? b.result : this.hostResult;
      this.summary = { n: b.now, hash: b.hash(), result: result };
      if (this.host) this.send({ k: 'end', result: b.result });
      if (this.hooks.over) this.hooks.over(result);
    }
  }

  N.Match = Match;
})(window.SnowNet = window.SnowNet || {});
