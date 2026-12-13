(function () {
  const G = window.Game;
  let renderer, raycaster;
  let lastTime = performance.now();

  if (typeof G.money !== 'number') G.money = 3000;

  let fpsFrames = 0;
  let fpsLastCheck = performance.now();
  let currentFps = 60;
  let lastHudSync = 0;

  // ==================== CONTROLES DE TOQUE NA TELA ====================
  const touchState = {
    lookId: null,
    lookLastX: 0,
    lookLastY: 0,
    lookStartX: 0,
    lookStartY: 0,
    lookStartTime: 0,
    lookMoved: false,
    pinchDist: 0,
    joyId: null,
    joyCenterX: 0,
    joyCenterY: 0
  };

  function setupTouchControls(canvas) {
    const joyZone = document.getElementById('joystick-zone');
    const joyStick = document.getElementById('joystick-stick');
    const maxRadius = 42;

    if (joyZone && joyStick) {
      joyZone.addEventListener('touchstart', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (touchState.joyId !== null) return;
        const t = e.changedTouches[0];
        const rect = joyZone.getBoundingClientRect();
        touchState.joyId = t.identifier;
        touchState.joyCenterX = rect.left + rect.width / 2;
        touchState.joyCenterY = rect.top + rect.height / 2;
        updateJoystick(t.clientX, t.clientY);
      }, { passive: false });

      joyZone.addEventListener('touchmove', (e) => {
        e.preventDefault();
        e.stopPropagation();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === touchState.joyId) {
            updateJoystick(t.clientX, t.clientY);
            break;
          }
        }
      }, { passive: false });

      const endJoystick = (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === touchState.joyId) {
            touchState.joyId = null;
            G.input.joyX = 0;
            G.input.joyY = 0;
            joyStick.style.transform = 'translate(0px, 0px)';
            break;
          }
        }
      };
      joyZone.addEventListener('touchend', endJoystick, { passive: false });
      joyZone.addEventListener('touchcancel', endJoystick, { passive: false });
    }

    function updateJoystick(cx, cy) {
      let dx = cx - touchState.joyCenterX;
      let dy = cy - touchState.joyCenterY;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
      G.input.joyX = dx / maxRadius;
      G.input.joyY = dy / maxRadius;
    }

    canvas.addEventListener('touchstart', (e) => {
      if (!G.gameStarted) return;
      e.preventDefault();

      if (e.touches.length === 2 && G.mode === 'drive' && G.camMode === 1) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        touchState.pinchDist = Math.hypot(dx, dy);
        touchState.lookMoved = true;
        return;
      }

      if (touchState.lookId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        touchState.lookId = t.identifier;
        touchState.lookLastX = t.clientX;
        touchState.lookLastY = t.clientY;
        touchState.lookStartX = t.clientX;
        touchState.lookStartY = t.clientY;
        touchState.lookStartTime = performance.now();
        touchState.lookMoved = false;
        G.isLookingCam = true;
        G.lastCamTouchTime = performance.now();
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      if (!G.gameStarted) return;
      e.preventDefault();

      if (e.touches.length === 2 && G.mode === 'drive' && G.camMode === 1) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (touchState.pinchDist > 0) {
          const delta = (touchState.pinchDist - dist) * 0.015;
          G.extCamDist = Math.max(3.6, Math.min(13.5, (G.extCamDist || 6.8) + delta));
        }
        touchState.pinchDist = dist;
        return;
      }

      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === touchState.lookId) {
          const dx = t.clientX - touchState.lookLastX;
          const dy = t.clientY - touchState.lookLastY;
          touchState.lookLastX = t.clientX;
          touchState.lookLastY = t.clientY;

          if (Math.hypot(t.clientX - touchState.lookStartX, t.clientY - touchState.lookStartY) > 10) {
            touchState.lookMoved = true;
          }

          const sens = 0.0042;
          G.player.yaw -= dx * sens;
          G.player.pitch = Math.max(-1.25, Math.min(1.25, (G.player.pitch || 0) - dy * sens));
          G.lastCamTouchTime = performance.now();
          break;
        }
      }
    }, { passive: false });

    const endLook = (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === touchState.lookId) {
          const elapsed = performance.now() - touchState.lookStartTime;
          if (!touchState.lookMoved && elapsed < 360 && typeof G.handleCenterTap === 'function') {
            G.handleCenterTap();
          }
          touchState.lookId = null;
          touchState.pinchDist = 0;
          G.isLookingCam = false;
          G.lastCamTouchTime = performance.now();
          break;
        }
      }
    };
    canvas.addEventListener('touchend', endLook, { passive: false });
    canvas.addEventListener('touchcancel', endLook, { passive: false });

    canvas.addEventListener('click', () => {
      if (!G.gameStarted) return;
      if (typeof G.handleCenterTap === 'function') G.handleCenterTap();
    });
  }

  // ==================== BOTÕES DE CONDUÇÃO E OFICINA ====================
  function bindSteeringWheel() {
    const wheel = document.getElementById('steering-wheel');
    if (!wheel) return;
    let wheelTouchId = null;
    let centerX = 0;
    let centerY = 0;
    let lastAngle = 0;
    let currentSteerRad = 0;

    function getAngle(cx, cy) {
      return Math.atan2(cy - centerY, cx - centerX);
    }

    wheel.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (wheelTouchId !== null) return;
      const t = e.changedTouches[0];
      const rect = wheel.getBoundingClientRect();
      centerX = rect.left + rect.width / 2;
      centerY = rect.top + rect.height / 2;
      wheelTouchId = t.identifier;
      lastAngle = getAngle(t.clientX, t.clientY);
      G.input.steeringActive = true;
    }, { passive: false });

    wheel.addEventListener('touchmove', (e) => {
      e.preventDefault();
      e.stopPropagation();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === wheelTouchId) {
          const ang = getAngle(t.clientX, t.clientY);
          let delta = ang - lastAngle;
          if (delta > Math.PI) delta -= Math.PI * 2;
          if (delta < -Math.PI) delta += Math.PI * 2;
          lastAngle = ang;

          currentSteerRad = Math.max(-2.6, Math.min(2.6, currentSteerRad + delta));
          G.input.steer = Math.max(-1, Math.min(1, -currentSteerRad / 2.2));
          wheel.style.transform = `rotate(${(currentSteerRad * 180) / Math.PI}deg)`;
          break;
        }
      }
    }, { passive: false });

    const releaseWheel = (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === wheelTouchId) {
          wheelTouchId = null;
          G.input.steeringActive = false;
          G.input.steer = 0;
          currentSteerRad = 0;
          wheel.style.transform = 'rotate(0deg)';
          break;
        }
      }
    };
    wheel.addEventListener('touchend', releaseWheel, { passive: false });
    wheel.addEventListener('touchcancel', releaseWheel, { passive: false });
  }

  function bindHoldButton(id, onDown, onUp) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onDown();
    }, { passive: false });
    el.addEventListener('touchend', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onUp();
    }, { passive: false });
    el.addEventListener('touchcancel', (e) => {
      e.preventDefault();
      onUp();
    }, { passive: false });
    el.addEventListener('mousedown', (e) => {
      e.preventDefault();
      onDown();
    });
    el.addEventListener('mouseup', (e) => {
      e.preventDefault();
      onUp();
    });
    el.addEventListener('mouseleave', () => onUp());
  }

  function setupHUDButtons() {
    bindSteeringWheel();

    bindHoldButton('pedal-gas', () => {
      G.input.gas = true;
    }, () => {
      G.input.gas = false;
    });

    bindHoldButton('pedal-brake', () => {
      G.input.brake = true;
    }, () => {
      G.input.brake = false;
    });

    const gearUp = document.getElementById('btn-gear-up');
    const gearDown = document.getElementById('btn-gear-down');
    const gearOrder = ['R', 'N', 1, 2, 3, 4];
    if (gearUp) {
      gearUp.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = gearOrder.indexOf(G.gear);
        if (idx < gearOrder.length - 1) {
          G.gear = gearOrder[idx + 1];
          if (typeof G.playGearShiftSound === 'function') G.playGearShiftSound();
        }
      });
    }
    if (gearDown) {
      gearDown.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = gearOrder.indexOf(G.gear);
        if (idx > 0) {
          G.gear = gearOrder[idx - 1];
          if (typeof G.playGearShiftSound === 'function') G.playGearShiftSound();
        }
      });
    }

    const btnCam = document.getElementById('btn-cam-mode');
    if (btnCam) {
      btnCam.addEventListener('click', (e) => {
        e.stopPropagation();
        const cycle = [0, 4, 1, 2, 3];
        const nextIdx = (cycle.indexOf(G.camMode) + 1) % cycle.length;
        G.camMode = cycle[nextIdx];
        G.player.yaw = 0;
        G.player.pitch = 0;
      });
    }

    const btnDrop = document.getElementById('btn-drop');
    if (btnDrop) {
      btnDrop.addEventListener('click', (e) => {
        e.stopPropagation();
        if (G.heldPump) {
          G.isRefueling = false;
          G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
          G.heldPump.nozzleGroup.rotation.set(0, 0, 0);
          G.heldPump.syncHose();
          G.heldPump.updatePumpScreen(G.heldPump.litersDispensed, G.heldPump.totalCost, false);
          G.heldPump = null;
        }
        G.holdingItem = null;
        G.isRefueling = false;
      });
    }

    const btnRatchet = document.getElementById('btn-ratchet-mode');
    if (btnRatchet) {
      btnRatchet.addEventListener('click', (e) => {
        e.stopPropagation();
        G.ratchetTighten = (G.ratchetTighten === false);
        btnRatchet.textContent = G.ratchetTighten ? '🔩 Catraca: Apertar (+)' : '🔩 Catraca: Folgar (-)';
      });
    }

    const btnFlip = document.getElementById('btn-flip-block');
    if (btnFlip) {
      btnFlip.addEventListener('click', (e) => {
        e.stopPropagation();
        G.blockFlipped = !G.blockFlipped;
      });
    }

    const btnZoom = document.getElementById('btn-zoom');
    if (btnZoom && G.camera) {
      btnZoom.addEventListener('click', (e) => {
        e.stopPropagation();
        G.isZoomed = !G.isZoomed;
        G.camera.fov = G.isZoomed ? 36 : 62;
        G.camera.updateProjectionMatrix();
        btnZoom.classList.toggle('active-zoom', G.isZoomed);
      });
    }

    const btnAudio = document.getElementById('btn-audio');
    if (btnAudio) {
      btnAudio.addEventListener('click', (e) => {
        e.stopPropagation();
        G.audioMuted = !G.audioMuted;
        btnAudio.textContent = G.audioMuted ? '🔇' : '🔊';
      });
    }

    const btnMore = document.getElementById('btn-hud-more');
    const devRow = document.getElementById('hud-dev-row');
    if (btnMore && devRow) {
      btnMore.addEventListener('click', (e) => {
        e.stopPropagation();
        const isClosed = devRow.classList.toggle('hidden');
        btnMore.setAttribute('aria-expanded', String(!isClosed));
        if (isClosed) {
          const gpsPanel = document.getElementById('dev-gps');
          const btnGps = document.getElementById('btn-toggle-gps');
          if (gpsPanel) gpsPanel.classList.add('hidden');
          if (btnGps) btnGps.classList.remove('gps-active');
        }
      });
    }

    const btnGps = document.getElementById('btn-toggle-gps');
    const gpsPanel = document.getElementById('dev-gps');
    if (btnGps && gpsPanel) {
      btnGps.addEventListener('click', (e) => {
        e.stopPropagation();
        const isHidden = gpsPanel.classList.toggle('hidden');
        btnGps.classList.toggle('gps-active', !isHidden);
      });
    }

    const aimHint = document.getElementById('aim-hint');
    if (aimHint) {
      aimHint.addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof G.handleCenterTap === 'function') G.handleCenterTap();
      });
    }
  }

  // ==================== ATUALIZAÇÃO DO HUD ====================
  function syncHUD(now) {
    if (now - lastHudSync < 75) return;
    lastHudSync = now;

    const btnDrop = document.getElementById('btn-drop');
    if (btnDrop) {
      btnDrop.classList.toggle('hidden', !G.holdingItem && !G.heldPump);
    }

    const btnRatchet = document.getElementById('btn-ratchet-mode');
    if (btnRatchet) {
      btnRatchet.classList.toggle('hidden', G.holdingItem !== 'wrench');
    }

    const btnFlip = document.getElementById('btn-flip-block');
    if (btnFlip) {
      const canFlip = G.mode === 'walk' && (!G.assembly || !G.assembly.block) && !G.hoistEngineAttached && G.holdingItem !== 'block';
      btnFlip.classList.toggle('hidden', !canFlip);
    }

    const driveControls = document.getElementById('drive-controls');
    const joyZone = document.getElementById('joystick-zone');
    const crosshair = document.getElementById('crosshair');
    if (driveControls && joyZone) {
      const isDriving = G.mode === 'drive';
      driveControls.classList.toggle('hidden', !isDriving);
      joyZone.classList.toggle('hidden', isDriving);
      if (crosshair) {
        crosshair.classList.toggle('hidden', isDriving && G.camMode !== 0);
      }
    }

    const hudInfo = document.getElementById('hud-info');
    if (hudInfo) {
      const moneyStr = (typeof G.money === 'number' ? G.money : 3000).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      if (G.mode === 'drive') {
        const vehicleName = G.activeVehicle === 'moto' ? 'Motoca 99' : 'Barão 76';
        hudInfo.textContent = `${vehicleName} • Dinheiro: R$ ${moneyStr}`;
      } else {
        hudInfo.textContent = `Dinheiro: R$ ${moneyStr}`;
      }
    }

    if (G.mode === 'drive') {
      const kmh = Math.round(Math.abs(G.speed || 0) * 3.6);
      const spdEl = document.getElementById('hud-speed');
      const gearEl = document.getElementById('hud-gear');
      const rpmEl = document.getElementById('hud-rpm');
      const fuelEl = document.getElementById('hud-fuel');
      const tempEl = document.getElementById('hud-temp');

      if (spdEl) spdEl.textContent = `${kmh} km/h`;
      if (gearEl) gearEl.textContent = String(G.gear);
      if (rpmEl) rpmEl.textContent = String(Math.round(G.rpm || 0));
      if (fuelEl) fuelEl.textContent = `${Math.round(G.fuel || 0)}%`;
      if (tempEl) tempEl.textContent = `${Math.round(G.engineTemp || 85)}°C`;

      const camNames = {
        0: '📷 Interna',
        1: '📷 Órbita Livre',
        2: '📷 Capô / Frente',
        3: '📷 Lateral',
        4: '📷 Seguindo'
      };
      const btnCam = document.getElementById('btn-cam-mode');
      if (btnCam) btnCam.textContent = camNames[G.camMode] || '📷 Câmera';
    }
  }

  // ==================== LOOP DE ABASTECIMENTO (BOMBA DO POSTO + GALÃO) ====================
  function updateRefueling(dt) {
    if (!G.isRefueling) return;

    // 1. Abastecendo com o bico da bomba do posto
    if (G.heldPump) {
      const pump = G.heldPump;
      const tankCapacityLiters = 45; // Capacidade total do tanque em litros (45L = 100%)
      const litersPerSec = 2.6;      // Vazão da bomba por segundo

      if ((G.fuel || 0) >= 100) {
        G.fuel = 100;
        G.isRefueling = false;
        pump.updatePumpScreen(pump.litersDispensed, pump.totalCost, false);
        return;
      }

      if ((G.money || 0) <= 0.01) {
        G.money = 0;
        G.isRefueling = false;
        pump.updatePumpScreen(pump.litersDispensed, pump.totalCost, false);
        return;
      }

      let litersStep = litersPerSec * dt;
      const remainingLiters = ((100 - (G.fuel || 0)) / 100) * tankCapacityLiters;
      if (litersStep > remainingLiters) litersStep = remainingLiters;

      let costStep = litersStep * pump.pricePerLiter;
      if (costStep > G.money) {
        costStep = G.money;
        litersStep = costStep / pump.pricePerLiter;
      }

      G.money = Math.max(0, (G.money || 0) - costStep);
      G.fuel = Math.min(100, (G.fuel || 0) + (litersStep / tankCapacityLiters) * 100);
      pump.litersDispensed = (pump.litersDispensed || 0) + litersStep;
      pump.totalCost = (pump.totalCost || 0) + costStep;

      pump.updatePumpScreen(pump.litersDispensed, pump.totalCost, true);

      if (typeof G.playFuelPumpTick === 'function') {
        G.playFuelPumpTick(dt);
      }

      if (G.fuel >= 99.99 || G.money <= 0.01) {
        G.isRefueling = false;
        pump.updatePumpScreen(pump.litersDispensed, pump.totalCost, false);
      }
      return;
    }

    // 2. Abastecendo com o galão portátil (jerrycan)
    if (G.holdingItem === 'jerrycan') {
      if ((G.fuel || 0) >= 100 || (G.jerrycanFuel || 0) <= 0) {
        G.isRefueling = false;
        return;
      }
      const pourPct = Math.min(14 * dt, 100 - (G.fuel || 0), G.jerrycanFuel || 0);
      G.fuel = Math.min(100, (G.fuel || 0) + pourPct);
      G.jerrycanFuel = Math.max(0, (G.jerrycanFuel || 0) - pourPct);
      if (G.fuel >= 99.99 || G.jerrycanFuel <= 0.01) {
        G.isRefueling = false;
      }
    }
  }

  // ==================== INICIALIZAÇÃO DO MOTOR 3D ====================
  function init() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas || typeof THREE === 'undefined') return;

    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb);
    scene.fog = new THREE.Fog(0x87ceeb, 110, 460);

    const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.08, 650);
    raycaster = new THREE.Raycaster();

    G.scene = scene;
    G.camera = camera;
    G.renderer = renderer;

    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x3f6212, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 0.95);
    sunLight.position.set(45, 85, 35);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 220;
    const d = 55;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    scene.add(sunLight);
    G.sunLight = sunLight;

    if (typeof window.buildWorld === 'function') window.buildWorld(scene);
    if (typeof window.buildCar === 'function') window.buildCar(scene);

    setupTouchControls(canvas);
    setupHUDButtons();

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    requestAnimationFrame(animate);
  }

  // ==================== LOOP PRINCIPAL ====================
  function animate(now) {
    requestAnimationFrame(animate);

    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    fpsFrames++;
    if (now - fpsLastCheck >= 500) {
      currentFps = Math.round((fpsFrames * 1000) / (now - fpsLastCheck));
      fpsFrames = 0;
      fpsLastCheck = now;
      const fpsEl = document.getElementById('dev-fps');
      if (fpsEl) fpsEl.textContent = `${currentFps} FPS`;
    }

    if (G.gameStarted) {
      if (G.sunLight && G.carGroup) {
        const refX = G.mode === 'drive' ? G.carGroup.position.x : G.player.x;
        const refZ = G.mode === 'drive' ? G.carGroup.position.z : G.player.z;
        G.sunLight.position.set(refX + 45, 85, refZ + 35);
        G.sunLight.target.position.set(refX, 0, refZ);
        G.sunLight.target.updateMatrixWorld();
      }

      if (typeof window.updateCarPhysics === 'function') {
        window.updateCarPhysics(dt);
      }
      if (typeof window.updatePlayerAndCamera === 'function') {
        window.updatePlayerAndCamera(dt, raycaster);
      }
      updateRefueling(dt);
      if (typeof G.updateEngineAudio === 'function') {
        G.updateEngineAudio(dt);
      }
      syncHUD(now);
    }

    if (renderer && G.scene && G.camera) {
      renderer.render(G.scene, G.camera);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
