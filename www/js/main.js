window.addEventListener('DOMContentLoaded', function () {
  const G = window.Game;
  const container = document.getElementById('canvas-container');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x93c5fd);
  scene.fog = new THREE.Fog(0x93c5fd, 60, 230);
  G.scene = scene;

  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 300);
  G.camera = camera;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);
  G.renderer = renderer;

  window.buildWorld(scene);
  window.buildCar(scene);

  // Carrega o progresso salvo anteriormente (posição do carro, jogador, marcha, dinheiro)
  if (window.GameSave) {
    window.GameSave.load();
    window.GameSave.initAutoSave();
  }

  const raycaster = new THREE.Raycaster();

  // Ativa tela cheia + áudio no primeiro toque
  function enterFullScreenAndAudio() {
    if (window.GameAudio && !window.GameAudio.isEnabled()) {
      window.GameAudio.init();
      const btn = document.getElementById('btn-audio');
      if (btn) btn.textContent = '🔊';
    }
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        el.requestFullscreen().catch(() => {});
      } else if (!document.webkitFullscreenElement && el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      }
    } catch (_) {}
  }
  window.addEventListener('pointerdown', enterFullScreenAndAudio, { once: true });

  function triggerAction(action) {
    if (!action) return;

    if (action === 'ignition') {
      window.GameAudio.init();
      G.ignition = (G.ignition + 1) % 3;
      if (G.ignition === 1) {
        window.GameAudio.playClick(950, 0.05);
      } else if (G.ignition === 2) {
        window.GameAudio.playStarter();
        G.rpm = 1000;
      } else {
        window.GameAudio.playClick(650, 0.05);
      }
      updateHudState();
      if (window.GameSave) window.GameSave.save();
      return;
    }

    if (action === 'headlights') {
      window.GameAudio.init();
      G.headlights = !G.headlights;
      window.GameAudio.playClick(1100, 0.04);
      updateHudState();
      if (window.GameSave) window.GameSave.save();
      return;
    }

    if (G.parts[action]) {
      window.GameAudio.init();
      G.parts[action].open = !G.parts[action].open;
      window.GameAudio.playClick(420, 0.06);
      if (window.GameSave) window.GameSave.save();
    }
  }

  function isSpotFree(x, z) {
    const r = 0.42;
    for (let i = 0; i < G.colliders.length; i++) {
      const b = G.colliders[i];
      if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) {
        return false;
      }
    }
    return true;
  }

  let joyId = null;
  let lookId = null;
  let lastLookX = 0;
  let lastLookY = 0;
  let tapStartTime = 0;
  let tapMoved = false;

  function toggleEnterCar() {
    window.GameAudio.init();
    joyId = null;
    lookId = null;
    G.input.joyX = 0;
    G.input.joyY = 0;
    G.input.gas = false;
    G.input.brake = false;
    G.input.left = false;
    G.input.right = false;
    document.getElementById('joy-knob').style.transform = 'translate(0px, 0px)';

    if (G.mode === 'walk') {
      const dx = G.player.x - G.carGroup.position.x;
      const dz = G.player.z - G.carGroup.position.z;
      if (Math.hypot(dx, dz) > 4.5) {
        alert('Aproxime-se mais do Sedã Clássico 76 para entrar.');
        return;
      }
      G.mode = 'drive';
      G.camMode = 0;
      G.player.yaw = 0;
      G.player.pitch = 0;
    } else {
      G.mode = 'walk';
      G.carGroup.updateMatrixWorld(true);

      const candidates = [
        new THREE.Vector3( 1.95, 0,  0.0),
        new THREE.Vector3(-1.95, 0,  0.0),
        new THREE.Vector3( 0.0,  0, -2.9),
        new THREE.Vector3( 0.0,  0,  2.9)
      ];
      let chosen = candidates[0].clone().applyMatrix4(G.carGroup.matrixWorld);
      for (let i = 0; i < candidates.length; i++) {
        const worldPt = candidates[i].clone().applyMatrix4(G.carGroup.matrixWorld);
        if (isSpotFree(worldPt.x, worldPt.z)) {
          chosen = worldPt;
          break;
        }
      }

      G.player.x = chosen.x;
      G.player.z = chosen.z;
      G.player.yaw = G.carGroup.rotation.y + Math.PI / 2;
      G.player.pitch = 0;
    }
    updateHudState();
    if (window.GameSave) window.GameSave.save();
  }

  function updateHudState() {
    const isDrive = G.mode === 'drive';
    document.getElementById('walk-controls').classList.toggle('hidden', isDrive);
    document.getElementById('drive-controls').classList.toggle('hidden', !isDrive);
    document.getElementById('btn-cam').classList.toggle('hidden', !isDrive);
    document.getElementById('btn-key-quick').classList.toggle('hidden', !isDrive);
    document.getElementById('btn-light-quick').classList.toggle('hidden', !isDrive);

    document.getElementById('btn-enter-exit').textContent = isDrive ? 'Sair do Carro' : 'Entrar no Carro';
    document.getElementById('btn-cam').textContent = '📷 ' + G.camNames[G.camMode];

    const ignLabels = ['OFF', 'ACC', 'ON'];
    document.getElementById('btn-key-quick').textContent = '🔑 ' + ignLabels[G.ignition];
    document.getElementById('btn-light-quick').textContent = G.headlights ? '💡 ON' : '💡 OFF';
  }

  document.getElementById('btn-enter-exit').addEventListener('click', toggleEnterCar);

  document.getElementById('btn-cam').addEventListener('click', function () {
    G.camMode = (G.camMode + 1) % G.camNames.length;
    G.player.yaw = 0;
    G.player.pitch = 0;
    updateHudState();
  });

  document.getElementById('btn-key-quick').addEventListener('click', () => triggerAction('ignition'));
  document.getElementById('btn-light-quick').addEventListener('click', () => triggerAction('headlights'));

  document.getElementById('btn-audio').addEventListener('click', function (e) {
    e.stopPropagation();
    const on = window.GameAudio.toggle();
    this.textContent = on ? '🔊' : '🔇';
  });

  // Botão SAIR no canto superior direito: salva o jogo e fecha o app
    const btnExit = document.getElementById('btn-exit-game');
  if (btnExit) {
    btnExit.addEventListener('click', function (e) {
      e.stopPropagation();
      if (window.GameSave) window.GameSave.save();
      try {
        if (window.AndroidApp && window.AndroidApp.exitApp) {
          window.AndroidApp.exitApp();
          return;
        }
        if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
          window.Capacitor.Plugins.App.exitApp();
          return;
        }
        if (navigator.app && navigator.app.exitApp) {
          navigator.app.exitApp();
          return;
        }
      } catch (_) {}
      window.close();
    });
  }


  const joyZone = document.getElementById('joy-zone');
  const joyKnob = document.getElementById('joy-knob');

  joyZone.addEventListener('pointerdown', function (e) {
    e.stopPropagation();
    joyId = e.pointerId;
    try { joyZone.setPointerCapture(e.pointerId); } catch (_) {}
    updateJoy(e);
  });

  joyZone.addEventListener('pointermove', function (e) {
    if (e.pointerId === joyId) updateJoy(e);
  });

  function resetJoy(e) {
    if (joyId !== null && e.pointerId !== joyId) return;
    joyId = null;
    G.input.joyX = 0;
    G.input.joyY = 0;
    joyKnob.style.transform = 'translate(0px, 0px)';
  }
  joyZone.addEventListener('pointerup', resetJoy);
  joyZone.addEventListener('pointercancel', resetJoy);

  function updateJoy(e) {
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    G.input.joyX = dx / maxR;
    G.input.joyY = dy / maxR;
  }

  renderer.domElement.addEventListener('pointerdown', function (e) {
    if (lookId !== null) return;
    lookId = e.pointerId;
    lastLookX = e.clientX;
    lastLookY = e.clientY;
    tapStartTime = performance.now();
    tapMoved = false;
  });

  renderer.domElement.addEventListener('pointermove', function (e) {
    if (e.pointerId !== lookId) return;
    const dx = e.clientX - lastLookX;
    const dy = e.clientY - lastLookY;
    if (Math.hypot(dx, dy) > 6) tapMoved = true;
    lastLookX = e.clientX;
    lastLookY = e.clientY;

    G.player.yaw -= dx * 0.0045;
    G.player.pitch = Math.max(-1.1, Math.min(1.1, G.player.pitch - dy * 0.0045));
  });

  function endLook(e) {
    if (e.pointerId !== lookId) return;
    lookId = null;
    if (!tapMoved && performance.now() - tapStartTime < 280 && G.currentTarget) {
      triggerAction(G.currentTarget.action);
    }
  }
  renderer.domElement.addEventListener('pointerup', endLook);
  renderer.domElement.addEventListener('pointercancel', endLook);

  function bindHoldButton(id, key) {
    const el = document.getElementById(id);
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      window.GameAudio.init();
      G.input[key] = true;
    });
    const release = () => { G.input[key] = false; };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('pointerleave', release);
  }
  bindHoldButton('btn-left', 'left');
  bindHoldButton('btn-right', 'right');
  bindHoldButton('btn-brake', 'brake');
  bindHoldButton('btn-gas', 'gas');

  const knobPositions = {
    '1': ['16%', '18%'], '3': ['50%', '18%'], '5': ['84%', '18%'],
    'N': ['50%', '50%'],
    '2': ['16%', '82%'], '4': ['50%', '82%'], 'R': ['84%', '82%']
  };

  function setGear(g) {
    if (g === 'R' && G.speed > 1.5) return;
    window.GameAudio.init();
    if (G.gear !== g) window.GameAudio.playClick(780, 0.035);
    G.gear = g;
    const knob = document.getElementById('shifter-knob');
    const pos = knobPositions[g] || ['50%', '50%'];
    knob.style.left = pos[0];
    knob.style.top = pos[1];
    knob.textContent = g;
    document.getElementById('hud-gear').textContent = g;
  }

  // Sincroniza visual inicial da alavanca caso tenha carregado marcha salva
  setGear(G.gear || 'N');

  document.querySelectorAll('[data-gear]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      setGear(btn.getAttribute('data-gear'));
    });
  });

  let lastTime = performance.now();
  updateHudState();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    window.updatePhysics(dt);
    if (G.updateCarVisuals) G.updateCarVisuals(dt);
    window.updatePlayerAndCamera(dt, raycaster);

    if (window.GameAudio) {
      const posX = G.mode === 'drive' ? G.carGroup.position.x : G.player.x;
      const posZ = G.mode === 'drive' ? G.carGroup.position.z : G.player.z;
      window.GameAudio.updateAmbient(posX, posZ, G.mode === 'drive');
    }

    const kmh = Math.round(Math.abs(G.speed) * 3.6);
    document.getElementById('hud-speed').textContent = kmh + ' km/h';
    document.getElementById('hud-rpm').textContent = Math.round(G.rpm) + ' RPM';
    const rpmBar = document.getElementById('hud-rpm-bar');
    const pct = Math.min(100, (G.rpm / 6500) * 100);
    rpmBar.style.width = pct + '%';
    rpmBar.style.backgroundColor = G.rpm >= 6200 ? '#ef4444' : '#22c55e';

    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);

  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
});
        
