/* ==========================================================================
   SWISS SHOWREEL 2026 — INTERACTIVE CONTROLLER (AUTO-ANIMATING + BEAT-SYNC)
   ========================================================================== */

(function () {
  'use strict';

  const audio = new window.ShowreelAudio();
  const videoLayer = new window.ShowreelVideoLayer(
    document.getElementById('reelBgVideo'),
    document.getElementById('reelBgCanvas'),
    () => audio.getEnergy(),
    () => audio.getSpectrumData()
  );

  const slides = Array.from(document.querySelectorAll('.reel-slide'));
  const dots = Array.from(document.querySelectorAll('.s-dot'));
  const slideCounterText = document.getElementById('slideCounterText');
  const reelTimerFill = document.getElementById('reelTimerFill');

  const playReelBtn = document.getElementById('playReelBtn');
  const playReelLabel = document.getElementById('playReelLabel');
  const trackSelect = document.getElementById('trackSelect');
  const customSongOption = document.getElementById('customSongOption');
  const loadSongBtn = document.getElementById('loadSongBtn');
  const customAudioInput = document.getElementById('customAudioInput');
  const customAudioEl = document.getElementById('customAudioEl');
  const musicNudgeBtn = document.getElementById('musicNudgeBtn');

  audio.attachCustomElement(customAudioEl);

  const startShowreelCta = document.getElementById('startShowreelCta');
  const replayShowreelBtn = document.getElementById('replayShowreelBtn');
  const prevSlideBtn = document.getElementById('prevSlideBtn');
  const nextSlideBtn = document.getElementById('nextSlideBtn');

  const audioFab = document.getElementById('audioFab');
  const iconMuted = audioFab.querySelector('.icon-muted');
  const iconSound = audioFab.querySelector('.icon-sound');

  const resumeDrawer = document.getElementById('resumeDrawer');
  const openDossierBtn = document.getElementById('openDossierBtn');
  const openDossierBottomBtn = document.getElementById('openDossierBottomBtn');
  const closeDossierBtn = document.getElementById('closeDossierBtn');
  const dossierBackdrop = document.getElementById('dossierBackdrop');
  const printDossierBtn = document.getElementById('printDossierBtn');
  const toastEl = document.getElementById('toast');

  let currentIdx = 0;
  let isAutoplay = true; // Starts animating immediately like a video reel
  let autoProgress = 0;
  const SLIDE_DURATION = 4.5;
  let wheelLock = false;
  let toastTimer = null;
  let userExplicitlyMuted = false;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-shown'), 2200);
  }

  function syncAudioIcon(playing) {
    audioFab.classList.toggle('is-live', playing);
    audioFab.setAttribute('aria-pressed', String(playing));
    iconMuted.hidden = playing;
    iconSound.hidden = !playing;
    musicNudgeBtn.classList.toggle('is-hidden', playing);
  }

  function syncAutoplayUi(playing) {
    isAutoplay = playing;
    playReelBtn.classList.toggle('is-playing', playing);
    playReelLabel.textContent = playing ? 'PAUSE REEL' : 'AUTOPLAY REEL';
    if (!playing) {
      autoProgress = 0;
      reelTimerFill.style.width = `${((currentIdx + 1) / slides.length) * 100}%`;
    }
  }

  function startMusicIfAllowed() {
    if (audio.isPlaying || userExplicitlyMuted) return false;
    const ok = audio.start();
    syncAudioIcon(ok);
    return ok;
  }

  audio.onStateChange((playing) => {
    syncAudioIcon(playing);
  });

  // Beat-synced CSS & Canvas visual pulse
  audio.onBeat((stepInBar) => {
    videoLayer.triggerBeat(stepInBar === 0);
    document.documentElement.style.setProperty('--beat-scale', stepInBar === 0 ? '1.34' : '1.2');
    setTimeout(() => {
      document.documentElement.style.setProperty('--beat-scale', '1');
    }, 110);
  });

  function goToSlide(index, playSfx = true) {
    const total = slides.length;
    const nextIdx = ((index % total) + total) % total;
    if (nextIdx === currentIdx) return;

    slides[currentIdx].classList.remove('is-active');
    dots[currentIdx].classList.remove('is-active');

    currentIdx = nextIdx;
    const activeSlide = slides[currentIdx];
    activeSlide.classList.add('is-active');
    dots[currentIdx].classList.add('is-active');

    const polarity = activeSlide.getAttribute('data-theme') || 'dark';
    document.documentElement.setAttribute('data-polarity', polarity);
    videoLayer.setPolarity(polarity);
    audio.setPolarity(polarity);

    if (playSfx && audio.ctx) {
      audio.playTransition(polarity);
    }

    slideCounterText.textContent = `${String(currentIdx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    autoProgress = 0;
    if (!isAutoplay) {
      reelTimerFill.style.width = `${((currentIdx + 1) / total) * 100}%`;
    }
  }

  // Unlock music cleanly on first valid click/keydown gesture (works across desktop & mobile)
  function handleFirstGesture(e) {
    if (e.target && e.target.closest && e.target.closest('#audioFab')) return;
    const started = startMusicIfAllowed();
    if (started) {
      window.removeEventListener('click', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    }
  }
  window.addEventListener('click', handleFirstGesture);
  window.addEventListener('keydown', handleFirstGesture);

  // Navigation Events
  prevSlideBtn.addEventListener('click', () => goToSlide(currentIdx - 1));
  nextSlideBtn.addEventListener('click', () => goToSlide(currentIdx + 1));

  document.querySelectorAll('[data-goto]').forEach((el) => {
    el.addEventListener('click', () => {
      goToSlide(Number(el.getAttribute('data-goto')));
    });
  });

  // Autoplay + Music Track Controls
  playReelBtn.addEventListener('click', () => {
    const next = !isAutoplay;
    syncAutoplayUi(next);
    if (next) startMusicIfAllowed();
    showToast(next ? 'Showreel Playing' : 'Showreel Paused');
  });

  trackSelect.addEventListener('change', () => {
    audio.setTrack(trackSelect.value);
    if (!audio.isPlaying) {
      userExplicitlyMuted = false;
      syncAudioIcon(audio.start());
    }
    showToast(`Track: ${trackSelect.options[trackSelect.selectedIndex].text}`);
  });

  function activateCustomSong(name) {
    customSongOption.hidden = false;
    customSongOption.textContent = name;
    trackSelect.value = 'custom-song';
    userExplicitlyMuted = false;
    syncAudioIcon(audio.start());
    showToast(`Playing: ${name}`);
  }

  loadSongBtn.addEventListener('click', () => {
    customAudioInput.click();
  });

  customAudioInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const name = audio.loadCustomFile(file);
    if (name) activateCustomSong(name);
  });

  // Drag & drop any MP3/WAV/M4A directly onto the Showreel
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file && file.type.startsWith('audio/')) {
      const name = audio.loadCustomFile(file);
      if (name) activateCustomSong(name);
    }
  });

  // Default track "It's My Life (MP3)" is preloaded via <audio src="its-my-life.mp3">

  musicNudgeBtn.addEventListener('click', () => {
    userExplicitlyMuted = false;
    syncAudioIcon(audio.start());
    showToast('Music Active');
  });

  startShowreelCta.addEventListener('click', () => {
    userExplicitlyMuted = false;
    syncAudioIcon(audio.start());
    syncAutoplayUi(true);
    goToSlide(1);
    showToast('Showreel & Music Started');
  });

  replayShowreelBtn.addEventListener('click', () => {
    userExplicitlyMuted = false;
    goToSlide(0);
    syncAutoplayUi(true);
    if (!audio.isPlaying) syncAudioIcon(audio.start());
  });

  audioFab.addEventListener('click', () => {
    const playing = audio.toggle();
    userExplicitlyMuted = !playing;
    syncAudioIcon(playing);
    showToast(playing ? 'Music On' : 'Music Muted');
  });

  // Keyboard Navigation
  document.addEventListener('keydown', (e) => {
    if (resumeDrawer.classList.contains('is-open')) {
      if (e.key === 'Escape') toggleDossier(false);
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') {
      e.preventDefault();
      goToSlide(currentIdx + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      goToSlide(currentIdx - 1);
    } else if (e.key === ' ') {
      e.preventDefault();
      syncAutoplayUi(!isAutoplay);
    }
  });

  // Wheel Navigation
  window.addEventListener(
    'wheel',
    (e) => {
      if (resumeDrawer.classList.contains('is-open')) return;
      if (wheelLock || Math.abs(e.deltaY) < 24) return;
      wheelLock = true;
      if (e.deltaY > 0) goToSlide(currentIdx + 1);
      else goToSlide(currentIdx - 1);
      setTimeout(() => {
        wheelLock = false;
      }, 650);
    },
    { passive: true }
  );

  // Touch Swipe Navigation
  let touchStartY = 0;
  let touchStartX = 0;
  window.addEventListener(
    'touchstart',
    (e) => {
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
    },
    { passive: true }
  );

  window.addEventListener(
    'touchend',
    (e) => {
      if (resumeDrawer.classList.contains('is-open')) return;
      const dy = touchStartY - e.changedTouches[0].clientY;
      const dx = touchStartX - e.changedTouches[0].clientX;
      if (Math.abs(dy) > 48 && Math.abs(dy) > Math.abs(dx)) {
        goToSlide(dy > 0 ? currentIdx + 1 : currentIdx - 1);
      } else if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
        goToSlide(dx > 0 ? currentIdx + 1 : currentIdx - 1);
      }
    },
    { passive: true }
  );

  // Dossier Drawer
  function toggleDossier(open) {
    resumeDrawer.classList.toggle('is-open', open);
    resumeDrawer.setAttribute('aria-hidden', String(!open));
    if (open && isAutoplay) syncAutoplayUi(false);
  }

  openDossierBtn.addEventListener('click', () => toggleDossier(true));
  openDossierBottomBtn.addEventListener('click', () => toggleDossier(true));
  closeDossierBtn.addEventListener('click', () => toggleDossier(false));
  dossierBackdrop.addEventListener('click', () => toggleDossier(false));
  printDossierBtn.addEventListener('click', () => window.print());

  // Copy Contact Triggers
  document.querySelectorAll('.copy-trigger').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const val = btn.getAttribute('data-copy');
      try {
        await navigator.clipboard.writeText(val);
        showToast(`Copied: ${val}`);
      } catch (_e) {
        showToast(val);
      }
    });
  });

  // Master Frame Loop
  let lastNow = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;

    videoLayer.renderFrame(dt);

    if (isAutoplay && !resumeDrawer.classList.contains('is-open')) {
      autoProgress += dt;
      const pct = Math.min(100, (autoProgress / SLIDE_DURATION) * 100);
      reelTimerFill.style.width = `${pct}%`;
      if (autoProgress >= SLIDE_DURATION) {
        goToSlide(currentIdx + 1);
      }
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
