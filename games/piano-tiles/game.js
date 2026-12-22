const canvas = document.getElementById("piano-canvas");
const ctx = canvas.getContext("2d");
const stageWrap = document.getElementById("stage-wrap");
const scoreEl = document.getElementById("score");
const streakEl = document.getElementById("streak");
const bestEl = document.getElementById("best");
const themePill = document.getElementById("theme-pill");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlaySub = document.getElementById("overlay-sub");
const restartBtn = document.getElementById("restart-btn");
const shareBtn = document.getElementById("share-btn");
const muteBtn = document.getElementById("mute-btn");
const nameInput = document.getElementById("player-name");
const lbList = document.getElementById("lb-list");
const lbHeading = document.getElementById("lb-heading");

const GAME_ID = "piano-tiles";
const BEST_KEY = "arcadepulse_piano_best";
const LB_KEY = "arcadepulse_piano_lb";

const LANES = 3;
const W = canvas.width;
const H = canvas.height;
const LANE_W = W / LANES;
const TILE_H = 152;

const THEMES = [
  { name: "CLASSIC BLACK", fill: "#0f172a", top: "#334155", hold: "#38bdf8", glow: "rgba(56, 189, 248, 0.35)" },
  { name: "ROYAL BLUE",    fill: "#1d4ed8", top: "#60a5fa", hold: "#facc15", glow: "rgba(96, 165, 250, 0.4)" },
  { name: "EMERALD PULSE", fill: "#047857", top: "#34d399", hold: "#fef08a", glow: "rgba(52, 211, 153, 0.4)" },
  { name: "CRIMSON BEAT",  fill: "#be123c", top: "#fb7185", hold: "#fde047", glow: "rgba(251, 113, 133, 0.4)" },
  { name: "NEON VIOLET",   fill: "#6d28d9", top: "#c084fc", hold: "#38bdf8", glow: "rgba(192, 132, 252, 0.45)" },
  { name: "GOLDEN GRAND",  fill: "#b45309", top: "#facc15", hold: "#ffffff", glow: "rgba(250, 204, 21, 0.45)" }
];

const MELODY = [
  329.63, 329.63, 349.23, 392.00, 392.00, 349.23, 329.63, 293.66,
  261.63, 261.63, 293.66, 329.63, 329.63, 293.66, 293.66,
  329.63, 329.63, 349.23, 392.00, 392.00, 349.23, 329.63, 293.66,
  261.63, 261.63, 293.66, 329.63, 293.66, 261.63, 261.63,
  587.33, 523.25, 493.88, 440.00, 392.00, 329.63, 392.00, 440.00,
  587.33, 659.25, 587.33, 523.25, 493.88, 440.00, 392.00, 440.00,
  659.25, 622.25, 659.25, 622.25, 659.25, 493.88, 587.33, 523.25, 440.00,
  261.63, 329.63, 440.00, 493.88, 329.63, 415.30, 493.88, 523.25,
  261.63, 261.63, 392.00, 392.00, 440.00, 440.00, 392.00,
  349.23, 349.23, 329.63, 329.63, 293.66, 293.66, 261.63
];

// 3-Stage Gradual Pace: Easy (0-15) -> Moderate (16-45) -> Tough (46+)
function getTargetSpeed(s) {
  if (s <= 15) return 2.65 + (s / 15) * 0.8;                 // 2.65 -> 3.45
  if (s <= 45) return 3.45 + ((s - 15) / 30) * 1.8;          // 3.45 -> 5.25
  return Math.min(8.6, 5.25 + ((s - 45) / 65) * 3.35);       // 5.25 -> 8.6
}

const PianoAudio = (() => {
  let ctx = null;
  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function playNote(freq, sustain = false) {
    if (GameSound.isMuted()) return null;
    try {
      const c = getCtx();
      const now = c.currentTime;
      const dur = sustain ? 1.5 : 0.55;

      const osc1 = c.createOscillator();
      const osc2 = c.createOscillator();
      const gain = c.createGain();
      const g2 = c.createGain();

      osc1.type = "triangle";
      osc2.type = "sine";
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);
      g2.gain.setValueAtTime(0.22, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.26, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(sustain ? 0.12 : 0.001, now + dur);

      osc1.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(c.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + dur + 0.05);
      osc2.stop(now + dur + 0.05);

      return {
        stop() {
          try {
            const t = c.currentTime;
            gain.gain.cancelScheduledValues(t);
            gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
          } catch {}
        }
      };
    } catch {
      return null;
    }
  }

  return { playNote };
})();

let state = "ready"; // ready | playing | over
let score = 0;
let streak = 0;
let best = GamePlatform.storage.get(BEST_KEY, 0);
let speed = getTargetSpeed(0);
let tiles = [];
let noteIndex = 0;
let lastLane = -1;
let tilesSinceLong = 0;
let wrongFlash = null;
let laneGlow = [0, 0, 0];
let activeHolds = new Map();
let lastTime = performance.now();

function getTheme() {
  return THEMES[Math.floor(score / 25) % THEMES.length];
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
    : `<li><span>No scores yet — play the first song!</span></li>`;
}

async function loadLeaderboard() {
  const globalRows = await window.GlobalLeaderboard?.getTop(GAME_ID, { ascending: false, limit: 10 });
  if (globalRows) {
    lbHeading.textContent = "🌍 Global Top 10 Pianists";
    renderScoreList(globalRows);
  } else {
    lbHeading.textContent = "🏆 Top 10 Pianists (Local)";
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

function pickLane() {
  const options = [0, 1, 2].filter((l) => l !== lastLane);
  const chosen = options[Math.floor(Math.random() * options.length)];
  lastLane = chosen;
  return chosen;
}

function spawnTileAbove(topY, isStart = false) {
  const lane = isStart ? 1 : pickLane();

  const longChance = Math.min(0.15, 0.08 + score * 0.0008);
  const canSpawnLong = !isStart && score >= 6 && tilesSinceLong >= 4;
  const isLong = canSpawnLong && Math.random() < longChance;

  if (isLong) tilesSinceLong = 0;
  else tilesSinceLong++;

  const h = isLong ? TILE_H * (1.75 + Math.random() * 0.45) : TILE_H;

  tiles.push({
    lane,
    y: topY - h,
    h,
    isStart,
    isLong,
    hit: false,
    holding: false,
    holdProgress: 0,
    completed: false,
    completedAt: 0,
    freq: null,
    voice: null,
    flash: 0
  });
}

function resetGame() {
  score = 0;
  streak = 0;
  speed = getTargetSpeed(0);
  noteIndex = 0;
  lastLane = 1;
  tilesSinceLong = 0;
  wrongFlash = null;
  laneGlow = [0, 0, 0];
  activeHolds.clear();
  tiles = [];

  const startBottom = H - 80;
  spawnTileAbove(startBottom, true);
  let cursorY = tiles[0].y;
  for (let i = 0; i < 6; i++) {
    spawnTileAbove(cursorY, false);
    cursorY = tiles[tiles.length - 1].y;
  }

  state = "ready";
  scoreEl.textContent = "0";
  streakEl.textContent = "—";
  themePill.textContent = THEMES[0].name;
  overlay.classList.add("hidden");
  shareBtn.classList.add("hidden");
}

function updateHUD() {
  scoreEl.textContent = score;
  themePill.textContent = getTheme().name;
  if (streak >= 30) streakEl.textContent = `🔥 x${streak}`;
  else if (streak >= 10) streakEl.textContent = `⚡ x${streak}`;
  else streakEl.textContent = streak > 0 ? `x${streak}` : "—";
}

function getScreenPt(cx, cy) {
  const r = canvas.getBoundingClientRect();
  return {
    x: r.left + (cx / W) * r.width,
    y: r.top + (cy / H) * r.height
  };
}

function getNextRequiredTile() {
  let lowest = null;
  for (const t of tiles) {
    if (t.hit) continue;
    if (!lowest || t.y + t.h > lowest.y + lowest.h) {
      lowest = t;
    }
  }
  return lowest;
}

function completeLongTile(t) {
  if (t.completed) return;
  t.completed = true;
  t.completedAt = performance.now();
  t.holding = false;
  t.holdProgress = 1;
  score += 2;
  updateHUD();
  const pt = getScreenPt(t.lane * LANE_W + LANE_W / 2, Math.max(50, t.y + 30));
  GameFX.floatText(pt.x, pt.y, "HOLD +2 ✨", "#facc15");
  GameFX.sparks(pt.x, pt.y, "#facc15", 8);
}

function triggerGameOver(reason, flashLane, flashY, flashH) {
  if (state === "over") return;
  state = "over";

  for (const t of tiles) {
    t.voice?.stop?.();
    t.voice = null;
    t.holding = false;
  }
  activeHolds.clear();

  wrongFlash = { lane: flashLane, y: flashY, h: flashH, alpha: 1 };
  GameSound.fail();
  GameFX.shake(stageWrap);
  GamePlatform.gameplayStop();

  const isNewBest = ArcadeProfile.recordPlay(GAME_ID, BEST_KEY, score, false);
  ArcadeProfile.addCoins(Math.floor(score * 0.5));

  if (isNewBest && score > 0) {
    best = score;
    bestEl.textContent = best;
    GameFX.confetti();
    GameSound.win();
    GamePlatform.happyTime();
  }

  setTimeout(() => {
    overlayTitle.textContent = isNewBest && score > 0 ? "🏆 New Best!" : "🎹 Missed!";
    overlaySub.textContent = `${reason} • Score: ${score}`;
    shareBtn.classList.toggle("hidden", score <= 0);
    overlay.classList.remove("hidden");
    submitScore(score);
  }, 420);
}

function handleLanePress(lane, clickY, holdKey) {
  if (state === "over") return;

  laneGlow[lane] = 1;

  // 1. Allow re-tapping / resuming an already-started incomplete long key in this lane
  if (state === "playing") {
    const resumable = tiles.find(
      (t) =>
        t.lane === lane &&
        t.isLong &&
        t.hit &&
        !t.completed &&
        t.y + t.h > 0 &&
        t.y < H &&
        (clickY === null || (clickY >= t.y - 28 && clickY <= t.y + t.h + 28))
    );

    if (resumable) {
      resumable.holding = true;
      resumable.flash = 1;
      resumable.holdProgress = Math.min(1, resumable.holdProgress + 0.24);
      resumable.voice?.stop?.();
      resumable.voice = PianoAudio.playNote(resumable.freq || MELODY[noteIndex % MELODY.length], true);
      activeHolds.set(holdKey, resumable);

      const pt = getScreenPt(lane * LANE_W + LANE_W / 2, Math.min(H - 40, resumable.y + resumable.h / 2));
      GameFX.sparks(pt.x, pt.y, getTheme().hold, 5);

      if (resumable.holdProgress >= 1) {
        completeLongTile(resumable);
      }
      return;
    }
  }

  const nextTile = getNextRequiredTile();
  if (!nextTile) return;

  if (state === "ready") {
    const validStartLane = nextTile.lane === lane;
    const validStartY = clickY === null || (clickY >= nextTile.y - 24 && clickY <= nextTile.y + nextTile.h + 24);
    if (!validStartLane || !validStartY) return;
    state = "playing";
    GamePlatform.gameplayStart();
  }

  // Grace window: ignore an extra rapid tap right after completing a long key in this lane
  if (lane !== nextTile.lane) {
    const now = performance.now();
    const justFinishedLong = tiles.some(
      (t) =>
        t.lane === lane &&
        t.isLong &&
        t.completed &&
        now - t.completedAt < 260 &&
        (clickY === null || (clickY >= t.y - 28 && clickY <= t.y + t.h + 28))
    );
    if (justFinishedLong) return;

    const yPos = clickY === null ? nextTile.y : Math.max(0, clickY - TILE_H / 2);
    triggerGameOver("Tap the lowest tile first!", lane, yPos, TILE_H);
    return;
  }

  if (clickY !== null && (clickY < nextTile.y - 26 || clickY > nextTile.y + nextTile.h + 26)) {
    const yPos = Math.max(0, clickY - TILE_H / 2);
    triggerGameOver("You tapped a white tile!", lane, yPos, TILE_H);
    return;
  }

  nextTile.hit = true;
  nextTile.flash = 1;

  const freq = MELODY[noteIndex % MELODY.length];
  nextTile.freq = freq;
  noteIndex++;

  if (nextTile.isLong) {
    nextTile.holding = true;
    nextTile.holdProgress = 0.16;
    nextTile.voice = PianoAudio.playNote(freq, true);
    activeHolds.set(holdKey, nextTile);
    score += 1;
    streak += 1;
  } else {
    PianoAudio.playNote(freq, false);
    nextTile.completed = true;
    score += 1;
    streak += 1;
  }

  const pt = getScreenPt(lane * LANE_W + LANE_W / 2, Math.min(H - 40, nextTile.y + nextTile.h / 2));
  GameFX.sparks(pt.x, pt.y, getTheme().hold, 6);
  updateHUD();
}

function handleLaneRelease(holdKey) {
  const tile = activeHolds.get(holdKey);
  if (!tile) return;
  activeHolds.delete(holdKey);
  tile.holding = false;
  tile.voice?.stop?.();
  tile.voice = null;
}

function loop(now) {
  const dt = Math.min(2.2, (now - lastTime) / 16.667);
  lastTime = now;

  if (state === "playing") {
    speed = getTargetSpeed(score);

    for (const t of tiles) {
      t.y += speed * dt;
      if (t.flash > 0) t.flash = Math.max(0, t.flash - 0.06 * dt);

      if (t.isLong && t.holding && !t.completed) {
        t.holdProgress = Math.min(1, t.holdProgress + (speed * dt) / (t.h * 0.85));
        if (t.holdProgress >= 1) {
          completeLongTile(t);
        }
      }

      if (!t.hit && t.y >= H - 4) {
        triggerGameOver("A tile slipped past!", t.lane, H - t.h, t.h);
        break;
      }
    }

    let highestY = tiles.length ? Math.min(...tiles.map((t) => t.y)) : 0;
    while (highestY > -TILE_H) {
      spawnTileAbove(highestY, false);
      highestY = tiles[tiles.length - 1].y;
    }

    tiles = tiles.filter((t) => t.y < H + 40);
  }

  for (let i = 0; i < LANES; i++) {
    laneGlow[i] = Math.max(0, laneGlow[i] - 0.07 * dt);
  }

  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, W, H);

  const theme = getTheme();

  for (let i = 0; i < LANES; i++) {
    if (laneGlow[i] > 0.01) {
      ctx.fillStyle = theme.glow;
      ctx.globalAlpha = laneGlow[i] * 0.45;
      ctx.fillRect(i * LANE_W, 0, LANE_W, H);
      ctx.globalAlpha = 1;
    }
  }

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  for (let i = 1; i < LANES; i++) {
    ctx.beginPath();
    ctx.moveTo(i * LANE_W, 0);
    ctx.lineTo(i * LANE_W, H);
    ctx.stroke();
  }

  for (const t of tiles) {
    const x = t.lane * LANE_W + 4;
    const w = LANE_W - 8;
    const y = t.y + 2;
    const h = t.h - 4;

    ctx.save();
    if (t.completed || (t.hit && !t.isLong)) {
      ctx.globalAlpha = 0.26;
    }

    ctx.fillStyle = t.isStart ? "#10b981" : theme.fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();

    ctx.fillStyle = t.isStart ? "#6ee7b7" : theme.top;
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 4, w - 8, 8, 4);
    ctx.fill();

    if (t.isLong) {
      const barX = x + w / 2 - 7;
      const barTop = y + 22;
      const barH = h - 44;

      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      ctx.beginPath();
      ctx.roundRect(barX, barTop, 14, barH, 7);
      ctx.fill();

      const fillH = barH * t.holdProgress;
      if (fillH > 0) {
        ctx.fillStyle = theme.hold;
        ctx.beginPath();
        ctx.roundRect(barX, barTop + (barH - fillH), 14, fillH, 7);
        ctx.fill();
      }

      ctx.fillStyle = t.holding || t.completed ? theme.hold : "#ffffff";
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h - 22, 11, 0, Math.PI * 2);
      ctx.fill();

      if (!t.hit) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "900 12px system-ui";
        ctx.textAlign = "center";
        ctx.fillText("HOLD", x + w / 2, y + 26);
      }
    }

    if (t.isStart && !t.hit) {
      ctx.fillStyle = "#022c22";
      ctx.font = "900 22px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("START", x + w / 2, y + h / 2);
    }

    ctx.restore();
  }

  if (wrongFlash) {
    ctx.fillStyle = `rgba(239, 68, 68, ${wrongFlash.alpha * 0.85})`;
    ctx.fillRect(wrongFlash.lane * LANE_W, wrongFlash.y, LANE_W, wrongFlash.h);
  }

  requestAnimationFrame(loop);
}

canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * W;
  const y = ((e.clientY - rect.top) / rect.height) * H;
  const lane = Math.max(0, Math.min(LANES - 1, Math.floor(x / LANE_W)));
  handleLanePress(lane, y, `p_${e.pointerId}`);
});

window.addEventListener("pointerup", (e) => handleLaneRelease(`p_${e.pointerId}`));
window.addEventListener("pointercancel", (e) => handleLaneRelease(`p_${e.pointerId}`));

const KEY_MAP = {
  a: 0, A: 0, ArrowLeft: 0, "1": 0,
  s: 1, S: 1, ArrowDown: 1, "2": 1,
  d: 2, D: 2, ArrowRight: 2, "3": 2
};

window.addEventListener("keydown", (e) => {
  if (document.activeElement === nameInput || e.repeat) return;
  if (e.key in KEY_MAP) {
    e.preventDefault();
    handleLanePress(KEY_MAP[e.key], null, `k_${KEY_MAP[e.key]}`);
  } else if (e.key === " " && state === "over") {
    e.preventDefault();
    resetGame();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.key in KEY_MAP) {
    handleLaneRelease(`k_${KEY_MAP[e.key]}`);
  }
});

restartBtn.addEventListener("click", async () => {
  await GamePlatform.showMidgameAd(
    () => GameSound.setMuted(true),
    () => GameSound.setMuted(muteBtn.dataset.muted === "true")
  );
  resetGame();
});

shareBtn.addEventListener("click", () => ArcadeProfile.shareScore("Piano Rush", `${score} notes`));

muteBtn.addEventListener("click", () => {
  const m = GameSound.toggleMute();
  muteBtn.dataset.muted = String(m);
  muteBtn.textContent = m ? "🔇" : "🔊";
});

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  ArcadeProfile.bindNameInput(nameInput);
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  bestEl.textContent = best;
  resetGame();
  loadLeaderboard();
  requestAnimationFrame(loop);
});