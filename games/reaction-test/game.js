const pad = document.getElementById("pad");
const padTitle = document.getElementById("pad-title");
const padSub = document.getElementById("pad-sub");
const roastBox = document.getElementById("roast-box");
const nameInput = document.getElementById("player-name");
const lbList = document.getElementById("lb-list");
const muteBtn = document.getElementById("mute-btn");

const LB_KEY = "arcadepulse_reaction_lb";
let phase = "idle"; // idle | wait | go | result
let waitTimer = null;
let greenTime = 0;

function getRoast(ms) {
  if (ms < 100) return "🤖 Impossible! That was 100% a fluke or you're a literal robot.";
  if (ms < 165) return "⚡ Esports Demon! Are you drinking pure caffeine?";
  if (ms < 230) return "🔥 Super sharp! Faster than 85% of humans.";
  if (ms < 320) return "👍 Solid average. Respectable, not legendary.";
  if (ms < 450) return "🐢 That was slow... did you blink?";
  return "🦥 Wake up! A snail could have beaten that score.";
}

function renderLeaderboard() {
  const scores = GamePlatform.storage.get(LB_KEY, []);
  lbList.innerHTML = scores.length
    ? scores.map((s, i) => `<li><span>#${i + 1} ${s.name}</span><span class="ms-tag">${s.ms} ms</span></li>`).join("")
    : `<li><span>No scores yet — be the first!</span></li>`;
}

function saveScore(ms) {
  const name = (nameInput.value.trim() || "Anonymous").slice(0, 14);
  GamePlatform.storage.set("arcadepulse_player", name);
  const scores = GamePlatform.storage.get(LB_KEY, []);
  scores.push({ name, ms });
  scores.sort((a, b) => a.ms - b.ms);
  GamePlatform.storage.set(LB_KEY, scores.slice(0, 10));
  renderLeaderboard();
}

function startHold(e) {
  e.preventDefault();
  if (phase === "wait" || phase === "go") return;

  phase = "wait";
  pad.className = "pad wait";
  padTitle.textContent = "WAIT FOR GREEN...";
  padSub.textContent = "Keep holding! Release the moment it turns green.";
  roastBox.classList.add("hidden");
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
    padSub.textContent = "Nice try, cheater. Press & hold again to retry.";
    roastBox.classList.add("hidden");
    GameSound.fail();
    GamePlatform.gameplayStop();
  } else if (phase === "go") {
    const ms = Math.round(performance.now() - greenTime);
    phase = "result";
    pad.className = "pad result";
    padTitle.textContent = `${ms} ms`;
    padSub.textContent = "Press & hold anywhere to try again";
    roastBox.textContent = getRoast(ms);
    roastBox.classList.remove("hidden");
    GameSound.win();
    GamePlatform.gameplayStop();
    if (ms < 200) GamePlatform.happyTime();
    saveScore(ms);
  }
}

pad.addEventListener("pointerdown", startHold);
window.addEventListener("pointerup", endHold);

muteBtn.addEventListener("click", () => {
  const m = GameSound.toggleMute();
  muteBtn.textContent = m ? "🔇" : "🔊";
});

GamePlatform.init().then((provider) => {
  if (provider !== "web") document.getElementById("hub-link").style.display = "none";
  nameInput.value = GamePlatform.storage.get("arcadepulse_player", "");
  muteBtn.textContent = GameSound.isMuted() ? "🔇" : "🔊";
  renderLeaderboard();
});