// ==========================================
// submit.js — Connections puzzle submission form
// ==========================================

const COLORS  = ['yellow', 'green', 'blue', 'purple'];
const LABELS  = ['🟨 Yellow (easiest)', '🟩 Green', '🟦 Blue', '🟪 Purple (hardest)'];

function init() {
  renderForm();
}

function renderForm() {
  const form = document.getElementById('submitForm');

  form.innerHTML = `
    <div class="form-group">
      <label for="puzzleTitle">Puzzle title</label>
      <input type="text" id="puzzleTitle" placeholder="e.g. Game Night Chaos Vol. 3" maxlength="60" />
    </div>

    <div class="form-group">
      <label for="submitterName">Your nickname</label>
      <input type="text" id="submitterName" placeholder="your nickname"
             maxlength="20" value="${escapeHtml(getNickname())}" />
    </div>

    ${COLORS.map((color, i) => `
      <div class="category-block">
        <h3><span class="color-dot ${color}"></span> ${LABELS[i]}</h3>
        <div class="form-group">
          <label>Category name</label>
          <input type="text" class="cat-name" data-color="${color}"
                 placeholder="e.g. Things that always happen at 2am" maxlength="60" />
        </div>
        <div class="form-group">
          <label>4 words (one per box, max 20 chars each)</label>
          <div class="words-inputs">
            <input type="text" class="cat-word" data-color="${color}" placeholder="Word 1" maxlength="20" />
            <input type="text" class="cat-word" data-color="${color}" placeholder="Word 2" maxlength="20" />
            <input type="text" class="cat-word" data-color="${color}" placeholder="Word 3" maxlength="20" />
            <input type="text" class="cat-word" data-color="${color}" placeholder="Word 4" maxlength="20" />
          </div>
        </div>
      </div>`).join('')}

    <div class="form-group">
      <label for="noteField">Note for the admin (optional)</label>
      <textarea id="noteField" placeholder="Any context, warnings, or inside-joke explanations…"></textarea>
    </div>

    <div id="formFeedback"></div>

    <button class="btn-primary" id="submitPuzzleBtn">Submit for review →</button>`;

  document.getElementById('submitPuzzleBtn').addEventListener('click', handleSubmit);
}

async function handleSubmit() {
  const btn = document.getElementById('submitPuzzleBtn');
  btn.disabled = true;

  const title     = document.getElementById('puzzleTitle').value.trim();
  const submitter = document.getElementById('submitterName').value.trim();
  const note      = document.getElementById('noteField').value.trim();

  if (!title || !submitter) {
    setFeedback('Please fill in the puzzle title and your nickname.', 'error');
    btn.disabled = false;
    return;
  }

  const categories = [];
  let valid = true;

  COLORS.forEach(color => {
    const name  = document.querySelector(`.cat-name[data-color="${color}"]`).value.trim();
    const words = [...document.querySelectorAll(`.cat-word[data-color="${color}"]`)]
      .map(i => i.value.trim().toUpperCase())
      .filter(Boolean);

    if (!name || words.length !== 4) {
      valid = false;
      return;
    }
    categories.push({ name, color, words });
  });

  if (!valid || categories.length !== 4) {
    setFeedback('Each category needs a name and exactly 4 words.', 'error');
    btn.disabled = false;
    return;
  }

  // Check for duplicate words across categories
  const allWords = categories.flatMap(c => c.words);
  if (new Set(allWords).size !== allWords.length) {
    setFeedback('All 16 words must be unique.', 'error');
    btn.disabled = false;
    return;
  }

  try {
    await db.collection('submissions').add({
      title,
      submittedBy: submitter,
      categories,
      note,
      status: 'pending',
      timestamp: firebase.firestore.FieldValue.serverTimestamp()
    });
    setFeedback('✅ Submitted! It will appear after admin review.', 'success');
    document.getElementById('submitForm').innerHTML = `
      <div class="result-banner win show">
        Your puzzle was submitted and is waiting for review. Thanks, ${escapeHtml(submitter)}!
      </div>
      <a href="../" class="btn-outline" style="text-align:center;display:block">← Back to games</a>`;
  } catch (e) {
    console.error(e);
    setFeedback('Could not submit — Firebase not configured yet. See README.', 'error');
    btn.disabled = false;
  }
}

function setFeedback(msg, type) {
  const el = document.getElementById('formFeedback');
  if (!el) return;
  el.innerHTML = `<p style="font-weight:600;color:${type === 'error' ? '#dc3545' : 'var(--correct)'}">${escapeHtml(msg)}</p>`;
}

function getNickname() {
  return localStorage.getItem('cag_nickname') || '';
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

init();
