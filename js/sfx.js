// =========================================
// 효과음(SFX) — 소리 파일 없이 Web Audio API 로 직접 만듭니다.
// (파일을 더블클릭해서 열어도 동작)
//
// playPlanetSfx("mercury")  행성 카드를 눌렀을 때 효과음
//   - "슈웅" 바람 소리 + 행성마다 다른 음높이의 신호음
//   - 태양에 가까운 행성일수록 높고 빠르며, 먼 행성일수록 낮고 깁니다.
//   - 수성: 가장 높고 빠른 "슝-" 소리
//
// 소리 켜기/끄기: #soundToggle 버튼 (설정은 브라우저에 기억)
// =========================================

const PLANET_SFX = {
  //        신호음 높이(Hz)  길이(초)
  mercury: { freq: 1320, dur: 0.35 },
  venus:   { freq: 1050, dur: 0.42 },
  earth:   { freq: 880,  dur: 0.48 },
  mars:    { freq: 740,  dur: 0.52 },
  jupiter: { freq: 330,  dur: 0.75 },
  saturn:  { freq: 294,  dur: 0.8 },
  uranus:  { freq: 247,  dur: 0.85 },
  neptune: { freq: 220,  dur: 0.9 }
};

let audioCtx = null;
let soundOn = true;
try { soundOn = localStorage.getItem("sfx") !== "off"; } catch { /* 저장 불가 시 기본값 */ }

function getAudio() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

// 바람 소리: 잡음을 대역 필터로 훑어 "슈웅"
function whoosh(ctx, t, dur, from, to) {
  const len = Math.ceil(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.25, t + dur * 0.3);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
  src.stop(t + dur);
}

// 신호음: 아래에서 위로 미끄러지는 음
function tone(ctx, t, dur, from, to, type, peak) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + dur * 0.6);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

function playPlanetSfx(planet) {
  if (!soundOn) return;
  const ctx = getAudio();
  const s = PLANET_SFX[planet];
  if (!ctx || !s) return;

  const t = ctx.currentTime + 0.01;
  whoosh(ctx, t, s.dur, 300, 4000);                                // 슈웅
  tone(ctx, t, s.dur, s.freq * 0.5, s.freq, "sine", 0.18);         // 본음
  tone(ctx, t + s.dur * 0.45, s.dur * 0.6, s.freq * 2, s.freq * 2.02, "triangle", 0.06); // 반짝임
}

// ---------- 소리 켜기/끄기 버튼 ----------
(function initSoundToggle() {
  const btn = document.getElementById("soundToggle");
  if (!btn) return;
  const paint = () => {
    btn.textContent = soundOn ? "🔊 소리 켬" : "🔇 소리 끔";
    btn.setAttribute("aria-pressed", String(soundOn));
  };
  btn.addEventListener("click", () => {
    soundOn = !soundOn;
    try { localStorage.setItem("sfx", soundOn ? "on" : "off"); } catch { /* 무시 */ }
    paint();
  });
  paint();
})();
