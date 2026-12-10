window.addEventListener('DOMContentLoaded', () => {
  window.Game = window.Game || {};
  const G = window.Game;

  const dz = -28;
  const startCarX = 5;
  const startCarZ = -12.2 + dz; // -40.2
  const startPlayerPos = { x: 2.2, y: 1.62, z: -10.5 + dz, yaw: -0.6, pitch: 0 };

  const ALL_PART_IDS = [
    'doorL', 'doorR', 'hood', 'trunk',
    'wheelFL', 'wheelFR', 'wheelRL', 'wheelRR',
    'oilPan', 'block', 'piston1', 'piston2', 'piston3', 'piston4',
    'head', 'radiator', 'coolantTank', 'battery', 'brakeReservoir'
  ];

  // Estado inicial padrão
  G.carColor = G.carColor || 0x22c55e;
  G.mode = 'walk';
  G.camMode = 4;
  G.motoCamMode = 0; // 0 = estilo GTA, 1 = primeira pessoa (tanque + guidão)
  G.motoWheelie = 0;
  G.money = 500;
  G.fuel = 100;
  G.motoFuel = 100;
  G.motoSpeed = 0;
  G.motoSteer = 0;
  G.jerrycanFuel = 100;
  G.coolant = 100;
  G.engineOil = 100;
  G.brakeFluid = 100;
  G.battery = 14.1;
  G.engineTemp = 28;
  G.oilPressure = 0;
  G.odometer = 0;
  G.rpm = 0;
  G.speed = 0;
  G.gear = 'N';
  G.steerAngle = 0;
  G.ignition = 0;
  G.headlights = false;
  G.ratchetTighten = true;
  G.toolboxOpen = false;
  G.isRefueling = false;
  G.isMotoRefueling = false;
  G.player = { ...startPlayerPos };
  G.input = { joyX: 0, joyY: 0, left: false, right: false, gas: false, brake: false };
  G.assembly = {};
  G.parts = {
    doorL: { open: false, hingeOpen: false, anim: 0 },
    doorR: { open: false, hingeOpen: false, anim: 0 },
    hood: { open: false, hingeOpen: false, anim: 0 },
    trunk: { open: false, hingeOpen: false, anim: 0 },
    fuelDoor: { open: false, anim: 0 }
  };

  const canvas = document.getElementById('game-canvas');
  if (!canvas || typeof THREE === 'undefined') return;

  // ==================== RENDERER, CENA E ILUMINAÇÃO ====================
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7dd3fc);
  scene.fog = new THREE.Fog(0x7dd3fc, 160, 520);

  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.12, 600);
  const raycaster = new THREE.Raycaster();

  const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.95);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfffbeb, 0.85);
  sunLight.position.set(45, 90, 35);
  scene.add(sunLight);

  G.renderer = renderer;
  G.scene = scene;
  G.camera = camera;
  G.interactables = [];
  G.houseOpenables = [];
  G.lastCamTouchTime = performance.now();

  if (typeof window.buildWorld === 'function') window.buildWorld(scene);
  if (typeof window.buildCar === 'function') window.buildCar(scene);

  // Posiciona o Barão 76 na garagem ao fundo
  if (G.carGroup) {
    G.carGroup.position.set(startCarX, 0, startCarZ);
    G.carGroup.rotation.set(0, 0, 0);
  }

  // ==================== AJUSTE DO TELHADO (4 RETÂNGULOS INCLINADOS) E VARANDA ====================
  function buildOrFixHouseRoofAndVeranda() {
    if (!scene) return;
    const oldFix = scene.getObjectByName('wallen_roof_veranda_fix');
    if (oldFix) scene.remove(oldFix);

    const fixGroup = new THREE.Group();
    fixGroup.name = 'wallen_roof_veranda_fix';

    // Esconde telhados antigos sobrepostos da casa (próximos à área da fazenda)
    scene.traverse((obj) => {
      if (!obj.isMesh || obj === fixGroup) return;
      const n = (obj.name || '').toLowerCase();
      const pos = new THREE.Vector3();
      obj.getWorldPosition(pos);
      const nearHouse = Math.abs(pos.x) < 35 && pos.z < 10 && pos.z > -75;
      if (nearHouse && pos.y > 2.7 && (n.includes('roof') || n.includes('telhado') || obj.geometry?.type === 'ConeGeometry')) {
        obj.visible = false;
      }
    });

    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x4a2518,
      roughness: 0.75,
      metalness: 0.08,
      side: THREE.DoubleSide
    });
    const beamMat = new THREE.MeshStandardMaterial({
      color: 0x6b3e26,
      roughness: 0.8,
      metalness: 0.05
    });

    // Base da casa + varanda em torno de x: [-12, 12], z: [-48, -28]
    const centerX = 0;
    const centerZ = -38;
    const ridgeY = 4.65;
    const eaveY = 3.05;
    const slopeLen = 10.6;
    const slopeAngle = Math.atan2(ridgeY - eaveY, slopeLen * 0.86);

    // 4 retângulos inclinados (Norte, Sul, Leste, Oeste) encaixando nos cantos
    const panelSpecs = [
      { pos: [centerX, 3.85, centerZ - 5.1], rot: [slopeAngle, 0, 0], size: [22.4, 0.16, slopeLen] },
      { pos: [centerX, 3.85, centerZ + 5.1], rot: [-slopeAngle, 0, 0], size: [22.4, 0.16, slopeLen] },
      { pos: [centerX - 5.4, 3.85, centerZ], rot: [0, 0, -slopeAngle], size: [slopeLen, 0.16, 18.2] },
      { pos: [centerX + 5.4, 3.85, centerZ], rot: [0, 0, slopeAngle], size: [slopeLen, 0.16, 18.2] }
    ];

    panelSpecs.forEach((spec, idx) => {
      const geo = new THREE.BoxGeometry(spec.size[0], spec.size[1], spec.size[2]);
      const mesh = new THREE.Mesh(geo, roofMat);
      mesh.name = `roof_panel_${idx}`;
      mesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      mesh.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
      fixGroup.add(mesh);
    });

    // Travessões superiores da varanda ligando os pilares em ambos os lados
    const leftBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 17.8), beamMat);
    leftBeam.position.set(-10.6, 2.96, centerZ);
    fixGroup.add(leftBeam);

    const rightBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 17.8), beamMat);
    rightBeam.position.set(10.6, 2.96, centerZ);
    fixGroup.add(rightBeam);

    const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.18, 0.18), beamMat);
    frontBeam.position.set(centerX, 2.96, centerZ + 8.9);
    fixGroup.add(frontBeam);

    const backBeam = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.18, 0.18), beamMat);
    backBeam.position.set(centerX, 2.96, centerZ - 8.9);
    fixGroup.add(backBeam);

    scene.add(fixGroup);
  }

  buildOrFixHouseRoofAndVeranda();

  window.setCarColor = function (hexColor) {
    G.carColor = hexColor;
    if (G.carGroup) {
      G.carGroup.traverse((obj) => {
        if (obj.isMesh && obj.material && obj.material.color && (obj.userData.isBodyPaint || obj.material.color.getHex() === 0x22c55e)) {
          obj.material.color.setHex(hexColor);
        }
      });
    }
    if (G.looseMeshes) {
      Object.values(G.looseMeshes).forEach((grp) => {
        grp.traverse((obj) => {
          if (obj.isMesh && obj.material && obj.material.color && obj.userData.isBodyPaint) {
            obj.material.color.setHex(hexColor);
          }
        });
      });
    }
  };

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ==================== SAVE / LOAD ====================
  function findExistingSaveEntry() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        const val = localStorage.getItem(key);
        if (val && val.startsWith('{') && (val.includes('assembly') || val.includes('money') || val.includes('fuel') || val.includes('carPos') || val.includes('bolts'))) {
          return { key, raw: val };
        }
      }
    } catch (e) {}
    return null;
  }

  let activeSaveKey = 'vivendo_e_conquistando_save_v1';
  const existingSave = findExistingSaveEntry();
  if (existingSave) activeSaveKey = existingSave.key;

  function saveGame() {
    try {
      const data = {
        money: G.money,
        fuel: G.fuel,
        motoFuel: G.motoFuel,
        jerrycanFuel: G.jerrycanFuel,
        coolant: G.coolant,
        engineOil: G.engineOil,
        brakeFluid: G.brakeFluid,
        battery: G.battery,
        odometer: G.odometer,
        carColor: G.carColor,
        assembly: G.assembly,
        bolts: G.bolts ? G.bolts.map((b) => ({ boltKey: b.boltKey, tightness: b.tightness })) : [],
        carPos: G.carGroup ? { x: G.carGroup.position.x, y: G.carGroup.position.y, z: G.carGroup.position.z, ry: G.carGroup.rotation.y } : null,
        motoPos: G.motoGroup ? { x: G.motoGroup.position.x, y: G.motoGroup.position.y, z: G.motoGroup.position.z, ry: G.motoGroup.rotation.y } : null,
        playerPos: { x: G.player.x, y: G.player.y, z: G.player.z, yaw: G.player.yaw }
      };
      localStorage.setItem(activeSaveKey, JSON.stringify(data));
    } catch (e) {}
  }

  function loadGame() {
    try {
      const entry = findExistingSaveEntry();
      if (!entry) return false;
      const data = JSON.parse(entry.raw);
      if (typeof data.money === 'number') G.money = data.money;
      if (typeof data.fuel === 'number') G.fuel = data.fuel;
      if (typeof data.motoFuel === 'number') G.motoFuel = data.motoFuel;
      if (typeof data.jerrycanFuel === 'number') G.jerrycanFuel = data.jerrycanFuel;
      if (typeof data.coolant === 'number') G.coolant = data.coolant;
      if (typeof data.engineOil === 'number') G.engineOil = data.engineOil;
      if (typeof data.brakeFluid === 'number') G.brakeFluid = data.brakeFluid;
      if (typeof data.battery === 'number') G.battery = data.battery;
      if (typeof data.odometer === 'number') G.odometer = data.odometer;
      const savedCol = data.carColor || data.bodyColor;
      if (savedCol) window.setCarColor(savedCol);
      if (data.assembly) {
        ALL_PART_IDS.forEach((id) => {
          G.assembly[id] = (typeof data.assembly[id] === 'boolean') ? data.assembly[id] : true;
        });
      }
      if (Array.isArray(data.bolts) && G.bolts) {
        data.bolts.forEach((sb) => {
          const b = G.bolts.find((item) => item.boltKey === sb.boltKey);
          if (b && typeof sb.tightness === 'number') b.tightness = sb.tightness;
        });
      }
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (data.carPos && G.carGroup) {
        G.carGroup.position.set(data.carPos.x, data.carPos.y, data.carPos.z);
        G.carGroup.rotation.y = data.carPos.ry || 0;
      }
      if (data.motoPos && G.motoGroup) {
        G.motoGroup.position.set(data.motoPos.x, data.motoPos.y, data.motoPos.z);
        G.motoGroup.rotation.y = data.motoPos.ry || 0;
      }
      if (data.playerPos) {
        G.player.x = data.playerPos.x;
        G.player.y = data.playerPos.y;
        G.player.z = data.playerPos.z;
        G.player.yaw = data.playerPos.yaw || 0;
      }
      buildOrFixHouseRoofAndVeranda();
      return true;
    } catch (e) {
      return false;
    }
  }

  setInterval(() => {
    const hudEl = document.getElementById('hud');
    if (hudEl && !hudEl.classList.contains('hidden')) saveGame();
  }, 6000);

  // ==================== TELA INICIAL, CORES E SAÍDA ====================
  const btnContinue = document.getElementById('btn-continue');
  if (existingSave && btnContinue) btnContinue.classList.remove('hidden');

  let selectedColor = 0x22c55e;
  document.querySelectorAll('.swatch').forEach((sw) => {
    sw.addEventListener('click', () => {
      document.querySelectorAll('.swatch').forEach((s) => s.classList.remove('active'));
      sw.classList.add('active');
      selectedColor = parseInt(sw.dataset.color, 16);
      window.setCarColor(selectedColor);
    });
  });

  function enterGame(modeType) {
    if (window.GameAudio) window.GameAudio.init();
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');

    if (modeType === 'continue') {
      loadGame();
      G.mode = 'walk';
    } else if (modeType === 'quick') {
      window.setCarColor(selectedColor);
      ALL_PART_IDS.forEach((id) => { G.assembly[id] = true; });
      if (G.bolts) G.bolts.forEach((b) => { b.tightness = 3; });
      if (G.carGroup) {
        G.carGroup.position.set(startCarX, 0, startCarZ);
        G.carGroup.rotation.set(0, 0, 0);
      }
      G.money = 500;
      G.fuel = 100;
      G.motoFuel = 100;
      G.coolant = 100;
      G.engineOil = 100;
      G.brakeFluid = 100;
      G.battery = 14.1;
      G.ignition = 2;
      G.gear = 'N';
      G.speed = 0;
      G.rpm = 950;
      G.mode = 'drive';
      G.camMode = 4;
      G.player.yaw = 0;
      G.player.pitch = 0;
      G.lastCamTouchTime = performance.now();
      if (window.GameAudio) window.GameAudio.playStarter();
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      buildOrFixHouseRoofAndVeranda();
      saveGame();
    } else {
      window.setCarColor(selectedColor);
      ALL_PART_IDS.forEach((id) => { G.assembly[id] = false; });
      if (G.bolts) G.bolts.forEach((b) => { b.tightness = 0; });
      if (G.carGroup) {
        G.carGroup.position.set(startCarX, 0, startCarZ);
        G.carGroup.rotation.set(0, 0, 0);
      }
      G.money = 500;
      G.fuel = 25;
      G.motoFuel = 100;
      G.jerrycanFuel = 100;
      G.coolant = 0;
      G.engineOil = 0;
      G.brakeFluid = 0;
      G.battery = 12.6;
      G.ignition = 0;
      G.gear = 'N';
      G.speed = 0;
      G.rpm = 0;
      G.mode = 'walk';
      G.player = { ...startPlayerPos };
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      buildOrFixHouseRoofAndVeranda();
      saveGame();
    }
    syncModeUI();
  }

  document.getElementById('btn-continue')?.addEventListener('click', () => enterGame('continue'));
  document.getElementById('btn-new-game')?.addEventListener('click', () => enterGame('new'));
  document.getElementById('btn-quick-start')?.addEventListener('click', () => enterGame('quick'));

  document.getElementById('btn-exit-app')?.addEventListener('click', (e) => {
    e.preventDefault();
    saveGame();
    try {
      if (window.AndroidApp && typeof window.AndroidApp.exitApp === 'function') {
        window.AndroidApp.exitApp();
        return;
      }
      if (window.Capacitor?.Plugins?.App?.exitApp) {
        window.Capacitor.Plugins.App.exitApp();
        return;
      }
      if (navigator.app?.exitApp) {
        navigator.app.exitApp();
        return;
      }
      window.open('', '_self');
      window.close();
    } catch (err) {}
  });

  document.getElementById('btn-menu')?.addEventListener('click', () => {
    saveGame();
    G.isRefueling = false;
    G.isMotoRefueling = false;
    G.ignition = 0;
    G.motoSpeed = 0;
    G.motoWheelie = 0;
    if (G.mode === 'moto') G.mode = 'walk';
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('start-screen').classList.remove('hidden');
    if (findExistingSaveEntry() && btnContinue) btnContinue.classList.remove('hidden');
  });

  // ==================== SINCRONIA DE INTERFACE ====================
  const camNames = {
    0: '📷 Interna',
    4: '📷 GTA Traseira',
    1: '📷 Externa 360°',
    2: '📷 Capô / Frente',
    3: '📷 Lateral'
  };
  const motoCamNames = {
    0: '📷 Moto GTA',
    1: '📷 Moto 1ª Pessoa'
  };
  const camOrder = [0, 4, 1, 2, 3];

  function clearInteractionPrompt() {
    G.currentTarget = null;
    const ids = ['interact-prompt', 'prompt-box', 'target-prompt', 'action-prompt', 'hud-prompt', 'world-prompt', 'tap-prompt'];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = '';
        el.classList.add('hidden');
        el.style.display = 'none';
      }
    });
    document.querySelectorAll('[data-interaction-prompt], .interaction-prompt, .world-prompt, .tap-prompt').forEach((el) => {
      el.textContent = '';
      el.classList.add('hidden');
      el.style.display = 'none';
    });
    // Oculta balões flutuantes com texto "Toque:" quando estiver em modo moto
    if (G.mode === 'moto') {
      document.querySelectorAll('div, span, p, button, label').forEach((el) => {
        if (el.children.length === 0 && el.textContent && el.textContent.includes('Toque:')) {
          el.style.display = 'none';
        }
      });
    }
  }

  function syncModeUI() {
    const isCarDrive = G.mode === 'drive';
    const isMotoDrive = G.mode === 'moto';
    const isVehicleControl = isCarDrive || isMotoDrive;

    document.getElementById('walk-controls').classList.toggle('hidden', isVehicleControl);
    document.getElementById('drive-controls').classList.toggle('hidden', !isVehicleControl);
    document.getElementById('car-telemetry').classList.toggle('hidden', !isCarDrive);

    const btnCam = document.getElementById('btn-cam');
    const btnIgn = document.getElementById('btn-ignition');
    const btnLights = document.getElementById('btn-lights');
    const btnDrop = document.getElementById('btn-drop');
    const btnRatchet = document.getElementById('btn-ratchet-dir');
    const crosshair = document.getElementById('crosshair');

    btnCam.classList.toggle('hidden', !isVehicleControl);
    btnIgn.classList.toggle('hidden', !isCarDrive);
    btnLights.classList.toggle('hidden', !isCarDrive);

    if (isVehicleControl) {
      clearInteractionPrompt();
      if (isCarDrive) {
        btnCam.textContent = camNames[G.camMode] || '📷 Câmera';
        btnIgn.textContent = G.ignition >= 2 ? '🔑 ON' : '🔑 OFF';
        btnLights.textContent = G.headlights ? '💡 ON' : '💡 OFF';
      } else if (isMotoDrive) {
        btnCam.textContent = motoCamNames[G.motoCamMode || 0] || '📷 Moto GTA';
      }
      btnDrop.classList.add('hidden');
      btnRatchet.classList.add('hidden');
      crosshair.classList.toggle('hidden', !isCarDrive || G.camMode !== 0);
    } else {
      crosshair.classList.remove('hidden');
      const hasItem = !!G.holdingItem || !!G.heldPump;
      btnDrop.classList.toggle('hidden', !hasItem);
      btnRatchet.classList.toggle('hidden', G.holdingItem !== 'wrench');
      btnRatchet.textContent = G.ratchetTighten ? '🔧 Apertar' : '🔧 Folgar';
    }
  }

  document.getElementById('btn-cam')?.addEventListener('click', () => {
    if (G.mode === 'moto') {
      G.motoCamMode = ((G.motoCamMode || 0) + 1) % 2;
      G.player.yaw = 0;
      G.player.pitch = 0;
      G.lastCamTouchTime = performance.now();
      if (window.GameAudio) window.GameAudio.playClick(520, 0.04);
      syncModeUI();
      return;
    }
    const idx = camOrder.indexOf(G.camMode);
    G.camMode = camOrder[(idx + 1) % camOrder.length];
    G.player.yaw = 0;
    G.player.pitch = 0;
    G.lastCamTouchTime = performance.now();
    syncModeUI();
  });

  document.getElementById('btn-ignition')?.addEventListener('click', () => {
    if (G.ignition >= 2) {
      G.ignition = 0;
      if (window.GameAudio) window.GameAudio.playClick(260, 0.08);
    } else {
      G.ignition = 2;
      if (window.GameAudio) window.GameAudio.playStarter();
    }
    syncModeUI();
  });

  document.getElementById('btn-lights')?.addEventListener('click', () => {
    G.headlights = !G.headlights;
    if (window.GameAudio) window.GameAudio.playClick(600, 0.05);
    syncModeUI();
  });

  let zoomed = false;
  document.getElementById('btn-zoom')?.addEventListener('click', () => {
    zoomed = !zoomed;
    camera.fov = zoomed ? 36 : 65;
    camera.updateProjectionMatrix();
  });

  document.getElementById('btn-drop')?.addEventListener('click', () => {
    G.isRefueling = false;
    G.isMotoRefueling = false;
    if (G.heldPump) {
      G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
      G.heldPump.nozzleGroup.rotation.set(0, 0, 0);
      G.heldPump.syncHose();
      G.heldPump.updatePumpScreen(G.heldPump.litersDispensed, G.heldPump.totalCost, false);
      G.heldPump = null;
    }
    if (G.holdingItem) {
      if (G.holdingItem === 'jack') G.jackCorner = null;
      G.holdingItem = null;
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
    }
    syncModeUI();
  });

  document.getElementById('btn-ratchet-dir')?.addEventListener('click', () => {
    G.ratchetTighten = !G.ratchetTighten;
    if (window.GameAudio) window.GameAudio.playClick(540, 0.04);
    syncModeUI();
  });

  document.getElementById('btn-sound')?.addEventListener('click', (e) => {
    if (window.GameAudio) {
      const on = window.GameAudio.toggle();
      e.currentTarget.textContent = on ? '🔊' : '🔇';
    }
  });

  // ==================== JOYSTICK VIRTUAL ====================
  const joyZone = document.getElementById('joy-zone');
  const joyStick = document.getElementById('joy-stick');
  let joyTouchId = null;

  if (joyZone && joyStick) {
    joyZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      updateJoystick(t.clientX, t.clientY);
    }, { passive: false });

    joyZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === joyTouchId) {
          updateJoystick(t.clientX, t.clientY);
          break;
        }
      }
    }, { passive: false });

    const resetJoy = (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === joyTouchId) {
          joyTouchId = null;
          G.input.joyX = 0;
          G.input.joyY = 0;
          joyStick.style.transform = 'translate(0px, 0px)';
          break;
        }
      }
    };
    joyZone.addEventListener('touchend', resetJoy);
    joyZone.addEventListener('touchcancel', resetJoy);
  }

  function updateJoystick(cx, cy) {
    const rect = joyZone.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = cx - centerX;
    let dy = cy - centerY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
    G.input.joyX = dx / maxR;
    G.input.joyY = dy / maxR;
  }

  // ==================== PEDAIS, VOLANTE E CÂMBIO ====================
  function bindHoldBtn(id, key) {
    const el = document.getElementById(id);
    if (!el) return;
    const setDown = (e) => { e.preventDefault(); G.input[key] = true; el.classList.add('pressed'); };
    const setUp = (e) => { e.preventDefault(); G.input[key] = false; el.classList.remove('pressed'); };
    el.addEventListener('touchstart', setDown, { passive: false });
    el.addEventListener('touchend', setUp, { passive: false });
    el.addEventListener('touchcancel', setUp, { passive: false });
    el.addEventListener('mousedown', setDown);
    window.addEventListener('mouseup', () => { G.input[key] = false; el.classList.remove('pressed'); });
  }

  bindHoldBtn('btn-left', 'left');
  bindHoldBtn('btn-right', 'right');
  bindHoldBtn('btn-gas', 'gas');
  bindHoldBtn('btn-brake', 'brake');

  document.querySelectorAll('.gear-slot').forEach((slot) => {
    slot.addEventListener('touchstart', (e) => {
      e.preventDefault();
      selectGear(slot.dataset.gear);
    }, { passive: false });
    slot.addEventListener('click', () => selectGear(slot.dataset.gear));
  });

  function selectGear(g) {
    G.gear = g;
    document.querySelectorAll('.gear-slot').forEach((s) => {
      s.classList.toggle('active', s.dataset.gear === g);
    });
    if (window.GameAudio) window.GameAudio.playClick(360, 0.05);
  }

  // ==================== OLHAR E INTERAÇÃO ====================
  let lookTouchId = null;
  let lookStartX = 0;
  let lookStartY = 0;
  let lookLastX = 0;
  let lookLastY = 0;
  let touchStartTime = 0;
  let holdTimer = null;
  let holdTriggered = false;

  canvas.addEventListener('touchstart', (e) => {
    if (window.GameAudio && !window.GameAudio.isEnabled()) window.GameAudio.init();
    const t = e.changedTouches[0];
    lookTouchId = t.identifier;
    lookStartX = lookLastX = t.clientX;
    lookStartY = lookLastY = t.clientY;
    touchStartTime = performance.now();
    holdTriggered = false;
    G.isLookingCam = false;

    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      if (Math.hypot(lookLastX - lookStartX, lookLastY - lookStartY) < 14) {
        holdTriggered = true;
        handleLongPressInteraction();
      }
    }, 520);
  }, { passive: true });

  canvas.addEventListener('touchmove', (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId) {
        const dx = t.clientX - lookLastX;
        const dy = t.clientY - lookLastY;
        lookLastX = t.clientX;
        lookLastY = t.clientY;

        if (Math.hypot(lookLastX - lookStartX, lookLastY - lookStartY) > 10) {
          clearTimeout(holdTimer);
          G.isLookingCam = true;
          G.lastCamTouchTime = performance.now();
        }

        const sens = 0.0048;
        G.player.yaw -= dx * sens;
        G.player.pitch -= dy * sens;
        break;
      }
    }
  }, { passive: true });

  canvas.addEventListener('touchend', (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId) {
        clearTimeout(holdTimer);
        const moved = Math.hypot(t.clientX - lookStartX, t.clientY - lookStartY);
        const elapsed = performance.now() - touchStartTime;
        G.isLookingCam = false;
        G.lastCamTouchTime = performance.now();

        if (!holdTriggered && moved < 14 && elapsed < 480) {
          handleTapInteraction();
        }
        lookTouchId = null;
        break;
      }
    }
  });

  canvas.addEventListener('click', () => {
    if (!('ontouchstart' in window)) handleTapInteraction();
  });

  function isPointingNearMotoTankCap() {
    if (!G.motoGroup) return false;
    G.motoGroup.updateMatrixWorld(true);
    // Posição da tampa do tanque na parte superior/frontal do tanque da Titan 99
    const tankCapWorld = new THREE.Vector3(0, 0.92, 0.24).applyMatrix4(G.motoGroup.matrixWorld);
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    const toCap = tankCapWorld.clone().sub(camera.position);
    const dist = toCap.length();
    if (dist > 3.6) return false;
    toCap.normalize();
    const angle = camDir.angleTo(toCap);
    return angle < 0.34;
  }

  function handleLongPressInteraction() {
    const u = G.currentTarget;
    if (!u || G.mode !== 'walk') return;
    if ((u.action === 'detachPart' || G.parts[u.action]) && u.partId) {
      const partBolts = (G.bolts || []).filter((b) => b.partId === u.partId);
      const allLoose = partBolts.every((b) => b.tightness <= 0);
      if (allLoose) {
        G.assembly[u.partId] = false;
        G.holdingItem = u.partId;
        if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
        if (window.GameAudio) window.GameAudio.playClick(300, 0.08);
        syncModeUI();
      }
    }
  }

  function handleTapInteraction() {
    if (G.mode === 'moto' && Math.abs(G.motoSpeed || 0) < 0.8 && G.motoGroup) {
      G.mode = 'walk';
      G.motoSpeed = 0;
      G.motoWheelie = 0;
      G.isMotoRefueling = false;
      G.motoGroup.rotation.x = 0;
      G.player.x = G.motoGroup.position.x + Math.cos(G.motoGroup.rotation.y) * 0.9;
      G.player.z = G.motoGroup.position.z - Math.sin(G.motoGroup.rotation.y) * 0.9;
      G.player.pitch = 0;
      if (window.GameAudio) window.GameAudio.playClick(380, 0.06);
      syncModeUI();
      return;
    }

    const u = G.currentTarget;
    const aimingTankCap = isPointingNearMotoTankCap();

    // Abastecer a moto APENAS ao apontar para a tampa do tanque com o bico da bomba ou galão
    if ((G.heldPump || G.holdingItem === 'jerrycan') && (aimingTankCap || (u && (u.action === 'refuelMoto' || u.action === 'motoTankCap' || /tanque|abastecer/i.test(u.label || ''))))) {
      if (G.holdingItem === 'jerrycan' && G.jerrycanFuel > 0.1) {
        const add = Math.min(20, G.jerrycanFuel, 100 - (G.motoFuel || 0));
        G.motoFuel = Math.min(100, (G.motoFuel || 0) + add);
        G.jerrycanFuel -= add;
        if (window.GameAudio) window.GameAudio.playClick(540, 0.07);
        return;
      }
      if (G.heldPump) {
        G.isMotoRefueling = !G.isMotoRefueling;
        if (window.GameAudio) window.GameAudio.playClick(G.isMotoRefueling ? 560 : 340, 0.07);
        return;
      }
    }

    if (!u) return;

    // Portas e janelas interativas da casa com efeito sonoro dedicado
    if (u.action === 'toggleHouseOpenable' && u.openable) {
      u.openable.open = !u.openable.open;
      const isOpen = u.openable.open;
      const isWindow = u.openable.kind === 'window' || /janela/i.test(u.openable.label || '');
      if (window.GameAudio) {
        if (isWindow && typeof window.GameAudio.playWindowSound === 'function') {
          window.GameAudio.playWindowSound(isOpen);
        } else if (typeof window.GameAudio.playDoorSound === 'function') {
          window.GameAudio.playDoorSound(isOpen);
        } else {
          window.GameAudio.playClick(isOpen ? 520 : 380, 0.05);
        }
      }
      return;
    }

    if (u.action === 'titanMoto') {
      G.isRefueling = false;
      G.isMotoRefueling = false;
      G.mode = 'moto';
      G.motoCamMode = 0;
      G.motoSpeed = 0;
      G.motoSteer = 0;
      G.motoWheelie = 0;
      G.player.yaw = 0;
      G.player.pitch = 0;
      G.lastCamTouchTime = performance.now();
      clearInteractionPrompt();
      if (window.GameAudio) {
        window.GameAudio.playStarter();
        if (typeof window.GameAudio.playMotoMount === 'function') window.GameAudio.playMotoMount();
      }
      syncModeUI();
      return;
    }

    if (u.action === 'refuelCar') {
      if (!G.parts.fuelDoor.open) return;
      if (G.heldPump || G.holdingItem === 'jerrycan') {
        G.isRefueling = !G.isRefueling;
        if (window.GameAudio) window.GameAudio.playClick(G.isRefueling ? 520 : 320, 0.08);
      }
      return;
    }

    if (u.action === 'toggleFuelDoor') {
      G.parts.fuelDoor.open = !G.parts.fuelDoor.open;
      if (window.GameAudio) window.GameAudio.playClick(450, 0.05);
      return;
    }

    if (u.action === 'pumpNozzle' && u.pump) {
      G.isRefueling = false;
      G.isMotoRefueling = false;
      if (G.heldPump && G.heldPump.id === u.pump.id) {
        u.pump.nozzleGroup.position.copy(u.pump.restPos);
        u.pump.nozzleGroup.rotation.set(0, 0, 0);
        u.pump.syncHose();
        u.pump.updatePumpScreen(u.pump.litersDispensed, u.pump.totalCost, false);
        G.heldPump = null;
      } else {
        if (G.heldPump) {
          G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
          G.heldPump.syncHose();
        }
        if (G.holdingItem) G.holdingItem = null;
        G.heldPump = u.pump;
        u.pump.litersDispensed = 0;
        u.pump.totalCost = 0;
        u.pump.updatePumpScreen(0, 0, false);
      }
      if (window.GameAudio) window.GameAudio.playClick(500, 0.06);
      syncModeUI();
      return;
    }

    if (u.action === 'enterDriverSeat') {
      const doorOk = !G.assembly.doorL || G.parts.doorL.open;
      if (doorOk) {
        G.isRefueling = false;
        G.isMotoRefueling = false;
        G.mode = 'drive';
        G.camMode = 4;
        G.player.yaw = 0;
        G.player.pitch = 0;
        G.lastCamTouchTime = performance.now();
        clearInteractionPrompt();
        if (window.GameAudio) window.GameAudio.playClick(420, 0.06);
        syncModeUI();
      }
      return;
    }

    if (u.action === 'exitCar') {
      G.mode = 'walk';
      if (G.carGroup) {
        G.carGroup.updateMatrixWorld(true);
        const exitPt = new THREE.Vector3(1.85, 0, -0.25).applyMatrix4(G.carGroup.matrixWorld);
        G.player.x = exitPt.x;
        G.player.z = exitPt.z;
        G.player.yaw = G.carGroup.rotation.y + Math.PI / 2;
      }
      G.player.pitch = 0;
      if (window.GameAudio) window.GameAudio.playClick(380, 0.06);
      syncModeUI();
      return;
    }

    if (u.action === 'ignition') {
      if (G.ignition >= 2) {
        G.ignition = 0;
        if (window.GameAudio) window.GameAudio.playClick(260, 0.08);
      } else {
        G.ignition = 2;
        if (window.GameAudio) window.GameAudio.playStarter();
      }
      syncModeUI();
      return;
    }

    if (u.action === 'headlights') {
      G.headlights = !G.headlights;
      if (window.GameAudio) window.GameAudio.playClick(600, 0.05);
      syncModeUI();
      return;
    }

    if (u.action === 'toolboxToggleLid') {
      G.toolboxOpen = !G.toolboxOpen;
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameAudio) window.GameAudio.playClick(460, 0.05);
      return;
    }
    if (u.action === 'toolboxTakeWrench') {
      G.holdingItem = 'wrench';
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameAudio) window.GameAudio.playClick(580, 0.05);
      syncModeUI();
      return;
    }
    if (u.action === 'toolboxReturnWrench' && G.holdingItem === 'wrench') {
      G.holdingItem = null;
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameAudio) window.GameAudio.playClick(420, 0.05);
      syncModeUI();
      return;
    }
    if (u.action === 'toolboxPickup') {
      G.holdingItem = G.holdingItem === 'toolbox' ? null : 'toolbox';
      if (window.GameAudio) window.GameAudio.playClick(400, 0.06);
      syncModeUI();
      return;
    }

    if (u.action === 'bolt' && G.holdingItem === 'wrench') {
      if (G.ratchetTighten) {
        u.tightness = Math.min(3, (u.tightness || 0) + 1);
      } else {
        u.tightness = Math.max(0, (u.tightness || 0) - 1);
      }
      if (G.syncBoltVisuals) G.syncBoltVisuals();
      if (window.GameAudio) window.GameAudio.playClick(G.ratchetTighten ? 660 : 410, 0.05);
      return;
    }

    if (u.action === 'pickupPart' && u.partId) {
      G.holdingItem = u.partId;
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameAudio) window.GameAudio.playClick(480, 0.05);
      syncModeUI();
      return;
    }
    if (u.action === 'installPart' && u.partId && G.holdingItem) {
      if (u.partId.startsWith('wheel') && G.holdingItem.startsWith('wheel')) {
        G.assembly[u.partId] = true;
        G.holdingItem = null;
      } else if (G.holdingItem === u.partId) {
        G.assembly[u.partId] = true;
        G.holdingItem = null;
      }
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameAudio) window.GameAudio.playClick(540, 0.06);
      syncModeUI();
      return;
    }

    const fId = u.fluidId || u.fluid;
    if (u.action === 'pickupFluid' && fId) {
      if (G.heldPump) {
        G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
        G.heldPump.syncHose();
        G.heldPump = null;
      }
      G.holdingItem = fId;
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameAudio) window.GameAudio.playClick(470, 0.05);
      syncModeUI();
      return;
    }
    if (u.action === 'fillCoolant' && G.holdingItem === 'coolantBottle') {
      G.coolant = Math.min(100, G.coolant + 25);
      if (window.GameAudio) window.GameAudio.playClick(520, 0.06);
      return;
    }
    if (u.action === 'fillEngineOil' && G.holdingItem === 'oilBottle') {
      G.engineOil = Math.min(100, G.engineOil + 25);
      if (window.GameAudio) window.GameAudio.playClick(520, 0.06);
      return;
    }
    if (u.action === 'fillBrakeFluid' && G.holdingItem === 'brakeBottle') {
      G.brakeFluid = Math.min(100, G.brakeFluid + 25);
      if (window.GameAudio) window.GameAudio.playClick(520, 0.06);
      return;
    }

    if (u.action === 'jackBody') {
      if (G.jackCorner) {
        if ((G.jackLift || 0) <= 0.1) G.jackCorner = null;
      } else {
        G.holdingItem = G.holdingItem === 'jack' ? null : 'jack';
      }
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameAudio) window.GameAudio.playClick(430, 0.05);
      syncModeUI();
      return;
    }
    if (u.action === 'placeJack' && G.holdingItem === 'jack') {
      G.jackCorner = u.corner;
      G.holdingItem = null;
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameAudio) window.GameAudio.playClick(510, 0.06);
      syncModeUI();
      return;
    }
    if (u.action === 'jackPump' && G.jackCorner) {
      G.jackLift = (G.jackLift || 0) > 0.5 ? 0 : 1;
      if (window.GameAudio) window.GameAudio.playClick(340, 0.07);
      return;
    }

    if (u.action === 'toggleDoorLHinge') { G.parts.doorL.hingeOpen = !G.parts.doorL.hingeOpen; if (G.syncAssemblyVisuals) G.syncAssemblyVisuals(); return; }
    if (u.action === 'toggleDoorRHinge') { G.parts.doorR.hingeOpen = !G.parts.doorR.hingeOpen; if (G.syncAssemblyVisuals) G.syncAssemblyVisuals(); return; }
    if (u.action === 'toggleHoodHinge')  { G.parts.hood.hingeOpen  = !G.parts.hood.hingeOpen;  if (G.syncAssemblyVisuals) G.syncAssemblyVisuals(); return; }
    if (u.action === 'toggleTrunkHinge') { G.parts.trunk.hingeOpen = !G.parts.trunk.hingeOpen; if (G.syncAssemblyVisuals) G.syncAssemblyVisuals(); return; }

    if (G.parts && G.parts[u.action]) {
      G.parts[u.action].open = !G.parts[u.action].open;
      if (window.GameAudio) window.GameAudio.playClick(440, 0.05);
    }
  }

  G.onJackSnap = function (cd) {
    G.jackCorner = cd.corner;
    G.holdingItem = null;
    if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
    syncModeUI();
  };

  // ==================== FÍSICA, ABASTECIMENTO, RODAS E CÂMERAS DA TITAN 99 ====================
  let lastCarFuelForEconomy = null;
  let cachedMotoWheels = null;

  function findMotoWheels() {
    if (cachedMotoWheels) return cachedMotoWheels;
    if (!G.motoGroup) return [];
    const wheels = [];
    G.motoGroup.traverse((obj) => {
      const n = (obj.name || '').toLowerCase();
      if (n.includes('wheel') || n.includes('roda') || n.includes('tire') || n.includes('pneu')) {
        wheels.push(obj);
      }
    });
    if (wheels.length === 0) {
      G.motoGroup.children.forEach((ch) => {
        if (ch.isGroup || ch.isMesh) {
          const p = ch.position;
          if (Math.abs(p.z) > 0.35 && p.y < 0.65) wheels.push(ch);
        }
      });
    }
    cachedMotoWheels = wheels;
    return wheels;
  }

  function spinMotoWheels(stepDist) {
    if (!stepDist) return;
    const wheels = findMotoWheels();
    const wheelRadius = 0.32;
    const rotDelta = stepDist / wheelRadius;
    wheels.forEach((w) => {
      w.rotation.x += rotDelta;
    });
  }

  function updateMotoRefuelByPump(dt) {
    if (!G.motoGroup || !G.heldPump || !G.isMotoRefueling) return;
    const aimingTankCap = isPointingNearMotoTankCap();
    const distToMoto = Math.hypot(
      G.motoGroup.position.x - camera.position.x,
      G.motoGroup.position.z - camera.position.z
    );
    if (!aimingTankCap || distToMoto > 3.8 || (G.motoFuel || 0) >= 99.9 || (G.money || 0) <= 0.1) {
      G.isMotoRefueling = false;
      G.heldPump.updatePumpScreen(G.heldPump.litersDispensed || 0, G.heldPump.totalCost || 0, false);
      return;
    }

    const liters = 0.35 * dt;
    const rate = G.heldPump.pricePerLiter || 6.45;
    const cost = liters * rate;
    if (G.money >= cost) {
      G.money -= cost;
      G.motoFuel = Math.min(100, (G.motoFuel || 0) + liters * 8.5);
      G.heldPump.litersDispensed = (G.heldPump.litersDispensed || 0) + liters;
      G.heldPump.totalCost = (G.heldPump.totalCost || 0) + cost;
      G.heldPump.updatePumpScreen(G.heldPump.litersDispensed, G.heldPump.totalCost, true);
    } else {
      G.isMotoRefueling = false;
    }
  }

  function updateTitanMoto(dt) {
    if (!G.motoGroup) return;
    updateMotoRefuelByPump(dt);

    const mx = G.motoGroup.position.x;
    const mz = G.motoGroup.position.z;
    const groundY = G.getSurfaceY
      ? G.getSurfaceY(mx, mz, G.motoGroup.position.y)
      : (G.getTerrainHeight ? G.getTerrainHeight(mx, mz) : 0);

    if (G.mode === 'moto') {
      clearInteractionPrompt();
      const hasFuel = (G.motoFuel || 0) > 0.2;

      const joyXVal = G.input.joyX || 0;
      const steerInput = Math.abs(joyXVal) > 0.05
        ? -joyXVal
        : ((G.input.left ? 1 : 0) - (G.input.right ? 1 : 0));

      G.motoSteer += (steerInput * 0.56 - G.motoSteer) * Math.min(1, dt * 10);

      let accel = 0;
      if (hasFuel && G.input.gas) accel += 15.5;
      if (G.input.brake) accel -= 19.5;

      G.motoSpeed = (G.motoSpeed || 0) + accel * dt;
      // Desaceleração suave ao soltar o acelerador (mantém embalo por mais tempo)
      if (!G.input.gas && !G.input.brake) {
        G.motoSpeed *= Math.pow(0.72, dt);
      }
      G.motoSpeed = Math.max(-6, Math.min(34, G.motoSpeed));

      const speedAbs = Math.abs(G.motoSpeed || 0);
      const speedFactor = Math.max(0, Math.min(1, speedAbs / 6.5));
      const highSpeedPenalty = Math.max(0, Math.min(0.82, (speedAbs - 15) / 15));
      const pullingDown = (G.input.joyY || 0) > 0.25;
      const pullAmount = pullingDown ? Math.min(1, ((G.input.joyY || 0) - 0.25) / 0.75) : 0;

      if (pullingDown && hasFuel && speedAbs > 1.2) {
        const liftPower = (1.65 * (1 - highSpeedPenalty)) * pullAmount * speedFactor;
        G.motoWheelie = (G.motoWheelie || 0) + liftPower * dt;
        if (highSpeedPenalty > 0.2) {
          G.motoWheelie -= highSpeedPenalty * 1.35 * dt;
        }
      } else {
        const dropRate = speedAbs > 16 ? 2.4 : 1.75;
        G.motoWheelie = Math.max(0, (G.motoWheelie || 0) - dropRate * dt);
      }

      const maxWheelieAngle = Math.max(0.18, 0.54 * (1 - highSpeedPenalty * 0.55));
      G.motoWheelie = Math.max(0, Math.min(maxWheelieAngle, G.motoWheelie || 0));

      const wheelieWobble = G.motoWheelie > 0.12
        ? Math.sin(performance.now() * 0.016) * G.motoWheelie * (0.04 + highSpeedPenalty * 0.14)
        : 0;

      const wheelieLiftY = Math.sin(G.motoWheelie) * 0.58;
      G.motoGroup.position.y = groundY + wheelieLiftY;

      let stepDist = 0;
      if (Math.abs(G.motoSpeed) > 0.04) {
        const turnFactor = Math.sign(G.motoSpeed) * Math.min(1, Math.abs(G.motoSpeed) / 3.2);
        const wheelieSteerScale = Math.max(0.35, 1 - (G.motoWheelie / 0.54) * 0.55);
        G.motoGroup.rotation.y += G.motoSteer * 2.45 * turnFactor * wheelieSteerScale * dt;
        stepDist = G.motoSpeed * dt;
        G.motoGroup.position.x += Math.sin(G.motoGroup.rotation.y) * stepDist;
        G.motoGroup.position.z += Math.cos(G.motoGroup.rotation.y) * stepDist;
        spinMotoWheels(stepDist);

        // Consumo econômico para trajeto de ~4 km até a cidade
        if (hasFuel) {
          const fuelRatePerMeter = G.input.gas ? 0.0032 : 0.0008;
          G.motoFuel = Math.max(0, (G.motoFuel || 100) - Math.abs(stepDist) * fuelRatePerMeter);
        }
      }

      const leanAngle = -G.motoSteer * 0.44 + wheelieWobble;
      G.motoGroup.rotation.z += (leanAngle - G.motoGroup.rotation.z) * Math.min(1, dt * 14);
      G.motoGroup.rotation.x = -G.motoWheelie;

      G.player.x = G.motoGroup.position.x;
      G.player.z = G.motoGroup.position.z;

      G.motoGroup.updateMatrixWorld(true);
      const sinY = Math.sin(G.motoGroup.rotation.y);
      const cosY = Math.cos(G.motoGroup.rotation.y);

      if ((G.motoCamMode || 0) === 1) {
        const riderWorld = new THREE.Vector3(0, 1.06, -0.04).applyMatrix4(G.motoGroup.matrixWorld);
        camera.position.copy(riderWorld);

        const yawCam = G.motoGroup.rotation.y + (G.player.yaw || 0) * 0.55;
        const pitchCam = (G.player.pitch || 0) * 0.45 - G.motoWheelie * 0.35;
        const lookDist = 6.5;
        camera.lookAt(
          camera.position.x + Math.sin(yawCam) * Math.cos(pitchCam) * lookDist,
          camera.position.y + Math.sin(pitchCam) * lookDist - 0.18,
          camera.position.z + Math.cos(yawCam) * Math.cos(pitchCam) * lookDist
        );
      } else {
        // Câmera estilo GTA um pouco mais próxima da moto, estável e sem trepidação
        const dist = 2.95;
        const height = 1.55;
        const yawCam = G.motoGroup.rotation.y + (G.player.yaw || 0);
        const camX = G.motoGroup.position.x - Math.sin(yawCam) * dist;
        const camZ = G.motoGroup.position.z - Math.cos(yawCam) * dist;
        const camTerrainY = G.getSurfaceY
          ? G.getSurfaceY(camX, camZ, G.motoGroup.position.y + height)
          : groundY;
        const camY = Math.max(groundY + height, camTerrainY + height);

        camera.position.set(camX, camY, camZ);
        camera.lookAt(
          G.motoGroup.position.x + sinY * 1.8,
          groundY + 0.92 + G.motoWheelie * 0.5,
          G.motoGroup.position.z + cosY * 1.8
        );
      }
    } else {
      G.motoWheelie = Math.max(0, (G.motoWheelie || 0) - 2.5 * dt);
      G.motoGroup.position.y = groundY;
      G.motoGroup.rotation.x = -G.motoWheelie;
      G.motoGroup.rotation.z *= Math.pow(0.05, dt);
    }
  }

  // ==================== LOOP PRINCIPAL (60 FPS) ====================
  let lastTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (typeof window.updateCarPhysics === 'function') window.updateCarPhysics(dt);

    // Suaviza o consumo excessivo do carro em trajetos curtos (~4 km)
    if (typeof G.fuel === 'number') {
      if (lastCarFuelForEconomy === null) lastCarFuelForEconomy = G.fuel;
      if (G.fuel < lastCarFuelForEconomy) {
        const dropped = lastCarFuelForEconomy - G.fuel;
        G.fuel = Math.max(0, lastCarFuelForEconomy - dropped * 0.25);
      }
      lastCarFuelForEconomy = G.fuel;
    }

    if (typeof G.updateCarVisuals === 'function') G.updateCarVisuals(dt);

    // Animação suave de portas e janelas da casa
    if (Array.isArray(G.houseOpenables)) {
      G.houseOpenables.forEach((op) => {
        const target = op.open ? 1 : 0;
        op.anim += (target - op.anim) * Math.min(1, dt * 8);
        op.pivot.rotation.y = op.openRotY * op.anim;
        op.pivot.rotation.x = op.openRotX * op.anim;
        if (typeof op.extraUpdater === 'function') op.extraUpdater(op.anim);
      });
    }

    if (G.mode === 'moto') {
      updateTitanMoto(dt);
      clearInteractionPrompt();
    } else {
      if (typeof window.updatePlayerAndCamera === 'function') {
        window.updatePlayerAndCamera(dt, raycaster);
      }
      updateTitanMoto(dt);
    }

    if (window.GameAudio) {
      window.GameAudio.updateAmbient(G.player.x, G.player.z, G.mode === 'drive' && G.camMode === 0);
    }

    const startHidden = document.getElementById('start-screen')?.classList.contains('hidden');
    if (!startHidden && G.carGroup) {
      const t = now * 0.00045;
      const cx = G.carGroup.position.x;
      const cz = G.carGroup.position.z;
      camera.position.set(cx + Math.sin(t) * 4.6, 1.85, cz + Math.cos(t) * 4.6);
      camera.lookAt(cx, 0.85, cz);
    }

    if (G.mode === 'drive') {
      const kmh = Math.round(Math.abs(G.speed || 0) * 3.6);
      const speedEl = document.getElementById('telem-speed');
      const gearEl = document.getElementById('telem-gear');
      const rpmEl = document.getElementById('telem-rpm');
      const fuelEl = document.getElementById('telem-fuel');
      const tempEl = document.getElementById('telem-temp');
      const oilEl = document.getElementById('telem-oil');
      const battEl = document.getElementById('telem-batt');
      const odoEl = document.getElementById('telem-odo');

      if (speedEl) speedEl.textContent = `${kmh} km/h`;
      if (gearEl) gearEl.textContent = G.gear || 'N';
      if (rpmEl) rpmEl.textContent = `${Math.round(G.rpm || 0)} RPM`;
      if (fuelEl) fuelEl.textContent = `${Math.round(G.fuel || 0)}%`;
      if (tempEl) tempEl.textContent = `${Math.round(G.engineTemp || 28)}°C`;
      if (oilEl) oilEl.textContent = `${(G.oilPressure || 0).toFixed(1)}b`;
      if (battEl) battEl.textContent = `${(G.battery || 12.6).toFixed(1)}V`;
      if (odoEl) odoEl.textContent = `${(G.odometer || 0).toFixed(1)} km`;
    }

    const locEl = document.getElementById('hud-location');
    if (locEl) {
      const cx = (G.mode === 'drive' && G.carGroup) ? G.carGroup.position.x : G.player.x;
      const cz = (G.mode === 'drive' && G.carGroup) ? G.carGroup.position.z : G.player.z;
      let area = 'Fazenda';
      if (cx < -4320 && cx > -4365 && cz < -4 && cz > -32) {
        area = 'Posto Happy City';
      } else if (cx <= -4265) {
        area = 'Happy City';
      } else if (cx < -120) {
        area = 'Serra Happy City';
      }
      const extra = G.mode === 'moto' ? ` • Moto ${Math.round(G.motoFuel || 0)}%` : '';
      locEl.textContent = `${area} • R$ ${(G.money || 0).toFixed(2).replace('.', ',')}${extra}`;
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
});
