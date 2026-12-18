const tugRig = document.getElementById("tug-rig");
const arenaEl = document.getElementById("arena");
const pullerP1 = document.getElementById("puller-p1");
const pullerP2 = document.getElementById("puller-p2");
const coachBanner = document.getElementById("coach-banner");
const scoreP1El = document.getElementById("score-p1");
const scoreP2El = document.getElementById("score-p2");
const p2LabelEl = document.getElementById("p2-label");
const padP1 = document.getElementById("pad-p1");
const padP2 = document.getElementById("pad-p2");
const padP2Name = document.getElementById("pad-p2-name");
const padP2Key = document.getElementById("pad-p2-key");
const cpsP1El = document.getElementById("cps-p1");
const cpsP2El = document.getElementById("cps-p2");
const startBtn = document.getElementById("start-btn");
const muteBtn = document.getElementById("mute-btn");
const tabletopBtn = document.getElementById("tabletop-btn");
const modeBtns = document.querySelectorAll(".mode-btn");

const WIN_LIMIT = 100;
const PULL_STEP = 6.5;

let mode = "pvp"; // pvp | bot-easy | bot-pro
let pos = 0;
let taps = { p1: 0, p2: 0 };
let scores = { p1: 0, p2: 0 };
let phase = "idle"; // idle | countdown | playing | over
let botTimer = null;

function updateVisuals() {
  const pct = (pos / WIN_LIMIT) * 34;
  tugRig.style.transform = `translateX(${pct}%)`;
  cpsP1El.textContent = `${taps.p1} taps`;
  cpsP2El.textContent = `${taps.p2} taps`;
  scoreP1El.textContent = scores.p1;
  scoreP2El.textContent = scores.p2;
}

function setPadsLocked(locked) {
  padP1.classList.toggle("locked", locked);
  if (mode === "pvp") padP2.classList.toggle("locked", locked);
}

function animatePuller(el) {
  el.classList.add("tugging");
  setTimeout(() => el.classList.remove("tugging"), 95);
}

function flashPad(padEl, color, fxX, fxY) {
  padEl.classList.add("hit");
  setTimeout(() => padEl.classList.remove("hit"), 75);

  const rect = padEl.getBoundingClientRect();
  const x = fxX ?? rect.left + rect.width / 2;
  const y = fxY ?? rect.top + rect.height / 2;
  GameFX.sparks(x, y, color, 6);
}

function startBot() {
  stopBot();
  if (mode === "pvp") return;
  const intervalMs = mode === "bot-pro" ? 138 : 225;
  botTimer = setInterval(() => {
    if (phase !== "playing") return;
    if (Math.random() < 0.86) pull("p2", true);
  }, intervalMs);
}

function stopBot() {
  if (botTimer) {
    clearInterval(botTimer);
    botTimer = null;
  }
}

async function startMatch() {
  if (phase === "countdown") return;
  stopBot();

  if (phase === "over") {
    await GamePlatform.showMidgameAd(
      () => GameSound.setMuted(true),
      () => GameSound.setMuted(muteBtn.dataset.muted === "true")
    );
  }

  pos = 0;
  taps = { p1: 0, p2: 0 };
  phase = "countdown";
  pullerP1.classList.remove("winner", "loser");
  pullerP2.classList.remove("winner", "loser");
  setPadsLocked(true);
  startBtn.disabled = true;
  updateVisuals();

  GameFX.popBanner(coachBanner, "GET READY ON YOUR KEYS / PADS...", "info");

  GameFX.countdown(() => {
    phase = "playing";
    setPadsLocked(false);
    startBtn.disabled = false;
    startBtn.textContent = "↻ Restart Match";
    const msg =
      mode === "pvp"
        ? "GO!! MASH [A] vs [L] OR TAP FAST!"
        : "GO!! MASH [A] OR TAP BLUE PAD TO BEAT THE BOT!";
    GameFX.popBanner(coachBanner, msg, "go");
    GamePlatform.gameplayStart();
    if (mode !== "pvp") startBot();
  });
}

function pull(player, isBot = false, fxX = null, fxY = null) {
  if (phase !== "playing") return;
  if (player === "p2" && mode !== "pvp" && !isBot) return;

  if (player === "p1") {
    pos -= PULL_STEP;
    taps.p1++;
    animatePuller(pullerP1);
    flashPad(padP1, "#38bdf8", fxX, fxY);
    GameSound.pull();
    if (taps.p1 % 4 === 0) {
      const r = pullerP1.getBoundingClientRect();
      GameFX.floatText(r.left + r.width / 2, r.top, "PULL!", "#38bdf8");
    }
  } else {
    pos += PULL_STEP;
    taps.p2++;
    animatePuller(pullerP2);
    if (!isBot) {
      flashPad(padP2, "#fb7185", fxX, fxY);
      GameSound.pull();
      if (taps.p2 % 4 === 0) {
        const r = pullerP2.getBoundingClientRect();
        GameFX.floatText(r.left + r.width / 2, r.top, "PULL!", "#fb7185");
      }
    }
  }

  GameFX.shake(arenaEl);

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
  phase = "over";
  stopBot();
  setPadsLocked(true);
  scores[winner]++;
  startBtn.textContent = "▶ Play Rematch";

  if (winner === "p1") {
    pullerP1.classList.add("winner");
    pullerP2.classList.add("loser");
    GameFX.popBanner(coachBanner, "🏆 PLAYER 1 WINS THE TUG-OF-WAR!", "win");
    GameFX.confetti();
    GameSound.win();
    GamePlatform.happyTime();
  } else {
    pullerP2.classList.add("winner");
    pullerP1.classList.add("loser");
    if (mode === "pvp") {
      GameFX.popBanner(coachBanner, "🏆 PLAYER 2 WINS THE TUG-OF-WAR!", "win");
      GameFX.confetti();
      GameSound.win();
      GamePlatform.happyTime();
    } else {
      GameFX.popBanner(coachBanner, "🤖 BOT WINS! TAP FASTER NEXT ROUND!", "lose");
      GameSound.fail();
    }
  }

  GamePlatform.gameplayStop();
  updateVisuals();
}

function applyModeUI() {
  const isBot = mode !== "pvp";
  p2LabelEl.textContent = isBot ? (mode === "bot-pro" ? "Pro Bot" : "Easy Bot") : "P2 (Pink)";
  padP2Name.textContent = isBot ? (mode === "bot-pro" ? "PRO BOT" : "EASY BOT") : "PLAYER 2";
  padP2Key.textContent = isBot ? "Auto-Pulling..." : "TAP or Press [L]";
  padP2.classList.toggle("bot-locked", isBot);

  const isPhone = window.innerWidth <= 650 || window.matchMedia("(pointer: coarse)").matches;
  const autoSplit = isPhone && mode === "pvp";
  document.body.classList.toggle("tabletop", autoSplit);
  tabletopBtn?.classList.toggle("active", autoSplit);
}

padP1.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  pull("p1", false, e.clientX, e.clientY);
});

padP2.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  pull("p2", false, e.clientX, e.clientY);
});

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === "a") pull("p1");
  if (k === "l") pull("p2");
  if (k === " " && (phase === "idle" || phase === "over")) startMatch();
});

modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    stopBot();
    modeBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    mode = btn.dataset.mode;
    scores = { p1: 0, p2: 0 };
    pos = 0;
    taps = { p1: 0, p2: 0 };
    phase = "idle";
    pullerP1.classList.remove("winner", "loser");
    pullerP2.classList.remove("winner", "loser");
    setPadsLocked(true);
    startBtn.disabled = false;
    startBtn.textContent = "▶ Start Match";
    applyModeUI();
    updateVisuals();
    GameFX.popBanner(coachBanner, 'PRESS "START MATCH" TO BEGIN!', "info");
  });
});

startBtn.addEventListener("click", startMatch);

muteBtn.addEventListener("click", () => {
  const m = GameSound.toggleMute();
  muteBtn.dataset.muted = String(m);
  muteBtn.textContent = m ? "🔇" : "🔊";
});

tabletopBtn?.addEventListener("click", () => {
  const on = document.body.classList.toggle("tabletop");
  tabletopBtn.classList.toggle("active", on);
  GameSound.click();
});

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  applyModeUI();
  updateVisuals();
  GameFX.popBanner(coachBanner, 'PRESS "START MATCH" TO BEGIN!', "info");
});