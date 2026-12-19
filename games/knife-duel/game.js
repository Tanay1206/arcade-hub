const canvas = document.getElementById("wheel-canvas");
const ctx = canvas.getContext("2d");
const arenaEl = document.getElementById("arena");
const coachBanner = document.getElementById("coach-banner");
const p1LabelEl = document.getElementById("p1-label");
const p2LabelEl = document.getElementById("p2-label");
const hitsP1El = document.getElementById("hits-p1");
const hitsP2El = document.getElementById("hits-p2");
const winsP1Wrap = document.getElementById("wins-p1-wrap");
const winsP1El = document.getElementById("wins-p1");
const winsP2El = document.getElementById("wins-p2");
const scoreP2Box = document.getElementById("score-p2-box");
const bestBox = document.getElementById("best-box");
const bestValEl = document.getElementById("best-val");
const padsWrap = document.getElementById("pads");
const padP1 = document.getElementById("pad-p1");
const padP2 = document.getElementById("pad-p2");
const padP1Name = document.getElementById("pad-p1-name");
const padP1Key = document.getElementById("pad-p1-key");
const statusP1El = document.getElementById("status-p1");
const statusP2El = document.getElementById("status-p2");
const startBtn = document.getElementById("start-btn");
const muteBtn = document.getElementById("mute-btn");
const tabletopBtn = document.getElementById("tabletop-btn");
const modeBtns = document.querySelectorAll(".mode-btn");
const soloLbWrap = document.getElementById("solo-lb-wrap");
const nameInput = document.getElementById("player-name");
const lbList = document.getElementById("lb-list");
const lbHeading = document.getElementById("lb-heading");

const GAME_ID = "knife-duel";
const BEST_KEY = "arcadepulse_knife_best";
const LB_KEY = "arcadepulse_knife_lb";

const CX = canvas.width / 2;
const CY = canvas.height / 2;
const WHEEL_R = 84;
const MIN_ANGLE_GAP = 0.24;

let mode = "solo"; // solo | pvp | bot
let phase = "idle"; // idle | countdown | playing | over
let bestSolo = GamePlatform.storage.get(BEST_KEY, 0);

let wheelAngle = 0;
let wheelSpeed = 0.014;
let speedChangeTimer = 0;

let stuckKnives = [];
let flyingKnives = [];
let hits = { p1: 0, p2: 0 };
let wins = { p1: 0, p2: 0 };
let eliminated = { p1: false, p2: false };
let botNextThrow = 0;

function normalizeAngle(a) {
  let r = a % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r;
}

function angleDiff(a, b) {
  let d = Math.abs(normalizeAngle(a) - normalizeAngle(b));
  return d > Math.PI ? Math.PI * 2 - d : d;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function renderScoreList(rows) {
  lbList.innerHTML = rows.length
    ? rows
        .map((s, i) => `<li><span>#${i + 1} ${escapeHtml(s.player_name || s.name)}</span><span class="score-tag">${s.score} 🔪</span></li>`)
        .join("")
    : `<li><span>No scores yet — be the first!</span></li>`;
}

async function loadLeaderboard() {
  const globalRows = await window.GlobalLeaderboard?.getTop(GAME_ID, { ascending: false, limit: 10 });
  if (globalRows) {
    lbHeading.textContent = "🌍 Global Top 10 Knife Masters";
    renderScoreList(globalRows);
  } else {
    lbHeading.textContent = "🏆 Top 10 Knife Masters (Local)";
    renderScoreList(GamePlatform.storage.get(LB_KEY, []));
  }
}

async function submitSoloScore(scoreVal) {
  if (scoreVal <= 0) return;
  const name = (nameInput.value.trim() || "Anonymous").slice(0, 14);
  GamePlatform.storage.set("arcadepulse_player", name);

  const localScores = GamePlatform.storage.get(LB_KEY, []);
  localScores.push({ name, score: scoreVal });
  localScores.sort((a, b) => b.score - a.score);
  GamePlatform.storage.set(LB_KEY, localScores.slice(0, 10));

  await window.GlobalLeaderboard?.submit(GAME_ID, name, scoreVal);
  await loadLeaderboard();
}

function updateHUD() {
  hitsP1El.textContent = hits.p1;
  hitsP2El.textContent = hits.p2;
  winsP1El.textContent = wins.p1;
  winsP2El.textContent = wins.p2;
  bestValEl.textContent = bestSolo;
}

function setPadsLocked(locked) {
  padP1.classList.toggle("locked", locked || eliminated.p1);
  if (mode === "pvp") padP2.classList.toggle("locked", locked || eliminated.p2);
}

function getCanvasScreenPos(cx, cy) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: rect.left + (cx / canvas.width) * rect.width,
    y: rect.top + (cy / canvas.height) * rect.height
  };
}

function throwKnife(player, isBot = false) {
  if (phase !== "playing") return;
  if (player === "p2" && mode !== "pvp" && !isBot) return;
  if (eliminated[player]) return;
  if (flyingKnives.some((k) => !k.ricochet && k.player === player)) return;

  const padEl = player === "p1" ? padP1 : padP2;
  padEl.classList.add("hit");
  setTimeout(() => padEl.classList.remove("hit"), 80);

  GameSound.click();

  const fromLeft = player === "p1";
  flyingKnives.push({
    player,
    x: fromLeft ? 54 : canvas.width - 54,
    y: CY,
    vx: fromLeft ? 22 : -22,
    vy: 0,
    rot: fromLeft ? 0 : Math.PI,
    ricochet: false,
    alpha: 1
  });
}

function checkSuddenDeathEnd() {
  if (mode === "solo") {
    if (eliminated.p1) finishMatch("solo");
    return;
  }

  if (eliminated.p1 && eliminated.p2) {
    if (hits.p1 > hits.p2) finishMatch("p1");
    else if (hits.p2 > hits.p1) finishMatch("p2");
    else finishMatch("tie");
  } else if (eliminated.p1 && hits.p2 > hits.p1) {
    finishMatch("p2");
  } else if (eliminated.p2 && hits.p1 > hits.p2) {
    finishMatch("p1");
  }
}

function handleImpact(knife) {
  const worldHitAngle = knife.player === "p1" ? Math.PI : 0;
  const localAngle = normalizeAngle(worldHitAngle - wheelAngle);
  const hitExisting = stuckKnives.some((sk) => angleDiff(sk.angle, localAngle) < MIN_ANGLE_GAP);

  const impactX = knife.player === "p1" ? CX - WHEEL_R : CX + WHEEL_R;
  const screenPt = getCanvasScreenPos(impactX, CY);

  if (hitExisting) {
    // CLANG! Sudden-death elimination!
    knife.ricochet = true;
    knife.vx = knife.player === "p1" ? -10 : 10;
    knife.vy = -8 - Math.random() * 4;
    eliminated[knife.player] = true;

    GameSound.fail();
    GameFX.shake(arenaEl);
    GameFX.sparks(screenPt.x, screenPt.y, "#facc15", 12);
    GameFX.floatText(screenPt.x, screenPt.y - 14, "CLANG! OUT!", "#f87171");
    setPadsLocked(false);

    if (mode !== "solo") {
      const other = knife.player === "p1" ? "p2" : "p1";
      if (!eliminated[other] && hits[other] <= hits[knife.player]) {
        const who = other === "p1" ? "PLAYER 1" : (mode === "pvp" ? "PLAYER 2" : "BOT");
        GameFX.popBanner(coachBanner, `${who}: STICK ${hits[knife.player] - hits[other] + 1} MORE TO WIN!`, "info");
      }
    }
    checkSuddenDeathEnd();
  } else {
    stuckKnives.push({ angle: localAngle, player: knife.player });
    knife.remove = true;
    hits[knife.player]++;

    const color = knife.player === "p1" ? "#38bdf8" : "#fb7185";
    GameSound.pull();
    GameFX.sparks(screenPt.x, screenPt.y, color, 8);
    GameFX.floatText(screenPt.x, screenPt.y - 14, "+1", color);

    const dir = wheelSpeed >= 0 ? 1 : -1;
    wheelSpeed = dir * Math.min(0.036, Math.abs(wheelSpeed) + 0.0014);
    updateHUD();
    checkSuddenDeathEnd();
  }
}

function finishMatch(result) {
  phase = "over";
  setPadsLocked(true);
  startBtn.textContent = mode === "solo" ? "▶ Play Again" : "▶ Play Rematch";

  if (result === "solo") {
    const isNewBest = hits.p1 > bestSolo;
    if (isNewBest) {
      bestSolo = hits.p1;
      GamePlatform.storage.set(BEST_KEY, bestSolo);
      updateHUD();
      GameFX.confetti();
      GameSound.win();
      GameFX.popBanner(coachBanner, `🏆 NEW PERSONAL BEST: ${hits.p1} KNIVES!`, "win");
      GamePlatform.happyTime();
    } else {
      GameFX.popBanner(coachBanner, `🔪 RUN OVER! YOU STUCK ${hits.p1} KNIVES!`, "lose");
    }
    submitSoloScore(hits.p1);
  } else if (result === "p1") {
    wins.p1++;
    updateHUD();
    GameFX.popBanner(coachBanner, `🏆 PLAYER 1 WINS (${hits.p1} vs ${hits.p2})!`, "win");
    GameFX.confetti();
    GameSound.win();
    GamePlatform.happyTime();
  } else if (result === "p2") {
    wins.p2++;
    updateHUD();
    if (mode === "pvp") {
      GameFX.popBanner(coachBanner, `🏆 PLAYER 2 WINS (${hits.p2} vs ${hits.p1})!`, "win");
      GameFX.confetti();
      GameSound.win();
      GamePlatform.happyTime();
    } else {
      GameFX.popBanner(coachBanner, `🤖 BOT WINS (${hits.p2} vs ${hits.p1})!`, "lose");
      GameSound.fail();
    }
  } else {
    GameFX.popBanner(coachBanner, `🤝 DRAW! BOTH STUCK ${hits.p1} KNIVES!`, "info");
    GameSound.pop();
  }
  GamePlatform.gameplayStop();
}

async function startMatch() {
  if (phase === "countdown") return;
  if (phase === "over") {
    await GamePlatform.showMidgameAd(
      () => GameSound.setMuted(true),
      () => GameSound.setMuted(muteBtn.dataset.muted === "true")
    );
  }

  stuckKnives = [];
  flyingKnives = [];
  hits = { p1: 0, p2: 0 };
  eliminated = { p1: false, p2: false };
  wheelSpeed = 0.014;
  speedChangeTimer = performance.now() + 5500;
  setPadsLocked(true);
  startBtn.disabled = true;
  updateHUD();

  if (mode === "solo") {
    phase = "playing";
    setPadsLocked(false);
    startBtn.disabled = false;
    startBtn.textContent = "↻ Restart Game";
    GameSound.go();
    GameFX.popBanner(coachBanner, "GO!! STICK AS MANY KNIVES AS YOU CAN!", "go");
    GamePlatform.gameplayStart();
  } else {
    phase = "countdown";
    GameFX.popBanner(coachBanner, "GET READY — ONE MISTAKE = OUT!", "info");
    GameFX.countdown(() => {
      phase = "playing";
      setPadsLocked(false);
      startBtn.disabled = false;
      startBtn.textContent = "↻ Restart Match";
      botNextThrow = performance.now() + 900;
      GameFX.popBanner(
        coachBanner,
        mode === "pvp" ? "GO!! [A] vs [L] — MOST KNIVES WINS!" : "GO!! MOST KNIVES WINS — DON'T MISS!",
        "go"
      );
      GamePlatform.gameplayStart();
    });
  }
}

function drawKnife(x, y, rot, player, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);

  const accent = player === "p1" ? "#38bdf8" : "#fb7185";
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(0, -6);
  ctx.lineTo(0, 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#facc15";
  ctx.fillRect(-3, -8, 4, 16);

  ctx.fillStyle = accent;
  ctx.fillRect(-22, -4, 19, 8);
  ctx.restore();
}

function loop(now) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (phase === "playing") {
    wheelAngle = normalizeAngle(wheelAngle + wheelSpeed);
    if (now > speedChangeTimer && stuckKnives.length >= 4) {
      wheelSpeed = -wheelSpeed;
      speedChangeTimer = now + 4500 + Math.random() * 2500;
    }

    if (mode === "bot" && !eliminated.p2 && now >= botNextThrow) {
      const localRight = normalizeAngle(0 - wheelAngle);
      const isSafe = !stuckKnives.some((sk) => angleDiff(sk.angle, localRight) < MIN_ANGLE_GAP + 0.08);
      if (isSafe || Math.random() < 0.07) {
        throwKnife("p2", true);
        botNextThrow = now + 1050 + Math.random() * 500;
      } else {
        botNextThrow = now + 110;
      }
    }
  } else {
    wheelAngle = normalizeAngle(wheelAngle + 0.008);
  }

  statusP1El.textContent = eliminated.p1 ? "OUT!" : "READY";
  statusP2El.textContent = eliminated.p2 ? "OUT!" : "READY";

  for (const k of flyingKnives) {
    if (k.ricochet) {
      k.x += k.vx;
      k.y += k.vy;
      k.vy += 0.65;
      k.rot += 0.32;
      k.alpha -= 0.035;
      if (k.alpha <= 0) k.remove = true;
    } else {
      k.x += k.vx;
      const hitLeft = k.player === "p1" && k.x + 22 >= CX - WHEEL_R;
      const hitRight = k.player === "p2" && k.x - 22 <= CX + WHEEL_R;
      if (hitLeft || hitRight) handleImpact(k);
    }
  }
  flyingKnives = flyingKnives.filter((k) => !k.remove);

  // Stuck knives
  for (const sk of stuckKnives) {
    const a = sk.angle + wheelAngle;
    const kx = CX + Math.cos(a) * (WHEEL_R + 14);
    const ky = CY + Math.sin(a) * (WHEEL_R + 14);
    drawKnife(kx, ky, a + Math.PI, sk.player);
  }

  // Spinning wheel
  ctx.save();
  ctx.translate(CX, CY);
  ctx.rotate(wheelAngle);

  ctx.beginPath();
  ctx.arc(0, 0, WHEEL_R, 0, Math.PI * 2);
  ctx.fillStyle = "#78350f";
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#10b981";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, WHEEL_R - 18, 0, Math.PI * 2);
  ctx.fillStyle = "#b45309";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#facc15";
  ctx.stroke();

  ctx.strokeStyle = "rgba(254, 240, 138, 0.35)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 28, Math.sin(a) * 28);
    ctx.lineTo(Math.cos(a) * (WHEEL_R - 8), Math.sin(a) * (WHEEL_R - 8));
    ctx.stroke();
  }
  ctx.restore();

  // Flying knives
  for (const k of flyingKnives) {
    drawKnife(k.x, k.y, k.rot, k.player, k.alpha);
  }

  // Ready knives on launch pads
  if (phase === "playing" || phase === "idle") {
    if (!eliminated.p1) drawKnife(44, CY, 0, "p1", 0.92);
    if (mode !== "solo" && !eliminated.p2) drawKnife(canvas.width - 44, CY, Math.PI, "p2", 0.92);
  }

  requestAnimationFrame(loop);
}

function applyModeUI() {
  const isSolo = mode === "solo";
  const isPvp = mode === "pvp";
  const isBot = mode === "bot";

  const isPhone = window.innerWidth <= 650 || window.matchMedia("(pointer: coarse)").matches;
  const autoSplit = isPhone && isPvp;
  document.body.classList.toggle("tabletop", autoSplit);
  tabletopBtn.classList.toggle("active", autoSplit);
  tabletopBtn.classList.toggle("hidden", !isPvp);

  scoreP2Box.classList.toggle("hidden", isSolo);
  winsP1Wrap.classList.toggle("hidden", isSolo);
  bestBox.classList.toggle("hidden", !isSolo);
  soloLbWrap.classList.toggle("hidden", !isSolo);

  // Only show P2's red button in 2P PvP!
  padsWrap.classList.toggle("single-pad", !isPvp);
  padP2.classList.toggle("hidden", !isPvp);

  p1LabelEl.textContent = isSolo ? "Knives" : "P1";
  p2LabelEl.textContent = isBot ? "Bot" : "P2";
  padP1Name.textContent = isPvp ? "THROW P1 🔪" : "THROW KNIFE 🔪";
  padP1Key.textContent = isPvp ? "TAP or [A]" : "TAP or [A / SPACE]";
  startBtn.textContent = isSolo ? "▶ Start Game" : "▶ Start Match";
}

padP1.addEventListener("pointerdown", (e) => { e.preventDefault(); throwKnife("p1"); });
padP2.addEventListener("pointerdown", (e) => { e.preventDefault(); throwKnife("p2"); });

window.addEventListener("keydown", (e) => {
  if (document.activeElement === nameInput || e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === "a") throwKnife("p1");
  if (k === " " && mode !== "pvp" && phase === "playing") { e.preventDefault(); throwKnife("p1"); return; }
  if (k === "l" && mode === "pvp") throwKnife("p2");
  if (k === " " && (phase === "idle" || phase === "over")) { e.preventDefault(); startMatch(); }
});

modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    modeBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    mode = btn.dataset.mode;
    wins = { p1: 0, p2: 0 };
    hits = { p1: 0, p2: 0 };
    eliminated = { p1: false, p2: false };
    stuckKnives = [];
    flyingKnives = [];
    phase = "idle";
    applyModeUI();
    setPadsLocked(true);
    startBtn.disabled = false;
    updateHUD();
    const msg = mode === "solo"
      ? "ONE MISTAKE = OUT! STICK AS MANY KNIVES AS YOU CAN!"
      : "SUDDEN DEATH! ONE MISTAKE = OUT! MOST KNIVES WINS!";
    GameFX.popBanner(coachBanner, msg, "info");
  });
});

startBtn.addEventListener("click", startMatch);

muteBtn.addEventListener("click", () => {
  const m = GameSound.toggleMute();
  muteBtn.dataset.muted = String(m);
  muteBtn.textContent = m ? "🔇" : "🔊";
});

tabletopBtn.addEventListener("click", () => {
  if (mode !== "pvp") return;
  const on = document.body.classList.toggle("tabletop");
  tabletopBtn.classList.toggle("active", on);
  GameSound.click();
});

nameInput.addEventListener("input", () => {
  GamePlatform.storage.set("arcadepulse_player", nameInput.value.trim().slice(0, 14));
});

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  nameInput.value = GamePlatform.storage.get("arcadepulse_player", "");
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  applyModeUI();
  updateHUD();
  loadLeaderboard();
  requestAnimationFrame(loop);
});