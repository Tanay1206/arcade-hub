const canvas = document.getElementById("wheel-canvas");
const ctx = canvas.getContext("2d");
const arenaEl = document.getElementById("arena");
const coachBanner = document.getElementById("coach-banner");
const hitsP1El = document.getElementById("hits-p1");
const hitsP2El = document.getElementById("hits-p2");
const winsP1El = document.getElementById("wins-p1");
const winsP2El = document.getElementById("wins-p2");
const p2LabelEl = document.getElementById("p2-label");
const padP1 = document.getElementById("pad-p1");
const padP2 = document.getElementById("pad-p2");
const padP2Name = document.getElementById("pad-p2-name");
const padP2Key = document.getElementById("pad-p2-key");
const statusP1El = document.getElementById("status-p1");
const statusP2El = document.getElementById("status-p2");
const startBtn = document.getElementById("start-btn");
const muteBtn = document.getElementById("mute-btn");
const modeBtns = document.querySelectorAll(".mode-btn");

const TARGET_WINS = 6;
const CX = canvas.width / 2;
const CY = canvas.height / 2;
const WHEEL_R = 64;
const MIN_ANGLE_GAP = 0.27; // Minimum radians between stuck knives

let mode = "pvp"; // pvp | bot-easy | bot-pro
let phase = "idle"; // idle | countdown | playing | over
let wheelAngle = 0;
let wheelSpeed = 0.018;
let speedChangeTimer = 0;

let stuckKnives = []; // { angle, player }
let flyingKnives = []; // { player, x, y, vx, vy, rot, ricochet, alpha }
let hits = { p1: 0, p2: 0 };
let wins = { p1: 0, p2: 0 };
let stunUntil = { p1: 0, p2: 0 };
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

function updateHUD() {
  hitsP1El.textContent = hits.p1;
  hitsP2El.textContent = hits.p2;
  winsP1El.textContent = wins.p1;
  winsP2El.textContent = wins.p2;
}

function setPadsLocked(locked) {
  padP1.classList.toggle("locked", locked);
  if (mode === "pvp") padP2.classList.toggle("locked", locked);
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

  const now = performance.now();
  if (now < stunUntil[player]) return;

  // Prevent spamming more than 1 active flying knife per player at a time
  if (flyingKnives.some((k) => !k.ricochet && k.player === player)) return;

  const padEl = player === "p1" ? padP1 : padP2;
  padEl.classList.add("hit");
  setTimeout(() => padEl.classList.remove("hit"), 80);

  GameSound.click();

  const fromLeft = player === "p1";
  flyingKnives.push({
    player,
    x: fromLeft ? 44 : canvas.width - 44,
    y: CY,
    vx: fromLeft ? 20 : -20,
    vy: 0,
    rot: fromLeft ? 0 : Math.PI,
    ricochet: false,
    alpha: 1
  });
}

function handleImpact(knife) {
  // Entry angle on the wheel's perimeter: left hit = PI, right hit = 0
  const worldHitAngle = knife.player === "p1" ? Math.PI : 0;
  const localAngle = normalizeAngle(worldHitAngle - wheelAngle);

  const hitExisting = stuckKnives.some((sk) => angleDiff(sk.angle, localAngle) < MIN_ANGLE_GAP);

  const impactX = knife.player === "p1" ? CX - WHEEL_R : CX + WHEEL_R;
  const screenPt = getCanvasScreenPos(impactX, CY);

  if (hitExisting) {
    // CLANG! Ricochet & stun for 750ms
    knife.ricochet = true;
    knife.vx = knife.player === "p1" ? -9 : 9;
    knife.vy = -8 - Math.random() * 4;
    stunUntil[knife.player] = performance.now() + 750;

    GameSound.fail();
    GameFX.shake(arenaEl);
    GameFX.sparks(screenPt.x, screenPt.y, "#facc15", 10);
    GameFX.floatText(screenPt.x, screenPt.y - 12, "CLANG! STUNNED", "#f87171");
  } else {
    // Clean stick!
    stuckKnives.push({ angle: localAngle, player: knife.player });
    knife.remove = true;
    hits[knife.player]++;

    const color = knife.player === "p1" ? "#38bdf8" : "#fb7185";
    GameSound.pull();
    GameFX.sparks(screenPt.x, screenPt.y, color, 8);
    GameFX.floatText(screenPt.x, screenPt.y - 12, "+1", color);

    // Increase wheel challenge slightly on each stick
    const dir = wheelSpeed >= 0 ? 1 : -1;
    wheelSpeed = dir * Math.min(0.026, Math.abs(wheelSpeed) + 0.0012);
    updateHUD();

    if (hits[knife.player] >= TARGET_WINS) {
      finishMatch(knife.player);
    }
  }
}

function finishMatch(winner) {
  phase = "over";
  setPadsLocked(true);
  wins[winner]++;
  updateHUD();
  startBtn.textContent = "▶ Play Rematch";

  if (winner === "p1") {
    GameFX.popBanner(coachBanner, "🏆 PLAYER 1 WINS THE KNIFE DUEL!", "win");
    GameFX.confetti();
    GameSound.win();
    GamePlatform.happyTime();
  } else {
    if (mode === "pvp") {
      GameFX.popBanner(coachBanner, "🏆 PLAYER 2 WINS THE KNIFE DUEL!", "win");
      GameFX.confetti();
      GameSound.win();
      GamePlatform.happyTime();
    } else {
      GameFX.popBanner(coachBanner, "🤖 BOT WINS! TIME YOUR THROWS CLEANLY!", "lose");
      GameSound.fail();
    }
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
  stunUntil = { p1: 0, p2: 0 };
  wheelSpeed = 0.011;
  speedChangeTimer = performance.now() + 6000;
  phase = "countdown";
  setPadsLocked(true);
  startBtn.disabled = true;
  updateHUD();

  GameFX.popBanner(coachBanner, "GET READY TO THROW...", "info");

  GameFX.countdown(() => {
    phase = "playing";
    setPadsLocked(false);
    startBtn.disabled = false;
    startBtn.textContent = "↻ Restart Match";
    botNextThrow = performance.now() + 650;
    const msg =
      mode === "pvp"
        ? "GO!! TAP OR PRESS [A] vs [L] — DON'T HIT OTHER KNIVES!"
        : "GO!! TAP BLUE PAD OR PRESS [A] — FIRST TO 6 WINS!";
    GameFX.popBanner(coachBanner, msg, "go");
    GamePlatform.gameplayStart();
  });
}

function drawKnife(x, y, rot, player, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);

  const accent = player === "p1" ? "#38bdf8" : "#fb7185";
  // Blade pointing right (+x)
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(0, -5);
  ctx.lineTo(0, 5);
  ctx.closePath();
  ctx.fill();

  // Guard
  ctx.fillStyle = "#facc15";
  ctx.fillRect(-3, -7, 4, 14);

  // Colored handle
  ctx.fillStyle = accent;
  ctx.fillRect(-18, -3.5, 15, 7);

  ctx.restore();
}

function loop(now) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Spin wheel & occasionally reverse direction during play
  if (phase === "playing") {
    wheelAngle = normalizeAngle(wheelAngle + wheelSpeed);
    if (now > speedChangeTimer && stuckKnives.length >= 3) {
      wheelSpeed = -wheelSpeed;
      speedChangeTimer = now + 5000 + Math.random() * 3000;
    }

    // Bot AI throwing logic
    if (mode !== "pvp" && now >= botNextThrow && now >= stunUntil.p2) {
      const localRight = normalizeAngle(0 - wheelAngle);
      const isSafe = !stuckKnives.some((sk) => angleDiff(sk.angle, localRight) < MIN_ANGLE_GAP + 0.08);
      if (isSafe || Math.random() < (mode === "bot-pro" ? 0.04 : 0.14)) {
        throwKnife("p2", true);
        botNextThrow = now + (mode === "bot-pro" ? 1150 : 1750) + Math.random() * 450;
      } else {
        botNextThrow = now + 90;
      }
    }
  } else {
    wheelAngle = normalizeAngle(wheelAngle + 0.01);
  }

  // Update pad stun indicators
  const p1Stunned = now < stunUntil.p1;
  const p2Stunned = now < stunUntil.p2;
  padP1.classList.toggle("stunned", p1Stunned);
  padP2.classList.toggle("stunned", p2Stunned);
  statusP1El.textContent = p1Stunned ? "STUNNED!" : "READY";
  statusP2El.textContent = p2Stunned ? "STUNNED!" : (mode === "pvp" ? "READY" : "AUTO");

  // Update flying knives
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
      const hitLeft = k.player === "p1" && k.x + 18 >= CX - WHEEL_R;
      const hitRight = k.player === "p2" && k.x - 18 <= CX + WHEEL_R;
      if (hitLeft || hitRight) handleImpact(k);
    }
  }
  flyingKnives = flyingKnives.filter((k) => !k.remove);

  // Draw stuck knives behind wheel rim
  for (const sk of stuckKnives) {
    const a = sk.angle + wheelAngle;
    const kx = CX + Math.cos(a) * (WHEEL_R + 12);
    const ky = CY + Math.sin(a) * (WHEEL_R + 12);
    drawKnife(kx, ky, a + Math.PI, sk.player);
  }

  // Draw spinning neon target wheel
  ctx.save();
  ctx.translate(CX, CY);
  ctx.rotate(wheelAngle);

  // Outer wood/neon ring
  ctx.beginPath();
  ctx.arc(0, 0, WHEEL_R, 0, Math.PI * 2);
  ctx.fillStyle = "#78350f";
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#10b981";
  ctx.stroke();

  // Inner wood rings
  ctx.beginPath();
  ctx.arc(0, 0, WHEEL_R - 14, 0, Math.PI * 2);
  ctx.fillStyle = "#b45309";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#facc15";
  ctx.stroke();

  // Rotation spokes so spin speed is visually obvious
  ctx.strokeStyle = "rgba(254, 240, 138, 0.35)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 24, Math.sin(a) * 24);
    ctx.lineTo(Math.cos(a) * (WHEEL_R - 6), Math.sin(a) * (WHEEL_R - 6));
    ctx.stroke();
  }
  ctx.restore();

  // Draw flying & ricocheting knives
  for (const k of flyingKnives) {
    drawKnife(k.x, k.y, k.rot, k.player, k.alpha);
  }

  // Draw waiting knives on left & right launch pads
  if (phase === "playing" || phase === "idle") {
    if (!p1Stunned) drawKnife(36, CY, 0, "p1", 0.9);
    if (!p2Stunned) drawKnife(canvas.width - 36, CY, Math.PI, "p2", 0.9);
  }

  requestAnimationFrame(loop);
}

function applyModeUI() {
  const isBot = mode !== "pvp";
  p2LabelEl.textContent = isBot ? (mode === "bot-pro" ? "Pro Bot" : "Easy Bot") : "P2 (Pink)";
  padP2Name.textContent = isBot ? (mode === "bot-pro" ? "PRO BOT 🔪" : "EASY BOT 🔪") : "THROW P2 🔪";
  padP2Key.textContent = isBot ? "Auto-Throwing..." : "TAP or Press [L]";
  padP2.classList.toggle("bot-locked", isBot);
}

padP1.addEventListener("pointerdown", (e) => { e.preventDefault(); throwKnife("p1"); });
padP2.addEventListener("pointerdown", (e) => { e.preventDefault(); throwKnife("p2"); });

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === "a") throwKnife("p1");
  if (k === "l") throwKnife("p2");
  if (k === " " && (phase === "idle" || phase === "over")) startMatch();
});

modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    modeBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    mode = btn.dataset.mode;
    wins = { p1: 0, p2: 0 };
    hits = { p1: 0, p2: 0 };
    stuckKnives = [];
    flyingKnives = [];
    phase = "idle";
    setPadsLocked(true);
    startBtn.disabled = false;
    startBtn.textContent = "▶ Start Match";
    applyModeUI();
    updateHUD();
    GameFX.popBanner(coachBanner, 'PRESS "START MATCH" — FIRST TO STICK 6 KNIVES WINS!', "info");
  });
});

startBtn.addEventListener("click", startMatch);

muteBtn.addEventListener("click", () => {
  const m = GameSound.toggleMute();
  muteBtn.dataset.muted = String(m);
  muteBtn.textContent = m ? "🔇" : "🔊";
});

const tabletopBtn = document.getElementById("tabletop-btn");
tabletopBtn.addEventListener("click", () => {
  const on = document.body.classList.toggle("tabletop");
  tabletopBtn.classList.toggle("active", on);
  GameSound.click();
});

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  applyModeUI();
  updateHUD();
  requestAnimationFrame(loop);
});