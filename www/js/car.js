window.buildCar = function (scene) {
  const G = window.Game;
  G.interactables = [];

  const car = new THREE.Group();
  car.position.set(5, 0, -6);
  scene.add(car);
  G.carGroup = car;

  const bodyMat = new THREE.MeshLambertMaterial({ color: G.carColor });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const castIron = new THREE.MeshLambertMaterial({ color: 0x475569 });
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
  const chromeMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
  const leatherMat = new THREE.MeshLambertMaterial({ color: 0xc27849 });
  const amberMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const glassMat = new THREE.MeshLambertMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false
  });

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
  // 1. CHASSI, ASSOALHO E POÇO DO ESTEPE
  // ==========================================
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.85), darkMetal);
  cabinFloor.position.set(0, 0.28, -0.10);
  car.add(cabinFloor);

  const trunkFloorFront = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.06, 0.22), darkMetal);
  trunkFloorFront.position.set(0, 0.42, -1.12);
  car.add(trunkFloorFront);

  const trunkFloorRear = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.06, 0.20), darkMetal);
  trunkFloorRear.position.set(0, 0.42, -1.86);
  car.add(trunkFloorRear);

  [-0.50, 0.50].forEach((tx) => {
    const trunkSideDeck = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.56), darkMetal);
    trunkSideDeck.position.set(tx, 0.42, -1.49);
    car.add(trunkSideDeck);
  });

  const wellBottom = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.58), darkMetal);
  wellBottom.position.set(0, 0.24, -1.49);
  car.add(wellBottom);

  const wellWallF = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.04), castIron);
  wellWallF.position.set(0, 0.33, -1.21);
  car.add(wellWallF);

  const wellWallB = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.04), castIron);
  wellWallB.position.set(0, 0.33, -1.77);
  car.add(wellWallB);

  [-0.28, 0.28].forEach((wx) => {
    const wellSide = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.58), castIron);
    wellSide.position.set(wx, 0.33, -1.49);
    car.add(wellSide);
  });

  [-0.42, 0.42].forEach((lx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.25), darkMetal);
    rail.position.set(lx, 0.30, 1.35);
    car.add(rail);
  });

  const firewallFront = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.42, 0.06), darkMetal);
  firewallFront.position.set(0, 0.49, 0.78);
  car.add(firewallFront);

  const firewallRear = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.42, 0.06), darkMetal);
  firewallRear.position.set(0, 0.49, -1.00);
  car.add(firewallRear);

  [-0.81, 0.81].forEach((sx) => {
    const midRocker = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 2.04), bodyMat);
    midRocker.position.set(sx, 0.33, 0);
    car.add(midRocker);

    const frontRocker = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.28), bodyMat);
    frontRocker.position.set(sx, 0.33, 1.84);
    car.add(frontRocker);

    const rearRocker = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.26), bodyMat);
    rearRocker.position.set(sx, 0.33, -1.83);
    car.add(rearRocker);
  });

  [-0.76, 0.76].forEach((fx) => {
    const innerSign = fx > 0 ? -1 : 1;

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

  // ==========================================
  // 2. FRENTE ESTILO CHEVETTE TUBARÃO (INCLINADA)
  // ==========================================
  const frontNose = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.34, 0.20), bodyMat);
  frontNose.position.set(0, 0.55, 1.98);
  frontNose.rotation.x = 0.20;
  car.add(frontNose);

  const frontChin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.12, 0.16), bodyMat);
  frontChin.position.set(0, 0.33, 1.98);
  car.add(frontChin);

  // Grade preta com 4 frisos horizontais cromados
  const grilleInner = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.06), darkMetal);
  grilleInner.position.set(0, 0.56, 2.06);
  grilleInner.rotation.x = 0.20;
  car.add(grilleInner);

  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.018, 0.03), chromeMat);
    slat.position.set(0, 0.49 + i * 0.046, 2.075 + i * 0.009);
    slat.rotation.x = 0.20;
    car.add(slat);
  }

  // Faróis redondos do Chevette Tubarão dentro de molduras quadradas
  const headlightMeshes = [];
  [-0.63, 0.63].forEach((hx) => {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.07), darkMetal);
    bezel.position.set(hx, 0.56, 2.06);
    bezel.rotation.x = 0.20;
    car.add(bezel);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.07, 16), chromeMat);
    rim.rotation.x = Math.PI / 2 + 0.20;
    rim.position.set(hx, 0.56, 2.075);
    car.add(rim);

    const lensMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 16), lensMat);
    lens.rotation.x = Math.PI / 2 + 0.20;
    lens.position.set(hx, 0.56, 2.08);
    car.add(lens);
    headlightMeshes.push(lensMat);

    // Seta laranja abaixo do para-choque dianteiro
    const turnSignal = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.05), amberMat);
    turnSignal.position.set(hx, 0.31, 2.06);
    car.add(turnSignal);
  });

  const headBeam = new THREE.SpotLight(0xfef9c3, 0, 38, Math.PI / 4, 0.45, 1.1);
  headBeam.position.set(0, 0.66, 2.10);
  headBeam.target.position.set(0, 0.2, 16);
  car.add(headBeam);
  car.add(headBeam.target);

  function buildCartoonBumper(zPos, dir) {
    const grp = new THREE.Group();
    grp.position.set(0, 0.38, zPos);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.11, 0.14), chromeMat);
    grp.add(bar);
    [-0.44, 0.44].forEach((ox) => {
      const overRider = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.21, 0.16), chromeMat);
      overRider.position.set(ox, 0.02, dir * 0.02);
      grp.add(overRider);
    });
    car.add(grp);
  }
  buildCartoonBumper(2.13, 1);
  buildCartoonBumper(-2.04, -1);

  const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.32, 0.14), bodyMat);
  rearPanel.position.set(0, 0.55, -1.94);
  car.add(rearPanel);

  const tailLights = [];
  [-0.58, 0.58].forEach((tx) => {
    const tMat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.06), tMat);
    tail.position.set(tx, 0.58, -2.00);
    car.add(tail);
    tailLights.push(tMat);
  });
    // ==========================================
  // 3. CABINE, COLUNAS E ALETAS DO TUBARÃO
  // ==========================================
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.07, 1.24), bodyMat);
  roof.position.set(0, 1.62, -0.14);
  car.add(roof);

  const pillarSpecs = [
    [-0.66, 1.18,  0.60, -0.32, -0.18, 0.065],
    [ 0.66, 1.18,  0.60, -0.32,  0.18, 0.065],
    [-0.68, 1.18, -0.18,  0.00, -0.17, 0.065],
    [ 0.68, 1.18, -0.18,  0.00,  0.17, 0.065],
    [-0.66, 1.18, -0.88,  0.26, -0.18, 0.18],
    [ 0.66, 1.18, -0.88,  0.26,  0.18, 0.18]
  ];
  pillarSpecs.forEach(([px, py, pz, rx, rz, depth]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.94, depth), bodyMat);
    p.position.set(px, py, pz);
    p.rotation.set(rx, 0, rz);
    car.add(p);
  });

  // Aletas pretas de ventilação na coluna traseira (marca registrada do Tubarão)
  [-0.71, 0.71].forEach((vx) => {
    for (let v = 0; v < 4; v++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.11), darkMetal);
      vent.position.set(vx, 1.02 + v * 0.065, -0.88 + v * 0.016);
      vent.rotation.z = vx > 0 ? 0.18 : -0.18;
      car.add(vent);
    }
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

  [-0.81, 0.81].forEach((sx) => {
    const sign = sx > 0 ? 1 : -1;
    const quarterExt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.30, 0.56), bodyMat);
    quarterExt.position.set(sx, 0.58, -0.54);
    car.add(quarterExt);

    const quarterTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.52), leatherMat);
    quarterTrim.position.set(sx - sign * 0.035, 0.58, -0.54);
    car.add(quarterTrim);

    const rearSideFrame = new THREE.Group();
    rearSideFrame.position.set(sx, 0.73, 0);
    rearSideFrame.rotation.z = sign * 0.17;
    car.add(rearSideFrame);

    const rearSideGlass = createSideGlass(-0.20, -0.96, -0.20, -0.75, 0.88);
    rearSideFrame.add(rearSideGlass);
  });

  // ==========================================
  // 4. INTERIOR CARAMELO, PAINEL E VOLANTE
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
  // 5. MOTOR COMPLETO E ESTEPE
  // ==========================================
  G.engineParts = {};
  const engineBay = new THREE.Group();
  car.add(engineBay);

  const oilPan = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.46), darkMetal);
  oilPan.position.set(0, 0.31, 1.32);
  engineBay.add(oilPan);
  G.engineParts.oilPan = oilPan;

  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.48), castIron);
  engineBlock.position.set(0, 0.45, 1.32);
  engineBay.add(engineBlock);
  G.engineParts.block = engineBlock;

  G.engineParts.pistons = [];
  [-0.16, -0.055, 0.055, 0.16].forEach((pz) => {
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.06, 12), chromeMat);
    piston.position.set(0, 0.54, 1.32 + pz);
    engineBay.add(piston);
    G.engineParts.pistons.push(piston);
  });

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.59, 1.32);
  const cylHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.46), chromeMat);
  headGroup.add(cylHead);
  const valveCover = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.06, 0.42),
    new THREE.MeshLambertMaterial({ color: 0x2563eb })
  );
  valveCover.position.y = 0.06;
  headGroup.add(valveCover);
  const airFilter = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 14), darkMetal);
  airFilter.position.set(0, 0.11, -0.02);
  headGroup.add(airFilter);
  engineBay.add(headGroup);
  G.engineParts.head = headGroup;

  const radGroup = new THREE.Group();
  radGroup.position.set(0, 0.48, 1.84);
  const radCore = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.30, 0.06), darkMetal);
  radGroup.add(radCore);
  const radCap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10), chromeMat);
  radCap.position.set(0.18, 0.16, 0);
  radGroup.add(radCap);
  const radHose = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.30, 8), darkMetal);
  radHose.rotation.x = Math.PI / 2;
  radHose.position.set(0, 0.10, -0.16);
  radGroup.add(radHose);
  engineBay.add(radGroup);
  G.engineParts.radiator = radGroup;

  const batGroup = new THREE.Group();
  batGroup.position.set(-0.46, 0.46, 1.62);
  const batBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.16), darkMetal);
  batGroup.add(batBox);
  const batTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.16), castIron);
  batTop.position.y = 0.095;
  batGroup.add(batTop);
  const posPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.03, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  posPole.position.set(-0.06, 0.115, 0.04);
  batGroup.add(posPole);
  const negPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.03, 8), chromeMat);
  negPole.position.set(0.06, 0.115, 0.04);
  batGroup.add(negPole);
  engineBay.add(batGroup);
  G.engineParts.battery = batGroup;

  const brakeResGroup = new THREE.Group();
  brakeResGroup.position.set(0.42, 0.62, 0.90);
  const masterCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 10), castIron);
  masterCyl.rotation.x = Math.PI / 2;
  brakeResGroup.add(masterCyl);
  const fluidCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.038, 0.09, 12),
    new THREE.MeshLambertMaterial({ color: 0xfef08a })
  );
  fluidCup.position.set(0, 0.07, 0.02);
  brakeResGroup.add(fluidCup);
  const fluidCap = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.02, 12), darkMetal);
  fluidCap.position.set(0, 0.12, 0.02);
  brakeResGroup.add(fluidCap);
  engineBay.add(brakeResGroup);
  G.engineParts.brakeReservoir = brakeResGroup;

  const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.13, 16), tireMat);
  spareTire.position.set(0, 0.34, -1.49);
  car.add(spareTire);

  const spareRim = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.135, 14), chromeMat);
  spareRim.position.set(0, 0.34, -1.49);
  car.add(spareRim);
      // ==========================================
  // 6. PORTAS, CAPÔ, PORTA-MALAS E RODAS
  // ==========================================
  function buildDoor(isLeft) {
    const sign = isLeft ? 1 : -1;
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.80, 0.58, 0.68);
    car.add(pivot);

    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.30, 0.88), bodyMat);
    outer.position.set(0, 0, -0.44);
    pivot.add(outer);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.12), chromeMat);
    handle.position.set(sign * 0.035, 0.09, -0.76);
    pivot.add(handle);

    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.84), leatherMat);
    inner.position.set(-sign * 0.035, 0, -0.44);
    pivot.add(inner);

    const windowFrame = new THREE.Group();
    windowFrame.position.set(0, 0.15, 0);
    windowFrame.rotation.z = sign * 0.17;
    pivot.add(windowFrame);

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

  // Emblema cromado WMC na ponta dianteira do capô do Tubarão
  const hoodEmblem = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.04), chromeMat);
  hoodEmblem.position.set(0, -0.025, 1.23);
  hoodPivot.add(hoodEmblem);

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

  const trunkMesh = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.045, 0.90), bodyMat);
  trunkMesh.position.set(0, -0.02, -0.45);
  trunkMesh.rotation.x = -0.04;
  trunkPivot.add(trunkMesh);

  const trunkHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.32, 0.24, 0.92),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  trunkHit.position.set(0, 0.04, -0.45);
  trunkHit.userData = { action: 'trunk', label: 'Abrir/Fechar Porta-Malas' };
  trunkPivot.add(trunkHit);
  G.interactables.push(trunkHit);
  G.parts.trunk.pivot = trunkPivot;

  // Rodas completas com calotas cromadas e parafusos
  const wheels = [];
  const wheelDefs = [
    { x:  0.76, y: 0.27, z:  1.36, isFront: true },
    { x: -0.76, y: 0.27, z:  1.36, isFront: true },
    { x:  0.76, y: 0.27, z: -1.36, isFront: false },
    { x: -0.76, y: 0.27, z: -1.36, isFront: false }
  ];

  wheelDefs.forEach(({ x: wx, y: wy, z: wz, isFront }) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, wy, wz);
    car.add(steerPivot);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.17, 18), tireMat);
    tire.rotation.z = Math.PI / 2;
    spinGroup.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.175, 16), chromeMat);
    rim.rotation.z = Math.PI / 2;
    spinGroup.add(rim);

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
    tailLights.forEach((m) => m.color.setHex(on ? 0xef4444 : 0x7f1d1d));
    lightBtnMesh.material.color.setHex(G.headlights ? 0x22c55e : 0xef4444);

    wheelSpinGroup.rotation.z = -G.steerAngle * 6.5;
    wheels.forEach((w) => {
      if (w.isFront) w.steerPivot.rotation.y = G.steerAngle;
      w.spinGroup.rotation.x += (G.speed / 0.26) * dt;
    });

    const gearPos = {
      '1': [0.06, 0.25], '2': [0.06, -0.25],
      '3': [0, 0.25],    '4': [0, -0.25],
      '5': [-0.06, 0.25],'R': [-0.06, -0.25],
      'N': [0, 0]
    }[G.gear] || [0, 0];
    shifterPivot.rotation.z = gearPos[0];
    shifterPivot.rotation.x = gearPos[1];
  };
};
    
