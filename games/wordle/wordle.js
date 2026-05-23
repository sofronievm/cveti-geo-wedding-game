// ==========================================
// wordle.js — full game logic
// ==========================================

const ROWS = 6;
const COLS = 5;

let words        = [];
let validWords   = new Set();
let currentWord  = '';
let currentRow   = 0;
let currentCol   = 0;
let board        = [];
let gameOver     = false;
let puzzleIndex  = -1;

const PLAYED_KEY = 'cag_wordle_played'; // { index: { solved, attempts } }

// ---- Load words ----
async function init() {
  try {
    const res  = await fetch('words.json');
    const data = await res.json();
    words = data.words.map(w => w.toUpperCase().trim()).filter(w => w.length === COLS);
  } catch (e) {
    console.error('Could not load words.json', e);
    words = ['ЦВЕТИ'];
  }

  // Load valid words dictionary (answer words are always valid)
  try {
    const res  = await fetch('valid-words.json');
    const data = await res.json();
    data.words.forEach(w => validWords.add(w.toUpperCase().trim()));
  } catch (e) {
    console.warn('Could not load valid-words.json — word validation disabled');
  }
  // Always allow all answer words
  words.forEach(w => validWords.add(w));

  renderSelector();
}

// ---- Puzzle selector ----
function getPlayedMap() {
  try { return JSON.parse(localStorage.getItem(PLAYED_KEY)) || {}; } catch { return {}; }
}
function markPlayed(idx, data) {
  const map = getPlayedMap();
  map[idx] = data;
  localStorage.setItem(PLAYED_KEY, JSON.stringify(map));
}

function renderSelector() {
  const section = document.getElementById('selectorSection');
  const played  = getPlayedMap();

  section.innerHTML = `
    <div class="puzzle-selector">
      <h3>Choose a puzzle</h3>
      <ul class="puzzle-list">
        ${words.map((w, i) => {
          const p = played[i];
          const badge = p
            ? `<span class="puzzle-played-badge">${p.solved ? `✅ ${p.attempts}/6` : '❌'}</span>`
            : '';
          return `<li class="puzzle-list-item${p ? ' played' : ''}" data-index="${i}">
                    <span class="puzzle-num">#${i + 1}</span>${badge}
                  </li>`;
        }).join('')}
      </ul>
    </div>`;

  section.querySelectorAll('.puzzle-list-item').forEach(li => {
    li.addEventListener('click', () => startGame(parseInt(li.dataset.index)));
  });

  document.getElementById('gameArea').style.display = 'none';
  section.style.width = '100%';
  section.style.display = 'block';
}

// ---- Start game ----
function startGame(index) {
  puzzleIndex = index;
  currentWord = words[index];
  currentRow  = 0;
  currentCol  = 0;
  gameOver    = false;
  board       = Array.from({ length: ROWS }, () => Array(COLS).fill(''));

  document.getElementById('selectorSection').style.display = 'none';

  const area = document.getElementById('gameArea');
  area.style.display = 'flex';
  area.innerHTML = `
    <p style="font-size:0.8rem;color:var(--text-muted)">Puzzle #${index + 1}</p>
    <div class="wordle-board" id="wordleBoard"></div>
    <div class="result-banner" id="resultBanner"></div>
    <div class="wordle-keyboard" id="wordleKeyboard"></div>
    <button class="btn-secondary btn-sm" id="backToList" style="margin-top:0.5rem">← All puzzles</button>`;

  document.getElementById('backToList').addEventListener('click', renderSelector);

  renderBoard();
  renderKeyboard();

  document.addEventListener('keydown', handleKeyDown);
}

// ---- Board ----
function renderBoard() {
  const board_el = document.getElementById('wordleBoard');
  board_el.innerHTML = '';
  for (let r = 0; r < ROWS; r++) {
    const row = document.createElement('div');
    row.className = 'wordle-row';
    row.id = `row-${r}`;
    for (let c = 0; c < COLS; c++) {
      const tile = document.createElement('div');
      tile.className = 'wordle-tile';
      tile.id = `tile-${r}-${c}`;
      row.appendChild(tile);
    }
    board_el.appendChild(row);
  }
}

function setTile(r, c, letter, state) {
  const tile = document.getElementById(`tile-${r}-${c}`);
  if (!tile) return;
  tile.textContent = letter;
  tile.className = 'wordle-tile' + (state ? ` ${state}` : '');
}

// ---- Keyboard ----
const KEY_ROWS = [
['Я','В','Е','Р','Т','Й','У','И','О','П','Ш','Щ'],
['А','С','Д','Ф','Г','Х','Ж','К','Л','Ю','Ъ'],
['ENTER','З','Ь','Ц','Ч','Б','Н','М','⌫']
];

function renderKeyboard() {
  const kb = document.getElementById('wordleKeyboard');
  kb.innerHTML = '';
  KEY_ROWS.forEach(keys => {
    const row = document.createElement('div');
    row.className = 'keyboard-row';
    keys.forEach(k => {
      const btn = document.createElement('button');
      btn.className = 'key' + (k === 'ENTER' || k === '⌫' ? ' wide' : '');
      btn.textContent = k;
      btn.dataset.key = k;
      btn.addEventListener('click', () => handleKey(k === '⌫' ? 'BACKSPACE' : k));
      row.appendChild(btn);
    });
    kb.appendChild(row);
  });
}

function updateKeyColors(guess, result) {
  const priority = { correct: 3, present: 2, absent: 1 };
  guess.split('').forEach((letter, i) => {
    const btn = document.querySelector(`.key[data-key="${letter}"]`);
    if (!btn) return;
    const newState   = result[i];
    const currState  = btn.dataset.state || '';
    if ((priority[newState] || 0) > (priority[currState] || 0)) {
      btn.className    = `key ${newState}`;
      btn.dataset.state = newState;
    }
  });
}

// ---- Input ----
function handleKeyDown(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Enter')     handleKey('ENTER');
  else if (e.key === 'Backspace') handleKey('BACKSPACE');
  else if (/^[\u0400-\u04FF]$/.test(e.key)) handleKey(e.key.toUpperCase());
}

function handleKey(key) {
  if (gameOver) return;

  if (key === 'BACKSPACE') {
    if (currentCol > 0) {
      currentCol--;
      board[currentRow][currentCol] = '';
      setTile(currentRow, currentCol, '', '');
    }
  } else if (key === 'ENTER') {
    submitGuess();
  } else if (/^[\u0410-\u044F\u0400-\u04FF]$/.test(key)) {
    if (currentCol < COLS) {
      board[currentRow][currentCol] = key;
      setTile(currentRow, currentCol, key, 'filled');
      currentCol++;
    }
  }
}

// ---- Guess evaluation ----
function evaluateGuess(guess) {
  const result   = Array(COLS).fill('absent');
  const counts   = {};
  for (const ch of currentWord) counts[ch] = (counts[ch] || 0) + 1;

  // First pass: correct positions
  for (let i = 0; i < COLS; i++) {
    if (guess[i] === currentWord[i]) {
      result[i] = 'correct';
      counts[guess[i]]--;
    }
  }
  // Second pass: present
  for (let i = 0; i < COLS; i++) {
    if (result[i] !== 'correct' && counts[guess[i]] > 0) {
      result[i] = 'present';
      counts[guess[i]]--;
    }
  }
  return result;
}

function submitGuess() {
  if (currentCol < COLS) {
    showToast('Нямате 5 букви');
    shakeRow(currentRow);
    return;
  }

  const guess = board[currentRow].join('');

  if (validWords.size > 0 && !validWords.has(guess)) {
    showToast('Непозната дума!');
    shakeRow(currentRow);
    return;
  }

  const result = evaluateGuess(guess);

  // Reveal tiles with staggered flip animation
  result.forEach((state, c) => {
    setTimeout(() => {
      setTile(currentRow, c, board[currentRow][c], state);
    }, c * 100);
  });

  setTimeout(() => {
    updateKeyColors(guess, result);
    const won  = result.every(r => r === 'correct');
    const lost = !won && currentRow === ROWS - 1;

    if (won) {
      gameOver = true;
      const attempts = currentRow + 1;
      markPlayed(puzzleIndex, { solved: true, attempts });
      submitScore('wordle', (ROWS - attempts + 1) * 10, `Solved in ${attempts}/${ROWS}`);
      setTimeout(() => showResult(true, `You got it in ${attempts}!`), 300);
      document.removeEventListener('keydown', handleKeyDown);
    } else if (lost) {
      gameOver = true;
      markPlayed(puzzleIndex, { solved: false, attempts: ROWS });
      submitScore('wordle', 0, 'Did not solve');
      setTimeout(() => showResult(false, `The word was ${currentWord}`), 300);
      document.removeEventListener('keydown', handleKeyDown);
    } else {
      currentRow++;
      currentCol = 0;
    }
  }, COLS * 100 + 200);
}

function shakeRow(row) {
  const rowEl = document.getElementById(`row-${row}`);
  if (!rowEl) return;
  rowEl.querySelectorAll('.wordle-tile').forEach(t => {
    t.classList.add('shake');
    t.addEventListener('animationend', () => t.classList.remove('shake'), { once: true });
  });
}

function showResult(won, msg) {
  const banner = document.getElementById('resultBanner');
  if (!banner) return;
  banner.textContent = msg;
  banner.className = `result-banner show ${won ? 'win' : 'lose'}`;
}

// ---- Boot ----
init();
