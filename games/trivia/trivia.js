// ==========================================
// trivia.js — full game logic
// ==========================================

let quizzes       = [];
let quiz          = null;
let questions     = [];
let currentQ      = 0;
let score         = 0;
let answered      = false;
let gameOver      = false;

const PLAYED_KEY = 'cag_trivia_played';

// ---- Load ----
async function init() {
  try {
    const res  = await fetch('questions.json');
    const data = await res.json();
    quizzes = data.quizzes || [];
  } catch (e) {
    console.error('Could not load questions.json', e);
  }
  renderSelector();
}

// ---- Selector ----
function getPlayedSet() {
  try { return new Set(JSON.parse(localStorage.getItem(PLAYED_KEY)) || []); } catch { return new Set(); }
}
function markPlayed(id) {
  const s = getPlayedSet();
  s.add(id);
  localStorage.setItem(PLAYED_KEY, JSON.stringify([...s]));
}

function renderSelector() {
  const section = document.getElementById('selectorSection');
  const played  = getPlayedSet();

  if (quizzes.length === 0) {
    section.innerHTML = '<p class="loading">No quizzes found. Edit <code>questions.json</code>.</p>';
    document.getElementById('gameArea').style.display = 'none';
    section.style.display = 'block';
    return;
  }

  section.innerHTML = `
    <div class="puzzle-selector">
      <h3>Choose a quiz</h3>
      <ul class="puzzle-list">
        ${quizzes.map(q => {
          const done = played.has(q.id);
          return `<li class="puzzle-list-item${done ? ' played' : ''}" data-id="${escapeHtml(q.id)}">
                    <span>${escapeHtml(q.title)} <span style="color:var(--text-muted);font-size:0.8rem">(${q.questions.length} questions)</span></span>
                    ${done ? '<span class="puzzle-played-badge">✅ played</span>' : ''}
                  </li>`;
        }).join('')}
      </ul>
    </div>`;

  section.querySelectorAll('.puzzle-list-item').forEach(li => {
    li.addEventListener('click', () => {
      const q = quizzes.find(x => x.id === li.dataset.id);
      if (q) startQuiz(q);
    });
  });

  document.getElementById('gameArea').style.display = 'none';
  section.style.display = 'block';
}

// ---- Start quiz ----
function startQuiz(q) {
  quiz      = q;
  questions = [...q.questions];
  currentQ  = 0;
  score     = 0;
  answered  = false;
  gameOver  = false;

  document.getElementById('selectorSection').style.display = 'none';
  const area = document.getElementById('gameArea');
  area.style.display = 'flex';

  area.innerHTML = `
    <div class="trivia-progress">
      <div class="trivia-progress-bar" id="progressBar" style="width:0%"></div>
    </div>
    <div id="questionArea" style="width:100%;display:flex;flex-direction:column;align-items:center;gap:1.25rem;"></div>
    <div class="result-banner" id="resultBanner"></div>
    <button class="btn-secondary btn-sm" id="backToList" style="margin-top:0.5rem">← All quizzes</button>`;

  document.getElementById('backToList').addEventListener('click', renderSelector);

  renderQuestion();
}

// ---- Render question ----
function renderQuestion() {
  if (currentQ >= questions.length) {
    finishQuiz();
    return;
  }

  answered = false;
  const q  = questions[currentQ];
  const pct = (currentQ / questions.length) * 100;
  const bar = document.getElementById('progressBar');
  if (bar) bar.style.width = `${pct}%`;

  const area = document.getElementById('questionArea');
  if (!area) return;

  area.innerHTML = `
    <div class="trivia-question">
      <p class="trivia-question-num">Question ${currentQ + 1} of ${questions.length}</p>
      <p class="trivia-question-text">${escapeHtml(q.question)}</p>
    </div>`;

  if (q.type === 'multiple_choice') {
    const optDiv = document.createElement('div');
    optDiv.className = 'trivia-options';
    q.options.forEach(opt => {
      const btn = document.createElement('button');
      btn.className  = 'trivia-option';
      btn.textContent = opt;
      btn.addEventListener('click', () => handleMCAnswer(opt, q.answer, optDiv));
      optDiv.appendChild(btn);
    });
    area.appendChild(optDiv);
  } else {
    // Typed answer
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="trivia-typed-answer">
        <input type="text" id="typedInput" placeholder="Type your answer…" autocomplete="off" />
        <button class="btn-primary btn-sm" id="submitTyped" style="width:auto">Submit</button>
      </div>
      ${q.hint ? `<p style="font-size:0.8rem;color:var(--text-muted);text-align:center">Hint: ${escapeHtml(q.hint)}</p>` : ''}
      <div id="typedFeedback"></div>`;
    area.appendChild(wrap);

    const input   = document.getElementById('typedInput');
    const submitBtn = document.getElementById('submitTyped');

    const doSubmit = () => handleTypedAnswer(input.value, q.answer);
    submitBtn?.addEventListener('click', doSubmit);
    input?.addEventListener('keydown', e => { if (e.key === 'Enter') doSubmit(); });
  }
}

function handleMCAnswer(chosen, correct, container) {
  if (answered) return;
  answered = true;

  container.querySelectorAll('.trivia-option').forEach(btn => {
    btn.disabled = true;
    if (btn.textContent === correct)  btn.classList.add('correct');
    if (btn.textContent === chosen && chosen !== correct) btn.classList.add('wrong');
  });

  const won = chosen === correct;
  if (won) score++;

  showToast(won ? '✅ Correct!' : `❌ ${correct}`);
  setTimeout(nextQuestion, 1500);
}

function handleTypedAnswer(input, correct) {
  if (answered) return;
  answered = true;

  const normalise = s => s.trim().toLowerCase();
  const won = normalise(input) === normalise(correct);
  if (won) score++;

  const feedback = document.getElementById('typedFeedback');
  if (feedback) {
    feedback.innerHTML = won
      ? `<p style="color:var(--correct);font-weight:700;text-align:center">✅ Correct!</p>`
      : `<p style="color:#dc3545;font-weight:700;text-align:center">❌ Answer: ${escapeHtml(correct)}</p>`;
  }

  const inputEl  = document.getElementById('typedInput');
  const submitEl = document.getElementById('submitTyped');
  if (inputEl)  inputEl.disabled  = true;
  if (submitEl) submitEl.disabled = true;

  setTimeout(nextQuestion, 1800);
}

function nextQuestion() {
  currentQ++;
  const bar = document.getElementById('progressBar');
  if (bar) bar.style.width = `${(currentQ / questions.length) * 100}%`;
  renderQuestion();
}

// ---- Finish ----
function finishQuiz() {
  gameOver = true;
  markPlayed(quiz.id);

  const pct = Math.round((score / questions.length) * 100);
  submitScore('trivia', pct, `${score}/${questions.length} correct`);

  const area = document.getElementById('questionArea');
  if (area) {
    area.innerHTML = `
      <div class="trivia-score-display">
        <p class="big-score">${score}/${questions.length}</p>
        <p class="score-label">${pct}% — ${getRating(pct)}</p>
      </div>`;
  }

  const bar = document.getElementById('progressBar');
  if (bar) bar.style.width = '100%';

  const banner = document.getElementById('resultBanner');
  if (banner) {
    const won = pct >= 60;
    banner.textContent = won ? `Nice! ${score} out of ${questions.length} 🎉` : `${score} out of ${questions.length} — try again!`;
    banner.className   = `result-banner show ${won ? 'win' : 'lose'}`;
  }
}

function getRating(pct) {
  if (pct === 100) return 'Perfect score!';
  if (pct >= 80)   return 'Great job!';
  if (pct >= 60)   return 'Not bad!';
  if (pct >= 40)   return 'Keep practicing…';
  return 'Better luck next time!';
}

// ---- Boot ----
init();
