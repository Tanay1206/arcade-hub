window.GameSound = (() => {
  let ctx = null;
  let muted = window.GamePlatform?.storage.get("arcade_muted", false) || false;
  let musicTimer = null;
  let musicPlaying = false;

  // Engine synth state (used by Highway Racer)
  let engineOsc = null;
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

  // Chill Arcade Hub background music (soft pentatonic synth arpeggio)
  function startHubMusic() {
    if (musicPlaying) return;
    musicPlaying = true;
    const notes = [261.6, 329.6, 392.0, 493.9, 392.0, 329.6, 293.7, 392.0];
    let step = 0;
    const tick = () => {
      if (!musicPlaying) return;
      if (!muted) {
        tone(notes[step % notes.length], 0.32, "sine", 0.035);
        if (step % 4 === 0) tone(notes[step % notes.length] / 2, 0.55, "triangle", 0.03);
      }
      step++;
      musicTimer = setTimeout(tick, 420);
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

  // Highway Racer dynamic engine hum
  function startEngine() {
    if (muted) return;
    stopEngine();
    try {
      const c = getCtx();
      engineOsc = c.createOscillator();
      engineGain = c.createGain();
      engineOsc.type = "sawtooth";
      engineOsc.frequency.setValueAtTime(55, c.currentTime);
      engineOsc.frequency.exponentialRampToValueAtTime(95, c.currentTime + 0.35);
      engineGain.gain.setValueAtTime(0.04, c.currentTime);
      engineOsc.connect(engineGain);
      engineGain.connect(c.destination);
      engineOsc.start();
    } catch {}
  }

  function updateEngine(speedRatio) {
    if (!engineOsc || muted) return;
    try {
      const c = getCtx();
      const targetFreq = 75 + Math.min(1, Math.max(0, speedRatio)) * 115;
      engineOsc.frequency.setTargetAtTime(targetFreq, c.currentTime, 0.08);
    } catch {}
  }

  function stopEngine() {
    try {
      if (engineOsc) { engineOsc.stop(); engineOsc.disconnect(); }
      if (engineGain) { engineGain.disconnect(); }
    } catch {}
    engineOsc = null;
    engineGain = null;
  }

  return {
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      window.GamePlatform?.storage.set("arcade_muted", muted);
      if (muted) stopEngine();
      return muted;
    },
    setMuted(val) {
      muted = Boolean(val);
      if (muted) stopEngine();
    },
    click: () => tone(520, 0.06, "triangle", 0.12),
    pop: () => tone(680, 0.08, "sine", 0.14),
    flap: () => tone(310, 0.09, "sine", 0.11, 540),
    craneRelease: () => tone(420, 0.12, "triangle", 0.11, 210),
    craneLand: () => tone(135, 0.14, "triangle", 0.2, 68),
    laneChange: () => tone(260, 0.08, "sine", 0.09, 440),
    pull: () => tone(190, 0.07, "triangle", 0.16, 320),
    merge: (val = 4) => {
      const pitch = Math.min(1200, 320 + Math.log2(Math.max(2, val)) * 85);
      tone(pitch, 0.11, "triangle", 0.15, pitch * 1.25);
    },
    countdown: () => tone(440, 0.12, "sine", 0.15),
    whistle,
    go: () => tone(880, 0.14, "triangle", 0.16),
    fail: () => tone(170, 0.24, "sawtooth", 0.12, 110),
    win() {
      [523, 659, 784, 1046].forEach((f, i) =>
        setTimeout(() => tone(f, 0.16, "triangle", 0.16), i * 85)
      );
    },
    startHubMusic,
    stopHubMusic,
    startEngine,
    updateEngine,
    stopEngine
  };
})();