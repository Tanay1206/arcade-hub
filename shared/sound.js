window.GameSound = (() => {
  let ctx = null;
  let muted = window.GamePlatform?.storage.get("arcade_muted", false) || false;
  let musicTimer = null;
  let musicPlaying = false;
  let musicStep = 0;

  let engineOsc = null;
  let engineFilter = null;
  let engineGain = null;

  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, duration = 0.09, type = "sine", vol = 0.14, slideTo = null) {
    if (muted) return;
    try {
      const c = getCtx();
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + duration);
      }
      gain.gain.setValueAtTime(vol, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + duration);
    } catch {}
  }

  function whistle() {
    if (muted) return;
    try {
      const c = getCtx();
      const now = c.currentTime;
      const dur = 0.36;
      const osc1 = c.createOscillator();
      const osc2 = c.createOscillator();
      const lfo = c.createOscillator();
      const lfoGain = c.createGain();
      const master = c.createGain();

      osc1.type = "sine";
      osc2.type = "triangle";
      osc1.frequency.setValueAtTime(2650, now);
      osc2.frequency.setValueAtTime(2720, now);
      lfo.frequency.setValueAtTime(36, now);
      lfoGain.gain.setValueAtTime(95, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);

      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.15, now + 0.03);
      master.gain.setValueAtTime(0.15, now + dur - 0.08);
      master.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc1.connect(master);
      osc2.connect(master);
      master.connect(c.destination);
      osc1.start(now); osc2.start(now); lfo.start(now);
      osc1.stop(now + dur); osc2.stop(now + dur); lfo.stop(now + dur);
    } catch {}
  }

  // Single-instance Hub background music (never overlaps or echoes on back navigation)
  function startHubMusic() {
    if (muted || document.hidden) return;
    stopHubMusic();
    musicPlaying = true;
    const notes = [261.6, 329.6, 392.0, 493.9, 392.0, 329.6, 293.7, 392.0];
    const tick = () => {
      if (!musicPlaying || muted || document.hidden) {
        stopHubMusic();
        return;
      }
      tone(notes[musicStep % notes.length], 0.3, "sine", 0.032);
      if (musicStep % 4 === 0) {
        tone(notes[musicStep % notes.length] / 2, 0.5, "triangle", 0.025);
      }
      musicStep++;
      musicTimer = setTimeout(tick, 440);
    };
    tick();
  }

  function stopHubMusic() {
    musicPlaying = false;
    if (musicTimer) {
      clearTimeout(musicTimer);
      musicTimer = null;
    }
  }

  // Soft, low-pass filtered engine purr (replaces harsh buzzer)
  function startEngine() {
    if (muted) return;
    stopEngine();
    try {
      const c = getCtx();
      engineOsc = c.createOscillator();
      engineFilter = c.createBiquadFilter();
      engineGain = c.createGain();

      engineOsc.type = "triangle";
      engineOsc.frequency.setValueAtTime(48, c.currentTime);
      engineOsc.frequency.exponentialRampToValueAtTime(62, c.currentTime + 0.3);

      engineFilter.type = "lowpass";
      engineFilter.frequency.setValueAtTime(145, c.currentTime);

      engineGain.gain.setValueAtTime(0.001, c.currentTime);
      engineGain.gain.linearRampToValueAtTime(0.032, c.currentTime + 0.25);

      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(c.destination);
      engineOsc.start();
    } catch {}
  }

  function updateEngine(speedRatio) {
    if (!engineOsc || muted) return;
    try {
      const c = getCtx();
      const clamped = Math.min(1, Math.max(0, speedRatio));
      engineOsc.frequency.setTargetAtTime(52 + clamped * 44, c.currentTime, 0.12);
      engineFilter?.frequency.setTargetAtTime(135 + clamped * 95, c.currentTime, 0.12);
    } catch {}
  }

  function stopEngine() {
    try {
      if (engineOsc) { engineOsc.stop(); engineOsc.disconnect(); }
      if (engineFilter) { engineFilter.disconnect(); }
      if (engineGain) { engineGain.disconnect(); }
    } catch {}
    engineOsc = null;
    engineFilter = null;
    engineGain = null;
  }

  // Automatically kill all ongoing loops when leaving page or switching tabs
  window.addEventListener("pagehide", () => { stopHubMusic(); stopEngine(); });
  window.addEventListener("beforeunload", () => { stopHubMusic(); stopEngine(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopHubMusic();
      stopEngine();
    }
  });

  return {
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      window.GamePlatform?.storage.set("arcade_muted", muted);
      if (muted) {
        stopHubMusic();
        stopEngine();
      }
      return muted;
    },
    setMuted(val) {
      muted = Boolean(val);
      if (muted) {
        stopHubMusic();
        stopEngine();
      }
    },
    click: () => tone(520, 0.06, "triangle", 0.12),
    pop: () => tone(680, 0.08, "sine", 0.14),
    flap: () => tone(320, 0.08, "sine", 0.1, 500),
    craneRelease: () => tone(420, 0.11, "triangle", 0.1, 210),
    craneLand: () => tone(135, 0.14, "triangle", 0.18, 68),
    laneChange: () => tone(220, 0.07, "sine", 0.07, 340),
    pull: () => tone(190, 0.07, "triangle", 0.15, 310),
    merge: (val = 4) => {
      const pitch = Math.min(1200, 320 + Math.log2(Math.max(2, val)) * 85);
      tone(pitch, 0.11, "triangle", 0.15, pitch * 1.25);
    },
    countdown: () => tone(440, 0.12, "sine", 0.14),
    whistle,
    go: () => tone(880, 0.14, "triangle", 0.15),
    fail: () => tone(170, 0.24, "sawtooth", 0.11, 110),
    win() {
      [523, 659, 784, 1046].forEach((f, i) =>
        setTimeout(() => tone(f, 0.16, "triangle", 0.15), i * 85)
      );
    },
    startHubMusic,
    stopHubMusic,
    startEngine,
    updateEngine,
    stopEngine
  };
})();