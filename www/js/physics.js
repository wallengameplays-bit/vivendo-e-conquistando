window.updateCarPhysics = function (dt) {
  const G = window.Game;
  const car = G.carGroup;
  if (!car) return;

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
    '1': { dir:  1, maxSpeed: 10.6, driveAccel: 5.4,  ratio: 3.45 }, // ~38 km/h
    '2': { dir:  1, maxSpeed: 19.4, driveAccel: 4.3,  ratio: 2.05 }, // ~70 km/h
    '3': { dir:  1, maxSpeed: 29.2, driveAccel: 3.3,  ratio: 1.42 }, // ~105 km/h
    '4': { dir:  1, maxSpeed: 38.3, driveAccel: 2.5,  ratio: 1.06 }, // ~138 km/h
    '5': { dir:  1, maxSpeed: 44.5, driveAccel: 1.9,  ratio: 0.86 }, // ~160 km/h (Stock)
    'R': { dir: -1, maxSpeed: 10.0, driveAccel: 4.5,  ratio: 3.20 }, // ~36 km/h
    'N': { dir:  0, maxSpeed: 0,    driveAccel: 0,    ratio: 0 }
  };
  const spec = gearSpecs[G.gear];
  const hasTurbo = !!(G.turboInstalled || (G.tuning && G.tuning.turboInstalled));

  // ==================== DIREÇÃO ====================
  const steerInput = (G.input.left ? 1 : 0) - (G.input.right ? 1 : 0);
  const maxSteer = 0.54;
  if (steerInput !== 0) {
    G.steerAngle += (steerInput * maxSteer - G.steerAngle) * Math.min(1, safeDt * 6.5);
  } else {
    G.steerAngle += (0 - G.steerAngle) * Math.min(1, safeDt * 5.0);
  }

  // ==================== ACELERAÇÃO, FREIO DE PÉ E FREIO DE MÃO ====================
  const prevSpeed = G.speed || 0;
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
    let targetRpm = 920;
    if (inNeutral || handbrakeOn) {
      targetRpm = 920 + gas * (hasTurbo ? 4800 : 4300);
    } else {
      const wheelRpm = Math.abs(G.speed) * 145 * spec.ratio;
      targetRpm = Math.max(920, wheelRpm + gas * (hasTurbo ? 820 : 650));
    }
    const maxRpm = hasTurbo ? 6800 : 6200;
    G.rpm += (Math.min(maxRpm, targetRpm) - G.rpm) * Math.min(1, safeDt * 8);

    const hasCooling = a.radiator && checkPartTight('radiator') && a.coolantTank && (G.coolant || 0) > 15;
    const targetTemp = hasCooling ? (84 + (G.rpm / maxRpm) * 14) : 124;
    G.engineTemp += (targetTemp - (G.engineTemp || 28)) * safeDt * (hasCooling ? 0.07 : 0.22);

    G.oilPressure = Math.max(0.4, ((G.engineOil || 0) / 100) * (1.3 + (G.rpm / maxRpm) * 3.1));
    G.battery = Math.min(14.4, (G.battery || 12.6) + safeDt * 0.08);
    const fuelRate = hasTurbo ? 0.028 : 0.022;
    G.fuel = Math.max(0, (G.fuel || 0) - (0.008 + (G.rpm / maxRpm) * fuelRate) * safeDt);

    const prevKmTenths = Math.floor((G.odometer || 0) * 10);
    G.odometer = (G.odometer || 0) + (Math.abs(G.speed) * safeDt) / 1000;
    const newKmTenths = Math.floor((G.odometer || 0) * 10);
    if (newKmTenths > prevKmTenths && typeof G.updateOilSticker === 'function') {
      G.updateOilSticker();
    }

    const oilWearRate = typeof G.nextOilChangeKm === 'number' && (G.odometer || 0) > G.nextOilChangeKm ? 0.012 : 0.004;
    G.engineOil = Math.max(0, (G.engineOil || 0) - oilWearRate * safeDt);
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

  // ==================== LEITURA DO SOLO POR RODA (QUEBRA-MOLA + RELEVO) ====================
  const wheelRadius = 0.26;
  // Medidas exatas do car.js (cornerDefs: x = +-0.82, z = +1.38 / -1.38)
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

  // Amostra 3 pontos ao longo da banda de rodagem do pneu (frente, centro e trás do contato)
  // para que o pneu comece a subir suavemente antes do centro da roda cruzar o pico do quebra-mola
  function worldWheelGround(localX, localZ) {
    const refY = (car.position.y || 0) + 0.8;
    let maxContactY = -Infinity;
    const offsets = [-0.14, 0, 0.14];
    for (let i = 0; i < offsets.length; i++) {
      const oz = localZ + offsets[i];
      const wx = car.position.x + localX * cosY + oz * sinY;
      const wz = car.position.z - localX * sinY + oz * cosY;
      const h = sampleRawGroundY(wx, wz, refY);
      // Pequeno ganho geométrico do arco do pneu nas bordas dianteira/traseira
      const tireCurveAllowance = offsets[i] === 0 ? 0 : 0.032;
      const effectiveH = h - tireCurveAllowance;
      if (effectiveH > maxContactY) maxContactY = effectiveH;
    }
    return Number.isFinite(maxContactY) ? maxContactY : 0;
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

  // Inclinação correta nos eixos locais do chassi (Three.js right-handed):
  // +rotation.x abaixa +Z (frente) e levanta -Z (traseira) -> atan2(rearAvgY - frontAvgY, entreEixos)
  // +rotation.z levanta +X (esquerda) e abaixa -X (direita) -> atan2(leftAvgY - rightAvgY, bitola)
  const roadPitchAngle = Math.atan2(rearAvgY - frontAvgY, frontAxleZ - rearAxleZ);
  const roadRollAngle = Math.atan2(leftAvgY - rightAvgY, wheelHalfTrack * 2);

  // ==================== FÍSICA REALISTA DE SUSPENSÃO (MOLA + AMORTECEDOR) ====================
  if (typeof G.suspPitch !== 'number') G.suspPitch = 0;
  if (typeof G.suspPitchVel !== 'number') G.suspPitchVel = 0;
  if (typeof G.suspRoll !== 'number') G.suspRoll = 0;
  if (typeof G.suspRollVel !== 'number') G.suspRollVel = 0;
  if (typeof G.suspBounce !== 'number') G.suspBounce = 0;
  if (typeof G.suspBounceVel !== 'number') G.suspBounceVel = 0;
  if (typeof G._prevAvgGroundY !== 'number') G._prevAvgGroundY = avgWheelGroundY;
  if (typeof G._prevFrontGroundY !== 'number') G._prevFrontGroundY = frontAvgY;
  if (typeof G._prevRearGroundY !== 'number') G._prevRearGroundY = rearAvgY;

  const groundVelY = (avgWheelGroundY - G._prevAvgGroundY) / safeDt;
  const frontBumpVel = (frontAvgY - G._prevFrontGroundY) / safeDt;
  const rearBumpVel = (rearAvgY - G._prevRearGroundY) / safeDt;
  G._prevAvgGroundY = avgWheelGroundY;
  G._prevFrontGroundY = frontAvgY;
  G._prevRearGroundY = rearAvgY;

  const longAccel = Math.max(-18, Math.min(18, (G.speed - prevSpeed) / safeDt));
  const latAccel = Math.max(-16, Math.min(16, G.speed * G.steerAngle * 1.48));

  const targetPitch = Math.max(-0.075, Math.min(0.075, longAccel * 0.0042));
  const targetRoll = Math.max(-0.085, Math.min(0.085, -latAccel * 0.0052));
  const targetBounce = 0;

  // Impulso suave de absorção da suspensão quando o eixo sobe no quebra-mola
  const bumpPitchImpulse = Math.max(-1.4, Math.min(1.4, (frontBumpVel - rearBumpVel) * 0.065));
  const bumpBounceImpulse = Math.max(-0.7, Math.min(0.7, -groundVelY * 0.11));

  const pitchStiffness = 42.0;
  const pitchDamping = 8.2;
  G.suspPitchVel += ((targetPitch - G.suspPitch) * pitchStiffness - G.suspPitchVel * pitchDamping + bumpPitchImpulse) * safeDt;
  G.suspPitch = Math.max(-0.10, Math.min(0.10, G.suspPitch + G.suspPitchVel * safeDt));

  const rollStiffness = 46.0;
  const rollDamping = 8.6;
  G.suspRollVel += ((targetRoll - G.suspRoll) * rollStiffness - G.suspRollVel * rollDamping) * safeDt;
  G.suspRoll = Math.max(-0.11, Math.min(0.11, G.suspRoll + G.suspRollVel * safeDt));

  const bounceStiffness = 52.0;
  const bounceDamping = 9.0;
  G.suspBounceVel += ((targetBounce - G.suspBounce) * bounceStiffness - G.suspBounceVel * bounceDamping + bumpBounceImpulse) * safeDt;
  G.suspBounce = Math.max(-0.06, Math.min(0.06, G.suspBounce + G.suspBounceVel * safeDt));

  const engineIdleShake = engineOn ? Math.sin(performance.now() * 0.048) * (0.0016 + (G.rpm / 6500) * 0.0012) : 0;

  // Posiciona o chassi base exatamente apoiado no solo médio dos 4 pneus (sem afundar no quebra-mola)
  const safeGroundY = Number.isFinite(avgWheelGroundY) ? avgWheelGroundY : (car.position.y || 0);
  car.position.y = safeGroundY;

  // Aplica a inclinação do terreno no chassi e o molejo na carroceria
  car.rotation.x = roadPitchAngle;
  car.rotation.z = roadRollAngle;

  // Roda primeiro o visual padrão (portas, faróis, ponteiros, macaco) e DEPOIS soma o molejo da suspensão
  // para que updateCarVisuals não apague a suspensão nem a altura individual das rodas
  if (typeof G.updateCarVisuals === 'function') {
    G.updateCarVisuals(safeDt);
  }

  if (G.carSprungGroup) {
    G.carSprungGroup.rotation.x += G.suspPitch;
    G.carSprungGroup.rotation.z += G.suspRoll;
    G.carSprungGroup.position.y += G.suspBounce + engineIdleShake;
  } else {
    car.rotation.x += G.suspPitch;
    car.rotation.z += G.suspRoll;
    car.position.y += G.suspBounce + engineIdleShake;
  }

  // ==================== ATUALIZAÇÃO VISUAL E CURSO INDIVIDUAL DAS 4 RODAS ====================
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

      // Alinha cada pneu exatamente em cima da superfície daquele canto (baseY = 0.26 = raio do pneu)
      const rootObj = w.steerPivot || w.group || w.mesh;
      if (rootObj) {
        const baseY = typeof w.baseY === 'number' ? w.baseY : wheelRadius;
        const cornerKey = w.corner || (w.id ? w.id.replace('wheel', '') : null);
        const cornerGround = cornerKey && Number.isFinite(wheelGroundMap[cornerKey])
          ? wheelGroundMap[cornerKey]
          : safeGroundY;

        // Altura local esperada do centro da roda no plano inclinado do carro
        const localZ = w.isFront ? frontAxleZ : rearAxleZ;
        const localX = (cornerKey === 'FL' || cornerKey === 'RL') ? wheelHalfTrack : -wheelHalfTrack;
        const planeOffsetY = -localZ * Math.sin(roadPitchAngle) + localX * Math.sin(roadRollAngle);
        const targetLocalWheelY = baseY + (cornerGround - safeGroundY - planeOffsetY);

        rootObj.position.y = Math.max(baseY - 0.12, Math.min(baseY + 0.28, targetLocalWheelY));
      }
    });
  }
};
