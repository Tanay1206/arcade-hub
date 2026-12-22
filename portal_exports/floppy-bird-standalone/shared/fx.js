window.GameFX = (() => {
  function shake(el, intensity = 6, duration = 260) {
    if (!el || typeof el.animate !== "function") return;
    try {
      el.animate(
        [
          { transform: "translateX(0px)" },
          { transform: `translateX(-${intensity}px)` },
          { transform: `translateX(${intensity}px)` },
          { transform: `translateX(-${Math.round(intensity * 0.6)}px)` },
          { transform: `translateX(${Math.round(intensity * 0.6)}px)` },
          { transform: "translateX(0px)" }
        ],
        { duration, easing: "ease-out" }
      );
    } catch {}
  }

  function popBanner(el, text, tone = "info") {
    if (!el) return;
    el.textContent = text;
    el.dataset.tone = tone;
    if (typeof el.animate === "function") {
      try {
        el.animate(
          [
            { transform: "scale(0.95)", opacity: 0.85 },
            { transform: "scale(1.03)", opacity: 1 },
            { transform: "scale(1)", opacity: 1 }
          ],
          { duration: 220, easing: "ease-out" }
        );
      } catch {}
    }
  }

  function floatText(x, y, text, color = "#facc15") {
    const el = document.createElement("div");
    el.textContent = text;
    Object.assign(el.style, {
      position: "fixed",
      left: `${x}px`,
      top: `${y}px`,
      transform: "translate(-50%, -50%)",
      color,
      fontWeight: "900",
      fontSize: "15px",
      textShadow: "0 2px 8px rgba(0,0,0,0.8)",
      pointerEvents: "none",
      zIndex: "9998",
      whiteSpace: "nowrap",
      fontFamily: "system-ui, -apple-system, sans-serif"
    });
    document.body.appendChild(el);
    if (typeof el.animate === "function") {
      const anim = el.animate(
        [
          { transform: "translate(-50%, -50%) scale(0.85)", opacity: 1 },
          { transform: "translate(-50%, -140%) scale(1.12)", opacity: 1, offset: 0.6 },
          { transform: "translate(-50%, -190%) scale(1)", opacity: 0 }
        ],
        { duration: 850, easing: "ease-out", fill: "forwards" }
      );
      anim.onfinish = () => el.remove();
      setTimeout(() => el.remove(), 950);
    } else {
      setTimeout(() => el.remove(), 800);
    }
  }

  function sparks(x, y, color = "#38bdf8", count = 8) {
    for (let i = 0; i < count; i++) {
      const dot = document.createElement("div");
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const dist = 24 + Math.random() * 34;
      const size = 4 + Math.random() * 4;
      Object.assign(dot.style, {
        position: "fixed",
        left: `${x}px`,
        top: `${y}px`,
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: "50%",
        background: color,
        pointerEvents: "none",
        zIndex: "9997",
        transform: "translate(-50%, -50%)"
      });
      document.body.appendChild(dot);
      if (typeof dot.animate === "function") {
        const dx = Math.cos(angle) * dist;
        const dy = Math.sin(angle) * dist;
        const anim = dot.animate(
          [
            { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.2)`, opacity: 0 }
          ],
          { duration: 380 + Math.random() * 140, easing: "ease-out", fill: "forwards" }
        );
        anim.onfinish = () => dot.remove();
        setTimeout(() => dot.remove(), 600);
      } else {
        setTimeout(() => dot.remove(), 400);
      }
    }
  }

  function confetti(duration = 2000) {
    const colors = ["#38bdf8", "#10b981", "#facc15", "#fb7185", "#a855f7", "#f97316"];
    for (let i = 0; i < 48; i++) {
      const piece = document.createElement("div");
      const startX = Math.random() * window.innerWidth;
      const driftX = (Math.random() - 0.5) * 180;
      const fallY = window.innerHeight + 60;
      const rot = (Math.random() - 0.5) * 720;
      const delay = Math.random() * 260;
      Object.assign(piece.style, {
        position: "fixed",
        left: `${startX}px`,
        top: "-16px",
        width: `${7 + Math.random() * 6}px`,
        height: `${10 + Math.random() * 6}px`,
        borderRadius: "2px",
        background: colors[i % colors.length],
        pointerEvents: "none",
        zIndex: "9999"
      });
      document.body.appendChild(piece);
      if (typeof piece.animate === "function") {
        const anim = piece.animate(
          [
            { transform: "translate(0, 0) rotate(0deg)", opacity: 1 },
            { transform: `translate(${driftX}px, ${fallY}px) rotate(${rot}deg)`, opacity: 0.2 }
          ],
          {
            duration: Math.max(900, duration * (0.7 + Math.random() * 0.5)),
            delay,
            easing: "cubic-bezier(0.25, 0.46, 0.45, 0.94)",
            fill: "forwards"
          }
        );
        anim.onfinish = () => piece.remove();
        setTimeout(() => piece.remove(), duration + delay + 800);
      } else {
        setTimeout(() => piece.remove(), duration);
      }
    }
  }

  function countdown(onDone) {
    document.getElementById("ap-countdown-overlay")?.remove();
    const overlay = document.createElement("div");
    overlay.id = "ap-countdown-overlay";
    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      background: "rgba(2, 6, 23, 0.55)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: "9996",
      pointerEvents: "none",
      fontFamily: "system-ui, -apple-system, sans-serif"
    });
    const num = document.createElement("div");
    Object.assign(num.style, {
      fontSize: "clamp(64px, 18vw, 110px)",
      fontWeight: "900",
      color: "#facc15",
      textShadow: "0 8px 30px rgba(0,0,0,0.7)"
    });
    overlay.appendChild(num);
    document.body.appendChild(overlay);

    const steps = ["3", "2", "1", "GO!"];
    let idx = 0;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      overlay.remove();
      try { onDone?.(); } catch {}
    };

    const showStep = () => {
      if (idx >= steps.length) {
        finish();
        return;
      }
      const label = steps[idx];
      num.textContent = label;
      num.style.color = label === "GO!" ? "#34d399" : "#facc15";
      if (label === "GO!") {
        window.GameSound?.whistle ? window.GameSound.whistle() : window.GameSound?.go?.();
      } else {
        window.GameSound?.countdown?.();
      }
      if (typeof num.animate === "function") {
        try {
          num.animate(
            [
              { transform: "scale(1.5)", opacity: 0.2 },
              { transform: "scale(1)", opacity: 1, offset: 0.35 },
              { transform: "scale(0.85)", opacity: 0.9 }
            ],
            { duration: 600, easing: "ease-out" }
          );
        } catch {}
      }
      idx++;
      setTimeout(showStep, label === "GO!" ? 420 : 650);
    };
    showStep();
  }

  // Confirm Restart modal for mid-game New Game / Restart / New Round buttons
  document.addEventListener(
    "click",
    (e) => {
      // Fix: never intercept clicks inside our own confirmation modals
      if (e.target.closest("#ap-restart-modal") || e.target.closest("#ap-quit-modal")) {
        return;
      }

      const btn = e.target.closest("button");
      if (!btn || btn.disabled) return;
      if (btn.id === "ap-confirm-reset" || btn.id === "ap-cancel-reset") return;

      // Allow the confirmed synthetic click to pass straight through
      if (btn.dataset.confirmedRestart === "1") {
        delete btn.dataset.confirmedRestart;
        return;
      }

      const label = (btn.textContent || "").toLowerCase();
      const isMidGameReset =
        label.includes("restart") ||
        label.includes("new game") ||
        label.includes("new round");

      if (!isMidGameReset) return;

      e.preventDefault();
      e.stopImmediatePropagation();
      window.GameSound?.click?.();

      document.getElementById("ap-restart-modal")?.remove();

      const modal = document.createElement("div");
      modal.id = "ap-restart-modal";
      Object.assign(modal.style, {
        position: "fixed",
        inset: "0",
        zIndex: "10000",
        background: "rgba(11, 17, 32, 0.82)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px"
      });

      modal.innerHTML = `
        <div style="background:#131c31;border:2px solid #334155;border-radius:18px;padding:22px;max-width:320px;width:100%;text-align:center;color:#f8fafc;box-shadow:0 20px 45px rgba(0,0,0,0.6);font-family:system-ui,-apple-system,sans-serif;">
          <div style="font-size:30px;margin-bottom:6px;">↻</div>
          <h3 style="font-size:18px;margin-bottom:6px;">Restart Game?</h3>
          <p style="font-size:13px;color:#94a3b8;margin-bottom:18px;">Are you sure? Your current match progress will be lost.</p>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <button id="ap-cancel-reset" type="button" style="padding:10px;border-radius:10px;border:1px solid #334155;background:#1e293b;color:#f8fafc;font-weight:800;cursor:pointer;">Keep Playing</button>
            <button id="ap-confirm-reset" type="button" style="padding:10px;border-radius:10px;border:none;background:#f59e0b;color:#1c1917;font-weight:900;cursor:pointer;">Yes, Restart</button>
          </div>
        </div>
      `;

      const closeModal = () => {
        document.removeEventListener("keydown", onEsc);
        modal.remove();
      };
      const onEsc = (ev) => {
        if (ev.key === "Escape") closeModal();
      };

      document.body.appendChild(modal);
      document.addEventListener("keydown", onEsc);

      modal.querySelector("#ap-cancel-reset").addEventListener("click", () => {
        window.GameSound?.click?.();
        closeModal();
      });
      modal.querySelector("#ap-confirm-reset").addEventListener("click", () => {
        closeModal();
        btn.dataset.confirmedRestart = "1";
        btn.click();
      });
    },
    true
  );

  // Confirm Quit modal for standalone web only (skipped on portals)
  document.addEventListener(
    "click",
    (e) => {
      if (e.target.closest("#ap-quit-modal") || e.target.closest("#ap-restart-modal")) return;
      const link = e.target.closest("a#hub-link");
      if (!link) return;
      if (window.GamePlatform?.getProvider?.() && window.GamePlatform.getProvider() !== "web") return;

      e.preventDefault();
      e.stopImmediatePropagation();
      window.GameSound?.click?.();

      const href = link.getAttribute("href");
      document.getElementById("ap-quit-modal")?.remove();

      const modal = document.createElement("div");
      modal.id = "ap-quit-modal";
      Object.assign(modal.style, {
        position: "fixed",
        inset: "0",
        zIndex: "10000",
        background: "rgba(11, 17, 32, 0.82)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px"
      });

      modal.innerHTML = `
        <div style="background:#131c31;border:2px solid #334155;border-radius:18px;padding:22px;max-width:320px;width:100%;text-align:center;color:#f8fafc;box-shadow:0 20px 45px rgba(0,0,0,0.6);font-family:system-ui,-apple-system,sans-serif;">
          <div style="font-size:30px;margin-bottom:6px;">🏠</div>
          <h3 style="font-size:18px;margin-bottom:6px;">Back to Hub?</h3>
          <p style="font-size:13px;color:#94a3b8;margin-bottom:18px;">Leaving now will end your current match.</p>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <button id="ap-cancel-quit" type="button" style="padding:10px;border-radius:10px;border:1px solid #334155;background:#1e293b;color:#f8fafc;font-weight:800;cursor:pointer;">Stay Here</button>
            <button id="ap-confirm-quit" type="button" style="padding:10px;border-radius:10px;border:none;background:#ef4444;color:#fff;font-weight:900;cursor:pointer;">Quit to Hub</button>
          </div>
        </div>
      `;

      document.body.appendChild(modal);
      modal.querySelector("#ap-cancel-quit").addEventListener("click", () => {
        window.GameSound?.click?.();
        modal.remove();
      });
      modal.querySelector("#ap-confirm-quit").addEventListener("click", () => {
        modal.remove();
        window.location.href = href;
      });
    },
    true
  );

  return { shake, popBanner, floatText, sparks, confetti, countdown };
})();