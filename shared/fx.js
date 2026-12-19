window.GameFX = (() => {
  // Inject shared animation keyframes once
  if (!document.getElementById("arcadepulse-fx-styles")) {
    const style = document.createElement("style");
    style.id = "arcadepulse-fx-styles";
    style.textContent = `
      @keyframes apShake {
        0%, 100% { transform: translate(0, 0); }
        25% { transform: translate(-4px, 2px); }
        50% { transform: translate(4px, -2px); }
        75% { transform: translate(-2px, -2px); }
      }
      @keyframes apCountPop {
        0% { transform: scale(0.35); opacity: 0; }
        45% { transform: scale(1.22); opacity: 1; }
        100% { transform: scale(1); opacity: 1; }
      }
      @keyframes apFloatUp {
        0% { transform: translate(-50%, 0) scale(0.85); opacity: 1; }
        100% { transform: translate(-50%, -44px) scale(1.15); opacity: 0; }
      }
      @keyframes apBannerPop {
        0% { transform: scale(1); }
        40% { transform: scale(1.07); filter: brightness(1.25); }
        100% { transform: scale(1); filter: brightness(1); }
      }
      .ap-shake { animation: apShake 0.18s ease; }
      .ap-banner-pop { animation: apBannerPop 0.36s cubic-bezier(0.2, 0.9, 0.3, 1); }

      .ap-countdown-overlay {
        position: fixed; inset: 0; z-index: 9999;
        background: rgba(11, 17, 32, 0.78); backdrop-filter: blur(4px);
        display: flex; align-items: center; justify-content: center;
        pointer-events: all; user-select: none;
      }
      .ap-countdown-num {
        font-size: clamp(76px, 18vw, 130px); font-weight: 900;
        color: #34d399; text-shadow: 0 0 36px rgba(16, 185, 129, 0.85);
        animation: apCountPop 0.5s cubic-bezier(0.2, 0.9, 0.3, 1);
      }
      .ap-countdown-num.go {
        color: #facc15; text-shadow: 0 0 42px rgba(250, 204, 21, 0.9);
      }
      .ap-float-text {
        position: fixed; z-index: 9998; pointer-events: none;
        font-weight: 900; font-size: 18px; letter-spacing: 0.5px;
        text-shadow: 0 2px 8px rgba(0, 0, 0, 0.8);
        animation: apFloatUp 0.65s ease-out forwards;
      }
    `;
    document.head.appendChild(style);
  }

  function shake(el) {
    if (!el) return;
    el.classList.remove("ap-shake");
    void el.offsetWidth;
    el.classList.add("ap-shake");
  }

  function popBanner(el, text, tone = "info") {
    if (!el) return;
    if (text !== undefined) el.textContent = text;
    el.dataset.tone = tone;
    el.classList.remove("ap-banner-pop");
    void el.offsetWidth;
    el.classList.add("ap-banner-pop");
  }

  function floatText(x, y, text, color = "#34d399") {
    const node = document.createElement("div");
    node.className = "ap-float-text";
    node.textContent = text;
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    node.style.color = color;
    document.body.appendChild(node);
    setTimeout(() => node.remove(), 660);
  }

  function sparks(x, y, color = "#38bdf8", count = 8) {
    for (let i = 0; i < count; i++) {
      const p = document.createElement("div");
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 24 + Math.random() * 28;
      const size = 5 + Math.random() * 4;

      Object.assign(p.style, {
        position: "fixed",
        left: `${x}px`,
        top: `${y}px`,
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: "50%",
        background: color,
        boxShadow: `0 0 8px ${color}`,
        pointerEvents: "none",
        zIndex: "9997"
      });
      document.body.appendChild(p);

      const anim = p.animate(
        [
          { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
          { transform: `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist}px) scale(0.2)`, opacity: 0 }
        ],
        { duration: 320 + Math.random() * 120, easing: "ease-out" }
      );
      anim.onfinish = () => p.remove();
    }
  }

  function confetti(durationMs = 2200) {
    const canvas = document.createElement("canvas");
    Object.assign(canvas.style, {
      position: "fixed",
      inset: "0",
      width: "100vw",
      height: "100vh",
      pointerEvents: "none",
      zIndex: "9996"
    });
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    const colors = ["#10b981", "#38bdf8", "#fb7185", "#facc15", "#c084fc", "#f97316"];
    const pieces = Array.from({ length: 110 }, () => ({
      x: canvas.width * (0.2 + Math.random() * 0.6),
      y: canvas.height * 0.35,
      vx: (Math.random() - 0.5) * 14,
      vy: -6 - Math.random() * 11,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));

    const start = performance.now();
    function frame(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      pieces.forEach((p) => {
        p.vy += 0.34;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, 1 - elapsed / durationMs);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });

      if (elapsed < durationMs) requestAnimationFrame(frame);
      else canvas.remove();
    }
    requestAnimationFrame(frame);
  }

  function countdown(onGo) {
    const overlay = document.createElement("div");
    overlay.className = "ap-countdown-overlay";
    const num = document.createElement("div");
    num.className = "ap-countdown-num";
    overlay.appendChild(num);
    document.body.appendChild(overlay);

    const steps = ["3", "2", "1", "GO!"];
    let idx = 0;

    function tick() {
      const label = steps[idx];
      num.textContent = label;
      num.className = `ap-countdown-num${label === "GO!" ? " go" : ""}`;
      // Restart pop animation
      num.style.animation = "none";
      void num.offsetWidth;
      num.style.animation = "";

      if (label === "GO!") {
        window.GameSound?.whistle();
        setTimeout(() => {
          overlay.remove();
          onGo?.();
        }, 420);
      } else {
        window.GameSound?.countdown();
        idx++;
        setTimeout(tick, 680);
      }
    }
    tick();
  }

  // Automatic "Confirm Quit" modal whenever #hub-link is clicked in any game
  document.addEventListener("click", (e) => {
    const link = e.target.closest("#hub-link");
    if (!link) return;
    e.preventDefault();
    window.GameSound?.click();

    if (document.getElementById("ap-quit-modal")) return;

    const modal = document.createElement("div");
    modal.id = "ap-quit-modal";
    Object.assign(modal.style, {
      position: "fixed", inset: "0", zIndex: "10000",
      background: "rgba(11, 17, 32, 0.82)", backdropFilter: "blur(4px)",
      display: "flex", alignItems: "center", justifyContent: "center", padding: "16px"
    });

    modal.innerHTML = `
      <div style="background:#131c31;border:2px solid #334155;border-radius:18px;padding:22px;max-width:320px;width:100%;text-align:center;color:#f8fafc;box-shadow:0 20px 45px rgba(0,0,0,0.6);font-family:system-ui,sans-serif;">
        <div style="font-size:30px;margin-bottom:6px;">🚪</div>
        <h3 style="font-size:18px;margin-bottom:6px;">Quit to Hub?</h3>
        <p style="font-size:13px;color:#94a3b8;margin-bottom:18px;">Are you sure you want to leave? Your current match progress will be lost.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <button id="ap-stay-btn" style="padding:10px;border-radius:10px;border:1px solid #334155;background:#1e293b;color:#f8fafc;font-weight:800;cursor:pointer;">Keep Playing</button>
          <button id="ap-quit-btn" style="padding:10px;border-radius:10px;border:none;background:#ef4444;color:#ffffff;font-weight:900;cursor:pointer;">Yes, Quit</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    modal.querySelector("#ap-stay-btn").addEventListener("click", () => {
      window.GameSound?.click();
      modal.remove();
    });
    modal.querySelector("#ap-quit-btn").addEventListener("click", () => {
      window.location.href = link.href;
    });
  });

  // Automatic "Confirm Restart" modal for mid-game New Game / Restart buttons
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn || btn.disabled) return;

    // Allow the confirmed click to pass straight through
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
    window.GameSound?.click();

    if (document.getElementById("ap-restart-modal")) return;

    const modal = document.createElement("div");
    modal.id = "ap-restart-modal";
    Object.assign(modal.style, {
      position: "fixed", inset: "0", zIndex: "10000",
      background: "rgba(11, 17, 32, 0.82)", backdropFilter: "blur(4px)",
      display: "flex", alignItems: "center", justifyContent: "center", padding: "16px"
    });

    modal.innerHTML = `
      <div style="background:#131c31;border:2px solid #334155;border-radius:18px;padding:22px;max-width:320px;width:100%;text-align:center;color:#f8fafc;box-shadow:0 20px 45px rgba(0,0,0,0.6);font-family:system-ui,sans-serif;">
        <div style="font-size:30px;margin-bottom:6px;">↻</div>
        <h3 style="font-size:18px;margin-bottom:6px;">Restart Game?</h3>
        <p style="font-size:13px;color:#94a3b8;margin-bottom:18px;">Are you sure? Your current match progress will be lost.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <button id="ap-cancel-reset" style="padding:10px;border-radius:10px;border:1px solid #334155;background:#1e293b;color:#f8fafc;font-weight:800;cursor:pointer;">Keep Playing</button>
          <button id="ap-confirm-reset" style="padding:10px;border-radius:10px;border:none;background:#f59e0b;color:#1c1917;font-weight:900;cursor:pointer;">Yes, Restart</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    modal.querySelector("#ap-cancel-reset").addEventListener("click", () => {
      window.GameSound?.click();
      modal.remove();
    });
    modal.querySelector("#ap-confirm-reset").addEventListener("click", () => {
      modal.remove();
      btn.dataset.confirmedRestart = "1";
      btn.click();
    });
  }, true);

  return { shake, popBanner, floatText, sparks, confetti, countdown };
})();