const boardEl = document.getElementById("board");
const boardWrap = document.getElementById("board-wrap");
const coachBanner = document.getElementById("coach-banner");
const scoreP1El = document.getElementById("score-p1");
const scoreP2El = document.getElementById("score-p2");
const p2LabelEl = document.getElementById("p2-label");
const actionBtn = document.getElementById("action-btn");
const muteBtn = document.getElementById("mute-btn");
const modeBtns = document.querySelectorAll(".mode-btn");

const SIZE = 11;
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

let mode = "bot"; // bot | pvp
let phase = "playing"; // idle | countdown | playing | over
let grid = [];
let turn = 1; // 1 = P1 (Cyan), 2 = P2/Bot (Coral)
let lastMove = null;
let winCells = [];
let scores = { 1: 0, 2: 0 };

function createEmptyGrid() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function inBounds(r, c) {
  return r >= 0 && r < SIZE && c >= 0 && c < SIZE;
}

function checkWin(r, c, player) {
  for (const [dr, dc] of DIRS) {
    const line = [[r, c]];
    for (let step = 1; step < 5; step++) {
      const nr = r + dr * step;
      const nc = c + dc * step;
      if (inBounds(nr, nc) && grid[nr][nc] === player) line.push([nr, nc]);
      else break;
    }
    for (let step = 1; step < 5; step++) {
      const nr = r - dr * step;
      const nc = c - dc * step;
      if (inBounds(nr, nc) && grid[nr][nc] === player) line.push([nr, nc]);
      else break;
    }
    if (line.length >= 5) return line;
  }
  return null;
}

function isBoardFull() {
  return grid.every((row) => row.every((cell) => cell !== 0));
}

function updateCoach() {
  if (phase === "idle") {
    GameFX.popBanner(coachBanner, 'PRESS "START 2P MATCH" TO BEGIN!', "info");
    return;
  }
  if (phase !== "playing") return;

  if (mode === "bot") {
    if (turn === 1) GameFX.popBanner(coachBanner, "YOUR TURN (CYAN) — CONNECT 5 IN A ROW!", "info");
    else GameFX.popBanner(coachBanner, "🤖 BOT IS THINKING...", "p2");
  } else {
    if (turn === 1) GameFX.popBanner(coachBanner, "PLAYER 1 (CYAN): TAP ANY EMPTY SQUARE!", "info");
    else GameFX.popBanner(coachBanner, "PLAYER 2 (CORAL): TAP ANY EMPTY SQUARE!", "p2");
  }
}

function render() {
  boardEl.classList.toggle("locked", phase === "idle" || phase === "countdown");
  boardEl.innerHTML = "";

  const winSet = new Set(winCells.map(([r, c]) => `${r},${c}`));

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      if (r === 5 && c === 5) cell.classList.add("star-point");

      const val = grid[r][c];
      if (val) {
        cell.classList.add("taken");
        const stone = document.createElement("div");
        stone.className = `stone ${val === 1 ? "p1" : "p2"}`;
        cell.appendChild(stone);
      }

      if (lastMove && lastMove[0] === r && lastMove[1] === c) {
        cell.classList.add("last-move");
      }
      if (winSet.has(`${r},${c}`)) {
        cell.classList.add("win-cell");
      }

      cell.addEventListener("click", (e) => handleCellClick(r, c, e.clientX, e.clientY));
      boardEl.appendChild(cell);
    }
  }

  scoreP1El.textContent = scores[1];
  scoreP2El.textContent = scores[2];
}

function placeStone(r, c, player, fxX = null, fxY = null) {
  grid[r][c] = player;
  lastMove = [r, c];
  GameSound.pop();
  render();

  const idx = r * SIZE + c;
  const cellEl = boardEl.children[idx];
  if (cellEl) {
    const rect = cellEl.getBoundingClientRect();
    const x = fxX ?? rect.left + rect.width / 2;
    const y = fxY ?? rect.top + rect.height / 2;
    GameFX.sparks(x, y, player === 1 ? "#38bdf8" : "#fb7185", 6);
  }

  const winningLine = checkWin(r, c, player);
  if (winningLine) {
    winCells = winningLine;
    phase = "over";
    scores[player]++;
    render();
    GameFX.shake(boardWrap);
    GamePlatform.gameplayStop();

    if (player === 1 || mode === "pvp") {
      const msg =
        mode === "pvp"
          ? `🏆 PLAYER ${player === 1 ? "1 (CYAN)" : "2 (CORAL)"} CONNECTS 5!`
          : "🏆 YOU BEAT THE BOT WITH 5-IN-A-ROW!";
      GameFX.popBanner(coachBanner, msg, "win");
      GameFX.confetti();
      GameSound.win();
      GamePlatform.happyTime();
    } else {
      GameFX.popBanner(coachBanner, "🤖 BOT CONNECTED 5! TRY AGAIN!", "lose");
      GameSound.fail();
    }

    actionBtn.textContent = mode === "pvp" ? "▶ Play Rematch" : "↻ Play Again";
    return true;
  }

  if (isBoardFull()) {
    phase = "over";
    GameFX.popBanner(coachBanner, "🤝 DRAW! BOARD IS FULL!", "info");
    GamePlatform.gameplayStop();
    actionBtn.textContent = "↻ New Round";
    return true;
  }

  turn = player === 1 ? 2 : 1;
  updateCoach();
  return false;
}

function handleCellClick(r, c, fxX, fxY) {
  if (phase !== "playing") return;
  if (mode === "bot" && turn === 2) return;
  if (grid[r][c] !== 0) return;

  const ended = placeStone(r, c, turn, fxX, fxY);
  if (!ended && mode === "bot" && turn === 2) {
    setTimeout(botMove, 360);
  }
}

/* --- SMART GOMOKU BOT AI --- */
function scoreLine(r, c, player) {
  let total = 0;
  for (const [dr, dc] of DIRS) {
    let count = 1;
    let openEnds = 0;

    // Forward
    let nr = r + dr, nc = c + dc;
    while (inBounds(nr, nc) && grid[nr][nc] === player) {
      count++;
      nr += dr;
      nc += dc;
    }
    if (inBounds(nr, nc) && grid[nr][nc] === 0) openEnds++;

    // Backward
    nr = r - dr;
    nc = c - dc;
    while (inBounds(nr, nc) && grid[nr][nc] === player) {
      count++;
      nr -= dr;
      nc -= dc;
    }
    if (inBounds(nr, nc) && grid[nr][nc] === 0) openEnds++;

    if (count >= 5) total += 100000;
    else if (count === 4 && openEnds === 2) total += 12000;
    else if (count === 4 && openEnds === 1) total += 2500;
    else if (count === 3 && openEnds === 2) total += 1800;
    else if (count === 3 && openEnds === 1) total += 250;
    else if (count === 2 && openEnds === 2) total += 120;
    else if (count === 2 && openEnds === 1) total += 25;
  }
  return total;
}

function botMove() {
  if (phase !== "playing" || turn !== 2) return;

  let bestScore = -1;
  let bestMoves = [];

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (grid[r][c] !== 0) continue;

      const attack = scoreLine(r, c, 2);
      const defend = scoreLine(r, c, 1) * 1.08; // Slightly prioritize blocking player wins
      const centerBonus = 10 - (Math.abs(r - 5) + Math.abs(c - 5));
      const score = attack + defend + centerBonus;

      if (score > bestScore) {
        bestScore = score;
        bestMoves = [[r, c]];
      } else if (score === bestScore) {
        bestMoves.push([r, c]);
      }
    }
  }

  if (bestMoves.length) {
    const [br, bc] = bestMoves[Math.floor(Math.random() * bestMoves.length)];
    placeStone(br, bc, 2);
  }
}

async function startOrReset() {
  if (phase === "countdown") return;

  if (phase === "over") {
    await GamePlatform.showMidgameAd(
      () => GameSound.setMuted(true),
      () => GameSound.setMuted(muteBtn.dataset.muted === "true")
    );
  }

  grid = createEmptyGrid();
  turn = 1;
  lastMove = null;
  winCells = [];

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
      updateCoach();
    });
  } else {
    phase = "playing";
    actionBtn.textContent = "↻ New Round";
    GamePlatform.gameplayStart();
    render();
    updateCoach();
  }
}

modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    modeBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    mode = btn.dataset.mode;
    scores = { 1: 0, 2: 0 };
    grid = createEmptyGrid();
    turn = 1;
    lastMove = null;
    winCells = [];
    p2LabelEl.textContent = mode === "bot" ? "Bot (Coral)" : "P2 (Coral)";

    if (mode === "pvp") {
      phase = "idle";
      actionBtn.textContent = "▶ Start 2P Match";
      render();
      updateCoach();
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