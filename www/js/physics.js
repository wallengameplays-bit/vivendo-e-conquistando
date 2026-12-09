window.updateCarPhysics = function (dt) {
  const G = window.Game;
  const car = G.carGroup;
  if (!car) return;

  const canRun =
    G.assembly.engine &&
    G.assembly.radiator &&
    G.assembly.battery &&
    G.assembly.alternator &&
    G.fuel > 0.5 &&
    G.battery > 10.2 &&
    G.coolant > 5;

  if (G.ignition && !canRun) {
    G.ignition = false;
  }

  // ==================== TEMPERATURA, ÓLEO E BATERIA ====================
  if (G.ignition) {
    const targetTemp = G.coolant > 35 ? 90 + (G.rpm / 6500) * 12 : 122;
    G.engineTemp += (targetTemp - G.engineTemp) * Math.min(1, dt * 0.25);
    G.battery = Math.min(14.4, G.battery + dt * 0.08);
    G.oilPressure = (G.engineOil / 100) * (1.2 + (G.rpm / 6500) * 3.4);
  } else {
    G.engineTemp += (28 - G.engineTemp) * Math.min(1, dt * 0.08);
    G.oilPressure = 0;
  }

  // ==================== DIREÇÃO PROGRESSIVA E MANSA EM ALTA VELOCIDADE ====================
  const speedAbs = Math.abs(G.speed || 0);
  const speedRatio = Math.min(1, speedAbs / 34); // 0 parado -> 1 a ~122 km/h
  const maxSteer = 0.44 * (1 - speedRatio * 0.62); // Reduz ângulo máximo em alta velocidade

  let steerInput = 0;
  if (G.mode === 'drive') {
    if (G.input.left) steerInput += 1;
    if (G.input.right) steerInput -= 1;
  }

  // Curva suave: responde devagar no primeiro instante de toque para ajustes finos na pista
  const steerSpeed = steerInput !== 0 ? (1.35 - speedRatio * 0.45) : 2.8;
  const targetSteer = steerInput * maxSteer;
  G.steerAngle += (targetSteer - G.steerAngle) * Math.min(1, dt * steerSpeed * 2.4);

  if (G.wheelFLPivot) G.wheelFLPivot.rotation.y = G.steerAngle;
  if (G.wheelFRPivot) G.wheelFRPivot.rotation.y = G.steerAngle;

  // ==================== MARCHAS, TORQUE E INÉRCIA (CARRO SOLTO) ====================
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
    5: 47.0 // ~169 km/h de final
  };

  const ratio = gearRatios[G.gear] || 0;
  const hasWheels = G.assembly.wheelFL && G.assembly.wheelFR && G.assembly.wheelRL && G.assembly.wheelRR;

  // Calcula inclinação longitudinal do terreno sob o carro
  const fwdX = Math.sin(car.rotation.y);
  const fwdZ = Math.cos(car.rotation.y);
  const hFront = G.getTerrainHeight ? G.getTerrainHeight(car.position.x + fwdX * 1.3, car.position.z + fwdZ * 1.3) : 0;
  const hBack = G.getTerrainHeight ? G.getTerrainHeight(car.position.x - fwdX * 1.3, car.position.z - fwdZ * 1.3) : 0;
  const roadPitch = Math.atan2(hFront - hBack, 2.6);

  // Gravidade real na ladeira: negativo quando sobe (segura), positivo quando desce (embala!)
  const gravityForce = -Math.sin(roadPitch) * 19.5;

  let accelForce = 0;

  if (G.ignition && hasWheels) {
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
        // Mais torque para arrancar e subir serra sem ficar amarrado
        const torqueCurve = 1.15 - 0.35 * (speedAbs / gearTop);
        const drivePower = 13.8 * Math.min(2.4, Math.abs(ratio) * 0.72) * Math.max(0.45, torqueCurve);
        accelForce = dir * drivePower;
        G.fuel = Math.max(0, G.fuel - dt * (0.045 + (G.rpm / 6500) * 0.085));
      } else {
        // Freio-motor bem leve ao soltar o acelerador para o carro embalar livremente!
        accelForce = -G.speed * 0.14;
      }
    }
  } else {
    G.rpm += (0 - G.rpm) * Math.min(1, dt * 5);
  }

  // Freio de serviço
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

  // Resistência aerodinâmica e atrito de rolagem reduzidos (carro bem mais solto na reta e na descida)
  const rollingDrag = -G.speed * 0.055 - G.speed * Math.abs(G.speed) * 0.0022;

  if (hasWheels) {
    G.speed += (accelForce + gravityForce + brakeForce + rollingDrag) * dt;
    if (!braking && Math.abs(G.speed) < 0.03 && accelForce === 0 && Math.abs(gravityForce) < 0.35) {
      G.speed = 0;
    }
  } else {
    G.speed = 0;
  }

  // ==================== MOVIMENTO, COLISÃO E ASSENTAMENTO SUAVE NO TERRENO ====================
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

  // Colisão com prédios e obstáculos
  for (let i = 0; i < G.colliders.length; i++) {
    const b = G.colliders[i];
    if (
      car.position.x + 1.05 > b.minX &&
      car.position.x - 1.05 < b.maxX &&
      car.position.z + 1.05 > b.minZ &&
      car.position.z - 1.05 < b.maxZ
    ) {
      car.position.x = prevX;
      car.position.z = prevZ;
      G.speed *= -0.25;
      break;
    }
  }

  // Altura e inclinação suaves sobre a malha ondulada (sem trancos!)
  const centerH = G.getTerrainHeight ? G.getTerrainHeight(car.position.x, car.position.z) : 0;
  const jackLiftOffset = G.jackCorner ? (G.jackLift || 0) * 0.32 : 0;
  car.position.y = centerH + jackLiftOffset;

  const newFwdX = Math.sin(car.rotation.y);
  const newFwdZ = Math.cos(car.rotation.y);
  const hF = G.getTerrainHeight ? G.getTerrainHeight(car.position.x + newFwdX * 1.3, car.position.z + newFwdZ * 1.3) : 0;
  const hB = G.getTerrainHeight ? G.getTerrainHeight(car.position.x - newFwdX * 1.3, car.position.z - newFwdZ * 1.3) : 0;
  const targetPitch = -Math.atan2(hF - hB, 2.6);
  car.rotation.x += (targetPitch - car.rotation.x) * Math.min(1, dt * 14);

  // Giro das rodas
  const wheelSpin = (G.speed * dt) / 0.31;
  if (G.wheelFL) G.wheelFL.rotation.x += wheelSpin;
  if (G.wheelFR) G.wheelFR.rotation.x += wheelSpin;
  if (G.wheelRL) G.wheelRL.rotation.x += wheelSpin;
  if (G.wheelRR) G.wheelRR.rotation.x += wheelSpin;

  if (G.steeringWheelMesh) {
    G.steeringWheelMesh.rotation.z = -G.steerAngle * 7.5;
  }

  // ==================== CONTAGEM CONTÍNUA DE ABASTECIMENTO REALISTA ====================
  if (G.isRefueling) {
    const pump = G.heldPump;
    const usingJerry = !pump && G.holdingItem === 'jerrycan';

    if (!pump && !usingJerry) {
      G.isRefueling = false;
    } else if (!G.parts.fuelDoor.open || G.fuel >= 99.95) {
      G.fuel = Math.min(100, G.fuel);
      G.isRefueling = false;
    } else if (pump) {
      const litersPerSec = 2.4; // ~2.4 litros por segundo (contagem sequencial realista)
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
