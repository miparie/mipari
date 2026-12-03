// =========================================
// 태양계 페이지 — 행성 카드를 누르면 가운데 팝업으로 문제 열기
// 문제는 한 장씩 슬라이드로 나오고, 풀어야 다음으로 넘어갑니다.
// 문제 내용: data/questions-solar.csv → js/questions-solar.js
// 슬라이드 동작: js/quiz.js (renderQuizSlider)
// =========================================

const modal = document.getElementById("quizModal");
const modalBall = document.getElementById("modalBall");
const modalTitle = document.getElementById("modalTitle");
const modalSlider = document.getElementById("modalSlider");
let slider = null;
let lastFocused = null;

function openPlanetQuiz(card) {
  const planet = card.dataset.planet;
  const name = card.querySelector("h3").firstChild.textContent.trim();
  const questions = (window.PLANET_QUESTIONS || {})[planet] || [];

  modalBall.className = "ball " + planet;
  modalTitle.textContent = name + " 문제";

  // 팝업을 먼저 보이게 한 뒤 슬라이드를 만들어야 높이를 잴 수 있습니다.
  lastFocused = card;
  modal.hidden = false;
  document.body.classList.add("modal-open");
  slider = renderQuizSlider({ root: modalSlider, questions, onClose: closePlanetQuiz });
}

function closePlanetQuiz() {
  modal.hidden = true;
  document.body.classList.remove("modal-open");
  slider = null;
  if (lastFocused) lastFocused.focus();
}

// 카드 누름 → 효과음 + 빛 퍼짐 연출 → 잠시 뒤 팝업
const SFX_DELAY = 350; // 연출을 보여 주는 시간(ms)
let opening = false;

function pressPlanet(card) {
  if (opening) return; // 연타 방지
  opening = true;
  if (typeof playPlanetSfx === "function") playPlanetSfx(card.dataset.planet);
  card.classList.add("sfx");
  setTimeout(() => {
    openPlanetQuiz(card);
    opening = false;
  }, SFX_DELAY);
  setTimeout(() => card.classList.remove("sfx"), 700);
}

// 행성 카드: 클릭 또는 Enter/Space 로 열기
document.querySelectorAll(".planet-card[data-planet]").forEach(card => {
  card.tabIndex = 0;
  card.setAttribute("role", "button");
  card.addEventListener("click", () => pressPlanet(card));
  card.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pressPlanet(card);
    }
  });
});

// 닫기: X 버튼, 바깥 어두운 영역, Esc 키
modal.querySelectorAll("[data-close]").forEach(el => el.addEventListener("click", closePlanetQuiz));

// 키보드: Esc 닫기, ←/→ 이전·다음 문제
document.addEventListener("keydown", e => {
  if (modal.hidden) return;
  if (e.key === "Escape") closePlanetQuiz();
  else if (e.key === "ArrowRight" && slider) slider.next();
  else if (e.key === "ArrowLeft" && slider) slider.prev();
});
