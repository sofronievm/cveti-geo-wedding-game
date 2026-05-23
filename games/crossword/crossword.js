// ==========================================
// crossword.js — full game logic
// ==========================================

let puzzles      = [];
let puzzle       = null;
let userGrid     = [];       // 2D array of user-typed letters
let activeRow    = -1;
let activeCol    = -1;
let direction    = 'across'; // 'across' | 'down'
let numberedCells = {};      // "r,c" → number
let clueMap       = {};      // number+dir → { row, col, cells: [[r,c]...] }

const PLAYED_KEY = 'cag_xw_played';

// ---- Responsive cell sizing ----
function getCellSize(gridSize) {
  const padding = window.innerWidth <= 380 ? 24 : 32;
  const available = Math.min(window.innerWidth - padding, 568);
  const cellPx = Math.floor((available - (gridSize - 1) * 2) / gridSize);
  return Math.max(Math.min(cellPx, 60), 28);
}

// ---- Load puzzles ----
async function init() {
  try {
    const res  = await fetch('puzzles.json');
    const data = await res.json();
    puzzles = data.puzzles || [];
  } catch (e) {
    console.error('Could not load crossword puzzles.json', e);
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

  if (puzzles.length === 0) {
    section.innerHTML = '<p class="loading">No crossword puzzles found. Edit <code>puzzles.json</code>.</p>';
    document.getElementById('gameArea').style.display = 'none';
    section.style.display = 'block';
    return;
  }

  section.innerHTML = `
    <div class="puzzle-selector">
      <h3>Choose a puzzle</h3>
      <ul class="puzzle-list">
        ${puzzles.map(p => {
          const done = played.has(p.id);
          return `<li class="puzzle-list-item${done ? ' played' : ''}" data-id="${escapeHtml(p.id)}">
                    <span>${escapeHtml(p.title)}</span>
                    ${done ? '<span class="puzzle-played-badge">✅ solved</span>' : ''}
                  </li>`;
        }).join('')}
      </ul>
    </div>`;

  section.querySelectorAll('.puzzle-list-item').forEach(li => {
    li.addEventListener('click', () => {
      const p = puzzles.find(x => x.id === li.dataset.id);
      if (p) startGame(p);
    });
  });

  document.getElementById('gameArea').style.display = 'none';
  section.style.display = 'block';
}

// ---- Start game ----
function startGame(p) {
  puzzle    = p;
  const n   = p.size;
  userGrid  = Array.from({ length: n }, () => Array(n).fill(''));
  activeRow = -1;
  activeCol = -1;
  direction = 'across';

  computeNumbers();

  document.getElementById('selectorSection').style.display = 'none';
  const area = document.getElementById('gameArea');
  area.style.display = 'flex';
  renderGame();
}

// ---- Auto-number cells ----
function computeNumbers() {
  const sol  = puzzle.solution;
  const n    = puzzle.size;
  numberedCells = {};
  clueMap       = {};
  let counter   = 1;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (sol[r][c] === '#') continue;

      const startsAcross = (c === 0 || sol[r][c-1] === '#') && c + 1 < n && sol[r][c+1] !== '#';
      const startsDown   = (r === 0 || sol[r-1][c] === '#') && r + 1 < n && sol[r+1][c] !== '#';

      if (startsAcross || startsDown) {
        numberedCells[`${r},${c}`] = counter;

        if (startsAcross) {
          const cells = [];
          for (let cc = c; cc < n && sol[r][cc] !== '#'; cc++) cells.push([r, cc]);
          clueMap[`${counter}-across`] = { row: r, col: c, cells };
        }
        if (startsDown) {
          const cells = [];
          for (let rr = r; rr < n && sol[rr][c] !== '#'; rr++) cells.push([rr, c]);
          clueMap[`${counter}-down`] = { row: r, col: c, cells };
        }
        counter++;
      }
    }
  }
}

// ---- Render ----
function renderGame() {
  const cellPx = getCellSize(puzzle.size);
  const area = document.getElementById('gameArea');
  area.innerHTML = `
    <p style="font-size:0.8rem;color:var(--text-muted)">${escapeHtml(puzzle.title)}</p>

    <div class="crossword-wrapper">
      <div class="crossword-grid" id="xwGrid"
        style="--xw-cell-size:${cellPx}px; grid-template-columns: repeat(${puzzle.size}, ${cellPx}px); grid-template-rows: repeat(${puzzle.size}, ${cellPx}px);">
      </div>
    </div>

    <div class="crossword-actions">
      <button class="btn-secondary btn-sm" id="checkBtn">Check</button>
      <button class="btn-secondary btn-sm" id="revealBtn">Reveal word</button>
      <button class="btn-secondary btn-sm" id="clearBtn">Clear</button>
    </div>

    <div class="crossword-clues" id="xwClues"></div>

    <div class="result-banner" id="resultBanner"></div>

    <button class="btn-secondary btn-sm" id="backToList" style="margin-top:0.5rem">← All puzzles</button>`;

  document.getElementById('backToList').addEventListener('click', renderSelector);
  document.getElementById('checkBtn').addEventListener('click', checkAll);
  document.getElementById('revealBtn').addEventListener('click', revealActiveWord);
  document.getElementById('clearBtn').addEventListener('click', clearAll);

  renderGrid();
  renderClues();
}

function renderGrid() {
  const grid = document.getElementById('xwGrid');
  if (!grid) return;
  grid.innerHTML = '';

  for (let r = 0; r < puzzle.size; r++) {
    for (let c = 0; c < puzzle.size; c++) {
      const cell = document.createElement('div');
      const isBlack = puzzle.solution[r][c] === '#';
      cell.className = 'xw-cell' + (isBlack ? ' black' : '');
      cell.dataset.r = r;
      cell.dataset.c = c;

      if (!isBlack) {
        const num = numberedCells[`${r},${c}`];
        if (num) {
          const numEl = document.createElement('span');
          numEl.className = 'xw-cell-number';
          numEl.textContent = num;
          cell.appendChild(numEl);
        }

        const input = document.createElement('input');
        input.type      = 'text';
        input.maxLength = 1;
        input.className = 'xw-cell-input';
        input.value     = userGrid[r][c];
        input.setAttribute('autocomplete', 'off');
        input.setAttribute('autocorrect', 'off');
        input.setAttribute('spellcheck', 'false');

        input.addEventListener('focus',   () => activateCell(r, c));
        input.addEventListener('keydown', e  => handleCellKey(e, r, c));
        input.addEventListener('input',   e  => handleCellInput(e, r, c));

        cell.appendChild(input);
        cell.addEventListener('click', () => {
          if (activeRow === r && activeCol === c) toggleDirection();
          activateCell(r, c);
        });
      }
      grid.appendChild(cell);
    }
  }
  highlightWord();
}

// ---- Cell activation ----
function activateCell(r, c) {
  activeRow = r;
  activeCol = c;
  highlightWord();
  updateActiveClue();
}

function toggleDirection() {
  direction = direction === 'across' ? 'down' : 'across';
  highlightWord();
  updateActiveClue();
}

function highlightWord() {
  document.querySelectorAll('.xw-cell').forEach(el => {
    el.classList.remove('highlighted', 'active');
  });
  if (activeRow < 0) return;

  // Find the word containing active cell in current direction
  const wordCells = getActiveWordCells();
  wordCells.forEach(([r, c]) => {
    const el = getCellEl(r, c);
    el?.classList.add('highlighted');
  });

  const activeEl = getCellEl(activeRow, activeCol);
  if (activeEl) {
    activeEl.classList.remove('highlighted');
    activeEl.classList.add('active');
    activeEl.querySelector('input')?.focus();
  }
}

function getActiveWordCells() {
  const wordEntries = Object.entries(clueMap).filter(([key]) => key.endsWith(`-${direction}`));
  for (const [, entry] of wordEntries) {
    if (entry.cells.some(([r, c]) => r === activeRow && c === activeCol)) {
      return entry.cells;
    }
  }
  // Try other direction if no word found
  const other = direction === 'across' ? 'down' : 'across';
  const otherEntries = Object.entries(clueMap).filter(([key]) => key.endsWith(`-${other}`));
  for (const [, entry] of otherEntries) {
    if (entry.cells.some(([r, c]) => r === activeRow && c === activeCol)) {
      direction = other;
      return entry.cells;
    }
  }
  return [];
}

function getCellEl(r, c) {
  return document.querySelector(`.xw-cell[data-r="${r}"][data-c="${c}"]`);
}

// ---- Keyboard handling ----
function handleCellKey(e, r, c) {
  if (e.key === 'ArrowRight') { e.preventDefault(); moveActive(0, 1); }
  else if (e.key === 'ArrowLeft')  { e.preventDefault(); moveActive(0, -1); }
  else if (e.key === 'ArrowDown')  { e.preventDefault(); moveActive(1, 0); }
  else if (e.key === 'ArrowUp')    { e.preventDefault(); moveActive(-1, 0); }
  else if (e.key === 'Tab') {
    e.preventDefault();
    advanceToNextWord(e.shiftKey);
  } else if (e.key === 'Backspace') {
    if (userGrid[r][c] === '') moveActive(direction === 'across' ? 0 : -1, direction === 'across' ? -1 : 0);
    else {
      userGrid[r][c] = '';
      const input = getCellEl(r, c)?.querySelector('input');
      if (input) input.value = '';
    }
    e.preventDefault();
  }
}

function handleCellInput(e, r, c) {
  const val = e.target.value.replace(/[^\u0400-\u04FF]/g, '').slice(-1).toUpperCase();
  e.target.value = val;
  userGrid[r][c] = val;
  // Remove check classes
  getCellEl(r, c)?.classList.remove('revealed', 'wrong-cell');

  if (val) {
    // Advance in current direction
    if (direction === 'across') advanceInWord(r, c, 0, 1);
    else advanceInWord(r, c, 1, 0);
  }
  checkComplete();
}

function advanceInWord(r, c, dr, dc) {
  const nr = r + dr, nc = c + dc;
  if (nr >= 0 && nr < puzzle.size && nc >= 0 && nc < puzzle.size && puzzle.solution[nr][nc] !== '#') {
    activeRow = nr;
    activeCol = nc;
    highlightWord();
  }
}

function moveActive(dr, dc) {
  let nr = activeRow + dr, nc = activeCol + dc;
  while (nr >= 0 && nr < puzzle.size && nc >= 0 && nc < puzzle.size) {
    if (puzzle.solution[nr][nc] !== '#') {
      activeRow = nr;
      activeCol = nc;
      if (dr === 0) direction = 'across';
      else          direction = 'down';
      highlightWord();
      return;
    }
    nr += dr; nc += dc;
  }
}

function advanceToNextWord(reverse) {
  const keys   = Object.keys(clueMap).sort();
  const curKey = findCurrentClueKey();
  const idx    = curKey ? keys.indexOf(curKey) : -1;
  const next   = reverse
    ? keys[(idx - 1 + keys.length) % keys.length]
    : keys[(idx + 1) % keys.length];
  if (next) {
    const [num, dir] = next.split('-');
    direction = dir;
    const entry = clueMap[next];
    activeRow = entry.cells[0][0];
    activeCol = entry.cells[0][1];
    highlightWord();
    updateActiveClue();
  }
}

function findCurrentClueKey() {
  const wordCells = getActiveWordCells();
  for (const [key, entry] of Object.entries(clueMap)) {
    if (entry.cells.length === wordCells.length &&
        entry.cells.every(([r, c], i) => wordCells[i]?.[0] === r && wordCells[i]?.[1] === c)) {
      return key;
    }
  }
  return null;
}

// ---- Clues panel ----
function renderClues() {
  const panel = document.getElementById('xwClues');
  if (!panel) return;

  const makeList = dir => {
    const clues = puzzle.clues[dir] || [];
    return clues.map(cl => {
      const key    = `${cl.number}-${dir}`;
      const active = findCurrentClueKey() === key;
      return `<li class="clue-item${active ? ' active' : ''}" data-key="${key}">
                <span class="clue-num">${cl.number}</span>
                <span>${escapeHtml(cl.clue)}</span>
              </li>`;
    }).join('');
  };

  panel.innerHTML = `
    <div class="clue-section">
      <h3>Across</h3>
      <ul class="clue-list" id="acrossClues">${makeList('across')}</ul>
    </div>
    <div class="clue-section">
      <h3>Down</h3>
      <ul class="clue-list" id="downClues">${makeList('down')}</ul>
    </div>`;

  panel.querySelectorAll('.clue-item').forEach(li => {
    li.addEventListener('click', () => {
      const [num, dir] = li.dataset.key.split('-');
      const entry = clueMap[li.dataset.key];
      if (!entry) return;
      direction = dir;
      activeRow = entry.cells[0][0];
      activeCol = entry.cells[0][1];
      highlightWord();
      updateActiveClue();
      getCellEl(activeRow, activeCol)?.querySelector('input')?.focus();
    });
  });
}

function updateActiveClue() {
  document.querySelectorAll('.clue-item').forEach(li => {
    li.classList.toggle('active', li.dataset.key === findCurrentClueKey());
  });
}

// ---- Check / Reveal / Clear ----
function checkAll() {
  let correct = 0, total = 0;
  for (let r = 0; r < puzzle.size; r++) {
    for (let c = 0; c < puzzle.size; c++) {
      if (puzzle.solution[r][c] === '#') continue;
      total++;
      const el = getCellEl(r, c);
      el?.classList.remove('revealed', 'wrong-cell');
      if (userGrid[r][c]) {
        if (userGrid[r][c] === puzzle.solution[r][c]) correct++;
        else el?.classList.add('wrong-cell');
      }
    }
  }
  showToast(`${correct}/${total} correct`);
}

function revealActiveWord() {
  const cells = getActiveWordCells();
  cells.forEach(([r, c]) => {
    userGrid[r][c] = puzzle.solution[r][c];
    const cellEl = getCellEl(r, c);
    const input  = cellEl?.querySelector('input');
    if (input) input.value = puzzle.solution[r][c];
    cellEl?.classList.add('revealed');
    cellEl?.classList.remove('wrong-cell');
  });
  checkComplete();
}

function clearAll() {
  for (let r = 0; r < puzzle.size; r++) {
    for (let c = 0; c < puzzle.size; c++) {
      userGrid[r][c] = '';
      const el = getCellEl(r, c);
      const input = el?.querySelector('input');
      if (input) input.value = '';
      el?.classList.remove('revealed', 'wrong-cell');
    }
  }
}

function checkComplete() {
  for (let r = 0; r < puzzle.size; r++) {
    for (let c = 0; c < puzzle.size; c++) {
      if (puzzle.solution[r][c] === '#') continue;
      if (userGrid[r][c] !== puzzle.solution[r][c]) return;
    }
  }
  // All correct!
  markPlayed(puzzle.id);
  submitScore('crossword', 100, 'Completed the crossword');
  const banner = document.getElementById('resultBanner');
  if (banner) {
    banner.textContent = '🎉 Solved! Perfect crossword!';
    banner.className = 'result-banner show win';
  }
}

// ---- Resize: update grid cell size on orientation change ----
window.addEventListener('resize', () => {
  if (!puzzle) return;
  const grid = document.getElementById('xwGrid');
  if (!grid) return;
  const cellPx = getCellSize(puzzle.size);
  grid.style.setProperty('--xw-cell-size', `${cellPx}px`);
  grid.style.gridTemplateColumns = `repeat(${puzzle.size}, ${cellPx}px)`;
  grid.style.gridTemplateRows = `repeat(${puzzle.size}, ${cellPx}px)`;
});

// ---- Boot ----
init();
