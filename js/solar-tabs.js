// =========================================
// 태양계 페이지 — 지구형 / 목성형 행성 전환
// 네비게이션의 .type-tab 을 누르면
//   1) 누른 메뉴가 강조되고
//   2) 2행의 분류 블록 중 선택한 쪽이 강조, 다른 쪽은 흐려지고
//   3) 3행 행성 목록에 선택한 종류의 행성만 보입니다.
// =========================================

const TYPE_NAMES = { terrestrial: "지구형", jovian: "목성형" };

const tabs = document.querySelectorAll(".type-tab");
const blocks = document.querySelectorAll(".type-block");
const planetCards = document.querySelectorAll(".planet-card");
const planetsTitle = document.getElementById("planetsTitle");

function showType(type) {
  tabs.forEach(t => t.classList.toggle("active", t.dataset.type === type));
  blocks.forEach(b => b.classList.toggle("dim", b.dataset.type !== type));
  planetCards.forEach(c => { c.hidden = c.dataset.type !== type; });
  planetsTitle.textContent = TYPE_NAMES[type] + " 행성 목록";
}

tabs.forEach(tab => {
  tab.addEventListener("click", () => showType(tab.dataset.type));
});

// 분류 블록을 직접 눌러도 전환됩니다.
blocks.forEach(block => {
  block.addEventListener("click", () => showType(block.dataset.type));
});

// 처음에는 지구형 행성을 보여 줍니다.
showType("terrestrial");
