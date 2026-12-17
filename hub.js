const GAMES = [
  { id: "endless-tictactoe", title: "Endless Tic-Tac-Toe", icon: "❌", cat: "pvp",  live: true,  url: "games/endless-tictactoe/index.html", desc: "Max 3 marks per player—your 4th move erases the oldest. Zero draws. 2P & Smart Bot." },
  { id: "reaction-test",     title: "Reaction Roast Test", icon: "⚡", cat: "solo", live: true,  url: "games/reaction-test/index.html",     desc: "Hold on red, release on green! Get roasted on your reflexes & climb the leaderboard." },
  { id: "chess",             title: "Custom Chess + Chat", icon: "♟️", cat: "pvp",  live: false, url: "#", desc: "Custom boards & pieces, live move notation, bot AI, and 2-player matches." },
  { id: "gomoku",            title: "Gomoku 5-in-a-Row",   icon: "⚫", cat: "pvp",  live: false, url: "#", desc: "Classic 15×15 strategy board battle against AI or a friend." },
  { id: "2048",              title: "2048 Neon Merge",     icon: "🔢", cat: "solo", live: true,  url: "games/2048/index.html",              desc: "Slide and merge doubling tiles to reach 2048 and beyond." },
  { id: "highway-racer", title: "Highway Coin Racer", icon: "🏎️", cat: "solo", live: true, url: "games/highway-racer/index.html", desc: "Dodge traffic, grab coins, and unlock upgraded supercars." },
  { id: "crane-tower", title: "Crane Tower PvP", icon: "🏗️", cat: "pvp", live: true, url: "games/crane-tower/index.html", desc: "Drop swinging apartments cleanly to out-stack your rival." },
  { id: "mini-football",     title: "First-to-3 Football", icon: "⚽", cat: "pvp",  live: false, url: "#", desc: "Fast 2-player shootouts—strike when the ball enters your half." },
  { id: "knife-duel", title: "Knife Spin Duel", icon: "🔪", cat: "pvp", live: true, url: "games/knife-duel/index.html", desc: "Time your throws at the spinning wheel—first to stick 6 knives wins!" },
  { id: "tug-of-war", title: "Tap Tug-of-War", icon: "🪢", cat: "pvp", live: true, url: "games/tug-of-war/index.html", desc: "Split-screen rapid tapping chaos for two players on one device." }
];

const grid = document.getElementById("game-grid");
const pills = document.querySelectorAll(".pill");

function renderGames(filter = "all") {
  grid.innerHTML = "";
  const list = filter === "all" ? GAMES : GAMES.filter((g) => g.cat === filter);

  list.forEach((g) => {
    const card = document.createElement("a");
    card.href = g.url;
    card.className = `game-card ${g.live ? "live" : "soon"}`;
    card.innerHTML = `
      <div class="card-top">
        <span class="card-icon">${g.icon}</span>
        <span class="badge ${g.live ? "live" : "soon"}">${g.live ? "PLAY NOW" : "COMING SOON"}</span>
      </div>
      <h3>${g.title}</h3>
      <p>${g.desc}</p>
      <div class="play-cta">${g.live ? "▶ Play Game" : "In Development"}</div>
    `;
    grid.appendChild(card);
  });
}

pills.forEach((btn) => {
  btn.addEventListener("click", () => {
    pills.forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    renderGames(btn.dataset.filter);
  });
});

renderGames("all");