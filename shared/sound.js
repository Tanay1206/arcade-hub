window.GameSound = (() => {
  let ctx = null;
  let muted = window.GamePlatform?.storage.get("arcade_muted", false) || false;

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
        osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + duration);
      }
      gain.gain.setValueAtTime(vol, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + duration);
    } catch {}
  }

  // Synthesized referee whistle (two slightly detuned sine waves + trill modulation)
  function whistle() {
    if (muted) return;
    try {
      const c = getCtx();
      const now = c.currentTime;
      const dur = 0.38;

      const osc1 = c.createOscillator();
      const osc2 = c.createOscillator();
      const lfo = c.createOscillator();
      const lfoGain = c.createGain();
      const master = c.createGain();

      osc1.type = "sine";
      osc2.type = "triangle";
      osc1.frequency.setValueAtTime(2650, now);
      osc2.frequency.setValueAtTime(2720, now);

      // Pea-whistle trill
      lfo.frequency.setValueAtTime(36, now);
      lfoGain.gain.setValueAtTime(95, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);

      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.16, now + 0.03);
      master.gain.setValueAtTime(0.16, now + dur - 0.08);
      master.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc1.connect(master);
      osc2.connect(master);
      master.connect(c.destination);

      osc1.start(now);
      osc2.start(now);
      lfo.start(now);
      osc1.stop(now + dur);
      osc2.stop(now + dur);
      lfo.stop(now + dur);
    } catch {}
  }

  return {
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      window.GamePlatform?.storage.set("arcade_muted", muted);
      return muted;
    },
    setMuted(val) { muted = Boolean(val); },
    click: () => tone(520, 0.06, "triangle", 0.12),
    pop: () => tone(680, 0.08, "sine", 0.14),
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
    }
  };
})();