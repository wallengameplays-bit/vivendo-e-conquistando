window.addEventListener('DOMContentLoaded', function () {
  // Botão SAIR registrado logo no início para funcionar em qualquer situação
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
  document.getElementById('btn-light-quick').addEventListener('click', ()
                        
