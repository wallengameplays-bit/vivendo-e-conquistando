window.updatePlayerAndCamera = function (dt, raycaster) {
  const G = window.Game;
  const cam = G.camera;
  const car = G.carGroup;
  if (!cam || !car) return;

  G.player.pitch = Math.max(-1.25, Math.min(1.25, G.player.pitch || 0));

  function hitsCar(px, pz) {
    const dx = px - car.position.x;
    const dz = pz - car.position.z;
    const cos = Math.cos(-car.rotation.y);
    const sin = Math.sin(-car.rotation.y);
    const localX = dx * cos - dz * sin;
    const localZ = dx * sin + dz * cos;
    return Math.abs(localX) < 1.12 && Math.abs(localZ) < 2.38;
  }

  if (G.mode === 'walk') {
    const moveSpeed = 4.2;
    const sinY = Math.sin(G.player.yaw);
    const cosY = Math.cos(G.player.yaw);

    const forward = -G.input.joyY;
    const strafe = G.input.joyX;

    const dx = (-sinY * forward + cosY * strafe) * moveSpeed * dt;
    const dz = (-cosY * forward - sinY * strafe) * moveSpeed * dt;

    const nextX = G.player.x + dx;
    const nextZ = G.player.z + dz;

    let blockedX = false;
    let blockedZ = false;
    const r = 0.32;

    for (let i = 0; i < G.colliders.length; i++) {
      const b = G.colliders[i];
      if (nextX + r > b.minX && nextX - r < b.maxX && G.player.z + r > b.minZ && G.player.z - r < b.maxZ) {
        blockedX = true;
      }
      if (G.player.x + r > b.minX && G.player.x - r < b.maxX && nextZ + r > b.minZ && nextZ - r < b.maxZ) {
        blockedZ = true;
      }
    }

    if (hitsCar(nextX, G.player.z)) blockedX = true;
    if (hitsCar(G.player.x, nextZ)) blockedZ = true;

    if (!blockedX) G.player.x = nextX;
    if (!blockedZ) G.player.z = nextZ;

    const onPorch = (G.player.x >= -18.5 && G.player.x <= -7.5 && G.player.z >= -10.5 && G.player.z <= -1.5);
    const targetEyeY = (onPorch ? 0.35 : 0) + 1.62;
    G.player.y += (targetEyeY - G.player.y) * Math.min(1, dt * 12);

    cam.position.set(G.player.x, G.player.y, G.player.z);
    cam.up.set(0, 1, 0);
    cam.rotation.order = 'YXZ';
    cam.rotation.y = G.player.yaw;
    cam.rotation.x = G.player.pitch;
    cam.rotation.z = 0;

    // Atualiza posição da maleta ou macaco se estiver carregando na mão
    const frontX = G.player.x - Math.sin(G.player.yaw) * 0.85;
    const frontZ = G.player.z - Math.cos(G.player.yaw) * 0.85;
    if (G.holdingItem === 'toolbox' && G.toolboxMesh) {
      G.toolboxMesh.position.set(frontX, G.player.y - 0.55, frontZ);
      G.toolboxMesh.rotation.y = G.player.yaw;
    } else if (G.holdingItem === 'jack' && G.jackMesh) {
      G.jackMesh.position.set(frontX, G.player.y - 0.65, frontZ);
      G.jackMesh.rotation.y = G.player.yaw;
    }
  }

  if (G.mode === 'drive') {
    car.updateMatrixWorld(true);
    if (G.camMode === 0) {
      const headLocal = new THREE.Vector3(0.38, 1.16, -0.10);
      cam.position.copy(headLocal.applyMatrix4(car.matrixWorld));
      cam.up.set(0, 1, 0);
      cam.rotation.order = 'YXZ';
      cam.rotation.y = car.rotation.y + Math.PI + G.player.yaw;
      cam.rotation.x = G.player.pitch;
      cam.rotation.z = 0;
    } else {
      let offsetLocal;
      if (G.camMode === 1) {
        const dist = 5.4;
        const ang = G.player.yaw;
        const camHeight = Math.max(0.65, Math.min(4.6, 2.25 - G.player.pitch * 2.2));
        offsetLocal = new THREE.Vector3(Math.sin(ang) * dist, camHeight, -Math.cos(ang) * dist);
      } else if (G.camMode === 2) {
        offsetLocal = new THREE.Vector3(2.9, 1.85, 4.4);
      } else if (G.camMode === 3) {
        offsetLocal = new THREE.Vector3(4.8, 1.65, 0.2);
      } else {
        offsetLocal = new THREE.Vector3(0, 2.15, -5.2);
      }
      cam.position.copy(offsetLocal.applyMatrix4(car.matrixWorld));
      cam.up.set(0, 1, 0);
      cam.lookAt(new THREE.Vector3(0, 0.88, 0.4).applyMatrix4(car.matrixWorld));
    }
  }

  // Limpa borda roxa de todos os parafusos antes do novo raycast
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

  raycaster.setFromCamera(new THREE.Vector2(0, 0), cam);
  const hits = raycaster.intersectObjects(G.interactables, false);

  let found = null;
  for (let i = 0; i < hits.length; i++) {
    if (hits[i].distance > 3.2) break;
    const obj = hits[i].object;
    // Ignora objetos invisíveis (peças já desmontadas ou fantasmas inativos)
    let visibleChain = true;
    obj.traverseAncestors((a) => { if (!a.visible) visibleChain = false; });
    if (!obj.visible || !visibleChain) continue;
    found = obj;
    break;
  }

  if (found) {
    const u = found.userData;
    G.currentTarget = u;

    // Se estiver com a chave de boca na mão e mirar num parafuso, acende a borda ROXA!
    if (u.action === 'bolt' && G.holdingItem === 'wrench') {
      u.outline.visible = true;
      hintEl.textContent = (u.tightened ? '🔧 Soltar: ' : '🔧 Apertar: ') + u.label;
    } else if (u.action === 'bolt') {
      hintEl.textContent = 'Pegue a Chave na Maleta para mexer no parafuso';
    } else {
      hintEl.textContent = 'Toque: ' + u.label;
    }
    hintEl.classList.remove('hidden');
  } else {
    G.currentTarget = null;
    hintEl.classList.add('hidden');
  }
};
