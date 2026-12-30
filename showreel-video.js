/* ==========================================================================
   SWISS SHOWREEL MOTION VIDEO LAYER (BEAT-SYNCED)
   - Architectural dot-grid, kinetic orbital rings, beat-reactive shockwaves
   - Subtle minimalist audio spectrum line integrated cleanly at lower edge
   - Streams into HTML5 <video id="reelBgVideo"> via captureStream()
   ========================================================================== */

(function (global) {
  'use strict';

  class ShowreelVideoLayer {
    constructor(videoEl, canvasEl, getEnergy, getSpectrum) {
      this.videoEl = videoEl;
      this.canvas = canvasEl;
      this.ctx = canvasEl.getContext('2d');
      this.getEnergy = getEnergy || (() => 0.08);
      this.getSpectrum = getSpectrum || (() => new Uint8Array(32));
      this.polarity = 'dark';
      this.time = 0;
      this.beatKick = 0;
      this.shockwaves = [];
      this.mouse = { x: 0.5, y: 0.5 };
      this.streamAttached = false;

      this.resize();
      window.addEventListener('resize', () => this.resize());
      window.addEventListener('mousemove', (e) => {
        this.mouse.x = e.clientX / Math.max(1, window.innerWidth);
        this.mouse.y = e.clientY / Math.max(1, window.innerHeight);
      });
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.canvas.width = Math.max(640, Math.floor(window.innerWidth * 0.75 * dpr));
      this.canvas.height = Math.max(360, Math.floor(window.innerHeight * 0.75 * dpr));
      if (!this.streamAttached && typeof this.canvas.captureStream === 'function') {
        try {
          this.videoEl.srcObject = this.canvas.captureStream(30);
          const p = this.videoEl.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
          this.streamAttached = true;
        } catch (_e) {}
      }
    }

    setPolarity(polarity) {
      this.polarity = polarity === 'light' ? 'light' : 'dark';
      this.triggerBeat(true);
    }

    triggerBeat(strong = false) {
      this.beatKick = strong ? 1.0 : 0.7;
      const w = this.canvas.width;
      const h = this.canvas.height;
      this.shockwaves.push({
        x: w * (0.68 + (this.mouse.x - 0.5) * 0.08),
        y: h * (0.46 + (this.mouse.y - 0.5) * 0.08),
        r: Math.min(w, h) * 0.1,
        maxR: Math.min(w, h) * (strong ? 0.58 : 0.42),
        alpha: strong ? 0.36 : 0.22
      });
    }

    renderFrame(dt) {
      const { ctx, canvas } = this;
      const w = canvas.width;
      const h = canvas.height;
      const energy = this.getEnergy();
      const spectrum = this.getSpectrum();
      this.beatKick = Math.max(0, this.beatKick - dt * 3.2);
      this.time += dt * (1 + energy * 0.9);

      const isLight = this.polarity === 'light';
      ctx.fillStyle = isLight ? '#ebebea' : '#0b0b0c';
      ctx.fillRect(0, 0, w, h);

      // Architectural dot matrix
      const step = 46;
      ctx.fillStyle = isLight ? 'rgba(18, 18, 19, 0.09)' : 'rgba(255, 255, 255, 0.065)';
      for (let x = step; x < w; x += step) {
        for (let y = step; y < h; y += step) {
          ctx.fillRect(x, y, 1.5, 1.5);
        }
      }

      // Orbiting Swiss crosshair & beat-reactive rings
      const cx = w * (0.68 + (this.mouse.x - 0.5) * 0.08);
      const cy = h * (0.46 + (this.mouse.y - 0.5) * 0.08);
      const baseR = Math.min(w, h) * (0.15 + energy * 0.08 + this.beatKick * 0.04);

      ctx.strokeStyle = isLight ? 'rgba(255, 68, 26, 0.18)' : 'rgba(255, 68, 26, 0.28)';
      ctx.lineWidth = 1.2;

      ctx.beginPath();
      ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.setLineDash([8, 10]);
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.48, this.time * 0.35, this.time * 0.35 + Math.PI * 1.6);
      ctx.stroke();
      ctx.restore();

      // Expanding beat shockwaves
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.r += dt * 240;
        sw.alpha -= dt * 0.38;
        if (sw.alpha <= 0 || sw.r >= sw.maxR) {
          this.shockwaves.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(255, 68, 26, ${sw.alpha})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Sweeping editorial hairlines
      const sweepY = h * (0.34 + Math.sin(this.time * 0.45) * 0.12);
      ctx.strokeStyle = isLight ? 'rgba(18, 18, 19, 0.055)' : 'rgba(255, 255, 255, 0.045)';
      ctx.beginPath();
      ctx.moveTo(0, sweepY);
      ctx.lineTo(w, sweepY);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();

      // Subtle minimalist bottom-center audio waveform bars
      const bars = 28;
      const totalBarW = bars * 10;
      const startX = (w - totalBarW) * 0.5;
      const baseY = h - 42;
      for (let i = 0; i < bars; i++) {
        const raw = spectrum[i % spectrum.length] || 0;
        const idle = 4 + Math.sin(this.time * 3 + i * 0.45) * 3;
        const bh = Math.max(idle, (raw / 255) * 36);
        ctx.fillStyle = i % 4 === 0
          ? 'rgba(255, 68, 26, 0.55)'
          : (isLight ? 'rgba(18, 18, 19, 0.16)' : 'rgba(255, 255, 255, 0.18)');
        ctx.fillRect(startX + i * 10, baseY - bh, 3.5, bh);
      }
    }
  }

  global.ShowreelVideoLayer = ShowreelVideoLayer;
})(window);
