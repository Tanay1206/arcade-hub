window.GamePlatform = (() => {
  let provider = "web"; // "crazygames" | "poki" | "web"
  let cgReady = false;
  let initialized = false;

  // Prevent arrow keys & spacebar from scrolling the CrazyGames page while playing
  window.addEventListener(
    "keydown",
    (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
        const tag = document.activeElement?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA") {
          e.preventDefault();
        }
      }
    },
    { passive: false }
  );

  const storage = {
    get(key, fallback = null) {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {}
    }
  };

  async function init() {
    if (initialized) return provider;
    initialized = true;

    // 1. CrazyGames SDK v3
    if (window.CrazyGames?.SDK) {
      try {
        if (typeof window.CrazyGames.SDK.init === "function") {
          await window.CrazyGames.SDK.init();
        }
        if (window.CrazyGames.SDK.environment !== "disabled") {
          provider = "crazygames";
          cgReady = true;
          window.CrazyGames.SDK.game?.loadingStop?.();
        }
      } catch {
        cgReady = false;
      }
      return provider;
    }

    // 2. Poki SDK v2
    if (window.PokiSDK) {
      try {
        await window.PokiSDK.init();
        provider = "poki";
        window.PokiSDK.gameLoadingFinished?.();
      } catch {}
      return provider;
    }

    // 3. Standard Web (Vercel / Localhost / itch.io)
    provider = "web";
    return provider;
  }

  function gameplayStart() {
    try {
      if (provider === "crazygames" && cgReady) {
        window.CrazyGames.SDK.game?.gameplayStart?.();
      } else if (provider === "poki") {
        window.PokiSDK.gameplayStart?.();
      }
    } catch {}
  }

  function gameplayStop() {
    try {
      if (provider === "crazygames" && cgReady) {
        window.CrazyGames.SDK.game?.gameplayStop?.();
      } else if (provider === "poki") {
        window.PokiSDK.gameplayStop?.();
      }
    } catch {}
  }

  function happyTime() {
    try {
      if (provider === "crazygames" && cgReady) {
        window.CrazyGames.SDK.game?.happytime?.();
      }
    } catch {}
  }

  // Always resolves safely — never freezes Restart / Play Again
  function showMidgameAd(onMute, onUnmute) {
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        try { onUnmute?.(); } catch {}
        resolve();
      };

      const safetyTimer = setTimeout(finish, 3500);
      const safeFinish = () => {
        clearTimeout(safetyTimer);
        finish();
      };

      if (provider === "crazygames" && cgReady && window.CrazyGames?.SDK?.ad?.requestAd) {
        try {
          window.CrazyGames.SDK.ad.requestAd("midgame", {
            adStarted: () => {
              clearTimeout(safetyTimer);
              try { onMute?.(); } catch {}
            },
            adFinished: safeFinish,
            adError: safeFinish
          });
        } catch {
          safeFinish();
        }
        return;
      }

      if (provider === "poki" && window.PokiSDK?.commercialBreak) {
        try {
          onMute?.();
          window.PokiSDK.commercialBreak().then(safeFinish).catch(safeFinish);
        } catch {
          safeFinish();
        }
        return;
      }

      safeFinish();
    });
  }

  return {
    init,
    getProvider: () => provider,
    storage,
    gameplayStart,
    gameplayStop,
    happyTime,
    showMidgameAd
  };
})();