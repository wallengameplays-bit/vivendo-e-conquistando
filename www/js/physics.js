window.updatePhysics = function (dt) {
  const G = window.Game;
  const car = G.carGroup;
  if (!car) return;

  const gearSpecs = {
    '1': [7.8,  11.5, 830],
    '2': [15.3,  8.4, 425],
    '3': [23.6,  6.2, 275],
    '4': [31.9,  4.6, 203],
    '5': [40.3,  3.5, 161],
    'R': [-6.9,  9.2, 920],
    'N': [0,     0,   0]
  };

  const a = G.assembly || {};
  const engineReady = a.oilPan && a.block && a.piston1 && a.piston2 && a.piston3 && a.piston4 && a.head && a.radiator && a.battery;
  const wheelsReady = a.wheelFL && a.wheelFR && a.wheelRL && a.wheelRR;

  if (!engineReady && G.ignition > 0) G.ignition = 0;
  if (G.fuel <= 0 && G.ignition === 2) {
    G.fuel = 0;
    G.ignition = 1;
  }

  const running = G.ignition === 2 && engineReady && G.fuel > 0;
  const spec = gearSpecs[G.gear] || gearSpecs['N'];
  let revLimiter = false;

  const prevSpeed = G.speed;
  const prevGroundY = G.getTerrainHeight ? G.getTerrainHeight(car.position.x, car.position.z) : 0;

  // Consumo real em quilômetros rodados (~11 km/l em tanque de 45L)
  const distMeters = Math.abs(G.speed) * dt;
  const distKm = distMeters / 1000;
  G.odometer = (G.odometer || 0) + distKm;

  if (running) {
    const idleConsumptionPct = 0.0018 * dt;
    const driveConsumptionPct = (distKm / 495) * 100 * (G.input.gas ? 1.25 : 0.75);
    G.fuel = Math.max(0, G.fuel - idleConsumptionPct - driveConsumptionPct);

    const hasOil = (G.engineOil || 0) > 10;
    const targetOil = hasOil ? (1.4 + (G.rpm / 6500) * 3.2) : 0;
    G.oilPressure += (targetOil - G.oilPressure) * Math.min(1, dt * 5);

    const hasCoolant = (G.coolant || 0) > 15 && a.coolantTank;
    const maxTemp = (hasCoolant && hasOil) ? 90 : 122;
    const heatRate = (hasCoolant && hasOil) ? 0.55 : 2.4;
    G.engineTemp += (maxTemp - G.engineTemp) * Math.min(1, dt * 0.04 * heatRate);
  } else {
    G.oilPressure += (0 - G.oilPressure) * Math.min(1, dt * 6);
    G.engineTemp += (28 - G.engineTemp) * Math.min(1, dt * 0.03);
  }

  const powerFactor = ((G.engineOil || 0) > 10 && G.engineTemp < 112) ? 1.0 : 0.45;

  // Gravidade nas subidas e descidas da serra
  if (wheelsReady && G.jackLift <= 0.1 && G.getTerrainHeight) {
    const hF = G.getTerrainHeight(car.position.x + Math.sin(car.rotation.y), car.position.z + Math.cos(car.rotation.y));
    const hB = G.getTerrainHeight(car.position.x - Math.sin(car.rotation.y), car.position.z - Math.cos(car.rotation.y));
    const slopeSin = (hF - hB) / 2.0;
    G.speed -= slopeSin * 6.5 * dt;
  }

  if (!running) {
    G.rpm = Math.max(0, G.rpm - 2600 * dt);
    const coastFactor = G.gear === 'N' ? 0.96 : 0.89;
    G.speed *= Math.pow(coastFactor, dt);
  } else {
    if (G.gear === 'N' || !wheelsReady || G.jackLift > 0.1) {
      const targetRpm = G.input.gas ? 6600 : 1000;
      G.rpm += (targetRpm - G.rpm) * Math.min(1, dt * (G.input.gas ? 7 : 5));
      if (G.rpm >= 6450) revLimiter = true;
      G.speed *= Math.pow(0.94, dt);
    } else if (G.gear === 'R') {
      if (G.input.gas && G.speed <= 1.5) {
        if (G.speed > spec[0]) G.speed -= spec[1] * powerFactor * dt;
        else revLimiter = true;
      } else {
        G.speed *= Math.pow(0.86, dt);
      }
      G.rpm = Math.max(1000, Math.min(6600, Math.abs(G.speed) * spec[2] + (G.input.gas ? 450 : 0)));
      if (G.rpm >= 6450) revLimiter = true;
    } else {
      if (G.input.gas) {
        if (G.speed < spec[0]) {
          const minSpeedForGear = (parseInt(G.gear, 10) - 1) * 4.2;
          const bogFactor = G.speed < minSpeedForGear ? 0.42 : 1.0;
          G.speed += spec[1] * bogFactor * powerFactor * dt;
        } else {
          revLimiter = true;
        }
      } else {
        G.speed *= Math.pow(0.89, dt);
      }
      G.rpm = Math.max(1000, Math.min(6600, Math.abs(G.speed) * spec[2] + (G.input.gas ? 420 : 0)));
      if (G.rpm >= 6450) revLimiter = true;
    }
  }

  if (G.input.brake) {
    const brakePower = (a.brakeReservoir && (G.brakeFluid || 0) > 10) ? 18.0 : 4.2;
    if (Math.abs(G.speed) < 0.35) G.speed = 0;
    else G.speed -= Math.sign(G.speed) * brakePower * dt;
  }

  if (Math.abs(G.speed) < 0.03 && !G.input.gas) G.speed = 0;

  if (window.GameAudio) {
    window.GameAudio.updateEngine(G.rpm, running, revLimiter);
  }

  const targetSteer = (G.input.left ? 0.44 : 0) + (G.input.right ? -0.44 : 0);
  G.steerAngle += (targetSteer - G.steerAngle) * Math.min(1, dt * 9);

  const prevX = car.position.x;
  const prevZ = car.position.z;
  const prevRot = car.rotation.y;

  if (Math.abs(G.speed) > 0.05 && wheelsReady && G.jackLift <= 0.1) {
    const turnDir = G.speed >= 0 ? 1 : -1;
    const speedFactor = Math.min(1, Math.abs(G.speed) / 3.5);
    car.rotation.y += G.steerAngle * 2.15 * speedFactor * turnDir * dt;
  }

  car.position.x += Math.sin(car.rotation.y) * G.speed * dt;
  car.position.z += Math.cos(car.rotation.y) * G.speed * dt;

  // ==========================================
  // MOLEJO DA SUSPENSÃO (MOLA + AMORTECEDOR EM PITCH, ROLL E VERTICAL)
  // ==========================================
  const longAccel = (G.speed - prevSpeed) / Math.max(0.005, dt);
  const targetPitch = Math.max(-0.048, Math.min(0.048, -longAccel * 0.0042));
  G.suspPitchVel += (targetPitch - G.suspPitch) * 34 * dt;
  G.suspPitchVel *= Math.pow(0.06, dt);
  G.suspPitch += G.suspPitchVel * dt;

  const latForce = G.steerAngle * Math.min(26, Math.abs(G.speed));
  const targetRoll = Math.max(-0.075, Math.min(0.075, latForce * 0.0075));
  G.suspRollVel += (targetRoll - G.suspRoll) * 30 * dt;
  G.suspRollVel *= Math.pow(0.05, dt);
  G.suspRoll += G.suspRollVel * dt;

  const newGroundY = G.getTerrainHeight ? G.getTerrainHeight(car.position.x, car.position.z) : 0;
  const groundDeltaY = newGroundY - prevGroundY;
  G.suspBounceVel -= groundDeltaY * 18;
  G.suspBounceVel += (0 - G.suspBounce) * 52 * dt;
  G.suspBounceVel *= Math.pow(0.04, dt);
  G.suspBounce = Math.max(-0.06, Math.min(0.06, G.suspBounce + G.suspBounceVel * dt));

  const sin = Math.sin(car.rotation.y);
  const cos = Math.cos(car.rotation.y);
  let collided = false;

  for (let lx = -0.86; lx <= 0.861; lx += 0.215) {
    for (let lz = -2.02; lz <= 2.121; lz += 0.345) {
      const wx = car.position.x + lx * cos + lz * sin;
      const wz = car.position.z - lx * sin + lz * cos;

      for (let j = 0; j < G.colliders.length; j++) {
        const b = G.colliders[j];
        if (wx >= b.minX && wx <= b.maxX && wz >= b.minZ && wz <= b.maxZ) {
          collided = true;
          break;
        }
      }
      if (collided) break;
    }
    if (collided) break;
  }

  if (collided) {
    car.position.x = prevX;
    car.position.z = prevZ;
    car.rotation.y = prevRot;
    G.speed = -G.speed * 0.25;
  }
};
