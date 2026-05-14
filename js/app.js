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
    let query = db.collection('scores').orderBy('timestamp', 'desc').limit(200);
    if (game !== 'all') query = query.where('game', '==', game);
    const snap = await query.get();

    if (snap.empty) {
      leaderboardContent.innerHTML = '<p class="loading">No scores yet — play some games!</p>';
      return;
    }

    // Aggregate: best score per (nickname, game)
    const map = {};
    snap.forEach(doc => {
      const d = doc.data();
      const key = `${d.nickname}__${d.game}`;
      if (!map[key]) map[key] = { nickname: d.nickname, game: d.game, best: d.score, plays: 0 };
      if (d.score > map[key].best) map[key].best = d.score;
      map[key].plays++;
    });

    const rows = Object.values(map).sort((a, b) => b.best - a.best).slice(0, 25);
    const medals = ['🥇', '🥈', '🥉'];

    leaderboardContent.innerHTML = `
      <table class="leaderboard-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Player</th>
            ${game === 'all' ? '<th>Game</th>' : ''}
            <th>Best</th>
            <th>Plays</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r, i) => `
            <tr>
              <td><span class="rank-medal">${medals[i] || i + 1}</span></td>
              <td><strong>${escapeHtml(r.nickname)}</strong></td>
              ${game === 'all' ? `<td>${escapeHtml(r.game)}</td>` : ''}
              <td>${r.best}</td>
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
