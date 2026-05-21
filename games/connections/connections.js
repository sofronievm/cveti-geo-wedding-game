// ==========================================
// connections.js — full game logic
// ==========================================

const COLOR_CLASSES = {
  yellow: 'correct-yellow',
  green:  'correct-green',
  blue:   'correct-blue',
  purple: 'correct-purple'
};

const COLOR_ORDER  = ['yellow', 'green', 'blue', 'purple'];
const MAX_MISTAKES = 4;

let allPuzzles    = [];
let puzzle        = null;
let tiles         = [];       // { word, color, solved }
let selected      = new Set();
let mistakes      = 0;
let solvedGroups  = 0;
let gameOver      = false;

const PLAYED_KEY = 'cag_conn_played'; // Set of played puzzle IDs

// ---- Load puzzles ----
async function init() {
  // Load local puzzles
  try {
    const res  = await fetch('puzzles.json');
    const data = await res.json();
    allPuzzles = data.puzzles || [];
  } catch (e) {
    console.warn('Could not load local puzzles.json');
  }

  // Load approved community puzzles from Firebase
  try {
    const snap = await db.collection('connections_puzzles')
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get();
    snap.forEach(doc => {
      allPuzzles.push({ id: doc.id, ...doc.data(), source: 'community' });
    });
  } catch (e) {
    console.warn('Could not load community puzzles from Firebase (config missing?):', e.message);
  }

  renderSelector();
}

// ---- Puzzle selector ----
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

  if (allPuzzles.length === 0) {
    section.innerHTML = `<p class="loading">No puzzles found. Edit <code>puzzles.json</code> or wait for approved community submissions.</p>`;
    document.getElementById('gameArea').style.display = 'none';
    section.style.display = 'block';
    return;
  }

  section.innerHTML = `
    <div class="puzzle-selector">
      <h3>Choose a puzzle</h3>
      <ul class="puzzle-list">
        ${allPuzzles.map(p => {
          const done = played.has(p.id);
          const src  = p.source === 'community' ? ' 🌍' : '';
          return `<li class="puzzle-list-item${done ? ' played' : ''}" data-id="${escapeHtml(p.id)}">
                    <span>${escapeHtml(p.title)}${src}</span>
                    ${done ? '<span class="puzzle-played-badge">✅ played</span>' : ''}
                  </li>`;
        }).join('')}
      </ul>
    </div>`;

  section.querySelectorAll('.puzzle-list-item').forEach(li => {
    li.addEventListener('click', () => {
      const p = allPuzzles.find(x => x.id === li.dataset.id);
      if (p) startGame(p);
    });
  });

  document.getElementById('gameArea').style.display = 'none';
  section.style.display = 'block';
}

// ---- Start game ----
function startGame(p) {
  puzzle      = p;
  selected    = new Set();
  mistakes    = 0;
  solvedGroups = 0;
  gameOver    = false;

  // Flatten and shuffle tiles
  tiles = [];
  p.categories.forEach(cat => {
    cat.words.forEach(word => {
      tiles.push({ word: word.toUpperCase(), color: cat.color, solved: false });
    });
  });
  shuffle(tiles);

  document.getElementById('selectorSection').style.display = 'none';
  const area = document.getElementById('gameArea');
  area.style.display = 'flex';
  renderGame();
}

function renderGame() {
  const area = document.getElementById('gameArea');
  area.innerHTML = `
    <p style="font-size:0.8rem;color:var(--text-muted)">${escapeHtml(puzzle.title)}</p>

    <div class="conn-solved-groups" id="solvedGroups"></div>

    <div class="connections-grid" id="connGrid"></div>

    <div class="mistakes-tracker" id="mistakeTracker">
      Mistakes remaining:
      ${Array.from({ length: MAX_MISTAKES }, (_, i) =>
        `<span class="mistake-dot" id="dot-${i}"></span>`
      ).join('')}
    </div>

    <div class="connections-actions">
      <button class="btn-secondary btn-sm" id="shuffleBtn">Shuffle</button>
      <button class="btn-secondary btn-sm" id="deselectBtn">Deselect all</button>
      <button class="btn-primary btn-sm" id="submitBtn" style="width:auto" disabled>Submit</button>
    </div>

    <div class="result-banner" id="resultBanner"></div>

    <button class="btn-secondary btn-sm" id="backToList" style="margin-top:0.5rem">← All puzzles</button>`;

  document.getElementById('backToList').addEventListener('click', renderSelector);
  document.getElementById('shuffleBtn').addEventListener('click', () => {
    shuffle(tiles.filter(t => !t.solved));
    renderGrid();
  });
  document.getElementById('deselectBtn').addEventListener('click', () => {
    selected.clear();
    renderGrid();
    updateSubmitBtn();
  });
  document.getElementById('submitBtn').addEventListener('click', submitSelection);

  renderGrid();
}

function renderGrid() {
  const grid = document.getElementById('connGrid');
  if (!grid) return;
  grid.innerHTML = '';
  tiles.filter(t => !t.solved).forEach(t => {
    const tile = document.createElement('div');
    tile.className = 'conn-tile' + (selected.has(t.word) ? ' selected' : '');
    tile.textContent = t.word;
    tile.addEventListener('click', () => toggleTile(t.word));
    grid.appendChild(tile);
  });
}

function toggleTile(word) {
  if (gameOver) return;
  if (selected.has(word)) {
    selected.delete(word);
  } else if (selected.size < 4) {
    selected.add(word);
  }
  renderGrid();
  updateSubmitBtn();
}

function updateSubmitBtn() {
  const btn = document.getElementById('submitBtn');
  if (btn) btn.disabled = selected.size !== 4;
}

function submitSelection() {
  if (selected.size !== 4 || gameOver) return;

  const selectedWords = [...selected];

  // Check against each unsolved category
  for (const cat of puzzle.categories) {
    const catWords = cat.words.map(w => w.toUpperCase());
    const matches  = selectedWords.filter(w => catWords.includes(w)).length;

    if (matches === 4) {
      // Light up the 4 tiles in their group color before collapsing
      const grid = document.getElementById('connGrid');
      selected.forEach(word => {
        const tileEl = [...grid.querySelectorAll('.conn-tile')].find(el => el.textContent.trim() === word);
        if (tileEl) {
          tileEl.classList.remove('selected');
          tileEl.classList.add(`correct-${cat.color}`, 'conn-tile-pop');
        }
      });

      setTimeout(() => {
        cat.words.forEach(w => {
          const t = tiles.find(x => x.word === w.toUpperCase());
          if (t) t.solved = true;
        });
        solvedGroups++;
        selected.clear();
        renderSolvedGroup(cat);
        renderGrid();
        updateSubmitBtn();

        if (solvedGroups === puzzle.categories.length) {
          gameOver = true;
          markPlayed(puzzle.id);
          const scoreVal = Math.max(1, MAX_MISTAKES - mistakes + 1) * 10;
          submitScore('connections', scoreVal, `Solved with ${mistakes} mistake(s)`);
          setTimeout(() => showResult(true, `Solved! ${mistakes} mistake${mistakes !== 1 ? 's' : ''}.`), 300);
        }
      }, 700);

      return;
    }

    if (matches === 3) {
      showToast('One away…');
    }
  }

  // Wrong guess
  mistakes++;
  updateMistakeDots();
  selected.clear();
  renderGrid();
  updateSubmitBtn();
  shakeGrid();

  if (mistakes >= MAX_MISTAKES) {
    gameOver = true;
    markPlayed(puzzle.id);
    submitScore('connections', 0, 'Did not solve');
    // Reveal all
    puzzle.categories.forEach(cat => {
      const t = tiles.find(x => x.word === cat.words[0].toUpperCase());
      if (!t?.solved) renderSolvedGroup(cat, true);
    });
    document.getElementById('connGrid').innerHTML = '';
    setTimeout(() => showResult(false, 'Better luck next time!'), 300);
  }
}

function renderSolvedGroup(cat, reveal = false) {
  const container = document.getElementById('solvedGroups');
  if (!container) return;
  const div = document.createElement('div');
  div.className = `conn-solved-group correct-${cat.color}`;
  div.innerHTML = `
    <h3>${escapeHtml(cat.name)}</h3>
    <p>${cat.words.map(escapeHtml).join(' · ')}</p>`;
  container.appendChild(div);
}

function updateMistakeDots() {
  for (let i = 0; i < MAX_MISTAKES; i++) {
    const dot = document.getElementById(`dot-${i}`);
    if (dot) dot.classList.toggle('used', i >= MAX_MISTAKES - mistakes);
  }
}

function shakeGrid() {
  const grid = document.getElementById('connGrid');
  if (!grid) return;
  grid.style.animation = 'shake 0.4s ease';
  grid.addEventListener('animationend', () => { grid.style.animation = ''; }, { once: true });
}

function showResult(won, msg) {
  const banner = document.getElementById('resultBanner');
  if (!banner) return;
  banner.textContent = msg;
  banner.className = `result-banner show ${won ? 'win' : 'lose'}`;
}

// ---- Utilities ----
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

// ---- Boot ----
init();
