window.updatePlayerAndCamera = function (dt, raycaster) {
  const G = window.Game;
  const cam = G.camera;
  const car = G.carGroup;
  if (!cam || !car) return;

  G.player.pitch = Math.max(-1.25, Math.min(1.25, G.player.pitch || 0));

  // ==================== ENTRAR E SAIR DO BARÃO 76 / MOTOCA 99 ====================
  G.enterCar = function () {
    if (!car) return;
    G.mode = 'drive';
    G.activeVehicle = 'car';
    G.camMode = 0;
    G.player.yaw = 0;
    G.player.pitch = 0;
    G.isRefueling = false;
    G.refuelingTarget = null;
    if (G.heldPump) {
      G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
      G.heldPump.nozzleGroup.rotation.set(0, 0, 0);
      if (typeof G.heldPump.syncHose === 'function') G.heldPump.syncHose();
      G.heldPump.updatePumpScreen(G.heldPump.litersDispensed || 0, G.heldPump.totalCost || 0, false);
      G.heldPump = null;
    }
    if (G.holdingItem && G.holdingItem !== 'wrench') {
      G.holdingItem = null;
    }
    if (typeof G.syncAssemblyVisuals === 'function') G.syncAssemblyVisuals();
  };

  G.enterMoto = function () {
    if (!G.motoGroup) return;
    G.mode = 'drive';
    G.activeVehicle = 'moto';
    G.camMode = 4;
    G.extCamDist = 2.4;
    G.player.yaw = 0;
    G.player.pitch = 0;
    G.isRefueling = false;
    G.refuelingTarget = null;
    if (typeof G.motoFuel !== 'number') G.motoFuel = 100;
    if (typeof G.motoOdometer !== 'number') G.motoOdometer = 0;
    if (typeof G.motoIgnition !== 'boolean') G.motoIgnition = true;
    if (window.GameMoto && typeof window.GameMoto.ensureTitanDashboard === 'function') {
      window.GameMoto.ensureTitanDashboard();
    }
    if (G.heldPump) {
      G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
      G.heldPump.nozzleGroup.rotation.set(0, 0, 0);
      if (typeof G.heldPump.syncHose === 'function') G.heldPump.syncHose();
      G.heldPump.updatePumpScreen(G.heldPump.litersDispensed || 0, G.heldPump.totalCost || 0, false);
      G.heldPump = null;
    }
    if (G.holdingItem && G.holdingItem !== 'wrench') {
      G.holdingItem = null;
    }
  };

  G.exitVehicle = function () {
    const isMoto = G.activeVehicle === 'moto' && G.motoGroup;
    const veh = isMoto ? G.motoGroup : car;
    if (!veh) return;

    if (isMoto && G.motoGroup) {
      G.motoGroup.rotation.x = 0;
      G.motoGroup.rotation.z = 0;
      G.motoWheelieAngle = 0;
      G.motoWheelieHold = 0;
    }

    veh.updateMatrixWorld(true);
    const exitCandidates = isMoto
      ? [
          [0.95, 0.0],
          [-0.95, 0.0],
          [0, -1.25],
          [0, 1.25]
        ]
      : [
          [1.55, -0.10],
          [1.85, -0.35],
          [-1.55, -0.10],
          [0, -2.65]
        ];

    let chosen = null;
    for (let i = 0; i < exitCandidates.length; i++) {
      const pt = new THREE.Vector3(exitCandidates[i][0], 0, exitCandidates[i][1]).applyMatrix4(veh.matrixWorld);
      if (!hitsWorldCollider(pt.x, pt.z, 0.30)) {
        chosen = pt;
        break;
      }
    }
    if (!chosen) {
      chosen = new THREE.Vector3(isMoto ? 0.95 : 1.65, 0, -0.15).applyMatrix4(veh.matrixWorld);
    }

    G.mode = 'walk';
    G.activeVehicle = null;
    G.input.gas = false;
    G.input.brake = false;
    G.input.left = false;
    G.input.right = false;
    G.input.wheelie = false;
    G.input.grau = false;
    G.player.x = chosen.x;
    G.player.z = chosen.z;
    const groundY = G.getSurfaceY
      ? G.getSurfaceY(chosen.x, chosen.z, veh.position.y)
      : (G.getTerrainHeight ? G.getTerrainHeight(chosen.x, chosen.z) : 0);
    G.player.y = (Number.isFinite(groundY) ? groundY : veh.position.y) + 1.62;
    G.player.yaw = Math.atan2(chosen.x - veh.position.x, chosen.z - veh.position.z);
    G.player.pitch = -0.08;
  };

  G.getDetachBlockReason = function (partId) {
    const a = G.assembly || {};
    if (partId === 'alternator') {
      if (a.belt) return 'Remova a Correia do Alternador antes de tirar o Alternador';
    }
    if (partId === 'crankshaft') {
      if (a.belt) return 'Remova a Correia do Alternador antes de tirar o Virabrequim';
      if (a.oilPan) return 'Remova o Cárter antes de tirar o Virabrequim';
    }
    if (partId && partId.startsWith('piston')) {
      if (a.head && a.oilPan) return 'Remova o Cabeçote ou o Cárter antes de tirar o Pistão';
    }
    if (partId === 'head') {
      if (a.valveCover) return 'Remova a Tampa de Válvulas antes do Cabeçote';
      if (a.carburetor) return 'Remova o Carburador antes do Cabeçote';
    }
    if (partId === 'block') {
      const attachedSub = [
        'crankshaft', 'piston1', 'piston2', 'piston3', 'piston4',
        'oilPan', 'head', 'valveCover', 'alternator', 'belt', 'carburetor', 'starter'
      ].filter((id) => a[id]);
      if (attachedSub.length > 0 && !G.hoistEngineAttached) {
        return null;
      }
    }
    return null;
  };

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
    const insideFootprint = Math.abs(localX) < 1.05 && Math.abs(localZ) < 2.28;
    if (!insideFootprint) return false;

    const eyeH = G.player.crouching ? 0.95 : 1.62;
    const playerFeetY = (G.player.y || eyeH) - eyeH;
    const floorAtPt = G.getSurfaceY
      ? G.getSurfaceY(px, pz, G.player.y)
      : (G.getTerrainHeight ? G.getTerrainHeight(px, pz) : 0);
    const carUnderbodyY = (car.position.y || 0) + 0.35;
    // Só permite passar por baixo do carro se o jogador realmente estiver dentro da vala
    if (playerFeetY < -0.25 && Number.isFinite(floorAtPt) && floorAtPt < carUnderbodyY - 0.15) {
      return false;
    }

    return true;
  }

  function hitsWorldCollider(px, pz, rad) {
    for (let i = 0; i < (G.colliders || []).length; i++) {
      const b = G.colliders[i];
      if (px + rad > b.minX && px - rad < b.maxX && pz + rad > b.minZ && pz - rad < b.maxZ) {
        return b;
      }
    }

    // Bloqueia paredes internas do fosso quando o jogador está abaixo do nível do piso (sai apenas pela escada frontal)
    const playerFeetY = G.player ? (G.player.y - (G.player.crouching ? 0.95 : 1.62)) : 0;
    if (G.player && playerFeetY < -0.14 && G.player.onGround !== false) {
      const pitMinX = 4.58;
      const pitMaxX = 5.82;
      const pitMinZ = -43.35;
      const pitMaxZ = -36.55;
      const inPitZ = pz + rad > pitMinZ && pz - rad < pitMaxZ;
      if (inPitZ) {
        if (px - rad < pitMinX) {
          return { minX: pitMinX - 0.5, maxX: pitMinX, minZ: pitMinZ, maxZ: pitMaxZ };
        }
        if (px + rad > pitMaxX) {
          return { minX: pitMaxX, maxX: pitMaxX + 0.5, minZ: pitMinZ, maxZ: pitMaxZ };
        }
      }
      if (pz - rad < pitMinZ && px + rad > pitMinX && px - rad < pitMaxX) {
        return { minX: pitMinX, maxX: pitMaxX, minZ: pitMinZ - 0.5, maxZ: pitMinZ };
      }
    }

    return null;
  }

  function resolveLocalDepenetration(rad) {
    const b = hitsWorldCollider(G.player.x, G.player.z, rad);
    if (!b) return;
    const penLeft = (G.player.x + rad) - b.minX;
    const penRight = b.maxX - (G.player.x - rad);
    const penTop = (G.player.z + rad) - b.minZ;
    const penBottom = b.maxZ - (G.player.z - rad);
    const minPen = Math.min(penLeft, penRight, penTop, penBottom);

    if (minPen === penLeft) G.player.x = b.minX - rad - 0.01;
    else if (minPen === penRight) G.player.x = b.maxX + rad + 0.01;
    else if (minPen === penTop) G.player.z = b.minZ - rad - 0.01;
    else G.player.z = b.maxZ + rad + 0.01;
  }

  function smoothMoveObject(mesh, targetX, targetY, targetZ, targetRotY, speed) {
    if (!mesh) return;
    const factor = 1 - Math.exp(-speed * dt);
    mesh.position.x += (targetX - mesh.position.x) * factor;
    mesh.position.y += (targetY - mesh.position.y) * factor;
    mesh.position.z += (targetZ - mesh.position.z) * factor;
    if (typeof targetRotY === 'number') {
      mesh.rotation.y += (targetRotY - mesh.rotation.y) * factor;
    }
  }

  if (G.mode === 'walk') {
    if (hitsCar(G.player.x, G.player.z)) {
      car.updateMatrixWorld(true);
      const candidates = [
        [2.15, -0.25], [1.65, -0.25], [2.15, -1.45], [-2.15, -0.25], [-1.65, -0.25], [0, -2.85], [0, 2.85]
      ];
      for (let c = 0; c < candidates.length; c++) {
        const pt = new THREE.Vector3(candidates[c][0], 0, candidates[c][1]).applyMatrix4(car.matrixWorld);
        if (!hitsCar(pt.x, pt.z) && !hitsWorldCollider(pt.x, pt.z, 0.30)) {
          G.player.x = pt.x;
          G.player.z = pt.z;
          break;
        }
      }
    } else if (hitsWorldCollider(G.player.x, G.player.z, 0.26)) {
      resolveLocalDepenetration(0.26);
    }

    const isRunning = !!(G.input && G.input.run);
    const moveSpeed = isRunning ? 7.6 : 4.2;
    const sinY = Math.sin(G.player.yaw);
    const cosY = Math.cos(G.player.yaw);

    const forward = -G.input.joyY;
    const strafe = G.input.joyX;

    const dx = (-sinY * forward + cosY * strafe) * moveSpeed * dt;
    const dz = (-cosY * forward - sinY * strafe) * moveSpeed * dt;

    const nextX = G.player.x + dx;
    const nextZ = G.player.z + dz;

    let blockedX = !!hitsWorldCollider(nextX, G.player.z, 0.28);
    let blockedZ = !!hitsWorldCollider(G.player.x, nextZ, 0.28);

    if (hitsCar(nextX, G.player.z)) blockedX = true;
    if (hitsCar(G.player.x, nextZ)) blockedZ = true;

    if (!blockedX) G.player.x = nextX;
    if (!blockedZ) G.player.z = nextZ;

    const baseTerrainY = G.getSurfaceY
      ? G.getSurfaceY(G.player.x, G.player.z, G.player.y)
      : (G.getTerrainHeight ? G.getTerrainHeight(G.player.x, G.player.z) : 0);
    const eyeHeight = G.player.crouching ? 0.95 : 1.62;
    const groundEyeY = baseTerrainY + eyeHeight;

    if (G.player.velY === undefined) G.player.velY = 0;
    if (G.player.onGround === undefined) G.player.onGround = true;

    if (!G.player.onGround || G.player.velY > 0) {
      G.player.velY -= 13.5 * dt;
      G.player.y += G.player.velY * dt;
      if (G.player.y <= groundEyeY) {
        G.player.y = groundEyeY;
        G.player.velY = 0;
        G.player.onGround = true;
      }
    } else {
      G.player.y += (groundEyeY - G.player.y) * Math.min(1, dt * 12);
    }

    if (G.motoCrashTimer > 0 && G.motoCrashWasThirdPerson && G.motoGroup) {
      const m = G.motoGroup;
      const fwdX = Math.sin(m.rotation.y);
      const fwdZ = Math.cos(m.rotation.y);
      const camBack = 3.2;
      const cx = G.player.x - fwdX * camBack;
      const cz = G.player.z - fwdZ * camBack;
      const cy = Math.max(baseTerrainY + 1.15, (G.player.y || baseTerrainY) + 0.95);
      cam.position.set(cx, cy, cz);
      cam.up.set(0, 1, 0);
      cam.lookAt(
        (G.player.x + m.position.x) * 0.5,
        baseTerrainY + 0.45,
        (G.player.z + m.position.z) * 0.5
      );
    } else if (G.thirdPerson) {
      if (typeof G.camOrbitYaw !== 'number') G.camOrbitYaw = 0;
      if (typeof G.camOrbitPitch !== 'number') G.camOrbitPitch = 0;
      const tpDist = 3.6;
      const tpHeight = G.player.crouching ? 1.15 : 1.75;
      const orbitYaw = G.player.yaw + G.camOrbitYaw;
      const orbitPitch = Math.max(-1.35, Math.min(1.35, G.player.pitch + G.camOrbitPitch));
      const backX = Math.sin(orbitYaw) * Math.cos(orbitPitch) * tpDist;
      const backZ = Math.cos(orbitYaw) * Math.cos(orbitPitch) * tpDist;
      const backY = -Math.sin(orbitPitch) * tpDist;
      const pivotY = baseTerrainY + tpHeight * 0.72;
      cam.position.set(
        G.player.x + backX,
        Math.max(baseTerrainY + 0.18, pivotY + backY),
        G.player.z + backZ
      );
      cam.up.set(0, 1, 0);
      cam.lookAt(G.player.x, pivotY, G.player.z);
    } else {
      cam.position.set(G.player.x, G.player.y, G.player.z);
      cam.up.set(0, 1, 0);
      cam.rotation.order = 'YXZ';
      cam.rotation.y = G.player.yaw;
      cam.rotation.x = G.player.pitch;
      cam.rotation.z = 0;
    }

    const frontX = G.player.x - Math.sin(G.player.yaw) * 0.92;
    const frontZ = G.player.z - Math.cos(G.player.yaw) * 0.92;

    if (G.heldPump) {
      const distPump = Math.hypot(G.player.x - G.heldPump.position.x, G.player.z - G.heldPump.position.z);
      if (distPump > 9.5) {
        G.isRefueling = false;
        G.refuelingTarget = null;
        G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
        G.heldPump.nozzleGroup.rotation.set(0, 0, 0);
        G.heldPump.syncHose();
        G.heldPump.updatePumpScreen(G.heldPump.litersDispensed, G.heldPump.totalCost, false);
        G.heldPump = null;
      } else if (G.isRefueling && G.refuelingTarget === 'moto' && G.motoGroup) {
        G.motoGroup.updateMatrixWorld(true);
        const targetMotoTank = new THREE.Vector3(0, 1.02, 0.14).applyMatrix4(G.motoGroup.matrixWorld);
        G.heldPump.nozzleGroup.position.lerp(targetMotoTank, 1 - Math.exp(-18 * dt));
        G.heldPump.nozzleGroup.rotation.set(-0.45, G.motoGroup.rotation.y, 0);
        G.heldPump.syncHose();
      } else if (G.isRefueling && G.refuelNeckWorldPos) {
        const targetFiller = new THREE.Vector3(1.06, 0.72, -1.68).applyMatrix4(car.matrixWorld);
        G.heldPump.nozzleGroup.position.lerp(targetFiller, 1 - Math.exp(-18 * dt));
        G.heldPump.nozzleGroup.rotation.set(0.25, car.rotation.y - Math.PI / 2, 0);
        if (G.heldPump.nozzleGroup.children[2]) G.heldPump.nozzleGroup.children[2].visible = false;
        G.heldPump.syncHose();
      } else {
        cam.updateMatrixWorld(true);
        const nPos = new THREE.Vector3(0.26, -0.22, -0.58).applyMatrix4(cam.matrixWorld);
        G.heldPump.nozzleGroup.position.lerp(nPos, 1 - Math.exp(-16 * dt));
        G.heldPump.nozzleGroup.rotation.set(0, G.player.yaw, 0);
        if (G.heldPump.nozzleGroup.children[2]) G.heldPump.nozzleGroup.children[2].visible = true;
        G.heldPump.syncHose();
      }
    }

    const isItemInCargo = (itemId) => {
      if (!G.cargo) return false;
      if (Array.isArray(G.cargo.trunk) && G.cargo.trunk.includes(itemId)) return true;
      if (Array.isArray(G.cargo.roofRack) && G.cargo.roofRack.includes(itemId)) return true;
      return false;
    };

    if (G.toolboxMesh) {
      // Atualiza o fantasma universal de posicionamento (funciona em qualquer bancada, prateleira, mesa ou armário)
      if (G.placingItem && G.placingGhost && G.holdingItem === G.placingItem.id && G.camera && G.scene && typeof THREE !== 'undefined') {
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(new THREE.Vector2(0, 0), G.camera);
        raycaster.far = 4.5;
        const srcMesh = G.placingItem.mesh;
        const wasVis = srcMesh ? srcMesh.visible : false;
        if (srcMesh) srcMesh.visible = false;
        G.placingGhost.visible = false;
        const hits = raycaster.intersectObjects(G.scene.children, true);
        if (srcMesh) srcMesh.visible = wasVis;
        G.placingGhost.visible = true;

        const validHit = hits.find((h) => {
          if (!h || !h.object || !h.object.visible || !h.face) return false;
          if (h.object.userData && (h.object.userData.isGhost || h.object.userData.ignorePlaceRay)) return false;
          // Transforma a normal para o espaço do mundo e aceita apenas superfícies viradas para cima
          const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
          return n.y > 0.65;
        });

        if (validHit && validHit.point) {
          const pid = G.placingItem.id;
          let placeOffset = 0.01;
          if (pid === 'toolbox') {
            placeOffset = 0.07;
          } else if (G.fluidMeshes && G.fluidMeshes[pid]) {
            placeOffset = 0.01;
          } else if (pid.startsWith('wheel')) {
            placeOffset = 0.17;
          } else if (pid === 'block') {
            placeOffset = (G.blockFlipped && G.assembly && G.assembly.valveCover) ? 0.25 : (G.blockFlipped ? 0.21 : 0.095);
          } else if (pid === 'radiator') {
            placeOffset = 0.16;
          } else if (pid === 'belt') {
            placeOffset = 0.02;
          } else if (pid === 'battery') {
            placeOffset = 0.09;
          } else if (pid === 'differential') {
            placeOffset = 0.13;
          } else if (pid === 'driveshaft') {
            placeOffset = 0.04;
          } else if (G.looseMeshes && G.looseMeshes[pid]) {
            placeOffset = 0.08;
          }

          G.placingItem.x = validHit.point.x;
          G.placingItem.y = validHit.point.y + placeOffset;
          G.placingItem.z = validHit.point.z;
          G.placingGhost.position.set(validHit.point.x, validHit.point.y + placeOffset, validHit.point.z);
          G.placingGhost.rotation.y = G.player.yaw;
        }
      } else if (G.placingGhost && (!G.placingItem || G.holdingItem !== G.placingItem.id)) {
        if (G.scene) G.scene.remove(G.placingGhost);
        G.placingGhost = null;
        G.placingItem = null;
      }

      if (G.holdingItem === 'toolbox') {
        if (G.toolboxMesh.userData) delete G.toolboxMesh.userData.customPlacedY;
        smoothMoveObject(G.toolboxMesh, frontX, G.player.y - 0.50, frontZ, G.player.yaw, 15);
      } else if (!isItemInCargo('toolbox')) {
        const surfY = (G.toolboxMesh.userData && typeof G.toolboxMesh.userData.customPlacedY === 'number')
          ? G.toolboxMesh.userData.customPlacedY
          : (G.getSmartItemSurfaceY
            ? G.getSmartItemSurfaceY(G.toolboxMesh.position.x, G.toolboxMesh.position.z, G.toolboxMesh.position.y)
            : (G.getSurfaceY ? G.getSurfaceY(G.toolboxMesh.position.x, G.toolboxMesh.position.z, G.toolboxMesh.position.y) : 0));
        const targetY = (G.toolboxMesh.userData && typeof G.toolboxMesh.userData.customPlacedY === 'number')
          ? surfY
          : surfY + 0.07;
        smoothMoveObject(G.toolboxMesh, G.toolboxMesh.position.x, targetY, G.toolboxMesh.position.z, null, 3.8);
      }
    }

    if (G.hoistMesh) {
      if (G.holdingItem === 'hoist') {
        const hoistFrontX = G.player.x - Math.sin(G.player.yaw) * 1.15;
        const hoistFrontZ = G.player.z - Math.cos(G.player.yaw) * 1.15;
        const surfY = G.getSurfaceY
          ? G.getSurfaceY(hoistFrontX, hoistFrontZ, G.hoistMesh.position.y)
          : 0;
        smoothMoveObject(G.hoistMesh, hoistFrontX, surfY, hoistFrontZ, G.player.yaw + Math.PI, 12);
      } else {
        const surfY = G.getSurfaceY
          ? G.getSurfaceY(G.hoistMesh.position.x, G.hoistMesh.position.z, G.hoistMesh.position.y)
          : 0;
        smoothMoveObject(G.hoistMesh, G.hoistMesh.position.x, surfY, G.hoistMesh.position.z, null, 10);
      }
    }

    if (G.scene && G.cornerDefs && !G.jackSpotMeshes) {
      G.jackSpotMeshes = [];
      const spotGeo = new THREE.BoxGeometry(0.42, 0.06, 0.42);
      for (let c = 0; c < G.cornerDefs.length; c++) {
        const spotMat = new THREE.MeshBasicMaterial({
          color: 0x00aaff,
          transparent: true,
          opacity: 0.55,
          depthWrite: false
        });
        const m = new THREE.Mesh(spotGeo, spotMat);
        m.visible = false;
        m.userData = {
          action: 'placeJack',
          corner: G.cornerDefs[c].corner,
          cornerDef: G.cornerDefs[c],
          label: 'Encaixar Macaco Jacaré'
        };
        G.scene.add(m);
        if (Array.isArray(G.interactables)) G.interactables.push(m);
        G.jackSpotMeshes.push(m);
      }
    }

    if (G.jackSpotMeshes && G.cornerDefs) {
      const showSpots = G.holdingItem === 'jack' && !G.jackCorner && (!G.jackDetachCooldown || performance.now() > G.jackDetachCooldown);
      if (showSpots) car.updateMatrixWorld(true);
      const pulse = 0.42 + 0.22 * Math.sin(performance.now() * 0.008);
      for (let c = 0; c < G.jackSpotMeshes.length; c++) {
        const sm = G.jackSpotMeshes[c];
        const cd = G.cornerDefs[c];
        sm.visible = !!(showSpots && cd);
        if (sm.visible && cd) {
          const jx = typeof cd.jackX === 'number' ? cd.jackX : cd.x;
          const jz = typeof cd.jackZ === 'number' ? cd.jackZ : cd.z;
          const spotWorld = new THREE.Vector3(jx, 0.04, jz).applyMatrix4(car.matrixWorld);
          const sY = G.getSurfaceY ? G.getSurfaceY(spotWorld.x, spotWorld.z, spotWorld.y) : 0;
          sm.position.set(spotWorld.x, sY + 0.03, spotWorld.z);
          sm.rotation.y = car.rotation.y;
          sm.material.opacity = pulse;
        }
      }
    }

    if (G.jackMesh) {
      if (G.holdingItem === 'jack') {
        const surfY = G.getSurfaceY
          ? G.getSurfaceY(frontX, frontZ, G.jackMesh.position.y)
          : (G.getTerrainHeight ? G.getTerrainHeight(frontX, frontZ) : 0);
        smoothMoveObject(G.jackMesh, frontX, surfY + 0.04, frontZ, G.player.yaw + Math.PI, 15);

        const canSnap = !G.jackDetachCooldown || performance.now() > G.jackDetachCooldown;
        if (canSnap && G.cornerDefs) {
          car.updateMatrixWorld(true);
          for (let c = 0; c < G.cornerDefs.length; c++) {
            const cd = G.cornerDefs[c];
            const jx = typeof cd.jackX === 'number' ? cd.jackX : cd.x;
            const jz = typeof cd.jackZ === 'number' ? cd.jackZ : cd.z;
            const spotWorld = new THREE.Vector3(jx, 0.08, jz).applyMatrix4(car.matrixWorld);
            if (Math.hypot(frontX - spotWorld.x, frontZ - spotWorld.z) < 0.72) {
              if (typeof G.onJackSnap === 'function') {
                G.onJackSnap(cd);
              } else {
                G.jackCorner = cd.corner;
                G.jackLift = 0;
                G.holdingItem = null;
                if (typeof G.syncAssemblyVisuals === 'function') G.syncAssemblyVisuals();
              }
              break;
            }
          }
        }
      } else if (G.jackCorner && G.cornerDefs) {
        const cd = G.cornerDefs.find((item) => item.corner === G.jackCorner);
        if (cd) {
          car.updateMatrixWorld(true);
          const jx = typeof cd.jackX === 'number' ? cd.jackX : cd.x;
          const jz = typeof cd.jackZ === 'number' ? cd.jackZ : cd.z;
          const spotWorld = new THREE.Vector3(jx, 0.04, jz).applyMatrix4(car.matrixWorld);
          const surfY = G.getSurfaceY
            ? G.getSurfaceY(spotWorld.x, spotWorld.z, spotWorld.y)
            : 0;
          G.jackMesh.position.set(spotWorld.x, surfY + 0.04, spotWorld.z);
          G.jackMesh.rotation.set(0, car.rotation.y + (jx > 0 ? -Math.PI / 2 : Math.PI / 2), 0);
        }
      } else {
        const surfY = G.getSurfaceY
          ? G.getSurfaceY(G.jackMesh.position.x, G.jackMesh.position.z, G.jackMesh.position.y)
          : 0;
        smoothMoveObject(G.jackMesh, G.jackMesh.position.x, surfY + 0.04, G.jackMesh.position.z, null, 10);
      }
    }

    const bottleHalfHeights = {
      jerrycan: 0.0,
      coolantBottle: 0.0,
      oilBottle1: 0.0,
      oilBottle2: 0.0,
      oilBottle3: 0.0,
      oilBottle4: 0.0,
      brakeBottle: 0.0,
      diffOilBottle: 0.0,
      oilDrainPan: 0.0
    };
    if (G.fluidMeshes) {
      Object.keys(G.fluidMeshes).forEach((fid) => {
        const fb = G.fluidMeshes[fid];
        if (!fb) return;
        if (G.holdingItem === fid) {
          if (fb.userData) delete fb.userData.customPlacedY;
          smoothMoveObject(fb, frontX, G.player.y - 0.45, frontZ, G.player.yaw, 14);
        } else if (!isItemInCargo(fid)) {
          const halfH = bottleHalfHeights[fid] || 0.10;
          const hasCustom = fb.userData && typeof fb.userData.customPlacedY === 'number';
          const surfY = hasCustom
            ? fb.userData.customPlacedY
            : (G.getSmartItemSurfaceY
              ? G.getSmartItemSurfaceY(fb.position.x, fb.position.z, fb.position.y)
              : (G.getSurfaceY ? G.getSurfaceY(fb.position.x, fb.position.z, fb.position.y) : 0));
          smoothMoveObject(fb, fb.position.x, hasCustom ? surfY : surfY + halfH, fb.position.z, null, 3.5);
        }
      });
    }

    if (G.looseMeshes) {
      Object.keys(G.looseMeshes).forEach((pid) => {
        if (pid === 'engineBlock') return;
        const lm = G.looseMeshes[pid];
        if (!lm || !lm.visible) return;
        if (pid === 'block' && G.hoistEngineAttached && G.getHoistHookWorldPos) {
          G.blockFlipped = false;
          const hookPos = G.getHoistHookWorldPos();
          lm.position.set(hookPos.x, hookPos.y - 0.28, hookPos.z);
          lm.rotation.z = 0;
          if (G.hoistMesh) lm.rotation.y = G.hoistMesh.rotation.y;
          return;
        }
        if (pid === 'block') {
          const targetRotZ = G.blockFlipped ? Math.PI : 0;
          lm.rotation.z += (targetRotZ - lm.rotation.z) * (1 - Math.exp(-16 * dt));
        }
        if (G.holdingItem === pid) {
          if (lm.userData) delete lm.userData.customPlacedY;
          smoothMoveObject(lm, frontX, G.player.y - 0.48, frontZ, G.player.yaw, 15);
        } else {
          const hasCustom = lm.userData && typeof lm.userData.customPlacedY === 'number';
          const surfY = hasCustom
            ? lm.userData.customPlacedY
            : (G.getSmartItemSurfaceY
              ? G.getSmartItemSurfaceY(lm.position.x, lm.position.z, lm.position.y)
              : (G.getSurfaceY ? G.getSurfaceY(lm.position.x, lm.position.z, lm.position.y) : 0));
          let halfPartH = pid.startsWith('wheel') ? 0.17 : (pid === 'block' ? 0.095 : (pid === 'radiator' ? 0.16 : (pid === 'belt' ? 0.02 : (pid === 'battery' ? 0.09 : (pid === 'differential' ? 0.13 : (pid === 'driveshaft' ? 0.04 : 0.08))))));
          if (pid === 'block' && G.blockFlipped) {
            halfPartH = G.assembly && G.assembly.valveCover ? 0.25 : 0.21;
          }
          smoothMoveObject(lm, lm.position.x, hasCustom ? surfY : surfY + halfPartH, lm.position.z, null, 3.2);
        }
      });
    }

    if (G.handWrenchMesh) {
      G.handWrenchMesh.visible = (G.holdingItem === 'wrench');
      if (G.handWrenchMesh.visible) {
        cam.updateMatrixWorld(true);
        const wPos = new THREE.Vector3(0.24, -0.20, -0.46).applyMatrix4(cam.matrixWorld);
        G.handWrenchMesh.position.lerp(wPos, 1 - Math.exp(-16 * dt));
        G.handWrenchMesh.rotation.copy(cam.rotation);
        G.handWrenchMesh.rotateX(0.32);
        G.handWrenchMesh.rotateY(-0.28);
        if (G.ratchetLeverMesh) {
          G.ratchetLeverMesh.rotation.y = (G.ratchetTighten !== false) ? 0.45 : -0.45;
        }
      }
    }
  } else {
    G.isRefueling = false;
    G.refuelingTarget = null;
    if (G.handWrenchMesh) G.handWrenchMesh.visible = false;
  }

  // ==================== CÂMERAS DO CARRO E DA MOTOCA 99 ====================
  const isMoto = G.mode === 'drive' && G.activeVehicle === 'moto' && G.motoGroup;
  const activeVeh = isMoto ? G.motoGroup : car;

  if (G.mode === 'drive' && activeVeh) {
    activeVeh.updateMatrixWorld(true);

    if (isMoto) {
      if (G.camMode === 0) {
        // Câmera interna enquadrando o painel inclinado na direção do piloto + guidão + chave
        const headLocal = new THREE.Vector3(0, 1.30, -0.22);
        cam.position.copy(headLocal.applyMatrix4(activeVeh.matrixWorld));
        cam.up.set(0, 1, 0);
        cam.rotation.order = 'YXZ';
        cam.rotation.y = activeVeh.rotation.y + Math.PI + G.player.yaw;
        cam.rotation.x = G.player.pitch - 0.34 - (G.motoWheelieAngle || 0) * 0.65;
        cam.rotation.z = 0;
      } else {
        const smoothDist = 1 - Math.exp(-3.5 * dt);
        const smoothSwing = 1 - Math.exp(-4.8 * dt);
        const smoothCenter = 1 - Math.exp(-1.8 * dt);

        const speedAbs = Math.abs(G.motoSpeed || 0);
        const speedNorm = Math.min(1, speedAbs / 32);
        const targetDist = 3.6 + speedNorm * 1.4;

        if (G.motoCamDist === undefined) G.motoCamDist = 3.6;
        G.motoCamDist += (targetDist - G.motoCamDist) * smoothDist;

        const targetSwing = -(G.motoSteer || 0) * Math.min(1.0, speedAbs / 5) * 0.35;
        if (G.motoCamSwing === undefined) G.motoCamSwing = 0;
        G.motoCamSwing += (targetSwing - G.motoCamSwing) * smoothSwing;

        const idleSec = (performance.now() - (G.lastCamTouchTime || 0)) / 1000;
        if (idleSec > 5.0 && !G.isLookingCam) {
          G.player.yaw += (0 - G.player.yaw) * smoothCenter;
          G.player.pitch += (0 - G.player.pitch) * smoothCenter;
          if (Math.abs(G.player.yaw) < 0.004) G.player.yaw = 0;
          if (Math.abs(G.player.pitch) < 0.004) G.player.pitch = 0;
        }

        const totalAngle = -G.player.yaw + G.motoCamSwing;
        const dist = G.camMode === 1 ? (G.extCamDist || 2.4) : G.motoCamDist;
        const camHeight = G.camMode === 1
          ? Math.max(0.65, Math.min(2.6, 1.18 - G.player.pitch * 1.2))
          : Math.max(0.95, Math.min(3.8, 1.58 + speedNorm * 0.25 - G.player.pitch * 1.6));

        const yawOnly = activeVeh.rotation.y + totalAngle;
        cam.position.set(
          activeVeh.position.x - Math.sin(yawOnly) * dist,
          activeVeh.position.y + camHeight,
          activeVeh.position.z - Math.cos(yawOnly) * dist
        );
        cam.up.set(0, 1, 0);
        cam.lookAt(
          activeVeh.position.x + (G.camMode === 1 ? 0 : Math.sin(activeVeh.rotation.y) * 0.8),
          activeVeh.position.y + (G.camMode === 1 ? 0.68 : 0.88),
          activeVeh.position.z + (G.camMode === 1 ? 0 : Math.cos(activeVeh.rotation.y) * 0.8)
        );
      }
    } else {
      if (G.camMode === 0) {
        const headLocal = new THREE.Vector3(0.38, 1.15, -0.14);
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
  }

  // ==================== PAINEL GPS (DEV MODE) ====================
  const coordsEl = document.getElementById('dev-coords');
  const yawEl = document.getElementById('dev-yaw');
  const devTargetEl = document.getElementById('dev-target');
  if (coordsEl && yawEl) {
    const px = G.mode === 'drive' && activeVeh ? activeVeh.position.x : G.player.x;
    const py = G.mode === 'drive' && activeVeh ? activeVeh.position.y : G.player.y;
    const pz = G.mode === 'drive' && activeVeh ? activeVeh.position.z : G.player.z;
    const deg = Math.round(((G.mode === 'drive' && activeVeh ? activeVeh.rotation.y : G.player.yaw) * 180 / Math.PI) % 360);
    coordsEl.textContent = `X: ${px.toFixed(1)} | Y: ${py.toFixed(1)} | Z: ${pz.toFixed(1)}`;
    yawEl.textContent = `${deg}°`;
  }

  if (G.bolts) {
    for (let i = 0; i < G.bolts.length; i++) {
      G.bolts[i].outline.visible = false;
    }
  }

  const crosshairEl = document.getElementById('crosshair');
  if (crosshairEl) {
    crosshairEl.style.display = (G.mode === 'walk' && G.thirdPerson) ? 'none' : '';
  }

  const hintEl = document.getElementById('aim-hint');
  if (!hintEl || !raycaster) return;
  hintEl.style.pointerEvents = 'none';
  if (G.mode === 'walk' && G.thirdPerson) {
    G.currentTarget = null;
    hintEl.classList.add('hidden');
    return;
  }

  raycaster.far = G.mode === 'drive' ? 3.2 : 5.0;
  let allHits;
  if (G.mode === 'drive') {
    G._driveRayTick = ((G._driveRayTick || 0) + 1) % 3;
    if (G._driveRayTick === 1 || !Array.isArray(G._cachedDriveHits)) {
      raycaster.setFromCamera(new THREE.Vector2(0, 0), cam);
      G._cachedDriveHits = raycaster.intersectObjects(G.interactables, false);
    }
    allHits = G._cachedDriveHits;
  } else {
    G._cachedDriveHits = null;
    raycaster.setFromCamera(new THREE.Vector2(0, 0), cam);
    allHits = raycaster.intersectObjects(G.interactables, false);
  }

  if (devTargetEl) {
    let devHit = null;
    for (let h = 0; h < allHits.length; h++) {
      if (allHits[h].distance > 45) break;
      const o = allHits[h].object;
      if (o.userData && (o.userData.devLabel || o.userData.label)) {
        if (G.mode === 'drive' && o.userData.action === 'installPart') continue;
        devHit = allHits[h];
        break;
      }
    }
    if (devHit) {
      const pt = devHit.point;
      const lbl = devHit.object.userData.devLabel || devHit.object.userData.label;
      devTargetEl.textContent = `Mira: ${lbl} @ (${pt.x.toFixed(1)}, ${pt.z.toFixed(1)})`;
    } else {
      devTargetEl.textContent = 'Mira: Nenhum objeto';
    }
  }

  // ==================== DIRIGINDO / PILOTANDO: INTERAÇÃO ====================
  if (G.mode === 'drive') {
    G.currentTarget = null;

    if (isMoto) {
      // Permite tocar na chave da moto mesmo pilotando para ligar/desligar
      for (let i = 0; i < allHits.length; i++) {
        if (allHits[i].distance > 2.4) break;
        const obj = allHits[i].object;
        if (obj && obj.userData && obj.userData.action === 'toggleMotoIgnition') {
          if (Math.abs(G.motoSpeed || 0) < 1.2) {
            G.currentTarget = obj.userData;
            hintEl.textContent = G.motoIgnition !== false
              ? '🔑 Toque: Desligar Chave da Motoca 99'
              : '🔑 Toque: Ligar Chave da Motoca 99';
            hintEl.classList.remove('hidden');
          } else {
            G.currentTarget = null;
            hintEl.classList.add('hidden');
          }
          return;
        }
      }

      if (Math.abs(G.motoSpeed || 0) < 1.2) {
        G.currentTarget = null;
        hintEl.classList.add('hidden');
        return;
        // hintEl removido: botão Descer já está na HUD
        hintEl.style.pointerEvents = 'auto';
        hintEl.classList.remove('hidden');
      } else {
        hintEl.classList.add('hidden');
      }
      return;
    }

    const ignFeedback = typeof G.getIgnitionFeedback === 'function' ? G.getIgnitionFeedback() : null;

    if (G.camMode === 0) {
      let insideHit = null;
      for (let i = 0; i < allHits.length; i++) {
        if (allHits[i].distance > 2.8) break;
        const obj = allHits[i].object;
        if (!obj.visible || (obj.userData && obj.userData.devLabel)) continue;
        const a = obj.userData && obj.userData.action;
        if (a === 'toggleHandbrake' || a === 'doorL' || a === 'doorR' || a === 'ignition' || a === 'headlights' || a === 'highBeams' || a === 'hoodLatch') {
          insideHit = obj;
          break;
        }
      }
      if (insideHit) {
        G.currentTarget = insideHit.userData;
        if (insideHit.userData.action === 'toggleHandbrake') {
          const hbLabel = G.handbrake
            ? 'Toque: Abaixar Freio de Mão'
            : 'Toque: Puxar Freio de Mão';
          hintEl.textContent = ignFeedback || hbLabel;
        } else if (insideHit.userData.action === 'ignition') {
          const ignState = G.ignition || 0;
          const nextStep = ignState === 0
            ? 'Girar Chave (Ligar Painel ACC)'
            : (ignState === 1 ? 'Dar Partida no Motor (ON)' : 'Desligar Chave e Painel (OFF)');
          hintEl.textContent = ignFeedback || ('Toque: ' + nextStep);
        } else if (insideHit.userData.action === 'doorL') {
          const isOpen = G.assembly.doorL ? G.parts.doorL.open : G.parts.doorL.hingeOpen;
          hintEl.textContent = ignFeedback || (isOpen ? 'Toque: Fechar Porta Esq.' : 'Toque: Abrir Porta Esq.');
        } else if (insideHit.userData.action === 'doorR') {
          const isOpen = G.assembly.doorR ? G.parts.doorR.open : G.parts.doorR.hingeOpen;
          hintEl.textContent = ignFeedback || (isOpen ? 'Toque: Fechar Porta Dir.' : 'Toque: Abrir Porta Dir.');
        } else if (insideHit.userData.action === 'highBeams') {
          const hbTxt = !G.headlights
            ? 'Alavanca de Luz (Ligue o farol baixo primeiro)'
            : (G.highBeams ? 'Toque: Voltar para Luz Baixa' : 'Toque: Ligar Luz Alta');
          hintEl.textContent = ignFeedback || hbTxt;
        } else {
          hintEl.textContent = ignFeedback || ('Toque: ' + insideHit.userData.label);
        }
        hintEl.classList.remove('hidden');
        return;
      }

      const doorOpenOrMissing = !G.assembly.doorL || G.parts.doorL.open;
      const lookingOutLeft = Math.sin(G.player.yaw) > 0.45;
      if (doorOpenOrMissing && lookingOutLeft) {
        G.currentTarget = { action: 'exitCar', label: 'Sair do Carro' };
        hintEl.textContent = 'Toque: Sair do Carro';
        hintEl.style.pointerEvents = 'auto';
        hintEl.classList.remove('hidden');
        return;
      }
    } else {
      const doorOpenOrMissing = !G.assembly.doorL || G.parts.doorL.open;
      if (doorOpenOrMissing) {
        G.currentTarget = { action: 'exitCar', label: 'Sair do Carro' };
        hintEl.textContent = 'Toque: Sair do Carro';
        hintEl.style.pointerEvents = 'auto';
        hintEl.classList.remove('hidden');
        return;
      }
    }

    if (ignFeedback) {
      hintEl.textContent = ignFeedback;
      hintEl.classList.remove('hidden');
      return;
    }

    if (G.handbrake && G.input && G.input.gas && G.gear !== 'N' && (G.ignition || 0) >= 2) {
      hintEl.textContent = '⚠️ Freio de mão puxado! Mire na alavanca central e abaixe.';
      hintEl.classList.remove('hidden');
      return;
    }

    hintEl.classList.add('hidden');
    return;
  }

  // ==================== A PÉ: DETECÇÃO DE BOMBA DE COMBUSTÍVEL ====================
  if (G.fuelPumps && G.fuelPumps.length > 0 && !G.isRefueling) {
    const lookDirX = -Math.sin(G.player.yaw);
    const lookDirZ = -Math.cos(G.player.yaw);

    let nearestPump = null;
    let bestPumpDist = 3.0;
    for (let p = 0; p < G.fuelPumps.length; p++) {
      const pump = G.fuelPumps[p];
      const dxP = pump.position.x - G.player.x;
      const dzP = pump.position.z - G.player.z;
      const distP = Math.hypot(dxP, dzP);
      if (distP < bestPumpDist) {
        const dot = (dxP * lookDirX + dzP * lookDirZ) / Math.max(0.01, distP);
        if (dot > 0.52) {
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

  // ==================== A PÉ: RAYCAST DE PERTO (< 2.85m) ====================
  let found = null;
  let fallbackFound = null;
  const isHoldingWheel = !!(G.holdingItem && G.holdingItem.startsWith('wheel'));

  for (let i = 0; i < allHits.length; i++) {
    const obj = allHits[i].object;
    if (!obj || !obj.userData || obj.userData.devLabel) continue;
    const act = obj.userData.action;

    if (act === 'toggleHandbrake') continue;

    if (G.holdingItem === 'jack' && act === 'jackBody') continue;
    if (G.holdingItem === 'hoist' && act === 'hoistBody') continue;
    if (G.holdingItem === 'toolbox' && act === 'toolboxPickup') continue;

    // Ignora TODAS as peças soltas no chão/mão enquanto você já está segurando uma peça ou roda
    if (G.holdingItem && act === 'pickupPart') continue;
    if (G.holdingItem && act === 'pickupFluid') continue;

    // Evita que o cabo do macaco roube a mira enquanto você segura uma roda para encaixar
    if (isHoldingWheel && (act === 'jackPump' || act === 'jackBody')) continue;

    const maxDist = (act === 'installPart' && obj.userData.partId && obj.userData.partId.startsWith('wheel'))
      ? 3.35
      : (act === 'toggleHouseOpenable' ? 2.85 : 2.75);
    if (allHits[i].distance > maxDist) continue;

    let visibleChain = true;
    obj.traverseAncestors((a) => { if (!a.visible) visibleChain = false; });
    if (!obj.visible || !visibleChain) continue;

    if (G.holdingItem === 'wrench' && act === 'bolt') {
      found = obj;
      break;
    }
    if (act === 'openCargoModal') {
      const trunkOpen = (G.parts && G.parts.trunk && G.parts.trunk.open) || (G.assembly && G.assembly.trunk === false);
      if (obj.userData.storageId === 'trunk' && !trunkOpen) continue;
      found = obj;
      break;
    }
    if (act === 'hoistPump' || act === 'hoistHookEngine') {
      found = obj;
      break;
    }
    if (G.holdingItem && act === 'installPart') {
      const matchesHeld = obj.userData.partId.startsWith('wheel')
        ? isHoldingWheel
        : (obj.userData.partId === G.holdingItem);
      if (matchesHeld) {
        found = obj;
        break;
      }
    }
    if (!fallbackFound) fallbackFound = obj;
  }
  if (!found) found = fallbackFound;

  if (G.isRefueling && (!found || (found.userData.action !== 'refuelCar' && found.userData.action !== 'refuelMoto'))) {
    G.isRefueling = false;
    G.refuelingTarget = null;
  }

  if (found) {
    const u = found.userData;
    G.currentTarget = u;

    if (u.action === 'toggleMotoIgnition') {
      hintEl.textContent = G.motoIgnition !== false
        ? '🔑 Toque: Desligar Chave da Motoca 99'
        : '🔑 Toque: Ligar Chave da Motoca 99';
      hintEl.classList.remove('hidden');
      return;
    }

    if (u.action === 'drainMotoOil') {
      const mOil = typeof G.motoOil === 'number' ? Math.round(G.motoOil) : 100;
      if (G.motoOilDraining) {
        hintEl.textContent = `🛢️ Escorrendo óleo da Motoca 99... (${mOil}%) [Toque p/ Fechar]`;
      } else if (G.holdingItem === 'wrench' || G.holdingItem === 'ratchet') {
        hintEl.textContent = `🔧 Toque: Abrir Bujão de Óleo da Motoca 99 (${mOil}%)`;
      } else {
        hintEl.textContent = `🛢️ Bujão de Óleo da Motoca 99 (${mOil}%) — Pegue a chave`;
      }
      hintEl.classList.remove('hidden');
      return;
    }

    if (u.action === 'titanMoto') {
      // Se estiver com ferramenta na mão e o bujão de óleo estiver no mesmo raio, prioriza o bujão
      if (G.holdingItem === 'wrench' || G.holdingItem === 'ratchet') {
        const oilHit = allHits.find((h) => h.distance <= 3.0 && h.object && h.object.userData && h.object.userData.action === 'drainMotoOil');
        if (oilHit) {
          G.currentTarget = oilHit.object.userData;
          const mOil = typeof G.motoOil === 'number' ? Math.round(G.motoOil) : 100;
          hintEl.textContent = G.motoOilDraining
            ? `🛢️ Escorrendo óleo da Motoca 99... (${mOil}%) [Toque p/ Fechar]`
            : `🔧 Toque: Abrir Bujão de Óleo da Motoca 99 (${mOil}%)`;
          hintEl.classList.remove('hidden');
          return;
        }
      }
      hintEl.textContent = '🏍️ Toque no Banco: Montar na Motoca 99';
      hintEl.classList.remove('hidden');
      return;
    }

    if (u.action === 'refuelMoto') {
      const mFuel = typeof G.motoFuel === 'number' ? G.motoFuel : 100;
      if (G.heldPump) {
        if (mFuel >= 99.9) {
          G.isRefueling = false;
          G.refuelingTarget = null;
          hintEl.textContent = `⛽ Tanque da Moto 100% Cheio! (${G.heldPump.litersDispensed.toFixed(1)}L • R$ ${G.heldPump.totalCost.toFixed(2)})`;
        } else if (G.isRefueling && G.refuelingTarget === 'moto') {
          hintEl.textContent = `⛽ Abastecendo Moto: ${G.heldPump.litersDispensed.toFixed(1)}L (R$ ${G.heldPump.totalCost.toFixed(2)}) • Moto: ${Math.round(mFuel)}% [Toque p/ Parar]`;
        } else {
          hintEl.textContent = `⛽ Toque no Tanque da Moto: Abastecer (${G.heldPump.label} • Moto: ${Math.round(mFuel)}%)`;
        }
        hintEl.classList.remove('hidden');
      } else if (G.holdingItem === 'jerrycan') {
        if (mFuel >= 99.9) {
          G.isRefueling = false;
          G.refuelingTarget = null;
          hintEl.textContent = `⛽ Tanque da Moto 100% Cheio! (Galão: ${Math.round(G.jerrycanFuel)}%)`;
        } else if ((G.jerrycanFuel || 0) <= 0.1) {
          G.isRefueling = false;
          G.refuelingTarget = null;
          hintEl.textContent = `⛽ Galão vazio! (Moto: ${Math.round(mFuel)}%)`;
        } else if (G.isRefueling && G.refuelingTarget === 'moto') {
          hintEl.textContent = `⛽ Enchendo Tanque da Moto: ${Math.round(mFuel)}% (Galão: ${Math.round(G.jerrycanFuel)}%) [Toque p/ Parar]`;
        } else {
          hintEl.textContent = `⛽ Toque no Tanque da Moto: Despejar Galão (Moto: ${Math.round(mFuel)}% | Galão: ${Math.round(G.jerrycanFuel)}%)`;
        }
        hintEl.classList.remove('hidden');
      } else {
        hintEl.textContent = `⛽ Tanque da Motoca 99 (${Math.round(mFuel)}%) — Pegue o bico ou galão`;
        hintEl.classList.remove('hidden');
      }
      return;
    }

    if (u.action === 'installPart') {
      const wheelCornerMap = { wheelFL: 'FL', wheelFR: 'FR', wheelRL: 'RL', wheelRR: 'RR' };
      const neededCorner = wheelCornerMap[u.partId];
      const isRearWheel = u.partId === 'wheelRL' || u.partId === 'wheelRR';
      const cornerLifted = neededCorner && (
        (G.jackCorner === neededCorner && (G.jackLift || 0) > 0.5) ||
        (isRearWheel && G.jackCorner === 'REAR' && (G.jackLift || 0) > 0.5)
      );
      if (u.partId && u.partId.startsWith('wheel') && !cornerLifted) {
        hintEl.textContent = isRearWheel
          ? '⚠️ Levante a roda traseira ou o diferencial com o macaco antes de colocar a roda'
          : '⚠️ Levante este canto com o macaco antes de colocar a roda';
      } else if (u.partId === 'block' && G.blockFlipped) {
        hintEl.textContent = '⚠️ Clique em "Virar" para desvirar o bloco antes de colocar no carro';
      } else if (u.partId === 'belt' && (!G.assembly || !G.assembly.alternator || !G.assembly.crankshaft)) {
        hintEl.textContent = '⚠️ Encaixe o Virabrequim e o Alternador antes de colocar a Correia';
      } else {
        hintEl.textContent = '🔩 Toque: ' + u.label;
      }
      hintEl.classList.remove('hidden');
      return;
    }

    if (u.action === 'placeJack') {
      hintEl.textContent = '🧲 Toque: ' + u.label;
      hintEl.classList.remove('hidden');
      return;
    }

    if (u.action === 'toggleDetranDoor') {
      const isOpen = !!(G.detranDoors && G.detranDoors.open);
      hintEl.textContent = isOpen ? 'Toque: Fechar Porta do DETRAN' : 'Toque: Abrir Porta do DETRAN';
      hintEl.classList.remove('hidden');
      return;
    }

    if (u.action === 'openDetranModal') {
      hintEl.textContent = '👩‍💼 Toque: Falar com a Atendente do DETRAN';
      hintEl.classList.remove('hidden');
      return;
    }

    if (u.action === 'openCargoModal') {
      const trunkOpen = (G.parts && G.parts.trunk && G.parts.trunk.open) || (G.assembly && G.assembly.trunk === false);
      if (u.storageId === 'trunk' && !trunkOpen) {
        hintEl.textContent = 'Abra a tampa do porta-malas primeiro';
      } else {
        hintEl.textContent = '🧳 Toque: ' + u.label;
      }
      hintEl.classList.remove('hidden');
      return;
    }

    if (u.action === 'toggleHouseOpenable' && u.openable) {
      const stateTxt = u.openable.open ? 'Fechar' : 'Abrir';
      hintEl.textContent = `🏠 Toque: ${stateTxt} (${u.label.replace(/^Abrir\/Fechar\s*/i, '')})`;
      hintEl.classList.remove('hidden');
      return;
    }

    if (u.action === 'refuelCar') {
      const neckWorld = new THREE.Vector3();
      found.getWorldPosition(neckWorld);
      G.refuelNeckWorldPos = neckWorld;

      if (!G.parts.fuelDoor.open) {
        hintEl.textContent = 'Abra a portinhola do tanque primeiro';
        hintEl.classList.remove('hidden');
      } else if (G.heldPump) {
        if ((G.fuel || 0) >= 99.9) {
          G.isRefueling = false;
          G.refuelingTarget = null;
          hintEl.textContent = `⛽ Tanque 100% Cheio! (${G.heldPump.litersDispensed.toFixed(1)}L • R$ ${G.heldPump.totalCost.toFixed(2)})`;
        } else if (G.isRefueling && G.refuelingTarget === 'car') {
          hintEl.textContent = `⛽ Abastecendo ${G.heldPump.label}: ${G.heldPump.litersDispensed.toFixed(1)}L (R$ ${G.heldPump.totalCost.toFixed(2)}) • Tanque: ${Math.round(G.fuel)}% [Toque p/ Parar]`;
        } else {
          hintEl.textContent = `⛽ Toque no Bocal: Iniciar Abastecimento (${G.heldPump.label} • Tanque: ${Math.round(G.fuel)}%)`;
        }
        hintEl.classList.remove('hidden');
      } else if (G.holdingItem === 'jerrycan') {
        if ((G.fuel || 0) >= 99.9) {
          G.isRefueling = false;
          G.refuelingTarget = null;
          hintEl.textContent = `⛽ Tanque 100% Cheio! (Galão: ${Math.round(G.jerrycanFuel)}%)`;
        } else if ((G.jerrycanFuel || 0) <= 0.1) {
          G.isRefueling = false;
          G.refuelingTarget = null;
          hintEl.textContent = `⛽ Galão vazio! (Tanque: ${Math.round(G.fuel)}%)`;
        } else if (G.isRefueling && G.refuelingTarget === 'car') {
          hintEl.textContent = `⛽ Enchendo Tanque: ${Math.round(G.fuel)}% (Galão: ${Math.round(G.jerrycanFuel)}%) [Toque p/ Parar]`;
        } else {
          hintEl.textContent = `⛽ Toque no Bocal: Despejar Galão (Tanque: ${Math.round(G.fuel)}% | Galão: ${Math.round(G.jerrycanFuel)}%)`;
        }
        hintEl.classList.remove('hidden');
      } else {
        hintEl.classList.add('hidden');
      }
      return;
    }

    if (u.action === 'detachPart' || u.action === 'pickupPart') {
      // Botão Olhômetro no topo da tela (cria uma única vez)
      if (!G.olhometroBtn && typeof document !== 'undefined' && document.body) {
        const btn = document.createElement('button');
        btn.id = 'btn-olhometro';
        btn.textContent = '👁️ Olhômetro: OFF';
        btn.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:9999;padding:8px 16px;border-radius:999px;border:2px solid #94a3b8;background:rgba(15,23,42,0.88);color:#f8fafc;font-weight:bold;font-size:14px;cursor:pointer;display:none;';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          G.olhometroOn = !G.olhometroOn;
          btn.textContent = G.olhometroOn ? '👁️ Olhômetro: ON' : '👁️ Olhômetro: OFF';
          btn.style.borderColor = G.olhometroOn ? '#22c55e' : '#94a3b8';
          btn.style.background = G.olhometroOn ? 'rgba(20,83,45,0.92)' : 'rgba(15,23,42,0.88)';
          if (window.GameAudio) window.GameAudio.playClick(G.olhometroOn ? 620 : 420, 0.06);
        });
        document.body.appendChild(btn);
        G.olhometroBtn = btn;
      }

      const engineParts = [
        'block', 'head', 'valveCover', 'carburetor', 'alternator',
        'starter', 'belt', 'radiator', 'battery', 'crankshaft',
        'piston1', 'piston2', 'piston3', 'piston4', 'oilPan',
        'differential', 'driveshaft',
        'distributor', 'sparkPlug1', 'sparkPlug2', 'sparkPlug3', 'sparkPlug4', 'sparkWires'
      ];
      const hoodOpen = !!(G.parts && G.parts.hood && G.parts.hood.open);
      const blockOut = !(G.assembly && G.assembly.block);
      const isEnginePart = engineParts.indexOf(u.partId) !== -1;
      const isLoose = u.action === 'pickupPart';

      if (G.olhometroBtn) {
        G.olhometroBtn.style.display = (isEnginePart && (isLoose || hoodOpen || blockOut)) ? 'block' : 'none';
      }

      if (G.olhometroOn && isEnginePart && (isLoose || hoodOpen || blockOut)) {
        const wearVal = (G.partWear && typeof G.partWear[u.partId] === 'number')
          ? Math.round(G.partWear[u.partId])
          : 100;
        const status = wearVal <= 0 ? '❌ QUEBRADO' : (wearVal < 50 ? '⚠️ Desgastado' : '✅ Bom');
        const extra = u.partId === 'battery'
          ? ` | Carga: ${Math.round(typeof G.batteryCharge === 'number' ? G.batteryCharge : 100)}%`
          : '';
        hintEl.textContent = `👁️ ${u.label}: ${wearVal}% [${status}]${extra}`;
        hintEl.classList.remove('hidden');
        return;
      }

      if (isLoose) {
        hintEl.textContent = 'Toque: ' + u.label;
        hintEl.classList.remove('hidden');
        return;
      }

      const blockInCar = !!(G.assembly && G.assembly.block);
      const anyTight = (G.bolts || []).some((b) => {
        if (b.partId !== u.partId || b.tightness <= 0) return false;
        if (b.boltKey === 'oil_drain_plug') return false;
        const isBenchBolt = b.boltKey && b.boltKey.endsWith('_bench');
        return blockInCar ? !isBenchBolt : isBenchBolt;
      });
      const reason = typeof G.getDetachBlockReason === 'function' ? G.getDetachBlockReason(u.partId) : null;

      if (anyTight) {
        hintEl.textContent = u.partId === 'battery'
          ? '🔧 Solte os polos da bateria com a Chave Catraca antes de remover'
          : '🔧 Folgue todos os parafusos com a Chave Catraca antes de remover';
        hintEl.classList.remove('hidden');
      } else if (reason) {
        hintEl.textContent = '⚠️ ' + reason;
        hintEl.classList.remove('hidden');
      } else if (u.partId && u.partId.startsWith('wheel') && typeof G.isWheelCornerLifted === 'function' && !G.isWheelCornerLifted(u.partId)) {
        hintEl.textContent = '⚠️ Levante este canto com o macaco antes de tirar a roda';
        hintEl.classList.remove('hidden');
      } else {
        hintEl.textContent = 'Toque: ' + u.label;
        hintEl.classList.remove('hidden');
      }
      return;
    }

    if (G.parts[u.action]) {
      const pObj = G.parts[u.action];
      const isOpen = (G.assembly && G.assembly[u.action]) ? pObj.open : pObj.hingeOpen;
      if (u.action === 'doorL') {
        hintEl.textContent = isOpen ? 'Toque: Fechar Porta Esq.' : 'Toque: Abrir Porta Esq.';
      } else if (u.action === 'doorR') {
        hintEl.textContent = isOpen ? 'Toque: Fechar Porta Dir.' : 'Toque: Abrir Porta Dir.';
      } else if (u.action === 'hood') {
        if (!isOpen && !G.hoodUnlocked) {
          hintEl.textContent = '🔒 Capô travado! Puxe a alavanca debaixo do painel';
        } else {
          hintEl.textContent = isOpen ? 'Toque: Fechar Capô' : 'Toque: Abrir Capô';
        }
      } else if (u.action === 'hoodLatch') {
        hintEl.textContent = G.hoodUnlocked ? 'Toque: Travar Alavanca do Capô' : 'Toque: Puxar Alavanca do Capô';
      } else if (u.action === 'trunk') {
        hintEl.textContent = isOpen ? 'Toque: Fechar Porta-Malas' : 'Toque: Abrir Porta-Malas';
      } else {
        hintEl.textContent = 'Toque: ' + u.label;
      }
      hintEl.classList.remove('hidden');
      return;
    }

    if (u.action === 'enterDriverSeat') {
      const canEnter = (G.parts && G.parts.doorL && G.parts.doorL.open) || (G.assembly && !G.assembly.doorL);
      if (canEnter) {
        hintEl.textContent = 'Toque: Entrar no Carro';
        hintEl.classList.remove('hidden');
      } else {
        hintEl.classList.add('hidden');
      }
      return;
    }

    if (u.action === 'pickupFluid' && u.fluidId) {
      if (u.fluidId.startsWith('oilBottle')) {
        const lvl = (G.oilBottleLevels && typeof G.oilBottleLevels[u.fluidId] === 'number')
          ? G.oilBottleLevels[u.fluidId]
          : 100;
        hintEl.textContent = `Toque: ${u.label} [${lvl > 0 ? lvl + '%' : 'Vazio'}]`;
        hintEl.classList.remove('hidden');
        return;
      }
      if (u.fluidId === 'coolantBottle' || u.fluidId === 'brakeBottle' || u.fluidId === 'diffOilBottle') {
        const lvl = (G.fluidBottleLevels && typeof G.fluidBottleLevels[u.fluidId] === 'number')
          ? G.fluidBottleLevels[u.fluidId]
          : 100;
        hintEl.textContent = `Toque: ${u.label} [${lvl > 0 ? lvl + '%' : 'Vazio'}]`;
        hintEl.classList.remove('hidden');
        return;
      }
      if (u.fluidId === 'jerrycan') {
        const lvl = (typeof G.jerrycanFuel === 'number') ? Math.round(G.jerrycanFuel) : 100;
        hintEl.textContent = `Toque: ${u.label} [${lvl > 0 ? lvl + '%' : 'Vazio'}]`;
        hintEl.classList.remove('hidden');
        return;
      }
    }

    if (u.action === 'pumpNozzle') {
      if (G.heldPump && G.heldPump.id === u.pump.id) {
        hintEl.textContent = `⛽ Toque: Devolver bico de ${u.pump.label} à bomba`;
      } else {
        hintEl.textContent = `⛽ Toque: Pegar bico de ${u.pump.label} (R$ ${u.pump.pricePerLiter.toFixed(2)}/L)`;
      }
      hintEl.classList.remove('hidden');
    } else if (u.action === 'bolt' && G.holdingItem === 'wrench') {
      u.outline.visible = true;
      const modeTxt = (G.ratchetTighten !== false) ? 'APERTAR (+)' : 'FOLGAR (-)';
      if (u.partId === 'battery') {
        const wireTip = u.tightness >= 1 ? ' • Fiação Conectada!' : ' • Aperte p/ conectar fiação';
        hintEl.textContent = `⚡ Catraca [${modeTxt}] • [${u.tightness}/3]: ${u.label}${wireTip}`;
      } else {
        hintEl.textContent = `🔧 Catraca [${modeTxt}] • Parafuso [${u.tightness}/3]: ${u.label}`;
      }
      hintEl.classList.remove('hidden');
    } else if (u.action === 'bolt') {
      if (u.partId === 'battery') {
        hintEl.textContent = `${u.label} [${u.tightness}/3] — Pegue a Chave Catraca na Maleta`;
      } else {
        hintEl.textContent = `Parafuso [${u.tightness}/3] — Pegue a Chave Catraca na Maleta`;
      }
      hintEl.classList.remove('hidden');
    } else if (u.action === 'checkDipstick') {
      const oilPct = Math.round(G.engineOil || 0);
      const status = oilPct <= 5 ? 'SECO!' : oilPct < 40 ? 'MÍNIMO' : oilPct < 95 ? 'MÉDIO' : 'CHEIO (4L)';
      hintEl.textContent = `🛢️ Vareta de Óleo: ${status} (${oilPct}%)`;
      hintEl.classList.remove('hidden');
    } else if (u.action === 'fillCoolant') {
      if (G.holdingItem === 'coolantBottle') {
        const lvl = (G.fluidBottleLevels && typeof G.fluidBottleLevels.coolantBottle === 'number')
          ? G.fluidBottleLevels.coolantBottle
          : 100;
        if (lvl <= 0) {
          hintEl.textContent = `Galão vazio! (Reservatório: ${Math.round(G.coolant)}%)`;
        } else if ((G.coolant || 0) >= 100) {
          hintEl.textContent = `Reservatório 100% Cheio! [Galão: ${lvl}%]`;
        } else {
          hintEl.textContent = `Toque: Encher Água/Aditivo [Galão: ${lvl}%] (Reservatório: ${Math.round(G.coolant)}%)`;
        }
      } else {
        hintEl.textContent = `Reservatório Água/Aditivo: ${Math.round(G.coolant)}%`;
      }
      hintEl.classList.remove('hidden');
    } else if (u.action === 'fillEngineOil') {
      if (G.holdingItem && G.holdingItem.startsWith('oilBottle')) {
        const lvl = (G.oilBottleLevels && typeof G.oilBottleLevels[G.holdingItem] === 'number')
          ? G.oilBottleLevels[G.holdingItem]
          : 100;
        if (lvl <= 0) {
          hintEl.textContent = `Frasco vazio! Pegue outro litro na bancada (Motor: ${Math.round(G.engineOil)}%)`;
        } else if ((G.engineOil || 0) >= 100) {
          hintEl.textContent = `Motor 100% Cheio (4L)! Etiqueta marcada p/ ${G.nextOilChangeKm || 500} km`;
        } else {
          hintEl.textContent = `Toque: Despejar 1L de Óleo [Frasco: ${lvl}%] (Motor: ${Math.round(G.engineOil)}%)`;
        }
      } else {
        hintEl.textContent = `Tampa de Óleo do Motor (Atual: ${Math.round(G.engineOil)}%)`;
      }
      hintEl.classList.remove('hidden');
    } else if (u.action === 'fillBrakeFluid') {
      if (G.holdingItem === 'brakeBottle') {
        const lvl = (G.fluidBottleLevels && typeof G.fluidBottleLevels.brakeBottle === 'number')
          ? G.fluidBottleLevels.brakeBottle
          : 100;
        if (lvl <= 0) {
          hintEl.textContent = `Frasco DOT 4 vazio! (Reservatório: ${Math.round(G.brakeFluid)}%)`;
        } else if ((G.brakeFluid || 0) >= 100) {
          hintEl.textContent = `Reservatório de Freio 100% Cheio! [Frasco: ${lvl}%]`;
        } else {
          hintEl.textContent = `Toque: Colocar Fluido de Freio [Frasco: ${lvl}%] (Reservatório: ${Math.round(G.brakeFluid)}%)`;
        }
      } else {
        hintEl.textContent = `Reservatório Freio: ${Math.round(G.brakeFluid)}%`;
      }
      hintEl.classList.remove('hidden');
    } else if (u.action === 'fillDiffOil') {
      const dOil = Math.round(G.diffOil || 0);
      if (G.holdingItem === 'diffOilBottle') {
        const lvl = (G.fluidBottleLevels && typeof G.fluidBottleLevels.diffOilBottle === 'number')
          ? G.fluidBottleLevels.diffOilBottle
          : 100;
        if (lvl <= 0) {
          hintEl.textContent = `Óleo Diferencial 90W [Vazio] (Diferencial: ${dOil}%)`;
        } else if (dOil >= 100) {
          hintEl.textContent = `Diferencial 100% Cheio! [Frasco: ${lvl}%]`;
        } else {
          hintEl.textContent = `Toque: Abastecer Óleo Diferencial 90W [Frasco: ${lvl}%] (Atual: ${dOil}%)`;
        }
      } else {
        hintEl.textContent = `Óleo do Diferencial Traseiro: ${dOil}%`;
      }
      hintEl.classList.remove('hidden');
    } else if (u.action === 'jackBody') {
      if (G.jackCorner) {
        hintEl.textContent = G.jackLift > 0.5 ? 'Abaixe no cabo antes de destravar o macaco' : 'Toque: Destravar Macaco do Carro';
      } else {
        hintEl.textContent = 'Toque: Guiar Macaco Jacaré no Chão';
      }
      hintEl.classList.remove('hidden');
    } else if (u.action === 'jackPump') {
      if (G.jackCorner) {
        hintEl.textContent = G.jackLift > 0.5 ? 'Toque: Abaixar Carro' : 'Toque: Bombear Cabo (Levantar Canto)';
      } else {
        hintEl.textContent = 'Encoste o macaco na marcação azul do carro primeiro';
      }
      hintEl.classList.remove('hidden');
    } else if (u.label) {
      hintEl.textContent = 'Toque: ' + u.label;
      hintEl.classList.remove('hidden');
    } else {
      hintEl.classList.add('hidden');
    }
  } else {
    G.currentTarget = null;
    hintEl.classList.add('hidden');
  }
};
