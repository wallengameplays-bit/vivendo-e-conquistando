window.addEventListener('DOMContentLoaded', function () {
  let inMainMenu = true;

  function exitAppNow(e) {
    if (e) e.stopPropagation();
    if (!inMainMenu && window.GameSave) window.GameSave.save();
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
  }

  const btnExit = document.getElementById('btn-exit-game');
  if (btnExit) btnExit.addEventListener('click', exitAppNow);
  const btnMenuExit = document.getElementById('btn-menu-exit');
  if (btnMenuExit) btnMenuExit.addEventListener('click', exitAppNow);

  const G = window.Game;
  const container = document.getElementById('canvas-container');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);
  G.scene = scene;

  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 300);
  G.camera = camera;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);
  G.renderer = renderer;

  let selectedColorNum = 0x35b543;
  G.carColor = selectedColorNum;

  window.buildWorld(scene);
  window.buildCar(scene);

  const originalCarColorHex = G.carColor;
  function applyCarPaint(hexNum) {
    G.carColor = hexNum;
    if (!G.carGroup) return;
    G.carGroup.traverse((obj) => {
      if (obj.isMesh && obj.material && obj.material.color) {
        if (obj.userData.isBodyPaint || obj.material.color.getHex() === originalCarColorHex) {
          obj.userData.isBodyPaint = true;
          obj.material.color.setHex(hexNum);
        }
      }
    });
    if (G.looseMeshes) {
      Object.values(G.looseMeshes).forEach((grp) => {
        if (!grp) return;
        grp.traverse((m) => {
          if (m.isMesh && m.material && (m.userData.isBodyPaint || m.material.color.getHex() === originalCarColorHex)) {
            m.userData.isBodyPaint = true;
            m.material.color.setHex(hexNum);
          }
        });
      });
    }
  }
  applyCarPaint(selectedColorNum);

  let turntableAngle = 0.55;
  const showroomGroup = new THREE.Group();
  const stageBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.75, 2.95, 0.22, 36),
    new THREE.MeshLambertMaterial({ color: 0x1e293b })
  );
  stageBase.position.y = -0.11;
  showroomGroup.add(stageBase);

  const stageRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.78, 0.045, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0x4ade80 })
  );
  stageRing.rotation.x = Math.PI / 2;
  stageRing.position.y = 0.01;
  showroomGroup.add(stageRing);

  const stageSpot = new THREE.PointLight(0xffffff, 1.35, 14);
  stageSpot.position.set(2.5, 4.2, 3.2);
  showroomGroup.add(stageSpot);
  scene.add(showroomGroup);

  const btnContinue = document.getElementById('btn-menu-continue');
  if (btnContinue && window.GameSave) {
    btnContinue.disabled = !window.GameSave.hasSave();
  }

  document.querySelectorAll('.color-swatch').forEach((swatch) => {
    swatch.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.color-swatch').forEach((s) => s.classList.remove('active'));
      swatch.classList.add('active');
      const hexStr = swatch.getAttribute('data-hex').replace('#', '');
      selectedColorNum = parseInt(hexStr, 16);
      applyCarPaint(selectedColorNum);
    });
  });

  function updateHandHud() {
    const dropBtn = document.getElementById('btn-drop-item');
    if (dropBtn) dropBtn.classList.toggle('hidden', !G.holdingItem || G.holdingItem === 'wrench');
  }

  // Gravidade inteligente: pousa o objeto solto sobre a bancada, carro ou chão (nunca flutua)
  function dropObjectWithGravity(mesh, halfHeight) {
    if (!mesh) return;
    const x = mesh.position.x;
    const z = mesh.position.z;
    // Bancada vermelha da garagem (x: 10.3..12.7, z: -9.5..-8.7, topo y=0.955)
    if (x >= 10.3 && x <= 12.7 && z >= -9.5 && z <= -8.7) {
      mesh.position.y = 0.955 + halfHeight;
      return;
    }
    // Piso da varanda da casa (x: -18.5..-7.5, z: -10.5..-1.5, topo y=0.35)
    if (x >= -18.5 && x <= -7.5 && z >= -10.5 && z <= -1.5) {
      mesh.position.y = 0.35 + halfHeight;
      return;
    }
    // Piso cimentado da garagem (x: -1.2..15.2, z: -9.8..-2.2, topo y=0.08)
    if (x >= -1.2 && x <= 15.2 && z >= -9.8 && z <= -2.2) {
      mesh.position.y = 0.08 + halfHeight;
      return;
    }
    // Chão geral
    mesh.position.y = halfHeight;
  }
    function startGameplay(isContinue) {
    inMainMenu = false;
    scene.remove(showroomGroup);
    scene.background = new THREE.Color(0x93c5fd);
    scene.fog = new THREE.Fog(0x93c5fd, 60, 230);

    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('top-bar').classList.remove('hidden');
    document.getElementById('crosshair').classList.remove('hidden');

    if (isContinue && window.GameSave) {
      window.GameSave.load();
      if (G.carColor) applyCarPaint(G.carColor);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
    } else {
      if (window.GameSave) window.GameSave.clearSave();

      Object.keys(G.assembly).forEach((k) => { G.assembly[k] = false; });
      G.bolts.forEach((b) => { b.tightness = 0; });
      G.jackLift = 0;
      G.jackCorner = null;
      G.holdingItem = null;
      G.toolboxOpen = false;
      G.parts.hood.hingeOpen = false;
      G.parts.trunk.hingeOpen = false;

      if (G.jackMesh) G.jackMesh.position.set(3.2, 0.08, -5.0);
      if (G.toolboxMesh) G.toolboxMesh.position.set(10.0, 1.04, -9.1);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();

      G.carGroup.position.set(5, 0, -6);
      G.carGroup.rotation.set(0, 0, 0);
      G.speed = 0;
      G.rpm = 0;
      G.gear = 'N';
      G.ignition = 0;
      G.headlights = false;
      G.mode = 'walk';
      G.player.x = 2.2;
      G.player.z = -6.0;
      G.player.yaw = -Math.PI / 2;
      G.player.pitch = 0;
      applyCarPaint(selectedColorNum);
    }

    if (window.GameSave) {
      window.GameSave.save();
      window.GameSave.initAutoSave();
    }
    setGear(G.gear || 'N');
    updateHandHud();
    updateHudState();
  }

  document.getElementById('btn-menu-continue').addEventListener('click', (e) => {
    e.stopPropagation();
    enterFullScreenAndAudio();
    startGameplay(true);
  });

  document.getElementById('btn-menu-new').addEventListener('click', (e) => {
    e.stopPropagation();
    enterFullScreenAndAudio();
    startGameplay(false);
  });

  const raycaster = new THREE.Raycaster();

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

  function triggerAction(action, isLongPress) {
    if (!action || inMainMenu) return;

    // Maleta: toque abre/pega/guarda chave; segurar carrega a maleta
    if (action === 'toolboxInteract') {
      window.GameAudio.init();
      if (isLongPress) {
        G.holdingItem = 'toolbox';
        window.GameAudio.playClick(700, 0.05);
      } else if (G.holdingItem === 'wrench') {
        G.holdingItem = null;
        window.GameAudio.playClick(820, 0.05);
      } else if (!G.toolboxOpen) {
        G.toolboxOpen = true;
        window.GameAudio.playClick(620, 0.05);
      } else {
        G.holdingItem = 'wrench';
        window.GameAudio.playClick(950, 0.05);
      }
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHandHud();
      return;
    }

    // Macaco jacaré: toque bombeia o canto; segurar recolhe o macaco
    if (action === 'jackInteract') {
      window.GameAudio.init();
      if (G.jackCorner) {
        if (isLongPress) {
          G.jackLift = 0;
          G.jackCorner = null;
          G.holdingItem = 'jack';
          window.GameAudio.playClick(620, 0.06);
        } else {
          G.jackLift = G.jackLift > 0.5 ? 0 : 1;
          window.GameAudio.playClick(520, 0.08);
        }
      } else {
        G.holdingItem = 'jack';
        window.GameAudio.playClick(700, 0.05);
      }
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHandHud();
      return;
    }

    // Posiciona o macaco jacaré em um dos 4 cantos do carro
    if (action === 'placeJack' && G.holdingItem === 'jack') {
      const spot = G.currentTarget;
      G.holdingItem = null;
      G.jackCorner = spot.corner;
      G.jackLift = 0;
      const worldPt = new THREE.Vector3(spot.localX, 0.08, spot.localZ).applyMatrix4(G.carGroup.matrixWorld);
      G.jackMesh.position.set(worldPt.x, 0.08, worldPt.z);
      G.jackMesh.rotation.y = G.carGroup.rotation.y + (spot.localX > 0 ? -Math.PI / 2 : Math.PI / 2);
      window.GameAudio.playClick(600, 0.07);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHandHud();
      return;
    }

    // Dobradiças do capô e porta-malas
    if (action === 'toggleHoodHinge') {
      G.parts.hood.hingeOpen = !G.parts.hood.hingeOpen;
      window.GameAudio.playClick(450, 0.06);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      return;
    }
    if (action === 'toggleTrunkHinge') {
      G.parts.trunk.hingeOpen = !G.parts.trunk.hingeOpen;
      window.GameAudio.playClick(450, 0.06);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      return;
    }

    if (action === 'pickupPart') {
      G.holdingItem = G.currentTarget.partId;
      window.GameAudio.playClick(680, 0.05);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHandHud();
      return;
    }

    if (action === 'installPart' && G.holdingItem === G.currentTarget.partId) {
      const pid = G.currentTarget.partId;
      if (pid.startsWith('wheel')) {
        const neededCorner = pid.replace('wheel', '');
        if (G.jackCorner !== neededCorner || G.jackLift < 0.8) {
          alert('Coloque o macaco jacaré neste canto e levante o carro antes de encaixar a roda!');
          return;
        }
      }
      G.assembly[pid] = true;
      G.holdingItem = null;
      window.GameAudio.playClick(840, 0.06);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHandHud();
      return;
    }

    // Remover peça já montada (segurar o dedo quando todos os parafusos estiverem em 0/3)
    if (action === 'detachPart' || (G.parts[action] && isLongPress)) {
      const pid = G.currentTarget.partId || action;
      const boltsOfPart = G.bolts.filter((b) => b.partId === pid);
      if (boltsOfPart.some((b) => b.tightness > 0)) {
        alert('Solte todos os parafusos desta peça com a Chave de Boca (0/3) antes de remover!');
        return;
      }
      if (pid.startsWith('wheel')) {
        const neededCorner = pid.replace('wheel', '');
        if (G.jackCorner !== neededCorner || G.jackLift < 0.8) {
          alert('Levante este canto com o macaco jacaré antes de tirar a roda!');
          return;
        }
      }
      G.assembly[pid] = false;
      if (G.parts[pid]) G.parts[pid].open = false;
      const loose = G.looseMeshes[pid];
      if (loose) {
        loose.position.set(G.player.x - Math.sin(G.player.yaw) * 0.9, 1.0, G.player.z - Math.cos(G.player.yaw) * 0.9);
        dropObjectWithGravity(loose, 0.14);
      }
      window.GameAudio.playClick(520, 0.06);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      return;
    }

    // Parafuso com 3 etapas de aperto (toque aperta +1 até 3/3; segurar desparafusa -1 até 0/3)
    if (action === 'bolt' && G.holdingItem === 'wrench') {
      const b = G.currentTarget;
      if (isLongPress) {
        b.tightness = Math.max(0, b.tightness - 1);
        window.GameAudio.playClick(720, 0.05);
      } else {
        b.tightness = Math.min(3, b.tightness + 1);
        window.GameAudio.playClick(950 + b.tightness * 120, 0.05);
      }
      if (G.syncBoltVisuals) G.syncBoltVisuals();
      return;
    }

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
      if (action === 'hood') G.parts.hood.hingeOpen = false;
      if (action === 'trunk') G.parts.trunk.hingeOpen = false;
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
  const activePointers = new Map();
  let lastPinchDist = 0;
  let tapStartTime = 0;
  let tapMoved = false;

  function toggleEnterCar() {
    window.GameAudio.init();
    joyId = null;
    activePointers.clear();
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
    if (inMainMenu) return;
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

  document.getElementById('btn-key-quick').addEventListener('click', () => triggerAction('ignition', false));
  document.getElementById('btn-light-quick').addEventListener('click', () => triggerAction('headlights', false));

  document.getElementById('btn-drop-item').addEventListener('click', (e) => {
    e.stopPropagation();
    const item = G.holdingItem;
    if (item === 'toolbox' && G.toolboxMesh) {
      dropObjectWithGravity(G.toolboxMesh, 0.08);
    } else if (item === 'jack' && G.jackMesh) {
      dropObjectWithGravity(G.jackMesh, 0.08);
    } else if (item && G.looseMeshes[item]) {
      const m = G.looseMeshes[item];
      m.position.set(G.player.x - Math.sin(G.player.yaw) * 0.9, 1.0, G.player.z - Math.cos(G.player.yaw) * 0.9);
      dropObjectWithGravity(m, 0.14);
    }
    G.holdingItem = null;
    if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
    updateHandHud();
  });

  document.getElementById('btn-zoom').addEventListener('click', function (e) {
    e.stopPropagation();
    G.zoomed = !G.zoomed;
    camera.fov = G.zoomed ? 28 : 65;
    camera.updateProjectionMatrix();
    this.textContent = G.zoomed ? '🔍 1x' : '🔍 Zoom';
  });

  document.getElementById('btn-audio').addEventListener('click', function (e) {
    e.stopPropagation();
    const on = window.GameAudio.toggle();
    this.textContent = on ? '🔊' : '🔇';
  });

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

  // Suporte a giro com 1 dedo + Pinça com 2 dedos na câmera externa 360°
  renderer.domElement.addEventListener('pointerdown', function (e) {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 1) {
      tapStartTime = performance.now();
      tapMoved = false;
      lastPinchDist = 0;
    } else if (activePointers.size === 2) {
      tapMoved = true;
      const pts = Array.from(activePointers.values());
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });

  renderer.domElement.addEventListener('pointermove', function (e) {
    if (!activePointers.has(e.pointerId)) return;
    const prev = activePointers.get(e.pointerId);
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist > 0 && G.mode === 'drive' && G.camMode === 1) {
        const delta = dist - lastPinchDist;
        G.extCamDist = Math.max(3.4, Math.min(13.5, (G.extCamDist || 6.8) - delta * 0.022));
      }
      lastPinchDist = dist;
      return;
    }

    if (Math.hypot(dx, dy) > 6) tapMoved = true;

    if (inMainMenu) {
      turntableAngle += dx * 0.012;
      return;
    }

    const sens = G.zoomed ? 0.0020 : 0.0045;
    G.player.yaw -= dx * sens;
    G.player.pitch = Math.max(-1.1, Math.min(1.1, G.player.pitch - dy * sens));
  });

  function endLook(e) {
    const wasSingle = (activePointers.size === 1 && activePointers.has(e.pointerId));
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) lastPinchDist = 0;

    if (wasSingle && !inMainMenu && !tapMoved && G.currentTarget) {
      const heldMs = performance.now() - tapStartTime;
      triggerAction(G.currentTarget.action, heldMs >= 320);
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

  setGear(G.gear || 'N');

  document.querySelectorAll('[data-gear]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      setGear(btn.getAttribute('data-gear'));
    });
  });

  let lastTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (inMainMenu) {
      if (activePointers.size === 0) turntableAngle += dt * 0.65;
      showroomGroup.position.set(G.carGroup.position.x, 0, G.carGroup.position.z);
      G.carGroup.rotation.y = turntableAngle;
      stageRing.rotation.z = turntableAngle;

      const cx = G.carGroup.position.x + Math.sin(0.35) * 5.6;
      const cz = G.carGroup.position.z + Math.cos(0.35) * 5.6;
      camera.up.set(0, 1, 0);
      camera.position.set(cx, 1.95, cz);
      camera.lookAt(G.carGroup.position.x, 0.85, G.carGroup.position.z);
      camera.rotation.z = 0;

      renderer.render(scene, camera);
      return;
    }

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
        
