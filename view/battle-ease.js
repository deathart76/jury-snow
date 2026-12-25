// 느린 컴퓨터에서 그림을 저절로 낮춘다. 전투 계산과 조작은 건드리지 않고, 병사와 예고 표시와 바위는 어느 단계에서도 그대로 그린다.
//   0 그대로 / 1 해상도 1배, 눈송이 셋 중 하나, 풀과 조약돌 뺌 / 2 해상도 0.75배, 눈송이와 외곽선 뺌 / 3 해상도 0.5배, 둘레의 나무 뺌
// 단계는 어디에도 적어 두지 않는다. 다른 프로그램이 잠깐 바빴던 탓일 수 있으므로, 창을 새로 열면 늘 0 에서 시작하고 가벼워지면 판 도중에도 되돌린다.
(function (G) {
  'use strict';
  const { W, V } = G, SPAN = 1500, SLOW = 36, AWFUL = 70, LIGHT = 20; // SPAN(ms)마다 한 장이 걸린 시간의 가운데 값을 본다. 36ms 는 1초 28장
  const E = G.Ease = { tier: 0 };
  let last = 0, sum = 0, gaps = [], rules = 0, rest = 0, slow = 0, light = 0, calm = 6, raised = -1e9;
  const clear = () => { sum = 0; gaps = []; rules = 0; };
  E.set = (tier) => { E.tier = tier; W.ease(tier); V.resize(); slow = light = 0; clear(); };
  E.start = () => { clear(); slow = light = 0; rest = performance.now() + 1500; }; // 판을 막 열 때의 멈칫함은 세지 않는다
  // at: 이 장의 때, step: 이 장에서 전투 계산에 쓴 시간(ms)
  E.frame = (at, step) => {
    const gap = at - last; last = at; if (document.hidden || !G.playing || G.paused || G.battle.over || at < rest || gap > 5000) { clear(); return; }
    gaps.push(gap); sum += gap; rules += step; if (sum < SPAN || gaps.length < 3) return;
    const mid = gaps.sort((x, y) => x - y)[gaps.length >> 1], heavy = rules / sum > 0.6; clear(); // heavy: 전투 계산이 느린 것이면 그림을 낮춰도 나아지지 않는다
    slow = mid > SLOW && !heavy ? slow + 1 : 0; light = mid < LIGHT ? light + 1 : 0;
    if (slow > 1 && E.tier < 3) { if (at - raised < 20000) calm = Math.min(80, calm * 2); rest = at + 700; E.set(Math.min(3, E.tier + (mid > AWFUL ? 2 : 1))); return; } // 두 번 이어서 느릴 때만. 되돌리자마자 또 느려지면 다음에는 두 배 오래 지켜본 뒤 되돌린다
    if (E.tier && light >= calm) { raised = at; rest = at + 700; E.set(E.tier - 1); }
  };
})(window.SnowGame);
