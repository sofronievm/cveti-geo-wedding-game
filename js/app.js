// ==========================================
// app.js — shared logic for every page
// ==========================================

// ---- Theme ----
const htmlEl = document.documentElement;

function applyTheme(theme) {
  htmlEl.setAttribute('data-theme', theme);
  const icon = document.getElementById('themeIcon');
  if (icon) icon.textContent = theme === 'dark' ? '🌙' : '☀️';
  localStorage.setItem('cag_theme', theme);
}

(function initTheme() {
  applyTheme(localStorage.getItem('cag_theme') || 'light');
})();

document.getElementById('themeToggle')?.addEventListener('click', () => {
  applyTheme(htmlEl.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
});

// ---- Nickname ----
const NICKNAME_KEY = 'cag_nickname';
const getNickname = () => localStorage.getItem(NICKNAME_KEY) || '';
const saveNickname = nick => localStorage.setItem(NICKNAME_KEY, nick.trim());

function updateGreeting() {
  const el = document.getElementById('nicknameDisplay');
  if (el) el.textContent = getNickname() || 'stranger';
}

const nicknameModal  = document.getElementById('nicknameModal');
const nicknameInput  = document.getElementById('nicknameInput');
const saveNickBtn    = document.getElementById('saveNickname');
const changeNickBtn  = document.getElementById('changeNickBtn');

function showNicknameModal() {
  if (!nicknameModal) return;
  nicknameModal.classList.remove('hidden');
  if (nicknameInput) {
    nicknameInput.value = getNickname();
    setTimeout(() => nicknameInput.focus(), 100);
  }
}
function hideNicknameModal() {
  nicknameModal?.classList.add('hidden');
}

saveNickBtn?.addEventListener('click', () => {
  const val = nicknameInput?.value.trim();
  if (!val) return;
  saveNickname(val);
  updateGreeting();
  hideNicknameModal();
});

nicknameInput?.addEventListener('keydown', e => {
  if (e.key === 'Enter') saveNickBtn?.click();
});

changeNickBtn?.addEventListener('click', showNicknameModal);

(function checkNickname() {
  if (!getNickname()) showNicknameModal();
  else updateGreeting();
})();

// ---- Leaderboard ----
const leaderboardBtn     = document.getElementById('leaderboardBtn');
const leaderboardModal   = document.getElementById('leaderboardModal');
const closeLeaderboard   = document.getElementById('closeLeaderboard');
const leaderboardContent = document.getElementById('leaderboardContent');
const tabs               = document.querySelectorAll('.tab');
let currentLeaderboardGame = 'all';

async function loadLeaderboard(game) {
  if (!leaderboardContent) return;
  leaderboardContent.innerHTML = '<p class="loading">Loading…</p>';
  try {
    // Using orderBy + where on different fields requires a composite Firestore index.
    // Avoid that by only using orderBy for the "all" tab, and where-only for specific games.
    let query;
    if (game === 'all') {
      query = db.collection('scores').orderBy('timestamp', 'desc').limit(200);
    } else {
      query = db.collection('scores').where('game', '==', game).limit(200);
    }
    const snap = await query.get();

    if (snap.empty) {
      leaderboardContent.innerHTML = '<p class="loading">No scores yet — play some games!</p>';
      return;
    }

    // Aggregate:
    //   "all" tab  → one row per player, total = sum of best score per game
    //   game tab   → one row per player, best single score for that game
    const byPlayerGame = {};
    snap.forEach(doc => {
      const d = doc.data();
      const key = `${d.nickname}__${d.game}`;
      if (!byPlayerGame[key]) byPlayerGame[key] = { nickname: d.nickname, game: d.game, best: d.score, plays: 0 };
      if (d.score > byPlayerGame[key].best) byPlayerGame[key].best = d.score;
      byPlayerGame[key].plays++;
    });

    let rows;
    if (game === 'all') {
      // Sum each player's best score across all games
      const byPlayer = {};
      Object.values(byPlayerGame).forEach(entry => {
        if (!byPlayer[entry.nickname]) byPlayer[entry.nickname] = { nickname: entry.nickname, total: 0, plays: 0 };
        byPlayer[entry.nickname].total += entry.best;
        byPlayer[entry.nickname].plays += entry.plays;
      });
      rows = Object.values(byPlayer).sort((a, b) => b.total - a.total).slice(0, 25);
    } else {
      rows = Object.values(byPlayerGame).sort((a, b) => b.best - a.best).slice(0, 25);
    }
    const medals = ['🥇', '🥈', '🥉'];

    leaderboardContent.innerHTML = `
      <table class="leaderboard-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Player</th>
            <th>${game === 'all' ? 'Total' : 'Best'}</th>
            <th>Plays</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r, i) => `
            <tr>
              <td><span class="rank-medal">${medals[i] || i + 1}</span></td>
              <td><strong>${escapeHtml(r.nickname)}</strong></td>
              <td>${game === 'all' ? r.total : r.best}</td>
              <td>${r.plays}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>`;
  } catch (e) {
    leaderboardContent.innerHTML = '<p class="loading">Could not load — check Firebase config.</p>';
    console.error('Leaderboard error:', e);
  }
}

leaderboardBtn?.addEventListener('click', () => {
  leaderboardModal?.classList.remove('hidden');
  loadLeaderboard(currentLeaderboardGame);
});

closeLeaderboard?.addEventListener('click', () => leaderboardModal?.classList.add('hidden'));

leaderboardModal?.addEventListener('click', e => {
  if (e.target === leaderboardModal) leaderboardModal.classList.add('hidden');
});

tabs.forEach(tab => tab.addEventListener('click', () => {
  tabs.forEach(t => t.classList.remove('active'));
  tab.classList.add('active');
  currentLeaderboardGame = tab.dataset.game;
  loadLeaderboard(currentLeaderboardGame);
}));

// ---- Shared utilities ----
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg, duration = 2000) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), duration);
}

async function submitScore(game, score, details = '') {
  const nickname = getNickname();
  if (!nickname) return;
  try {
    await db.collection('scores').add({
      nickname,
      game,
      score,
      details,
      timestamp: firebase.firestore.FieldValue.serverTimestamp()
    });
  } catch (e) {
    console.warn('Score save failed (Firebase not configured?):', e.message);
  }
}

// ==========================================
// Home page — Level system
// ==========================================

const GAMES = [
  { id: 'wordle',      icon: '🔤', title: 'Wordle',      url: 'games/wordle/',      desc: 'Guess the 5-letter word in 6 tries.' },
  { id: 'connections', icon: '🧩', title: 'Connections', url: 'games/connections/', desc: 'Find the four groups hiding in sixteen words.' },
  { id: 'crossword',   icon: '📰', title: 'Crossword',   url: 'games/crossword/',   desc: 'Fill the grid using across & down clues.' },
  { id: 'trivia',      icon: '❓', title: 'Trivia',       url: 'games/trivia/',      desc: 'How well do you know the lore?' },
];

const LEVEL_ORDER_KEY = 'cag_level_order';

function getLevelOrder() {
  try {
    const stored = JSON.parse(localStorage.getItem(LEVEL_ORDER_KEY));
    if (Array.isArray(stored) && stored.length === GAMES.length) return stored;
  } catch {}
  return null;
}

function createLevelOrder() {
  const indices = GAMES.map((_, i) => i);
  // Fisher-Yates shuffle
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  localStorage.setItem(LEVEL_ORDER_KEY, JSON.stringify(indices));
  return indices;
}

function renderLevelGrid(order) {
  const grid = document.getElementById('gamesGrid');
  if (!grid) return;

  grid.innerHTML = order.map((gameIdx, levelIdx) => {
    const g = GAMES[gameIdx];
    return `
      <a href="${g.url}" class="game-card">
        <div class="level-label">Level ${levelIdx + 1}</div>
        <div class="game-card-icon">${g.icon}</div>
        <div class="game-card-body">
          <h2 class="game-card-title">${g.title}</h2>
          <p class="game-card-desc">${g.desc}</p>
        </div>
      </a>`;
  }).join('');
}

(function initHomePage() {
  const grid = document.getElementById('gamesGrid');
  if (!grid) return; // not on the home page
  const order = getLevelOrder() || createLevelOrder();
  renderLevelGrid(order);
})();
