window.buildCar = function (scene) {
  const G = window.Game;
  G.interactables = G.interactables || [];
  G.bolts = [];
  G.looseMeshes = {};
  G.ghostMeshes = {};
  G.mountedMeshes = {};
  G.jackSpots = {};
  G.fluidMeshes = {};

  const dz = -28;
  const carX = 5.2;
  const carZ = -12.8 + dz; // -40.8
  const benchX = 13.2;
  const benchZ = -17.08 + dz; // -45.08
  const benchTopY = 0.96;
  const benchLowSurfaceY = 0.28;
  const frontEdgeZ = -44.76;

  const ALL_PART_IDS = [
    'doorL', 'doorR', 'hood', 'trunk',
    'wheelFL', 'wheelFR', 'wheelRL', 'wheelRR',
    'block', 'crankshaft', 'piston1', 'piston2', 'piston3', 'piston4',
    'oilPan', 'head', 'valveCover', 'alternator', 'belt', 'carburetor', 'starter',
    'radiator', 'coolantTank', 'battery', 'brakeReservoir'
  ];
  ALL_PART_IDS.forEach((id) => {
    if (typeof G.assembly[id] !== 'boolean') G.assembly[id] = true;
  });

  const car = new THREE.Group();
  car.position.set(carX, 0, carZ);
  scene.add(car);
  G.carGroup = car;

  const sprung = new THREE.Group();
  car.add(sprung);
  G.carSprungGroup = sprung;

  const bodyMat = new THREE.MeshLambertMaterial({ color: G.carColor });
  const valvePaintMat = new THREE.MeshLambertMaterial({
    color: typeof G.valveCoverColor === 'number' ? G.valveCoverColor : G.carColor
  });
  G.valvePaintMat = valvePaintMat;

  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const castIron = new THREE.MeshLambertMaterial({ color: 0x475569 });
  const alloyMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  const forgedSteel = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  const brassMat = new THREE.MeshLambertMaterial({ color: 0xd97706 });
  const airFilterRed = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
  const rubberBeltMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
  const chromeMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
  const leatherMat = new THREE.MeshLambertMaterial({ color: 0xc27849 });
  const amberMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const wireRedMat = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
  const wireBlackMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
  const wireBlueMat = new THREE.MeshLambertMaterial({ color: 0x2563eb });
  const wireYellowMat = new THREE.MeshLambertMaterial({ color: 0xeab308 });
  const ghostMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8, transparent: true, opacity: 0.42, wireframe: true
  });
  const glassMat = new THREE.MeshLambertMaterial({
    color: 0xbae6fd, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false
  });
  const clearPlasticMat = new THREE.MeshLambertMaterial({
    color: 0xf8fafc, transparent: true, opacity: 0.42, depthWrite: false
  });

  function makeBodyMesh(geom) {
    const m = new THREE.Mesh(geom, bodyMat);
    m.userData.isBodyPaint = true;
    return m;
  }

  const underBenchLight = new THREE.PointLight(0xffffff, 1.05, 5.5);
  underBenchLight.position.set(benchX - 0.5, benchLowSurfaceY + 0.38, benchZ + 0.65);
  scene.add(underBenchLight);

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

  function addBolt(parent, partId, boltKey, x, y, z, label, dirAxis, customColorHex) {
    const axis = dirAxis || 'y';
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    if (axis === '-y') grp.rotation.x = Math.PI;
    else if (axis === '+x') grp.rotation.z = -Math.PI / 2;
    else if (axis === '-x') grp.rotation.z = Math.PI / 2;
    else if (axis === '+z') grp.rotation.x = Math.PI / 2;
    else if (axis === '-z') grp.rotation.x = -Math.PI / 2;
    parent.add(grp);

    const screwGroup = new THREE.Group();
    grp.add(screwGroup);

    const thread = new THREE.Mesh(
      new THREE.CylinderGeometry(0.010, 0.010, 0.028, 8),
      darkMetal
    );
    thread.position.y = -0.011;
    screwGroup.add(thread);

    const headColor = typeof customColorHex === 'number' ? customColorHex : 0xe2e8f0;
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.021, 0.021, 0.016, 6),
      new THREE.MeshLambertMaterial({ color: headColor })
    );
    head.position.y = 0.008;
    screwGroup.add(head);

    const outline = new THREE.Mesh(
      new THREE.CylinderGeometry(0.030, 0.030, 0.020, 6),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.BackSide })
    );
    outline.position.y = 0.008;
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

  // ==================== MODELOS 3D REALISTAS DAS PEÇAS ====================
  function createDetailedEngineBlockMesh() {
    const g = new THREE.Group();
    const boreZs = [-0.15, -0.05, 0.05, 0.15];

    const blockW = 0.28;
    const blockL = 0.45;
    const blockH = 0.175;

    const blockShape = new THREE.Shape();
    blockShape.moveTo(-blockW / 2, -blockL / 2);
    blockShape.lineTo( blockW / 2, -blockL / 2);
    blockShape.lineTo( blockW / 2,  blockL / 2);
    blockShape.lineTo(-blockW / 2,  blockL / 2);
    blockShape.closePath();

    boreZs.forEach((bz) => {
      const hole = new THREE.Path();
      hole.absarc(0, -bz, 0.042, 0, Math.PI * 2, true);
      blockShape.holes.push(hole);
    });

    const coreGeom = new THREE.ExtrudeGeometry(blockShape, {
      depth: blockH,
      bevelEnabled: false,
      curveSegments: 20
    });
    coreGeom.rotateX(-Math.PI / 2);
    const coreMesh = new THREE.Mesh(coreGeom, castIron);
    coreMesh.position.y = -0.075;
    g.add(coreMesh);

    [-0.145, 0.145].forEach((sx) => {
      const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.46), castIron);
      sideSkirt.position.set(sx, -0.075, 0);
      g.add(sideSkirt);

      for (let r = -2; r <= 2; r++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.13, 0.018), castIron);
        rib.position.set(sx, 0.02, r * 0.09);
        g.add(rib);
      }
    });

    [-0.215, 0.215].forEach((sz) => {
      const endSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.035), castIron);
      endSkirt.position.set(0, -0.075, sz);
      g.add(endSkirt);
    });

    boreZs.forEach((bz) => {
      const liner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0418, 0.0418, blockH + 0.002, 20, 1, true),
        new THREE.MeshLambertMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
      );
      liner.position.set(0, -0.075 + blockH / 2, bz);
      g.add(liner);

      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.043, 0.0045, 8, 20),
        chromeMat
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.set(0, 0.101, bz);
      g.add(rim);
    });

    const waterPump = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.05, 14), alloyMat);
    waterPump.rotation.x = Math.PI / 2;
    waterPump.position.set(0, 0.045, 0.245);
    g.add(waterPump);

    const wpPulley = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.022, 16), darkMetal);
    wpPulley.rotation.x = Math.PI / 2;
    wpPulley.position.set(0, 0.045, 0.275);
    g.add(wpPulley);

    [-0.19, 0.19].forEach((mx) => {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.09), castIron);
      ear.position.set(mx, -0.05, 0.02);
      g.add(ear);
    });

    return g;
  }

  function createCrankshaftMesh() {
    const g = new THREE.Group();
    const mainShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.50, 14), forgedSteel);
    mainShaft.rotation.x = Math.PI / 2;
    g.add(mainShaft);

    const frontPulley = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.028, 18), darkMetal);
    frontPulley.rotation.x = Math.PI / 2;
    frontPulley.position.z = 0.26;
    g.add(frontPulley);

    const flywheel = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.024, 22), castIron);
    flywheel.rotation.x = Math.PI / 2;
    flywheel.position.z = -0.25;
    g.add(flywheel);

    const crankSpecs = [
      { z: -0.15, dir: 1 },
      { z: -0.05, dir: -1 },
      { z:  0.05, dir: -1 },
      { z:  0.15, dir: 1 }
    ];
    crankSpecs.forEach(({ z, dir }) => {
      [-0.024, 0.024].forEach((dzWeb) => {
        const web = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.078, 0.014), forgedSteel);
        web.position.set(0, dir * 0.012, z + dzWeb);
        g.add(web);
      });
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.036, 12), chromeMat);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(0, dir * 0.030, z);
      g.add(pin);
    });
    return g;
  }

  function createPistonMesh() {
    const g = new THREE.Group();
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.052, 16), alloyMat);
    crown.position.y = 0.032;
    g.add(crown);

    [0.048, 0.039, 0.030].forEach((ry) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0385, 0.0022, 6, 18), darkMetal);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ry;
      g.add(ring);
    });

    const wristPin = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.068, 10), chromeMat);
    wristPin.rotation.z = Math.PI / 2;
    wristPin.position.y = 0.022;
    g.add(wristPin);

    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.072, 0.022), forgedSteel);
    rod.position.y = -0.024;
    g.add(rod);

    const bigEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.024, 14), forgedSteel);
    bigEnd.rotation.x = Math.PI / 2;
    bigEnd.position.y = -0.062;
    g.add(bigEnd);
    return g;
  }

  function createOilPanMesh() {
    const g = new THREE.Group();
    const flange = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.016, 0.46), darkMetal);
    flange.position.y = 0.038;
    g.add(flange);

    const sump = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.075, 0.40), darkMetal);
    sump.position.y = -0.005;
    g.add(sump);

    for (let i = -2; i <= 2; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.36), castIron);
      fin.position.set(i * 0.048, -0.044, 0);
      g.add(fin);
    }

    const drainPlug = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.014, 6), brassMat);
    drainPlug.position.set(0, -0.046, -0.14);
    g.add(drainPlug);
    return g;
  }

  function createCylinderHeadMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.068, 0.45), alloyMat);
    g.add(body);

    [-0.14, 0.14].forEach((sx) => {
      for (let i = 0; i < 4; i++) {
        const port = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.032, 12), castIron);
        port.rotation.z = Math.PI / 2;
        port.position.set(sx, 0, -0.15 + i * 0.10);
        g.add(port);
      }
    });

    [-0.15, -0.05, 0.05, 0.15].forEach((pz) => {
      const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.042, 8), chromeMat);
      plug.position.set(-0.135, 0.032, pz);
      plug.rotation.z = 0.55;
      g.add(plug);
    });
    return g;
  }

  function createValveCoverMesh() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.052, 0.43), valvePaintMat);
    base.userData.isValveCoverPaint = true;
    g.add(base);

    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 0.40), valvePaintMat);
    dome.position.y = 0.034;
    dome.userData.isValveCoverPaint = true;
    g.add(dome);

    [-0.045, 0.045].forEach((fx) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 0.36), chromeMat);
      strip.position.set(fx, 0.046, 0);
      g.add(strip);
    });
    return g;
  }

  function createAlternatorMesh() {
    const g = new THREE.Group();
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.13, 16), alloyMat);
    housing.rotation.x = Math.PI / 2;
    g.add(housing);

    const stator = new THREE.Mesh(new THREE.CylinderGeometry(0.071, 0.071, 0.045, 16), darkMetal);
    stator.rotation.x = Math.PI / 2;
    g.add(stator);

    const pulley = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.024, 14), chromeMat);
    pulley.rotation.x = Math.PI / 2;
    pulley.position.z = 0.082;
    g.add(pulley);

    const bracketBase = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.026, 0.095), castIron);
    bracketBase.position.set(0.048, -0.055, 0.01);
    g.add(bracketBase);

    const mountEar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.044, 0.055), alloyMat);
    mountEar.position.set(0.072, -0.048, 0.01);
    g.add(mountEar);

    return g;
  }

  function createAlternatorBeltMesh() {
    const g = new THREE.Group();

    const beltPts = [
      new THREE.Vector3( 0.00, -0.108, 0),
      new THREE.Vector3( 0.055, -0.04, 0),
      new THREE.Vector3( 0.050,  0.045, 0),
      new THREE.Vector3(-0.08,   0.048, 0),
      new THREE.Vector3(-0.22,   0.048, 0),
      new THREE.Vector3(-0.252,  0.020, 0),
      new THREE.Vector3(-0.22,  -0.012, 0),
      new THREE.Vector3(-0.10,  -0.068, 0)
    ];

    const curve = new THREE.CatmullRomCurve3(beltPts, true, 'catmullrom', 0.25);
    const tubeGeom = new THREE.TubeGeometry(curve, 44, 0.009, 8, true);
    const beltMesh = new THREE.Mesh(tubeGeom, rubberBeltMat);
    g.add(beltMesh);

    return g;
  }

  function createStarterMesh() {
    const g = new THREE.Group();

    const motorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.19, 16), darkMetal);
    motorBody.rotation.x = Math.PI / 2;
    g.add(motorBody);

    const endCap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.025, 14), castIron);
    endCap.rotation.x = Math.PI / 2;
    endCap.position.z = 0.105;
    g.add(endCap);

    const noseCone = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.065, 14), alloyMat);
    noseCone.rotation.x = Math.PI / 2;
    noseCone.position.z = -0.125;
    g.add(noseCone);

    const bendixGear = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.028, 12), chromeMat);
    bendixGear.rotation.x = Math.PI / 2;
    bendixGear.position.z = -0.165;
    g.add(bendixGear);

    const solenoid = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.125, 14), castIron);
    solenoid.rotation.x = Math.PI / 2;
    solenoid.position.set(-0.024, 0.056, -0.02);
    g.add(solenoid);

    const copperTerminal = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.024, 8), brassMat);
    copperTerminal.position.set(-0.024, 0.082, 0.032);
    g.add(copperTerminal);

    const mountFlange = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.085, 0.022), alloyMat);
    mountFlange.position.set(-0.048, 0.005, -0.095);
    g.add(mountFlange);

    return g;
  }

  function createCarburetorMesh() {
    const g = new THREE.Group();
    const manifold = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.24), alloyMat);
    manifold.position.set(-0.025, -0.045, 0);
    g.add(manifold);

    const carbBody = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.062, 0.092), brassMat);
    carbBody.position.set(0.015, 0.005, 0);
    g.add(carbBody);

    const filterPan = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.046, 20), airFilterRed);
    filterPan.position.set(0.025, 0.066, 0);
    g.add(filterPan);

    const snorkel = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.024, 0.10), airFilterRed);
    snorkel.position.set(0.105, 0.066, 0.075);
    snorkel.rotation.y = 0.45;
    g.add(snorkel);

    const wingNut = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.014, 8), chromeMat);
    wingNut.position.set(0.025, 0.093, 0);
    g.add(wingNut);
    return g;
  }

  function createRadiatorMesh() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.048), darkMetal);
    g.add(core);
    for (let i = -5; i <= 5; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.008, 0.054), castIron);
      fin.position.y = i * 0.022;
      g.add(fin);
    }
    const topTank = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.036, 0.072), darkMetal);
    topTank.position.y = 0.145;
    g.add(topTank);
    const botTank = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.036, 0.072), darkMetal);
    botTank.position.y = -0.145;
    g.add(botTank);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.018, 12), chromeMat);
    cap.position.set(-0.18, 0.172, 0);
    g.add(cap);

    // Suportes laterais em L (2 parafusos de cada lado) parafusados na parede verde interna da frente do carro
    [-1, 1].forEach((side) => {
      // Coluna lateral do suporte
      const sidePillar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.28, 0.048), castIron);
      sidePillar.position.set(side * 0.305, 0, 0.006);
      g.add(sidePillar);

      // Orelha superior (recebe o parafuso superior)
      const topLug = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.044, 0.022), castIron);
      topLug.position.set(side * 0.332, 0.105, 0.026);
      g.add(topLug);

      // Orelha inferior (recebe o parafuso inferior)
      const botLug = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.044, 0.022), castIron);
      botLug.position.set(side * 0.332, -0.105, 0.026);
      g.add(botLug);
    });

    return g;
  }

  function createBatteryMesh() {
    const g = new THREE.Group();
    const caseMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
    const lidMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const labelBlue = new THREE.MeshBasicMaterial({ color: 0x2563eb });
    const labelRed = new THREE.MeshBasicMaterial({ color: 0xdc2626 });

    // Caixa principal da bateria
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.165, 0.165), caseMat);
    body.position.y = -0.005;
    g.add(body);

    // Tampa superior saliente
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.246, 0.022, 0.172), lidMat);
    lid.position.y = 0.084;
    g.add(lid);

    // Adesivo frontal estilo bateria automotiva 60Ah
    const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.085), labelBlue);
    sticker.position.set(0, 0.005, 0.084);
    g.add(sticker);
    const stickerStripe = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.022), labelRed);
    stickerStripe.position.set(0, 0.032, 0.085);
    g.add(stickerStripe);

    // 6 tampinhas das células na tampa
    for (let i = 0; i < 6; i++) {
      const cellCap = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 10), castIron);
      cellCap.position.set(-0.068 + i * 0.027, 0.097, 0.028);
      g.add(cellCap);
    }

    // Alça superior rebatida
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.008, 0.016), castIron);
    handle.position.set(0, 0.098, -0.048);
    g.add(handle);

    // Rebaixos e anéis indicadores dos polos (+ vermelho à esquerda, - preto/chumbo à direita)
    const plusRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.006, 12),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    plusRing.position.set(-0.085, 0.096, -0.042);
    g.add(plusRing);

    const minusRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.006, 12),
      new THREE.MeshBasicMaterial({ color: 0x334155 })
    );
    minusRing.position.set(0.085, 0.096, -0.042);
    g.add(minusRing);

    return g;
  }

  function createBrakeMasterAndReservoirMesh(withLiquid) {
    const g = new THREE.Group();
    const masterCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 12), castIron);
    masterCyl.rotation.x = Math.PI / 2;
    masterCyl.position.set(0, -0.045, 0.01);
    g.add(masterCyl);

    const flange = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.016), darkMetal);
    flange.position.set(0, -0.045, -0.062);
    g.add(flange);

    const brakeShell = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.042, 0.095, 12), clearPlasticMat);
    brakeShell.position.y = 0.022;
    brakeShell.renderOrder = 3;
    g.add(brakeShell);

    if (withLiquid) {
      const brakeLiquid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.039, 0.036, 0.08, 12),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.88 })
      );
      brakeLiquid.position.y = 0.020;
      g.add(brakeLiquid);
      G.brakeLiquidMesh = brakeLiquid;
    }

    const brakeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.015, 12), darkMetal);
    brakeCap.position.y = 0.074;
    g.add(brakeCap);
    return g;
  }

  function buildLooseVisual(partId) {
    if (partId === 'block') return createDetailedEngineBlockMesh();
    if (partId === 'crankshaft') return createCrankshaftMesh();
    if (partId.startsWith('piston')) return createPistonMesh();
    if (partId === 'oilPan') return createOilPanMesh();
    if (partId === 'head') return createCylinderHeadMesh();
    if (partId === 'valveCover') return createValveCoverMesh();
    if (partId === 'alternator') return createAlternatorMesh();
    if (partId === 'belt') {
      const b = createAlternatorBeltMesh();
      b.rotation.x = Math.PI / 2;
      b.position.x = 0.11;
      return b;
    }
    if (partId === 'starter') return createStarterMesh();
    if (partId === 'carburetor') return createCarburetorMesh();
    if (partId === 'radiator') return createRadiatorMesh();
    if (partId === 'battery') {
      const bat = createBatteryMesh();
      // Pinos dos polos visíveis na bateria solta
      const pPlus = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.026, 10), new THREE.MeshLambertMaterial({ color: 0xef4444 }));
      pPlus.position.set(-0.085, 0.108, -0.042);
      bat.add(pPlus);
      const pMinus = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.026, 10), chromeMat);
      pMinus.position.set(0.085, 0.108, -0.042);
      bat.add(pMinus);
      return bat;
    }

    const g = new THREE.Group();
    if (partId.startsWith('wheel')) {
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.17, 18), tireMat));
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.176, 16), chromeMat));
      [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].forEach((a) => {
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 6), darkMetal);
        hole.position.set(Math.cos(a) * 0.075, 0, Math.sin(a) * 0.075);
        g.add(hole);
      });
    } else if (partId === 'doorL' || partId === 'doorR') {
      const door = makeBodyMesh(new THREE.BoxGeometry(0.88, 0.06, 0.32));
      g.add(door);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, 0.36), glassMat);
      glass.position.set(-0.06, 0.01, -0.32);
      g.add(glass);
    } else if (partId === 'hood') {
      const h = makeBodyMesh(new THREE.BoxGeometry(1.24, 0.05, 1.20));
      g.add(h);
    } else if (partId === 'trunk') {
      const t = makeBodyMesh(new THREE.BoxGeometry(1.24, 0.05, 0.86));
      g.add(t);
    } else if (partId === 'coolantTank') {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), clearPlasticMat));
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10), new THREE.MeshBasicMaterial({ color: 0x0284c7 }));
      cap.position.y = 0.09;
      g.add(cap);
    } else {
      return createBrakeMasterAndReservoirMesh(false);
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
    loose.rotation.set(0, 0, 0);
    loose.userData.defaultPos = [loosePos[0], loosePos[1], loosePos[2]];
    scene.add(loose);

    const hitW = Math.max(0.26, ghostSize[0] + 0.06);
    const hitH = Math.max(0.24, ghostSize[1] + 0.10);
    const hitD = Math.max(0.26, ghostSize[2] + 0.06);
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(hitW, hitH, hitD),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = 0.04;
    hit.userData = { action: 'pickupPart', partId, label: 'Pegar ' + label };
    loose.add(hit);
    G.interactables.push(hit);
    G.looseMeshes[partId] = loose;
  }

  function makeDetachHit(parent, partId, label, size, offset) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), new THREE.MeshBasicMaterial({ visible: false }));
    if (Array.isArray(offset)) {
      h.position.set(offset[0], offset[1], offset[2]);
    }
    h.userData = { action: 'detachPart', partId, label: 'Remover ' + label };
    parent.add(h);
    G.interactables.push(h);
  }

  // ==========================================
  // 1. CHASSI, COXINS DO MOTOR E CARROCERIA
  // ==========================================
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.85), darkMetal);
  cabinFloor.position.set(0, 0.28, -0.10);
  sprung.add(cabinFloor);

  const trunkFloorFront = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.06, 0.22), darkMetal);
  trunkFloorFront.position.set(0, 0.42, -1.12);
  sprung.add(trunkFloorFront);

  const trunkFloorRear = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.06, 0.20), darkMetal);
  trunkFloorRear.position.set(0, 0.42, -1.86);
  sprung.add(trunkFloorRear);

  [-0.50, 0.50].forEach((tx) => {
    const trunkSideDeck = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.56), darkMetal);
    trunkSideDeck.position.set(tx, 0.42, -1.49);
    sprung.add(trunkSideDeck);
  });

  const wellBottom = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.58), darkMetal);
  wellBottom.position.set(0, 0.24, -1.49);
  sprung.add(wellBottom);

  [-0.42, 0.42].forEach((lx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.25), darkMetal);
    rail.position.set(lx, 0.30, 1.35);
    sprung.add(rail);
  });

  const crossMember = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.14), darkMetal);
  crossMember.position.set(0, 0.26, 1.34);
  sprung.add(crossMember);

  [-0.22, 0.22].forEach((mx) => {
    const mountBracket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.11), castIron);
    mountBracket.position.set(mx, 0.32, 1.34);
    sprung.add(mountBracket);

    const rubberPad = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.035, 12), tireMat);
    rubberPad.position.set(mx, 0.37, 1.34);
    sprung.add(rubberPad);
  });

  const firewallFront = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.42, 0.06), darkMetal);
  firewallFront.position.set(0, 0.49, 0.78);
  sprung.add(firewallFront);

  const firewallRear = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.42, 0.06), darkMetal);
  firewallRear.position.set(0, 0.49, -1.00);
  sprung.add(firewallRear);

  [-0.81, 0.81].forEach((sx) => {
    const midRocker = makeBodyMesh(new THREE.BoxGeometry(0.09, 0.13, 2.04));
    midRocker.position.set(sx, 0.33, 0);
    sprung.add(midRocker);
  });

  [-0.76, 0.76].forEach((fx) => {
    const fenderTopF = makeBodyMesh(new THREE.BoxGeometry(0.20, 0.14, 1.26));
    fenderTopF.position.set(fx, 0.67, 1.38);
    sprung.add(fenderTopF);

    const fFront = makeBodyMesh(new THREE.BoxGeometry(0.20, 0.34, 0.32));
    fFront.position.set(fx, 0.48, 1.84);
    sprung.add(fFront);

    const fBack = makeBodyMesh(new THREE.BoxGeometry(0.20, 0.34, 0.28));
    fBack.position.set(fx, 0.48, 0.90);
    sprung.add(fBack);

    const fenderTopR = makeBodyMesh(new THREE.BoxGeometry(0.20, 0.15, 0.98));
    fenderTopR.position.set(fx, 0.68, -1.48);
    fenderTopR.rotation.x = -0.04;
    sprung.add(fenderTopR);

    const rFront = makeBodyMesh(new THREE.BoxGeometry(0.20, 0.34, 0.22));
    rFront.position.set(fx, 0.48, -0.95);
    sprung.add(rFront);

    const rBack = makeBodyMesh(new THREE.BoxGeometry(0.20, 0.34, 0.30));
    rBack.position.set(fx, 0.48, -1.82);
    sprung.add(rBack);
  });

  const fuelNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12), darkMetal);
  fuelNeck.rotation.z = Math.PI / 2;
  fuelNeck.position.set(0.845, 0.63, -1.68);
  sprung.add(fuelNeck);

  const fuelFillerHit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshBasicMaterial({ visible: false }));
  fuelFillerHit.position.set(0.86, 0.63, -1.68);
  fuelFillerHit.userData = { action: 'refuelCar', label: 'Bocal do Tanque de Combustível' };
  sprung.add(fuelFillerHit);
  G.interactables.push(fuelFillerHit);

  const fuelDoorPivot = new THREE.Group();
  fuelDoorPivot.position.set(0.865, 0.63, -1.62);
  sprung.add(fuelDoorPivot);
  const fuelFlap = makeBodyMesh(new THREE.BoxGeometry(0.018, 0.11, 0.12));
  fuelFlap.position.set(0, 0, -0.06);
  fuelDoorPivot.add(fuelFlap);
  const fuelDoorHit = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.16), new THREE.MeshBasicMaterial({ visible: false }));
  fuelDoorHit.position.set(0.02, 0, -0.06);
  fuelDoorHit.userData = { action: 'toggleFuelDoor', label: 'Abrir/Fechar Portinhola do Tanque' };
  fuelDoorPivot.add(fuelDoorHit);
  G.interactables.push(fuelDoorHit);
  G.parts.fuelDoor.pivot = fuelDoorPivot;

  const frontNose = makeBodyMesh(new THREE.BoxGeometry(1.70, 0.34, 0.20));
  frontNose.position.set(0, 0.55, 1.98);
  frontNose.rotation.x = 0.20;
  sprung.add(frontNose);

  const grilleInner = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.06), darkMetal);
  grilleInner.position.set(0, 0.56, 2.06);
  grilleInner.rotation.x = 0.20;
  sprung.add(grilleInner);

  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.018, 0.03), chromeMat);
    slat.position.set(0, 0.49 + i * 0.046, 2.075 + i * 0.009);
    slat.rotation.x = 0.20;
    sprung.add(slat);
  }

  const headlightMeshes = [];
  [-0.63, 0.63].forEach((hx) => {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.07), darkMetal);
    bezel.position.set(hx, 0.56, 2.06);
    bezel.rotation.x = 0.20;
    sprung.add(bezel);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.07, 16), chromeMat);
    rim.rotation.x = Math.PI / 2 + 0.20;
    rim.position.set(hx, 0.56, 2.075);
    sprung.add(rim);

    const lensMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 16), lensMat);
    lens.rotation.x = Math.PI / 2 + 0.20;
    lens.position.set(hx, 0.56, 2.08);
    sprung.add(lens);
    headlightMeshes.push(lensMat);

    const turnSignal = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.05), amberMat);
    turnSignal.position.set(hx, 0.31, 2.06);
    sprung.add(turnSignal);
  });

  const headBeam = new THREE.SpotLight(0xfef9c3, 0, 38, Math.PI / 4, 0.45, 1.1);
  headBeam.position.set(0, 0.66, 2.10);
  headBeam.target.position.set(0, 0.2, 16);
  sprung.add(headBeam);
  sprung.add(headBeam.target);

  function buildCartoonBumper(zPos, dir) {
    const grp = new THREE.Group();
    grp.position.set(0, 0.38, zPos);
    grp.add(new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.11, 0.14), chromeMat));
    [-0.44, 0.44].forEach((ox) => {
      const overRider = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.21, 0.16), chromeMat);
      overRider.position.set(ox, 0.02, dir * 0.02);
      grp.add(overRider);
    });
    sprung.add(grp);
  }
  buildCartoonBumper(2.13, 1);
  buildCartoonBumper(-2.04, -1);

  const rearPanel = makeBodyMesh(new THREE.BoxGeometry(1.70, 0.32, 0.14));
  rearPanel.position.set(0, 0.55, -1.94);
  sprung.add(rearPanel);

  const tailLights = [];
  [-0.58, 0.58].forEach((tx) => {
    const tMat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.06), tMat);
    tail.position.set(tx, 0.58, -2.00);
    sprung.add(tail);
    tailLights.push(tMat);
  });

  // ==========================================
  // 2. CABINE, PAINEL DIGITAL E ETIQUETA DE TROCA DE ÓLEO NO PARA-BRISA
  // ==========================================
  const roof = makeBodyMesh(new THREE.BoxGeometry(1.16, 0.07, 1.24));
  roof.position.set(0, 1.62, -0.14);
  sprung.add(roof);

  const pillarSpecs = [
    [-0.66, 1.18,  0.60, -0.32, -0.18, 0.065],
    [ 0.66, 1.18,  0.60, -0.32,  0.18, 0.065],
    [-0.68, 1.18, -0.18,  0.00, -0.17, 0.065],
    [ 0.68, 1.18, -0.18,  0.00,  0.17, 0.065],
    [-0.66, 1.18, -0.88,  0.26, -0.18, 0.18],
    [ 0.66, 1.18, -0.88,  0.26,  0.18, 0.18]
  ];
  pillarSpecs.forEach(([px, py, pz, rx, rz, depth]) => {
    const p = makeBodyMesh(new THREE.BoxGeometry(0.055, 0.94, depth));
    p.position.set(px, py, pz);
    p.rotation.set(rx, 0, rz);
    sprung.add(p);
  });

  [-0.71, 0.71].forEach((vx) => {
    for (let v = 0; v < 4; v++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.11), darkMetal);
      vent.position.set(vx, 1.02 + v * 0.065, -0.88 + v * 0.016);
      vent.rotation.z = vx > 0 ? 0.18 : -0.18;
      sprung.add(vent);
    }
  });

  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.94), glassMat);
  windshield.position.set(0, 1.18, 0.61);
  windshield.rotation.x = -0.32;
  windshield.renderOrder = 2;
  sprung.add(windshield);

  const stickerCanvas = document.createElement('canvas');
  stickerCanvas.width = 256;
  stickerCanvas.height = 176;
  const stickerCtx = stickerCanvas.getContext('2d');
  const stickerTex = new THREE.CanvasTexture(stickerCanvas);
  const stickerMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 0.125),
    new THREE.MeshBasicMaterial({
      map: stickerTex,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -6
    })
  );
  stickerMesh.position.set(0.42, 1.44, 0.51);
  stickerMesh.rotation.set(-0.32, Math.PI, 0);
  stickerMesh.visible = false;
  sprung.add(stickerMesh);

  G.updateOilSticker = function () {
    const hasSticker = typeof G.nextOilChangeKm === 'number' && !Number.isNaN(G.nextOilChangeKm);
    stickerMesh.visible = hasSticker;
    if (!hasSticker) return;

    const curOdo = G.odometer || 0;
    const overdue = curOdo >= G.nextOilChangeKm;

    stickerCtx.fillStyle = '#fefce8';
    stickerCtx.fillRect(0, 0, 256, 176);

    stickerCtx.strokeStyle = overdue ? '#dc2626' : '#16a34a';
    stickerCtx.lineWidth = 8;
    stickerCtx.strokeRect(4, 4, 248, 168);

    stickerCtx.fillStyle = overdue ? '#dc2626' : '#15803d';
    stickerCtx.fillRect(4, 4, 248, 42);

    stickerCtx.fillStyle = '#ffffff';
    stickerCtx.font = 'bold 21px sans-serif';
    stickerCtx.textAlign = 'center';
    stickerCtx.fillText('TROCA DE ÓLEO', 128, 32);

    stickerCtx.fillStyle = '#334155';
    stickerCtx.font = 'bold 17px sans-serif';
    stickerCtx.fillText(`Troca: ${(G.oilChangeOdo || 0).toFixed(1)} km`, 128, 74);

    stickerCtx.fillStyle = '#0f172a';
    stickerCtx.font = 'bold 16px sans-serif';
    stickerCtx.fillText('PRÓXIMA TROCA:', 128, 108);

    stickerCtx.fillStyle = overdue ? '#dc2626' : '#16a34a';
    stickerCtx.font = 'bold 30px monospace';
    stickerCtx.fillText(`${G.nextOilChangeKm.toFixed(1)} km`, 128, 146);

    stickerTex.needsUpdate = true;
  };
  G.updateOilSticker();

  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.92), glassMat);
  rearGlass.position.set(0, 1.18, -0.89);
  rearGlass.rotation.x = Math.PI + 0.26;
  rearGlass.renderOrder = 2;
  sprung.add(rearGlass);

  [-0.81, 0.81].forEach((sx) => {
    const sign = sx > 0 ? 1 : -1;
    const quarterExt = makeBodyMesh(new THREE.BoxGeometry(0.06, 0.30, 0.56));
    quarterExt.position.set(sx, 0.58, -0.54);
    sprung.add(quarterExt);

    const quarterTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.52), leatherMat);
    quarterTrim.position.set(sx - sign * 0.035, 0.58, -0.54);
    sprung.add(quarterTrim);

    const rearSideFrame = new THREE.Group();
    rearSideFrame.position.set(sx, 0.73, 0);
    rearSideFrame.rotation.z = sign * 0.17;
    sprung.add(rearSideFrame);
    rearSideFrame.add(createSideGlass(-0.20, -0.96, -0.20, -0.75, 0.88));
  });

  [-0.38, 0.38].forEach((bx) => {
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.46), leatherMat);
    seatBase.position.set(bx, 0.39, -0.02);
    sprung.add(seatBase);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.11), leatherMat);
    seatBack.position.set(bx, 0.67, -0.23);
    seatBack.rotation.x = -0.14;
    sprung.add(seatBack);

    if (bx > 0) {
      const seatHit = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.58, 0.52), new THREE.MeshBasicMaterial({ visible: false }));
      seatHit.position.set(bx, 0.55, -0.08);
      seatHit.userData = { action: 'enterDriverSeat', label: 'Entrar no Carro' };
      sprung.add(seatHit);
      G.interactables.push(seatHit);
    }
  });

  const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.46), leatherMat);
  rearSeat.position.set(0, 0.39, -0.60);
  sprung.add(rearSeat);
  const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.50, 0.12), leatherMat);
  rearBack.position.set(0, 0.67, -0.81);
  sprung.add(rearBack);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 0.32), darkMetal);
  dash.position.set(0, 0.70, 0.62);
  sprung.add(dash);

  const speedoCanvas = document.createElement('canvas');
  speedoCanvas.width = 256;
  speedoCanvas.height = 128;
  const speedoCtx = speedoCanvas.getContext('2d');
  const speedoTex = new THREE.CanvasTexture(speedoCanvas);
  const clusterHousing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.03), darkMetal);
  clusterHousing.position.set(0.38, 0.85, 0.455);
  sprung.add(clusterHousing);
  const clusterScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.12),
    new THREE.MeshBasicMaterial({
      map: speedoTex,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4
    })
  );
  clusterScreen.position.set(0.38, 0.85, 0.432);
  clusterScreen.rotation.y = Math.PI;
  sprung.add(clusterScreen);

  const podCanvas = document.createElement('canvas');
  podCanvas.width = 160;
  podCanvas.height = 512;
  const podCtx = podCanvas.getContext('2d');
  const podTex = new THREE.CanvasTexture(podCanvas);
  const podGroup = new THREE.Group();
  podGroup.position.set(0.62, 1.07, 0.50);
  podGroup.rotation.set(-0.20, Math.PI + 0.36, -0.12);
  sprung.add(podGroup);

  const podHousing = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.44, 0.035), darkMetal);
  podGroup.add(podHousing);
  const podScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.105, 0.42),
    new THREE.MeshBasicMaterial({
      map: podTex,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4
    })
  );
  podScreen.position.z = 0.025;
  podGroup.add(podScreen);

  G.updateCockpitGauges = function () {
    const powered = (G.ignition || 0) >= 1 && !!G.assembly.battery && (typeof G.isBatteryWired !== 'function' || G.isBatteryWired());
    speedoCtx.fillStyle = powered ? '#061523' : '#05080f';
    speedoCtx.fillRect(0, 0, 256, 128);
    speedoCtx.strokeStyle = powered ? '#38bdf8' : '#111827';
    speedoCtx.lineWidth = 6;
    speedoCtx.strokeRect(4, 4, 248, 120);
    if (powered) {
      const kmh = Math.round(Math.abs(G.speed || 0) * 3.6);
      speedoCtx.fillStyle = '#4ade80';
      speedoCtx.font = 'bold 58px monospace';
      speedoCtx.textAlign = 'center';
      speedoCtx.fillText(String(kmh), 104, 78);
      speedoCtx.fillStyle = '#94a3b8';
      speedoCtx.font = 'bold 20px sans-serif';
      speedoCtx.fillText('km/h', 104, 104);

      speedoCtx.fillStyle = '#0f2942';
      speedoCtx.fillRect(184, 22, 52, 54);
      speedoCtx.fillStyle = '#facc15';
      speedoCtx.font = 'bold 38px monospace';
      speedoCtx.fillText(G.gear || 'N', 210, 62);
    }
    speedoTex.needsUpdate = true;

    podCtx.fillStyle = powered ? '#09111e' : '#04070d';
    podCtx.fillRect(0, 0, 160, 512);
    const items = [
      { title: 'TEMP', val: Math.round(G.engineTemp || 74) + '°C', color: (G.engineTemp || 74) > 102 ? '#ef4444' : '#4ade80' },
      { title: 'ÓLEO', val: (G.oilPressure || 1.7).toFixed(1) + 'b', color: ((G.ignition || 0) >= 2 && (G.oilPressure || 1.7) < 0.8) ? '#ef4444' : '#38bdf8' },
      { title: 'RPM / M', val: Math.round((G.rpm || 0) / 100) / 10 + 'k [' + (G.gear || 'N') + ']', color: '#facc15' },
      { title: 'COMB', val: Math.round(G.fuel || 0) + '%', color: (G.fuel || 0) < 15 ? '#ef4444' : '#4ade80' },
      { title: 'BAT/KM', val: ((G.ignition || 0) >= 2 ? '14.4V' : '12.5V'), sub: (G.odometer || 0).toFixed(1) + 'km', color: '#cbd5e1' }
    ];
    items.forEach((it, i) => {
      const y = 12 + i * 98;
      podCtx.fillStyle = powered ? '#111c2e' : '#090e1a';
      podCtx.beginPath();
      podCtx.arc(80, y + 46, 43, 0, Math.PI * 2);
      podCtx.fill();
      podCtx.strokeStyle = powered ? it.color : '#111827';
      podCtx.lineWidth = 4;
      podCtx.stroke();

      if (powered) {
        podCtx.fillStyle = '#94a3b8';
        podCtx.font = 'bold 13px sans-serif';
        podCtx.textAlign = 'center';
        podCtx.fillText(it.title, 80, y + 28);
        podCtx.fillStyle = it.color;
        podCtx.font = 'bold 21px monospace';
        podCtx.fillText(it.val, 80, y + 54);
        if (it.sub) {
          podCtx.fillStyle = '#facc15';
          podCtx.font = 'bold 13px monospace';
          podCtx.fillText(it.sub, 80, y + 73);
        }
      }
    });
    podTex.needsUpdate = true;
  };
  G.updateCockpitGauges();

  const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), darkMetal);
  steerCol.position.set(0.38, 0.71, 0.43);
  steerCol.rotation.x = Math.PI / 2 + 0.52;
  sprung.add(steerCol);

  const steerBase = new THREE.Group();
  steerBase.position.set(0.38, 0.76, 0.34);
  steerBase.rotation.x = 0.52;
  sprung.add(steerBase);
  const wheelSpinGroup = new THREE.Group();
  steerBase.add(wheelSpinGroup);
  G.steeringWheelMesh = wheelSpinGroup;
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
  sprung.add(keyPivot);
  const keyCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 10), chromeMat);
  keyCylinder.rotation.x = Math.PI / 2;
  keyPivot.add(keyCylinder);
  const keyHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshBasicMaterial({ visible: false }));
  keyHitbox.userData = { action: 'ignition', label: 'Girar Chave (Ignição)' };
  keyPivot.add(keyHitbox);
  G.interactables.push(keyHitbox);

  const lightBtnMesh = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.045), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  lightBtnMesh.position.set(0.62, 0.73, 0.45);
  sprung.add(lightBtnMesh);
  const lightHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), new THREE.MeshBasicMaterial({ visible: false }));
  lightHitbox.userData = { action: 'headlights', label: 'Interruptor Faróis' };
  lightBtnMesh.add(lightHitbox);
  G.interactables.push(lightHitbox);

  const shifterPivot = new THREE.Group();
  shifterPivot.position.set(0, 0.33, 0.26);
  sprung.add(shifterPivot);
  const shifterStick = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 0.25, 8), chromeMat);
  shifterStick.position.y = 0.125;
  shifterPivot.add(shifterStick);

  // ==========================================
  // 3. MOTOR COMPLETO E PEÇAS DO COFRE
  // ==========================================
  const engineBay = new THREE.Group();
  sprung.add(engineBay);

  const engineAssembly = new THREE.Group();
  engineAssembly.position.set(0, 0.48, 1.32);
  engineBay.add(engineAssembly);
  G.mountedEngineBayGroup = engineAssembly;

  const mountedBlock = createDetailedEngineBlockMesh();
  engineAssembly.add(mountedBlock);
  G.mountedMeshes.block = mountedBlock;

  const blockGhost = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.52), ghostMat);
  blockGhost.position.set(0, 0.48, 1.32);
  blockGhost.userData = { action: 'installPart', partId: 'block', label: 'Assentar Motor nos Coxins' };
  engineBay.add(blockGhost);
  G.interactables.push(blockGhost);
  G.ghostMeshes.block = blockGhost;

  const looseBlock = createDetailedEngineBlockMesh();
  looseBlock.position.set(11.35, benchLowSurfaceY + 0.10, frontEdgeZ);
  looseBlock.userData.defaultPos = [11.35, benchLowSurfaceY + 0.10, frontEdgeZ];
  scene.add(looseBlock);
  G.looseMeshes.block = looseBlock;
  G.looseMeshes.engineBlock = looseBlock;

  [-0.20, 0.20].forEach((sideX) => {
    const blockSideHit = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.46), new THREE.MeshBasicMaterial({ visible: false }));
    blockSideHit.position.set(sideX, 0.01, 0);
    blockSideHit.userData = { action: 'pickupPart', partId: 'block', label: 'Pegar / Posicionar Bloco do Motor' };
    looseBlock.add(blockSideHit);
    G.interactables.push(blockSideHit);
  });

  addBolt(mountedBlock, 'block', 'mount_b1',  0.22, -0.05, 0.02, 'Coxim Esquerdo do Motor');
  addBolt(mountedBlock, 'block', 'mount_b2', -0.22, -0.05, 0.02, 'Coxim Direito do Motor');

  [-0.20, 0.20].forEach((sideX) => {
    makeDetachHit(mountedBlock, 'block', 'Motor do Cofre (Usar Girafa)', [0.09, 0.18, 0.46], [sideX, 0.01, 0]);
  });

  const dipstickGroup = new THREE.Group();
  dipstickGroup.position.set(0.19, 0.06, 0.14);
  dipstickGroup.rotation.z = -0.25;
  mountedBlock.add(dipstickGroup);
  const dipTube = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.13, 8), darkMetal);
  dipstickGroup.add(dipTube);
  const dipRing = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.005, 6, 12), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  dipRing.position.y = 0.075;
  dipstickGroup.add(dipRing);
  const dipHit = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.15, 0.10), new THREE.MeshBasicMaterial({ visible: false }));
  dipHit.position.y = 0.05;
  dipHit.userData = { action: 'checkDipstick', label: 'Puxar Vareta de Óleo' };
  dipstickGroup.add(dipHit);
  G.interactables.push(dipHit);

  G.blockSubMeshes = {};
  G.blockSubGhosts = {};
  const ENGINE_SUBPARTS = [
    'crankshaft', 'piston1', 'piston2', 'piston3', 'piston4',
    'oilPan', 'head', 'valveCover', 'alternator', 'belt', 'carburetor', 'starter'
  ];

  function registerEngineSubPart(partId, label, loosePos, buildFn, localPos, ghostSize, boltsSpec, detachHitsList) {
    const mounted = buildFn();
    mounted.position.set(localPos[0], localPos[1], localPos[2]);
    engineAssembly.add(mounted);
    G.mountedMeshes[partId] = mounted;

    const onLooseBlock = buildFn();
    onLooseBlock.position.set(localPos[0], localPos[1], localPos[2]);
    looseBlock.add(onLooseBlock);
    G.blockSubMeshes[partId] = onLooseBlock;

    const gBlock = new THREE.Mesh(new THREE.BoxGeometry(ghostSize[0], ghostSize[1], ghostSize[2]), ghostMat);
    gBlock.position.set(localPos[0], localPos[1], localPos[2]);
    gBlock.userData = { action: 'installPart', partId, label: 'Encaixar ' + label + ' no Bloco' };
    looseBlock.add(gBlock);
    G.interactables.push(gBlock);

    const gBay = new THREE.Mesh(new THREE.BoxGeometry(ghostSize[0], ghostSize[1], ghostSize[2]), ghostMat);
    gBay.position.set(localPos[0], localPos[1], localPos[2]);
    gBay.userData = { action: 'installPart', partId, label: 'Encaixar ' + label };
    engineAssembly.add(gBay);
    G.interactables.push(gBay);

    G.blockSubGhosts[partId] = [gBlock, gBay];

    const loose = buildFn();
    loose.position.set(loosePos[0], loosePos[1], loosePos[2]);
    loose.userData.defaultPos = [loosePos[0], loosePos[1], loosePos[2]];
    scene.add(loose);
    G.looseMeshes[partId] = loose;

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.22, ghostSize[0] + 0.06), Math.max(0.22, ghostSize[1] + 0.08), Math.max(0.22, ghostSize[2] + 0.06)),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.userData = { action: 'pickupPart', partId, label: 'Pegar ' + label };
    loose.add(hit);
    G.interactables.push(hit);

    (boltsSpec || []).forEach(([bKey, bx, by, bz, bLabel, bAxis]) => {
      addBolt(onLooseBlock, partId, bKey + '_bench', bx, by, bz, bLabel, bAxis);
      addBolt(mounted, partId, bKey, bx, by, bz, bLabel, bAxis);
    });

    const hitsToAdd = Array.isArray(detachHitsList) && detachHitsList.length > 0
      ? detachHitsList
      : [{ size: ghostSize, offset: [0, 0, 0] }];

    hitsToAdd.forEach((hSpec) => {
      makeDetachHit(onLooseBlock, partId, label, hSpec.size, hSpec.offset);
      makeDetachHit(mounted, partId, label, hSpec.size, hSpec.offset);
    });
  }

  registerEngineSubPart(
    'crankshaft',
    'Virabrequim',
    [11.82, benchLowSurfaceY + 0.08, frontEdgeZ],
    createCrankshaftMesh,
    [0, -0.055, 0],
    [0.24, 0.12, 0.54],
    [
      ['crank_b1', 0, -0.025, -0.19, 'Mancal Traseiro Virabrequim', '-y'],
      ['crank_b2', 0, -0.025,  0.19, 'Mancal Dianteiro Virabrequim', '-y']
    ],
    [
      { size: [0.24, 0.24, 0.12], offset: [0, 0, -0.25] },
      { size: [0.15, 0.15, 0.10], offset: [0, 0,  0.26] },
      { size: [0.14, 0.11, 0.44], offset: [0, -0.02, 0] }
    ]
  );

  const pistonZs = [-0.15, -0.05, 0.05, 0.15];
  pistonZs.forEach((pz, idx) => {
    const pid = 'piston' + (idx + 1);
    const num = idx + 1;
    registerEngineSubPart(
      pid,
      'Pistão ' + num,
      [12.22 + idx * 0.15, benchLowSurfaceY + 0.08, frontEdgeZ],
      createPistonMesh,
      [0, 0.045, pz],
      [0.085, 0.14, 0.085],
      [
        [pid + '_b1', 0, -0.082, 0, 'Capa da Biela Pistão ' + num, '-y']
      ],
      [
        { size: [0.095, 0.17, 0.090], offset: [0, 0, 0] }
      ]
    );
  });

  registerEngineSubPart(
    'oilPan',
    'Cárter',
    [12.92, benchLowSurfaceY + 0.06, frontEdgeZ],
    createOilPanMesh,
    [0, -0.125, 0],
    [0.34, 0.10, 0.46],
    [
      ['oilPan_b1',  0.14, -0.045,  0.17, 'Parafuso Cárter 1', '-y'],
      ['oilPan_b2', -0.14, -0.045,  0.17, 'Parafuso Cárter 2', '-y'],
      ['oilPan_b3',  0.14, -0.045, -0.17, 'Parafuso Cárter 3', '-y'],
      ['oilPan_b4', -0.14, -0.045, -0.17, 'Parafuso Cárter 4', '-y']
    ]
  );

  registerEngineSubPart(
    'head',
    'Cabeçote',
    [13.40, benchLowSurfaceY + 0.05, frontEdgeZ],
    createCylinderHeadMesh,
    [0, 0.135, 0],
    [0.32, 0.08, 0.46],
    [
      ['head_b1',  0.12, 0.036,  0.16, 'Parafuso Cabeçote 1', 'y'],
      ['head_b2', -0.12, 0.036,  0.16, 'Parafuso Cabeçote 2', 'y'],
      ['head_b3',  0.12, 0.036, -0.16, 'Parafuso Cabeçote 3', 'y'],
      ['head_b4', -0.12, 0.036, -0.16, 'Parafuso Cabeçote 4', 'y']
    ]
  );

  registerEngineSubPart(
    'valveCover',
    'Tampa de Válvulas',
    [13.86, benchLowSurfaceY + 0.05, frontEdgeZ],
    createValveCoverMesh,
    [0, 0.195, 0],
    [0.25, 0.08, 0.44],
    [
      ['vc_b1', 0, 0.046,  0.13, 'Porca Tampa de Válvulas 1', 'y'],
      ['vc_b2', 0, 0.046, -0.13, 'Porca Tampa de Válvulas 2', 'y']
    ]
  );

  if (G.mountedMeshes.valveCover) {
    const oilCap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 12), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    oilCap.position.set(0, 0.048, 0.16);
    G.mountedMeshes.valveCover.add(oilCap);
    const oilFillHit = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.11), new THREE.MeshBasicMaterial({ visible: false }));
    oilFillHit.position.set(0, 0.055, 0.16);
    oilFillHit.userData = { action: 'fillEngineOil', label: 'Abastecer Óleo do Motor' };
    G.mountedMeshes.valveCover.add(oilFillHit);
    G.interactables.push(oilFillHit);
  }

  registerEngineSubPart(
    'alternator',
    'Alternador',
    [14.28, benchLowSurfaceY + 0.08, frontEdgeZ],
    createAlternatorMesh,
    [-0.22, 0.02, 0.14],
    [0.16, 0.16, 0.18],
    [
      ['alt_b1', 0.088, -0.048, 0.01, 'Parafuso da Base Lateral do Alternador', '+x']
    ]
  );

  registerEngineSubPart(
    'belt',
    'Correia do Alternador',
    [14.52, benchLowSurfaceY + 0.03, frontEdgeZ],
    createAlternatorBeltMesh,
    [0, 0, 0.275],
    [0.34, 0.22, 0.055],
    [],
    [
      { size: [0.22, 0.16, 0.07], offset: [-0.12, 0.02, 0] },
      { size: [0.16, 0.18, 0.07], offset: [0.0, -0.02, 0] }
    ]
  );

  registerEngineSubPart(
    'carburetor',
    'Carburador e Filtro de Ar',
    [14.78, benchLowSurfaceY + 0.07, frontEdgeZ],
    createCarburetorMesh,
    [0.215, 0.175, 0.02],
    [0.24, 0.16, 0.25],
    [
      ['carb_b1', -0.025, -0.026,  0.055, 'Parafuso Coletor Carburador 1', 'y'],
      ['carb_b2', -0.025, -0.026, -0.055, 'Parafuso Coletor Carburador 2', 'y']
    ]
  );

  registerEngineSubPart(
    'starter',
    'Motor de Partida (Arranque)',
    [15.12, benchLowSurfaceY + 0.08, frontEdgeZ],
    createStarterMesh,
    [0.22, -0.02, -0.10],
    [0.14, 0.15, 0.26],
    [
      ['st_b1', 0.024,  0.028, -0.095, 'Parafuso Sup. Motor de Partida', '+x'],
      ['st_b2', 0.024, -0.024, -0.095, 'Parafuso Inf. Motor de Partida', '+x']
    ]
  );

  // ==========================================
  // PEÇAS INSTALADAS À PARTE NO COFRE DO CARRO
  // ==========================================
  const radGroup = createRadiatorMesh();
  radGroup.position.set(0, 0.48, 1.84);

  const hoseRadToHead = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 8), darkMetal);
  hoseRadToHead.rotation.x = Math.PI / 2;
  hoseRadToHead.position.set(0.06, 0.12, -0.18);
  radGroup.add(hoseRadToHead);

  const hoseRadToTank = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.56, 8), darkMetal);
  hoseRadToTank.rotation.z = Math.PI / 2;
  hoseRadToTank.rotation.y = 0.38;
  hoseRadToTank.position.set(0.28, 0.13, -0.12);
  radGroup.add(hoseRadToTank);

  engineBay.add(radGroup);
  G.mountedMeshes.radiator = radGroup;
  registerRemovablePart('radiator', 'Radiador', [benchX + 1.15, benchTopY + 0.16, benchZ + 0.24], engineBay, [0, 0.48, 1.84], [0.76, 0.32, 0.16]);

  // 2 parafusos de cada lado nos suportes laterais (apontando para a parede verde interna)
  addBolt(radGroup, 'radiator', 'rad_b1',  0.345,  0.105, 0.036, 'Suporte Sup. Esq. Radiador', '+z');
  addBolt(radGroup, 'radiator', 'rad_b2',  0.345, -0.105, 0.036, 'Suporte Inf. Esq. Radiador', '+z');
  addBolt(radGroup, 'radiator', 'rad_b3', -0.345,  0.105, 0.036, 'Suporte Sup. Dir. Radiador', '+z');
  addBolt(radGroup, 'radiator', 'rad_b4', -0.345, -0.105, 0.036, 'Suporte Inf. Dir. Radiador', '+z');

  makeDetachHit(radGroup, 'radiator', 'Radiador', [0.74, 0.30, 0.14]);

  const coolantGroup = new THREE.Group();
  coolantGroup.position.set(0.48, 0.54, 1.56);
  const coolantShell = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), clearPlasticMat);
  coolantShell.renderOrder = 3;
  coolantGroup.add(coolantShell);
  const coolantLiquid = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.14, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.85 })
  );
  coolantGroup.add(coolantLiquid);
  G.coolantLiquidMesh = coolantLiquid;
  const coolantCap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10), new THREE.MeshBasicMaterial({ color: 0x0284c7 }));
  coolantCap.position.y = 0.09;
  coolantGroup.add(coolantCap);
  const coolantFillHit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.16), new THREE.MeshBasicMaterial({ visible: false }));
  coolantFillHit.userData = { action: 'fillCoolant', label: 'Reservatório de Água/Aditivo' };
  coolantGroup.add(coolantFillHit);
  G.interactables.push(coolantFillHit);

  engineBay.add(coolantGroup);
  G.mountedMeshes.coolantTank = coolantGroup;
  registerRemovablePart('coolantTank', 'Reservatório do Radiador', [benchX + 0.05, benchTopY + 0.08, benchZ + 0.24], engineBay, [0.48, 0.54, 1.56], [0.16, 0.18, 0.16]);
  addBolt(coolantGroup, 'coolantTank', 'cool_b1', 0, -0.08, 0.06, 'Reservatório Água');
  makeDetachHit(coolantGroup, 'coolantTank', 'Reservatório do Radiador', [0.16, 0.18, 0.16]);

  // Bateria com polos interativos (Positivo + e Negativo -) no lugar do parafuso central
  const batGroup = createBatteryMesh();
  batGroup.position.set(-0.46, 0.46, 1.62);
  engineBay.add(batGroup);
  G.mountedMeshes.battery = batGroup;
  registerRemovablePart('battery', 'Bateria', [benchX + 0.42, benchTopY + 0.09, benchZ + 0.24], engineBay, [-0.46, 0.46, 1.62], [0.26, 0.21, 0.19]);

  // Polos da bateria (apertados com a Chave Catraca para conectar a elétrica)
  addBolt(batGroup, 'battery', 'bat_plus',  -0.085, 0.104, -0.042, 'Polo Positivo (+) da Bateria', 'y', 0xef4444);
  addBolt(batGroup, 'battery', 'bat_minus',  0.085, 0.104, -0.042, 'Polo Negativo (-) da Bateria', 'y', 0xcbd5e1);
  makeDetachHit(batGroup, 'battery', 'Bateria', [0.24, 0.17, 0.17], [0, -0.01, 0]);

  // ==========================================
  // FIAÇÃO ELÉTRICA DO COFRE DO MOTOR (APARECE AO APERTAR OS POLOS DA BATERIA)
  // ==========================================
  const engineWiringGroup = new THREE.Group();
  engineWiringGroup.visible = false;
  engineBay.add(engineWiringGroup);
  G.engineWiringMesh = engineWiringGroup;

  function addWireCurve(pts, radius, mat) {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.35);
    const geom = new THREE.TubeGeometry(curve, 28, radius, 8, false);
    const mesh = new THREE.Mesh(geom, mat);
    engineWiringGroup.add(mesh);
    return mesh;
  }

  // Bornes encaixados nos polos da bateria quando apertados
  const clampPlus = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.022, 12), wireRedMat);
  clampPlus.position.set(-0.545, 0.562, 1.578);
  engineWiringGroup.add(clampPlus);

  const clampMinus = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.022, 12), wireBlackMat);
  clampMinus.position.set(-0.375, 0.562, 1.578);
  engineWiringGroup.add(clampMinus);

  // Cabo grosso Positivo (+ vermelho): sai do polo + da bateria, passa pela lateral até o alternador e motor de partida
  addWireCurve([
    new THREE.Vector3(-0.545, 0.565, 1.578),
    new THREE.Vector3(-0.58,  0.54,  1.48),
    new THREE.Vector3(-0.48,  0.50,  1.45),
    new THREE.Vector3(-0.26,  0.50,  1.44),
    new THREE.Vector3(-0.08,  0.48,  1.30),
    new THREE.Vector3( 0.16,  0.52,  1.24)
  ], 0.0105, wireRedMat);

  // Ramificação positiva para o Alternador
  addWireCurve([
    new THREE.Vector3(-0.48, 0.50, 1.45),
    new THREE.Vector3(-0.34, 0.52, 1.46),
    new THREE.Vector3(-0.24, 0.50, 1.45)
  ], 0.008, wireRedMat);

  // Cabo grosso Negativo (- preto): sai do polo - da bateria e aterra no chassi e bloco do motor
  addWireCurve([
    new THREE.Vector3(-0.375, 0.565, 1.578),
    new THREE.Vector3(-0.42,  0.52,  1.46),
    new THREE.Vector3(-0.42,  0.38,  1.40),
    new THREE.Vector3(-0.22,  0.43,  1.36)
  ], 0.010, wireBlackMat);

  // Chicote principal pela parede corta-fogo (firewall)
  addWireCurve([
    new THREE.Vector3(-0.56, 0.54, 1.52),
    new THREE.Vector3(-0.62, 0.58, 1.18),
    new THREE.Vector3(-0.56, 0.62, 0.84),
    new THREE.Vector3(-0.12, 0.64, 0.82),
    new THREE.Vector3( 0.34, 0.63, 0.83),
    new THREE.Vector3( 0.58, 0.58, 1.02)
  ], 0.0085, wireBlackMat);

  // Fio de ignição/bobina (amarelo) indo do chicote até o topo/lateral do motor
  addWireCurve([
    new THREE.Vector3(-0.18, 0.64, 0.83),
    new THREE.Vector3(-0.16, 0.66, 1.06),
    new THREE.Vector3(-0.12, 0.63, 1.24)
  ], 0.0055, wireYellowMat);

  // Fio sensor/ventilador (azul) indo para a frente (radiador e faróis)
  addWireCurve([
    new THREE.Vector3(-0.62, 0.56, 1.28),
    new THREE.Vector3(-0.60, 0.54, 1.72),
    new THREE.Vector3(-0.34, 0.56, 1.84),
    new THREE.Vector3( 0.32, 0.56, 1.84)
  ], 0.0055, wireBlueMat);

  // Pequena caixa de relés / fusíveis presa no chicote
  const fuseBox = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.036, 0.085), darkMetal);
  fuseBox.position.set(-0.60, 0.59, 1.16);
  engineWiringGroup.add(fuseBox);

  G.isBatteryWired = function () {
    if (!G.assembly || !G.assembly.battery) return false;
    const batBolts = (G.bolts || []).filter((b) => b.partId === 'battery');
    if (batBolts.length === 0) return true;
    return batBolts.every((b) => b.tightness >= 2);
  };

  const brakeResGroup = createBrakeMasterAndReservoirMesh(true);
  brakeResGroup.position.set(0.42, 0.60, 0.90);
  const brakeFillHit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.18), new THREE.MeshBasicMaterial({ visible: false }));
  brakeFillHit.userData = { action: 'fillBrakeFluid', label: 'Reservatório de Fluido de Freio' };
  brakeResGroup.add(brakeFillHit);
  G.interactables.push(brakeFillHit);

  engineBay.add(brakeResGroup);
  G.mountedMeshes.brakeReservoir = brakeResGroup;
  registerRemovablePart('brakeReservoir', 'Cilindro e Reservatório de Freio', [benchX + 0.72, benchTopY + 0.06, benchZ + 0.24], engineBay, [0.42, 0.60, 0.90], [0.14, 0.18, 0.18]);
  addBolt(brakeResGroup, 'brakeReservoir', 'brk_b1', 0.045, -0.045, -0.05, 'Cilindro Freio 1');
  addBolt(brakeResGroup, 'brakeReservoir', 'brk_b2', -0.045, -0.045, -0.05, 'Cilindro Freio 2');
  makeDetachHit(brakeResGroup, 'brakeReservoir', 'Cilindro e Reservatório de Freio', [0.14, 0.18, 0.18]);

  // ==========================================
  // 4. GIRAFA HIDRÁULICA (GUINCHO DE MOTOR)
  // ==========================================
  const hoistGroup = new THREE.Group();
  hoistGroup.position.set(9.6, 0, -44.2);
  const hoistYellow = new THREE.MeshLambertMaterial({ color: 0xeab308 });

  [-0.36, 0.36].forEach((hx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 1.38), hoistYellow);
    leg.position.set(hx, 0.08, 0.18);
    hoistGroup.add(leg);

    [0.78, -0.42].forEach((rz) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.036, 12), darkMetal);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(hx, 0.045, rz);
      hoistGroup.add(wheel);
    });
  });

  const rearCross = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.08, 0.09), hoistYellow);
  rearCross.position.set(0, 0.08, -0.45);
  hoistGroup.add(rearCross);

  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.095, 1.32, 0.095), hoistYellow);
  mast.position.set(0, 0.72, -0.45);
  hoistGroup.add(mast);

  const pushHandle = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.035, 0.035), darkMetal);
  pushHandle.position.set(0, 1.05, -0.58);
  hoistGroup.add(pushHandle);

  const boomPivot = new THREE.Group();
  boomPivot.position.set(0, 1.32, -0.45);
  hoistGroup.add(boomPivot);

  const boomArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.32), hoistYellow);
  boomArm.position.set(0, 0, 0.62);
  boomPivot.add(boomArm);

  const boomExt = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.062, 0.42), chromeMat);
  boomExt.position.set(0, 0, 1.34);
  boomPivot.add(boomExt);

  const chainMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 8), chromeMat);
  chainMesh.position.set(0, -0.17, 1.50);
  boomPivot.add(chainMesh);

  const hookMesh = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 8, 14, Math.PI * 1.4), darkMetal);
  hookMesh.position.set(0, -0.34, 1.50);
  boomPivot.add(hookMesh);

  const hydCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.62, 12), darkMetal);
  hydCylinder.position.set(0, 0.88, -0.18);
  hydCylinder.rotation.x = 0.65;
  hoistGroup.add(hydCylinder);

  const hoistPumpLever = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.52, 8), chromeMat);
  hoistPumpLever.position.set(0.14, 0.90, -0.45);
  hoistPumpLever.rotation.z = -0.38;
  hoistGroup.add(hoistPumpLever);

  const hoistBodyHit = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.34, 0.24), new THREE.MeshBasicMaterial({ visible: false }));
  hoistBodyHit.position.set(0, 1.05, -0.54);
  hoistBodyHit.userData = { action: 'hoistBody', label: 'Guiar / Soltar Girafa Hidráulica' };
  hoistGroup.add(hoistBodyHit);
  G.interactables.push(hoistBodyHit);

  const hoistPumpHit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.32), new THREE.MeshBasicMaterial({ visible: false }));
  hoistPumpHit.position.set(0.16, 0.92, -0.45);
  hoistPumpHit.userData = { action: 'hoistPump', label: 'Bombear Girafa (Subir / Descer Motor)' };
  hoistGroup.add(hoistPumpHit);
  G.interactables.push(hoistPumpHit);

  const hoistHookHit = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.38), new THREE.MeshBasicMaterial({ visible: false }));
  hoistHookHit.position.set(0, -0.26, 1.50);
  hoistHookHit.userData = { action: 'hoistHookEngine', label: 'Engatar / Soltar Motor no Gancho da Girafa' };
  boomPivot.add(hoistHookHit);
  G.interactables.push(hoistHookHit);

  scene.add(hoistGroup);
  G.hoistMesh = hoistGroup;
  G.hoistBoomPivot = boomPivot;

  G.getHoistHookWorldPos = function () {
    hoistGroup.updateMatrixWorld(true);
    return new THREE.Vector3(0, -0.34, 1.50).applyMatrix4(boomPivot.matrixWorld);
  };

  G.toggleHoistEngine = function () {
    if (G.hoistEngineAttached) {
      G.hoistEngineAttached = false;
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(360, 0.08);
      }
      return;
    }

    const hookPos = G.getHoistHookWorldPos();
    if (!G.assembly.block && looseBlock) {
      const distLoose = hookPos.distanceTo(looseBlock.position);
      if (distLoose < 1.15) {
        G.blockFlipped = false;
        G.hoistEngineAttached = true;
        G.holdingItem = null;
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(680, 0.09);
        }
        return;
      }
    }

    if (G.assembly.block && G.mountedEngineBayGroup) {
      const anyMountTight = (G.bolts || []).some((b) => b.partId === 'block' && b.tightness > 0);
      if (!anyMountTight) {
        car.updateMatrixWorld(true);
        const bayWorld = new THREE.Vector3(0, 0.48, 1.32).applyMatrix4(car.matrixWorld);
        if (hookPos.distanceTo(bayWorld) < 1.25) {
          G.assembly.block = false;
          G.blockFlipped = false;
          G.hoistEngineAttached = true;
          G.hoistLift = Math.max(G.hoistLift || 0, 0.65);
          if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
          if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
            window.GameAudio.playClick(620, 0.09);
          }
        }
      }
    }
  };

  G.pumpHoist = function () {
    const cur = G.hoistLift || 0;
    if (cur < 0.25) G.hoistLift = 0.55;
    else if (cur < 0.8) G.hoistLift = 1.0;
    else G.hoistLift = 0.0;

    if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
      window.GameAudio.playClick(480 + G.hoistLift * 220, 0.08);
    }
  };

  // ==========================================
  // 5. PORTAS, CAPÔ, PORTA-MALAS E RODAS
  // ==========================================
  function buildDoor(isLeft) {
    const partId = isLeft ? 'doorL' : 'doorR';
    const sign = isLeft ? 1 : -1;

    const hingePivot = new THREE.Group();
    hingePivot.position.set(sign * 0.80, 0.58, 0.68);
    sprung.add(hingePivot);

    [0.10, -0.10].forEach((hy) => {
      const hingeArm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.12), castIron);
      hingeArm.position.set(0, hy, -0.05);
      hingePivot.add(hingeArm);

      const hHit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.18), new THREE.MeshBasicMaterial({ visible: false }));
      hHit.position.set(0, hy, -0.05);
      hHit.userData = {
        action: isLeft ? 'toggleDoorLHinge' : 'toggleDoorRHinge',
        label: isLeft ? 'Abrir/Fechar Dobradiça Porta Esq.' : 'Abrir/Fechar Dobradiça Porta Dir.'
      };
      hingePivot.add(hHit);
      G.interactables.push(hHit);
    });

    const doorPanel = new THREE.Group();
    hingePivot.add(doorPanel);

    const outer = makeBodyMesh(new THREE.BoxGeometry(0.06, 0.30, 0.88));
    outer.position.set(0, 0, -0.44);
    doorPanel.add(outer);

    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.84), leatherMat);
    inner.position.set(-sign * 0.035, 0, -0.44);
    doorPanel.add(inner);

    const windowFrame = new THREE.Group();
    windowFrame.position.set(0, 0.15, 0);
    windowFrame.rotation.z = sign * 0.17;
    doorPanel.add(windowFrame);
    windowFrame.add(createSideGlass(0.0, -0.84, -0.25, -0.84, 0.88));

    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.90, 0.78), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, 0.35, -0.48);
    hit.userData = { action: partId, partId, label: isLeft ? 'Abrir/Fechar Porta Esq.' : 'Abrir/Fechar Porta Dir.' };
    doorPanel.add(hit);
    G.interactables.push(hit);

    makeDetachHit(
      doorPanel,
      partId,
      isLeft ? 'Porta Esquerda' : 'Porta Direita',
      [0.24, 0.34, 0.24],
      [0, 0, -0.14]
    );

    const innerBoltAxis = sign > 0 ? '-x' : '+x';
    addBolt(doorPanel, partId, partId + '_b1', -sign * 0.045,  0.10, -0.06, isLeft ? 'Dobradiça Sup. Porta Esq.' : 'Dobradiça Sup. Porta Dir.', innerBoltAxis);
    addBolt(doorPanel, partId, partId + '_b2', -sign * 0.045, -0.10, -0.06, isLeft ? 'Dobradiça Inf. Porta Esq.' : 'Dobradiça Inf. Porta Dir.', innerBoltAxis);

    G.mountedMeshes[partId] = doorPanel;
    registerRemovablePart(
      partId,
      isLeft ? 'Porta Esquerda' : 'Porta Direita',
      [8.2, 0.08, isLeft ? -11.4 + dz : -12.6 + dz],
      hingePivot,
      [0, 0.14, -0.44],
      [0.14, 0.72, 0.86]
    );
    return hingePivot;
  }

  G.parts.doorL.pivot = buildDoor(true);
  G.parts.doorR.pivot = buildDoor(false);

  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(0, 0.74, 0.76);
  sprung.add(hoodPivot);

  [-0.58, 0.58].forEach((hx) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.24), castIron);
    arm.position.set(hx, 0, 0.11);
    hoodPivot.add(arm);

    const hHit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.28), new THREE.MeshBasicMaterial({ visible: false }));
    hHit.position.set(hx, 0.02, 0.11);
    hHit.userData = { action: 'toggleHoodHinge', label: 'Abrir/Fechar Dobradiça do Capô' };
    hoodPivot.add(hHit);
    G.interactables.push(hHit);
  });

  const hoodPanelGroup = new THREE.Group();
  hoodPivot.add(hoodPanelGroup);
  const hoodMesh = makeBodyMesh(new THREE.BoxGeometry(1.30, 0.045, 1.24));
  hoodMesh.position.set(0, 0.015, 0.62);
  hoodPanelGroup.add(hoodMesh);
  const hoodHit = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.86), new THREE.MeshBasicMaterial({ visible: false }));
  hoodHit.position.set(0, 0.04, 0.78);
  hoodHit.userData = { action: 'hood', partId: 'hood', label: 'Abrir/Fechar Capô' };
  hoodPanelGroup.add(hoodHit);
  G.interactables.push(hoodHit);

  makeDetachHit(hoodPanelGroup, 'hood', 'Capô', [1.26, 0.14, 0.28], [0, 0.02, 0.22]);
  makeDetachHit(hoodPanelGroup, 'hood', 'Capô', [0.22, 0.14, 1.10], [0.56, 0.02, 0.62]);
  makeDetachHit(hoodPanelGroup, 'hood', 'Capô', [0.22, 0.14, 1.10], [-0.56, 0.02, 0.62]);

  addBolt(hoodPanelGroup, 'hood', 'hood_b1',  0.58, -0.014, 0.06, 'Dobradiça Esq. Capô 1', '-y');
  addBolt(hoodPanelGroup, 'hood', 'hood_b2',  0.58, -0.014, 0.20, 'Dobradiça Esq. Capô 2', '-y');
  addBolt(hoodPanelGroup, 'hood', 'hood_b3', -0.58, -0.014, 0.06, 'Dobradiça Dir. Capô 1', '-y');
  addBolt(hoodPanelGroup, 'hood', 'hood_b4', -0.58, -0.014, 0.20, 'Dobradiça Dir. Capô 2', '-y');

  G.parts.hood.pivot = hoodPivot;
  G.mountedMeshes.hood = hoodPanelGroup;
  registerRemovablePart('hood', 'Capô', [9.8, 0.08, -11.6 + dz], hoodPivot, [0, 0.02, 0.62], [1.28, 0.10, 1.22]);

  const trunkPivot = new THREE.Group();
  trunkPivot.position.set(0, 0.75, -1.02);
  sprung.add(trunkPivot);

  [-0.56, 0.56].forEach((tx) => {
    const tArm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.22), castIron);
    tArm.position.set(tx, 0, -0.10);
    trunkPivot.add(tArm);

    const tHit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.26), new THREE.MeshBasicMaterial({ visible: false }));
    tHit.position.set(tx, 0.02, -0.10);
    tHit.userData = { action: 'toggleTrunkHinge', label: 'Abrir/Fechar Dobradiça do Porta-Malas' };
    trunkPivot.add(tHit);
    G.interactables.push(tHit);
  });

  const trunkPanelGroup = new THREE.Group();
  trunkPivot.add(trunkPanelGroup);
  const trunkMesh = makeBodyMesh(new THREE.BoxGeometry(1.30, 0.045, 0.90));
  trunkMesh.position.set(0, 0.015, -0.45);
  trunkPanelGroup.add(trunkMesh);
  const trunkHit = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.58), new THREE.MeshBasicMaterial({ visible: false }));
  trunkHit.position.set(0, 0.04, -0.58);
  trunkHit.userData = { action: 'trunk', partId: 'trunk', label: 'Abrir/Fechar Porta-Malas' };
  trunkPanelGroup.add(trunkHit);
  G.interactables.push(trunkHit);

  makeDetachHit(trunkPanelGroup, 'trunk', 'Tampa do Porta-Malas', [1.26, 0.14, 0.24], [0, 0.02, -0.18]);
  makeDetachHit(trunkPanelGroup, 'trunk', 'Tampa do Porta-Malas', [0.22, 0.14, 0.80], [0.55, 0.02, -0.45]);
  makeDetachHit(trunkPanelGroup, 'trunk', 'Tampa do Porta-Malas', [0.22, 0.14, 0.80], [-0.55, 0.02, -0.45]);

  addBolt(trunkPanelGroup, 'trunk', 'trunk_b1',  0.56, -0.014, -0.05, 'Dobradiça Esq. Porta-Malas 1', '-y');
  addBolt(trunkPanelGroup, 'trunk', 'trunk_b2',  0.56, -0.014, -0.19, 'Dobradiça Esq. Porta-Malas 2', '-y');
  addBolt(trunkPanelGroup, 'trunk', 'trunk_b3', -0.56, -0.014, -0.05, 'Dobradiça Dir. Porta-Malas 1', '-y');
  addBolt(trunkPanelGroup, 'trunk', 'trunk_b4', -0.56, -0.014, -0.19, 'Dobradiça Dir. Porta-Malas 2', '-y');

  G.parts.trunk.pivot = trunkPivot;
  G.mountedMeshes.trunk = trunkPanelGroup;
  registerRemovablePart('trunk', 'Tampa do Porta-Malas', [9.8, 0.08, -13.4 + dz], trunkPivot, [0, 0.02, -0.45], [1.28, 0.10, 0.88]);

  const wheels = [];
  const wheelDefs = [
    { id: 'wheelFL', corner: 'FL', slotName: 'Cubo Diant. Esq.', x:  0.76, y: 0.27, z:  1.36, isFront: true,  lx: 11.4, lz: -10.4 + dz },
    { id: 'wheelFR', corner: 'FR', slotName: 'Cubo Diant. Dir.', x: -0.76, y: 0.27, z:  1.36, isFront: true,  lx: 11.4, lz: -11.3 + dz },
    { id: 'wheelRL', corner: 'RL', slotName: 'Cubo Tras. Esq.',  x:  0.76, y: 0.27, z: -1.36, isFront: false, lx: 11.4, lz: -12.2 + dz },
    { id: 'wheelRR', corner: 'RR', slotName: 'Cubo Tras. Dir.',  x: -0.76, y: 0.27, z: -1.36, isFront: false, lx: 11.4, lz: -13.1 + dz }
  ];

  wheelDefs.forEach(({ id, corner, slotName, x: wx, y: wy, z: wz, isFront, lx, lz }) => {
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
        'Roda (Parafuso ' + (bi + 1) + ')',
        axis
      );
    });

    const wHit = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.52), new THREE.MeshBasicMaterial({ visible: false }));
    wHit.userData = { action: 'detachPart', partId: id, corner, label: 'Remover Roda' };
    spinGroup.add(wHit);
    G.interactables.push(wHit);

    G.mountedMeshes[id] = steerPivot;
    registerRemovablePart(id, 'Roda', [lx, 0.17, lz], car, [wx, wy, wz], [0.22, 0.50, 0.50]);
    if (G.ghostMeshes[id]) G.ghostMeshes[id].userData.label = 'Encaixar Roda no ' + slotName;
    wheels.push({ steerPivot, spinGroup, isFront, baseY: wy });
  });
  G.carWheels = wheels;

  // ==========================================
  // 6. MACACO JACARÉ, MALETA COM CATRACA E RECIPIENTES (4 LITROS DE ÓLEO)
  // ==========================================
  const jackMesh = new THREE.Group();
  jackMesh.position.set(3.2, 0.04, -10.2 + dz);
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

  const jackHandlePivot = new THREE.Group();
  jackHandlePivot.position.set(0, 0.08, -0.14);
  jackMesh.add(jackHandlePivot);
  const jackHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.64, 8), chromeMat);
  jackHandle.position.set(0, 0.22, -0.22);
  jackHandle.rotation.x = -0.68;
  jackHandlePivot.add(jackHandle);

  const handleHit = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.52), new THREE.MeshBasicMaterial({ visible: false }));
  handleHit.position.set(0, 0.22, -0.22);
  handleHit.userData = { action: 'jackPump', label: 'Alavanca do Macaco (Levantar / Abaixar)' };
  jackHandlePivot.add(handleHit);
  G.interactables.push(handleHit);

  const jackBodyHit = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.56), new THREE.MeshBasicMaterial({ visible: false }));
  jackBodyHit.position.set(0, 0.10, 0.02);
  jackBodyHit.userData = { action: 'jackBody', label: 'Corpo do Macaco (Guiar / Destravar)' };
  jackMesh.add(jackBodyHit);
  G.interactables.push(jackBodyHit);

  scene.add(jackMesh);
  G.jackMesh = jackMesh;
  G.jackLiftArm = jackLiftArm;
  G.jackHandlePivot = jackHandlePivot;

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

  // MALETA DE FERRAMENTAS
  const toolboxMesh = new THREE.Group();
  toolboxMesh.position.set(benchX - 2.05, benchTopY + 0.07, benchZ + 0.28);
  const boxRed = new THREE.MeshLambertMaterial({ color: 0xb91c1c });

  toolboxMesh.add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.26), boxRed));

  const boxBodyHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.15, 0.28),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  boxBodyHit.userData = { action: 'toolboxPickup', label: 'Pegar Maleta de Ferramentas' };
  toolboxMesh.add(boxBodyHit);
  G.interactables.push(boxBodyHit);

  const boxInner = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.22), darkMetal);
  boxInner.position.y = 0.065;
  toolboxMesh.add(boxInner);

  const slotMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.015, 0.07),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
  );
  slotMark.position.set(0, 0.076, 0);
  slotMark.userData = { action: 'toolboxReturnWrench', label: 'Guardar Chave Catraca na Maleta' };
  toolboxMesh.add(slotMark);
  G.interactables.push(slotMark);
  G.wrenchSlotMark = slotMark;

  const wrenchInBox = new THREE.Group();
  wrenchInBox.position.set(0, 0.088, 0);
  const wGrip = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.020, 0.032), new THREE.MeshLambertMaterial({ color: 0x16a34a }));
  wGrip.position.x = -0.07;
  wrenchInBox.add(wGrip);
  const wShaft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.014, 0.022), chromeMat);
  wShaft.position.x = 0.06;
  wrenchInBox.add(wShaft);
  const wHead = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.022, 14), chromeMat);
  wHead.position.x = 0.13;
  wrenchInBox.add(wHead);
  toolboxMesh.add(wrenchInBox);
  G.wrenchInBox = wrenchInBox;

  const wrenchHit = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.16), new THREE.MeshBasicMaterial({ visible: false }));
  wrenchHit.userData = { action: 'toolboxTakeWrench', label: 'Pegar Chave Catraca' };
  wrenchInBox.add(wrenchHit);
  G.interactables.push(wrenchHit);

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

  const lidHit = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.28), new THREE.MeshBasicMaterial({ visible: false }));
  lidHit.position.set(0, 0.055, 0.13);
  lidHit.userData = { action: 'toolboxToggleLid', label: 'Abrir/Fechar Maleta de Ferramentas' };
  boxLidPivot.add(lidHit);
  G.interactables.push(lidHit);

  scene.add(toolboxMesh);
  G.toolboxMesh = toolboxMesh;

  function makeLabelMat(bgHex, stripeHex, titleText, subText) {
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = stripeHex;
    ctx.fillRect(0, 14, 128, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(titleText, 64, 39);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(subText, 64, 82);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) });
  }

  G.oilBottleLevels = G.oilBottleLevels || {
    oilBottle1: 100,
    oilBottle2: 100,
    oilBottle3: 100,
    oilBottle4: 100
  };

  function createFluidBottle(id, label, pos) {
    const grp = new THREE.Group();
    grp.position.set(pos[0], pos[1], pos[2]);
    let hitSize = [0.24, 0.34, 0.24];

    if (id === 'jerrycan') {
      const red = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
      const darkRed = new THREE.MeshLambertMaterial({ color: 0x991b1b });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.18), red);
      grp.add(body);

      [-0.11, 0, 0.11].forEach((hx) => {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.08, 0.14), red);
        p.position.set(hx, 0.20, 0);
        grp.add(p);
      });
      const hTop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.032, 0.15), red);
      hTop.position.set(0, 0.245, 0);
      grp.add(hTop);

      [-1, 1].forEach((side) => {
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.015), darkRed);
        b1.position.set(0, 0, side * 0.092);
        b1.rotation.z = 0.68;
        grp.add(b1);
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.015), darkRed);
        b2.position.set(0, 0, side * 0.092);
        b2.rotation.z = -0.68;
        grp.add(b2);
      });

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.06, 12), red);
      neck.position.set(0.145, 0.185, 0);
      neck.rotation.z = -0.55;
      grp.add(neck);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.028, 12), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      cap.position.set(0.165, 0.212, 0);
      cap.rotation.z = -0.55;
      grp.add(cap);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.24, 10), darkMetal);
      spout.position.set(-0.185, 0.05, 0);
      spout.rotation.z = 0.15;
      grp.add(spout);
      hitSize = [0.44, 0.48, 0.30];
    } else if (id === 'coolantBottle') {
      const green = new THREE.MeshLambertMaterial({ color: 0x16a34a });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.088, 0.22, 16), green);
      grp.add(body);
      const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.085, 0.065, 16), green);
      shoulder.position.y = 0.142;
      grp.add(shoulder);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.032, 14), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      cap.position.y = 0.188;
      grp.add(cap);
      const lbl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.087, 0.087, 0.11, 16, 1, true, -0.9, 1.8),
        makeLabelMat('#f8fafc', '#15803d', 'ADITIVO', 'RADIADOR')
      );
      grp.add(lbl);
      hitSize = [0.26, 0.38, 0.26];
    } else if (id.startsWith('oilBottle')) {
      const yellow = new THREE.MeshLambertMaterial({ color: 0xeab308 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.17, 0.085), yellow);
      grp.add(base);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.082), yellow);
      top.position.set(-0.02, 0.115, 0);
      top.rotation.z = -0.25;
      grp.add(top);
      const hSide = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.11, 0.035), yellow);
      hSide.position.set(0.068, 0.09, 0);
      grp.add(hSide);
      const hTop = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.022, 0.035), yellow);
      hTop.position.set(0.045, 0.14, 0);
      grp.add(hTop);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.03, 12), yellow);
      neck.position.set(-0.042, 0.16, 0);
      grp.add(neck);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.024, 12), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
      cap.position.set(-0.042, 0.183, 0);
      grp.add(cap);
      const lbl = new THREE.Mesh(
        new THREE.PlaneGeometry(0.11, 0.12),
        makeLabelMat('#fef08a', '#dc2626', 'ÓLEO 1L', '20W-50')
      );
      lbl.position.set(-0.005, 0.005, 0.044);
      grp.add(lbl);
      hitSize = [0.19, 0.34, 0.20];
    } else {
      const blue = new THREE.MeshLambertMaterial({ color: 0x0284c7 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.06, 0.145, 14), blue);
      grp.add(body);
      const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.058, 0.045, 14), blue);
      shoulder.position.y = 0.092;
      grp.add(shoulder);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.028, 12), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
      cap.position.y = 0.125;
      grp.add(cap);
      const lbl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.060, 0.060, 0.085, 14, 1, true, -0.9, 1.8),
        makeLabelMat('#ffffff', '#0369a1', 'DOT 4', 'FREIO')
      );
      grp.add(lbl);
      hitSize = [0.22, 0.32, 0.22];
    }

    const hit = new THREE.Mesh(new THREE.BoxGeometry(hitSize[0], hitSize[1], hitSize[2]), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData = { action: 'pickupFluid', fluidId: id, fluid: id, label: 'Pegar ' + label };
    grp.add(hit);
    G.interactables.push(hit);
    scene.add(grp);
    G.fluidMeshes[id] = grp;
  }

  createFluidBottle('jerrycan', 'Galão de Combustível (20L)', [3.2, 0.21, -9.2 + dz]);
  createFluidBottle('coolantBottle', 'Galão de Água / Aditivo Radiador', [benchX - 1.56, benchTopY + 0.11, benchZ + 0.24]);
  createFluidBottle('oilBottle1', 'Óleo de Motor 1L (#1)', [benchX - 1.24, benchTopY + 0.085, benchZ + 0.24]);
  createFluidBottle('oilBottle2', 'Óleo de Motor 1L (#2)', [benchX - 1.04, benchTopY + 0.085, benchZ + 0.24]);
  createFluidBottle('oilBottle3', 'Óleo de Motor 1L (#3)', [benchX - 0.84, benchTopY + 0.085, benchZ + 0.24]);
  createFluidBottle('oilBottle4', 'Óleo de Motor 1L (#4)', [benchX - 0.64, benchTopY + 0.085, benchZ + 0.24]);
  createFluidBottle('brakeBottle', 'Fluido de Freio DOT 4', [benchX - 0.36, benchTopY + 0.072, benchZ + 0.24]);

  // ==========================================
  // 7. SINCRONIZAÇÃO VISUAL E LOOP DO CARRO / GIRAFA
  // ==========================================
  G.syncBoltVisuals = function () {
    const baseTightness = {};
    G.bolts.forEach((b) => {
      const baseKey = String(b.boltKey || '').replace(/_bench$/, '');
      if (baseTightness[baseKey] === undefined) {
        baseTightness[baseKey] = b.tightness;
      }
    });

    G.bolts.forEach((b) => {
      const baseKey = String(b.boltKey || '').replace(/_bench$/, '');
      if (baseTightness[baseKey] !== undefined) {
        b.tightness = baseTightness[baseKey];
      }
      const t = Math.max(0, Math.min(3, b.tightness));
      b.screwGroup.position.y = (3 - t) * 0.007;
      b.screwGroup.rotation.y = t * 1.1;
    });

    // Fiação elétrica do cofre do motor surge ao apertar os polos da bateria
    if (G.engineWiringMesh) {
      G.engineWiringMesh.visible = typeof G.isBatteryWired === 'function' ? G.isBatteryWired() : !!G.assembly.battery;
    }
  };

  G.syncAssemblyVisuals = function () {
    const holdingAnyWheel = G.holdingItem && G.holdingItem.startsWith('wheel');
    const blockInCar = !!G.assembly.block;

    ALL_PART_IDS.forEach((id) => {
      const mounted = !!G.assembly[id];
      const isEngineSub = ENGINE_SUBPARTS.includes(id);

      if (isEngineSub) {
        if (G.mountedMeshes[id]) G.mountedMeshes[id].visible = mounted && blockInCar;
        if (G.blockSubMeshes[id]) G.blockSubMeshes[id].visible = mounted && !blockInCar;
        if (G.looseMeshes[id]) G.looseMeshes[id].visible = !mounted;

        if (G.blockSubGhosts[id]) {
          const [gBlock, gBay] = G.blockSubGhosts[id];
          const holdingThis = G.holdingItem === id;
          if (gBlock) gBlock.visible = !mounted && !blockInCar && holdingThis;
          if (gBay) gBay.visible = !mounted && blockInCar && holdingThis;
        }
      } else {
        if (G.mountedMeshes[id]) G.mountedMeshes[id].visible = mounted;
        if (G.looseMeshes[id]) G.looseMeshes[id].visible = !mounted;
        if (G.ghostMeshes[id]) {
          if (id === 'block') {
            G.ghostMeshes[id].visible = !mounted && (G.holdingItem === 'block' || !!G.hoistEngineAttached);
          } else {
            const canInstall = !mounted && (id.startsWith('wheel') ? holdingAnyWheel : G.holdingItem === id);
            G.ghostMeshes[id].visible = canInstall;
          }
        }
      }
    });

    if (G.fluidMeshes) {
      Object.keys(G.fluidMeshes).forEach((fid) => {
        if (G.fluidMeshes[fid]) G.fluidMeshes[fid].visible = true;
      });
    }
    Object.values(G.jackSpots).forEach((s) => {
      s.visible = !G.jackCorner && G.holdingItem === 'jack';
    });
    if (G.wrenchInBox) G.wrenchInBox.visible = G.toolboxOpen && G.holdingItem !== 'wrench';
    if (G.wrenchSlotMark) G.wrenchSlotMark.visible = G.toolboxOpen && G.holdingItem === 'wrench';
    G.syncBoltVisuals();
  };
  G.syncAssemblyVisuals();

  G.updateCarVisuals = function (dt) {
    const smoothRate = 1 - Math.exp(-14 * dt);

    ['doorL', 'doorR', 'hood', 'trunk', 'fuelDoor'].forEach((k) => {
      const p = G.parts[k];
      if (!p || !p.pivot) return;
      const isAttached = (k === 'fuelDoor') ? true : !!G.assembly[k];
      const target = isAttached ? (p.open ? 1 : 0) : (p.hingeOpen ? 1 : 0);
      p.anim += (target - p.anim) * smoothRate;
      if (k === 'doorL') p.pivot.rotation.y = -p.anim * 1.15;
      else if (k === 'doorR') p.pivot.rotation.y = p.anim * 1.15;
      else if (k === 'hood') p.pivot.rotation.x = -p.anim * 0.98;
      else if (k === 'trunk') p.pivot.rotation.x = p.anim * 0.98;
      else if (k === 'fuelDoor') p.pivot.rotation.y = -p.anim * 1.25;
    });

    if (G.boxLidPivot) {
      G.toolboxAnim = G.toolboxAnim || 0;
      G.toolboxAnim += ((G.toolboxOpen ? 1 : 0) - G.toolboxAnim) * smoothRate;
      G.boxLidPivot.rotation.x = -G.toolboxAnim * 1.65;
    }

    if (G.hoistBoomPivot) {
      G.hoistBoomAnim = G.hoistBoomAnim || 0;
      const targetHoist = G.hoistLift || 0;
      G.hoistBoomAnim += (targetHoist - G.hoistBoomAnim) * smoothRate;
      G.hoistBoomPivot.rotation.x = 0.28 - G.hoistBoomAnim * 0.62;
    }

    if (G.jackLiftArm) {
      G.jackAnim = G.jackAnim || 0;
      G.jackAnim += ((G.jackLift || 0) - G.jackAnim) * smoothRate;
      G.jackLiftArm.rotation.x = -G.jackAnim * 0.55;
      if (G.jackHandlePivot) G.jackHandlePivot.rotation.x = G.jackAnim * 0.45;
    }

    const lift = G.jackAnim || 0;
    const corner = G.jackCorner;
    let targetLiftY = 0;
    let targetPitch = 0;
    let targetRoll = 0;
    if (corner && lift > 0.01) {
      targetLiftY = 0.24 * lift;
      targetPitch = (corner.startsWith('F') ? -0.09 : 0.09) * lift;
      targetRoll = (corner.endsWith('L') ? 0.13 : -0.13) * lift;
    }
    const groundY = G.getSurfaceY ? G.getSurfaceY(car.position.x, car.position.z, car.position.y) : 0;
    const targetCarY = groundY + targetLiftY;

    if (G.mode !== 'drive') {
      car.position.y += (targetCarY - car.position.y) * smoothRate;
      car.rotation.x += (targetPitch - car.rotation.x) * smoothRate;
      car.rotation.z += (targetRoll - car.rotation.z) * smoothRate;
    }

    if (G.coolantLiquidMesh) {
      const cRatio = Math.max(0.02, (G.coolant || 0) / 100);
      G.coolantLiquidMesh.scale.y = cRatio;
      G.coolantLiquidMesh.position.y = -0.07 * (1 - cRatio);
    }
    if (G.brakeLiquidMesh) {
      const bRatio = Math.max(0.02, (G.brakeFluid || 0) / 100);
      G.brakeLiquidMesh.scale.y = bRatio;
      G.brakeLiquidMesh.position.y = 0.020 - 0.040 * (1 - bRatio);
    }

    const batteryWired = typeof G.isBatteryWired === 'function' ? G.isBatteryWired() : !!G.assembly.battery;
    if (G.engineWiringMesh) {
      G.engineWiringMesh.visible = batteryWired;
    }

    const lightsOn = G.headlights && (G.ignition >= 1) && batteryWired;
    headBeam.intensity = lightsOn ? 2.4 : 0;
    headlightMeshes.forEach((m) => m.color.setHex(lightsOn ? 0xfef08a : 0x94a3b8));
    tailLights.forEach((m) => m.color.setHex((G.input.brake || lightsOn) ? 0xef4444 : 0x7f1d1d));

    const gearOffsets = {
      '1': [-0.04, 0.04], '2': [-0.04, -0.04],
      '3': [0, 0.04],     '4': [0, -0.04],
      'R': [0.04, -0.04], 'N': [0, 0]
    };
    const [gx, gz] = gearOffsets[G.gear] || [0, 0];
    shifterPivot.rotation.z = -gx * 4.5;
    shifterPivot.rotation.x = gz * 4.5;

    if (G.updateCockpitGauges) G.updateCockpitGauges();
  };
};

// ==========================================
// 8. FÍSICA REALISTA DE MONTAGEM, MOTOR COMPLETO E DIRIGIBILIDADE
// ==========================================
window.updateCarPhysics = function (dt) {
  const G = window.Game;
  const car = G.carGroup;
  if (!car) return;

  G.isPartReady = function (partId) {
    if (!G.assembly[partId]) return false;
    const partBolts = (G.bolts || []).filter((b) => b.partId === partId);
    if (partBolts.length === 0) return true;
    return partBolts.every((b) => b.tightness >= 2);
  };

  G.canEngineStart = function () {
    const reqParts = [
      'block', 'crankshaft', 'piston1', 'piston2', 'piston3', 'piston4',
      'oilPan', 'head', 'valveCover', 'alternator', 'belt', 'carburetor', 'starter', 'battery'
    ];
    if (!reqParts.every((p) => G.isPartReady(p))) return false;
    if ((G.fuel || 0) <= 0.5) return false;
    return true;
  };

  const isEngineAssembled = [
    'block', 'crankshaft', 'piston1', 'piston2', 'piston3', 'piston4',
    'oilPan', 'head', 'valveCover', 'alternator', 'belt', 'carburetor', 'starter'
  ].every((p) => G.isPartReady(p));

  const hasCooling = G.isPartReady('radiator') && G.isPartReady('coolantTank') && (G.coolant || 0) > 25;
  const hasOil = (G.engineOil || 0) > 20;
  const hasBrakes = G.isPartReady('brakeReservoir') && (G.brakeFluid || 0) > 20;
  const allWheelsReady = ['wheelFL', 'wheelFR', 'wheelRL', 'wheelRR'].every((w) => G.isPartReady(w));

  if (G.isRefueling && G.parts.fuelDoor.open) {
    if (G.heldPump) {
      const pump = G.heldPump;
      const flowLiters = 1.65 * dt;
      const costStep = flowLiters * pump.pricePerLiter;
      if ((G.fuel || 0) < 100 && (G.money || 0) >= costStep) {
        const tankGain = (flowLiters / 45) * 100;
        G.fuel = Math.min(100, (G.fuel || 0) + tankGain);
        G.money = Math.max(0, (G.money || 0) - costStep);
        pump.litersDispensed += flowLiters;
        pump.totalCost += costStep;
        pump.updatePumpScreen(pump.litersDispensed, pump.totalCost, true);
      } else {
        G.isRefueling = false;
      }
    } else if (G.holdingItem === 'jerrycan') {
      if ((G.jerrycanFuel || 0) > 0 && (G.fuel || 0) < 100) {
        const step = 12 * dt;
        G.fuel = Math.min(100, (G.fuel || 0) + step);
        G.jerrycanFuel = Math.max(0, (G.jerrycanFuel || 0) - step * 1.4);
      } else {
        G.isRefueling = false;
      }
    }
  }

  if (G.ignition === 2 && !G.canEngineStart()) {
    G.ignition = 1;
    G.rpm = 0;
  }

  const running = (G.ignition === 2) && G.canEngineStart();
  const targetIdle = running ? 950 : 0;

  if (running) {
    const fuelRate = (0.015 + (G.rpm / 6500) * 0.065) * dt;
    G.fuel = Math.max(0, (G.fuel || 0) - fuelRate);

    if (G.engineOil > 0) {
      G.engineOil = Math.max(0, G.engineOil - 0.004 * dt);
    }

    const heatRate = hasCooling ? 0.35 : 3.2;
    const maxTemp = hasCooling ? 88 : 132;
    G.engineTemp += (maxTemp - G.engineTemp) * Math.min(1, dt * 0.08 * heatRate);

    if (G.engineTemp > 118) {
      G.ignition = 0;
      G.rpm = 0;
    }

    if (hasOil) {
      G.oilPressure += ((1.6 + (G.rpm / 6500) * 2.4) - G.oilPressure) * Math.min(1, dt * 6);
    } else {
      G.oilPressure += (0.1 - G.oilPressure) * Math.min(1, dt * 6);
      G.engineTemp += 4.5 * dt;
    }
  } else {
    G.rpm += (0 - (G.rpm || 0)) * Math.min(1, dt * 5);
    G.engineTemp += (28 - (G.engineTemp || 28)) * Math.min(1, dt * 0.05);
    G.oilPressure += (0 - (G.oilPressure || 0)) * Math.min(1, dt * 4);
  }

  const batteryWired = G.isPartReady('battery');
  const chargingOk = running && G.isPartReady('alternator') && !!G.assembly.belt && batteryWired;
  G.battery = batteryWired ? (chargingOk ? 14.2 : 12.6) : 0;

  if (G.mode !== 'drive') return;

  const gearRatios = { 'N': 0, '1': 3.5, '2': 2.1, '3': 1.4, '4': 1.0, 'R': -3.2 };
  const ratio = gearRatios[G.gear] || 0;
  const maxSpeedByGear = { 'N': 0, '1': 11, '2': 19, '3': 28, '4': 38, 'R': 10 };
  const topSpeed = maxSpeedByGear[G.gear] || 0;

  const canMove = running && allWheelsReady && !G.jackCorner && isEngineAssembled;

  if (running) {
    if (ratio === 0) {
      const targetRpm = G.input.gas ? 6200 : targetIdle;
      G.rpm += (targetRpm - G.rpm) * Math.min(1, dt * 7);
    } else if (canMove) {
      const wheelRpm = Math.abs(G.speed) * 145 * Math.abs(ratio);
      const loadRpm = G.input.gas ? Math.max(wheelRpm, 1800) : Math.max(wheelRpm, targetIdle);
      G.rpm += (Math.min(6500, loadRpm) - G.rpm) * Math.min(1, dt * 6);
    } else {
      const targetRpm = G.input.gas ? 4800 : targetIdle;
      G.rpm += (targetRpm - G.rpm) * Math.min(1, dt * 6);
    }
  }

  if (canMove && ratio !== 0 && G.input.gas) {
    const dir = ratio > 0 ? 1 : -1;
    const accel = 9.5 * (Math.abs(ratio) / 2.2);
    if (Math.abs(G.speed) < topSpeed) {
      G.speed += dir * accel * dt;
    }
  } else {
    G.speed *= Math.pow(0.55, dt);
  }

  if (G.input.brake) {
    const brakeForce = hasBrakes ? 22 : 6;
    if (Math.abs(G.speed) < 0.35) G.speed = 0;
    else G.speed -= Math.sign(G.speed) * brakeForce * dt;
  }

  if (Math.abs(G.speed) > 0.08 && allWheelsReady && !G.jackCorner) {
    const turnDir = G.speed >= 0 ? 1 : -1;
    const speedFactor = Math.min(1, Math.abs(G.speed) / 4.5);
    car.rotation.y += (G.steerAngle || 0) * 2.15 * speedFactor * turnDir * dt;
  }

  const vx = Math.sin(car.rotation.y) * G.speed;
  const vz = Math.cos(car.rotation.y) * G.speed;
  const nx = car.position.x + vx * dt;
  const nz = car.position.z + vz * dt;

  let blocked = false;
  for (let i = 0; i < (G.colliders || []).length; i++) {
    const b = G.colliders[i];
    if (nx + 1.0 > b.minX && nx - 1.0 < b.maxX && nz + 1.9 > b.minZ && nz - 1.9 < b.maxZ) {
      blocked = true;
      break;
    }
  }

  if (!blocked) {
    car.position.x = nx;
    car.position.z = nz;
    const distKm = (Math.abs(G.speed) * dt) / 1000;
    G.odometer = (G.odometer || 0) + distKm;

    if (typeof G.nextOilChangeKm === 'number' && !Number.isNaN(G.nextOilChangeKm) && distKm > 0) {
      const prevOdo = G.odometer - distKm;
      if (prevOdo < G.nextOilChangeKm && G.odometer >= G.nextOilChangeKm) {
        if (typeof G.updateOilSticker === 'function') G.updateOilSticker();
      }
    }
  } else {
    G.speed = -G.speed * 0.25;
  }

  const gy = G.getSurfaceY ? G.getSurfaceY(car.position.x, car.position.z, car.position.y) : 0;
  car.position.y = gy;
};
