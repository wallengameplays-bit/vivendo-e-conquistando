window.buildCar = function (scene) {
  const G = window.Game;
  G.interactables = [];
  G.bolts = [];
  G.looseMeshes = {};
  G.ghostMeshes = {};
  G.mountedMeshes = {};
  G.jackSpots = {};

  const ALL_PART_IDS = [
    'doorL', 'doorR', 'hood', 'trunk',
    'wheelFL', 'wheelFR', 'wheelRL', 'wheelRR',
    'oilPan', 'block', 'piston1', 'piston2', 'piston3', 'piston4',
    'head', 'radiator', 'battery', 'brakeReservoir'
  ];
  ALL_PART_IDS.forEach((id) => {
    if (typeof G.assembly[id] !== 'boolean') G.assembly[id] = true;
  });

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
  const ghostMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8, transparent: true, opacity: 0.30, wireframe: true
  });
  const glassMat = new THREE.MeshLambertMaterial({
    color: 0xbae6fd, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false
  });

  function createSideGlass(zBottomFront, zBottomRear, zTopFront, zTopRear, height) {
    const geom = new THREE.BufferGeometry();
    const vertices = new Float32Array([
      0, 0, zBottomFront, 0, 0, zBottomRear, 0, height, zTopRear,
      0, 0, zBottomFront, 0, height, zTopRear, 0, height, zTopFront
    ]);
    geom.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geom.computeVertexNormals();
    const mesh = new THREE.Mesh(geom, glassMat);
    mesh.renderOrder = 2;
    return mesh;
  }

  function addBolt(parent, partId, boltKey, x, y, z, label, dirAxis) {
    const axis = dirAxis || 'y';
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    if (axis === '+x') grp.rotation.z = -Math.PI / 2;
    else if (axis === '-x') grp.rotation.z = Math.PI / 2;
    parent.add(grp);

    const screwGroup = new THREE.Group();
    grp.add(screwGroup);

    const thread = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.036, 8),
      darkMetal
    );
    thread.position.y = -0.014;
    screwGroup.add(thread);

    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.018, 6),
      new THREE.MeshLambertMaterial({ color: 0xe2e8f0 })
    );
    head.position.y = 0.010;
    screwGroup.add(head);

    const outline = new THREE.Mesh(
      new THREE.CylinderGeometry(0.031, 0.031, 0.022, 6),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.BackSide })
    );
    outline.position.y = 0.010;
    outline.visible = false;
    screwGroup.add(outline);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.11, 0.11),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.userData = {
      action: 'bolt',
      partId,
      boltKey,
      screwGroup,
      outline,
      tightness: 3,
      label
    };
    grp.add(hit);
    G.interactables.push(hit);
    G.bolts.push(hit.userData);
    return hit.userData;
  }

  function buildLooseVisual(partId) {
    const g = new THREE.Group();
    if (partId.startsWith('wheel')) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.17, 18), tireMat);
      g.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.176, 16), chromeMat);
      g.add(rim);
      [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].forEach((a) => {
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 6), darkMetal);
        hole.position.set(Math.cos(a) * 0.075, 0, Math.sin(a) * 0.075);
        g.add(hole);
      });
    } else if (partId === 'doorL' || partId === 'doorR') {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.32), bodyMat);
      door.userData.isBodyPaint = true;
      g.add(door);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, 0.36), glassMat);
      glass.position.set(-0.06, 0.01, -0.32);
      g.add(glass);
    } else if (partId === 'hood') {
      const h = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.05, 1.20), bodyMat);
      h.userData.isBodyPaint = true;
      g.add(h);
    } else if (partId === 'trunk') {
      const t = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.05, 0.86), bodyMat);
      t.userData.isBodyPaint = true;
      g.add(t);
    } else if (partId === 'oilPan') {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.46), darkMetal));
    } else if (partId === 'block') {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.48), castIron));
    } else if (partId.startsWith('piston')) {
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.07, 12), chromeMat));
      const rod = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.08, 0.024), castIron);
      rod.position.y = -0.05;
      g.add(rod);
    } else if (partId === 'head') {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.46), chromeMat));
      const vc = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.42), new THREE.MeshLambertMaterial({ color: 0x2563eb }));
      vc.position.y = 0.06;
      g.add(vc);
    } else if (partId === 'radiator') {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.30, 0.07), darkMetal));
    } else if (partId === 'battery') {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.16), darkMetal));
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.03, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      p1.position.set(-0.06, 0.10, 0);
      g.add(p1);
    } else {
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.11, 12), new THREE.MeshLambertMaterial({ color: 0xfef08a })));
    }
    return g;
  }

  function registerRemovablePart(partId, label, loosePos, ghostParent, ghostPos, ghostSize) {
    const ghost = new THREE.Mesh(new THREE.BoxGeometry(ghostSize[0], ghostSize[1], ghostSize[2]), ghostMat);
    ghost.position.set(ghostPos[0], ghostPos[1], ghostPos[2]);
    ghost.userData = { action: 'installPart', partId, label: 'Encaixar ' + label };
    ghostParent.add(ghost);
    G.interactables.push(ghost);
    G.ghostMeshes[partId] = ghost;

    const loose = buildLooseVisual(partId);
    loose.position.set(loosePos[0], loosePos[1], loosePos[2]);
    scene.add(loose);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.24, ghostSize[0]), Math.max(0.22, ghostSize[1]), Math.max(0.24, ghostSize[2])),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.userData = { action: 'pickupPart', partId, label: 'Pegar ' + label };
    loose.add(hit);
    G.interactables.push(hit);
    G.looseMeshes[partId] = loose;
  }

  // ==========================================
  // 1. CHASSI E CARROCERIA FIXA DO TUBARÃO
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
  });

  [-0.76, 0.76].forEach((fx) => {
    const fenderTopF = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.14, 1.26), bodyMat);
    fenderTopF.position.set(fx, 0.67, 1.38);
    car.add(fenderTopF);

    const fFront = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, 0.32), bodyMat);
    fFront.position.set(fx, 0.48, 1.84);
    car.add(fFront);

    const fBack = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, 0.28), bodyMat);
    fBack.position.set(fx, 0.48, 0.90);
    car.add(fBack);

    const fenderTopR = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.15, 0.98), bodyMat);
    fenderTopR.position.set(fx, 0.68, -1.48);
    fenderTopR.rotation.x = -0.04;
    car.add(fenderTopR);

    const rFront = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, 0.22), bodyMat);
    rFront.position.set(fx, 0.48, -0.95);
    car.add(rFront);

    const rBack = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, 0.30), bodyMat);
    rBack.position.set(fx, 0.48, -1.82);
    car.add(rBack);
  });

  const frontNose = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.34, 0.20), bodyMat);
  frontNose.position.set(0, 0.55, 1.98);
  frontNose.rotation.x = 0.20;
  car.add(frontNose);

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
    grp.add(new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.11, 0.14), chromeMat));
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
  // 2. CABINE, INTERIOR, VOLANTE 3 RAIOS E MOTOR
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
    rearSideFrame.add(createSideGlass(-0.20, -0.96, -0.20, -0.75, 0.88));
  });

  [-0.38, 0.38].forEach((bx) => {
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.46), leatherMat);
    seatBase.position.set(bx, 0.39, -0.02);
    car.add(seatBase);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.11), leatherMat);
    seatBack.position.set(bx, 0.67, -0.23);
    seatBack.rotation.x = -0.14;
    car.add(seatBack);

    // Hitbox no banco do motorista (lado esquerdo bx = +0.38) para entrar no carro
    if (bx > 0) {
      const seatHit = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.58, 0.52), new THREE.MeshBasicMaterial({ visible: false }));
      seatHit.position.set(bx, 0.55, -0.08);
      seatHit.userData = { action: 'enterDriverSeat', label: 'Entrar no Carro' };
      car.add(seatHit);
      G.interactables.push(seatHit);
    }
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

  // Volante clássico de 3 raios (barra horizontal + raio inferior central + cubo)
  const steerBase = new THREE.Group();
  steerBase.position.set(0.38, 0.76, 0.34);
  steerBase.rotation.x = 0.52;
  car.add(steerBase);
  const wheelSpinGroup = new THREE.Group();
  steerBase.add(wheelSpinGroup);
  wheelSpinGroup.add(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 22), darkMetal));
  wheelSpinGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.026, 0.02), chromeMat));
  const spokeBottom = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.15, 0.02), chromeMat);
  spokeBottom.position.set(0, -0.075, 0);
  wheelSpinGroup.add(spokeBottom);
  const hornHub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.028, 12), darkMetal);
  hornHub.rotation.x = Math.PI / 2;
  wheelSpinGroup.add(hornHub);

  const keyPivot = new THREE.Group();
  keyPivot.position.set(0.22, 0.67, 0.45);
  car.add(keyPivot);
  const keyCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 10), chromeMat);
  keyCylinder.rotation.x = Math.PI / 2;
  keyPivot.add(keyCylinder);
  const keyHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshBasicMaterial({ visible: false }));
  keyHitbox.userData = { action: 'ignition', label: 'Girar Chave (Ignição)' };
  keyPivot.add(keyHitbox);
  G.interactables.push(keyHitbox);

  const lightBtnMesh = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.045), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  lightBtnMesh.position.set(0.62, 0.73, 0.45);
  car.add(lightBtnMesh);
  const lightHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), new THREE.MeshBasicMaterial({ visible: false }));
  lightHitbox.userData = { action: 'headlights', label: 'Interruptor Faróis' };
  lightBtnMesh.add(lightHitbox);
  G.interactables.push(lightHitbox);

  const shifterPivot = new THREE.Group();
  shifterPivot.position.set(0, 0.33, 0.26);
  car.add(shifterPivot);
  const shifterStick = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 0.25, 8), chromeMat);
  shifterStick.position.y = 0.125;
  shifterPivot.add(shifterStick);

  // ==========================================
  // 3. PEÇAS DO MOTOR DESMONTÁVEIS + PARAFUSOS
  // ==========================================
  function makeDetachHit(parent, partId, label, size) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), new THREE.MeshBasicMaterial({ visible: false }));
    h.userData = { action: 'detachPart', partId, label: 'Remover ' + label };
    parent.add(h);
    G.interactables.push(h);
  }

  const engineBay = new THREE.Group();
  car.add(engineBay);

  const oilPan = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.46), darkMetal);
  oilPan.position.set(0, 0.31, 1.32);
  engineBay.add(oilPan);
  G.mountedMeshes.oilPan = oilPan;
  registerRemovablePart('oilPan', 'Carcaça do Motor (Cárter)', [10.6, 0.99, -9.1], engineBay, [0, 0.31, 1.32], [0.34, 0.10, 0.48]);
  addBolt(oilPan, 'oilPan', 'oilPan_b1', 0.14, 0.045, 0.18, 'Carcaça');
  addBolt(oilPan, 'oilPan', 'oilPan_b2', -0.14, 0.045, -0.18, 'Carcaça');
  makeDetachHit(oilPan, 'oilPan', 'Carcaça do Motor', [0.32, 0.09, 0.46]);

  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.48), castIron);
  engineBlock.position.set(0, 0.45, 1.32);
  engineBay.add(engineBlock);
  G.mountedMeshes.block = engineBlock;
  registerRemovablePart('block', 'Bloco do Motor', [11.2, 1.05, -9.1], engineBay, [0, 0.45, 1.32], [0.38, 0.22, 0.50]);
  addBolt(engineBlock, 'block', 'block_b1', 0.16, 0.10, 0.18, 'Bloco');
  addBolt(engineBlock, 'block', 'block_b2', -0.16, 0.10, -0.18, 'Bloco');
  makeDetachHit(engineBlock, 'block', 'Bloco do Motor', [0.36, 0.20, 0.48]);

  const pistonZs = [-0.16, -0.055, 0.055, 0.16];
  pistonZs.forEach((pz, idx) => {
    const pid = 'piston' + (idx + 1);
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.06, 12), chromeMat);
    piston.position.set(0, 0.56, 1.32 + pz);
    engineBay.add(piston);
    G.mountedMeshes[pid] = piston;
    registerRemovablePart(pid, 'Pistão ' + (idx + 1), [11.7 + idx * 0.16, 1.02, -9.1], engineBay, [0, 0.56, 1.32 + pz], [0.09, 0.08, 0.09]);
    addBolt(piston, pid, pid + '_b1', 0, 0.032, 0, 'Pistão ' + (idx + 1));
    makeDetachHit(piston, pid, 'Pistão ' + (idx + 1), [0.08, 0.07, 0.08]);
  });

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.61, 1.32);
  headGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.46), chromeMat));
  const valveCover = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.42), new THREE.MeshLambertMaterial({ color: 0x2563eb }));
  valveCover.position.y = 0.06;
  headGroup.add(valveCover);
  engineBay.add(headGroup);
  G.mountedMeshes.head = headGroup;
  registerRemovablePart('head', 'Cabeçote e Válvulas', [12.4, 1.02, -9.1], engineBay, [0, 0.62, 1.32], [0.34, 0.14, 0.48]);
  addBolt(headGroup, 'head', 'head_b1', 0.13, 0.04, 0.16, 'Cabeçote');
  addBolt(headGroup, 'head', 'head_b2', -0.13, 0.04, -0.16, 'Cabeçote');
  makeDetachHit(headGroup, 'head', 'Cabeçote', [0.32, 0.13, 0.46]);

  const radGroup = new THREE.Group();
  radGroup.position.set(0, 0.48, 1.84);
  radGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.30, 0.06), darkMetal));
  engineBay.add(radGroup);
  G.mountedMeshes.radiator = radGroup;
  registerRemovablePart('radiator', 'Radiador', [9.5, 0.23, -8.5], engineBay, [0, 0.48, 1.84], [0.64, 0.32, 0.10]);
  addBolt(radGroup, 'radiator', 'rad_b1', 0.26, 0.155, 0, 'Radiador');
  addBolt(radGroup, 'radiator', 'rad_b2', -0.26, 0.155, 0, 'Radiador');
  makeDetachHit(radGroup, 'radiator', 'Radiador', [0.62, 0.30, 0.07]);

  const batGroup = new THREE.Group();
  batGroup.position.set(-0.46, 0.46, 1.62);
  batGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.16), darkMetal));
  engineBay.add(batGroup);
  G.mountedMeshes.battery = batGroup;
  registerRemovablePart('battery', 'Bateria', [8.8, 0.17, -8.5], engineBay, [-0.46, 0.46, 1.62], [0.24, 0.20, 0.18]);
  addBolt(batGroup, 'battery', 'bat_b1', 0, 0.095, 0, 'Bateria');
  makeDetachHit(batGroup, 'battery', 'Bateria', [0.22, 0.18, 0.16]);

  const brakeResGroup = new THREE.Group();
  brakeResGroup.position.set(0.42, 0.62, 0.90);
  brakeResGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.09, 12), new THREE.MeshLambertMaterial({ color: 0xfef08a })));
  engineBay.add(brakeResGroup);
  G.mountedMeshes.brakeReservoir = brakeResGroup;
  registerRemovablePart('brakeReservoir', 'Reservatório de Freio', [8.2, 0.14, -8.5], engineBay, [0.42, 0.62, 0.90], [0.14, 0.14, 0.16]);
  makeDetachHit(brakeResGroup, 'brakeReservoir', 'Reservatório de Freio', [0.11, 0.11, 0.11]);
       // ==========================================
  // 4. PORTAS, DOBRADIÇAS DO CAPÔ/PORTA-MALAS E RODAS
  // ==========================================
  function buildDoor(isLeft) {
    const partId = isLeft ? 'doorL' : 'doorR';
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

    const windowFrame = new THREE.Group();
    windowFrame.position.set(0, 0.15, 0);
    windowFrame.rotation.z = sign * 0.17;
    pivot.add(windowFrame);
    windowFrame.add(createSideGlass(0.0, -0.84, -0.25, -0.84, 0.88));

    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.95, 0.90), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, 0.35, -0.44);
    hit.userData = { action: partId, partId, label: isLeft ? 'Abrir/Fechar Porta Esq.' : 'Abrir/Fechar Porta Dir.' };
    pivot.add(hit);
    G.interactables.push(hit);

    addBolt(pivot, partId, partId + '_b1', sign * 0.035, 0.09, -0.05, isLeft ? 'Dobradiça Sup. Porta Esq.' : 'Dobradiça Sup. Porta Dir.', sign > 0 ? '+x' : '-x');
    addBolt(pivot, partId, partId + '_b2', sign * 0.035, -0.09, -0.05, isLeft ? 'Dobradiça Inf. Porta Esq.' : 'Dobradiça Inf. Porta Dir.', sign > 0 ? '+x' : '-x');

    G.mountedMeshes[partId] = pivot;
    registerRemovablePart(
      partId,
      isLeft ? 'Porta Esquerda' : 'Porta Direita',
      [isLeft ? 1.5 : 2.5, 0.11, -8.2],
      car,
      [sign * 0.82, 0.72, 0.24],
      [0.14, 0.75, 0.88]
    );
    return pivot;
  }

  G.parts.doorL.pivot = buildDoor(true);
  G.parts.doorR.pivot = buildDoor(false);

  // Dobradiças do Capô
  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(0, 0.74, 0.76);
  car.add(hoodPivot);

  [-0.58, 0.58].forEach((hx) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.22), castIron);
    arm.position.set(hx, 0, 0.10);
    hoodPivot.add(arm);

    const hHit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.26), new THREE.MeshBasicMaterial({ visible: false }));
    hHit.position.set(hx, 0.02, 0.10);
    hHit.userData = { action: 'toggleHoodHinge', label: 'Abrir/Fechar Dobradiça do Capô' };
    hoodPivot.add(hHit);
    G.interactables.push(hHit);
  });

  const hoodPanelGroup = new THREE.Group();
  hoodPivot.add(hoodPanelGroup);
  const hoodMesh = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.045, 1.24), bodyMat);
  hoodMesh.position.set(0, 0.015, 0.62);
  hoodPanelGroup.add(hoodMesh);
  const hoodHit = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.14, 1.00), new THREE.MeshBasicMaterial({ visible: false }));
  hoodHit.position.set(0, 0.04, 0.72);
  hoodHit.userData = { action: 'hood', partId: 'hood', label: 'Abrir/Fechar Capô' };
  hoodPanelGroup.add(hoodHit);
  G.interactables.push(hoodHit);

  addBolt(hoodPanelGroup, 'hood', 'hood_b1',  0.58, -0.012, 0.07, 'Dobradiça Esq. Capô 1');
  addBolt(hoodPanelGroup, 'hood', 'hood_b2',  0.58, -0.012, 0.18, 'Dobradiça Esq. Capô 2');
  addBolt(hoodPanelGroup, 'hood', 'hood_b3', -0.58, -0.012, 0.07, 'Dobradiça Dir. Capô 1');
  addBolt(hoodPanelGroup, 'hood', 'hood_b4', -0.58, -0.012, 0.18, 'Dobradiça Dir. Capô 2');

  G.parts.hood.pivot = hoodPivot;
  G.mountedMeshes.hood = hoodPanelGroup;
  registerRemovablePart('hood', 'Capô', [3.7, 0.11, -8.2], hoodPivot, [0, 0.02, 0.62], [1.28, 0.10, 1.22]);

  // Dobradiças da Tampa do Porta-Malas
  const trunkPivot = new THREE.Group();
  trunkPivot.position.set(0, 0.75, -1.02);
  car.add(trunkPivot);

  [-0.56, 0.56].forEach((tx) => {
    const tArm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.20), castIron);
    tArm.position.set(tx, 0, -0.09);
    trunkPivot.add(tArm);

    const tHit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.24), new THREE.MeshBasicMaterial({ visible: false }));
    tHit.position.set(tx, 0.02, -0.09);
    tHit.userData = { action: 'toggleTrunkHinge', label: 'Abrir/Fechar Dobradiça do Porta-Malas' };
    trunkPivot.add(tHit);
    G.interactables.push(tHit);
  });

  const trunkPanelGroup = new THREE.Group();
  trunkPivot.add(trunkPanelGroup);
  const trunkMesh = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.045, 0.90), bodyMat);
  trunkMesh.position.set(0, 0.015, -0.45);
  trunkPanelGroup.add(trunkMesh);
  const trunkHit = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.14, 0.70), new THREE.MeshBasicMaterial({ visible: false }));
  trunkHit.position.set(0, 0.04, -0.52);
  trunkHit.userData = { action: 'trunk', partId: 'trunk', label: 'Abrir/Fechar Porta-Malas' };
  trunkPanelGroup.add(trunkHit);
  G.interactables.push(trunkHit);

  addBolt(trunkPanelGroup, 'trunk', 'trunk_b1',  0.56, -0.012, -0.06, 'Dobradiça Esq. Porta-Malas 1');
  addBolt(trunkPanelGroup, 'trunk', 'trunk_b2',  0.56, -0.012, -0.16, 'Dobradiça Esq. Porta-Malas 2');
  addBolt(trunkPanelGroup, 'trunk', 'trunk_b3', -0.56, -0.012, -0.06, 'Dobradiça Dir. Porta-Malas 1');
  addBolt(trunkPanelGroup, 'trunk', 'trunk_b4', -0.56, -0.012, -0.16, 'Dobradiça Dir. Porta-Malas 2');

  G.parts.trunk.pivot = trunkPivot;
  G.mountedMeshes.trunk = trunkPanelGroup;
  registerRemovablePart('trunk', 'Tampa do Porta-Malas', [7.2, 0.11, -8.2], trunkPivot, [0, 0.02, -0.45], [1.28, 0.10, 0.88]);

  // 4 Rodas
  const wheels = [];
  const wheelDefs = [
    { id: 'wheelFL', corner: 'FL', name: 'Roda Diant. Esq.', x:  0.76, y: 0.27, z:  1.36, isFront: true,  lx: 1.4, lz: -5.2 },
    { id: 'wheelFR', corner: 'FR', name: 'Roda Diant. Dir.', x: -0.76, y: 0.27, z:  1.36, isFront: true,  lx: 1.4, lz: -6.1 },
    { id: 'wheelRL', corner: 'RL', name: 'Roda Tras. Esq.',  x:  0.76, y: 0.27, z: -1.36, isFront: false, lx: 1.4, lz: -7.0 },
    { id: 'wheelRR', corner: 'RR', name: 'Roda Tras. Dir.',  x: -0.76, y: 0.27, z: -1.36, isFront: false, lx: 2.3, lz: -5.2 }
  ];

  wheelDefs.forEach(({ id, corner, name, x: wx, y: wy, z: wz, isFront, lx, lz }) => {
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
    const axis = sideSign > 0 ? '+x' : '-x';
    [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].forEach((ang, bi) => {
      addBolt(
        spinGroup, id, id + '_b' + bi,
        sideSign * 0.088, Math.sin(ang) * 0.075, Math.cos(ang) * 0.075,
        name + ' (Parafuso ' + (bi + 1) + ')',
        axis
      );
    });

    const wHit = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.52), new THREE.MeshBasicMaterial({ visible: false }));
    wHit.userData = { action: 'detachPart', partId: id, corner, label: 'Remover ' + name };
    spinGroup.add(wHit);
    G.interactables.push(wHit);

    G.mountedMeshes[id] = steerPivot;
    registerRemovablePart(id, name, [lx, 0.17, lz], car, [wx, wy, wz], [0.22, 0.50, 0.50]);
    wheels.push({ steerPivot, spinGroup, isFront });
  });

  // ==========================================
  // 5. MACACO JACARÉ (CORPO E CABO SEPARADOS + ENCAIXE AUTOMÁTICO)
  // ==========================================
  const jackMesh = new THREE.Group();
  jackMesh.position.set(3.2, 0.08, -5.0);
  const jackRed = new THREE.MeshLambertMaterial({ color: 0xdc2626 });

  [-0.08, 0.08].forEach((jx) => {
    const sidePlate = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.09, 0.46), jackRed);
    sidePlate.position.set(jx, 0.045, 0);
    jackMesh.add(sidePlate);
  });
  const jackBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.30), jackRed);
  jackBody.position.set(0, 0.045, -0.04);
  jackMesh.add(jackBody);

  [[-0.09, 0.18], [0.09, 0.18], [-0.09, -0.18], [0.09, -0.18]].forEach(([rx, rz]) => {
    const jw = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 12), darkMetal);
    jw.rotation.z = Math.PI / 2;
    jw.position.set(rx, 0.032, rz);
    jackMesh.add(jw);
  });

  const jackLiftArm = new THREE.Group();
  jackLiftArm.position.set(0, 0.07, -0.05);
  jackMesh.add(jackLiftArm);
  const armBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.26), chromeMat);
  armBar.position.set(0, 0.02, 0.12);
  jackLiftArm.add(armBar);
  const saddle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.025, 14), darkMetal);
  saddle.position.set(0, 0.05, 0.23);
  jackLiftArm.add(saddle);

  // Cabo/Alavanca com hitbox próprio para bombear (levantar e descer)
  const jackHandlePivot = new THREE.Group();
  jackHandlePivot.position.set(0, 0.08, -0.14);
  jackMesh.add(jackHandlePivot);
  const jackHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.64, 8), chromeMat);
  jackHandle.position.set(0, 0.22, -0.22);
  jackHandle.rotation.x = -0.68;
  jackHandlePivot.add(jackHandle);

  const handleHit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.44), new THREE.MeshBasicMaterial({ visible: false }));
  handleHit.position.set(0, 0.22, -0.22);
  handleHit.userData = { action: 'jackPump', label: 'Alavanca do Macaco (Levantar / Abaixar Carro)' };
  jackHandlePivot.add(handleHit);
  G.interactables.push(handleHit);

  // Hitbox do corpo do macaco (guiar pelas rodinhas / destravar)
  const jackBodyHit = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.20, 0.48), new THREE.MeshBasicMaterial({ visible: false }));
  jackBodyHit.position.set(0, 0.09, 0.02);
  jackBodyHit.userData = { action: 'jackBody', label: 'Corpo do Macaco (Guiar / Destravar)' };
  jackMesh.add(jackBodyHit);
  G.interactables.push(jackBodyHit);

  scene.add(jackMesh);
  G.jackMesh = jackMesh;
  G.jackLiftArm = jackLiftArm;
  G.jackHandlePivot = jackHandlePivot;

  // 4 Pontos azuis de encaixe magnético automático (perto de cada roda)
  G.cornerDefs = [
    { corner: 'FL', name: 'Diant. Esq.', x:  1.02, z:  1.02 },
    { corner: 'FR', name: 'Diant. Dir.', x: -1.02, z:  1.02 },
    { corner: 'RL', name: 'Tras. Esq.',  x:  1.02, z: -1.02 },
    { corner: 'RR', name: 'Tras. Dir.',  x: -1.02, z: -1.02 }
  ];
  G.cornerDefs.forEach(({ corner, name, x, z }) => {
    const spot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.10, 0.44), ghostMat);
    spot.position.set(x, 0.08, z);
    spot.userData = { action: 'placeJack', corner, localX: x, localZ: z, label: 'Encaixar Macaco na ' + name };
    car.add(spot);
    G.interactables.push(spot);
    G.jackSpots[corner] = spot;
  });

  // ==========================================
  // 6. MALETA DE FERRAMENTAS (TAMPA, BASE, CHAVE E ENCAIXE SEPARADOS)
  // ==========================================
  const toolboxMesh = new THREE.Group();
  toolboxMesh.position.set(10.0, 1.04, -9.1);
  const boxRed = new THREE.MeshLambertMaterial({ color: 0xb91c1c });

  const boxBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.26), boxRed);
  toolboxMesh.add(boxBase);
  const boxInner = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.22), darkMetal);
  boxInner.position.y = 0.065;
  toolboxMesh.add(boxInner);

  // Hitbox da base vermelha grossa -> pegar/carregar a maleta
  const baseHit = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.15, 0.30), new THREE.MeshBasicMaterial({ visible: false }));
  baseHit.position.y = 0.0;
  baseHit.userData = { action: 'toolboxPickup', label: 'Pegar Maleta de Ferramentas' };
  toolboxMesh.add(baseHit);
  G.interactables.push(baseHit);

  // Marcação/encaixe da chave na bandeja -> devolver a chave
  const slotMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.015, 0.07),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
  );
  slotMark.position.set(0, 0.076, 0);
  slotMark.userData = { action: 'toolboxReturnWrench', label: 'Guardar Chave na Maleta' };
  toolboxMesh.add(slotMark);
  G.interactables.push(slotMark);
  G.wrenchSlotMark = slotMark;

  // Chave de boca dentro da maleta -> pegar a chave
  const wrenchInBox = new THREE.Group();
  wrenchInBox.position.set(0, 0.088, 0);
  const wShaft = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.014, 0.028), chromeMat);
  wrenchInBox.add(wShaft);
  const wHead1 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.016, 6), chromeMat);
  wHead1.position.x = 0.14;
  wrenchInBox.add(wHead1);
  const wHead2 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.016, 6), chromeMat);
  wHead2.position.x = -0.14;
  wrenchInBox.add(wHead2);
  toolboxMesh.add(wrenchInBox);
  G.wrenchInBox = wrenchInBox;

  const wrenchHit = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.09), new THREE.MeshBasicMaterial({ visible: false }));
  wrenchHit.userData = { action: 'toolboxTakeWrench', label: 'Pegar Chave de Boca' };
  wrenchInBox.add(wrenchHit);
  G.interactables.push(wrenchHit);

  // Tampa superior -> abrir e fechar a maleta
  const boxLidPivot = new THREE.Group();
  boxLidPivot.position.set(0, 0.07, -0.13);
  toolboxMesh.add(boxLidPivot);
  const boxLid = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.26), boxRed);
  boxLid.position.set(0, 0.035, 0.13);
  boxLidPivot.add(boxLid);
  const boxHandle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.035), darkMetal);
  boxHandle.position.set(0, 0.085, 0.13);
  boxLidPivot.add(boxHandle);
  G.boxLidPivot = boxLidPivot;

  const lidHit = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.11, 0.30), new THREE.MeshBasicMaterial({ visible: false }));
  lidHit.position.set(0, 0.045, 0.13);
  lidHit.userData = { action: 'toolboxToggleLid', label: 'Abrir/Fechar Tampa da Maleta' };
  boxLidPivot.add(lidHit);
  G.interactables.push(lidHit);

  scene.add(toolboxMesh);
  G.toolboxMesh = toolboxMesh;

  G.syncBoltVisuals = function () {
    G.bolts.forEach((b) => {
      const t = Math.max(0, Math.min(3, b.tightness));
      b.screwGroup.position.y = (3 - t) * 0.008;
      b.screwGroup.rotation.y = t * 1.1;
    });
  };

  G.syncAssemblyVisuals = function () {
    ALL_PART_IDS.forEach((id) => {
      const mounted = !!G.assembly[id];
      if (G.mountedMeshes[id]) G.mountedMeshes[id].visible = mounted;
      if (G.looseMeshes[id]) G.looseMeshes[id].visible = !mounted && G.holdingItem !== id;
      if (G.ghostMeshes[id]) {
        let canInstall = !mounted && G.holdingItem === id;
        if (id === 'hood' && !G.parts.hood.hingeOpen) canInstall = false;
        if (id === 'trunk' && !G.parts.trunk.hingeOpen) canInstall = false;
        G.ghostMeshes[id].visible = canInstall;
      }
    });
    Object.values(G.jackSpots).forEach((s) => {
      s.visible = !G.jackCorner && G.holdingItem === 'jack';
    });
    if (G.wrenchInBox) G.wrenchInBox.visible = G.toolboxOpen && G.holdingItem !== 'wrench';
    if (G.wrenchSlotMark) G.wrenchSlotMark.visible = G.toolboxOpen && G.holdingItem === 'wrench';
    G.syncBoltVisuals();
  };
  G.syncAssemblyVisuals();

  G.updateCarVisuals = function (dt) {
    // Inclinação correta: levanta APENAS o canto onde o macaco está encaixado!
    let targetY = 0;
    let targetPitch = 0;
    let targetRoll = 0;
    if (G.jackCorner && G.jackLift > 0) {
      const isFront = G.jackCorner.startsWith('F');
      const isLeft = G.jackCorner.endsWith('L');
      targetY = G.jackLift * 0.14;
      targetPitch = (isFront ? -1 : 1) * G.jackLift * 0.085;
      // Sinal corrigido: +X (esquerda) sobe com rotation.z positivo!
      targetRoll = (isLeft ? 1 : -1) * G.jackLift * 0.125;
    }
    car.position.y += (targetY - car.position.y) * Math.min(1, dt * 6);
    car.rotation.x += (targetPitch - car.rotation.x) * Math.min(1, dt * 6);
    car.rotation.z += (targetRoll - car.rotation.z) * Math.min(1, dt * 6);

    if (G.jackLiftArm) {
      G.jackLiftArm.rotation.x = G.jackCorner ? G.jackLift * 0.45 : 0;
    }
    if (G.jackHandlePivot) {
      G.jackHandlePivot.rotation.x = G.jackCorner ? G.jackLift * 0.35 : 0;
    }
    if (G.boxLidPivot) {
      const targetLid = G.toolboxOpen ? -1.45 : 0;
      G.boxLidPivot.rotation.x += (targetLid - G.boxLidPivot.rotation.x) * Math.min(1, dt * 10);
    }

    ['doorL', 'doorR', 'hood', 'trunk'].forEach((k) => {
      const p = G.parts[k];
      let target = p.open ? 1 : 0;
      if (k === 'hood' && p.hingeOpen) target = 1;
      if (k === 'trunk' && p.hingeOpen) target = 1;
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
    
