(function () {
  const G = window.Game;

  const canvas = document.getElementById('game-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  G.renderer = renderer;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7dd3fc);
  scene.fog = new THREE.FogExp2(0xbae6fd, 0.0022);
  G.scene = scene;

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.12, 650);
  G.camera = camera;

  // Câmera panorâmica inicial da Fazenda/Oficina
  camera.position.set(14.5, 4.6, -24.5);
  camera.lookAt(5.2, 1.2, -40.8);

  const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x3f6212, 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.15);
  sunLight.position.set(45, 75, 35);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 220;
  const dCam = 65;
  sunLight.shadow.camera.left = -dCam;
  sunLight.shadow.camera.right = dCam;
  sunLight.shadow.camera.top = dCam;
  sunLight.shadow.camera.bottom = -dCam;
  scene.add(sunLight);

  if (typeof window.buildWorld === 'function') window.buildWorld(scene);
  if (typeof window.buildCar === 'function') window.buildCar(scene);

  // ==================== APLICAR COR DA TAMPA DE VÁLVULAS ====================
  G.setValveCoverColor = function (hex) {
    G.valveCoverColor = hex;
    if (G.valvePaintMat && G.valvePaintMat.color) {
      G.valvePaintMat.color.setHex(hex);
    }
    const targets = [
      G.mountedMeshes && G.mountedMeshes.valveCover,
      G.blockSubMeshes && G.blockSubMeshes.valveCover,
      G.looseMeshes && G.looseMeshes.valveCover
    ];
    targets.forEach((grp) => {
      if (!grp) return;
      grp.traverse((obj) => {
        if (obj.isMesh && obj.material && obj.material.color && obj.userData && obj.userData.isValveCoverPaint) {
          obj.material.color.setHex(hex);
        }
      });
    });
  };

  // ==================== APLICAR COR DO BARÃO 76 ====================
  G.setCarColor = function (hex) {
    G.carColor = hex;
    if (G.carGroup) {
      const targetHex = hex;
      G.carGroup.traverse((obj) => {
        if (!obj.isMesh || !obj.material || !obj.material.color) return;
        if (obj.userData && obj.userData.isBodyPaint) {
          obj.material.color.setHex(targetHex);
        }
      });
    }
    if (G.looseMeshes) {
      ['doorL', 'doorR', 'hood', 'trunk'].forEach((pid) => {
        const lm = G.looseMeshes[pid];
        if (!lm) return;
        lm.traverse((obj) => {
          if (obj.isMesh && obj.material && obj.material.color && obj.userData && obj.userData.isBodyPaint) {
            obj.material.color.setHex(hex);
          }
        });
      });
    }
    if (!G.valveCoverCustomPainted) {
      G.setValveCoverColor(hex);
    }
  };

  // ==================== PREPARAR ESTADO INICIAL (DESMONTADO vs MONTADO) ====================
  G.setupNewGameCarState = function (assembled) {
    const isAssembled = !!assembled;

    if (G.assembly) {
      Object.keys(G.assembly).forEach((pid) => {
        G.assembly[pid] = isAssembled;
      });
    }

    if (Array.isArray(G.bolts)) {
      G.bolts.forEach((b) => {
        b.tightness = isAssembled ? 3 : 0;
      });
    }

    if (G.looseMeshes) {
      Object.keys(G.looseMeshes).forEach((pid) => {
        const lm = G.looseMeshes[pid];
        if (lm && Array.isArray(lm.userData && lm.userData.defaultPos)) {
          lm.position.set(
            lm.userData.defaultPos[0],
            lm.userData.defaultPos[1],
            lm.userData.defaultPos[2]
          );
          lm.rotation.set(0, 0, 0);
        }
      });
    }

    if (G.carGroup) {
      G.carGroup.position.set(5.2, 0.02, -40.8);
      G.carGroup.rotation.set(0, 0, 0);
    }

    if (G.player) {
      G.player.x = 8.4;
      G.player.y = 1.62;
      G.player.z = -38.5;
      G.player.yaw = 0.65;
      G.player.pitch = -0.05;
    }

    G.mode = 'walk';
    G.currentVehicleName = null;
    G.holdingItem = null;
    G.blockFlipped = false;
    G.hoistEngineAttached = false;
    G.jackCorner = null;
    G.jackLift = 0;
    G.ignition = 0;
    G.rpm = 0;
    G.speed = 0;
    G.gear = 'N';
    G.handbrake = true;
    G.headlights = false;

    if (isAssembled) {
      G.fuel = 100;
      G.engineOil = 100;
      G.coolant = 100;
      G.brakeFluid = 100;
      G.battery = 12.6;
      G.engineTemp = 28;
    } else {
      G.fuel = 20;
      G.engineOil = 0;
      G.coolant = 0;
      G.brakeFluid = 0;
      G.battery = 12.6;
      G.engineTemp = 28;
      G.oilBottleLevels = { oilBottle1: 100, oilBottle2: 100, oilBottle3: 100, oilBottle4: 100 };
      G.fluidBottleLevels = { coolantBottle: 100, brakeBottle: 100 };
    }

    if (G.parts) {
      ['doorL', 'doorR', 'hood', 'trunk', 'fuelDoor'].forEach((k) => {
        if (G.parts[k]) {
          G.parts[k].open = false;
          G.parts[k].hingeOpen = false;
        }
      });
    }

    if (typeof G.syncAssemblyVisuals === 'function') {
      G.syncAssemblyVisuals();
    }
    if (typeof G.updateCockpitGauges === 'function') {
      G.updateCockpitGauges();
    }
  };

  // ==================== SUPERFÍCIE DA PRATELEIRA E TAMPO DA BANCADA ====================
  G.BENCH_BOUNDS = {
    minX: 10.75,
    maxX: 15.65,
    minZ: -45.55,
    maxZ: -44.45,
    lowerShelfY: 0.28,
    upperTopY: 0.96,
    frontEdgeZ: -44.76
  };

  G.getSmartItemSurfaceY = function (x, z, currentY) {
    const b = G.BENCH_BOUNDS;
    const inBenchArea = x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
    if (inBenchArea) {
      if (typeof currentY === 'number' && currentY < 0.78) {
        return b.lowerShelfY;
      }
      return b.upperTopY;
    }
    return G.getSurfaceY ? G.getSurfaceY(x, z, currentY) : 0;
  };

  // ==================== SOM REALISTA DE CHAVE DE CATRACA ====================
  let ratchetAudioCtx = null;
  G.playRatchetSound = function (tighten) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!ratchetAudioCtx) ratchetAudioCtx = new AudioCtx();
      if (ratchetAudioCtx.state === 'suspended') ratchetAudioCtx.resume();

      const now = ratchetAudioCtx.currentTime;
      const clicks = 5;
      const spacing = 0.032;

      for (let i = 0; i < clicks; i++) {
        const t = now + i * spacing;

        const osc = ratchetAudioCtx.createOscillator();
        const gain = ratchetAudioCtx.createGain();
        osc.type = 'triangle';
        const baseFreq = tighten ? (1850 + i * 95) : (1520 - i * 65);
        osc.frequency.setValueAtTime(baseFreq, t);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, t + 0.022);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.024);

        osc.connect(gain);
        gain.connect(ratchetAudioCtx.destination);
        osc.start(t);
        osc.stop(t + 0.026);

        const clickOsc = ratchetAudioCtx.createOscillator();
        const clickGain = ratchetAudioCtx.createGain();
        clickOsc.type = 'square';
        clickOsc.frequency.setValueAtTime(tighten ? 3400 : 2800, t);
        clickOsc.frequency.exponentialRampToValueAtTime(900, t + 0.012);

        clickGain.gain.setValueAtTime(0.06, t);
        clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.014);

        clickOsc.connect(clickGain);
        clickGain.connect(ratchetAudioCtx.destination);
        clickOsc.start(t);
        clickOsc.stop(t + 0.015);
      }
    } catch (err) {
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(tighten ? 820 : 480, 0.06);
      }
    }
  };

  // ==================== VERIFICAÇÃO DO MACACO PARA RODAS ====================
  G.isWheelCornerLifted = function (partId) {
    if (!partId || !partId.startsWith('wheel')) return true;
    if (!G.jackCorner || (G.jackLift || 0) <= 0.5) return false;

    const wheelTag = partId.replace(/^wheel[_-]?/i, '').toUpperCase();
    const jackTag = String(G.jackCorner).replace(/^wheel[_-]?/i, '').toUpperCase();
    if (wheelTag === jackTag) return true;

    const mapAliases = {
      FL: ['FL', 'DE', 'FRONTLEFT', 'DIANTEIRAESQUERDA'],
      FR: ['FR', 'DD', 'FRONTRIGHT', 'DIANTEIRADIREITA'],
      RL: ['RL', 'TE', 'REARLEFT', 'TRASEIRAESQUERDA'],
      RR: ['RR', 'TD', 'REARRIGHT', 'TRASEIRADIREITA']
    };

    for (const key of Object.keys(mapAliases)) {
      const group = mapAliases[key];
      if (group.includes(wheelTag) && group.includes(jackTag)) {
        return true;
      }
    }
    return false;
  };

  // ==================== CICLO DE 3 CLIQUES NA IGNIÇÃO ====================
  let ignFeedbackUntil = 0;
  let ignFeedbackMsg = '';

  G.cycleIgnition = function () {
    const cur = G.ignition || 0;
    if (cur === 0) {
      G.ignition = 1;
      G.rpm = 0;
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(640, 0.07);
      }
    } else if (cur === 1) {
      G.ignition = 2;
      if (window.GameAudio && typeof window.GameAudio.playStarter === 'function') {
        window.GameAudio.playStarter();
      }
      if (typeof G.canEngineStart === 'function' && G.canEngineStart()) {
        G.rpm = Math.max(G.rpm || 0, 950);
        ignFeedbackUntil = 0;
      } else {
        G.ignition = 1;
        G.rpm = 0;
        const reason = typeof G.getStartFailureReason === 'function'
          ? G.getStartFailureReason()
          : 'Motor não pegou! Verifique peças, bateria e combustível.';
        ignFeedbackMsg = '⚠️ ' + reason;
        ignFeedbackUntil = performance.now() + 3400;
      }
    } else {
      G.ignition = 0;
      G.rpm = 0;
      G.headlights = false;
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(320, 0.08);
      }
    }
    syncCarHudButtons();
    if (typeof G.updateCockpitGauges === 'function') {
      G.updateCockpitGauges();
    }
  };

  G.getIgnitionFeedback = function () {
    if (ignFeedbackUntil > performance.now()) return ignFeedbackMsg;
    return null;
  };

  // ==================== CONTROLE DO BOTÃO GRAU vs H-SHIFTER ====================
  const btnGrau = document.getElementById('btn-grau');
  const hShifterEl = document.getElementById('h-shifter');

  function updateDrivingControlsUI() {
    if (G.mode === 'moto') {
      if (hShifterEl) hShifterEl.classList.add('hidden');
      const speedKmh = Math.abs(G.motoSpeed || 0) * 3.6;
      const wheelieVal = G.motoWheelie || 0;
      if (btnGrau) {
        if (speedKmh <= 34 || wheelieVal > 0.04) {
          btnGrau.classList.remove('hidden');
        } else {
          btnGrau.classList.add('hidden');
          G.input.wheelie = false;
          btnGrau.classList.remove('pressed');
        }
      }
    } else if (G.mode === 'drive') {
      if (hShifterEl) hShifterEl.classList.remove('hidden');
      if (btnGrau) btnGrau.classList.add('hidden');
      G.input.wheelie = false;
    } else {
      if (btnGrau) btnGrau.classList.add('hidden');
      G.input.wheelie = false;
    }
  }

  // ==================== HUD INTELIGENTE (OCULTA TELEMETRIA NA CÂMERA INTERNA) ====================
  function updateSmartTelemetryVisibility() {
    const telemBar = document.getElementById('car-telemetry');
    if (!telemBar) return;

    if (G.mode === 'drive') {
      const isInternalCam = (G.camMode || 0) === 0;
      if (isInternalCam) {
        telemBar.classList.add('hidden');
      } else {
        telemBar.classList.remove('hidden');
      }
    } else if (G.mode === 'moto') {
      const isFirstPerson = G.motoCamMode === 'first';
      if (isFirstPerson) {
        telemBar.classList.add('hidden');
      } else {
        telemBar.classList.remove('hidden');
      }
    } else {
      telemBar.classList.add('hidden');
    }
  }

  function syncCarHudButtons() {
    const btnIgn = document.getElementById('btn-ignition');
    if (btnIgn) {
      btnIgn.textContent = G.ignition === 0 ? '🔑 OFF' : (G.ignition === 1 ? '🔑 ACC' : '🔑 ON');
    }
    const btnLights = document.getElementById('btn-lights');
    if (btnLights) {
      btnLights.textContent = G.headlights ? '💡 ON' : '💡 OFF';
    }
    const btnCam = document.getElementById('btn-cam');
    if (btnCam) {
      const names = G.camNames || ['Interna', 'Externa 360°', 'Frente 3/4', 'Lateral', 'Traseira'];
      btnCam.textContent = `📷 ${names[G.camMode || 0] || 'Interna'}`;
    }
    document.querySelectorAll('#h-shifter .gear-slot').forEach((s) => {
      s.classList.toggle('active', s.dataset.gear === G.gear);
    });
    updateSmartTelemetryVisibility();
  }

  function applyModeUIState() {
    if (G.mode === 'drive') {
      G.currentVehicleName = G.currentVehicleName || 'BARÃO 76';
      document.getElementById('walk-controls')?.classList.add('hidden');
      document.getElementById('drive-controls')?.classList.remove('hidden');
      document.getElementById('btn-ignition')?.classList.remove('hidden');
      document.getElementById('btn-cam')?.classList.remove('hidden');
      document.getElementById('btn-lights')?.classList.remove('hidden');
    } else if (G.mode === 'moto') {
      G.currentVehicleName = G.currentVehicleName || 'MOTOCA 99';
      document.getElementById('walk-controls')?.classList.add('hidden');
      document.getElementById('drive-controls')?.classList.remove('hidden');
      document.getElementById('btn-ignition')?.classList.add('hidden');
      document.getElementById('btn-cam')?.classList.remove('hidden');
      document.getElementById('btn-lights')?.classList.remove('hidden');
    } else {
      G.mode = 'walk';
      G.currentVehicleName = null;
      document.getElementById('walk-controls')?.classList.remove('hidden');
      document.getElementById('drive-controls')?.classList.add('hidden');
      document.getElementById('car-telemetry')?.classList.add('hidden');
      document.getElementById('btn-ignition')?.classList.add('hidden');
      document.getElementById('btn-cam')?.classList.add('hidden');
      document.getElementById('btn-lights')?.classList.add('hidden');
    }
    syncCarHudButtons();
    updateDrivingControlsUI();
    updateHoldActionButtonsUI();
    updateTopLocationHUD();
  }

  // ==================== SELETOR DA CATRACA + BOTÃO VIRAR BLOCO + SOLTAR ====================
  const ratchetBtn = document.getElementById('btn-ratchet-dir');
  const dropBtn = document.getElementById('btn-drop');

  let flipBlockBtn = document.getElementById('btn-flip-block');
  if (!flipBlockBtn) {
    flipBlockBtn = document.createElement('button');
    flipBlockBtn.id = 'btn-flip-block';
    flipBlockBtn.type = 'button';
    Object.assign(flipBlockBtn.style, {
      position: 'fixed',
      bottom: '138px',
      right: '18px',
      zIndex: '46',
      padding: '11px 18px',
      borderRadius: '999px',
      border: '2px solid #38bdf8',
      background: 'rgba(15, 23, 42, 0.94)',
      color: '#38bdf8',
      fontWeight: '800',
      fontSize: '14px',
      boxShadow: '0 4px 14px rgba(0,0,0,0.45)',
      display: 'none',
      touchAction: 'manipulation'
    });
    document.body.appendChild(flipBlockBtn);
  }

  function updateHoldActionButtonsUI() {
    if (dropBtn) {
      if (G.started && G.mode === 'walk' && (G.holdingItem || G.heldPump)) {
        dropBtn.classList.remove('hidden');
      } else {
        dropBtn.classList.add('hidden');
      }
    }

    if (ratchetBtn) {
      if (G.started && G.holdingItem === 'wrench' && G.mode === 'walk') {
        ratchetBtn.classList.remove('hidden');
        const tighten = G.ratchetTighten !== false;
        G.ratchetTighten = tighten;
        ratchetBtn.textContent = tighten ? '🔧 Apertar (+)' : '🔧 Soltar (-)';
        ratchetBtn.style.borderColor = tighten ? '#4ade80' : '#f87171';
        ratchetBtn.style.color = tighten ? '#4ade80' : '#f87171';
      } else {
        ratchetBtn.classList.add('hidden');
      }
    }

    if (flipBlockBtn) {
      if (G.started && G.holdingItem === 'block' && G.mode === 'walk' && !G.hoistEngineAttached) {
        flipBlockBtn.style.display = 'block';
        flipBlockBtn.classList.remove('hidden');
        const flipped = !!G.blockFlipped;
        flipBlockBtn.textContent = flipped ? '🔄 Virar (Ponta Cabeça)' : '🔄 Virar (Normal)';
        flipBlockBtn.style.borderColor = flipped ? '#facc15' : '#38bdf8';
        flipBlockBtn.style.color = flipped ? '#facc15' : '#38bdf8';
      } else {
        flipBlockBtn.style.display = 'none';
      }
    }
  }

  if (ratchetBtn) {
    ratchetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      G.ratchetTighten = !(G.ratchetTighten !== false);
      updateHoldActionButtonsUI();
      if (typeof G.playRatchetSound === 'function') {
        G.playRatchetSound(G.ratchetTighten);
      }
    });
  }

  if (dropBtn) {
    dropBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (G.heldPump) {
        G.isRefueling = false;
        G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
        G.heldPump.nozzleGroup.rotation.set(0, 0, 0);
        G.heldPump.syncHose();
        G.heldPump.updatePumpScreen(G.heldPump.litersDispensed, G.heldPump.totalCost, false);
        G.heldPump = null;
      }
      if (G.holdingItem) {
        if (G.holdingItem === 'hood' && G.looseMeshes && G.looseMeshes.hood) {
          G.looseMeshes.hood.rotation.set(0, 0, 0);
        }
        G.holdingItem = null;
        if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      }
      updateHoldActionButtonsUI();
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(340, 0.06);
      }
    });
  }

  flipBlockBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (G.holdingItem === 'block') {
      G.blockFlipped = !G.blockFlipped;
      updateHoldActionButtonsUI();
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(G.blockFlipped ? 620 : 480, 0.08);
      }
    }
  });

  ['action-prompt', 'interact-prompt', 'target-label', 'hud-prompt', 'crosshair', 'action-banner'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.pointerEvents = 'none';
  });

  const aimHintEl = document.getElementById('aim-hint');
  if (aimHintEl) {
    aimHintEl.addEventListener('touchstart', (e) => {
      if (G.mode === 'drive' && G.currentTarget && G.currentTarget.action === 'exitCar') {
        e.preventDefault();
        e.stopPropagation();
        exitCarMode();
      }
    }, { passive: false });
    aimHintEl.addEventListener('click', (e) => {
      if (G.mode === 'drive' && G.currentTarget && G.currentTarget.action === 'exitCar') {
        e.stopPropagation();
        exitCarMode();
      }
    });
  }

  // ==================== PAINEL SUPERIOR ESQUERDO + MENU "..." + GPS DESENVOLVEDOR ====================
  G.devGpsEnabled = localStorage.getItem('barao76_dev_gps') !== 'false';
  let devMenuOpen = false;
  let hudDotsBtn = null;
  let devMenuPopover = null;
  let devGpsToggleBtn = null;

  function applyDevGpsVisibility() {
    const gpsBox = document.getElementById('dev-gps-hud');
    if (gpsBox) {
      gpsBox.style.display = G.devGpsEnabled ? 'block' : 'none';
    }
    if (devGpsToggleBtn) {
      devGpsToggleBtn.innerHTML = G.devGpsEnabled
        ? '🛰️ GPS desenvolvedor: <strong style="color:#4ade80;">ON</strong>'
        : '🛰️ GPS desenvolvedor: <strong style="color:#f87171;">OFF</strong>';
    }
  }

  function initTopLeftHudMenu() {
    const locEl = document.getElementById('hud-location');
    if (!locEl || !locEl.parentElement) return;
    const cardEl = locEl.parentElement;
    cardEl.style.pointerEvents = 'auto';

    if (!document.getElementById('btn-hud-dots')) {
      const dotsRow = document.createElement('div');
      dotsRow.style.marginTop = '3px';
      dotsRow.style.display = 'flex';
      dotsRow.style.alignItems = 'center';

      hudDotsBtn = document.createElement('button');
      hudDotsBtn.id = 'btn-hud-dots';
      hudDotsBtn.type = 'button';
      hudDotsBtn.textContent = '•••';
      Object.assign(hudDotsBtn.style, {
        background: 'rgba(255, 255, 255, 0.12)',
        border: '1px solid rgba(255, 255, 255, 0.22)',
        color: '#e2e8f0',
        borderRadius: '8px',
        padding: '1px 10px',
        fontSize: '13px',
        fontWeight: '900',
        letterSpacing: '2px',
        lineHeight: '1.2',
        cursor: 'pointer',
        touchAction: 'manipulation'
      });

      dotsRow.appendChild(hudDotsBtn);
      cardEl.appendChild(dotsRow);

      devMenuPopover = document.createElement('div');
      devMenuPopover.id = 'hud-dev-menu';
      Object.assign(devMenuPopover.style, {
        display: 'none',
        marginTop: '6px',
        padding: '6px',
        borderRadius: '10px',
        background: 'rgba(15, 23, 42, 0.96)',
        border: '1px solid rgba(56, 189, 248, 0.45)',
        boxShadow: '0 6px 18px rgba(0, 0, 0, 0.5)',
        pointerEvents: 'auto'
      });

      devGpsToggleBtn = document.createElement('button');
      devGpsToggleBtn.id = 'btn-toggle-dev-gps';
      devGpsToggleBtn.type = 'button';
      Object.assign(devGpsToggleBtn.style, {
        width: '100%',
        textAlign: 'left',
        background: 'rgba(30, 41, 59, 0.9)',
        border: '1px solid rgba(148, 163, 184, 0.35)',
        color: '#f8fafc',
        borderRadius: '8px',
        padding: '7px 10px',
        fontSize: '12px',
        fontWeight: '700',
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        touchAction: 'manipulation'
      });

      devGpsToggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        G.devGpsEnabled = !G.devGpsEnabled;
        try {
          localStorage.setItem('barao76_dev_gps', G.devGpsEnabled ? 'true' : 'false');
        } catch (err) {}
        applyDevGpsVisibility();
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(G.devGpsEnabled ? 680 : 420, 0.06);
        }
      });

      hudDotsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        devMenuOpen = !devMenuOpen;
        devMenuPopover.style.display = devMenuOpen ? 'block' : 'none';
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(540, 0.05);
        }
      });

      devMenuPopover.appendChild(devGpsToggleBtn);
      cardEl.appendChild(devMenuPopover);
    }

    applyDevGpsVisibility();
  }

  function updateTopLocationHUD() {
    const locEl = document.getElementById('hud-location');
    if (!locEl) return;

    const titleEl = document.getElementById('hud-title');
    if (titleEl) {
      let vehicleLabel = '';
      if (G.mode === 'drive') {
        vehicleLabel = G.currentVehicleName || 'BARÃO 76';
      } else if (G.mode === 'moto') {
        vehicleLabel = G.currentVehicleName || 'MOTOCA 99';
      } else if (G.mode && G.mode !== 'walk' && G.currentVehicleName) {
        vehicleLabel = G.currentVehicleName;
      }

      if (vehicleLabel) {
        titleEl.style.display = 'block';
        if (titleEl.textContent !== vehicleLabel) {
          titleEl.textContent = vehicleLabel;
        }
      } else {
        titleEl.style.display = 'none';
      }
    }

    const moneyVal = typeof G.money === 'number' ? G.money : 3000;
    const formattedMoney = moneyVal.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    locEl.textContent = `Dinheiro: R$ ${formattedMoney}`;

    const gpsBox = document.getElementById('dev-gps-hud');
    if (gpsBox) {
      const wantDisplay = G.devGpsEnabled ? 'block' : 'none';
      if (gpsBox.style.display !== wantDisplay) {
        gpsBox.style.display = wantDisplay;
      }
    }
  }

  function updateCarTelemetryHUD() {
    updateSmartTelemetryVisibility();
    if (G.mode !== 'drive' || (G.camMode || 0) === 0) return;

    const powered = (G.ignition || 0) >= 1 && !!G.assembly.battery && (typeof G.isBatteryWired !== 'function' || G.isBatteryWired());
    const kmh = powered ? Math.round(Math.abs(G.speed || 0) * 3.6) : 0;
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
    if (rpmEl) rpmEl.textContent = powered ? `${Math.round(G.rpm || 0)} RPM` : 'OFF';
    if (fuelEl) fuelEl.textContent = powered ? `${Math.round(G.fuel || 0)}%` : '--%';
    if (tempEl) tempEl.textContent = powered ? `${Math.round(G.engineTemp || 28)}°C` : '--°C';
    if (oilEl) oilEl.textContent = powered ? `${(G.oilPressure || 0).toFixed(1)}b` : '--b';
    if (battEl) battEl.textContent = powered ? `${(G.battery || 12.6).toFixed(1)}V` : '0.0V';
    if (odoEl) odoEl.textContent = `${(G.odometer || 0).toFixed(1)} km`;
  }

  // ==================== MOTOCA 99: PILOTAR, ABASTECER E EMPINAR (GRAU) ====================
  G.motoFuel = typeof G.motoFuel === 'number' ? G.motoFuel : 12.0;
  G.motoMaxFuel = 14.0;
  G.motoSpeed = 0;
  G.motoSteer = 0;
  G.motoWheelie = 0;
  G.motoCamMode = 'third';

  G.enterMoto = function () {
    if (!G.motoGroup) return;
    if (G.heldPump) {
      G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
      G.heldPump.syncHose();
      G.heldPump = null;
    }
    G.mode = 'moto';
    G.currentVehicleName = 'MOTOCA 99';
    G.motoSpeed = 0;
    G.motoWheelie = 0;
    G.input.wheelie = false;
    G.motoCamMode = 'third';

    document.getElementById('walk-controls')?.classList.add('hidden');
    document.getElementById('drive-controls')?.classList.remove('hidden');
    document.getElementById('btn-ignition')?.classList.add('hidden');

    const btnCam = document.getElementById('btn-cam');
    if (btnCam) {
      btnCam.classList.remove('hidden');
      btnCam.textContent = '📷 1ª Pessoa';
    }

    const btnLights = document.getElementById('btn-lights');
    if (btnLights) {
      btnLights.classList.remove('hidden');
      btnLights.textContent = '🏍️ Descer';
    }

    updateSmartTelemetryVisibility();
    updateDrivingControlsUI();
    updateTopLocationHUD();

    if (window.GameAudio && typeof window.GameAudio.playMotoMount === 'function') {
      window.GameAudio.playMotoMount();
    }
  };

  G.exitMoto = function () {
    if (G.mode !== 'moto') return;
    G.mode = 'walk';
    G.currentVehicleName = null;
    G.motoSpeed = 0;
    G.motoWheelie = 0;
    G.input.gas = false;
    G.input.brake = false;
    G.input.left = false;
    G.input.right = false;
    G.input.wheelie = false;

    if (G.motoGroup && G.player) {
      G.motoGroup.rotation.x = 0;
      const sideX = Math.cos(G.motoGroup.rotation.y) * 1.15;
      const sideZ = -Math.sin(G.motoGroup.rotation.y) * 1.15;
      const px = G.motoGroup.position.x + sideX;
      const pz = G.motoGroup.position.z + sideZ;
      const py = (G.getSurfaceY ? G.getSurfaceY(px, pz) : 0) + 1.62;
      G.player.x = px;
      G.player.y = py;
      G.player.z = pz;
    }

    document.getElementById('walk-controls')?.classList.remove('hidden');
    document.getElementById('drive-controls')?.classList.add('hidden');
    document.getElementById('car-telemetry')?.classList.add('hidden');
    document.getElementById('btn-cam')?.classList.add('hidden');
    document.getElementById('btn-lights')?.classList.add('hidden');
    if (btnGrau) btnGrau.classList.add('hidden');
    updateTopLocationHUD();
  };

  // ==================== ENCAIXE MAGNÉTICO DO MACACO JACARÉ ====================
  G.onJackSnap = function (cd) {
    if (!cd || !G.carGroup || !G.jackMesh) return;
    G.jackCorner = cd.corner;
    G.jackLift = 0;
    G.holdingItem = null;

    G.carGroup.updateMatrixWorld(true);
    const spotWorld = new THREE.Vector3(cd.x, 0.04, cd.z).applyMatrix4(G.carGroup.matrixWorld);
    const surfY = G.getSurfaceY ? G.getSurfaceY(spotWorld.x, spotWorld.z, spotWorld.y) : 0;
    G.jackMesh.position.set(spotWorld.x, surfY + 0.04, spotWorld.z);
    G.jackMesh.rotation.set(0, G.carGroup.rotation.y + (cd.x > 0 ? -Math.PI / 2 : Math.PI / 2), 0);

    if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
    if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
      window.GameAudio.playClick(620, 0.09);
    }
  };

  // ==================== CONTROLE SUAVE DA CASA (PORTAS E JANELAS) ====================
  function updateHouseOpenables(dt) {
    if (!G.houseOpenables || G.houseOpenables.length === 0) return;
    for (let i = 0; i < G.houseOpenables.length; i++) {
      const item = G.houseOpenables[i];
      const target = item.open ? 1 : 0;
      if (Math.abs(item.anim - target) > 0.001) {
        const step = Math.min(1, dt * 6.5);
        item.anim += (target - item.anim) * step;
        if (Math.abs(item.anim - target) < 0.005) item.anim = target;

        if (item.openRotY) item.pivot.rotation.y = item.openRotY * item.anim;
        if (item.openRotX) item.pivot.rotation.x = item.openRotX * item.anim;
        if (typeof item.extraUpdater === 'function') item.extraUpdater(item.anim);
      }
    }
  }

  // ==================== SISTEMA DE ABASTECIMENTO (CARRO + MOTOCA 99) ====================
  function updateRefueling(dt) {
    if (!G.heldPump || !G.player) return;
    const pump = G.heldPump;

    if (G.motoGroup) {
      const motoTankWorld = new THREE.Vector3(0, 0.88, 0.22);
      G.motoGroup.localToWorld(motoTankWorld);
      const distMoto = Math.hypot(G.player.x - motoTankWorld.x, G.player.z - motoTankWorld.z);
      if (distMoto < 2.1 && G.motoFuel < G.motoMaxFuel - 0.05) {
        const litersStep = 2.6 * dt;
        const costStep = litersStep * pump.pricePerLiter;
        if ((G.money || 0) >= costStep) {
          G.motoFuel = Math.min(G.motoMaxFuel, G.motoFuel + litersStep);
          G.money = Math.max(0, (G.money || 0) - costStep);
          pump.litersDispensed += litersStep;
          pump.totalCost += costStep;
          pump.updatePumpScreen(pump.litersDispensed, pump.totalCost, true);
        }
      }
    }
  }

  // ==================== JOYSTICK + MULTITOQUE INDEPENDENTE ====================
  function initTouchControls() {
    const joyZone = document.getElementById('joy-zone');
    const joyStick = document.getElementById('joy-stick');
    let joyTouchId = null;

    if (canvas) canvas.style.touchAction = 'none';
    if (joyZone) joyZone.style.touchAction = 'none';

    if (joyZone && joyStick) {
      const maxR = 36;
      const updateJoy = (clientX, clientY) => {
        const rect = joyZone.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
        G.input.joyX = dx / maxR;
        G.input.joyY = dy / maxR;
      };

      const resetJoy = () => {
        joyTouchId = null;
        joyStick.style.transform = 'translate(0px, 0px)';
        G.input.joyX = 0;
        G.input.joyY = 0;
      };

      joyZone.addEventListener('touchstart', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (joyTouchId === null && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          joyTouchId = t.identifier;
          updateJoy(t.clientX, t.clientY);
        }
      }, { passive: false });

      joyZone.addEventListener('touchmove', (e) => {
        e.preventDefault();
        e.stopPropagation();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === joyTouchId) {
            updateJoy(t.clientX, t.clientY);
            break;
          }
        }
      }, { passive: false });

      joyZone.addEventListener('touchend', (e) => {
        e.stopPropagation();
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === joyTouchId) {
            resetJoy();
            break;
          }
        }
      }, { passive: false });

      joyZone.addEventListener('touchcancel', resetJoy, { passive: false });
    }

    let lookTouchId = null;
    let lastLookX = 0;
    let lastLookY = 0;
    let tapStartX = 0;
    let tapStartY = 0;
    let tapStartTime = 0;
    let pinchStartDist = 0;
    let pinchStartCamDist = 4.6;
    let wasPinching = false;

    G.camDist = G.camDist || 4.6;

    const resetLookTouch = () => {
      lookTouchId = null;
      G.isLookingCam = false;
      pinchStartDist = 0;
    };

    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const canvasTouches = e.targetTouches;

      if (canvasTouches.length >= 2) {
        const t0 = canvasTouches[0];
        const t1 = canvasTouches[1];
        pinchStartDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        pinchStartCamDist = G.camDist || 4.6;
        wasPinching = true;
        lookTouchId = null;
        return;
      }

      if (lookTouchId === null) {
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === joyTouchId) continue;
          lookTouchId = t.identifier;
          lastLookX = t.clientX;
          lastLookY = t.clientY;
          tapStartX = t.clientX;
          tapStartY = t.clientY;
          tapStartTime = performance.now();
          wasPinching = false;
          G.isLookingCam = true;
          G.lastCamTouchTime = performance.now();
          break;
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const canvasTouches = e.targetTouches;

      if (canvasTouches.length >= 2 && pinchStartDist > 10) {
        const t0 = canvasTouches[0];
        const t1 = canvasTouches[1];
        const curDist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        const scale = pinchStartDist / Math.max(10, curDist);
        G.camDist = Math.max(2.1, Math.min(9.5, pinchStartCamDist * scale));
        G.lastCamTouchTime = performance.now();
        return;
      }

      if (lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === lookTouchId) {
          const dx = t.clientX - lastLookX;
          const dy = t.clientY - lastLookY;
          lastLookX = t.clientX;
          lastLookY = t.clientY;
          G.player.yaw -= dx * 0.0055;
          G.player.pitch -= dy * 0.0045;
          G.player.pitch = Math.max(-1.25, Math.min(1.25, G.player.pitch));
          G.lastCamTouchTime = performance.now();
          break;
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === lookTouchId) {
          const dtTap = performance.now() - tapStartTime;
          const distTap = Math.hypot(t.clientX - tapStartX, t.clientY - tapStartY);
          resetLookTouch();
          if (!wasPinching && dtTap < 340 && distTap < 22) {
            handleCrosshairAction();
          }
          break;
        }
      }
      if (e.targetTouches.length === 0) {
        wasPinching = false;
      }
    }, { passive: false });

    canvas.addEventListener('touchcancel', resetLookTouch, { passive: false });

    let mouseDown = false;
    let mStartX = 0;
    let mStartY = 0;
    canvas.addEventListener('mousedown', (e) => {
      mouseDown = true;
      lastLookX = e.clientX;
      lastLookY = e.clientY;
      mStartX = e.clientX;
      mStartY = e.clientY;
      G.isLookingCam = true;
      G.lastCamTouchTime = performance.now();
    });
    window.addEventListener('mousemove', (e) => {
      if (!mouseDown) return;
      const dx = e.clientX - lastLookX;
      const dy = e.clientY - lastLookY;
      lastLookX = e.clientX;
      lastLookY = e.clientY;
      G.player.yaw -= dx * 0.0045;
      G.player.pitch -= dy * 0.0038;
      G.player.pitch = Math.max(-1.25, Math.min(1.25, G.player.pitch));
      G.lastCamTouchTime = performance.now();
    });
    window.addEventListener('mouseup', (e) => {
      if (!mouseDown) return;
      mouseDown = false;
      G.isLookingCam = false;
      if (Math.hypot(e.clientX - mStartX, e.clientY - mStartY) < 12) {
        handleCrosshairAction();
      }
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      G.camDist = Math.max(2.1, Math.min(9.5, (G.camDist || 4.6) + e.deltaY * 0.003));
    }, { passive: false });
  }

  // ==================== AÇÃO CENTRAL DO CROSSHAIR ====================
  function handleCrosshairAction() {
    const u = G.currentTarget;
    if (!u) return;

    if (u.action === 'toggleHouseOpenable' && u.openable) {
      u.openable.open = !u.openable.open;
      if (window.GameAudio) {
        if (u.openable.type === 'window' && typeof window.GameAudio.playWindowSound === 'function') {
          window.GameAudio.playWindowSound(u.openable.open);
        } else if (typeof window.GameAudio.playDoorSound === 'function') {
          window.GameAudio.playDoorSound(u.openable.open);
        } else if (typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(u.openable.open ? 520 : 340, 0.08);
        }
      }
      return;
    }

    if (u.action === 'mountMoto') {
      G.enterMoto();
      return;
    }

    if (u.action === 'toggleHandbrake') {
      if (G.mode === 'drive' && typeof G.toggleHandbrake === 'function') {
        G.toggleHandbrake();
      }
      return;
    }

    if (u.action === 'ignition') {
      if (typeof G.cycleIgnition === 'function') {
        G.cycleIgnition();
      }
      return;
    }

    if (u.action === 'headlights') {
      const hasBatt = G.assembly.battery && (typeof G.isBatteryWired !== 'function' || G.isBatteryWired());
      if ((G.ignition || 0) >= 1 && hasBatt) {
        G.headlights = !G.headlights;
      } else {
        G.headlights = false;
      }
      syncCarHudButtons();
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(G.headlights ? 660 : 400, 0.06);
      }
      return;
    }

    if (u.action === 'bolt' && G.holdingItem === 'wrench') {
      const tighten = G.ratchetTighten !== false;
      if (tighten) {
        if (u.tightness < 3) {
          u.tightness += 1;
          if (typeof G.playRatchetSound === 'function') G.playRatchetSound(true);
        }
      } else {
        if (u.tightness > 0) {
          u.tightness -= 1;
          if (typeof G.playRatchetSound === 'function') G.playRatchetSound(false);
        }
      }
      if (G.syncBoltVisuals) G.syncBoltVisuals();
      return;
    }

    if (u.action === 'toolboxToggleLid') {
      G.toolboxOpen = !G.toolboxOpen;
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(G.toolboxOpen ? 560 : 380, 0.07);
      }
      return;
    }
    if (u.action === 'toolboxPickup') {
      G.holdingItem = G.holdingItem === 'toolbox' ? null : 'toolbox';
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHoldActionButtonsUI();
      return;
    }
    if (u.action === 'toolboxTakeWrench') {
      if (G.toolboxOpen && G.holdingItem !== 'wrench') {
        G.holdingItem = 'wrench';
        if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
        updateHoldActionButtonsUI();
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(680, 0.07);
      }
      return;
    }
    if (u.action === 'toolboxReturnWrench') {
      if (G.toolboxOpen && G.holdingItem === 'wrench') {
        G.holdingItem = null;
        if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
        updateHoldActionButtonsUI();
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(420, 0.07);
      }
      return;
    }

    if (u.action === 'hoistBody') {
      G.holdingItem = G.holdingItem === 'hoist' ? null : 'hoist';
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHoldActionButtonsUI();
      return;
    }
    if (u.action === 'hoistPump') {
      if (typeof G.pumpHoist === 'function') G.pumpHoist();
      return;
    }
    if (u.action === 'hoistHookEngine') {
      if (typeof G.toggleHoistEngine === 'function') G.toggleHoistEngine();
      updateHoldActionButtonsUI();
      return;
    }

    if (u.action === 'jackBody') {
      if (G.jackCorner) {
        if ((G.jackLift || 0) <= 0.5) {
          G.jackCorner = null;
          G.jackLift = 0;
          G.jackDetachCooldown = performance.now() + 1800;
          G.holdingItem = 'jack';
          if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
          updateHoldActionButtonsUI();
          if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(440, 0.07);
        }
      } else {
        G.holdingItem = G.holdingItem === 'jack' ? null : 'jack';
        if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
        updateHoldActionButtonsUI();
      }
      return;
    }
    if (u.action === 'jackPump') {
      if (G.jackCorner) {
        G.jackLift = (G.jackLift || 0) > 0.5 ? 0 : 1.0;
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(G.jackLift > 0 ? 520 : 340, 0.08);
      }
      return;
    }

    if (u.action === 'placeJack' && G.holdingItem === 'jack') {
      if (typeof G.onJackSnap === 'function') {
        G.onJackSnap({ corner: u.corner, x: u.localX, z: u.localZ });
      }
      updateHoldActionButtonsUI();
      return;
    }

    if (u.action === 'pickupPart' && u.partId) {
      if (u.partId === 'block' && G.hoistEngineAttached) {
        G.hoistEngineAttached = false;
      }
      G.holdingItem = u.partId;
      if (u.partId === 'hood' && G.looseMeshes && G.looseMeshes.hood) {
        G.looseMeshes.hood.rotation.set(0, 0, 0);
      }
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHoldActionButtonsUI();
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(500, 0.06);
      return;
    }

    if (u.action === 'installPart' && u.partId) {
      const targetId = u.partId;

      if (targetId === 'block' && G.blockFlipped) {
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(240, 0.08);
        return;
      }

      if (targetId === 'belt' && (!G.assembly || !G.assembly.alternator || !G.assembly.crankshaft)) {
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(240, 0.08);
        return;
      }

      if (targetId.startsWith('wheel')) {
        if (typeof G.isWheelCornerLifted === 'function' && !G.isWheelCornerLifted(targetId)) {
          if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(240, 0.08);
          return;
        }
        if (G.holdingItem && G.holdingItem.startsWith('wheel')) {
          const heldWheel = G.holdingItem;
          G.assembly[targetId] = true;
          if (heldWheel !== targetId && G.looseMeshes[heldWheel] && G.looseMeshes[targetId]) {
            const pTarget = G.looseMeshes[targetId].position.clone();
            G.looseMeshes[heldWheel].position.copy(pTarget);
          }
          G.holdingItem = null;
          (G.bolts || []).forEach((b) => {
            if (b.partId === targetId) b.tightness = 0;
          });
          if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
          updateHoldActionButtonsUI();
          if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(620, 0.08);
        }
        return;
      }

      const canInstallBlockWithHoist = (targetId === 'block' && G.hoistEngineAttached);
      if (G.holdingItem === targetId || canInstallBlockWithHoist) {
        G.assembly[targetId] = true;
        if (G.holdingItem === targetId) G.holdingItem = null;
        if (targetId === 'block') G.hoistEngineAttached = false;

        if (targetId === 'hood' && G.parts && G.parts.hood) {
          G.parts.hood.open = false;
          G.parts.hood.hingeOpen = false;
        }
        if (targetId === 'trunk' && G.parts && G.parts.trunk) {
          G.parts.trunk.open = false;
          G.parts.trunk.hingeOpen = false;
        }
        if (targetId === 'doorL' && G.parts && G.parts.doorL) {
          G.parts.doorL.open = false;
          G.parts.doorL.hingeOpen = false;
        }
        if (targetId === 'doorR' && G.parts && G.parts.doorR) {
          G.parts.doorR.open = false;
          G.parts.doorR.hingeOpen = false;
        }

        const blockInCar = !!G.assembly.block;
        (G.bolts || []).forEach((b) => {
          if (b.partId === targetId) {
            const isBench = b.boltKey && b.boltKey.endsWith('_bench');
            if ((blockInCar && !isBench) || (!blockInCar && isBench)) {
              b.tightness = 0;
            }
          }
        });
        if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
        updateHoldActionButtonsUI();
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(620, 0.08);
      }
      return;
    }

    if (u.action === 'detachPart' && u.partId) {
      const pid = u.partId;
      const blockInCar = !!(G.assembly && G.assembly.block);
      const anyTight = (G.bolts || []).some((b) => {
        if (b.partId !== pid || b.tightness <= 0) return false;
        const isBench = b.boltKey && b.boltKey.endsWith('_bench');
        return blockInCar ? !isBench : isBench;
      });
      if (anyTight) {
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(240, 0.08);
        return;
      }

      if (typeof G.getDetachBlockReason === 'function' && G.getDetachBlockReason(pid)) {
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(240, 0.08);
        return;
      }

      if (pid.startsWith('wheel') && typeof G.isWheelCornerLifted === 'function' && !G.isWheelCornerLifted(pid)) {
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(240, 0.08);
        return;
      }

      G.assembly[pid] = false;
      G.holdingItem = pid;

      if (pid === 'hood' && G.looseMeshes && G.looseMeshes.hood) {
        G.looseMeshes.hood.rotation.set(0, 0, 0);
      }

      if (pid === 'block') {
        G.blockFlipped = false;
        if (G.looseMeshes.block && G.carGroup) {
          const dropPt = new THREE.Vector3(0, 0.55, 1.45).applyMatrix4(G.carGroup.matrixWorld);
          G.looseMeshes.block.position.copy(dropPt);
        }
      } else if (G.looseMeshes[pid]) {
        G.looseMeshes[pid].position.set(
          G.player.x - Math.sin(G.player.yaw) * 0.9,
          G.player.y - 0.5,
          G.player.z - Math.cos(G.player.yaw) * 0.9
        );
      }

      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      updateHoldActionButtonsUI();
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(460, 0.07);
      return;
    }

    if (G.parts && G.parts[u.action]) {
      const partObj = G.parts[u.action];
      if ((u.action === 'doorL' || u.action === 'doorR' || u.action === 'hood' || u.action === 'trunk') && !G.assembly[u.action]) {
        partObj.hingeOpen = !partObj.hingeOpen;
      } else {
        partObj.open = !partObj.open;
      }
      if (window.GameAudio) {
        if ((u.action === 'doorL' || u.action === 'doorR') && typeof window.GameAudio.playDoorSound === 'function') {
          window.GameAudio.playDoorSound(partObj.open);
        } else if (typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(partObj.open ? 520 : 360, 0.07);
        }
      }
      return;
    }

    if (u.action === 'toggleFuelDoor') {
      G.parts.fuelDoor.open = !G.parts.fuelDoor.open;
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(540, 0.06);
      return;
    }

    if (u.action === 'pickupFluid' && u.fluidId) {
      G.holdingItem = u.fluidId;
      updateHoldActionButtonsUI();
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(520, 0.06);
      return;
    }

    if (u.action === 'pumpNozzle' && u.pump) {
      if (G.heldPump && G.heldPump.id === u.pump.id) {
        G.isRefueling = false;
        u.pump.nozzleGroup.position.copy(u.pump.restPos);
        u.pump.nozzleGroup.rotation.set(0, 0, 0);
        u.pump.syncHose();
        u.pump.updatePumpScreen(u.pump.litersDispensed, u.pump.totalCost, false);
        G.heldPump = null;
      } else {
        G.holdingItem = null;
        G.heldPump = u.pump;
        u.pump.litersDispensed = 0;
        u.pump.totalCost = 0;
        u.pump.updatePumpScreen(0, 0, true);
      }
      updateHoldActionButtonsUI();
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(580, 0.07);
      return;
    }

    if (u.action === 'refuelCar') {
      if (G.parts.fuelDoor.open && (G.heldPump || G.holdingItem === 'jerrycan')) {
        G.isRefueling = !G.isRefueling;
      }
      return;
    }

    if (u.action === 'fillCoolant') {
      if (G.holdingItem === 'coolantBottle') {
        G.fluidBottleLevels = G.fluidBottleLevels || { coolantBottle: 100, brakeBottle: 100 };
        const curLvl = typeof G.fluidBottleLevels.coolantBottle === 'number' ? G.fluidBottleLevels.coolantBottle : 100;
        if (curLvl > 0 && (G.coolant || 0) < 100) {
          const needed = 100 - (G.coolant || 0);
          const transfer = Math.min(curLvl, needed);
          G.coolant = Math.min(100, (G.coolant || 0) + transfer);
          G.fluidBottleLevels.coolantBottle = Math.max(0, Math.round(curLvl - transfer));
          if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(600, 0.08);
        } else if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(240, 0.06);
        }
      }
      return;
    }

    if (u.action === 'fillEngineOil') {
      if (G.holdingItem && G.holdingItem.startsWith('oilBottle')) {
        G.oilBottleLevels = G.oilBottleLevels || { oilBottle1: 100, oilBottle2: 100, oilBottle3: 100, oilBottle4: 100 };
        const bottleId = u.fluidId || G.holdingItem;
        const curLvl = typeof G.oilBottleLevels[bottleId] === 'number' ? G.oilBottleLevels[bottleId] : 100;
        const curOil = G.engineOil || 0;

        if (curLvl > 0 && curOil < 100) {
          const canAdd = Math.min(25, 100 - curOil);
          G.engineOil = Math.min(100, curOil + canAdd);
          G.oilBottleLevels[bottleId] = 0;

          if (G.engineOil >= 100) {
            const curKm = G.odometer || 0;
            G.oilChangeOdo = curKm;
            G.nextOilChangeKm = Math.round((curKm + 500) * 10) / 10;
            if (typeof G.updateOilSticker === 'function') {
              G.updateOilSticker();
            }
          }
          if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(620, 0.09);
        } else {
          if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(240, 0.06);
        }
      }
      return;
    }

    if (u.action === 'fillBrakeFluid') {
      if (G.holdingItem === 'brakeBottle') {
        G.fluidBottleLevels = G.fluidBottleLevels || { coolantBottle: 100, brakeBottle: 100 };
        const curLvl = typeof G.fluidBottleLevels.brakeBottle === 'number' ? G.fluidBottleLevels.brakeBottle : 100;
        if (curLvl > 0 && (G.brakeFluid || 0) < 100) {
          const needed = 100 - (G.brakeFluid || 0);
          const transfer = Math.min(curLvl, needed);
          G.brakeFluid = Math.min(100, (G.brakeFluid || 0) + transfer);
          G.fluidBottleLevels.brakeBottle = Math.max(0, Math.round(curLvl - transfer));
          if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(600, 0.08);
        } else if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(240, 0.06);
        }
      }
      return;
    }

    if (u.action === 'enterDriverSeat') {
      const canEnter = (G.parts && G.parts.doorL && G.parts.doorL.open) || (G.assembly && !G.assembly.doorL);
      if (canEnter) {
        G.mode = 'drive';
        G.currentVehicleName = 'BARÃO 76';
        G.holdingItem = null;
        G.camMode = 0;
        G.player.yaw = 0;
        G.player.pitch = 0;
        applyModeUIState();
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(480, 0.08);
      }
      return;
    }

    if (u.action === 'exitCar') {
      exitCarMode();
    }
  }

  function exitCarMode() {
    G.mode = 'walk';
    G.currentVehicleName = null;
    G.input.gas = false;
    G.input.brake = false;
    G.input.left = false;
    G.input.right = false;
    if (G.carGroup) {
      G.carGroup.updateMatrixWorld(true);
      const exitPt = new THREE.Vector3(1.65, 0, -0.25).applyMatrix4(G.carGroup.matrixWorld);
      G.player.x = exitPt.x;
      G.player.z = exitPt.z;
      G.player.y = (G.getSurfaceY ? G.getSurfaceY(exitPt.x, exitPt.z) : 0) + 1.62;
    }
    applyModeUIState();
  }

  // ==================== BOTÕES DE CONDUÇÃO ====================
  function bindDrivingButtons() {
    const holdBtn = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      const down = (e) => {
        e.preventDefault();
        e.stopPropagation();
        G.input[key] = true;
        el.classList.add('pressed');
      };
      const up = (e) => {
        if (e) e.stopPropagation();
        G.input[key] = false;
        el.classList.remove('pressed');
      };
      el.addEventListener('touchstart', down, { passive: false });
      el.addEventListener('touchend', up, { passive: false });
      el.addEventListener('touchcancel', up, { passive: false });
      el.addEventListener('mousedown', down);
      el.addEventListener('mouseup', up);
      el.addEventListener('mouseleave', up);
    };

    holdBtn('btn-gas', 'gas');
    holdBtn('btn-brake', 'brake');
    holdBtn('btn-left', 'left');
    holdBtn('btn-right', 'right');
    holdBtn('btn-grau', 'wheelie');

    document.querySelectorAll('#h-shifter .gear-slot').forEach((slot) => {
      const selectGear = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const g = slot.dataset.gear;
        if (!g) return;
        G.gear = g;
        syncCarHudButtons();
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(480, 0.06);
        }
      };
      slot.addEventListener('touchstart', selectGear, { passive: false });
      slot.addEventListener('click', selectGear);
    });

    const btnIgn = document.getElementById('btn-ignition');
    if (btnIgn) {
      btnIgn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (G.mode === 'drive' && typeof G.cycleIgnition === 'function') {
          G.cycleIgnition();
        }
      });
    }

    const btnCam = document.getElementById('btn-cam');
    if (btnCam) {
      btnCam.addEventListener('click', (e) => {
        e.stopPropagation();
        if (G.mode === 'moto') {
          G.motoCamMode = G.motoCamMode === 'third' ? 'first' : 'third';
          btnCam.textContent = G.motoCamMode === 'first' ? '📷 3ª Pessoa' : '📷 1ª Pessoa';
          updateSmartTelemetryVisibility();
        } else if (G.mode === 'drive') {
          const totalCams = (G.camNames && G.camNames.length) ? G.camNames.length : 5;
          G.camMode = ((G.camMode || 0) + 1) % totalCams;
          G.player.yaw = 0;
          G.player.pitch = 0;
          syncCarHudButtons();
        }
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(540, 0.06);
        }
      });
    }

    const btnLights = document.getElementById('btn-lights');
    if (btnLights) {
      btnLights.addEventListener('click', (e) => {
        e.stopPropagation();
        if (G.mode === 'moto') {
          G.exitMoto();
        } else if (G.mode === 'drive') {
          const hasBatt = G.assembly.battery && (typeof G.isBatteryWired !== 'function' || G.isBatteryWired());
          if ((G.ignition || 0) >= 1 && hasBatt) {
            G.headlights = !G.headlights;
          } else {
            G.headlights = false;
          }
          syncCarHudButtons();
          if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
            window.GameAudio.playClick(G.headlights ? 660 : 400, 0.06);
          }
        }
      });
    }

    const btnZoom = document.getElementById('btn-zoom');
    if (btnZoom) {
      btnZoom.addEventListener('click', (e) => {
        e.stopPropagation();
        G.camDist = (G.camDist || 4.6) > 3.2 ? 2.5 : 4.6;
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(520, 0.05);
        }
      });
    }
  }

  // ==================== LOOP PRINCIPAL ====================
  const raycaster = new THREE.Raycaster();
  let lastTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (G.started) {
      if (typeof window.updatePlayerAndCamera === 'function') window.updatePlayerAndCamera(dt, raycaster);
      if (typeof window.updateCarPhysics === 'function') window.updateCarPhysics(dt);
      if (typeof window.updateMotoPhysics === 'function') window.updateMotoPhysics(dt);
      if (typeof G.updateCarVisuals === 'function') G.updateCarVisuals(dt);
      updateHouseOpenables(dt);
      updateRefueling(dt);
      updateDrivingControlsUI();
      updateHoldActionButtonsUI();
      updateTopLocationHUD();
      updateCarTelemetryHUD();
      if (window.GameAudio && typeof window.GameAudio.updateEngineSound === 'function') {
        window.GameAudio.updateEngineSound();
      }
    }

    renderer.render(scene, camera);
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ==================== MENU INICIAL, SALVAMENTO E CONFIGURAÇÕES ====================
  function setupMenus() {
    initTopLeftHudMenu();

    const startScreen = document.getElementById('start-screen');
    const hudEl = document.getElementById('hud');
    const btnContinue = document.getElementById('btn-continue');
    const btnNewGame = document.getElementById('btn-new-game');
    const btnQuickStart = document.getElementById('btn-quick-start');
    const btnExitApp = document.getElementById('btn-exit-app');
    const btnMenu = document.getElementById('btn-menu');

    // modeType: 'continue' | 'new' (desmontado) | 'assembled' (montado)
    const startGame = (modeType) => {
      if (modeType === 'continue') {
        if (window.GameSave && typeof window.GameSave.load === 'function') {
          window.GameSave.load();
        }
      } else {
        if (window.GameSave && typeof window.GameSave.clearSave === 'function') {
          window.GameSave.clearSave();
        }
        G.setupNewGameCarState(modeType === 'assembled');
      }

      G.started = true;
      if (startScreen) startScreen.classList.add('hidden');
      if (hudEl) hudEl.classList.remove('hidden');

      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (typeof G.updateOilSticker === 'function') G.updateOilSticker();
      applyModeUIState();

      if (window.GameAudio && typeof window.GameAudio.init === 'function') {
        window.GameAudio.init();
      }
      if (window.GameSave && typeof window.GameSave.initAutoSave === 'function') {
        window.GameSave.initAutoSave();
      }
    };

    const refreshContinueVisibility = () => {
      if (window.GameSave && typeof window.GameSave.hasSave === 'function' && window.GameSave.hasSave()) {
        btnContinue?.classList.remove('hidden');
      } else {
        btnContinue?.classList.add('hidden');
      }
    };
    refreshContinueVisibility();

    btnContinue?.addEventListener('click', (e) => {
      e.stopPropagation();
      startGame('continue');
    });
    btnNewGame?.addEventListener('click', (e) => {
      e.stopPropagation();
      startGame('new');
    });
    btnQuickStart?.addEventListener('click', (e) => {
      e.stopPropagation();
      startGame('assembled');
    });

    // Botão Sair na tela inicial
    btnExitApp?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (navigator.app && typeof navigator.app.exitApp === 'function') {
        navigator.app.exitApp();
      } else if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
        window.Capacitor.Plugins.App.exitApp();
      } else {
        window.close();
      }
    });

    // Botão Sair no topo direito durante o jogo (salva e volta para o menu inicial)
    btnMenu?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (window.GameSave && typeof window.GameSave.save === 'function') {
        window.GameSave.save();
      }
      G.started = false;
      G.input.gas = false;
      G.input.brake = false;
      G.input.left = false;
      G.input.right = false;
      G.input.joyX = 0;
      G.input.joyY = 0;

      if (hudEl) hudEl.classList.add('hidden');
      if (startScreen) startScreen.classList.remove('hidden');
      updateHoldActionButtonsUI();
      refreshContinueVisibility();
    });

    // Botão de som no topo direito
    const soundBtn = document.getElementById('btn-sound');
    soundBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      G.muted = !G.muted;
      soundBtn.textContent = G.muted ? '🔇' : '🔊';
      if (window.GameAudio && typeof window.GameAudio.setMuted === 'function') {
        window.GameAudio.setMuted(G.muted);
      }
    });

    // Seletor de cor do carro / tampa de válvulas na tela inicial
    const swatchesEl = document.getElementById('color-swatches');
    if (swatchesEl) {
      const paintTargetBar = document.createElement('div');
      Object.assign(paintTargetBar.style, {
        display: 'flex',
        gap: '6px',
        marginBottom: '10px',
        width: '100%'
      });

      const btnPaintBody = document.createElement('button');
      btnPaintBody.type = 'button';
      btnPaintBody.textContent = '🚗 Pintar Carro';

      const btnPaintValve = document.createElement('button');
      btnPaintValve.type = 'button';
      btnPaintValve.textContent = '⚙️ Pintar Tampa de Válvulas';

      let paintTarget = 'body';

      const styleTargetBtns = () => {
        [
          { btn: btnPaintBody, key: 'body' },
          { btn: btnPaintValve, key: 'valve' }
        ].forEach(({ btn, key }) => {
          const active = paintTarget === key;
          Object.assign(btn.style, {
            flex: '1',
            padding: '7px 6px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: '700',
            border: active ? '2px solid #38bdf8' : '1px solid #475569',
            background: active ? '#0f2942' : '#1e293b',
            color: active ? '#38bdf8' : '#cbd5e1',
            cursor: 'pointer'
          });
        });
      };

      btnPaintBody.addEventListener('click', (e) => {
        e.stopPropagation();
        paintTarget = 'body';
        styleTargetBtns();
      });

      btnPaintValve.addEventListener('click', (e) => {
        e.stopPropagation();
        paintTarget = 'valve';
        styleTargetBtns();
      });

      paintTargetBar.appendChild(btnPaintBody);
      paintTargetBar.appendChild(btnPaintValve);
      swatchesEl.parentNode.insertBefore(paintTargetBar, swatchesEl);
      styleTargetBtns();

      document.querySelectorAll('#color-swatches .swatch').forEach((sw) => {
        sw.addEventListener('click', (e) => {
          e.stopPropagation();
          document.querySelectorAll('#color-swatches .swatch').forEach((s) => s.classList.remove('active'));
          sw.classList.add('active');
          const hex = parseInt(sw.dataset.color, 16);
          if (!Number.isNaN(hex)) {
            if (paintTarget === 'valve') {
              G.valveCoverCustomPainted = true;
              G.setValveCoverColor(hex);
            } else {
              G.setCarColor(hex);
            }
          }
        });
      });
    }
  }

  initTouchControls();
  bindDrivingButtons();
  setupMenus();
  requestAnimationFrame(animate);
})();
