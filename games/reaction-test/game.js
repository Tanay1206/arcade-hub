const pad = document.getElementById("pad");
const padTitle = document.getElementById("pad-title");
const padSub = document.getElementById("pad-sub");
const ratingBox = document.getElementById("rating-box");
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

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function getRating(ms) {
  if (ms < 100) return "🤖 Unreal! Sub-100ms reflex.";
  if (ms < 165) return "⚡ Pro Esports Reflex!";
  if (ms < 230) return "🔥 Very Fast — top 15% of players.";
  if (ms < 320) return "👍 Solid average reflex.";
  if (ms < 450) return "🐢 A little slow — try again!";
  return "🦥 Way too slow — lock in!";
}

function renderScoreList(rows) {
  lbList.innerHTML = rows.length
    ? rows
        .map((s, i) => `<li><span>#${i + 1} ${escapeHtml(s.player_name || s.name)}</span><span class="ms-tag">${s.score ?? s.ms} ms</span></li>`)
        .join("")
    : `<li><span>No scores yet — be the first!</span></li>`;
}

async function loadLeaderboard() {
  const globalRows = await window.GlobalLeaderboard?.getTop(GAME_ID, { ascending: true, limit: 10 });
  if (globalRows) {
    lbHeading.textContent = "🌍 Global Top 10 Reflexes";
    renderScoreList(globalRows);
  } else {
    lbHeading.textContent = "🏆 Top 10 Reflexes (Local)";
    renderScoreList(GamePlatform.storage.get(LB_KEY, []));
  }
}

async function saveScore(ms) {
  const name = (nameInput.value.trim() || "Anonymous").slice(0, 14);
  GamePlatform.storage.set("arcadepulse_player", name);

  const localScores = GamePlatform.storage.get(LB_KEY, []);
  localScores.push({ name, ms });
  localScores.sort((a, b) => a.ms - b.ms);
  GamePlatform.storage.set(LB_KEY, localScores.slice(0, 10));

  await window.GlobalLeaderboard?.submit(GAME_ID, name, ms);
  await loadLeaderboard();
}

function startHold(e) {
  e.preventDefault();
  if (phase === "wait" || phase === "go") return;

  phase = "wait";
  pad.className = "pad wait";
  padTitle.textContent = "WAIT FOR GREEN...";
  padSub.textContent = "Keep holding! Release as soon as it turns green.";
  ratingBox.classList.add("hidden");
  GameSound.click();
  GamePlatform.gameplayStart();

  const delay = 1400 + Math.random() * 2800;
  waitTimer = setTimeout(() => {
    phase = "go";
    greenTime = performance.now();
    pad.className = "pad go";
    padTitle.textContent = "RELEASE NOW!";
    padSub.textContent = "LET GO!";
    GameSound.go();
  }, delay);
}

function endHold(e) {
  e.preventDefault();
  if (phase === "wait") {
    clearTimeout(waitTimer);
    phase = "idle";
    pad.className = "pad early";
    padTitle.textContent = "TOO EARLY! 🚩";
    padSub.textContent = "Wait for green! Press & hold again to retry.";
    ratingBox.classList.add("hidden");
    GameSound.fail();
    GameFX.shake(pad);
    GameFX.popBanner(coachBanner, "FALSE START! HOLD UNTIL IT TURNS GREEN.", "lose");
    GamePlatform.gameplayStop();
  } else if (phase === "go") {
    const ms = Math.round(performance.now() - greenTime);
    phase = "result";
    pad.className = "pad result";
    padTitle.textContent = `${ms} ms`;
    padSub.textContent = "Press & hold anywhere to try again";
    ratingBox.textContent = getRating(ms);
    ratingBox.classList.remove("hidden");
    GameSound.pop();
    GamePlatform.gameplayStop();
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
  loadLeaderboard();
});