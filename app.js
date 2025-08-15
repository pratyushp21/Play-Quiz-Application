// State
const state = {
  participants: [], // {id, name, score}
  questions: [], // {id, text, options[4], correctIndex}
  play: {
    currentIndex: 0,
    revealed: false,
    selectedOption: null, // 0..3
    selectedKidId: null,
    hasStarted: false,
    questionVisible: false,
    currentAnswererId: null,
    attempts: {},
  },
};

// Persistence
const STORAGE_KEY = "kids-quiz-conductor-v1";
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
function load() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  try {
    const obj = JSON.parse(raw);
    if (obj && typeof obj === "object") {
      state.participants = Array.isArray(obj.participants) ? obj.participants : [];
      state.questions = Array.isArray(obj.questions) ? obj.questions : [];
      const defaults = getDefaultPlayState();
      state.play = { ...defaults, ...(obj.play || {}) };
    }
  } catch {}
}

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

// Elements
const views = {
  setup: document.querySelector("#setup"),
  play: document.querySelector("#play"),
  results: document.querySelector("#results"),
};
const tabs = Array.from(document.querySelectorAll(".tab"));

// Setup view els
const participantsList = document.querySelector("#participantsList");
const addParticipantForm = document.querySelector("#addParticipantForm");
const participantNameInput = document.querySelector("#participantName");
const resetScoresBtn = document.querySelector("#resetScoresBtn");
const clearAllBtn = document.querySelector("#clearAllBtn");

const addQuestionForm = document.querySelector("#addQuestionForm");
const questionTextInput = document.querySelector("#questionText");
const optInputs = [0, 1, 2, 3].map((i) => document.querySelector(`#opt${i}`));
const clearQuestionFormBtn = document.querySelector("#clearQuestionForm");
const questionsList = document.querySelector("#questionsList");
const exportBtn = document.querySelector("#exportBtn");
const importFile = document.querySelector("#importFile");
const loadSamplesBtn = document.querySelector("#loadSamplesBtn");
const codeToggle = document.querySelector('#codeToggle');
const codeLang = document.querySelector('#codeLang');
const codeSnippet = document.querySelector('#codeSnippet');
const lockQuestionsBtn = document.querySelector('#lockQuestionsBtn');
const questionsLockOverlay = document.querySelector('#questionsLockOverlay');
const unlockQuestionsBtn = document.querySelector('#unlockQuestionsBtn');
const adminModal = document.querySelector('#adminModal');
const adminLoginForm = document.querySelector('#adminLoginForm');
const adminIdInput = document.querySelector('#adminIdInput');
const adminPasswordInput = document.querySelector('#adminPasswordInput');
const adminError = document.querySelector('#adminError');
const cancelAdminModal = document.querySelector('#cancelAdminModal');

// Play view els
const questionTitle = document.querySelector("#questionTitle");
const questionTextDisplay = document.querySelector("#questionTextDisplay");
const optionsContainer = document.querySelector("#optionsContainer");
const revealBtn = document.querySelector("#revealBtn");
const prevQBtn = document.querySelector("#prevQBtn");
const nextQBtn = document.querySelector("#nextQBtn");
const endQuizBtn = document.querySelector("#endQuizBtn");
const shuffleKidsBtn = document.querySelector("#shuffleKidsBtn");
const scoreboard = document.querySelector("#scoreboard");
const playStatus = document.querySelector("#playStatus");
const startBtn = document.querySelector("#startBtn");
const countdownOverlay = document.querySelector('#countdownOverlay');
const countNum = document.querySelector('#countNum');
const codeArea = document.querySelector('#codeArea');
const answererBar = document.querySelector('#answererBar');

// Results
const leaderboard = document.querySelector("#leaderboard");
const restartBtn = document.querySelector("#restartBtn");
const resetScoresBtn2 = document.querySelector("#resetScoresBtn2");

// Confetti
const confettiCanvas = document.querySelector("#confettiCanvas");
const ctx = confettiCanvas.getContext("2d");
let confettiPieces = [];
function resizeCanvas() {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function launchConfetti() {
  confettiPieces = Array.from({ length: 180 }).map(() => ({
    x: Math.random() * confettiCanvas.width,
    y: -20 - Math.random() * 200,
    r: 6 + Math.random() * 10,
    c: ["#ff7aa2", "#7ad8ff", "#7be495", "#ffd166", "#c9a0ff"][Math.floor(Math.random() * 5)],
    v: 2 + Math.random() * 3,
    a: Math.random() * Math.PI * 2,
    s: 0.02 + Math.random() * 0.04,
  }));
  animateConfetti();
  setTimeout(() => (confettiPieces = []), 6000);
}

function animateConfetti() {
  if (confettiPieces.length === 0) return;
  ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  for (const p of confettiPieces) {
    p.y += p.v;
    p.a += p.s;
    const wobble = Math.sin(p.a) * 4;
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.arc(p.x + wobble, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  requestAnimationFrame(animateConfetti);
}

// Routing between tabs
tabs.forEach((t) =>
  t.addEventListener("click", () => {
    tabs.forEach((x) => x.classList.remove("active"));
    t.classList.add("active");
    const targetSel = t.getAttribute("data-target");
    for (const [k, el] of Object.entries(views)) {
      el.classList.toggle("active", `#${k}` === targetSel);
    }
    if (targetSel === "#play") renderPlay();
    if (targetSel === "#results") renderResults();
  })
);

// Render helpers
function renderParticipants() {
  participantsList.innerHTML = "";
  if (state.participants.length === 0) {
    participantsList.innerHTML = `<div class="item">No kids yet. Add some!</div>`;
    return;
  }
  for (const kid of state.participants) {
    const row = document.createElement("div");
    row.className = "item";
    row.innerHTML = `
      <div class="name">${escapeHTML(kid.name)}</div>
      <div class="score-controls">
        <span class="chip">Score: <strong>${kid.score}</strong></span>
        <button class="btn" data-action="inc">+1</button>
        <button class="btn ghost" data-action="dec">-1</button>
        <button class="btn danger ghost" data-action="del">Remove</button>
      </div>
    `;
    row.querySelector('[data-action="inc"]').addEventListener("click", () => {
      kid.score += 1; save(); renderParticipants(); renderScoreboard(); renderResults();
    });
    row.querySelector('[data-action="dec"]').addEventListener("click", () => {
      kid.score = Math.max(0, kid.score - 1); save(); renderParticipants(); renderScoreboard(); renderResults();
    });
    row.querySelector('[data-action="del"]').addEventListener("click", () => {
      state.participants = state.participants.filter((p) => p.id !== kid.id);
      save(); renderParticipants(); renderScoreboard(); renderResults();
    });
    participantsList.appendChild(row);
  }
}

function renderQuestions() {
  questionsList.innerHTML = "";
  if (state.questions.length === 0) {
    questionsList.innerHTML = `<div class="item">No questions yet. Add one!</div>`;
    return;
  }
  state.questions.forEach((q, idx) => {
    const div = document.createElement("div");
    div.className = "item";
    const letters = ["A", "B", "C", "D"];
    div.innerHTML = `
      <div>
        <div class="qtext">${idx + 1}. ${escapeHTML(q.text)}</div>
        ${q.codeSnippet ? renderCodeBlock(q.codeSnippet, q.codeLang) : ''}
        <div class="answers">
          ${q.options
            .map((o, i) => `<span class="answer ${i === q.correctIndex ? "correct" : ""}"><strong>${letters[i]}.</strong> ${escapeHTML(o)}</span>`)
            .join("")}
        </div>
      </div>
      <div class="row">
        <button class="btn ghost" data-action="edit">Edit</button>
        <button class="btn danger ghost" data-action="del">Delete</button>
      </div>
    `;
    div.querySelector('[data-action="del"]').addEventListener("click", () => {
      state.questions.splice(idx, 1);
      if (state.play.currentIndex >= state.questions.length) {
        state.play.currentIndex = Math.max(0, state.questions.length - 1);
      }
      save(); renderQuestions(); renderPlay();
    });
    div.querySelector('[data-action="edit"]').addEventListener("click", () => {
      questionTextInput.value = q.text;
      q.options.forEach((o, i) => (optInputs[i].value = o));
      const correctRadio = addQuestionForm.querySelector(`input[name="correctOption"][value="${q.correctIndex}"]`);
      if (correctRadio) correctRadio.checked = true;
      // Remove and re-add on submit
      state.questions.splice(idx, 1);
      save(); renderQuestions(); renderPlay();
    });
    questionsList.appendChild(div);
  });
}

function renderPlay() {
  const n = state.questions.length;
  if (n === 0) {
    questionTitle.textContent = "Question";
    questionTextDisplay.textContent = "No questions yet. Add some in Setup.";
    optionsContainer.innerHTML = "";
    revealBtn.disabled = true;
    prevQBtn.disabled = true;
    nextQBtn.disabled = true;
    return;
  }
  const i = Math.min(state.play.currentIndex, n - 1);
  const q = state.questions[i];
  questionTitle.textContent = `Question ${i + 1} of ${n}`;
  // If the question isn't visible yet (countdown running), show placeholder
  if (!state.play.questionVisible) {
    questionTextDisplay.textContent = "Get ready...";
    codeArea.innerHTML = "";
    optionsContainer.innerHTML = "";
    revealBtn.disabled = true;
    prevQBtn.disabled = i === 0 || !state.play.hasStarted;
    nextQBtn.disabled = i === n - 1 || !state.play.hasStarted;
    setStatus();
    renderAnswerer(null);
    return;
  }
  if (!state.play.currentAnswererId && state.participants.length > 0) {
    state.play.currentAnswererId = pickFairAnswerer();
    incrementAsked(state.play.currentAnswererId);
  }
  questionTextDisplay.textContent = q.text;
  // Optional code block in play
  codeArea.innerHTML = "";
  if (q.codeSnippet) {
    codeArea.innerHTML = renderCodeBlock(q.codeSnippet, q.codeLang);
  }
  const letters = ["A", "B", "C", "D"];
  optionsContainer.innerHTML = q.options
    .map((o, idx) => `
      <div class="choice" data-i="${idx}">
        <div class="badge">${letters[idx]}</div>
        <div class="text">${escapeHTML(o)}</div>
        <div class="flag" aria-hidden="true">${idx === q.correctIndex ? "✅" : ""}</div>
      </div>
    `)
    .join("");
  const revealed = state.play.revealed;
  // apply revealed state class on container to control visibility of flags
  optionsContainer.classList.toggle('revealed', revealed);
  optionsContainer.querySelectorAll(".choice").forEach((el) => {
    const idx = parseInt(el.getAttribute("data-i"), 10);
    el.classList.toggle("correct", revealed && idx === q.correctIndex);
    el.classList.toggle("wrong", revealed && idx !== q.correctIndex);
    el.classList.toggle("selected", state.play.selectedOption === idx);
    el.addEventListener("click", () => {
      if (state.play.revealed) return;
      state.play.selectedOption = idx;
      renderPlay();
      setStatus();
      playClick();
      el.classList.add("revealing");
      setTimeout(() => el.classList.remove("revealing"), 600);
    });
  });
  revealBtn.disabled = revealed || !state.play.hasStarted || !state.play.questionVisible;
  prevQBtn.disabled = i === 0 || !state.play.hasStarted;
  nextQBtn.disabled = i === n - 1 || !state.play.hasStarted;
  renderScoreboard();
  setStatus();
  renderAnswerer(state.play.currentAnswererId);
}

function renderScoreboard() {
  scoreboard.innerHTML = "";
  if (state.participants.length === 0) {
    scoreboard.innerHTML = `<div class="item">No kids yet.</div>`;
    return;
  }
  const revealed = state.play.revealed;
  const q = state.questions[state.play.currentIndex];
  const enableTapAdd = revealed && q && state.play.hasStarted;
  for (const kid of state.participants) {
    const row = document.createElement("div");
    row.className = "s-row";
    row.innerHTML = `
      <div class="name">${escapeHTML(kid.name)}</div>
      <div class="score">${kid.score}</div>
      <div class="score-btns">
        <button class="btn" data-action="inc">+1</button>
        <button class="btn ghost" data-action="dec">-1</button>
      </div>
    `;
    if (state.play.selectedKidId === kid.id) row.classList.add("active");
    const inc = () => { kid.score += 1; save(); renderParticipants(); renderScoreboard(); renderResults(); };
    const dec = () => { kid.score = Math.max(0, kid.score - 1); save(); renderParticipants(); renderScoreboard(); renderResults(); };
    row.querySelector('[data-action="inc"]').addEventListener("click", inc);
    row.querySelector('[data-action="dec"]').addEventListener("click", dec);
    row.addEventListener("click", (e) => {
      const isButton = e.target.closest("button");
      if (isButton) return; // avoid double
      if (!enableTapAdd) {
        state.play.selectedKidId = kid.id;
        renderScoreboard();
        setStatus();
        playSelect();
        return;
      }
      inc();
      row.classList.add("bump");
      spawnPlusOne(row);
      playChime();
      setTimeout(() => row.classList.remove("bump"), 300);
    });
    row.title = enableTapAdd ? "+1 for correct answer (tap anywhere)" : "Select the kid who answered";
    scoreboard.appendChild(row);
  }
}

function renderResults() {
  leaderboard.innerHTML = "";
  if (state.participants.length === 0) {
    leaderboard.innerHTML = `<div class="item">No results to show.</div>`;
    return;
  }
  const sorted = [...state.participants].sort((a, b) => b.score - a.score);
  const topScore = sorted[0].score;
  sorted.forEach((kid, idx) => {
    const row = document.createElement("div");
    row.className = "lb-row";
    const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : "🎈";
    row.innerHTML = `
      <div class="medal">${medal}</div>
      <div class="name">${escapeHTML(kid.name)}</div>
      <div class="score" data-target-score="${kid.score}">0</div>
    `;
    if (idx === 0) row.classList.add('top1');
    if (idx === 1) row.classList.add('top2');
    if (idx === 2) row.classList.add('top3');
    leaderboard.appendChild(row);
    // staggered appear
    setTimeout(() => row.classList.add('appear'), 80 * idx);
  });
  // Medal shimmer for top3
  const medalEls = leaderboard.querySelectorAll('.lb-row .medal');
  medalEls.forEach((m, i) => { if (i < 3) m.classList.add('shimmer'); });
  // Count-up scores smoothly
  countUpScores(leaderboard.querySelectorAll('.lb-row .score'));
  if (topScore > 0) launchConfetti();
}

function countUpScores(scoreEls) {
  scoreEls.forEach((el, idx) => {
    const target = Number(el.getAttribute('data-target-score')) || 0;
    if (target === 0) { el.textContent = '0'; return; }
    const duration = Math.min(1500, 600 + target * 30);
    const start = performance.now();
    function step(ts) {
      const p = Math.min(1, (ts - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  });
}

// Events: Setup
addParticipantForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = participantNameInput.value.trim();
  if (!name) return;
  state.participants.push({ id: uid("kid"), name, score: 0 });
  participantNameInput.value = "";
  save();
  renderParticipants();
  renderScoreboard();
});

resetScoresBtn.addEventListener("click", () => {
  state.participants.forEach((p) => (p.score = 0));
  save(); renderParticipants(); renderScoreboard(); renderResults();
});

clearAllBtn.addEventListener("click", () => {
  if (!confirm("Remove all participants and questions?")) return;
  state.participants = [];
  state.questions = [];
  state.play = { currentIndex: 0, revealed: false };
  save();
  renderParticipants(); renderQuestions(); renderPlay(); renderResults();
});

addQuestionForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = questionTextInput.value.trim();
  const opts = optInputs.map((el) => el.value.trim());
  const correctRadio = addQuestionForm.querySelector("input[name='correctOption']:checked");
  if (!text || opts.some((o) => !o) || !correctRadio) return;
  const correctIndex = parseInt(correctRadio.value, 10);
  const snippetEnabled = codeToggle.checked && codeSnippet.value.trim().length > 0;
  const q = {
    id: uid("q"),
    text,
    options: opts,
    correctIndex,
    codeSnippet: snippetEnabled ? codeSnippet.value : "",
    codeLang: snippetEnabled ? codeLang.value : "",
  };
  state.questions.push(q);
  questionTextInput.value = "";
  optInputs.forEach((el) => (el.value = ""));
  correctRadio.checked = false;
  codeToggle.checked = false;
  codeLang.value = "";
  codeLang.disabled = true;
  codeSnippet.value = "";
  codeSnippet.disabled = true;
  save();
  renderQuestions();
  renderPlay();
});

clearQuestionFormBtn.addEventListener("click", () => {
  questionTextInput.value = "";
  optInputs.forEach((el) => (el.value = ""));
  const checked = addQuestionForm.querySelector("input[name='correctOption']:checked");
  if (checked) checked.checked = false;
});

exportBtn.addEventListener("click", () => {
  const data = JSON.stringify({ participants: state.participants, questions: state.questions }, null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "quiz-data.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

importFile.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (Array.isArray(data.participants)) state.participants = data.participants;
      if (Array.isArray(data.questions)) state.questions = data.questions;
      state.play = { currentIndex: 0, revealed: false };
      save();
      renderParticipants(); renderQuestions(); renderPlay(); renderResults();
    } catch (err) {
      alert("Invalid JSON file");
    }
  };
  reader.readAsText(file);
  e.target.value = "";
});

loadSamplesBtn.addEventListener("click", () => {
  const samples = [
    { text: "What color is the sky on a clear day?", options: ["Green", "Blue", "Purple", "Orange"], correctIndex: 1 },
    { text: "How many legs does a spider have?", options: ["6", "8", "4", "2"], correctIndex: 1 },
    { text: "Which one is a fruit?", options: ["Carrot", "Potato", "Banana", "Lettuce"], correctIndex: 2 },
  ];
  state.questions.push(
    ...samples.map((s) => ({ id: uid("q"), text: s.text, options: s.options, correctIndex: s.correctIndex, codeSnippet: "", codeLang: "" }))
  );
  save(); renderQuestions(); renderPlay();
});

// Events: Play
revealBtn.addEventListener("click", () => {
  if (state.questions.length === 0) return;
  // suspense phase
  playSuspense();
  const suspenseMs = 1200;
  const atIndex = state.play.currentIndex;
  state.play.revealed = true;
  setTimeout(() => {
    // ensure still same question
    if (state.play.currentIndex !== atIndex) return;
    renderPlay();
    const q = state.questions[atIndex];
    const isCorrect = state.play.selectedOption === q.correctIndex;
    if (isCorrect) {
      const kidId = state.play.selectedKidId || state.play.currentAnswererId;
      const kid = state.participants.find((k) => k.id === kidId);
      if (kid) {
        kid.score += 1;
        save();
        renderParticipants();
        renderScoreboard();
        renderResults();
        playChime();
        const rows = scoreboard.querySelectorAll('.s-row');
        rows.forEach((r) => { const name = r.querySelector('.name')?.textContent; if (name === kid.name) { r.classList.add('bump'); spawnPlusOne(r); setTimeout(()=>r.classList.remove('bump'), 300);} });
      }
    } else {
      const kidId = state.play.selectedKidId || state.play.currentAnswererId;
      if (kidId) incrementWrong(kidId);
      playWrong();
    }
  }, suspenseMs);
});

prevQBtn.addEventListener("click", () => {
  if (state.play.currentIndex > 0) {
    state.play.currentIndex -= 1;
    state.play.revealed = false;
    state.play.questionVisible = false;
    state.play.currentAnswererId = null;
    renderPlay();
    startQuestionCountdown();
  }
});

nextQBtn.addEventListener("click", () => {
  if (state.play.currentIndex < state.questions.length - 1) {
    state.play.currentIndex += 1;
    state.play.revealed = false;
    state.play.selectedOption = null;
    state.play.selectedKidId = null;
    state.play.questionVisible = false;
    state.play.currentAnswererId = null;
    renderPlay();
    startQuestionCountdown();
  }
});

endQuizBtn.addEventListener("click", () => {
  // switch to results
  tabs.forEach((x) => x.classList.remove("active"));
  const resultsTab = tabs.find((t) => t.getAttribute("data-target") === "#results");
  resultsTab.classList.add("active");
  Object.values(views).forEach((v) => v.classList.remove("active"));
  views.results.classList.add("active");
  renderResults();
});

shuffleKidsBtn.addEventListener("click", () => {
  for (let i = state.participants.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [state.participants[i], state.participants[j]] = [state.participants[j], state.participants[i]];
  }
  renderParticipants();
  renderScoreboard();
});

restartBtn.addEventListener("click", () => {
  state.play.currentIndex = 0;
  state.play.revealed = false;
  state.play.selectedOption = null;
  state.play.selectedKidId = null;
  state.play.hasStarted = false;
  state.play.questionVisible = false;
  // switch to play
  tabs.forEach((x) => x.classList.remove("active"));
  const playTab = tabs.find((t) => t.getAttribute("data-target") === "#play");
  playTab.classList.add("active");
  Object.values(views).forEach((v) => v.classList.remove("active"));
  views.play.classList.add("active");
  renderPlay();
});

resetScoresBtn2.addEventListener("click", () => {
  state.participants.forEach((p) => (p.score = 0));
  save(); renderParticipants(); renderScoreboard(); renderResults();
});

// Utilities
function escapeHTML(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function setStatus() {
  const q = state.questions[state.play.currentIndex];
  if (!q) { playStatus.textContent = ""; return; }
  if (state.play.revealed) {
    playStatus.textContent = "Answer revealed! Tap kids to award +1.";
    return;
  }
  if (state.play.selectedOption == null && !state.play.selectedKidId) {
    playStatus.textContent = "Choose an option and select the answering kid.";
  } else if (state.play.selectedOption == null) {
    playStatus.textContent = "Choose an option.";
  } else if (!state.play.selectedKidId) {
    playStatus.textContent = "Select the answering kid.";
  } else {
    playStatus.textContent = "Ready! Reveal when you are.";
  }
}

function spawnPlusOne(containerEl) {
  const rect = containerEl.getBoundingClientRect();
  const span = document.createElement('span');
  span.className = 'float-plus1';
  span.textContent = '+1';
  span.style.left = rect.left + rect.width - 40 + 'px';
  span.style.top = rect.top + 8 + 'px';
  document.body.appendChild(span);
  setTimeout(() => span.remove(), 900);
}

// Simple sounds (generated via WebAudio to avoid external files)
let audioCtx;
function ctxEnsure() { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
function tone(freq = 440, dur = 0.15, type = 'sine', gain = 0.06) {
  ctxEnsure();
  const t0 = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(audioCtx.destination);
  osc.start();
  osc.stop(t0 + dur);
}
function playClick() { tone(500, 0.06, 'square', 0.04); }
function playSelect() { tone(640, 0.08, 'triangle', 0.05); }
function playChime() { tone(740, 0.12, 'sine', 0.06); setTimeout(()=>tone(880,0.12,'sine',0.06), 90); }
function playWrong() { tone(160, 0.18, 'sawtooth', 0.05); setTimeout(()=>tone(120,0.18,'sawtooth',0.05), 140); }
function playSuspense() {
  ctxEnsure();
  const t0 = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(220, t0);
  osc.frequency.exponentialRampToValueAtTime(440, t0 + 1.1);
  g.gain.setValueAtTime(0.02, t0);
  g.gain.linearRampToValueAtTime(0.06, t0 + 1.1);
  osc.connect(g).connect(audioCtx.destination);
  osc.start();
  osc.stop(t0 + 1.15);
}

function getDefaultPlayState() {
  return {
    currentIndex: 0,
    revealed: false,
    selectedOption: null,
    selectedKidId: null,
    hasStarted: false,
    questionVisible: false,
    currentAnswererId: null,
    attempts: {},
  };
}

// Init
load();
renderParticipants();
renderQuestions();
renderPlay();

// Admin lock: default locked
let isQuestionsLocked = true;
function updateQuestionsLockUI() {
  questionsLockOverlay.classList.toggle('active', isQuestionsLocked);
  // Disable inputs when locked (except Unlock button lives outside form)
  addQuestionForm.querySelectorAll('input, textarea, button, select').forEach((el) => {
    const shouldDisable = isQuestionsLocked && el.type !== 'button';
    setControlDisabled(el, shouldDisable);
  });
  // keep the code controls in sync with both lock and checkbox
  syncCodeControls();
}
updateQuestionsLockUI();

lockQuestionsBtn.addEventListener('click', () => {
  isQuestionsLocked = true;
  updateQuestionsLockUI();
});
unlockQuestionsBtn.addEventListener('click', () => {
  adminError.textContent = '';
  adminModal.classList.remove('hidden');
  adminModal.setAttribute('aria-hidden', 'false');
  setTimeout(() => adminIdInput.focus(), 50);
});
cancelAdminModal.addEventListener('click', () => {
  adminModal.classList.add('hidden');
  adminModal.setAttribute('aria-hidden', 'true');
});
adminLoginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const id = adminIdInput.value.trim();
  const pwd = adminPasswordInput.value.trim();
  const ok = id === 'admin' && pwd === 'quiz123';
  if (!ok) { adminError.textContent = 'Invalid credentials'; playWrong(); return; }
  isQuestionsLocked = false;
  updateQuestionsLockUI();
  adminIdInput.value = '';
  adminPasswordInput.value = '';
  adminModal.classList.add('hidden');
  adminModal.setAttribute('aria-hidden', 'true');
  playChime();
});

// Start button and countdown
startBtn.addEventListener('click', () => {
  if (state.questions.length === 0) return alert('Add questions first.');
  if (state.play.hasStarted) return;
  countdownOverlay.classList.remove('hidden');
  countdownOverlay.setAttribute('aria-hidden', 'false');
  let count = 3;
  countNum.textContent = count;
  playClick();
  const tick = () => {
    count -= 1;
    if (count === 0) {
      countNum.textContent = 'Go!';
      playChime();
      setTimeout(() => {
        countdownOverlay.classList.add('hidden');
        countdownOverlay.setAttribute('aria-hidden', 'true');
        state.play.hasStarted = true;
        state.play.questionVisible = true;
        state.play.currentAnswererId = null;
        renderPlay();
      }, 400);
      return;
    }
    countNum.textContent = String(count);
    countNum.style.animation = 'none';
    // Restart css animation
    void countNum.offsetWidth; // reflow
    countNum.style.animation = '';
    playClick();
    setTimeout(tick, 900);
  };
  setTimeout(tick, 900);
});

// Code toggle enable/disable
codeToggle.addEventListener('change', () => {
  syncCodeControls();
});

function syncCodeControls() {
  const on = !!codeToggle && codeToggle.checked && !isQuestionsLocked;
  if (codeLang) setControlDisabled(codeLang, !on);
  if (codeSnippet) setControlDisabled(codeSnippet, !on);
}

function setControlDisabled(el, shouldDisable) {
  if (!el) return;
  el.disabled = !!shouldDisable;
  if (shouldDisable) {
    el.setAttribute('disabled', '');
  } else {
    el.removeAttribute('disabled');
  }
}

// Extra safety: re-sync on any interaction in the form (in case of browser quirks)
addQuestionForm.addEventListener('click', syncCodeControls, true);
addQuestionForm.addEventListener('input', syncCodeControls, true);

function renderCodeBlock(code, lang) {
  const safeCode = escapeHTML(code);
  const safeLang = escapeHTML(lang || "");
  return `
    <div class="code-block">
      <div class="code-header">
        <span>${safeLang || 'Code'}</span>
        <button class="copy-btn" data-copy="${safeCode.replace(/"/g, '&quot;')}">Copy</button>
      </div>
      <pre class="code-pre"><code class="language-${safeLang}">${safeCode}</code></pre>
    </div>
  `;
}

// Delegate copy buttons
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.copy-btn');
  if (!btn) return;
  const text = btn.getAttribute('data-copy');
  navigator.clipboard.writeText(text).then(() => {
    btn.textContent = 'Copied!';
    setTimeout(() => (btn.textContent = 'Copy'), 1200);
    playClick();
  });
});

// Show per-question countdown and then reveal question content
function startQuestionCountdown() {
  if (!state.play.hasStarted) return;
  countdownOverlay.classList.remove('hidden');
  countdownOverlay.setAttribute('aria-hidden', 'false');
  let count = 3;
  countNum.textContent = count;
  playClick();
  const tick = () => {
    count -= 1;
    if (count === 0) {
      countNum.textContent = 'Go!';
      playChime();
      setTimeout(() => {
        countdownOverlay.classList.add('hidden');
        countdownOverlay.setAttribute('aria-hidden', 'true');
        state.play.questionVisible = true;
        state.play.currentAnswererId = null;
        renderPlay();
      }, 350);
      return;
    }
    countNum.textContent = String(count);
    countNum.style.animation = 'none';
    void countNum.offsetWidth;
    countNum.style.animation = '';
    playClick();
    setTimeout(tick, 900);
  };
  setTimeout(tick, 900);
}

function renderAnswerer(kidId) {
  const bar = document.querySelector('#answererBar');
  if (!bar) return;
  if (!kidId) {
    bar.innerHTML = `<span class="label">Answerer:</span> <span class="answerer-badge">TBD</span>`;
    return;
  }
  const kid = state.participants.find((k) => k.id === kidId);
  const stats = state.play.attempts[kidId] || { asked: 0, wrong: 0 };
  bar.innerHTML = `
    <span class="label">Answerer:</span>
    <span class="answerer-badge">${escapeHTML(kid?.name || 'Unknown')} · asked ${stats.asked} · wrong ${stats.wrong}</span>
    <button class="btn ghost reroll" id="rerollAnswerer">Reroll</button>
  `;
  const reroll = document.querySelector('#rerollAnswerer');
  if (reroll) reroll.addEventListener('click', () => {
    state.play.currentAnswererId = pickFairAnswerer();
    incrementAsked(state.play.currentAnswererId);
    renderAnswerer(state.play.currentAnswererId);
  });
}

function incrementAsked(kidId) {
  if (!kidId) return;
  if (!state.play.attempts[kidId]) state.play.attempts[kidId] = { asked: 0, wrong: 0 };
  state.play.attempts[kidId].asked += 1;
}
function incrementWrong(kidId) {
  if (!kidId) return;
  if (!state.play.attempts[kidId]) state.play.attempts[kidId] = { asked: 0, wrong: 0 };
  state.play.attempts[kidId].wrong += 1;
}
function pickFairAnswerer() {
  const kids = state.participants;
  if (kids.length === 0) return null;
  const stats = kids.map((k) => ({
    id: k.id,
    asked: state.play.attempts[k.id]?.asked || 0,
    wrong: state.play.attempts[k.id]?.wrong || 0,
  }));
  const minAsked = Math.min(...stats.map((s) => s.asked));
  const candidates = stats.filter((s) => s.asked === minAsked);
  const weights = candidates.map((c) => ({ id: c.id, w: (c.wrong + 1) }));
  const total = weights.reduce((a, b) => a + b.w, 0);
  let r = Math.random() * total;
  for (const w of weights) {
    if ((r -= w.w) <= 0) return w.id;
  }
  return candidates[0].id;
}

