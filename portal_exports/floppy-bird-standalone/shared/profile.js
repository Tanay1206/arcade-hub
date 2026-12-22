window.ArcadeProfile = (() => {
  const NAME_KEY = "arcadepulse_player";
  const CONFIRMED_KEY = "arcadepulse_name_confirmed";
  const COINS_KEY = "arcadepulse_total_coins";
  const PLAYS_KEY = "arcadepulse_total_plays";
  const ADJ = ["Neon", "Turbo", "Pixel", "Hyper", "Shadow", "Cosmic", "Blaze", "Sonic", "Cyber", "Frost"];
  const NOUN = ["Viper", "Fox", "Hawk", "Ninja", "Wolf", "Pilot", "Spark", "Titan", "Ghost", "Ace"];

  function generateRandomName() {
    const a = ADJ[Math.floor(Math.random() * ADJ.length)];
    const n = NOUN[Math.floor(Math.random() * NOUN.length)];
    const num = Math.floor(10 + Math.random() * 89);
    return `${a}${n}${num}`;
  }

  function isConfirmed() {
    return Boolean(window.GamePlatform?.storage.get(CONFIRMED_KEY, false));
  }

  function getName() {
    const saved = (window.GamePlatform?.storage.get(NAME_KEY, "") || "").trim();
    if (!saved || saved.toLowerCase() === "anonymous") {
      return generateRandomName();
    }
    return saved;
  }

  function setName(name, confirm = true) {
    const clean = String(name || "").trim().slice(0, 14);
    if (!clean) return getName();
    window.GamePlatform?.storage.set(NAME_KEY, clean);
    if (confirm) window.GamePlatform?.storage.set(CONFIRMED_KEY, true);
    updateAllNameBadges(clean);
    return clean;
  }

  function updateAllNameBadges(name) {
    document.querySelectorAll(".ap-lb-badge-name").forEach((el) => {
      el.textContent = name;
    });
    document.querySelectorAll("#player-name").forEach((inp) => {
      if (document.activeElement !== inp) inp.value = name;
    });
  }

  function showUsernameModal(onDone) { return;
    if (document.getElementById("ap-name-modal")) return;

    const current = getName();
    const modal = document.createElement("div");
    modal.id = "ap-name-modal";
    Object.assign(modal.style, {
      position: "fixed",
      inset: "0",
      background: "rgba(2, 6, 23, 0.82)",
      backdropFilter: "blur(6px)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: "99999",
      padding: "16px"
    });

    modal.innerHTML = `
      <div style="width:100%;max-width:380px;background:#131c31;border:2px solid #38bdf8;border-radius:20px;padding:24px;color:#f8fafc;box-shadow:0 20px 50px rgba(0,0,0,0.6);text-align:center;font-family:system-ui,-apple-system,sans-serif;">
        <div style="font-size:32px;margin-bottom:6px;">🏆</div>
        <h2 style="font-size:20px;font-weight:900;margin-bottom:6px;">Claim Your Arcade Tag</h2>
        <p style="font-size:13px;color:#cbd5e1;margin-bottom:16px;line-height:1.45;">
          Your username is highlighted and saved automatically on all <strong style="color:#34d399;">Global Leaderboards</strong> across ArcadePulse.
        </p>
        <input id="ap-modal-input" type="text" maxlength="14" value="${current}" placeholder="Enter your username..."
          style="width:100%;padding:12px 14px;border-radius:12px;border:2px solid #334155;background:#0b1120;color:#fff;font-size:16px;font-weight:800;text-align:center;margin-bottom:12px;outline:none;" />
        <div style="display:flex;gap:8px;margin-bottom:10px;">
          <button id="ap-modal-rand" style="flex:1;padding:11px;border-radius:12px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;font-weight:800;font-size:13px;cursor:pointer;">
            🎲 Random Name
          </button>
          <button id="ap-modal-save" style="flex:1.4;padding:11px;border-radius:12px;border:none;background:#10b981;color:#022c22;font-weight:900;font-size:14px;cursor:pointer;">
            ✔ Save &amp; Play
          </button>
        </div>
        <button id="ap-modal-skip" style="background:none;border:none;color:#94a3b8;font-size:12px;cursor:pointer;padding:4px;">
          Maybe later
        </button>
      </div>
    `;

    document.body.appendChild(modal);
    const inp = modal.querySelector("#ap-modal-input");
    const randBtn = modal.querySelector("#ap-modal-rand");
    const saveBtn = modal.querySelector("#ap-modal-save");
    const skipBtn = modal.querySelector("#ap-modal-skip");

    randBtn.addEventListener("click", () => {
      inp.value = generateRandomName();
      window.GameSound?.click();
    });

    const finish = () => {
      const chosen = setName(inp.value || generateRandomName(), true);
      window.GameSound?.pop();
      modal.remove();
      if (onDone) onDone(chosen);
    };

    saveBtn.addEventListener("click", finish);
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") finish(); });
    skipBtn.addEventListener("click", () => modal.remove());
  }

  function initUsernamePrompt({ isHub = false } = {}) {
    if (isConfirmed()) return;
    if (isHub) {
      setTimeout(() => {
        if (!isConfirmed()) showUsernameModal();
      }, 6000);
    } else {
      setTimeout(() => {
        if (!isConfirmed()) showUsernameModal();
      }, 900);
    }
  }

  function bindNameInput(inputEl, randBtnEl) {
    // Hide the standalone dice button if present (popup handles randomizing cleanly)
    if (randBtnEl) randBtnEl.style.display = "none";

    const activeName = getName();
    if (inputEl) {
      inputEl.value = activeName;
      inputEl.addEventListener("input", () => {
        const val = inputEl.value.trim().slice(0, 14);
        if (val) setName(val, true);
      });

      // Inject highlighted leaderboard identity pill above the input
      const parent = inputEl.parentElement;
      if (parent && !parent.previousElementSibling?.classList.contains("ap-lb-badge")) {
        const badge = document.createElement("div");
        badge.className = "ap-lb-badge";
        Object.assign(badge.style, {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "rgba(16, 185, 129, 0.14)",
          border: "1px solid #10b981",
          borderRadius: "10px",
          padding: "7px 12px",
          fontSize: "12px",
          fontWeight: "800",
          color: "#a7f3d0"
        });
        badge.innerHTML = `
          <span>🏆 Leaderboard Tag: <strong class="ap-lb-badge-name" style="color:#fff;">${activeName}</strong></span>
          <button type="button" style="background:#10b981;color:#022c22;border:none;border-radius:6px;padding:3px 8px;font-size:11px;font-weight:900;cursor:pointer;">Change</button>
        `;
        badge.querySelector("button").addEventListener("click", () => showUsernameModal());
        parent.parentNode.insertBefore(badge, parent);
      }
    }

    initUsernamePrompt({ isHub: false });
  }

  function addCoins(amount) {
    if (!amount || amount <= 0) return getCoins();
    const next = getCoins() + amount;
    window.GamePlatform?.storage.set(COINS_KEY, next);
    return next;
  }

  function getCoins() {
    return Number(window.GamePlatform?.storage.get(COINS_KEY, 0)) || 0;
  }

  function recordPlay(gameId, bestKey, score, lowerIsBetter = false) {
    const plays = (Number(window.GamePlatform?.storage.get(PLAYS_KEY, 0)) || 0) + 1;
    window.GamePlatform?.storage.set(PLAYS_KEY, plays);
    if (bestKey && typeof score === "number" && score > 0) {
      const prev = Number(window.GamePlatform?.storage.get(bestKey, 0)) || 0;
      const isBetter = prev === 0 ? true : (lowerIsBetter ? score < prev : score > prev);
      if (isBetter) {
        window.GamePlatform?.storage.set(bestKey, score);
        return true;
      }
    }
    return false;
  }

  function getTotalPlays() {
    return Number(window.GamePlatform?.storage.get(PLAYS_KEY, 0)) || 0;
  }

  function showToast(msg) {
    const t = document.createElement("div");
    t.textContent = msg;
    Object.assign(t.style, {
      position: "fixed", bottom: "24px", left: "50%", transform: "translateX(-50%)",
      background: "#10b981", color: "#022c22", padding: "10px 18px", borderRadius: "999px",
      fontWeight: "900", fontSize: "13px", boxShadow: "0 8px 24px rgba(0,0,0,0.45)", zIndex: "99999"
    });
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2100);
  }

  async function shareScore(gameTitle, scorePhrase) {
    const url = window.location.href;
    const text = `🔥 I just scored ${scorePhrase} in ${gameTitle} on ArcadePulse! Think you can beat me? Play free: ${url}`;
    if (navigator.share) {
      try { await navigator.share({ title: `${gameTitle} — ArcadePulse`, text, url }); return; } catch (_) {}
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast("📋 Challenge link copied! Paste in WhatsApp or Discord");
    } catch (_) {
      window.prompt("Copy your challenge message:", text);
    }
  }

  return {
    getName,
    setName,
    isConfirmed,
    showUsernameModal,
    initUsernamePrompt,
    bindNameInput,
    addCoins,
    getCoins,
    recordPlay,
    getTotalPlays,
    shareScore
  };
})();