const gridBg = document.getElementById("grid-bg");
const tileLayer = document.getElementById("tile-layer");
const boardWrap = document.getElementById("board-wrap");
const coachBanner = document.getElementById("coach-banner");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlaySub = document.getElementById("overlay-sub");
const continueBtn = document.getElementById("continue-btn");
const tryAgainBtn = document.getElementById("try-again-btn");
const restartBtn = document.getElementById("restart-btn");
const muteBtn = document.getElementById("mute-btn");
const nameInput = document.getElementById("player-name");
const lbList = document.getElementById("lb-list");
const lbHeading = document.getElementById("lb-heading");

const GAME_ID = "2048";
const BEST_KEY = "arcadepulse_2048_best";
const LB_KEY = "arcadepulse_2048_lb";

// Build static 4x4 background slots once
for (let i = 0; i < 16; i++) {
  const slot = document.createElement("div");
  slot.className = "bg-slot";
  gridBg.appendChild(slot);
}

let grid = []; // 4x4 of tile objects { id, val, r, c, el } or null
let nextId = 1;
let score = 0;
let best = GamePlatform.storage.get(BEST_KEY, 0);
let highestTile = 0;
let won2048 = false;
let gameOver = false;
let started = false;
let scoreSubmitted = false;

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
    : `<li><span>No scores yet — be the first!</span></li>`;
}

async function loadLeaderboard() {
  const globalRows = await window.GlobalLeaderboard?.getTop(GAME_ID, { ascending: false, limit: 10 });
  if (globalRows) {
    lbHeading.textContent = "🌍 Global Top 10 High Scores";
    renderScoreList(globalRows);
  } else {
    lbHeading.textContent = "🏆 Top 10 High Scores (Local)";
    renderScoreList(GamePlatform.storage.get(LB_KEY, []));
  }
}

async function submitFinalScore() {
  if (score <= 0 || scoreSubmitted) return;
  scoreSubmitted = true;

  const name = (nameInput.value.trim() || "Anonymous").slice(0, 14);
  GamePlatform.storage.set("arcadepulse_player", name);

  const localScores = GamePlatform.storage.get(LB_KEY, []);
  localScores.push({ name, score });
  localScores.sort((a, b) => b.score - a.score);
  GamePlatform.storage.set(LB_KEY, localScores.slice(0, 10));

  await window.GlobalLeaderboard?.submit(GAME_ID, name, score);
  await loadLeaderboard();
}

function updateTileVisual(tile) {
  tile.el.textContent = tile.val;
  tile.el.className = `tile-node ${tile.val <= 2048 ? `t-${tile.val}` : "t-max"}`;
  tile.el.style.setProperty("--r", tile.r);
  tile.el.style.setProperty("--c", tile.c);
}

function createTile(r, c, val) {
  const el = document.createElement("div");
  const tile = { id: nextId++, val, r, c, el };
  updateTileVisual(tile);
  el.classList.add("spawn-pop");
  tileLayer.appendChild(el);
  grid[r][c] = tile;
  return tile;
}

function spawnTile() {
  const empty = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (!grid[r][c]) empty.push([r, c]);
    }
  }
  if (!empty.length) return null;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  return createTile(r, c, Math.random() < 0.9 ? 2 : 4);
}

function updateHUD() {
  scoreEl.textContent = score;
  if (score > best) {
    best = score;
    GamePlatform.storage.set(BEST_KEY, best);
  }
  bestEl.textContent = best;
}

function canMove() {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (!grid[r][c]) return true;
      const v = grid[r][c].val;
      if (c < 3 && grid[r][c + 1] && grid[r][c + 1].val === v) return true;
      if (r < 3 && grid[r + 1][c] && grid[r + 1][c].val === v) return true;
    }
  }
  return false;
}

function move(dir) {
  if (gameOver || !overlay.classList.contains("hidden")) return;

  // Clean up any tiles still fading out from a fast previous move
  tileLayer.querySelectorAll(".merging-out").forEach((n) => n.remove());

  let moved = false;
  let totalGain = 0;
  let maxMergedVal = 0;
  const mergeEvents = [];

  for (let i = 0; i < 4; i++) {
    // Extract line of tiles in slide order
    const coords = [];
    for (let j = 0; j < 4; j++) {
      if (dir === "left")  coords.push([i, j]);
      if (dir === "right") coords.push([i, 3 - j]);
      if (dir === "up")    coords.push([j, i]);
      if (dir === "down")  coords.push([3 - j, i]);
    }

    const activeTiles = coords.map(([r, c]) => grid[r][c]).filter(Boolean);
    const resultTiles = [];

    for (let k = 0; k < activeTiles.length; k++) {
      const curr = activeTiles[k];
      const next = activeTiles[k + 1];

      if (next && curr.val === next.val) {
        // Merge next into curr
        const [tr, tc] = coords[resultTiles.length];
        if (curr.r !== tr || curr.c !== tc || next.r !== tr || next.c !== tc) moved = true;

        curr.r = tr;
        curr.c = tc;
        curr.val *= 2;
        totalGain += curr.val;
        if (curr.val > maxMergedVal) maxMergedVal = curr.val;

        // Slide the consumed tile to the target cell, then remove it
        next.el.classList.add("merging-out");
        next.el.style.setProperty("--r", tr);
        next.el.style.setProperty("--c", tc);
        setTimeout(() => next.el.remove(), 120);

        mergeEvents.push(curr);
        resultTiles.push(curr);
        k++; // skip consumed tile
      } else {
        const [tr, tc] = coords[resultTiles.length];
        if (curr.r !== tr || curr.c !== tc) moved = true;
        curr.r = tr;
        curr.c = tc;
        resultTiles.push(curr);
      }
    }

    // Write back to grid
    coords.forEach(([r, c], idx) => {
      grid[r][c] = resultTiles[idx] || null;
      if (grid[r][c]) {
        grid[r][c].el.style.setProperty("--r", r);
        grid[r][c].el.style.setProperty("--c", c);
      }
    });
  }

  if (!moved) return;

  if (!started) {
    started = true;
    GamePlatform.gameplayStart();
  }

  score += totalGain;
  updateHUD();

  if (totalGain > 0) {
    GameSound.merge(maxMergedVal);
    // Trigger pop + sparks + floating score after slide completes
    setTimeout(() => {
      mergeEvents.forEach((t) => {
        updateTileVisual(t);
        t.el.classList.add("merge-pop");
        const rect = t.el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        GameFX.sparks(cx, cy, "#38bdf8", 5);
        GameFX.floatText(cx, cy - 8, `+${t.val}`, "#facc15");
      });
    }, 95);

    if (maxMergedVal >= 64) GameFX.shake(boardWrap);

    if (maxMergedVal > highestTile && maxMergedVal >= 128) {
      highestTile = maxMergedVal;
      GameFX.popBanner(coachBanner, `🔥 NEW TILE UNLOCKED: ${maxMergedVal}! KEEP MERGING!`, "combo");
      if (maxMergedVal >= 512) GameFX.confetti(1600);
    }
  } else {
    GameSound.click();
  }

  setTimeout(() => {
    spawnTile();

    if (!won2048 && maxMergedVal >= 2048) {
      won2048 = true;
      GameSound.win();
      GameFX.confetti();
      GamePlatform.happyTime();
      GameFX.popBanner(coachBanner, "🏆 2048 REACHED! LEGENDARY MERGE!", "win");
      overlayTitle.textContent = "🎉 2048 Reached!";
      overlaySub.textContent = `Score: ${score} — Keep going for a higher record?`;
      continueBtn.classList.remove("hidden");
      overlay.classList.remove("hidden");
      return;
    }

    if (!canMove()) {
      gameOver = true;
      GameSound.fail();
      GamePlatform.gameplayStop();
      GameFX.popBanner(coachBanner, `GAME OVER! FINAL SCORE: ${score}`, "lose");
      overlayTitle.textContent = "Game Over!";
      overlaySub.textContent = `Final Score: ${score}`;
      continueBtn.classList.add("hidden");
      overlay.classList.remove("hidden");
      submitFinalScore();
    }
  }, 115);
}

async function initGame() {
  if (gameOver) {
    await GamePlatform.showMidgameAd(
      () => GameSound.setMuted(true),
      () => GameSound.setMuted(muteBtn.dataset.muted === "true")
    );
  }
  tileLayer.innerHTML = "";
  grid = Array.from({ length: 4 }, () => Array(4).fill(null));
  score = 0;
  highestTile = 0;
  won2048 = false;
  gameOver = false;
  started = false;
  scoreSubmitted = false;
  overlay.classList.add("hidden");
  spawnTile();
  spawnTile();
  updateHUD();
  GameFX.popBanner(coachBanner, "USE ARROW KEYS / WASD OR SWIPE TO SLIDE & MERGE!", "info");
}

// Keyboard controls
window.addEventListener("keydown", (e) => {
  if (document.activeElement === nameInput) return;
  const map = {
    ArrowLeft: "left", a: "left", A: "left",
    ArrowRight: "right", d: "right", D: "right",
    ArrowUp: "up", w: "up", W: "up",
    ArrowDown: "down", s: "down", S: "down"
  };
  if (map[e.key]) {
    e.preventDefault();
    move(map[e.key]);
  }
});

// Touch swipe controls
let touchStartX = 0;
let touchStartY = 0;

boardWrap.addEventListener("touchstart", (e) => {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
}, { passive: true });

boardWrap.addEventListener("touchend", (e) => {
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 25) return;
  if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
  else move(dy > 0 ? "down" : "up");
}, { passive: true });

continueBtn.addEventListener("click", () => overlay.classList.add("hidden"));
tryAgainBtn.addEventListener("click", initGame);
restartBtn.addEventListener("click", initGame);

muteBtn.addEventListener("click", () => {
  const m = GameSound.toggleMute();
  muteBtn.dataset.muted = String(m);
  muteBtn.textContent = m ? "🔇" : "🔊";
});

nameInput.addEventListener("input", () => {
  GamePlatform.storage.set("arcadepulse_player", nameInput.value.trim().slice(0, 14));
});

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  nameInput.value = GamePlatform.storage.get("arcadepulse_player", "");
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  initGame();
  loadLeaderboard();
});