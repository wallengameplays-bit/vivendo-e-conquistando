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
  const maxRpm = G.turboInstalled ? 7200 : 6500;
  if (G.ignition >= 2) {
    const targetTemp = G.coolant > 35 ? 90 + (Math.min(G.rpm, maxRpm) / maxRpm) * 14 : 122;
    G.engineTemp += (targetTemp - G.engineTemp) * Math.min(1, dt * 0.25);
    G.battery = Math.min(14.4, (G.battery || 12.6) + dt * 0.08);
    G.oilPressure = (G.engineOil / 100) * (1.2 + (Math.min(G.rpm, maxRpm) / maxRpm) * 3.4);
  } else {
    G.engineTemp += (28 - G.engineTemp) * Math.min(1, dt * 0.08);
    G.oilPressure = 0;
  }

  // ==================== DIREÇÃO PROGRESSIVA E MANSA EM ALTA VELOCIDADE ====================
  const speedAbs = Math.abs(G.speed || 0);
  const speedRatio = Math.min(1, speedAbs / 44.5); // Baseado em ~160 km/h (44.4 m/s)
  const maxSteer = 0.44 * (1 - speedRatio * 0.62);

  let steerInput = 0;
  if (G.mode === 'drive') {
    if (G.input.left) steerInput += 1;
    if (G.input.right) steerInput -= 1;
  }

  const steerSpeed = steerInput !== 0 ? (1.35 - speedRatio * 0.45) : 2.8;
  const targetSteer = steerInput * maxSteer;
  G.steerAngle += (targetSteer - G.steerAngle) * Math.min(1, dt * steerSpeed * 2.4);

  // ==================== CÂMBIO MANUAL REALISTA, TORQUE E INÉRCIA ====================
  const hasTurbo = !!G.turboInstalled;
  const turboMult = hasTurbo ? 1.34 : 1.0;

  // Relação mecânica das 5 marchas + Ré do Barão 76
  const gearRatios = {
    R: -3.55,
    N: 0,
    1: 3.65,
    2: 2.18,
    3: 1.48,
    4: 1.10,
    5: 0.86
  };

  // Velocidades máximas reais por marcha em m/s (1 m/s = 3.6 km/h)
  // Sem turbo: 1ª ~42 km/h | 2ª ~74 km/h | 3ª ~108 km/h | 4ª ~138 km/h | 5ª ~160 km/h (44.5 m/s)
  const baseMaxSpeedByGear = {
    R: 11.5, // ~41 km/h de ré
    N: 60.0, // Livre em descida no ponto morto
    1: 11.7, // ~42 km/h
    2: 20.6, // ~74 km/h
    3: 30.0, // ~108 km/h
    4: 38.4, // ~138 km/h
    5: 44.5  // ~160 km/h (velocidade final aspirado)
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

  // Gravidade real em subidas e descidas
  const gravityForce = -Math.sin(roadPitch) * 14.5;
  let accelForce = 0;

  if (G.ignition >= 2 && hasWheels) {
    const gas = G.mode === 'drive' && G.input.gas ? 1 : 0;

    if (G.gear === 'N') {
      // Ponto morto: motor sobe giro livre, mas não traciona as rodas (carro embala solto)
      const targetRpm = 900 + gas * (maxRpm - 900);
      G.rpm += (targetRpm - G.rpm) * Math.min(1, dt * 8);
      accelForce = 0;
    } else if (ratio !== 0) {
      const dir = ratio > 0 ? 1 : -1;
      const gearTop = (baseMaxSpeedByGear[G.gear] || 30) * turboMult;

      // Velocidade alinhada com o sentido da marcha engatada
      const forwardSpeed = G.speed * dir;
      const gearProgress = Math.max(0, forwardSpeed / gearTop);

      // Cálculo de RPM preso mecanicamente à relação da marcha (corta no limite do motor)
      const rawRpm = 900 + gearProgress * (maxRpm - 900);
      const clampedWheelRpm = Math.min(maxRpm, Math.max(850, rawRpm));
      G.rpm += (clampedWheelRpm - G.rpm) * Math.min(1, dt * 12);

      if (gas > 0) {
        G.rpm = Math.max(G.rpm, 1250);

        if (forwardSpeed < gearTop) {
          // Curva de torque realista: forte na saída, suaviza perto do corte de giro
          const rpmNorm = Math.min(1, G.rpm / maxRpm);
          const torqueCurve = 1.08 - 0.32 * Math.pow(rpmNorm, 1.6);

          // Simula turbo enchendo acima de 3.200 RPM quando instalado
          const boost = hasTurbo && G.rpm > 3200
            ? 1.0 + 0.38 * Math.min(1, (G.rpm - 3200) / 2500)
            : 1.0;

          // Se tentar arrancar direto de 4ª ou 5ª parado, o carro sai bem mais fraco (realista)
          const luggingPenalty = (Math.abs(G.gear) >= 3 && forwardSpeed < 6.0) ? 0.42 : 1.0;

          const drivePower =
            8.2 *
            Math.min(2.35, Math.abs(ratio) * 0.68) *
            Math.max(0.35, torqueCurve) *
            boost *
            luggingPenalty;

          // Suaviza nos últimos 4% antes do corte de giro para não dar tranco
          const limiterFade = Math.max(0, Math.min(1, (gearTop - forwardSpeed) / (gearTop * 0.04)));
          accelForce = dir * drivePower * limiterFade;
        } else {
          // Corte de giro (Rev Limiter): impede o carro de passar da velocidade daquela marcha
          const overSpeed = forwardSpeed - gearTop;
          accelForce = -dir * Math.min(12.0, overSpeed * 8.5);
          G.rpm = maxRpm - (Math.sin(performance.now() * 0.045) * 90);
        }

        G.fuel = Math.max(0, G.fuel - dt * (0.042 + (G.rpm / maxRpm) * 0.085));
      } else {
        // Pé fora do acelerador: freio motor leve e natural (mantém o embalo por muito mais tempo)
        const engineBrakeCoeff = 0.022 + Math.abs(ratio) * 0.008;
        accelForce = -G.speed * engineBrakeCoeff;
      }
    }
  } else {
    G.rpm += (0 - G.rpm) * Math.min(1, dt * 5);
  }

  // ==================== FREIOS ====================
  const braking = G.mode === 'drive' && G.input.brake;
  let brakeForce = 0;
  if (braking) {
    const brakeEff = G.brakeFluid > 15 ? 22.0 : 8.5;
    if (Math.abs(G.speed) > 0.15) {
      brakeForce = -Math.sign(G.speed) * brakeEff;
    } else {
      G.speed = 0;
    }
  }

  // ==================== RESISTÊNCIA DO AR E INÉRCIA DE ROLAGEM ====================
  // Atrito bem suave para o carro deslizar na pista ao soltar o acelerador
  const rollingResistance = -G.speed * 0.016;
  const aeroDrag = -G.speed * Math.abs(G.speed) * 0.0014;
  const totalDrag = rollingResistance + aeroDrag;

  if (hasWheels && !G.jackCorner) {
    G.speed += (accelForce + gravityForce + brakeForce + totalDrag) * dt;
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
