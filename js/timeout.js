(() => {
  const STORAGE_PREFIX = "redirect_attempt_";

  function getStorageKey(attemptValue) {
    return `${STORAGE_PREFIX}${attemptValue}`;
  }

  function removeAttemptState(attemptValue) {
    if (!attemptValue) return;
    try {
      sessionStorage.removeItem(getStorageKey(attemptValue));
    } catch {}
  }

  function registerAttempt(profile, attempt) {
    if (!profile || !attempt) return false;

    const payload = {
      profile,
      attempt,
      issuedAt: Date.now(),
      unlocked: false,
      unlockedAt: null,
      used: false,
      usedAt: null,
      expired: false,
      expiredAt: null,
      source: "panel"
    };

    try {
      sessionStorage.setItem(getStorageKey(attempt), JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  function generateAttempt() {
    const randomPart =
      Math.random().toString(36).slice(2) +
      Math.random().toString(36).slice(2);

    return `att_${Date.now().toString(36)}_${randomPart.slice(0, 16)}`;
  }

  document.addEventListener("selectstart", (e) => {
    e.preventDefault();
  }, true);

  document.addEventListener("copy", (e) => {
    e.preventDefault();
  }, true);

  document.addEventListener("cut", (e) => {
    e.preventDefault();
  }, true);

  document.addEventListener("dragstart", (e) => {
    e.preventDefault();
  }, true);

  document.querySelectorAll(".badge").forEach((badge) => {
    const dot = badge.querySelector(".badge-dot");
    if (!dot) return;

    let active = false;
    let currentX = 0;
    let currentY = 0;
    let targetX = 0;
    let targetY = 0;

    const scale = 1.15;
    const radius = 20;
    const padding = 2;
    const smooth = 0.18;

    dot.addEventListener("mouseenter", () => {
      active = true;
    });

    badge.addEventListener("mouseleave", () => {
      active = false;
      targetX = 0;
      targetY = 0;
    });

    badge.addEventListener("mousemove", (e) => {
      if (!active) return;

      const rect = badge.getBoundingClientRect();
      const halfBadge = rect.width / 2;
      const halfDot = (dot.offsetWidth * scale) / 2;
      const max = halfBadge - halfDot - padding;

      const mx = e.clientX - (rect.left + halfBadge);
      const my = e.clientY - (rect.top + halfBadge);

      let vx = currentX - mx;
      let vy = currentY - my;
      const dist = Math.hypot(vx, vy) || 0.001;

      if (dist > radius) {
        targetX = 0;
        targetY = 0;
        return;
      }

      vx /= dist;
      vy /= dist;

      const force = (1 - dist / radius) * max;
      targetX = vx * force;
      targetY = vy * force;
    });

    const animate = () => {
      currentX += (targetX - currentX) * smooth;
      currentY += (targetY - currentY) * smooth;

      dot.style.transform =
        `translate(calc(-50% + ${currentX}px), calc(-50% + ${currentY}px)) scale(${active ? scale : 1})`;

      requestAnimationFrame(animate);
    };

    animate();
  });

  document.querySelectorAll(".btn").forEach((el) => {
    const clear = () => {
      clearTimeout(el.__pressT);
      el.classList.remove("pressing");
    };

    el.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      clearTimeout(el.__pressT);
      el.classList.add("pressing");
      try { el.setPointerCapture(e.pointerId); } catch {}
    });

    el.addEventListener("pointerup", () => {
      clearTimeout(el.__pressT);
      el.__pressT = setTimeout(() => el.classList.remove("pressing"), 75);
    });

    el.addEventListener("pointercancel", clear);
    el.addEventListener("lostpointercapture", clear);
    el.addEventListener("pointerleave", clear, { passive:true });
  });

  const params = new URLSearchParams(window.location.search);

  const profileKey = (params.get("profile") || "").trim();
  const attempt = (params.get("attempt") || "").trim();
  const reason = (params.get("reason") || "").trim();
  const backParam = (params.get("back") || "").trim();

  const profiles = window.redirectProfiles || {};
  const profile = profileKey ? profiles[profileKey] : null;

  const retryBtn = document.getElementById("retryBtn");
  const backBtn = document.getElementById("backBtn");
  const timeoutSubtitle = document.getElementById("timeoutSubtitle");
  const timeoutMessage = document.getElementById("timeoutMessage");

  const backUrl = backParam || (profile && profile.back) || "../../index.html";

  if (backBtn) {
    backBtn.href = backUrl;
  }

  if (timeoutSubtitle && timeoutMessage) {
    if (reason === "used") {
      timeoutSubtitle.textContent = "To wejście zostało już wykorzystane";
      timeoutMessage.textContent =
        "Ten link przekierowania został już użyty. Aby przejść ponownie, uruchom nową próbę.";
    } else if (reason === "navigation" || reason === "reload" || reason === "back" || reason === "bfcache") {
      timeoutSubtitle.textContent = "Wykryto niedozwoloną nawigację";
      timeoutMessage.textContent =
        "Strona przekierowania została odświeżona albo otwarta ponownie przez historię przeglądarki. Spróbuj ponownie z nową próbą.";
    } else if (reason === "invalid" || reason === "state") {
      timeoutSubtitle.textContent = "Próba przekierowania jest nieprawidłowa";
      timeoutMessage.textContent =
        "Nie udało się potwierdzić poprawnego stanu przekierowania. Spróbuj ponownie lub wróć do panelu.";
    } else {
      timeoutSubtitle.textContent = "Operacja trwała zbyt długo";
      timeoutMessage.textContent =
        "Operacja nie została ukończona z powodu przekroczenia limitu czasu. Możesz spróbować ponownie lub wrócić do panelu.";
    }
  }

  if (retryBtn) {
    if (!profileKey || !profile) {
      retryBtn.href = backUrl;
    } else {
      retryBtn.href = `../redirect/index.html?profile=${encodeURIComponent(profileKey)}`;
    }

    retryBtn.addEventListener("click", (e) => {
      if (!profileKey || !profile) return;

      e.preventDefault();
      e.stopPropagation();

      removeAttemptState(attempt);

      const newAttempt = generateAttempt();
      const ok = registerAttempt(profileKey, newAttempt);

      if (!ok) {
        window.location.replace(backUrl);
        return;
      }

      const retryUrl = `../redirect/index.html?profile=${encodeURIComponent(profileKey)}&attempt=${encodeURIComponent(newAttempt)}`;

      window.location.replace(retryUrl);
    });
  }
})();