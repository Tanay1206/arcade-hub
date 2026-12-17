const pad = document.getElementById("pad");
const padTitle = document.getElementById("pad-title");
const padSub = document.getElementById("pad-sub");
const roastBox = document.getElementById("roast-box");
const coachBanner = document.getElementById("coach-banner");
const nameInput = document.getElementById("player-name");
const lbList = document.getElementById("lb-list");
const lbHeading = document.getElementById("lb-heading");
const muteBtn = document.getElementById("mute-btn");

const GAME_ID = "reaction-test";
const LB_KEY = "arcadepulse_reaction_lb";
let phase = "idle"; // idle | wait | go | result
let waitTimer = null;
let greenTime = 0;
let currentTopRows = [];

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function getRoast(ms) {
  if (ms < 100) return "🤖 Impossible! That was 100% a fluke or you're a literal robot.";
  if (ms < 165) return "⚡ Esports Demon! Are you drinking pure caffeine?";
  if (ms < 230) return "🔥 Super sharp! Faster than 85% of humans.";
  if (ms < 320) return "👍 Solid average. Respectable, not legendary.";
  if (ms < 450) return "🐢 That was slow... did you blink?";
  return "🦥 Wake up! A snail could have beaten that score.";
}

function renderScoreList(rows) {
  lbList.innerHTML = rows.length
    ? rows
        .map((s, i) => `<li><span>#${i + 1} ${escapeHtml(s.player_name || s.name)}</span><span class="ms-tag">${s.score ?? s.ms} ms</span></li>`)
        .join("")
    : `<li><span>No scores yet — be the first!</span></li>`;
}

async function loadLeaderboard() {
  lbList.innerHTML = `<li><span>Loading leaderboard...</span></li>`;
  const globalRows = await window.GlobalLeaderboard?.getTop(GAME_ID, { ascending: true, limit: 10 });

  if (globalRows) {
    currentTopRows = globalRows;
    lbHeading.textContent = "🌍 Global Top 10 Reflexes";
    renderScoreList(globalRows);
  } else {
    currentTopRows = GamePlatform.storage.get(LB_KEY, []);
    lbHeading.textContent = "🏆 Top 10 Reflexes (Local)";
    renderScoreList(currentTopRows);
  }
}

function isTopTenScore(ms) {
  if (currentTopRows.length < 10) return true;
  const worstTop = currentTopRows[currentTopRows.length - 1];
  const worstVal = Number(worstTop?.score ?? worstTop?.ms ?? Infinity);
  return ms < worstVal;
}

async function saveScore(ms) {
  const name = (nameInput.value.trim() || "Anonymous").slice(0, 14);
  GamePlatform.storage.set("arcadepulse_player", name);

  // Always save locally as backup
  const localScores = GamePlatform.storage.get(LB_KEY, []);
  localScores.push({ name, ms });
  localScores.sort((a, b) => a.ms - b.ms);
  GamePlatform.storage.set(LB_KEY, localScores.slice(0, 10));

  // Push to Supabase Global Leaderboard
  await window.GlobalLeaderboard?.submit(GAME_ID, name, ms);
  await loadLeaderboard();
}

function getFxCoords(e) {
  const rect = pad.getBoundingClientRect();
  const x = e && e.clientX ? e.clientX : rect.left + rect.width / 2;
  const y = e && e.clientY ? e.clientY : rect.top + rect.height / 2;
  return { x, y };
}

function startHold(e) {
  e.preventDefault();
  if (phase === "wait" || phase === "go") return;

  phase = "wait";
  pad.className = "pad wait";
  padTitle.textContent = "WAIT FOR GREEN...";
  padSub.textContent = "Keep holding! Do NOT let go yet.";
  roastBox.classList.add("hidden");
  GameFX.popBanner(coachBanner, "HOLD STEADY... WAIT FOR THE GREEN FLASH!", "warn");
  GameSound.click();
  GamePlatform.gameplayStart();

  const delay = 1400 + Math.random() * 2800;
  waitTimer = setTimeout(() => {
    phase = "go";
    greenTime = performance.now();
    pad.className = "pad go";
    padTitle.textContent = "RELEASE NOW! ⚡";
    padSub.textContent = "LET GO!";
    GameFX.popBanner(coachBanner, "⚡ GREEN!! RELEASE RIGHT NOW!!", "go");
    GameSound.go();
  }, delay);
}

function endHold(e) {
  if (phase !== "wait" && phase !== "go") return;
  e.preventDefault();
  const { x, y } = getFxCoords(e);

  if (phase === "wait") {
    clearTimeout(waitTimer);
    phase = "idle";
    pad.className = "pad early";
    padTitle.textContent = "TOO EARLY! 🚩";
    padSub.textContent = "Nice try, cheater. Press & hold again to retry.";
    roastBox.classList.add("hidden");
    GameFX.popBanner(coachBanner, "🚩 FALSE START! WAIT FOR GREEN BEFORE RELEASING!", "lose");
    GameFX.shake(pad);
    GameFX.sparks(x, y, "#ef4444", 10);
    GameFX.floatText(x, y - 10, "TOO EARLY!", "#f87171");
    GameSound.fail();
    GamePlatform.gameplayStop();
  } else if (phase === "go") {
    const ms = Math.round(performance.now() - greenTime);
    const madeTop10 = isTopTenScore(ms);

    phase = "result";
    pad.className = "pad result";
    padTitle.textContent = `${ms} ms`;
    padSub.textContent = "Press & hold anywhere on the pad to try again";
    roastBox.textContent = getRoast(ms);
    roastBox.classList.remove("hidden");
    GamePlatform.gameplayStop();

    if (ms < 220) {
      // Electric double spark burst for lightning reflexes
      GameFX.sparks(x, y, "#38bdf8", 12);
      GameFX.sparks(x, y, "#facc15", 8);
      GameFX.floatText(x, y - 12, `⚡ ${ms} ms!`, "#facc15");
      GameFX.shake(pad);
    } else {
      GameFX.sparks(x, y, "#34d399", 8);
      GameFX.floatText(x, y - 12, `${ms} ms`, "#34d399");
    }

    if (madeTop10) {
      GameFX.popBanner(coachBanner, `🏆 GLOBAL TOP 10 REFLEX! (${ms} ms)`, "win");
      GameFX.confetti();
      GameSound.win();
      GamePlatform.happyTime();
    } else if (ms < 220) {
      GameFX.popBanner(coachBanner, `⚡ LIGHTNING FAST: ${ms} ms! PRESS & HOLD TO BEAT IT!`, "win");
      GameSound.win();
      GamePlatform.happyTime();
    } else {
      GameFX.popBanner(coachBanner, `RESULT: ${ms} ms — PRESS & HOLD AGAIN TO GO FASTER!`, "info");
      GameSound.pop();
    }

    saveScore(ms);
  }
}

pad.addEventListener("pointerdown", startHold);
window.addEventListener("pointerup", endHold);

muteBtn.addEventListener("click", () => {
  const m = GameSound.toggleMute();
  muteBtn.textContent = m ? "🔇" : "🔊";
});

nameInput.addEventListener("input", () => {
  GamePlatform.storage.set("arcadepulse_player", nameInput.value.trim().slice(0, 14));
});

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  nameInput.value = GamePlatform.storage.get("arcadepulse_player", "");
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  GameFX.popBanner(coachBanner, "PRESS & HOLD THE PAD — RELEASE THE INSTANT IT TURNS GREEN!", "info");
  loadLeaderboard();
});