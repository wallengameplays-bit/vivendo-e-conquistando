window.GameAudio = (function () {
  let ctx = null;
  let enabled = false;
  let engineOsc = null;
  let engineSubOsc = null;
  let engineFilter = null;
  let engineGain = null;
  let initialized = false;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function setupEngineNodes() {
    if (initialized || !ctx) return;
    initialized = true;

    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 34;

    engineSubOsc = ctx.createOscillator();
    engineSubOsc.type = 'triangle';
    engineSubOsc.frequency.value = 17;

    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 140;
    engineFilter.Q.value = 3.2;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0001;

    engineOsc.connect(engineFilter);
    engineSubOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);

    engineOsc.start();
    engineSubOsc.start();
  }

  function init() {
    const c = ensureContext();
    if (!c) return;
    enabled = true;
    setupEngineNodes();
    const btn = document.getElementById('btn-sound') || document.getElementById('btn-audio');
    if (btn) btn.textContent = '🔊';
  }

  function toggle() {
    if (!enabled) {
      init();
      return true;
    }
    enabled = false;
    if (engineGain && ctx) {
      engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
    }
    return false;
  }

  function isEnabled() {
    return enabled;
  }

  function playClick(freq = 750, duration = 0.05) {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.65), now + duration);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  function playDoorSound(isOpen) {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;

    const latchOsc = c.createOscillator();
    const latchGain = c.createGain();
    latchOsc.type = 'square';
    latchOsc.frequency.setValueAtTime(isOpen ? 310 : 230, now);
    latchOsc.frequency.exponentialRampToValueAtTime(110, now + 0.045);
    latchGain.gain.setValueAtTime(0.07, now);
    latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    latchOsc.connect(latchGain);
    latchGain.connect(c.destination);
    latchOsc.start(now);
    latchOsc.stop(now + 0.055);

    const bodyOsc = c.createOscillator();
    const bodyFilter = c.createBiquadFilter();
    const bodyGain = c.createGain();
    bodyOsc.type = 'triangle';
    if (isOpen) {
      bodyOsc.frequency.setValueAtTime(125, now + 0.02);
      bodyOsc.frequency.exponentialRampToValueAtTime(185, now + 0.16);
    } else {
      bodyOsc.frequency.setValueAtTime(170, now + 0.02);
      bodyOsc.frequency.exponentialRampToValueAtTime(82, now + 0.15);
    }
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.setValueAtTime(420, now);
    bodyGain.gain.setValueAtTime(0.16, now + 0.02);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    bodyOsc.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(c.destination);
    bodyOsc.start(now + 0.02);
    bodyOsc.stop(now + 0.19);
  }

  function playWindowSound(isOpen) {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;

    const slideOsc = c.createOscillator();
    const slideGain = c.createGain();
    slideOsc.type = 'sine';
    if (isOpen) {
      slideOsc.frequency.setValueAtTime(340, now);
      slideOsc.frequency.exponentialRampToValueAtTime(590, now + 0.13);
    } else {
      slideOsc.frequency.setValueAtTime(540, now);
      slideOsc.frequency.exponentialRampToValueAtTime(290, now + 0.12);
    }
    slideGain.gain.setValueAtTime(0.09, now);
    slideGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    slideOsc.connect(slideGain);
    slideGain.connect(c.destination);
    slideOsc.start(now);
    slideOsc.stop(now + 0.15);

    const catchOsc = c.createOscillator();
    const catchGain = c.createGain();
    catchOsc.type = 'triangle';
    catchOsc.frequency.setValueAtTime(isOpen ? 780 : 620, now + 0.07);
    catchOsc.frequency.exponentialRampToValueAtTime(320, now + 0.12);
    catchGain.gain.setValueAtTime(0.08, now + 0.07);
    catchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    catchOsc.connect(catchGain);
    catchGain.connect(c.destination);
    catchOsc.start(now + 0.07);
    catchOsc.stop(now + 0.14);
  }

  function playMotoMount() {
    if (!enabled) return;
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(165, now + 0.12);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  function playStarter() {
    if (!enabled) init();
    const c = ensureContext();
    if (!c || !enabled) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.linearRampToValueAtTime(175, now + 0.18);
    osc.frequency.linearRampToValueAtTime(135, now + 0.34);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.40);
  }

  function updateEngine(running, rpm, throttle, inCar) {
    if (!enabled || !ctx || !engineGain || !engineOsc || !engineSubOsc || !engineFilter) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    const now = ctx.currentTime;
    if (!running || rpm < 200) {
      engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
      return;
    }

    const normRpm = Math.max(0, Math.min(1, (rpm - 800) / 5700));
    const baseFreq = 26 + normRpm * 92;
    engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.04);
    engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);

    const cutoff = 110 + normRpm * 420 + (throttle ? 140 : 0);
    engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);

    const vol = (inCar ? 0.14 : 0.08) + normRpm * 0.08 + (throttle ? 0.04 : 0);
    engineGain.gain.setTargetAtTime(vol, now, 0.06);
  }

  function updateMotoSound(active, speedAbs, throttle, wheelieAngle) {
    if (!enabled || !ctx || !engineGain || !engineOsc || !engineSubOsc || !engineFilter) return;
    const now = ctx.currentTime;
    if (!active) return;

    const normSpeed = Math.max(0, Math.min(1, (speedAbs || 0) / 30));
    const wheelieBoost = Math.min(0.25, (wheelieAngle || 0) * 0.45);
    const baseFreq = 48 + normSpeed * 135 + (throttle ? 34 : 0) + wheelieBoost * 65;

    engineOsc.type = 'sawtooth';
    engineSubOsc.type = 'square';
    engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.04);
    engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);

    const cutoff = 180 + normSpeed * 680 + (throttle ? 240 : 0);
    engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);

    const vol = 0.09 + normSpeed * 0.09 + (throttle ? 0.05 : 0);
    engineGain.gain.setTargetAtTime(vol, now, 0.06);
  }

  function updateAmbient(posX, posZ, inCar) {
    const G = window.Game;
    if (!G) return;
    if (G.mode === 'moto' && (G.motoFuel || 0) > 0.2) {
      updateMotoSound(true, Math.abs(G.motoSpeed || 0), !!G.input.gas, G.motoWheelie || 0);
      return;
    }
    const running = (G.ignition >= 2 && (G.rpm || 0) > 250);
    const throttle = (G.mode === 'drive' && !!G.input.gas);
    updateEngine(running, G.rpm || 0, throttle, inCar);
  }

  return {
    init,
    toggle,
    isEnabled,
    playClick,
    playDoorSound,
    playWindowSound,
    playMotoMount,
    playStarter,
    updateEngine,
    updateMotoSound,
    updateAmbient
  };
})();
