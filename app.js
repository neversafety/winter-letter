/* ==========================================================================
   Main Application Controller
   5-stage narrative: PIN -> Intro -> Sealed Envelope -> Letter -> 3D Galaxy/Portrait
   ========================================================================== */
(function () {
  const cfg = window.LETTER_CONFIG;
  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Initialize deep sky background
  const skyField = new window.SkyField(document.getElementById("sky-canvas"));

  // Stage elements
  const stages = {
    pin: document.getElementById("stage-pin"),
    intro: document.getElementById("stage-intro"),
    envelope: document.getElementById("stage-envelope"),
    letter: document.getElementById("stage-letter"),
    constellation: document.getElementById("stage-constellation"),
    galaxy: document.getElementById("stage-galaxy")
  };

  let currentStage = "pin";
  let enteredPin = "";
  let pinLocked = false;
  let letterRevealTimers = [];
  let letterFullyShown = false;

  // Topbar controls
  const btnBack = document.getElementById("btn-back");
  const btnSound = document.getElementById("btn-sound");
  const soundLabel = document.getElementById("sound-label");
  const iconSoundOff = btnSound.querySelector(".icon-sound-off");
  const iconSoundOn = btnSound.querySelector(".icon-sound-on");
  const btnEditOpen = document.getElementById("btn-edit-open");

  // PIN elements
  const pinDateTag = document.getElementById("pin-date-tag");
  const pinCountdown = document.getElementById("pin-countdown");
  const pinHeading = document.getElementById("pin-heading");
  const pinHint = document.getElementById("pin-hint");
  const pinDotsWrap = document.getElementById("pin-dots");
  const pinDots = [...pinDotsWrap.querySelectorAll(".pin-dot")];
  const pinStatus = document.getElementById("pin-status");

  // Intro & Envelope elements
  const introName = document.getElementById("intro-name");
  const envelopeTrigger = document.getElementById("envelope-trigger");
  const envelopeObject = document.getElementById("envelope-object");
  const envelopeRecipient = document.getElementById("envelope-recipient");
  const waxMonogram = document.getElementById("wax-monogram");
  const postmarkTop = document.getElementById("postmark-top");
  const postmarkBottom = document.getElementById("postmark-bottom");
  const envelopeCaption = document.getElementById("envelope-caption");

  // Letter elements
  const letterEyebrow = document.getElementById("letter-eyebrow");
  const letterDate = document.getElementById("letter-date");
  const letterTitle = document.getElementById("letter-title");
  const letterBody = document.getElementById("letter-body");
  const letterSignature = document.getElementById("letter-signature");
  const letterActionLabel = document.getElementById("letter-action-label");
  const btnSkipTyping = document.getElementById("btn-skip-typing");
  const btnToConstellation = document.getElementById("btn-to-constellation");
  const btnToGalaxy = document.getElementById("btn-to-galaxy");

  // Constellation 2027 elements
  const constellationCounter = document.getElementById("constellation-counter");
  const constellationTitle = document.getElementById("constellation-title");
  const constellationSubtitle = document.getElementById("constellation-subtitle");
  const constellationSky = document.getElementById("constellation-sky");
  const constellationLines = document.getElementById("constellation-lines");
  const constellationNodes = document.getElementById("constellation-nodes");
  const constellationNote = document.getElementById("constellation-note");
  const constellationNoteTitle = document.getElementById("constellation-note-title");
  const constellationNoteBody = document.getElementById("constellation-note-body");
  const constellationCtaLabel = document.getElementById("constellation-cta-label");
  const litStarIds = new Set();

  // Galaxy & Portrait elements
  const galaxyCanvas = document.getElementById("galaxy-canvas");
  const portraitCaption = document.getElementById("portrait-caption");
  const finaleTitle = document.getElementById("finale-title");
  const finaleSubtitle = document.getElementById("finale-subtitle");
  const controlsGalaxy = document.getElementById("controls-galaxy");
  const controlsPortrait = document.getElementById("controls-portrait");
  const photoSwitcher = document.getElementById("photo-switcher");
  const modeSwitcher = document.getElementById("mode-switcher");
  const btnMorphPortrait = document.getElementById("btn-morph-portrait");
  const btnReturnGalaxy = document.getElementById("btn-return-galaxy");
  const btnSaveCard = document.getElementById("btn-save-card");
  const btnShare = document.getElementById("btn-share");
  const spinMeter = document.getElementById("spin-meter");
  const orbitHintText = document.getElementById("orbit-hint-text");
  const spinPercent = document.getElementById("spin-percent");
  const spinProgressbar = document.getElementById("spin-progressbar");
  const spinFill = document.getElementById("spin-fill");
  const defaultOrbitHint = "Покрути и наклони галактику, чтобы сложить фото";

  // Toast
  const toastEl = document.getElementById("toast");
  let toastTimer = 0;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2600);
  }

  /* ------------------------------------------------------------------------
     Gentle Web Audio Ambient Winter Pad (zero external audio dependencies)
     ------------------------------------------------------------------------ */
  class AmbientAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.playing = false;
      this.noteTimer = 0;
      this.step = 0;
      // Warm major-7 / add9 progression (C4, G4, B4, D5, E5, A4)
      this.notes = [261.63, 329.63, 392.0, 493.88, 440.0, 329.63, 392.0, 523.25];
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.0;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }
      return true;
    }

    toggle() {
      if (!this.ensureContext()) return false;
      this.playing = !this.playing;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.playing ? 0.14 : 0.0, now, 0.35);

      if (this.playing) {
        this.playChime();
        this.noteTimer = setInterval(() => this.playChime(), 2600);
      } else {
        clearInterval(this.noteTimer);
      }
      return this.playing;
    }

    playChime() {
      if (!this.playing || !this.ctx) return;
      const now = this.ctx.currentTime;
      const freq = this.notes[this.step % this.notes.length];
      this.step++;

      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = "sine";
      osc.frequency.value = freq;
      osc2.type = "triangle";
      osc2.frequency.value = freq * 0.5;

      filter.type = "lowpass";
      filter.frequency.value = 920;

      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.26, now + 0.45);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(env);
      env.connect(this.master);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + 3.5);
      osc2.stop(now + 3.5);
    }

    playClick(freq = 520) {
      if (!this.playing || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.14, now + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(env);
      env.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.14);
    }
  }

  const audio = new AmbientAudio();

  btnSound.addEventListener("click", () => {
    const on = audio.toggle();
    btnSound.setAttribute("aria-pressed", String(on));
    btnSound.setAttribute("aria-label", on ? "Выключить атмосферный звук" : "Включить атмосферный звук");
    soundLabel.textContent = on ? "Звук вкл" : "Звук";
    iconSoundOff.hidden = on;
    iconSoundOn.hidden = !on;
  });

  /* ------------------------------------------------------------------------
     Populate copy from config.js
     ------------------------------------------------------------------------ */
  function hydrateCopy() {
    const name = (cfg.recipientName || "").trim();
    pinDateTag.textContent = cfg.dateStamp;
    pinHeading.textContent = cfg.pinHeading;
    pinHint.textContent = cfg.pinHint;

    introName.textContent = name ? `${name},` : "";
    envelopeRecipient.textContent = name || cfg.envelopeHandwriting;
    waxMonogram.textContent = name ? name[0].toUpperCase() : cfg.envelopeSealLetter;
    postmarkTop.textContent = cfg.envelopePostmarkTop;
    postmarkBottom.textContent = cfg.envelopePostmarkBottom;

    letterEyebrow.textContent = cfg.letterEyebrow || (name ? `это тебе, ${name}` : "лично для тебя");
    letterDate.textContent = cfg.dateStamp;
    letterTitle.textContent = cfg.letterTitle;
    letterSignature.textContent = cfg.letterSignature;
    letterActionLabel.textContent = cfg.letterActionLabel;

    if (constellationTitle) constellationTitle.textContent = cfg.constellationTitle || "Созвездие 2027";
    if (constellationSubtitle) constellationSubtitle.textContent = cfg.constellationSubtitle || "";
    renderConstellation();

    finaleTitle.textContent = cfg.finaleCaptionTitle || "Мен сені жақсы көремін";
    finaleSubtitle.textContent = cfg.finaleCaptionSubtitle;

    renderPhotoSwitcher();
  }

  /* ------------------------------------------------------------------------
     Live New Year 2027 Countdown (quiet tabular-nums on PIN screen)
     ------------------------------------------------------------------------ */
  function updateCountdown() {
    if (!pinCountdown || !cfg.countdownTargetISO) return;
    const target = new Date(cfg.countdownTargetISO).getTime();
    const diff = target - Date.now();
    if (Number.isNaN(target)) return;
    if (diff <= 0) {
      pinCountdown.textContent = "2027 · С Новым годом";
      return;
    }
    const totalSec = Math.floor(diff / 1000);
    const days = Math.floor(totalSec / 86400);
    const hrs = String(Math.floor((totalSec % 86400) / 3600)).padStart(2, "0");
    const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
    const secs = String(totalSec % 60).padStart(2, "0");
    pinCountdown.textContent = days > 0
      ? `${days}д ${hrs}:${mins}:${secs} до 2027`
      : `${hrs}:${mins}:${secs} до 2027`;
  }
  updateCountdown();
  setInterval(updateCountdown, 1000);

  /* ------------------------------------------------------------------------
     STAGE 4.5: Interactive "Созвездие 2027" Wish Ritual
     ------------------------------------------------------------------------ */
  const starChimes = [523.25, 659.25, 783.99, 987.77]; // C5 -> E5 -> G5 -> B5

  function renderConstellation() {
    const stars = cfg.constellationStars || [];
    if (!stars.length || !constellationNodes || !constellationLines) return;

    constellationNodes.innerHTML = "";
    constellationLines.innerHTML = "";

    // Connect constellation sequence + subtle cross-chord
    const edges = [];
    for (let i = 0; i < stars.length - 1; i++) {
      edges.push([stars[i], stars[i + 1]]);
    }
    if (stars.length >= 4) {
      edges.push([stars[0], stars[2]]);
      edges.push([stars[1], stars[3]]);
    }

    const svgNS = "http://www.w3.org/2000/svg";
    edges.forEach(([a, b]) => {
      const line = document.createElementNS(svgNS, "line");
      line.setAttribute("x1", String(a.x));
      line.setAttribute("y1", String(a.y));
      line.setAttribute("x2", String(b.x));
      line.setAttribute("y2", String(b.y));
      line.setAttribute("class", "constellation-edge");
      line.dataset.from = a.id;
      line.dataset.to = b.id;
      constellationLines.appendChild(line);
    });

    stars.forEach((star, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "star-node" + (litStarIds.has(star.id) ? " is-lit" : "");
      btn.style.left = `${star.x}%`;
      btn.style.top = `${star.y}%`;
      btn.dataset.starId = star.id;
      btn.setAttribute("aria-pressed", String(litStarIds.has(star.id)));
      btn.innerHTML = `
        <span class="star-orb" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2.5 L14.4 9.6 L21.5 12 L14.4 14.4 L12 21.5 L9.6 14.4 L2.5 12 L9.6 9.6 Z" />
          </svg>
        </span>
        <span class="star-tag">${star.tag}</span>
      `;

      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const wasNew = !litStarIds.has(star.id);
        litStarIds.add(star.id);
        btn.classList.add("is-lit");
        btn.setAttribute("aria-pressed", "true");

        constellationNodes.querySelectorAll(".star-node").forEach((n) => {
          n.classList.toggle("is-selected", n === btn);
        });

        audio.playClick(starChimes[(litStarIds.size - 1) % starChimes.length]);
        const rect = btn.getBoundingClientRect();
        skyField.spawnShootingStar(rect.left + rect.width / 2, rect.top + rect.height / 2);

        constellationNoteTitle.textContent = star.title;
        constellationNoteBody.textContent = star.note;
        updateConstellationState(wasNew);
      });

      constellationNodes.appendChild(btn);
    });

    updateConstellationState(false);
  }

  function updateConstellationState(justLit) {
    const stars = cfg.constellationStars || [];
    const total = stars.length;
    const count = litStarIds.size;

    constellationCounter.textContent = count >= total
      ? `${count} / ${total} · Созвездие собрано`
      : `${count} / ${total}`;

    constellationLines.querySelectorAll(".constellation-edge").forEach((edge) => {
      const lit = litStarIds.has(edge.dataset.from) && litStarIds.has(edge.dataset.to);
      edge.classList.toggle("is-lit", lit);
    });

    const complete = total > 0 && count >= total;
    constellationNote.classList.toggle("is-complete", complete);
    btnToGalaxy.classList.toggle("btn-primary", complete);
    btnToGalaxy.classList.toggle("btn-secondary", !complete);
    constellationCtaLabel.textContent = complete ? "Открыть галактику 2027" : "Перейти к галактике";

    if (complete && justLit) {
      setTimeout(() => audio.playClick(1046.5), 140);
      skyField.spawnShootingStar();
    }
  }

  if (constellationSky) {
    constellationSky.addEventListener("click", (e) => {
      skyField.spawnShootingStar(e.clientX, e.clientY);
      audio.playClick(740);
    });
  }

  function renderPhotoSwitcher() {
    photoSwitcher.innerHTML = "";
    if (!cfg.photos || cfg.photos.length <= 1) {
      photoSwitcher.hidden = true;
      return;
    }
    photoSwitcher.hidden = false;
    cfg.photos.forEach((p, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "seg-btn" + (idx === galaxy.activePhotoIndex ? " seg-btn--active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(idx === galaxy.activePhotoIndex));
      btn.textContent = p.label;
      btn.addEventListener("click", () => {
        audio.playClick(580);
        galaxy.switchPhoto(idx);
        [...photoSwitcher.children].forEach((b, j) => {
          b.classList.toggle("seg-btn--active", j === idx);
          b.setAttribute("aria-selected", String(j === idx));
        });
      });
      photoSwitcher.appendChild(btn);
    });
  }

  /* ------------------------------------------------------------------------
     Stage Switcher
     ------------------------------------------------------------------------ */
  function goToStage(name) {
    currentStage = name;
    Object.entries(stages).forEach(([key, el]) => {
      const active = key === name;
      el.classList.toggle("stage--active", active);
      el.setAttribute("aria-hidden", String(!active));
    });

    btnBack.hidden = name !== "galaxy" && name !== "constellation";
    galaxy.setActive(name === "galaxy");

    if (name === "intro") {
      setTimeout(() => {
        if (currentStage === "intro") goToStage("envelope");
      }, REDUCED_MOTION ? 700 : 1850);
    }

    if (name === "letter") {
      startLetterReveal();
      // Quietly pre-bake the high-res portrait while the reader enjoys the letter
      const warmUp = () => galaxy.preloadAllPhotos();
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(warmUp, { timeout: 1200 });
      } else {
        setTimeout(warmUp, 500);
      }
    }
  }

  /* ------------------------------------------------------------------------
     STAGE 1: PIN Logic (Touch + Physical Keyboard)
     ------------------------------------------------------------------------ */
  function updatePinDots(stateClass = "") {
    pinDots.forEach((dot, i) => {
      dot.classList.toggle("is-filled", i < enteredPin.length);
      dot.classList.toggle("is-error", stateClass === "error");
    });
    pinDotsWrap.setAttribute("aria-label", `Введено цифр: ${enteredPin.length} из 4`);
  }

  function pushDigit(digit) {
    if (pinLocked || currentStage !== "pin") return;
    if (enteredPin.length >= 4) return;
    enteredPin += digit;
    audio.playClick(440 + enteredPin.length * 45);
    pinStatus.className = "pin-status";
    pinStatus.innerHTML = "&nbsp;";
    updatePinDots();

    if (enteredPin.length === 4) {
      verifyPin();
    }
  }

  function popDigit() {
    if (pinLocked || currentStage !== "pin" || !enteredPin.length) return;
    enteredPin = enteredPin.slice(0, -1);
    audio.playClick(340);
    updatePinDots();
  }

  function verifyPin() {
    pinLocked = true;
    pinStatus.className = "pin-status";
    pinStatus.textContent = "Проверяю...";

    setTimeout(() => {
      if (enteredPin === String(cfg.pin)) {
        pinStatus.className = "pin-status is-success";
        pinStatus.textContent = "Открыто";
        setTimeout(() => {
          goToStage("intro");
        }, 420);
      } else {
        pinStatus.className = "pin-status is-error";
        pinStatus.textContent = "Не тот код, попробуй ещё раз";
        updatePinDots("error");
        pinDotsWrap.classList.remove("is-shaking");
        void pinDotsWrap.offsetWidth;
        pinDotsWrap.classList.add("is-shaking");

        setTimeout(() => {
          enteredPin = "";
          pinLocked = false;
          updatePinDots();
        }, 620);
      }
    }, 340);
  }

  document.querySelectorAll(".key[data-digit]").forEach((btn) => {
    btn.addEventListener("click", () => pushDigit(btn.dataset.digit));
  });
  document.getElementById("key-backspace").addEventListener("click", popDigit);

  window.addEventListener("keydown", (e) => {
    if (currentStage !== "pin") return;
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (/^[0-9]$/.test(e.key)) {
      const btn = document.querySelector(`.key[data-digit="${e.key}"]`);
      if (btn) {
        btn.classList.add("is-pressed");
        setTimeout(() => btn.classList.remove("is-pressed"), 140);
      }
      pushDigit(e.key);
    } else if (e.key === "Backspace") {
      popDigit();
    }
  });

  /* ------------------------------------------------------------------------
     STAGE 3: Envelope Opening Choreography
     ------------------------------------------------------------------------ */
  let envelopeOpened = false;
  envelopeTrigger.addEventListener("click", () => {
    if (envelopeOpened) return;
    envelopeOpened = true;
    audio.playClick(390);
    envelopeCaption.textContent = "Открываю...";
    envelopeObject.classList.add("is-cracking");

    setTimeout(() => {
      envelopeObject.classList.add("is-opening");
    }, REDUCED_MOTION ? 60 : 380);

    setTimeout(() => {
      goToStage("letter");
    }, REDUCED_MOTION ? 220 : 1280);
  });

  /* ------------------------------------------------------------------------
     STAGE 4: Letter Progressive Paragraph Reveal
     ------------------------------------------------------------------------ */
  function clearLetterTimers() {
    letterRevealTimers.forEach((id) => clearTimeout(id));
    letterRevealTimers = [];
  }

  function startLetterReveal() {
    clearLetterTimers();
    letterBody.innerHTML = "";
    letterSignature.classList.remove("is-visible");
    letterFullyShown = false;

    const nodes = cfg.letterParagraphs.map((text, idx) => {
      const p = document.createElement("p");
      p.className = "letter-paragraph";
      p.textContent = text;
      if (cfg.letterHeartEnd && idx === cfg.letterParagraphs.length - 1) {
        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("class", "inline-heart");
        svg.setAttribute("aria-hidden", "true");
        const path = document.createElementNS(svgNS, "path");
        path.setAttribute("fill", "currentColor");
        path.setAttribute("d", "M12 20.6l-1.45-1.32C5.4 14.66 2 11.58 2 7.8 2 4.72 4.42 2.3 7.5 2.3c1.74 0 3.41.81 4.5 2.09C13.09 3.11 14.76 2.3 16.5 2.3 19.58 2.3 22 4.72 22 7.8c0 3.78-3.4 6.86-8.55 11.49L12 20.6z");
        svg.appendChild(path);
        p.appendChild(svg);
      }
      letterBody.appendChild(p);
      return p;
    });

    if (REDUCED_MOTION) {
      nodes.forEach((n) => n.classList.add("is-visible"));
      letterSignature.classList.add("is-visible");
      btnSkipTyping.hidden = true;
      letterFullyShown = true;
      return;
    }

    btnSkipTyping.hidden = false;
    nodes.forEach((node, idx) => {
      const id = setTimeout(() => {
        node.classList.add("is-visible");
        if (idx === nodes.length - 1) {
          const sigId = setTimeout(() => {
            letterSignature.classList.add("is-visible");
            btnSkipTyping.hidden = true;
            letterFullyShown = true;
          }, 360);
          letterRevealTimers.push(sigId);
        }
      }, 240 + idx * 540);
      letterRevealTimers.push(id);
    });
  }

  btnSkipTyping.addEventListener("click", () => {
    if (letterFullyShown) return;
    clearLetterTimers();
    letterBody.querySelectorAll(".letter-paragraph").forEach((p) => p.classList.add("is-visible"));
    letterSignature.classList.add("is-visible");
    btnSkipTyping.hidden = true;
    letterFullyShown = true;
  });

  btnToConstellation.addEventListener("click", () => {
    audio.playClick(520);
    goToStage("constellation");
  });

  btnToGalaxy.addEventListener("click", () => {
    audio.playClick(560);
    goToStage("galaxy");
  });

  btnBack.addEventListener("click", () => {
    audio.playClick(420);
    goToStage("letter");
  });

  /* ------------------------------------------------------------------------
     STAGE 5: 3D Galaxy & Typographic Portrait Controller
     ------------------------------------------------------------------------ */
  const galaxy = new window.GalaxyStage(galaxyCanvas, cfg, {
    onSpinProgress(pct, cue) {
      spinPercent.textContent = `${pct}%`;
      spinFill.style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
      spinProgressbar.setAttribute("aria-valuenow", String(pct));
      spinMeter.classList.toggle("is-active", pct > 0);
      orbitHintText.textContent = cue || defaultOrbitHint;
    },
    onMorphStart(fromSpin) {
      controlsGalaxy.hidden = true;
      portraitCaption.classList.remove("is-visible");
      if (fromSpin) {
        audio.playClick(660);
      }
    },
    onMorphComplete() {
      controlsPortrait.hidden = false;
      portraitCaption.classList.add("is-visible");
    },
    onReturnStart() {
      controlsPortrait.hidden = true;
      portraitCaption.classList.remove("is-visible");
    },
    onReturnComplete() {
      controlsGalaxy.hidden = false;
    }
  });

  btnMorphPortrait.addEventListener("click", () => {
    audio.playClick(600);
    galaxy.morphToPortrait();
  });

  btnReturnGalaxy.addEventListener("click", () => {
    audio.playClick(440);
    galaxy.returnToGalaxy();
  });

  modeSwitcher.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.playClick(560);
      const mode = btn.dataset.mode;
      galaxy.setPortraitStyle(mode);
      modeSwitcher.querySelectorAll(".seg-btn").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("seg-btn--active", active);
        b.setAttribute("aria-selected", String(active));
      });
    });
  });

  btnSaveCard.addEventListener("click", () => {
    const dataUrl = galaxy.exportPostcard();
    if (!dataUrl) {
      showToast("Портрет ещё собирается");
      return;
    }
    const link = document.createElement("a");
    link.download = `winter-letter-${cfg.photos[galaxy.activePhotoIndex].id}.png`;
    link.href = dataUrl;
    link.click();
    showToast("Открытка сохранена");
  });

  btnShare.addEventListener("click", async () => {
    const shareData = {
      title: document.title,
      text: "Открой письмо",
      url: window.location.href
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // user cancelled
      }
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Ссылка скопирована");
    } catch {
      showToast("Скопируй адрес из строки браузера");
    }
  });

  /* ------------------------------------------------------------------------
     Optional Editor Drawer (enabled via ?edit=1 so gift link stays pure)
     ------------------------------------------------------------------------ */
  const params = new URLSearchParams(window.location.search);
  const editorDrawer = document.getElementById("editor-drawer");
  const editorForm = document.getElementById("editor-form");
  const edName = document.getElementById("ed-name");
  const edPin = document.getElementById("ed-pin");
  const edMonogram = document.getElementById("ed-monogram");
  const edHint = document.getElementById("ed-hint");
  const edTitle = document.getElementById("ed-title");
  const edBody = document.getElementById("ed-body");
  const edSignature = document.getElementById("ed-signature");
  const edPhotoFile = document.getElementById("ed-photo-file");

  function openEditor() {
    edName.value = cfg.recipientName || "";
    edPin.value = cfg.pin;
    edMonogram.value = cfg.envelopeSealLetter;
    edHint.value = cfg.pinHint;
    edTitle.value = cfg.letterTitle;
    edBody.value = cfg.letterParagraphs.join("\n\n");
    edSignature.value = cfg.letterSignature;
    editorDrawer.hidden = false;
  }

  if (params.get("edit") === "1") {
    btnEditOpen.hidden = false;
  }

  btnEditOpen.addEventListener("click", openEditor);
  document.getElementById("btn-edit-close").addEventListener("click", () => {
    editorDrawer.hidden = true;
  });

  document.getElementById("btn-jump-galaxy").addEventListener("click", () => {
    editorDrawer.hidden = true;
    goToStage("galaxy");
  });

  edPhotoFile.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const idx = galaxy.addCustomPhoto(reader.result, "Новое фото");
      renderPhotoSwitcher();
      galaxy.switchPhoto(idx);
      showToast("Фотография добавлена в финал");
    };
    reader.readAsDataURL(file);
  });

  editorForm.addEventListener("submit", (e) => {
    e.preventDefault();
    cfg.recipientName = edName.value.trim();
    if (/^[0-9]{4}$/.test(edPin.value.trim())) {
      cfg.pin = edPin.value.trim();
    }
    cfg.envelopeSealLetter = edMonogram.value.trim() || "Н";
    cfg.pinHint = edHint.value.trim() || cfg.pinHint;
    cfg.letterTitle = edTitle.value.trim() || cfg.letterTitle;
    const blocks = edBody.value
      .split(/\n\s*\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (blocks.length) cfg.letterParagraphs = blocks;
    cfg.letterSignature = edSignature.value.trim() || cfg.letterSignature;

    hydrateCopy();
    if (currentStage === "letter") startLetterReveal();
    editorDrawer.hidden = true;
    showToast("Изменения применены");
  });

  // Allow direct preview jump via ?stage=galaxy or ?stage=letter (handy for testing)
  hydrateCopy();
  const initialStage = params.get("stage");
  if (initialStage && stages[initialStage]) {
    goToStage(initialStage);
  }
})();
