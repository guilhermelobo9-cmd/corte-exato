(function () {
  window.CorteExato = window.CorteExato || {};

  let ctx = null;
  let enabled = true;
  let vibrateEnabled = true;

  // Escala pentatônica brilhante para combos crescentes
  const PENTATONIC = [
    523.25, // C5
    587.33, // D5
    659.25, // E5
    783.99, // G5
    880.0,  // A5
    1046.5, // C6
    1174.66,// D6
    1318.51,// E6
    1567.98,// G6
  ];

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function setConfig(soundOn, vibOn) {
    enabled = !!soundOn;
    vibrateEnabled = !!vibOn;
  }

  function vibrate(pattern) {
    if (!vibrateEnabled) return;
    const nat = window.CorteExato.native;
    if (nat) {
      if (Array.isArray(pattern)) {
        const total = pattern.reduce((a, b) => a + b, 0);
        if (nat.hapticNotification(total >= 100 ? 'WARNING' : 'SUCCESS')) return;
      } else if (nat.hapticImpact(pattern >= 24 ? 'MEDIUM' : 'LIGHT')) {
        return;
      }
    }
    if (navigator && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignora
      }
    }
  }

  function playTone(freq, duration, type = 'sine', gainPeak = 0.14, delay = 0, slideTo = null) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseSlice(duration = 0.14, pitch = 1800) {
    const c = ensureContext();
    if (!c) return;
    const bufferSize = Math.floor(c.sampleRate * duration);
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = c.createBufferSource();
    src.buffer = buffer;

    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.6;
    filter.frequency.setValueAtTime(pitch * 0.6, c.currentTime);
    filter.frequency.exponentialRampToValueAtTime(pitch * 1.9, c.currentTime + duration);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.18, c.currentTime + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start();
  }

  function click() {
    playTone(540, 0.05, 'triangle', 0.07, 0, 720);
  }

  function sliceWhoosh() {
    playNoiseSlice(0.11, 2100);
  }

  function sliceGood(combo = 0) {
    playNoiseSlice(0.12, 1600);
    const note = PENTATONIC[Math.min(combo, PENTATONIC.length - 1)];
    playTone(note * 0.5, 0.16, 'triangle', 0.12, 0.02);
    playTone(note, 0.18, 'sine', 0.1, 0.03);
    vibrate(14);
  }

  function sliceGreat(combo = 0) {
    playNoiseSlice(0.14, 2200);
    const idx = Math.min(combo, PENTATONIC.length - 2);
    const n1 = PENTATONIC[idx];
    const n2 = PENTATONIC[Math.min(idx + 2, PENTATONIC.length - 1)];
    playTone(n1, 0.24, 'triangle', 0.13, 0.01);
    playTone(n2, 0.28, 'sine', 0.12, 0.06);
    vibrate([16, 20, 12]);
  }

  function slicePerfect(combo = 0, legendary = false) {
    playNoiseSlice(0.16, 2800);
    const base = PENTATONIC[Math.min(combo, PENTATONIC.length - 3)];
    playTone(base, 0.42, 'triangle', 0.15, 0.01);
    playTone(base * 1.25, 0.46, 'sine', 0.12, 0.05);
    playTone(base * 1.5, 0.52, 'sine', 0.12, 0.10);
    if (legendary) {
      playTone(base * 2, 0.65, 'sine', 0.11, 0.15);
      vibrate([22, 24, 28, 24, 42]);
    } else {
      vibrate([20, 22, 32]);
    }
  }

  function sliceMiss() {
    playNoiseSlice(0.15, 520);
    playTone(190, 0.24, 'sawtooth', 0.1, 0.0, 95);
    playTone(135, 0.28, 'triangle', 0.14, 0.02, 70);
    vibrate([45, 30, 60]);
  }

  function newRecord() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      playTone(n, 0.34, 'triangle', 0.13, i * 0.075);
    });
    vibrate([20, 25, 20, 25, 50]);
  }

  function spawnPop() {
    playTone(300, 0.08, 'sine', 0.045, 0, 480);
  }

  function gameOver() {
    const notes = [392.0, 349.23, 293.66, 220.0];
    notes.forEach((n, i) => {
      playTone(n, 0.26, 'triangle', 0.11, i * 0.09);
    });
  }

  function dailyComplete() {
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((n, i) => {
      playTone(n, 0.38, 'triangle', 0.13, i * 0.08);
    });
  }

  window.CorteExato.audio = {
    unlock: ensureContext,
    setConfig,
    click,
    sliceWhoosh,
    sliceGood,
    sliceGreat,
    slicePerfect,
    sliceMiss,
    newRecord,
    spawnPop,
    gameOver,
    dailyComplete,
    vibrate,
  };
})();
