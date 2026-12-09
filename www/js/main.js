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
  const verEl = document.getElementById('menu-version');
  if (verEl && G.version) verEl.textContent = G.version;

  const container = document.getElementById('canvas-container');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);
  G.scene = scene;

  // Near plane em 0.30 aumenta em 3x a precisao do depth buffer a 6000m (elimina pulos/tremores no posto!)
  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.30, 450);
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

  function returnHeldPump() {
    if (!G.heldPump) return;
    G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
    G.heldPump.nozzleGroup.rotation.set(0, 0, 0);
    G.heldPump.syncHose();
    G.heldPump.updatePumpScreen(G.heldPump.litersDispensed, G.heldPump.totalCost, false);
    G.heldPump = null;
  }

  function updateHandHud() {
    const dropBtn = document.getElementById('btn-drop-item');
    if (dropBtn) dropBtn.classList.toggle('hidden', !G.holdingItem && !G.heldPump);

    const ratchetBtn = document.getElementById('btn-ratchet-mode');
    if (ratchetBtn) {
      ratchetBtn.classList.toggle('hidden', G.holdingItem !== 'wrench');
      ratchetBtn.textContent = G.ratchetTighten ? '🔧 Apertar' : '🔧 Folgar';
      ratchetBtn.classList.toggle('btn-ratchet-tight', !!G.ratchetTighten);
      ratchetBtn.classList.toggle('btn-ratchet-loose', !G.ratchetTighten);
    }
  }

  function dropObjectWithGravity(mesh, halfHeight) {
    if (!mesh) return;
    const x = mesh.position.x;
    const z = mesh.position.z;
    const terrainY = G.getTerrainHeight ? G.getTerrainHeight(x, z) : 0;

    if (x >= 7.7 && x <= 15.8 && z >= -11.6 && z <= -9.9) {
      mesh.position.y = 0.96 + halfHeight;
      return;
    }
    mesh.position.y = terrainY + halfHeight;
  }

  G.onJackSnap = function (cd) {
    G.holdingItem = null;
    G.jackCorner = cd.corner;
    G.jackLift = 0;
    G.carGroup.updateMatrixWorld(true);
    const worldPt = new THREE.Vector3(cd.x, 0.08, cd.z).applyMatrix4(G.carGroup.matrixWorld);
    const tY = G.getTerrainHeight ? G.getTerrainHeight(worldPt.x, worldPt.z) : 0;
    G.jackMesh.position.set(worldPt.x, Math.max(0.08, tY), worldPt.z);
    G.jackMesh.rotation.y = G.carGroup.rotation.y + (cd.x > 0 ? -Math.PI / 2 : Math.PI / 2);
    if (window.GameAudio) window.GameAudio.playClick(640, 0.07);
    if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
    updateHandHud();
    if (window.GameSave) window.GameSave.save();
  };

  function startGameplay(modeType) {
    inMainMenu = false;
    scene.remove(showroomGroup);
    scene.background = new THREE.Color(0x93c5fd);
    scene.fog = new THREE.Fog(0x93c5fd, 80, 380);

    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('top-bar').classList.remove('hidden');
    document.getElementById('crosshair').classList.remove('hidden');

    if (modeType === 'continue' && window.GameSave) {
      window.GameSave.load();
      if (G.carColor) applyCarPaint(G.carColor);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
    } else {
      if (window.GameSave) window.GameSave.clearSave();

      const startAssembled = (modeType === 'new_assembled');
      Object.keys(G.assembly).forEach((k) => { G.assembly[k] = startAssembled; });
      G.bolts.forEach((b) => { b.tightness = startAssembled ? 3 : 0; });

      G.money = 3000;
      G.fuel = 50;
      G.jerrycanFuel = 100;
      G.coolant = startAssembled ? 100 : 0;
      G.engineOil = startAssembled ? 100 : 0;
      G.brakeFluid = startAssembled ? 100 : 0;
      G.engineTemp = 28;
      G.oilPressure = 0;
      G.odometer = 0;

      G.jackLift = 0;
      G.jackCorner = null;
      G.holdingItem = null;
      G.heldPump = null;
      G.ratchetTighten = true;
      G.toolboxOpen = false;
      G.parts.doorL.hingeOpen = false;
      G.parts.doorR.hingeOpen = false;
      G.parts.hood.hingeOpen = false;
      G.parts.trunk.hingeOpen = false;
      G.parts.fuelDoor.open = false;

      if (G.jackMesh) G.jackMesh.position.set(3.2, 0.08, -5.0);
      if (G.toolboxMesh) G.toolboxMesh.position.set(11.2, 1.04, -10.8);
      if (G.fluidMeshes) {
        if (G.fluidMeshes.jerrycan) G.fluidMeshes.jerrycan.position.set(0.4, 0.25, -8.8);
        if (G.fluidMeshes.coolantBottle) G.fluidMeshes.coolantBottle.position.set(13.2, 1.10, -10.8);
        if (G.fluidMeshes.oilBottle) G.fluidMeshes.oilBottle.position.set(13.6, 1.09, -10.8);
        if (G.fluidMeshes.brakeBottle) G.fluidMeshes.brakeBottle.position.set(14.0, 1.07, -10.8);
      }
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();

      G.carGroup.position.set(5, 0.08, -6);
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

    const moneyEl = document.getElementById('hud-money');
    if (moneyEl) moneyEl.textContent = G.money.toFixed(0);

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
    startGameplay('continue');
  });

  document.getElementById('btn-menu-new').addEventListener('click', (e) => {
    e.stopPropagation();
    enterFullScreenAndAudio();
    startGameplay('new_disassembled');
  });

  document.getElementById('btn-menu-assembled').addEventListener('click', (e) => {
    e.stopPropagation();
    enterFullScreenAndAudio();
    startGameplay('new_assembled');
  });

  document.getElementById('btn-ratchet-mode').addEventListener('click', (e) => {
    e.stopPropagation();
    window.GameAudio.init();
    G.ratchetTighten = !G.ratchetTighten;
    window.GameAudio.playClick(G.ratchetTighten ? 980 : 720, 0.05);
    updateHandHud();
    if (window.GameSave) window.GameSave.save();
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

  function enterOrExitCar(entering) {
    window.GameAudio.init();
    returnHeldPump();
    updateHandHud();
    joyId = null;
    activePointers.clear();
    G.isLookingCam = false;
    G.input.joyX = 0;
    G.input.joyY = 0;
    G.input.gas = false;
    G.input.brake = false;
    G.input.left = false;
    G.input.right = false;
    document.getElementById('joy-knob').style.transform = 'translate(0px, 0px)';

    if (entering) {
      const doorOpenOrMissing = !G.assembly.doorL || G.parts.doorL.open;
      if (!doorOpenOrMissing) {
        alert('Abra a porta esquerda antes de entrar no carro.');
        return;
      }
      G.mode = 'drive';
      G.camMode = 0;
      G.player.yaw = 0;
      G.player.pitch = 0;
    } else {
      const doorOpenOrMissing = !G.assembly.doorL || G.parts.doorL.open;
      if (!doorOpenOrMissing) {
        alert('Abra a porta esquerda antes de sair do carro.');
        return;
      }
      G.mode = 'walk';
      G.carGroup.updateMatrixWorld(true);

      const exitCandidates = [
        [2.15, -0.25], [1.65, -0.25], [2.15, -1.45], [-2.15, -0.25], [-1.65, -0.25], [0, -2.85], [0, 2.85]
      ];
      let chosen = exitCandidates[0];
      for (let i = 0; i < exitCandidates.length; i++) {
        const pt = new THREE.Vector3(exitCandidates[i][0], 0, exitCandidates[i][1]).applyMatrix4(G.carGroup.matrixWorld);
        let blocked = false;
        for (let j = 0; j < G.colliders.length; j++) {
          const b = G.colliders[j];
          if (pt.x + 0.35 > b.minX && pt.x - 0.35 < b.maxX && pt.z + 0.35 > b.minZ && pt.z - 0.35 < b.maxZ) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          chosen = exitCandidates[i];
          break;
        }
      }

      const exitPt = new THREE.Vector3(chosen[0], 0, chosen[1]).applyMatrix4(G.carGroup.matrixWorld);
      G.player.x = exitPt.x;
      G.player.z = exitPt.z;
      G.player.yaw = G.carGroup.rotation.y + Math.PI / 2;
      G.player.pitch = 0;
    }
    updateHudState();
    if (window.GameSave) window.GameSave.save();
  }

  function triggerAction(action, isLongPress) {
    if (!action || inMainMenu) return;

    if (action === 'enterDriverSeat' && G.mode === 'walk') {
      enterOrExitCar(true);
      return;
    }
    if (action === 'exitCar' && G.mode === 'drive') {
      enterOrExitCar(false);
      return;
    }

    if (action === 'pumpNozzle') {
      window.GameAudio.init();
      const pump = G.currentTarget.pump;
      if (!pump) return;
      if (G.heldPump && G.heldPump.id === pump.id) {
        returnHeldPump();
        window.GameAudio.playClick(760, 0.05);
      } else {
        returnHeldPump();
        G.holdingItem = null;
        pump.litersDispensed = 0;
        pump.totalCost = 0;
        pump.updatePumpScreen(0, 0, true);
        G.heldPump = pump;
        window.GameAudio.playClick(920, 0.06);
      }
      updateHandHud();
      return;
    }

    if (action === 'toolboxToggleLid') {
      window.GameAudio.init();
      G.toolboxOpen = !G.toolboxOpen;
      window.GameAudio.playClick(620, 0.05);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameSave) window.GameSave.save();
      return;
    }
    if (action === 'toolboxPickup') {
      window.GameAudio.init();
      returnHeldPump();
      G.holdingItem = 'toolbox';
      window.GameAudio.playClick(700, 0.05);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHandHud();
      return;
    }
    if (action === 'toolboxTakeWrench') {
      window.GameAudio.init();
      returnHeldPump();
      G.holdingItem = 'wrench';
      window.GameAudio.playClick(950, 0.05);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHandHud();
      if (window.GameSave) window.GameSave.save();
      return;
    }
    if (action === 'toolboxReturnWrench' && G.holdingItem === 'wrench') {
      window.GameAudio.init();
      G.holdingItem = null;
      window.GameAudio.playClick(820, 0.05);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHandHud();
      if (window.GameSave) window.GameSave.save();
      return;
    }

    if (action === 'pickupFluid') {
      returnHeldPump();
      G.holdingItem = G.currentTarget.fluidId;
      window.GameAudio.playClick(680, 0.05);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHandHud();
      return;
    }
    if (action === 'checkDipstick') {
      const oilPct = Math.round(G.engineOil || 0);
      alert('Nível do Óleo do Motor: ' + oilPct + '%');
      return;
    }
    if (action === 'fillCoolant') {
      if (isLongPress) {
        triggerAction('detachPart', true);
        return;
      }
      if (G.holdingItem === 'coolantBottle') {
        G.coolant = Math.min(100, (G.coolant || 0) + 50);
        window.GameAudio.playClick(760, 0.06);
        if (window.GameSave) window.GameSave.save();
      }
      return;
    }
    if (action === 'fillEngineOil') {
      if (G.holdingItem === 'oilBottle') {
        G.engineOil = Math.min(100, (G.engineOil || 0) + 50);
        window.GameAudio.playClick(760, 0.06);
        if (window.GameSave) window.GameSave.save();
      }
      return;
    }
    if (action === 'fillBrakeFluid') {
      if (isLongPress) {
        triggerAction('detachPart', true);
        return;
      }
      if (G.holdingItem === 'brakeBottle') {
        G.brakeFluid = Math.min(100, (G.brakeFluid || 0) + 50);
        window.GameAudio.playClick(760, 0.06);
        if (window.GameSave) window.GameSave.save();
      }
      return;
    }
    if (action === 'toggleFuelDoor') {
      G.parts.fuelDoor.open = !G.parts.fuelDoor.open;
      window.GameAudio.playClick(520, 0.05);
      if (window.GameSave) window.GameSave.save();
      return;
    }

    if (action === 'refuelCar') {
      if (!G.parts.fuelDoor.open) {
        alert('Abra a portinhola do tanque primeiro!');
        return;
      }
      if (G.heldPump) {
        const pump = G.heldPump;
        if (pump.fuelType !== 'gasoline') {
          alert('Este carro usa GASOLINA! Não abasteça Diesel S10 no Barão 76.');
          return;
        }
        if ((G.fuel || 0) >= 99.5) {
          alert('O tanque do Barão 76 já está 100% cheio (45L)!');
          return;
        }
        const liters = Math.min(5.0, (100 - (G.fuel || 0)) * 0.45);
        const cost = liters * pump.pricePerLiter;
        if ((G.money || 0) < cost) {
          alert('Saldo insuficiente! Necessário R$ ' + cost.toFixed(2));
          return;
        }
        G.money = Number(((G.money || 0) - cost).toFixed(2));
        G.fuel = Math.min(100, (G.fuel || 0) + (liters / 45) * 100);
        pump.litersDispensed += liters;
        pump.totalCost += cost;
        pump.updatePumpScreen(pump.litersDispensed, pump.totalCost, true);
        window.GameAudio.playClick(880, 0.07);
        if (window.GameSave) window.GameSave.save();
        return;
      }
      if (G.holdingItem === 'jerrycan') {
        if ((G.jerrycanFuel || 0) <= 0) {
          alert('O galão reserva está vazio!');
          return;
        }
        const need = Math.max(0, 100 - (G.fuel || 0));
        const transfer = Math.min(need, (G.jerrycanFuel || 0) * 0.45);
        G.fuel = Math.min(100, (G.fuel || 0) + transfer);
        G.jerrycanFuel = Math.max(0, (G.jerrycanFuel || 0) - (transfer / 0.45));
        window.GameAudio.playClick(820, 0.07);
        if (window.GameSave) window.GameSave.save();
      }
      return;
    }

    if (action === 'jackBody') {
      window.GameAudio.init();
      returnHeldPump();
      if (G.jackCorner) {
        if (G.jackLift > 0.1) {
          alert('Abaixe o carro tocando no cabo do macaco antes de destravar!');
          return;
        }
        G.jackCorner = null;
        G.holdingItem = 'jack';
      } else {
        G.holdingItem = 'jack';
      }
      window.GameAudio.playClick(660, 0.05);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHandHud();
      if (window.GameSave) window.GameSave.save();
      return;
    }

    if (action === 'jackPump') {
      window.GameAudio.init();
      if (!G.jackCorner) {
        alert('Toque no corpo do macaco e guie ele até encostar na marcação azul do carro!');
        return;
      }
      G.jackLift = G.jackLift > 0.5 ? 0 : 1;
      window.GameAudio.playClick(520, 0.08);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameSave) window.GameSave.save();
      return;
    }

    if (action === 'placeJack' && G.holdingItem === 'jack') {
      const spot = G.currentTarget;
      G.onJackSnap({ corner: spot.corner, x: spot.localX, z: spot.localZ });
      return;
    }

    if (action === 'toggleDoorLHinge') {
      G.parts.doorL.hingeOpen = !G.parts.doorL.hingeOpen;
      window.GameAudio.playClick(450, 0.06);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameSave) window.GameSave.save();
      return;
    }
    if (action === 'toggleDoorRHinge') {
      G.parts.doorR.hingeOpen = !G.parts.doorR.hingeOpen;
      window.GameAudio.playClick(450, 0.06);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameSave) window.GameSave.save();
      return;
    }
    if (action === 'toggleHoodHinge') {
      G.parts.hood.hingeOpen = !G.parts.hood.hingeOpen;
      window.GameAudio.playClick(450, 0.06);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameSave) window.GameSave.save();
      return;
    }
    if (action === 'toggleTrunkHinge') {
      G.parts.trunk.hingeOpen = !G.parts.trunk.hingeOpen;
      window.GameAudio.playClick(450, 0.06);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameSave) window.GameSave.save();
      return;
    }

    if (action === 'pickupPart') {
      returnHeldPump();
      G.holdingItem = G.currentTarget.partId;
      window.GameAudio.playClick(680, 0.05);
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHandHud();
      return;
    }

    if (action === 'installPart' && G.holdingItem) {
      const slotPid = G.currentTarget.partId;
      const isWheelSlot = slotPid.startsWith('wheel');
      const holdingWheel = G.holdingItem.startsWith('wheel');

      if (isWheelSlot && holdingWheel) {
        const neededCorner = slotPid.replace('wheel', '');
        if (G.jackCorner !== neededCorner || G.jackLift < 0.8) {
          alert('Coloque o macaco jacaré neste canto e levante o carro antes de encaixar a roda!');
          return;
        }
        if (G.holdingItem !== slotPid && G.looseMeshes[G.holdingItem] && G.looseMeshes[slotPid]) {
          const tempPos = G.looseMeshes[slotPid].position.clone();
          G.looseMeshes[slotPid].position.copy(G.looseMeshes[G.holdingItem].position);
          G.looseMeshes[G.holdingItem].position.copy(tempPos);
        }
        G.assembly[slotPid] = true;
        G.holdingItem = null;
        window.GameAudio.playClick(840, 0.06);
        if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
        updateHandHud();
        if (window.GameSave) window.GameSave.save();
        return;
      }

      if (G.holdingItem === slotPid) {
        G.assembly[slotPid] = true;
        G.holdingItem = null;
        window.GameAudio.playClick(840, 0.06);
        if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
        updateHandHud();
        if (window.GameSave) window.GameSave.save();
        return;
      }
    }

    if (action === 'detachPart' || (G.parts[action] && isLongPress)) {
      const pid = G.currentTarget.partId || action;
      const boltsOfPart = G.bolts.filter((b) => b.partId === pid);
      if (boltsOfPart.some((b) => b.tightness > 0)) {
        alert('Solte todos os parafusos desta peça com a Chave Catraca (0/3) antes de remover!');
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
      if (window.GameSave) window.GameSave.save();
      return;
    }

    if (action === 'bolt' && G.holdingItem === 'wrench') {
      const b = G.currentTarget;
      if (G.ratchetTighten) {
        b.tightness = Math.min(3, b.tightness + 1);
        window.GameAudio.playClick(950 + b.tightness * 120, 0.05);
      } else {
        b.tightness = Math.max(0, b.tightness - 1);
        window.GameAudio.playClick(720, 0.05);
      }
      if (G.syncBoltVisuals) G.syncBoltVisuals();
      if (window.GameSave) window.GameSave.save();
      return;
    }

    if (action === 'ignition') {
      window.GameAudio.init();
      G.ignition = (G.ignition + 1) % 3;
      if (G.ignition === 1) {
        window.GameAudio.playClick(950, 0.05);
      } else if (G.ignition === 2) {
        if ((G.fuel || 0) <= 0) {
          alert('Tanque vazio! Abasteça o Barão 76 com o galão de combustível ou no Posto Happy City.');
          G.ignition = 1;
        } else {
          window.GameAudio.playStarter();
          G.rpm = 1000;
        }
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
      G.parts[action].hingeOpen = false;
      G.parts[action].open = !G.parts[action].open;
      window.GameAudio.playClick(420, 0.06);
      if (window.GameSave) window.GameSave.save();
    }
  }

  let joyId = null;
  const activePointers = new Map();
  let lastPinchDist = 0;
  let tapStartTime = 0;
  let tapMoved = false;

  function updateHudState() {
    if (inMainMenu) return;
    const isDrive = G.mode === 'drive';
    document.getElementById('walk-controls').classList.toggle('hidden', isDrive);
    document.getElementById('drive-controls').classList.toggle('hidden', !isDrive);
    document.getElementById('btn-cam').classList.toggle('hidden', !isDrive);
    document.getElementById('btn-key-quick').classList.toggle('hidden', !isDrive);
    document.getElementById('btn-light-quick').classList.toggle('hidden', !isDrive);

    const locEl = document.getElementById('hud-location');
    if (locEl && locEl.parentElement && locEl.parentElement.previousElementSibling) {
      locEl.parentElement.previousElementSibling.classList.toggle('hidden', !isDrive);
    }

    const showTopTelemetry = (isDrive && G.camMode !== 0);
    const telPill = document.getElementById('hud-telemetry-pill');
    if (telPill) telPill.classList.toggle('hidden', !showTopTelemetry);

    document.getElementById('btn-cam').textContent = '📷 ' + G.camNames[G.camMode];
    const ignLabels = ['OFF', 'ACC', 'ON'];
    document.getElementById('btn-key-quick').textContent = '🔑 ' + ignLabels[G.ignition];
    document.getElementById('btn-light-quick').textContent = G.headlights ? '💡 ON' : '💡 OFF';
  }

  document.getElementById('btn-cam').addEventListener('click', function () {
    G.camMode = (G.camMode + 1) % G.camNames.length;
    G.player.yaw = 0;
    G.player.pitch = 0;
    G.gtaCamPos = null;
    G.lastCamTouchTime = performance.now();
    updateHudState();
  });

  document.getElementById('btn-key-quick').addEventListener('click', () => triggerAction('ignition', false));
  document.getElementById('btn-light-quick').addEventListener('click', () => triggerAction('headlights', false));

  document.getElementById('btn-drop-item').addEventListener('click', (e) => {
    e.stopPropagation();
    if (G.heldPump) {
      returnHeldPump();
      if (window.GameAudio) window.GameAudio.playClick(760, 0.05);
      updateHandHud();
      return;
    }
    const item = G.holdingItem;
    if (item === 'wrench') {
      G.holdingItem = null;
      if (window.GameAudio) window.GameAudio.playClick(820, 0.05);
    } else if (item === 'toolbox' && G.toolboxMesh) {
      dropObjectWithGravity(G.toolboxMesh, 0.08);
      G.holdingItem = null;
    } else if (item === 'jack' && G.jackMesh) {
      dropObjectWithGravity(G.jackMesh, 0.08);
      G.holdingItem = null;
    } else if (item && G.fluidMeshes && G.fluidMeshes[item]) {
      const fb = G.fluidMeshes[item];
      fb.position.set(G.player.x - Math.sin(G.player.yaw) * 0.9, 1.0, G.player.z - Math.cos(G.player.yaw) * 0.9);
      dropObjectWithGravity(fb, 0.14);
      G.holdingItem = null;
    } else if (item && G.looseMeshes[item]) {
      const m = G.looseMeshes[item];
      m.position.set(G.player.x - Math.sin(G.player.yaw) * 0.9, 1.0, G.player.z - Math.cos(G.player.yaw) * 0.9);
      dropObjectWithGravity(m, 0.14);
      G.holdingItem = null;
    } else {
      G.holdingItem = null;
    }
    if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
    updateHandHud();
    if (window.GameSave) window.GameSave.save();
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

  renderer.domElement.addEventListener('pointerdown', function (e) {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    G.isLookingCam = true;
    G.lastCamTouchTime = performance.now();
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
    G.lastCamTouchTime = performance.now();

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
    if (activePointers.size === 0) {
      G.isLookingCam = false;
      G.lastCamTouchTime = performance.now();
    }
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

    const posX = G.mode === 'drive' ? G.carGroup.position.x : G.player.x;
    const posZ = G.mode === 'drive' ? G.carGroup.position.z : G.player.z;

    if (window.GameAudio) {
      window.GameAudio.updateAmbient(posX, posZ, G.mode === 'drive');
    }

    const locEl = document.getElementById('hud-location');
    if (locEl) {
      if (posX <= -5850 && posX >= -6150) locEl.textContent = 'Posto Happy City';
      else if (posX <= -3960) locEl.textContent = 'Happy City';
      else if (posX <= -240) locEl.textContent = 'Serra Happy City';
      else locEl.textContent = 'Fazenda';
    }

    const moneyEl = document.getElementById('hud-money');
    if (moneyEl) moneyEl.textContent = (G.money || 0).toFixed(2).replace('.', ',');

    const kmh = Math.round(Math.abs(G.speed) * 3.6);
    document.getElementById('hud-speed').textContent = kmh + ' km/h';
    document.getElementById('hud-rpm').textContent = Math.round(G.rpm) + ' RPM';
    const rpmBar = document.getElementById('hud-rpm-bar');
    const pct = Math.min(100, (G.rpm / 6500) * 100);
    rpmBar.style.width = pct + '%';
    rpmBar.style.backgroundColor = G.rpm >= 6200 ? '#ef4444' : '#22c55e';

    document.getElementById('hud-fuel').textContent = '⛽ ' + Math.round(G.fuel || 0) + '%';
    document.getElementById('hud-temp').textContent = '🌡️ ' + Math.round(G.engineTemp || 28) + '°C';
    document.getElementById('hud-oil').textContent = '🛢️ ' + (G.oilPressure || 0).toFixed(1) + 'b';
    document.getElementById('hud-volt').textContent = '🔋 ' + (G.ignition === 2 ? '14.1V' : '12.5V');
    document.getElementById('hud-odo').textContent = '🛣️ ' + (G.odometer || 0).toFixed(1) + ' km';

    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);

  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
});
