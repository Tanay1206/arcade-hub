const canvas = document.getElementById("tower-canvas");
const ctx = canvas.getContext("2d");
const arenaEl = document.getElementById("arena");
const coachBanner = document.getElementById("coach-banner");
const p1LabelEl = document.getElementById("p1-label");
const p2LabelEl = document.getElementById("p2-label");
const floorsP1El = document.getElementById("floors-p1");
const floorsP2El = document.getElementById("floors-p2");
const livesP1El = document.getElementById("lives-p1");
const livesP2El = document.getElementById("lives-p2");
const scoreP2Box = document.getElementById("score-p2-box");
const bestBox = document.getElementById("best-box");
const bestValEl = document.getElementById("best-val");
const padsWrap = document.getElementById("pads");
const padP1 = document.getElementById("pad-p1");
const padP2 = document.getElementById("pad-p2");
const padP1Name = document.getElementById("pad-p1-name");
const padP1Key = document.getElementById("pad-p1-key");
const padP2Name = document.getElementById("pad-p2-name");
const padP2Key = document.getElementById("pad-p2-key");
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

const GAME_ID = "crane-tower";
const BEST_KEY = "arcadepulse_crane_best";
const LB_KEY = "arcadepulse_crane_lb";

// Standing-rectangle apartment dimensions (narrow surface area!)
const BLOCK_W = 44;
const BLOCK_H = 54;
const MAX_LIVES = 3;
const GROUND_Y = canvas.height - 32;
const HALF_W = canvas.width / 2;
const CABLE_LEN = 88;
const MAX_SWING_RAD = 0.64;

let mode = "solo"; // solo | pvp | bot
let phase = "idle"; // idle | countdown | playing | over
let bestSolo = GamePlatform.storage.get(BEST_KEY, 0);

const clouds = [
  { x: 45, y: 60, s: 0.9, v: 0.14 },
  { x: 205, y: 40, s: 1.1, v: 0.1 },
  { x: 355, y: 74, s: 0.85, v: 0.16 },
  { x: 460, y: 48, s: 1.0, v: 0.12 }
];

function createTowerState(playerKey, centerX, mainColor, trimColor, darkColor) {
  return {
    key: playerKey,
    cx: centerX,
    mainColor,
    trimColor,
    darkColor,
    // Foundation lobby (floor 0) — slightly wider base, then narrow standing apartments
    stack: [{ x: centerX, y: GROUND_Y - BLOCK_H / 2, w: BLOCK_W + 6, offset: 0 }],
    floors: 0,
    lives: MAX_LIVES,
    eliminated: false,
    cameraY: 0,
    swingPhase: playerKey === "p1" ? 0 : Math.PI,
    swingSpeed: 0.026, // Increases after EVERY drop!
    wobblePhase: 0,
    wobbleAmp: 0,      // Grows with sloppy placements -> shaky tower!
    lean: 0,           // Cumulative overhang from foundation center
    falling: null,     // { x, y, vx, vy, w, missed, rot, rotVel }
    reloadingUntil: 0,
    botCooldown: 0
  };
}

let p1 = createTowerState("p1", canvas.width / 2, "#2563eb", "#93c5fd", "#1e3a8a");
let p2 = createTowerState("p2", HALF_W + HALF_W / 2, "#e11d48", "#fda4af", "#881337");

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function renderScoreList(rows) {
  lbList.innerHTML = rows.length
    ? rows
        .map((s, i) => `<li><span>#${i + 1} ${escapeHtml(s.player_name || s.name)}</span><span class="score-tag">${s.score} floors</span></li>`)
        .join("")
    : `<li><span>No towers yet — be the first!</span></li>`;
}

async function loadLeaderboard() {
  const globalRows = await window.GlobalLeaderboard?.getTop(GAME_ID, { ascending: false, limit: 10 });
  if (globalRows) {
    lbHeading.textContent = "🌍 Global Top 10 Tallest Towers";
    renderScoreList(globalRows);
  } else {
    lbHeading.textContent = "🏆 Top 10 Tallest Towers (Local)";
    renderScoreList(GamePlatform.storage.get(LB_KEY, []));
  }
}

async function submitSoloScore(finalFloors) {
  if (finalFloors <= 0) return;
  const name = (nameInput.value.trim() || "Anonymous").slice(0, 14);
  GamePlatform.storage.set("arcadepulse_player", name);

  const localScores = GamePlatform.storage.get(LB_KEY, []);
  localScores.push({ name, score: finalFloors });
  localScores.sort((a, b) => b.score - a.score);
  GamePlatform.storage.set(LB_KEY, localScores.slice(0, 10));

  await window.GlobalLeaderboard?.submit(GAME_ID, name, finalFloors);
  await loadLeaderboard();
}

function getScreenPt(cx, cy) {
  const r = canvas.getBoundingClientRect();
  return {
    x: r.left + (cx / canvas.width) * r.width,
    y: r.top + (cy / canvas.height) * r.height
  };
}

function formatLives(n) {
  return "❤️".repeat(Math.max(0, n)) + "🖤".repeat(Math.max(0, MAX_LIVES - n));
}

function updateHUD() {
  floorsP1El.textContent = p1.floors;
  livesP1El.textContent = formatLives(p1.lives);
  bestValEl.textContent = bestSolo;

  if (mode !== "solo") {
    floorsP2El.textContent = p2.floors;
    livesP2El.textContent = formatLives(p2.lives);
  }
}

function setPadsLocked(locked) {
  padP1.classList.toggle("locked", locked || p1.eliminated);
  padP1.classList.toggle("out", p1.eliminated);
  if (mode === "pvp") {
    padP2.classList.toggle("locked", locked || p2.eliminated);
    padP2.classList.toggle("out", p2.eliminated);
  }
}

// Current visually swayed X of any block in the tower
function getVisualBlockX(t, idx) {
  const b = t.stack[idx];
  if (idx === 0 || t.wobbleAmp <= 0.1) return b.x;
  const heightRatio = idx / Math.max(3, t.floors);
  return b.x + Math.sin(t.wobblePhase) * t.wobbleAmp * heightRatio;
}

// True to-and-fro pendulum crane position
function getCraneBlockPos(t) {
  const theta = Math.sin(t.swingPhase) * MAX_SWING_RAD;
  const pivotY = 38 - t.cameraY;
  const x = t.cx + Math.sin(theta) * CABLE_LEN;
  const y = pivotY + Math.cos(theta) * CABLE_LEN;
  return { x, y, pivotY, theta };
}

function dropBlock(playerKey, isBot = false) {
  if (phase !== "playing") return;
  if (playerKey === "p2" && mode !== "pvp" && !isBot) return;

  const t = playerKey === "p1" ? p1 : p2;
  const now = performance.now();
  if (t.eliminated || t.falling || now < t.reloadingUntil) return;

  const padEl = playerKey === "p1" ? padP1 : padP2;
  padEl.classList.add("hit");
  setTimeout(() => padEl.classList.remove("hit"), 80);

  const pos = getCraneBlockPos(t);
  t.falling = {
    x: pos.x,
    y: pos.y,
    vx: 0,
    vy: 3.0,
    w: BLOCK_W,
    missed: false,
    rot: pos.theta * 0.25,
    rotVel: 0
  };
  // Crane speeds up after EVERY drop
  t.swingSpeed = Math.min(0.095, t.swingSpeed + 0.0028);
  GameSound.click();
}

function checkPvPResult() {
  if (mode === "solo") {
    if (p1.eliminated) finishSolo();
    return;
  }

  // If both players are eliminated -> highest floor count wins
  if (p1.eliminated && p2.eliminated) {
    if (p1.floors > p2.floors) finishPvP("p1");
    else if (p2.floors > p1.floors) finishPvP("p2");
    else finishPvP("tie");
    return;
  }

  // If one player is eliminated and the survivor ALREADY has more floors -> instant win
  if (p1.eliminated && p2.floors > p1.floors) {
    finishPvP("p2");
  } else if (p2.eliminated && p1.floors > p2.floors) {
    finishPvP("p1");
  }
}

function finishSolo() {
  phase = "over";
  setPadsLocked(true);
  const isNewBest = p1.floors > bestSolo;
  if (isNewBest) {
    bestSolo = p1.floors;
    GamePlatform.storage.set(BEST_KEY, bestSolo);
    GameFX.confetti();
    GameSound.win();
    GameFX.popBanner(coachBanner, `🏆 NEW RECORD: ${p1.floors} FLOORS STACKED!`, "win");
    GamePlatform.happyTime();
  } else {
    GameSound.fail();
    GameFX.popBanner(coachBanner, `TOWER COMPLETE! YOU STACKED ${p1.floors} FLOORS!`, "lose");
  }
  updateHUD();
  startBtn.textContent = "▶ Play Again";
  GamePlatform.gameplayStop();
  submitSoloScore(p1.floors);
}

function finishPvP(winner) {
  phase = "over";
  setPadsLocked(true);
  startBtn.textContent = "▶ Play Rematch";
  GamePlatform.gameplayStop();

  if (winner === "tie") {
    GameFX.popBanner(coachBanner, `🤝 TIE GAME! BOTH STACKED ${p1.floors} FLOORS!`, "warn");
    GameSound.pop();
    return;
  }

  if (winner === "p1") {
    GameFX.popBanner(coachBanner, `🏆 PLAYER 1 WINS! (${p1.floors} vs ${p2.floors} FLOORS)`, "win");
    GameFX.confetti();
    GameSound.win();
    GamePlatform.happyTime();
  } else {
    if (mode === "pvp") {
      GameFX.popBanner(coachBanner, `🏆 PLAYER 2 WINS! (${p2.floors} vs ${p1.floors} FLOORS)`, "win");
      GameFX.confetti();
      GameSound.win();
      GamePlatform.happyTime();
    } else {
      GameFX.popBanner(coachBanner, `🤖 BOT WINS! (${p2.floors} vs ${p1.floors} FLOORS)`, "lose");
      GameSound.fail();
    }
  }
}

function resetTowers() {
  if (mode === "solo") {
    p1 = createTowerState("p1", canvas.width / 2, "#2563eb", "#93c5fd", "#1e3a8a");
  } else {
    p1 = createTowerState("p1", HALF_W / 2, "#2563eb", "#93c5fd", "#1e3a8a");
    p2 = createTowerState("p2", HALF_W + HALF_W / 2, "#e11d48", "#fda4af", "#881337");
  }
}

async function startMatch() {
  if (phase === "countdown") return;

  if (phase === "over") {
    await GamePlatform.showMidgameAd(
      () => GameSound.setMuted(true),
      () => GameSound.setMuted(muteBtn.dataset.muted === "true")
    );
  }

  resetTowers();
  updateHUD();
  startBtn.disabled = true;

  if (mode === "solo") {
    phase = "playing";
    setPadsLocked(false);
    startBtn.disabled = false;
    startBtn.textContent = "↻ Restart Tower";
    GameSound.go();
    GameFX.popBanner(coachBanner, "DROP ON CENTER! CROOKED PIECES MAKE THE TOWER SHAKE!", "go");
    GamePlatform.gameplayStart();
  } else {
    phase = "countdown";
    setPadsLocked(true);
    GameFX.popBanner(coachBanner, "GET READY TO STACK...", "info");
    GameFX.countdown(() => {
      phase = "playing";
      setPadsLocked(false);
      startBtn.disabled = false;
      startBtn.textContent = "↻ Restart Match";
      p2.botCooldown = performance.now() + 700;
      const msg =
        mode === "pvp"
          ? "GO!! [A] vs [L] — STACK MORE FLOORS THAN YOUR RIVAL!"
          : "GO!! [A / SPACE] — OUT-STACK THE BOT!";
      GameFX.popBanner(coachBanner, msg, "go");
      GamePlatform.gameplayStart();
    });
  }
}

function failDrop(t, f, topX, landY, reasonText) {
  const dir = Math.sign(f.x - topX) || 1;
  f.missed = true;
  f.vx = dir * 2.6;
  f.rotVel = dir * 0.13;
  t.lives--;
  t.reloadingUntil = performance.now() + 550;

  const pt = getScreenPt(f.x, landY + t.cameraY);
  GameSound.fail();
  GameFX.shake(arenaEl);
  GameFX.sparks(pt.x, pt.y, "#ef4444", 9);
  GameFX.floatText(pt.x, pt.y - 12, reasonText, "#f87171");

  if (t.lives <= 0) {
    t.eliminated = true;
    setPadsLocked(false);
    if (mode !== "solo") {
      const who = t.key === "p1" ? "PLAYER 1" : (mode === "pvp" ? "PLAYER 2" : "BOT");
      GameFX.popBanner(coachBanner, `💥 ${who} IS OUT AT ${t.floors} FLOORS!`, "warn");
    }
  }
  updateHUD();
  checkPvPResult();
}

function updateTower(t, now) {
  // Smooth upward camera follow so crane always has room above tower
  const desiredCamY = Math.max(0, (t.floors - 1) * BLOCK_H);
  t.cameraY += (desiredCamY - t.cameraY) * 0.1;

  // Tower wobble oscillation (faster & stronger when unstable)
  if (t.wobbleAmp > 0.1) {
    t.wobblePhase += 0.045 + Math.min(0.04, t.wobbleAmp * 0.0025);
  }

  // Crane pendulum swing
  if (!t.eliminated) {
    t.swingPhase += phase === "playing" ? t.swingSpeed : 0.015;
  }

  // Bot AI for P2
  if (
    phase === "playing" &&
    t.key === "p2" &&
    mode === "bot" &&
    !t.eliminated &&
    !t.falling &&
    now >= t.botCooldown &&
    now >= t.reloadingUntil
  ) {
    const pos = getCraneBlockPos(t);
    const topVisualX = getVisualBlockX(t, t.stack.length - 1);
    const tolerance = 11 + Math.min(8, t.floors * 0.5);
    if (Math.abs(pos.x - topVisualX) < tolerance) {
      dropBlock("p2", true);
      t.botCooldown = now + 750 + Math.random() * 350;
    }
  }

  // Falling apartment physics
  if (t.falling) {
    const f = t.falling;
    f.vy += 0.58;
    f.x += f.vx;
    f.y += f.vy;

    if (f.missed) {
      f.rot += f.rotVel;
      if (f.y + t.cameraY > canvas.height + 80) t.falling = null;
      return;
    }

    // Level out slightly while falling
    f.rot *= 0.86;

    const topIdx = t.stack.length - 1;
    const topBlock = t.stack[topIdx];
    const topVisualX = getVisualBlockX(t, topIdx);
    const landY = topBlock.y - BLOCK_H;

    if (f.y >= landY) {
      const offset = f.x - topVisualX;
      const absOff = Math.abs(offset);

      // 1. Direct edge drop -> tips & falls right off!
      const maxEdgeOffset = BLOCK_W * 0.46; // Strict narrow surface!
      if (absOff > maxEdgeOffset) {
        failDrop(t, f, topVisualX, landY, "EDGE SLIP!");
        return;
      }

      // 2. Wrong piece on a wrongly-placed piece -> cumulative overhang topples it!
      const prevOff = topBlock.offset || 0;
      const sameBadDirection = Math.sign(prevOff) === Math.sign(offset) && Math.abs(prevOff) > 8 && absOff > 8;
      const newLean = (topBlock.x + offset) - t.cx;
      const maxLean = BLOCK_W * 0.82;

      if ((sameBadDirection && absOff + Math.abs(prevOff) > BLOCK_W * 0.62) || Math.abs(newLean) > maxLean) {
        failDrop(t, f, topVisualX, landY, "UNSTABLE! TIPPED!");
        return;
      }

      // 3. Successful landing!
      const isPerfect = absOff <= 6;
      const placedX = isPerfect ? topBlock.x : topBlock.x + offset;
      const placedOffset = isPerfect ? 0 : offset;

      t.stack.push({ x: placedX, y: landY, w: BLOCK_W, offset: placedOffset });
      t.floors++;
      t.falling = null;
      t.reloadingUntil = now + 240;

      // Update tower shakiness (wobble)
      if (isPerfect) {
        t.wobbleAmp = Math.max(0, t.wobbleAmp - 2.5);
      } else {
        t.wobbleAmp = Math.min(22, t.wobbleAmp + absOff * 0.32);
      }

      const pt = getScreenPt(placedX, landY + t.cameraY);
      if (isPerfect) {
        GameSound.merge(Math.min(2048, t.floors * 16));
        GameFX.sparks(pt.x, pt.y, "#facc15", 10);
        GameFX.floatText(pt.x, pt.y - 14, "PERFECT! ✨", "#facc15");
      } else {
        GameSound.pull();
        GameFX.sparks(pt.x, pt.y, t.trimColor, 6);
        const label = t.wobbleAmp > 10 ? "SHAKY! ⚠️" : `FLOOR ${t.floors}`;
        GameFX.floatText(pt.x, pt.y - 14, label, t.wobbleAmp > 10 ? "#f97316" : t.trimColor);
      }

      updateHUD();
      checkPvPResult();
    }
  }
}

/* --- 2D CONSTRUCTION SITE ARTWORK --- */

function drawConstructionBackdrop(clipX, clipW, camY) {
  // Daytime-to-sunset construction sky
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#1d4ed8");
  sky.addColorStop(0.55, "#60a5fa");
  sky.addColorStop(1, "#fde68a");
  ctx.fillStyle = sky;
  ctx.fillRect(clipX, 0, clipW, canvas.height);

  // Drifting clouds
  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  for (const c of clouds) {
    const cy = c.y + camY * 0.14;
    ctx.beginPath();
    ctx.arc(c.x, cy, 13 * c.s, 0, Math.PI * 2);
    ctx.arc(c.x + 12 * c.s, cy - 4 * c.s, 15 * c.s, 0, Math.PI * 2);
    ctx.arc(c.x + 25 * c.s, cy, 12 * c.s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant city skyline (parallax)
  const skyBase = canvas.height - 32 + camY * 0.32;
  ctx.fillStyle = "rgba(30, 58, 138, 0.28)";
  for (let bx = 12; bx < clipW - 20; bx += 48) {
    const bh = 70 + ((bx * 37) % 70);
    ctx.fillRect(clipX + bx, skyBase - bh, 34, bh + 60);
  }

  // Background silhouette crane
  ctx.strokeStyle = "rgba(30, 58, 138, 0.24)";
  ctx.lineWidth = 2;
  const bgCraneX = clipX + 36;
  ctx.beginPath();
  ctx.moveTo(bgCraneX, skyBase);
  ctx.lineTo(bgCraneX, skyBase - 165);
  ctx.moveTo(bgCraneX - 20, skyBase - 154);
  ctx.lineTo(bgCraneX + 58, skyBase - 154);
  ctx.stroke();
}

function drawGroundAndSite(clipX, clipW) {
  ctx.fillStyle = "#475569";
  ctx.fillRect(clipX, GROUND_Y, clipW, 44);
  ctx.fillStyle = "#334155";
  ctx.fillRect(clipX, GROUND_Y + 8, clipW, 36);

  // Hazard stripe curb
  const stripeW = 14;
  for (let x = clipX; x < clipX + clipW; x += stripeW) {
    ctx.fillStyle = Math.floor((x - clipX) / stripeW) % 2 === 0 ? "#facc15" : "#1e293b";
    ctx.fillRect(x, GROUND_Y, stripeW, 7);
  }

  // Construction cones
  [clipX + 24, clipX + clipW - 24].forEach((cx) => {
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(cx, GROUND_Y - 14);
    ctx.lineTo(cx - 7, GROUND_Y);
    ctx.lineTo(cx + 7, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cx - 3.5, GROUND_Y - 7, 7, 2.5);
  });
}

function drawOverheadCrane(clipX, clipW, cx, pivotY, blockX, blockY) {
  const boomY = pivotY - 16;
  ctx.fillStyle = "#eab308";
  ctx.fillRect(clipX, boomY, clipW, 14);
  ctx.strokeStyle = "#854d0e";
  ctx.lineWidth = 2;
  ctx.strokeRect(clipX, boomY, clipW, 14);

  ctx.beginPath();
  for (let x = clipX; x < clipX + clipW; x += 18) {
    ctx.moveTo(x, boomY);
    ctx.lineTo(x + 9, boomY + 14);
    ctx.lineTo(x + 18, boomY);
  }
  ctx.stroke();

  // Trolley
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(cx - 14, boomY + 12, 28, 7);
  ctx.fillStyle = "#facc15";
  ctx.fillRect(cx - 10, boomY + 14, 20, 3);

  // Steel cable
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, pivotY);
  ctx.lineTo(blockX, blockY - BLOCK_H / 2 - 4);
  ctx.stroke();

  // Pulley hook
  ctx.save();
  ctx.translate(blockX, blockY - BLOCK_H / 2 - 4);
  ctx.fillStyle = "#facc15";
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 1.8;
  ctx.fillRect(-7, -7, 14, 9);
  ctx.strokeRect(-7, -7, 14, 9);
  ctx.restore();
}

// Standing-rectangle apartment with single balcony door & railing
function drawApartmentBlock(x, y, w, h, mainColor, trimColor, darkColor, isBase = false, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  if (isBase) {
    // Concrete lobby foundation
    ctx.fillStyle = "#64748b";
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.strokeRect(-w / 2, -h / 2, w, h);

    // Tall lobby double-door
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-10, -10, 20, h / 2 + 10);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(-8, -7, 7, h / 2 + 5);
    ctx.fillRect(1, -7, 7, h / 2 + 5);
    ctx.restore();
    return;
  }

  // Main standing-rectangle facade
  ctx.fillStyle = mainColor;
  ctx.fillRect(-w / 2, -h / 2, w, h);

  // Concrete roof cornice & floor ledge
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(-w / 2 - 2, -h / 2, w + 4, 5);
  ctx.fillStyle = darkColor;
  ctx.fillRect(-w / 2, h / 2 - 4, w, 4);

  // Crisp 2D outline
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);

  // Single tall glass balcony door (centered)
  const doorW = 18;
  const doorH = 34;
  ctx.fillStyle = "#fef08a";
  ctx.fillRect(-doorW / 2, -h / 2 + 11, doorW, doorH);
  // Glass reflection highlight
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.fillRect(-doorW / 2 + 2, -h / 2 + 13, 5, doorH - 12);
  // Door frame & horizontal bar
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-doorW / 2, -h / 2 + 11, doorW, doorH);
  ctx.beginPath();
  ctx.moveTo(-doorW / 2, -h / 2 + 28);
  ctx.lineTo(doorW / 2, -h / 2 + 28);
  ctx.stroke();

  // Protruding Balcony Ledge & Railings at bottom of the door
  const balY = h / 2 - 14;
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(-w / 2 - 3, balY + 9, w + 6, 4);
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-w / 2 - 3, balY + 9, w + 6, 4);

  // Balcony railing bars
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 2, balY);
  ctx.lineTo(w / 2 + 2, balY);
  for (let rx = -w / 2; rx <= w / 2; rx += 7) {
    ctx.moveTo(rx, balY);
    ctx.lineTo(rx, balY + 9);
  }
  ctx.stroke();

  ctx.restore();
}

function drawSide(t, clipX, clipW, now) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(clipX, 0, clipW, canvas.height);
  ctx.clip();

  drawConstructionBackdrop(clipX, clipW, t.cameraY);

  ctx.translate(0, t.cameraY);
  drawGroundAndSite(clipX, clipW);

  // Draw stacked shaky tower
  t.stack.forEach((b, idx) => {
    const vx = getVisualBlockX(t, idx);
    const tilt = idx === 0 ? 0 : Math.sin(t.wobblePhase) * (t.wobbleAmp * 0.004) * (idx / Math.max(3, t.floors));
    drawApartmentBlock(vx, b.y, b.w, BLOCK_H, t.mainColor, t.trimColor, t.darkColor, idx === 0, tilt);
  });

  // Overhead crane + swinging apartment
  const pos = getCraneBlockPos(t);
  drawOverheadCrane(clipX, clipW, t.cx, pos.pivotY, pos.x, pos.y);

  if (!t.eliminated && !t.falling && now >= t.reloadingUntil && phase !== "over") {
    drawApartmentBlock(
      pos.x,
      pos.y,
      BLOCK_W,
      BLOCK_H,
      t.mainColor,
      t.trimColor,
      t.darkColor,
      false,
      pos.theta * 0.25
    );
  }

  // Falling apartment
  if (t.falling) {
    drawApartmentBlock(
      t.falling.x,
      t.falling.y,
      t.falling.w,
      BLOCK_H,
      t.mainColor,
      t.trimColor,
      t.darkColor,
      false,
      t.falling.rot
    );
  }

  ctx.restore();

  // Eliminated overlay badge in PvP
  if (t.eliminated && mode !== "solo") {
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
    ctx.fillRect(clipX, 0, clipW, canvas.height);
    ctx.fillStyle = "#f87171";
    ctx.font = "900 18px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(`OUT • ${t.floors} FLOORS`, clipX + clipW / 2, canvas.height / 2);
    ctx.restore();
  }
}

function loop(now) {
  for (const c of clouds) {
    c.x += c.v;
    if (c.x > canvas.width + 40) c.x = -40;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (mode === "solo") {
    updateTower(p1, now);
    drawSide(p1, 0, canvas.width, now);
  } else {
    updateTower(p1, now);
    updateTower(p2, now);
    drawSide(p1, 0, HALF_W, now);
    drawSide(p2, HALF_W, HALF_W, now);

    // Center steel beam divider
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(HALF_W - 3, 0, 6, canvas.height);
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(HALF_W - 1, 0, 2, canvas.height);
  }

  statusP1El.textContent = p1.eliminated ? "OUT!" : (p1.falling ? "DROPPING..." : "READY");
  statusP2El.textContent = p2.eliminated ? "OUT!" : (mode === "bot" ? "AUTO" : (p2.falling ? "DROPPING..." : "READY"));

  requestAnimationFrame(loop);
}

function applyModeUI() {
  const isSolo = mode === "solo";
  const isBot = mode === "bot";
  const isPhone = window.innerWidth <= 650 || window.matchMedia("(pointer: coarse)").matches;
  const autoSplit = isPhone && mode === "pvp";
  document.body.classList.toggle("tabletop", autoSplit);
  document.getElementById("tabletop-btn")?.classList.toggle("active", autoSplit);
}

  // Exit tabletop if switching to solo
  if (isSolo && document.body.classList.contains("tabletop")) {
    document.body.classList.remove("tabletop");
    tabletopBtn.classList.remove("active");
  }

  tabletopBtn.classList.toggle("hidden", isSolo);
  scoreP2Box.classList.toggle("hidden", isSolo);
  bestBox.classList.toggle("hidden", !isSolo);
  soloLbWrap.classList.toggle("hidden", !isSolo);
  padsWrap.classList.toggle("solo-pads", isSolo);
  padP2.classList.toggle("hidden", isSolo);

  p1LabelEl.textContent = isSolo ? "Floors" : "P1";
  padP1Name.textContent = isSolo ? "DROP FLOOR 🏗️" : "DROP P1 🏗️";
  padP1Key.textContent = isSolo ? "TAP or Press [A / SPACE]" : "TAP or Press [A]";

  p2LabelEl.textContent = isBot ? "Bot" : "P2";
  padP2Name.textContent = isBot ? "BOT 🏗️" : "DROP P2 🏗️";
  padP2Key.textContent = isBot ? "Auto-Stacking..." : "TAP or Press [L]";
  padP2.classList.toggle("bot-locked", isBot);

  startBtn.textContent = isSolo ? "▶ Start Game" : "▶ Start Match";
}

padP1.addEventListener("pointerdown", (e) => { e.preventDefault(); dropBlock("p1"); });
padP2.addEventListener("pointerdown", (e) => { e.preventDefault(); dropBlock("p2"); });

window.addEventListener("keydown", (e) => {
  if (document.activeElement === nameInput || e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === "a") dropBlock("p1");
  if (k === " " && mode === "solo" && phase === "playing") {
    e.preventDefault();
    dropBlock("p1");
    return;
  }
  if (k === "l" && mode === "pvp") dropBlock("p2");
  if (k === " " && (phase === "idle" || phase === "over")) {
    e.preventDefault();
    startMatch();
  }
});

modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    modeBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    mode = btn.dataset.mode;
    phase = "idle";
    resetTowers();
    applyModeUI();
    setPadsLocked(true);
    startBtn.disabled = false;
    updateHUD();
    const msg =
      mode === "solo"
        ? "STACK AS HIGH AS YOU CAN! CROOKED DROPS MAKE THE TOWER SHAKE!"
        : "PRESS START MATCH — STACK MORE FLOORS THAN YOUR RIVAL!";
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
  resetTowers();
  updateHUD();
  loadLeaderboard();
  requestAnimationFrame(loop);
});