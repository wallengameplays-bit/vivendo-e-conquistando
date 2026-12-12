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
  }

  // ==================== SELETOR DA CATRACA + BOTÃO VIRAR BLOCO ====================
  let ratchetBtn = document.getElementById('btn-ratchet-dir') || document.getElementById('ratchet-btn');
  if (!ratchetBtn) {
    ratchetBtn = document.createElement('button');
    ratchetBtn.id = 'btn-ratchet-dir';
    ratchetBtn.type = 'button';
    Object.assign(ratchetBtn.style, {
      position: 'fixed',
      bottom: '138px',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: '45',
      padding: '10px 18px',
      borderRadius: '999px',
      border: '2px solid #facc15',
      background: 'rgba(15, 23, 42, 0.92)',
      color: '#facc15',
      fontWeight: '800',
      fontSize: '14px',
      boxShadow: '0 4px 14px rgba(0,0,0,0.45)',
      display: 'none',
      touchAction: 'manipulation'
    });
    document.body.appendChild(ratchetBtn);
  }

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
    if (ratchetBtn) {
      if (G.holdingItem === 'wrench' && G.mode === 'walk') {
        ratchetBtn.style.display = 'block';
        ratchetBtn.classList.remove('hidden');
        const tighten = G.ratchetTighten !== false;
        G.ratchetTighten = tighten;
        ratchetBtn.textContent = tighten ? '🔧 Catraca: APERTAR (+)' : '🔧 Catraca: SOLTAR (-)';
        ratchetBtn.style.borderColor = tighten ? '#4ade80' : '#f87171';
        ratchetBtn.style.color = tighten ? '#4ade80' : '#f87171';
      } else {
        ratchetBtn.style.display = 'none';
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

  ratchetBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    G.ratchetTighten = !(G.ratchetTighten !== false);
    updateHoldActionButtonsUI();
    if (typeof G.playRatchetSound === 'function') {
      G.playRatchetSound(G.ratchetTighten);
    }
  });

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

  function updateCarTelemetryHUD() {
    if (G.mode !== 'drive') return;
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
    if (tempEl) tempEl.textContent = `${Math.round(G.engineTemp || 74)}°C`;
    if (oilEl) oilEl.textContent = `${(G.oilPressure || 1.7).toFixed(1)}b`;
    if (battEl) battEl.textContent = `${(G.battery || 14.4).toFixed(1)}V`;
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
    G.motoSpeed = 0;
    G.motoWheelie = 0;
    G.input.wheelie = false;
    G.motoCamMode = 'third';

    document.getElementById('walk-controls')?.classList.add('hidden');
    document.getElementById('drive-controls')?.classList.remove('hidden');
    document.getElementById('car-telemetry')?.classList.remove('hidden');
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

    updateDrivingControlsUI();

    if (window.GameAudio && typeof window.GameAudio.playMotoMount === 'function') {
      window.GameAudio.playMotoMount();
    }
  };

  G.exitMoto = function () {
    if (G.mode !== 'moto') return;
    G.mode = 'walk';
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

        // Prioridade 1: Chave catraca nos parafusos
        if (G.holdingItem === 'wrench' && act === 'bolt') {
          hitData = obj.userData;
          break;
        }

        // Prioridade 2: Encaixar a peça que está na mão (pistões, virabrequim, radiador, etc.)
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
        const prevIgn = G.ignition || 0;
        G.ignition = (prevIgn + 1) % 3;
        if (G.ignition === 2) {
          if (window.GameAudio && typeof window.GameAudio.playStarter === 'function') {
            window.GameAudio.playStarter();
          }
          if (typeof G.canEngineStart === 'function' && G.canEngineStart()) {
            G.rpm = Math.max(G.rpm || 0, 950);
          } else {
            G.ignition = 1;
            G.rpm = 0;
          }
        }
        syncCarHudButtons();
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

    // ENCAIXAR PEÇA (NO CARRO OU NO BLOCO DO MOTOR)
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

      const canPlace = u.partId.startsWith('wheel')
        ? (G.holdingItem && G.holdingItem.startsWith('wheel'))
        : (G.holdingItem === u.partId);
      if (canPlace) {
        const placedId = u.partId;
        const heldWheelId = G.holdingItem;

        if (placedId.startsWith('wheel') && heldWheelId && heldWheelId !== placedId && G.looseMeshes[placedId] && G.looseMeshes[heldWheelId]) {
          G.looseMeshes[heldWheelId].position.copy(G.looseMeshes[placedId].position);
        }

        if (placedId === 'block') {
          G.blockFlipped = false;
        }

        G.assembly[placedId] = true;
        G.holdingItem = null;

        if (G.parts && G.parts[placedId]) {
          G.parts[placedId].hingeOpen = false;
          G.parts[placedId].open = true;
        }

        if (G.bolts) {
          G.bolts.forEach((b) => {
            if (b.partId === placedId) b.tightness = 1;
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
        if (partId !== 'block') {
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
      const anyTight = (G.bolts || []).some((b) => b.partId === partId && b.tightness > 0);
      if (!anyTight && G.assembly[partId]) {
        if (partId === 'block') G.blockFlipped = false;
        G.assembly[partId] = false;
        G.holdingItem = partId;
        if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(460, 0.08);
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
      if (G.syncAssemblyVisuals) G
