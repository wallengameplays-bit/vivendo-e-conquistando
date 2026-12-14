window.updateCarPhysics = function (dt) {
  const G = window.Game;
  const car = G.carGroup;
  if (!car) return;

  if (!G.tuning) {
    G.tuning = { turboInstalled: false };
  }

  function checkPartTight(partId) {
    if (typeof G.isPartTight === 'function') {
      return G.isPartTight(partId);
    }
    if (!Array.isArray(G.bolts)) return false;
    const partBolts = G.bolts.filter((b) => b.partId === partId);
    if (partBolts.length === 0) return true;
    return partBolts.every((b) => (b.tightness || 0) >= 3);
  }

  const isWired = typeof G.isBatteryWired === 'function' ? G.isBatteryWired() : true;
  const hasPower = (G.ignition || 0) >= 1 && !!G.assembly && !!G.assembly.battery && isWired;

  const a = G.assembly || {};
  const allWheelsOk =
    a.wheelFL &&
    a.wheelFR &&
    a.wheelRL &&
    a.wheelRR &&
    checkPartTight('wheelFL') &&
    checkPartTight('wheelFR') &&
    checkPartTight('wheelRL') &&
    checkPartTight('wheelRR');

  const jackBlocking = !!G.jackCorner && (G.jackLift || 0) > 0.1;

  G.canEngineStart = function () {
    const asm = G.assembly || {};
    const batteryConnected = typeof G.isBatteryWired === 'function' ? G.isBatteryWired() : true;
    return !!(
      asm.block &&
      asm.crankshaft &&
      asm.piston1 &&
      asm.piston2 &&
      asm.piston3 &&
      asm.piston4 &&
      asm.oilPan &&
      asm.head &&
      asm.valveCover &&
      asm.alternator &&
      asm.belt &&
      asm.carburetor &&
      asm.starter &&
      asm.radiator &&
      asm.battery &&
      batteryConnected &&
      checkPartTight('block') &&
      checkPartTight('crankshaft') &&
      checkPartTight('piston1') &&
      checkPartTight('piston2') &&
      checkPartTight('piston3') &&
      checkPartTight('piston4') &&
      checkPartTight('oilPan') &&
      checkPartTight('head') &&
      checkPartTight('valveCover') &&
      checkPartTight('alternator') &&
      checkPartTight('carburetor') &&
      checkPartTight('starter') &&
      checkPartTight('radiator') &&
      (G.fuel || 0) > 0.5 &&
      (G.engineOil || 0) > 8 &&
      (G.engineTemp || 28) < 118
    );
  };

  G.getStartFailureReason = function () {
    const asm = G.assembly || {};
    if (!asm.battery) return 'Sem bateria instalada';
    if (typeof G.isBatteryWired === 'function' && !G.isBatteryWired()) return 'Polos da bateria soltos (aperte c/ Chave Catraca)';
    if (!asm.starter || !checkPartTight('starter')) return 'Motor de partida ausente ou solto';
    if (!asm.block || !checkPartTight('block')) return 'Bloco do motor ausente ou coxins soltos';
    if (!asm.crankshaft || !checkPartTight('crankshaft')) return 'Virabrequim ausente ou mancais soltos';
    if (!asm.piston1 || !asm.piston2 || !asm.piston3 || !asm.piston4) return 'Faltam pistões no bloco';
    if (!checkPartTight('piston1') || !checkPartTight('piston2') || !checkPartTight('piston3') || !checkPartTight('piston4')) return 'Capas de biela dos pistões soltas';
    if (!asm.oilPan || !checkPartTight('oilPan')) return 'Cárter ausente ou parafusos soltos';
    if (!asm.head || !checkPartTight('head')) return 'Cabeçote ausente ou solto';
    if (!asm.valveCover || !checkPartTight('valveCover')) return 'Tampa de válvulas ausente ou solta';
    if (!asm.carburetor || !checkPartTight('carburetor')) return 'Carburador ausente ou solto';
    if (!asm.alternator || !checkPartTight('alternator')) return 'Alternador ausente ou solto';
    if (!asm.belt) return 'Correia do alternador ausente';
    if (!asm.radiator || !checkPartTight('radiator')) return 'Radiador ausente ou solto';
    if ((G.fuel || 0) <= 0.5) return 'Tanque de combustível vazio';
    if ((G.engineOil || 0) <= 8) return 'Sem óleo no motor (abasteça os 4 litros)';
    if ((G.engineTemp || 28) >= 118) return 'Motor superaquecido! Aguarde esfriar';
    return 'Falha na partida';
  };

  const engineCanRun = G.canEngineStart();
  if ((G.ignition || 0) === 2 && !engineCanRun) {
    G.ignition = hasPower ? 1 : 0;
  }
  const engineOn = (G.ignition || 0) === 2 && engineCanRun;

  // ==================== RELAÇÃO DE 5 MARCHAS + RÉ + NEUTRO ====================
  const gearKey = String(G.gear || 'N').trim().toUpperCase();
  G.gear = ['1', '2', '3', '4', '5', 'R', 'N'].includes(gearKey) ? gearKey : 'N';

  const gearSpecs = {
    '1': { dir:  1, maxSpeed: 10.6, driveAccel: 5.4,  ratio: 3.45 }, // ~38 km/h
    '2': { dir:  1, maxSpeed: 19.4, driveAccel: 4.3,  ratio: 2.05 }, // ~70 km/h
    '3': { dir:  1, maxSpeed: 29.2, driveAccel: 3.3,  ratio: 1.42 }, // ~105 km/h
    '4': { dir:  1, maxSpeed: 38.3, driveAccel: 2.5,  ratio: 1.06 }, // ~138 km/h
    '5': { dir:  1, maxSpeed: 44.5, driveAccel: 1.9,  ratio: 0.86 }, // ~160 km/h (Stock)
    'R': { dir: -1, maxSpeed: 10.0, driveAccel: 4.5,  ratio: 3.20 }, // ~36 km/h
    'N': { dir:  0, maxSpeed: 0,    driveAccel: 0,    ratio: 0 }
  };
  const spec = gearSpecs[G.gear];
  const hasTurbo = !!(G.tuning && G.tuning.turboInstalled);

  // ==================== DIREÇÃO ====================
  const steerInput = (G.input.left ? 1 : 0) - (G.input.right ? 1 : 0);
  const maxSteer = 0.54;
  if (steerInput !== 0) {
    G.steerAngle += (steerInput * maxSteer - G.steerAngle) * Math.min(1, dt * 6.5);
  } else {
    G.steerAngle += (0 - G.steerAngle) * Math.min(1, dt * 5.0);
  }

  // ==================== ACELERAÇÃO, FREIO DE PÉ E FREIO DE MÃO ====================
  const gas = G.mode === 'drive' && G.input.gas ? 1 : 0;
  const brake = G.mode === 'drive' && G.input.brake ? 1 : 0;
  const handbrakeOn = G.handbrake === true;
  const inNeutral = G.gear === 'N' || spec.dir === 0;

  if (engineOn && allWheelsOk && !jackBlocking && !inNeutral && gas > 0 && !handbrakeOn) {
    const turboPowerMult = hasTurbo ? 1.38 : 1.0;
    const turboSpeedMult = hasTurbo ? 1.24 : 1.0;
    const effectiveMaxSpeed = spec.maxSpeed * turboSpeedMult;

    const speedRatio = Math.min(1, Math.abs(G.speed) / effectiveMaxSpeed);
    const torqueCurve = Math.max(0.14, 1 - Math.pow(speedRatio, 1.85));

    if (Math.sign(G.speed) === spec.dir && Math.abs(G.speed) > effectiveMaxSpeed) {
      G.speed -= Math.sign(G.speed) * 2.2 * dt;
    } else {
      G.speed += spec.dir * spec.driveAccel * torqueCurve * turboPowerMult * dt;
      if (Math.sign(G.speed) === spec.dir && Math.abs(G.speed) > effectiveMaxSpeed) {
        G.speed = spec.dir * effectiveMaxSpeed;
      }
    }
  } else {
    const absSpd = Math.abs(G.speed);
    if (absSpd > 0.02) {
      const rollingResistance = 0.24 + absSpd * 0.012;
      G.speed -= Math.sign(G.speed) * rollingResistance * dt;
      if (Math.abs(G.speed) < 0.02) G.speed = 0;
    } else {
      G.speed = 0;
    }
  }

  if (handbrakeOn) {
    const hbPower = 20.0;
    if (Math.abs(G.speed) > 0.05) {
      G.speed -= Math.sign(G.speed) * hbPower * dt;
      if (Math.abs(G.speed) < 0.12) G.speed = 0;
    } else {
      G.speed = 0;
    }
  }

  if (brake > 0) {
    const brakeEff = a.brakeReservoir && checkPartTight('brakeReservoir') && (G.brakeFluid || 0) > 10 ? 15.5 : 5.0;
    if (Math.abs(G.speed) > 0.06) {
      G.speed -= Math.sign(G.speed) * brakeEff * dt;
    } else {
      G.speed = 0;
    }
  }

  // ==================== RPM, TEMPERATURA E FLUIDOS ====================
  if (engineOn) {
    let targetRpm = 920;
    if (inNeutral || handbrakeOn) {
      targetRpm = 920 + gas * (hasTurbo ? 4800 : 4300);
    } else {
      const wheelRpm = Math.abs(G.speed) * 145 * spec.ratio;
      targetRpm = Math.max(920, wheelRpm + gas * (hasTurbo ? 820 : 650));
    }
    const maxRpm = hasTurbo ? 6800 : 6200;
    G.rpm += (Math.min(maxRpm, targetRpm) - G.rpm) * Math.min(1, dt * 8);

    const hasCooling = a.radiator && checkPartTight('radiator') && a.coolantTank && (G.coolant || 0) > 15;
    const targetTemp = hasCooling ? (84 + (G.rpm / maxRpm) * 14) : 124;
    G.engineTemp += (targetTemp - (G.engineTemp || 28)) * dt * (hasCooling ? 0.07 : 0.22);

    G.oilPressure = Math.max(0.4, ((G.engineOil || 0) / 100) * (1.3 + (G.rpm / maxRpm) * 3.1));
    G.battery = Math.min(14.4, (G.battery || 12.6) + dt * 0.08);
    const fuelRate = hasTurbo ? 0.028 : 0.022;
    G.fuel = Math.max(0, (G.fuel || 0) - (0.008 + (G.rpm / maxRpm) * fuelRate) * dt);

    const prevKmTenths = Math.floor((G.odometer || 0) * 10);
    G.odometer = (G.odometer || 0) + (Math.abs(G.speed) * dt) / 1000;
    const newKmTenths = Math.floor((G.odometer || 0) * 10);
    if (newKmTenths > prevKmTenths && typeof G.updateOilSticker === 'function') {
      G.updateOilSticker();
    }

    const oilWearRate = typeof G.nextOilChangeKm === 'number' && (G.odometer || 0) > G.nextOilChangeKm ? 0.012 : 0.004;
    G.engineOil = Math.max(0, (G.engineOil || 0) - oilWearRate * dt);
  } else {
    G.rpm += (0 - (G.rpm || 0)) * Math.min(1, dt * 10);
    G.engineTemp += (28 - (G.engineTemp || 28)) * dt * 0.03;
    G.oilPressure = 0;
    if (hasPower && G.headlights) {
      G.battery = Math.max(10.5, (G.battery || 12.6) - dt * 0.03);
    }
  }

  // ==================== MOVIMENTO E COLISÃO DO CARRO ====================
  const prevX = car.position.x;
  const prevZ = car.position.z;

  if (Math.abs(G.speed) > 0.001) {
    const turnFactor = Math.min(1, Math.abs(G.speed) / 3.2);
    const dirSign = G.speed >= 0 ? 1 : -1;
    car.rotation.y += G.steerAngle * 1.48 * turnFactor * dirSign * dt;

    car.position.x += Math.sin(car.rotation.y) * G.speed * dt;
    car.position.z += Math.cos(car.rotation.y) * G.speed * dt;
  }

  if (G.colliders && G.colliders.length > 0) {
    const cx = car.position.x;
    const cz = car.position.z;
    const r = 1.28;
    for (let i = 0; i < G.colliders.length; i++) {
      const b = G.colliders[i];
      if (cx + r > b.minX && cx - r < b.maxX && cz + r > b.minZ && cz - r < b.maxZ) {
        car.position.x = prevX;
        car.position.z = prevZ;
        G.speed = -G.speed * 0.25;
        break;
      }
    }
  }

  // ==================== ALTURA DO SOLO ====================
  const groundY = G.getCarGroundY
    ? G.getCarGroundY(car.position.x, car.position.z, car.position.y)
    : (G.getSurfaceY
        ? G.getSurfaceY(car.position.x, car.position.z, car.position.y)
        : (G.getTerrainHeight ? G.getTerrainHeight(car.position.x, car.position.z) : 0));

  const safeGroundY = Number.isFinite(groundY) ? groundY : (car.position.y || 0);
  car.position.y += (safeGroundY - car.position.y) * Math.min(1, dt * 18);

  if (G.carWheels) {
    G.carWheels.forEach((w) => {
      if (w.isFront) w.steerPivot.rotation.y = G.steerAngle;
      w.spinGroup.rotation.x += (G.speed / 0.26) * dt;
    });
  }

  if (typeof G.updateCarVisuals === 'function') {
    G.updateCarVisuals(dt);
  }
};
