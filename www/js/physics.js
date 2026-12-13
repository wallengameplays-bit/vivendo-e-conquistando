window.updateCarPhysics = function (dt) {
  const G = window.Game;
  const car = G.carGroup;
  if (!car) return;

  // Limita o dt para evitar saltos bruscos se o celular der uma travada
  dt = Math.min(dt || 0.016, 0.05);

  // ==================== PEÇA SOLTA SEGURADA NA MÃO DO JOGADOR ====================
  if (G.mode === 'walk' && G.holdingItem && G.looseMeshes && G.looseMeshes[G.holdingItem] && G.player) {
    if (!(G.holdingItem === 'block' && G.hoistEngineAttached)) {
      const heldMesh = G.looseMeshes[G.holdingItem];
      const frontX = G.player.x - Math.sin(G.player.yaw) * 0.92;
      const frontZ = G.player.z - Math.cos(G.player.yaw) * 0.92;
      const targetY = G.player.y - 0.44;
      const factor = 1 - Math.exp(-18 * dt);

      heldMesh.position.x += (frontX - heldMesh.position.x) * factor;
      heldMesh.position.y += (targetY - heldMesh.position.y) * factor;
      heldMesh.position.z += (frontZ - heldMesh.position.z) * factor;
      heldMesh.rotation.y += (G.player.yaw - heldMesh.rotation.y) * factor;
    }
  }

  // ==================== VERIFICAÇÃO COMPLETA DO MOTOR E PERIFÉRICOS ====================
  const hasEngineParts =
    G.assembly.block &&
    G.assembly.crankshaft &&
    G.assembly.piston1 &&
    G.assembly.piston2 &&
    G.assembly.piston3 &&
    G.assembly.piston4 &&
    G.assembly.oilPan &&
    G.assembly.head &&
    G.assembly.valveCover &&
    G.assembly.alternator &&
    G.assembly.carburetor;

  const canRun =
    typeof G.canEngineStart === 'function'
      ? G.canEngineStart()
      : (hasEngineParts &&
         G.assembly.radiator &&
         G.assembly.coolantTank &&
         G.assembly.battery &&
         G.assembly.brakeReservoir &&
         G.fuel > 0.5 &&
         (G.battery || 12.6) > 10.2 &&
         G.coolant > 5);

  if (G.ignition >= 2 && !canRun) {
    G.ignition = 1;
  }

  // ==================== TEMPERATURA, ÓLEO E BATERIA ====================
  if (G.ignition >= 2) {
    const targetTemp = G.coolant > 35 ? 90 + (G.rpm / 6500) * 12 : 122;
    G.engineTemp += (targetTemp - G.engineTemp) * Math.min(1, dt * 0.25);
    G.battery = Math.min(14.4, (G.battery || 12.6) + dt * 0.08);
    G.oilPressure = (G.engineOil / 100) * (1.2 + (G.rpm / 6500) * 3.4);
  } else {
    G.engineTemp += (28 - G.engineTemp) * Math.min(1, dt * 0.08);
    G.oilPressure = 0;
  }

  // ==================== DIREÇÃO PROGRESSIVA E MANSA EM ALTA VELOCIDADE ====================
  const speedAbs = Math.abs(G.speed || 0);
  const speedRatio = Math.min(1, speedAbs / 34);
  const maxSteer = 0.44 * (1 - speedRatio * 0.62);

  let steerInput = 0;
  if (G.mode === 'drive') {
    if (G.input.left) steerInput += 1;
    if (G.input.right) steerInput -= 1;
  }

  const steerSpeed = steerInput !== 0 ? (1.35 - speedRatio * 0.45) : 2.8;
  const targetSteer = steerInput * maxSteer;
  G.steerAngle += (targetSteer - G.steerAngle) * Math.min(1, dt * steerSpeed * 2.4);

  // ==================== MARCHAS, TORQUE E INÉRCIA ====================
  const gearRatios = {
    R: -3.4,
    N: 0,
    1: 3.6,
    2: 2.25,
    3: 1.52,
    4: 1.12,
    5: 0.86
  };

  const maxSpeedByGear = {
    R: 13,
    N: 55,
    1: 12.5,
    2: 21.0,
    3: 30.5,
    4: 39.5,
    5: 47.0
  };

  const ratio = gearRatios[G.gear] || 0;
  const hasWheels = G.assembly.wheelFL && G.assembly.wheelFR && G.assembly.wheelRL && G.assembly.wheelRR;

  const getGroundY = function (gx, gz) {
    if (typeof G.getSurfaceY === 'function') {
      return G.getSurfaceY(gx, gz, car.position.y + 1.5);
    }
    if (typeof G.getTerrainHeight === 'function') {
      return G.getTerrainHeight(gx, gz);
    }
    return 0;
  };

  const fwdX = Math.sin(car.rotation.y);
  const fwdZ = Math.cos(car.rotation.y);
  const hFront = getGroundY(car.position.x + fwdX * 1.3, car.position.z + fwdZ * 1.3);
  const hBack = getGroundY(car.position.x - fwdX * 1.3, car.position.z - fwdZ * 1.3);
  const roadPitch = Math.atan2(hFront - hBack, 2.6);

  const gravityForce = -Math.sin(roadPitch) * 19.5;
  let accelForce = 0;

  if (G.ignition >= 2 && hasWheels) {
    const gas = G.mode === 'drive' && G.input.gas ? 1 : 0;

    if (G.gear === 'N') {
      const targetRpm = 900 + gas * 5100;
      G.rpm += (targetRpm - G.rpm) * Math.min(1, dt * 7);
    } else if (ratio !== 0) {
      const gearTop = maxSpeedByGear[G.gear] || 30;
      const wheelRpm = 900 + (speedAbs / gearTop) * 5300;
      G.rpm += (wheelRpm - G.rpm) * Math.min(1, dt * 8);
      if (gas > 0) G.rpm = Math.max(G.rpm, 1350);

      if (gas > 0) {
        const dir = ratio > 0 ? 1 : -1;
        const torqueCurve = 1.15 - 0.35 * (speedAbs / gearTop);
        const drivePower = 13.8 * Math.min(2.4, Math.abs(ratio) * 0.72) * Math.max(0.45, torqueCurve);
        accelForce = dir * drivePower;
        G.fuel = Math.max(0, G.fuel - dt * (0.045 + (G.rpm / 6500) * 0.085));
      } else {
        accelForce = -G.speed * 0.14;
      }
    }
  } else {
    G.rpm += (0 - G.rpm) * Math.min(1, dt * 5);
  }

  const braking = G.mode === 'drive' && G.input.brake;
  let brakeForce = 0;
  if (braking) {
    const brakeEff = G.brakeFluid > 15 ? 24.0 : 9.0;
    if (Math.abs(G.speed) > 0.15) {
      brakeForce = -Math.sign(G.speed) * brakeEff;
    } else {
      G.speed = 0;
    }
  }

  const rollingDrag = -G.speed * 0.055 - G.speed * Math.abs(G.speed) * 0.0022;

  if (hasWheels && !G.jackCorner) {
    G.speed += (accelForce + gravityForce + brakeForce + rollingDrag) * dt;
    if (!braking && Math.abs(G.speed) < 0.03 && accelForce === 0 && Math.abs(gravityForce) < 0.35) {
      G.speed = 0;
    }
  } else {
    G.speed = 0;
  }

  // ==================== MOVIMENTO E COLISÃO COM DIMENSÃO REAL DO CARRO ====================
  const prevX = car.position.x;
  const prevZ = car.position.z;

  if (Math.abs(G.speed) > 0.001) {
    const wheelBase = 2.55;
    const angularVel = (G.speed / wheelBase) * Math.tan(G.steerAngle);
    car.rotation.y += angularVel * dt;

    const moveX = Math.sin(car.rotation.y) * G.speed * dt;
    const moveZ = Math.cos(car.rotation.y) * G.speed * dt;
    car.position.x += moveX;
    car.position.z += moveZ;

    G.odometer += Math.hypot(moveX, moveZ) / 1000;
  }

  const cosY = Math.abs(Math.cos(car.rotation.y));
  const sinY = Math.abs(Math.sin(car.rotation.y));
  const halfLen = 2.26;
  const halfWidth = 1.02;
  const extX = halfWidth * cosY + halfLen * sinY;
  const extZ = halfLen * cosY + halfWidth * sinY;

  for (let i = 0; i < (G.colliders || []).length; i++) {
    const b = G.colliders[i];
    if (
      car.position.x + extX > b.minX &&
      car.position.x - extX < b.maxX &&
      car.position.z + extZ > b.minZ &&
      car.position.z - extZ < b.maxZ
    ) {
      car.position.x = prevX;
      car.position.z = prevZ;
      G.speed *= -0.25;
      break;
    }
  }

  // ==================== ADERÊNCIA AO SOLO E INCLINAÇÃO NA PISTA (IMPEDE AFUNDAR) ====================
  const newFwdX = Math.sin(car.rotation.y);
  const newFwdZ = Math.cos(car.rotation.y);
  const newRightX = Math.cos(car.rotation.y);
  const newRightZ = -Math.sin(car.rotation.y);

  const yCenter = getGroundY(car.position.x, car.position.z);
  const yFront = getGroundY(car.position.x + newFwdX * 1.3, car.position.z + newFwdZ * 1.3);
  const yBack = getGroundY(car.position.x - newFwdX * 1.3, car.position.z - newFwdZ * 1.3);
  const yLeft = getGroundY(car.position.x - newRightX * 0.85, car.position.z - newRightZ * 0.85);
  const yRight = getGroundY(car.position.x + newRightX * 0.85, car.position.z + newRightZ * 0.85);

  const groundAvg = Math.max(yCenter, (yFront + yBack + yLeft + yRight) * 0.25);
  const wheelOffset = hasWheels ? 0.02 : -0.18;
  const jackOffset = G.jackCorner ? (G.jackLift || 0) * 0.14 : 0;

  car.position.y = groundAvg + wheelOffset + jackOffset;

  // Inclina o chassi acompanhando subidas, descidas e desníveis laterais
  car.rotation.order = 'YXZ';
  const targetPitch = -Math.atan2(yFront - yBack, 2.6);
  const targetRoll = Math.atan2(yLeft - yRight, 1.7);
  const alignFactor = Math.min(1, dt * 16);
  car.rotation.x += (targetPitch - car.rotation.x) * alignFactor;
  car.rotation.z += (targetRoll - car.rotation.z) * alignFactor;

  // ==================== CONTAGEM CONTÍNUA DE ABASTECIMENTO ====================
  if (G.isRefueling) {
    const pump = G.heldPump;
    const usingJerry = !pump && G.holdingItem === 'jerrycan';

    if (!pump && !usingJerry) {
      G.isRefueling = false;
    } else if (!G.parts.fuelDoor.open || G.fuel >= 99.95) {
      G.fuel = Math.min(100, G.fuel);
      G.isRefueling = false;
    } else if (pump) {
      const litersPerSec = 2.4;
      const dLiters = litersPerSec * dt;
      const dCost = dLiters * pump.pricePerLiter;
      const dFuelPct = (dLiters / 45) * 100;

      if (G.money >= dCost && G.fuel < 100) {
        G.money = Math.max(0, G.money - dCost);
        G.fuel = Math.min(100, G.fuel + dFuelPct);
        pump.litersDispensed += dLiters;
        pump.totalCost += dCost;
        pump.updatePumpScreen(pump.litersDispensed, pump.totalCost, true);
      } else {
        G.isRefueling = false;
      }
    } else if (usingJerry) {
      if (G.jerrycanFuel > 0.1 && G.fuel < 100) {
        const dPct = 8.0 * dt;
        const actual = Math.min(dPct, G.jerrycanFuel, 100 - G.fuel);
        G.jerrycanFuel -= actual;
        G.fuel += actual;
      } else {
        G.isRefueling = false;
      }
    }
  }
};
