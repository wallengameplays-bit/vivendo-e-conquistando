window.GameAudio = (function () {
  let ctx = null;
  let enabled = true;
  let lastBirdTime = 0;
  let birdMasterGain = null;
  let sharedNoiseBuffer = null;

  let engineMasterGain = null;
  let engineLowFilter = null;
  let engineExhaustBand = null;
  let engineNoiseGain = null;
  let engineNoiseFilter = null;
  let oscPulse = null;
  let oscCore1 = null;
  let oscCore2 = null;
  let oscIntake = null;
  let turboWhistleOsc = null;
  let turboWhistleGain = null;

  // Áudios reais do Barão 76 (MP3 em www/audio/)
  const baraoBuffers = { idle: null, high: null, starter: null };
  let baraoLoading = false;
  let baraoIdleSrc = null;
  let baraoHighSrc = null;
  let baraoIdleGain = null;
  let baraoHighGain = null;
  let baraoStarted = false;

  function loadBaraoBuffers() {
    if (!ctx || baraoLoading) return;
    baraoLoading = true;
    const files = [
      ['idle', 'audio/motor_lenta_barao.mp3'],
      ['high', 'audio/motor_alto_barao.mp3'],
      ['starter', 'audio/partida_barao.mp3']
    ];
    files.forEach(([key, url]) => {
      fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((arr) => (arr && ctx ? ctx.decodeAudioData(arr) : null))
        .then((buf) => {
          if (buf) baraoBuffers[key] = buf;
          ensureBaraoLoops();
        })
        .catch(() => {});
    });
  }

  function ensureBaraoLoops() {
    if (!ctx || baraoStarted || !baraoBuffers.idle || !baraoBuffers.high) return;
    baraoStarted = true;

    baraoIdleGain = ctx.createGain();
    baraoIdleGain.gain.value = 0;
    baraoIdleGain.connect(ctx.destination);

    baraoHighGain = ctx.createGain();
    baraoHighGain.gain.value = 0;
    baraoHighGain.connect(ctx.destination);

    baraoIdleSrc = ctx.createBufferSource();
    baraoIdleSrc.buffer = baraoBuffers.idle;
    baraoIdleSrc.loop = true;
    baraoIdleSrc.connect(baraoIdleGain);
    baraoIdleSrc.start(0);

    baraoHighSrc = ctx.createBufferSource();
    baraoHighSrc.buffer = baraoBuffers.high;
    baraoHighSrc.loop = true;
    baraoHighSrc.connect(baraoHighGain);
    baraoHighSrc.start(0);
  }

  function getNoiseBuffer(audioCtx) {
    if (sharedNoiseBuffer && sharedNoiseBuffer.sampleRate === audioCtx.sampleRate) {
      return sharedNoiseBuffer;
    }
    const bufferSize = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.06 * white) / 1.06;
      lastOut = data[i];
      data[i] *= 2.8;
    }
    sharedNoiseBuffer = buffer;
    return buffer;
  }

  function init() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();

    engineMasterGain = ctx.createGain();
    engineMasterGain.gain.value = 0;

    engineLowFilter = ctx.createBiquadFilter();
    engineLowFilter.type = 'lowpass';
    engineLowFilter.frequency.value = 340;
    engineLowFilter.Q.value = 2.4;

    engineExhaustBand = ctx.createBiquadFilter();
    engineExhaustBand.type = 'peaking';
    engineExhaustBand.frequency.value = 135;
    engineExhaustBand.Q.value = 1.8;
    engineExhaustBand.gain.value = 7.5;

    oscPulse = ctx.createOscillator();
    oscPulse.type = 'triangle';
    oscPulse.frequency.value = 31;
    const pulseGain = ctx.createGain();
    pulseGain.gain.value = 0.65;

    oscCore1 = ctx.createOscillator();
    oscCore1.type = 'sawtooth';
    oscCore1.frequency.value = 62;
    const core1Gain = ctx.createGain();
    core1Gain.gain.value = 0.42;

    oscCore2 = ctx.createOscillator();
    oscCore2.type = 'sawtooth';
    oscCore2.frequency.value = 62.8;
    const core2Gain = ctx.createGain();
    core2Gain.gain.value = 0.34;

    oscIntake = ctx.createOscillator();
    oscIntake.type = 'square';
    oscIntake.frequency.value = 124;
    const intakeGain = ctx.createGain();
    intakeGain.gain.value = 0.14;

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = getNoiseBuffer(ctx);
    noiseSource.loop = true;

    engineNoiseFilter = ctx.createBiquadFilter();
    engineNoiseFilter.type = 'bandpass';
    engineNoiseFilter.frequency.value = 180;
    engineNoiseFilter.Q.value = 1.1;

    engineNoiseGain = ctx.createGain();
    engineNoiseGain.gain.value = 0.25;

    turboWhistleOsc = ctx.createOscillator();
    turboWhistleOsc.type = 'sine';
    turboWhistleOsc.frequency.value = 2200;
    turboWhistleGain = ctx.createGain();
    turboWhistleGain.gain.value = 0;

    oscPulse.connect(pulseGain);
    oscCore1.connect(core1Gain);
    oscCore2.connect(core2Gain);
    oscIntake.connect(intakeGain);

    pulseGain.connect(engineExhaustBand);
    core1Gain.connect(engineExhaustBand);
    core2Gain.connect(engineExhaustBand);
    intakeGain.connect(engineExhaustBand);

    noiseSource.connect(engineNoiseFilter);
    engineNoiseFilter.connect(engineNoiseGain);
    engineNoiseGain.connect(engineExhaustBand);

    engineExhaustBand.connect(engineLowFilter);
    engineLowFilter.connect(engineMasterGain);

    turboWhistleOsc.connect(turboWhistleGain);
    turboWhistleGain.connect(engineMasterGain);

    engineMasterGain.connect(ctx.destination);

    oscPulse.start();
    oscCore1.start();
    oscCore2.start();
    oscIntake.start();
    noiseSource.start();
    turboWhistleOsc.start();

    loadBaraoBuffers();
  }

  function toggle() {
    enabled = !enabled;
    if (!enabled && ctx) {
      if (engineMasterGain) engineMasterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      if (baraoIdleGain) baraoIdleGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      if (baraoHighGain) baraoHighGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    }
    return enabled;
  }

  function toggleMute() {
    const isNowEnabled = toggle();
    return !isNowEnabled;
  }

  function setMuted(muted) {
    enabled = !muted;
    if (!enabled && ctx) {
      if (engineMasterGain) engineMasterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      if (baraoIdleGain) baraoIdleGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      if (baraoHighGain) baraoHighGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    }
  }

  function playRatchetSound(isTightening) {
    if (!enabled) return;
    init();
    if (!ctx) return;
    const now = ctx.currentTime;
    const teeth = 5;
    for (let i = 0; i < teeth; i++) {
      const t = now + i * 0.032;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      const baseF = isTightening ? (1450 + i * 90) : (1850 - i * 85);
      osc.frequency.setValueAtTime(baseF, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.018);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.022);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.024);

      const body = ctx.createOscillator();
      const bg = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(280 + i * 18, t);
      bg.gain.setValueAtTime(0.09, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.022);

      body.connect(bg);
      bg.connect(ctx.destination);
      body.start(t);
      body.stop(t + 0.024);
    }
  }

  function playClick(freq, duration) {
    if (!enabled) return;
    init();
    if (!ctx) return;
    const G = window.Game;
    // Se o jogador estiver com a Chave Catraca na mão e o som for de clique de parafuso, toca catraca!
    if (G && G.holdingItem === 'wrench') {
      playRatchetSound(G.ratchetTighten !== false);
      return;
    }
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

  function playGearShift() {
    if (!enabled) return;
    init();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(290, now);
    osc1.frequency.exponentialRampToValueAtTime(105, now + 0.055);
    g1.gain.setValueAtTime(0.16, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc1.connect(g1);
    g1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.065);

    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(640, now + 0.035);
    osc2.frequency.exponentialRampToValueAtTime(190, now + 0.085);
    g2.gain.setValueAtTime(0.10, now + 0.035);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc2.connect(g2);
    g2.connect(ctx.destination);
    osc2.start(now + 0.035);
    osc2.stop(now + 0.095);
  }

  function playHandbrakeSound(isPulling) {
    if (!enabled) return;
    init();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (isPulling) {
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
        bodyGain.gain.setValueAtTime(0.11, t);
        bodyGain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);

        bodyOsc.connect(bodyGain);
        bodyGain.connect(ctx.destination);
        bodyOsc.start(t);
        bodyOsc.stop(t + 0.032);
      }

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

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = getNoiseBuffer(ctx);

    if (isOpen) {
      // 1. Estalo seco da maçaneta/fechadura metálica
      const latchFilter = ctx.createBiquadFilter();
      latchFilter.type = 'bandpass';
      latchFilter.frequency.setValueAtTime(1150, now);
      latchFilter.Q.value = 2.4;

      const latchGain = ctx.createGain();
      latchGain.gain.setValueAtTime(0.001, now);
      latchGain.gain.linearRampToValueAtTime(0.28, now + 0.008);
      latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

      noiseSrc.connect(latchFilter);
      latchFilter.connect(latchGain);
      latchGain.connect(ctx.destination);
      noiseSrc.start(now);
      noiseSrc.stop(now + 0.12);

      // 2. Corpo metálico do trinco soltando
      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = 'triangle';
      clickOsc.frequency.setValueAtTime(240, now + 0.01);
      clickOsc.frequency.exponentialRampToValueAtTime(88, now + 0.065);
      clickGain.gain.setValueAtTime(0.18, now + 0.01);
      clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      clickOsc.connect(clickGain);
      clickGain.connect(ctx.destination);
      clickOsc.start(now + 0.01);
      clickOsc.stop(now + 0.08);
    } else {
      // 1. Sub-grave abafado da vedação de borracha (batida macia de carro novo)
      const thudOsc = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thudOsc.type = 'sine';
      thudOsc.frequency.setValueAtTime(105, now);
      thudOsc.frequency.exponentialRampToValueAtTime(34, now + 0.15);
      thudGain.gain.setValueAtTime(0.001, now);
      thudGain.gain.linearRampToValueAtTime(0.68, now + 0.008);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      thudOsc.connect(thudGain);
      thudGain.connect(ctx.destination);
      thudOsc.start(now);
      thudOsc.stop(now + 0.20);

      // 2. Ar/borracha comprimindo (ruído bem abafado com corte em 360Hz)
      const sealFilter = ctx.createBiquadFilter();
      sealFilter.type = 'lowpass';
      sealFilter.frequency.setValueAtTime(360, now);
      sealFilter.Q.value = 1.2;

      const sealGain = ctx.createGain();
      sealGain.gain.setValueAtTime(0.001, now);
      sealGain.gain.linearRampToValueAtTime(0.38, now + 0.010);
      sealGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      noiseSrc.connect(sealFilter);
      sealFilter.connect(sealGain);
      sealGain.connect(ctx.destination);
      noiseSrc.start(now);
      noiseSrc.stop(now + 0.18);

      // 3. Clique discreto da trava dupla encaixando logo após a batida
      const latchSrc = ctx.createBufferSource();
      latchSrc.buffer = getNoiseBuffer(ctx);
      const latchFilter = ctx.createBiquadFilter();
      latchFilter.type = 'bandpass';
      latchFilter.frequency.setValueAtTime(820, now + 0.018);
      latchFilter.Q.value = 2.0;

      const latchGain = ctx.createGain();
      latchGain.gain.setValueAtTime(0.001, now + 0.018);
      latchGain.gain.linearRampToValueAtTime(0.18, now + 0.022);
      latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

      latchSrc.connect(latchFilter);
      latchFilter.connect(latchGain);
      latchGain.connect(ctx.destination);
      latchSrc.start(now + 0.018);
      latchSrc.stop(now + 0.09);
    }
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
    const G = window.Game;
    const willStart = G && typeof G.canEngineStart === 'function' ? G.canEngineStart() : true;

    // Se o áudio real de partida já carregou, toca ele!
    if (baraoBuffers.starter) {
      const sSrc = ctx.createBufferSource();
      sSrc.buffer = baraoBuffers.starter;
      const sGain = ctx.createGain();
      sGain.gain.value = 0.85;
      sSrc.connect(sGain);
      sGain.connect(ctx.destination);
      sSrc.start(now);
      if (willStart && G) {
        G.rpm = 1650;
      }
      return;
    }

    const clackOsc = ctx.createOscillator();
    const clackGain = ctx.createGain();
    clackOsc.type = 'triangle';
    clackOsc.frequency.setValueAtTime(680, now);
    clackOsc.frequency.exponentialRampToValueAtTime(115, now + 0.04);
    clackGain.gain.setValueAtTime(0.22, now);
    clackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    clackOsc.connect(clackGain);
    clackGain.connect(ctx.destination);
    clackOsc.start(now);
    clackOsc.stop(now + 0.05);

    const crankCount = willStart ? 4 : 6;
    const crankDuration = willStart ? 0.62 : 0.92;

    const starterFilter = ctx.createBiquadFilter();
    starterFilter.type = 'lowpass';
    starterFilter.frequency.setValueAtTime(620, now);
    starterFilter.Q.value = 2.2;

    const starterGain = ctx.createGain();
    starterGain.gain.setValueAtTime(0.001, now + 0.03);
    starterGain.gain.linearRampToValueAtTime(0.28, now + 0.07);
    starterGain.gain.setValueAtTime(0.28, now + 0.03 + crankDuration - 0.06);
    starterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03 + crankDuration + 0.03);

    starterFilter.connect(starterGain);
    starterGain.connect(ctx.destination);

    const pinionOsc = ctx.createOscillator();
    pinionOsc.type = 'sawtooth';
    pinionOsc.frequency.setValueAtTime(135, now + 0.03);
    pinionOsc.frequency.linearRampToValueAtTime(willStart ? 185 : 152, now + 0.03 + crankDuration);

    const crankBodyOsc = ctx.createOscillator();
    crankBodyOsc.type = 'triangle';
    crankBodyOsc.frequency.setValueAtTime(42, now + 0.03);
    crankBodyOsc.frequency.linearRampToValueAtTime(willStart ? 62 : 48, now + 0.03 + crankDuration);

    const mechNoise = ctx.createBufferSource();
    mechNoise.buffer = getNoiseBuffer(ctx);
    mechNoise.loop = true;
    const mechNoiseFilter = ctx.createBiquadFilter();
    mechNoiseFilter.type = 'bandpass';
    mechNoiseFilter.frequency.value = 390;
    mechNoiseFilter.Q.value = 1.6;
    const mechNoiseGain = ctx.createGain();
    mechNoiseGain.gain.value = 0.35;

    const step = crankDuration / crankCount;
    for (let i = 0; i < crankCount; i++) {
      const t = now + 0.03 + i * step;
      const speedUp = 1 + i * 0.07;
      pinionOsc.frequency.setValueAtTime(125 * speedUp, t);
      pinionOsc.frequency.linearRampToValueAtTime(168 * speedUp, t + step * 0.52);
      pinionOsc.frequency.linearRampToValueAtTime(118 * speedUp, t + step * 0.96);

      crankBodyOsc.frequency.setValueAtTime(38 * speedUp, t);
      crankBodyOsc.frequency.linearRampToValueAtTime(56 * speedUp, t + step * 0.52);
      crankBodyOsc.frequency.linearRampToValueAtTime(36 * speedUp, t + step * 0.96);
    }

    pinionOsc.connect(starterFilter);
    crankBodyOsc.connect(starterFilter);
    mechNoise.connect(mechNoiseFilter);
    mechNoiseFilter.connect(mechNoiseGain);
    mechNoiseGain.connect(starterFilter);

    pinionOsc.start(now + 0.03);
    crankBodyOsc.start(now + 0.03);
    mechNoise.start(now + 0.03);

    pinionOsc.stop(now + 0.03 + crankDuration + 0.04);
    crankBodyOsc.stop(now + 0.03 + crankDuration + 0.04);
    mechNoise.stop(now + 0.03 + crankDuration + 0.04);

    if (willStart) {
      const catchTime = now + 0.03 + crankDuration - 0.05;
      if (G) {
        G.rpm = 1780;
      }

      const catchFilter = ctx.createBiquadFilter();
      catchFilter.type = 'lowpass';
      catchFilter.frequency.setValueAtTime(780, catchTime);
      catchFilter.frequency.exponentialRampToValueAtTime(310, catchTime + 0.55);
      catchFilter.Q.value = 2.0;

      const catchGain = ctx.createGain();
      catchGain.gain.setValueAtTime(0.001, catchTime);
      catchGain.gain.linearRampToValueAtTime(0.36, catchTime + 0.04);
      catchGain.gain.exponentialRampToValueAtTime(0.001, catchTime + 0.58);

      const revOsc1 = ctx.createOscillator();
      revOsc1.type = 'sawtooth';
      revOsc1.frequency.setValueAtTime(48, catchTime);
      revOsc1.frequency.exponentialRampToValueAtTime(92, catchTime + 0.11);
      revOsc1.frequency.exponentialRampToValueAtTime(34, catchTime + 0.56);

      const revOsc2 = ctx.createOscillator();
      revOsc2.type = 'triangle';
      revOsc2.frequency.setValueAtTime(24, catchTime);
      revOsc2.frequency.exponentialRampToValueAtTime(46, catchTime + 0.11);
      revOsc2.frequency.exponentialRampToValueAtTime(17, catchTime + 0.56);

      const exhaustBurst = ctx.createBufferSource();
      exhaustBurst.buffer = getNoiseBuffer(ctx);
      const burstGain = ctx.createGain();
      burstGain.gain.setValueAtTime(0.45, catchTime);
      burstGain.gain.exponentialRampToValueAtTime(0.01, catchTime + 0.45);

      revOsc1.connect(catchFilter);
      revOsc2.connect(catchFilter);
      exhaustBurst.connect(burstGain);
      burstGain.connect(catchFilter);

      catchFilter.connect(catchGain);
      catchGain.connect(ctx.destination);

      revOsc1.start(catchTime);
      revOsc2.start(catchTime);
      exhaustBurst.start(catchTime);

      revOsc1.stop(catchTime + 0.60);
      revOsc2.stop(catchTime + 0.60);
      exhaustBurst.stop(catchTime + 0.60);
    }
  }

  function playHoodLatchSound() {
    if (!enabled) return;
    init();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = getNoiseBuffer(ctx);

    // 1. Puxada curta do cabo de aço (ruído metálico seco)
    const pullFilter = ctx.createBiquadFilter();
    pullFilter.type = 'bandpass';
    pullFilter.frequency.setValueAtTime(1600, now);
    pullFilter.Q.value = 3.0;
    const pullGain = ctx.createGain();
    pullGain.gain.setValueAtTime(0.001, now);
    pullGain.gain.linearRampToValueAtTime(0.22, now + 0.006);
    pullGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    noiseSrc.connect(pullFilter);
    pullFilter.connect(pullGain);
    pullGain.connect(ctx.destination);
    noiseSrc.start(now);
    noiseSrc.stop(now + 0.07);

    // 2. Destrave metálico rápido da mola do capô
    const clackT = now + 0.045;
    const clackOsc = ctx.createOscillator();
    const clackGain = ctx.createGain();
    clackOsc.type = 'square';
    clackOsc.frequency.setValueAtTime(620, clackT);
    clackOsc.frequency.exponentialRampToValueAtTime(140, clackT + 0.035);
    const clackFilter = ctx.createBiquadFilter();
    clackFilter.type = 'lowpass';
    clackFilter.frequency.value = 1100;
    clackGain.gain.setValueAtTime(0.001, clackT);
    clackGain.gain.linearRampToValueAtTime(0.16, clackT + 0.003);
    clackGain.gain.exponentialRampToValueAtTime(0.001, clackT + 0.045);
    clackOsc.connect(clackFilter);
    clackFilter.connect(clackGain);
    clackGain.connect(ctx.destination);
    clackOsc.start(clackT);
    clackOsc.stop(clackT + 0.05);
  }

  function playHoodSound(isOpen) {
    if (!enabled) return;
    init();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = getNoiseBuffer(ctx);

    if (isOpen) {
      // Destrave leve + ranger suave da dobradiça abrindo
      const creak = ctx.createOscillator();
      const creakGain = ctx.createGain();
      creak.type = 'sawtooth';
      creak.frequency.setValueAtTime(320, now);
      creak.frequency.linearRampToValueAtTime(490, now + 0.18);
      const creakFilter = ctx.createBiquadFilter();
      creakFilter.type = 'bandpass';
      creakFilter.frequency.value = 650;
      creakFilter.Q.value = 3.5;

      creakGain.gain.setValueAtTime(0.001, now);
      creakGain.gain.linearRampToValueAtTime(0.055, now + 0.04);
      creakGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      creak.connect(creakFilter);
      creakFilter.connect(creakGain);
      creakGain.connect(ctx.destination);
      creak.start(now);
      creak.stop(now + 0.24);

      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = 'triangle';
      clickOsc.frequency.setValueAtTime(520, now);
      clickOsc.frequency.exponentialRampToValueAtTime(160, now + 0.05);
      clickGain.gain.setValueAtTime(0.14, now);
      clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      clickOsc.connect(clickGain);
      clickGain.connect(ctx.destination);
      clickOsc.start(now);
      clickOsc.stop(now + 0.06);
    } else {
      // Batida seca de lata pesada fechando e travando o capô
      const thudOsc = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thudOsc.type = 'sine';
      thudOsc.frequency.setValueAtTime(145, now);
      thudOsc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
      thudGain.gain.setValueAtTime(0.001, now);
      thudGain.gain.linearRampToValueAtTime(0.75, now + 0.005);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      thudOsc.connect(thudGain);
      thudGain.connect(ctx.destination);
      thudOsc.start(now);
      thudOsc.stop(now + 0.18);

      const slapFilter = ctx.createBiquadFilter();
      slapFilter.type = 'bandpass';
      slapFilter.frequency.setValueAtTime(540, now);
      slapFilter.Q.value = 1.4;
      const slapGain = ctx.createGain();
      slapGain.gain.setValueAtTime(0.001, now);
      slapGain.gain.linearRampToValueAtTime(0.45, now + 0.005);
      slapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      noiseSrc.connect(slapFilter);
      slapFilter.connect(slapGain);
      slapGain.connect(ctx.destination);
      noiseSrc.start(now);
      noiseSrc.stop(now + 0.12);

      // Claque metálico da trava fechando logo após a batida
      const lockOsc = ctx.createOscillator();
      const lockGain = ctx.createGain();
      lockOsc.type = 'triangle';
      lockOsc.frequency.setValueAtTime(980, now + 0.015);
      lockOsc.frequency.exponentialRampToValueAtTime(240, now + 0.065);
      lockGain.gain.setValueAtTime(0.18, now + 0.015);
      lockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      lockOsc.connect(lockGain);
      lockGain.connect(ctx.destination);
      lockOsc.start(now + 0.015);
      lockOsc.stop(now + 0.08);
    }
  }

  function playMotoMount() {
    init();
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.14);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  function ensureBirdGain() {
    if (!ctx) return null;
    if (!birdMasterGain || birdMasterGain.context !== ctx) {
      birdMasterGain = ctx.createGain();
      birdMasterGain.gain.value = 1;
      birdMasterGain.connect(ctx.destination);
    }
    return birdMasterGain;
  }

  function playBirdChirp() {
    if (!enabled || !ctx) return;
    const gs = window.Game;
    if (gs && gs.mode === 'drive' && gs.activeVehicle !== 'moto' && gs.camMode === 0) return;
    const bOut = ensureBirdGain();
    if (!bOut) return;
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
      g.connect(bOut);
      osc.start(t);
      osc.stop(t + 0.10);
    }
  }

  function updateAmbient(px, pz, isDriving) {
    const G = window.Game;
    if (!enabled) return;

    const isRidingMoto = !!(G && (G.mode === 'moto' || (G.mode === 'drive' && G.activeVehicle === 'moto')));

    if (!ctx) {
      if (G && (G.ignition === 2 || (isRidingMoto && G.motoIgnition !== false))) {
        init();
      }
      if (!ctx) return;
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!engineMasterGain) return;

    const now = ctx.currentTime;

    // 1. Som realista monocilíndrico 125/150cc da Motoca 99
    if (isRidingMoto) {
      if (baraoIdleGain) baraoIdleGain.gain.setTargetAtTime(0, now, 0.06);
      if (baraoHighGain) baraoHighGain.gain.setTargetAtTime(0, now, 0.06);
      const motoKeyOn = G.motoIgnition !== false && (typeof G.motoFuel === 'number' ? G.motoFuel : 100) > 0;
      if (!motoKeyOn) {
        engineMasterGain.gain.setTargetAtTime(0, now, 0.06);
        turboWhistleGain.gain.setTargetAtTime(0, now, 0.06);
      } else {
        const speedKmh = Math.abs(G.motoSpeed || 0) * 3.6;
        const isGrau = !!(G.input && G.input.grau && speedKmh <= 80);
        const throttle = (G.input && G.input.gas) || isGrau ? 1 : 0;
        const wheelieFactor = Math.max(0, G.motoWheelie || 0);

        const idlePulse = 20 + Math.sin(now * 26) * 1.2;
        const monoF = idlePulse + (speedKmh / 115) * 52 + throttle * 18 + wheelieFactor * 15;

        oscPulse.frequency.setTargetAtTime(monoF, now, 0.035);
        oscCore1.frequency.setTargetAtTime(monoF * 2.0, now, 0.035);
        oscCore2.frequency.setTargetAtTime(monoF * 3.03, now, 0.035);
        oscIntake.frequency.setTargetAtTime(monoF * 4.0, now, 0.035);

        engineExhaustBand.frequency.setTargetAtTime(205 + throttle * 145 + wheelieFactor * 95, now, 0.04);
        engineLowFilter.frequency.setTargetAtTime(510 + throttle * 480 + speedKmh * 5, now, 0.04);
        engineLowFilter.Q.setTargetAtTime(2.8 + throttle * 0.8, now, 0.05);

        engineNoiseFilter.frequency.setTargetAtTime(360 + throttle * 440 + speedKmh * 6, now, 0.04);
        engineNoiseGain.gain.setTargetAtTime(0.24 + throttle * 0.28, now, 0.04);
        turboWhistleGain.gain.setTargetAtTime(0, now, 0.05);
        engineMasterGain.gain.setTargetAtTime(0.32 + throttle * 0.14, now, 0.04);
      }
    } else {
      // 2. Som realista do Barão 76 (4 cilindros)
      const canRun = G && G.ignition === 2 && (typeof G.canEngineStart === 'function' ? G.canEngineStart() : true);
      if (canRun) {
        const rpm = Math.max(880, G.rpm || 920);
        const maxRpm = G.tuning && G.tuning.turboInstalled ? 6800 : 6200;
        const rpmNorm = Math.min(1, Math.max(0, (rpm - 880) / (maxRpm - 880)));
        const throttle = G.mode === 'drive' && G.input && G.input.gas ? 1 : 0;
        const hasTurbo = !!(G.tuning && G.tuning.turboInstalled);

        const limiterStart = maxRpm - 420;
        const onLimiter = throttle > 0 && rpm >= limiterStart;
        // Corte de giro mais seco e nítido ("ra-ta-ta-ta") ~16x por segundo
        const limiterChop = onLimiter ? ((Math.sin(now * 102) > 0.05) ? 1.0 : 0.06) : 1.0;

        const idleFlutter = rpm < 1200 ? Math.sin(now * 19) * 1.5 : 0;
        const firingFreq = (rpm / 60) * 2.45 + idleFlutter;

        oscPulse.frequency.setTargetAtTime(firingFreq * 0.5, now, 0.03);
        oscCore1.frequency.setTargetAtTime(firingFreq, now, 0.03);
        oscCore2.frequency.setTargetAtTime(firingFreq * 1.018 + 1.2, now, 0.03);
        oscIntake.frequency.setTargetAtTime(firingFreq * 2.02, now, 0.03);

        // Filtro mais aberto para tirar o som "abafado" e dar brilho ao escapamento
        const cutoff = 560 + rpmNorm * 1650 + throttle * 780 + (onLimiter ? 350 * limiterChop : 0);
        engineLowFilter.frequency.setTargetAtTime(cutoff, now, 0.035);
        engineLowFilter.Q.setTargetAtTime(2.6 + throttle * 1.6, now, 0.04);

        engineExhaustBand.frequency.setTargetAtTime(165 + rpmNorm * 290, now, 0.04);
        engineExhaustBand.gain.setTargetAtTime(8.5 + throttle * 2.5, now, 0.04);

        engineNoiseFilter.frequency.setTargetAtTime(320 + rpmNorm * 980 + throttle * 460, now, 0.035);
        engineNoiseGain.gain.setTargetAtTime((0.24 + rpmNorm * 0.34 + throttle * 0.32) * (onLimiter ? (0.45 + 0.55 * limiterChop) : 1.0), now, 0.03);

        if (hasTurbo && rpm > 2400) {
          const turboBoost = Math.min(1, ((rpm - 2400) / 4200) * (0.35 + throttle * 0.65));
          turboWhistleOsc.frequency.setTargetAtTime(2100 + turboBoost * 2400, now, 0.06);
          turboWhistleGain.gain.setTargetAtTime(turboBoost * 0.065, now, 0.06);
        } else {
          turboWhistleGain.gain.setTargetAtTime(0, now, 0.06);
        }

        const baseVol = isDriving
          ? (0.30 + rpmNorm * 0.16 + throttle * 0.14)
          : (0.16 + rpmNorm * 0.08);

        if (baraoStarted && baraoIdleSrc && baraoHighSrc && baraoIdleGain && baraoHighGain) {
          // Desliga o som sintético e usa os MP3 reais do Barão 76 com mistura gradual pelo RPM
          engineMasterGain.gain.setTargetAtTime(0, now, 0.06);

          const idleRate = 0.85 + rpmNorm * 0.95;
          const highRate = 0.62 + rpmNorm * 0.90;
          baraoIdleSrc.playbackRate.setTargetAtTime(idleRate, now, 0.05);
          baraoHighSrc.playbackRate.setTargetAtTime(highRate, now, 0.05);

          const distFactor = isDriving ? 1.0 : 0.48;
          const idleWeight = Math.max(0, 1 - rpmNorm * 1.45);
          const highWeight = Math.min(1, Math.max(0, (rpmNorm - 0.12) * 1.35 + throttle * 0.25));

          baraoIdleGain.gain.setTargetAtTime(idleWeight * 0.52 * distFactor * limiterChop, now, onLimiter ? 0.015 : 0.06);
          baraoHighGain.gain.setTargetAtTime(highWeight * 0.58 * distFactor * limiterChop, now, onLimiter ? 0.015 : 0.06);
        } else {
          engineMasterGain.gain.setTargetAtTime(baseVol * limiterChop, now, onLimiter ? 0.012 : 0.05);
        }
      } else {
        engineMasterGain.gain.setTargetAtTime(0, now, 0.08);
        if (baraoIdleGain) baraoIdleGain.gain.setTargetAtTime(0, now, 0.08);
        if (baraoHighGain) baraoHighGain.gain.setTargetAtTime(0, now, 0.08);
        if (turboWhistleGain) {
          turboWhistleGain.gain.setTargetAtTime(0, now, 0.08);
        }
      }
    }

    // Passarinhos apenas na Fazenda e na rodovia fora de Happy City (px > -4220) e fora da câmera interna do carro
    const gState = window.Game;
    const inCarInterior = !!(gState && gState.mode === 'drive' && gState.activeVehicle !== 'moto' && gState.camMode === 0);
    if (birdMasterGain && ctx) {
      birdMasterGain.gain.setTargetAtTime(inCarInterior ? 0 : 1, ctx.currentTime, inCarInterior ? 0.04 : 0.08);
    }
    const nowMs = performance.now();
    if (!inCarInterior && px > -4220 && nowMs - lastBirdTime > 5200 + Math.random() * 6500) {
      lastBirdTime = nowMs;
      playBirdChirp();
    }
  }

  function updateEngineSound() {
    const G = window.Game;
    if (!G) return;
    const isMoto = G.mode === 'moto' || (G.mode === 'drive' && G.activeVehicle === 'moto');
    const activeVeh = isMoto ? G.motoGroup : G.carGroup;
    const isDriving = G.mode === 'drive' || isMoto;
    const px = isDriving && activeVeh ? activeVeh.position.x : (G.player ? G.player.x : 0);
    const pz = isDriving && activeVeh ? activeVeh.position.z : (G.player ? G.player.z : 0);
    updateAmbient(px, pz, isDriving);
  }

  return {
    init,
    toggle,
    toggleMute,
    setMuted,
    playClick,
    playGearShift,
    playHandbrakeSound,
    playDoorSound,
    playWindowSound,
    playHoodLatchSound,
    playHoodSound,
    playStarter,
    playMotoMount,
    updateAmbient,
    updateEngineSound,
    update: function () {
      updateEngineSound();
    }
  };
})();
