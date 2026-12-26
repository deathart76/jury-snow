// 추천 부대. 전투의 준비 화면(battle-info.js)과 대기실(lobby.js)이 함께 읽는다. 구성은 여기서만 고친다.
// slots: [병종, 수, 들고 갈 스킬(안 적으면 첫 추천 묶음), 저절로 쓰기를 끈 스킬]. 룬은 첫 추천 묶음의 것이다
// flag: 진영 깃발. 큰 것 하나와 부대 모두가 끼는 작은 것 둘. 진영이 없는 옛 엔진에서는 읽지 않는다
// 스킬을 제때 쓰는 것이 이 게임의 재미라 손으로 쓸 스킬을 남긴다. hand: 1 쉬워요(1개), 2 보통(2개), 3 손이 바빠요(3개)
window.SnowArmies = [
  { id: 'basic', name: '눈싸움 정석', say: '앞은 막고 뒤에서 던져요', hand: 1, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['thrower', 20], ['shield', 6], ['healer', 4], ['shovel', 16], ['sniper', 3, ['bigIcicle', 'pierce']]] },
  { id: 'rush', name: '우르르 돌격', say: '그냥 달려가면 돼요', hand: 1, flag: { big: 'vanguard', small: ['firstSnow', 'iceShell'] }, slots: [['shovel', 24, undefined, ['shovelSlide']], ['thrower', 13], ['healer', 4], ['wolfRider', 9]] },
  { id: 'cannon', name: '쿵! 대포 부대', say: '멀리서 크게 터뜨려요', hand: 2, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['cannon', 8], ['shield', 6], ['thrower', 16], ['shovel', 12], ['healer', 4]] },
  { id: 'sniper', name: '고드름 저격대', say: '막아 두고 콕콕 맞혀요', hand: 2, flag: { big: 'sneak', small: ['firstSnow', 'iceShell'] }, slots: [['sniper', 6], ['shield', 8], ['thrower', 19], ['healer', 5], ['shovel', 8]] },
  { id: 'sled', name: '썰매 폭주', say: '달려가서 들이받아요', hand: 3, flag: { big: 'vanguard', small: ['firstSnow', 'iceShell'] }, slots: [['sled', 11, undefined, ['spur']], ['shovel', 16, undefined, ['shovelSlide']], ['thrower', 14], ['healer', 4], ['wolfRider', 4, undefined, ['pounce']]] },
  { id: 'spy', name: '몰래 폭탄', say: '숨어들어 진형을 흔들어요', hand: 3, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['scout', 3], ['shovel', 16, undefined, ['shovelSlide']], ['thrower', 19], ['healer', 5], ['shield', 7]] },
  { id: 'hero', name: '눈토끼 대장', say: '토끼 영웅이 뛰어들어 휩쓸어요', hand: 3, flag: { big: 'regroup', small: ['firstSnow', 'iceShell'] }, slots: [['rabbitHero', 1, ['hopSlam', 'ballKick', 'earSpin']], ['thrower', 18], ['shield', 4], ['healer', 4], ['shovel', 6]] }
];
