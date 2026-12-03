// =========================================
// 문제 CSV → 문제 JS 변환기
//
//   data/questions-main.csv  → js/questions-main.js   (메인 페이지 사이드바)
//   data/questions-solar.csv → js/questions-solar.js  (태양계 페이지 행성 팝업)
//
// 실행: 과학 폴더의 "문제반영.bat" 더블클릭
//   또는 터미널에서  node tools/build-questions.js
//
// CSV는 엑셀에서 "CSV UTF-8" 로 저장하는 것을 권장합니다.
// 일반 "CSV" (한글 ANSI/EUC-KR) 로 저장해도 읽을 수 있습니다.
// =========================================

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");

const PLANETS = {
  "수성": "mercury", "금성": "venus", "지구": "earth", "화성": "mars",
  "목성": "jupiter", "토성": "saturn", "천왕성": "uranus", "해왕성": "neptune"
};

// ---------- CSV 읽기 ----------
function readText(file) {
  const buf = fs.readFileSync(file);
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    text = new TextDecoder("euc-kr").decode(buf); // 엑셀 일반 CSV 저장
  }
  return text.replace(/^﻿/, "");
}

// 따옴표("…"), 따옴표 안의 쉼표·줄바꿈, "" 이스케이프를 지원
function parseCsv(text) {
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function readQuestions(csvName, needPlanet) {
  const file = path.join(ROOT, "data", csvName);
  const rows = parseCsv(readText(file));
  const header = rows.shift().map(h => h.trim());
  const col = name => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`${csvName}: 첫 줄에 '${name}' 열이 없습니다.`);
    return i;
  };
  const idx = {
    planet: needPlanet ? col("행성") : -1,
    q: col("문제"),
    opts: [col("보기1"), col("보기2"), col("보기3"), col("보기4")],
    answer: col("정답"),
    explain: col("해설"),
    why: header.indexOf("오답풀이") // 선택 열: 없어도 됨
  };

  const errors = [];
  const items = [];
  rows.forEach((r, n) => {
    const line = n + 2; // 엑셀 행 번호 (제목 줄이 1행)
    if (r.every(v => v.trim() === "")) return; // 빈 줄 무시
    const get = i => (r[i] || "").trim();

    const q = get(idx.q);
    const opts = idx.opts.map(get);
    const answer = Number(get(idx.answer));
    const explain = get(idx.explain);
    let planet = null;

    if (needPlanet) {
      planet = PLANETS[get(idx.planet)];
      if (!planet) errors.push(`${line}행: 행성 이름 '${get(idx.planet)}' 을(를) 모릅니다. (${Object.keys(PLANETS).join(", ")})`);
    }
    if (!q) errors.push(`${line}행: 문제가 비어 있습니다.`);
    if (opts.some(o => !o)) errors.push(`${line}행: 보기 4개를 모두 채워 주세요.`);
    if (![1, 2, 3, 4].includes(answer)) errors.push(`${line}행: 정답은 1~4 중 하나의 숫자여야 합니다. (지금: '${get(idx.answer)}')`);
    if (!explain) errors.push(`${line}행: 해설이 비어 있습니다.`);

    const question = { q, opts, answer: answer - 1, explain };
    const why = idx.why >= 0 ? get(idx.why) : "";
    if (why) question.why = why; // 틀렸을 때 결과 화면에 보여 줄 오답풀이
    items.push({ planet, question });
  });

  if (errors.length) {
    throw new Error(`${csvName} 에 고칠 곳이 있습니다:\n  - ` + errors.join("\n  - "));
  }
  return items;
}

// ---------- JS 쓰기 ----------
function writeJs(jsName, csvName, varName, data, count) {
  const out =
`// =========================================
// ⚠️ 자동 생성 파일 — 직접 고치지 마세요!
// 문제는 data/${csvName} 에서 고친 뒤 "문제반영.bat" 을 실행하세요.
// =========================================
window.${varName} = ${JSON.stringify(data, null, 2)};
`;
  fs.writeFileSync(path.join(ROOT, "js", jsName), out, "utf8");
  console.log(`✔ ${csvName} → js/${jsName} (${count}문제)`);
}

try {
  // 두 파일을 모두 검사한 뒤에만 씁니다.
  const main = readQuestions("questions-main.csv", false);
  const solar = readQuestions("questions-solar.csv", true);

  writeJs("questions-main.js", "questions-main.csv", "QUIZ_QUESTIONS",
    main.map(m => m.question), main.length);

  const byPlanet = {};
  Object.values(PLANETS).forEach(k => { byPlanet[k] = []; });
  solar.forEach(s => byPlanet[s.planet].push(s.question));
  writeJs("questions-solar.js", "questions-solar.csv", "PLANET_QUESTIONS",
    byPlanet, solar.length);

  const empty = Object.entries(PLANETS).filter(([, k]) => !byPlanet[k].length).map(([ko]) => ko);
  if (empty.length) console.log(`  (참고) 문제가 없는 행성: ${empty.join(", ")}`);
  console.log("완료! 브라우저에서 새로고침(F5) 하세요.");
} catch (e) {
  console.error("✘ " + e.message);
  console.error("JS 파일은 바뀌지 않았습니다.");
  process.exitCode = 1;
}
