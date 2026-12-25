// 통신 설정. 비밀값은 여기에 넣지 않는다.
window.SnowNet = window.SnowNet || {};
window.SnowNet.config = {
  // TURN 자격증명을 내려 주는 Worker 주소(jury-run/turn-worker 와 같은 방식, 응답은 { iceServers: [...] }).
  // 비어 있으면 PeerJS 기본값에서 STUN 만 쓴다. 공유기에 따라 서로 못 붙는 사람이 생길 수 있다.
  iceUrl: ''
};
