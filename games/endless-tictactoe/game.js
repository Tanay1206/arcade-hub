const boardEl = document.getElementById("board");
const boardWrap = document.getElementById("board-wrap");
const winLineEl = document.getElementById("win-line");
const coachBanner = document.getElementById("coach-banner");
const scoreXEl = document.getElementById("score-x");
const scoreOEl = document.getElementById("score-o");
const oLabelEl = document.getElementById("o-label");
const actionBtn = document.getElementById("action-btn");
const muteBtn = document.getElementById("mute-btn");
const modeBtns = document.querySelectorAll(".mode-btn");

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

// Centers of the 9 cells inside the 300x300 SVG viewBox
const CELL_CENTERS = [
  [50, 50], [150, 50], [250, 50],
  [50, 150], [150, 150], [250, 150],
  [50, 250], [150, 250], [250, 250]
];

let mode = "bot"; // "bot" | "pvp"
let queues = { X: [], O: [] };
let turn = "X";
let phase = "playing"; // "idle" | "countdown" | "playing" | "over"
let winCombo = null;
let scores = { X: 0, O: 0 };

function getBoardArray() {
  const arr = Array(9).fill(null);
  queues.X.forEach((i) => (arr[i] = "X"));
  queues.O.forEach((i) => (arr[i] = "O"));
  return arr;
}

function findWinCombo(player) {
  const set = new Set(queues[player]);
  return WIN_LINES.find((line) => line.every((idx) => set.has(idx))) || null;
}

function updateCoachPrompt() {
  if (phase === "idle") {
    GameFX.popBanner(coachBanner, 'PRESS "START 2P MATCH" FOR 3-2-1 COUNTDOWN!', "info");
    return;
  }
  if (phase !== "playing") return;

  const isX = turn === "X";
  const aboutToVanish = queues[turn].length === 3;

  if (mode === "bot" && !isX) {
    GameFX.popBanner(coachBanner, "🤖 BOT IS THINKING...", "o-turn");
    return;
  }

  if (aboutToVanish) {
    const label = isX ? "X" : "O";
    GameFX.popBanner(
      coachBanner,
      `⚠️ ${label}'S TURN — YOUR GLOWING ${label} VANISHES NEXT MOVE!`,
      "warn"
    );
  } else {
    const msg =
      mode === "pvp"
        ? isX
          ? "PLAYER 1 (X): TAP ANY EMPTY SQUARE!"
          : "PLAYER 2 (O): TAP ANY EMPTY SQUARE!"
        : "YOUR TURN (X): TAP ANY EMPTY SQUARE!";
    GameFX.popBanner(coachBanner, msg, isX ? "info" : "o-turn");
  }
}

function drawWinLine(combo, winner) {
  if (!combo) {
    winLineEl.classList.remove("show");
    return;
  }
  const [x1, y1] = CELL_CENTERS[combo[0]];
  const [x2, y2] = CELL_CENTERS[combo[2]];
  winLineEl.setAttribute("x1", x1);
  winLineEl.setAttribute("y1", y1);
  winLineEl.setAttribute("x2", x2);
  winLineEl.setAttribute("y2", y2);
  winLineEl.style.stroke = winner === "X" ? "#38bdf8" : "#fb7185";
  // Force reflow so dash animation plays
  void winLineEl.getBoundingClientRect();
  winLineEl.classList.add("show");
}

function render(justPlacedIdx = null) {
  const arr = getBoardArray();
  const fadingIdx = phase === "playing" && queues[turn].length === 3 ? queues[turn][0] : -1;

  boardEl.classList.toggle("locked", phase === "idle" || phase === "countdown");
  boardEl.innerHTML = "";

  arr.forEach((val, idx) => {
    const cell = document.createElement("div");
    cell.className = "cell";
    if (val) {
      cell.textContent = val;
      cell.classList.add("taken", val.toLowerCase());
    }
    if (idx === justPlacedIdx) cell.classList.add("pop-mark");
    if (idx === fadingIdx) cell.classList.add("fading");
    if (winCombo && winCombo.includes(idx)) cell.classList.add("win-cell");

    cell.addEventListener("click", (e) => handleMove(idx, e.clientX, e.clientY));
    boardEl.appendChild(cell);
  });

  scoreXEl.textContent = scores.X;
  scoreOEl.textContent = scores.O;
}

function placeMark(idx, player, fxX = null, fxY = null) {
  const q = queues[player];
  if (q.length === 3) q.shift();
  q.push(idx);

  GameSound.pop();
  render(idx);

  // Spawn neon sparks on the placed cell
  const cellEl = boardEl.children[idx];
  if (cellEl) {
    const rect = cellEl.getBoundingClientRect();
    const x = fxX ?? rect.left + rect.width / 2;
    const y = fxY ?? rect.top + rect.height / 2;
    GameFX.sparks(x, y, player === "X" ? "#38bdf8" : "#fb7185", 8);
  }

  const combo = findWinCombo(player);
  if (combo) {
    winCombo = combo;
    phase = "over";
    scores[player]++;
    render();
    drawWinLine(combo, player);
    GameFX.shake(boardWrap);
    GamePlatform.gameplayStop();

    if (player === "X" || mode === "pvp") {
      const winText =
        mode === "pvp"
          ? `🏆 PLAYER ${player === "X" ? "1 (X)" : "2 (O)"} WINS!`
          : "🏆 YOU BEAT THE BOT!";
      GameFX.popBanner(coachBanner, winText, "win");
      GameFX.confetti();
      GameSound.win();
      GamePlatform.happyTime();
    } else {
      GameFX.popBanner(coachBanner, "🤖 BOT WINS! TRY AGAIN!", "lose");
      GameSound.fail();
    }

    actionBtn.textContent = mode === "pvp" ? "▶ Play Rematch (3-2-1)" : "↻ Play Again";
    return true;
  }

  turn = player === "X" ? "O" : "X";
  render();
  updateCoachPrompt();
  return false;
}

function handleMove(idx, fxX, fxY) {
  if (phase !== "playing") return;
  if (mode === "bot" && turn === "O") return;

  const arr = getBoardArray();
  if (arr[idx]) return;

  const ended = placeMark(idx, turn, fxX, fxY);
  if (!ended && mode === "bot" && turn === "O") {
    setTimeout(botMove, 420);
  }
}

function simulateWin(player, candidateIdx) {
  const next = [...queues[player]];
  if (next.length === 3) next.shift();
  next.push(candidateIdx);
  const set = new Set(next);
  return WIN_LINES.some((line) => line.every((i) => set.has(i)));
}

function botMove() {
  if (phase !== "playing" || turn !== "O") return;
  const arr = getBoardArray();
  const empty = arr.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  if (!empty.length) return;

  // 1. Take immediate win
  for (const idx of empty) {
    if (simulateWin("O", idx)) return placeMark(idx, "O");
  }
  // 2. Block player's immediate win
  for (const idx of empty) {
    if (simulateWin("X", idx)) return placeMark(idx, "O");
  }
  // 3. Prefer center, then corners
  if (empty.includes(4)) return placeMark(4, "O");
  const corners = [0, 2, 6, 8].filter((c) => empty.includes(c));
  const pick = corners.length
    ? corners[Math.floor(Math.random() * corners.length)]
    : empty[Math.floor(Math.random() * empty.length)];
  placeMark(pick, "O");
}

async function startOrReset() {
  if (phase === "countdown") return;

  if (phase === "over") {
    await GamePlatform.showMidgameAd(
      () => GameSound.setMuted(true),
      () => GameSound.setMuted(muteBtn.dataset.muted === "true")
    );
  }

  queues = { X: [], O: [] };
  turn = "X";
  winCombo = null;
  winLineEl.classList.remove("show");

  if (mode === "pvp") {
    phase = "countdown";
    actionBtn.disabled = true;
    render();
    GameFX.popBanner(coachBanner, "GET READY PLAYERS...", "info");
    GameFX.countdown(() => {
      phase = "playing";
      actionBtn.disabled = false;
      actionBtn.textContent = "↻ Restart 2P Match";
      GamePlatform.gameplayStart();
      render();
      updateCoachPrompt();
    });
  } else {
    phase = "playing";
    actionBtn.textContent = "↻ New Round";
    GamePlatform.gameplayStart();
    render();
    updateCoachPrompt();
  }
}

modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    modeBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    mode = btn.dataset.mode;
    scores = { X: 0, O: 0 };
    queues = { X: [], O: [] };
    turn = "X";
    winCombo = null;
    winLineEl.classList.remove("show");
    oLabelEl.textContent = mode === "bot" ? "O (Bot)" : "O (P2)";

    if (mode === "pvp") {
      phase = "idle";
      actionBtn.textContent = "▶ Start 2P Match (3-2-1)";
      render();
      updateCoachPrompt();
    } else {
      startOrReset();
    }
  });
});

actionBtn.addEventListener("click", startOrReset);

muteBtn.addEventListener("click", () => {
  const m = GameSound.toggleMute();
  muteBtn.dataset.muted = String(m);
  muteBtn.textContent = m ? "🔇" : "🔊";
});

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  startOrReset();
});