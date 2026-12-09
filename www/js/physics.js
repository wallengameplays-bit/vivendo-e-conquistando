window.updatePhysics = function (dt) {
  const G = window.Game;
  const car = G.carGroup;
  if (!car) return;

  const asm = G.assembly || {};

  const wheelKeys = ['wheelFL', 'wheelFR', 'wheelRL', 'wheelRR'];
  const hasWheelKeys = wheelKeys.some((k) => k in asm);
  const allWheelsOk = !hasWheelKeys || wheelKeys.every((k) => !!asm[k]);

  const asmKeys = Object.keys(asm);
  const missingEssential = asmKeys.filter((k) => {
    if (k === 'doorL' || k === 'doorR' || k === 'hood' || k === 'trunk') return false;
    return !asm[k];
  });
  const engineReady = (missingEssential.length === 0);

  // ==================== SIMULACAO DO MOTOR ====================
  if (G.ignition === 2) {
    if (engineReady && (G.fuel || 0) > 0.5 && (G.engineTemp || 28) < 120) {
      const gearRatios = { 'R': -3.4, 'N': 0, '1': 3.5, '2': 2.15, '3': 1.45, '4': 1.05, '5': 0.82 };
      const ratio = Math.abs(gearRatios[G.gear] || 0);
      const throttle = (G.mode === 'drive' && G.input.gas) ? 1 : 0;

      let targetRpm = 900 + throttle * 5200;
      if (G.gear !== 'N' && ratio > 0) {
        const wheelRpm = Math.abs(G.speed) * 145 * ratio;
        targetRpm = Math.max(880, Math.max(wheelRpm, 900 + throttle * 4600));
      }

      G.rpm += (targetRpm - G.rpm) * Math.min(1, dt * 7.5);
      G.rpm = Math.min(6800, Math.max(0, G.rpm));
      G.oilPressure = 1.6 + (G.rpm / 6500) * 3.1;

      const coolFactor = (G.coolant || 0) > 20 ? 1.0 : 2.3;
      const targetTemp = Math.min(125, 86 + (G.rpm / 6500) * 22 + (100 - (G.coolant || 0)) * 0.22);
      G.engineTemp += (targetTemp - (G.engineTemp || 28)) * Math.min(1, dt * 0.16 * coolFactor);

      const burn = (0.012 + (G.rpm / 6500) * 0.045 + throttle * 0.03) * dt;
      G.fuel = Math.max(0, (G.fuel || 0) - burn);
      if (G.fuel <= 0.1) {
        G.ignition = 1;
        G.rpm = 0;
      }
    } else {
      G.ignition = 1;
      G.rpm = 0;
    }
  } else {
    G.rpm += (0 - G.rpm) * Math.min(1, dt * 6);
    G.oilPressure += (0 - (G.oilPressure || 0)) * Math.min(1, dt * 5);
    G.engineTemp = (G.engineTemp || 28) + (28 - (G.engineTemp || 28)) * Math.min(1, dt * 0.05);
  }

  // ==================== DIRECAO PROGRESSIVA DE VOLANTE REAL ====================
  const steerInput = (G.mode === 'drive') ? ((G.input.left ? 1 : 0) - (G.input.right ? 1 : 0)) : 0;
  const speedFactor = Math.min(1, Math.abs(G.speed) / 38);
  const maxSteer = 0.42 - speedFactor * 0.20;
  const targetSteer = steerInput * maxSteer;
  const steerRate = (steerInput !== 0) ? 3.4 : 4.2;
  G.steerAngle += (targetSteer - G.steerAngle) * Math.min(1, dt * steerRate);

  // ==================== ACELERACAO E FRENAGEM ====================
  const gearMaxSpeed = { 'R': -10, 'N': 0, '1': 11.5, '2': 21, '3': 32, '4': 44, '5': 58 };
  const gearForce = { 'R': -13.5, 'N': 0, '1': 16.5, '2': 12.2, '3': 9.2, '4': 7.0, '5': 5.4 };

  const prevSpeed = G.speed;
  let accel = 0;
  const lifted = (G.jackCorner && G.jackLift > 0.2);

  if (G.mode === 'drive' && G.ignition === 2 && allWheelsOk && !lifted) {
    if (G.input.gas && G.gear !== 'N') {
      const maxS = gearMaxSpeed[G.gear] || 0;
      const f = gearForce[G.gear] || 0;
      if (G.gear === 'R') {
        if (G.speed > maxS) accel = f;
      } else {
        if (G.speed < maxS) accel = f;
      }
    }
  }

  const brakeEff = ((G.brakeFluid || 0) > 15 ? 1.0 : 0.35);
  if (G.mode === 'drive' && G.input.brake) {
    const decel = 23 * brakeEff * dt;
    if (Math.abs(G.speed) <= decel) G.speed = 0;
    else G.speed -= Math.sign(G.speed) * decel;
  }

  const drag = -G.speed * 0.36 - Math.sign(G.speed) * 0.45;
  G.speed += (accel + drag) * dt;
  if (Math.abs(G.speed) < 0.03 && accel === 0) G.speed = 0;
  if (!allWheelsOk || lifted) G.speed *= 0.85;

  if (Math.abs(G.speed) > 0.05) {
    const turnRate = (G.speed / 2.62) * Math.tan(G.steerAngle);
    car.rotation.y += turnRate * dt;
  }

  const moveDist = G.speed * dt;
  car.position.x += Math.sin(car.rotation.y) * moveDist;
  car.position.z += Math.cos(car.rotation.y) * moveDist;
  G.odometer = (G.odometer || 0) + Math.abs(moveDist) / 1000;

  // ==================== LEITURA DOS EIXOS DIANTEIRO E TRASEIRO ====================
  const axleHalfDist = 1.32;
  const sinY = Math.sin(car.rotation.y);
  const cosY = Math.cos(car.rotation.y);

  const frontX = car.position.x + sinY * axleHalfDist;
  const frontZ = car.position.z + cosY * axleHalfDist;
  const rearX = car.position.x - sinY * axleHalfDist;
  const rearZ = car.position.z - cosY * axleHalfDist;

  const frontGroundY = G.getTerrainHeight ? G.getTerrainHeight(frontX, frontZ) : 0;
  const rearGroundY = G.getTerrainHeight ? G.getTerrainHeight(rearX, rearZ) : 0;
  const centerGroundY = (frontGroundY + rearGroundY) * 0.5;
  const terrainPitch = Math.atan2(rearGroundY - frontGroundY, axleHalfDist * 2);

  const prevGroundY = car.userData.prevGroundY !== undefined ? car.userData.prevGroundY : centerGroundY;
  const groundDelta = centerGroundY - prevGroundY;
  car.userData.prevGroundY = centerGroundY;

  // ==================== SUSPENSAO ESTABILIZADA (ZERO TREMOR PARADO) ====================
  if (Math.abs(G.speed) < 0.05 && Math.abs(groundDelta) < 0.002) {
    G.suspPitchVel = 0;
    G.suspRollVel = 0;
    G.suspBounceVel = 0;
    G.suspPitch *= Math.max(0, 1 - dt * 18);
    G.suspRoll *= Math.max(0, 1 - dt * 18);
    G.suspBounce *= Math.max(0, 1 - dt * 18);
    if (Math.abs(G.suspBounce) < 0.0005) G.suspBounce = 0;
    if (Math.abs(G.suspPitch) < 0.0005) G.suspPitch = 0;
    if (Math.abs(G.suspRoll) < 0.0005) G.suspRoll = 0;
  } else {
    const longAccel = (G.speed - prevSpeed) / Math.max(0.005, dt);
    const latAccel = G.speed * G.steerAngle * 2.0;

    const targetPitch = Math.max(-0.018, Math.min(0.018, -longAccel * 0.0014));
    G.suspPitchVel += (targetPitch - G.suspPitch) * 74 * dt;
    G.suspPitchVel *= Math.exp(-13.5 * dt);
    G.suspPitch += G.suspPitchVel * dt;

    const targetRoll = Math.max(-0.024, Math.min(0.024, latAccel * 0.0022));
    G.suspRollVel += (targetRoll - G.suspRoll) * 70 * dt;
    G.suspRollVel *= Math.exp(-13.0 * dt);
    G.suspRoll += G.suspRollVel * dt;

    if (Math.abs(groundDelta) > 0.003) {
      G.suspBounceVel -= groundDelta * 4.2;
    }
    G.suspBounceVel += (0 - G.suspBounce) * 86 * dt;
    G.suspBounceVel *= Math.exp(-14.0 * dt);
    G.suspBounce = Math.max(-0.038, Math.min(0.038, G.suspBounce + G.suspBounceVel * dt));
  }

  const jackOffset = lifted ? 0.22 * G.jackLift : 0;
  car.position.y = centerGroundY + 0.025 + jackOffset + G.suspBounce;
  car.rotation.x = terrainPitch + G.suspPitch;
  car.rotation.z = G.suspRoll;

  if (G.carSprungGroup) {
    G.carSprungGroup.position.y = G.suspBounce * 0.55;
    G.carSprungGroup.rotation.x = G.suspPitch * 0.7;
    G.carSprungGroup.rotation.z = G.suspRoll * 0.75;
  }

  // Colisao do carro com paredes e troncos
  const rad = 1.38;
  for (let i = 0; i < G.colliders.length; i++) {
    const b = G.colliders[i];
    const cx = Math.max(b.minX, Math.min(car.position.x, b.maxX));
    const cz = Math.max(b.minZ, Math.min(car.position.z, b.maxZ));
    const dx = car.position.x - cx;
    const dz = car.position.z - cz;
    if ((dx * dx + dz * dz) < (rad * rad)) {
      const leftPen = Math.abs((car.position.x + rad) - b.minX);
      const rightPen = Math.abs(b.maxX - (car.position.x - rad));
      const topPen = Math.abs((car.position.z + rad) - b.minZ);
      const botPen = Math.abs(b.maxZ - (car.position.z - rad));
      const m = Math.min(leftPen, rightPen, topPen, botPen);
      if (m === leftPen) car.position.x = b.minX - rad;
      else if (m === rightPen) car.position.x = b.maxX + rad;
      else if (m === topPen) car.position.z = b.minZ - rad;
      else car.position.z = b.maxZ + rad;
      G.speed *= -0.25;
    }
  }
};
