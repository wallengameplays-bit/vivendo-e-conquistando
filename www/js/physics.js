window.updateCarPhysics = function (dt) {
  const G = window.Game;
  const car = G.carGroup;
  if (!car) return;

  if (!G.tuning) {
    G.tuning = { turboInstalled: false };
  }

  const isWired = typeof G.isBatteryWired === 'function' ? G.isBatteryWired() : true;
  const hasPower = (G.ignition || 0) >= 1 && !!G.assembly.battery && isWired;

  const allWheelsOk =
    G.assembly.wheelFL &&
    G.assembly.wheelFR &&
    G.assembly.wheelRL &&
    G.assembly.wheelRR &&
    G.isPartTight('wheelFL') &&
    G.isPartTight('wheelFR') &&
    G.isPartTight('wheelRL') &&
    G.isPartTight('wheelRR');

  const jackBlocking = !!G.jackCorner && (G.jackLift || 0) > 0.1;

  G.canEngineStart = function () {
    const a = G.assembly;
    const batteryConnected = typeof G.isBatteryWired === 'function' ? G.isBatteryWired() : true;
    return !!(
      a.block &&
      a.crankshaft &&
      a.piston1 &&
      a.piston2 &&
      a.piston3 &&
      a.piston4 &&
      a.oilPan &&
      a.head &&
      a.valveCover &&
      a.alternator &&
      a.belt &&
      a.carburetor &&
      a.starter &&
      a.radiator &&
      a.battery &&
      batteryConnected &&
      G.isPartTight('block') &&
      G.isPartTight('crankshaft') &&
      G.isPartTight('piston1') &&
      G.isPartTight('piston2') &&
      G.isPartTight('piston3') &&
      G.isPartTight('piston4') &&
      G.isPartTight('oilPan') &&
      G.isPartTight('head') &&
      G.isPartTight('valveCover') &&
      G.isPartTight('alternator') &&
      G.isPartTight('carburetor') &&
      G.isPartTight('starter') &&
      G.isPartTight('radiator') &&
      (G.fuel || 0) > 0.5 &&
      (G.engineOil || 0) > 8 &&
      (G.engineTemp || 28) < 118
    );
  };

  G.getStartFailureReason = function () {
    const a = G.assembly;
    if (!a.battery) return 'Sem bateria instalada';
    if (typeof G.isBatteryWired === 'function' && !G.isBatteryWired()) return 'Polos da bateria soltos (aperte c/ Chave Catraca)';
    if (!a.starter || !G.isPartTight('starter')) return 'Motor de partida ausente ou solto';
    if (!a.block || !G.isPartTight('block')) return 'Bloco do motor ausente ou coxins soltos';
    if (!a.crankshaft || !G.isPartTight('crankshaft')) return 'Virabrequim ausente ou mancais soltos';
    if (!a.piston1 || !a.piston2 || !a.piston3 || !a.piston4) return 'Faltam pistões no bloco';
    if (!G.isPartTight('piston1') || !G.isPartTight('piston2') || !G.isPartTight('piston3') || !G.isPartTight('piston4')) return 'Capas de biela dos pistões soltas';
    if (!a.oilPan || !G.isPartTight('oilPan')) return 'Cárter ausente ou parafusos soltos';
    if (!a.head || !G.isPartTight('head')) return 'Cabeçote ausente ou solto';
    if (!a.valveCover || !G.isPartTight('valveCover')) return 'Tampa de válvulas ausente ou solta';
    if (!a.carburetor || !G.isPartTight('carburetor')) return 'Carburador ausente ou solto';
    if (!a.alternator || !G.isPartTight('alternator')) return 'Alternador ausente ou solto';
    if (!a.belt) return 'Correia do alternador ausente';
    if (!a.radiator || !G.isPartTight('radiator')) return 'Radiador ausente ou solto';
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

  // ==================== RELAÇÃO DE 5 MARCHAS + RÉ (STOCK ~160 KM/H) ====================
  // Valores de maxSpeed em m/s (multiplicar por 3.6 para km/h)
  const gearSpecs = {
    '1': { dir:  1, maxSpeed: 10.6, driveAccel: 5.4,  ratio: 3.45 }, // ~38 km/h
    '2': { dir:  1, maxSpeed: 19.4, driveAccel: 4.3,  ratio: 2.05 }, // ~70 km/h
    '3': { dir:  1, maxSpeed: 29.2, driveAccel: 3.3,  ratio: 1.42 }, // ~105 km/h
    '4': { dir:  1, maxSpeed: 38.3, driveAccel: 2.5,  ratio: 1.06 }, // ~138 km/h
    '5': { dir:  1, maxSpeed: 44.5, driveAccel: 1.9,  ratio: 0.86 }, // ~160 km/h (Stock)
    'R': { dir: -1, maxSpeed: 10.0, driveAccel: 4.5,  ratio: 3.20 }, // ~36 km/h
    'N': { dir:  0, maxSpeed: 0,    driveAccel: 0,    ratio: 0 }
  };
  const spec = gearSpecs[G.gear] || gearSpecs['N'];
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
  const handbrakeOn = !!G.handbrake;

  if (engineOn && allWheelsOk && !jackBlocking && spec.dir !== 0 && gas > 0 && !handbrakeOn) {
    const turboPowerMult = hasTurbo ? 1.38 : 1.0;
    const turboSpeedMult = hasTurbo ? 1.24 : 1.0; // ~198 km/h na 5ª com turbo
    const effectiveMaxSpeed = spec.maxSpeed * turboSpeedMult;

    const speedRatio = Math.min(1, Math.abs(G.speed) / effectiveMaxSpeed);
    const torqueCurve = Math.max(0.14, 1 - Math.pow(speedRatio, 1.85));

    // Se o carro estiver embalado acima do limite da marcha reduzida, desacelera suavemente em vez de cortar seco
    if (Math.sign(G.speed) === spec.dir && Math.abs(G.speed) > effectiveMaxSpeed) {
      G.speed -= Math.sign(G.speed) * 2.2 * dt;
    } else {
      G.speed += spec.dir * spec.driveAccel * torqueCurve * turboPowerMult * dt;
      if (Math.sign(G.speed) === spec.dir && Math.abs(G.speed) > effectiveMaxSpeed) {
        G.speed = spec.dir * effectiveMaxSpeed;
      }
    }
  } else {
    // Rolagem livre suave (inércia realista sem freada brusca ao tirar o pé do acelerador)
    const absSpd = Math.abs(G.speed);
    if (absSpd > 0.02) {
      const rollingResistance = 0.24 + absSpd * 0.012;
      G.speed -= Math.sign(G.speed) * rollingResistance * dt;
      if (Math.abs(G.speed) < 0.02) G.speed = 0;
    } else {
      G.speed = 0;
    }
  }

  // Freio de mão puxado segura o carro parado e frena até 0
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
    const brakeEff = G.assembly.brakeReservoir && G.isPartTight('brakeReservoir') && (G.brakeFluid || 0) > 10 ? 15.5 : 5.0;
    if (Math.abs(G.speed) > 0.06) {
      G.speed -= Math.sign(G.speed) * brakeEff * dt;
    } else {
      G.speed = 0;
    }
  }

  // ==================== RPM, TEMPERATURA E FLUIDOS ====================
  if (engineOn) {
    let targetRpm = 920;
    if (spec.dir === 0 || handbrakeOn) {
      targetRpm = 920 + gas * (hasTurbo ? 4800 : 4300);
    } else {
      const wheelRpm = Math.abs(G.speed) * 145 * spec.ratio;
      targetRpm = Math.max(920, wheelRpm + gas * (hasTurbo ? 820 : 650));
    }
    const maxRpm = hasTurbo ? 6800 : 6200;
    G.rpm += (Math.min(maxRpm, targetRpm) - G.rpm) * Math.min(1, dt * 8);

    const hasCooling = G.assembly.radiator && G.isPartTight('radiator') && G.assembly.coolantTank && (G.coolant || 0) > 15;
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

  // ==================== ALTURA DO SOLO (ESTABILIZADO SEM AFUNDAR NO ASFALTO) ====================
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
};
