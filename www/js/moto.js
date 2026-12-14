window.GameMoto = (function () {
  const G = window.Game;

  function ensureState() {
    if (!G) return;
    if (typeof G.motoFuel !== 'number') G.motoFuel = 100;
    if (typeof G.motoOdometer !== 'number') G.motoOdometer = 0;
    if (typeof G.motoWheelie !== 'number') G.motoWheelie = 0;
    if (typeof G.motoWheelieHold !== 'number') G.motoWheelieHold = 0;
    if (!G.activeVehicle) G.activeVehicle = 'car';
  }

  function exitMoto() {
    if (!G || G.mode !== 'moto') return;
    ensureState();
    G.mode = 'walk';
    G.activeVehicle = 'car';
    G.motoWheelieHold = 0;
    if (G.input) {
      G.input.gas = false;
      G.input.brake = false;
      G.input.left = false;
      G.input.right = false;
      G.input.grau = false;
    }

    const yaw = G.motoGroup ? G.motoGroup.rotation.y : 0;
    const mx = G.motoGroup ? G.motoGroup.position.x : (G.player ? G.player.x : 0);
    const mz = G.motoGroup ? G.motoGroup.position.z : (G.player ? G.player.z : 0);

    // Restaura posição normal da moto no chão ao descer
    if (G.motoGroup) {
      G.motoGroup.rotation.x = 0;
      G.motoGroup.rotation.z = 0;
      G.motoGroup.position.y = G.motoGroundY || 0;
    }

    // Coloca o jogador ao lado direito da moto
    const sideX = mx + Math.cos(yaw) * 1.15;
    const sideZ = mz - Math.sin(yaw) * 1.15;
    if (G.player) {
      G.player.x = sideX;
      G.player.y = 0;
      G.player.z = sideZ;
      G.player.yaw = yaw;
    }

    // Reposiciona o boneco do piloto ao lado da moto se existir
    if (G.motoRiderMesh) {
      G.motoRiderMesh.position.set(sideX, 0, sideZ);
      G.motoRiderMesh.rotation.y = yaw;
      G.motoRiderMesh.visible = true;
    }

    if (typeof G.setHint === 'function') {
      G.setHint('Você desceu da Motoca 99');
    }
    if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
      window.GameAudio.playClick(320, 0.08);
    }
  }

  function update(dt) {
    if (!G || G.mode !== 'moto' || !G.motoGroup) return;
    ensureState();

    const speedKmh = Math.abs(G.motoSpeed || 0) * 3.6;
    const grauBtn = document.getElementById('btn-grau');
    const exitBtn = document.getElementById('btn-exit-moto');

    // Botão GRAU some acima de 80 km/h
    const grauAllowed = speedKmh <= 80;
    if (grauBtn) {
      grauBtn.classList.toggle('hidden', !grauAllowed);
    }
    if (!grauAllowed && G.input) {
      G.input.grau = false;
    }

    // Botão visível para descer da moto
    if (exitBtn) {
      exitBtn.classList.remove('hidden');
    }

    const holdingGrau = !!(grauAllowed && G.input && G.input.grau);

    // Botão GRAU funciona como acelerador + empinada progressiva até raspar rabeta
    if (holdingGrau) {
      G.motoWheelieHold = Math.min(1, G.motoWheelieHold + dt * 0.72);
      const targetAngle = 0.25 + G.motoWheelieHold * 0.58; // até ~0.83 rad (~47.5°), raspando a rabeta
      G.motoWheelie += (targetAngle - G.motoWheelie) * Math.min(1, dt * 8.5);

      if (G.motoFuel > 0) {
        G.motoSpeed = Math.min(31, (G.motoSpeed || 0) + dt * 11.5);
      }
      G.rpm = Math.min(9800, 4200 + G.motoWheelieHold * 4600 + speedKmh * 35);
    } else {
      G.motoWheelieHold = Math.max(0, G.motoWheelieHold - dt * 1.1);
      const passiveLift = speedKmh > 18 && (G.input && G.input.gas) ? Math.min(0.22, (speedKmh - 18) * 0.004) : 0;
      G.motoWheelie += (passiveLift - G.motoWheelie) * Math.min(1, dt * 6.5);
    }

    // Pivô na roda traseira para a roda traseira não afundar no chão ao empinar
    const groundY = typeof G.motoGroundY === 'number' ? G.motoGroundY : 0;
    const wheelRadius = typeof G.motoRearWheelRadius === 'number' ? G.motoRearWheelRadius : 0.34;
    const rearOffset = typeof G.motoRearPivotZ === 'number' ? G.motoRearPivotZ : -0.62;
    const yaw = G.motoGroup.rotation.y || 0;
    const liftY = Math.abs(Math.sin(G.motoWheelie || 0)) * (Math.abs(rearOffset) * 0.45);

    G.motoGroup.rotation.x = -(G.motoWheelie || 0);
    G.motoGroup.position.y = groundY + liftY + Math.max(0, wheelRadius * (1 - Math.cos(G.motoWheelie || 0)) * 0.15);

    // Odômetro e combustível próprios da Motoca 99
    const distMeters = Math.abs(G.motoSpeed || 0) * dt;
    if (distMeters > 0) {
      G.motoOdometer += distMeters / 1000;
      if (G.motoFuel > 0) {
        G.motoFuel = Math.max(0, G.motoFuel - (distMeters / 1000) * 0.65);
      }
    }
    if (G.motoFuel <= 0 && (G.motoSpeed || 0) > 0) {
      G.motoSpeed = Math.max(0, G.motoSpeed - dt * 6.0);
    }
  }

  function syncTelemetry() {
    if (!G || G.mode !== 'moto') return;
    ensureState();

    const speedEl = document.getElementById('telem-speed');
    const gearEl = document.getElementById('telem-gear');
    const rpmEl = document.getElementById('telem-rpm');
    const fuelEl = document.getElementById('telem-fuel');
    const tempEl = document.getElementById('telem-temp');
    const oilEl = document.getElementById('telem-oil');
    const battEl = document.getElementById('telem-batt');
    const odoEl = document.getElementById('telem-odo');

    const speedKmh = Math.round(Math.abs(G.motoSpeed || 0) * 3.6);
    if (speedEl) speedEl.textContent = speedKmh + ' km/h';
    if (gearEl) gearEl.textContent = 'M';
    if (rpmEl) rpmEl.textContent = Math.round(G.rpm || 1100) + ' RPM';

    // Mostra apenas Combustível e Odômetro da Motoca 99 (sem dados do carro)
    if (fuelEl) {
      const fSpan = fuelEl.parentElement;
      if (fSpan) fSpan.classList.remove('hidden');
      fuelEl.textContent = Math.round(G.motoFuel) + '%';
    }
    if (odoEl) {
      const oSpan = odoEl.parentElement;
      if (oSpan) oSpan.classList.remove('hidden');
      odoEl.textContent = (G.motoOdometer || 0).toFixed(1) + ' km';
    }
    [tempEl, oilEl, battEl].forEach((el) => {
      if (el && el.parentElement) el.parentElement.classList.add('hidden');
    });
  }

  function restoreCarTelemetry() {
    ['telem-temp', 'telem-oil', 'telem-batt'].forEach((id) => {
      const el = document.getElementById(id);
      if (el && el.parentElement) el.parentElement.classList.remove('hidden');
    });
  }

  return {
    exitMoto,
    update,
    syncTelemetry,
    restoreCarTelemetry
  };
})();
