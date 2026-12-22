const canvas = document.getElementById("bird-canvas");
const ctx = canvas.getContext("2d");
const stageWrap = document.getElementById("stage-wrap");
const scoreEl = document.getElementById("score");
const streakEl = document.getElementById("streak");
const bestEl = document.getElementById("best");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlaySub = document.getElementById("overlay-sub");
const medalBadge = document.getElementById("medal-badge");
const startBtn = document.getElementById("start-btn");
const shareBtn = document.getElementById("share-btn");
const muteBtn = document.getElementById("mute-btn");
const nameInput = document.getElementById("player-name");
const randNameBtn = document.getElementById("rand-name-btn");
const lbList = document.getElementById("lb-list");
const lbHeading = document.getElementById("lb-heading");

const GAME_ID = "floppy-bird";
const BEST_KEY = "arcadepulse_floppy_best";
const LB_KEY = "arcadepulse_floppy_lb";

// Crisp, gentle hop per click
const GRAVITY = 0.165;
const FLAP_VEL = -3.95;
const MAX_FALL = 4.6;
const PIPE_WIDTH = 64;
const PIPE_SPACING = 280;
const GROUND_H = 64;

let state = "idle"; // idle | playing | over
let score = 0;
let best = GamePlatform.storage.get(BEST_KEY, 0);
let bird = { x: 118, y: 245, vy: 0, rot: 0, wingPhase: 0 };
let pipes = [];
let scrollSpeed = 2.05;
let currentGap = 180;
let groundX = 0;
let lastTime = performance.now();

const clouds = [
  { x: 50, y: 78, s: 1.0 },
  { x: 210, y: 120, s: 0.8 },
  { x: 370, y: 65, s: 1.15 }
];

const skyline = Array.from({ length: 12 }, (_, i) => ({
  x: i * 48,
  w: 36 + (i % 3) * 10,
  h: 60 + ((i * 37) % 85)
}));

// 3-Stage Gradual Pace: Easy (0-5) -> Moderate (6-18) -> Tough (19+)
function updateDifficulty() {
  if (score <= 5) {
    scrollSpeed = 2.05 + score * 0.04;
    currentGap = 180 - score * 1.5;
  } else if (score <= 18) {
    scrollSpeed = 2.25 + (score - 5) * 0.065;
    currentGap = 172 - (score - 5) * 1.6;
  } else {
    scrollSpeed = Math.min(4.15, 3.1 + (score - 18) * 0.05);
    currentGap = Math.max(136, 151 - (score - 18) * 0.75);
  }
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function renderScoreList(rows) {
  lbList.innerHTML = rows.length
    ? rows
        .map((s, i) => `<li><span>#${i + 1} ${escapeHtml(s.player_name || s.name)}</span><span class="score-tag">${s.score}</span></li>`)
        .join("")
    : `<li><span>No scores yet — take flight!</span></li>`;
}

async function loadLeaderboard() {
  const globalRows = await window.GlobalLeaderboard?.getTop(GAME_ID, { ascending: false, limit: 10 });
  if (globalRows) {
    lbHeading.textContent = "🌍 Global Top 10 Flyers";
    renderScoreList(globalRows);
  } else {
    lbHeading.textContent = "🏆 Top 10 Flyers (Local)";
    renderScoreList(GamePlatform.storage.get(LB_KEY, []));
  }
}

async function submitScore(finalScore) {
  if (finalScore <= 0) return;
  const name = ArcadeProfile.setName(nameInput.value, true);
  nameInput.value = name;

  const localScores = GamePlatform.storage.get(LB_KEY, []);
  localScores.push({ name, score: finalScore });
  localScores.sort((a, b) => b.score - a.score);
  GamePlatform.storage.set(LB_KEY, localScores.slice(0, 10));

  await window.GlobalLeaderboard?.submit(GAME_ID, name, finalScore);
  await loadLeaderboard();
}

function updateStreakDisplay() {
  if (score >= 25) streakEl.textContent = "🔥 LEGEND";
  else if (score >= 12) streakEl.textContent = "🔥 ON FIRE";
  else if (score >= 5) streakEl.textContent = "⚡ HOT";
  else streakEl.textContent = "—";
}

function spawnPipe(startX) {
  const minTop = 76;
  const maxTop = canvas.height - GROUND_H - currentGap - 76;
  const topH = minTop + Math.random() * (maxTop - minTop);
  pipes.push({ x: startX, topH, gap: currentGap, passed: false });
}

function resetGame() {
  score = 0;
  updateDifficulty();
  bird = { x: 118, y: 245, vy: 0, rot: 0, wingPhase: 0 };
  pipes = [];
  spawnPipe(canvas.width + 130);
  spawnPipe(canvas.width + 130 + PIPE_SPACING);
  scoreEl.textContent = "0";
  updateStreakDisplay();
}

function startRun() {
  resetGame();
  state = "playing";
  overlay.classList.add("hidden");
  flap();
  GamePlatform.gameplayStart();
}

function flap() {
  if (state !== "playing") return;
  bird.vy = FLAP_VEL;
  bird.wingPhase = Math.PI;
  GameSound.flap ? GameSound.flap() : GameSound.click();
}

function endRun() {
  if (state === "over") return;
  state = "over";
  const isNewBest = ArcadeProfile.recordPlay(GAME_ID, BEST_KEY, score, false);
  ArcadeProfile.addCoins(score * 2);

  if (isNewBest && score > 0) {
    best = score;
    bestEl.textContent = best;
    GameFX.confetti();
    GameSound.win();
    GamePlatform.happyTime();
  } else {
    GameSound.fail();
  }

  GameFX.shake(stageWrap);
  GamePlatform.gameplayStop();

  medalBadge.classList.remove("hidden");
  if (score >= 25) medalBadge.textContent = "🏆";
  else if (score >= 15) medalBadge.textContent = "🥇";
  else if (score >= 8) medalBadge.textContent = "🥈";
  else if (score >= 3) medalBadge.textContent = "🥉";
  else medalBadge.classList.add("hidden");

  overlayTitle.textContent = isNewBest && score > 0 ? "🏆 New Best!" : "Game Over";
  overlaySub.textContent = `Pillars Cleared: ${score}  •  +${score * 2} Arcade Coins 🪙`;
  startBtn.textContent = "▶ Fly Again";
  shareBtn.classList.toggle("hidden", score <= 0);
  overlay.classList.remove("hidden");

  submitScore(score);
}

function drawPipe(p) {
  const capH = 24;
  const grad = ctx.createLinearGradient(p.x, 0, p.x + PIPE_WIDTH, 0);
  grad.addColorStop(0, "#059669");
  grad.addColorStop(0.35, "#34d399");
  grad.addColorStop(1, "#065f46");

  ctx.fillStyle = grad;
  ctx.fillRect(p.x, 0, PIPE_WIDTH, p.topH);
  ctx.fillRect(p.x - 5, p.topH - capH, PIPE_WIDTH + 10, capH);
  ctx.strokeStyle = "#022c22";
  ctx.lineWidth = 2;
  ctx.strokeRect(p.x - 5, p.topH - capH, PIPE_WIDTH + 10, capH);

  const botY = p.topH + p.gap;
  const botH = canvas.height - GROUND_H - botY;
  ctx.fillStyle = grad;
  ctx.fillRect(p.x, botY, PIPE_WIDTH, botH);
  ctx.fillRect(p.x - 5, botY, PIPE_WIDTH + 10, capH);
  ctx.strokeRect(p.x - 5, botY, PIPE_WIDTH + 10, capH);
}

function drawBird() {
  ctx.save();
  ctx.translate(bird.x, bird.y);
  ctx.rotate(bird.rot);

  ctx.fillStyle = "#facc15";
  ctx.beginPath(); ctx.ellipse(0, 0, 19, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = "#78350f"; ctx.stroke();

  ctx.fillStyle = "#fef08a";
  ctx.beginPath(); ctx.ellipse(-2, 4, 11, 7, 0, 0, Math.PI * 2); ctx.fill();

  const wingY = Math.sin(bird.wingPhase) * 6;
  ctx.fillStyle = "#fde047";
  ctx.beginPath(); ctx.ellipse(-6, 1 + wingY * 0.4, 10, 6, wingY * 0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(8, -5, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.beginPath(); ctx.arc(10, -5, 2.6, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = "#f97316";
  ctx.beginPath(); ctx.moveTo(16, -2); ctx.lineTo(27, 2); ctx.lineTo(16, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function loop(now) {
  const dt = Math.min(2.2, (now - lastTime) / 16.667);
  lastTime = now;

  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height - GROUND_H);
  sky.addColorStop(0, "#0284c7");
  sky.addColorStop(0.65, "#38bdf8");
  sky.addColorStop(1, "#bae6fd");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  for (const c of clouds) {
    if (state === "playing") c.x -= 0.32 * c.s * dt;
    if (c.x < -70) c.x = canvas.width + 60;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 18 * c.s, 0, Math.PI * 2);
    ctx.arc(c.x + 18 * c.s, c.y - 6 * c.s, 22 * c.s, 0, Math.PI * 2);
    ctx.arc(c.x + 38 * c.s, c.y, 16 * c.s, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
  for (const b of skyline) {
    if (state === "playing") b.x -= 0.55 * dt;
    if (b.x + b.w < 0) b.x = canvas.width + 20;
    ctx.fillRect(b.x, canvas.height - GROUND_H - b.h, b.w, b.h);
  }

  if (state === "playing") {
    bird.vy = Math.min(MAX_FALL, bird.vy + GRAVITY * dt);
    bird.y += bird.vy * dt;
    bird.rot = Math.max(-0.35, Math.min(0.95, bird.vy * 0.085));
    bird.wingPhase += 0.24 * dt;
    groundX = (groundX + scrollSpeed * dt) % 36;

    const lastPipe = pipes[pipes.length - 1];
    if (lastPipe && lastPipe.x < canvas.width - PIPE_SPACING) {
      spawnPipe(canvas.width + 40);
    }

    for (const p of pipes) {
      p.x -= scrollSpeed * dt;

      if (!p.passed && p.x + PIPE_WIDTH < bird.x) {
        p.passed = true;
        score++;
        updateDifficulty();
        scoreEl.textContent = score;
        updateStreakDisplay();
        GameSound.pop();
        if (score % 5 === 0) {
          const r = canvas.getBoundingClientRect();
          GameFX.floatText(r.left + r.width / 2, r.top + 90, `🔥 ${score} STREAK!`, "#facc15");
        }
      }

      const hitX = bird.x + 12 > p.x && bird.x - 12 < p.x + PIPE_WIDTH;
      if (hitX && (bird.y - 11 < p.topH || bird.y + 11 > p.topH + p.gap)) {
        endRun();
      }
    }
    pipes = pipes.filter((p) => p.x + PIPE_WIDTH > -20);

    if (bird.y + 14 >= canvas.height - GROUND_H || bird.y - 14 <= 0) {
      bird.y = Math.max(14, Math.min(canvas.height - GROUND_H - 14, bird.y));
      endRun();
    }
  } else if (state === "idle") {
    bird.y = 245 + Math.sin(now * 0.004) * 10;
    bird.wingPhase += 0.14 * dt;
  }

  for (const p of pipes) drawPipe(p);

  const gy = canvas.height - GROUND_H;
  ctx.fillStyle = "#16a34a";
  ctx.fillRect(0, gy, canvas.width, 16);
  ctx.fillStyle = "#4ade80";
  for (let x = -groundX; x < canvas.width + 36; x += 36) {
    ctx.fillRect(x, gy, 18, 6);
  }
  ctx.fillStyle = "#92400e";
  ctx.fillRect(0, gy + 16, canvas.width, GROUND_H - 16);

  drawBird();
  requestAnimationFrame(loop);
}

stageWrap.addEventListener("pointerdown", (e) => {
  if (e.target.closest("button")) return;
  e.preventDefault();
  if (state === "playing") flap();
});

startBtn.addEventListener("click", startRun);
shareBtn.addEventListener("click", () => ArcadeProfile.shareScore("Floppy Bird", `${score} pillars`));

window.addEventListener("keydown", (e) => {
  if (document.activeElement === nameInput) return;
  if (e.code === "Space" || e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
    e.preventDefault();
    if (state === "playing") flap();
    else startRun();
  }
});

muteBtn.addEventListener("click", () => {
  const m = GameSound.toggleMute();
  muteBtn.textContent = m ? "🔇" : "🔊";
});

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  ArcadeProfile.bindNameInput(nameInput, randNameBtn);
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  bestEl.textContent = best;
  loadLeaderboard();
  requestAnimationFrame(loop);
});