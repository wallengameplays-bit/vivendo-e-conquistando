window.GamePhysics = function (G) {
  const playerPos = G.player.position;
  let playerVelY = 0;
  let playerGrounded = true;

  function circleIntersectsRect(cx, cz, r, box) {
    const closestX = Math.max(box.minX, Math.min(cx, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(cz, box.maxZ));
    const dx = cx - closestX;
    const dz = cz - closestZ;
    return (dx * dx + dz * dz) < (r * r);
  }

  function resolveCollisions(pos, radius) {
    for (let i = 0; i < G.colliders.length; i++) {
      const b = G.colliders[i];
      if (circleIntersectsRect(pos.x, pos.z, radius, b)) {
        const leftPen = Math.abs((pos.x + radius) - b.minX);
        const rightPen = Math.abs(b.maxX - (pos.x - radius));
        const topPen = Math.abs((pos.z + radius) - b.minZ);
        const botPen = Math.abs(b.maxZ - (pos.z - radius));
        const minPen = Math.min(leftPen, rightPen, topPen, botPen);
        if (minPen === leftPen) pos.x = b.minX - radius;
        else if (minPen === rightPen) pos.x = b.maxX + radius;
        else if (minPen === topPen) pos.z = b.minZ - radius;
        else pos.z = b.maxZ + radius;
      }
    }
  }

  function updateEngineSimulation(dt) {
    const p = G.parts;
    const engineReady = p.block.installed && p.cylinderHead.installed && p.alternator.installed &&
                        p.starter.installed && p.radiator.installed && p.battery.installed;

    if (G.ignition >= 1 && p.battery.installed) {
      G.batteryVoltage = Math.max(10.5, 12.6 - (G.headlights ? 0.4 : 0.1));
    } else {
      G.batteryVoltage = 12.6;
    }

    if (G.ignition === 2) {
      G.crankTimer += dt;
      if (G.crankTimer > 0.45) {
        G.ignition = 1;
        if (engineReady && G.fuel > 1.0 && !G.engineOverheated) {
          G.engineRunning = true;
          G.oilPressure = 3.2;
          if (G.audio) G.audio.playStarter(true);
          G.notify('Motor em funcionamento!');
        } else {
          if (G.audio) G.audio.playStarter(false);
          if (!engineReady) G.notify('Faltam pecas essenciais no motor!');
          else if (G.fuel <= 1.0) G.notify('Tanque vazio! Abasteca no posto.');
          else if (G.engineOverheated) G.notify('Motor superaquecido! Aguarde esfriar.');
        }
      }
    }

    if (G.engineRunning) {
      if (!engineReady || G.fuel <= 0.1 || G.ignition === 0) {
        G.engineRunning = false;
        G.notify('Motor desligado.');
      } else {
        const throttle = G.mode === 'driving' ? G.controls.throttle : 0;
        const gearRatios = { 'R': -3.4, 'N': 0, '1': 3.5, '2': 2.1, '3': 1.4, '4': 1.05, '5': 0.82 };
        const ratio = Math.abs(gearRatios[G.gear] || 0);

        let targetRpm = 900 + throttle * 5200;
        if (G.gear !== 'N' && ratio > 0) {
          const wheelRpm = Math.abs(G.speed) * 145 * ratio;
          targetRpm = Math.max(850, Math.max(wheelRpm, 900 + throttle * 4600));
        }

        G.rpm += (targetRpm - G.rpm) * Math.min(1, dt * 7.5);
        G.rpm = Math.min(6800, Math.max(0, G.rpm));

        G.batteryVoltage = 14.1 - (G.headlights ? 0.2 : 0);
        G.oilPressure = 1.6 + (G.rpm / 6500) * 3.1;

        const coolFactor = G.coolantLevel > 20 ? 1.0 : 2.3;
        const heatGain = (0.35 + (G.rpm / 6500) * 1.65) * coolFactor;
        const targetTemp = Math.min(126, 86 + (G.rpm / 6500) * 24 + (100 - G.coolantLevel) * 0.22);
        G.engineTemp += (targetTemp - G.engineTemp) * Math.min(1, dt * 0.16 * heatGain);

        if (G.engineTemp >= 122 && !G.engineOverheated) {
          G.engineOverheated = true;
          G.engineRunning = false;
          G.ignition = 1;
          G.notify('ALERTA: Motor ferveu! Verifique o liquido de arrefecimento.');
        }

        const burn = (0.012 + (G.rpm / 6500) * 0.045 + throttle * 0.03) * dt;
        G.fuel = Math.max(0, G.fuel - burn);
      }
    } else {
      G.rpm += (0 - G.rpm) * Math.min(1, dt * 6);
      G.oilPressure += (0 - G.oilPressure) * Math.min(1, dt * 5);
      G.engineTemp += (28 - G.engineTemp) * Math.min(1, dt * 0.05);
      if (G.engineTemp < 95) G.engineOverheated = false;
    }
  }

  function updateWalking(dt) {
    const yaw = G.cameraState.yaw;
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

    const move = new THREE.Vector3();
    move.addScaledVector(forward, -G.controls.moveY);
    move.addScaledVector(right, G.controls.moveX);

    if (move.lengthSq() > 0.001) {
      move.normalize();
      const speed = 4.4;
      playerPos.x += move.x * speed * dt;
      playerPos.z += move.z * speed * dt;
    }

    const groundY = G.getTerrainHeight(playerPos.x, playerPos.z);

    if (G.controls.jump && playerGrounded) {
      playerVelY = 5.4;
      playerGrounded = false;
      G.controls.jump = false;
    }

    playerVelY -= 14.5 * dt;
    playerPos.y += playerVelY * dt;

    if (playerPos.y <= groundY) {
      playerPos.y = groundY;
      playerVelY = 0;
      playerGrounded = true;
    }

    resolveCollisions(playerPos, 0.42);
    G.player.yaw = yaw;
    G.player.pitch = G.cameraState.pitch;
  }

  function updateDriving(dt) {
    const car = G.car;
    const allWheelsOk = G.parts.wheelFL.installed && G.parts.wheelFR.installed &&
                        G.parts.wheelRL.installed && G.parts.wheelRR.installed;

    const targetSteer = -G.controls.steer * 0.42;
    G.steerAngle += (targetSteer - G.steerAngle) * Math.min(1, dt * 9);

    const gearMaxSpeed = { 'R': -10, 'N': 0, '1': 11, '2': 20, '3': 31, '4': 43, '5': 56 };
    const gearForce = { 'R': -13.5, 'N': 0, '1': 16.5, '2': 12.2, '3': 9.2, '4': 7.0, '5': 5.4 };

    let accel = 0;
    const prevSpeed = G.speed;

    if (G.engineRunning && allWheelsOk && !G.jackActive) {
      const th = G.controls.throttle;
      if (th > 0 && G.gear !== 'N') {
        const maxS = gearMaxSpeed[G.gear];
        const f = gearForce[G.gear];
        if (G.gear === 'R') {
          if (G.speed > maxS) accel = f * th;
        } else {
          if (G.speed < maxS) accel = f * th;
        }
      }
    }

    const brakeEff = (G.brakeFluidLevel > 15 ? 1.0 : 0.35);
    if (G.controls.brake > 0) {
      const decel = 23 * brakeEff * G.controls.brake * dt;
      if (Math.abs(G.speed) <= decel) G.speed = 0;
      else G.speed -= Math.sign(G.speed) * decel;
    }

    const drag = -G.speed * 0.36 - Math.sign(G.speed) * 0.45;
    G.speed += (accel + drag) * dt;

    if (!allWheelsOk || G.jackActive) G.speed *= 0.85;

    const fwdX = Math.sin(car.rotation.y);
    const fwdZ = Math.cos(car.rotation.y);

    if (Math.abs(G.speed) > 0.05) {
      const turnRate = (G.speed / 2.62) * Math.tan(G.steerAngle);
      car.rotation.y += turnRate * dt;
    }

    const moveDist = G.speed * dt;
    car.position.x += Math.sin(car.rotation.y) * moveDist;
    car.position.z += Math.cos(car.rotation.y) * moveDist;
    G.odometer += Math.abs(moveDist) / 1000;

    // ==================== LEITURA INDEPENDENTE DOS EIXOS DIANTEIRO E TRASEIRO ====================
    // O pneu dianteiro sobe na lombada antes do centro do carro, evitando que o pneu afunde no quebra-molas
    const axleHalfDist = 1.32;
    const frontX = car.position.x + Math.sin(car.rotation.y) * axleHalfDist;
    const frontZ = car.position.z + Math.cos(car.rotation.y) * axleHalfDist;
    const rearX = car.position.x - Math.sin(car.rotation.y) * axleHalfDist;
    const rearZ = car.position.z - Math.cos(car.rotation.y) * axleHalfDist;

    const frontGroundY = G.getTerrainHeight(frontX, frontZ);
    const rearGroundY = G.getTerrainHeight(rearX, rearZ);
    const centerGroundY = (frontGroundY + rearGroundY) * 0.5;
    const terrainPitch = Math.atan2(rearGroundY - frontGroundY, axleHalfDist * 2);

    const prevGroundY = car.userData.prevGroundY !== undefined ? car.userData.prevGroundY : centerGroundY;
    const groundDelta = centerGroundY - prevGroundY;
    car.userData.prevGroundY = centerGroundY;

    // ==================== SUSPENSAO FIRME E REALISTA ====================
    const susp = G.suspension;
    const longAccel = (G.speed - prevSpeed) / Math.max(0.005, dt);
    const latAccel = G.speed * G.steerAngle * 2.1;

    // Molas firmes (stiffness alto) e amortecedores rapidos (damping firme) sem balancar igual barco
    const targetPitch = THREE.MathUtils.clamp(-longAccel * 0.0014, -0.018, 0.018);
    susp.pitchVel += (targetPitch - susp.pitch) * 72 * dt;
    susp.pitchVel *= Math.exp(-13.5 * dt);
    susp.pitch += susp.pitchVel * dt;

    const targetRoll = THREE.MathUtils.clamp(latAccel * 0.0022, -0.024, 0.024);
    susp.rollVel += (targetRoll - susp.roll) * 68 * dt;
    susp.rollVel *= Math.exp(-13.0 * dt);
    susp.roll += susp.rollVel * dt;

    if (Math.abs(groundDelta) > 0.003) {
      susp.bounceVel -= groundDelta * 4.5;
    }
    susp.bounceVel += (0 - susp.bounce) * 85 * dt;
    susp.bounceVel *= Math.exp(-14.0 * dt);
    susp.bounce = THREE.MathUtils.clamp(susp.bounce + susp.bounceVel * dt, -0.04, 0.04);

    const jackLift = G.jackActive ? 0.24 : 0;
    car.position.y = centerGroundY + jackLift + susp.bounce;
    car.rotation.x = terrainPitch + susp.pitch;
    car.rotation.z = susp.roll;

    const beforeX = car.position.x;
    const beforeZ = car.position.z;
    resolveCollisions(car.position, 1.38);
    if (Math.hypot(car.position.x - beforeX, car.position.z - beforeZ) > 0.01) {
      G.speed *= -0.25;
    }

    if (G.carBodyGroup) {
      G.carBodyGroup.position.y = susp.bounce * 0.55;
      G.carBodyGroup.rotation.x = susp.pitch * 0.7;
      G.carBodyGroup.rotation.z = susp.roll * 0.75;
    }
  }

  G.updatePhysics = function (dt) {
    updateEngineSimulation(dt);
    if (G.mode === 'walking') {
      updateWalking(dt);
    } else {
      updateDriving(dt);
    }
  };
};
            
