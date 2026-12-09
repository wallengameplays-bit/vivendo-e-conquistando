window.updatePlayerAndCamera = function (dt, raycaster) {
  const G = window.Game;
  const cam = G.camera;
  const car = G.carGroup;
  if (!cam || !car) return;

  G.player.pitch = Math.max(-1.25, Math.min(1.25, G.player.pitch || 0));

  if (!G.handWrenchMesh && G.scene) {
    const wg = new THREE.Group();
    const chrome = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
    const gripMat = new THREE.MeshLambertMaterial({ color: 0x16a34a });

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.018, 0.11), gripMat);
    grip.position.z = 0.06;
    wg.add(grip);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.12), chrome);
    shaft.position.z = -0.05;
    wg.add(shaft);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.018, 16), chrome);
    head.position.z = -0.11;
    wg.add(head);

    const selectorLever = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.008, 0.008), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    selectorLever.position.set(0, 0.012, -0.11);
    wg.add(selectorLever);
    G.ratchetLeverMesh = selectorLever;

    G.scene.add(wg);
    G.handWrenchMesh = wg;
  }

  function hitsCar(px, pz) {
    const dx = px - car.position.x;
    const dz = pz - car.position.z;
    const cos = Math.cos(-car.rotation.y);
    const sin = Math.sin(-car.rotation.y);
    const localX = dx * cos - dz * sin;
    const localZ = dx * sin + dz * cos;
    return Math.abs(localX) < 1.05 && Math.abs(localZ) < 2.28;
  }

  function hitsWorldCollider(px, pz, rad) {
    for (let i = 0; i < G.colliders.length; i++) {
      const b = G.colliders[i];
      if (px + rad > b.minX && px - rad < b.maxX && pz + rad > b.minZ && pz - rad < b.maxZ) {
        return b;
      }
    }
    return null;
  }

  if (G.mode === 'walk') {
    if (hitsCar(G.player.x, G.player.z) || hitsWorldCollider(G.player.x, G.player.z, 0.28)) {
      car.updateMatrixWorld(true);
      const candidates = [
        [2.15, -0.25], [1.65, -0.25], [2.15, -1.45], [-2.15, -0.25], [-1.65, -0.25], [0, -2.85], [0, 2.85]
      ];
      for (let c = 0; c < candidates.length; c++) {
        const pt = new THREE.Vector3(candidates[c][0], 0, candidates[c][1]).applyMatrix4(car.matrixWorld);
        if (!hitsCar(pt.x, pt.z) && !hitsWorldCollider(pt.x, pt.z, 0.32)) {
          G.player.x = pt.x;
          G.player.z = pt.z;
          break;
        }
      }
    }

    const moveSpeed = 4.2;
    const sinY = Math.sin(G.player.yaw);
    const cosY = Math.cos(G.player.yaw);

    const forward = -G.input.joyY;
    const strafe = G.input.joyX;

    const dx = (-sinY * forward + cosY * strafe) * moveSpeed * dt;
    const dz = (-cosY * forward - sinY * strafe) * moveSpeed * dt;

    const nextX = G.player.x + dx;
    const nextZ = G.player.z + dz;

    let blockedX = !!hitsWorldCollider(nextX, G.player.z, 0.30);
    let blockedZ = !!hitsWorldCollider(G.player.x, nextZ, 0.30);

    if (hitsCar(nextX, G.player.z)) blockedX = true;
    if (hitsCar(G.player.x, nextZ)) blockedZ = true;

    if (!blockedX) G.player.x = nextX;
    if (!blockedZ) G.player.z = nextZ;

    const baseTerrainY = G.getTerrainHeight ? G.getTerrainHeight(G.player.x, G.player.z) : 0;
    const targetEyeY = baseTerrainY + 1.62;
    G.player.y += (targetEyeY - G.player.y) * Math.min(1, dt * 12);

    cam.position.set(G.player.x, G.player.y, G.player.z);
    cam.up.set(0, 1, 0);
    cam.rotation.order = 'YXZ';
    cam.rotation.y = G.player.yaw;
    cam.rotation.x = G.player.pitch;
    cam.rotation.z = 0;

    const frontX = G.player.x - Math.sin(G.player.yaw) * 0.90;
    const frontZ = G.player.z - Math.cos(G.player.yaw) * 0.90;

    if (G.heldPump) {
      const distPump = Math.hypot(G.player.x - G.heldPump.position.x, G.player.z - G.heldPump.position.z);
      if (distPump > 9.5) {
        G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
        G.heldPump.nozzleGroup.rotation.set(0, 0, 0);
        G.heldPump.syncHose();
        G.heldPump.updatePumpScreen(G.heldPump.litersDispensed, G.heldPump.totalCost, false);
        G.heldPump = null;
      } else {
        cam.updateMatrixWorld(true);
        const nPos = new THREE.Vector3(0.26, -0.22, -0.58).applyMatrix4(cam.matrixWorld);
        G.heldPump.nozzleGroup.position.copy(nPos);
        G.heldPump.nozzleGroup.rotation.set(0, G.player.yaw, 0);
        G.heldPump.syncHose();
      }
    }

    if (G.holdingItem === 'toolbox' && G.toolboxMesh) {
      G.toolboxMesh.position.set(frontX, G.player.y - 0.52, frontZ);
      G.toolboxMesh.rotation.y = G.player.yaw;
    } else if (G.holdingItem === 'jack' && G.jackMesh) {
      const tY = G.getTerrainHeight ? G.getTerrainHeight(frontX, frontZ) : 0;
      G.jackMesh.position.set(frontX, tY, frontZ);
      G.jackMesh.rotation.y = G.player.yaw + Math.PI;

      if (G.cornerDefs && G.onJackSnap) {
        car.updateMatrixWorld(true);
        for (let c = 0; c < G.cornerDefs.length; c++) {
          const cd = G.cornerDefs[c];
          const spotWorld = new THREE.Vector3(cd.x, 0.08, cd.z).applyMatrix4(car.matrixWorld);
          if (Math.hypot(frontX - spotWorld.x, frontZ - spotWorld.z) < 0.58) {
            G.onJackSnap(cd);
            break;
          }
        }
      }
    } else if (G.holdingItem && G.fluidMeshes && G.fluidMeshes[G.holdingItem]) {
      const fb = G.fluidMeshes[G.holdingItem];
      fb.position.set(frontX, G.player.y - 0.48, frontZ);
      fb.rotation.y = G.player.yaw;
    }

    if (G.handWrenchMesh) {
      G.handWrenchMesh.visible = (G.holdingItem === 'wrench');
      if (G.handWrenchMesh.visible) {
        cam.updateMatrixWorld(true);
        const wPos = new THREE.Vector3(0.24, -0.20, -0.46).applyMatrix4(cam.matrixWorld);
        G.handWrenchMesh.position.copy(wPos);
        G.handWrenchMesh.rotation.copy(cam.rotation);
        G.handWrenchMesh.rotateX(0.32);
        G.handWrenchMesh.rotateY(-0.28);
        if (G.ratchetLeverMesh) {
          G.ratchetLeverMesh.rotation.y = G.ratchetTighten ? 0.45 : -0.45;
        }
      }
    }
  } else if (G.handWrenchMesh) {
    G.handWrenchMesh.visible = false;
  }

  // ==================== CAMERAS DO CARRO (TRASEIRA ESTILO GTA SAN ANDREAS SEM TREPIDACAO) ====================
  if (G.mode === 'drive') {
    car.updateMatrixWorld(true);
    if (G.camMode === 0) {
      const headLocal = new THREE.Vector3(0.38, 1.13, -0.25);
      cam.position.copy(headLocal.applyMatrix4(car.matrixWorld));
      cam.up.set(0, 1, 0);
      cam.rotation.order = 'YXZ';
      cam.rotation.y = car.rotation.y + Math.PI + G.player.yaw;
      cam.rotation.x = G.player.pitch - 0.14;
      cam.rotation.z = 0;
    } else if (G.camMode === 4) {
      const smoothDist = 1 - Math.exp(-3.2 * dt);
      const smoothSwing = 1 - Math.exp(-4.5 * dt);
      const smoothCenter = 1 - Math.exp(-1.8 * dt);

      const speedAbs = Math.abs(G.speed || 0);
      const speedNorm = Math.min(1, speedAbs / 38);
      const accelBoost = (G.input.gas && G.gear !== 'N' && G.gear !== 'R') ? 0.48 : (G.input.brake ? -0.40 : 0);
      const targetDist = 5.4 + speedNorm * 2.4 + accelBoost;

      if (G.gtaCamDist === undefined) G.gtaCamDist = 5.4;
      G.gtaCamDist += (targetDist - G.gtaCamDist) * smoothDist;

      const targetSwing = -(G.steerAngle || 0) * Math.min(1.0, speedAbs / 7) * 0.40;
      if (G.gtaCamSwing === undefined) G.gtaCamSwing = 0;
      G.gtaCamSwing += (targetSwing - G.gtaCamSwing) * smoothSwing;

      const idleSec = (performance.now() - (G.lastCamTouchTime || 0)) / 1000;
      if (idleSec > 5.0 && !G.isLookingCam) {
        G.player.yaw += (0 - G.player.yaw) * smoothCenter;
        G.player.pitch += (0 - G.player.pitch) * smoothCenter;
        if (Math.abs(G.player.yaw) < 0.004) G.player.yaw = 0;
        if (Math.abs(G.player.pitch) < 0.004) G.player.pitch = 0;
      }

      const totalAngle = G.player.yaw + G.gtaCamSwing;
      const dist = G.gtaCamDist;
      const camHeight = Math.max(1.15, Math.min(4.8, 2.05 + speedNorm * 0.32 - G.player.pitch * 2.1));
      const offsetLocal = new THREE.Vector3(Math.sin(totalAngle) * dist, camHeight, -Math.cos(totalAngle) * dist);

      cam.position.copy(offsetLocal.applyMatrix4(car.matrixWorld));
      cam.up.set(0, 1, 0);
      const lookAhead = new THREE.Vector3(0, 0.95, 0.9 + speedNorm * 1.0).applyMatrix4(car.matrixWorld);
      cam.lookAt(lookAhead);
    } else {
      let offsetLocal;
      if (G.camMode === 1) {
        const dist = G.extCamDist || 6.8;
        const ang = G.player.yaw;
        const camHeight = Math.max(0.85, Math.min(5.6, 2.55 - G.player.pitch * 2.4));
        offsetLocal = new THREE.Vector3(Math.sin(ang) * dist, camHeight, -Math.cos(ang) * dist);
      } else if (G.camMode === 2) {
        offsetLocal = new THREE.Vector3(3.8, 2.15, 5.8);
      } else {
        offsetLocal = new THREE.Vector3(6.2, 1.95, 0.2);
      }
      cam.position.copy(offsetLocal.applyMatrix4(car.matrixWorld));
      cam.up.set(0, 1, 0);
      cam.lookAt(new THREE.Vector3(0, 0.85, 0.2).applyMatrix4(car.matrixWorld));
    }
  }

  if (G.bolts) {
    for (let i = 0; i < G.bolts.length; i++) {
      G.bolts[i].outline.visible = false;
    }
  }

  const hintEl = document.getElementById('aim-hint');
  if (!hintEl || !raycaster) return;

  const showCrosshair = (G.mode === 'walk' || (G.mode === 'drive' && G.camMode === 0));
  if (!showCrosshair) {
    hintEl.classList.add('hidden');
    G.currentTarget = null;
    return;
  }

  // ==================== DETECCAO DIRETA DE PROXIMIDADE NO POSTO (BOMBA E BOCAL DO TANQUE) ====================
  if (G.mode === 'walk' && G.fuelPumps && G.fuelPumps.length > 0) {
    const lookDirX = -Math.sin(G.player.yaw);
    const lookDirZ = -Math.cos(G.player.yaw);

    // 1. Se esta segurando o bico e chegou perto da traseira esquerda do carro (bocal do tanque)
    if (G.heldPump) {
      car.updateMatrixWorld(true);
      const tankWorld = new THREE.Vector3(0.95, 0.82, -1.65).applyMatrix4(car.matrixWorld);
      const distTank = Math.hypot(G.player.x - tankWorld.x, G.player.z - tankWorld.z);
      if (distTank < 2.2) {
        G.currentTarget = { action: 'refuelCar', label: 'Abastecer Barão 76' };
        if (!G.parts.fuelDoor.open) {
          G.parts.fuelDoor.open = true; // Abre a portinhola automaticamente ao encostar o bico!
        }
        hintEl.textContent = `⛽ Toque: Abastecer 5L de ${G.heldPump.label} (Tanque: ${Math.round(G.fuel)}%)`;
        hintEl.classList.remove('hidden');
        return;
      }
    }

    // 2. Se esta perto de alguma bomba de combustivel olhando para ela
    let nearestPump = null;
    let bestPumpDist = 3.2;
    for (let p = 0; p < G.fuelPumps.length; p++) {
      const pump = G.fuelPumps[p];
      const dxP = pump.position.x - G.player.x;
      const dzP = pump.position.z - G.player.z;
      const distP = Math.hypot(dxP, dzP);
      if (distP < bestPumpDist) {
        const dot = (dxP * lookDirX + dzP * lookDirZ) / Math.max(0.01, distP);
        if (dot > 0.45) {
          bestPumpDist = distP;
          nearestPump = pump;
        }
      }
    }

    if (nearestPump) {
      G.currentTarget = {
        action: 'pumpNozzle',
        pump: nearestPump,
        label: `Pegar bico: ${nearestPump.label}`
      };
      if (G.heldPump && G.heldPump.id === nearestPump.id) {
        hintEl.textContent = `⛽ Toque: Devolver bico de ${nearestPump.label} à bomba`;
      } else {
        hintEl.textContent = `⛽ Toque: Pegar bico de ${nearestPump.label} (R$ ${nearestPump.pricePerLiter.toFixed(2)}/L)`;
      }
      hintEl.classList.remove('hidden');
      return;
    }
  }

  raycaster.setFromCamera(new THREE.Vector2(0, 0), cam);
  const hits = raycaster.intersectObjects(G.interactables, false);

  let found = null;
  for (let i = 0; i < hits.length; i++) {
    if (hits[i].distance > 5.5) break;
    const obj = hits[i].object;
    let visibleChain = true;
    obj.traverseAncestors((a) => { if (!a.visible) visibleChain = false; });
    if (!obj.visible || !visibleChain) continue;
    found = obj;
    break;
  }

  if (found) {
    const u = found.userData;
    if (G.mode === 'drive' && u.action === 'enterDriverSeat') {
      G.currentTarget = null;
      hintEl.classList.add('hidden');
      return;
    }

    G.currentTarget = u;

    if (u.action === 'pumpNozzle') {
      if (G.heldPump && G.heldPump.id === u.pump.id) {
        hintEl.textContent = `⛽ Toque: Devolver bico de ${u.pump.label} à bomba`;
      } else {
        hintEl.textContent = `⛽ Toque: Pegar bico de ${u.pump.label} (R$ ${u.pump.pricePerLiter.toFixed(2)}/L)`;
      }
    } else if (u.action === 'bolt' && G.holdingItem === 'wrench') {
      u.outline.visible = true;
      const modeTxt = G.ratchetTighten ? 'APERTAR (+)' : 'FOLGAR (-)';
      hintEl.textContent = `🔧 Catraca [${modeTxt}] • Parafuso [${u.tightness}/3]: ${u.label}`;
    } else if (u.action === 'bolt') {
      hintEl.textContent = `Parafuso [${u.tightness}/3] — Pegue a Chave Catraca na Maleta`;
    } else if (u.action === 'checkDipstick') {
      const oilPct = Math.round(G.engineOil || 0);
      const status = oilPct <= 5 ? 'SECO!' : oilPct < 40 ? 'MÍNIMO' : oilPct < 80 ? 'MÉDIO' : 'CHEIO';
      hintEl.textContent = `🛢️ Vareta de Óleo: ${status} (${oilPct}%)`;
    } else if (u.action === 'fillCoolant') {
      hintEl.textContent = G.holdingItem === 'coolantBottle'
        ? `Toque: Encher Água/Aditivo (Atual: ${Math.round(G.coolant)}%)`
        : `Reservatório Água/Aditivo: ${Math.round(G.coolant)}% (Segure para Remover)`;
    } else if (u.action === 'fillEngineOil') {
      hintEl.textContent = G.holdingItem === 'oilBottle'
        ? `Toque: Colocar Óleo no Motor (Atual: ${Math.round(G.engineOil)}%)`
        : `Tampa de Óleo do Motor (Atual: ${Math.round(G.engineOil)}%)`;
    } else if (u.action === 'fillBrakeFluid') {
      hintEl.textContent = G.holdingItem === 'brakeBottle'
        ? `Toque: Colocar Fluido de Freio (Atual: ${Math.round(G.brakeFluid)}%)`
        : `Reservatório Freio: ${Math.round(G.brakeFluid)}% (Segure para Remover)`;
    } else if (u.action === 'refuelCar') {
      if (!G.parts.fuelDoor.open) {
        hintEl.textContent = 'Abra a portinhola do tanque primeiro';
      } else if (G.heldPump) {
        hintEl.textContent = `⛽ Toque: Abastecer 5L de ${G.heldPump.label} (Tanque: ${Math.round(G.fuel)}%)`;
      } else if (G.holdingItem === 'jerrycan') {
        hintEl.textContent = `⛽ Toque: Abastecer Barão 76 (Tanque: ${Math.round(G.fuel)}% | Galão: ${Math.round(G.jerrycanFuel)}%)`;
      } else {
        hintEl.textContent = `⛽ Tanque: ${Math.round(G.fuel)}% (Pegue o bico da bomba ou o galão vermelho)`;
      }
    } else if (u.action === 'enterDriverSeat') {
      const doorOpenOrMissing = !G.assembly.doorL || G.parts.doorL.open;
      hintEl.textContent = doorOpenOrMissing ? 'Toque: Entrar no Carro' : 'Abra a Porta Esquerda para Entrar';
    } else if (u.action === 'jackBody') {
      if (G.jackCorner) {
        hintEl.textContent = G.jackLift > 0.5 ? 'Abaixe no cabo antes de destravar o macaco' : 'Toque: Destravar Macaco do Carro';
      } else {
        hintEl.textContent = 'Toque: Guiar Macaco Jacaré no Chão';
      }
    } else if (u.action === 'jackPump') {
      if (G.jackCorner) {
        hintEl.textContent = G.jackLift > 0.5 ? 'Toque: Abaixar Carro' : 'Toque: Bombear Cabo (Levantar Canto)';
      } else {
        hintEl.textContent = 'Encoste o macaco na marcação azul do carro primeiro';
      }
    } else if (u.action === 'detachPart' || G.parts[u.action]) {
      const boltsOfPart = G.bolts.filter((b) => b.partId === u.partId);
      const anyTight = boltsOfPart.some((b) => b.tightness > 0);
      if (!anyTight && G.holdingItem === null) {
        hintEl.textContent = 'Toque: ' + u.label + ' (Segure para Remover Peça)';
      } else {
        hintEl.textContent = 'Toque: ' + u.label;
      }
    } else {
      hintEl.textContent = 'Toque: ' + u.label;
    }
    hintEl.classList.remove('hidden');
  } else {
    if (G.mode === 'drive' && G.camMode === 0) {
      const doorOpenOrMissing = !G.assembly.doorL || G.parts.doorL.open;
      const lookingOutLeft = Math.sin(G.player.yaw) > 0.45;
      if (doorOpenOrMissing && lookingOutLeft) {
        G.currentTarget = { action: 'exitCar', label: 'Sair do Carro' };
        hintEl.textContent = 'Toque: Sair do Carro';
        hintEl.classList.remove('hidden');
        return;
      }
    }
    G.currentTarget = null;
    hintEl.classList.add('hidden');
  }
};
