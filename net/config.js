// 통신 설정. 비밀값은 여기에 넣지 않는다.
window.SnowNet = window.SnowNet || {};
window.SnowNet.config = {
  // TURN 자격증명을 내려 주는 Worker 주소(jury-run/turn-worker 와 같은 방식, 응답은 { iceServers: [...] }).
  // Jury Run 과 함께 쓴다(사용량도 나눠 쓴다). 답이 없거나 비어 있으면 PeerJS 기본값에서 STUN 만 쓴다.
  iceUrl: 'https://jury-run-turn.deathart.workers.dev/ice'
};
