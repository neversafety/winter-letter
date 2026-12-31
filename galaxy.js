/* ==========================================================================
   Optimized Starfield + 3D Multilingual Text Galaxy -> High-Clarity Portrait
   - Single texture atlas for all phrases (GPU batch friendly)
   - Zero-GC pre-allocated projection pool
   - Unsharp-masked 1024x1100 portrait plate with lazy secondary styles
   - Adaptive FPS & visibility pause for smooth, cool mobile/desktop performance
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

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  /* ------------------------------------------------------------------------
     1. Deep-Sky Starfield (throttled to 24fps + pauses when tab hidden)
     ------------------------------------------------------------------------ */
  class SkyField {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { alpha: true });
      this.stars = [];
      this.shootingStars = [];
      this.width = 0;
      this.height = 0;
      this.px = 0;
      this.py = 0;
      this.tx = 0;
      this.ty = 0;
      this.raf = 0;
      this.lastDraw = 0;

      this.resize();
      window.addEventListener("resize", () => this.resize());
      window.addEventListener("pointermove", (e) => {
        if (REDUCED_MOTION) return;
        this.tx = (e.clientX / Math.max(1, this.width) - 0.5) * 12;
        this.ty = (e.clientY / Math.max(1, this.height) - 0.5) * 9;
      }, { passive: true });
      this.start();
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.round(this.width * DPR);
      this.canvas.height = Math.round(this.height * DPR);
      this.ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

      const count = Math.min(140, Math.max(72, Math.floor((this.width * this.height) / 9600)));
      this.stars = [];
      for (let i = 0; i < count; i++) {
        const bright = Math.random() > 0.88;
        this.stars.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          r: bright ? 1.15 + Math.random() * 1.0 : 0.45 + Math.random() * 0.8,
          depth: 0.25 + Math.random() * 0.75,
          baseAlpha: bright ? 0.55 + Math.random() * 0.35 : 0.16 + Math.random() * 0.34,
          phase: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 0.85,
          warm: Math.random() > 0.72,
          cross: bright && Math.random() > 0.55
        });
      }
      this.draw(0);
    }

    start() {
      if (REDUCED_MOTION) return;
      const loop = (now) => {
        this.raf = requestAnimationFrame(loop);
        if (document.hidden || now - this.lastDraw < 42) return; // ~24fps
        this.lastDraw = now;
        this.draw(now * 0.001);
      };
      this.raf = requestAnimationFrame(loop);
    }

    spawnShootingStar(originX, originY) {
      if (REDUCED_MOTION) return;
      const x = originX != null ? originX : Math.random() * this.width * 0.7 + this.width * 0.15;
      const y = originY != null ? originY : Math.random() * this.height * 0.45 + 40;
      const angle = (Math.random() > 0.5 ? 0.36 : 2.78) + (Math.random() - 0.5) * 0.25;
      this.shootingStars.push({
        x,
        y,
        vx: Math.cos(angle) * 14,
        vy: Math.sin(angle) * 14,
        life: 0,
        maxLife: 20
      });
    }

    draw(t) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);
      this.px = lerp(this.px, this.tx, 0.07);
      this.py = lerp(this.py, this.ty, 0.07);

      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const twinkle = REDUCED_MOTION ? 1 : 0.72 + 0.28 * Math.sin(t * s.speed + s.phase);
        const alpha = s.baseAlpha * twinkle;
        const x = s.x - this.px * s.depth;
        const y = s.y - this.py * s.depth;
        const fill = s.warm
          ? `rgba(235, 214, 178, ${alpha.toFixed(2)})`
          : `rgba(226, 232, 245, ${alpha.toFixed(2)})`;

        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();

        if (s.cross) {
          const arm = s.r * 3.2;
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

      // Delicate shooting stars triggered by user wishes
      for (let i = this.shootingStars.length - 1; i >= 0; i--) {
        const st = this.shootingStars[i];
        st.x += st.vx;
        st.y += st.vy;
        st.life++;
        const progress = st.life / st.maxLife;
        if (progress >= 1) {
          this.shootingStars.splice(i, 1);
          continue;
        }
        const alpha = Math.sin(progress * Math.PI) * 0.85;
        const tailX = st.x - st.vx * 5.5;
        const tailY = st.y - st.vy * 5.5;
        const grad = ctx.createLinearGradient(st.x, st.y, tailX, tailY);
        grad.addColorStop(0, `rgba(246, 228, 192, ${alpha.toFixed(2)})`);
        grad.addColorStop(1, "rgba(246, 228, 192, 0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
      }
    }
  }

  /* ------------------------------------------------------------------------
     2. 3D Text Galaxy & High-Clarity Typographic Portrait Stage
     ------------------------------------------------------------------------ */
  class GalaxyStage {
    constructor(canvas, config, callbacks = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { alpha: true });
      this.config = config;
      this.callbacks = callbacks;

      this.width = 0;
      this.height = 0;
      this.portraitBox = { w: 320, h: 344, cx: 195, cy: 320 };
      this.active = false;
      this.raf = 0;
      this.lastIdleFrame = 0;

      // Modes: "galaxy" | "morphing" | "portrait" | "returning" | "switching"
      this.state = "galaxy";
      this.portraitStyle = "words"; // "words" | "stardust" | "warmth"
      this.activePhotoIndex = 0;

      // 3D Orbit camera (0.88 rad = graceful 50° tilt; user must tilt near upright >1.30 or edge-on <0.26 while spinning)
      this.rotX = 0.88;
      this.rotY = 0.0;
      this.velX = 0;
      this.velY = 0.0024;
      this.zoom = 1.0;
      this.targetZoom = 1.0;
      this.dragging = false;
      this.lastPointerX = 0;
      this.lastPointerY = 0;
      this.pinchDist = 0;
      this.activePointers = new Map();

      // Portrait tilt
      this.tiltX = 0;
      this.tiltY = 0;
      this.targetTiltX = 0;
      this.targetTiltY = 0;

      // Transition clocks
      this.transStart = 0;
      this.transDuration = 2650;
      this.startRotX = 0.88;
      this.startRotY = 0;
      this.startZoom = 1;
      this.morphStartPull = 0;

      // Interactive spin-and-tilt assembly state ("немного сложнее")
      // Requires sustained spinning + tilting the galaxy plane close to face-on (rotX near 0.10)
      this.spinCharge = 0;       // 0..1
      this.spinPull = 0;         // smoothed live pull toward portrait (0..0.46)
      this.spinVelocity = 0;     // recent drag energy
      this.lastSpinInteract = 0;
      this.lastReportedPct = -1;
      this.lastReportedCue = "";

      // Single phrase texture atlas + pooled particles
      this.atlasCanvas = null;
      this.spriteRects = [];
      this.particles = [];
      this.projPool = [];
      this.photoCache = new Map();
      this.shimmerStep = 0;
      this.lastShimmer = 0;

      this.buildPhraseAtlas();
      this.buildGalaxyParticles();
      this.bindInteraction();
      this.resize();
      window.addEventListener("resize", () => this.resize());
    }

    /**
     * Packs all multilingual phrases into ONE single offscreen canvas texture atlas.
     */
    buildPhraseAtlas() {
      const phrases = this.config.phrases || ["Я тебя люблю", "I love you"];
      const fontSize = 20;
      const padX = 10;
      const rowH = 30;
      const atlasW = 1024;

      const measureCanvas = document.createElement("canvas");
      const mctx = measureCanvas.getContext("2d");
      mctx.font = `500 ${fontSize}px "Manrope", -apple-system, sans-serif`;

      const rects = [];
      let cx = 2;
      let cy = 2;
      for (let i = 0; i < phrases.length; i++) {
        const text = phrases[i];
        const w = Math.ceil(mctx.measureText(text).width) + padX * 2;
        if (cx + w + 4 > atlasW) {
          cx = 2;
          cy += rowH + 4;
        }
        rects.push({ x: cx, y: cy, w, h: rowH, text, warm: i % 4 === 0 });
        cx += w + 4;
      }

      const atlasH = cy + rowH + 6;
      const atlas = document.createElement("canvas");
      atlas.width = atlasW;
      atlas.height = atlasH;
      const ctx = atlas.getContext("2d");
      ctx.font = `500 ${fontSize}px "Manrope", -apple-system, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        ctx.fillStyle = r.warm ? "#f2e1be" : "#edf0f7";
        ctx.fillText(r.text, r.x + r.w / 2, r.y + r.h / 2);
      }

      this.atlasCanvas = atlas;
      this.spriteRects = rects;
    }

    buildGalaxyParticles() {
      const isCompact = window.innerWidth < 640;
      const count = isCompact ? 960 : 1280;
      const arms = 4;
      const maxRadius = 290;
      this.particles = [];
      this.projPool = new Array(count);

      for (let i = 0; i < count; i++) {
        const u = Math.random();
        const r = Math.pow(u, 0.78) * maxRadius;
        const normR = r / maxRadius;
        const armIndex = i % arms;
        const baseAngle = (armIndex / arms) * Math.PI * 2;
        const spiralTwist = Math.pow(normR, 0.82) * 5.6;
        const spread = (0.13 + normR * 0.27) * (Math.random() - 0.5) * 2;
        const angle = baseAngle + spiralTwist + spread;

        const gx = Math.cos(angle) * r;
        const gz = Math.sin(angle) * r;
        const bulge = Math.exp(-r / 50) * 20 + 4.5;
        const gy = (Math.random() - 0.5) * bulge;

        this.particles.push({
          gx, gy, gz,
          sx: gx * 0.5, sy: gy * 0.5, sz: gz * 0.5,
          tx: (Math.random() - 0.5) * 300,
          ty: (Math.random() - 0.5) * 320,
          tz: 0,
          tBright: 0.6,
          spriteIndex: Math.floor(Math.random() * this.spriteRects.length),
          baseScale: lerp(0.45, 0.27, normR) * (0.86 + Math.random() * 0.28),
          baseAlpha: lerp(0.96, 0.52, normR),
          delay: Math.random() * 0.22,
          arcSign: Math.random() > 0.5 ? 1 : -1,
          arcAmp: 26 + Math.random() * 70,
          seed: Math.random() * 100
        });

        this.projPool[i] = { sx: 0, sy: 0, z: 0, scale: 0, alpha: 0, spriteIndex: 0 };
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
      this.portraitBox = this.computePortraitBox();

      const cur = this.getCurrentProcessed();
      if (cur && cur.targets) {
        this.assignTargets(cur.targets);
      }
    }

    computePortraitBox() {
      const topPad = 56;
      const bottomPad = 88;
      const availW = Math.max(240, this.width - 24);
      const availH = Math.max(260, this.height - topPad - bottomPad);
      const ratio = 1024 / 1100;
      let w = Math.min(availW, 500);
      let h = w / ratio;
      if (h > availH) {
        h = availH;
        w = h * ratio;
      }
      return {
        w,
        h,
        cx: this.width / 2,
        cy: topPad + (availH - h) / 2 + h / 2 - 6
      };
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
            if (document.hidden) return;
            // Adaptive frame-rate: full 60fps during motion/drag, calm 18fps when portrait rests
            const isIdlePortrait = this.state === "portrait" &&
              !this.dragging &&
              Math.abs(this.tiltX - this.targetTiltX) < 0.002 &&
              Math.abs(this.tiltY - this.targetTiltY) < 0.002;
            if (isIdlePortrait) {
              if (now - this.lastIdleFrame < 55) return;
              this.lastIdleFrame = now;
            }
            this.render(now);
          };
          this.raf = requestAnimationFrame(loop);
        }
      }
    }

    preloadAllPhotos() {
      const photos = this.config.photos || [];
      if (!photos[this.activePhotoIndex]) return;
      this.ensurePhotoProcessed(photos[this.activePhotoIndex]).then((entry) => {
        if (entry) this.assignTargets(entry.targets);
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
      const processed = this.buildPortraitCore(img, photo);
      this.photoCache.set(cacheKey, processed);
      return processed;
    }

    /**
     * Reads pixels ONCE, applies a subtle unsharp mask for razor-sharp faces,
     * builds the primary "words" layer immediately, and defers "stardust"/"warmth"
     * until requested for instant startup.
     */
    buildPortraitCore(img, photo) {
      const outW = 1024;
      const outH = 1100;
      const aspect = outW / outH;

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
      const fy = photo.focusY != null ? photo.focusY : 0.45;
      const sx = clamp(iw * fx - cropW / 2, 0, Math.max(0, iw - cropW));
      const sy = clamp(ih * fy - cropH / 2, 0, Math.max(0, ih - cropH));

      // Step 1: Draw high-res cropped source ONCE
      const hiCanvas = document.createElement("canvas");
      hiCanvas.width = outW;
      hiCanvas.height = outH;
      const hctx = hiCanvas.getContext("2d", { willReadFrequently: true });
      hctx.imageSmoothingEnabled = true;
      hctx.imageSmoothingQuality = "high";
      hctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, outW, outH);
      const src = hctx.getImageData(0, 0, outW, outH).data;

      const contrast = photo.contrast || 1.16;
      const gamma = photo.gamma || 0.86;

      // Step 2: Unsharp mask + tone/vignette shaping into mono & warm plates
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

      // Precompute fast luminance array for 3x3 unsharp kernel
      const totalPx = outW * outH;
      const rawLum = new Float32Array(totalPx);
      for (let i = 0; i < totalPx; i++) {
        const p = i * 4;
        rawLum[i] = (0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2]) / 255;
      }

      const sharpAmount = 0.68;
      for (let y = 0; y < outH; y++) {
        const ny = (y / (outH - 1)) * 2 - 1;
        const yUp = y > 0 ? y - 1 : 0;
        const yDn = y < outH - 1 ? y + 1 : outH - 1;
        const rowOff = y * outW;
        const upOff = yUp * outW;
        const dnOff = yDn * outW;

        for (let x = 0; x < outW; x++) {
          const nx = (x / (outW - 1)) * 2 - 1;
          const idx = rowOff + x;
          const p = idx * 4;

          // Seamless elliptical + rectangular feather so edges melt cleanly into the night sky
          const dist = Math.sqrt(nx * nx * 0.84 + ny * ny * 0.86);
          const radialVig = 1 - smoothstep(0.74, 1.06, dist);
          const borderFade = (1 - smoothstep(0.78, 1.0, Math.abs(nx))) * (1 - smoothstep(0.80, 1.0, Math.abs(ny)));
          const vig = radialVig * borderFade;
          if (vig <= 0.004) continue;

          const xL = x > 0 ? x - 1 : 0;
          const xR = x < outW - 1 ? x + 1 : outW - 1;

          // 4-neighbor unsharp mask on luminance for crisp eyes, brows, lips & hair
          const center = rawLum[idx];
          const blur = (rawLum[upOff + x] + rawLum[dnOff + x] + rawLum[rowOff + xL] + rawLum[rowOff + xR]) * 0.25;
          let sharp = clamp(center + (center - blur) * sharpAmount, 0, 1);

          // Gentle gamma & contrast lift
          sharp = Math.pow(sharp, gamma);
          sharp = clamp((sharp - 0.46) * contrast + 0.53, 0, 1);
          const finalL = clamp(Math.pow(sharp, 0.84) * 1.14, 0, 1);
          const alpha = Math.round(clamp(finalL * vig * 255, 0, 255));

          // Monochrome ivory-silver pixels
          mData[p] = Math.round(lerp(182, 254, finalL));
          mData[p + 1] = Math.round(lerp(188, 249, finalL));
          mData[p + 2] = Math.round(lerp(205, 240, finalL));
          mData[p + 3] = alpha;

          // Warm color pixels with subtle local sharpness transfer
          const detailGain = center > 0.02 ? clamp(sharp / Math.max(0.02, Math.pow(center, gamma)), 0.72, 1.38) : 1;
          wData[p] = Math.round(clamp(lerp(src[p], 255, 0.16) * detailGain * 1.06, 0, 255));
          wData[p + 1] = Math.round(clamp(lerp(src[p + 1], 248, 0.15) * detailGain * 1.05, 0, 255));
          wData[p + 2] = Math.round(clamp(lerp(src[p + 2], 235, 0.14) * detailGain * 1.04, 0, 255));
          wData[p + 3] = Math.round(clamp(Math.pow(sharp, 0.80) * 1.16 * vig * 255, 0, 255));
        }
      }
      mctx.putImageData(monoImg, 0, 0);
      wpctx.putImageData(warmImg, 0, 0);

      // Step 3: Dense high-DPI multilingual typography mask (crisp fine rows)
      const textMask = document.createElement("canvas");
      textMask.width = outW;
      textMask.height = outH;
      const tctx = textMask.getContext("2d");
      tctx.fillStyle = "#ffffff";
      tctx.font = `600 7.6px "Manrope", -apple-system, sans-serif`;
      tctx.textBaseline = "middle";
      tctx.textAlign = "left";

      const phrases = this.config.phrases || ["Я тебя люблю", "I love you"];
      const longRibbon = phrases.join(" · ") + " · " + phrases.slice().reverse().join(" · ") + " · ";
      const rowStep = 6.4;

      for (let row = 0, py = 4; py < outH; row++, py += rowStep) {
        const offset = (row * 19) % longRibbon.length;
        const lineText = (longRibbon.slice(offset) + longRibbon + longRibbon + longRibbon).slice(0, 310);
        tctx.fillText(lineText, -6, py);
      }

      // Primary mode ("Из слов"): crisp photo detail + bright micro-text etched directly on top
      const wordsCanvas = this.composeTextPortrait(outW, outH, monoPlate, textMask, 0.44);

      // Downsample monoPlate ONCE for 3D particle target sampling & lazy stardust
      const sampleW = 160;
      const sampleH = 172;
      const sampleCanvas = document.createElement("canvas");
      sampleCanvas.width = sampleW;
      sampleCanvas.height = sampleH;
      const sctx = sampleCanvas.getContext("2d", { willReadFrequently: true });
      sctx.drawImage(monoPlate, 0, 0, sampleW, sampleH);
      const sData = sctx.getImageData(0, 0, sampleW, sampleH).data;

      const candidates = [];
      let totalWeight = 0;
      for (let y = 0; y < sampleH; y += 2) {
        for (let x = 0; x < sampleW; x += 2) {
          const lum = sData[(y * sampleW + x) * 4 + 3] / 255;
          if (lum > 0.14) {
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
          nx: c.nx + (Math.random() - 0.5) * 0.012,
          ny: c.ny + (Math.random() - 0.5) * 0.012,
          lum: c.lum
        });
      }

      // Small shimmer point set (only ~60 highlights for subtle living sparkle)
      const shimmerCells = [];
      const shimmerGlyphs = "ЯтебялюблюIloveyou·";
      for (let i = 0; i < 65 && candidates.length > 0; i++) {
        const c = candidates[Math.floor(Math.random() * candidates.length)];
        if (c.lum > 0.58) {
          shimmerCells.push({
            x: (c.nx + 0.5) * outW,
            y: (c.ny + 0.5) * outH,
            ch: shimmerGlyphs[i % shimmerGlyphs.length],
            seed: Math.random() * 100
          });
        }
      }

      return {
        outW,
        outH,
        monoPlate,
        warmPlate,
        textMask,
        sData,
        sampleW,
        sampleH,
        wordsCanvas,
        warmthCanvas: null,   // built lazily on click
        stardustCanvas: null, // built lazily on click
        shimmerCells,
        targets
      };
    }

    composeTextPortrait(outW, outH, plate, textMask, baseOpacity) {
      const out = document.createElement("canvas");
      out.width = outW;
      out.height = outH;
      const ctx = out.getContext("2d");

      // Clean sharpened photographic tonal foundation so facial features are unmistakable
      ctx.globalAlpha = baseOpacity;
      ctx.drawImage(plate, 0, 0);

      // Crisp micro-text masked by the exact sharpened photograph
      const masked = document.createElement("canvas");
      masked.width = outW;
      masked.height = outH;
      const mctx = masked.getContext("2d");
      mctx.drawImage(textMask, 0, 0);
      mctx.globalCompositeOperation = "source-in";
      mctx.drawImage(plate, 0, 0);

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "screen";
      ctx.drawImage(masked, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      return out;
    }

    getLayerForStyle(entry, style) {
      if (style === "warmth") {
        if (!entry.warmthCanvas) {
          entry.warmthCanvas = this.composeTextPortrait(entry.outW, entry.outH, entry.warmPlate, entry.textMask, 0.52);
        }
        return entry.warmthCanvas;
      }
      if (style === "stardust") {
        if (!entry.stardustCanvas) {
          const { outW, outH, monoPlate, sData, sampleW, sampleH } = entry;
          const c = document.createElement("canvas");
          c.width = outW;
          c.height = outH;
          const dctx = c.getContext("2d");

          dctx.globalAlpha = 0.32;
          dctx.drawImage(monoPlate, 0, 0);
          dctx.globalAlpha = 1;

          const cell = 6.0;
          for (let py = cell; py < outH - cell; py += cell) {
            const syIdx = clamp(Math.floor((py / outH) * sampleH), 0, sampleH - 1);
            for (let px = cell; px < outW - cell; px += cell) {
              const sxIdx = clamp(Math.floor((px / outW) * sampleW), 0, sampleW - 1);
              const alphaNorm = sData[(syIdx * sampleW + sxIdx) * 4 + 3] / 255;
              if (alphaNorm < 0.06) continue;
              const rad = Math.max(0.45, Math.pow(alphaNorm, 0.88) * (cell * 0.42));
              dctx.fillStyle = alphaNorm > 0.65
                ? `rgba(248, 234, 206, ${clamp(alphaNorm * 1.04, 0.12, 0.98).toFixed(2)})`
                : `rgba(224, 230, 244, ${clamp(alphaNorm * 0.95, 0.10, 0.95).toFixed(2)})`;
              dctx.beginPath();
              dctx.arc(px, py, rad, 0, Math.PI * 2);
              dctx.fill();
            }
          }
          entry.stardustCanvas = c;
        }
        return entry.stardustCanvas;
      }
      return entry.wordsCanvas;
    }

    assignTargets(targets) {
      const box = this.portraitBox;
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const t = targets[i % targets.length];
        p.tx = t.nx * box.w;
        p.ty = t.ny * box.h;
        p.tz = (Math.random() - 0.5) * 16;
        p.tBright = t.lum;
      }
    }

    async morphToPortrait(fromSpin = false) {
      if (this.state === "morphing" || this.state === "portrait") return;
      const photo = this.config.photos[this.activePhotoIndex];
      const entry = await this.ensurePhotoProcessed(photo);
      this.assignTargets(entry.targets);

      this.state = "morphing";
      this.transStart = performance.now();
      this.transDuration = REDUCED_MOTION ? 420 : (fromSpin ? 1650 : 2650);
      this.startRotX = this.rotX;
      this.startRotY = this.rotY;
      this.startZoom = this.zoom;
      this.morphStartPull = fromSpin ? this.spinPull : 0;
      this.velX = 0;
      this.velY = 0;
      this.dragging = false;
      this.spinCharge = 0;
      this.spinPull = 0;
      this.reportSpinProgress(0, "");

      if (this.callbacks.onMorphStart) this.callbacks.onMorphStart(fromSpin);
    }

    reportSpinProgress(pct, cue) {
      if (!this.callbacks.onSpinProgress) return;
      if (pct === this.lastReportedPct && cue === this.lastReportedCue) return;
      this.lastReportedPct = pct;
      this.lastReportedCue = cue;
      this.callbacks.onSpinProgress(pct, cue);
    }

    returnToGalaxy() {
      if (this.state === "galaxy" || this.state === "returning") return;
      this.state = "returning";
      this.transStart = performance.now();
      this.transDuration = REDUCED_MOTION ? 320 : 1400;
      this.targetTiltX = 0;
      this.targetTiltY = 0;
      this.spinCharge = 0;
      this.spinPull = 0;
      this.morphStartPull = 0;
      this.reportSpinProgress(0, "");
      if (this.callbacks.onReturnStart) this.callbacks.onReturnStart();
    }

    async switchPhoto(index) {
      if (index === this.activePhotoIndex || !this.config.photos[index]) return;
      this.activePhotoIndex = index;
      const photo = this.config.photos[index];
      const entry = await this.ensurePhotoProcessed(photo);

      if (this.state === "portrait" || this.state === "switching") {
        for (let i = 0; i < this.particles.length; i++) {
          const p = this.particles[i];
          p.sx = p.tx;
          p.sy = p.ty;
          p.sz = p.tz;
        }
        this.assignTargets(entry.targets);
        this.state = "switching";
        this.transStart = performance.now();
        this.transDuration = REDUCED_MOTION ? 280 : 1050;
      } else {
        this.assignTargets(entry.targets);
      }
    }

    setPortraitStyle(style) {
      this.portraitStyle = style;
      this.lastIdleFrame = 0; // force immediate redraw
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
        contrast: 1.16,
        gamma: 0.86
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
        try {
          el.setPointerCapture(e.pointerId);
        } catch {}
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
          if (this.state === "portrait" && e.pointerType === "mouse" && !REDUCED_MOTION) {
            this.targetTiltY = ((e.clientX / this.width) - 0.5) * 0.18;
            this.targetTiltX = ((e.clientY / this.height) - 0.5) * -0.14;
          }
          return;
        }
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (this.activePointers.size === 2) {
          const pts = [...this.activePointers.values()];
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          if (this.pinchDist > 0 && this.state === "galaxy") {
            this.targetZoom = clamp(this.targetZoom * (dist / this.pinchDist), 0.58, 2.5);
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

          // Spin-and-tilt resonance mechanic ("немного сложнее"):
          // Spinning adds charge, but passing 56% requires tilting far from default (face-on >1.30 or edge-on <0.26)
          const stepMag = Math.min(28, Math.hypot(dx, dy));
          if (stepMag > 1.2) {
            this.lastSpinInteract = performance.now();
            this.spinVelocity = Math.min(1, this.spinVelocity + stepMag * 0.012);
            const distFaceOn = Math.abs(this.rotX - 1.48);
            const distEdgeOn = Math.abs(this.rotX - 0.05);
            const bestErr = Math.min(distFaceOn, distEdgeOn);
            const aligned = bestErr < 0.24;
            const alignmentFactor = aligned
              ? lerp(1.38, 0.78, bestErr / 0.24)
              : 0.45;

            const maxAllowed = aligned ? 1.0 : 0.56;
            const gain = stepMag * 0.00056 * alignmentFactor;
            if (this.spinCharge < maxAllowed) {
              this.spinCharge = Math.min(maxAllowed, this.spinCharge + gain);
            }
          }
        } else if (this.state === "portrait") {
          this.targetTiltY = clamp(this.targetTiltY + dx * 0.0028, -0.24, 0.24);
          this.targetTiltX = clamp(this.targetTiltX - dy * 0.0028, -0.18, 0.18);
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
        this.targetZoom = clamp(this.targetZoom * (e.deltaY > 0 ? 0.92 : 1.09), 0.58, 2.6);
      }, { passive: false });
    }

    render(now) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      const cx = this.width / 2;
      const cy = this.height * 0.45;
      const fov = Math.min(this.width, this.height) * 0.98;
      const baseDist = 560;

      if (this.state === "galaxy") {
        if (!this.dragging) {
          this.rotY += this.velY;
          this.rotX = clamp(this.rotX + this.velX, -0.4, 1.45);
          this.velY = lerp(this.velY, REDUCED_MOTION ? 0 : 0.0026, 0.03);
          this.velX = lerp(this.velX, 0, 0.08);
        }
        this.zoom = lerp(this.zoom, this.targetZoom, 0.10);

        // Update spin resonance decay & live preview pull
        const idleMs = now - this.lastSpinInteract;
        if (idleMs > 320 && this.spinCharge > 0) {
          const decayRate = this.dragging ? 0.0012 : 0.0032;
          this.spinCharge = Math.max(0, this.spinCharge - decayRate);
        }
        this.spinVelocity = lerp(this.spinVelocity, 0, 0.06);

        const bestErr = Math.min(Math.abs(this.rotX - 1.48), Math.abs(this.rotX - 0.05));
        const aligned = bestErr < 0.24;
        const targetPull = aligned
          ? smoothstep(0.18, 1.0, this.spinCharge) * 0.48
          : smoothstep(0.22, 0.56, this.spinCharge) * 0.16;
        this.spinPull = lerp(this.spinPull, targetPull, 0.12);

        const pct = Math.round(this.spinCharge * 100);
        let cue = "";
        if (pct >= 80 && aligned) {
          cue = "Почти сложилось, крути ещё чуть-чуть";
        } else if (pct >= 42 && !aligned) {
          cue = "Теперь наклони галактику вверх или вниз";
        } else if (pct >= 12) {
          cue = aligned ? "Отличный ракурс, продолжай крутить" : "Крути дальше и поймай ракурс";
        }
        this.reportSpinProgress(pct, cue);

        // Lock in and assemble portrait automatically once charged to 100%
        if (this.spinCharge >= 0.995 && aligned) {
          this.morphToPortrait(true);
          return;
        }

        const coreAlpha = 1 - this.spinPull * 1.1;
        if (coreAlpha > 0.02) {
          this.drawGalaxyCore(ctx, cx, cy, this.zoom, coreAlpha);
        }
        // Subtle ghost shimmer of the portrait when user gets close while spinning
        if (this.spinPull > 0.22) {
          const ghostAlpha = smoothstep(0.22, 0.48, this.spinPull) * 0.30;
          this.drawPortraitLayer(ctx, ghostAlpha, now, lerp(0.90, 0.96, ghostAlpha / 0.30));
        }

        if (this.spinPull > 0.008) {
          this.drawMorphParticles(ctx, cx, cy, fov, baseDist, this.rotX, this.rotY, this.zoom, this.spinPull, 1.0);
        } else {
          this.drawGalaxyParticles(ctx, cx, cy, fov, baseDist, this.rotX, this.rotY, this.zoom, 1.0);
        }
        return;
      }

      if (this.state === "morphing") {
        const rawT = clamp((now - this.transStart) / this.transDuration, 0, 1);
        const fromSpin = this.morphStartPull > 0.05;

        const flipT = easeInOutCubic(clamp(rawT / (fromSpin ? 0.30 : 0.42), 0, 1));
        const curRotX = lerp(this.startRotX, 0, flipT);
        const curRotY = lerp(this.startRotY, this.startRotY + Math.PI * (fromSpin ? 0.65 : 1.5), flipT);
        const curZoom = lerp(this.startZoom, 1.04, flipT);

        const coreAlpha = (1 - this.morphStartPull) * (1 - easeOutQuart(clamp(rawT / 0.48, 0, 1)));
        if (coreAlpha > 0.01) {
          this.drawGalaxyCore(ctx, cx, cy, curZoom, coreAlpha);
        }

        const morphBase = fromSpin ? 0.05 : 0.30;
        const morphSpan = fromSpin ? 0.85 : 0.64;
        const rawMorph = clamp((rawT - morphBase) / morphSpan, 0, 1);
        const morphPhase = lerp(this.morphStartPull, 1, rawMorph);

        const portraitStart = fromSpin ? 0.22 : 0.50;
        const portraitAlpha = easeOutQuart(clamp((rawT - portraitStart) / (0.96 - portraitStart), 0, 1));
        const particleFade = 1 - easeInOutCubic(clamp((rawT - 0.72) / 0.28, 0, 1)) * 0.88;

        if (portraitAlpha > 0.01) {
          this.drawPortraitLayer(ctx, portraitAlpha, now, lerp(0.94, 1.0, portraitAlpha));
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
        const scatter = Math.sin(rawT * Math.PI);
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
        const curRotX = lerp(0, 0.88, easeInOutCubic(rawT));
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
          this.rotX = 0.88;
          this.rotY = 0.8;
          this.zoom = 1.0;
          this.targetZoom = 1.0;
          this.velY = 0.0024;
          if (this.callbacks.onReturnComplete) this.callbacks.onReturnComplete();
        }
        return;
      }

      // Steady portrait state
      this.tiltX = lerp(this.tiltX, this.targetTiltX, 0.10);
      this.tiltY = lerp(this.tiltY, this.targetTiltY, 0.10);
      this.drawPortraitLayer(ctx, 1.0, now, 1.0);
      this.drawAmbientPortraitWords(ctx, now);
    }

    drawGalaxyCore(ctx, cx, cy, zoom, alpha) {
      const radius = 148 * zoom;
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
      const camOffset = baseDist / zoom;
      const maxW = this.width + 110;
      const maxH = this.height + 55;

      let count = 0;
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const x1 = p.gx * cosY - p.gz * sinY;
        const z1 = p.gx * sinY + p.gz * cosY;
        const y2 = p.gy * cosX - z1 * sinX;
        const z2 = p.gy * sinX + z1 * cosX;

        const camZ = camOffset + z2;
        if (camZ < 45) continue;

        const invZ = fov / camZ;
        const sx = cx + x1 * invZ;
        const sy = cy + y2 * invZ;
        if (sx < -110 || sx > maxW || sy < -55 || sy > maxH) continue;

        const slot = this.projPool[count++];
        slot.sx = sx;
        slot.sy = sy;
        slot.z = camZ;
        slot.scale = invZ * p.baseScale;
        slot.alpha = p.baseAlpha * clamp(1 - (camZ - 140) / 860, 0.14, 1) * globalAlpha;
        slot.spriteIndex = p.spriteIndex;
      }

      // Fast partial view sort (only visible count)
      const view = this.projPool.slice(0, count);
      view.sort((a, b) => b.z - a.z);

      const atlas = this.atlasCanvas;
      const rects = this.spriteRects;
      for (let i = 0; i < count; i++) {
        const item = view[i];
        const r = rects[item.spriteIndex];
        const dw = r.w * item.scale;
        if (dw < 4) continue;
        const dh = r.h * item.scale;
        ctx.globalAlpha = item.alpha;
        ctx.drawImage(atlas, r.x, r.y, r.w, r.h, item.sx - dw * 0.5, item.sy - dh * 0.5, dw, dh);
      }
      ctx.globalAlpha = 1;
    }

    drawMorphParticles(ctx, cx, cy, fov, baseDist, rotX, rotY, zoom, morphPhase, fadeAlpha) {
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const camOffset = baseDist / zoom;
      const box = this.portraitBox;
      const atlas = this.atlasCanvas;
      const rects = this.spriteRects;

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const x1 = p.gx * cosY - p.gz * sinY;
        const z1 = p.gx * sinY + p.gz * cosY;
        const y2 = p.gy * cosX - z1 * sinX;
        const z2 = p.gy * sinX + z1 * cosX;

        const camZ = camOffset + z2;
        if (camZ < 45) continue;

        const invZ = fov / camZ;
        const gsx = cx + x1 * invZ;
        const gsy = cy + y2 * invZ;
        const gScale = invZ * p.baseScale;

        const localT = clamp((morphPhase - p.delay) / (1 - p.delay), 0, 1);
        const e = easeInOutCubic(localT);

        const tsx = box.cx + p.tx;
        const tsy = box.cy + p.ty;
        const tScale = 0.21 + p.tBright * 0.12;

        const arc = Math.sin(e * Math.PI) * p.arcAmp * p.arcSign;
        const sx = lerp(gsx, tsx, e) + arc * 0.42;
        const sy = lerp(gsy, tsy, e) - Math.abs(arc) * 0.20;
        const scale = lerp(gScale, tScale, e);

        const r = rects[p.spriteIndex];
        const dw = r.w * scale;
        const alpha = lerp(p.baseAlpha, p.tBright * 0.7, e) * fadeAlpha;
        if (alpha < 0.025 || dw < 3) continue;
        const dh = r.h * scale;

        ctx.globalAlpha = alpha;
        ctx.drawImage(atlas, r.x, r.y, r.w, r.h, sx - dw * 0.5, sy - dh * 0.5, dw, dh);
      }
      ctx.globalAlpha = 1;
    }

    drawSwitchParticles(ctx, rawT, scatter) {
      const box = this.portraitBox;
      const e = easeInOutCubic(rawT);
      const fade = Math.sin(rawT * Math.PI) * 0.85 + 0.12;
      const atlas = this.atlasCanvas;
      const rects = this.spriteRects;

      for (let i = 0; i < this.particles.length; i += 2) {
        const p = this.particles[i];
        const angle = p.seed + rawT * 4.2;
        const sx = box.cx + lerp(p.sx, p.tx, e) + Math.cos(angle) * scatter * 100;
        const sy = box.cy + lerp(p.sy, p.ty, e) + Math.sin(angle) * scatter * 70;
        const r = rects[p.spriteIndex];
        const scale = 0.24 + scatter * 0.16;
        const dw = r.w * scale;
        const dh = r.h * scale;
        ctx.globalAlpha = clamp(fade * (0.35 + p.tBright * 0.65), 0.02, 0.9);
        ctx.drawImage(atlas, r.x, r.y, r.w, r.h, sx - dw * 0.5, sy - dh * 0.5, dw, dh);
      }
      ctx.globalAlpha = 1;
    }

    drawPortraitLayer(ctx, alpha, now, scaleBoost) {
      const processed = this.getCurrentProcessed();
      if (!processed) return;

      const box = this.portraitBox;
      const layer = this.getLayerForStyle(processed, this.portraitStyle);

      ctx.save();
      ctx.translate(box.cx, box.cy);
      const tiltScaleX = (1 - Math.abs(this.tiltY) * 0.10) * scaleBoost;
      const tiltScaleY = (1 - Math.abs(this.tiltX) * 0.07) * scaleBoost;
      ctx.transform(tiltScaleX, this.tiltX * 0.08, this.tiltY * 0.08, tiltScaleY, this.tiltY * 14, -this.tiltX * 11);
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(layer, -box.w * 0.5, -box.h * 0.5, box.w, box.h);

      if (!REDUCED_MOTION && alpha > 0.85 && processed.shimmerCells.length > 0) {
        if (now - this.lastShimmer > 125) {
          this.lastShimmer = now;
          this.shimmerStep++;
        }
        const scaleX = box.w / processed.outW;
        const scaleY = box.h / processed.outH;
        const cells = processed.shimmerCells;
        for (let i = 0; i < cells.length; i++) {
          const c = cells[i];
          const wave = Math.sin(c.seed + this.shimmerStep * 0.5);
          if (wave > 0.84) {
            const px = -box.w * 0.5 + c.x * scaleX;
            const py = -box.h * 0.5 + c.y * scaleY;
            ctx.fillStyle = `rgba(250, 236, 206, ${((wave - 0.84) * 3.6 * alpha).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(px, py, 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.restore();
    }

    drawAmbientPortraitWords(ctx, now) {
      if (REDUCED_MOTION) return;
      const box = this.portraitBox;
      const t = now * 0.00035;
      const atlas = this.atlasCanvas;
      const rects = this.spriteRects;
      for (let i = 0; i < 12; i++) {
        const p = this.particles[(i * 71) % this.particles.length];
        const angle = p.seed + t * (i % 2 === 0 ? 0.45 : -0.35);
        const rx = box.w * 0.56 + (i % 3) * 26;
        const ry = box.h * 0.52 + (i % 4) * 16;
        const x = box.cx + Math.cos(angle) * rx;
        const y = box.cy + Math.sin(angle) * ry;
        const r = rects[p.spriteIndex];
        const s = 0.24;
        ctx.globalAlpha = 0.12 + 0.06 * Math.sin(t * 2 + p.seed);
        ctx.drawImage(atlas, r.x, r.y, r.w, r.h, x - (r.w * s) * 0.5, y - (r.h * s) * 0.5, r.w * s, r.h * s);
      }
      ctx.globalAlpha = 1;
    }

    exportPostcard() {
      const processed = this.getCurrentProcessed();
      if (!processed) return null;

      const W = 1080;
      const H = 1350;
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const ctx = c.getContext("2d");

      const bg = ctx.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.45, H * 0.72);
      bg.addColorStop(0, "#121726");
      bg.addColorStop(0.55, "#0b0d14");
      bg.addColorStop(1, "#07080d");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      for (let i = 0; i < 120; i++) {
        const sx = Math.random() * W;
        const sy = Math.random() * H;
        const r = 0.7 + Math.random() * 1.3;
        ctx.fillStyle = `rgba(232, 236, 246, ${(0.18 + Math.random() * 0.48).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = "rgba(238, 240, 245, 0.12)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(48, 48, W - 96, H - 96);

      const layer = this.getLayerForStyle(processed, this.portraitStyle);
      const pw = 860;
      const ph = 924;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(layer, (W - pw) / 2, 108, pw, ph);

      ctx.textAlign = "center";
      ctx.fillStyle = "#eef0f5";
      ctx.font = `italic 500 54px "Cormorant Garamond", Georgia, serif`;
      ctx.fillText(this.config.finaleCaptionTitle || "Мен сені жақсы көремін", W / 2, 1136);

      ctx.fillStyle = "#a3a9b8";
      ctx.font = `400 24px "Manrope", sans-serif`;
      ctx.fillText(this.config.finaleCaptionSubtitle || "", W / 2, 1192);

      ctx.fillStyle = "#7a8296";
      ctx.font = `400 18px "IBM Plex Mono", monospace`;
      ctx.fillText(this.config.dateStamp || "31 · 12 · 2026", W / 2, 1258);

      return c.toDataURL("image/png");
    }
  }

  window.SkyField = SkyField;
  window.GalaxyStage = GalaxyStage;
})();
