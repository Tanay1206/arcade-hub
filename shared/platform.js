window.GamePlatform = (() => {
  let provider = "web";
  let initialized = false;

  // Prevent arrow keys & spacebar from scrolling parent portal iframes
  window.addEventListener(
    "keydown",
    (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
        if (document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
          e.preventDefault();
        }
      }
    },
    { passive: false }
  );

  // Incognito-safe storage (required by CrazyGames & Poki QA)
  const storage = {
    get(key, fallback = null) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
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

    if (window.CrazyGames?.SDK) {
      try {
        await window.CrazyGames.SDK.init();
        if (window.CrazyGames.SDK.environment !== "disabled") {
          provider = "crazygames";
          window.CrazyGames.SDK.game.loadingStop();
        }
      } catch {}
    } else if (window.PokiSDK) {
      try {
        await window.PokiSDK.init();
        provider = "poki";
        window.PokiSDK.gameLoadingFinished();
      } catch {}
    }
    return provider;
  }

  function gameplayStart() {
    try {
      if (provider === "crazygames") window.CrazyGames.SDK.game.gameplayStart();
      if (provider === "poki") window.PokiSDK.gameplayStart();
    } catch {}
  }

  function gameplayStop() {
    try {
      if (provider === "crazygames") window.CrazyGames.SDK.game.gameplayStop();
      if (provider === "poki") window.PokiSDK.gameplayStop();
    } catch {}
  }

  function happyTime() {
    try {
      if (provider === "crazygames") window.CrazyGames.SDK.game.happytime();
    } catch {}
  }

  async function showMidgameAd(onMute, onUnmute) {
    if (provider === "crazygames") {
      return new Promise((resolve) => {
        window.CrazyGames.SDK.ad.requestAd("midgame", {
          adStarted: () => onMute?.(),
          adFinished: () => { onUnmute?.(); resolve(true); },
          adError: () => { onUnmute?.(); resolve(false); }
        });
      });
    }
    if (provider === "poki") {
      try {
        await window.PokiSDK.commercialBreak(() => onMute?.());
        onUnmute?.();
        return true;
      } catch {
        onUnmute?.();
        return false;
      }
    }
    return false;
  }

  return { init, gameplayStart, gameplayStop, happyTime, showMidgameAd, storage, getProvider: () => provider };
})();