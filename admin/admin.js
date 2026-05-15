// ==========================================
// admin.js — moderation queue
// ==========================================
// Access: open /admin/ in your browser.
// Enter the admin code to unlock.
// Change ADMIN_CODE below to something only you know.
// ==========================================

const ADMIN_CODE = 'cveti-geo-autism-game'; // <-- CHANGE THIS

let unlocked = false;

function init() {
  const saved = sessionStorage.getItem('cag_admin_unlocked');
  if (saved === ADMIN_CODE) {
    unlock();
  } else {
    renderLock();
  }
}

function renderLock() {
  document.body.innerHTML = `
    <header class="site-header">
      <div class="header-inner">
        <a href="../" style="font-size:0.95rem;font-weight:700">← Back</a>
        <button onclick="(function(){
          const cur=document.documentElement.getAttribute('data-theme');
          const next=cur==='dark'?'light':'dark';
          document.documentElement.setAttribute('data-theme',next);
          localStorage.setItem('cag_theme',next);
        })()">🌓</button>
      </div>
    </header>
    <div class="admin-lock">
      <h2>🔒 Admin area</h2>
      <p>Enter the admin code to access the moderation queue.</p>
      <input type="password" id="codeInput" placeholder="admin code" autocomplete="off" />
      <button class="btn-primary" id="unlockBtn">Unlock</button>
      <p id="lockError" style="color:#dc3545;font-size:0.85rem;display:none">Wrong code.</p>
    </div>`;

  const input = document.getElementById('codeInput');
  const btn   = document.getElementById('unlockBtn');

  btn.addEventListener('click', () => {
    if (input.value === ADMIN_CODE) {
      sessionStorage.setItem('cag_admin_unlocked', ADMIN_CODE);
      location.reload();
    } else {
      document.getElementById('lockError').style.display = 'block';
      input.value = '';
      input.focus();
    }
  });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') btn.click(); });
}

function unlock() {
  unlocked = true;
  renderAdminPage();
  loadSubmissions();
}

function renderAdminPage() {
  document.body.innerHTML = `
    <header class="site-header">
      <div class="header-inner">
        <a href="../" style="font-size:0.95rem;font-weight:700">← Back</a>
        <span style="font-weight:900;font-size:1rem">Admin 🔧</span>
        <button class="btn-secondary btn-sm" id="logoutBtn">Lock</button>
      </div>
    </header>

    <div class="admin-page-body">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem">
        <h1 style="font-size:1.4rem">Connections Submissions</h1>
        <div style="display:flex;gap:0.5rem">
          <button class="tab active" data-status="pending" id="filterPending">Pending</button>
          <button class="tab" data-status="approved" id="filterApproved">Approved</button>
          <button class="tab" data-status="rejected" id="filterRejected">Rejected</button>
        </div>
      </div>

      <div id="submissionsList"><p class="loading">Loading…</p></div>
    </div>`;

  document.getElementById('logoutBtn').addEventListener('click', () => {
    sessionStorage.removeItem('cag_admin_unlocked');
    location.reload();
  });

  document.querySelectorAll('.tab[data-status]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab[data-status]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadSubmissions(btn.dataset.status);
    });
  });
}

async function loadSubmissions(status = 'pending') {
  const list = document.getElementById('submissionsList');
  if (!list) return;
  list.innerHTML = '<p class="loading">Loading…</p>';

  try {
    const snap = await db.collection('submissions')
      .where('status', '==', status)
      .orderBy('timestamp', 'desc')
      .limit(50)
      .get();

    if (snap.empty) {
      list.innerHTML = `<p class="loading">No ${status} submissions.</p>`;
      return;
    }

    list.innerHTML = '';
    snap.forEach(doc => {
      list.appendChild(renderCard(doc.id, doc.data(), status));
    });
  } catch (e) {
    list.innerHTML = '<p class="loading">Error loading — check Firebase config.</p>';
    console.error(e);
  }
}

function renderCard(id, data, status) {
  const card = document.createElement('div');
  card.className = 'submission-card';
  card.id = `card-${id}`;

  const ts  = data.timestamp?.toDate?.()?.toLocaleDateString() || '—';
  const cats = (data.categories || []).map(cat =>
    `<div class="category-preview-row">
       <span class="color-dot ${cat.color}"></span>
       <span class="cat-name">${escapeHtml(cat.name)}</span>
       <span class="cat-words">${cat.words.map(escapeHtml).join(', ')}</span>
     </div>`
  ).join('');

  card.innerHTML = `
    <div class="submission-card-header">
      <div>
        <strong>${escapeHtml(data.title || '(no title)')}</strong>
        <span class="badge ${status}">${status}</span>
      </div>
      <div class="submission-card-meta">
        by ${escapeHtml(data.submittedBy || '?')} · ${ts}
      </div>
    </div>

    <div class="category-preview">${cats}</div>

    ${data.note ? `<p style="font-size:0.8rem;color:var(--text-muted);font-style:italic">${escapeHtml(data.note)}</p>` : ''}

    ${status === 'pending' ? `
      <div class="submission-card-actions">
        <button class="btn-approve" data-id="${id}">✅ Approve</button>
        <button class="btn-reject"  data-id="${id}">❌ Reject</button>
      </div>` : ''}`;

  if (status === 'pending') {
    card.querySelector('.btn-approve').addEventListener('click', () => approveSubmission(id, data));
    card.querySelector('.btn-reject').addEventListener('click',  () => rejectSubmission(id));
  }

  return card;
}

async function approveSubmission(id, data) {
  const btn = document.querySelector(`.btn-approve[data-id="${id}"]`);
  if (btn) btn.disabled = true;

  try {
    const batch = db.batch();

    // Update submission status
    batch.update(db.collection('submissions').doc(id), { status: 'approved' });

    // Add to the live connections_puzzles collection
    const newPuzzle = db.collection('connections_puzzles').doc();
    batch.set(newPuzzle, {
      title:      data.title,
      categories: data.categories,
      source:     'community',
      submittedBy: data.submittedBy,
      createdAt:  firebase.firestore.FieldValue.serverTimestamp()
    });

    await batch.commit();
    document.getElementById(`card-${id}`)?.remove();
    showAdminToast('Approved and added to the game!');
  } catch (e) {
    console.error(e);
    showAdminToast('Error — see console.');
    if (btn) btn.disabled = false;
  }
}

async function rejectSubmission(id) {
  const btn = document.querySelector(`.btn-reject[data-id="${id}"]`);
  if (btn) btn.disabled = true;
  try {
    await db.collection('submissions').doc(id).update({ status: 'rejected' });
    document.getElementById(`card-${id}`)?.remove();
    showAdminToast('Submission rejected.');
  } catch (e) {
    console.error(e);
    if (btn) btn.disabled = false;
  }
}

function showAdminToast(msg) {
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
  setTimeout(() => toast.remove(), 2500);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---- Boot ----
(function() {
  const t = localStorage.getItem('cag_theme') || 'light';
  document.documentElement.setAttribute('data-theme', t);
})();

init();
