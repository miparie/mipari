// =========================================
// 우주과학 탐험 — 문제 카드 (공통 동작)
//
// 1) renderQuiz({ list, scoreEl, totalEl, questions })
//    문제를 세로 목록으로 모두 보여 줍니다. (메인 페이지 사이드바)
//
// 2) renderQuizSlider({ root, questions, onClose })
//    문제를 한 장씩 슬라이드로 보여 줍니다. (태양계 행성 팝업)
//    문제를 풀어야 "다음"으로 넘어갈 수 있고, 마지막에 결과가 나옵니다.
//    돌려주는 값: { next(), prev() }
//
// 문제 형식: [{ q, opts, answer, explain }]
//   문제 내용은 data/*.csv 에서 관리합니다. (STYLE.md 6장)
// =========================================

// 문제 카드 한 장 만들기 (두 방식 공통)
// onAnswer(맞았는지, 고른 보기 번호) 는 보기를 고른 순간 한 번 불립니다.
function createQuestionCard(item, i, onAnswer) {
  const card = document.createElement("div");
  card.className = "q";
  card.innerHTML = `
    <div class="num">Q${i + 1}</div>
    <p>${item.q}</p>
    <div class="opts"></div>
    <div class="explain"></div>
  `;
  const opts = card.querySelector(".opts");
  const explain = card.querySelector(".explain");

  item.opts.forEach((text, j) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = text;
    btn.addEventListener("click", () => {
      const buttons = opts.querySelectorAll("button");
      buttons.forEach(b => b.disabled = true);
      buttons[item.answer].classList.add("correct");
      const correct = j === item.answer;
      if (correct) {
        explain.textContent = "✅ 정답! " + item.explain;
      } else {
        btn.classList.add("wrong");
        explain.textContent = "❌ 오답. " + item.explain;
      }
      card.classList.add("done");
      onAnswer(correct, j);
    });
    opts.appendChild(btn);
  });

  return card;
}

// ---------- 1) 세로 목록형 ----------
function renderQuiz({ list, scoreEl, totalEl, questions }) {
  let score = 0;
  list.innerHTML = "";
  scoreEl.textContent = score;
  totalEl.textContent = questions.length;

  questions.forEach((item, i) => {
    list.appendChild(createQuestionCard(item, i, correct => {
      if (correct) scoreEl.textContent = ++score;
    }));
  });
}

// ---------- 2) 슬라이드형 ----------
function renderQuizSlider({ root, questions, onClose }) {
  const total = questions.length;
  const results = []; // 문제별 결과: true(정답) / false(오답) / undefined(안 풂)
  const choices = []; // 문제별로 고른 보기 번호
  let index = 0;

  root.innerHTML = `
    <div class="slider-top">
      <span class="slider-count"></span>
      <span>맞힌 문제 <b class="slider-score">0</b> / ${total}</span>
    </div>
    <div class="slider-dots"></div>
    <div class="slider-viewport"><div class="slider-track"></div></div>
    <div class="slider-nav">
      <button type="button" class="slider-btn prev">← 이전</button>
      <button type="button" class="slider-btn next">다음 →</button>
    </div>
  `;
  const countEl = root.querySelector(".slider-count");
  const scoreEl = root.querySelector(".slider-score");
  const dotsEl = root.querySelector(".slider-dots");
  const viewport = root.querySelector(".slider-viewport");
  const track = root.querySelector(".slider-track");
  const nav = root.querySelector(".slider-nav");
  const prevBtn = root.querySelector(".prev");
  const nextBtn = root.querySelector(".next");

  // 문제 슬라이드
  questions.forEach((item, i) => {
    const card = createQuestionCard(item, i, (correct, chosen) => {
      results[i] = correct;
      choices[i] = chosen;
      update();
      nextBtn.focus({ preventScroll: true });
    });
    card.classList.add("slide");
    track.appendChild(card);
    dotsEl.appendChild(document.createElement("span"));
  });

  // 마지막: 결과 슬라이드
  const result = document.createElement("div");
  result.className = "slide result";
  result.innerHTML = `
    <div class="result-score"><b></b> / ${total}</div>
    <p class="result-msg"></p>
    <div class="review"></div>
    <div class="result-actions">
      <button type="button" class="reset">다시 풀기</button>
      <button type="button" class="slider-btn close">닫기</button>
    </div>
  `;
  track.appendChild(result);
  result.querySelector(".reset").addEventListener("click", () => renderQuizSlider({ root, questions, onClose }));
  result.querySelector(".close").addEventListener("click", () => onClose && onClose());

  const slides = [...track.children];
  const dots = [...dotsEl.children];

  // 보이는 슬라이드 높이에 맞춰 창 높이 조절 (해설이 나타날 때도)
  const fitHeight = () => { viewport.style.height = slides[index].offsetHeight + "px"; };
  const resizeWatch = new ResizeObserver(fitHeight);
  slides.forEach(s => resizeWatch.observe(s));

  function update() {
    const score = results.filter(Boolean).length;
    const onResult = index === total;

    track.style.transform = `translateX(-${index * 100}%)`;
    slides.forEach((s, i) => { s.inert = i !== index; }); // 안 보이는 슬라이드는 누를 수 없게
    fitHeight();

    countEl.textContent = onResult ? "결과" : `문제 ${index + 1} / ${total}`;
    scoreEl.textContent = score;
    dots.forEach((d, i) => {
      d.className = results[i] === true ? "ok" : results[i] === false ? "no" : "";
      if (i === index) d.classList.add("current");
    });

    nav.hidden = onResult;
    prevBtn.disabled = index === 0;
    nextBtn.disabled = results[index] === undefined; // 풀어야 다음으로
    nextBtn.textContent = index === total - 1 ? "결과 보기 →" : "다음 →";

    if (onResult) {
      result.querySelector(".result-score b").textContent = score;
      result.querySelector(".result-msg").textContent =
        score === total ? "🚀 완벽해요! 모두 맞혔어요." :
        score >= total / 2 ? "🌟 잘했어요! 틀린 문제의 해설을 다시 읽어 보세요." :
        "🪐 조금 더 탐험해 봐요. 다시 풀어 볼까요?";
      renderReview();
    }
  }

  // 오답풀이: 틀린 문제마다 내가 고른 답 / 정답 / 틀린 이유
  function renderReview() {
    const box = result.querySelector(".review");
    const wrong = questions.map((item, i) => ({ item, i })).filter(({ i }) => results[i] === false);
    box.hidden = wrong.length === 0;
    if (!wrong.length) { box.innerHTML = ""; return; }

    box.innerHTML = `<h3 class="review-title">📝 오답풀이 <small>${wrong.length}문제</small></h3>`;
    const list = document.createElement("ol");
    list.className = "review-list";
    wrong.forEach(({ item, i }) => {
      const li = document.createElement("li");
      li.innerHTML = `
        <div class="review-q"><span>Q${i + 1}</span> </div>
        <div class="review-row mine">내 답 <b></b></div>
        <div class="review-row right">정답 <b></b></div>
        <p class="review-why"><b>틀린 이유</b> <span></span></p>
        <p class="review-explain"><b>핵심</b> <span></span></p>
      `;
      // 내용은 textContent 로 넣어 안전하게
      li.querySelector(".review-q").append(item.q);
      li.querySelector(".mine b").textContent = "✗ " + item.opts[choices[i]];
      li.querySelector(".right b").textContent = "✓ " + item.opts[item.answer];
      li.querySelector(".review-why span").textContent = item.why || "";
      li.querySelector(".review-why").hidden = !item.why; // 오답풀이가 없으면 해설만
      li.querySelector(".review-explain span").textContent = item.explain;
      list.appendChild(li);
    });
    box.appendChild(list);
  }

  function go(i) {
    index = Math.max(0, Math.min(total, i));
    update();
    const first = slides[index].querySelector("button:not(:disabled)");
    if (first) first.focus({ preventScroll: true });
  }
  const next = () => { if (index < total && results[index] !== undefined) go(index + 1); };
  const prev = () => { if (index > 0) go(index - 1); };

  prevBtn.addEventListener("click", prev);
  nextBtn.addEventListener("click", next);

  go(0);
  return { next, prev };
}

// ---------- 사이드바 문제 자동 실행 ----------
(function initSidebarQuiz() {
  const list = document.getElementById("quizList");
  if (!list || !window.QUIZ_QUESTIONS) return;

  const options = {
    list,
    scoreEl: document.getElementById("score"),
    totalEl: document.getElementById("total"),
    questions: window.QUIZ_QUESTIONS
  };
  renderQuiz(options);
  document.getElementById("reset").addEventListener("click", () => renderQuiz(options));
})();
