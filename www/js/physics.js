window.updateCarPhysics = function (dt) {
  const G = window.Game;
  const car = G.carGroup;
  if (!car) return;

  if (car.rotation.order !== 'YXZ') {
    car.rotation.order = 'YXZ';
  }
  if (G.carSprungGroup && G.carSprungGroup.rotation.order !== 'YXZ') {
    G.carSprungGroup.rotation.order = 'YXZ';
  }

  const safeDt = Math.min(dt || 0.016, 0.05);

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
    '1': { dir:  1, maxSpeed: 10.6, driveAccel: 5.4,  ratio: 3.45 },
    '2': { dir:  1, maxSpeed: 19.4, driveAccel: 4.3,  ratio: 2.05 },
    '3': { dir:  1, maxSpeed: 29.2, driveAccel: 3.3,  ratio: 1.42 },
    '4': { dir:  1, maxSpeed: 38.3, driveAccel: 2.5,  ratio: 1.06 },
    '5': { dir:  1, maxSpeed: 44.5, driveAccel: 1.9,  ratio: 0.86 },
    'R': { dir: -1, maxSpeed: 10.0, driveAccel: 4.5,  ratio: 3.20 },
    'N': { dir:  0, maxSpeed: 0,    driveAccel: 0,    ratio: 0 }
  };
  const spec = gearSpecs[G.gear];
  const hasTurbo = !!(G.turboInstalled || (G.tuning && G.tuning.turboInstalled));

  // ==================== DIREÇÃO PROGRESSIVA DO CARRO (720° NO VOLANTE) ====================
  const isDrivingCar = G.mode === 'drive' && G.activeVehicle !== 'moto';
  const steerInput = isDrivingCar ? ((G.input.left ? 1 : 0) - (G.input.right ? 1 : 0)) : 0;
  const maxSteer = 0.54;
  if (steerInput !== 0) {
    const steerTurnRate = 2.85;
    G.steerAngle += (steerInput * maxSteer - G.steerAngle) * Math.min(1, safeDt * steerTurnRate);
  } else {
    const selfCenterRate = 2.4 + Math.min(2.6, Math.abs(G.speed || 0) * 0.14);
    G.steerAngle += (0 - G.steerAngle) * Math.min(1, safeDt * selfCenterRate);
  }

  // ==================== ACELERAÇÃO, FREIO DE PÉ E FREIO DE MÃO (CARRO) ====================
  const prevSpeed = G.speed || 0;
  const gas = isDrivingCar && G.input.gas ? 1 : 0;
  const brake = isDrivingCar && G.input.brake ? 1 : 0;
  const handbrakeOn = G.handbrake === true;
  const inNeutral = G.gear === 'N' || spec.dir === 0;

  const drivetrainOk = !!(
    a.differential &&
    a.driveshaft &&
    checkPartTight('differential') &&
    checkPartTight('driveshaft') &&
    (G.diffOil || 0) > 10
  );

  if (engineOn && allWheelsOk && drivetrainOk && !jackBlocking && !inNeutral && gas > 0 && !handbrakeOn) {
    const turboPowerMult = hasTurbo ? 1.38 : 1.0;
    const turboSpeedMult = hasTurbo ? 1.24 : 1.0;
    const effectiveMaxSpeed = spec.maxSpeed * turboSpeedMult;

    const speedRatio = Math.min(1, Math.abs(G.speed) / effectiveMaxSpeed);
    const torqueCurve = Math.max(0.14, 1 - Math.pow(speedRatio, 1.85));

    if (Math.sign(G.speed) === spec.dir && Math.abs(G.speed) > effectiveMaxSpeed) {
      G.speed -= Math.sign(G.speed) * 2.2 * safeDt;
    } else {
      G.speed += spec.dir * spec.driveAccel * torqueCurve * turboPowerMult * safeDt;
      if (Math.sign(G.speed) === spec.dir && Math.abs(G.speed) > effectiveMaxSpeed) {
        G.speed = spec.dir * effectiveMaxSpeed;
      }
    }
  } else {
    const absSpd = Math.abs(G.speed);
    if (absSpd > 0.02) {
      const rollingResistance = 0.24 + absSpd * 0.012;
      G.speed -= Math.sign(G.speed) * rollingResistance * safeDt;
      if (Math.abs(G.speed) < 0.02) G.speed = 0;
    } else {
      G.speed = 0;
    }
  }

  if (handbrakeOn) {
    const hbPower = 20.0;
    if (Math.abs(G.speed) > 0.05) {
      G.speed -= Math.sign(G.speed) * hbPower * safeDt;
      if (Math.abs(G.speed) < 0.12) G.speed = 0;
    } else {
      G.speed = 0;
    }
  }

  if (brake > 0) {
    const brakeEff = a.brakeReservoir && checkPartTight('brakeReservoir') && (G.brakeFluid || 0) > 10 ? 15.5 : 5.0;
    if (Math.abs(G.speed) > 0.06) {
      G.speed -= Math.sign(G.speed) * brakeEff * safeDt;
    } else {
      G.speed = 0;
    }
  }

  // ==================== RPM, TEMPERATURA E FLUIDOS ====================
  if (engineOn) {
    const maxRpm = hasTurbo ? 6800 : 6200;
    let targetRpm = 920;
    if (inNeutral || handbrakeOn) {
      targetRpm = 920 + gas * (maxRpm - 850);
    } else {
      const wheelRpm = Math.abs(G.speed) * 145 * spec.ratio;
      targetRpm = Math.max(920, wheelRpm + gas * (hasTurbo ? 900 : 720));
    }
    const clampedRpm = Math.min(maxRpm, targetRpm);
    const rpmResp = (inNeutral || handbrakeOn) ? 11.5 : 8.5;
    G.rpm += (clampedRpm - G.rpm) * Math.min(1, safeDt * rpmResp);

    // Pequena oscilação no ponteiro do conta-giros quando encosta no corte
    if (gas > 0 && G.rpm >= maxRpm - 360) {
      G.rpm = Math.min(maxRpm, G.rpm + Math.sin(performance.now() * 0.088) * 140);
    }

    const prevKmTenths = Math.floor((G.odometer || 0) * 10);
    const kmDelta = (Math.abs(G.speed) * safeDt) / 1000;
    G.odometer = (G.odometer || 0) + kmDelta;
    const newKmTenths = Math.floor((G.odometer || 0) * 10);

    const hasOilLimit = typeof G.nextOilChangeKm === 'number' && !Number.isNaN(G.nextOilChangeKm);
    const oilOverdue = hasOilLimit && (G.odometer || 0) >= G.nextOilChangeKm;
    const overdueKm = oilOverdue ? ((G.odometer || 0) - G.nextOilChangeKm) : 0;

    // ==================== DESGASTE NATURAL + FLUIDOS + BATERIA/ALTERNADOR ====================
    if (!G.partWear) {
      G.partWear = {
        block: 100,
        head: 100,
        valveCover: 100,
        carburetor: 100,
        alternator: 100,
        starter: 100,
        belt: 100,
        radiator: 100,
        battery: 100,
        crankshaft: 100,
        piston1: 100,
        piston2: 100,
        piston3: 100,
        piston4: 100,
        oilPan: 100,
        differential: 100,
        driveshaft: 100,
        distributor: 100,
        sparkPlug1: 100,
        sparkPlug2: 100,
        sparkPlug3: 100,
        sparkPlug4: 100,
        sparkWires: 100
      };
    }
    if (typeof G.batteryCharge !== 'number') G.batteryCharge = 100;

    if (kmDelta > 0) {
      const oilLvl = typeof G.engineOil === 'number' ? G.engineOil : 100;
      let oilLevelMult = 1.0;
      if (oilLvl < 50 && oilLvl >= 20) {
        // Óleo baixo: desgaste sobe gradualmente de 1.0x até 4.0x por km
        oilLevelMult = 1.0 + ((50 - oilLvl) / 30) * 3.0;
      } else if (oilLvl < 20) {
        // Óleo crítico/quase seco: desgaste severo de 8.0x até 12.0x por km
        oilLevelMult = 8.0 + ((20 - Math.max(0, oilLvl)) / 20) * 4.0;
      }
      const wearMult = (oilOverdue ? 2.5 : 1.0) * oilLevelMult;
      const wearRates = {
        block: 0.015,
        head: 0.025,
        valveCover: 0.018,
        carburetor: 0.04,
        alternator: 0.045,
        starter: 0.02,
        belt: 0.08,
        radiator: 0.03,
        battery: 0.035,
        crankshaft: 0.02,
        piston1: 0.032,
        piston2: 0.032,
        piston3: 0.032,
        piston4: 0.032,
        oilPan: 0.015,
        differential: 0.022,
        driveshaft: 0.02,
        distributor: 0.03,
        sparkPlug1: 0.045,
        sparkPlug2: 0.045,
        sparkPlug3: 0.045,
        sparkPlug4: 0.045,
        sparkWires: 0
      };
      Object.keys(wearRates).forEach((k) => {
        if (typeof G.partWear[k] !== 'number') G.partWear[k] = 100;
        G.partWear[k] = Math.max(0, G.partWear[k] - wearRates[k] * kmDelta * wearMult);
      });

      // Consumo leve e realista de líquido de arrefecimento e fluido de freio
      if (typeof G.coolant === 'number') {
        G.coolant = Math.max(0, G.coolant - 0.18 * kmDelta * (oilOverdue ? 1.5 : 1.0));
      }
      if (typeof G.brakeFluid === 'number') {
        G.brakeFluid = Math.max(0, G.brakeFluid - 0.06 * kmDelta);
      }
    }

    // Balanço elétrico realista: alternador carrega, equipamentos consomem
    const altOk = !!(G.assembly && G.assembly.alternator && G.assembly.belt && G.partWear.alternator > 0 && G.partWear.belt > 0);
    const engineRunning = !!G.engineOn;
    const altChargeRate = (engineRunning && altOk)
      ? (0.045 + Math.min(0.08, ((G.rpm || 0) / 6000) * 0.08))
      : 0;
    const baseDraw = engineRunning ? 0.018 : 0;
    const extraLoad = (G.hasSoundSystem && G.soundSystemOn ? 0.065 : 0) + (G.electricalLoad || 0);
    const chargerBoost = G.chargerPlugged ? 0.35 : 0;
    G.batteryCharge = Math.max(0, Math.min(100, G.batteryCharge + (altChargeRate + chargerBoost - baseDraw - extraLoad) * safeDt));

    // Se alguma peça crítica quebrar (0%) ou a bateria arriar completamente, o motor apaga
    const criticalBroken =
      G.partWear.block <= 0 ||
      G.partWear.crankshaft <= 0 ||
      G.partWear.belt <= 0 ||
      G.partWear.piston1 <= 0 ||
      G.partWear.piston2 <= 0 ||
      G.partWear.piston3 <= 0 ||
      G.partWear.piston4 <= 0;
    if (engineRunning && (criticalBroken || G.batteryCharge <= 0)) {
      G.engineOn = false;
    }

    if ((newKmTenths > prevKmTenths || oilOverdue !== !!G._oilStickerWasOverdue) && typeof G.updateOilSticker === 'function') {
      G.updateOilSticker();
    }

    // Óleo vencido perde viscosidade e faz o motor aquecer progressivamente até superaquecer (118°C+)
    const oilOverheatBonus = oilOverdue ? Math.min(28, 12 + overdueKm * 0.65) : 0;
    const lowOilHeatBonus = (G.engineOil || 0) < 35 ? ((35 - (G.engineOil || 0)) * 0.65) : 0;

    const hasCooling = a.radiator && checkPartTight('radiator') && a.coolantTank && (G.coolant || 0) > 15;
    const baseRunningTemp = hasCooling ? (84 + (G.rpm / maxRpm) * 14) : 124;
    const targetTemp = baseRunningTemp + oilOverheatBonus + lowOilHeatBonus;
    G.engineTemp += (targetTemp - (G.engineTemp || 28)) * safeDt * ((hasCooling && !oilOverdue) ? 0.07 : 0.16);

    const viscosityPenalty = oilOverdue ? Math.max(0.32, 0.72 - overdueKm * 0.015) : 1.0;
    G.oilPressure = Math.max(0.3, ((G.engineOil || 0) / 100) * (1.3 + (G.rpm / maxRpm) * 3.1) * viscosityPenalty);
    G.battery = Math.min(14.4, (G.battery || 12.6) + safeDt * 0.08);
    const fuelRate = hasTurbo ? 0.028 : 0.022;
    G.fuel = Math.max(0, (G.fuel || 0) - (0.008 + (G.rpm / maxRpm) * fuelRate) * safeDt);

    const oilWearRate = oilOverdue ? 0.045 : 0.004;
    G.engineOil = Math.max(0, (G.engineOil || 0) - oilWearRate * safeDt);
  }

  // ==================== DRENAGEM DE ÓLEO PELO BUJÃO DO CÁRTER ====================
  {
    const drainOpen = !!(
      a.oilPan &&
      G.drainPlugBolt &&
      (G.drainPlugBolt.tightness || 0) === 0
    );
    const hasOilToDrain = (G.engineOil || 0) > 0.2;

    if (drainOpen && hasOilToDrain && G.mountedMeshes && G.mountedMeshes.oilPan) {
      G.mountedMeshes.oilPan.updateMatrixWorld(true);
      const plugWorld = new THREE.Vector3(0, -0.055, -0.14).applyMatrix4(G.mountedMeshes.oilPan.matrixWorld);

      const panMesh = G.fluidMeshes && G.fluidMeshes.oilDrainPan;
      let caughtInPan = false;
      let targetEndY = plugWorld.y - 1.15;

      if (panMesh && G.holdingItem !== 'oilDrainPan') {
        const dx = panMesh.position.x - plugWorld.x;
        const dz = panMesh.position.z - plugWorld.z;
        const horizDist = Math.hypot(dx, dz);
        if (horizDist <= 0.65 && panMesh.position.y < plugWorld.y) {
          caughtInPan = true;
          targetEndY = panMesh.position.y + 0.05;
        }
      }

      const drainRate = 18.0; // ~5.5 segundos para escoar os 4 litros (100%)
      const drained = Math.min(G.engineOil, drainRate * safeDt);
      G.engineOil = Math.max(0, G.engineOil - drained);

      if (caughtInPan) {
        G.usedOilInPan = Math.min(100, (G.usedOilInPan || 0) + drained);
      }

      if (G.oilStreamMesh) {
        const streamLen = Math.max(0.12, plugWorld.y - targetEndY);
        G.oilStreamMesh.visible = true;
        G.oilStreamMesh.scale.set(1, streamLen, 1);
        G.oilStreamMesh.position.set(plugWorld.x, plugWorld.y - streamLen * 0.5, plugWorld.z);
      }

      // Ao escoar o óleo velho, limpa a etiqueta vencida do para-brisa para a nova troca
      if (G.engineOil <= 5 && typeof G.nextOilChangeKm === 'number') {
        G.oilChangeOdo = undefined;
        G.nextOilChangeKm = undefined;
        if (typeof G.updateOilSticker === 'function') G.updateOilSticker();
      }
    } else if (G.oilStreamMesh) {
      G.oilStreamMesh.visible = false;
    }

    if (G.usedOilPanLiquidMesh) {
      const usedLvl = G.usedOilInPan || 0;
      G.usedOilPanLiquidMesh.visible = usedLvl > 1;
      if (usedLvl > 1) {
        const ratio = Math.max(0.08, usedLvl / 100);
        G.usedOilPanLiquidMesh.scale.y = ratio;
        G.usedOilPanLiquidMesh.position.y = 0.014 + (0.075 * ratio) * 0.5;
      }
    }
  }
  // Drena o óleo do diferencial automaticamente se o bujão de drenagem estiver folgado (0/3)
  const diffDrainBolt = (G.bolts || []).find((b) =>
    b.partId === 'differential' &&
    ((b.boltKey && /drain|plug|bujao/i.test(b.boltKey)) || (b.label && /buj[aã]o|drenagem/i.test(b.label)))
  );
  if (diffDrainBolt && diffDrainBolt.tightness <= 0 && (G.diffOil || 0) > 0) {
    G.diffOil = Math.max(0, (G.diffOil || 0) - 35 * safeDt);
  }

  if (false) {
    if (drivetrainOk && Math.abs(G.speed) > 0.2) {
      G.diffOil = Math.max(0, (G.diffOil || 0) - 0.0025 * safeDt);
    }
  } else {
    G.rpm += (0 - (G.rpm || 0)) * Math.min(1, safeDt * 10);
    G.engineTemp += (28 - (G.engineTemp || 28)) * safeDt * 0.03;
    G.oilPressure = 0;
    if (hasPower && G.headlights) {
      G.battery = Math.max(10.5, (G.battery || 12.6) - safeDt * 0.03);
    }
  }

  // ==================== MOVIMENTO E COLISÃO DO CARRO ====================
  const prevX = car.position.x;
  const prevZ = car.position.z;

  if (Math.abs(G.speed) > 0.001) {
    const turnFactor = Math.min(1, Math.abs(G.speed) / 3.2);
    const dirSign = G.speed >= 0 ? 1 : -1;
    car.rotation.y += G.steerAngle * 1.48 * turnFactor * dirSign * safeDt;

    car.position.x += Math.sin(car.rotation.y) * G.speed * safeDt;
    car.position.z += Math.cos(car.rotation.y) * G.speed * safeDt;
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

  // ==================== CONTATO CIRCULAR REAL DO PNEU COM O SOLO E QUEBRA-MOLA ====================
  const wheelRadius = 0.26;
  const wheelHalfTrack = 0.82;
  const frontAxleZ = 1.38;
  const rearAxleZ = -1.38;

  function sampleRawGroundY(wx, wz, refY) {
    if (typeof G.getSurfaceY === 'function') {
      const sy = G.getSurfaceY(wx, wz, refY);
      if (Number.isFinite(sy)) return sy;
    }
    if (typeof G.getTerrainHeight === 'function') {
      const ty = G.getTerrainHeight(wx, wz);
      if (Number.isFinite(ty)) return ty;
    }
    return 0;
  }

  const sinY = Math.sin(car.rotation.y);
  const cosY = Math.cos(car.rotation.y);

  const tireSampleOffsets = [-0.25, -0.18, -0.10, 0, 0.10, 0.18, 0.25];
  function worldWheelGround(localX, localZ) {
    const refY = (car.position.y || 0) + 1.0;
    let maxSupportY = -Infinity;
    for (let i = 0; i < tireSampleOffsets.length; i++) {
      const oz = tireSampleOffsets[i];
      const probeZ = localZ + oz;
      const wx = car.position.x + localX * cosY + probeZ * sinY;
      const wz = car.position.z - localX * sinY + probeZ * cosY;
      const surfaceH = sampleRawGroundY(wx, wz, refY);
      const chordLift = wheelRadius - Math.sqrt(Math.max(0, wheelRadius * wheelRadius - oz * oz));
      const requiredGroundY = surfaceH - chordLift;
      if (requiredGroundY > maxSupportY) {
        maxSupportY = requiredGroundY;
      }
    }
    return Number.isFinite(maxSupportY) ? maxSupportY : 0;
  }

  const yFL = worldWheelGround(wheelHalfTrack, frontAxleZ);
  const yFR = worldWheelGround(-wheelHalfTrack, frontAxleZ);
  const yRL = worldWheelGround(wheelHalfTrack, rearAxleZ);
  const yRR = worldWheelGround(-wheelHalfTrack, rearAxleZ);

  const frontAvgY = (yFL + yFR) * 0.5;
  const rearAvgY = (yRL + yRR) * 0.5;
  const leftAvgY = (yFL + yRL) * 0.5;
  const rightAvgY = (yFR + yRR) * 0.5;
  const avgWheelGroundY = (frontAvgY + rearAvgY) * 0.5;

  const roadPitchAngle = Math.atan2(rearAvgY - frontAvgY, frontAxleZ - rearAxleZ);
  const rawRollDiff = leftAvgY - rightAvgY;
  const effectiveRollDiff = Math.abs(rawRollDiff) < 0.025 ? 0 : rawRollDiff;
  const roadRollAngle = Math.atan2(effectiveRollDiff, wheelHalfTrack * 2);

  // ==================== SUSPENSÃO INDEPENDENTE E REALISTA ====================
  if (typeof G.suspPitch !== 'number') G.suspPitch = 0;
  if (typeof G.suspPitchVel !== 'number') G.suspPitchVel = 0;
  if (typeof G.suspRoll !== 'number') G.suspRoll = 0;
  if (typeof G.suspRollVel !== 'number') G.suspRollVel = 0;
  if (typeof G.suspBounce !== 'number') G.suspBounce = 0;
  if (typeof G.suspBounceVel !== 'number') G.suspBounceVel = 0;
  if (typeof G._prevAvgGroundY !== 'number') G._prevAvgGroundY = avgWheelGroundY;

  const safeGroundY = Number.isFinite(avgWheelGroundY) ? avgWheelGroundY : (car.position.y || 0);
  const groundVelY = (safeGroundY - G._prevAvgGroundY) / safeDt;
  G._prevAvgGroundY = safeGroundY;

  // Deslocamento individual de cada roda em relação ao plano médio (desníveis/lombadas diagonais)
  const sinRoadP = Math.sin(roadPitchAngle);
  const sinRoadR = Math.sin(roadRollAngle);
  const wheelPlaneY = (lx, lz) => safeGroundY - lz * sinRoadP + lx * sinRoadR;
  const clampWheelOff = (v) => Math.max(-0.065, Math.min(0.065, Number.isFinite(v) ? v : 0));
  G.wheelSuspOffsets = {
    FL: clampWheelOff(yFL - wheelPlaneY(wheelHalfTrack, frontAxleZ)),
    FR: clampWheelOff(yFR - wheelPlaneY(-wheelHalfTrack, frontAxleZ)),
    RL: clampWheelOff(yRL - wheelPlaneY(wheelHalfTrack, rearAxleZ)),
    RR: clampWheelOff(yRR - wheelPlaneY(-wheelHalfTrack, rearAxleZ))
  };

  if (typeof G._bodySprungY !== 'number' || Math.abs(safeGroundY - G._bodySprungY) > 0.45) {
    G._bodySprungY = safeGroundY;
    G._bodySprungYVel = 0;
  }
  if (typeof G._bodySprungPitch !== 'number' || Math.abs(roadPitchAngle - G._bodySprungPitch) > 0.35) {
    G._bodySprungPitch = roadPitchAngle;
    G._bodySprungPitchVel = 0;
  }
  if (typeof G._bodySprungRoll !== 'number' || Math.abs(roadRollAngle - G._bodySprungRoll) > 0.35) {
    G._bodySprungRoll = roadRollAngle;
    G._bodySprungRollVel = 0;
  }

  if (typeof G._filteredLongAccel !== 'number') G._filteredLongAccel = 0;
  if (typeof G._filteredLatAccel !== 'number') G._filteredLatAccel = 0;

  const rawLongAccel = Math.max(-12, Math.min(12, (G.speed - prevSpeed) / safeDt));
  const isBrakingInReverse = prevSpeed < -0.1 && (brake > 0 || handbrakeOn);
  const effectiveLongAccel = isBrakingInReverse ? rawLongAccel * 0.22 : rawLongAccel;
  G._filteredLongAccel += (effectiveLongAccel - G._filteredLongAccel) * Math.min(1, safeDt * 7.5);

  const rawLatAccel = Math.max(-12, Math.min(12, G.speed * G.steerAngle * 1.48));
  G._filteredLatAccel += (rawLatAccel - G._filteredLatAccel) * Math.min(1, safeDt * 7.0);

  const targetPitch = Math.max(-0.022, Math.min(0.026, -G._filteredLongAccel * 0.0028));
  const targetRoll = Math.max(-0.030, Math.min(0.030, -G._filteredLatAccel * 0.0032));
  const targetBounce = 0;
  const bumpBounceImpulse = Math.max(-0.09, Math.min(0.09, -groundVelY * 0.010));

  const subSteps = safeDt > 0.022 ? 2 : 1;
  const subDt = safeDt / subSteps;
  for (let s = 0; s < subSteps; s++) {
    // Molas/amortecedores da carroceria absorvendo o relevo enquanto as rodas copiam o chão
    G._bodySprungYVel += ((safeGroundY - G._bodySprungY) * 82.0 - G._bodySprungYVel * 11.2) * subDt;
    G._bodySprungY += G._bodySprungYVel * subDt;

    G._bodySprungPitchVel += ((roadPitchAngle - G._bodySprungPitch) * 74.0 - G._bodySprungPitchVel * 10.8) * subDt;
    G._bodySprungPitch += G._bodySprungPitchVel * subDt;

    G._bodySprungRollVel += ((roadRollAngle - G._bodySprungRoll) * 70.0 - G._bodySprungRollVel * 10.5) * subDt;
    G._bodySprungRoll += G._bodySprungRollVel * subDt;

    // Transferência de peso (freada, arrancada e curva)
    G.suspPitchVel += ((targetPitch - G.suspPitch) * 95.0 - G.suspPitchVel * 13.5) * subDt;
    G.suspPitch = Math.max(-0.024, Math.min(0.028, G.suspPitch + G.suspPitchVel * subDt));

    G.suspRollVel += ((targetRoll - G.suspRoll) * 90.0 - G.suspRollVel * 13.0) * subDt;
    G.suspRoll = Math.max(-0.032, Math.min(0.032, G.suspRoll + G.suspRollVel * subDt));

    G.suspBounceVel += ((targetBounce - G.suspBounce) * 105.0 - G.suspBounceVel * 14.0 + bumpBounceImpulse) * subDt;
    G.suspBounce = Math.max(-0.020, Math.min(0.020, G.suspBounce + G.suspBounceVel * subDt));
  }

  const engineIdleShake = engineOn ? Math.sin(performance.now() * 0.048) * (0.0012 + (G.rpm / 6500) * 0.0009) : 0;

  const jackActive = !!(G.jackCorner && (G.jackLift || 0) > 0.01);
  const lagY = jackActive ? 0 : Math.max(-0.044, Math.min(0.042, G._bodySprungY - safeGroundY));
  const lagPitch = jackActive ? 0 : Math.max(-0.032, Math.min(0.032, G._bodySprungPitch - roadPitchAngle));
  const lagRoll = jackActive ? 0 : Math.max(-0.036, Math.min(0.036, G._bodySprungRoll - roadRollAngle));

  const totalSuspPitch = Math.max(-0.032, Math.min(0.032, G.suspPitch + lagPitch));
  const totalSuspRoll = Math.max(-0.042, Math.min(0.042, G.suspRoll + lagRoll));
  const totalSuspY = Math.max(-0.042, Math.min(0.040, G.suspBounce + lagY)) + engineIdleShake;
  G._suspOffsetPitch = totalSuspPitch;
  G._suspOffsetRoll = totalSuspRoll;
  G._suspOffsetY = totalSuspY;

  car.position.y = safeGroundY;
  car.rotation.x = roadPitchAngle;
  car.rotation.z = roadRollAngle;

  if (typeof G.updateCarVisuals === 'function') {
    G.updateCarVisuals(safeDt);
  }

  if (G.carSprungGroup) {
    G.carSprungGroup.rotation.x = (G._jackBodyPitch || 0) + totalSuspPitch;
    G.carSprungGroup.rotation.z = (G._jackBodyRoll || 0) + totalSuspRoll;
    G.carSprungGroup.position.y = (G._jackBodyY || 0) + totalSuspY;
  }

  // ==================== ALTURA EXATA DAS 4 RODAS ====================
  const wheelGroundMap = {
    FL: yFL,
    FR: yFR,
    RL: yRL,
    RR: yRR
  };

  if (G.carWheels) {
    G.carWheels.forEach((w) => {
      if (w.isFront && w.steerPivot) {
        w.steerPivot.rotation.y = G.steerAngle;
      }
      if (w.spinGroup) {
        w.spinGroup.rotation.x += (G.speed / wheelRadius) * safeDt;
      }

      const rootObj = w.steerPivot;
      if (rootObj) {
        const baseY = typeof w.baseY === 'number' ? w.baseY : wheelRadius;
        const cornerKey = w.corner;
        const cornerGround = cornerKey && Number.isFinite(wheelGroundMap[cornerKey])
          ? wheelGroundMap[cornerKey]
          : safeGroundY;

        const localZ = w.isFront ? frontAxleZ : rearAxleZ;
        const localX = (cornerKey === 'FL' || cornerKey === 'RL') ? wheelHalfTrack : -wheelHalfTrack;
        const chassisCornerDeltaY = -localZ * Math.sin(roadPitchAngle) + localX * Math.sin(roadRollAngle);
        const targetLocalWheelY = baseY + (cornerGround - safeGroundY - chassisCornerDeltaY);

        rootObj.position.y = Math.max(baseY - 0.12, Math.min(baseY + 0.25, targetLocalWheelY));
      }
    });
  }

  // ==================== FÍSICA DA MOTOCA 99 ====================
  const moto = G.motoGroup;
  if (moto) {
    if (moto.rotation.order !== 'YXZ') {
      moto.rotation.order = 'YXZ';
    }
    if (typeof G.motoSpeed !== 'number') G.motoSpeed = 0;
    if (typeof G.motoSteer !== 'number') G.motoSteer = 0;
    if (typeof G.motoWheelieAngle !== 'number') G.motoWheelieAngle = 0;
    if (typeof G.motoWheelieHold !== 'number') G.motoWheelieHold = 0;
    if (typeof G.motoFuel !== 'number') G.motoFuel = 100;
    if (typeof G.motoIgnition !== 'boolean') G.motoIgnition = true;

    const ridingMoto = G.mode === 'drive' && G.activeVehicle === 'moto';
    const motoCanRun = ridingMoto && G.motoIgnition !== false && G.motoFuel > 0;
    const speedKmh = Math.abs(G.motoSpeed) * 3.6;

    const rawGrau = motoCanRun && (G.input.wheelie || G.input.grau) && speedKmh <= 80;
    const mGas = motoCanRun && (G.input.gas || rawGrau) ? 1 : 0;
    const mBrake = ridingMoto && G.input.brake ? 1 : 0;
    const mSteerIn = ridingMoto ? ((G.input.left ? 1 : 0) - (G.input.right ? 1 : 0)) : 0;

    if (mSteerIn !== 0) {
      G.motoSteer += (mSteerIn * 0.65 - G.motoSteer) * Math.min(1, safeDt * 8.0);
    } else {
      G.motoSteer += (0 - G.motoSteer) * Math.min(1, safeDt * 7.0);
    }

    const maxMotoSpeed = 31.5;
    if (mGas > 0) {
      if (G.motoSpeed < 0) {
        G.motoSpeed += 14.0 * safeDt;
      } else {
        const accelFactor = Math.max(0.22, 1 - Math.pow(G.motoSpeed / maxMotoSpeed, 1.7));
        const boost = rawGrau ? 1.28 : 1.0;
        G.motoSpeed = Math.min(maxMotoSpeed, G.motoSpeed + 8.6 * boost * accelFactor * safeDt);
      }
      G.motoFuel = Math.max(0, G.motoFuel - 0.015 * safeDt);
    } else if (mBrake > 0) {
      if (G.motoSpeed > 0.15) {
        G.motoSpeed = Math.max(0, G.motoSpeed - 16.5 * safeDt);
      } else {
        G.motoSpeed = Math.max(-4.5, G.motoSpeed - 4.5 * safeDt);
      }
    } else {
      const drag = 0.55 + Math.abs(G.motoSpeed) * 0.035;
      if (Math.abs(G.motoSpeed) > 0.05) {
        G.motoSpeed -= Math.sign(G.motoSpeed) * drag * safeDt;
      } else {
        G.motoSpeed = 0;
      }
    }

    const prevMotoX = moto.position.x;
    const prevMotoZ = moto.position.z;

    if (Math.abs(G.motoSpeed) > 0.01) {
      const turnRate = Math.min(1.0, Math.abs(G.motoSpeed) / 2.6);
      const dirSign = G.motoSpeed >= 0 ? 1 : -1;
      moto.rotation.y += G.motoSteer * 2.15 * turnRate * dirSign * safeDt;
      moto.position.x += Math.sin(moto.rotation.y) * G.motoSpeed * safeDt;
      moto.position.z += Math.cos(moto.rotation.y) * G.motoSpeed * safeDt;
    }

    if (G.colliders && G.colliders.length > 0) {
      const mx = moto.position.x;
      const mz = moto.position.z;
      const mr = 0.52;
      for (let i = 0; i < G.colliders.length; i++) {
        const b = G.colliders[i];
        if (b === G.motoCollider) continue;
        if (mx + mr > b.minX && mx - mr < b.maxX && mz + mr > b.minZ && mz - mr < b.maxZ) {
          moto.position.x = prevMotoX;
          moto.position.z = prevMotoZ;
          G.motoSpeed = 0;
          break;
        }
      }
    }

    if (G.motoCollider) {
      G.motoCollider.minX = moto.position.x - 0.24;
      G.motoCollider.maxX = moto.position.x + 0.24;
      G.motoCollider.minZ = moto.position.z - 0.58;
      G.motoCollider.maxZ = moto.position.z + 0.58;
    }

    const motoGroundY = sampleRawGroundY(moto.position.x, moto.position.z, (moto.position.y || 0) + 1.0);

    // Estado de queda (moto e piloto deslizando no chão após virar no grau)
    if (G.motoCrashTimer && G.motoCrashTimer > 0) {
      G.motoCrashTimer = Math.max(0, G.motoCrashTimer - safeDt);
      G.motoSpeed *= Math.max(0, 1 - safeDt * 1.8);
      const fwdX = Math.sin(moto.rotation.y);
      const fwdZ = Math.cos(moto.rotation.y);
      if (Math.abs(G.motoSpeed) > 0.2) {
        moto.position.x += fwdX * G.motoSpeed * safeDt;
        moto.position.z += fwdZ * G.motoSpeed * safeDt;
      }
      moto.rotation.x += (0 - moto.rotation.x) * Math.min(1, safeDt * 6.0);
      moto.rotation.z += (1.32 - moto.rotation.z) * Math.min(1, safeDt * 8.0);
      moto.position.y = motoGroundY + 0.14;
      G.motoWheelieHold = 0;
      G.motoWheelieAngle = moto.rotation.x;

      // Câmera e piloto deslizam baixo pelo asfalto olhando para a moto à frente
      const slideDist = 2.6 + (2.6 - G.motoCrashTimer) * 0.55;
      const slideX = moto.position.x - fwdX * slideDist;
      const slideZ = moto.position.z - fwdZ * slideDist;
      const slideGroundY = sampleRawGroundY(slideX, slideZ, motoGroundY + 1.0);
      if (G.player) {
        G.player.x = slideX;
        G.player.z = slideZ;
        G.player.y = slideGroundY + (G.motoCrashTimer > 0 ? 0.58 : 1.62);
        G.player.yaw = Math.atan2(slideX - moto.position.x, slideZ - moto.position.z);
        G.player.pitch = G.motoCrashTimer > 0 ? -0.08 : -0.10;
      }
      if (G.motoCrashTimer > 0) {
        if (!G.motoCrashWasThirdPerson && G.camera) {
          // 1ª pessoa: câmera deslizando baixo no asfalto atrás da moto
          const shake = (Math.random() - 0.5) * 0.06 * Math.min(1, G.motoCrashTimer);
          G.camera.position.set(slideX + shake, slideGroundY + 0.65 + shake, slideZ + shake);
          G.camera.lookAt(moto.position.x, motoGroundY + 0.35, moto.position.z);
          G.camera.rotation.z += 0.16;
        }
      } else {
        // Ao terminar o deslize, levanta o piloto certinho no nível do asfalto olhando para a moto
        if (G.player) G.player.y = slideGroundY + 1.62;
        if (G.camera) G.camera.rotation.z = 0;
        if (G.motoCrashWasThirdPerson && typeof G.motoCrashPrevThirdPerson === 'boolean') {
          G.thirdPerson = G.motoCrashPrevThirdPerson;
        }
        G.motoCrashWasThirdPerson = false;
      }
      return;
    }

    // Limita a velocidade a 80 km/h enquanto estiver segurando o botão do grau
    const maxGrauSpeed = 80 / 3.6;
    if (rawGrau && G.motoSpeed > maxGrauSpeed) {
      G.motoSpeed = maxGrauSpeed;
    }

    if (rawGrau) {
      G.motoWheelieHold = Math.min(1.25, G.motoWheelieHold + safeDt * 0.72);
    } else {
      G.motoWheelieHold = Math.max(0, G.motoWheelieHold - safeDt * 1.45);
    }

    // Se segurar demais sem dosar, a moto vira para trás e cai arrastando!
    if (G.motoWheelieHold >= 1.18) {
      G.motoCrashWasThirdPerson = (G.camMode !== 0);
      G.motoCrashPrevThirdPerson = !!G.thirdPerson;
      G.motoCrashTimer = 2.6;
      G.motoWheelieHold = 0;
      if (G.input) {
        G.input.wheelie = false;
        G.input.grau = false;
      }
      // Ejeta o piloto usando a função oficial do jogo
      if (G.mode === 'moto' || (G.mode === 'drive' && G.activeVehicle === 'moto')) {
        if (typeof G.exitVehicle === 'function') {
          G.exitVehicle();
        } else {
          G.mode = 'walk';
        }
      }
      if (G.motoCrashWasThirdPerson) {
        G.thirdPerson = true;
      }
      // Gancho pronto para o futuro sistema de entregas (perda de mercadoria / prejuízo)
      if (typeof G.onMotoCrash === 'function') {
        G.onMotoCrash({ reason: 'wheelie_flip', speedKmh: Math.round(Math.abs(G.motoSpeed || 0) * 3.6) });
      }
    }

    const targetWheelie = G.motoWheelieHold > 0.001
      ? -(0.28 + Math.min(1.18, G.motoWheelieHold) * 0.78)
      : 0;
    G.motoWheelieAngle += (targetWheelie - G.motoWheelieAngle) * Math.min(1, safeDt * 7.5);

    const standLean = !ridingMoto ? -0.17 : (speedKmh < 1.2 ? -0.13 : 0);
    const leanAngle = (!ridingMoto || speedKmh < 1.2)
      ? standLean
      : -G.motoSteer * Math.min(1.0, Math.abs(G.motoSpeed) / 7.5) * 0.36;
    moto.rotation.z += (leanAngle - moto.rotation.z) * Math.min(1, safeDt * ((!ridingMoto || speedKmh < 1.2) ? 6.0 : 9.0));
    moto.rotation.x = G.motoWheelieAngle;

    // Pivô exato no eixo da roda traseira (pneu não afunda no chão)
    const absAngle = Math.abs(G.motoWheelieAngle);
    const rearWheelZ = 0.68;
    const rearWheelR = 0.32;
    const pivotLiftY = Math.sin(absAngle) * rearWheelZ + (1 - Math.cos(absAngle)) * rearWheelR;
    moto.position.y = motoGroundY + Math.max(0, pivotLiftY);

    G.motoRpm = motoCanRun
      ? Math.round(1150 + (speedKmh / 113) * 6800 + (mGas ? 950 : 0) + G.motoWheelieHold * 1400)
      : 0;

    const steerPivot = moto.getObjectByName('motoca_steer_pivot');
    if (steerPivot) {
      steerPivot.rotation.y = (G.motoSteer || 0) * 0.55;
    }

    const wFront = moto.getObjectByName('motoca_wheel_front');
    const wRear = moto.getObjectByName('motoca_wheel_rear');
    const wheelSpin = (G.motoSpeed / 0.32) * safeDt;
    if (wFront) wFront.rotation.x += wheelSpin;
    if (wRear) wRear.rotation.x += wheelSpin;
  }
};
