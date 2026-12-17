const ropeEl = document.getElementById("rope");
const statusEl = document.getElementById("status");
const scoreP1El = document.getElementById("score-p1");
const scoreP2El = document.getElementById("score-p2");
const p2LabelEl = document.getElementById("p2-label");
const padP1 = document.getElementById("pad-p1");
const padP2 = document.getElementById("pad-p2");
const padP2Name = document.getElementById("pad-p2-name");
const padP2Key = document.getElementById("pad-p2-key");
const cpsP1El = document.getElementById("cps-p1");
const cpsP2El = document.getElementById("cps-p2");
const restartBtn = document.getElementById("restart-btn");
const muteBtn = document.getElementById("mute-btn");
const modeBtns = document.querySelectorAll(".mode-btn");

const WIN_LIMIT = 100; // -100 = P1 wins, +100 = P2 wins
const PULL_STEP = 6.5;

let mode = "pvp"; // pvp | bot-easy | bot-pro
let pos = 0;
let taps = { p1: 0, p2: 0 };
let scores = { p1: 0, p2: 0 };
let active = false;
let gameOver = false;
let botTimer = null;

function updateVisuals() {
  // Map -100..100 to -36%..+36% horizontal shift so knot hits the win zones cleanly
  const pct = (pos / WIN_LIMIT) * 36;
  ropeEl.style.transform = `translateX(${pct}%)`;
  cpsP1El.textContent = `${taps.p1} taps`;
  cpsP2El.textContent = `${taps.p2} taps`;
  scoreP1El.textContent = scores.p1;
  scoreP2El.textContent = scores.p2;
}

function flashPad(padEl) {
  padEl.classList.add("hit");
  setTimeout(() => padEl.classList.remove("hit"), 70);
}

function startBot() {
  stopBot();
  if (mode === "pvp") return;
  const intervalMs = mode === "bot-pro" ? 135 : 225;
  botTimer = setInterval(() => {
    if (!active || gameOver) return;
    // Slight human-like jitter
    if (Math.random() < 0.85) pull("p2", true);
  }, intervalMs);
}

function stopBot() {
  if (botTimer) {
    clearInterval(botTimer);
    botTimer = null;
  }
}

function pull(player, isBot = false) {
  if (gameOver) return;
  if (player === "p2" && mode !== "pvp" && !isBot) return;

  if (!active) {
    active = true;
    statusEl.textContent = "PULL!! 🔥";
    GamePlatform.gameplayStart();
    if (mode !== "pvp") startBot();
  }

  if (player === "p1") {
    pos -= PULL_STEP;
    taps.p1++;
    flashPad(padP1);
    GameSound.click();
  } else {
    pos += PULL_STEP;
    taps.p2++;
    flashPad(padP2);
    if (!isBot) GameSound.pop();
  }

  if (pos <= -WIN_LIMIT) {
    pos = -WIN_LIMIT;
    finishRound("p1");
  } else if (pos >= WIN_LIMIT) {
    pos = WIN_LIMIT;
    finishRound("p2");
  }

  updateVisuals();
}

function finishRound(winner) {
  gameOver = true;
  active = false;
  stopBot();
  scores[winner]++;

  if (winner === "p1") {
    statusEl.textContent = "🏆 Player 1 Wins!";
    GameSound.win();
    GamePlatform.happyTime();
  } else {
    statusEl.textContent = mode === "pvp" ? "🏆 Player 2 Wins!" : "🤖 Bot Wins!";
    if (mode === "pvp") GameSound.win();
    else GameSound.fail();
  }
  GamePlatform.gameplayStop();
  updateVisuals();
}

async function resetRound() {
  stopBot();
  if (gameOver) {
    await GamePlatform.showMidgameAd(
      () => GameSound.setMuted(true),
      () => GameSound.setMuted(muteBtn.dataset.muted === "true")
    );
  }
  pos = 0;
  taps = { p1: 0, p2: 0 };
  active = false;
  gameOver = false;
  statusEl.textContent = "Tap to Start!";
  updateVisuals();
}

function applyModeUI() {
  const isBot = mode !== "pvp";
  p2LabelEl.textContent = isBot ? (mode === "bot-pro" ? "Pro Bot" : "Easy Bot") : "P2 (Pink)";
  padP2Name.textContent = isBot ? (mode === "bot-pro" ? "PRO BOT" : "EASY BOT") : "PLAYER 2";
  padP2Key.textContent = isBot ? "Auto-Pulling..." : "TAP or Press [L]";
  padP2.classList.toggle("bot-locked", isBot);
}

// Pointer events (supports rapid multi-touch on phones!)
padP1.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  pull("p1");
});

padP2.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  pull("p2");
});

// Keyboard events (A vs L, no hold-repeat cheating)
window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === "a") pull("p1");
  if (k === "l") pull("p2");
  if (k === " " && gameOver) resetRound();
});

modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    modeBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    mode = btn.dataset.mode;
    scores = { p1: 0, p2: 0 };
    applyModeUI();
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
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  applyModeUI();
  updateVisuals();
});