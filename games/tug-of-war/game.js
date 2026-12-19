const canvas = document.getElementById("tug-canvas");
const ctx = canvas.getContext("2d");
const arenaEl = document.getElementById("arena");
const coachBanner = document.getElementById("coach-banner");
const winsP1El = document.getElementById("wins-p1");
const winsP2El = document.getElementById("wins-p2");
const p2LabelEl = document.getElementById("p2-label");
const padsWrap = document.getElementById("pads");
const padP1 = document.getElementById("pad-p1");
const padP2 = document.getElementById("pad-p2");
const padP1Name = document.getElementById("pad-p1-name");
const padP1Key = document.getElementById("pad-p1-key");
const startBtn = document.getElementById("start-btn");
const shareBtn = document.getElementById("share-btn");
const muteBtn = document.getElementById("mute-btn");
const tabletopBtn = document.getElementById("tabletop-btn");
const modeBtns = document.querySelectorAll(".mode-btn");

const W = canvas.width;
const H = canvas.height;
const GROUND_Y = H - 54;
const WIN_SHIFT = 148;

let mode = "pvp"; // pvp | bot-easy | bot-pro
let phase = "idle"; // idle | countdown | playing | over
let ropePos = 0;       // target -100 (P1) to +100 (P2)
let smoothPos = 0;     // interpolated for fluid physics
let wins = { p1: 0, p2: 0 };
let strain = { p1: 0, p2: 0 };
let ropeVibration = 0;
let particles = [];
let ripples = [];
let botAccum = 0;
let lastTime = performance.now();

// Cheering stadium crowd dots
const crowd = Array.from({ length: 58 }, (_, i) => ({
  x: 16 + (i % 29) * 19.5 + (i >= 29 ? 8 : 0),
  y: i < 29 ? 88 : 108,
  phase: Math.random() * Math.PI * 2,
  color: i % 3 === 0 ? "#38bdf8" : i % 3 === 1 ? "#fb7185" : "#facc15"
}));

function updateHUD() {
  winsP1El.textContent = wins.p1;
  winsP2El.textContent = wins.p2;
}

function setPadsLocked(locked) {
  padP1.classList.toggle("locked", locked);
  if (mode === "pvp") padP2.classList.toggle("locked", locked);
}

function spawnDust(x, y, dir, color) {
  for (let i = 0; i < 6; i++) {
    particles.push({
      x,
      y,
      vx: dir * (1.5 + Math.random() * 2.8),
      vy: -1.2 - Math.random() * 2.4,
      r: 3 + Math.random() * 4,
      alpha: 0.9,
      color
    });
  }
}

function spawnTensionSpark(x, y, color) {
  ripples.push({ x, y, r: 8, maxR: 38, alpha: 0.85, color });
  for (let i = 0; i < 5; i++) {
    const a = Math.random() * Math.PI * 2;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * (2.5 + Math.random() * 2.5),
      vy: Math.sin(a) * (2.5 + Math.random() * 2.5),
      r: 2.5,
      alpha: 1,
      color: "#facc15"
    });
  }
}

function pull(player, isBot = false) {
  if (phase !== "playing") return;
  if (player === "p2" && mode !== "pvp" && !isBot) return;

  const step = 6.8;
  ropePos += player === "p1" ? -step : step;
  ropePos = Math.max(-100, Math.min(100, ropePos));

  strain[player] = 1;
  ropeVibration = 6;

  const padEl = player === "p1" ? padP1 : padP2;
  padEl.classList.add("hit");
  setTimeout(() => padEl.classList.remove("hit"), 80);

  GameSound.pull();

  const shiftX = (smoothPos / 100) * WIN_SHIFT;
  const flagX = W / 2 + shiftX;
  const charX = player === "p1" ? flagX - 122 : flagX + 122;
  spawnDust(charX, GROUND_Y - 2, player === "p1" ? 1 : -1, player === "p1" ? "#bae6fd" : "#fecdd3");
  spawnTensionSpark(flagX, GROUND_Y - 48, player === "p1" ? "#38bdf8" : "#fb7185");

  if (ropePos <= -100) finishMatch("p1");
  else if (ropePos >= 100) finishMatch("p2");
}

function finishMatch(winner) {
  phase = "over";
  setPadsLocked(true);
  wins[winner]++;
  updateHUD();
  startBtn.textContent = "▶ Play Rematch";
  shareBtn.classList.remove("hidden");

  ArcadeProfile.recordPlay("tug-of-war", null, 0);
  if (winner === "p1") ArcadeProfile.addCoins(10);

  if (winner === "p1") {
    GameFX.popBanner(coachBanner, "🏆 PLAYER 1 WINS THE TUG-OF-WAR!", "win");
    GameFX.confetti();
    GameSound.win();
    GamePlatform.happyTime();
  } else if (mode === "pvp") {
    GameFX.popBanner(coachBanner, "🏆 PLAYER 2 WINS THE TUG-OF-WAR!", "win");
    GameFX.confetti();
    GameSound.win();
    GamePlatform.happyTime();
  } else {
    GameFX.popBanner(coachBanner, "🤖 BOT WINS! TAP FASTER NEXT ROUND!", "lose");
    GameSound.fail();
  }
  GameFX.shake(arenaEl);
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

  ropePos = 0;
  smoothPos = 0;
  botAccum = 0;
  particles = [];
  ripples = [];
  phase = "countdown";
  setPadsLocked(true);
  startBtn.disabled = true;
  shareBtn.classList.add("hidden");

  GameFX.popBanner(coachBanner, "GRIP THE ROPE...", "info");
  GameFX.countdown(() => {
    phase = "playing";
    setPadsLocked(false);
    startBtn.disabled = false;
    startBtn.textContent = "↻ Restart Match";
    GameFX.popBanner(
      coachBanner,
      mode === "pvp" ? "GO!! TAP FAST OR MASH [A] vs [L]!" : "GO!! TAP FAST OR MASH [A / SPACE]!",
      "go"
    );
    GamePlatform.gameplayStart();
  });
}

function drawAthlete(x, y, facing, primary, light, dark, pullStrain) {
  ctx.save();
  ctx.translate(x, y);
  // Lean backward strongly when pulling!
  const lean = (facing === 1 ? -0.18 : 0.18) + (facing === 1 ? -0.22 : 0.22) * pullStrain;
  ctx.rotate(lean);

  // Ground shadow
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs braced into turf
  ctx.strokeStyle = dark;
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -32);
  ctx.lineTo(facing * 18, -2);
  ctx.moveTo(0, -32);
  ctx.lineTo(-facing * 14, -2);
  ctx.stroke();

  // Shoes
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(facing * 18 - 6, -5, 12, 5);
  ctx.fillRect(-facing * 14 - 6, -5, 12, 5);

  // Torso jersey
  ctx.fillStyle = primary;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-13, -64, 26, 36, 9);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = "#fde68a";
  ctx.beginPath();
  ctx.arc(0, -78, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Athletic headband
  ctx.fillStyle = primary;
  ctx.fillRect(-13, -86, 26, 6);
  // Headband tail flying back
  ctx.strokeStyle = light;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-facing * 13, -83);
  ctx.lineTo(-facing * (22 + pullStrain * 8), -80 - pullStrain * 4);
  ctx.stroke();

  // Determined eyes & expression
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(facing * 6, -77, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Sweat drop when straining
  if (pullStrain > 0.35) {
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(-facing * 15, -86, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Arms reaching out to grip the rope
  ctx.strokeStyle = light;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(facing * 4, -52);
  ctx.lineTo(facing * 32, -48);
  ctx.stroke();

  // Gloves
  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.arc(facing * 33, -48, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawStadium(now) {
  // Night stadium sky
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, "#020617");
  sky.addColorStop(0.65, "#0f172a");
  sky.addColorStop(1, "#1e293b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Stadium spotlight beams
  [90, W - 90].forEach((sx, idx) => {
    const beam = ctx.createLinearGradient(sx, 0, W / 2, GROUND_Y);
    beam.addColorStop(0, idx === 0 ? "rgba(56, 189, 248, 0.22)" : "rgba(251, 113, 133, 0.22)");
    beam.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(sx - 12, 0);
    ctx.lineTo(sx + 12, 0);
    ctx.lineTo(idx === 0 ? W * 0.65 : W * 0.95, GROUND_Y);
    ctx.lineTo(idx === 0 ? W * 0.05 : W * 0.35, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  });

  // Grandstand bleachers
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, 74, W, 56);
  ctx.fillStyle = "#334155";
  ctx.fillRect(0, 126, W, 6);

  // Animated cheering crowd
  const bounceSpeed = phase === "playing" ? 0.012 : 0.004;
  for (const fan of crowd) {
    const bob = Math.abs(Math.sin(now * bounceSpeed + fan.phase)) * (phase === "playing" ? 5 : 2);
    ctx.fillStyle = fan.color;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - bob, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Live Power Tension Gauge at top of stadium
  const barW = 280;
  const barX = (W - barW) / 2;
  const barY = 16;
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 14, 7);
  ctx.fill();

  const p1Ratio = 0.5 - (smoothPos / 200);
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.roundRect(barX + 2, barY + 2, Math.max(4, (barW - 4) * p1Ratio), 10, 5);
  ctx.fill();
  ctx.fillStyle = "#fb7185";
  ctx.beginPath();
  ctx.roundRect(barX + 2 + (barW - 4) * p1Ratio, barY + 2, Math.max(4, (barW - 4) * (1 - p1Ratio)), 10, 5);
  ctx.fill();

  // Center marker on gauge
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(W / 2 - 1.5, barY - 2, 3, 18);

  // Striped Stadium Turf
  const turfTop = GROUND_Y - 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#15803d" : "#166534";
    ctx.fillRect(i * (W / 12), turfTop, W / 12 + 1, H - turfTop);
  }

  // Glowing Win Lines & Center Chalk Line
  const leftWinX = W / 2 - WIN_SHIFT;
  const rightWinX = W / 2 + WIN_SHIFT;

  ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
  ctx.fillRect(0, turfTop, leftWinX, H - turfTop);
  ctx.fillStyle = "rgba(251, 113, 133, 0.22)";
  ctx.fillRect(rightWinX, turfTop, W - rightWinX, H - turfTop);

  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(leftWinX, turfTop); ctx.lineTo(leftWinX, H); ctx.stroke();

  ctx.strokeStyle = "#fb7185";
  ctx.beginPath(); ctx.moveTo(rightWinX, turfTop); ctx.lineTo(rightWinX, H); ctx.stroke();

  ctx.strokeStyle = "rgba(250, 204, 21, 0.8)";
  ctx.setLineDash([6, 6]);
  ctx.beginPath(); ctx.moveTo(W / 2, turfTop); ctx.lineTo(W / 2, H); ctx.stroke();
  ctx.setLineDash([]);
}

function loop(now) {
  const dt = Math.min(2.2, (now - lastTime) / 16.667);
  lastTime = now;

  // Bot pulling locked to real elapsed milliseconds (not refresh rate!)
  if (phase === "playing" && mode !== "pvp") {
    const botIntervalMs = mode === "bot-pro" ? 165 : 265;
    botAccum += dt * 16.667;
    if (botAccum >= botIntervalMs) {
      botAccum = 0;
      pull("p2", true);
    }
  }

  // Smooth rope & strain decay
  smoothPos += (ropePos - smoothPos) * Math.min(1, 0.22 * dt);
  strain.p1 *= Math.pow(0.86, dt);
  strain.p2 *= Math.pow(0.86, dt);
  ropeVibration *= Math.pow(0.85, dt);

  ctx.clearRect(0, 0, W, H);
  drawStadium(now);

  const shiftX = (smoothPos / 100) * WIN_SHIFT;
  const flagX = W / 2 + shiftX;
  const ropeY = GROUND_Y - 48 + Math.sin(now * 0.08) * ropeVibration * 0.5;
  const p1X = flagX - 122;
  const p2X = flagX + 122;

  // Thick braided tug rope
  ctx.strokeStyle = "#92400e";
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(p1X - 24, ropeY + 2);
  ctx.lineTo(p2X + 24, ropeY + 2);
  ctx.stroke();

  ctx.strokeStyle = "#f59e0b";
  ctx.lineWidth = 6;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.moveTo(p1X - 24, ropeY);
  ctx.lineTo(p2X + 24, ropeY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center Victory Flag tied to rope
  ctx.fillStyle = "#facc15";
  ctx.fillRect(flagX - 3, ropeY - 4, 6, 10);
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.moveTo(flagX, ropeY + 4);
  ctx.lineTo(flagX - 12, ropeY + 26);
  ctx.lineTo(flagX + 12, ropeY + 26);
  ctx.closePath();
  ctx.fill();

  // Athletes
  drawAthlete(p1X, GROUND_Y, 1, "#0284c7", "#7dd3fc", "#0369a1", strain.p1);
  drawAthlete(p2X, GROUND_Y, -1, "#e11d48", "#fda4af", "#9f1239", strain.p2);

  // Shockwave ripples
  for (const r of ripples) {
    r.r += 2.2 * dt;
    r.alpha -= 0.055 * dt;
    if (r.alpha > 0) {
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = r.alpha;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ripples = ripples.filter((r) => r.alpha > 0);

  // Dust & spark particles
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 0.12 * dt;
    p.alpha -= 0.032 * dt;
    if (p.alpha > 0) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  particles = particles.filter((p) => p.alpha > 0);

  requestAnimationFrame(loop);
}

function applyModeUI() {
  const isPvp = mode === "pvp";
  const isPhone = window.innerWidth <= 650 || window.matchMedia("(pointer: coarse)").matches;
  const autoSplit = isPhone && isPvp;

  document.body.classList.toggle("tabletop", autoSplit);
  tabletopBtn.classList.toggle("active", autoSplit);
  tabletopBtn.classList.toggle("hidden", !isPvp);

  // Only show P2's red button in 2P PvP!
  padsWrap.classList.toggle("single-pad", !isPvp);
  padP2.classList.toggle("hidden", !isPvp);

  p2LabelEl.textContent = isPvp ? "P2 (Pink)" : (mode === "bot-pro" ? "Pro Bot" : "Easy Bot");
  padP1Name.textContent = isPvp ? "PULL P1 💪" : "PULL ROPE 💪";
  padP1Key.textContent = isPvp ? "TAP FAST or [A]" : "TAP FAST or [A / SPACE]";
}

padP1.addEventListener("pointerdown", (e) => { e.preventDefault(); pull("p1"); });
padP2.addEventListener("pointerdown", (e) => { e.preventDefault(); pull("p2"); });

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === "a") pull("p1");
  if (k === " " && mode !== "pvp" && phase === "playing") { e.preventDefault(); pull("p1"); return; }
  if (k === "l" && mode === "pvp") pull("p2");
  if (k === " " && (phase === "idle" || phase === "over")) { e.preventDefault(); startMatch(); }
});

modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    modeBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    mode = btn.dataset.mode;
    ropePos = 0;
    smoothPos = 0;
    wins = { p1: 0, p2: 0 };
    phase = "idle";
    applyModeUI();
    setPadsLocked(true);
    startBtn.disabled = false;
    startBtn.textContent = "▶ Start Match";
    shareBtn.classList.add("hidden");
    updateHUD();
    GameFX.popBanner(coachBanner, "PULL THE FLAG OVER YOUR GLOWING WIN LINE TO CLAIM VICTORY!", "info");
  });
});

startBtn.addEventListener("click", startMatch);
shareBtn.addEventListener("click", () => ArcadeProfile.shareScore("Tap Tug-of-War", `${wins.p1} wins`));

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

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  applyModeUI();
  updateHUD();
  requestAnimationFrame(loop);
});