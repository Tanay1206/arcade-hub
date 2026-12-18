const boardEl = document.getElementById("board");
const boardWrap = document.getElementById("board-wrap");
const coachBanner = document.getElementById("coach-banner");
const blackLabelEl = document.getElementById("black-label");
const capByWhiteEl = document.getElementById("cap-by-white");
const capByBlackEl = document.getElementById("cap-by-black");
const clockWEl = document.getElementById("clock-w");
const clockBEl = document.getElementById("clock-b");
const timeBtns = document.querySelectorAll(".time-btn");
const customTimerRow = document.getElementById("custom-timer-row");
const customMinInput = document.getElementById("custom-min-input");
const applyCustomBtn = document.getElementById("apply-custom-btn");
const undoBtn = document.getElementById("undo-btn");
const actionBtn = document.getElementById("action-btn");
const muteBtn = document.getElementById("mute-btn");
const modeBtns = document.querySelectorAll(".mode-btn");

const SYMBOLS = {
  wK: "♔", wQ: "♕", wR: "♖", wB: "♗", wN: "♘", wP: "♙",
  bK: "♚", bQ: "♛", bR: "♜", bB: "♝", bN: "♞", bP: "♟"
};

const PIECE_VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };

let mode = "bot"; // bot | pvp
let phase = "playing"; // idle | countdown | playing | over
let board = [];
let turn = "w"; // "w" | "b"
let selected = null;
let legalMoves = [];
let lastMove = null;
let castling = { wK: true, wQ: true, bK: true, bQ: true };
let captured = { w: [], b: [] };
let history = [];

// Timer state (0 = unlimited)
let timerMinutes = 10;
let timeLeft = { w: 600, b: 600 }; // in seconds
let clockStarted = false;
let lastTickMs = 0;
let clockInterval = null;

function createInitialBoard() {
  return [
    ["bR", "bN", "bB", "bQ", "bK", "bB", "bN", "bR"],
    ["bP", "bP", "bP", "bP", "bP", "bP", "bP", "bP"],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    ["wP", "wP", "wP", "wP", "wP", "wP", "wP", "wP"],
    ["wR", "wN", "wB", "wQ", "wK", "wB", "wN", "wR"]
  ];
}

function cloneBoard(b) {
  return b.map((row) => [...row]);
}

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

/* --- CHESS CLOCK ENGINE --- */
function formatClock(sec) {
  if (timerMinutes === 0) return "∞";
  const clamped = Math.max(0, Math.ceil(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function updateClockUI() {
  clockWEl.textContent = formatClock(timeLeft.w);
  clockBEl.textContent = formatClock(timeLeft.b);

  const active = phase === "playing" && timerMinutes > 0;
  clockWEl.classList.toggle("active-clock", active && turn === "w");
  clockBEl.classList.toggle("active-clock", active && turn === "b");
  clockWEl.classList.toggle("low-time", active && timeLeft.w <= 30);
  clockBEl.classList.toggle("low-time", active && timeLeft.b <= 30);
}

function stopClock() {
  if (clockInterval) {
    clearInterval(clockInterval);
    clockInterval = null;
  }
}

function resetClocks() {
  stopClock();
  clockStarted = false;
  timeLeft = { w: timerMinutes * 60, b: timerMinutes * 60 };
  updateClockUI();
}

function ensureClockRunning() {
  if (timerMinutes === 0 || clockInterval) return;
  clockStarted = true;
  lastTickMs = performance.now();
  clockInterval = setInterval(() => {
    if (phase !== "playing" || timerMinutes === 0) {
      stopClock();
      return;
    }
    const now = performance.now();
    const dt = (now - lastTickMs) / 1000;
    lastTickMs = now;

    timeLeft[turn] -= dt;
    if (timeLeft[turn] <= 0) {
      timeLeft[turn] = 0;
      updateClockUI();
      handleTimeOut(turn);
      return;
    }
    updateClockUI();
  }, 200);
}

function handleTimeOut(loserColor) {
  stopClock();
  phase = "over";
  selected = null;
  legalMoves = [];
  render();
  GameFX.shake(boardWrap);
  GamePlatform.gameplayStop();
  actionBtn.textContent = mode === "pvp" ? "▶ Play Rematch" : "↻ Play Again";

  const winnerColor = loserColor === "w" ? "b" : "w";
  if (winnerColor === "w" || mode === "pvp") {
    const msg =
      mode === "pvp"
        ? `⏱️ TIME'S UP! ${winnerColor === "w" ? "WHITE" : "BLACK"} WINS ON TIME!`
        : "⏱️ BOT RAN OUT OF TIME! YOU WIN!";
    GameFX.popBanner(coachBanner, msg, "win");
    GameFX.confetti();
    GameSound.win();
    GamePlatform.happyTime();
  } else {
    GameFX.popBanner(coachBanner, "⏱️ TIME'S UP! BOT WINS ON TIME!", "lose");
    GameSound.fail();
  }
}

/* --- CHESS RULES ENGINE --- */
function findKing(b, color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (b[r][c] === `${color}K`) return [r, c];
    }
  }
  return null;
}

function isSquareAttacked(b, tr, tc, byColor) {
  const pDir = byColor === "w" ? 1 : -1;
  for (const dc of [-1, 1]) {
    const r = tr + pDir, c = tc + dc;
    if (inBounds(r, c) && b[r][c] === `${byColor}P`) return true;
  }
  const kOffsets = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  for (const [dr, dc] of kOffsets) {
    const r = tr + dr, c = tc + dc;
    if (inBounds(r, c) && b[r][c] === `${byColor}N`) return true;
  }
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const r = tr + dr, c = tc + dc;
      if (inBounds(r, c) && b[r][c] === `${byColor}K`) return true;
    }
  }
  for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    let r = tr + dr, c = tc + dc;
    while (inBounds(r, c)) {
      const p = b[r][c];
      if (p) {
        if (p[0] === byColor && (p[1] === "R" || p[1] === "Q")) return true;
        break;
      }
      r += dr; c += dc;
    }
  }
  for (const [dr, dc] of [[1,1],[1,-1],[-1,1],[-1,-1]]) {
    let r = tr + dr, c = tc + dc;
    while (inBounds(r, c)) {
      const p = b[r][c];
      if (p) {
        if (p[0] === byColor && (p[1] === "B" || p[1] === "Q")) return true;
        break;
      }
      r += dr; c += dc;
    }
  }
  return false;
}

function isInCheck(b, color) {
  const king = findKing(b, color);
  if (!king) return false;
  return isSquareAttacked(b, king[0], king[1], color === "w" ? "b" : "w");
}

function applyMoveOnBoard(b, move) {
  const nb = cloneBoard(b);
  const piece = nb[move.fr][move.fc];
  nb[move.fr][move.fc] = null;
  nb[move.tr][move.tc] = move.promote ? `${piece[0]}Q` : piece;

  if (move.castle === "K") {
    nb[move.tr][5] = nb[move.tr][7];
    nb[move.tr][7] = null;
  } else if (move.castle === "Q") {
    nb[move.tr][3] = nb[move.tr][0];
    nb[move.tr][0] = null;
  }
  return nb;
}

function getPseudoMoves(b, r, c, castleRights) {
  const piece = b[r][c];
  if (!piece) return [];
  const color = piece[0];
  const type = piece[1];
  const opp = color === "w" ? "b" : "w";
  const moves = [];

  if (type === "P") {
    const dir = color === "w" ? -1 : 1;
    const startRow = color === "w" ? 6 : 1;
    const promoRow = color === "w" ? 0 : 7;

    if (inBounds(r + dir, c) && !b[r + dir][c]) {
      moves.push({ fr: r, fc: c, tr: r + dir, tc: c, promote: r + dir === promoRow });
      if (r === startRow && !b[r + dir * 2][c]) {
        moves.push({ fr: r, fc: c, tr: r + dir * 2, tc: c });
      }
    }
    for (const dc of [-1, 1]) {
      const nr = r + dir, nc = c + dc;
      if (inBounds(nr, nc) && b[nr][nc] && b[nr][nc][0] === opp) {
        moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: true, promote: nr === promoRow });
      }
    }
  } else if (type === "N") {
    const offsets = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (const [dr, dc] of offsets) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc) && (!b[nr][nc] || b[nr][nc][0] === opp)) {
        moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: Boolean(b[nr][nc]) });
      }
    }
  } else if (type === "B" || type === "R" || type === "Q") {
    const dirs = [];
    if (type !== "B") dirs.push([1,0],[-1,0],[0,1],[0,-1]);
    if (type !== "R") dirs.push([1,1],[1,-1],[-1,1],[-1,-1]);
    for (const [dr, dc] of dirs) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        if (!b[nr][nc]) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        } else {
          if (b[nr][nc][0] === opp) moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: true });
          break;
        }
        nr += dr; nc += dc;
      }
    }
  } else if (type === "K") {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr, nc = c + dc;
        if (inBounds(nr, nc) && (!b[nr][nc] || b[nr][nc][0] === opp)) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: Boolean(b[nr][nc]) });
        }
      }
    }
    const row = color === "w" ? 7 : 0;
    if (r === row && c === 4 && !isInCheck(b, color)) {
      if (castleRights[`${color}K`] && !b[row][5] && !b[row][6] && b[row][7] === `${color}R`) {
        if (!isSquareAttacked(b, row, 5, opp) && !isSquareAttacked(b, row, 6, opp)) {
          moves.push({ fr: row, fc: 4, tr: row, tc: 6, castle: "K" });
        }
      }
      if (castleRights[`${color}Q`] && !b[row][3] && !b[row][2] && !b[row][1] && b[row][0] === `${color}R`) {
        if (!isSquareAttacked(b, row, 3, opp) && !isSquareAttacked(b, row, 2, opp)) {
          moves.push({ fr: row, fc: 4, tr: row, tc: 2, castle: "Q" });
        }
      }
    }
  }
  return moves;
}

function getLegalMovesForSquare(b, r, c, castleRights) {
  const piece = b[r][c];
  if (!piece) return [];
  const color = piece[0];
  return getPseudoMoves(b, r, c, castleRights).filter((m) => !isInCheck(applyMoveOnBoard(b, m), color));
}

function getAllLegalMoves(b, color, castleRights) {
  const all = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (b[r][c] && b[r][c][0] === color) {
        all.push(...getLegalMovesForSquare(b, r, c, castleRights));
      }
    }
  }
  return all;
}

/* --- SMART BOT AI --- */
function evaluateBoard(b) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (!p) continue;
      const centerBonus = (3.5 - Math.abs(c - 3.5)) * 4 + (3.5 - Math.abs(r - 3.5)) * 4;
      const val = PIECE_VAL[p[1]] + (p[1] !== "K" ? centerBonus : 0);
      score += p[0] === "b" ? val : -val;
    }
  }
  return score;
}

function minimax(b, depth, alpha, beta, isBotTurn) {
  const color = isBotTurn ? "b" : "w";
  const moves = getAllLegalMoves(b, color, { wK: false, wQ: false, bK: false, bQ: false });

  if (moves.length === 0) {
    if (isInCheck(b, color)) return isBotTurn ? -99999 - depth : 99999 + depth;
    return 0;
  }
  if (depth === 0) return evaluateBoard(b);

  moves.sort((a, bMove) => (bMove.capture ? 1 : 0) - (a.capture ? 1 : 0));

  if (isBotTurn) {
    let best = -Infinity;
    for (const m of moves) {
      const val = minimax(applyMoveOnBoard(b, m), depth - 1, alpha, beta, false);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      const val = minimax(applyMoveOnBoard(b, m), depth - 1, alpha, beta, true);
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

function botMove() {
  if (phase !== "playing" || turn !== "b") return;
  const moves = getAllLegalMoves(board, "b", castling);
  if (!moves.length) return;

  let bestScore = -Infinity;
  let bestMoves = [];

  for (const m of moves) {
    const nb = applyMoveOnBoard(board, m);
    const val = minimax(nb, 1, -Infinity, Infinity, false);
    if (val > bestScore) {
      bestScore = val;
      bestMoves = [m];
    } else if (val === bestScore) {
      bestMoves.push(m);
    }
  }

  const pick = bestMoves[Math.floor(Math.random() * bestMoves.length)];
  executeMove(pick);
}

/* --- GAME FLOW & UI --- */
function updateCoach() {
  if (phase === "idle") {
    GameFX.popBanner(coachBanner, 'PRESS "START 2P MATCH" TO BEGIN!', "info");
    return;
  }
  if (phase !== "playing") return;

  const check = isInCheck(board, turn);
  if (check) {
    const who = turn === "w" ? "WHITE" : (mode === "bot" ? "BOT" : "BLACK");
    GameFX.popBanner(coachBanner, `⚠️ CHECK! ${who} MUST PROTECT THE KING!`, "warn");
    return;
  }

  if (mode === "bot") {
    if (turn === "w") GameFX.popBanner(coachBanner, "YOUR TURN (WHITE) — TAP A PIECE TO MOVE!", "info");
    else GameFX.popBanner(coachBanner, "🤖 BOT IS THINKING...", "p2");
  } else {
    if (turn === "w") GameFX.popBanner(coachBanner, "WHITE'S TURN — TAP A WHITE PIECE!", "info");
    else GameFX.popBanner(coachBanner, "BLACK'S TURN — TAP A CORAL PIECE!", "p2");
  }
}

function render() {
  boardEl.classList.toggle("locked", phase === "idle" || phase === "countdown");
  boardEl.innerHTML = "";

  const kingInCheck = phase === "playing" && isInCheck(board, turn) ? findKing(board, turn) : null;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = document.createElement("div");
      sq.className = `sq ${(r + c) % 2 === 0 ? "light" : "dark"}`;

      if (selected && selected[0] === r && selected[1] === c) sq.classList.add("selected");
      if (lastMove && ((lastMove.fr === r && lastMove.fc === c) || (lastMove.tr === r && lastMove.tc === c))) {
        sq.classList.add("last-move");
      }
      if (kingInCheck && kingInCheck[0] === r && kingInCheck[1] === c) {
        sq.classList.add("in-check");
      }

      const moveMatch = legalMoves.find((m) => m.tr === r && m.tc === c);
      if (moveMatch) {
        sq.classList.add(moveMatch.capture ? "legal-capture" : "legal-move");
      }

      const p = board[r][c];
      if (p) {
        const span = document.createElement("span");
        span.className = `piece ${p[0]}`;
        span.textContent = SYMBOLS[p];
        sq.appendChild(span);
      }

      sq.addEventListener("click", () => handleSquareClick(r, c));
      boardEl.appendChild(sq);
    }
  }

  capByWhiteEl.textContent = captured.w.map((p) => SYMBOLS[p]).join("");
  capByBlackEl.textContent = captured.b.map((p) => SYMBOLS[p]).join("");
  undoBtn.disabled = history.length === 0 || phase !== "playing";
  updateClockUI();
}

function executeMove(move) {
  // Start chess clock on the first move of the match
  if (!clockStarted && timerMinutes > 0) ensureClockRunning();

  history.push({
    board: cloneBoard(board),
    turn,
    castling: { ...castling },
    lastMove,
    captured: { w: [...captured.w], b: [...captured.b] }
  });

  const movingPiece = board[move.fr][move.fc];
  const targetPiece = board[move.tr][move.tc];

  if (targetPiece) captured[movingPiece[0]].push(targetPiece);

  if (movingPiece === "wK") { castling.wK = false; castling.wQ = false; }
  if (movingPiece === "bK") { castling.bK = false; castling.bQ = false; }
  if (move.fr === 7 && move.fc === 0) castling.wQ = false;
  if (move.fr === 7 && move.fc === 7) castling.wK = false;
  if (move.fr === 0 && move.fc === 0) castling.bQ = false;
  if (move.fr === 0 && move.fc === 7) castling.bK = false;

  board = applyMoveOnBoard(board, move);
  lastMove = move;
  selected = null;
  legalMoves = [];

  const sqEl = boardEl.children[move.tr * 8 + move.tc];
  const rect = sqEl?.getBoundingClientRect();
  const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;

  if (move.promote) {
    GameSound.merge(512);
    GameFX.sparks(cx, cy, "#facc15", 10);
    GameFX.floatText(cx, cy - 12, "QUEEN! 👑", "#facc15");
  } else if (targetPiece) {
    GameSound.pull();
    GameFX.sparks(cx, cy, movingPiece[0] === "w" ? "#38bdf8" : "#fb7185", 8);
  } else {
    GameSound.click();
  }

  turn = turn === "w" ? "b" : "w";
  lastTickMs = performance.now();
  render();

  const nextMoves = getAllLegalMoves(board, turn, castling);
  const inCheck = isInCheck(board, turn);

  if (nextMoves.length === 0) {
    stopClock();
    phase = "over";
    GamePlatform.gameplayStop();
    actionBtn.textContent = mode === "pvp" ? "▶ Play Rematch" : "↻ Play Again";

    if (inCheck) {
      const winner = turn === "w" ? "b" : "w";
      GameFX.shake(boardWrap);
      if (winner === "w" || mode === "pvp") {
        const msg = mode === "pvp"
          ? `🏆 CHECKMATE! ${winner === "w" ? "WHITE" : "BLACK"} WINS!`
          : "🏆 CHECKMATE! YOU BEAT THE BOT!";
        GameFX.popBanner(coachBanner, msg, "win");
        GameFX.confetti();
        GameSound.win();
        GamePlatform.happyTime();
      } else {
        GameFX.popBanner(coachBanner, "🤖 CHECKMATE! BOT WINS!", "lose");
        GameSound.fail();
      }
    } else {
      GameFX.popBanner(coachBanner, "🤝 STALEMATE! IT'S A DRAW!", "warn");
      GameSound.pop();
    }
    return;
  }

  if (inCheck) {
    GameFX.shake(boardWrap);
    GameSound.pop();
  }

  updateCoach();

  if (mode === "bot" && turn === "b") {
    setTimeout(botMove, 320);
  }
}

function handleSquareClick(r, c) {
  if (phase !== "playing") return;
  if (mode === "bot" && turn === "b") return;

  const move = legalMoves.find((m) => m.tr === r && m.tc === c);
  if (move) {
    executeMove(move);
    return;
  }

  const piece = board[r][c];
  if (piece && piece[0] === turn) {
    selected = [r, c];
    legalMoves = getLegalMovesForSquare(board, r, c, castling);
    GameSound.click();
    render();
  } else {
    selected = null;
    legalMoves = [];
    render();
  }
}

undoBtn.addEventListener("click", () => {
  if (!history.length || phase !== "playing") return;
  const steps = mode === "bot" && turn === "w" && history.length >= 2 ? 2 : 1;
  let snap = null;
  for (let i = 0; i < steps; i++) snap = history.pop();
  if (!snap) return;

  board = snap.board;
  turn = snap.turn;
  castling = snap.castling;
  lastMove = snap.lastMove;
  captured = snap.captured;
  selected = null;
  legalMoves = [];
  GameSound.click();
  render();
  updateCoach();
});

async function startOrReset() {
  if (phase === "countdown") return;

  if (phase === "over") {
    await GamePlatform.showMidgameAd(
      () => GameSound.setMuted(true),
      () => GameSound.setMuted(muteBtn.dataset.muted === "true")
    );
  }

  board = createInitialBoard();
  turn = "w";
  selected = null;
  legalMoves = [];
  lastMove = null;
  castling = { wK: true, wQ: true, bK: true, bQ: true };
  captured = { w: [], b: [] };
  history = [];
  resetClocks();

  if (mode === "pvp") {
    phase = "countdown";
    actionBtn.disabled = true;
    render();
    GameFX.popBanner(coachBanner, "GET READY PLAYERS...", "info");
    GameFX.countdown(() => {
      phase = "playing";
      actionBtn.disabled = false;
      actionBtn.textContent = "↻ Restart Match";
      GamePlatform.gameplayStart();
      if (timerMinutes > 0) ensureClockRunning();
      render();
      updateCoach();
    });
  } else {
    phase = "playing";
    actionBtn.textContent = "↻ New Game";
    GamePlatform.gameplayStart();
    render();
    updateCoach();
  }
}

/* --- TIMER PRESET BUTTONS --- */
function selectTimerMinutes(mins) {
  timerMinutes = mins;
  resetClocks();
  if (phase === "playing" && history.length === 0) {
    GameFX.popBanner(
      coachBanner,
      mins === 0 ? "TIMER OFF — UNLIMITED TIME!" : `⏱️ TIMER SET TO ${mins} MIN PER PLAYER!`,
      "info"
    );
  } else {
    startOrReset();
  }
}

timeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    timeBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    GameSound.click();

    if (btn.dataset.min === "custom") {
      customTimerRow.classList.remove("hidden");
      customMinInput.focus();
    } else {
      customTimerRow.classList.add("hidden");
      selectTimerMinutes(Number(btn.dataset.min));
    }
  });
});

applyCustomBtn.addEventListener("click", () => {
  const val = Math.max(1, Math.min(180, Math.floor(Number(customMinInput.value) || 15)));
  customMinInput.value = val;
  GameSound.click();
  selectTimerMinutes(val);
});

modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    modeBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    mode = btn.dataset.mode;
    blackLabelEl.textContent = mode === "bot" ? "Black (Bot)" : "Black (P2)";
    board = createInitialBoard();
    turn = "w";
    selected = null;
    legalMoves = [];
    lastMove = null;
    captured = { w: [], b: [] };
    history = [];
    resetClocks();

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