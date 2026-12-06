window.updatePlayerAndCamera = function (dt, raycaster) {
  const G = window.Game;
  const cam = G.camera;
  const car = G.carGroup;
  if (!cam || !car) return;

  // ==========================================
  // 1. MODO A PÉ (1ª PESSOA NA FAZENDA)
  // ==========================================
  if (G.mode === 'walk') {
    const moveSpeed = 4.2;
    const sinY = Math.sin(G.player.yaw);
    const cosY = Math.cos(G.player.yaw);

    // Frente (-sinY, -cosY) e Direita (cosY, -sinY)
    const forward = -G.input.joyY;
    const strafe = G.input.joyX;

    const dx = (-sinY * forward + cosY * strafe) * moveSpeed * dt;
    const dz = (-cosY * forward - sinY * strafe) * moveSpeed * dt;

    const nextX = G.player.x + dx;
    const nextZ = G.player.z + dz;

    // Checa colisão do jogador com paredes/pilares/árvores
    let blockedX = false;
    let blockedZ = false;
    const r = 0.35;

    for (let i = 0; i < G.colliders.length; i++) {
      const b = G.colliders[i];
      if (nextX + r > b.minX && nextX - r < b.maxX && G.player.z + r > b.minZ && G.player.z - r < b.maxZ) {
        blockedX = true;
      }
      if (G.player.x + r > b.minX && G.player.x - r < b.maxX && nextZ + r > b.minZ && nextZ - r < b.maxZ) {
        blockedZ = true;
      }
    }

    // Evita atravessar o corpo do Sedã
    const distCarX = Math.abs(nextX - car.position.x);
    const distCarZ = Math.abs(nextZ - car.position.z);
    if (distCarX < 1.15 && distCarZ < 2.4) {
      blockedX = true;
      blockedZ = true;
    }

    if (!blockedX) G.player.x = nextX;
    if (!blockedZ) G.player.z = nextZ;

    // Altura do chão (varanda elevada em X [-18.5..-7.5], Z [-10.5..-1.5])
    const onPorch = (G.player.x >= -18.5 && G.player.x <= -7.5 && G.player.z >= -10.5 && G.player.z <= -1.5);
    const targetEyeY = (onPorch ? 0.35 : 0) + 1.62;
    G.player.y += (targetEyeY - G.player.y) * Math.min(1, dt * 12);

    cam.position.set(G.player.x, G.player.y, G.player.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.y = G.player.yaw;
    cam.rotation.x = G.player.pitch;
  }

  // ==========================================
  // 2. MODO DIRIGINDO (CÂMERAS DO VEÍCULO)
  // ==========================================
  if (G.mode === 'drive') {
    car.updateMatrixWorld(true);

    if (G.camMode === 0) {
      // Câmera Interna fixada na cabeça do motorista (lado esquerdo +X = 0.42)
      const headLocal = new THREE.Vector3(0.42, 1.14, -0.14);
      const headWorld = headLocal.applyMatrix4(car.matrixWorld);
      cam.position.copy(headWorld);

      cam.rotation.order = 'YXZ';
      cam.rotation.y = car.rotation.y + Math.PI + G.player.yaw;
      cam.rotation.x = G.player.pitch;
    } else {
      // Câmeras externas: 1 (360°), 2 (Frente 3/4), 3 (Lateral), 4 (Traseira)
      let offsetLocal;
      if (G.camMode === 1) {
        const dist = 5.4;
        const ang = G.player.yaw;
        offsetLocal = new THREE.Vector3(Math.sin(ang) * dist, 2.25 + G.player.pitch * 2.0, -Math.cos(ang) * dist);
      } else if (G.camMode === 2) {
        offsetLocal = new THREE.Vector3(2.9, 1.85, 4.4);
      } else if (G.camMode === 3) {
        offsetLocal = new THREE.Vector3(4.8, 1.65, 0.2);
      } else {
        offsetLocal = new THREE.Vector3(0, 2.15, -5.2);
      }

      const camPos = offsetLocal.applyMatrix4(car.matrixWorld);
      cam.position.copy(camPos);

      const lookTarget = new THREE.Vector3(0, 0.88, 0.4).applyMatrix4(car.matrixWorld);
      cam.lookAt(lookTarget);
    }
  }

  // ==========================================
  // 3. MIRA INTERATIVA (RAYCAST CENTRAL)
  // ==========================================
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

  if (hits.length > 0 && hits[0].distance <= 3.2) {
    const obj = hits[0].object;
    G.currentTarget = obj.userData;
    hintEl.textContent = 'Toque: ' + obj.userData.label;
    hintEl.classList.remove('hidden');
  } else {
    G.currentTarget = null;
    hintEl.classList.add('hidden');
  }
};
                        
