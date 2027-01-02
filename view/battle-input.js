// 조작(PC 전용). 고르기, 명령, 부대 번호, 겨누기, 화면 옮기기는 모두 스타크래프트1 과 같다. 전투에는 b.command 로만 전한다.
// 왼쪽 = 고르기(겨누는 중이면 그 자리에 쓰기), 오른쪽 = 이동이나 공격(겨누는 중이면 그만두기). 화면은 저절로 움직이지 않는다
(function (G) {
  'use strict';
  const W = G.W, V = G.V, clamp = G.clamp, view = document.getElementById('view');
  const I = { aim: null, drag: null, cursor: { x: 0, y: 0, over: false }, shift: false, guideFree: 0, cards: [] };
  G.sel = new Set(); G.hover = undefined;
  const B = () => G.battle, army = () => B().bodies.filter((u) => u.owner === V.player), alive = (id) => { const u = G.Ruse.find(id); return u && u.alive; }, unit = (id) => G.Ruse.find(id), bodies = () => { const l = G.Ruse.list(); return l.length ? B().live.concat(l) : B().live; }, spied = (team, u) => u.decoy || B().visible(team, u);
  const guideId = () => B().players[V.player].guide, guide = () => (guideId() >= 0 && alive(guideId()) ? unit(guideId()) : null);
  const picked = () => Array.from(G.sel).filter(alive), live = () => B() && !B().over && G.playing, gapTo = (a, c) => Math.hypot(a.x - c.x, a.y - c.y);
  const closest = (p, l) => l.reduce((m, o) => (!m || gapTo(o, p) < gapTo(m, p) ? o : m), null), inside = (p) => ({ x: clamp(p.x, 0.5, W.field.w - 0.5), y: clamp(p.y, 0.5, W.field.h - 0.5) });
  const learn = (what) => { if (G.UI) G.UI.learn(what); };

  // ───────── 고르기 ─────────
  // how: 없음 = 새로 고르기, 'add' = 더하기, 'flip' = 더하기, 이미 모두 골랐으면 빼기
  function pick(ids, how) {
    const l = Array.from(ids), out = how === 'flip' && l.length > 0 && l.every((id) => G.sel.has(id)); if (!how) { G.sel.clear(); front = null; tabbed = false; I.aim = null; /* 다른 부대를 부르면 겨누던 것은 풀린다. 스타크래프트1 과 같다 */ } for (const id of l) if (out) G.sel.delete(id); else G.sel.add(id);
    G.sound('pick'); G.UI.dirty = true;
  }
  // 고른 병사 판(battle-ui.js 의 squadPanel)에서 하나를 눌렀다. 그 병사만, Shift 는 빼기, Ctrl 은 고른 병사 가운데 같은 병종만
  I.single = (id, e) => { if (!live() || !alive(id)) return; if (e.shiftKey) pick([id], 'flip'); else pick(e.ctrlKey || e.metaKey ? picked().filter((q) => kindOf(unit(q)) === kindOf(unit(id))) : [id]); learn('squad'); };
  // 여러 병종을 골랐을 때 명령 칸에 스킬이 나오는 병종(앞에 선 병종). 새로 고르면 카드 차례로 첫 병종이고, Tab 으로 바꾼다
  let front = null, tabbed = false; /* Tab 으로 손수 바꿨나 */ const kindOf = (u) => (u.guide ? 'guide' : u.slot), kinds = () => { const on = new Set(picked().map((id) => kindOf(unit(id)))); return I.cards.concat('guide').filter((k) => on.has(k)); };
  // 맨 처음 앞에 서는 병종: 영웅, 손으로 쓰는 스킬이 있는 병종, 카드 차례
  const lead = (l) => { const own = (k) => k !== 'guide' && B().players[V.player].slots[k], hand = (k) => skillsOf(k).some((s) => !s.auto || !B().autoOn(V.player, k, s.id)); return l.find((k) => own(k) && G.D.byId[own(k).unit].hero) ?? l.find((k) => k !== 'guide' && hand(k)) ?? l[0]; };
  I.kinds = kinds; I.front = () => { const l = kinds(); if (!l.includes(front)) front = l.length ? lead(l) : null; return front; };
  // 예비대가 왔다. 모두 골라 두었으면(또는 다 쓰러졌으면) 온 병사도 함께 고르고, 한 병종을 모두 골라 두었으면 그 병종만 더한다. 전진하던 부대라면 전진도 이어받는다
  let wiped = false; // 전진하던 부대가 다 쓰러졌다
  I.join = (ids) => {
    if (!live()) return; const fresh = new Set(ids), old = army().filter((u) => !fresh.has(u.id)), on = (l) => l.every((u) => G.sel.has(u.id)), whole = on(old), A = I.advance, all = A && old.every((u) => A.ids.includes(u.id));
    for (const id of ids) { const same = old.filter((u) => u.slot === unit(id).slot); if (whole || (same.length && on(same))) G.sel.add(id); }
    if (!tabbed && !I.aim && ids.some((id) => unit(id).hero && G.sel.has(id))) front = null; // 영웅이 (다시) 왔으면 Q W E R 은 도로 영웅의 것이다
    if (all && old.length) A.ids.push(...ids);
    // 전진하던 부대가 다 쓰러진 뒤 온 병사는 하던 전진을 잇는다. 그 사이 다른 명령을 했으면 그 명령대로 둔다
    else if ((A ? !A.ids.some(alive) : wiped) && ids.some((id) => !unit(id).hero)) { I.advance = { ids: ids.concat(old.filter((u) => u.order.type === 'idle').map((u) => u.id)), goal: null, at: -999 }; wiped = false; }
    G.UI.dirty = true;
  };
  function nextFront(step) { const l = kinds(); if (l.length < 2) return; tabbed = true; front = l[(l.indexOf(I.front()) + step + l.length) % l.length]; if (I.aim && I.aim.kind === 'skill') cancel(); G.sound('pick'); G.UI.dirty = true; learn('tab'); }
  // slot: 'all' | 'guide' | 칸 번호
  const slotIds = (slot) => (slot === 'guide' ? (guide() ? [guideId()] : []) : army().filter((u) => slot === 'all' || u.slot === slot).map((u) => u.id)); // army 에는 길잡이가 없다
  function middle(ids) { let x = 0, y = 0; for (const id of ids) { const u = unit(id); x += u.x; y += u.y; } return { x: x / ids.length, y: y / ids.length }; }
  // 같은 것을 0.55초 안에 두 번 부르면 화면이 그리로 간다(느린 손의 간격이 0.45초쯤). 처음 누름은 기다리지 않고 바로 듣는다.
  // 화면이 버벅여도 간격이 늘어나지 않게, 처리한 때가 아니라 누른 때를 잰다
  let lastKey = '', lastAt = 0; const TWICE = 800, stamp = (e = window.event) => (e && e.timeStamp) || performance.now(), twice = (key) => { const t = stamp(), yes = lastKey === key && t - lastAt < TWICE; lastKey = key; lastAt = yes ? 0 : t; return yes; };
  function call(key, ids, how) { if (!live()) return; if (!ids.length) { G.sound('no'); return; } pick(ids, how); if (!how && twice(key)) { I.visit(flock(ids.map(unit))); } learn('squad'); }
  const squad = (slot, how) => call(`s${slot}`, slotIds(slot), how);
  I.tidy = () => { for (const id of G.sel) if (!alive(id)) { G.sel.delete(id); G.UI.dirty = true; } };
  I.all = () => { G.sel.clear(); for (const id of slotIds('all')) G.sel.add(id); };

  // ───────── 부대 번호 ─────────
  // 1~9, 0. 처음에는 1 부터 카드 차례대로 지정돼 있고(slot), 그 칸의 예비대도 오는 대로 들어온다. 다시 지정하면 고른 병사(ids)만 남는다. out 은 다른 번호로 옮겨 간 병사다
  const groups = new Map(), inGroup = (g, u) => g.ids.has(u.id) || (g.slot !== null && u.slot === g.slot && !g.out.has(u.id)), groupIds = (n) => { const g = groups.get(n); return g ? army().concat(guide() || []).filter((u) => inGroup(g, u)).map((u) => u.id) : []; };
  I.guideNo = G.D.RULES.army.slots + 1; // 길잡이는 부대 칸 다음 번호에 지정해 둔다
  // 카드 번호. 영웅은 몇 칸을 골랐든 늘 마지막 칸 번호다
  I.noOf = (slot) => (G.D.byId[B().players[V.player].slots[slot].unit].hero ? G.D.RULES.army.slots : I.cards.indexOf(slot) + 1);
  const plain = (n) => { const g = groups.get(n); if (g && n === I.guideNo && g.slot === null) return g.ids.size === 1 && g.ids.has(guideId()); return !!g && n > 0 && g.slot !== null && I.noOf(g.slot) === n && !g.ids.size && !g.out.size; }; // 카드에 적힌 번호 그대로인가
  // how: 'new' 새로 | 'add' 더하기 | 'move' 새로 지정하면서 다른 번호에서는 뺀다
  function assign(n, how) {
    if (!live()) return; const l = picked(); if (!l.length) { G.sound('no'); return; } const g = how === 'add' && groups.get(n) ? groups.get(n) : { slot: null, ids: new Set(), out: new Set() }; for (const id of l) if (g.slot !== null && unit(id).slot === g.slot) g.out.delete(id); else g.ids.add(id);
    groups.set(n, g); G.sound('pick'); G.UI.toast(`${n}번 부대 ${groupIds(n).length}명`); G.UI.dirty = true; learn('assign');
  }
  const recall = (n) => call(`g${n}`, groupIds(n)); Object.assign(I, { recall, plain, groupIds, groups });

  // ───────── 명령 ─────────
  const SPACING = { spread: true, gather: true }; // 간격만 바꾸는 명령은 전진과 스킬 줄을 끊지 않는다
  function hop(ids) { ids.forEach((id, i) => { V.units.get(id).hop = V.wall() + (i % 6) * 0.018; }); }
  function send(type, extra, ids = picked(), queue = I.shift) {
    if (!live()) return false; if (!ids.length) { G.UI.toast('고른 병사가 없어요. ' + I.keyName.all + ' 로 모두 골라요'); G.sound('no'); return false; } if (!SPACING[type]) { halt(ids); if (!queue) leave(ids); }
    still = 0; G.command(Object.assign({ player: V.player, type, units: ids }, extra, queue ? { queue: true } : null)); if (ids.includes(guideId())) I.guideFree = B().now + 600; hop(ids); return true;
  }
  // 선물을 집으러 곧장 달려갈 한 명. 무리가 함께 가면 대형을 맞추느라 늦게 집는다. 걸어서 가장 빨리 닿을 병사이고, 숨은 병사와 길잡이는 못 집으므로 뺀다. 혼자 골랐으면 -1
  function fetcher(it) { const l = picked(); if (l.length < 2) return -1; const m = l.map(unit).filter((u) => !u.guide && !(u.stealth && u.stealth.on) && !u.air), slow = (u) => gapTo(u, it) / (G.D.byId[u.type].body.speed || 1); return m.length ? m.reduce((x, y) => (slow(y) < slow(x) ? y : x)).id : -1; }
  // 땅이나 적을 가리켜 명령한다. how: 'move'(가는 동안 안 싸움) | 'amove'(가다가 싸움) | 'patrol'(두 곳을 오감)
  function order(p, target, how, wide) { // wide: 작은 지도에서 찍었다. 선물 그림이 커서 더 넓게 잡는다
    if (!live()) return; if (target !== undefined) { if (send('attack', { target })) { V.focus = { id: target, t: V.wall() }; G.sound('attack'); learn(how === 'amove' ? 'amove' : 'attack'); } return; }
    p = inside(p); const gift = G.Items.at(p, wide); if (gift) p = { x: gift.x, y: gift.y }; const one = gift ? fetcher(gift) : -1, went = one < 0 ? send(how, { x: p.x, y: p.y }) : send(how, { x: p.x, y: p.y }, picked().filter((id) => id !== one)) && send(how, { x: p.x, y: p.y }, [one]); if (went) { if (gift) G.Items.call(gift); V.mark(how, p.x, p.y); G.sound(how === 'amove' ? 'attack' : 'move'); learn(how); }
  }
  const at = () => { const m = middle(picked()); return [m.x, m.y]; }, drop = () => { if (I.aim) cancel(); }; // 다른 명령을 내리면 겨누기는 끝난다
  const plainOrder = (type, word, queue) => { drop(); if (send(type, null, picked(), queue)) { V.say(...at(), word, '#ffffff', 16); G.sound('move'); } };
  const act = {
    stop: () => plainOrder('stop', '멈춰!', false), hold: () => plainOrder('hold', '지켜!', I.shift),
    loose() { const l = picked(), wide = l.filter((id) => unit(id).spread).length * 2 > l.length; plainOrder(wide ? 'gather' : 'spread', wide ? '모여!' : '흩어져!', false); },
    // 후퇴: 전진과 같이 고른 병사가 캠프로(고른 병사가 없으면 모두). 캠프가 눈폭풍에 먹혔거나 45초(걸어가 고치고 돌아올 시간) 안에 먹힐 것이면 캠프 쪽의 안전한 자리로
    retreat() { drop(); if (!live()) return; if (!picked().length) I.all(); const men = picked().map(unit).filter((u) => !u.guide), some = I.part(); if (!men.length) { G.sound('no'); return; } if (!some) G.pilot.set(false); /* 부관이 도로 데리고 나가지 않게 */ const wide = men.length > 1 ? B().formation(men, B().storm().x, B().storm().y, 1, 0, men.filter((u) => u.spread).length * 2 > men.length).reduce((m, q, i) => Math.max(m, Math.hypot(q.x - B().storm().x, q.y - B().storm().y) + men[i].r), 0) : 0; /* 모여 섰을 때 가장 바깥 병사까지. 이만큼 안쪽으로 들어가야 가장자리도 새 원 안에 선다 */ const s = B().storm(), mid = middle(men.map((u) => u.id)), c = G.Flags.home(mid.x, mid.y), soon = B().now + 1350, f = B().storm(soon), r = Math.max(0, Math.min(s.r, f.next && f.next.from <= soon ? f.next.r : f.r) - Math.max(4, wide + 1.5)), d = Math.hypot(c.x - s.x, c.y - s.y), k = Math.min(1, r / d), p = { x: s.x + (c.x - s.x) * k, y: s.y + (c.y - s.y) * k }, all = men.map((u) => u.id); if (send('move', p, all, false)) { const m = middle(all); I.home = p; homing = all; V.mark('home', p.x, p.y); V.say(m.x, m.y, some ? `${some}명 후퇴!` : '모두 후퇴!', '#ffffff', 18); G.sound('move'); } }
  };
  // 일부만 골랐으면 그 수(전진과 후퇴 단추에 적는다), 모두이거나 없으면 0
  I.part = () => { const n = picked().filter((id) => !unit(id).guide).length; return n && n < army().filter((u) => !u.guide).length ? n : 0; };
  // 후퇴하는 중인가: 후퇴를 받은 병사의 절반 넘게 아직 그리로 달리고 있다
  let homing = [];
  I.fleeing = () => { if (!I.home) return false; const l = homing.map(unit).filter((u) => u && u.alive); return l.filter((u) => u.order.type === 'move' && gapTo(u.order, I.home) < 16).length * 2 > l.length; };
  // 누르고 찍는 명령(싸우며 가기, 이동, 순찰)을 겨눈다. 다음 왼쪽 누르기에 나간다
  I.aimAt = (how) => { if (!live()) return; if (!picked().length) { send(how); return; } I.aim = { kind: how, sent: false }; G.UI.dirty = true; };
  function cancel() { I.aim = null; G.UI.dirty = true; }
  // 겨눈 자리에 쓴다. Shift 를 누르고 있으면 이어서 찍고, 떼면 끝난다
  // 같은 편을 눌러 이동시키면 따라간다. 자기만 골랐으면 그냥 이동이다
  function follow(id, p) { const l = picked(); if (l.length === 1 && l[0] === id) { order(p, undefined, 'move'); return; } if (send('follow', { target: id })) { const u = unit(id); V.mark('move', u.x, u.y); G.sound('move'); learn('move'); } }
  function strike(p, target, pal) { const a = I.aim; if (a.kind === 'skill') { if (!castAt(p, target)) return; } else if (pal && a.kind === 'move') follow(pal.id, p); else order(p, a.kind === 'amove' ? target : undefined, a.kind); if (I.shift) { if (I.aim) I.aim.sent = true; } else cancel(); }

  // ───────── 스킬 ─────────
  // 앞에 선 병종 가운데 고른 병사만 쓴다. 병종이 가진 스킬 차례대로 Q W E R 이다
  const gear = (u) => (u ? u.skills : []), cdOf = (u, sk) => u.cds[u.skills.indexOf(sk)];
  const skillsOf = (slot) => (slot === 'guide' ? gear(guide()) : slot === null ? [] : gear(B().units.find((u) => u.owner === V.player && u.slot === slot && !u.guide)));
  const casters = (slot) => (slot === 'guide' ? (guide() && G.sel.has(guideId()) ? [guide()] : []) : army().filter((u) => u.slot === slot && G.sel.has(u.id))), ready = (u, sk) => cdOf(u, sk) <= 0 && !(sk.id === 'hatWhirl' && !(u.hats > 0)) && !(sk.id === 'plantFlag' && !B().flagOf(u)) && !u.job && u.fuse < 0 && !(u.act === 'windup' && u.actKind === 'skill'), wait = (l, sk) => Math.min(...l.map((u) => cdOf(u, sk))), soon = (l, sk) => Math.max(1, Math.ceil(wait(l, sk) / 30));
  // 다른 스킬을 쓰는 중이지만 이 스킬은 준비된 병사: 엔진이 하나까지 받아 두었다가 앞의 것이 끝나면 잇는다(u.then)
  const after = (u, sk) => cdOf(u, sk) <= 0 && u.fuse < 0 && u.castI >= 0 && u.skills[u.castI].id !== sk.id && (!!u.job || (u.act === 'windup' && u.actKind === 'skill'));
  I.after = after; let glow = null; /* 북 글쇠를 누른 뒤 잠깐 그 북의 원 하나를 보인다 */ let aimedAt = -9999; // 마지막으로 겨누던 때. 겨누다 어긋난 클릭에는 오른쪽 클릭 안내를 띄우지 않는다
  function cast(n) { // 글쇠나 단추를 눌렀다. n: 앞에 선 병종의 몇째 스킬. 자리가 필요 없는 스킬은 바로 쓰고, 아니면 겨눈다
    if (!live()) return; const slot = I.front(), sk = skillsOf(slot)[n], list = slot === null ? [] : casters(slot); if (sk && DRUMS.includes(sk.id)) { const r = I.reach(n); glow = { n, t: performance.now(), who: r && r.who }; } const no = (why) => { G.UI.toast(why); G.sound('no'); }; if (!list.length) { no('고른 병사가 없어요. ' + I.keyName.all + ' 로 모두 골라요'); return; } if (!sk) return;
    if (I.shift) { if (sk.cast !== 'instant') { I.aim = { kind: 'skill', slot, sk, sent: false }; G.UI.dirty = true; } else line(sk, list, null); return; } // Shift: 지금 하는 일 다음에 쓴다. 아직 준비가 안 됐어도 줄에 세운다
    if (sk.id === 'plantFlag' && !G.Flags.held()) { no('든 깃발이 없어요. 상대 깃발에 5초 붙어 있으면 뽑아요'); return; }
    const can = list.some((u) => ready(u, sk)) ? (u) => ready(u, sk) : (u) => after(u, sk); if (!list.some(can)) { if (sk.id === 'hatWhirl' && wait(list, sk) <= 0 && !list.some((u) => u.hats > 0)) { no('모은 모자가 없어요. 곁에서 적이 쓰러지면 주워요'); return; } const mute = Math.max(...list.map((u) => u.muteT || 0)); if (mute > 0 && wait(list, sk) <= mute + 1) { no(`박자를 놓쳤어요. ${Math.ceil(mute / 30)}초 뒤에 쓸 수 있어요`); return; } const now = list.some((u) => u.cast && u.cast.id === sk.id && u.act === 'windup' && u.actKind === 'skill'); /* 스킬 칸과 같은 기준. 다른 스킬을 쓰는 중인 것을 이 스킬을 쓰는 중이라 하지 않는다 */ no(now ? `${sk.name}: 쓰는 중이에요` : wait(list, sk) > 0 ? `${sk.name}: ${soon(list, sk)}초 뒤에 쓸 수 있어요${sk.auto && B().autoOn(V.player, slot, sk.id) ? '. 직접 쓰려면 <자동>을 눌러 끄세요' : ''}` : `${sk.name}: 하던 스킬이 끝나면 쓸 수 있어요`); return; } if (sk.cast !== 'instant') { I.aim = { kind: 'skill', slot, sk, sent: false }; G.UI.dirty = true; return; }
    let ids = list.filter(can).map((u) => u.id); const near = (u, r) => bodies().some((e) => e.team !== u.team && spied(u.team, e) && gapTo(e, u) - e.r <= r); drop();
    if (sk.id === 'lightFuse' || sk.id === 'flash') { ids = ids.filter((id) => near(unit(id), sk.id === 'flash' ? sk.p.rOut : 2.3)); if (!ids.length) { no('적 곁에 있을 때 터뜨려요'); return; } }
    if (sk.id === 'hardBrake') { ids = ids.filter((id) => unit(id).rp === 'run' || unit(id).rp === 'line'); if (!ids.length) { no('썰매가 달릴 때 멈춰 세워요'); return; } }
    if (sk.id === 'patchUp') { ids = ids.filter((id) => unit(id).hp < unit(id).maxHp); if (!ids.length) { no('다친 데가 없어요'); return; } }
    if (sk.id === 'pit' || sk.id === 'bellTrap' || sk.id === 'springPad') { ids = ids.filter((id) => B().pitAllowed(unit(id))); if (!ids.length) { no('다른 구덩이와 너무 가까워요'); return; } }
    if (['packed', 'pounce', 'bounce', 'headwind', 'stomp', 'shieldPush', 'tumble', 'snowFling', 'pointBlank', 'mittenGrab', 'drag'].includes(sk.id) && !list.some((u) => near(u, reachOf(u, sk)))) { if (!stalk(sk, ids)) no('둘레에 적이 안 보여요'); return; }
    G.command({ player: V.player, type: 'skill', skill: sk.id, units: ids }); if (!DRUMS.includes(sk.id)) { hop(ids); G.sound('skill'); } learn('skill'); // 북은 엔진이 받은 뒤에(ready 사건) 북채를 들며 소리를 낸다. 거절되면 까닭만 뜬다
  }
  // 짧은 거리의 스킬을 멀리서 눌렀다: 거절하지 않고 한 명이 다가가서 쓴다. 커서 곁의 적이 먼저이고, 없으면 가장 가까운 적이다. 다른 명령을 받으면 그만둔다
  const stalks = new Map(), reachOf = (u, sk) => u.r + (sk.p.range || sk.p.dist || sk.p.radius);
  function stalk(sk, ids) {
    const men = ids.map(unit).filter((u) => u && ready(u, sk) && !stalks.has(u.id)); if (!men.length) return ids.some((id) => stalks.has(id)); // 벌써 가는 중이다
    const c = I.cursor.over ? W.toField(I.cursor.x, I.cursor.y) : null, foes = bodies().filter((e) => e.team !== men[0].team && spied(men[0].team, e)); let aim = c && closest(c, foes.filter((e) => gapTo(e, c) - e.r <= 1.5)), who = aim && closest(aim, men);
    if (!aim) { let d = 14; for (const u of men) for (const e of foes) if (gapTo(u, e) < d) { d = gapTo(u, e); aim = e; who = u; } } if (!aim) return false;
    const on = !!I.advance && I.advance.ids.includes(who.id); halt([who.id]); leave([who.id]); stalks.set(who.id, { sk, target: aim.id, until: B().now + 240, on }); V.say(who.x, who.y, '다가가서 써요', '#ffffff', 15); V.focus = { id: aim.id, t: V.wall() }; G.sound('move'); creep(true); return true;
  }
  function creep(now) {
    if (!now && B().now % 5 !== 0) return;
    for (const [id, q] of Array.from(stalks)) {
      const u = unit(id), e = unit(q.target), end = () => { stalks.delete(id); if (q.on && I.advance && alive(id)) I.advance.ids.push(id); };
      if (!alive(id) || !alive(q.target) || !spied(u.team, e) || !ready(u, q.sk) || B().now > q.until) { end(); if (alive(id)) G.command({ player: V.player, type: 'amove', units: [id], x: u.x, y: u.y }); continue; }
      if (gapTo(u, e) - e.r <= reachOf(u, q.sk) - 0.3) { end(); G.command({ player: V.player, type: 'skill', skill: q.sk.id, units: [id] }); hop([id]); G.sound('skill'); learn('skill'); continue; }
      if (now || B().now % 10 === 0) G.command({ player: V.player, type: 'move', units: [id], x: e.x, y: e.y });
    }
  }
  // 겨눈 자리에 한 명이 쓴다. 엔진이 가장 가까운 사람을 고른다. 같은 스킬은 pressGap 안에 다시 받지 않으므로, 빨리 이어 누른 것은 줄에 세워 차례로 보낸다
  const runs = new Map(), lastPress = new Map(), gate = (sk) => (lastPress.has(sk.id) ? lastPress.get(sk.id) + B().R.skill.pressGap + 1 : -1);
  // 날려 보낼 쪽까지 고르는 스킬(뒷발차기): 적의 몸 가운데에서 커서 쪽. 가운데를 눌렀으면 null(엔진이 바깥쪽으로 날린다). 적이 움직여도 쪽이 안 바뀌게 먼 점으로 준다
  function fling(id) { const u = unit(id), s = V.units.get(id), c = W.toScreen(s.rx ?? u.x, s.ry ?? u.y, 0.45), a = W.toField(c.x, c.y), p = W.toField(I.cursor.x, I.cursor.y), dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy); return d < u.r * 0.35 ? null : { x: u.x + dx / d * 40, y: u.y + dy / d * 40 }; }
  // 스킬 줄 세우기. 누가 쓸지, 차례가 왔을 때 쓸 수 있는지는 엔진이 본다
  function line(sk, list, to) { const ids = list.map((u) => u.id); G.command(Object.assign({ player: V.player, type: 'skill', skill: sk.id, units: ids, queue: true }, to)); if (ids.includes(guideId())) I.guideFree = B().now + 600; hop(ids); G.sound('skill'); learn('skill'); }
  function castAt(p, target) {
    if (I.shift) { const { sk, slot } = I.aim, list = casters(slot); if (!list.length) { cancel(); return false; } if (sk.cast === 'target' && target === undefined) { G.UI.toast('적을 눌러 주세요'); G.sound('no'); return false; } const to = sk.cast === 'target' ? Object.assign({ target }, sk.aimed ? fling(target) : null) : inside(p), s = sk.cast === 'target' ? unit(target) : to; line(sk, list, to); V.mark('skill', s.x, s.y, to.target, to.target === undefined ? sk.p.length ? sk.p.length / 2 : sk.p.rOut || sk.p.radius : 0); return true; }
    const a = I.aim, key = `${a.slot}/${a.sk.id}`, on = casters(a.slot), hot = on.filter((u) => ready(u, a.sk)), can = hot.length ? hot : on.filter((u) => after(u, a.sk)); if (!can.length) { cancel(); return false; }
    // 가까이는 못 던지는 스킬(투석기): 충분히 떨어진 사람에게만 맡긴다. 아무도 없으면 까닭을 말하고 겨눔을 이어 간다
    const min = a.sk.p.minRange, q = min && inside(p), fit = min ? can.filter((u) => Math.hypot(q.x - u.x, q.y - u.y) >= min) : can; if (!fit.length) { G.UI.toast('너무 가까워요. 회색 원 밖을 눌러요'); G.sound('no'); return false; }
    const ids = hot.length ? fit.map((u) => u.id) : [], late = hot.length ? [] : fit.map((u) => u.id); if (a.sk.cast === 'target' && target === undefined) { G.UI.toast('적을 눌러 주세요'); G.sound('no'); return false; }
    if (late.length) { const to = a.sk.cast === 'target' ? Object.assign({ target }, a.sk.aimed ? fling(target) : null) : inside(p), s = target === undefined || a.sk.cast !== 'target' ? to : unit(target); G.command(Object.assign({ player: V.player, type: 'skill', skill: a.sk.id, units: late }, to)); V.mark('skill', s.x, s.y, to.target, to.target === undefined ? a.sk.p.rOut || a.sk.p.radius : 0); G.sound('skill'); learn('skill'); return true; }
    const run = runs.get(key) || { sk: a.sk, jobs: [] }, to = a.sk.cast === 'target' ? Object.assign({ target }, a.sk.aimed ? fling(target) : null) : inside(p), free = ids.length - run.jobs.length; if (free <= 0) { G.sound('no'); return false; } run.jobs.push({ ids, to }); runs.set(key, run); const P = a.sk.p, s = target === undefined || a.sk.cast !== 'target' ? to : unit(target); V.mark('skill', s.x, s.y, to.target, to.target === undefined ? P.rOut || P.radius : 0); G.sound('skill'); pump(key); learn('skill'); return true;
  }
  function pump(key) {
    const q = runs.get(key); if (!q || B().now < gate(q.sk)) return; const j = q.jobs.shift(); if (!q.jobs.length) runs.delete(key); if (!j) return; const ids = j.ids.filter((id) => alive(id) && ready(unit(id), q.sk)); if (!ids.length || (j.to.target !== undefined && !alive(j.to.target))) return;
    G.command(Object.assign({ player: V.player, type: 'skill', skill: q.sk.id, units: ids }, j.to)); lastPress.set(q.sk.id, B().now); if (ids.includes(guideId())) I.guideFree = B().now + 300; const s = j.to.target === undefined ? j.to : unit(j.to.target); V.note(s.x, s.y);
  }
  const leave = (ids) => { for (const id of ids) stalks.delete(id); for (const [k, q] of runs) { for (const j of q.jobs) j.ids = j.ids.filter((id) => !ids.includes(id)); q.jobs = q.jobs.filter((j) => j.ids.length); if (!q.jobs.length) runs.delete(k); } }; // 다른 명령을 받은 사람은 줄에서 빠진다
  I.step = () => { if (!live()) return; for (const key of Array.from(runs.keys())) pump(key); creep(); march(); idle(); };
  // 단추: 왼쪽 = 글쇠와 같은 일, 오른쪽이나 구석의 '자동' 표시 = 저절로 쓰기 켬/끔
  I.bindSkill = (el, n) => { el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') I.peek = n; }); el.addEventListener('pointerleave', () => { if (I.peek === n) I.peek = -1; }); el.addEventListener('contextmenu', (e) => e.preventDefault()); el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); I.shift = e.shiftKey; if (e.target.classList.contains('ask')) return; /* 설명만 본다(battle-tip.js). 스킬은 나가지 않는다 */ if (e.button === 2 || (e.button === 0 && e.target.classList.contains('auto'))) auto(n); else if (e.button === 0) cast(n); }); };
  // 북처럼 겨누지 않고 둘레에 듣는 스킬이 지금 닿는 데: 칠 사람(엔진과 같은 기준으로 고른다)과 걸릴 병사. 단추에 마우스를 올린 동안만 보인다
  // 북 곁에 아군이 있는데 모두 못 듣는 때인가: 한 병사는 한 번에 한 가락만 듣고, 끝난 뒤에도 잠깐 쉰다. 가장 먼저 들을 병사까지 남은 초(on: 아직 듣는 중), 아니면 null
  I.deaf = (id) => {
    const b = B(), all = army().filter((u) => gear(u).some((k) => k.id === id)), on = all.filter((u) => G.sel.has(u.id)); let first = null;
    for (const u of on.length ? on : all) { const r = gear(u).find((k) => k.id === id).p.radius; for (const v of b.bodies) if (v.team === u.team && v !== u && v.drumBar > b.now && Math.hypot(v.x - u.x, v.y - u.y) - v.r <= r && (!first || v.drumBar < first.drumBar)) first = v; }
    return first && { on: first.drumT > 0, sec: Math.ceil((first.drumBar - b.now) / 30) };
  };
  I.peek = -1; const DRUMS = ['chargeDrum', 'dreadDrum', 'holdDrum', 'offbeat'];
  // 방금 친 북이 몇 명에게 들었나. 2초 동안은 다음 북의 미리보기 대신 이것을 보인다. 미끼도 진짜처럼 함께 센다
  let struck = null; const DID = { offbeat: ['막음', '막음'], dreadDrum: ['꺾음', '기 꺾음'], chargeDrum: ['받음', '힘 받음'], holdDrum: ['받음', '힘 받음'] };
  I.struck = (e, id, n) => { if (B().units[e.id].owner !== V.player) return; const fakes = id === 'offbeat' || id === 'dreadDrum' ? (B().decoys || []).filter((w) => w.team !== e.team && (id === 'offbeat' ? w.muteT : w.dreadN) > 0 && gapTo(w, e) - w.r <= e.r).length : 0; struck = { b: B(), id, n: n + fakes, x: e.x, y: e.y, at: B().now }; };
  I.did = (id) => { if (!struck || struck.b !== B() || B().now - struck.at >= 60 || (id && struck.id !== id)) return null; const w = DID[struck.id]; return { x: struck.x, y: struck.y, short: struck.n ? `${struck.n}명 ${w[0]}` : '0명', text: struck.n ? `${struck.n}명 ${w[1]}` : '아무도 안 맞았어요' }; };
  I.spent = () => { const k = I.front(), l = k === null ? [] : skillsOf(k), n = l.findIndex((o) => o.id === 'offbeat'), q = n >= 0 && I.reach(n); return !!q && q.spent; };
  I.reach = (n, one) => {
    const slot = I.front(), sk = live() && slot !== null ? skillsOf(slot)[n] : null, off = !!sk && sk.id === 'offbeat', foe = off || (!!sk && sk.id === 'dreadDrum'); if (!sk || !DRUMS.includes(sk.id)) return null; const list = casters(slot), able = one ? [one] : list.filter((u) => ready(u, sk)), b = B(), hits = (u) => (off ? b.muteFor(u, sk.p) : b.live.filter((v) => (foe ? b.canGloom(u, v, sk.p) : b.canDrum(u, v, sk.p)))).concat(foe ? G.Ruse.list().filter((v) => gapTo(u, v) - v.r <= sk.p.radius && !(off && v.muteBar > b.now)) : []);
    let who = null, hit = []; for (const u of able.length ? able : list) { const h = hits(u); if (!who || (u.beat > 0 ? -1000 : 0) + h.length > (who.beat > 0 ? -1000 : 0) + hit.length) { who = u; hit = h; } } return who && { who, hit, foe, off, spent: off && !hit.length && bodies().some((v) => v.team !== who.team && v.muteBar > b.now && spied(who.team, v) && gapTo(who, v) - v.r <= sk.p.radius), deaf: foe || hit.length ? null : I.deaf(sk.id), hold: sk.id === 'holdDrum', r: sk.p.radius };
  };
  function auto(n) { const slot = I.front(), sk = skillsOf(slot)[n]; if (!live() || !sk || !sk.auto) return; const on = !B().autoOn(V.player, slot, sk.id); G.command({ player: V.player, type: 'autoSkill', slots: [slot], skill: sk.id, on }); G.UI.toast(`${sk.name}: 저절로 쓰기 ${on ? '켬' : '끔'}`); setTimeout(() => { G.UI.dirty = true; }, 60); }

  // ───────── 전진: 적을 만날 때까지, 마지막 적까지 스스로 찾아간다 ─────────
  // 아는 것만 쓴다: 보이는 적 → 마지막으로 본 자리 → 눈먼지 → 적 캠프 → 눈폭풍 안에서 안 본 곳(적 캠프 가까이부터)
  const CELL = 8; let seenGrid = null, still = 0; I.advance = null; I.bored = false;
  const cellOf = (x, y) => Math.floor(clamp(y, 0, W.field.h - 0.01) / CELL) * Math.ceil(W.field.w / CELL) + Math.floor(clamp(x, 0, W.field.w - 0.01) / CELL);
  function noteSeen() { const team = B().players[V.player].team, nx = Math.ceil(W.field.w / CELL), ny = Math.ceil(W.field.h / CELL); if (!seenGrid) seenGrid = new Float64Array(nx * ny).fill(-1); for (let i = 0; i < seenGrid.length; i++) if (B().seesPoint(team, Math.min(W.field.w - 1, (i % nx + 0.5) * CELL), Math.min(W.field.h - 1, (Math.floor(i / nx) + 0.5) * CELL))) seenGrid[i] = B().now; }
  // 눈폭풍 안쪽으로 당긴 자리
  function safe(p) { const s = B().storm(), r = s.next ? s.next.r : s.permille ? s.r : Infinity, d = Math.hypot(p.x - s.x, p.y - s.y), rim = Math.max(0, r - 2); return inside(d > rim ? { x: s.x + (p.x - s.x) * rim / d, y: s.y + (p.y - s.y) * rim / d } : p); }
  const isSafe = (p) => gapTo(safe(p), p) < 1.5;
  function likely(from) {
    const O = B().observe(V.player), unseen = (p) => !B().seesPoint(O.team, p.x, p.y), body = O.foes.filter((e) => !e.guide).concat(G.Ruse.list()); if (!seenGrid) noteSeen();
    const twin = O.foeCamps.length === 3 ? (V.player ^ 1) - ((V.player ^ 1) > V.player ? 1 : 0) : -1, nearCamp = (l) => l.reduce((m, p) => (!m || gapTo(p, from) - p.bias < gapTo(m, from) - m.bias ? p : m), null); /* 넷이 싸울 때 거리가 같은 이웃이 둘이면 나를 치러 오는 쪽(commander.js firstFoe)으로 간다 */ const c = nearCamp(O.foeCamps.map((p, i) => ({ x: p.x, y: p.y, bias: i === twin ? 4 : 0 })).filter((p) => isSafe(p) && seenGrid[cellOf(p.x, p.y)] < 0));
    // 싸우는 병사는 멀리서도 드러난다. 맵 반대쪽의 싸움에 끌려가면 코앞의 이웃과 엇갈리므로, 아직 안 본 가까운 캠프보다 먼 것은 뒤로 미룬다
    const far = c ? Math.max(24, gapTo(c, from)) : Infinity;
    const by = (l) => closest(from, l.filter((p) => (isSafe(p) || gapTo(p, from) < 14) && gapTo(p, from) <= far)), hit = by(body); if (hit) return { x: hit.x, y: hit.y, kind: 'foe' };
    const g = by(O.ghosts.filter(unseen)); if (g) return { x: g.x, y: g.y, kind: 'ghost' }; const d = by(O.dust().filter(unseen)); if (d) return { x: d.x, y: d.y, kind: 'dust' };
    if (c) return { x: c.x, y: c.y, kind: 'camp' };
    const nx = Math.ceil(W.field.w / CELL); const home = closest(from, O.foeCamps); let best = null, top = Infinity; for (let i = 0; i < seenGrid.length; i++) { const p = inside({ x: (i % nx + 0.5) * CELL, y: (Math.floor(i / nx) + 0.5) * CELL }); if (!isSafe(p)) continue; const v = gapTo(p, from) + (home ? gapTo(p, home) * 0.7 : 0) + (seenGrid[i] < 0 ? 0 : 400 - Math.min(300, (B().now - seenGrid[i]) / 6)); if (v < top) { top = v; best = p; } } return best ? { x: best.x, y: best.y, kind: 'look' } : { x: B().storm().x, y: B().storm().y, kind: 'look' };
  }
  const working = (u) => u.job || (u.act === 'windup' && u.actKind === 'skill') || u.fuse >= 0 || (u.stealth && u.stealth.on), fighting = (u) => u.target >= 0 && u.order.type !== 'move';
  I.go = () => { // 전진 단추. 고른 병사가 없으면 모두에게
    if (!live()) return; if (I.lost()) { const ids = sent().ids; I.visit(flock(ids.filter(alive).map(unit))); I.follow = () => ids.filter(alive).map(unit); return; } /* 부대 보기를 누르면 화면을 직접 움직일 때까지 그 부대를 따라간다 */ if (!picked().length) I.all(); const ids = picked().filter((id) => !unit(id).guide); if (!ids.length) { G.sound('no'); return; } drop(); leave(ids); still = 0; if (army().every((u) => u.guide || ids.includes(u.id))) G.pilot.set(false); I.advance = { ids, goal: null, at: -999 }; hop(ids); G.sound('attack'); V.say(...at(), '전진!', '#ffffff', 18); march(true); learn('advance'); G.UI.dirty = true;
  };
  // 전진하던 부대가 화면 밖에 있나. 이때 전진 단추는 그 부대를 보여 준다
  const sent = () => I.advance || (G.pilot.on ? { ids: army().filter((u) => !u.guide).map((u) => u.id), goal: 0 } : null); // 전진시켰거나 부관이 데리고 나간 병사
  // 부관이 모두를 데리고 있으면 늘 부대 보기다. 화면에 들어왔다고 전진으로 바뀌면, 한 번 더 누른 사람이 뜻하지 않게 지휘를 돌려받는다
  I.lost = () => { if (G.pilot.on && !I.part() && army().some((u) => !u.guide)) return true; const A = sent(); if (!A || A.goal === null) return false; const l = A.ids.filter(alive).map(unit), p = picked(); return l.length > 0 && (!p.length || p.every((id) => A.ids.includes(id) || unit(id).guide)) && !l.some((u) => W.onScreen(W.toScreen(u.x, u.y, 0.5))); };
  function march(first) {
    const A = I.advance; if (!A) return; if (!first && B().now % 10 !== 0) return; const us = A.ids.filter(alive).map((id) => B().units[id]); A.ids = us.map((u) => u.id); if (!us.length) { I.advance = null; wiped = true; G.UI.dirty = true; return; }
    const main = us.filter((u) => !u.def.stealth), c = middle((main.length ? main : us).map((u) => u.id)), raw = likely(c), goal = Object.assign(raw, safe(raw)), moved = !A.goal || gapTo(goal, A.goal) > 4, war = us.filter(fighting).length * 3 > us.length;
    // 싸우는 동안에는 흔들지 않는다. 목표가 바뀌면 모두에게, 아니면 멈춰 선 사람에게만 다시 말한다
    // 스파이도 싸우며 가기로 보낸다: 엔진이 무리 뒤를 따르게 하고, 틈이 보이면 저절로 눈덩이를 묻으러 다녀온다. 돌아오는 길(move)은 끊지 않는다
    const back = (u) => !first && u.def.stealth && u.order.type === 'move';
    const list = us.filter((u) => !back(u) && !working(u) && (first || (!fighting(u) && (u.order.type === 'idle' || (!war && moved && B().now - A.at >= 30))))); if (!list.length) return; if (!first && gapTo(goal, c) < 1.5 && goal.kind !== 'foe') return;
    G.command({ player: V.player, type: 'amove', units: list.map((u) => u.id), x: goal.x, y: goal.y }); if (first || list.length * 2 > main.length) { A.goal = goal; A.at = B().now; } if (first) { V.mark('amove', goal.x, goal.y); }
  }
  const halt = (ids) => { wiped = false; if (!I.advance) return; I.advance.ids = I.advance.ids.filter((id) => !ids.includes(id)); if (!I.advance.ids.length) { I.advance = null; G.UI.dirty = true; } };
  // 할 일 없이 2초 넘게 서 있으면 전진 단추가 숨 쉰다
  function idle() {
    if (B().now % 15 !== 0) return; noteSeen(); const l = army().filter((u) => !u.guide), lazy = l.filter((u) => u.order.type === 'idle' && u.target < 0 && !u.job && u.act === '' && Math.hypot(u.vx, u.vy) < 0.3);
    still = l.length && lazy.length * 2 > l.length && !I.advance ? still + 15 : 0; const on = still > 60; if (on !== I.bored) { I.bored = on; G.UI.dirty = true; }
  }

  // ───────── 무엇을 눌렀나 ─────────
  // 화면 위의 자리에서 가장 가까운 유닛. tol 은 몸 밖으로 더 봐주는 px
  function unitAt(x, y, want, tol) {
    let best = null, bd = Infinity;
    for (const u of bodies()) { if (!want(u)) continue; const s = V.units.get(u.id), p = W.toScreen(s.rx ?? u.x, s.ry ?? u.y, 0.45), d = Math.hypot(p.x - x, (p.y - y) * 0.85) - Math.max(Math.max(u.r, 0.42) * W.px, tol ? 17 : 0); if (d < tol && d < bd) { bd = d; best = u; } }
    return best;
  }
  // 걷는 내 병사가 지나온 자리(0.4초). 눈으로 보고 누르는 사이에 걸어가 버린 병사를 왼쪽 클릭으로 고를 때만 쓴다
  const trail = new Map(); let trailOf = null; I.late = 400;
  I.trace = () => {
    const t = performance.now(); if (trailOf !== B()) { trailOf = B(); trail.clear(); }
    for (const u of army()) { const s = V.units.get(u.id), x = s.rx ?? u.x, y = s.ry ?? u.y; let l = trail.get(u.id); if (!l) trail.set(u.id, l = []); const q = l[l.length - 1]; if (q && Math.hypot(q.x - x, q.y - y) < 0.05) q.t = t; else l.push({ x, y, t }); while (l.length && t - l[0].t > I.late) l.shift(); }
  };
  // 지금 커서 밑에 아무도 없을 때만. 그 자리를 막 지나간 병사 가운데 지금 커서에 가장 가까운 한 명
  function passedAt(x, y) {
    if (!I.late || unitAt(x, y, (u) => u.team === B().players[V.player].team || spied(B().players[V.player].team, u), 5)) return null; let best = null, bd = Infinity; const t = performance.now();
    for (const u of army()) {
      const l = trail.get(u.id), r = Math.max(Math.max(u.r, 0.42) * W.px, 17), far = (a) => { const p = W.toScreen(a.x, a.y, 0.45); return Math.hypot(p.x - x, (p.y - y) * 0.85); }; if (!l || !l.some((a) => t - a.t <= I.late && far(a) < r)) continue;
      const s = V.units.get(u.id), d = far({ x: s.rx, y: s.ry }); if (d < bd) { bd = d; best = u; }
    }
    return best;
  }
  const foeAt = (x, y, tol) => unitAt(x, y, (u) => u.team !== B().players[V.player].team && spied(B().players[V.player].team, u), tol), ownAt = (x, y, tol) => unitAt(x, y, (u) => u.owner === V.player, tol), palAt = (x, y) => unitAt(x, y, (u) => u.team === B().players[V.player].team, 0);
  // 오른쪽 클릭: 몸에서 한 몸 크기 안이면 그 적으로 본다. 몸을 살짝 벗어난 클릭이 적들에게서 멀어지는 쪽이면 물러나려는 것이니 이동으로 둔다
  function aimed(x, y) {
    const hit = foeAt(x, y, 9); if (hit) return hit; const team = B().players[V.player].team, seen = (u) => u.team !== team && spied(team, u); let best = null, bd = Infinity;
    for (const u of bodies()) { if (!seen(u)) continue; const s = V.units.get(u.id), p = W.toScreen(s.rx ?? u.x, s.ry ?? u.y, 0.45), r = Math.max(u.r, 0.42) * W.px, d = Math.hypot(p.x - x, (p.y - y) * 0.85) - r; if (d < Math.max(9, r * 2) && d < bd) { bd = d; best = u; } }
    const ids = best ? picked() : []; if (!ids.length) return null; const m = middle(ids), p = W.toField(x, y); let ex = 0, ey = 0, n = 0; for (const u of bodies()) if (seen(u) && Math.hypot(u.x - m.x, u.y - m.y) < 12) { ex += u.x; ey += u.y; n++; } if (!n) { ex = best.x; ey = best.y; n = 1; }
    const away = (p.x - m.x) * (ex / n - m.x) + (p.y - m.y) * (ey / n - m.y) < 0 || Math.hypot(p.x - best.x, p.y - best.y) > Math.hypot(m.x - best.x, m.y - best.y); return away ? null : best;
  }
  function boxed(x0, y0, x1, y1) { const l = Math.min(x0, x1), r = Math.max(x0, x1), t = Math.min(y0, y1), d = Math.max(y0, y1); return army().filter((u) => { const s = V.units.get(u.id), p = W.toScreen(s.rx, s.ry, 0.4); return p.x > l - 8 && p.x < r + 8 && p.y > t - 8 && p.y < d + 8; }).map((u) => u.id); }
  const kin = (u) => army().filter((o) => o.type === u.type && o.slot === u.slot && W.onScreen(W.toScreen(o.x, o.y), -20)).map((o) => o.id);


  // ───────── 마우스 ─────────
  // 누르는 순간 한 번만 듣는다. pointerdown 은 다른 단추를 누른 채면 오지 않으므로 mousedown 을 쓴다. A 왼쪽 다음 바로 오른쪽을 눌러도 빠지지 않는다
  let clickAt = 0, clickId = -1, clickX = 0, clickY = 0, pan = null; const which = (e) => (e.button === 2 && e.ctrlKey ? 0 : e.button); // 맥에서 Ctrl+누르기를 오른쪽으로 바꾸는 브라우저가 있다
  document.addEventListener('contextmenu', (e) => { if (G.playing || e.target === view) e.preventDefault(); });
  view.addEventListener('mousedown', (e) => {
    e.preventDefault(); if (document.activeElement && document.activeElement.type === 'range') document.activeElement.blur(); if (!live()) return; hover(e); I.shift = e.shiftKey; const key = which(e), p = W.toField(e.clientX, e.clientY);
    if (key === 1) { pan = { x: e.clientX, y: e.clientY }; return; }
    if (key === 2) { if (G.conf.mouseTip < 9) { G.conf.mouseTip = 9; G.save(); } I.mouseTip = null; if (I.aim) { cancel(); return; } const foe = G.Items.hover(I.cursor) ? foeAt(e.clientX, e.clientY, 0) : aimed(e.clientX, e.clientY); /* 선물 위에서는 적을 바로 짚었을 때만 공격이다 */ const pal = foe || G.Items.hover(I.cursor) ? null : palAt(e.clientX, e.clientY); if (pal) follow(pal.id, p); else order(p, foe ? foe.id : undefined, 'move'); return; }
    if (key === 0 && !I.aim && onHome(e.clientX, e.clientY)) { I.lookAt(core.x, core.y); learn('scroll'); return; } // 화면 밖 '내 부대' 화살표
    if (key !== 0) return; if (I.aim) { const foe = foeAt(e.clientX, e.clientY, G.Items.hover(I.cursor) ? 0 : 9); strike(p, foe ? foe.id : undefined, foe || G.Items.hover(I.cursor) ? null : palAt(e.clientX, e.clientY)); return; }
    I.drag = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, add: e.shiftKey, on: false };
  });
  const onHome = (x, y) => !!V.homeAt && !!core && Math.hypot(V.homeAt.x - x, V.homeAt.y - y) < 28;
  // 화면 밖 선물의 표시를 오른쪽 클릭: 작은 지도에서 찍은 것과 같은 이동 명령
  I.fetch = (e, it) => { if (!live() || which(e) !== 2) return false; I.shift = e.shiftKey; if (I.aim) cancel(); else order({ x: it.x, y: it.y }, undefined, 'move', true); return true; };
  const near12 = (e) => Math.hypot(e.clientX - clickX, e.clientY - clickY) <= 12;
  function hover(e) { I.cursor.x = e.clientX; I.cursor.y = e.clientY; I.cursor.over = true; gone = null; }
  view.addEventListener('mousemove', hover);
  // 눈밭에서 곧장 창 밖으로 나갔으면 나간 쪽으로 잠깐 더 옮긴다. 단추 위로 갔으면 멈춘다
  let gone = null; view.addEventListener('mouseleave', (e) => { I.cursor.over = false; if (e.relatedTarget) return; const x = e.clientX <= 2 ? -1 : e.clientX >= W.w - 2 ? 1 : 0, y = e.clientY <= 2 ? -1 : e.clientY >= W.h - 2 ? 1 : 0; gone = x || y ? { x, y, t: performance.now() } : null; });
  addEventListener('mousemove', (e) => {
    if (pan) { if (!(e.buttons & 4)) { pan = null; return; } const a = W.toField(pan.x, pan.y), c = W.toField(e.clientX, e.clientY); I.lookAt(W.x + a.x - c.x, W.y + a.y - c.y); pan = { x: e.clientX, y: e.clientY }; learn('scroll'); return; }
    const d = I.drag; if (!d) return; if (!(e.buttons & 1)) { I.drag = null; return; } d.x = e.clientX; d.y = e.clientY; if (Math.hypot(d.x - d.x0, d.y - d.y0) > 6) d.on = true;
  });
  addEventListener('mouseup', (e) => {
    if (e.button === 1) pan = null; const d = I.drag; if (!d || which(e) !== 0) return; I.drag = null; if (!live()) return;
    if (d.on) { const ids = boxed(d.x0, d.y0, d.x, d.y); if (ids.length) { pick(ids, d.add ? 'add' : undefined); learn('box'); } return; } // 빈 곳을 훑으면 고른 것을 그대로 둔다
    // 두 번 누르기는 같은 병사를 두 번이다. 걸어가서 몸이 빗나갔으면 바로 그 자리(12px)만 같은 병사로 본다
    const t = stamp(e), hit = ownAt(e.clientX, e.clientY, 5), was = t - clickAt < (d.add ? 350 : 500) ? unit(clickId) : null, same = !!was && was.alive && (hit ? hit.id === was.id || (hit.type === was.type && near12(e)) : near12(e));
    const u = same ? was : hit || passedAt(e.clientX, e.clientY); if (!u) { if (G.conf.mouseTip < 4 && performance.now() - aimedAt > 1500 && !foeAt(e.clientX, e.clientY, 9)) { G.conf.mouseTip++; G.save(); const q = document.getElementById('mini').getBoundingClientRect(); I.mouseTip = { x: Math.max(80, q.left + 66), y: q.top, t: performance.now() }; } return; } // 오른쪽 클릭을 한 번 써 보기 전까지만, 싸움터를 안 가리게 작은 지도 위에서 알려 준다
    if (same || e.ctrlKey || e.metaKey) { pick(kin(u), !d.add ? undefined : same ? 'add' : 'flip'); clickAt = same ? t : 0; return; }
    clickAt = t; clickId = u.id; clickX = e.clientX; clickY = e.clientY; pick([u.id], d.add ? 'flip' : undefined);
  });
  // 사람이 바꾼 배율은 다음 판에도, 다시 열어도 남긴다. 다 쓰러지고 구경하는 동안의 것은 남기지 않는다
  let keep = 0; function zoom(k) { W.setZoom(W.zoom * k); if (G.watching) return; learn('zoom'); G.conf.zoom = W.zoom; clearTimeout(keep); keep = setTimeout(G.save, 400); }
  view.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0011)); }, { passive: false });

  // ───────── 작은 지도: 왼쪽은 화면 옮기기(끌면 따라 움직임), 오른쪽은 명령, 겨누는 중이면 그 자리에 ─────────
  const mini = document.getElementById('mini'); let looking = false;
  const miniAt = (e) => { const r = mini.getBoundingClientRect(); return V.miniTo(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)); };
  mini.addEventListener('pointerdown', (e) => { if (!live()) return; e.preventDefault(); I.shift = e.shiftKey; const p = miniAt(e); if (e.button === 2) { if (I.aim) cancel(); else order(p, undefined, 'move', true); return; } if (e.button !== 0) return; if (I.aim) { strike(p); return; } looking = true; mini.setPointerCapture(e.pointerId); I.lookAt(p.x, p.y); learn('scroll'); });
  mini.addEventListener('pointermove', (e) => { if (looking) { const p = miniAt(e); I.lookAt(p.x, p.y); } });
  for (const k of ['pointerup', 'pointercancel']) mini.addEventListener(k, () => { looking = false; });

  // ───────── 글쇠 ─────────
  // e.code 로 읽으므로 한글 자판이어도 된다. 배치는 여기 한곳에만 있고, 카드와 단추와 도움말이 I.keyName 에서 이름을 읽는다
  const keys = new Set(), MAP = { skills: ['KeyQ', 'KeyW', 'KeyE', 'KeyR'] }; I.keyName = { skill: (k) => (MAP.skills[k] || '').replace('Key', ''), all: /Mac/.test(navigator.platform) ? '⌘A' : 'Ctrl+A' }; I.SKILLS = MAP.skills.length;
  // 캠프에 새로 온 병사를 고르고 그리로 간다. 온 병사가 없으면 모두
  I.gather = () => { if (!live()) return; const l = (V.come || []).filter(alive); if (!l.length) { I.all(); const c = flock(army()); if (c) I.visit(c); return; } V.come = null; pick(l); I.visit(middle(l)); };
  // 마지막으로 일이 벌어진 곳. 잇달아 누르면 그 앞의 일로 거슬러 간다
  let backAt = 0, backN = 0;
  function lastEvent() {
    const l = V.spots.filter((q) => V.wall() - q.t < 20).sort((a, b) => a.calm - b.calm || b.t - a.t), t = performance.now(), wait = Array.from(V.waiting).filter(alive);
    if (wait.length) { const c = middle(wait), rest = l.filter((q) => gapTo(q, c) > 8); l.length = 0; l.push(...rest); if (!picked().length || army().every((u) => V.waiting.has(u.id))) l.unshift(c); else l.push(c); } // 캠프에 남은 병사: 싸우는 부대가 없으면 맨 먼저
    if (!l.length) { const c = flock(army()); if (c) I.visit(c); return; } backN = t - backAt < 2500 ? (backN + 1) % l.length : 0; backAt = t; I.visit(l[backN]); learn('scroll');
  }
  // 화면 자리 기억하기. 스타크래프트1 의 Shift+F2~F4(기억)와 F2~F4(가기)
  const seats = new Map();
  function seat(code, keep) {
    if (!live()) return; const n = code, eul = /[24]$/.test(n) ? '를' : '을'; if (keep) { seats.set(n, { x: W.x, y: W.y }); G.sound('pick'); G.UI.toast(`이 자리를 기억했어요. ${n}${eul} 누르면 여기로 와요`); return; }
    const q = seats.get(n); if (!q) { G.UI.toast(`Shift+${n}${eul} 누르면 지금 보는 자리를 기억해요`); G.sound('no'); return; } I.lookAt(q.x, q.y); learn('scroll');
  }
  const KEY = { KeyA: () => I.aimAt('amove'), KeyM: () => I.aimAt('move'), KeyP: () => I.aimAt('patrol'), KeyS: act.stop, KeyH: act.hold, Space: lastEvent, Escape: () => { if (I.aim) cancel(); else G.UI.escape(); }, F10: () => G.UI.pause(), F1: () => G.UI.help() };
  addEventListener('keydown', (e) => {
    I.shift = e.shiftKey; if (e.metaKey) keys.clear(); if (!G.playing || (e.target.tagName === 'INPUT' && (e.target.type !== 'range' || /^Arrow/.test(e.code)))) return; /* 보기 설정의 막대를 만진 뒤에도 단축키는 듣는다 */ if (e.code === 'Tab') { if (e.altKey || e.ctrlKey) return; e.preventDefault(); nextFront(e.shiftKey ? -1 : 1); return; } // 다음 병종을 앞에. 초점이 단추로 옮겨 가 글쇠를 빼앗기는 것도 막는다
    const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code); if (digit && !e.metaKey) { e.preventDefault(); if (e.repeat) return; const n = Number(digit[1]); if (e.altKey || e.ctrlKey) assign(n, 'new'); /* Alt: 윈도우 브라우저가 Ctrl+숫자를 가져갈 때 쓴다 */ else if (e.shiftKey) assign(n, 'add'); else recall(n); return; }
    if (e.code === 'KeyA' && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) { e.preventDefault(); if (!e.repeat) squad('all'); return; } // 전체 고르기. 스타크래프트1 에는 없지만 한 부대가 50명이라 사용자가 넣기로 했다
    if (/^F[2-4]$/.test(e.code) && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); if (!e.repeat) seat(e.code, e.shiftKey); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return; const nth = MAP.skills.indexOf(e.code); if (nth >= 0) { e.preventDefault(); if (!e.repeat) cast(nth); return; }
    if (DIR[e.code]) { keys.add(e.code); e.preventDefault(); return; } if (e.code === 'Equal' || e.code === 'Minus') { zoom(e.code === 'Equal' ? 1.12 : 1 / 1.12); return; } const f = KEY[e.code]; if (!f) return; e.preventDefault(); if (!e.repeat) f();
  });
  addEventListener('keyup', (e) => { I.shift = e.shiftKey; keys.delete(e.code); if (e.key === 'Shift' && I.aim && I.aim.sent) cancel(); if (G.playing && (e.code === 'Space' || e.code === 'Tab' || e.key === 'Alt')) e.preventDefault(); });
  addEventListener('blur', () => { keys.clear(); gone = pan = null; I.cursor.over = false; I.shift = false; I.drag = null; if (I.aim) cancel(); });
  const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  // ───────── 화면 옮기기 ─────────
  // 작은 지도, 부대 번호 두 번, 스페이스: 그 자리로 바로 간다. 맵 밖은 비추지 않되, 끝의 병사가 단추에 가리지 않을 만큼은 더 간다
  // near: 부대가 설 수 있는 끝줄도 가운데에 올 만큼(가로 7칸, 세로 1칸)은 늘 갈 수 있다
  const BEYOND = 5; function rein(x, y) { const F = W.field, hx = W.w / 2 / W.px, hy = (W.h - W.inset.t - W.inset.b) / 2 / W.px / 0.82, one = (v, h, top, near) => { const e = Math.min(h - BEYOND, near); return h * 2 >= top + BEYOND * 2 ? top / 2 : clamp(v, e, top - e); }; return [one(x, hx, F.w, 7), one(y, hy, F.h, 1)]; }
  I.follow = null; I.lookAt = (x, y) => { I.follow = null; W.jump(...rein(x, y)); };
  let heading = null, headAt = 0; // 따라가는 무리의 한복판
  function chase(dt) {
    const l = I.follow(); if (!l.length || B().over) { I.follow = null; return; } const t = performance.now(); if (!heading || t - headAt > 250) { headAt = t; heading = spot(flock(l)); } const [x, y] = rein(...heading), k = 1 - Math.exp(-dt * 3); if (Math.hypot(x - W.x, y - W.y) > 0.05) W.jump(W.x + (x - W.x) * k, W.y + (y - W.y) * k);
  }
  // 부대로 가기(번호 두 번, 스페이스). 싸우는 중이면 둘레 12칸의 우리와 보이는 적을 모두 담아 가운데에 두고, 한 화면에 다 안 들면 우리 앞줄과 적만 담는다. 그래야 맞붙은 적이 아래 판에 깔리지 않는다
  // 따라갈 때(chase)도 같은 자리를 쓴다. 내 부대만 가운데에 두면 맞붙은 적이 판 밑으로 들어간다
  function spot(c) {
    const me = B().players[V.player].team, near = (r) => (e) => Math.hypot(e.x - c.x, e.y - c.y) < r, foes = B().live.filter((e) => e.team !== me && !e.guide && B().visible(me, e)).filter(near(12)), own = army().filter(near(12)); if (!foes.length || !own.length) return [c.x, c.y - 0.5];
    const gap = (q) => Math.min(...foes.map((e) => Math.hypot(e.x - q.x, e.y - q.y))), front = own.map((q) => [gap(q), q]).sort((p, q) => p[0] - q[0]).slice(0, Math.max(3, Math.ceil(own.length / 2))).map((q) => q[1]), span = (l, k) => { const v = l.map((q) => q[k]); return [Math.min(...v), Math.max(...v)]; }, all = own.concat(foes), wide = (l, k) => { const [a, z] = span(l, k); return z - a; }, fits = (wide(all, 'x') + 2) * W.px < W.w && (wide(all, 'y') + 2) * W.px * 0.82 < W.h - W.inset.t - W.inset.b, l = fits ? all : front.concat(foes), mid = (k) => { const [a, z] = span(l, k); return (a + z) / 2; };
    return [mid('x'), mid('y') - 0.5]; // 자리는 발이라, 머리까지 셈해 반 칸 위를 본다
  }
  I.visit = (c) => I.lookAt(...spot(c));
  // 부관에게 맡긴 동안에는 화면이 부대를 따라간다. 화면을 직접 움직이면 그친다
  I.ride = () => { const l = () => army().filter((u) => !u.guide); if (!l().length) return; heading = null; I.follow = l; };
  // 화면 끝에 마우스를 대고 있으면 그쪽으로. 눈밭 위에 있을 때만(단추 위에서는 cursor.over 가 거짓이다). 스쳐 지나가는 것은 세지 않는다
  let rimAt = 0; I.rim = null; const SPEED = { slow: 21, normal: 34, fast: 52 }; I.SPEED = SPEED;
  function edgePush() {
    const c = I.cursor, Z = 14, t = performance.now(), on = live() && !I.drag && !pan; if (gone && (t - gone.t > 1500 || !on)) gone = null; if (gone) { I.rim = gone; return gone; }
    const x = !on || !c.over ? 0 : c.x < Z ? -1 : c.x >= W.w - Z ? 1 : 0, y = !on || !c.over ? 0 : c.y < Z ? -1 : c.y >= W.h - Z ? 1 : 0; if (!x && !y) { rimAt = 0; I.rim = null; return null; } if (!rimAt) rimAt = t; if (t - rimAt < 90) return null; I.rim = { x, y }; return I.rim;
  }
  I.camera = (dt) => {
    let dx = 0, dy = 0; for (const k of keys) { dx += DIR[k][0]; dy += DIR[k][1]; } const rim = edgePush(); if (rim) { dx = clamp(dx + rim.x, -1, 1); dy = clamp(dy + rim.y, -1, 1); } const s = (SPEED[G.conf.scroll] || SPEED.normal) * dt / W.zoom; if (dx || dy) learn('scroll'); else if (I.follow) { chase(dt); return; } else { W.jump(...rein(W.x, W.y)); return; }
    I.lookAt(W.x + dx * s, W.y + dy * s);
  };

  // ───────── 매 장면 ─────────
  let core = null; I.core = () => core; // 내 부대의 한복판(화면과는 상관없다)
  I.reset = () => { I.tip = null; /* 지난 판의 적 번호가 남으면 다음 판에 없는 병사를 찾다가 화면이 멈춘다 */ stalks.clear(); wiped = false; seats.clear(); I.follow = heading = null; core = front = null; I.aim = I.drag = I.home = I.advance = I.mouseTip = I.rim = null; pan = gone = null; I.guideFree = 0; runs.clear(); lastPress.clear(); I.bored = false; V.focus = null; seenGrid = null; still = 0; lastKey = ''; backAt = 0; keys.clear(); I.cards = G.cardOrder(B().players[V.player].slots.map((s) => s.unit)); groups.clear(); I.cards.forEach((slot) => groups.set(I.noOf(slot), { slot, ids: new Set(), out: new Set() })); if (guideId() >= 0) groups.set(I.guideNo, { slot: null, ids: new Set([guideId()]), out: new Set() }); };
  // 부대의 한복판. 무리가 갈라지면 지금 보던 무리를 계속 본다(사이의 빈 땅을 비추지 않는다)
  // 가장 많이 모인 무리의 가운데. 싸우는 병사는 두 몫, 캠프에 막 온 예비대는 적게 쳐서 싸움터를 먼저 본다
  function flock(list) { let best = null, top = -1; const home = B().players[V.player].camp; for (const c of list) { const l = list.filter((u) => Math.hypot(u.x - c.x, u.y - c.y) < 8), n = l.reduce((v, u) => v + (u.target >= 0 ? 2 : Math.hypot(u.x - home.x, u.y - home.y) < 12 ? 0.3 : 1), 0); if (n > top) { top = n; best = l; } } return best ? middle(best.map((u) => u.id)) : core; }
  function heart(list) {
    if (!list.length) return core; const near = (c, r) => list.filter((u) => Math.hypot(u.x - c.x, u.y - c.y) < r), mid = (l) => { let x = 0, y = 0; for (const u of l) { x += u.x; y += u.y; } return { x: x / l.length, y: y / l.length }; };
    let l = core ? near(core, 9) : []; if (l.length < Math.max(1, list.length * 0.34)) { const xs = list.map((u) => u.x).sort((a, c) => a - c), ys = list.map((u) => u.y).sort((a, c) => a - c); l = near({ x: xs[xs.length >> 1], y: ys[ys.length >> 1] }, 9); if (!l.length) l = [list[0]]; } return mid(l);
  }
  const sight = (hex) => `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34"><g fill="none" stroke-linecap="round"><g stroke="#fff" stroke-width="6"><circle cx="17" cy="17" r="9"/><path d="M17 3v7M17 24v7M3 17h7M24 17h7"/></g><g stroke="' + hex + '" stroke-width="3"><circle cx="17" cy="17" r="9"/><path d="M17 3v7M17 24v7M3 17h7M24 17h7"/></g></g></svg>')}") 17 17, crosshair`, SIGHT = sight('#e8301a'), SIGHT_GO = sight('#12a458'), SIGHT_SKILL = sight('#1672d6'); // 빨강은 싸우며 가기, 녹색은 이동과 순찰, 파랑은 스킬
  I.frame = () => {
    I.tidy(); if (live()) { const l = army().filter((u) => !u.guide), main = l.filter((u) => !u.stealth); core = heart(main.length ? main : l); } const c = I.cursor; if (I.rim) { G.Items.hover(null); view.style.cursor = `${I.rim.y < 0 ? 'n' : I.rim.y > 0 ? 's' : ''}${I.rim.x < 0 ? 'w' : I.rim.x > 0 ? 'e' : ''}-resize`; G.hover = undefined; return; }
    const gift = G.Items.hover(c.over && live() ? c : null); if (!c.over || !live()) { G.hover = undefined; view.style.cursor = ''; return; } const foe = I.aim ? foeAt(c.x, c.y, 9) : aimed(c.x, c.y); G.hover = foe ? foe.id : undefined; view.style.cursor = I.aim ? (I.aim.kind === 'amove' ? SIGHT : I.aim.kind === 'skill' ? SIGHT_SKILL : SIGHT_GO) : foe || gift || onHome(c.x, c.y) ? 'pointer' : '';
  };
  // 길잡이: 직접 부리지 않으면 부대 앞을 따라다닌다
  let led = null; // 저절로 보낸 마지막 자리
  I.lead = () => { const b = B(), g = guide(); if (!g || b.over || b.now < I.guideFree || b.now % 20 !== 0 || g.job || (b.banners || []).some((f) => f.who === g.id)) return; /* 깃발을 뽑거나 꽂는 중에는 부대가 불러도 가지 않는다 */ if (g.order.type === 'move' && !(led && g.order.x === led.x && g.order.y === led.y)) return; /* 사람이 멀리 보낸 길은 끝까지 간다 */ const list = army().filter((u) => !u.stealth); if (!list.length) return; core = core || heart(list); let vx = 0, vy = 0; for (const u of list) { vx += u.vx; vy += u.vy; } const foes = b.live.some((e) => e.team !== g.team && b.visible(g.team, e) && Math.hypot(e.x - g.x, e.y - g.y) < 11), v = Math.hypot(vx, vy) / list.length, far = !foes && v > 0.6 ? 4 : -1.2, d = Math.hypot(vx, vy) || 1, p = inside({ x: core.x + vx / d * far, y: core.y + vy / d * far }); if (Math.hypot(p.x - g.x, p.y - g.y) > 1.5) { led = p; G.command({ player: V.player, type: 'move', units: [g.id], x: p.x, y: p.y }); } };


  // 땅을 한 줄로 치거나 부채꼴로 쓰는 스킬이 맞힐 적. 엔진(tribes.js strikeLine, 불 자국 장판, battle.js fan)과 같은 셈이라 표시와 실제가 어긋나지 않는다. 바위에 막히지 않는다
  I.strikes = (who, sk, ux, uy) => {
    const P = sk.p, b = B(), foes = bodies().filter((u) => u.team !== who.team && spied(who.team, u));
    if (P.side !== undefined) { const l = new Set(b.fan(who, ux, uy, P.range, P.side)); return { fan: true, r: P.range + who.r, half: Math.acos(P.side), hit: foes.filter((u) => l.has(u)) }; }
    if (P.gap) { const spots = Array.from({ length: P.count }, (_, i) => b.clampSpot(who.x + ux * P.gap * (i + 1), who.y + uy * P.gap * (i + 1), P.radius)); return { spots, w: P.radius, hit: foes.filter((u) => (!P.spread || P.knock || u.ember > 0) && spots.some((q) => gapTo(u, q) - u.r <= P.radius)) }; }
    const w = P.width / 2, r = P.range + who.r; return { r, w, hit: foes.filter((u) => { if (u.air) return false; const x = u.x - who.x, y = u.y - who.y, g = x * ux + y * uy; return g > 0 && g <= r + u.r && Math.abs(y * ux - x * uy) <= w + u.r; }) };
  };
  const GROUND = I.ground = ['rootLine', 'quake', 'fireLine', 'branchSweep', 'peaLance', 'sparkDash', 'fanWind'];

  // 지금 쓰면 화면 안의 적을 가장 많이 맞힐 큰 기술(처음 하는 사람에게 알려 준다). 보이는 적만 센다. 셋이 안 되면 null
  I.chance = () => {
    if (!live()) return null; const slots = B().players[V.player].slots; let best = null;
    const foes = bodies().filter((u) => u.team !== B().players[V.player].team && spied(B().players[V.player].team, u)), seen = foes.filter((u) => { const q = W.toScreen(u.x, u.y, 0.4); return q.x > 40 && q.x < innerWidth - 40 && q.y > 90 && q.y < innerHeight - 220; });
    if (seen.length < 3) return null;
    for (const slot of I.cards) skillsOf(slot).forEach((sk, n) => {
      const P = sk.p, beam = sk.cast === 'dir' && P.width && !P.pull && !['longLine', 'foundYou', 'kneeBump'].includes(sk.id), whirl = sk.id === 'hatWhirl', r = beam ? 0.9 : P.rOut || P.radius, far = beam ? P.range || P.dist || P.len : sk.cast === 'point' ? sk.range : 0; if (!P.damage || !r || P.gap || P.outer || !(beam || sk.cast === 'point' || sk.cast === 'instant')) return;
      // 한 줄로 나가는 것은 그 적 쪽으로 쏘았을 때 바위에 막히기 전까지 줄에 걸리는 적을 센다
      const inLine = (u, c, d) => { const ux = (c.x - u.x) / d, uy = (c.y - u.y) / d, l = far + u.r, stop = G.Rocks.block(B(), u, { x: u.x + ux * l, y: u.y + uy * l }), end = stop ? gapTo(stop, u) : l; return (e) => { const g = (e.x - u.x) * ux + (e.y - u.y) * uy; return g > 0 && g - e.r <= end && Math.abs((e.x - u.x) * uy - (e.y - u.y) * ux) <= e.r + P.width / 2; }; };
      for (const u of army()) { if (u.slot !== slot || !ready(u, sk)) continue;
        const rr = whirl ? P.radius + P.radiusPer * u.hats : r; // 모자 회오리는 모자만큼 넓다
        for (const c of far ? seen : [u]) { const d = gapTo(u, c); if (far && (d > far || d < (P.minRange || 0.1))) continue; const list = foes.filter(beam ? inLine(u, c, d) : (e) => gapTo(e, c) - e.r <= rr), hits = list.length, hero = G.D.byId[slots[slot].unit].hero ? 1 : 0; if (hits >= 3 && (!best || hits + hero > best.hits + best.hero)) best = { slot, sk, n, hits, list, hero, r: rr, x: c.x, y: c.y, point: far > 0 }; } }
    });
    return best;
  };
  // 알림의 단추를 눌렀다. 고른 부대는 그대로 두고 그 병종만 앞에 세워 겨눈다(글쇠를 누른 것과 같다)
  I.seize = (c) => { if (!live()) return; const ids = slotIds(c.slot); if (!ids.length) return; if (!picked().length) I.all(); else if (!ids.some((id) => G.sel.has(id))) pick(ids); tabbed = true; front = c.slot; I.shift = false; I.spot = { sk: c.sk.id, x: c.x, y: c.y, r: c.r, at: performance.now() }; G.UI.dirty = true; cast(c.n); };

  // ───────── 겨누는 동안 보여 줄 것: 닿는 거리, 범위, 맞을 적(고칠 친구) ─────────
  // I.tip: 떠 있는 알림(지금 N명 [쓰기]). 그 N명이 누구인지 발밑에 표시해 누르기 전에 보고 정하게 한다
  I.tip = null;
  I.preview = (floor, crowd, reach) => {
    I.reached = null; const a = I.aim; if (!a && I.tip) for (const u of I.tip.list) if (alive(u.id)) { const o = V.units.get(u.id); floor.lay(o.rx, o.ry, u.r + 0.32, '#ffc93c', 0.5 + 0.15 * Math.sin(performance.now() / 160), 0.018); }
    if (!a) { const hot = glow && performance.now() - glow.t < 1000 ? glow : null, n = I.peek >= 0 ? I.peek : hot ? hot.n : -1; if (n < 0) return; const k = I.front(), sk = live() && k !== null ? skillsOf(k)[n] : null; if (sk && I.did(sk.id)) return; /* 치는 동안은 치는 그 북의 원을, 친 뒤에는 결과를 */ const q = I.reach(n, hot && hot.n === n && hot.who && hot.who.alive && (hot.who.act === 'windup' || performance.now() - hot.t < 300) ? hot.who : undefined); if (!q) return; const s = V.units.get(q.who.id); I.reached = q; floor.lay(s.rx, s.ry, q.r, q.off ? '#1d3f8f' : q.foe ? '#6a35d9' : q.hold ? '#2a6fe0' : '#ffc94a', q.foe || q.hold ? 0.2 : 0.3, 0.0112); floor.lay(s.rx, s.ry, q.who.r + 0.5, '#58c7ff', 0.75, 0.013); for (const u of q.hit) { const o = V.units.get(u.id); floor.lay(o.rx, o.ry, u.r + 0.32, q.foe ? '#ff3d1f' : q.hold ? '#2a6fe0' : '#ffab1a', 0.62, 0.018); } return; } let p = I.cursor.over ? inside(W.toField(I.cursor.x, I.cursor.y)) : null;
    if (a.kind !== 'skill') { if (p && (G.hover === undefined || a.kind !== 'amove')) floor.lay(p.x, p.y, 0.55, a.kind === 'amove' ? '#ff3d1f' : '#1fc46e', 0.4); return; }
    const sk = a.sk, all = casters(a.slot), on = all.filter((u) => ready(u, sk)), next = on.length ? on : all.filter((u) => after(u, sk)), list = next.length || !I.shift ? next : all, P = sk.p; aimedAt = performance.now(); if (!list.length) { cancel(); return; } const who = p ? closest(p, list) : list[0], s = V.units.get(who.id), team = who.team, foes = bodies().filter((u) => u.team !== team && spied(team, u));
    if (sk.range > 2) for (const u of list) { const q = V.units.get(u.id); reach.lay(q.rx, q.ry, (p ? B().reachTo(u, sk, p.x, p.y) : sk.range) + (sk.cast === 'target' ? u.r : 0), '#1f6fe0', 0.13, 0.008); } // 닿는 데까지는 옅은 판 하나로. 여럿이 겹쳐도 진해지지 않는다
    { const c = I.spot; /* 마우스가 아직 단추 위에 있을 때도 보인다 */ if (c && c.sk === sk.id && performance.now() - c.at < 4000) floor.lay(c.x, c.y, Math.max(1.4, c.r), '#ffc93c', 0.6 + 0.2 * Math.sin(performance.now() / 160), 0.02); } // 알림을 눌러 겨눌 때만: 적이 모인 자리
    floor.lay(s.rx, s.ry, who.r + 0.5, '#58c7ff', 0.75, 0.013); if (P.minRange) floor.lay(s.rx, s.ry, P.minRange, '#6b7488', 0.34, 0.009); /* 너무 가까워 못 쓰는 자리 */ if (!p) return;
    const hit = (u, hex = '#ff3d1f') => { const q = V.units.get(u.id); floor.lay(q.rx, q.ry, u.r + 0.32, hex, 0.62, 0.018); };
    if (sk.id === 'lineFence') { const d = Math.hypot(p.x - who.x, p.y - who.y) || 1, ux = (p.x - who.x) / d, uy = (p.y - who.y) / d, h = P.length / 2, x = s.rx + ux * P.ahead, y = s.ry + uy * P.ahead; G.Moves.fence(x - uy * h, y + ux * h, x + uy * h, y - ux * h, G.M.TEAMS[G.hue(B(), V.player, who.owner)].color, 0.7); G.Song.plate(x, y, h, 0.6, Math.atan2(-ux, -uy), 1, 1, '#58c7ff', 0.5); for (const u of foes) { const k = clamp((u.x - x) * -uy + (u.y - y) * ux, -h, h); if (Math.hypot(u.x - x + uy * k, u.y - y - ux * k) <= u.r + 0.3) hit(u); } return; } // 칠 자리: 앞에 가로로
    if (GROUND.includes(sk.id)) { const d = Math.hypot(p.x - who.x, p.y - who.y) || 1, ux = (p.x - who.x) / d, uy = (p.y - who.y) / d, q = I.strikes(who, sk, ux, uy), lay = (x, y, r) => crowd.zone({ x, z: y, radius: r, hex: '#58c7ff', alpha: 0.45 });
      if (q.spots) for (const o of q.spots) lay(o.x, o.y, q.w); else if (q.fan) { const a = Math.atan2(uy, ux), w = q.r / 12; for (let i = 0; i < 12; i++) { const g = w + (q.r - 2 * w) * i / 11, t = Math.max(0, q.half - Math.asin(Math.min(1, w / g))), n = Math.ceil(t * g / w); for (let j = -n; j <= n; j++) { const k = a + (n ? t * j / n : 0); floor.lay(s.rx + Math.cos(k) * g, s.ry + Math.sin(k) * g, w * 1.15, '#58c7ff', 0.42, 0.0116); } } } else for (let g = q.w; g <= q.r - q.w + 0.01; g += 0.3) lay(s.rx + ux * g, s.ry + uy * g, q.w);
      for (const u of q.hit) hit(u); return; }
    if (sk.id === 'kneeBump') { // 곁의 닭싸움꾼이 함께 뛴다: 저마다 나아갈 줄과 처음 닿을 적 하나씩
      const d = Math.hypot(p.x - s.rx, p.y - s.ry) || 1, ux = (p.x - s.rx) / d, uy = (p.y - s.ry) / d;
      for (const u of [who, ...B().kneeGang(who, sk)]) { const q = V.units.get(u.id), far = u.r + P.dist; if (u !== who) floor.lay(q.rx, q.ry, u.r + 0.4, '#58c7ff', 0.5, 0.013); for (let g = u.r; g <= far; g += 1 / 3) crowd.zone({ x: q.rx + ux * g, z: q.ry + uy * g, radius: P.width / 2, hex: '#58c7ff', alpha: 0.45 });
        const f = foes.map((e) => ({ e, g: (e.x - q.rx) * ux + (e.y - q.ry) * uy, o: Math.abs((e.x - q.rx) * uy - (e.y - q.ry) * ux) })).filter((o) => o.g > 0 && o.g - o.e.r <= far && o.o <= o.e.r + u.r).sort((m, n) => m.g - n.g)[0]; if (f) hit(f.e); }
      return;
    }
    if (sk.cast === 'dir') { const far = P.dist || P.range || P.len, d = Math.hypot(p.x - s.rx, p.y - s.ry) || 1, ux = (p.x - s.rx) / d, uy = (p.y - s.ry) / d, wide = (k) => (P.width || P.widthFrom + (P.widthTo - P.widthFrom) * k) / 2 + 0.1; const reach = who.r + far, stop = G.Rocks.block(B(), who, { x: who.x + ux * reach, y: who.y + uy * reach }, sk.id === 'roll'), end = stop ? Math.hypot(stop.x - who.x, stop.y - who.y) : reach; /* 구르는 눈덩이만 강과 벼랑에서도 멈춘다 */ for (let i = 1; i <= far * 3; i++) { const g = who.r + i / 3; crowd.zone({ x: s.rx + ux * g, z: s.ry + uy * g, radius: wide(g / far), hex: '#58c7ff', alpha: 0.45 }); if (stop && g >= end) break; }
      if (stop) { floor.lay(s.rx + ux * (end - 0.45), s.ry + uy * (end - 0.45), 0.45, '#ff8a7a', 0.75, 0.019); } // 바위에 막히는 곳
      const on = foes.map((u) => ({ u, g: (u.x - s.rx) * ux + (u.y - s.ry) * uy, o: Math.abs((u.x - s.rx) * uy - (u.y - s.ry) * ux) })).filter((q) => q.g > 0 && q.g - q.u.r <= far && q.g - q.u.r <= end && q.o <= q.u.r + wide(Math.min(1, q.g / far))).sort((q, z) => q.g - z.g); if (sk.id === 'rescue') { const v = B().live.filter((u) => u.team === team && u !== who && !u.guide && u.w <= P.pullMaxWeight).map((u) => ({ u, g: (u.x - s.rx) * ux + (u.y - s.ry) * uy, o: Math.abs((u.x - s.rx) * uy - (u.y - s.ry) * ux) })).filter((q) => q.g > 0 && q.g - q.u.r <= Math.min(far, end) && q.o <= q.u.r + P.width / 2).sort((q, z) => q.g - z.g)[0]; if (v) hit(v.u, '#2fe08a'); return; } if (sk.id === 'tailwind') { for (const u of B().windAt(who, P, p)) hit(u, '#2fe08a'); return; } for (const q of ['longLine', 'ballKick', 'foundYou'].includes(sk.id) ? on.slice(0, 1) : sk.id === 'tugRope' ? on.slice(0, P.max) : on) hit(q.u); return; } // 나아갈 줄. 낚싯줄과 찬 눈덩이는 맨 앞 하나만
    if (sk.clamp && gapTo(who, p) > sk.range) { const k = sk.range / gapTo(who, p); p = { x: who.x + (p.x - who.x) * k, y: who.y + (p.y - who.y) * k }; } // 뛰는 기술은 멀리 겨눠도 닿는 데까지 바로 뛴다
    const far = gapTo(who, p) > B().reachTo(who, sk, p.x, p.y) + 0.2, hex = far ? '#ffc93c' : '#58c7ff'; // 노란색이면 걸어가서 쓴다
    if (sk.cast === 'target') { if (G.hover !== undefined) { const e = unit(G.hover); if (e.hero && G.beatsHero(sk)) floor.lay(V.units.get(e.id).rx, V.units.get(e.id).ry, e.r + 1, '#ffb300', 0.7, 0.017); hit(e); if (sk.aimed) { const q = V.units.get(e.id), to = fling(e.id) || { x: q.rx * 2 - s.rx, y: q.ry * 2 - s.ry }, d = Math.hypot(to.x - q.rx, to.y - q.ry) || 1; for (let i = 1; i <= 8; i++) floor.lay(q.rx + (to.x - q.rx) / d * (e.r + i * 0.4), q.ry + (to.y - q.ry) / d * (e.r + i * 0.4), 0.3 - i * 0.025, '#ff3d1f', 0.7, 0.018); } } else floor.lay(p.x, p.y, 0.5, '#ff8a7a', 0.4); return; }
    if (P.length && P.wall) { // 죽순 줄: 고른 자리를 가운데로 가로로 솟는다
      const d = Math.hypot(p.x - who.x, p.y - who.y) || 1, ux = -(p.y - who.y) / d, uy = (p.x - who.x) / d, h = P.length / 2, w = P.width / 2; for (let g = -h; g <= h + 0.01; g += 0.3) crowd.zone({ x: p.x + ux * g, z: p.y + uy * g, radius: w, hex, alpha: 0.45 });
      for (const u of foes) { const x = u.x - p.x, y = u.y - p.y; if (Math.abs(x * ux + y * uy) <= h + u.r && Math.abs(x * uy - y * ux) <= w + u.r) hit(u); } return;
    }
    if (P.length) { const dx = p.x - who.x, dy = p.y - who.y, d = Math.hypot(dx, dy) || 1, yaw = Math.atan2(-dx / d, -dy / d) * 180 / Math.PI; for (let i = 0; i < 5; i++) { const k = (i - 2) / 5 * P.length; crowd.fx('block', p.x - dy / d * k, 0.28, p.y + dx / d * k, [P.length / 5 * 0.96, 0.5, P.thick], i % 2 ? '#a9defa' : '#cdeeff', [0, yaw, 0]); } return; }
    if (sk.id === 'decoy') { const dx = p.x - who.x, dy = p.y - who.y, d = Math.hypot(dx, dy) || 1, fx = dx / d, fy = dy / d; for (let i = 0; i < P.count; i++) { const g = (i - (P.count - 1) / 2) * P.gap, z = i % 2 ? -0.35 : 0.35, x = p.x - fy * g + fx * z, y = p.y + fx * g + fy * z; floor.lay(x, y, 0.62, hex, 0.5); G.Ruse.doll(x, y, G.M.TEAMS[G.hue(B(), V.player, who.owner)].color, 0.85); } return; } // 설 자리(엔진 setDecoys 와 같은 셈)
    if (sk.id === 'tripleShot') { const dx = p.x - who.x, dy = p.y - who.y, d = Math.hypot(dx, dy) || 1; for (let i = 0; i < P.shells; i++) { const g = (i - (P.shells - 1) / 2) * P.gap, q = { x: p.x + dx / d * g, y: p.y + dy / d * g }; floor.lay(q.x, q.y, P.rOut, hex, 0.42); floor.lay(q.x, q.y, P.rIn, hex, 0.42, 0.014); for (const u of foes) if (gapTo(u, q) - u.r <= P.rOut) hit(u); } return; } // 떨어질 세 자리
    if (sk.id === 'throwTrap') { const dx = p.x - who.x, dy = p.y - who.y, d = Math.hypot(dx, dy) || 1; for (let i = 0; i < P.count; i++) { const g = (i - (P.count - 1) / 2) * P.gap, q = { x: p.x - dy / d * g, y: p.y + dx / d * g }; floor.lay(q.x, q.y, P.radius, hex, 0.55); for (const u of foes) if (gapTo(u, q) - u.r <= P.radius) hit(u); } return; } // 덫 셋이 놓일 자리
    if (sk.id === 'scatter') { floor.lay(p.x, p.y, P.outer + P.rOut, hex, 0.2); const l = G.Moves.spray(p, P); for (const q of l) floor.lay(q.x, q.y, P.rOut, hex, 0.3, 0.014); for (const u of foes) if (l.some((q) => gapTo(u, q) - u.r <= P.rOut)) hit(u); return; } // 떨어질 여덟 자리
    if (sk.id === 'plantFlag') { const on = G.Flags.room(p); floor.lay(p.x, p.y, G.D.RULES.camp.radius, on ? hex : '#ff3d1f', 0.34); crowd.fx('block', p.x, 1.7, p.y, [0.14, 3.4, 0.14], '#8a6a52'); crowd.fx('block', p.x + 0.7, 2.85, p.y, [1.4, 0.9, 0.07], on ? G.M.TEAMS[G.hue(B(), V.player, V.player)].color : '#8d97ad'); return; } // 꽂으면 내 진영이 될 자리
    const r = (P.rOut || P.radius || 1) + (sk.id === 'leapTo' ? who.r : 0); floor.lay(p.x, p.y, r, hex, 0.36);
    if (sk.id === 'smoke') { G.Ruse.cloud(p.x, p.y, r, 1, performance.now() / 1000, 0, true); return; } if (sk.id === 'snowHeap') return; if (sk.id === 'shareSnow') { const u = B().sharee(who, P, p); if (u) hit(u, '#2fe08a'); return; } if (sk.id === 'iceArmor') { for (const u of B().coatable(who, P, p).slice(0, P.max)) hit(u, '#2fe08a'); return; }
    if (P.rIn) floor.lay(p.x, p.y, P.rIn, hex, 0.36, 0.014); if (sk.id === 'flare') return; const within = (u) => gapTo(u, p) - u.r <= r; if (sk.id === 'yutRun') { for (const u of B().live) if (u.team === team && !u.guide && within(u)) hit(u, '#2fe08a'); return; } // 힘을 받을 아군
    if (sk.id === 'fetch') { const v = foes.filter(within).sort((m, n) => gapTo(m, p) - gapTo(n, p))[0]; if (v) hit(v); return; } // 개는 공에서 가장 가까운 하나만 문다
    if (sk.id === 'sprinkle') { for (const u of B().live) if (u.team === team && u.hp < u.maxHp && within(u)) hit(u, '#2fe08a'); } else for (const u of foes) if (within(u)) hit(u);
  };
  I.overlay = (c, text) => { { const d = live() && I.did(); if (d) { const p = W.toScreen(d.x, d.y, 2.1); text(d.text, p.x, p.y, 18, '#ffffff'); } } if (I.reached) { const q = I.reached, s = V.units.get(q.who.id), p = W.toScreen(s.rx, s.ry, 2.1); text(q.hit.length ? `${q.foe ? '적' : '아군'} ${q.hit.length}명` : q.spent ? '벌써 막혔어요' : q.foe ? '닿는 적이 없어요' : q.deaf ? `${q.deaf.sec}초 뒤에 들어요` : '받을 아군이 없어요', p.x, p.y, 17, '#ffffff'); } const d = I.drag; if (!d || !d.on) return; c.fillStyle = 'rgba(120,235,170,0.22)'; c.fillRect(Math.min(d.x0, d.x), Math.min(d.y0, d.y), Math.abs(d.x - d.x0), Math.abs(d.y - d.y0)); const n = boxed(d.x0, d.y0, d.x, d.y).length; if (n) text(`${n}명`, d.x, d.y - 12, 15, '#ffffff'); };
  Object.assign(I, { act, pick, squad, order, cast, cancel, casters, ready, wait, skillsOf, nextFront, picked, slotIds }); G.Input = I;
})(window.SnowGame);
