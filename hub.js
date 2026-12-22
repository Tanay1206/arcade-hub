const gameGrid = document.getElementById("game-grid");
const filterPills = document.querySelectorAll(".pill");
const soundBtn = document.getElementById("sound-btn");
const soundIcon = document.getElementById("sound-icon");
const soundText = document.getElementById("sound-text");
const profileNameEl = document.getElementById("profile-name");
const profileCoinsEl = document.getElementById("profile-coins");
const profilePlaysEl = document.getElementById("profile-plays");
const editNameBtn = document.getElementById("edit-name-btn");
const dailyTitleEl = document.getElementById("daily-title");
const dailyDescEl = document.getElementById("daily-desc");
const dailyCtaEl = document.getElementById("daily-cta");

const THUMBS = {
  "memory-flip": `
    <svg viewBox="0 0 280 140" xmlns="http://www.w3.org/2000/svg">
      <rect width="280" height="140" fill="#0f172a"/>
      <rect x="44" y="22" width="56" height="96" rx="10" fill="#131c31" stroke="#10b981" stroke-width="2.5"/>
      <polyline points="56,70 64,70 68,58 72,82 76,65 80,70 88,70" fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="112" y="22" width="56" height="96" rx="10" fill="#1e293b" stroke="#38bdf8" stroke-width="2.5"/>
      <circle cx="140" cy="70" r="16" fill="#f97316" stroke="#7c2d12" stroke-width="2"/>
      <line x1="124" y1="70" x2="156" y2="70" stroke="#7c2d12" stroke-width="2"/>
      <line x1="140" y1="54" x2="140" y2="86" stroke="#7c2d12" stroke-width="2"/>
      <rect x="180" y="22" width="56" height="96" rx="10" fill="#1e293b" stroke="#10b981" stroke-width="2.5"/>
      <circle cx="208" cy="70" r="16" fill="#f97316" stroke="#7c2d12" stroke-width="2"/>
      <line x1="192" y1="70" x2="224" y2="70" stroke="#7c2d12" stroke-width="2"/>
      <line x1="208" y1="54" x2="208" y2="86" stroke="#7c2d12" stroke-width="2"/>
    </svg>`,
  "2048": `
    <svg viewBox="0 0 280 140" xmlns="http://www.w3.org/2000/svg">
      <rect width="280" height="140" fill="#0f172a"/>
      <rect x="64" y="14" width="152" height="112" rx="12" fill="#1e293b"/>
      <rect x="74" y="24" width="42" height="42" rx="8" fill="#38bdf8"/>
      <text x="95" y="51" fill="#0f172a" font-size="16" font-weight="900" text-anchor="middle">128</text>
      <rect x="122" y="24" width="42" height="42" rx="8" fill="#a855f7"/>
      <text x="143" y="51" fill="#fff" font-size="15" font-weight="900" text-anchor="middle">512</text>
      <rect x="170" y="24" width="36" height="42" rx="8" fill="#334155"/>
      <rect x="74" y="72" width="42" height="42" rx="8" fill="#10b981"/>
      <text x="95" y="99" fill="#022c22" font-size="16" font-weight="900" text-anchor="middle">256</text>
      <rect x="122" y="72" width="84" height="42" rx="8" fill="#facc15"/>
      <text x="164" y="99" fill="#0f172a" font-size="18" font-weight="900" text-anchor="middle">2048</text>
    </svg>`,
  "piano-tiles": `
    <svg viewBox="0 0 280 140" xmlns="http://www.w3.org/2000/svg">
      <rect width="280" height="140" fill="#f8fafc"/>
      <line x1="93" y1="0" x2="93" y2="140" stroke="#cbd5e1" stroke-width="2"/>
      <line x1="187" y1="0" x2="187" y2="140" stroke="#cbd5e1" stroke-width="2"/>
      <rect x="6" y="76" width="81" height="58" rx="6" fill="#0f172a"/>
      <rect x="100" y="10" width="81" height="92" rx="6" fill="#1d4ed8"/>
      <rect x="136" y="24" width="9" height="60" rx="4" fill="#facc15"/>
      <circle cx="140.5" cy="86" r="7" fill="#fff"/>
      <rect x="194" y="48" width="80" height="58" rx="6" fill="#0f172a"/>
    </svg>`,
  "crane-tower": `
    <svg viewBox="0 0 280 140" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="ctSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1d4ed8"/><stop offset="100%" stop-color="#fde68a"/></linearGradient></defs>
      <rect width="280" height="140" fill="url(#ctSky)"/>
      <rect x="0" y="122" width="280" height="18" fill="#475569"/>
      <line x1="140" y1="0" x2="152" y2="28" stroke="#1e293b" stroke-width="2.5"/>
      <rect x="146" y="24" width="12" height="8" rx="2" fill="#facc15" stroke="#0f172a"/>
      <line x1="152" y1="32" x2="136" y2="44" stroke="#334155" stroke-width="1.8"/>
      <line x1="152" y1="32" x2="168" y2="44" stroke="#334155" stroke-width="1.8"/>
      <rect x="126" y="44" width="52" height="32" fill="#2563eb" stroke="#0f172a" stroke-width="2"/>
      <rect x="145" y="51" width="14" height="18" fill="#fef08a" stroke="#0f172a"/>
      <rect x="114" y="90" width="52" height="32" fill="#dc2626" stroke="#0f172a" stroke-width="2"/>
      <rect x="133" y="97" width="14" height="18" fill="#fef08a" stroke="#0f172a"/>
    </svg>`,
  "floppy-bird": `
    <svg viewBox="0 0 280 140" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="fbSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0284c7"/><stop offset="100%" stop-color="#bae6fd"/></linearGradient></defs>
      <rect width="280" height="140" fill="url(#fbSky)"/>
      <rect x="176" y="0" width="38" height="44" fill="#10b981" stroke="#022c22" stroke-width="2"/>
      <rect x="172" y="34" width="46" height="12" fill="#34d399" stroke="#022c22" stroke-width="2"/>
      <rect x="176" y="96" width="38" height="32" fill="#10b981" stroke="#022c22" stroke-width="2"/>
      <rect x="172" y="94" width="46" height="12" fill="#34d399" stroke="#022c22" stroke-width="2"/>
      <rect x="0" y="124" width="280" height="16" fill="#16a34a"/>
      <ellipse cx="96" cy="68" rx="18" ry="14" fill="#facc15" stroke="#78350f" stroke-width="2.5"/>
      <circle cx="104" cy="63" r="5" fill="#fff"/>
      <circle cx="106" cy="63" r="2.2" fill="#0f172a"/>
      <polygon points="112,66 124,70 112,74" fill="#f97316" stroke="#78350f" stroke-width="1.5"/>
    </svg>`,
  "highway-racer": `
    <svg viewBox="0 0 280 140" xmlns="http://www.w3.org/2000/svg">
      <rect width="280" height="140" fill="#064e3b"/>
      <rect x="52" y="0" width="176" height="140" fill="#1e293b"/>
      <line x1="110" y1="0" x2="110" y2="140" stroke="#94a3b8" stroke-width="3" stroke-dasharray="14 14"/>
      <line x1="170" y1="0" x2="170" y2="140" stroke="#94a3b8" stroke-width="3" stroke-dasharray="14 14"/>
      <rect x="68" y="20" width="28" height="48" rx="7" fill="#ef4444"/>
      <circle cx="198" cy="48" r="10" fill="#facc15" stroke="#fef08a" stroke-width="2.5"/>
      <rect x="126" y="76" width="28" height="50" rx="7" fill="#38bdf8"/>
      <rect x="137" y="78" width="6" height="46" fill="#e0f2fe"/>
      <rect x="131" y="90" width="18" height="14" rx="3" fill="#0f172a"/>
    </svg>`,
  "tug-of-war": `
    <svg viewBox="0 0 280 140" xmlns="http://www.w3.org/2000/svg">
      <rect width="280" height="140" fill="#0f172a"/>
      <rect x="0" y="102" width="280" height="38" fill="#15803d"/>
      <line x1="140" y1="102" x2="140" y2="140" stroke="#facc15" stroke-width="2" stroke-dasharray="5 5"/>
      <line x1="68" y1="80" x2="212" y2="80" stroke="#f59e0b" stroke-width="6" stroke-linecap="round"/>
      <polygon points="140,82 132,100 148,100" fill="#ef4444"/>
      <circle cx="72" cy="54" r="11" fill="#fde68a"/>
      <rect x="64" y="65" width="16" height="24" rx="5" fill="#0284c7"/>
      <circle cx="208" cy="54" r="11" fill="#fde68a"/>
      <rect x="200" y="65" width="16" height="24" rx="5" fill="#e11d48"/>
    </svg>`,
  "knife-duel": `
    <svg viewBox="0 0 280 140" xmlns="http://www.w3.org/2000/svg">
      <rect width="280" height="140" fill="#0f172a"/>
      <circle cx="140" cy="70" r="42" fill="#78350f" stroke="#10b981" stroke-width="5"/>
      <circle cx="140" cy="70" r="28" fill="#b45309"/>
      <circle cx="140" cy="70" r="11" fill="#0f172a" stroke="#facc15" stroke-width="2.5"/>
      <rect x="40" y="67" width="38" height="6" fill="#e2e8f0"/>
      <rect x="22" y="66" width="18" height="8" fill="#38bdf8"/>
      <rect x="202" y="67" width="38" height="6" fill="#e2e8f0"/>
      <rect x="240" y="66" width="18" height="8" fill="#fb7185"/>
    </svg>`,
  "reaction-test": `
    <svg viewBox="0 0 280 140" xmlns="http://www.w3.org/2000/svg">
      <rect width="280" height="140" fill="#064e3b"/>
      <circle cx="140" cy="70" r="48" fill="rgba(16,185,129,0.28)" stroke="#34d399" stroke-width="3"/>
      <polygon points="146,36 122,74 139,74 133,104 158,64 141,64" fill="#facc15"/>
    </svg>`,
  "endless-tictactoe": `
    <svg viewBox="0 0 280 140" xmlns="http://www.w3.org/2000/svg">
      <rect width="280" height="140" fill="#0f172a"/>
      <line x1="120" y1="18" x2="120" y2="122" stroke="#334155" stroke-width="4" stroke-linecap="round"/>
      <line x1="160" y1="18" x2="160" y2="122" stroke="#334155" stroke-width="4" stroke-linecap="round"/>
      <line x1="84" y1="52" x2="196" y2="52" stroke="#334155" stroke-width="4" stroke-linecap="round"/>
      <line x1="84" y1="88" x2="196" y2="88" stroke="#334155" stroke-width="4" stroke-linecap="round"/>
      <text x="102" y="43" fill="#38bdf8" font-size="24" font-weight="900" text-anchor="middle">X</text>
      <text x="140" y="79" fill="#fb7185" font-size="24" font-weight="900" text-anchor="middle">O</text>
      <text x="178" y="114" fill="#38bdf8" font-size="24" font-weight="900" text-anchor="middle">X</text>
    </svg>`,
  "gomoku": `
    <svg viewBox="0 0 280 140" xmlns="http://www.w3.org/2000/svg">
      <rect width="280" height="140" fill="#1e293b"/>
      <rect x="70" y="16" width="140" height="108" rx="8" fill="#78350f" stroke="#d97706" stroke-width="2"/>
      <line x1="95" y1="16" x2="95" y2="124" stroke="#92400e" stroke-width="1.5"/>
      <line x1="125" y1="16" x2="125" y2="124" stroke="#92400e" stroke-width="1.5"/>
      <line x1="155" y1="16" x2="155" y2="124" stroke="#92400e" stroke-width="1.5"/>
      <line x1="185" y1="16" x2="185" y2="124" stroke="#92400e" stroke-width="1.5"/>
      <line x1="70" y1="45" x2="210" y2="45" stroke="#92400e" stroke-width="1.5"/>
      <line x1="70" y1="75" x2="210" y2="75" stroke="#92400e" stroke-width="1.5"/>
      <line x1="70" y1="105" x2="210" y2="105" stroke="#92400e" stroke-width="1.5"/>
      <circle cx="125" cy="75" r="9" fill="#0f172a"/>
      <circle cx="155" cy="75" r="9" fill="#0f172a"/>
      <circle cx="185" cy="75" r="9" fill="#0f172a"/>
      <circle cx="125" cy="45" r="9" fill="#f8fafc"/>
      <circle cx="155" cy="105" r="9" fill="#f8fafc"/>
    </svg>`,
  "chess": `
    <svg viewBox="0 0 280 140" xmlns="http://www.w3.org/2000/svg">
      <rect width="280" height="140" fill="#0f172a"/>
      <g transform="translate(80,14)">
        <rect x="0" y="0" width="28" height="28" fill="#e2e8f0"/><rect x="28" y="0" width="28" height="28" fill="#334155"/>
        <rect x="56" y="0" width="28" height="28" fill="#e2e8f0"/><rect x="84" y="0" width="28" height="28" fill="#334155"/>
        <rect x="0" y="28" width="28" height="28" fill="#334155"/><rect x="28" y="28" width="28" height="28" fill="#e2e8f0"/>
        <rect x="56" y="28" width="28" height="28" fill="#334155"/><rect x="84" y="28" width="28" height="28" fill="#e2e8f0"/>
        <rect x="0" y="56" width="28" height="28" fill="#e2e8f0"/><rect x="28" y="56" width="28" height="28" fill="#334155"/>
        <rect x="56" y="56" width="28" height="28" fill="#e2e8f0"/><rect x="84" y="56" width="28" height="28" fill="#334155"/>
        <rect x="0" y="84" width="28" height="28" fill="#334155"/><rect x="28" y="84" width="28" height="28" fill="#e2e8f0"/>
        <rect x="56" y="84" width="28" height="28" fill="#334155"/><rect x="84" y="84" width="28" height="28" fill="#e2e8f0"/>
      </g>
      <text x="140" y="88" fill="#facc15" font-size="54" text-anchor="middle" stroke="#0f172a" stroke-width="1.5">♞</text>
    </svg>`
};

const GAMES = [
  {
    id: "memory-flip",
    title: "Pulse Match",
    cat: ["solo", "strategy"],
    tag: "SOLO • MEMORY",
    url: "games/memory-flip/index.html",
    bestKey: "arcadepulse_memory_best",
    bestUnit: "pts",
    desc: "Memorize the 2D card pairs before they flip to the ArcadePulse crest — grids grow and timers shrink!"
  },
  {
    id: "2048",
    title: "2048 Neon Merge",
    cat: ["solo", "strategy"],
    tag: "SOLO • PUZZLE",
    url: "games/2048/index.html",
    bestKey: "arcadepulse_2048_best",
    bestUnit: "pts",
    desc: "Slide and merge glowing neon tiles to unlock 2048 and climb the Global Top 10."
  },
  {
    id: "piano-tiles",
    title: "Piano Rush",
    cat: ["solo"],
    tag: "SOLO • RHYTHM",
    url: "games/piano-tiles/index.html",
    bestKey: "arcadepulse_piano_best",
    bestUnit: "notes",
    desc: "Tap the dark keys in order, hold long notes, and play an endless piano melody."
  },
  {
    id: "crane-tower",
    title: "Skyline Stack",
    cat: ["solo", "pvp"],
    tag: "SOLO & 2P SPLIT",
    url: "games/crane-tower/index.html",
    bestKey: "arcadepulse_crane_best",
    bestUnit: "floors",
    desc: "Drop swinging apartments cleanly to climb color tiers — or duel in 180° split-screen!"
  },
  {
    id: "floppy-bird",
    title: "Floppy Bird",
    cat: ["solo"],
    tag: "SOLO • ENDLESS",
    url: "games/floppy-bird/index.html",
    bestKey: "arcadepulse_floppy_best",
    bestUnit: "pts",
    desc: "Smooth tap-to-glide flight through endless pillars with streaks and global scores."
  },
  {
    id: "highway-racer",
    title: "Highway Coin Racer",
    cat: ["solo"],
    tag: "SOLO • RACING",
    url: "games/highway-racer/index.html",
    bestKey: "arcadepulse_racer_best",
    bestUnit: "pts",
    desc: "Weave through night highway traffic, chain near-misses, and unlock supercars."
  },
  {
    id: "tug-of-war",
    title: "Tap Tug-of-War",
    cat: ["pvp"],
    tag: "2P SPLIT & BOT",
    url: "games/tug-of-war/index.html",
    desc: "Vertical split-screen & stadium tug-of-war! Drag the flag over your win line."
  },
  {
    id: "knife-duel",
    title: "Knife Spin Duel",
    cat: ["solo", "pvp"],
    tag: "SOLO & 2P DUEL",
    url: "games/knife-duel/index.html",
    bestKey: "arcadepulse_knife_best",
    bestUnit: "knives",
    desc: "Sudden-death knife throwing at a spinning target — one clang and you're out!"
  },
  {
    id: "reaction-test",
    title: "Reaction Test",
    cat: ["solo"],
    tag: "SOLO • REFLEX",
    url: "games/reaction-test/index.html",
    desc: "Hold on red, release on green. Test your millisecond reflexes on the global board."
  },
  {
    id: "endless-tictactoe",
    title: "Endless Tic-Tac-Toe",
    cat: ["pvp", "strategy"],
    tag: "2P & SMART BOT",
    url: "games/endless-tictactoe/index.html",
    desc: "No draws allowed! Max 3 marks each — placing your 4th erases your oldest piece."
  },
  {
    id: "gomoku",
    title: "Gomoku 5-in-a-Row",
    cat: ["pvp", "strategy"],
    tag: "2P & AI BOT",
    url: "games/gomoku/index.html",
    desc: "Classic 11×11 tactical stone board. Connect 5 in a row before the AI traps you."
  },
  {
    id: "chess",
    title: "Custom Chess",
    cat: ["pvp", "strategy"],
    tag: "TIMED • STRATEGY",
    url: "games/chess/index.html",
    desc: "Full Chess with 5/10/30-min & custom timers, themes, move log, and AI opponent."
  }
];

const DAILY_CHALLENGES = [
  {
    title: "Stack 15 Floors in Skyline Stack 🏗️",
    desc: "Reach Floor 15 to unlock the Royal Blue apartment tier and claim the top spot!",
    url: "games/crane-tower/index.html"
  },
  {
    title: "Hit 40 Notes in Piano Rush 🎹",
    desc: "Tap in order, hold the long keys, and unlock the Royal Blue piano theme!",
    url: "games/piano-tiles/index.html"
  },
  {
    title: "Score 1,500+ in Highway Coin Racer 🏎️",
    desc: "Chain near-misses on the night highway and earn coins toward the Neon Viper.",
    url: "games/highway-racer/index.html"
  },
  {
    title: "Clear 12 Pillars in Floppy Bird 🐦",
    desc: "Stay calm, glide smoothly, and ignite the ON FIRE streak badge!",
    url: "games/floppy-bird/index.html"
  },
  {
    title: "Reach the 512 Tile in 2048 Neon Merge 🔢",
    desc: "Keep your biggest tile in a corner and build a massive combo chain.",
    url: "games/2048/index.html"
  }
];

let activeFilter = "all";
let musicUnlocked = false;

function renderDailyChallenge() {
  const dayIndex = Math.floor(Date.now() / 86400000) % DAILY_CHALLENGES.length;
  const ch = DAILY_CHALLENGES[dayIndex];
  dailyTitleEl.textContent = ch.title;
  dailyDescEl.textContent = ch.desc;
  dailyCtaEl.href = ch.url;
}

function renderProfileBar() {
  profileNameEl.textContent = ArcadeProfile.getName();
  profileCoinsEl.textContent = ArcadeProfile.getCoins();
  profilePlaysEl.textContent = ArcadeProfile.getTotalPlays();
}

function renderGames() {
  const filtered = activeFilter === "all"
    ? GAMES
    : GAMES.filter((g) => g.cat.includes(activeFilter));

  gameGrid.innerHTML = filtered
    .map((g) => {
      const savedBest = g.bestKey ? Number(GamePlatform.storage.get(g.bestKey, 0)) : 0;
      const bestBadge = savedBest > 0
        ? `<span class="best-chip">★ Best: ${savedBest} ${g.bestUnit || ""}</span>`
        : "";
      return `
        <a class="game-card" href="${g.url}">
          <div class="thumb-wrap">
            ${THUMBS[g.id] || ""}
            <span class="cat-chip">${g.tag}</span>
            ${bestBadge}
          </div>
          <div class="card-body">
            <h3>${g.title}</h3>
            <p>${g.desc}</p>
            <div class="play-cta">▶ Play Now</div>
          </div>
        </a>
      `;
    })
    .join("");
}

function syncSoundButton() {
  const muted = GameSound.isMuted();
  soundBtn.classList.toggle("muted", muted);
  soundIcon.textContent = muted ? "🔇" : "🔊";
  soundText.textContent = muted ? "Sound OFF" : "Sound ON";
}

function unlockHubMusicOnce() {
  if (musicUnlocked) return;
  musicUnlocked = true;
  if (!GameSound.isMuted()) {
    GameSound.startHubMusic?.();
  }
}

soundBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  musicUnlocked = true;
  const muted = GameSound.toggleMute();
  if (muted) {
    GameSound.stopHubMusic?.();
  } else {
    GameSound.click();
    GameSound.startHubMusic?.();
  }
  syncSoundButton();
});

// Immediately stop hub music when clicking any game link so it never overlaps with game audio
document.addEventListener("click", (e) => {
  if (e.target.closest("a.game-card") || e.target.closest("#daily-cta")) {
    GameSound.stopHubMusic?.();
  }
}, true);

// Cleanly refresh mute state & single music loop when returning from a game via Back button
window.addEventListener("pageshow", () => {
  const savedMute = GamePlatform.storage.get("arcade_muted", false);
  GameSound.setMuted(savedMute);
  syncSoundButton();
  renderProfileBar();
  renderGames();
  GameSound.stopHubMusic?.();
  if (!savedMute && musicUnlocked) {
    GameSound.startHubMusic?.();
  }
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && musicUnlocked && !GameSound.isMuted()) {
    GameSound.startHubMusic?.();
  }
});

window.addEventListener("pointerdown", unlockHubMusicOnce, { once: true });
window.addEventListener("keydown", unlockHubMusicOnce, { once: true });

filterPills.forEach((pill) => {
  pill.addEventListener("click", () => {
    filterPills.forEach((p) => p.classList.remove("active"));
    pill.classList.add("active");
    activeFilter = pill.dataset.filter;
    GameSound.click();
    renderGames();
  });
});

editNameBtn.addEventListener("click", () => {
  GameSound.click();
  ArcadeProfile.showUsernameModal(() => renderProfileBar());
});

GamePlatform.init().then(() => {
  syncSoundButton();
  renderProfileBar();
  renderDailyChallenge();
  renderGames();
  ArcadeProfile.initUsernamePrompt({ isHub: true });
});