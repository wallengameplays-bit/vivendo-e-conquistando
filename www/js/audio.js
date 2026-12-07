window.GameAudio = (function () {
  let ctx = null;
  let osc1 = null;
  let osc2 = null;
  let engineGain = null;
  let enabled = false;
  let nextBirdTime = 0;

  function init() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();

      osc1 = ctx.createOscillator();
      osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      engineGain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.value = 380;

      engineGain.gain.value = 0;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);

      osc1.start();
      osc2.start();
    }
    if (ctx.state === 'suspended') ctx.resume();
    enabled = true;
  }

  function toggle() {
    if (!enabled) {
      init();
    } else {
      enabled = false;
      if (engineGain && ctx) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    }
    return enabled;
  }

  function playClick(freq = 900, duration = 0.045) {
    if (!enabled || !ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.16, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + duration);
  }

  function playStarter() {
    if (!enabled || !ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(115, ctx.currentTime);
    o.frequency.linearRampToValueAtTime(210, ctx.currentTime + 0.38);
    g.gain.setValueAtTime(0.24, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.42);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.42);
  }

  // Gorjeio suave e natural de passarinho na área da casa e gramado
  function playBirdChirp(volumeScale) {
    if (!enabled || !ctx || volumeScale <= 0.05) return;
    const now = ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 2); // 2 ou 3 notas curtas

    for (let i = 0; i < notes; i++) {
      const start = now + i * 0.13;
      const dur = 0.09;
      const o = ctx.createOscillator();
      const g = ctx.createGain();

      const baseFreq = 2100 + Math.random() * 950;
      o.type = 'sine';
      o.frequency.setValueAtTime(baseFreq, start);
      o.frequency.exponentialRampToValueAtTime(baseFreq * 1.28, start + dur * 0.55);
      o.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, start + dur);

      const peak = 0.032 * volumeScale; // Volume ambiente suave e agradável
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(peak, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      o.connect(g);
      g.connect(ctx.destination);
      o.start(start);
      o.stop(start + dur + 0.01);
    }
  }

  function updateAmbient(x, z, inCar) {
    if (!enabled || !ctx) return;
    const now = performance.now();
    if (now < nextBirdTime) return;

    // Distância até a casa e o gramado da fazenda (centro em X = -8, Z = -4)
    const distFarm = Math.hypot(x - (-8), z - (-4));
    if (distFarm < 38) {
      const proximity = Math.max(0.25, 1 - distFarm / 38);
      const scale = inCar ? proximity * 0.45 : proximity; // Mais suave dentro do carro
      playBirdChirp(scale);
    }
    nextBirdTime = now + 2600 + Math.random() * 3800;
  }

  function updateEngine(rpm, running, revLimiter) {
    if (!enabled || !ctx || !engineGain) return;
    if (!running || rpm < 200) {
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      return;
    }
    const baseFreq = 28 + (rpm / 6500) * 98;
    const cut = revLimiter && Math.sin(performance.now() * 0.06) > 0 ? 0.06 : 0.34;
    osc1.frequency.setTargetAtTime(baseFreq, ctx.currentTime, 0.03);
    osc2.frequency.setTargetAtTime(baseFreq * 0.5, ctx.currentTime, 0.03);
    engineGain.gain.setTargetAtTime(cut, ctx.currentTime, 0.04);
  }

  return { init, toggle, playClick, playStarter, updateEngine, updateAmbient, isEnabled: () => enabled };
})();
