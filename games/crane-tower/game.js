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
const streakP1El = document.getElementById("streak-p1");
const scoreP2Box = document.getElementById("score-p2-box");
const bestBox = document.getElementById("best-box");
const bestValEl = document.getElementById("best-val");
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
const soloLbWrap = document.getElementById("solo-lb-wrap");
const nameInput = document.getElementById("player-name");
const randNameBtn = document.getElementById("rand-name-btn");
const lbList = document.getElementById("lb-list");
const lbHeading = document.getElementById("lb-heading");

const GAME_ID = "crane-tower";
const BEST_KEY = "arcadepulse_crane_best";
const LB_KEY = "arcadepulse_crane_lb";

const BASE_BLOCK_W = 62;
const BLOCK_H = 52;
const SWING_AMP = 82;

// Color palette changes every 15 floors!
const COLOR_TIERS = [
  { name: "RED",    main: "#dc2626", trim: "#fecaca", dark: "#991b1b" }, // 1 - 15
  { name: "BLUE",   main: "#2563eb", trim: "#bfdbfe", dark: "#1e40af" }, // 16 - 30
  { name: "GREEN",  main: "#059669", trim: "#a7f3d0", dark: "#065f46" }, // 31 - 45
  { name: "GOLD",   main: "#d97706", trim: "#fde68a", dark: "#92400e" }, // 46 - 60
  { name: "PURPLE", main: "#7c3aed", trim: "#ddd6fe", dark: "#5b21b6" }  // 61+
];

function getTierColors(floorIndex) {
  const tier = Math.min(COLOR_TIERS.length - 1, Math.floor(floorIndex / 15));
  return COLOR_TIERS[tier];
}

let mode = "solo"; // solo | pvp | bot
let phase = "idle"; // idle | countdown | playing | over
let bestSolo = GamePlatform.storage.get(BEST_KEY, 0);
let lastTime = performance.now();

const clouds = Array.from({ length: 6 }, (_, i) => ({
  x: i * 115,
  y: 38 + (i % 3) * 28,
  s: 0.85 + (i % 3) * 0.15,
  v: 0.14 + (i % 3) * 0.05
}));

const cityBuildings = Array.from({ length: 14 }, (_, i) => ({
  x: i * 44,
  w: 34 + (i % 3) * 10,
  h: 65 + ((i * 43) % 105)
}));

function makeTower(id) {
  return {
    id,
    stack: [], // Starts empty — Floor 1 lands directly on the ground!
    nextBlockW: BASE_BLOCK_W,
    floors: 0,
    lives: 3,
    streak: 0,
    eliminated: false,
    swingPhase: id === "p1" ? 0 : Math.PI,
    swingSpeed: 0.017, // Calm, enjoyable starting pace (locked to 60fps via dt)
    wobblePhase: 0,
    wobbleAmp: 0,
    camFloors: 0,
    falling: null,
    reloadingUntil: 0,
    botNextDrop: 0
  };
}

let p1 = makeTower("p1");
let p2 = makeTower("p2");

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
    : `<li><span>No towers yet — stack the first!</span></li>`;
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

async function submitSoloScore(floors) {
  if (floors <= 0) return;
  const name = ArcadeProfile.setName(nameInput.value, true);
  nameInput.value = name;

  const localScores = GamePlatform.storage.get(LB_KEY, []);
  localScores.push({ name, score: floors });
  localScores.sort((a, b) => b.score - a.score);
  GamePlatform.storage.set(LB_KEY, localScores.slice(0, 10));

  await window.GlobalLeaderboard?.submit(GAME_ID, name, floors);
  await loadLeaderboard();
}

function resetTowers() {
  p1 = makeTower("p1");
  p2 = makeTower("p2");
}

function updateHUD() {
  floorsP1El.textContent = p1.floors;
  floorsP2El.textContent = p2.floors;
  livesP1El.textContent = p1.lives > 0 ? "❤️".repeat(p1.lives) : "💀";
  livesP2El.textContent = p2.lives > 0 ? "❤️".repeat(p2.lives) : "💀";
  bestValEl.textContent = bestSolo;

  if (p1.streak >= 2) {
    streakP1El.textContent = `🔥 x${p1.streak}`;
    streakP1El.classList.remove("hidden");
  } else {
    streakP1El.classList.add("hidden");
  }
}

function setPadsLocked(locked) {
  padP1.classList.toggle("locked", locked || p1.eliminated);
  if (mode === "pvp") padP2.classList.toggle("locked", locked || p2.eliminated);
}

function getBlockVisualX(t, idx) {
  const base = t.stack[idx].x;
  if (idx === 0 || t.wobbleAmp <= 0.1) return base;
  const heightFactor = idx / Math.max(4, t.floors);
  return base + Math.sin(t.wobblePhase) * t.wobbleAmp * heightFactor;
}

function getCraneWorldPos(t) {
  const theta = Math.sin(t.swingPhase) * 0.52;
  const x = Math.sin(theta) * SWING_AMP * 1.42;
  const topY = t.stack.length * BLOCK_H;
  const y = topY + 136 - Math.cos(theta) * 16;
  return { x, y, theta };
}

function dropBlock(playerId, isBot = false) {
  if (phase !== "playing") return;
  if (playerId === "p2" && mode !== "pvp" && !isBot) return;

  const t = playerId === "p1" ? p1 : p2;
  const now = performance.now();
  if (t.eliminated || t.falling || now < t.reloadingUntil) return;

  const padEl = playerId === "p1" ? padP1 : padP2;
  padEl.classList.add("hit");
  setTimeout(() => padEl.classList.remove("hit"), 80);

  GameSound.craneRelease ? GameSound.craneRelease() : GameSound.click();
  const pos = getCraneWorldPos(t);
  t.falling = {
    x: pos.x,
    y: pos.y,
    vx: 0,
    vy: -4.2,
    rot: pos.theta * 0.2,
    vrot: 0,
    w: t.nextBlockW,
    colors: getTierColors(t.floors),
    missed: false
  };
}

function handleLanding(t) {
  const isFirstFloor = t.stack.length === 0;

  if (isFirstFloor) {
    // Floor 1 lands directly on the solid street floor!
    t.stack.push({ x: t.falling.x, w: t.falling.w, colors: t.falling.colors });
    t.floors = 1;
    t.falling = null;
    t.reloadingUntil = performance.now() + 260;
    GameSound.craneLand ? GameSound.craneLand() : GameSound.pull();
    updateHUD();
    return;
  }

  const topIdx = t.stack.length - 1;
  const topBlock = t.stack[topIdx];
  const targetX = getBlockVisualX(t, topIdx);
  const dx = t.falling.x - targetX;
  const absDx = Math.abs(dx);
  const maxAllowed = (topBlock.w + t.falling.w) * 0.44;

  if (absDx > maxAllowed) {
    t.falling.missed = true;
    t.falling.vx = dx >= 0 ? 3.0 : -3.0;
    t.falling.vy = -2.0;
    t.falling.vrot = dx >= 0 ? 0.12 : -0.12;
    t.lives--;
    t.streak = 0;
    GameSound.fail();
    GameFX.shake(arenaEl);
    updateHUD();

    if (t.lives <= 0) {
      t.eliminated = true;
      setPadsLocked(false);
      checkMatchEnd();
    }
    return;
  }

  const isPerfect = absDx <= 9;
  const landedX = isPerfect ? targetX : t.falling.x;
  // Very slow, gradual shrink so players stay engaged and reach high floors
  const newW = isPerfect ? t.falling.w : Math.max(28, t.falling.w - absDx * 0.12);

  t.stack.push({ x: landedX, w: newW, colors: t.falling.colors });
  t.nextBlockW = newW;
  t.floors++;
  t.falling = null;
  t.reloadingUntil = performance.now() + 260;

  // Very gradual speed increase (stays fun for a long time, tough only at high floors)
  t.swingSpeed = Math.min(0.048, t.swingSpeed + 0.00065);

  if (isPerfect) {
    t.streak++;
    t.wobbleAmp = Math.max(0, t.wobbleAmp - 2.5);
    GameSound.merge ? GameSound.merge(Math.min(1024, t.floors * 16)) : GameSound.pop();
    if (t.id === "p1" && t.streak >= 2) {
      const r = arenaEl.getBoundingClientRect();
      GameFX.floatText(r.left + r.width / 2, r.top + 85, `🔥 PERFECT x${t.streak}!`, "#facc15");
    }
  } else {
    t.streak = 0;
    t.wobbleAmp = Math.min(14, t.wobbleAmp + absDx * 0.14);
    GameSound.craneLand ? GameSound.craneLand() : GameSound.pull();
  }

  // Celebrate new color tier every 15 floors!
  if (t.id === "p1" && t.floors > 0 && t.floors % 15 === 0) {
    const nextTier = getTierColors(t.floors);
    GameFX.popBanner(coachBanner, `✨ FLOOR ${t.floors}! ENTERING ${nextTier.name} APARTMENT TIER!`, "win");
  }

  updateHUD();
  checkMatchEnd();
}

function checkMatchEnd() {
  if (mode === "solo") {
    if (p1.eliminated) finishGame("solo");
    return;
  }
  if (p1.eliminated && p2.eliminated) {
    if (p1.floors > p2.floors) finishGame("p1");
    else if (p2.floors > p1.floors) finishGame("p2");
    else finishGame("tie");
  } else if (p1.eliminated && p2.floors > p1.floors) {
    finishGame("p2");
  } else if (p2.eliminated && p1.floors > p2.floors) {
    finishGame("p1");
  }
}

function finishGame(result) {
  phase = "over";
  setPadsLocked(true);
  startBtn.textContent = mode === "solo" ? "▶ Play Again" : "▶ Play Rematch";

  if (result === "solo") {
    const isNewBest = ArcadeProfile.recordPlay(GAME_ID, BEST_KEY, p1.floors, false);
    ArcadeProfile.addCoins(p1.floors * 2);
    shareBtn.classList.toggle("hidden", p1.floors <= 0);

    if (isNewBest && p1.floors > 0) {
      bestSolo = p1.floors;
      updateHUD();
      GameFX.confetti();
      GameSound.win();
      GameFX.popBanner(coachBanner, `🏆 NEW PERSONAL BEST: ${p1.floors} FLOORS!`, "win");
      GamePlatform.happyTime();
    } else {
      GameSound.fail();
      GameFX.popBanner(coachBanner, `🏗️ TOWER COMPLETE: ${p1.floors} FLOORS!`, "lose");
    }
    submitSoloScore(p1.floors);
  } else if (result === "p1") {
    GameFX.popBanner(coachBanner, `🏆 PLAYER 1 WINS (${p1.floors} vs ${p2.floors})!`, "win");
    GameFX.confetti();
    GameSound.win();
    GamePlatform.happyTime();
  } else if (result === "p2") {
    if (mode === "pvp") {
      GameFX.popBanner(coachBanner, `🏆 PLAYER 2 WINS (${p2.floors} vs ${p1.floors})!`, "win");
      GameFX.confetti();
      GameSound.win();
      GamePlatform.happyTime();
    } else {
      GameFX.popBanner(coachBanner, `🤖 BOT WINS (${p2.floors} vs ${p1.floors})!`, "lose");
      GameSound.fail();
    }
  } else {
    GameFX.popBanner(coachBanner, `🤝 DRAW! BOTH STACKED ${p1.floors} FLOORS!`, "info");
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

  resetTowers();
  updateHUD();
  shareBtn.classList.add("hidden");
  startBtn.disabled = true;
  setPadsLocked(true);

  if (mode === "solo") {
    phase = "playing";
    setPadsLocked(false);
    startBtn.disabled = false;
    startBtn.textContent = "↻ Restart Game";
    GameSound.go();
    GameFX.popBanner(coachBanner, "STACK SMOOTHLY! REACH FLOOR 15 TO UNLOCK BLUE APARTMENTS!", "go");
    GamePlatform.gameplayStart();
  } else {
    phase = "countdown";
    GameFX.popBanner(coachBanner, "GET READY TO BUILD...", "info");
    GameFX.countdown(() => {
      phase = "playing";
      setPadsLocked(false);
      startBtn.disabled = false;
      startBtn.textContent = "↻ Restart Match";
      p2.botNextDrop = performance.now() + 900;
      GameFX.popBanner(
        coachBanner,
        mode === "pvp" ? "GO!! [A] vs [L] — HIGHEST TOWER WINS!" : "GO!! OUT-STACK THE BOT!",
        "go"
      );
      GamePlatform.gameplayStart();
    });
  }
}

function updateTower(t, now, dt) {
  t.swingPhase += (phase === "playing" ? t.swingSpeed : 0.011) * dt;
  t.wobblePhase += 0.04 * dt;
  const targetCam = Math.max(0, t.stack.length - 3);
  t.camFloors += (targetCam - t.camFloors) * Math.min(1, 0.08 * dt);

  if (phase === "playing" && mode === "bot" && t.id === "p2" && !t.eliminated && !t.falling && now >= t.botNextDrop && now >= t.reloadingUntil) {
    const pos = getCraneWorldPos(t);
    const targetX = t.stack.length === 0 ? 0 : getBlockVisualX(t, t.stack.length - 1);
    if (Math.abs(pos.x - targetX) < 16) {
      dropBlock("p2", true);
      t.botNextDrop = now + 950 + Math.random() * 450;
    }
  }

  if (t.falling) {
    t.falling.x += t.falling.vx * dt;
    t.falling.y += t.falling.vy * dt;
    t.falling.vy -= 0.42 * dt;
    t.falling.rot += t.falling.vrot * dt;

    const landingY = t.stack.length * BLOCK_H;
    if (!t.falling.missed && t.falling.y <= landingY) {
      t.falling.y = landingY;
      handleLanding(t);
    } else if (t.falling.missed && t.falling.y < t.camFloors * BLOCK_H - 180) {
      t.falling = null;
      t.reloadingUntil = now + 350;
    }
  }
}

// Crisp 2D Architectural Apartment with Standing Balcony Door & Railing
function drawApartmentBlock(x, y, w, h, colors, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Main rectangular wall
  ctx.fillStyle = colors.main;
  ctx.fillRect(-w / 2, -h, w, h);

  // Concrete roof cornice slab
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(-w / 2 - 2, -h, w + 4, 5);
  ctx.fillStyle = colors.dark;
  ctx.fillRect(-w / 2, -4, w, 4);

  // Crisp 2D outline
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2, -h, w, h);

  // Tall glass balcony door
  const doorW = Math.max(12, Math.min(20, w * 0.38));
  const doorH = h * 0.62;
  const doorY = -h + 10;
  ctx.fillStyle = "#fef08a";
  ctx.fillRect(-doorW / 2, doorY, doorW, doorH);

  // Glass reflection streak
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.fillRect(-doorW / 2 + 2, doorY + 2, Math.max(3, doorW * 0.28), doorH - 10);

  // Door frame & mid bar
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-doorW / 2, doorY, doorW, doorH);
  ctx.beginPath();
  ctx.moveTo(-doorW / 2, doorY + doorH * 0.5);
  ctx.lineTo(doorW / 2, doorY + doorH * 0.5);
  ctx.stroke();

  // Protruding Balcony Ledge + Railings
  const balTop = -15;
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(-w / 2 - 3, -6, w + 6, 4);
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.3;
  ctx.strokeRect(-w / 2 - 3, -6, w + 6, 4);

  ctx.strokeStyle = colors.trim;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 2, balTop);
  ctx.lineTo(w / 2 + 2, balTop);
  for (let rx = -w / 2; rx <= w / 2; rx += 7) {
    ctx.moveTo(rx, balTop);
    ctx.lineTo(rx, -6);
  }
  ctx.stroke();

  ctx.restore();
}

function drawTowerScene(t, viewW, viewH, now, label) {
  // Dynamic sky: Daylight (0-15) -> Warm Sunset (15-35) -> Twilight Night (35+)
  const sky = ctx.createLinearGradient(0, 0, 0, viewH);
  if (t.floors < 15) {
    sky.addColorStop(0, "#1d4ed8");
    sky.addColorStop(0.58, "#60a5fa");
    sky.addColorStop(1, "#fde68a");
  } else if (t.floors < 35) {
    sky.addColorStop(0, "#4c1d95");
    sky.addColorStop(0.55, "#db2777");
    sky.addColorStop(1, "#fdba74");
  } else {
    sky.addColorStop(0, "#020617");
    sky.addColorStop(0.6, "#0f172a");
    sky.addColorStop(1, "#1e3a8a");
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewW, viewH);

  // Fluffy clouds
  ctx.fillStyle = t.floors >= 35 ? "rgba(148, 163, 184, 0.16)" : "rgba(255, 255, 255, 0.72)";
  for (const c of clouds) {
    const cx = (c.x % (viewW + 80)) - 40;
    const cy = c.y * (viewH / 450);
    ctx.beginPath();
    ctx.arc(cx, cy, 13 * c.s, 0, Math.PI * 2);
    ctx.arc(cx + 12 * c.s, cy - 4 * c.s, 15 * c.s, 0, Math.PI * 2);
    ctx.arc(cx + 25 * c.s, cy, 12 * c.s, 0, Math.PI * 2);
    ctx.fill();
  }

  const scale = Math.min(1, viewH / 350);
  const cx = viewW / 2;
  const groundScreenY = viewH - 26;
  const worldToScreenY = (wy) => groundScreenY - (wy - t.camFloors * BLOCK_H) * scale;

  // Parallax city skyline (descends smoothly as tower rises)
  const cityShiftY = Math.min(200, t.camFloors * 18);
  ctx.fillStyle = t.floors >= 35 ? "rgba(15, 23, 42, 0.78)" : "rgba(30, 58, 138, 0.26)";
  for (const b of cityBuildings) {
    const bx = b.x % (viewW + 40);
    const by = groundScreenY - b.h + cityShiftY;
    ctx.fillRect(bx, by, b.w, b.h + 50);
  }

  // Clean paved street ground (NO base block, NO hazard stripe!)
  const floorScreenY = worldToScreenY(0);
  if (floorScreenY < viewH + 20) {
    ctx.fillStyle = "#475569";
    ctx.fillRect(0, floorScreenY, viewW, viewH - floorScreenY + 20);
    ctx.fillStyle = "#64748b";
    ctx.fillRect(0, floorScreenY, viewW, 5);
  }

  // Stacked apartments
  t.stack.forEach((b, idx) => {
    const vx = cx + getBlockVisualX(t, idx) * scale;
    const vy = worldToScreenY(idx * BLOCK_H);
    const tilt = idx === 0 ? 0 : Math.sin(t.wobblePhase) * (t.wobbleAmp * 0.0035) * (idx / Math.max(4, t.floors));
    drawApartmentBlock(vx, vy, b.w * scale, BLOCK_H * scale, b.colors, tilt);
  });

  // Swinging Steel Cable + Realistic Pulley Hook + Dual Rigging Slings (no overhead pole!)
  const pos = getCraneWorldPos(t);
  const blockCenterX = cx + pos.x * scale;
  const blockTopY = Math.max(44, worldToScreenY(pos.y) - BLOCK_H * scale);
  const hookY = blockTopY - 18 * scale;
  const isHolding = !t.eliminated && !t.falling && now >= t.reloadingUntil && phase !== "over";

  // Main swinging steel wire from off-screen top
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, -12);
  ctx.lineTo(blockCenterX, hookY);
  ctx.stroke();

  // Yellow & black steel pulley hook block
  ctx.save();
  ctx.translate(blockCenterX, hookY);
  ctx.rotate(pos.theta * 0.2);
  ctx.fillStyle = "#facc15";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.8;
  ctx.fillRect(-7, -7, 14, 11);
  ctx.strokeRect(-7, -7, 14, 11);

  // J-hook under pulley
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 7, 4, -Math.PI / 2, Math.PI * 0.8);
  ctx.stroke();

  // Dual angled rigging slings clipped to the apartment roof corners when holding!
  if (isHolding) {
    const halfW = (t.nextBlockW * scale) * 0.38;
    const slingDrop = 18 * scale;
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.lineTo(-halfW, slingDrop);
    ctx.moveTo(0, 9);
    ctx.lineTo(halfW, slingDrop);
    ctx.stroke();

    // Corner shackles
    ctx.fillStyle = "#facc15";
    ctx.fillRect(-halfW - 2.5, slingDrop - 3, 5, 4);
    ctx.fillRect(halfW - 2.5, slingDrop - 3, 5, 4);
  }
  ctx.restore();

  // Hanging apartment (shows exact next color tier & pre-shrunk width!)
  if (isHolding) {
    const nextColors = getTierColors(t.floors);
    drawApartmentBlock(
      blockCenterX,
      blockTopY + BLOCK_H * scale,
      t.nextBlockW * scale,
      BLOCK_H * scale,
      nextColors,
      pos.theta * 0.2
    );
  }

  // Falling apartment
  if (t.falling) {
    drawApartmentBlock(
      cx + t.falling.x * scale,
      worldToScreenY(t.falling.y),
      t.falling.w * scale,
      BLOCK_H * scale,
      t.falling.colors,
      t.falling.rot
    );
  }

  if (label) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.beginPath();
    ctx.roundRect(10, 14, 122, 24, 8);
    ctx.fill();
    ctx.fillStyle = t.id === "p1" ? "#38bdf8" : "#fb7185";
    ctx.font = "900 12px system-ui";
    ctx.textAlign = "left";
    ctx.fillText(`${label}: ${t.floors}  ${"❤️".repeat(Math.max(0, t.lives))}`, 18, 30);
  }

  if (t.eliminated && mode !== "solo") {
    ctx.fillStyle = "rgba(15, 23, 42, 0.58)";
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.fillStyle = "#f87171";
    ctx.font = "900 20px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(`OUT • ${t.floors} FLOORS`, viewW / 2, viewH / 2);
  }
}

function loop(now) {
  const dt = Math.min(2.2, (now - lastTime) / 16.667);
  lastTime = now;

  for (const c of clouds) c.x += c.v * dt;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const isTabletop = document.body.classList.contains("tabletop") && mode === "pvp";
  const W = canvas.width;
  const H = canvas.height;

  if (mode === "solo") {
    updateTower(p1, now, dt);
    drawTowerScene(p1, W, H, now, null);
  } else if (isTabletop) {
    const halfH = H / 2;
    updateTower(p1, now, dt);
    updateTower(p2, now, dt);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, halfH);
    ctx.clip();
    ctx.translate(W, halfH);
    ctx.rotate(Math.PI);
    drawTowerScene(p2, W, halfH, now, "P2");
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, halfH, W, halfH);
    ctx.clip();
    ctx.translate(0, halfH);
    drawTowerScene(p1, W, halfH, now, "P1");
    ctx.restore();

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, halfH - 4, W, 8);
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(0, halfH - 1, W, 2);
  } else {
    const halfW = W / 2;
    updateTower(p1, now, dt);
    updateTower(p2, now, dt);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, halfW, H);
    ctx.clip();
    drawTowerScene(p1, halfW, H, now, "P1");
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(halfW, 0, halfW, H);
    ctx.clip();
    ctx.translate(halfW, 0);
    drawTowerScene(p2, halfW, H, now, mode === "bot" ? "BOT" : "P2");
    ctx.restore();

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(halfW - 3, 0, 6, H);
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(halfW - 1, 0, 2, H);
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
  bestBox.classList.toggle("hidden", !isSolo);
  soloLbWrap.classList.toggle("hidden", !isSolo);

  padsWrap.classList.toggle("single-pad", !isPvp);
  padP2.classList.toggle("hidden", !isPvp);

  p1LabelEl.textContent = isSolo ? "Floors" : "P1";
  p2LabelEl.textContent = isBot ? "Bot" : "P2";
  padP1Name.textContent = isPvp ? "DROP P1 🏗️" : "DROP FLOOR 🏗️";
  padP1Key.textContent = isPvp ? "TAP or [A]" : "TAP or [A / SPACE]";
  startBtn.textContent = isSolo ? "▶ Start Game" : "▶ Start Match";
}

padP1.addEventListener("pointerdown", (e) => { e.preventDefault(); dropBlock("p1"); });
padP2.addEventListener("pointerdown", (e) => { e.preventDefault(); dropBlock("p2"); });

window.addEventListener("keydown", (e) => {
  if (document.activeElement === nameInput || e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === "a") dropBlock("p1");
  if (k === " " && mode !== "pvp" && phase === "playing") { e.preventDefault(); dropBlock("p1"); return; }
  if (k === "l" && mode === "pvp") dropBlock("p2");
  if (k === " " && (phase === "idle" || phase === "over")) { e.preventDefault(); startMatch(); }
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
    shareBtn.classList.add("hidden");
    updateHUD();
    const msg = mode === "solo"
      ? "STACK SMOOTHLY! REACH FLOOR 15 TO UNLOCK BLUE APARTMENTS!"
      : "PRESS START MATCH — STACK MORE FLOORS THAN YOUR RIVAL!";
    GameFX.popBanner(coachBanner, msg, "info");
  });
});

startBtn.addEventListener("click", startMatch);
shareBtn.addEventListener("click", () => ArcadeProfile.shareScore("Crane Tower", `${p1.floors} floors`));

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
  ArcadeProfile.bindNameInput(nameInput, randNameBtn);
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  applyModeUI();
  resetTowers();
  updateHUD();
  loadLeaderboard();
  requestAnimationFrame(loop);
});