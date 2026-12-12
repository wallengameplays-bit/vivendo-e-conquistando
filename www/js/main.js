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
  // Clique 1: OFF (0) -> ACC (1) [Acende painel e instrumentos]
  // Clique 2: ACC (1) -> ON  (2) [Dá a partida no motor]
  // Clique 3: ON  (2) -> OFF (0) [Desliga o motor, painel e tudo]
  let ignFeedbackUntil = 0;
  let ignFeedbackMsg = '';

  G.cycleIgnition = function () {
    const cur = G.ignition || 0;
    if (cur === 0) {
      // 1º Clique: Liga painel (ACC)
      G.ignition = 1;
      G.rpm = 0;
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(640, 0.07);
      }
    } else if (cur === 1) {
      // 2º Clique: Dá a partida (ON)
      G.ignition = 2;
      if (window.GameAudio && typeof window.GameAudio.playStarter === 'function') {
        window.GameAudio.playStarter();
      }
      if (typeof G.canEngineStart === 'function' && G.canEngineStart()) {
        G.rpm = Math.max(G.rpm || 0, 950);
        ignFeedbackUntil = 0;
      } else {
        // Volta para ACC se faltar peça essencial, combustível ou bateria
        G.ignition = 1;
        G.rpm = 0;
        const reason = typeof G.getStartFailureReason === 'function'
          ? G.getStartFailureReason()
          : 'Motor não pegou! Verifique peças, bateria e combustível.';
        ignFeedbackMsg = '⚠️ ' + reason;
        ignFeedbackUntil = performance.now() + 3400;
      }
    } else {
      // 3º Clique: Desliga o carro, painel e tudo (OFF)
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
      if (G.mode === 'walk' && (G.holdingItem || G.heldPump)) {
        dropBtn.classList.remove('hidden');
      } else {
        dropBtn.classList.add('hidden');
      }
    }

    if (ratchetBtn) {
      if (G.holdingItem === 'wrench' && G.mode === 'walk') {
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
      if (G.holdingItem === 'block' && G.mode === 'walk' && !G.hoistEngineAttached) {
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

  ['action-prompt', 'interact-prompt', 'target-label', 'hud-prompt', 'crosshair', 'action-banner', 'aim-hint'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.pointerEvents = 'none';
  });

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

    const cardEl = locEl.parentElement;
    if (cardEl && cardEl.children.length > 0) {
      const titleEl = cardEl.children[0];
      if (titleEl && titleEl !== locEl && titleEl.id !== 'btn-hud-dots' && titleEl.id !== 'hud-dev-menu') {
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
        const ratio = pinchStartDist / Math.max(10, curDist);
        G.camDist = Math.max(2.1, Math.min(11.5, pinchStartCamDist * ratio));
        G.lastCamTouchTime = performance.now();
        return;
      }

      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === lookTouchId) {
          const dx = t.clientX - lastLookX;
          const dy = t.clientY - lastLookY;
          lastLookX = t.clientX;
          lastLookY = t.clientY;
          if (G.player) {
            G.player.yaw -= dx * 0.0045;
            G.player.pitch -= dy * 0.0040;
          }
          G.lastCamTouchTime = performance.now();
          break;
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      if (e.targetTouches.length < 2) {
        pinchStartDist = 0;
      }
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === lookTouchId) {
          lookTouchId = null;
          G.isLookingCam = false;
          const dx = Math.abs(t.clientX - tapStartX);
          const dy = Math.abs(t.clientY - tapStartY);
          const dtTap = performance.now() - tapStartTime;
          if (!wasPinching && dx < 22 && dy < 22 && dtTap < 420) {
            triggerInteraction();
          }
          break;
        }
      }
    }, { passive: true });

    canvas.addEventListener('touchcancel', (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === lookTouchId) {
          resetLookTouch();
          break;
        }
      }
    }, { passive: true });

    window.addEventListener('blur', resetLookTouch);

    canvas.addEventListener('click', (e) => {
      if (e.pointerType === 'mouse' || !('ontouchstart' in window)) {
        triggerInteraction();
      }
    });
  }

  // ==================== INTERAÇÃO REALISTA ====================
  const raycaster = new THREE.Raycaster();
  raycaster.far = 4.5;

  function triggerInteraction() {
    if (!G.started || G.mode === 'moto') return;

    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const hits = raycaster.intersectObjects(G.interactables || [], false);
    let hitData = null;

    if (hits.length > 0) {
      let fallbackHit = null;
      for (let i = 0; i < hits.length; i++) {
        if (hits[i].distance > 3.2) break;
        const obj = hits[i].object;
        if (!obj || !obj.userData || obj.userData.devLabel) continue;
        const act = obj.userData.action;

        if (G.holdingItem === 'jack' && act === 'jackBody') continue;
        if (G.holdingItem === 'hoist' && act === 'hoistBody') continue;
        if (G.holdingItem === 'toolbox' && act === 'toolboxPickup') continue;
        if (G.holdingItem && act === 'pickupPart' && obj.userData.partId === G.holdingItem) continue;
        if (G.holdingItem && act === 'pickupFluid' && obj.userData.fluidId === G.holdingItem) continue;

        let visibleChain = true;
        obj.traverseAncestors((a) => { if (!a.visible) visibleChain = false; });
        if (!obj.visible || !visibleChain) continue;

        if (G.holdingItem === 'wrench' && act === 'bolt') {
          hitData = obj.userData;
          break;
        }

        if (act === 'hoistPump' || act === 'hoistHookEngine') {
          hitData = obj.userData;
          break;
        }

        if (G.holdingItem && act === 'installPart') {
          const matchesHeld = obj.userData.partId.startsWith('wheel')
            ? G.holdingItem.startsWith('wheel')
            : (obj.userData.partId === G.holdingItem);
          if (matchesHeld) {
            hitData = obj.userData;
            break;
          }
        }

        if (!fallbackHit) fallbackHit = obj.userData;
      }
      if (!hitData) hitData = fallbackHit;
    }

    if (!hitData && G.currentTarget) {
      hitData = G.currentTarget;
    }

    if (G.mode === 'drive') {
      const doorLeftOpen = G.parts && G.parts.doorL && (G.parts.doorL.open || !G.assembly.doorL);
      if (hitData && (hitData.action === 'doorL' || hitData.action === 'doorR' || hitData.action === 'hood' || hitData.action === 'trunk')) {
        G.parts[hitData.action].open = !G.parts[hitData.action].open;
        if (window.GameAudio && typeof window.GameAudio.playDoorSound === 'function') {
          window.GameAudio.playDoorSound(G.parts[hitData.action].open);
        }
        return;
      }
      if (hitData && hitData.action === 'ignition') {
        G.cycleIgnition();
        return;
      }
      if (hitData && hitData.action === 'headlights') {
        G.headlights = !G.headlights;
        syncCarHudButtons();
        return;
      }
      if (doorLeftOpen && !hitData && (G.player.yaw > 0.55 || (G.camMode || 0) !== 0)) {
        exitCarMode();
        return;
      }
    }

    if (!hitData) {
      if (G.holdingItem && G.mode === 'walk') {
        if (G.holdingItem === 'hood' && G.looseMeshes && G.looseMeshes.hood) {
          G.looseMeshes.hood.rotation.set(0, 0, 0);
        }
        G.holdingItem = null;
        if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(340, 0.06);
        }
      }
      return;
    }

    const u = hitData;

    if (u.action === 'toggleHouseOpenable' && u.openable) {
      u.openable.open = !u.openable.open;
      if (window.GameAudio) {
        if (u.openable.kind === 'window' && typeof window.GameAudio.playWindowSound === 'function') {
          window.GameAudio.playWindowSound(u.openable.open);
        } else if (typeof window.GameAudio.playDoorSound === 'function') {
          window.GameAudio.playDoorSound(u.openable.open);
        } else if (typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(u.openable.open ? 680 : 520, 0.08);
        }
      }
      return;
    }

    if (u.action === 'titanMoto' && G.mode === 'walk' && !G.heldPump) {
      G.enterMoto();
      return;
    }

    if (u.action === 'pumpNozzle' && u.pump && G.mode === 'walk') {
      const p = u.pump;
      if (G.heldPump === p) {
        p.nozzleGroup.position.copy(p.restPos);
        p.nozzleGroup.rotation.set(0, 0, 0);
        p.syncHose();
        p.updatePumpScreen(p.litersDispensed, p.totalCost, false);
        G.heldPump = null;
      } else {
        if (G.heldPump) {
          G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
          G.heldPump.syncHose();
        }
        p.litersDispensed = 0;
        p.totalCost = 0;
        p.updatePumpScreen(0, 0, true);
        G.heldPump = p;
      }
      return;
    }

    if (u.action === 'refuelCar' && G.mode === 'walk') {
      if (G.parts.fuelDoor.open && (G.heldPump || G.holdingItem === 'jerrycan')) {
        G.isRefueling = !G.isRefueling;
      }
      return;
    }

    if (u.action === 'toggleDoorLHinge' && G.parts.doorL) {
      G.parts.doorL.hingeOpen = !G.parts.doorL.hingeOpen;
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      return;
    }
    if (u.action === 'toggleDoorRHinge' && G.parts.doorR) {
      G.parts.doorR.hingeOpen = !G.parts.doorR.hingeOpen;
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      return;
    }
    if (u.action === 'toggleHoodHinge' && G.parts.hood) {
      G.parts.hood.hingeOpen = !G.parts.hood.hingeOpen;
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      return;
    }
    if (u.action === 'toggleTrunkHinge' && G.parts.trunk) {
      G.parts.trunk.hingeOpen = !G.parts.trunk.hingeOpen;
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      return;
    }

    // GIRAFA HIDRÁULICA (GUINCHO DE MOTOR)
    if (u.action === 'hoistBody' && G.mode === 'walk') {
      G.holdingItem = (G.holdingItem === 'hoist') ? null : 'hoist';
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(G.holdingItem === 'hoist' ? 540 : 380, 0.08);
      }
      return;
    }
    if (u.action === 'hoistHookEngine' && typeof G.toggleHoistEngine === 'function') {
      G.toggleHoistEngine();
      return;
    }
    if (u.action === 'hoistPump' && typeof G.pumpHoist === 'function') {
      G.pumpHoist();
      return;
    }

    // ENCAIXAR PEÇA
    if (u.action === 'installPart' && u.partId && G.assembly) {
      if (u.partId.startsWith('wheel') && !G.isWheelCornerLifted(u.partId)) {
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(220, 0.08);
        }
        return;
      }

      if (u.partId === 'block' && G.blockFlipped) {
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(220, 0.08);
        }
        return;
      }

      if (u.partId === 'belt' && (!G.assembly.alternator || !G.assembly.crankshaft)) {
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(220, 0.08);
        }
        return;
      }

      const canPlace = u.partId.startsWith('wheel')
        ? (G.holdingItem && G.holdingItem.startsWith('wheel'))
        : (G.holdingItem === u.partId || (u.partId === 'block' && !!G.hoistEngineAttached));
      if (canPlace) {
        const placedId = u.partId;
        const heldWheelId = G.holdingItem;

        if (placedId.startsWith('wheel') && heldWheelId && heldWheelId !== placedId && G.looseMeshes[placedId] && G.looseMeshes[heldWheelId]) {
          G.looseMeshes[heldWheelId].position.copy(G.looseMeshes[placedId].position);
        }

        if (placedId === 'block') {
          G.blockFlipped = false;
          G.hoistEngineAttached = false;
        }

        G.assembly[placedId] = true;
        G.holdingItem = null;

        if (G.parts && G.parts[placedId]) {
          G.parts[placedId].hingeOpen = false;
          G.parts[placedId].open = true;
        }

        if (G.bolts) {
          G.bolts.forEach((b) => {
            if (b.partId === placedId) b.tightness = 0;
          });
        }
        if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(740, 0.09);
        }
      }
      return;
    }

    if (u.action === 'pickupPart' && u.partId && G.looseMeshes && G.looseMeshes[u.partId] && G.mode === 'walk') {
      const partId = u.partId;
      if (G.holdingItem === partId) {
        if (partId === 'hood') G.looseMeshes.hood.rotation.set(0, 0, 0);
        G.holdingItem = null;
      } else {
        if (partId === 'belt') {
          G.looseMeshes.belt.rotation.set(Math.PI / 2, 0, 0);
        } else if (partId !== 'block') {
          G.looseMeshes[partId].rotation.set(0, 0, 0);
        }
        G.holdingItem = partId;
      }
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(560, 0.07);
      }
      return;
    }

    if (u.action === 'detachPart' && u.partId && G.assembly && G.mode === 'walk') {
      if (u.partId.startsWith('wheel') && !G.isWheelCornerLifted(u.partId)) {
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(220, 0.08);
        }
        return;
      }

      const partId = u.partId;
      const blockInCar = !!(G.assembly && G.assembly.block);
      const anyTight = (G.bolts || []).some((b) => {
        if (b.partId !== partId || b.tightness <= 0) return false;
        const isBenchBolt = b.boltKey && b.boltKey.endsWith('_bench');
        return blockInCar ? !isBenchBolt : isBenchBolt;
      });
      const reason = typeof G.getDetachBlockReason === 'function' ? G.getDetachBlockReason(partId) : null;

      if (!anyTight && !reason && G.assembly[partId]) {
        if (partId === 'block') G.blockFlipped = false;
        if (partId === 'belt' && G.looseMeshes && G.looseMeshes.belt) {
          G.looseMeshes.belt.rotation.set(Math.PI / 2, 0, 0);
        }
        G.assembly[partId] = false;
        G.holdingItem = partId;
        if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(460, 0.08);
        }
      } else {
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(220, 0.08);
        }
      }
      return;
    }

    // MALETA DE FERRAMENTAS
    if (u.action === 'toolboxToggleLid') {
      G.toolboxOpen = !G.toolboxOpen;
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(G.toolboxOpen ? 640 : 480, 0.07);
      }
      return;
    }
    if (u.action === 'toolboxPickup' && G.mode === 'walk') {
      G.holdingItem = (G.holdingItem === 'toolbox') ? null : 'toolbox';
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(560, 0.07);
      }
      return;
    }
    if (u.action === 'toolboxTakeWrench') {
      G.holdingItem = 'wrench';
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      return;
    }
    if (u.action === 'toolboxReturnWrench' && G.holdingItem === 'wrench') {
      G.holdingItem = null;
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      return;
    }
    if (u.action === 'bolt' && G.holdingItem === 'wrench') {
      const tighten = G.ratchetTighten !== false;
      const nextVal = tighten
        ? Math.min(3, (u.tightness || 0) + 1)
        : Math.max(0, (u.tightness || 0) - 1);

      u.tightness = nextVal;
      const baseKey = String(u.boltKey || '').replace(/_bench$/, '');
      if (G.bolts) {
        G.bolts.forEach((b) => {
          const bBase = String(b.boltKey || '').replace(/_bench$/, '');
          if (bBase === baseKey) {
            b.tightness = nextVal;
          }
        });
      }

      if (G.syncBoltVisuals) G.syncBoltVisuals();
      if (typeof G.playRatchetSound === 'function') {
        G.playRatchetSound(tighten);
      }
      return;
    }

    // MACACO JACARÉ
    if (u.action === 'jackBody') {
      if (!G.jackCorner) {
        G.holdingItem = (G.holdingItem === 'jack') ? null : 'jack';
        if (G.holdingItem === 'jack') {
          G.jackDetachCooldown = performance.now() + 1800;
        }
      } else if ((G.jackLift || 0) <= 0.5) {
        G.jackCorner = null;
        G.holdingItem = 'jack';
        G.jackDetachCooldown = performance.now() + 2200;
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(420, 0.08);
        }
      }
      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      return;
    }
    if (u.action === 'placeJack' && G.holdingItem === 'jack' && u.corner) {
      if (typeof G.onJackSnap === 'function') {
        G.onJackSnap({ corner: u.corner, x: u.localX, z: u.localZ });
      } else {
        G.jackCorner = u.corner;
        G.jackLift = 0;
        G.holdingItem = null;
        if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      }
      return;
    }
    if (u.action === 'jackPump' && G.jackCorner) {
      G.jackLift = (G.jackLift || 0) > 0.5 ? 0 : 1;
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(G.jackLift > 0.5 ? 520 : 320, 0.09);
      }
      return;
    }

    // FLUIDOS (ÓLEO, ADITIVO RADIADOR E FLUIDO DE FREIO COM PORCENTAGEM E VAZIO)
    if (u.action === 'pickupFluid' && u.fluidId) {
      G.holdingItem = (G.holdingItem === u.fluidId) ? null : u.fluidId;
      return;
    }
    if (u.action === 'fillCoolant' && G.holdingItem === 'coolantBottle') {
      G.fluidBottleLevels = G.fluidBottleLevels || { coolantBottle: 100, brakeBottle: 100 };
      const bottleRem = typeof G.fluidBottleLevels.coolantBottle === 'number' ? G.fluidBottleLevels.coolantBottle : 100;
      const curCoolant = G.coolant || 0;

      if (bottleRem > 0 && curCoolant < 100) {
        const needed = 100 - curCoolant;
        const added = Math.min(25, bottleRem, needed);
        G.coolant = Math.min(100, Math.round((curCoolant + added) * 10) / 10);
        G.fluidBottleLevels.coolantBottle = Math.max(0, Math.round(bottleRem - added));
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(G.coolant >= 100 ? 840 : 580, 0.08);
        }
      }
      return;
    }
    if (u.action === 'fillEngineOil' && G.holdingItem && G.holdingItem.startsWith('oilBottle')) {
      const bottleId = G.holdingItem;
      G.oilBottleLevels = G.oilBottleLevels || { oilBottle1: 100, oilBottle2: 100, oilBottle3: 100, oilBottle4: 100 };
      const bottleRem = typeof G.oilBottleLevels[bottleId] === 'number' ? G.oilBottleLevels[bottleId] : 100;
      const curEngineOil = G.engineOil || 0;

      if (bottleRem > 0 && curEngineOil < 100) {
        const maxFromBottle = bottleRem * 0.25;
        const needed = 100 - curEngineOil;
        const added = Math.min(25, maxFromBottle, needed);

        G.engineOil = Math.min(100, Math.round((curEngineOil + added) * 10) / 10);
        G.oilBottleLevels[bottleId] = Math.max(0, Math.round(bottleRem - (added / 0.25)));

        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(G.engineOil >= 100 ? 840 : 560, 0.08);
        }

        if (G.engineOil >= 100) {
          const curOdo = Number((G.odometer || 0).toFixed(1));
          G.oilChangeOdo = curOdo;
          G.nextOilChangeKm = Number((curOdo + 500).toFixed(1));
          if (typeof G.updateOilSticker === 'function') {
            G.updateOilSticker();
          }
        }
      }
      return;
    }
    if (u.action === 'fillBrakeFluid' && G.holdingItem === 'brakeBottle') {
      G.fluidBottleLevels = G.fluidBottleLevels || { coolantBottle: 100, brakeBottle: 100 };
      const bottleRem = typeof G.fluidBottleLevels.brakeBottle === 'number' ? G.fluidBottleLevels.brakeBottle : 100;
      const curBrake = G.brakeFluid || 0;

      if (bottleRem > 0 && curBrake < 100) {
        const needed = 100 - curBrake;
        const added = Math.min(25, bottleRem, needed);
        G.brakeFluid = Math.min(100, Math.round((curBrake + added) * 10) / 10);
        G.fluidBottleLevels.brakeBottle = Math.max(0, Math.round(bottleRem - added));
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(G.brakeFluid >= 100 ? 840 : 580, 0.08);
        }
      }
      return;
    }

    if (u.action === 'doorL' || u.action === 'doorR' || u.action === 'hood' || u.action === 'trunk' || u.action === 'toggleFuelDoor') {
      const key = u.action === 'toggleFuelDoor' ? 'fuelDoor' : u.action;
      if (G.parts && G.parts[key]) {
        G.parts[key].open = !G.parts[key].open;
        if (window.GameAudio && typeof window.GameAudio.playDoorSound === 'function') {
          window.GameAudio.playDoorSound(G.parts[key].open);
        }
      }
      return;
    }
    if (u.action === 'enterDriverSeat' && G.mode === 'walk') {
      const canEnter = (G.parts && G.parts.doorL && G.parts.doorL.open) || (G.assembly && !G.assembly.doorL);
      if (canEnter) {
        enterCarMode();
      }
      return;
    }
    if (u.action === 'exitCar') {
      exitCarMode();
      return;
    }
  }

  function enterCarMode() {
    G.mode = 'drive';
    G.currentVehicleName = 'BARÃO 76';
    G.camMode = 0;
    G.player.yaw = 0;
    G.player.pitch = 0;
    document.getElementById('walk-controls')?.classList.add('hidden');
    document.getElementById('drive-controls')?.classList.remove('hidden');
    document.getElementById('btn-cam')?.classList.remove('hidden');
    document.getElementById('btn-ignition')?.classList.remove('hidden');
    document.getElementById('btn-lights')?.classList.remove('hidden');
    syncCarHudButtons();
    updateDrivingControlsUI();
    updateTopLocationHUD();
  }

  function exitCarMode() {
    G.mode = 'walk';
    G.currentVehicleName = null;
    G.input.gas = false;
    G.input.brake = false;
    G.input.left = false;
    G.input.right = false;
    if (G.carGroup && G.player) {
      G.carGroup.updateMatrixWorld(true);
      const exitPt = new THREE.Vector3(1.55, 0, -0.25).applyMatrix4(G.carGroup.matrixWorld);
      const surfY = G.getSurfaceY ? G.getSurfaceY(exitPt.x, exitPt.z) : 0;
      G.player.x = exitPt.x;
      G.player.y = surfY + 1.62;
      G.player.z = exitPt.z;
      G.player.yaw = G.carGroup.rotation.y + Math.PI / 2;
      G.player.pitch = 0;
    }
    document.getElementById('walk-controls')?.classList.remove('hidden');
    document.getElementById('drive-controls')?.classList.add('hidden');
    document.getElementById('car-telemetry')?.classList.add('hidden');
    document.getElementById('btn-cam')?.classList.add('hidden');
    document.getElementById('btn-ignition')?.classList.add('hidden');
    document.getElementById('btn-lights')?.classList.add('hidden');
    updateTopLocationHUD();
  }

  // ==================== FÍSICA VISUAL DE DIREÇÃO, RODAS E SUSPENSÃO ====================
  let prevCarSpeed = 0;
  function enforceCarSteeringWheelsAndGauges(dt) {
    if (G.mode === 'drive') {
      const targetSteer = ((G.input.left ? 1 : 0) - (G.input.right ? 1 : 0)) * 0.44;
      G.steerAngle = (G.steerAngle || 0) + (targetSteer - (G.steerAngle || 0)) * Math.min(1, dt * 10);

      const curSpeed = G.speed || 0;
      const accelLong = (curSpeed - prevCarSpeed) / Math.max(0.008, dt);
      prevCarSpeed = curSpeed;

      const targetPitch = Math.max(-0.045, Math.min(0.045, -accelLong * 0.0032));
      const targetRoll = Math.max(-0.065, Math.min(0.065, -G.steerAngle * Math.min(1.4, Math.abs(curSpeed) * 0.14) * 0.14));
      const speedRatio = Math.min(1, Math.abs(curSpeed) / 18);
      const roadRipple = speedRatio > 0.05 ? Math.sin(performance.now() * 0.022) * 0.008 * speedRatio : 0;

      G.suspPitch = (G.suspPitch || 0) + (targetPitch - (G.suspPitch || 0)) * Math.min(1, dt * 8);
      G.suspRoll = (G.suspRoll || 0) + (targetRoll - (G.suspRoll || 0)) * Math.min(1, dt * 8);
      G.suspBounce = (G.suspBounce || 0) + (roadRipple - (G.suspBounce || 0)) * Math.min(1, dt * 12);
    }

    if (G.steeringWheelMesh) {
      G.steeringWheelMesh.rotation.z = -(G.steerAngle || 0) * 7.5;
    }
    if (G.carWheels) {
      G.carWheels.forEach((w) => {
        if (w.isFront) w.steerPivot.rotation.y = G.steerAngle || 0;
        w.spinGroup.rotation.x += ((G.speed || 0) / 0.26) * dt;
      });
    }
    if (G.carSprungGroup) {
      G.carSprungGroup.position.y = G.suspBounce || 0;
      G.carSprungGroup.rotation.x = G.suspPitch || 0;
      G.carSprungGroup.rotation.z = G.suspRoll || 0;
    }
    if (G.updateCockpitGauges) {
      G.updateCockpitGauges();
    }
  }

  // ==================== FÍSICA DA MOTOCA 99 ====================
  function updateMoto(dt) {
    if (!G.motoGroup) return;

    const m = G.motoGroup;
    const speedKmh = Math.abs(G.motoSpeed || 0) * 3.6;
    const isWheelieBtn = !!G.input.wheelie;

    if (G.mode === 'moto') {
      updateDrivingControlsUI();
      updateSmartTelemetryVisibility();
    }

    if (G.mode === 'moto') {
      const hasFuel = G.motoFuel > 0.05;
      const wantsThrottle = hasFuel && (G.input.gas || (isWheelieBtn && speedKmh <= 32));
      const accel = wantsThrottle ? (isWheelieBtn ? 18.5 : 15.5) : 0;
      const brake = G.input.brake ? 22.0 : 0;

      if (accel > 0) {
        G.motoSpeed += accel * dt;
        G.motoFuel = Math.max(0, G.motoFuel - 0.022 * dt);
      } else if (brake > 0) {
        if (G.motoSpeed > 0.2) {
          G.motoSpeed = Math.max(0, G.motoSpeed - brake * dt);
        } else {
          G.motoSpeed = Math.max(-5.5, G.motoSpeed - 9.0 * dt);
        }
      } else {
        G.motoSpeed *= Math.pow(0.28, dt);
        if (Math.abs(G.motoSpeed) < 0.05) G.motoSpeed = 0;
      }

      G.motoSpeed = Math.max(-5.5, Math.min(34.0, G.motoSpeed));

      const targetSteer = (G.input.left ? 1 : 0) - (G.input.right ? 1 : 0);
      G.motoSteer += (targetSteer - G.motoSteer) * Math.min(1, dt * 10);

      if (Math.abs(G.motoSpeed) > 0.15) {
        const dirSign = G.motoSpeed >= 0 ? 1 : -1;
        m.rotation.y += G.motoSteer * 2.1 * dirSign * dt;
      }

      const forwardX = Math.sin(m.rotation.y);
      const forwardZ = Math.cos(m.rotation.y);
      m.position.x += forwardX * G.motoSpeed * dt;
      m.position.z += forwardZ * G.motoSpeed * dt;

      const canWheelie = hasFuel && !G.input.brake && isWheelieBtn && speedKmh <= 32 && G.motoSpeed >= -0.2;
      const targetWheelie = canWheelie ? 0.52 : 0;
      const wheelieSpeed = canWheelie ? 4.8 : 6.2;
      G.motoWheelie += (targetWheelie - G.motoWheelie) * Math.min(1, dt * wheelieSpeed);
      if (G.motoWheelie < 0.002) G.motoWheelie = 0;

      const groundY = G.getSurfaceY ? G.getSurfaceY(m.position.x, m.position.z, m.position.y) : 0;
      const aheadY = G.getSurfaceY
        ? G.getSurfaceY(m.position.x + forwardX * 0.85, m.position.z + forwardZ * 0.85, m.position.y)
        : groundY;
      const slopePitch = Math.atan2(aheadY - groundY, 0.85);

      const wheelieLiftY = Math.sin(G.motoWheelie) * 0.44;
      m.position.y = groundY + 0.002 + wheelieLiftY;
      m.rotation.x = -slopePitch - G.motoWheelie;
      m.rotation.z = -G.motoSteer * 0.16 * Math.min(1, Math.abs(G.motoSpeed) / 10);

      const wheelRadius = 0.33;
      const wheelSpin = (G.motoSpeed * dt) / wheelRadius;
      const wFront = m.getObjectByName('motoca_wheel_front');
      const wRear = m.getObjectByName('motoca_wheel_rear');
      const steerGroup = m.getObjectByName('motoca_steer_group');
      if (wFront) wFront.rotation.x += wheelSpin;
      if (wRear) wRear.rotation.x += wheelSpin;
      if (steerGroup) steerGroup.rotation.y = G.motoSteer * 0.38;

      if (G.motoCamMode === 'first') {
        const riderEye = new THREE.Vector3(0, 1.38, -0.02);
        m.localToWorld(riderEye);
        camera.position.lerp(riderEye, Math.min(1, dt * 18));

        const lookTarget = new THREE.Vector3(
          Math.sin(G.player.yaw) * 4.5,
          1.22 + Math.sin(G.player.pitch) * 3.0 + G.motoWheelie * 1.6,
          Math.cos(G.player.yaw) * 4.5
        );
        m.localToWorld(lookTarget);
        camera.lookAt(lookTarget);
      } else {
        const camBackDist = 3.6 + G.motoWheelie * 0.45;
        const camHeight = 1.65 + G.motoWheelie * 0.35;
        const camWorldX = m.position.x - forwardX * camBackDist;
        const camWorldZ = m.position.z - forwardZ * camBackDist;
        const camGroundY = G.getSurfaceY ? G.getSurfaceY(camWorldX, camWorldZ, m.position.y) : groundY;
        const camWorldY = Math.max(camGroundY + 0.85, m.position.y + camHeight);

        camera.position.lerp(new THREE.Vector3(camWorldX, camWorldY, camWorldZ), Math.min(1, dt * 8));
        camera.lookAt(
          m.position.x + forwardX * 2.2,
          m.position.y + 0.92 + G.motoWheelie * 0.45,
          m.position.z + forwardZ * 2.2
        );
      }

      if (G.motoCamMode !== 'first') {
        const speedEl = document.getElementById('telem-speed');
        const gearEl = document.getElementById('telem-gear');
        const rpmEl = document.getElementById('telem-rpm');
        const fuelEl = document.getElementById('telem-fuel');
        if (speedEl) speedEl.textContent = `${Math.round(speedKmh)} km/h`;
        if (gearEl) gearEl.textContent = G.motoWheelie > 0.18 ? 'GRAU' : (G.motoSpeed < -0.2 ? 'R' : 'M');
        if (rpmEl) rpmEl.textContent = `${Math.round(1150 + speedKmh * 68 + G.motoWheelie * 1800)} RPM`;
        if (fuelEl) fuelEl.textContent = `${Math.round((G.motoFuel / G.motoMaxFuel) * 100)}%`;
      }

      if (window.GameAudio && typeof window.GameAudio.updateMotoSound === 'function') {
        window.GameAudio.updateMotoSound(Math.abs(G.motoSpeed), wantsThrottle || G.motoWheelie > 0.08);
      }
    } else {
      const groundY = G.getSurfaceY ? G.getSurfaceY(m.position.x, m.position.z, m.position.y) : 0;
      m.position.y = groundY + 0.002;
      m.rotation.x = 0;
    }
  }

  // ==================== INICIALIZAÇÃO DO JOGO ====================
  function enterGameScreen() {
    document.getElementById('start-screen')?.classList.add('hidden');
    document.getElementById('hud')?.classList.remove('hidden');
    G.started = true;
    devMenuOpen = false;
    if (devMenuPopover) devMenuPopover.style.display = 'none';
    syncCarHudButtons();
    updateDrivingControlsUI();
    updateTopLocationHUD();
    applyDevGpsVisibility();
    if (window.GameAudio && typeof window.GameAudio.init === 'function') {
      window.GameAudio.init();
    }
  }

  function setupNewGame(assembled) {
    if (window.GameSave) window.GameSave.clearSave();

    G.valveCoverCustomPainted = false;
    G.setCarColor(G.carColor || 0x22c55e);
    G.money = 3000;
    G.fuel = 65;
    G.jerrycanFuel = 100;
    G.coolant = assembled ? 100 : 0;
    G.engineOil = assembled ? 100 : 0;
    G.oilBottleLevels = { oilBottle1: 100, oilBottle2: 100, oilBottle3: 100, oilBottle4: 100 };
    G.fluidBottleLevels = { coolantBottle: 100, brakeBottle: 100 };
    G.oilChangeOdo = assembled ? 0 : null;
    G.nextOilChangeKm = assembled ? 500 : null;
    G.brakeFluid = assembled ? 100 : 0;
    G.odometer = 0;
    G.ignition = 0;
    G.gear = 'N';
    G.speed = 0;
    G.rpm = 0;
    G.holdingItem = null;
    G.jackCorner = null;
    G.jackLift = 0;
    G.hoistLift = 0;
    G.hoistEngineAttached = false;
    G.blockFlipped = false;
    G.mode = 'walk';
    G.currentVehicleName = null;

    if (G.carGroup) {
      G.carGroup.position.set(5.2, 0, -40.8);
      G.carGroup.rotation.set(0, 0, 0);
    }

    if (G.player) {
      G.player.x = 8.4;
      G.player.y = 1.62;
      G.player.z = -41.5;
      G.player.yaw = Math.PI / 2;
      G.player.pitch = 0;
    }

    if (G.assembly) {
      Object.keys(G.assembly).forEach((k) => {
        G.assembly[k] = !!assembled;
      });
    }

    if (G.bolts) {
      G.bolts.forEach((b) => {
        b.tightness = assembled ? 3 : 0;
      });
    }

    if (!assembled && G.looseMeshes) {
      Object.keys(G.looseMeshes).forEach((k) => {
        if (k === 'engineBlock') return;
        const lm = G.looseMeshes[k];
        if (lm && Array.isArray(lm.userData.defaultPos)) {
          lm.position.set(lm.userData.defaultPos[0], lm.userData.defaultPos[1], lm.userData.defaultPos[2]);
          lm.rotation.set(0, 0, 0);
        }
      });
    }

    if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
    if (typeof G.updateOilSticker === 'function') G.updateOilSticker();
    enterGameScreen();
    if (window.GameSave) window.GameSave.save();
  }

  function refreshStartMenuButtons() {
    const btnCont = document.getElementById('btn-continue');
    if (btnCont && window.GameSave) {
      if (window.GameSave.hasSave()) {
        btnCont.classList.remove('hidden');
      } else {
        btnCont.classList.add('hidden');
      }
    }
  }

  // ==================== CONTROLES DE HUD E BOTÕES ====================
  function bindUIControls() {
    initTopLeftHudMenu();
    refreshStartMenuButtons();

    document.getElementById('btn-continue')?.addEventListener('click', () => {
      if (window.GameSave && window.GameSave.load()) {
        enterGameScreen();
        if (G.mode === 'drive') {
          enterCarMode();
        }
      }
    });

    document.getElementById('btn-new-game')?.addEventListener('click', () => {
      setupNewGame(false);
    });

    document.getElementById('btn-quick-start')?.addEventListener('click', () => {
      setupNewGame(true);
    });

    document.getElementById('btn-exit-app')?.addEventListener('click', () => {
      if (window.GameSave && G.started) window.GameSave.save();
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
        window.Capacitor.Plugins.App.exitApp();
      } else if (navigator.app && typeof navigator.app.exitApp === 'function') {
        navigator.app.exitApp();
      } else {
        window.close();
      }
    });

    document.querySelectorAll('.swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.swatch').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const hex = parseInt(btn.dataset.color, 16);
        if (!Number.isNaN(hex)) {
          G.setCarColor(hex);
        }
      });
    });

    document.getElementById('btn-zoom')?.addEventListener('click', () => {
      G.zoomed = !G.zoomed;
      camera.fov = G.zoomed ? 36 : 62;
      camera.updateProjectionMatrix();
    });

    document.getElementById('btn-sound')?.addEventListener('click', (e) => {
      if (window.GameAudio && typeof window.GameAudio.toggleMute === 'function') {
        const muted = window.GameAudio.toggleMute();
        e.currentTarget.textContent = muted ? '🔇' : '🔊';
      }
    });

    document.getElementById('btn-menu')?.addEventListener('click', () => {
      if (G.mode === 'moto') {
        G.exitMoto();
        return;
      }
      if (G.mode === 'drive') {
        exitCarMode();
        return;
      }
      if (window.GameSave) window.GameSave.save();
      document.getElementById('hud')?.classList.add('hidden');
      document.getElementById('start-screen')?.classList.remove('hidden');
      G.started = false;
      updateHoldActionButtonsUI();
      refreshStartMenuButtons();
      camera.position.set(14.5, 4.6, -24.5);
      camera.lookAt(5.2, 1.2, -40.8);
    });

    const holdBtn = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      const setOn = (e) => {
        e.preventDefault();
        e.stopPropagation();
        G.input[key] = true;
        el.classList.add('pressed');
      };
      const setOff = (e) => {
        e.preventDefault();
        e.stopPropagation();
        G.input[key] = false;
        el.classList.remove('pressed');
      };
      el.addEventListener('touchstart', setOn, { passive: false });
      el.addEventListener('touchend', setOff, { passive: false });
      el.addEventListener('touchcancel', setOff, { passive: false });
      el.addEventListener('mousedown', setOn);
      el.addEventListener('mouseup', setOff);
      el.addEventListener('mouseleave', setOff);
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
          window.GameAudio.playClick(300, 0.05);
        }
      };
      slot.addEventListener('touchstart', selectGear, { passive: false });
      slot.addEventListener('click', selectGear);
    });

    document.getElementById('btn-cam')?.addEventListener('click', (e) => {
      if (G.mode === 'moto') {
        G.motoCamMode = G.motoCamMode === 'first' ? 'third' : 'first';
        G.player.yaw = 0;
        G.player.pitch = 0;
        e.currentTarget.textContent = G.motoCamMode === 'first' ? '📷 3ª Pessoa' : '📷 1ª Pessoa';
        updateSmartTelemetryVisibility();
        return;
      }
      if (G.mode === 'drive') {
        const names = G.camNames || ['Interna', 'Externa 360°', 'Frente 3/4', 'Lateral', 'Traseira'];
        G.camMode = ((G.camMode || 0) + 1) % names.length;
        G.player.yaw = 0;
        G.player.pitch = 0;
        syncCarHudButtons();
      }
    });

    document.getElementById('btn-ignition')?.addEventListener('click', () => {
      if (G.mode !== 'drive') return;
      G.cycleIgnition();
    });

    document.getElementById('btn-lights')?.addEventListener('click', () => {
      if (G.mode === 'moto') {
        G.exitMoto();
        return;
      }
      if (G.mode === 'drive') {
        G.headlights = !G.headlights;
        syncCarHudButtons();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') G.input.gas = true;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') G.input.brake = true;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') G.input.left = true;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') G.input.right = true;
      if (e.code === 'ShiftLeft' || e.code === 'KeyG') {
        const speedKmh = Math.abs(G.motoSpeed || 0) * 3.6;
        if (G.mode === 'moto' && speedKmh <= 32) {
          G.input.wheelie = true;
        }
      }
      if (e.code === 'KeyE') triggerInteraction();
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') G.input.gas = false;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') G.input.brake = false;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') G.input.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') G.input.right = false;
      if (e.code === 'ShiftLeft' || e.code === 'KeyG') G.input.wheelie = false;
    });

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  // ==================== LOOP PRINCIPAL (60 FPS) ====================
  initTouchControls();
  bindUIControls();
  if (window.GameSave) window.GameSave.initAutoSave();

  let lastTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (G.started) {
      updateHoldActionButtonsUI();
      updateHouseOpenables(dt);
      if (typeof window.updateCarPhysics === 'function') window.updateCarPhysics(dt);
      if (typeof window.updatePlayerAndCamera === 'function') window.updatePlayerAndCamera(dt, raycaster);
      updateMoto(dt);
      updateRefueling(dt);
      if (typeof G.updateCarVisuals === 'function') G.updateCarVisuals(dt);
      enforceCarSteeringWheelsAndGauges(dt);
      updateCarTelemetryHUD();
      updateTopLocationHUD();
      if (window.GameAudio && typeof window.GameAudio.updateEngineSound === 'function' && G.mode === 'drive') {
        window.GameAudio.updateEngineSound(G.rpm || 0, G.ignition === 2);
      }
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})();
