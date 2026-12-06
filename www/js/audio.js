window.GameAudio = (function () {
  let ctx = null;
  let osc1 = null;
  let osc2 = null;
  let engineGain = null;
  let enabled = false;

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
      filter.frequency.value = 260;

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

  function playClick(freq = 900, duration = 0.04) {
    if (!enabled || !ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.08, ctx.currentTime);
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
    o.frequency.setValueAtTime(110, ctx.currentTime);
    o.frequency.linearRampToValueAtTime(195, ctx.currentTime + 0.35);
    g.gain.setValueAtTime(0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.4);
  }

  function updateEngine(rpm, running, revLimiter) {
    if (!enabled || !ctx || !engineGain) return;
    if (!running || rpm < 200) {
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      return;
    }
    const baseFreq = 26 + (rpm / 6500) * 95;
    const cut = revLimiter && Math.sin(performance.now() * 0.06) > 0 ? 0.02 : 0.11;
    osc1.frequency.setTargetAtTime(baseFreq, ctx.currentTime, 0.03);
    osc2.frequency.setTargetAtTime(baseFreq * 0.5, ctx.currentTime, 0.03);
    engineGain.gain.setTargetAtTime(cut, ctx.currentTime, 0.04);
  }

  return { init, toggle, playClick, playStarter, updateEngine, isEnabled: () => enabled };
})();
      
