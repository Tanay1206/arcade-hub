const cardGrid = document.getElementById("card-grid");
const boardWrap = document.getElementById("board-wrap");
const coachBanner = document.getElementById("coach-banner");
const levelEl = document.getElementById("level");
const scoreEl = document.getElementById("score");
const livesEl = document.getElementById("lives");
const bestEl = document.getElementById("best");
const previewBar = document.getElementById("preview-bar");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlaySub = document.getElementById("overlay-sub");
const startBtn = document.getElementById("start-btn");
const shareBtn = document.getElementById("share-btn");
const restartBtn = document.getElementById("restart-btn");
const muteBtn = document.getElementById("mute-btn");
const nameInput = document.getElementById("player-name");
const lbList = document.getElementById("lb-list");
const lbHeading = document.getElementById("lb-heading");

const GAME_ID = "memory-flip";
const BEST_KEY = "arcadepulse_memory_best";
const LB_KEY = "arcadepulse_memory_lb";
const MAX_LIVES = 5;

// ArcadePulse Branded Card Back SVG
const CARD_BACK_SVG = `
  <svg viewBox="0 0 100 108" xmlns="http://www.w3.org/2000/svg">
    <rect x="6" y="6" width="88" height="96" rx="12" fill="none" stroke="#10b981" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="5 4"/>
    <circle cx="50" cy="46" r="24" fill="#10b981" fill-opacity="0.14" stroke="#10b981" stroke-width="2.5"/>
    <polyline points="29,46 39,46 44,33 50,59 56,40 61,46 71,46" fill="none" stroke="#38bdf8" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="50" y="83" fill="#f8fafc" font-size="9.5" font-weight="900" text-anchor="middle" letter-spacing="1.2">ARCADE</text>
    <text x="50" y="94" fill="#10b981" font-size="9.5" font-weight="900" text-anchor="middle" letter-spacing="1.8">PULSE</text>
  </svg>
`;

// 12 Crisp 2D Drawn Vector Illustrations
const SYMBOLS = [
  {
    id: "flower",
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="20" r="12" fill="#fb7185"/><circle cx="59" cy="34" r="12" fill="#f43f5e"/>
      <circle cx="52" cy="56" r="12" fill="#fb7185"/><circle cx="28" cy="56" r="12" fill="#f43f5e"/>
      <circle cx="21" cy="34" r="12" fill="#fb7185"/>
      <circle cx="40" cy="40" r="13" fill="#facc15" stroke="#92400e" stroke-width="2.5"/>
    </svg>`
  },
  {
    id: "basketball",
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="28" fill="#f97316" stroke="#7c2d12" stroke-width="3"/>
      <line x1="12" y1="40" x2="68" y2="40" stroke="#7c2d12" stroke-width="3"/>
      <line x1="40" y1="12" x2="40" y2="68" stroke="#7c2d12" stroke-width="3"/>
      <path d="M21 19 Q34 40 21 61" fill="none" stroke="#7c2d12" stroke-width="3"/>
      <path d="M59 19 Q46 40 59 61" fill="none" stroke="#7c2d12" stroke-width="3"/>
    </svg>`
  },
  {
    id: "strawberry",
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <path d="M40 68 C22 58 16 38 22 26 C28 16 52 16 58 26 C64 38 58 58 40 68 Z" fill="#ef4444" stroke="#7f1d1d" stroke-width="2.5"/>
      <path d="M26 24 L40 14 L54 24 L46 28 L40 22 L34 28 Z" fill="#22c55e" stroke="#14532d" stroke-width="2"/>
      <circle cx="32" cy="36" r="2.2" fill="#fef08a"/><circle cx="48" cy="36" r="2.2" fill="#fef08a"/>
      <circle cx="40" cy="45" r="2.2" fill="#fef08a"/><circle cx="34" cy="54" r="2.2" fill="#fef08a"/>
      <circle cx="46" cy="54" r="2.2" fill="#fef08a"/>
    </svg>`
  },
  {
    id: "rocket",
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <path d="M40 10 C52 22 54 42 50 56 L30 56 C26 42 28 22 40 10 Z" fill="#e2e8f0" stroke="#0f172a" stroke-width="2.5"/>
      <path d="M40 10 C46 16 49 23 50 28 L30 28 C31 23 34 16 40 10 Z" fill="#ef4444"/>
      <circle cx="40" cy="38" r="7" fill="#38bdf8" stroke="#0f172a" stroke-width="2.5"/>
      <polygon points="29,44 17,58 30,56" fill="#ef4444"/><polygon points="51,44 63,58 50,56" fill="#ef4444"/>
      <polygon points="34,56 40,70 46,56" fill="#facc15"/>
    </svg>`
  },
  {
    id: "diamond",
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <polygon points="24,18 56,18 68,36 40,66 12,36" fill="#38bdf8" stroke="#0369a1" stroke-width="2.5"/>
      <polygon points="24,18 56,18 48,36 32,36" fill="#bae6fd"/>
      <polygon points="32,36 48,36 40,66" fill="#0ea5e9"/>
    </svg>`
  },
  {
    id: "crown",
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <polygon points="14,58 10,28 28,42 40,20 52,42 70,28 66,58" fill="#facc15" stroke="#92400e" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="40" cy="48" r="4.5" fill="#ef4444"/><circle cx="25" cy="49" r="3.5" fill="#38bdf8"/><circle cx="55" cy="49" r="3.5" fill="#38bdf8"/>
    </svg>`
  },
  {
    id: "watermelon",
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <path d="M12,32 A30,30 0 0,0 68,32 Z" fill="#16a34a" stroke="#14532d" stroke-width="2.5"/>
      <path d="M17,32 A24,24 0 0,0 63,32 Z" fill="#fb7185"/>
      <circle cx="31" cy="41" r="2.3" fill="#0f172a"/><circle cx="40" cy="46" r="2.3" fill="#0f172a"/><circle cx="49" cy="41" r="2.3" fill="#0f172a"/>
    </svg>`
  },
  {
    id: "pizza",
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <polygon points="40,14 66,62 14,62" fill="#facc15" stroke="#92400e" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="12" y="57" width="56" height="9" rx="4.5" fill="#d97706" stroke="#92400e" stroke-width="2"/>
      <circle cx="40" cy="34" r="4.5" fill="#ef4444"/><circle cx="32" cy="48" r="4.5" fill="#ef4444"/><circle cx="48" cy="48" r="4.5" fill="#ef4444"/>
    </svg>`
  },
  {
    id: "star",
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <polygon points="40,10 49,30 70,32 54,46 59,67 40,56 21,67 26,46 10,32 31,30" fill="#fde047" stroke="#b45309" stroke-width="2.5" stroke-linejoin="round"/>
    </svg>`
  },
  {
    id: "cactus",
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="32" y="16" width="16" height="44" rx="8" fill="#10b981" stroke="#065f46" stroke-width="2.5"/>
      <path d="M32,42 L20,42 Q16,42 16,36 L16,28" fill="none" stroke="#10b981" stroke-width="10" stroke-linecap="round"/>
      <path d="M48,36 L60,36 Q64,36 64,30 L64,24" fill="none" stroke="#10b981" stroke-width="10" stroke-linecap="round"/>
      <rect x="24" y="56" width="32" height="14" rx="3" fill="#c2410c" stroke="#7c2d12" stroke-width="2"/>
    </svg>`
  },
  {
    id: "lightning",
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <polygon points="46,10 18,44 38,44 32,70 62,34 42,34" fill="#facc15" stroke="#b45309" stroke-width="2.5" stroke-linejoin="round"/>
    </svg>`
  },
  {
    id: "trophy",
    svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <path d="M24,18 L56,18 L52,42 C50,50 30,50 28,42 Z" fill="#facc15" stroke="#92400e" stroke-width="2.5"/>
      <path d="M24,22 C14,22 14,38 26,38" fill="none" stroke="#facc15" stroke-width="4.5"/>
      <path d="M56,22 C66,22 66,38 54,38" fill="none" stroke="#facc15" stroke-width="4.5"/>
      <rect x="36" y="48" width="8" height="12" fill="#d97706"/>
      <rect x="24" y="60" width="32" height="8" rx="3" fill="#92400e"/>
    </svg>`
  }
];

// Progressive Level Curve: Easy 3x3 (3 pairs, 4.0s) -> Larger grids & shorter preview times
function getLevelConfig(lvl) {
  const presets = [
    { cols: 3, rows: 3, pairs: 3, previewMs: 4000 }, // L1: 3x3 with 3 random pairs (Easy!)
    { cols: 3, rows: 3, pairs: 4, previewMs: 3600 }, // L2: 3x3 with 4 pairs
    { cols: 4, rows: 3, pairs: 6, previewMs: 3300 }, // L3: 4x3 with 6 pairs
    { cols: 4, rows: 4, pairs: 7, previewMs: 3000 }, // L4: 4x4 with 7 pairs
    { cols: 4, rows: 4, pairs: 8, previewMs: 2700 }, // L5: 4x4 full 8 pairs
    { cols: 5, rows: 4, pairs: 9, previewMs: 2400 }, // L6: 5x4 with 9 pairs
    { cols: 5, rows: 4, pairs: 10, previewMs: 2100 }, // L7: 5x4 full 10 pairs
    { cols: 6, rows: 4, pairs: 12, previewMs: 1850 }  // L8+: 6x4 full 12 pairs
  ];
  if (lvl <= presets.length) return presets[lvl - 1];
  const extra = lvl - presets.length;
  return {
    cols: 6,
    rows: 4,
    pairs: 12,
    previewMs: Math.max(1300, 1850 - extra * 150)
  };
}

let phase = "idle"; // idle | preview | playing | busy | over
let level = 1;
let score = 0;
let lives = MAX_LIVES;
let combo = 0;
let best = GamePlatform.storage.get(BEST_KEY, 0);
let matchedPairs = 0;
let totalPairs = 3;
let firstCard = null;
let previewRaf = null;
let previewTimeout = null;

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function renderScoreList(rows) {
  lbList.innerHTML = rows.length
    ? rows
        .map((s, i) => `<li><span>#${i + 1} ${escapeHtml(s.player_name || s.name)}</span><span class="score-tag">${s.score}</span></li>`)
        .join("")
    : `<li><span>No scores yet — test your memory!</span></li>`;
}

async function loadLeaderboard() {
  const globalRows = await window.GlobalLeaderboard?.getTop(GAME_ID, { ascending: false, limit: 10 });
  if (globalRows) {
    lbHeading.textContent = "🌍 Global Top 10 Memory Masters";
    renderScoreList(globalRows);
  } else {
    lbHeading.textContent = "🏆 Top 10 Memory Masters (Local)";
    renderScoreList(GamePlatform.storage.get(LB_KEY, []));
  }
}

async function submitScore(finalScore) {
  if (finalScore <= 0) return;
  const name = ArcadeProfile.setName(nameInput.value, true);
  nameInput.value = name;

  const localScores = GamePlatform.storage.get(LB_KEY, []);
  localScores.push({ name, score: finalScore });
  localScores.sort((a, b) => b.score - a.score);
  GamePlatform.storage.set(LB_KEY, localScores.slice(0, 10));

  await window.GlobalLeaderboard?.submit(GAME_ID, name, finalScore);
  await loadLeaderboard();
}

function updateHUD() {
  levelEl.textContent = level;
  scoreEl.textContent = score;
  livesEl.textContent = lives > 0 ? "❤️".repeat(lives) : "💀";
  bestEl.textContent = best;
}

function clearPreviewTimers() {
  if (previewRaf) cancelAnimationFrame(previewRaf);
  if (previewTimeout) clearTimeout(previewTimeout);
  previewRaf = null;
  previewTimeout = null;
  previewBar.style.width = "0%";
}

function buildLevel() {
  clearPreviewTimers();
  const cfg = getLevelConfig(level);
  const totalSlots = cfg.cols * cfg.rows;
  totalPairs = cfg.pairs;
  matchedPairs = 0;
  firstCard = null;
  phase = "preview";

  // Pick random symbols for pairs
  const chosen = shuffle(SYMBOLS).slice(0, cfg.pairs);
  const deck = [];
  chosen.forEach((sym) => {
    deck.push({ type: "card", sym });
    deck.push({ type: "card", sym });
  });
  // Fill any remaining cells (e.g., 3 empty spots on Level 1's 3x3 grid)
  while (deck.length < totalSlots) {
    deck.push({ type: "empty" });
  }
  const layout = shuffle(deck);

  cardGrid.style.gridTemplateColumns = `repeat(${cfg.cols}, 1fr)`;
  cardGrid.innerHTML = "";

  const cardEls = [];
  layout.forEach((item) => {
    if (item.type === "empty") {
      const blank = document.createElement("div");
      blank.className = "slot-empty";
      cardGrid.appendChild(blank);
      return;
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "card flipped"; // Start face-up during preview!
    btn.dataset.id = item.sym.id;
    btn.innerHTML = `
      <div class="card-inner">
        <div class="card-face card-back">${CARD_BACK_SVG}</div>
        <div class="card-face card-front">${item.sym.svg}</div>
      </div>
    `;
    btn.addEventListener("click", () => onCardClick(btn));
    cardGrid.appendChild(btn);
    cardEls.push(btn);
  });

  updateHUD();
  GameFX.popBanner(
    coachBanner,
    `LEVEL ${level} — MEMORIZE ${cfg.pairs} PAIRS (${(cfg.previewMs / 1000).toFixed(1)}s)!`,
    "warn"
  );
  GameSound.pop();

  // Animate shrinking memorize bar smoothly
  const startMs = performance.now();
  const tickBar = (now) => {
    const pct = Math.max(0, 1 - (now - startMs) / cfg.previewMs);
    previewBar.style.width = `${pct * 100}%`;
    if (pct > 0 && phase === "preview") {
      previewRaf = requestAnimationFrame(tickBar);
    }
  };
  previewRaf = requestAnimationFrame(tickBar);

  // Flip all cards face-down after preview time ends
  previewTimeout = setTimeout(() => {
    cardEls.forEach((el) => el.classList.remove("flipped"));
    previewBar.style.width = "0%";
    phase = "playing";
    GameSound.click();
    GameFX.popBanner(coachBanner, "FLIP & MATCH ALL PAIRS!", "go");
  }, cfg.previewMs);
}

function onCardClick(cardEl) {
  if (phase !== "playing") return;
  if (cardEl.classList.contains("flipped") || cardEl.classList.contains("matched")) return;

  cardEl.classList.add("flipped");
  GameSound.click();

  if (!firstCard) {
    firstCard = cardEl;
    return;
  }

  const secondCard = cardEl;
  phase = "busy";

  if (firstCard.dataset.id === secondCard.dataset.id) {
    // MATCH!
    combo++;
    const gained = 100 * combo;
    score += gained;
    matchedPairs++;

    firstCard.classList.add("matched");
    secondCard.classList.add("matched");

    const rect = secondCard.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    GameSound.merge ? GameSound.merge(Math.min(1024, combo * 32)) : GameSound.pop();
    GameFX.sparks(cx, cy, "#10b981", 8);
    GameFX.floatText(cx, cy - 12, combo >= 2 ? `🔥 x${combo} +${gained}` : `+${gained}`, "#34d399");

    firstCard = null;
    updateHUD();

    if (matchedPairs >= totalPairs) {
      // Level Cleared!
      const clearBonus = level * 150;
      score += clearBonus;
      if (lives < MAX_LIVES) lives++;
      updateHUD();
      GameSound.win();
      GameFX.confetti(1400);
      GameFX.popBanner(coachBanner, `🎉 LEVEL ${level} CLEAR! (+${clearBonus} BONUS & +1 ❤️)`, "win");

      setTimeout(() => {
        if (phase === "over") return;
        level++;
        buildLevel();
      }, 1250);
    } else {
      phase = "playing";
    }
  } else {
    // MISMATCH!
    combo = 0;
    lives--;
    firstCard.classList.add("wrong");
    secondCard.classList.add("wrong");
    GameSound.fail();
    GameFX.shake(boardWrap);
    updateHUD();

    const a = firstCard;
    const b = secondCard;
    firstCard = null;

    setTimeout(() => {
      a.classList.remove("flipped", "wrong");
      b.classList.remove("flipped", "wrong");

      if (lives <= 0) {
        endGame();
      } else {
        phase = "playing";
      }
    }, 680);
  }
}

function endGame() {
  clearPreviewTimers();
  phase = "over";
  GamePlatform.gameplayStop();

  const isNewBest = ArcadeProfile.recordPlay(GAME_ID, BEST_KEY, score, false);
  ArcadeProfile.addCoins(Math.floor(score / 40));

  if (isNewBest && score > 0) {
    best = score;
    updateHUD();
    GameFX.confetti();
    GameSound.win();
    GamePlatform.happyTime();
  }

  overlayTitle.textContent = isNewBest && score > 0 ? "🏆 New High Score!" : "🃏 Out of Lives!";
  overlaySub.textContent = `Reached Level ${level} • Final Score: ${score}`;
  startBtn.textContent = "▶ Play Again";
  shareBtn.classList.toggle("hidden", score <= 0);
  overlay.classList.remove("hidden");
  restartBtn.classList.add("hidden");

  submitScore(score);
}

async function startGame() {
  if (phase === "over") {
    await GamePlatform.showMidgameAd(
      () => GameSound.setMuted(true),
      () => GameSound.setMuted(muteBtn.dataset.muted === "true")
    );
  }
  level = 1;
  score = 0;
  lives = MAX_LIVES;
  combo = 0;
  overlay.classList.add("hidden");
  shareBtn.classList.add("hidden");
  restartBtn.classList.remove("hidden");
  GamePlatform.gameplayStart();
  buildLevel();
}

startBtn.addEventListener("click", startGame);
restartBtn.addEventListener("click", startGame);
shareBtn.addEventListener("click", () => ArcadeProfile.shareScore("Pulse Match", `${score} points (Level ${level})`));

muteBtn.addEventListener("click", () => {
  const m = GameSound.toggleMute();
  muteBtn.dataset.muted = String(m);
  muteBtn.textContent = m ? "🔇" : "🔊";
});

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  ArcadeProfile.bindNameInput(nameInput);
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  updateHUD();
  loadLeaderboard();
});