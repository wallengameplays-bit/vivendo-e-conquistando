Window.GameAudio = (function () {
  let ctx = null;
  let enabled = true;
  let lastBirdTime = 0;
  let sharedNoiseBuffer = null;

  // Nós do sintetizador realista do motor
  let engineMasterGain = null;
  let engineLowFilter = null;
  let engineExhaustBand = null;
  let engineNoiseGain = null;
  let engineNoiseFilter = null;
  let oscPulse = null;     // Pulso grave de combustão (4 cilindros)
  let oscCore1 = null;     // Corpo principal do motor
  let oscCore2 = null;     // Harmônico leve para encorpar o ronco
  let oscIntake = null;    // Ressonância de admissão / escape
  let turboWhistleOsc = null;
  let turboWhistleGain = null;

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

    // Saída geral do motor
    engineMasterGain = ctx.createGain();
    engineMasterGain.gain.value = 0;

    // Filtro principal do bloco/escapamento (abre conforme aceleração e RPM)
    engineLowFilter = ctx.createBiquadFilter();
    engineLowFilter.type = 'lowpass';
    engineLowFilter.frequency.value = 340;
    engineLowFilter.Q.value = 2.4;

    // Ressonância característica de escapamento esportivo/antigo
    engineExhaustBand = ctx.createBiquadFilter();
    engineExhaustBand.type = 'peaking';
    engineExhaustBand.frequency.value = 135;
    engineExhaustBand.Q.value = 1.8;
    engineExhaustBand.gain.value = 7.5;

    // 1. Pulso grave de combustão (4 tempos / 4 cilindros)
    oscPulse = ctx.createOscillator();
    oscPulse.type = 'triangle';
    oscPulse.frequency.value = 31;
    const pulseGain = ctx.createGain();
    pulseGain.gain.value = 0.65;

    // 2. Ronco encorpado principal (dente de serra filtrada)
    oscCore1 = ctx.createOscillator();
    oscCore1.type = 'sawtooth';
    oscCore1.frequency.value = 62;
    const core1Gain = ctx.createGain();
    core1Gain.gain.value = 0.42;

    // 3. Segundo oscilador levemente desafinado (efeito de batimento mecânico real)
    oscCore2 = ctx.createOscillator();
    oscCore2.type = 'sawtooth';
    oscCore2.frequency.value = 62.8;
    const core2Gain = ctx.createGain();
    core2Gain.gain.value = 0.34;

    // 4. Harmônico superior de admissão/escapamento
    oscIntake = ctx.createOscillator();
    oscIntake.type = 'square';
    oscIntake.frequency.value = 124;
    const intakeGain = ctx.createGain();
    intakeGain.gain.value = 0.14;

    // 5. Textura de fluxo de gases no escapamento (ruído filtrado)
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = getNoiseBuffer(ctx);
    noiseSource.loop = true;

    engineNoiseFilter = ctx.createBiquadFilter();
    engineNoiseFilter.type = 'bandpass';
    engineNoiseFilter.frequency.value = 180;
    engineNoiseFilter.Q.value = 1.1;

    engineNoiseGain = ctx.createGain();
    engineNoiseGain.gain.value = 0.25;

    // 6. Assovio sutil da turbina (ativa apenas quando G.tuning.turboInstalled = true)
    turboWhistleOsc = ctx.createOscillator();
    turboWhistleOsc.type = 'sine';
    turboWhistleOsc.frequency.value = 2200;
    turboWhistleGain = ctx.createGain();
    turboWhistleGain.gain.value = 0;

    // Conexões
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
  }

  function toggle() {
    enabled = !enabled;
    if (!enabled && engineMasterGain && ctx) {
      engineMasterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    }
    return enabled;
  }

  function toggleMute() {
    const isNowEnabled = toggle();
    return !isNowEnabled;
  }

  function setMuted(muted) {
    enabled = !muted;
    if (!enabled && engineMasterGain && ctx) {
      engineMasterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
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
    const G = window.Game;
    const willStart = G && typeof G.canEngineStart === 'function' ? G.canEngineStart() : true;

    // 1. Estalo seco do solenoide / bendix acoplando no volante do motor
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

    // 2. Giro mecânico do motor de arranque + pulsos de compressão ("nhé-nhé-nhé-nhé")
    const crankCount = willStart ? 4 : 6;
    const crankDuration = willStart ? 0.62 : 0.92;

    // Filtro dedicado para dar timbre mecânico realista (sem som de apito eletrônico)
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

    // Engrenagem do arranque (Bendix girando na cremalheira)
    const pinionOsc = ctx.createOscillator();
    pinionOsc.type = 'sawtooth';
    pinionOsc.frequency.setValueAtTime(135, now + 0.03);
    pinionOsc.frequency.linearRampToValueAtTime(willStart ? 185 : 152, now + 0.03 + crankDuration);

    // Sub-grave do virabrequim girando
    const crankBodyOsc = ctx.createOscillator();
    crankBodyOsc.type = 'triangle';
    crankBodyOsc.frequency.setValueAtTime(42, now + 0.03);
    crankBodyOsc.frequency.linearRampToValueAtTime(willStart ? 62 : 48, now + 0.03 + crankDuration);

    // Ruído mecânico filtrado de atrito/engrenagens
    const mechNoise = ctx.createBufferSource();
    mechNoise.buffer = getNoiseBuffer(ctx);
    mechNoise.loop = true;
    const mechNoiseFilter = ctx.createBiquadFilter();
    mechNoiseFilter.type = 'bandpass';
    mechNoiseFilter.frequency.value = 390;
    mechNoiseFilter.Q.value = 1.6;
    const mechNoiseGain = ctx.createGain();
    mechNoiseGain.gain.value = 0.35;

    // Modulação de compressão dos cilindros (faz o "nhé-nhé-nhé" oscilando o peso do giro)
    const step = crankDuration / crankCount;
    for (let i = 0; i < crankCount; i++) {
      const t = now + 0.03 + i * step;
      const speedUp = 1 + i * 0.07;
      // Sobe quando vence o ponto morto superior e pesa na próxima compressão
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

    // 3. Explosão da combustão ("VRUUUM!") quando o motor pega de verdade
    if (willStart) {
      const catchTime = now + 0.03 + crankDuration - 0.05;

      // Dá um pico de giro inicial realista no motor (como uma acelerada na hora que pega)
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
    if (!enabled) return;

    if (!ctx) {
      if (G && (G.ignition === 2 || G.mode === 'moto')) {
        init();
      }
      if (!ctx) return;
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!engineMasterGain) return;

    const now = ctx.currentTime;

    // 1. Som da Motoca 99
    if (G && G.mode === 'moto') {
      const speedKmh = Math.abs(G.motoSpeed || 0) * 3.6;
      const throttle = G.input && G.input.gas ? 1 : 0;
      const wheelieBoost = (G.motoWheelie || 0) > 0.12 ? 16 : 0;
      const baseF = 38 + (speedKmh / 115) * 95 + throttle * 14 + wheelieBoost;

      oscPulse.frequency.setTargetAtTime(baseF, now, 0.04);
      oscCore1.frequency.setTargetAtTime(baseF * 2.0, now, 0.04);
      oscCore2.frequency.setTargetAtTime(baseF * 2.02, now, 0.04);
      oscIntake.frequency.setTargetAtTime(baseF * 4.0, now, 0.04);

      engineLowFilter.frequency.setTargetAtTime(360 + throttle * 320 + speedKmh * 4, now, 0.05);
      engineNoiseFilter.frequency.setTargetAtTime(220 + speedKmh * 5, now, 0.05);
      engineNoiseGain.gain.setTargetAtTime(0.18 + throttle * 0.22, now, 0.05);
      turboWhistleGain.gain.setTargetAtTime(0, now, 0.05);
      engineMasterGain.gain.setTargetAtTime(0.24 + throttle * 0.12, now, 0.05);
      return;
    }

    // 2. Som realista do Barão 76 (motor 4 cilindros OHC / carburado)
    const canRun = G && G.ignition === 2 && (typeof G.canEngineStart === 'function' ? G.canEngineStart() : true);
    if (canRun) {
      const rpm = Math.max(880, G.rpm || 920);
      const maxRpm = G.tuning && G.tuning.turboInstalled ? 6800 : 6200;
      const rpmNorm = Math.min(1, Math.max(0, (rpm - 880) / (maxRpm - 880)));
      const throttle = G.mode === 'drive' && G.input && G.input.gas ? 1 : 0;
      const hasTurbo = !!(G.tuning && G.tuning.turboInstalled);

      const idleFlutter = rpm < 1200 ? Math.sin(now * 16) * 0.85 : 0;
      const firingFreq = (rpm / 60) * 2 + idleFlutter;

      oscPulse.frequency.setTargetAtTime(firingFreq * 0.5, now, 0.045);
      oscCore1.frequency.setTargetAtTime(firingFreq, now, 0.045);
      oscCore2.frequency.setTargetAtTime(firingFreq * 1.012 + 0.6, now, 0.045);
      oscIntake.frequency.setTargetAtTime(firingFreq * 2.0, now, 0.045);

      const cutoff = 260 + rpmNorm * 680 + throttle * 340;
      engineLowFilter.frequency.setTargetAtTime(cutoff, now, 0.05);
      engineLowFilter.Q.setTargetAtTime(1.9 + throttle * 1.1, now, 0.06);

      engineExhaustBand.frequency.setTargetAtTime(115 + rpmNorm * 140, now, 0.06);

      engineNoiseFilter.frequency.setTargetAtTime(160 + rpmNorm * 520 + throttle * 220, now, 0.05);
      engineNoiseGain.gain.setTargetAtTime(0.16 + rpmNorm * 0.24 + throttle * 0.22, now, 0.05);

      if (hasTurbo && rpm > 2400) {
        const turboBoost = Math.min(1, ((rpm - 2400) / 4200) * (0.35 + throttle * 0.65));
        turboWhistleOsc.frequency.setTargetAtTime(2100 + turboBoost * 2400, now, 0.06);
        turboWhistleGain.gain.setTargetAtTime(turboBoost * 0.055, now, 0.06);
      } else {
        turboWhistleGain.gain.setTargetAtTime(0, now, 0.06);
      }

      const targetVol = isDriving
        ? (0.26 + rpmNorm * 0.14 + throttle * 0.12)
        : (0.14 + rpmNorm * 0.08);
      engineMasterGain.gain.setTargetAtTime(targetVol, now, 0.06);
    } else {
      engineMasterGain.gain.setTargetAtTime(0, now, 0.08);
      if (turboWhistleGain) {
        turboWhistleGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }

    const nowMs = performance.now();
    if (px > -3600 && nowMs - lastBirdTime > 5200 + Math.random() * 6500) {
      lastBirdTime = nowMs;
      playBirdChirp();
    }
  }

  function updateEngineSound() {
    const G = window.Game;
    if (!G) return;
    const px = G.mode === 'drive' && G.carGroup ? G.carGroup.position.x : (G.player ? G.player.x : 0);
    const pz = G.mode === 'drive' && G.carGroup ? G.carGroup.position.z : (G.player ? G.player.z : 0);
    updateAmbient(px, pz, G.mode === 'drive');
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
    playStarter,
    playMotoMount,
    updateAmbient,
    updateEngineSound,
    update: function () {
      updateEngineSound();
    }
  };
})();
