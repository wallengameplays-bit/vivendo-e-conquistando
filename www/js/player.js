window.updatePlayerAndCamera = function (dt, raycaster) {
  const G = window.Game;
  const cam = G.camera;
  const car = G.carGroup;
  if (!cam || !car) return;

  G.player.pitch = Math.max(-1.25, Math.min(1.25, G.player.pitch || 0));

  // Cria modelo 3D da Chave de Boca na mão do jogador na primeira vez
  if (!G.handWrenchMesh && G.scene) {
    const wg = new THREE.Group();
    const chrome = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.014, 0.24), chrome);
    wg.add(shaft);
    const head1 = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.016, 6), chrome);
    head1.position.z = -0.12;
    wg.add(head1);
    const head2 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 6), chrome);
    head2.position.z = 0.12;
    wg.add(head2);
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

    // Atualiza maleta ou macaco na mão
    const frontX = G.player.x - Math.sin(G.player.yaw) * 0.85;
    const frontZ = G.player.z - Math.cos(G.player.yaw) * 0.85;
    if (G.holdingItem === 'toolbox' && G.toolboxMesh) {
      G.toolboxMesh.position.set(frontX, G.player.y - 0.52, frontZ);
      G.toolboxMesh.rotation.y = G.player.yaw;
    } else if (G.holdingItem === 'jack' && G.jackMesh) {
      G.jackMesh.position.set(frontX, G.player.y - 0.65, frontZ);
      G.jackMesh.rotation.y = G.player.yaw;
    }

    // Chave de boca 3D visível no canto direito da mão
    if (G.handWrenchMesh) {
      G.handWrenchMesh.visible = (G.holdingItem === 'wrench');
      if (G.handWrenchMesh.visible) {
        cam.updateMatrixWorld(true);
        const wPos = new THREE.Vector3(0.24, -0.20, -0.46).applyMatrix4(cam.matrixWorld);
        G.handWrenchMesh.position.copy(wPos);
        G.handWrenchMesh.rotation.copy(cam.rotation);
        G.handWrenchMesh.rotateX(0.32);
        G.handWrenchMesh.rotateY(-0.28);
      }
    }
  } else if (G.handWrenchMesh) {
    G.handWrenchMesh.visible = false;
  }

  if (G.mode === 'drive') {
    car.updateMatrixWorld(true);
    if (G.camMode === 0) {
      // Câmera interna recuada para enxergar o topo do volante e o painel
      const headLocal = new THREE.Vector3(0.38, 1.13, -0.25);
      cam.position.copy(headLocal.applyMatrix4(car.matrixWorld));
      cam.up.set(0, 1, 0);
      cam.rotation.order = 'YXZ';
      cam.rotation.y = car.rotation.y + Math.PI + G.player.yaw;
      cam.rotation.x = G.player.pitch - 0.14;
      cam.rotation.z = 0;
    } else {
      let offsetLocal;
      if (G.camMode === 1) {
        const dist = G.extCamDist || 6.8;
        const ang = G.player.yaw;
        const camHeight = Math.max(0.85, Math.min(5.6, 2.55 - G.player.pitch * 2.4));
        offsetLocal = new THREE.Vector3(Math.sin(ang) * dist, camHeight, -Math.cos(ang) * dist);
      } else if (G.camMode === 2) {
        offsetLocal = new THREE.Vector3(3.8, 2.15, 5.8);
      } else if (G.camMode === 3) {
        offsetLocal = new THREE.Vector3(6.2, 1.95, 0.2);
      } else {
        offsetLocal = new THREE.Vector3(0, 2.45, -6.8);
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

  raycaster.setFromCamera(new THREE.Vector2(0, 0), cam);
  const hits = raycaster.intersectObjects(G.interactables, false);

  let found = null;
  for (let i = 0; i < hits.length; i++) {
    if (hits[i].distance > 3.2) break;
    const obj = hits[i].object;
    let visibleChain = true;
    obj.traverseAncestors((a) => { if (!a.visible) visibleChain = false; });
    if (!obj.visible || !visibleChain) continue;
    found = obj;
    break;
  }

  if (found) {
    const u = found.userData;
    G.currentTarget = u;

    if (u.action === 'bolt' && G.holdingItem === 'wrench') {
      u.outline.visible = true;
      hintEl.textContent = `🔧 Parafuso [${u.tightness}/3]: ${u.label} (Toque: Apertar | Segure: Soltar)`;
    } else if (u.action === 'bolt') {
      hintEl.textContent = `Parafuso [${u.tightness}/3] — Pegue a Chave na Maleta`;
    } else if (u.action === 'toolboxInteract') {
      if (G.holdingItem === 'wrench') hintEl.textContent = 'Toque: Guardar Chave na Maleta';
      else if (G.toolboxOpen) hintEl.textContent = 'Toque: Pegar Chave de Boca | Segure: Carregar Maleta';
      else hintEl.textContent = 'Toque: Abrir Maleta | Segure: Carregar Maleta';
    } else if (u.action === 'jackInteract') {
      if (G.jackCorner) hintEl.textContent = 'Toque: Bombear Macaco | Segure: Recolher Macaco';
      else hintEl.textContent = 'Toque: Pegar Macaco Jacaré';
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
    G.currentTarget = null;
    hintEl.classList.add('hidden');
  }
};
      
