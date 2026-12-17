window.GameSound = (() => {
  let ctx = null;
  let muted = window.GamePlatform?.storage.get("arcade_muted", false) || false;

  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, duration = 0.09, type = "sine", vol = 0.14) {
    if (muted) return;
    try {
      const c = getCtx();
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, c.currentTime);
      gain.gain.setValueAtTime(vol, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + duration);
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
    go: () => tone(880, 0.14, "triangle", 0.16),
    fail: () => tone(170, 0.22, "sawtooth", 0.12),
    win() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.14, "triangle", 0.14), i * 85));
    }
  };
})();