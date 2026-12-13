window.GameAudio = (function () {
  let ctx = null;
  let enabled = true;
  let engineOsc1 = null;
  let engineOsc2 = null;
  let engineGain = null;
  let lastBirdTime = 0;

  function init() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();

    engineGain = ctx.createGain();
    engineGain.gain.value = 0;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 190;

    engineOsc1 = ctx.createOscillator();
    engineOsc1.type = 'sawtooth';
    engineOsc1.frequency.value = 34;

    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'triangle';
    engineOsc2.frequency.value = 68;

    engineOsc1.connect(filter);
    engineOsc2.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);

    engineOsc1.start();
    engineOsc2.start();
  }

  function toggle() {
    enabled = !enabled;
    if (!enabled && engineGain && ctx) {
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    }
    return enabled;
  }

  function setMuted(muted) {
    enabled = !muted;
    if (!enabled && engineGain && ctx) {
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    }
  }

  function playClick(freq, duration) {
    if (!enabled) return;
    init();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq || 520, now);
    osc.frequency.exponentialRampToValueAtTime((freq || 520) * 0.65, now + (duration || 0.08));
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (duration || 0.08));
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (duration || 0.08));
  }

  function playHandbrakeSound(isPulling) {
    if (!enabled) return;
    init();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (isPulling) {
      // Som realista de catraca do freio de mão subindo ("tec-tec-tec-tec-trec!")
      const teeth = 7;
      for (let i = 0; i < teeth; i++) {
        const t = now + i * 0.036;
        const clickOsc = ctx.createOscillator();
        const clickGain = ctx.createGain();
        clickOsc.type = 'square';
        const baseF = 1650 + i * 115;
        clickOsc.frequency.setValueAtTime(baseF, t);
        clickOsc.frequency.exponentialRampToValueAtTime(520, t + 0.022);

        clickGain.gain.setValueAtTime(0.001, t);
        clickGain.gain.linearRampToValueAtTime(0.15, t + 0.002);
        clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.025);

        clickOsc.connect(clickGain);
        clickGain.connect(ctx.destination);
        clickOsc.start(t);
        clickOsc.stop(t + 0.028);

        const bodyOsc = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(340 + i * 25, t);
        bodyOsc.frequency.exponentialRampToValueAtTime(140, t + 0.028);

        bodyGain.gain.setValueAtTime(0.11, t);
        bodyGain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);

        bodyOsc.connect(bodyGain);
        bodyGain.connect(ctx.destination);
        bodyOsc.start(t);
        bodyOsc.stop(t + 0.032);
      }

      // Trava final firme no topo do curso
      const lockT = now + teeth * 0.036;
      const lockOsc = ctx.createOscillator();
      const lockGain = ctx.createGain();
      lockOsc.type = 'sawtooth';
      lockOsc.frequency.setValueAtTime(420, lockT);
      lockOsc.frequency.exponentialRampToValueAtTime(110, lockT + 0.065);
      lockGain.gain.setValueAtTime(0.18, lockT);
      lockGain.gain.exponentialRampToValueAtTime(0.001, lockT + 0.07);
      lockOsc.connect(lockGain);
      lockGain.connect(ctx.destination);
      lockOsc.start(lockT);
      lockOsc.stop(lockT + 0.075);
    } else {
      // Som realista de apertar o botão da ponta e abaixar a alavanca
      const btnOsc = ctx.createOscillator();
      const btnGain = ctx.createGain();
      btnOsc.type = 'triangle';
      btnOsc.frequency.setValueAtTime(1950, now);
      btnOsc.frequency.exponentialRampToValueAtTime(780, now + 0.035);
      btnGain.gain.setValueAtTime(0.14, now);
      btnGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      btnOsc.connect(btnGain);
      btnGain.connect(ctx.destination);
      btnOsc.start(now);
      btnOsc.stop(now + 0.045);

      const dropOsc = ctx.createOscillator();
      const dropGain = ctx.createGain();
      dropOsc.type = 'sawtooth';
      dropOsc.frequency.setValueAtTime(260, now + 0.045);
      dropOsc.frequency.exponentialRampToValueAtTime(85, now + 0.16);
      dropGain.gain.setValueAtTime(0.001, now + 0.045);
      dropGain.gain.linearRampToValueAtTime(0.16, now + 0.06);
      dropGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      dropOsc.connect(dropGain);
      dropGain.connect(ctx.destination);
      dropOsc.start(now + 0.045);
      dropOsc.stop(now + 0.18);
    }
  }

  function playDoorSound(isOpen) {
    if (!enabled) return;
    init();
    if (!ctx) return;
    const now = ctx.currentTime;

    const latchOsc = ctx.createOscillator();
    const latchGain = ctx.createGain();
    latchOsc.type = 'square';
    latchOsc.frequency.setValueAtTime(isOpen ? 420 : 280, now);
    latchOsc.frequency.exponentialRampToValueAtTime(isOpen ? 190 : 95, now + 0.07);
    latchGain.gain.setValueAtTime(0.12, now);
    latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    latchOsc.connect(latchGain);
    latchGain.connect(ctx.destination);
    latchOsc.start(now);
    latchOsc.stop(now + 0.08);

    const creakOsc = ctx.createOscillator();
    const creakGain = ctx.createGain();
    creakOsc.type = 'sawtooth';
    const startF = isOpen ? 150 : 210;
    const endF = isOpen ? 235 : 115;
    creakOsc.frequency.setValueAtTime(startF, now + 0.04);
    creakOsc.frequency.linearRampToValueAtTime(endF, now + 0.24);
    creakGain.gain.setValueAtTime(0.001, now + 0.04);
    creakGain.gain.linearRampToValueAtTime(0.055, now + 0.08);
    creakGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    creakOsc.connect(creakGain);
    creakGain.connect(ctx.destination);
    creakOsc.start(now + 0.04);
    creakOsc.stop(now + 0.27);
  }

  function playWindowSound(isOpen) {
    if (!enabled) return;
    init();
    if (!ctx) return;
    const now = ctx.currentTime;

    const latchOsc = ctx.createOscillator();
    const latchGain = ctx.createGain();
    latchOsc.type = 'triangle';
    latchOsc.frequency.setValueAtTime(isOpen ? 780 : 620, now);
    latchOsc.frequency.exponentialRampToValueAtTime(isOpen ? 460 : 310, now + 0.06);
    latchGain.gain.setValueAtTime(0.10, now);
    latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    latchOsc.connect(latchGain);
    latchGain.connect(ctx.destination);
    latchOsc.start(now);
    latchOsc.stop(now + 0.07);

    const slideOsc = ctx.createOscillator();
    const slideGain = ctx.createGain();
    slideOsc.type = 'sine';
    slideOsc.frequency.setValueAtTime(isOpen ? 240 : 320, now + 0.03);
    slideOsc.frequency.linearRampToValueAtTime(isOpen ? 360 : 180, now + 0.20);
    slideGain.gain.setValueAtTime(0.001, now + 0.03);
    slideGain.gain.linearRampToValueAtTime(0.045, now + 0.07);
    slideGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    slideOsc.connect(slideGain);
    slideGain.connect(ctx.destination);
    slideOsc.start(now + 0.03);
    slideOsc.stop(now + 0.23);
  }

  function playStarter() {
    if (!enabled) return;
    init();
    if (!ctx) return;
    const now = ctx.currentTime;

    const clackOsc = ctx.createOscillator();
    const clackGain = ctx.createGain();
    clackOsc.type = 'square';
    clackOsc.frequency.setValueAtTime(1150, now);
    clackOsc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
    clackGain.gain.setValueAtTime(0.18, now);
    clackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    clackOsc.connect(clackGain);
    clackGain.connect(ctx.destination);
    clackOsc.start(now);
    clackOsc.stop(now + 0.055);

    const crankPulses = 5;
    const step = 0.135;
    for (let i = 0; i < crankPulses; i++) {
      const t = now + 0.04 + i * step;

      const gearOsc = ctx.createOscillator();
      const gearGain = ctx.createGain();
      gearOsc.type = 'sawtooth';
      const baseGear = 260 + i * 24;
      gearOsc.frequency.setValueAtTime(baseGear, t);
      gearOsc.frequency.linearRampToValueAtTime(baseGear * 1.32, t + 0.065);
      gearOsc.frequency.linearRampToValueAtTime(baseGear * 0.88, t + 0.12);

      gearGain.gain.setValueAtTime(0.001, t);
      gearGain.gain.linearRampToValueAtTime(0.11, t + 0.025);
      gearGain.gain.exponentialRampToValueAtTime(0.002, t + 0.125);

      gearOsc.connect(gearGain);
      gearGain.connect(ctx.destination);
      gearOsc.start(t);
      gearOsc.stop(t + 0.13);

      const compOsc = ctx.createOscillator();
      const compGain = ctx.createGain();
      compOsc.type = 'triangle';
      compOsc.frequency.setValueAtTime(75 + i * 7, t);
      compOsc.frequency.exponentialRampToValueAtTime(46, t + 0.11);

      compGain.gain.setValueAtTime(0.001, t);
      compGain.gain.linearRampToValueAtTime(0.15, t + 0.03);
      compGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

      compOsc.connect(compGain);
      compGain.connect(ctx.destination);
      compOsc.start(t);
      compOsc.stop(t + 0.125);
    }
  }

  function playMotoMount() {
    playClick(380, 0.09);
  }

  function playBirdChirp() {
    if (!enabled || !ctx) return;
    const now = ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < notes; i++) {
      const t = now + i * 0.11;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const base = 2400 + Math.random() * 900;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.28, t + 0.05);
      osc.frequency.exponentialRampToValueAtTime(base * 0.88, t + 0.09);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.028, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.10);
    }
  }

  function updateAmbient(px, pz, isDriving) {
    const G = window.Game;
    if (!enabled || !ctx || !engineGain) return;

    if (G && G.mode === 'moto') {
      const speedKmh = Math.abs(G.motoSpeed || 0) * 3.6;
      const wheelieBoost = (G.motoWheelie || 0) > 0.12 ? 18 : 0;
      const freq = 42 + (speedKmh / 120) * 115 + wheelieBoost;
      engineOsc1.frequency.setTargetAtTime(freq, ctx.currentTime, 0.05);
      engineOsc2.frequency.setTargetAtTime(freq * 2.0, ctx.currentTime, 0.05);
      engineGain.gain.setTargetAtTime(0.11, ctx.currentTime, 0.06);
      return;
    }

    const canRun = G && G.ignition === 2 && (typeof G.canEngineStart === 'function' ? G.canEngineStart() : true);
    if (canRun) {
      const rpm = Math.max(900, G.rpm || 950);
      const baseFreq = 26 + (rpm / 6500) * 84;
      engineOsc1.frequency.setTargetAtTime(baseFreq, ctx.currentTime, 0.06);
      engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, ctx.currentTime, 0.06);
      engineGain.gain.setTargetAtTime(isDriving ? 0.13 : 0.075, ctx.currentTime, 0.08);
    } else {
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    }

    const nowMs = performance.now();
    if (px > -3600 && nowMs - lastBirdTime > 5200 + Math.random() * 6500) {
      lastBirdTime = nowMs;
      playBirdChirp();
    }
  }

  return {
    init,
    toggle,
    setMuted,
    playClick,
    playHandbrakeSound,
    playDoorSound,
    playWindowSound,
    playStarter,
    playMotoMount,
    updateAmbient,
    updateEngineSound: function () {
      const G = window.Game;
      if (!G) return;
      const px = G.mode === 'drive' && G.carGroup ? G.carGroup.position.x : (G.player ? G.player.x : 0);
      const pz = G.mode === 'drive' && G.carGroup ? G.carGroup.position.z : (G.player ? G.player.z : 0);
      updateAmbient(px, pz, G.mode === 'drive');
    }
  };
})();
