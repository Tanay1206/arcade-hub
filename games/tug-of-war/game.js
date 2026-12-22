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

let mode = "pvp"; // pvp | bot-easy | bot-pro
let phase = "idle"; // idle | countdown | playing | over
let ropePos = 0;       // -100 (P1 wins) to +100 (P2 wins)
let smoothPos = 0;
let wins = { p1: 0, p2: 0 };
let strain = { p1: 0, p2: 0 };
let ropeVibration = 0;
let particles = [];
let ripples = [];
let botAccum = 0;
let lastTime = performance.now();

const crowd = Array.from({ length: 72 }, (_, i) => ({
  u: (i % 36) / 35,
  row: i < 36 ? 0 : 1,
  phase: Math.random() * Math.PI * 2,
  color: i % 3 === 0 ? "#38bdf8" : i % 3 === 1 ? "#fb7185" : "#facc15"
}));

function syncCanvasSize() {
  const rect = arenaEl.getBoundingClientRect();
  const targetW = Math.max(360, Math.round(rect.width));
  const targetH = Math.max(240, Math.round(rect.height));
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
}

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
      vy: -1.4 - Math.random() * 2.4,
      r: 3 + Math.random() * 4,
      alpha: 0.9,
      color
    });
  }
}

function spawnTensionSpark(x, y, color) {
  ripples.push({ x, y, r: 10, alpha: 0.85, color });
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

  const W = canvas.width;
  const H = canvas.height;
  const groundY = H * 0.81;
  const winShift = W * 0.27;
  const scale = Math.max(0.75, Math.min(1.55, H / 310));
  const flagX = W / 2 + (smoothPos / 100) * winShift;
  const charOffset = Math.min(W * 0.22, 130 * scale);
  const charX = player === "p1" ? flagX - charOffset : flagX + charOffset;

  spawnDust(charX, groundY - 2, player === "p1" ? 1 : -1, player === "p1" ? "#bae6fd" : "#fecdd3");
  spawnTensionSpark(flagX, groundY - 48 * scale, player === "p1" ? "#38bdf8" : "#fb7185");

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

function drawAthlete(x, y, facing, primary, light, dark, pullStrain, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const lean = (facing === 1 ? -0.18 : 0.18) + (facing === 1 ? -0.22 : 0.22) * pullStrain;
  ctx.rotate(lean);

  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = dark;
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -32); ctx.lineTo(facing * 18, -2);
  ctx.moveTo(0, -32); ctx.lineTo(-facing * 14, -2);
  ctx.stroke();

  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(facing * 18 - 6, -5, 12, 5);
  ctx.fillRect(-facing * 14 - 6, -5, 12, 5);

  ctx.fillStyle = primary;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-14, -66, 28, 38, 9);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#fde68a";
  ctx.beginPath();
  ctx.arc(0, -80, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = primary;
  ctx.fillRect(-14, -88, 28, 6);
  ctx.strokeStyle = light;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-facing * 14, -85);
  ctx.lineTo(-facing * (23 + pullStrain * 8), -82 - pullStrain * 4);
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(facing * 6, -79, 2.4, 0, Math.PI * 2);
  ctx.fill();

  if (pullStrain > 0.35) {
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(-facing * 16, -88, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = light;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(facing * 4, -52);
  ctx.lineTo(facing * 34, -48);
  ctx.stroke();

  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.arc(facing * 35, -48, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawHorizontalArena(now) {
  const W = canvas.width;
  const H = canvas.height;
  const groundY = H * 0.81;
  const turfTop = groundY - Math.max(12, H * 0.045);
  const winShift = W * 0.27;
  const scale = Math.max(0.75, Math.min(1.55, H / 310));

  // Night stadium sky
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, "#020617");
  sky.addColorStop(0.62, "#0f172a");
  sky.addColorStop(1, "#1e293b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Floodlight beams
  [W * 0.14, W * 0.86].forEach((sx, idx) => {
    const beam = ctx.createLinearGradient(sx, 0, W / 2, groundY);
    beam.addColorStop(0, idx === 0 ? "rgba(56, 189, 248, 0.24)" : "rgba(251, 113, 133, 0.24)");
    beam.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(sx - 16, 0); ctx.lineTo(sx + 16, 0);
    ctx.lineTo(idx === 0 ? W * 0.65 : W * 0.96, groundY);
    ctx.lineTo(idx === 0 ? W * 0.04 : W * 0.35, groundY);
    ctx.closePath();
    ctx.fill();
  });

  // Grandstand bleachers
  const standTop = H * 0.25;
  const standH = H * 0.22;
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, standTop, W, standH);
  ctx.fillStyle = "#334155";
  ctx.fillRect(0, standTop + standH - 5, W, 6);

  // Cheering crowd
  const bounceSpeed = phase === "playing" ? 0.012 : 0.004;
  for (const fan of crowd) {
    const bob = Math.abs(Math.sin(now * bounceSpeed + fan.phase)) * (phase === "playing" ? 6 : 2);
    const fx = 14 + fan.u * (W - 28);
    const fy = standTop + (fan.row === 0 ? standH * 0.35 : standH * 0.68) - bob;
    ctx.fillStyle = fan.color;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(fx, fy, Math.max(3.5, 4.2 * scale), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Power Tension Gauge at top center
  const barW = Math.min(440, W * 0.56);
  const barX = (W - barW) / 2;
  const barY = Math.max(12, H * 0.05);
  const barH = Math.max(14, 15 * scale);
  ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
  ctx.beginPath(); ctx.roundRect(barX, barY, barW, barH, barH / 2); ctx.fill();

  const p1Ratio = 0.5 - smoothPos / 200;
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath(); ctx.roundRect(barX + 2, barY + 2, Math.max(4, (barW - 4) * p1Ratio), barH - 4, barH / 2); ctx.fill();
  ctx.fillStyle = "#fb7185";
  ctx.beginPath(); ctx.roundRect(barX + 2 + (barW - 4) * p1Ratio, barY + 2, Math.max(4, (barW - 4) * (1 - p1Ratio)), barH - 4, barH / 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(W / 2 - 1.5, barY - 2, 3, barH + 4);

  // Striped Stadium Turf
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#15803d" : "#166534";
    ctx.fillRect(i * (W / 14), turfTop, W / 14 + 1, H - turfTop);
  }

  // Glowing Win Lines & Center Chalk Line
  const leftWinX = W / 2 - winShift;
  const rightWinX = W / 2 + winShift;
  ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
  ctx.fillRect(0, turfTop, leftWinX, H - turfTop);
  ctx.fillStyle = "rgba(251, 113, 133, 0.22)";
  ctx.fillRect(rightWinX, turfTop, W - rightWinX, H - turfTop);

  ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(leftWinX, turfTop); ctx.lineTo(leftWinX, H); ctx.stroke();
  ctx.strokeStyle = "#fb7185";
  ctx.beginPath(); ctx.moveTo(rightWinX, turfTop); ctx.lineTo(rightWinX, H); ctx.stroke();
  ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
  ctx.setLineDash([7, 7]);
  ctx.beginPath(); ctx.moveTo(W / 2, turfTop); ctx.lineTo(W / 2, H); ctx.stroke();
  ctx.setLineDash([]);

  // Zone Labels
  ctx.font = `900 ${Math.round(12 * scale)}px system-ui`;
  ctx.textAlign = "center";
  ctx.fillStyle = "#bae6fd";
  ctx.fillText("P1 WIN", leftWinX / 2, H - 10);
  ctx.fillStyle = "#fecdd3";
  ctx.fillText(mode === "pvp" ? "P2 WIN" : "BOT WIN", rightWinX + (W - rightWinX) / 2, H - 10);

  // Rope, Flag & Athletes
  const flagX = W / 2 + (smoothPos / 100) * winShift;
  const ropeY = groundY - 48 * scale + Math.sin(now * 0.08) * ropeVibration * 0.5;
  const charOffset = Math.min(W * 0.22, 130 * scale);
  const p1X = flagX - charOffset;
  const p2X = flagX + charOffset;

  ctx.strokeStyle = "#92400e"; ctx.lineWidth = 10 * scale; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(p1X - 24 * scale, ropeY + 2); ctx.lineTo(p2X + 24 * scale, ropeY + 2); ctx.stroke();
  ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 6 * scale; ctx.setLineDash([11 * scale, 6 * scale]);
  ctx.beginPath(); ctx.moveTo(p1X - 24 * scale, ropeY); ctx.lineTo(p2X + 24 * scale, ropeY); ctx.stroke();
  ctx.setLineDash([]);

  // Center Flag
  ctx.fillStyle = "#facc15";
  ctx.fillRect(flagX - 3.5 * scale, ropeY - 4 * scale, 7 * scale, 10 * scale);
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.moveTo(flagX, ropeY + 4 * scale);
  ctx.lineTo(flagX - 13 * scale, ropeY + 28 * scale);
  ctx.lineTo(flagX + 13 * scale, ropeY + 28 * scale);
  ctx.closePath();
  ctx.fill();

  drawAthlete(p1X, groundY, 1, "#0284c7", "#7dd3fc", "#0369a1", strain.p1, scale);
  drawAthlete(p2X, groundY, -1, "#e11d48", "#fda4af", "#9f1239", strain.p2, scale);
}

function loop(now) {
  const dt = Math.min(2.2, (now - lastTime) / 16.667);
  lastTime = now;

  syncCanvasSize();

  if (phase === "playing" && mode !== "pvp") {
    const botIntervalMs = mode === "bot-pro" ? 165 : 265;
    botAccum += dt * 16.667;
    if (botAccum >= botIntervalMs) {
      botAccum = 0;
      pull("p2", true);
    }
  }

  smoothPos += (ropePos - smoothPos) * Math.min(1, 0.22 * dt);
  strain.p1 *= Math.pow(0.86, dt);
  strain.p2 *= Math.pow(0.86, dt);
  ropeVibration *= Math.pow(0.85, dt);

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawHorizontalArena(now);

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

  padsWrap.classList.toggle("single-pad", !isPvp);
  padP2.classList.toggle("hidden", !isPvp);

  p2LabelEl.textContent = isPvp ? "P2 (Pink)" : (mode === "bot-pro" ? "Pro Bot" : "Easy Bot");
  padP1Name.textContent = isPvp ? "PULL P1 💪" : "PULL ROPE 💪";
  padP1Key.textContent = isPvp ? "TAP FAST or [A]" : "TAP FAST or [A / SPACE]";
  syncCanvasSize();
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
  syncCanvasSize();
  GameSound.click();
});

window.addEventListener("resize", syncCanvasSize);

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  applyModeUI();
  updateHUD();
  requestAnimationFrame(loop);
});