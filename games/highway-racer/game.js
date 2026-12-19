const canvas = document.getElementById("road-canvas");
const ctx = canvas.getContext("2d");
const roadWrap = document.getElementById("road-wrap");
const scoreEl = document.getElementById("score");
const speedValEl = document.getElementById("speed-val");
const coinsEl = document.getElementById("coins");
const bestEl = document.getElementById("best");
const streakPill = document.getElementById("streak-pill");
const bankCoinsEl = document.getElementById("bank-coins");
const carListEl = document.getElementById("car-list");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlaySub = document.getElementById("overlay-sub");
const startBtn = document.getElementById("start-btn");
const shareBtn = document.getElementById("share-btn");
const btnLeft = document.getElementById("btn-left");
const btnRight = document.getElementById("btn-right");
const muteBtn = document.getElementById("mute-btn");
const nameInput = document.getElementById("player-name");
const lbList = document.getElementById("lb-list");
const lbHeading = document.getElementById("lb-heading");

const GAME_ID = "highway-racer";
const BEST_KEY = "arcadepulse_racer_best";
const BANK_KEY = "arcadepulse_racer_coins";
const OWNED_KEY = "arcadepulse_racer_owned";
const EQUIP_KEY = "arcadepulse_racer_car";
const LB_KEY = "arcadepulse_racer_lb";

const CARS = [
  { id: "starter", name: "Street GT",  color: "#38bdf8", stripe: "#e0f2fe", cost: 0,   perk: "Balanced handling",   coinMult: 1, shield: false },
  { id: "viper",   name: "Neon Viper", color: "#10b981", stripe: "#a7f3d0", cost: 25,  perk: "2x Coin Value",       coinMult: 2, shield: false },
  { id: "inferno", name: "Crimson X",  color: "#fb7185", stripe: "#ffe4e6", cost: 60,  perk: "1 Free Crash Shield", coinMult: 2, shield: true },
  { id: "goldf1",  name: "Golden F1",  color: "#facc15", stripe: "#fef9c3", cost: 120, perk: "3x Coins + Shield",   coinMult: 3, shield: true }
];

const LANES = [110, 220, 330];
const CAR_W = 48;
const CAR_H = 86;
const PLAYER_Y = canvas.height - 108;

let best = GamePlatform.storage.get(BEST_KEY, 0);
let bankCoins = GamePlatform.storage.get(BANK_KEY, 0);
let ownedCars = GamePlatform.storage.get(OWNED_KEY, ["starter"]);
let equippedId = GamePlatform.storage.get(EQUIP_KEY, "starter");

let running = false;
let lane = 1;
let playerX = LANES[1];
let steerTilt = 0;
let speed = 3.0; // Calm, enjoyable cruising speed (60fps normalized!)
let score = 0;
let runCoins = 0;
let nearMissStreak = 0;
let roadOffset = 0;
let sceneryOffset = 0;
let hasShield = false;
let invulnUntil = 0;
let lastSpawnLane = -1;
let lastTime = performance.now();

let traffic = [];
let coins = [];
let coinTimer = 36;

function getCar() {
  return CARS.find((c) => c.id === equippedId) || CARS[0];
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
    : `<li><span>No scores yet — hit the highway!</span></li>`;
}

async function loadLeaderboard() {
  const globalRows = await window.GlobalLeaderboard?.getTop(GAME_ID, { ascending: false, limit: 10 });
  if (globalRows) {
    lbHeading.textContent = "🌍 Global Top 10 Racers";
    renderScoreList(globalRows);
  } else {
    lbHeading.textContent = "🏆 Top 10 Racers (Local)";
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

function renderGarage() {
  bankCoinsEl.textContent = bankCoins;
  carListEl.innerHTML = "";
  CARS.forEach((car) => {
    const owned = ownedCars.includes(car.id);
    const equipped = equippedId === car.id;
    const card = document.createElement("button");
    card.className = `car-card${equipped ? " equipped" : ""}`;
    card.innerHTML = `
      <div class="car-card-top">
        <span>${car.name}</span>
        <span class="car-swatch" style="background:${car.color}"></span>
      </div>
      <div class="car-perk">${car.perk}</div>
      <div class="car-price">${equipped ? "✔ EQUIPPED" : owned ? "EQUIP" : `UNLOCK: ${car.cost} 🪙`}</div>
    `;
    card.addEventListener("click", () => {
      if (owned) {
        equippedId = car.id;
        GamePlatform.storage.set(EQUIP_KEY, equippedId);
        GameSound.click();
        renderGarage();
      } else if (bankCoins >= car.cost) {
        bankCoins -= car.cost;
        ownedCars.push(car.id);
        equippedId = car.id;
        GamePlatform.storage.set(BANK_KEY, bankCoins);
        GamePlatform.storage.set(OWNED_KEY, ownedCars);
        GamePlatform.storage.set(EQUIP_KEY, equippedId);
        GameSound.win();
        GameFX.confetti(1600);
        renderGarage();
      } else {
        GameSound.fail();
      }
    });
    carListEl.appendChild(card);
  });
}

function getScreenPt(cx, cy) {
  const r = canvas.getBoundingClientRect();
  return {
    x: r.left + (cx / canvas.width) * r.width,
    y: r.top + (cy / canvas.height) * r.height
  };
}

function steer(dir) {
  if (!running) return;
  const next = Math.max(0, Math.min(2, lane + dir));
  if (next !== lane) {
    lane = next;
    steerTilt = dir * 0.16;
    GameSound.laneChange ? GameSound.laneChange() : GameSound.click();
  }
}

function spawnTrafficCar() {
  // Generous vertical clearance so you always have plenty of room to switch lanes safely
  const minClearance = Math.max(300, 260 + speed * 16);
  if (traffic.length > 0) {
    const highestY = Math.min(...traffic.map((t) => t.y));
    if (highestY < -CAR_H + minClearance) return;
  }

  const choices = [0, 1, 2];
  let tLane = choices[Math.floor(Math.random() * choices.length)];
  if (tLane === lastSpawnLane && Math.random() < 0.72) {
    const others = choices.filter((l) => l !== lastSpawnLane);
    tLane = others[Math.floor(Math.random() * others.length)];
  }
  lastSpawnLane = tLane;

  const palettes = [
    ["#ef4444", "#fca5a5"],
    ["#8b5cf6", "#ddd6fe"],
    ["#f97316", "#fed7aa"],
    ["#64748b", "#cbd5e1"]
  ];
  const [c, s] = palettes[Math.floor(Math.random() * palettes.length)];
  traffic.push({ lane: tLane, x: LANES[tLane], y: -CAR_H, color: c, stripe: s, passed: false });
}

async function startRace() {
  if (score > 0 && !running) {
    await GamePlatform.showMidgameAd(
      () => GameSound.setMuted(true),
      () => GameSound.setMuted(muteBtn.dataset.muted === "true")
    );
  }
  const car = getCar();
  lane = 1;
  playerX = LANES[1];
  steerTilt = 0;
  speed = 3.0;
  score = 0;
  runCoins = 0;
  nearMissStreak = 0;
  hasShield = car.shield;
  invulnUntil = 0;
  lastSpawnLane = -1;
  traffic = [];
  coins = [];
  coinTimer = 36;
  running = true;
  overlay.classList.add("hidden");
  shareBtn.classList.add("hidden");
  streakPill.classList.add("hidden");
  scoreEl.textContent = "0";
  coinsEl.textContent = "0";

  GameSound.startEngine?.();
  GamePlatform.gameplayStart();
}

function endRace() {
  running = false;
  GameSound.stopEngine?.();

  const finalScore = Math.floor(score);
  const isNewBest = ArcadeProfile.recordPlay(GAME_ID, BEST_KEY, finalScore, false);
  ArcadeProfile.addCoins(runCoins);

  bankCoins += runCoins;
  GamePlatform.storage.set(BANK_KEY, bankCoins);

  if (isNewBest && finalScore > 0) {
    best = finalScore;
    bestEl.textContent = best;
    GameFX.confetti();
    GameSound.win();
    GamePlatform.happyTime();
  } else {
    GameSound.fail();
  }

  GameFX.shake(roadWrap);
  GamePlatform.gameplayStop();
  renderGarage();

  overlayTitle.textContent = isNewBest && finalScore > 0 ? "🏆 New Best!" : "💥 Crash!";
  overlaySub.textContent = `Score: ${finalScore}  •  Coins Earned: +${runCoins} 🪙`;
  startBtn.textContent = "▶ Race Again";
  shareBtn.classList.toggle("hidden", finalScore <= 0);
  overlay.classList.remove("hidden");

  submitScore(finalScore);
}

function drawDetailedCar(x, y, color, stripe, isPlayer, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Headlight glow beams on night road
  if (isPlayer) {
    const beam = ctx.createLinearGradient(0, -CAR_H / 2, 0, -CAR_H / 2 - 105);
    beam.addColorStop(0, "rgba(254, 240, 138, 0.36)");
    beam.addColorStop(1, "rgba(254, 240, 138, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-CAR_W / 2 + 6, -CAR_H / 2);
    ctx.lineTo(-CAR_W / 2 - 26, -CAR_H / 2 - 105);
    ctx.lineTo(CAR_W / 2 + 26, -CAR_H / 2 - 105);
    ctx.lineTo(CAR_W / 2 - 6, -CAR_H / 2);
    ctx.closePath();
    ctx.fill();
  }

  // Wheels
  ctx.fillStyle = "#020617";
  ctx.fillRect(-CAR_W / 2 - 3, -CAR_H / 2 + 12, 5, 18);
  ctx.fillRect(CAR_W / 2 - 2, -CAR_H / 2 + 12, 5, 18);
  ctx.fillRect(-CAR_W / 2 - 3, CAR_H / 2 - 30, 5, 18);
  ctx.fillRect(CAR_W / 2 - 2, CAR_H / 2 - 30, 5, 18);

  // Drop shadow
  ctx.fillStyle = "rgba(0,0,0,0.48)";
  ctx.beginPath();
  ctx.roundRect(-CAR_W / 2 + 4, -CAR_H / 2 + 6, CAR_W, CAR_H, 12);
  ctx.fill();

  // Metallic chassis
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Center racing stripe
  ctx.fillStyle = stripe;
  ctx.fillRect(-4, -CAR_H / 2 + 4, 8, CAR_H - 8);

  // Cockpit windshield
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(-CAR_W / 2 + 7, isPlayer ? -18 : -4, CAR_W - 14, 24, 6);
  ctx.fill();
  // Glass shine
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.fillRect(-CAR_W / 2 + 10, isPlayer ? -15 : -1, 10, 8);

  // Rear spoiler for player supercar
  if (isPlayer) {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-CAR_W / 2 + 2, CAR_H / 2 - 9, CAR_W - 4, 5);
    // Nitro exhaust glow at higher speeds
    if (running && speed > 4.6) {
      ctx.fillStyle = speed > 6.5 ? "#38bdf8" : "#fb923c";
      const flameH = 8 + Math.random() * 10;
      ctx.beginPath();
      ctx.moveTo(-10, CAR_H / 2);
      ctx.lineTo(-6, CAR_H / 2 + flameH);
      ctx.lineTo(-2, CAR_H / 2);
      ctx.moveTo(2, CAR_H / 2);
      ctx.lineTo(6, CAR_H / 2 + flameH);
      ctx.lineTo(10, CAR_H / 2);
      ctx.fill();
    }
  }

  // Headlights & Taillights
  ctx.fillStyle = "#fef08a";
  ctx.fillRect(-CAR_W / 2 + 6, isPlayer ? -CAR_H / 2 + 2 : CAR_H / 2 - 6, 10, 4);
  ctx.fillRect(CAR_W / 2 - 16, isPlayer ? -CAR_H / 2 + 2 : CAR_H / 2 - 6, 10, 4);

  ctx.fillStyle = "#ef4444";
  ctx.fillRect(-CAR_W / 2 + 6, isPlayer ? CAR_H / 2 - 5 : -CAR_H / 2 + 2, 10, 3.5);
  ctx.fillRect(CAR_W / 2 - 16, isPlayer ? CAR_H / 2 - 5 : -CAR_H / 2 + 2, 10, 3.5);

  // Active Shield Bubble
  if (isPlayer && hasShield) {
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function loop(now) {
  const dt = Math.min(2.2, (now - lastTime) / 16.667);
  lastTime = now;

  // Roadside grass shoulders
  ctx.fillStyle = "#064e3b";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Asphalt highway
  const roadL = 48;
  const roadW = canvas.width - 96;
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(roadL, 0, roadW, canvas.height);

  // Subtle asphalt center glow
  ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
  ctx.fillRect(roadL + 8, 0, roadW - 16, canvas.height);

  // Red & white racing curbs
  if (running) {
    roadOffset = (roadOffset + speed * 1.65 * dt) % 52;
    sceneryOffset = (sceneryOffset + speed * 1.65 * dt) % 140;
  }

  for (let y = -52 + (roadOffset % 52); y < canvas.height; y += 26) {
    const isRed = Math.floor((y - roadOffset) / 26) % 2 === 0;
    ctx.fillStyle = isRed ? "#ef4444" : "#f8fafc";
    ctx.fillRect(roadL - 6, y, 6, 26);
    ctx.fillRect(roadL + roadW, y, 6, 26);
  }

  // Scrolling roadside trees & glowing streetlamps
  for (let y = -140 + sceneryOffset; y < canvas.height + 60; y += 140) {
    // Left & right trees
    ctx.fillStyle = "#065f46";
    ctx.beginPath();
    ctx.arc(20, y, 16, 0, Math.PI * 2);
    ctx.arc(canvas.width - 20, y + 70, 16, 0, Math.PI * 2);
    ctx.fill();

    // Glowing streetlamp posts
    ctx.fillStyle = "rgba(250, 204, 21, 0.16)";
    ctx.beginPath();
    ctx.arc(roadL + 4, y + 40, 26, 0, Math.PI * 2);
    ctx.arc(roadL + roadW - 4, y + 110, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(roadL + 4, y + 40, 4, 0, Math.PI * 2);
    ctx.arc(roadL + roadW - 4, y + 110, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dashed lane dividers
  ctx.strokeStyle = "rgba(226, 232, 240, 0.5)";
  ctx.lineWidth = 4;
  ctx.setLineDash([24, 28]);
  ctx.lineDashOffset = -roadOffset;
  [165, 275].forEach((lx) => {
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, canvas.height);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Smooth steering interpolation & car tilt recovery
  playerX += (LANES[lane] - playerX) * Math.min(1, 0.26 * dt);
  steerTilt *= Math.pow(0.84, dt);

  if (running) {
    // Smooth, gradual acceleration (3.0 -> 8.4 over time)
    speed = Math.min(8.4, speed + 0.0012 * dt);
    score += speed * 0.15 * dt;
    scoreEl.textContent = Math.floor(score);
    const kmh = Math.round(70 + (speed - 3.0) * 32);
    speedValEl.innerHTML = `${kmh} <small>KM/H</small>`;
    GameSound.updateEngine?.((speed - 3.0) / 5.4);

    spawnTrafficCar();

    coinTimer -= dt;
    if (coinTimer <= 0) {
      const cLane = Math.floor(Math.random() * 3);
      const blocked = traffic.some((t) => t.lane === cLane && t.y < 110);
      if (!blocked) coins.push({ x: LANES[cLane], y: -30, r: 14, spin: 0 });
      coinTimer = 38 + Math.random() * 24;
    }

    const car = getCar();
    for (const c of coins) {
      c.y += speed * dt;
      c.spin += 0.12 * dt;
      if (Math.abs(c.x - playerX) < 36 && Math.abs(c.y - PLAYER_Y) < 48) {
        c.collected = true;
        runCoins += car.coinMult;
        score += 12 * car.coinMult;
        coinsEl.textContent = runCoins;
        GameSound.pop();
        const pt = getScreenPt(c.x, c.y);
        GameFX.sparks(pt.x, pt.y, "#facc15", 6);
        GameFX.floatText(pt.x, pt.y - 8, `+${car.coinMult} 🪙`, "#facc15");
      }
    }
    coins = coins.filter((c) => !c.collected && c.y < canvas.height + 40);

    for (const t of traffic) {
      t.y += speed * 0.78 * dt;

      if (!t.passed && t.y > PLAYER_Y + 34) {
        t.passed = true;
        if (Math.abs(t.x - playerX) < 125) {
          nearMissStreak++;
          const bonus = 25 * Math.min(4, nearMissStreak);
          score += bonus;
          const pt = getScreenPt(playerX, PLAYER_Y - 22);
          GameFX.floatText(pt.x, pt.y, `NEAR MISS +${bonus}!`, "#38bdf8");
          if (nearMissStreak >= 2) {
            streakPill.textContent = `🔥 NEAR MISS x${nearMissStreak}`;
            streakPill.classList.remove("hidden");
          }
        }
      }

      if (now > invulnUntil && Math.abs(t.x - playerX) < CAR_W - 10 && Math.abs(t.y - PLAYER_Y) < CAR_H - 16) {
        const pt = getScreenPt(playerX, PLAYER_Y);
        if (hasShield) {
          hasShield = false;
          t.crashed = true;
          invulnUntil = now + 950;
          nearMissStreak = 0;
          streakPill.classList.add("hidden");
          GameSound.pull();
          GameFX.shake(roadWrap);
          GameFX.sparks(pt.x, pt.y, "#38bdf8", 12);
          GameFX.floatText(pt.x, pt.y - 14, "SHIELD SAVED!", "#38bdf8");
        } else {
          GameFX.sparks(pt.x, pt.y, "#ef4444", 16);
          endRace();
          break;
        }
      }
    }
    traffic = traffic.filter((t) => !t.crashed && t.y < canvas.height + 100);
  }

  // Spinning gold coins
  for (const c of coins) {
    ctx.save();
    ctx.translate(c.x, c.y);
    const sx = 0.55 + Math.abs(Math.cos(c.spin)) * 0.45;
    ctx.scale(sx, 1);
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(0, 0, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#fef08a";
    ctx.stroke();
    ctx.fillStyle = "#854d0e";
    ctx.font = "900 14px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("$", 0, 1);
    ctx.restore();
  }

  for (const t of traffic) {
    drawDetailedCar(t.x, t.y, t.color, t.stripe, false, 0);
  }

  const activeCar = getCar();
  if (now > invulnUntil || Math.floor(now / 80) % 2 === 0) {
    drawDetailedCar(playerX, PLAYER_Y, activeCar.color, activeCar.stripe, true, steerTilt);
  }

  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (e) => {
  if (document.activeElement === nameInput) return;
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { e.preventDefault(); steer(-1); }
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { e.preventDefault(); steer(1); }
  if (e.key === " " && !running) { e.preventDefault(); startRace(); }
});

btnLeft.addEventListener("pointerdown", (e) => { e.preventDefault(); steer(-1); });
btnRight.addEventListener("pointerdown", (e) => { e.preventDefault(); steer(1); });

let touchX = 0;
roadWrap.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
roadWrap.addEventListener("touchend", (e) => {
  const dx = e.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) > 26) steer(dx > 0 ? 1 : -1);
}, { passive: true });

startBtn.addEventListener("click", startRace);
shareBtn.addEventListener("click", () => ArcadeProfile.shareScore("Highway Coin Racer", `${Math.floor(score)} points`));

muteBtn.addEventListener("click", () => {
  const m = GameSound.toggleMute();
  muteBtn.dataset.muted = String(m);
  muteBtn.textContent = m ? "🔇" : "🔊";
});

window.addEventListener("beforeunload", () => GameSound.stopEngine?.());

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  ArcadeProfile.bindNameInput(nameInput);
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  bestEl.textContent = best;
  renderGarage();
  loadLeaderboard();
  requestAnimationFrame(loop);
});