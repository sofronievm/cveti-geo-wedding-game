# cveti-geo-wedding-game

A private games website for you and your friends — Wordle, Connections, Crossword, and Trivia, all with inside jokes baked in.

---

## Project structure

```
cveti-geo-autism-game/
├── index.html                  ← Homepage (game cards grid)
├── css/main.css                ← All styles (dark/light mode, mobile-first)
├── js/
│   ├── firebase-config.js      ← YOUR Firebase credentials go here
│   └── app.js                  ← Shared: nickname, theme, leaderboard
├── games/
│   ├── wordle/
│   │   ├── index.html
│   │   ├── wordle.js
│   │   └── words.json          ← ✏️  Edit this — add your 5-letter words
│   ├── connections/
│   │   ├── index.html
│   │   ├── connections.js
│   │   └── puzzles.json        ← ✏️  Edit this — add local Connections puzzles
│   ├── crossword/
│   │   ├── index.html
│   │   ├── crossword.js
│   │   └── puzzles.json        ← ✏️  Edit this — add crossword puzzles
│   └── trivia/
│       ├── index.html
│       ├── trivia.js
│       └── questions.json      ← ✏️  Edit this — add your trivia questions
├── submit/
│   ├── index.html              ← Friends submit Connections puzzles here
│   └── submit.js
└── admin/
    ├── index.html              ← Admin moderation (approve/reject submissions)
    └── admin.js
```

---

## Step 1 — Set up Firebase

1. Go to [https://console.firebase.google.com/](https://console.firebase.google.com/)
2. Click **"Add project"**, give it a name (e.g. `cveti-geo-game`), continue
3. In the project dashboard, click **"Add app"** → **Web** (`</>`)
4. Register the app, then copy the `firebaseConfig` object
5. Open `js/firebase-config.js` and replace the placeholder values:

```js
const firebaseConfig = {
  apiKey:            "AIza...",
  authDomain:        "your-project.firebaseapp.com",
  projectId:         "your-project",
  storageBucket:     "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId:             "1:123..."
};
```

6. In the Firebase console, go to **Firestore Database** → **Create database**
   - Choose **Start in test mode** (fine for a private friends site)
   - Pick any region, click **Enable**

That's it — scores and submissions will now save to Firestore.

---

## Step 2 — Add your content

### Wordle words (`games/wordle/words.json`)
Add any 5-letter words. Mix real words with inside jokes.
```json
{
  "words": ["CVETI", "GEORG", "JOKES", "..."]
}
```

### Connections puzzles (`games/connections/puzzles.json`)
Replace the placeholder words/category names with your real ones:
```json
{
  "puzzles": [
    {
      "id": "local-1",
      "title": "Your puzzle title",
      "source": "admin",
      "categories": [
        { "name": "Category A", "color": "yellow", "words": ["W1","W2","W3","W4"] },
        { "name": "Category B", "color": "green",  "words": ["W5","W6","W7","W8"] },
        { "name": "Category C", "color": "blue",   "words": ["W9","W10","W11","W12"] },
        { "name": "Category D", "color": "purple", "words": ["W13","W14","W15","W16"] }
      ]
    }
  ]
}
```
Colors: `yellow` (easiest) → `green` → `blue` → `purple` (hardest)

### Trivia questions (`games/trivia/questions.json`)
Two types:
```json
{ "id": 1, "type": "multiple_choice", "question": "...", "options": ["A","B","C","D"], "answer": "A" }
{ "id": 2, "type": "typed", "question": "...", "answer": "expected answer", "hint": "optional" }
```

### Crossword puzzles (`games/crossword/puzzles.json`)
- `solution`: a 2D grid array, `#` for black cells
- `clues.across` / `clues.down`: numbered clue objects with `row`, `col`, `clue`
- Cell numbers are auto-calculated from the grid

---

## Step 3 — Change the admin code

Open `admin/admin.js` and change line 8:
```js
const ADMIN_CODE = 'your-secret-code-here';
```
This is just a simple UI barrier (not real authentication). Keep the URL private.

---

## Step 4 — Deploy to GitHub Pages

1. Create a new **public** GitHub repository
2. Push this entire folder to the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "initial commit"
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
   git push -u origin main
   ```
3. In the repo settings → **Pages** → Source: **Deploy from branch** → `main` / `/ (root)`
4. Your site will be live at `https://YOUR_USERNAME.github.io/YOUR_REPO/`

---

## Features summary

| Feature | Where |
|---|---|
| Wordle (5-letter, any puzzle anytime) | `games/wordle/` |
| Connections (local + community puzzles) | `games/connections/` |
| Crossword (flexible size, JSON-configured) | `games/crossword/` |
| Trivia (multiple choice + typed answers) | `games/trivia/` |
| Submit a Connections puzzle | `submit/` |
| Admin approval queue | `admin/` |
| Shared leaderboard | 🏆 button on every page |
| Dark / light mode | ☀️ / 🌙 toggle |
| Mobile-first design | Built in |
| Nickname (no sign-in needed) | Prompted on first visit |
