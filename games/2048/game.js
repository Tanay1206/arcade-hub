const gridEl = document.getElementById("grid");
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

let board = [];
let score = 0;
let best = GamePlatform.storage.get(BEST_KEY, 0);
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

function spawnTile() {
  const empty = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (board[r][c] === 0) empty.push([r, c]);
    }
  }
  if (!empty.length) return null;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  board[r][c] = Math.random() < 0.9 ? 2 : 4;
  return `${r}-${c}`;
}

function render(newPos = null) {
  gridEl.innerHTML = "";
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const val = board[r][c];
      const cell = document.createElement("div");
      cell.className = "tile";
      if (val > 0) {
        cell.textContent = val;
        cell.classList.add(val <= 2048 ? `t-${val}` : "t-max");
        if (newPos === `${r}-${c}`) cell.classList.add("pop");
      }
      gridEl.appendChild(cell);
    }
  }
  scoreEl.textContent = score;
  if (score > best) {
    best = score;
    GamePlatform.storage.set(BEST_KEY, best);
  }
  bestEl.textContent = best;
}

function slideLine(line) {
  const nums = line.filter((n) => n !== 0);
  let gained = 0;
  for (let i = 0; i < nums.length - 1; i++) {
    if (nums[i] === nums[i + 1]) {
      nums[i] *= 2;
      gained += nums[i];
      nums.splice(i + 1, 1);
    }
  }
  while (nums.length < 4) nums.push(0);
  return { nums, gained };
}

function canMove() {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (board[r][c] === 0) return true;
      if (c < 3 && board[r][c] === board[r][c + 1]) return true;
      if (r < 3 && board[r][c] === board[r + 1][c]) return true;
    }
  }
  return false;
}

function move(dir) {
  if (gameOver || !overlay.classList.contains("hidden")) return;

  const before = JSON.stringify(board);
  let totalGain = 0;

  for (let i = 0; i < 4; i++) {
    let line = [];
    for (let j = 0; j < 4; j++) {
      if (dir === "left")  line.push(board[i][j]);
      if (dir === "right") line.push(board[i][3 - j]);
      if (dir === "up")    line.push(board[j][i]);
      if (dir === "down")  line.push(board[3 - j][i]);
    }
    const { nums, gained } = slideLine(line);
    totalGain += gained;
    for (let j = 0; j < 4; j++) {
      if (dir === "left")  board[i][j] = nums[j];
      if (dir === "right") board[i][3 - j] = nums[j];
      if (dir === "up")    board[j][i] = nums[j];
      if (dir === "down")  board[3 - j][i] = nums[j];
    }
  }

  if (JSON.stringify(board) === before) return;

  if (!started) {
    started = true;
    GamePlatform.gameplayStart();
  }

  score += totalGain;
  if (totalGain > 0) GameSound.pop();
  else GameSound.click();

  const newPos = spawnTile();
  render(newPos);

  if (!won2048 && board.some((row) => row.includes(2048))) {
    won2048 = true;
    GameSound.win();
    GamePlatform.happyTime();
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
    overlayTitle.textContent = "Game Over!";
    overlaySub.textContent = `Final Score: ${score}`;
    continueBtn.classList.add("hidden");
    overlay.classList.remove("hidden");
    submitFinalScore();
  }
}

async function initGame() {
  if (gameOver) {
    await GamePlatform.showMidgameAd(
      () => GameSound.setMuted(true),
      () => GameSound.setMuted(muteBtn.dataset.muted === "true")
    );
  }
  board = Array.from({ length: 4 }, () => Array(4).fill(0));
  score = 0;
  won2048 = false;
  gameOver = false;
  started = false;
  scoreSubmitted = false;
  overlay.classList.add("hidden");
  spawnTile();
  spawnTile();
  render();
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
  if (map[e.key]) move(map[e.key]);
});

// Touch swipe controls
let touchStartX = 0;
let touchStartY = 0;
const boardWrap = document.querySelector(".board-wrap");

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

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  nameInput.value = GamePlatform.storage.get("arcadepulse_player", "");
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  initGame();
  loadLeaderboard();
});