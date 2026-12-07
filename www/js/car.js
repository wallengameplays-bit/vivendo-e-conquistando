window.buildCar = function (scene) {
  const G = window.Game;
  G.interactables = [];

  const car = new THREE.Group();
  car.position.set(5, 0, -6);
  scene.add(car);
  G.carGroup = car;

  const bodyMat = new THREE.MeshLambertMaterial({ color: G.carColor });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
  const chromeMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
  const leatherMat = new THREE.MeshLambertMaterial({ color: 0xc27849 });
  const glassMat = new THREE.MeshLambertMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  // Cria vidro lateral trapezoidal exato (sem sobrar pontas fora das colunas)
  function createSideGlass(zBottomFront, zBottomRear, zTopFront, zTopRear, height) {
    const geom = new THREE.BufferGeometry();
    const vertices = new Float32Array([
      0, 0,      zBottomFront,
      0, 0,      zBottomRear,
      0, height, zTopRear,
      0, 0,      zBottomFront,
      0, height, zTopRear,
      0, height, zTopFront
    ]);
    geom.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geom.computeVertexNormals();
    const mesh = new THREE.Mesh(geom, glassMat);
    mesh.renderOrder = 2;
    return mesh;
  }

  // ==========================================
  // 1. CHASSI, ASSOALHO E SOLEIRAS SEGMENTADAS (SEM ATRAVESSAR RODAS)
  // ==========================================
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.85), darkMetal);
  cabinFloor.position.set(0, 0.28, -0.10);
  car.add(cabinFloor);

  const trunkFloor = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.07, 0.95), darkMetal);
  trunkFloor.position.set(0, 0.32, -1.48);
  car.add(trunkFloor);

  [-0.42, 0.42].forEach((lx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.25), darkMetal);
    rail.position.set(lx, 0.30, 1.35);
    car.add(rail);
  });

  const firewallFront = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.40, 0.06), darkMetal);
  firewallFront.position.set(0, 0.48, 0.78);
  car.add(firewallFront);

  const firewallRear = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.40, 0.06), darkMetal);
  firewallRear.position.set(0, 0.48, -1.00);
  car.add(firewallRear);

  // Soleiras divididas apenas fora dos vãos das rodas (Z = +1.36 e Z = -1.36 ficam 100% livres)
  [-0.81, 0.81].forEach((sx) => {
    // Trecho central entre as rodas dianteira e traseira (Z de -1.02 até +1.02)
    const midRocker = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 2.04), bodyMat);
    midRocker.position.set(sx, 0.33, 0);
    car.add(midRocker);

    // Trecho curto à frente da roda dianteira
    const frontRocker = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.28), bodyMat);
    frontRocker.position.set(sx, 0.33, 1.84);
    car.add(frontRocker);

    // Trecho curto atrás da roda traseira
    const rearRocker = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.26), bodyMat);
    rearRocker.position.set(sx, 0.33, -1.83);
    car.add(rearRocker);
  });

  // ==========================================
  // 2. PARA-LAMAS FECHADOS E CAIXAS DE RODA LIMPAS
  // ==========================================
  [-0.76, 0.76].forEach((fx) => {
    const innerSign = fx > 0 ? -1 : 1;

    // --- PARA-LAMA DIANTEIRO (centro da roda Z = 1.36, raio = 0.26) ---
    const fenderTopF = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.14, 1.26), bodyMat);
    fenderTopF.position.set(fx, 0.67, 1.38);
    car.add(fenderTopF);

    const archLipF = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.08, 0.62), bodyMat);
    archLipF.position.set(fx, 0.57, 1.36);
    car.add(archLipF);

    const fFront = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, 0.32), bodyMat);
    fFront.position.set(fx, 0.48, 1.84);
    car.add(fFront);

    const fBack = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, 0.28), bodyMat);
    fBack.position.set(fx, 0.48, 0.90);
    car.add(fBack);

    const wellInnerF = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.68), darkMetal);
    wellInnerF.position.set(fx + innerSign * 0.11, 0.49, 1.36);
    car.add(wellInnerF);

    // --- PARA-LAMA TRASEIRO (centro da roda Z = -1.36, raio = 0.26) ---
    const fenderTopR = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.15, 0.98), bodyMat);
    fenderTopR.position.set(fx, 0.68, -1.48);
    fenderTopR.rotation.x = -0.04;
    car.add(fenderTopR);

    const archLipR = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.08, 0.60), bodyMat);
    archLipR.position.set(fx, 0.57, -1.36);
    car.add(archLipR);

    const rFront = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, 0.22), bodyMat);
    rFront.position.set(fx, 0.48, -0.95);
    car.add(rFront);

    const rBack = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, 0.30), bodyMat);
    rBack.position.set(fx, 0.48, -1.82);
    car.add(rBack);

    const wellInnerR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.64), darkMetal);
    wellInnerR.position.set(fx + innerSign * 0.11, 0.49, -1.36);
    car.add(wellInnerR);
  });

  // Frente clássica com grade central e 4 faróis redondos
  const frontNose = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.32, 0.16), bodyMat);
  frontNose.position.set(0, 0.55, 1.98);
  car.add(frontNose);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.06), chromeMat);
  grille.position.set(0, 0.55, 2.05);
  car.add(grille);

  const grilleInner = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.13, 0.07), darkMetal);
  grilleInner.position.set(0, 0.55, 2.055);
  car.add(grilleInner);

  const headlightMeshes = [];
  [-0.66, -0.46, 0.46, 0.66].forEach((hx) => {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 14), chromeMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(hx, 0.56, 2.05);
    car.add(rim);

    const lensMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 14), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(hx, 0.56, 2.055);
    car.add(lens);
    headlightMeshes.push(lensMat);
  });

  const headBeam = new THREE.SpotLight(0xfef9c3, 0, 38, Math.PI / 4, 0.45, 1.1);
  headBeam.position.set(0, 0.66, 2.10);
  headBeam.target.position.set(0, 0.2, 16);
  car.add(headBeam);
  car.add(headBeam.target);

  function buildCartoonBumper(zPos, dir) {
    const grp = new THREE.Group();
    grp.position.set(0, 0.36, zPos);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.12, 0.14), chromeMat);
    grp.add(bar);
    [-0.52, 0.52].forEach((ox) => {
      const overRider = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.20, 0.16), chromeMat);
      overRider.position.set(ox, 0.02, dir * 0.02);
      grp.add(overRider);
    });
    car.add(grp);
  }
  buildCartoonBumper(2.10, 1);
  buildCartoonBumper(-2.04, -1);

  const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.32, 0.14), bodyMat);
  rearPanel.position.set(0, 0.55, -1.94);
  car.add(rearPanel);

  const tailLights = [];
  [-0.60, 0.60].forEach((tx) => {
    const tMat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.06), tMat);
    tail.position.set(tx, 0.58, -2.00);
    car.add(tail);
    tailLights.push(tMat);
  });

  // ==========================================
  // 3. CABINE CARTOON ALTA, COLUNAS E VIDROS TRASEIROS COMPLETOS
  // ==========================================
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.07, 1.24), bodyMat);
  roof.position.set(0, 1.62, -0.14);
  car.add(roof);

  const pillarSpecs = [
    [-0.66, 1.18,  0.60, -0.32, -0.18],
    [ 0.66, 1.18,  0.60, -0.32,  0.18],
    [-0.68, 1.18, -0.18,  0.00, -0.17],
    [ 0.68, 1.18, -0.18,  0.00,  0.17],
    [-0.66, 1.18, -0.88,  0.26, -0.18],
    [ 0.66, 1.18, -0.88,  0.26,  0.18]
  ];
  pillarSpecs.forEach(([px, py, pz, rx, rz]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.94, 0.065), bodyMat);
    p.position.set(px, py, pz);
    p.rotation.set(rx, 0, rz);
    car.add(p);
  });

  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.94), glassMat);
  windshield.position.set(0, 1.18, 0.61);
  windshield.rotation.x = -0.32;
  windshield.renderOrder = 2;
  car.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.92), glassMat);
  rearGlass.position.set(0, 1.18, -0.89);
  rearGlass.rotation.x = Math.PI + 0.26;
  rearGlass.renderOrder = 2;
  car.add(rearGlass);

  // Laterais traseiras (lata externa, forro interno caramelo e vidro lateral traseiro em trapézio)
  [-0.81, 0.81].forEach((sx) => {
    const sign = sx > 0 ? 1 : -1;
    const quarterExt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.30, 0.56), bodyMat);
    quarterExt.position.set(sx, 0.58, -0.54);
    car.add(quarterExt);

    const quarterTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.52), leatherMat);
    quarterTrim.position.set(sx - sign * 0.035, 0.58, -0.54);
    car.add(quarterTrim);

    // Vidro lateral traseiro (entre a coluna B em Z = -0.18 e a coluna C inclinada até Z = -0.76 no topo)
    const rearSideFrame = new THREE.Group();
    rearSideFrame.position.set(sx, 0.73, 0);
    rearSideFrame.rotation.z = sign * 0.17;
    car.add(rearSideFrame);

    const rearSideGlass = createSideGlass(-0.20, -0.96, -0.20, -0.75, 0.88);
    rearSideFrame.add(rearSideGlass);
  });

  // ==========================================
  // 4. INTERIOR, BANCOS, PAINEL E VOLANTE
  // ==========================================
  [-0.38, 0.38].forEach((bx) => {
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.46), leatherMat);
    seatBase.position.set(bx, 0.39, -0.02);
    car.add(seatBase);

    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.11), leatherMat);
    seatBack.position.set(bx, 0.67, -0.23);
    seatBack.rotation.x = -0.14;
    car.add(seatBack);
  });

  const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.46), leatherMat);
  rearSeat.position.set(0, 0.39, -0.60);
  car.add(rearSeat);

  const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.50, 0.12), leatherMat);
  rearBack.position.set(0, 0.67, -0.81);
  car.add(rearBack);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 0.32), darkMetal);
  dash.position.set(0, 0.70, 0.62);
  car.add(dash);

  const clusterMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.12, 0.04), clusterMat);
  cluster.position.set(0.38, 0.74, 0.45);
  car.add(cluster);

  const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), darkMetal);
  steerCol.position.set(0.38, 0.71, 0.43);
  steerCol.rotation.x = Math.PI / 2 + 0.52;
  car.add(steerCol);

  const steerBase = new THREE.Group();
  steerBase.position.set(0.38, 0.76, 0.34);
  steerBase.rotation.x = 0.52;
  car.add(steerBase);

  const wheelSpinGroup = new THREE.Group();
  steerBase.add(wheelSpinGroup);

  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 20), darkMetal);
  wheelSpinGroup.add(wheelRim);
  const wheelSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.028, 0.02), chromeMat);
  wheelSpinGroup.add(wheelSpoke);
  const wheelBottomSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, 0.02), chromeMat);
  wheelBottomSpoke.position.y = -0.07;
  wheelSpinGroup.add(wheelBottomSpoke);

  [0.50, 0.38, 0.26].forEach((px) => {
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.03), chromeMat);
    pedal.position.set(px, 0.37, 0.66);
    car.add(pedal);
  });

  const keyPivot = new THREE.Group();
  keyPivot.position.set(0.22, 0.67, 0.45);
  car.add(keyPivot);

  const keyCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 10), chromeMat);
  keyCylinder.rotation.x = Math.PI / 2;
  keyPivot.add(keyCylinder);

  const keyBlade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.042, 0.04), chromeMat);
  keyBlade.position.set(0, -0.014, -0.024);
  keyPivot.add(keyBlade);

  const keyHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.14, 0.14),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  keyHitbox.userData = { action: 'ignition', label: 'Girar Chave (Ignição)' };
  keyPivot.add(keyHitbox);
  G.interactables.push(keyHitbox);

  const lightBtnMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.055, 0.045),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  lightBtnMesh.position.set(0.62, 0.73, 0.45);
  car.add(lightBtnMesh);

  const lightHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.15, 0.15),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  lightHitbox.userData = { action: 'headlights', label: 'Interruptor Faróis' };
  lightBtnMesh.add(lightHitbox);
  G.interactables.push(lightHitbox);

  const shifterPivot = new THREE.Group();
  shifterPivot.position.set(0, 0.33, 0.26);
  car.add(shifterPivot);

  const shifterStick = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 0.25, 8), chromeMat);
  shifterStick.position.y = 0.125;
  shifterPivot.add(shifterStick);

  const shifterKnob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 10), darkMetal);
  shifterKnob.position.y = 0.25;
  shifterPivot.add(shifterKnob);

  // ==========================================
  // 5. MOTOR E ESTEPE
  // ==========================================
  const engineBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.30, 0.50),
    new THREE.MeshLambertMaterial({ color: 0x2563eb })
  );
  engineBlock.position.set(0, 0.46, 1.35);
  car.add(engineBlock);

  const airFilter = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 14), darkMetal);
  airFilter.position.set(0, 0.65, 1.33);
  car.add(airFilter);

  const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 16), darkMetal);
  spareTire.position.set(0, 0.42, -1.48);
  car.add(spareTire);

  // ==========================================
  // 6. PORTAS COM VIDRO TRAPEZOIDAL ALINHADO À COLUNA A, CAPÔ E PORTA-MALAS
  // ==========================================
  function buildDoor(isLeft) {
    const sign = isLeft ? 1 : -1;
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.80, 0.58, 0.68);
    car.add(pivot);

    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.30, 0.88), bodyMat);
    outer.position.set(0, 0, -0.44);
    pivot.add(outer);

    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.84), leatherMat);
    inner.position.set(-sign * 0.035, 0, -0.44);
    pivot.add(inner);

    // Moldura e vidro trapezoidal (acompanha exatamente a inclinação da coluna A na frente)
    const windowFrame = new THREE.Group();
    windowFrame.position.set(0, 0.15, 0);
    windowFrame.rotation.z = sign * 0.17;
    pivot.add(windowFrame);

    // Base do vidro vai de Z = 0 até -0.84; topo vai de Z = -0.25 até -0.84 (sem passar da coluna A!)
    const dGlass = createSideGlass(0.0, -0.84, -0.25, -0.84, 0.88);
    windowFrame.add(dGlass);

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.62), bodyMat);
    topBar.position.set(0, 0.88, -0.54);
    windowFrame.add(topBar);

    const frontSlantBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.91, 0.04), bodyMat);
    frontSlantBar.position.set(0, 0.44, -0.125);
    frontSlantBar.rotation.x = -0.275;
    windowFrame.add(frontSlantBar);

    const rearBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.88, 0.04), bodyMat);
    rearBar.position.set(0, 0.44, -0.84);
    windowFrame.add(rearBar);

    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.06), chromeMat);
    mirror.position.set(sign * 0.10, 0.22, -0.14);
    pivot.add(mirror);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.95, 0.90),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(0, 0.35, -0.44);
    hit.userData = {
      action: isLeft ? 'doorL' : 'doorR',
      label: isLeft ? 'Abrir/Fechar Porta Esq.' : 'Abrir/Fechar Porta Dir.'
    };
    pivot.add(hit);
    G.interactables.push(hit);

    return pivot;
  }

  G.parts.doorL.pivot = buildDoor(true);
  G.parts.doorR.pivot = buildDoor(false);

  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(0, 0.74, 0.76);
  car.add(hoodPivot);

  const hoodMesh = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.045, 1.24), bodyMat);
  hoodMesh.position.set(0, -0.015, 0.62);
  hoodMesh.rotation.x = 0.04;
  hoodPivot.add(hoodMesh);

  const hoodHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.32, 0.24, 1.26),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hoodHit.position.set(0, 0.04, 0.62);
  hoodHit.userData = { action: 'hood', label: 'Abrir/Fechar Capô' };
  hoodPivot.add(hoodHit);
  G.interactables.push(hoodHit);
  G.parts.hood.pivot = hoodPivot;

  const trunkPivot = new THREE.Group();
  trunkPivot.position.set(0, 0.75, -1.02);
  car.add(trunkPivot);

  const trunkMesh = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.045, 0.92), bodyMat);
  trunkMesh.position.set(0, -0.015, -0.46);
  trunkMesh.rotation.x = -0.04;
  trunkPivot.add(trunkMesh);

  const trunkHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.32, 0.24, 0.94),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  trunkHit.position.set(0, 0.04, -0.46);
  trunkHit.userData = { action: 'trunk', label: 'Abrir/Fechar Porta-Malas' };
  trunkPivot.add(trunkHit);
  G.interactables.push(trunkHit);
  G.parts.trunk.pivot = trunkPivot;

  // ==========================================
  // 7. QUATRO RODAS LIVRES NAS CAIXAS DE RODA
  // ==========================================
  const wheels = [];
  const wheelCoords = [
    [ 0.76, 0.26,  1.36, true],
    [-0.76, 0.26,  1.36, true],
    [ 0.76, 0.26, -1.36, false],
    [-0.76, 0.26, -1.36, false]
  ];
  wheelCoords.forEach(([wx, wy, wz, isFront]) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, wy, wz);
    car.add(steerPivot);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.17, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    spinGroup.add(tire);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.18, 14), chromeMat);
    hub.rotation.z = Math.PI / 2;
    spinGroup.add(hub);

    const sideSign = wx > 0 ? 1 : -1;
    const lugAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
    lugAngles.forEach((ang) => {
      const lug = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.032, 0.032), darkMetal);
      lug.position.set(sideSign * 0.092, Math.sin(ang) * 0.075, Math.cos(ang) * 0.075);
      spinGroup.add(lug);

      const tread = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.02, 0.04), darkMetal);
      tread.position.set(0, Math.sin(ang) * 0.258, Math.cos(ang) * 0.258);
      tread.rotation.x = -ang;
      spinGroup.add(tread);
    });

    wheels.push({ steerPivot, spinGroup, isFront });
  });

  // ==========================================
  // 8. ATUALIZAÇÃO VISUAL DO CARRO
  // ==========================================
  G.updateCarVisuals = function (dt) {
    ['doorL', 'doorR', 'hood', 'trunk'].forEach((k) => {
      const p = G.parts[k];
      const target = p.open ? 1 : 0;
      p.anim += (target - p.anim) * Math.min(1, dt * 8);
    });
    G.parts.doorL.pivot.rotation.y = -1.12 * G.parts.doorL.anim;
    G.parts.doorR.pivot.rotation.y =  1.12 * G.parts.doorR.anim;
    G.parts.hood.pivot.rotation.x  = -0.82 * G.parts.hood.anim;
    G.parts.trunk.pivot.rotation.x =  0.85 * G.parts.trunk.anim;

    keyPivot.rotation.z = -G.ignition * 0.55;
    clusterMat.color.setHex(G.ignition >= 1 ? 0x38bdf8 : 0x0f172a);

    const on = G.headlights && G.ignition >= 1;
    headBeam.intensity = on ? 2.4 : 0;
    headlightMeshes.forEach((m) => m.color.setHex(on ? 0xfef08a : 0x94a3b8));
    tailLig
