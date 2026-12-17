const canvas = document.getElementById("road-canvas");
const ctx = canvas.getContext("2d");
const roadWrap = document.getElementById("road-wrap");
const coachBanner = document.getElementById("coach-banner");
const scoreEl = document.getElementById("score");
const coinsEl = document.getElementById("coins");
const bestEl = document.getElementById("best");
const bankCoinsEl = document.getElementById("bank-coins");
const carListEl = document.getElementById("car-list");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlaySub = document.getElementById("overlay-sub");
const startBtn = document.getElementById("start-btn");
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
  { id: "starter", name: "Street GT",   color: "#38bdf8", stripe: "#e0f2fe", cost: 0,   perk: "Balanced handling",   coinMult: 1, shield: false },
  { id: "viper",   name: "Neon Viper",  color: "#10b981", stripe: "#a7f3d0", cost: 25,  perk: "2x Coin Value",       coinMult: 2, shield: false },
  { id: "inferno", name: "Crimson X",   color: "#fb7185", stripe: "#ffe4e6", cost: 60,  perk: "1 Free Crash Shield", coinMult: 2, shield: true },
  { id: "goldf1",  name: "Golden F1",   color: "#facc15", stripe: "#fef9c3", cost: 120, perk: "3x Coins + Shield",   coinMult: 3, shield: true }
];

const LANES = [82, 180, 278];
const CAR_W = 46;
const CAR_H = 82;
const PLAYER_Y = canvas.height - 108;

let best = GamePlatform.storage.get(BEST_KEY, 0);
let bankCoins = GamePlatform.storage.get(BANK_KEY, 0);
let ownedCars = GamePlatform.storage.get(OWNED_KEY, ["starter"]);
let equippedId = GamePlatform.storage.get(EQUIP_KEY, "starter");

let running = false;
let lane = 1;
let playerX = LANES[1];
let speed = 3.6;
let score = 0;
let runCoins = 0;
let roadOffset = 0;
let hasShield = false;
let invulnUntil = 0;

let traffic = [];
let coins = [];
let spawnTimer = 0;
let coinTimer = 0;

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
    : `<li><span>No scores yet — be the first!</span></li>`;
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
  const name = (nameInput.value.trim() || "Anonymous").slice(0, 14);
  GamePlatform.storage.set("arcadepulse_player", name);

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
        GameFX.popBanner(coachBanner, `🎉 UNLOCKED ${car.name.toUpperCase()}!`, "win");
        renderGarage();
      } else {
        GameSound.fail();
        GameFX.popBanner(coachBanner, `NEED ${car.cost - bankCoins} MORE COINS FOR ${car.name.toUpperCase()}!`, "lose");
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
    GameSound.click();
  }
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
  speed = 2.4;
  score = 0;
  runCoins = 0;
  hasShield = car.shield;
  invulnUntil = 0;
  traffic = [];
  coins = [];
  spawnTimer = 75;
  coinTimer = 20;
  running = true;
  overlay.classList.add("hidden");
  scoreEl.textContent = "0";
  coinsEl.textContent = "0";
  GameSound.go();
  GameFX.popBanner(
    coachBanner,
    hasShield ? "🛡️ SHIELD ACTIVE! DODGE TRAFFIC & GRAB COINS!" : "🏎️ FULL THROTTLE! DODGE TRAFFIC & GRAB COINS!",
    "go"
  );
  GamePlatform.gameplayStart();
}

function endRace() {
  running = false;
  const finalScore = Math.floor(score);
  const isNewBest = finalScore > best;

  bankCoins += runCoins;
  GamePlatform.storage.set(BANK_KEY, bankCoins);

  if (isNewBest) {
    best = finalScore;
    GamePlatform.storage.set(BEST_KEY, best);
    bestEl.textContent = best;
    GameFX.confetti();
    GameSound.win();
    GameFX.popBanner(coachBanner, `🏆 NEW PERSONAL BEST: ${finalScore}! (+${runCoins} COINS)`, "win");
    GamePlatform.happyTime();
  } else {
    GameSound.fail();
    GameFX.popBanner(coachBanner, `💥 CRASHED! SCORE: ${finalScore} (+${runCoins} COINS)`, "lose");
  }

  GameFX.shake(roadWrap);
  GamePlatform.gameplayStop();
  renderGarage();

  overlayTitle.textContent = isNewBest ? "🏆 New Best!" : "💥 Crash!";
  overlaySub.textContent = `Score: ${finalScore}  •  Coins Earned: +${runCoins} 🪙`;
  startBtn.textContent = "▶ Race Again";
  overlay.classList.remove("hidden");

  submitScore(finalScore);
}

function drawCar(x, y, color, stripe, isPlayer = false) {
  ctx.save();
  ctx.translate(x, y);

  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.roundRect(-CAR_W / 2 + 4, -CAR_H / 2 + 6, CAR_W, CAR_H, 10);
  ctx.fill();

  // Body
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H, 10);
  ctx.fill();

  // Racing stripe
  ctx.fillStyle = stripe;
  ctx.fillRect(-5, -CAR_H / 2 + 4, 10, CAR_H - 8);

  // Windshield
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(-CAR_W / 2 + 7, isPlayer ? -18 : 2, CAR_W - 14, 18, 4);
  ctx.fill();

  // Headlights / Taillights
  ctx.fillStyle = isPlayer ? "#fef08a" : "#ef4444";
  const lightY = isPlayer ? -CAR_H / 2 + 2 : CAR_H / 2 - 6;
  ctx.fillRect(-CAR_W / 2 + 6, lightY, 9, 4);
  ctx.fillRect(CAR_W / 2 - 15, lightY, 9, 4);

  // Shield aura
  if (isPlayer && hasShield) {
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function loop(now) {
  // Draw asphalt & lane markings
  ctx.fillStyle = "#111827";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Neon shoulders
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, 0, 32, canvas.height);
  ctx.fillRect(canvas.width - 32, 0, 32, canvas.height);
  ctx.fillStyle = "#10b981";
  ctx.fillRect(30, 0, 3, canvas.height);
  ctx.fillRect(canvas.width - 33, 0, 3, canvas.height);

  // Dashed lane dividers
  if (running) roadOffset = (roadOffset + speed * 1.4) % 48;
  ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
  ctx.lineWidth = 4;
  ctx.setLineDash([24, 24]);
  ctx.lineDashOffset = -roadOffset;
  [131, 229].forEach((lx) => {
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, canvas.height);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Smooth horizontal glide toward target lane
  playerX += (LANES[lane] - playerX) * 0.24;

  if (running) {
    speed = Math.min(6.2, speed + 0.0004);
    score += speed * 0.16;
    scoreEl.textContent = Math.floor(score);

    // Spawn traffic
    spawnTimer--;
    if (spawnTimer <= 0) {
      const tLane = Math.floor(Math.random() * 3);
      const colors = [
        ["#ef4444", "#fca5a5"],
        ["#8b5cf6", "#ddd6fe"],
        ["#f97316", "#fed7aa"],
        ["#64748b", "#cbd5e1"]
      ];
      const [c, s] = colors[Math.floor(Math.random() * colors.length)];
      traffic.push({ lane: tLane, x: LANES[tLane], y: -60, color: c, stripe: s, passed: false });
      spawnTimer = Math.max(62, Math.floor(110 - speed * 5));
    }

    // Spawn coins
    coinTimer--;
    if (coinTimer <= 0) {
      const cLane = Math.floor(Math.random() * 3);
      coins.push({ x: LANES[cLane], y: -30, r: 13 });
      coinTimer = 38 + Math.floor(Math.random() * 25);
    }

    // Update & check coins
    const car = getCar();
    for (const c of coins) {
      c.y += speed;
      if (Math.abs(c.x - playerX) < 34 && Math.abs(c.y - PLAYER_Y) < 46) {
        c.collected = true;
        runCoins += car.coinMult;
        score += 10 * car.coinMult;
        coinsEl.textContent = runCoins;
        GameSound.pop();
        const pt = getScreenPt(c.x, c.y);
        GameFX.sparks(pt.x, pt.y, "#facc15", 6);
        GameFX.floatText(pt.x, pt.y - 8, `+${car.coinMult} 🪙`, "#facc15");
      }
    }
    coins = coins.filter((c) => !c.collected && c.y < canvas.height + 40);

    // Update & check traffic
    for (const t of traffic) {
      t.y += speed * 0.7;

      // Near-miss bonus when passing closely in adjacent lane
      if (!t.passed && t.y > PLAYER_Y + 35) {
        t.passed = true;
        if (Math.abs(t.x - playerX) < 110) {
          score += 25;
          const pt = getScreenPt(playerX, PLAYER_Y - 20);
          GameFX.floatText(pt.x, pt.y, "NEAR MISS +25!", "#38bdf8");
        }
      }

      // Collision check
      if (now > invulnUntil && Math.abs(t.x - playerX) < CAR_W - 8 && Math.abs(t.y - PLAYER_Y) < CAR_H - 12) {
        const pt = getScreenPt(playerX, PLAYER_Y);
        if (hasShield) {
          hasShield = false;
          t.crashed = true;
          invulnUntil = now + 900;
          GameSound.pull();
          GameFX.shake(roadWrap);
          GameFX.sparks(pt.x, pt.y, "#38bdf8", 12);
          GameFX.floatText(pt.x, pt.y - 14, "SHIELD SAVED!", "#38bdf8");
          GameFX.popBanner(coachBanner, "🛡️ SHIELD ABSORBED THE HIT! WATCH OUT!", "go");
        } else {
          GameFX.sparks(pt.x, pt.y, "#ef4444", 14);
          endRace();
          break;
        }
      }
    }
    traffic = traffic.filter((t) => !t.crashed && t.y < canvas.height + 90);
  }

  // Draw coins
  for (const c of coins) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(0, 0, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#fef08a";
    ctx.stroke();
    ctx.fillStyle = "#854d0e";
    ctx.font = "bold 13px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("$", 0, 1);
    ctx.restore();
  }

  // Draw traffic
  for (const t of traffic) {
    drawCar(t.x, t.y, t.color, t.stripe, false);
  }

  // Draw player car
  const activeCar = getCar();
  if (now > invulnUntil || Math.floor(now / 80) % 2 === 0) {
    drawCar(playerX, PLAYER_Y, activeCar.color, activeCar.stripe, true);
  }

  requestAnimationFrame(loop);
}

// Controls
window.addEventListener("keydown", (e) => {
  if (document.activeElement === nameInput) return;
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { e.preventDefault(); steer(-1); }
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { e.preventDefault(); steer(1); }
  if (e.key === " " && !running) { e.preventDefault(); startRace(); }
});

btnLeft.addEventListener("pointerdown", (e) => { e.preventDefault(); steer(-1); });
btnRight.addEventListener("pointerdown", (e) => { e.preventDefault(); steer(1); });

// Touch swipe on road canvas
let touchX = 0;
roadWrap.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
roadWrap.addEventListener("touchend", (e) => {
  const dx = e.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) > 28) steer(dx > 0 ? 1 : -1);
}, { passive: true });

startBtn.addEventListener("click", startRace);

muteBtn.addEventListener("click", () => {
  const m = GameSound.toggleMute();
  muteBtn.dataset.muted = String(m);
  muteBtn.textContent = m ? "🔇" : "🔊";
});

nameInput.addEventListener("input", () => {
  GamePlatform.storage.set("arcadepulse_player", nameInput.value.trim().slice(0, 14));
});

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  nameInput.value = GamePlatform.storage.get("arcadepulse_player", "");
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  bestEl.textContent = best;
  renderGarage();
  loadLeaderboard();
  requestAnimationFrame(loop);
});