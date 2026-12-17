const WINS = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const scoreXEl = document.getElementById("score-x");
const scoreOEl = document.getElementById("score-o");
const muteBtn = document.getElementById("mute-btn");
const restartBtn = document.getElementById("restart-btn");
const modeBtns = document.querySelectorAll(".mode-btn");

let mode = "bot";
let turn = "X";
let queues = { X: [], O: [] };
let scores = { X: 0, O: 0 };
let gameOver = false;
let winLine = [];
let started = false;

function getBoardArray() {
  const arr = Array(9).fill(null);
  queues.X.forEach((i) => (arr[i] = "X"));
  queues.O.forEach((i) => (arr[i] = "O"));
  return arr;
}

function checkWin(arr, player) {
  return WINS.find((line) => line.every((idx) => arr[idx] === player)) || null;
}

function render() {
  const arr = getBoardArray();
  const fadingIdx = !gameOver && queues[turn].length === 3 ? queues[turn][0] : -1;

  boardEl.innerHTML = "";
  arr.forEach((val, idx) => {
    const cell = document.createElement("button");
    cell.className = "cell";
    if (val) cell.classList.add("taken", val.toLowerCase());
    if (idx === fadingIdx) cell.classList.add("fading");
    if (winLine.includes(idx)) cell.classList.add("win");
    cell.textContent = val || "";
    cell.addEventListener("click", () => handleMove(idx));
    boardEl.appendChild(cell);
  });

  scoreXEl.textContent = scores.X;
  scoreOEl.textContent = scores.O;
}

function handleMove(idx, isBot = false) {
  if (gameOver) return;
  if (mode === "bot" && turn === "O" && !isBot) return;

  const arr = getBoardArray();
  if (arr[idx]) return;

  if (!started) {
    started = true;
    GamePlatform.gameplayStart();
  }

  GameSound.pop();
  if (queues[turn].length === 3) queues[turn].shift();
  queues[turn].push(idx);

  const updated = getBoardArray();
  const hit = checkWin(updated, turn);

  if (hit) {
    gameOver = true;
    winLine = hit;
    scores[turn]++;
    statusEl.textContent = `${turn === "O" && mode === "bot" ? "Bot (O)" : `Player ${turn}`} Wins!`;
    GameSound.win();
    GamePlatform.gameplayStop();
    GamePlatform.happyTime();
    render();
    return;
  }

  turn = turn === "X" ? "O" : "X";
  statusEl.textContent = mode === "bot" && turn === "O" ? "Bot thinking..." : `${turn}'s Turn`;
  render();

  if (mode === "bot" && turn === "O") {
    setTimeout(botMove, 380);
  }
}

function simulateWin(player, candidateIdx) {
  const q = [...queues[player]];
  if (q.length === 3) q.shift();
  q.push(candidateIdx);
  return WINS.some((line) => line.every((i) => q.includes(i)));
}

function botMove() {
  if (gameOver) return;
  const arr = getBoardArray();
  const empty = arr.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);

  // 1. Win immediately if possible
  const winIdx = empty.find((i) => simulateWin("O", i));
  if (winIdx !== undefined) return handleMove(winIdx, true);

  // 2. Block X's winning move
  const blockIdx = empty.find((i) => simulateWin("X", i));
  if (blockIdx !== undefined) return handleMove(blockIdx, true);

  // 3. Prefer center, then corners, then random
  const pref = [4, 0, 2, 6, 8].filter((i) => empty.includes(i));
  const pick = pref.length ? pref[Math.floor(Math.random() * pref.length)] : empty[Math.floor(Math.random() * empty.length)];
  handleMove(pick, true);
}

async function resetRound() {
  if (gameOver) {
    await GamePlatform.showMidgameAd(
      () => GameSound.setMuted(true),
      () => GameSound.setMuted(muteBtn.dataset.muted === "true")
    );
  }
  queues = { X: [], O: [] };
  turn = "X";
  gameOver = false;
  winLine = [];
  started = false;
  statusEl.textContent = "X's Turn";
  render();
}

modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    modeBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    mode = btn.dataset.mode;
    scores = { X: 0, O: 0 };
    resetRound();
  });
});

restartBtn.addEventListener("click", resetRound);

muteBtn.addEventListener("click", () => {
  const m = GameSound.toggleMute();
  muteBtn.dataset.muted = String(m);
  muteBtn.textContent = m ? "🔇" : "🔊";
});

GamePlatform.init().then((provider) => {
  // Hide back-to-hub link automatically when hosted on CrazyGames/Poki
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  render();
});