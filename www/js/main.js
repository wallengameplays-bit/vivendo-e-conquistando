window.addEventListener('DOMContentLoaded', () => {
  window.Game = window.Game || {};
  const G = window.Game;

  // Garante propriedades base sem sobrescrever o que state.js já definiu
  if (G.carColor === undefined) G.carColor = 0x22c55e;
  if (G.mode === undefined) G.mode = 'walk';
  if (G.camMode === undefined) G.camMode = 4;
  if (G.money === undefined) G.money = 500;
  if (G.fuel === undefined) G.fuel = 100;
  if (G.jerrycanFuel === undefined) G.jerrycanFuel = 100;
  if (G.coolant === undefined) G.coolant = 100;
  if (G.engineOil === undefined) G.engineOil = 100;
  if (G.brakeFluid === undefined) G.brakeFluid = 100;
  if (G.battery === undefined) G.battery = 14.1;
  if (G.engineTemp === undefined) G.engineTemp = 28;
  if (G.oilPressure === undefined) G.oilPressure = 0;
  if (G.odometer === undefined) G.odometer = 0;
  if (G.rpm === undefined) G.rpm = 0;
  if (G.speed === undefined) G.speed = 0;
  if (G.gear === undefined) G.gear = 'N';
  if (G.steerAngle === undefined) G.steerAngle = 0;
  if (G.soundEnabled === undefined) G.soundEnabled = true;
  if (G.ratchetTighten === undefined) G.ratchetTighten = true;
  G.isRefueling = false;
  G.player = G.player || { x: 2.2, y: 1.62, z: -4.5, yaw: -0.6, pitch: 0 };
  G.input = G.input || { joyX: 0, joyY: 0, left: false, right: false, gas: false, brake: false };
  G.assembly = G.assembly || {};
  G.parts = G.parts || {
    doorL: { open: false, hingeOpen: false, anim: 0 },
    doorR: { open: false, hingeOpen: false, anim: 0 },
    hood: { open: false, hingeOpen: false, anim: 0 },
    trunk: { open: false, hingeOpen: false, anim: 0 },
    fuelDoor: { open: false, anim: 0 }
  };
  if (!G.parts.fuelDoor) G.parts.fuelDoor = { open: false, anim: 0 };

  const canvas = document.getElementById('game-canvas');
  if (!canvas || typeof THREE === 'undefined') return;

  // ==================== RENDERER, CENA E ILUMINAÇÃO ====================
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7dd3fc);
  scene.fog = new THREE.Fog(0x7dd3fc, 140, 480);

  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.12, 550);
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
  G.lastCamTouchTime = performance.now();

  if (typeof window.buildWorld === 'function') window.buildWorld(scene);
  if (typeof window.buildCar === 'function') window.buildCar(scene);

  // Função auxiliar para pintar a carroceria na escolha de cor
  window.setCarColor = window.setCarColor || function (hexColor) {
    G.carColor = hexColor;
    if (G.carGroup) {
      G.carGroup.traverse((obj) => {
        if (obj.isMesh && obj.material && obj.material.color && (obj.userData.isBodyPaint || obj.material.color.getHex() === 0x22c55e)) {
          obj.material.color.setHex(hexColor);
        }
      });
    }
  };

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ==================== RECUPERAÇÃO AUTOMÁTICA DE QUALQUER SAVE DO LOCALSTORAGE ====================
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
  if (existingSave) {
    activeSaveKey = existingSave.key;
  }

  function saveGame() {
    try {
      const data = {
        money: G.money,
        fuel: G.fuel,
        jerrycanFuel: G.jerrycanFuel,
        coolant: G.coolant,
        engineOil: G.engineOil,
        brakeFluid: G.brakeFluid,
        battery: G.battery,
        odometer: G.odometer,
        carColor: G.carColor,
        bodyColor: G.carColor,
        assembly: G.assembly,
        bolts: G.bolts ? G.bolts.map((b) => ({ id: b.id, boltKey: b.boltKey, tightness: b.tightness })) : [],
        carPos: G.carGroup ? { x: G.carGroup.position.x, y: G.carGroup.position.y, z: G.carGroup.position.z, ry: G.carGroup.rotation.y } : null,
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
      if (typeof data.jerrycanFuel === 'number') G.jerrycanFuel = data.jerrycanFuel;
      if (typeof data.coolant === 'number') G.coolant = data.coolant;
      if (typeof data.engineOil === 'number') G.engineOil = data.engineOil;
      if (typeof data.brakeFluid === 'number') G.brakeFluid = data.brakeFluid;
      if (typeof data.battery === 'number') G.battery = data.battery;
      if (typeof data.odometer === 'number') G.odometer = data.odometer;
      const savedCol = data.carColor || data.bodyColor;
      if (savedCol && window.setCarColor) window.setCarColor(savedCol);
      if (data.assembly && G.assembly) {
        Object.assign(G.assembly, data.assembly);
        if (window.syncAssemblyVisuals) window.syncAssemblyVisuals();
      }
      if (Array.isArray(data.bolts) && G.bolts) {
        data.bolts.forEach((sb) => {
          const b = G.bolts.find((item) => (sb.boltKey && item.boltKey === sb.boltKey) || item.id === sb.id);
          if (b && typeof sb.tightness === 'number') b.tightness = sb.tightness;
        });
        if (window.syncBoltVisuals) window.syncBoltVisuals();
      }
      if (data.carPos && G.carGroup) {
        G.carGroup.position.set(data.carPos.x, data.carPos.y, data.carPos.z);
        G.carGroup.rotation.y = data.carPos.ry || 0;
      }
      if (data.playerPos) {
        G.player.x = data.playerPos.x;
        G.player.y = data.playerPos.y;
        G.player.z = data.playerPos.z;
        G.player.yaw = data.playerPos.yaw || 0;
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  setInterval(() => {
    const hudEl = document.getElementById('hud');
    if (hudEl && !hudEl.classList.contains('hidden')) {
      saveGame();
    }
  }, 6000);

  // ==================== TELA INICIAL E CORES ====================
  const btnContinue = document.getElementById('btn-continue');
  if (existingSave && btnContinue) {
    btnContinue.classList.remove('hidden');
  }

  let selectedColor = 0x22c55e;
  document.querySelectorAll('.swatch').forEach((sw) => {
    sw.addEventListener('click', () => {
      document.querySelectorAll('.swatch').forEach((s) => s.classList.remove('active'));
      sw.classList.add('active');
      selectedColor = parseInt(sw.dataset.color, 16);
      if (window.setCarColor) window.setCarColor(selectedColor);
    });
  });

  function enterGame(modeType) {
    try { if (window.unlockAudio) window.unlockAudio(); } catch (e) {}
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');

    if (modeType === 'continue') {
      loadGame();
      G.mode = 'walk';
    } else if (modeType === 'quick') {
      if (window.setCarColor) window.setCarColor(selectedColor);
      if (G.assembly) {
        Object.keys(G.assembly).forEach((k) => { G.assembly[k] = true; });
        if (window.syncAssemblyVisuals) window.syncAssemblyVisuals();
      }
      if (G.bolts) G.bolts.forEach((b) => { b.tightness = 3; });
      G.fuel = 100;
      G.coolant = 100;
      G.engineOil = 100;
      G.brakeFluid = 100;
      G.battery = 14.1;
      G.ignition = 2;
      G.mode = 'drive';
      G.camMode = 4;
      G.player.yaw = 0;
      G.player.pitch = 0;
      G.lastCamTouchTime = performance.now();
      saveGame();
    } else {
      if (window.setCarColor) window.setCarColor(selectedColor);
      G.mode = 'walk';
      saveGame();
    }
    syncModeUI();
  }

  document.getElementById('btn-continue')?.addEventListener('click', () => enterGame('continue'));
  document.getElementById('btn-new-game')?.addEventListener('click', () => enterGame('new'));
  document.getElementById('btn-quick-start')?.addEventListener('click', () => enterGame('quick'));

  document.getElementById('btn-exit-app')?.addEventListener('click', () => {
    saveGame();
    try {
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
        window.Capacitor.Plugins.App.exitApp();
        return;
      }
      if (navigator.app && navigator.app.exitApp) {
        navigator.app.exitApp();
        return;
      }
      window.close();
      window.history.back();
    } catch (e) {}
  });

  document.getElementById('btn-menu')?.addEventListener('click', () => {
    saveGame();
    G.isRefueling = false;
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
  const camOrder = [0, 4, 1, 2, 3];

  function syncModeUI() {
    const isDrive = G.mode === 'drive';
    document.getElementById('walk-controls').classList.toggle('hidden', isDrive);
    document.getElementById('drive-controls').classList.toggle('hidden', !isDrive);
    document.getElementById('car-telemetry').classList.toggle('hidden', !isDrive);

    const btnCam = document.getElementById('btn-cam');
    const btnIgn = document.getElementById('btn-ignition');
    const btnLights = document.getElementById('btn-lights');
    const btnDrop = document.getElementById('btn-drop');
    const btnRatchet = document.getElementById('btn-ratchet-dir');
    const crosshair = document.getElementById('crosshair');

    btnCam.classList.toggle('hidden', !isDrive);
    btnIgn.classList.toggle('hidden', !isDrive);
    btnLights.classList.toggle('hidden', !isDrive);

    if (isDrive) {
      btnCam.textContent = camNames[G.camMode] || '📷 Câmera';
      btnIgn.textContent = G.ignition ? '🔑 ON' : '🔑 OFF';
      btnLights.textContent = G.headlights ? '💡 ON' : '💡 OFF';
      btnDrop.classList.add('hidden');
      btnRatchet.classList.add('hidden');
      crosshair.classList.toggle('hidden', G.camMode !== 0);
    } else {
      crosshair.classList.remove('hidden');
      const hasItem = !!G.holdingItem || !!G.heldPump;
      btnDrop.classList.toggle('hidden', !hasItem);
      btnRatchet.classList.toggle('hidden', G.holdingItem !== 'wrench');
      btnRatchet.textContent = G.ratchetTighten ? '🔧 Apertar' : '🔧 Folgar';
    }
  }

  document.getElementById('btn-cam')?.addEventListener('click', () => {
    const idx = camOrder.indexOf(G.camMode);
    G.camMode = camOrder[(idx + 1) % camOrder.length];
    G.player.yaw = 0;
    G.player.pitch = 0;
    G.lastCamTouchTime = performance.now();
    syncModeUI();
  });

  document.getElementById('btn-ignition')?.addEventListener('click', () => {
    G.ignition = G.ignition ? 0 : 2;
    if (window.playTone) window.playTone(G.ignition ? 440 : 190, 0.12);
    syncModeUI();
  });

  document.getElementById('btn-lights')?.addEventListener('click', () => {
    G.headlights = !G.headlights;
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
      if (window.syncAssemblyVisuals) window.syncAssemblyVisuals();
    }
    syncModeUI();
  });

  document.getElementById('btn-ratchet-dir')?.addEventListener('click', () => {
    G.ratchetTighten = !G.ratchetTighten;
    syncModeUI();
  });

  document.getElementById('btn-sound')?.addEventListener('click', (e) => {
    G.soundEnabled = !G.soundEnabled;
    e.currentTarget.textContent = G.soundEnabled ? '🔊' : '🔇';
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
    if (window.playTone) window.playTone(300, 0.05);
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
    try { if (window.unlockAudio) window.unlockAudio(); } catch (err) {}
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
    if (!('ontouchstart' in window)) {
      handleTapInteraction();
    }
  });

  function handleLongPressInteraction() {
    const u = G.currentTarget;
    if (!u || G.mode !== 'walk') return;
    if ((u.action === 'detachPart' || G.parts[u.action]) && u.partId) {
      const partBolts = (G.bolts || []).filter((b) => b.partId === u.partId);
      const allLoose = partBolts.every((b) => b.tightness <= 0);
      if (allLoose) {
        G.assembly[u.partId] = false;
        G.holdingItem = u.partId;
        if (window.syncAssemblyVisuals) window.syncAssemblyVisuals();
        syncModeUI();
      }
    }
  }

  function handleTapInteraction() {
    const u = G.currentTarget;
    if (!u) return;

    // 1. Abastecimento sequencial contínuo com 1 toque no bocal
    if (u.action === 'refuelCar') {
      if (!G.parts.fuelDoor.open) return;
      if (G.heldPump || G.holdingItem === 'jerrycan') {
        G.isRefueling = !G.isRefueling;
        if (window.playTone) window.playTone(G.isRefueling ? 520 : 320, 0.09);
      }
      return;
    }

    if (u.action === 'toggleFuelDoor') {
      G.parts.fuelDoor.open = !G.parts.fuelDoor.open;
      return;
    }

    // 2. Pegar/Devolver bico da bomba do posto
    if (u.action === 'pumpNozzle' && u.pump) {
      G.isRefueling = false;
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
        u.pump.updatePumpScreen(0, 0, true);
      }
      syncModeUI();
      return;
    }

    // 3. Entrar / Sair do carro
    if (u.action === 'enterDriverSeat') {
      const doorOk = !G.assembly.doorL || G.parts.doorL.open;
      if (doorOk) {
        G.isRefueling = false;
        G.mode = 'drive';
        G.camMode = 4;
        G.player.yaw = 0;
        G.player.pitch = 0;
        G.lastCamTouchTime = performance.now();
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
      syncModeUI();
      return;
    }

    // 4. Maleta de ferramentas (tampa, chave catraca e carregar)
    if (u.action === 'toolboxToggleLid') {
      G.toolboxOpen = !G.toolboxOpen;
      if (window.syncAssemblyVisuals) window.syncAssemblyVisuals();
      return;
    }
    if (u.action === 'toolboxTakeWrench') {
      G.holdingItem = 'wrench';
      if (window.syncAssemblyVisuals) window.syncAssemblyVisuals();
      syncModeUI();
      return;
    }
    if (u.action === 'toolboxReturnWrench' && G.holdingItem === 'wrench') {
      G.holdingItem = null;
      if (window.syncAssemblyVisuals) window.syncAssemblyVisuals();
      syncModeUI();
      return;
    }
    if (u.action === 'toolboxPickup') {
      G.holdingItem = G.holdingItem === 'toolbox' ? null : 'toolbox';
      syncModeUI();
      return;
    }

    // 5. Parafusos com chave catraca
    if (u.action === 'bolt' && G.holdingItem === 'wrench') {
      if (G.ratchetTighten) {
        u.tightness = Math.min(3, (u.tightness || 0) + 1);
      } else {
        u.tightness = Math.max(0, (u.tightness || 0) - 1);
      }
      if (window.syncBoltVisuals) window.syncBoltVisuals();
      if (window.playTone) window.playTone(G.ratchetTighten ? 620 : 380, 0.06);
      return;
    }

    // 6. Pegar peça solta ou encaixar peça
    if (u.action === 'pickupPart' && u.partId) {
      G.holdingItem = u.partId;
      if (window.syncAssemblyVisuals) window.syncAssemblyVisuals();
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
      if (window.syncAssemblyVisuals) window.syncAssemblyVisuals();
      syncModeUI();
      return;
    }

    // 7. Fluidos e galão
    const fId = u.fluidId || u.fluid;
    if (u.action === 'pickupFluid' && fId) {
      if (G.heldPump) {
        G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
        G.heldPump.syncHose();
        G.heldPump = null;
      }
      G.holdingItem = fId;
      if (window.syncAssemblyVisuals) window.syncAssemblyVisuals();
      syncModeUI();
      return;
    }
    if (u.action === 'fillCoolant' && G.holdingItem === 'coolantBottle') {
      G.coolant = Math.min(100, G.coolant + 25);
      return;
    }
    if (u.action === 'fillEngineOil' && G.holdingItem === 'oilBottle') {
      G.engineOil = Math.min(100, G.engineOil + 25);
      return;
    }
    if (u.action === 'fillBrakeFluid' && G.holdingItem === 'brakeBottle') {
      G.brakeFluid = Math.min(100, G.brakeFluid + 25);
      return;
    }

    // 8. Macaco jacaré
    if (u.action === 'jackBody') {
      if (G.jackCorner) {
        if ((G.jackLift || 0) <= 0.1) G.jackCorner = null;
      } else {
        G.holdingItem = G.holdingItem === 'jack' ? null : 'jack';
      }
      if (window.syncAssemblyVisuals) window.syncAssemblyVisuals();
      syncModeUI();
      return;
    }
    if (u.action === 'placeJack' && G.holdingItem === 'jack') {
      G.jackCorner = u.corner;
      G.holdingItem = null;
      if (window.syncAssemblyVisuals) window.syncAssemblyVisuals();
      syncModeUI();
      return;
    }
    if (u.action === 'jackPump' && G.jackCorner) {
      G.jackLift = (G.jackLift || 0) > 0.5 ? 0 : 1;
      return;
    }

    // 9. Abrir/fechar portas, capô e porta-malas
    if (u.action === 'toggleDoorLHinge') { G.parts.doorL.hingeOpen = !G.parts.doorL.hingeOpen; if (window.syncAssemblyVisuals) window.syncAssemblyVisuals(); return; }
    if (u.action === 'toggleDoorRHinge') { G.parts.doorR.hingeOpen = !G.parts.doorR.hingeOpen; if (window.syncAssemblyVisuals) window.syncAssemblyVisuals(); return; }
    if (u.action === 'toggleHoodHinge')  { G.parts.hood.hingeOpen  = !G.parts.hood.hingeOpen;  if (window.syncAssemblyVisuals) window.syncAssemblyVisuals(); return; }
    if (u.action === 'toggleTrunkHinge') { G.parts.trunk.hingeOpen = !G.parts.trunk.hingeOpen; if (window.syncAssemblyVisuals) window.syncAssemblyVisuals(); return; }

    if (G.parts && G.parts[u.action]) {
      G.parts[u.action].open = !G.parts[u.action].open;
    }
  }

  G.onJackSnap = function (cd) {
    G.jackCorner = cd.corner;
    G.holdingItem = null;
    if (window.syncAssemblyVisuals) window.syncAssemblyVisuals();
    syncModeUI();
  };

  // ==================== LOOP PRINCIPAL (60 FPS) ====================
  let lastTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    try { if (window.updateCarPhysics) window.updateCarPhysics(dt); } catch (e) {}
    try { if (window.updateCarVisuals) window.updateCarVisuals(dt); } catch (e) {}
    try { if (window.updatePlayerAndCamera) window.updatePlayerAndCamera(dt, raycaster); } catch (e) {}
    try { if (window.updateEngineAudio) window.updateEngineAudio(dt); } catch (e) {}

    // Câmera girando ao redor do Barão 76 na tela inicial
    const startHidden = document.getElementById('start-screen').classList.contains('hidden');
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
      locEl.textContent = `${area} • R$ ${(G.money || 0).toFixed(2).replace('.', ',')}`;
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
});
