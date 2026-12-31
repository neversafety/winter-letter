/* ==========================================================================
   Starfield background + 3D Multilingual Text Galaxy -> Typographic Portrait
   Zero getImageData in animation loop; pre-baked sprite atlas & portrait layers.
   ========================================================================== */
(function () {
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutQuart(t) {
    return 1 - Math.pow(1 - t, 4);
  }

  /* ------------------------------------------------------------------------
     1. Deep-Sky Background Starfield (subtle, restrained, no neon)
     ------------------------------------------------------------------------ */
  class SkyField {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.stars = [];
      this.width = 0;
      this.height = 0;
      this.px = 0;
      this.py = 0;
      this.tx = 0;
      this.ty = 0;
      this.raf = 0;
      this.resize();
      window.addEventListener("resize", () => this.resize());
      window.addEventListener("pointermove", (e) => {
        if (REDUCED_MOTION) return;
        this.tx = (e.clientX / Math.max(1, this.width) - 0.5) * 14;
        this.ty = (e.clientY / Math.max(1, this.height) - 0.5) * 10;
      }, { passive: true });
      this.start();
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.round(this.width * DPR);
      this.canvas.height = Math.round(this.height * DPR);
      this.ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

      const count = Math.min(200, Math.max(95, Math.floor((this.width * this.height) / 7200)));
      this.stars = [];
      for (let i = 0; i < count; i++) {
        const bright = Math.random() > 0.88;
        this.stars.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          r: bright ? 1.2 + Math.random() * 1.1 : 0.45 + Math.random() * 0.85,
          depth: 0.25 + Math.random() * 0.75,
          baseAlpha: bright ? 0.55 + Math.random() * 0.35 : 0.16 + Math.random() * 0.36,
          phase: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 0.9,
          warm: Math.random() > 0.72,
          cross: bright && Math.random() > 0.55
        });
      }
      if (REDUCED_MOTION) this.draw(0);
    }

    start() {
      if (REDUCED_MOTION) {
        this.draw(0);
        return;
      }
      const loop = (now) => {
        this.raf = requestAnimationFrame(loop);
        this.draw(now * 0.001);
      };
      this.raf = requestAnimationFrame(loop);
    }

    draw(t) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);
      this.px = lerp(this.px, this.tx, 0.04);
      this.py = lerp(this.py, this.ty, 0.04);

      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const twinkle = REDUCED_MOTION ? 1 : 0.72 + 0.28 * Math.sin(t * s.speed + s.phase);
        const alpha = s.baseAlpha * twinkle;
        const x = s.x - this.px * s.depth;
        const y = s.y - this.py * s.depth;
        const fill = s.warm
          ? `rgba(235, 214, 178, ${alpha.toFixed(3)})`
          : `rgba(226, 232, 245, ${alpha.toFixed(3)})`;

        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();

        if (s.cross) {
          const arm = s.r * 3.4;
          ctx.strokeStyle = fill;
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(x - arm, y);
          ctx.lineTo(x + arm, y);
          ctx.moveTo(x, y - arm);
          ctx.lineTo(x, y + arm);
          ctx.stroke();
        }
      }
    }
  }

  /* ------------------------------------------------------------------------
     2. 3D Text Galaxy & Typographic Portrait Stage
     ------------------------------------------------------------------------ */
  class GalaxyStage {
    constructor(canvas, config, callbacks = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.config = config;
      this.callbacks = callbacks;

      this.width = 0;
      this.height = 0;
      this.active = false;
      this.raf = 0;

      // Modes: "galaxy" | "morphing" | "portrait" | "returning" | "switching"
      this.state = "galaxy";
      this.portraitStyle = "words"; // "words" | "stardust" | "warmth"
      this.activePhotoIndex = 0;

      // 3D Orbit camera state
      this.rotX = 1.06;
      this.rotY = 0.0;
      this.velX = 0;
      this.velY = 0.0022;
      this.zoom = 1.0;
      this.targetZoom = 1.0;
      this.dragging = false;
      this.lastPointerX = 0;
      this.lastPointerY = 0;
      this.pinchDist = 0;
      this.activePointers = new Map();

      // Portrait subtle tilt
      this.tiltX = 0;
      this.tiltY = 0;
      this.targetTiltX = 0;
      this.targetTiltY = 0;

      // Transition clocks
      this.transStart = 0;
      this.transDuration = 2850;
      this.startRotX = 1.06;
      this.startRotY = 0;
      this.startZoom = 1;

      // Pre-baked phrase sprite atlas
      this.sprites = [];
      this.particles = [];
      this.photoCache = new Map();
      this.pendingPhotoIndex = null;
      this.shimmerStep = 0;
      this.lastShimmer = 0;

      this.buildPhraseSprites();
      this.buildGalaxyParticles();
      this.bindInteraction();
      this.resize();
      window.addEventListener("resize", () => this.resize());
    }

    buildPhraseSprites() {
      const phrases = this.config.phrases || ["Я тебя люблю", "I love you"];
      this.sprites = phrases.map((text, idx) => {
        const c = document.createElement("canvas");
        const fontSize = 22;
        const padX = 10;
        const padY = 6;
        const tmp = c.getContext("2d");
        tmp.font = `500 ${fontSize}px "Manrope", -apple-system, sans-serif`;
        const w = Math.ceil(tmp.measureText(text).width) + padX * 2;
        const h = fontSize + padY * 2;
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        ctx.font = `500 ${fontSize}px "Manrope", -apple-system, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        // Subtle warm-ivory vs cool-starlight tint (zero purple!)
        ctx.fillStyle = idx % 4 === 0 ? "#f2e1be" : "#edf0f7";
        ctx.fillText(text, w / 2, h / 2);
        return { canvas: c, w, h, text };
      });
    }

    buildGalaxyParticles() {
      const count = 1700;
      const arms = 4;
      const maxRadius = 295;
      this.particles = [];

      for (let i = 0; i < count; i++) {
        const u = Math.random();
        const r = Math.pow(u, 0.78) * maxRadius;
        const normR = r / maxRadius;
        const armIndex = i % arms;
        const baseAngle = (armIndex / arms) * Math.PI * 2;
        // Tight logarithmic spiral arms like the reference video
        const spiralTwist = Math.pow(normR, 0.82) * 5.6;
        const spread = (0.14 + normR * 0.28) * (Math.random() - 0.5) * 2;
        const angle = baseAngle + spiralTwist + spread;

        const gx = Math.cos(angle) * r;
        const gz = Math.sin(angle) * r;
        // Flat spiral disc with tight glowing bulge at core
        const bulge = Math.exp(-r / 52) * 22 + 5;
        const gy = (Math.random() - 0.5) * bulge;

        const spriteIndex = Math.floor(Math.random() * this.sprites.length);

        this.particles.push({
          gx, gy, gz,
          sx: gx * 0.5, sy: gy * 0.5, sz: gz * 0.5,
          tx: (Math.random() - 0.5) * 300,
          ty: (Math.random() - 0.5) * 320,
          tz: 0,
          tBright: 0.6,
          x: gx, y: gy, z: gz,
          spriteIndex,
          baseScale: lerp(0.42, 0.25, normR) * (0.85 + Math.random() * 0.30),
          baseAlpha: lerp(0.96, 0.50, normR),
          delay: Math.random() * 0.24,
          arcSign: Math.random() > 0.5 ? 1 : -1,
          arcAmp: 28 + Math.random() * 78,
          seed: Math.random() * 100
        });
      }
    }

    resize() {
      const rect = this.canvas.parentElement
        ? this.canvas.parentElement.getBoundingClientRect()
        : { width: window.innerWidth, height: window.innerHeight };
      this.width = Math.max(1, Math.round(rect.width));
      this.height = Math.max(1, Math.round(rect.height));
      this.canvas.width = Math.round(this.width * DPR);
      this.canvas.height = Math.round(this.height * DPR);
      this.ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }

    setActive(isActive) {
      this.active = isActive;
      if (isActive) {
        this.resize();
        this.preloadAllPhotos();
        if (!this.raf) {
          const loop = (now) => {
            if (!this.active) {
              this.raf = 0;
              return;
            }
            this.raf = requestAnimationFrame(loop);
            this.render(now);
          };
          this.raf = requestAnimationFrame(loop);
        }
      }
    }

    preloadAllPhotos() {
      const photos = this.config.photos || [];
      photos.forEach((p, i) => {
        this.ensurePhotoProcessed(p).then((entry) => {
          if (i === this.activePhotoIndex && entry) {
            this.assignTargets(entry.targets);
          }
        });
      });
    }

    loadImage(photo) {
      return new Promise((resolve, reject) => {
        const embedded = window.EMBEDDED_PHOTOS && photo.fallbackKey
          ? window.EMBEDDED_PHOTOS[photo.fallbackKey]
          : null;

        const useEmbeddedFirst = window.location.protocol === "file:" && embedded;

        const trySrc = (src, allowFallback) => {
          const img = new Image();
          if (!src.startsWith("data:")) {
            img.crossOrigin = "anonymous";
          }
          img.onload = () => resolve(img);
          img.onerror = () => {
            if (allowFallback && embedded && src !== embedded) {
              trySrc(embedded, false);
            } else {
              reject(new Error("Failed to load photo: " + src));
            }
          };
          img.src = src;
        };

        if (useEmbeddedFirst) {
          trySrc(embedded, false);
        } else if (photo.src) {
          trySrc(photo.src, true);
        } else if (embedded) {
          trySrc(embedded, false);
        } else {
          reject(new Error("No photo source"));
        }
      });
    }

    async ensurePhotoProcessed(photo) {
      const cacheKey = photo.id + "::" + (photo.src || photo.fallbackKey);
      if (this.photoCache.has(cacheKey)) {
        return this.photoCache.get(cacheKey);
      }
      const img = await this.loadImage(photo);
      const processed = this.buildPortraitLayers(img, photo);
      this.photoCache.set(cacheKey, processed);
      return processed;
    }

    /**
     * Reads pixels ONCE when the photo loads and pre-bakes:
     * 1) wordsCanvas    — crisp photographic-fidelity typographic portrait (source-in text mask)
     * 2) stardustCanvas — fine luminous halftone stardust portrait (unslop effects.md)
     * 3) warmthCanvas   — softly color-tinted typographic portrait
     * 4) targets        — luminance-weighted 3D particle target coordinates
     */
    buildPortraitLayers(img, photo) {
      const outW = 780;
      const outH = 840;
      const aspect = outW / outH;

      // Smart framing using focusX, focusY, zoom
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const zoom = photo.zoom || 1.0;

      let cropW, cropH;
      if (iw / ih > aspect) {
        cropH = ih / zoom;
        cropW = cropH * aspect;
      } else {
        cropW = iw / zoom;
        cropH = cropW / aspect;
      }

      const fx = photo.focusX != null ? photo.focusX : 0.5;
      const fy = photo.focusY != null ? photo.focusY : 0.46;
      const sx = clamp(iw * fx - cropW / 2, 0, Math.max(0, iw - cropW));
      const sy = clamp(ih * fy - cropH / 2, 0, Math.max(0, ih - cropH));

      const contrast = photo.contrast || 1.18;
      const gamma = photo.gamma || 0.84;

      // High-res photo buffer (read ONCE) for razor-sharp facial fidelity inside text strokes
      const hiCanvas = document.createElement("canvas");
      hiCanvas.width = outW;
      hiCanvas.height = outH;
      const hctx = hiCanvas.getContext("2d", { willReadFrequently: true });
      hctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, outW, outH);
      const hiImg = hctx.getImageData(0, 0, outW, outH);
      const hiData = hiImg.data;

      // Build enhanced monochrome & warm-color pixel plates with soft wide vignette
      const monoPlate = document.createElement("canvas");
      monoPlate.width = outW;
      monoPlate.height = outH;
      const mctx = monoPlate.getContext("2d");
      const monoImg = mctx.createImageData(outW, outH);
      const mData = monoImg.data;

      const warmPlate = document.createElement("canvas");
      warmPlate.width = outW;
      warmPlate.height = outH;
      const wpctx = warmPlate.getContext("2d");
      const warmImg = wpctx.createImageData(outW, outH);
      const wData = warmImg.data;

      for (let y = 0; y < outH; y++) {
        const ny = (y / (outH - 1)) * 2 - 1;
        for (let x = 0; x < outW; x++) {
          const nx = (x / (outW - 1)) * 2 - 1;
          const p = (y * outW + x) * 4;
          const r = hiData[p];
          const g = hiData[p + 1];
          const b = hiData[p + 2];

          // Gentle wide elliptical vignette so BOTH faces stay bright edge-to-edge
          const dist = Math.sqrt(nx * nx * 0.80 + ny * ny * 0.88);
          const vig = 1 - smoothstep(0.76, 1.12, dist);

          let l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          l = Math.pow(clamp(l, 0, 1), gamma);
          l = clamp((l - 0.46) * contrast + 0.54, 0, 1);
          const boosted = clamp(Math.pow(l, 0.82) * 1.16, 0, 1);
          const a = Math.round(clamp(boosted * vig * 255, 0, 255));

          // Pearl-ivory luminance tone for monochrome words mode
          mData[p] = Math.round(lerp(186, 252, boosted));
          mData[p + 1] = Math.round(lerp(192, 247, boosted));
          mData[p + 2] = Math.round(lerp(208, 236, boosted));
          mData[p + 3] = a;

          // Warm natural color tone boosted slightly for legibility on dark sky
          wData[p] = Math.round(clamp(lerp(r, 255, 0.22) * 1.12, 0, 255));
          wData[p + 1] = Math.round(clamp(lerp(g, 246, 0.20) * 1.10, 0, 255));
          wData[p + 2] = Math.round(clamp(lerp(b, 230, 0.18) * 1.08, 0, 255));
          wData[p + 3] = Math.round(clamp(Math.pow(l, 0.78) * 1.18 * vig * 255, 0, 255));
        }
      }
      mctx.putImageData(monoImg, 0, 0);
      wpctx.putImageData(warmImg, 0, 0);

      // Build dense continuous wall-to-wall multilingual typography mask
      const textMask = document.createElement("canvas");
      textMask.width = outW;
      textMask.height = outH;
      const tctx = textMask.getContext("2d");
      tctx.fillStyle = "#ffffff";
      tctx.font = `600 8.5px "Manrope", -apple-system, sans-serif`;
      tctx.textBaseline = "middle";
      tctx.textAlign = "left";

      const phrases = this.config.phrases || ["Я тебя люблю", "I love you"];
      const longRibbon = phrases.join(" · ") + " · " + phrases.slice().reverse().join(" · ") + " · ";
      const rowStep = 7.4;

      for (let row = 0, py = 5; py < outH; row++, py += rowStep) {
        const offset = (row * 17) % longRibbon.length;
        const lineText = (longRibbon.slice(offset) + longRibbon + longRibbon).slice(0, 220);
        tctx.fillText(lineText, -8, py);
      }

      // 1) Words Portrait ("Из слов"): crisp photographic face etched into dense micro-phrases
      const wordsCanvas = document.createElement("canvas");
      wordsCanvas.width = outW;
      wordsCanvas.height = outH;
      const wctx = wordsCanvas.getContext("2d");
      // Subtle 20% soft photographic under-layer gives smooth eye/skin shading behind the crisp letters
      wctx.globalAlpha = 0.22;
      wctx.drawImage(monoPlate, 0, 0);
      wctx.globalAlpha = 1;
      // Crisp text layer masked directly by high-res luminance plate
      const maskedWords = document.createElement("canvas");
      maskedWords.width = outW;
      maskedWords.height = outH;
      const mwctx = maskedWords.getContext("2d");
      mwctx.drawImage(textMask, 0, 0);
      mwctx.globalCompositeOperation = "source-in";
      mwctx.drawImage(monoPlate, 0, 0);
      wctx.drawImage(maskedWords, 0, 0);

      // 3) Warmth Portrait ("Тёплый свет"): warm glowing photo colors inside the words
      const warmthCanvas = document.createElement("canvas");
      warmthCanvas.width = outW;
      warmthCanvas.height = outH;
      const cctx = warmthCanvas.getContext("2d");
      cctx.globalAlpha = 0.26;
      cctx.drawImage(warmPlate, 0, 0);
      cctx.globalAlpha = 1;
      const maskedWarm = document.createElement("canvas");
      maskedWarm.width = outW;
      maskedWarm.height = outH;
      const mwc = maskedWarm.getContext("2d");
      mwc.drawImage(textMask, 0, 0);
      mwc.globalCompositeOperation = "source-in";
      mwc.drawImage(warmPlate, 0, 0);
      cctx.drawImage(maskedWarm, 0, 0);

      // Downsample for Stardust halftone + 3D morph particle target sampling
      const sampleW = 164;
      const sampleH = 176;
      const sampleCanvas = document.createElement("canvas");
      sampleCanvas.width = sampleW;
      sampleCanvas.height = sampleH;
      const sctx = sampleCanvas.getContext("2d", { willReadFrequently: true });
      sctx.drawImage(monoPlate, 0, 0, sampleW, sampleH);
      const sData = sctx.getImageData(0, 0, sampleW, sampleH).data;

      // 2) Stardust / Fine Halftone Constellation Portrait ("Звёздная пыль")
      const stardustCanvas = document.createElement("canvas");
      stardustCanvas.width = outW;
      stardustCanvas.height = outH;
      const dctx = stardustCanvas.getContext("2d");
      // Subtle glow bed for smooth skin readability
      dctx.globalAlpha = 0.14;
      dctx.drawImage(monoPlate, 0, 0);
      dctx.globalAlpha = 1;

      const cell = 5.4;
      const shimmerCells = [];
      const shimmerGlyphs = "ЯтебялюблюIloveyou·";
      for (let py = cell; py < outH - cell; py += cell) {
        const syIdx = clamp(Math.floor((py / outH) * sampleH), 0, sampleH - 1);
        for (let px = cell; px < outW - cell; px += cell) {
          const sxIdx = clamp(Math.floor((px / outW) * sampleW), 0, sampleW - 1);
          const alphaNorm = sData[(syIdx * sampleW + sxIdx) * 4 + 3] / 255;
          if (alphaNorm < 0.05) continue;

          const rad = Math.max(0.45, Math.pow(alphaNorm, 0.88) * (cell * 0.44));
          const warmTone = alphaNorm > 0.65;
          dctx.fillStyle = warmTone
            ? `rgba(246, 232, 202, ${clamp(alphaNorm * 1.05, 0.1, 0.98).toFixed(3)})`
            : `rgba(222, 228, 242, ${clamp(alphaNorm * 0.96, 0.08, 0.95).toFixed(3)})`;
          dctx.beginPath();
          dctx.arc(px, py, rad, 0, Math.PI * 2);
          dctx.fill();

          if (alphaNorm > 0.56 && Math.random() < 0.012) {
            shimmerCells.push({
              x: px,
              y: py,
              ch: shimmerGlyphs[Math.floor(Math.random() * shimmerGlyphs.length)],
              lum: alphaNorm,
              seed: Math.random() * 100
            });
          }
        }
      }

      // 4) Luminance-weighted 3D morph target points
      const candidates = [];
      let totalWeight = 0;
      for (let y = 0; y < sampleH; y += 2) {
        for (let x = 0; x < sampleW; x += 2) {
          const lum = sData[(y * sampleW + x) * 4 + 3] / 255;
          if (lum > 0.15) {
            const weight = lum * lum;
            totalWeight += weight;
            candidates.push({
              nx: (x / (sampleW - 1)) - 0.5,
              ny: (y / (sampleH - 1)) - 0.5,
              lum,
              cumWeight: totalWeight
            });
          }
        }
      }

      const targets = [];
      for (let i = 0; i < this.particles.length; i++) {
        if (candidates.length === 0) {
          targets.push({ nx: 0, ny: 0, lum: 0.5 });
          continue;
        }
        const pick = Math.random() * totalWeight;
        let lo = 0;
        let hi = candidates.length - 1;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (candidates[mid].cumWeight < pick) lo = mid + 1;
          else hi = mid;
        }
        const c = candidates[lo];
        targets.push({
          nx: c.nx + (Math.random() - 0.5) * 0.014,
          ny: c.ny + (Math.random() - 0.5) * 0.014,
          lum: c.lum
        });
      }

      return {
        outW,
        outH,
        wordsCanvas,
        stardustCanvas,
        warmthCanvas,
        shimmerCells,
        targets
      };
    }

    assignTargets(targets) {
      const box = this.getPortraitBox();
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const t = targets[i % targets.length];
        p.tx = t.nx * box.w;
        p.ty = t.ny * box.h;
        p.tz = (Math.random() - 0.5) * 18;
        p.tBright = t.lum;
      }
    }

    getPortraitBox() {
      const topPad = 56;
      const bottomPad = 92;
      const availW = Math.max(240, this.width - 24);
      const availH = Math.max(260, this.height - topPad - bottomPad);
      const ratio = 780 / 840;
      let w = Math.min(availW, 470);
      let h = w / ratio;
      if (h > availH) {
        h = availH;
        w = h * ratio;
      }
      return {
        w,
        h,
        cx: this.width / 2,
        cy: topPad + (availH - h) / 2 + h / 2 - 8
      };
    }

    async morphToPortrait() {
      if (this.state === "morphing" || this.state === "portrait") return;
      const photo = this.config.photos[this.activePhotoIndex];
      const entry = await this.ensurePhotoProcessed(photo);
      this.assignTargets(entry.targets);

      this.state = "morphing";
      this.transStart = performance.now();
      this.transDuration = REDUCED_MOTION ? 450 : 2850;
      this.startRotX = this.rotX;
      this.startRotY = this.rotY;
      this.startZoom = this.zoom;
      this.velX = 0;
      this.velY = 0;

      if (this.callbacks.onMorphStart) this.callbacks.onMorphStart();
    }

    returnToGalaxy() {
      if (this.state === "galaxy" || this.state === "returning") return;
      this.state = "returning";
      this.transStart = performance.now();
      this.transDuration = REDUCED_MOTION ? 350 : 1500;
      this.targetTiltX = 0;
      this.targetTiltY = 0;
      if (this.callbacks.onReturnStart) this.callbacks.onReturnStart();
    }

    async switchPhoto(index) {
      if (index === this.activePhotoIndex || !this.config.photos[index]) return;
      this.activePhotoIndex = index;
      const photo = this.config.photos[index];
      const entry = await this.ensurePhotoProcessed(photo);

      if (this.state === "portrait" || this.state === "switching") {
        // Save current positions for scatter-and-condense transition
        for (let i = 0; i < this.particles.length; i++) {
          const p = this.particles[i];
          p.sx = p.tx;
          p.sy = p.ty;
          p.sz = p.tz;
        }
        this.assignTargets(entry.targets);
        this.state = "switching";
        this.transStart = performance.now();
        this.transDuration = REDUCED_MOTION ? 300 : 1150;
      } else {
        this.assignTargets(entry.targets);
      }
    }

    setPortraitStyle(style) {
      this.portraitStyle = style;
    }

    addCustomPhoto(dataUrl, label) {
      const id = "custom-" + Date.now();
      const newPhoto = {
        id,
        label: label || "Своё фото",
        caption: label || "Своё фото",
        src: dataUrl,
        focusX: 0.5,
        focusY: 0.45,
        zoom: 1.0,
        contrast: 1.24,
        gamma: 0.94
      };
      this.config.photos.push(newPhoto);
      return this.config.photos.length - 1;
    }

    getCurrentProcessed() {
      const photo = this.config.photos[this.activePhotoIndex];
      if (!photo) return null;
      const cacheKey = photo.id + "::" + (photo.src || photo.fallbackKey);
      return this.photoCache.get(cacheKey) || null;
    }

    bindInteraction() {
      const el = this.canvas;

      el.addEventListener("pointerdown", (e) => {
        el.setPointerCapture(e.pointerId);
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.activePointers.size === 1) {
          this.dragging = true;
          this.lastPointerX = e.clientX;
          this.lastPointerY = e.clientY;
        } else if (this.activePointers.size === 2) {
          const pts = [...this.activePointers.values()];
          this.pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        }
      });

      el.addEventListener("pointermove", (e) => {
        if (!this.activePointers.has(e.pointerId)) {
          // Subtle hover tilt on desktop in portrait mode
          if (this.state === "portrait" && e.pointerType === "mouse" && !REDUCED_MOTION) {
            this.targetTiltY = ((e.clientX / this.width) - 0.5) * 0.22;
            this.targetTiltX = ((e.clientY / this.height) - 0.5) * -0.16;
          }
          return;
        }
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (this.activePointers.size === 2) {
          const pts = [...this.activePointers.values()];
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          if (this.pinchDist > 0 && this.state === "galaxy") {
            const scaleDelta = dist / this.pinchDist;
            this.targetZoom = clamp(this.targetZoom * scaleDelta, 0.58, 2.5);
          }
          this.pinchDist = dist;
          return;
        }

        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;

        if (this.state === "galaxy") {
          this.rotY += dx * 0.0072;
          this.rotX = clamp(this.rotX + dy * 0.0065, -0.45, 1.48);
          this.velY = dx * 0.0036;
          this.velX = dy * 0.0025;
        } else if (this.state === "portrait") {
          this.targetTiltY = clamp(this.targetTiltY + dx * 0.003, -0.28, 0.28);
          this.targetTiltX = clamp(this.targetTiltX - dy * 0.003, -0.22, 0.22);
        }
      });

      const endPointer = (e) => {
        this.activePointers.delete(e.pointerId);
        if (this.activePointers.size < 2) this.pinchDist = 0;
        if (this.activePointers.size === 0) {
          this.dragging = false;
          if (this.state === "portrait") {
            this.targetTiltX = 0;
            this.targetTiltY = 0;
          }
        }
      };

      el.addEventListener("pointerup", endPointer);
      el.addEventListener("pointercancel", endPointer);
      el.addEventListener("pointerleave", () => {
        if (this.state === "portrait" && !this.dragging) {
          this.targetTiltX = 0;
          this.targetTiltY = 0;
        }
      });

      el.addEventListener("wheel", (e) => {
        if (this.state !== "galaxy") return;
        e.preventDefault();
        const factor = e.deltaY > 0 ? 0.92 : 1.09;
        this.targetZoom = clamp(this.targetZoom * factor, 0.58, 2.6);
      }, { passive: false });
    }

    render(now) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      const cx = this.width / 2;
      const cy = this.height * 0.45;
      const fov = Math.min(this.width, this.height) * 0.98;
      const baseDist = 560;

      // Update camera physics
      if (this.state === "galaxy") {
        if (!this.dragging) {
          this.rotY += this.velY;
          this.rotX = clamp(this.rotX + this.velX, -0.4, 1.45);
          this.velY = lerp(this.velY, REDUCED_MOTION ? 0 : 0.0026, 0.03);
          this.velX = lerp(this.velX, 0, 0.08);
        }
        this.zoom = lerp(this.zoom, this.targetZoom, 0.10);
        this.drawGalaxyCore(ctx, cx, cy, this.zoom, 1.0);
        this.drawGalaxyParticles(ctx, cx, cy, fov, baseDist, this.rotX, this.rotY, this.zoom, 1.0, 0);
        return;
      }

      if (this.state === "morphing") {
        const rawT = clamp((now - this.transStart) / this.transDuration, 0, 1);

        // Phase 1 (0..0.34): dramatic spin & edge-on flip (like 00:52-00:53 in reference video)
        // Phase 2 (0.34..0.95): particles launch into portrait targets & high-res portrait condenses
        const flipT = easeInOutCubic(clamp(rawT / 0.42, 0, 1));
        const curRotX = lerp(this.startRotX, 0, flipT);
        const curRotY = lerp(this.startRotY, this.startRotY + Math.PI * 1.5, flipT);
        const curZoom = lerp(this.startZoom, 1.05, flipT);

        const coreAlpha = 1 - easeOutQuart(clamp(rawT / 0.52, 0, 1));
        if (coreAlpha > 0.01) {
          this.drawGalaxyCore(ctx, cx, cy, curZoom, coreAlpha);
        }

        const morphPhase = clamp((rawT - 0.30) / 0.64, 0, 1);
        const portraitAlpha = easeOutQuart(clamp((rawT - 0.52) / 0.45, 0, 1));
        const particleFade = 1 - easeInOutCubic(clamp((rawT - 0.72) / 0.28, 0, 1)) * 0.86;

        if (portraitAlpha > 0.01) {
          this.drawPortraitLayer(ctx, portraitAlpha, now, lerp(0.92, 1.0, portraitAlpha));
        }

        this.drawMorphParticles(ctx, cx, cy, fov, baseDist, curRotX, curRotY, curZoom, morphPhase, particleFade);

        if (rawT >= 1) {
          this.state = "portrait";
          if (this.callbacks.onMorphComplete) this.callbacks.onMorphComplete();
        }
        return;
      }

      if (this.state === "switching") {
        const rawT = clamp((now - this.transStart) / this.transDuration, 0, 1);
        const scatter = Math.sin(rawT * Math.PI); // 0 -> 1 -> 0 swirl
        const portraitAlpha = rawT < 0.45
          ? 1 - easeInOutCubic(rawT / 0.45)
          : easeOutQuart((rawT - 0.45) / 0.55);

        if (portraitAlpha > 0.02 && rawT >= 0.45) {
          this.drawPortraitLayer(ctx, portraitAlpha, now, lerp(0.96, 1.0, portraitAlpha));
        }
        this.drawSwitchParticles(ctx, rawT, scatter);

        if (rawT >= 1) {
          this.state = "portrait";
        }
        return;
      }

      if (this.state === "returning") {
        const rawT = clamp((now - this.transStart) / this.transDuration, 0, 1);
        const backMorph = 1 - easeInOutCubic(rawT);
        const portraitAlpha = 1 - easeOutQuart(clamp(rawT / 0.36, 0, 1));
        const curRotX = lerp(0, 1.06, easeInOutCubic(rawT));
        const curRotY = lerp(0, 0.8, easeInOutCubic(rawT));
        const coreAlpha = easeInOutCubic(clamp((rawT - 0.35) / 0.65, 0, 1));

        if (coreAlpha > 0.01) {
          this.drawGalaxyCore(ctx, cx, cy, 1.0, coreAlpha);
        }
        if (portraitAlpha > 0.01) {
          this.drawPortraitLayer(ctx, portraitAlpha, now, 1.0);
        }
        this.drawMorphParticles(ctx, cx, cy, fov, baseDist, curRotX, curRotY, 1.0, backMorph, 1.0);

        if (rawT >= 1) {
          this.state = "galaxy";
          this.rotX = 1.06;
          this.rotY = 0.8;
          this.zoom = 1.0;
          this.targetZoom = 1.0;
          this.velY = 0.0024;
          if (this.callbacks.onReturnComplete) this.callbacks.onReturnComplete();
        }
        return;
      }

      // Steady portrait state with subtle interactive 3D tilt + living word shimmer
      this.tiltX = lerp(this.tiltX, this.targetTiltX, 0.08);
      this.tiltY = lerp(this.tiltY, this.targetTiltY, 0.08);
      this.drawPortraitLayer(ctx, 1.0, now, 1.0);
      this.drawAmbientPortraitWords(ctx, now);
    }

    drawGalaxyCore(ctx, cx, cy, zoom, alpha) {
      const radius = 155 * zoom;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
      g.addColorStop(0, `rgba(255, 248, 232, ${(0.88 * alpha).toFixed(3)})`);
      g.addColorStop(0.18, `rgba(240, 224, 192, ${(0.46 * alpha).toFixed(3)})`);
      g.addColorStop(0.48, `rgba(186, 196, 220, ${(0.14 * alpha).toFixed(3)})`);
      g.addColorStop(1, "rgba(11, 13, 20, 0)");

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawGalaxyParticles(ctx, cx, cy, fov, baseDist, rotX, rotY, zoom, globalAlpha) {
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const projected = [];
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        // Rotate Y then X
        const x1 = p.gx * cosY - p.gz * sinY;
        const z1 = p.gx * sinY + p.gz * cosY;
        const y2 = p.gy * cosX - z1 * sinX;
        const z2 = p.gy * sinX + z1 * cosX;

        const camZ = baseDist / zoom + z2;
        if (camZ < 45) continue;

        const scale = (fov / camZ) * p.baseScale;
        const sx = cx + (x1 * fov) / camZ;
        const sy = cy + (y2 * fov) / camZ;
        if (sx < -120 || sx > this.width + 120 || sy < -60 || sy > this.height + 60) continue;

        const depthFade = clamp(1 - (camZ - 140) / 860, 0.14, 1);
        projected.push({
          sx, sy, z: camZ, scale,
          alpha: p.baseAlpha * depthFade * globalAlpha,
          sprite: this.sprites[p.spriteIndex]
        });
      }

      projected.sort((a, b) => b.z - a.z);

      for (let i = 0; i < projected.length; i++) {
        const item = projected[i];
        const dw = item.sprite.w * item.scale;
        const dh = item.sprite.h * item.scale;
        if (dw < 4) continue;
        ctx.globalAlpha = item.alpha;
        ctx.drawImage(item.sprite.canvas, item.sx - dw / 2, item.sy - dh / 2, dw, dh);
      }
      ctx.globalAlpha = 1;
    }

    drawMorphParticles(ctx, cx, cy, fov, baseDist, rotX, rotY, zoom, morphPhase, fadeAlpha) {
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const box = this.getPortraitBox();

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        // Galaxy 3D position at current flip angle
        const x1 = p.gx * cosY - p.gz * sinY;
        const z1 = p.gx * sinY + p.gz * cosY;
        const y2 = p.gy * cosX - z1 * sinX;
        const z2 = p.gy * sinX + z1 * cosX;

        const camZ = baseDist / zoom + z2;
        if (camZ < 45) continue;

        const gsx = cx + (x1 * fov) / camZ;
        const gsy = cy + (y2 * fov) / camZ;
        const gScale = (fov / camZ) * p.baseScale;

        // Per-particle staggered ease into portrait target
        const localT = clamp((morphPhase - p.delay) / (1 - p.delay), 0, 1);
        const e = easeInOutCubic(localT);

        // Target screen coordinates on portrait
        const tsx = box.cx + p.tx;
        const tsy = box.cy + p.ty;
        const tScale = 0.22 + p.tBright * 0.14;

        // Curved orbital arc while flying
        const arc = Math.sin(e * Math.PI) * p.arcAmp * p.arcSign;
        const sx = lerp(gsx, tsx, e) + arc * 0.45;
        const sy = lerp(gsy, tsy, e) - Math.abs(arc) * 0.22;
        const scale = lerp(gScale, tScale, e);

        const sprite = this.sprites[p.spriteIndex];
        const dw = sprite.w * scale;
        const dh = sprite.h * scale;
        const alpha = lerp(p.baseAlpha, p.tBright * 0.72, e) * fadeAlpha;
        if (alpha < 0.02 || dw < 3) continue;

        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite.canvas, sx - dw / 2, sy - dh / 2, dw, dh);
      }
      ctx.globalAlpha = 1;
    }

    drawSwitchParticles(ctx, rawT, scatter) {
      const box = this.getPortraitBox();
      const e = easeInOutCubic(rawT);
      const fade = Math.sin(rawT * Math.PI) * 0.85 + 0.12;

      for (let i = 0; i < this.particles.length; i += 2) {
        const p = this.particles[i];
        const angle = p.seed + rawT * 4.2;
        const ox = Math.cos(angle) * scatter * 110;
        const oy = Math.sin(angle) * scatter * 75;
        const sx = box.cx + lerp(p.sx, p.tx, e) + ox;
        const sy = box.cy + lerp(p.sy, p.ty, e) + oy;
        const sprite = this.sprites[p.spriteIndex];
        const scale = 0.24 + scatter * 0.18;
        const dw = sprite.w * scale;
        const dh = sprite.h * scale;
        ctx.globalAlpha = clamp(fade * (0.35 + p.tBright * 0.65), 0.02, 0.9);
        ctx.drawImage(sprite.canvas, sx - dw / 2, sy - dh / 2, dw, dh);
      }
      ctx.globalAlpha = 1;
    }

    drawPortraitLayer(ctx, alpha, now, scaleBoost) {
      const processed = this.getCurrentProcessed();
      if (!processed) return;

      const box = this.getPortraitBox();
      const layer = this.portraitStyle === "stardust"
        ? processed.stardustCanvas
        : this.portraitStyle === "warmth"
          ? processed.warmthCanvas
          : processed.wordsCanvas;

      ctx.save();
      ctx.translate(box.cx, box.cy);
      // Subtle 3D perspective skew/scale on pointer tilt
      const tiltScaleX = (1 - Math.abs(this.tiltY) * 0.12) * scaleBoost;
      const tiltScaleY = (1 - Math.abs(this.tiltX) * 0.08) * scaleBoost;
      ctx.transform(tiltScaleX, this.tiltX * 0.09, this.tiltY * 0.09, tiltScaleY, this.tiltY * 18, -this.tiltX * 14);
      ctx.globalAlpha = alpha;
      ctx.drawImage(layer, -box.w / 2, -box.h / 2, box.w, box.h);

      // Living low-rate shimmer on a handful of cells (per unslop effects.md: 8-10 fps)
      if (!REDUCED_MOTION && alpha > 0.8 && processed.shimmerCells.length > 0) {
        if (now - this.lastShimmer > 110) {
          this.lastShimmer = now;
          this.shimmerStep++;
        }
        const scaleX = box.w / processed.outW;
        const scaleY = box.h / processed.outH;
        const cells = processed.shimmerCells;
        ctx.font = `500 ${Math.max(5.5, 7.8 * scaleX)}px "Manrope", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (let i = 0; i < cells.length; i++) {
          const c = cells[i];
          const wave = Math.sin(c.seed + this.shimmerStep * 0.55);
          if (wave > 0.82) {
            const px = -box.w / 2 + c.x * scaleX;
            const py = -box.h / 2 + c.y * scaleY;
            ctx.fillStyle = `rgba(248, 232, 198, ${((wave - 0.82) * 3.8 * alpha).toFixed(3)})`;
            if (this.portraitStyle === "stardust") {
              ctx.beginPath();
              ctx.arc(px, py, 2.2 * scaleX, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.fillText(c.ch, px, py);
            }
          }
        }
      }

      ctx.restore();
    }

    drawAmbientPortraitWords(ctx, now) {
      if (REDUCED_MOTION) return;
      const box = this.getPortraitBox();
      const t = now * 0.0004;
      // Sparse quiet drifting words near outer edges so portrait stays in the same universe
      for (let i = 0; i < 18; i++) {
        const p = this.particles[i * 73];
        const angle = p.seed + t * (i % 2 === 0 ? 0.5 : -0.4);
        const rx = box.w * 0.56 + (i % 3) * 28;
        const ry = box.h * 0.52 + (i % 4) * 18;
        const x = box.cx + Math.cos(angle) * rx;
        const y = box.cy + Math.sin(angle) * ry;
        const sprite = this.sprites[p.spriteIndex];
        const s = 0.24;
        ctx.globalAlpha = 0.14 + 0.08 * Math.sin(t * 2 + p.seed);
        ctx.drawImage(sprite.canvas, x - (sprite.w * s) / 2, y - (sprite.h * s) / 2, sprite.w * s, sprite.h * s);
      }
      ctx.globalAlpha = 1;
    }

    /**
     * Generates a crisp 1080x1350 PNG postcard for download
     */
    exportPostcard() {
      const processed = this.getCurrentProcessed();
      if (!processed) return null;

      const W = 1080;
      const H = 1350;
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const ctx = c.getContext("2d");

      // Deep ink sky background
      const bg = ctx.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.45, H * 0.72);
      bg.addColorStop(0, "#121726");
      bg.addColorStop(0.55, "#0b0d14");
      bg.addColorStop(1, "#07080d");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Quiet stars
      for (let i = 0; i < 140; i++) {
        const sx = Math.random() * W;
        const sy = Math.random() * H;
        const r = 0.7 + Math.random() * 1.4;
        ctx.fillStyle = `rgba(232, 236, 246, ${(0.18 + Math.random() * 0.5).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hairline editorial border
      ctx.strokeStyle = "rgba(238, 240, 245, 0.12)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(48, 48, W - 96, H - 96);

      // Active portrait layer
      const layer = this.portraitStyle === "stardust"
        ? processed.stardustCanvas
        : this.portraitStyle === "warmth"
          ? processed.warmthCanvas
          : processed.wordsCanvas;

      const pw = 840;
      const ph = 905;
      ctx.drawImage(layer, (W - pw) / 2, 118, pw, ph);

      // Caption & date
      ctx.textAlign = "center";
      ctx.fillStyle = "#eef0f5";
      ctx.font = `400 62px "Bad Script", Georgia, serif`;
      ctx.fillText(this.config.finaleCaptionTitle || "Я люблю тебя", W / 2, 1136);

      ctx.fillStyle = "#a3a9b8";
      ctx.font = `400 24px "Manrope", sans-serif`;
      ctx.fillText(this.config.finaleCaptionSubtitle || "", W / 2, 1192);

      ctx.fillStyle = "#7a8296";
      ctx.font = `400 18px "IBM Plex Mono", monospace`;
      ctx.fillText(this.config.dateStamp || "31 · 12 · 2026", W / 2, 1258);

      return c.toDataURL("image/png");
    }
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  window.SkyField = SkyField;
  window.GalaxyStage = GalaxyStage;
})();
