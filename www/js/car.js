window.buildCar = function (scene) {
  const G = window.Game;
  G.interactables = G.interactables || [];
  G.bolts = [];
  G.looseMeshes = {};
  G.ghostMeshes = {};
  G.mountedMeshes = {};
  G.jackSpots = {};
  G.fluidMeshes = {};

  if (!G.tuning) {
    G.tuning = { turboInstalled: false };
  } else if (typeof G.tuning.turboInstalled !== 'boolean') {
    G.tuning.turboInstalled = false;
  }

  if (typeof G.handbrake !== 'boolean') {
    G.handbrake = true;
  }

  const dz = -28;
  const carX = 5.2;
  const carZ = -12.8 + dz; // -40.8
  const shedZ = -13.5 + dz; // -41.5
  const shedD = 7.6;
  const benchX = 13.2;
  const benchZ = shedZ - shedD / 2 + 0.62; // -44.68 (centro exato da bancada)
  const benchTopY = 0.96;
  const benchLowSurfaceY = 0.36; // superfície superior da prateleira inferior (centro 0.32 + espessura 0.08/2)

  const origGetSmartSurfaceY = G.getSmartItemSurfaceY;
  G.getSmartItemSurfaceY = function (x, z, currentY) {
    const inBenchX = x >= benchX - 2.45 && x <= benchX + 2.45;
    const inBenchZ = z >= benchZ - 0.65 && z <= benchZ + 0.65;
    if (inBenchX && inBenchZ && (typeof currentY !== 'number' || currentY < 0.74)) {
      return benchLowSurfaceY;
    }
    if (typeof origGetSmartSurfaceY === 'function') {
      return origGetSmartSurfaceY(x, z, currentY);
    }
    return typeof G.getSurfaceY === 'function' ? G.getSurfaceY(x, z, currentY) : 0;
  };

  const ALL_PART_IDS = [
    'doorL', 'doorR', 'hood', 'trunk',
    'frontBumper', 'rearBumper',
    'wheelFL', 'wheelFR', 'wheelRL', 'wheelRR',
    'block', 'crankshaft', 'piston1', 'piston2', 'piston3', 'piston4',
    'oilPan', 'head', 'valveCover', 'alternator', 'belt', 'carburetor', 'starter',
    'distributor', 'sparkPlug1', 'sparkPlug2', 'sparkPlug3', 'sparkPlug4', 'sparkWires',
    'radiator', 'coolantTank', 'battery', 'brakeReservoir',
    'differential', 'driveshaft'
  ];
  ALL_PART_IDS.forEach((id) => {
    if (typeof G.assembly[id] !== 'boolean') G.assembly[id] = true;
  });
  if (typeof G.assembly.doorPanelL !== 'boolean') G.assembly.doorPanelL = true;
  if (typeof G.assembly.doorPanelR !== 'boolean') G.assembly.doorPanelR = true;

  const car = new THREE.Group();
  car.position.set(carX, 0, carZ);
  scene.add(car);
  G.carGroup = car;

  // Sombra suave de contato fixa sob o Barão 76 (fecha falhas sem pesar na GPU)
  (function addCarContactShadow() {
    const csCv = document.createElement('canvas');
    csCv.width = 128;
    csCv.height = 256;
    const csCtx = csCv.getContext('2d');
    const drawRounded = (x, y, w, h, r) => {
      csCtx.beginPath();
      csCtx.moveTo(x + r, y);
      csCtx.lineTo(x + w - r, y);
      csCtx.quadraticCurveTo(x + w, y, x + w, y + r);
      csCtx.lineTo(x + w, y + h - r);
      csCtx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      csCtx.lineTo(x + r, y + h);
      csCtx.quadraticCurveTo(x, y + h, x, y + h - r);
      csCtx.lineTo(x, y + r);
      csCtx.quadraticCurveTo(x, y, x + r, y);
      csCtx.closePath();
    };
    const layers = [
      { padX: 4, padY: 6, r: 28, a: 0.14 },
      { padX: 11, padY: 16, r: 24, a: 0.20 },
      { padX: 18, padY: 26, r: 20, a: 0.28 },
      { padX: 25, padY: 38, r: 16, a: 0.34 }
    ];
    layers.forEach((L) => {
      csCtx.fillStyle = `rgba(6, 10, 14, ${L.a})`;
      drawRounded(L.padX, L.padY, 128 - L.padX * 2, 256 - L.padY * 2, L.r);
      csCtx.fill();
    });
    [[22, 58], [106, 58], [22, 198], [106, 198]].forEach(([wx, wy]) => {
      const gr = csCtx.createRadialGradient(wx, wy, 2, wx, wy, 24);
      gr.addColorStop(0, 'rgba(4, 6, 10, 0.55)');
      gr.addColorStop(1, 'rgba(4, 6, 10, 0)');
      csCtx.fillStyle = gr;
      csCtx.beginPath();
      csCtx.arc(wx, wy, 24, 0, Math.PI * 2);
      csCtx.fill();
    });
    const csTex = new THREE.CanvasTexture(csCv);
    csTex.generateMipmaps = false;
    csTex.minFilter = THREE.LinearFilter;
    csTex.magFilter = THREE.LinearFilter;
    const csMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.02, 4.48),
      new THREE.MeshBasicMaterial({
        map: csTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      })
    );
    csMesh.rotation.x = -Math.PI / 2;
    csMesh.position.set(0, 0.025, 0);
    csMesh.castShadow = false;
    csMesh.receiveShadow = false;
    car.add(csMesh);
  })();

  const sprung = new THREE.Group();
  car.add(sprung);
  G.carSprungGroup = sprung;

  const bodyMat = new THREE.MeshLambertMaterial({ color: G.carColor });
  const valvePaintMat = new THREE.MeshLambertMaterial({
    color: typeof G.valveCoverColor === 'number' ? G.valveCoverColor : G.carColor
  });
  G.bodyPaintMat = bodyMat;
  G.valvePaintMat = valvePaintMat;

  G.setCarColor = function (hexColor) {
    const colorNum = typeof hexColor === 'number' ? hexColor : Number(hexColor);
    if (Number.isNaN(colorNum)) return;
    G.carColor = colorNum;
    G.valveCoverColor = colorNum;
    if (bodyMat && bodyMat.color) {
      bodyMat.color.setHex(colorNum);
    }
    if (valvePaintMat && valvePaintMat.color) {
      valvePaintMat.color.setHex(colorNum);
    }
    if (typeof G._baraoSetCor === 'function') {
      G._baraoSetCor(colorNum);
    }
  };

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

  const underBenchLight = new THREE.PointLight(0xffffff, 1.15, 6.0);
  underBenchLight.position.set(benchX, benchLowSurfaceY + 0.42, benchZ + 0.55);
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

    // Capas de mancal (traseira e dianteira) sobrepondo o virabrequim com os 2 parafusos nas pontas
    [-0.19, 0.19].forEach((mz) => {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.044), alloyMat);
      cap.position.set(0, -0.020, mz);
      g.add(cap);

      const capArch = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.044, 12), alloyMat);
      capArch.rotation.x = Math.PI / 2;
      capArch.position.set(0, -0.008, mz);
      g.add(capArch);
    });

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

    // Capa da biela sobrepondo o pino do virabrequim com os 2 parafusos nas pontas
    const rodCap = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.020, 0.028), alloyMat);
    rodCap.position.set(0, -0.074, 0);
    g.add(rodCap);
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

    return g;
  }

  function createOilDrainPanMesh() {
    const g = new THREE.Group();
    const panMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const rimMat = new THREE.MeshLambertMaterial({ color: 0x334155 });

    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.016, 20), panMat);
    bottom.position.y = 0.008;
    g.add(bottom);

    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(0.20, 0.16, 0.10, 20, 1, true),
      new THREE.MeshLambertMaterial({ color: 0x1e293b, side: THREE.DoubleSide })
    );
    wall.position.y = 0.056;
    g.add(wall);

    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.012, 8, 22), rimMat);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 0.106;
    g.add(lip);

    [-0.21, 0.21].forEach((hx) => {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.018, 0.07), rimMat);
      ear.position.set(hx, 0.095, 0);
      g.add(ear);
    });

    const usedOilMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.145, 0.075, 18),
      new THREE.MeshBasicMaterial({ color: 0x1c1917 })
    );
    usedOilMesh.position.y = 0.045;
    usedOilMesh.visible = false;
    g.add(usedOilMesh);
    G.usedOilPanLiquidMesh = usedOilMesh;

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
    const tubeGeom = new THREE.TubeGeometry(curve, 44, 0.011, 8, true);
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
    for (let i = -3; i <= 3; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.011, 0.060), castIron);
      fin.position.y = i * 0.033;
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

    [-1, 1].forEach((side) => {
      const sidePillar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.27, 0.060), castIron);
      sidePillar.position.set(side * 0.305, 0, 0);
      g.add(sidePillar);

      const topLug = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.044, 0.022), castIron);
      topLug.position.set(side * 0.332, 0.105, 0.026);
      g.add(topLug);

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

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.165, 0.165), caseMat);
    body.position.y = -0.005;
    g.add(body);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.246, 0.022, 0.172), lidMat);
    lid.position.y = 0.084;
    g.add(lid);

    const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.085), labelBlue);
    sticker.position.set(0, 0.005, 0.084);
    g.add(sticker);
    const stickerStripe = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.022), labelRed);
    stickerStripe.position.set(0, 0.032, 0.085);
    g.add(stickerStripe);

    for (let i = 0; i < 6; i++) {
      const cellCap = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 10), castIron);
      cellCap.position.set(-0.068 + i * 0.027, 0.097, 0.028);
      g.add(cellCap);
    }

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.008, 0.016), castIron);
    handle.position.set(0, 0.098, -0.048);
    g.add(handle);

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
        new THREE.CylinderGeometry(0.036, 0.033, 0.076, 12),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.90, depthWrite: false })
      );
      brakeLiquid.position.y = 0.018;
      brakeLiquid.renderOrder = 2;
      g.add(brakeLiquid);
      G.brakeLiquidMesh = brakeLiquid;
    }

    const brakeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.015, 12), darkMetal);
    brakeCap.position.y = 0.076;
    g.add(brakeCap);
    return g;
  }

  function createJerrycanMesh() {
    const g = new THREE.Group();
    const redMat = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
    const ribMat = new THREE.MeshLambertMaterial({ color: 0x991b1b });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x111827 });

    // Corpo principal estilo Jeep
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.14), redMat);
    body.position.y = 0.17;
    g.add(body);

    // Base reforçada
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.025, 0.15), ribMat);
    base.position.y = 0.0125;
    g.add(base);

    // Rótulo frontal sem o X por cima

    // Alça tripla superior clássica
    const hLeft = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.045, 0.045), redMat);
    hLeft.position.set(-0.085, 0.36, 0);
    g.add(hLeft);
    const hRight = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.045, 0.045), redMat);
    hRight.position.set(0.02, 0.36, 0);
    g.add(hRight);
    const hTop = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.05), redMat);
    hTop.position.set(-0.032, 0.382, 0);
    g.add(hTop);

    // Bico inclinado e tampa metálica
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.065, 12), darkMetal);
    spout.position.set(0.085, 0.36, 0);
    spout.rotation.z = -0.35;
    g.add(spout);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.025, 12), darkMat);
    cap.position.set(0.098, 0.395, 0);
    cap.rotation.z = -0.35;
    g.add(cap);

    // Rótulo DW na frente
    if (typeof createDwLabelTexture === 'function') {
      const tex = createDwLabelTexture('#fef08a', '#b91c1c', '#111827', 'GASOLINA', '20 LITROS');
      if (tex) {
        const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.11), new THREE.MeshBasicMaterial({ map: tex }));
        lbl.position.set(0, 0.165, 0.075);
        g.add(lbl);
      }
    }
    return g;
  }

  function createCoolantBottleMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.10), clearPlasticMat);
    body.position.y = 0.11;
    body.renderOrder = 3;
    g.add(body);

    const liquid = new THREE.Mesh(new THREE.BoxGeometry(0.124, 0.18, 0.084), new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.85 }));
    liquid.position.y = 0.09;
    g.add(liquid);
    G.coolantBottleLiquidMesh = liquid;

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 10), darkMetal);
    neck.position.y = 0.24;
    g.add(neck);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.022, 12), new THREE.MeshBasicMaterial({ color: 0x0284c7 }));
    cap.position.y = 0.27;
    g.add(cap);

    if (typeof createDwLabelTexture === 'function') {
      const tex = createDwLabelTexture('#e0f2fe', '#0284c7', '#0f172a', 'ADITIVO', 'RADIADOR');
      if (tex) {
        const mat = new THREE.MeshBasicMaterial({ map: tex });
        const lf = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.10), mat);
        lf.position.set(0, 0.11, 0.052);
        lf.renderOrder = 4;
        g.add(lf);
        const lb = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.10), mat);
        lb.rotation.y = Math.PI;
        lb.position.set(0, 0.11, -0.052);
        lb.renderOrder = 4;
        g.add(lb);
      }
    }
    return g;
  }

  function createOilBottleMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.22, 0.07), new THREE.MeshLambertMaterial({ color: 0x111827 }));
    body.position.y = 0.11;
    g.add(body);

    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.12), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    label.position.set(0, 0.11, 0.036);
    g.add(label);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.05, 10), darkMetal);
    neck.position.set(0.025, 0.245, 0);
    g.add(neck);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.025, 10), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    cap.position.set(0.025, 0.282, 0);
    g.add(cap);
    return g;
  }

  function createBrakeBottleMesh() {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.175, 0.072), bodyMat);
    body.position.y = 0.0875;
    g.add(body);

    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.02, 0.062), bodyMat);
    shoulder.position.y = 0.185;
    g.add(shoulder);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.025, 10), darkMetal);
    neck.position.y = 0.205;
    g.add(neck);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 12), new THREE.MeshLambertMaterial({ color: 0xeab308 }));
    cap.position.y = 0.224;
    g.add(cap);

    if (typeof createDwLabelTexture === 'function') {
      const tex = createDwLabelTexture('#facc15', '#111827', '#0f172a', 'DOT 4', 'FREIO');
      if (tex) {
        const mat = new THREE.MeshBasicMaterial({ map: tex });
        const lf = new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.095), mat);
        lf.position.set(0, 0.095, 0.037);
        g.add(lf);
        const lb = new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.095), mat);
        lb.rotation.y = Math.PI;
        lb.position.set(0, 0.095, -0.037);
        g.add(lb);
      }
    }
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
      // Pneu com banda de rodagem e ombros arredondados (deitado no eixo Y)
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.155, 24), tireMat));

      const shoulderGeo = new THREE.TorusGeometry(0.222, 0.038, 10, 24);
      const shoulderTop = new THREE.Mesh(shoulderGeo, tireMat);
      shoulderTop.rotation.x = Math.PI / 2;
      shoulderTop.position.y = 0.056;
      g.add(shoulderTop);

      const shoulderBot = new THREE.Mesh(shoulderGeo, tireMat);
      shoulderBot.rotation.x = Math.PI / 2;
      shoulderBot.position.y = -0.056;
      g.add(shoulderBot);

      // Aro externo com borda funda (offset)
      const rimOuterLip = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.015, 8, 22), chromeMat);
      rimOuterLip.rotation.x = Math.PI / 2;
      rimOuterLip.position.y = 0.078;
      g.add(rimOuterLip);

      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.145, 20), darkMetal));

      // 5 raios esportivos metálicos
      for (let s = 0; s < 5; s++) {
        const ang = (s * Math.PI * 2) / 5;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.028), chromeMat);
        spoke.position.set(Math.cos(ang) * 0.075, 0.068, Math.sin(ang) * 0.075);
        spoke.rotation.y = -ang;
        g.add(spoke);
      }

      // Cubo central (calota do centro)
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.172, 16), chromeMat));
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.178, 12), darkMetal));

      // 4 furos das porcas de roda
      [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].forEach((a) => {
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), darkMetal);
        hole.position.set(Math.cos(a) * 0.075, 0, Math.sin(a) * 0.075);
        g.add(hole);
      });
    } else if (partId === 'doorL' || partId === 'doorR') {
      const door = makeBodyMesh(new THREE.BoxGeometry(0.84, 0.06, 0.32));
      g.add(door);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.02, 0.36), glassMat);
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
    } else if (partId === 'differential') {
      const pumpkin = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), castIron);
      pumpkin.scale.set(1.05, 0.95, 1.0);
      g.add(pumpkin);
      const axleTube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.38, 12), darkMetal);
      axleTube.rotation.z = Math.PI / 2;
      g.add(axleTube);
      const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.14, 12), castIron);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, 0, 0.14);
      g.add(snout);
    } else if (partId === 'driveshaft') {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.48, 14), forgedSteel);
      tube.rotation.x = Math.PI / 2;
      g.add(tube);
      [0.72, -0.72].forEach((yz) => {
        const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.06), darkMetal);
        yoke.position.set(0, 0, yz);
        g.add(yoke);
      });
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

    let loose;
    if (partId === 'frontBumper' || partId === 'rearBumper') {
      const dir = partId === 'frontBumper' ? 1 : -1;
      loose = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.068, 0.085), chromeMat);
      loose.add(blade);
      const rubberStrip = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.022, 0.016), darkMetal);
      rubberStrip.position.set(0, 0, dir * 0.044);
      loose.add(rubberStrip);
      [-0.86, 0.86].forEach((sx) => {
        const sideCap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.066, 0.13), chromeMat);
        sideCap.position.set(sx, 0, -dir * 0.032);
        loose.add(sideCap);
      });
      [-0.44, 0.44].forEach((ox) => {
        const overRider = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.135, 0.095), chromeMat);
        overRider.position.set(ox, 0.01, dir * 0.018);
        loose.add(overRider);
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.115, 0.02), darkMetal);
        pad.position.set(ox, 0.01, dir * 0.068);
        loose.add(pad);
      });
    } else if (partId === 'doorPanelL' || partId === 'doorPanelR') {
      const darkLeatherMat = new THREE.MeshLambertMaterial({ color: 0x6b4423 });
      loose = new THREE.Group();
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.022, 0.50), leatherMat);
      loose.add(board);
      const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.032, 0.048), darkMetal);
      topCap.position.set(0, 0.008, -0.23);
      loose.add(topCap);
      const upperBand = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.025, 0.11), darkLeatherMat);
      upperBand.position.set(0, 0.004, -0.155);
      loose.add(upperBand);
      const trimLine = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.008, 0.012), chromeMat);
      trimLine.position.set(0, 0.016, -0.10);
      loose.add(trimLine);
      const lowBand = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.025, 0.075), darkLeatherMat);
      lowBand.position.set(0, 0.004, 0.21);
      loose.add(lowBand);
      const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.042, 0.056), darkLeatherMat);
      armrest.position.set(0, 0.026, 0.02);
      loose.add(armrest);
      const cup = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.048), darkMetal);
      cup.position.set(0.14, 0.014, -0.075);
      loose.add(cup);
      const crank = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.018, 0.016), chromeMat);
      crank.position.set(0.31, 0.018, -0.045);
      loose.add(crank);
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.024, 0.09), darkLeatherMat);
      pocket.position.set(-0.14, 0.022, 0.16);
      loose.add(pocket);
    } else {
      loose = buildLooseVisual(partId);
    }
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

  // Zona clicável do inventário do Porta-Malas (300 L)
  const trunkCargoHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.28, 0.62, 0.82),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  trunkCargoHit.position.set(0, 0.62, -1.49);
  trunkCargoHit.userData = {
    action: 'openCargoModal',
    storageId: 'trunk',
    label: 'Abrir Porta-Malas (300 L)'
  };
  sprung.add(trunkCargoHit);
  G.interactables.push(trunkCargoHit);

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
  fuelNeck.position.set(0.728, 0.622, -1.725);
  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.018, 12), new THREE.MeshLambertMaterial({ color: 0x111827 }));
  fuelCap.position.set(0, -0.018, 0);
  fuelNeck.add(fuelCap);
  sprung.add(fuelNeck);

  const fuelFillerHit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshBasicMaterial({ visible: false }));
  fuelFillerHit.position.set(0.77, 0.622, -1.725);
  fuelFillerHit.userData = { action: 'refuelCar', label: 'Bocal do Tanque de Combustível' };
  sprung.add(fuelFillerHit);
  G.interactables.push(fuelFillerHit);

  if (!G.parts) G.parts = {};
  if (!G.parts.fuelDoor) G.parts.fuelDoor = { open: false };

  const fuelDoorPivot = new THREE.Group();
  fuelDoorPivot.position.set(0.770, 0.622, -1.660);
  sprung.add(fuelDoorPivot);
  const fuelFlap = makeBodyMesh(new THREE.BoxGeometry(0.018, 0.11, 0.12));
  fuelFlap.position.set(-0.004, 0, -0.06);
  fuelDoorPivot.add(fuelFlap);
  const fuelDoorHit = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.15, 0.16), new THREE.MeshBasicMaterial({ visible: false }));
  fuelDoorHit.position.set(0.025, 0, -0.065);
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
  headBeam.position.set(0, 0.61, 2.06);
  headBeam.target.position.set(0, 0.2, 16);
  sprung.add(headBeam);
  sprung.add(headBeam.target);

  function buildSlimBumper(partId, label, zPos, dir, loosePos) {
    const bumperY = dir > 0 ? 0.445 : 0.455;
    const grp = new THREE.Group();
    grp.position.set(0, bumperY, zPos);

    // Lâmina principal cromada mais fina e realista
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.068, 0.085), chromeMat);
    grp.add(blade);

    // Friso preto central de borracha
    const rubberStrip = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.022, 0.016), darkMetal);
    rubberStrip.position.set(0, 0, dir * 0.044);
    grp.add(rubberStrip);

    // Ponteiras dobradas para trás nas extremidades
    [-0.86, 0.86].forEach((sx) => {
      const sideCap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.066, 0.13), chromeMat);
      sideCap.position.set(sx, 0, -dir * 0.032);
      grp.add(sideCap);
    });

    // Batentes menores com face de borracha
    [-0.44, 0.44].forEach((ox) => {
      const overRider = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.135, 0.095), chromeMat);
      overRider.position.set(ox, 0.01, dir * 0.018);
      grp.add(overRider);

      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.115, 0.02), darkMetal);
      pad.position.set(ox, 0.01, dir * 0.068);
      grp.add(pad);
    });

    // 2 parafusos de fixação (usando a Chave Catraca)
    addBolt(grp, partId, `${partId}_b1`,  0.36, 0.008, dir * 0.068, `Parafuso Esq. (${label})`, dir > 0 ? '+z' : '-z');
    addBolt(grp, partId, `${partId}_b2`, -0.36, 0.008, dir * 0.068, `Parafuso Dir. (${label})`, dir > 0 ? '+z' : '-z');

    makeDetachHit(grp, partId, label, [1.56, 0.16, 0.22], [0, 0, dir * 0.02]);
    sprung.add(grp);
    G.mountedMeshes[partId] = grp;
    registerRemovablePart(partId, label, loosePos, sprung, [0, bumperY, zPos], [1.66, 0.14, 0.24]);
  }
  buildSlimBumper('frontBumper', 'Para-choque Dianteiro', 2.085, 1, [9.6, 0.065, -39.2]);
  buildSlimBumper('rearBumper', 'Para-choque Traseiro', -2.095, -1, [10.6, 0.065, -39.2]);

  // Placas Mercosul 3D (dianteira e traseira) — só aparecem após emplacar no DETRAN
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 256;
  plateCanvas.height = 96;
  const plateCtx = plateCanvas.getContext('2d');
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });

  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.13, 0.016), plateMat);
  frontPlate.position.set(0, 0.445, 2.142);
  frontPlate.visible = false;
  sprung.add(frontPlate);

  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.13, 0.016), plateMat);
  rearPlate.position.set(0, 0.455, -2.148);
  rearPlate.rotation.y = Math.PI;
  rearPlate.visible = false;
  sprung.add(rearPlate);

  G.updateCarPlateVisual = function (text, visible) {
    const show = !!visible;
    frontPlate.visible = show;
    rearPlate.visible = show;
    if (!show) return;
    plateCtx.fillStyle = '#f8fafc';
    plateCtx.fillRect(0, 0, 256, 96);
    plateCtx.fillStyle = '#1d4ed8';
    plateCtx.fillRect(0, 0, 256, 26);
    plateCtx.fillStyle = '#ffffff';
    plateCtx.font = 'bold 16px sans-serif';
    plateCtx.textAlign = 'center';
    plateCtx.fillText('BRASIL', 128, 19);
    plateCtx.fillStyle = '#0f172a';
    plateCtx.font = 'bold 42px monospace';
    plateCtx.fillText(String(text || 'ABC1D23').toUpperCase().slice(0, 8), 128, 72);
    plateCtx.strokeStyle = '#0f172a';
    plateCtx.lineWidth = 4;
    plateCtx.strokeRect(2, 2, 252, 92);
    plateTex.needsUpdate = true;
  };
  if (typeof G.vehiclesDoc === 'object' && G.vehiclesDoc.barao76) {
    G.updateCarPlateVisual(G.vehiclesDoc.barao76.plateText, G.vehiclesDoc.barao76.plated);
  }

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

  // Retrovisor interno (preso no topo do para-brisa)
  const intMirrorGroup = new THREE.Group();
  intMirrorGroup.position.set(0, 1.46, 0.43);
  const intStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6), darkMetal);
  intStem.position.set(0, 0.045, 0.03);
  intStem.rotation.x = 0.35;
  intMirrorGroup.add(intStem);
  const intHousing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.025), darkMetal);
  intMirrorGroup.add(intHousing);
  const intGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.052),
    new THREE.MeshBasicMaterial({ color: 0x94a3b8 })
  );
  intGlass.position.set(0, 0, -0.014);
  intGlass.rotation.y = Math.PI;
  intMirrorGroup.add(intGlass);
  sprung.add(intMirrorGroup);
  G.mirrorGlassCenter = intGlass;
  if (!Array.isArray(G.vehicleMirrors)) G.vehicleMirrors = [];
  G.vehicleMirrors.push({
    id: 'barao76_center',
    vehicle: 'car',
    group: G.carGroup,
    mesh: intGlass,
    slot: 'C',
    targetLocal: [0, 1.15, -18]
  });

  const stickerCanvas = document.createElement('canvas');
  stickerCanvas.width = 256;
  stickerCanvas.height = 192;
  const stickerCtx = stickerCanvas.getContext('2d');
  const stickerTex = new THREE.CanvasTexture(stickerCanvas);
  const stickerMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.12),
    new THREE.MeshBasicMaterial({
      map: stickerTex,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -6
    })
  );
  // Posicionada bem no alto do para-brisa, no canto superior esquerdo (abaixo do quebra-sol)
  stickerMesh.position.set(0.48, 1.255, 0.418);
  stickerMesh.rotation.set(-0.83, Math.PI + 0.12, 0);
  stickerMesh.scale.setScalar(0.64);
  stickerMesh.renderOrder = 4;
  stickerMesh.visible = false;
  sprung.add(stickerMesh);

  G.updateOilSticker = function () {
    // Se o jogo começou com o carro já montado e com óleo no cárter, inicializa a etiqueta (0 -> 500 km)
    if ((typeof G.nextOilChangeKm !== 'number' || Number.isNaN(G.nextOilChangeKm)) && (G.engineOil || 0) > 10 && G.assembly && G.assembly.oilPan) {
      const baseOdo = Number((G.odometer || 0).toFixed(1));
      G.oilChangeOdo = baseOdo;
      G.nextOilChangeKm = Number((baseOdo + 500).toFixed(1));
    }

    const hasSticker = typeof G.nextOilChangeKm === 'number' && !Number.isNaN(G.nextOilChangeKm);
    stickerMesh.visible = hasSticker;
    if (!hasSticker) return;

    const curOdo = G.odometer || 0;
    const overdue = curOdo >= G.nextOilChangeKm;
    G._oilStickerWasOverdue = overdue;

    stickerCtx.fillStyle = overdue ? '#fef2f2' : '#fefce8';
    stickerCtx.fillRect(0, 0, 256, 192);

    stickerCtx.strokeStyle = overdue ? '#dc2626' : '#16a34a';
    stickerCtx.lineWidth = 10;
    stickerCtx.strokeRect(5, 5, 246, 182);

    stickerCtx.fillStyle = overdue ? '#dc2626' : '#15803d';
    stickerCtx.fillRect(5, 5, 246, 42);

    stickerCtx.fillStyle = '#ffffff';
    stickerCtx.font = 'bold 21px sans-serif';
    stickerCtx.textAlign = 'center';
    stickerCtx.fillText(overdue ? 'ÓLEO VENCIDO!' : 'TROCA DE ÓLEO', 128, 33);

    stickerCtx.fillStyle = '#334155';
    stickerCtx.font = 'bold 17px sans-serif';
    stickerCtx.fillText(`Feita: ${(G.oilChangeOdo || 0).toFixed(1)} km`, 128, 72);

    stickerCtx.fillStyle = '#0f172a';
    stickerCtx.font = 'bold 15px sans-serif';
    stickerCtx.fillText('PRÓXIMA TROCA (500 KM):', 128, 102);

    stickerCtx.fillStyle = overdue ? '#dc2626' : '#16a34a';
    stickerCtx.font = 'bold 31px monospace';
    stickerCtx.fillText(`${G.nextOilChangeKm.toFixed(1)} km`, 128, 138);

    stickerCtx.fillStyle = overdue ? '#b91c1c' : '#15803d';
    stickerCtx.font = 'bold 15px sans-serif';
    stickerCtx.fillText(overdue ? 'ALERTA: TROCAR AGORA' : 'DENTRO DO PRAZO', 128, 170);

    stickerTex.needsUpdate = true;
  };
  G.updateOilSticker();

  // Etiqueta azul do óleo do diferencial ao lado da etiqueta do motor
  const diffStickerCanvas = document.createElement('canvas');
  diffStickerCanvas.width = 256;
  diffStickerCanvas.height = 192;
  const diffStickerCtx = diffStickerCanvas.getContext('2d');
  const diffStickerTex = new THREE.CanvasTexture(diffStickerCanvas);
  const diffStickerMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.12),
    new THREE.MeshBasicMaterial({ map: diffStickerTex, side: THREE.DoubleSide })
  );
  diffStickerMesh.position.set(stickerMesh.position.x - 0.125, stickerMesh.position.y, stickerMesh.position.z);
  diffStickerMesh.rotation.copy(stickerMesh.rotation);
  diffStickerMesh.scale.copy(stickerMesh.scale);
  diffStickerMesh.renderOrder = stickerMesh.renderOrder || 5;
  diffStickerMesh.visible = false;
  if (stickerMesh.parent) stickerMesh.parent.add(diffStickerMesh);

  G.updateDiffOilSticker = function () {
    const hasDiffOil = (G.diffOil || 0) > 10;
    if ((typeof G.nextDiffOilChangeKm !== 'number' || Number.isNaN(G.nextDiffOilChangeKm)) && hasDiffOil) {
      const baseOdo = Number((G.odometer || 0).toFixed(1));
      G.diffOilChangeOdo = baseOdo;
      G.nextDiffOilChangeKm = Number((baseOdo + 1000).toFixed(1));
    }
    const hasSticker = typeof G.nextDiffOilChangeKm === 'number' && !Number.isNaN(G.nextDiffOilChangeKm);
    diffStickerMesh.visible = hasSticker;
    if (!hasSticker) return;

    const overdue = (G.odometer || 0) >= G.nextDiffOilChangeKm;
    diffStickerCtx.fillStyle = overdue ? '#fef2f2' : '#eff6ff';
    diffStickerCtx.fillRect(0, 0, 256, 192);
    diffStickerCtx.strokeStyle = overdue ? '#dc2626' : '#2563eb';
    diffStickerCtx.lineWidth = 10;
    diffStickerCtx.strokeRect(5, 5, 246, 182);
    diffStickerCtx.fillStyle = overdue ? '#dc2626' : '#1d4ed8';
    diffStickerCtx.fillRect(5, 5, 246, 42);
    diffStickerCtx.fillStyle = '#ffffff';
    diffStickerCtx.font = 'bold 20px sans-serif';
    diffStickerCtx.textAlign = 'center';
    diffStickerCtx.fillText(overdue ? 'DIF. VENCIDO!' : 'ÓLEO DIFERENCIAL', 128, 33);
    diffStickerCtx.fillStyle = '#334155';
    diffStickerCtx.font = 'bold 17px sans-serif';
    diffStickerCtx.fillText(`Feita: ${(G.diffOilChangeOdo || 0).toFixed(1)} km`, 128, 72);
    diffStickerCtx.fillStyle = '#0f172a';
    diffStickerCtx.font = 'bold 15px sans-serif';
    diffStickerCtx.fillText('PRÓXIMA TROCA (1000 KM):', 128, 102);
    diffStickerCtx.fillStyle = overdue ? '#dc2626' : '#2563eb';
    diffStickerCtx.font = 'bold 31px monospace';
    diffStickerCtx.fillText(`${G.nextDiffOilChangeKm.toFixed(1)} km`, 128, 138);
    diffStickerCtx.fillStyle = overdue ? '#b91c1c' : '#1d4ed8';
    diffStickerCtx.font = 'bold 15px sans-serif';
    diffStickerCtx.fillText(overdue ? 'TROCAR AGORA' : 'DENTRO DO PRAZO', 128, 170);
    diffStickerTex.needsUpdate = true;
  };
  G.updateDiffOilSticker();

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
    const bolsterMat = new THREE.MeshLambertMaterial({ color: 0x8d6342 });
    const seamMat = new THREE.MeshLambertMaterial({ color: 0x6b4a30 });
    const chromeRodMat = new THREE.MeshLambertMaterial({ color: 0xd1d5db });

    // Base do assento dianteiro + abas laterais + borda frontal arredondada
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.11, 0.44), leatherMat);
    seatBase.position.set(bx, 0.385, -0.02);
    sprung.add(seatBase);

    [-0.20, 0.20].forEach((side) => {
      const baseBolster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.45), bolsterMat);
      baseBolster.position.set(bx + side, 0.40, -0.02);
      sprung.add(baseBolster);
    });

    const seatFrontLip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.48, 10), bolsterMat);
    seatFrontLip.rotation.z = Math.PI / 2;
    seatFrontLip.position.set(bx, 0.385, 0.20);
    sprung.add(seatFrontLip);

    // Gomos/costuras no assento
    [-0.08, 0.04].forEach((gz) => {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.018), seamMat);
      seam.position.set(bx, 0.441, gz);
      sprung.add(seam);
    });

    // Encosto dianteiro inclinado com abas laterais + gomos + encosto de cabeça
    const backGroup = new THREE.Group();
    backGroup.position.set(bx, 0.67, -0.23);
    backGroup.rotation.x = -0.18;

    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.50, 0.10), leatherMat);
    backGroup.add(seatBack);

    [-0.19, 0.19].forEach((side) => {
      const backBolster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.13), bolsterMat);
      backBolster.position.set(side, -0.01, 0.015);
      backGroup.add(backBolster);
    });

    [-0.12, 0.0, 0.12].forEach((gy) => {
      const backSeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.016, 0.012), seamMat);
      backSeam.position.set(0, gy, 0.051);
      backGroup.add(backSeam);
    });

    // Hastes cromadas + encosto de cabeça
    [-0.07, 0.07].forEach((rx) => {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), chromeRodMat);
      rod.position.set(rx, 0.29, 0);
      backGroup.add(rod);
    });
    const headRest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.09), bolsterMat);
    headRest.position.set(0, 0.37, 0.01);
    backGroup.add(headRest);

    sprung.add(backGroup);

    if (bx > 0) {
      const seatHit = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.58, 0.52), new THREE.MeshBasicMaterial({ visible: false }));
      seatHit.position.set(bx, 0.55, -0.08);
      seatHit.userData = { action: 'enterDriverSeat', label: 'Entrar no Carro' };
      sprung.add(seatHit);
      G.interactables.push(seatHit);
    }
  });

  // Banco traseiro anatômico com encostos de cabeça e costuras
  const rearBolsterMat = new THREE.MeshLambertMaterial({ color: 0x8d6342 });
  const rearSeamMat = new THREE.MeshLambertMaterial({ color: 0x6b4a30 });
  const rearChromeMat = new THREE.MeshLambertMaterial({ color: 0xd1d5db });

  const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.13, 0.44), leatherMat);
  rearSeat.position.set(0, 0.39, -0.60);
  sprung.add(rearSeat);

  const rearLip = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.36, 10), rearBolsterMat);
  rearLip.rotation.z = Math.PI / 2;
  rearLip.position.set(0, 0.39, -0.38);
  sprung.add(rearLip);

  [-0.45, 0, 0.45].forEach((hx) => {
    const div = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.42), rearSeamMat);
    div.position.set(hx, 0.456, -0.60);
    sprung.add(div);

    if (hx !== 0) {
      [-0.06, 0.06].forEach((rx) => {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.10, 8), rearChromeMat);
        rod.position.set(hx + rx, 0.90, -0.82);
        sprung.add(rod);
      });
      const rHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.085), rearBolsterMat);
      rHead.position.set(hx, 0.97, -0.82);
      sprung.add(rHead);
    }
  });
  const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.50, 0.12), leatherMat);
  rearBack.position.set(0, 0.67, -0.81);
  sprung.add(rearBack);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 0.32), darkMetal);
  dash.position.set(0, 0.70, 0.62);
  sprung.add(dash);

  const speedoCanvas = document.createElement('canvas');
  speedoCanvas.width = 512;
  speedoCanvas.height = 160;
  const speedoCtx = speedoCanvas.getContext('2d');
  const optimizeGaugeTex = (tex) => {
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    const desc = Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'needsUpdate');
    if (desc && typeof desc.set === 'function') {
      let lastUpload = 0;
      Object.defineProperty(tex, 'needsUpdate', {
        configurable: true,
        set(val) {
          if (val === true) {
            const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
            if (now - lastUpload < 65) return;
            lastUpload = now;
            desc.set.call(this, true);
          }
        }
      });
    }
    return tex;
  };
  const speedoTex = optimizeGaugeTex(new THREE.CanvasTexture(speedoCanvas));
  const clusterHousing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.03), darkMetal);
  clusterHousing.position.set(0.38, 0.85, 0.455);
  sprung.add(clusterHousing);
  const clusterScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 0.119),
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

  // Barra vertical antiga (podTex) removida: todos os medidores agora ficam no painel principal

  G.updateCockpitGauges = function () {
    const ctx = speedoCtx;
    const W = 512, H = 160;
    const powered = (G.ignition || 0) >= 1 && !!G.assembly.battery && (typeof G.isBatteryWired !== 'function' || G.isBatteryWired());
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const aStart = 0.75 * Math.PI, aSpan = 1.50 * Math.PI;

    if (typeof G._gaugeWasPowered === 'boolean' && !G._gaugeWasPowered && powered) {
      G._gaugeSweepActive = true;
      G._gaugeSweepT = 0;
    } else if (!powered) {
      G._gaugeSweepActive = false;
      G._gaugeSweepT = 0;
    }
    G._gaugeWasPowered = powered;

    const easeSweep = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
    const sweepFrac = (realFrac) => {
      const rf = clamp(realFrac, 0, 1);
      if (!powered) return 0;
      if (!G._gaugeSweepActive) return rf;
      const t = G._gaugeSweepT || 0;
      if (t < 0.45) return easeSweep(t / 0.45);
      if (t < 0.59) return 1;
      if (t < 1.15) return 1 + (rf - 1) * easeSweep((t - 0.59) / 0.56);
      return rf;
    };

    const drawNeedle = (cx, cy, len, ang, color) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(ang) * 7, cy - Math.sin(ang) * 7);
      ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      ctx.stroke();
      ctx.fillStyle = '#181c22';
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = powered ? '#cbd5e1' : '#334155';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawSubGauge = (cx, cy, r, label, minTxt, maxTxt, valTxt, frac, zones, valColor) => {
      ctx.fillStyle = powered ? '#e2e8f0' : '#334155';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, 25);

      ctx.fillStyle = powered ? '#0c1118' : '#080a0e';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = powered ? '#8c96a4' : '#232830';
      ctx.stroke();

      zones.forEach(([z0, z1, col]) => {
        ctx.strokeStyle = powered ? col : '#1f252e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 6, aStart + aSpan * z0, aStart + aSpan * z1);
        ctx.stroke();
      });

      ctx.strokeStyle = powered ? '#e5e7eb' : '#2b323d';
      ctx.lineWidth = 1.6;
      for (let i = 0; i <= 4; i++) {
        const a = aStart + aSpan * (i / 4);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
        ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
        ctx.stroke();
      }

      ctx.fillStyle = powered ? '#94a3b8' : '#2b323d';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText(minTxt, cx - 16, cy + 16);
      ctx.fillText(maxTxt, cx + 16, cy + 16);

      if (powered) {
        ctx.fillStyle = valColor;
        ctx.font = 'bold 13px monospace';
        ctx.fillText(valTxt, cx, cy + 27);
      }

      drawNeedle(cx, cy, r - 11, aStart + aSpan * sweepFrac(frac), powered ? '#ff5a26' : '#3a414d');
    };

    // Fundo texturizado do painel clássico
    ctx.fillStyle = powered ? '#151920' : '#0b0d11';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = powered ? '#475569' : '#1e232b';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, W - 6, H - 6);
    ctx.strokeStyle = powered ? '#1e293b' : '#13171d';
    ctx.lineWidth = 2;
    ctx.strokeRect(7, 7, W - 14, H - 14);

    // 1. Temperatura da água (TEMP)
    const temp = G.engineTemp || 74;
    const tempColor = temp > 102 ? '#ef4444' : (temp < 62 ? '#38bdf8' : '#4ade80');
    drawSubGauge(48, 82, 40, 'TEMP', 'C', 'H', Math.round(temp) + '°', (temp - 40) / 80, [
      [0, 0.30, '#38bdf8'],
      [0.30, 0.78, '#4ade80'],
      [0.78, 1.0, '#ef4444']
    ], tempColor);

    // 2. Pressão do óleo (ÓLEO)
    const oilP = G.oilPressure || 1.7;
    const oilLow = (G.ignition || 0) >= 2 && oilP < 0.8;
    drawSubGauge(138, 82, 40, 'ÓLEO', '0', '4', oilP.toFixed(1) + 'b', oilP / 4.0, [
      [0, 0.20, '#ef4444'],
      [0.20, 0.80, '#4ade80'],
      [0.80, 1.0, '#facc15']
    ], oilLow ? '#ef4444' : '#38bdf8');

    // 3. Velocímetro principal (centro) + odômetro mecânico
    const sCx = 256, sCy = 80, sR = 68;
    const spStart = 0.86 * Math.PI, spSpan = 1.28 * Math.PI;
    const kmh = Math.round(Math.abs(G.speed || 0) * 3.6);

    ctx.fillStyle = powered ? '#0a0f16' : '#07090d';
    ctx.beginPath();
    ctx.arc(sCx, sCy, sR, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = powered ? '#a1aab7' : '#252b34';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let v = 0; v <= 160; v += 10) {
      const a = spStart + spSpan * (v / 160);
      const major = (v % 20 === 0);
      ctx.strokeStyle = powered ? (v >= 140 ? '#ef4444' : '#f1f5f9') : '#2a313c';
      ctx.lineWidth = major ? 2.4 : 1.3;
      ctx.beginPath();
      ctx.moveTo(sCx + Math.cos(a) * (sR - (major ? 12 : 8)), sCy + Math.sin(a) * (sR - (major ? 12 : 8)));
      ctx.lineTo(sCx + Math.cos(a) * (sR - 4), sCy + Math.sin(a) * (sR - 4));
      ctx.stroke();
      if (major) {
        ctx.fillStyle = powered ? (v >= 140 ? '#f87171' : '#e2e8f0') : '#2e3642';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(String(v), sCx + Math.cos(a) * (sR - 22), sCy + Math.sin(a) * (sR - 22));
      }
    }

    if (powered) {
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(String(kmh), sCx, sCy - 18);
    }
    ctx.fillStyle = powered ? '#94a3b8' : '#2d3540';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('km/h', sCx, sCy + 23);

    // Odômetro de rolinhos (5 brancos + 1 décimo vermelho)
    const kmStr = (Math.max(0, G.odometer || 0) * 10).toFixed(0).padStart(6, '0').slice(-6);
    ctx.fillStyle = '#050709';
    ctx.fillRect(216, 112, 80, 19);
    for (let d = 0; d < 6; d++) {
      const dx = 217 + d * 13;
      const isTenth = (d === 5);
      ctx.fillStyle = powered ? (isTenth ? '#dc2626' : '#f8fafc') : (isTenth ? '#451212' : '#232830');
      ctx.fillRect(dx, 113, 12, 17);
      ctx.fillStyle = powered ? (isTenth ? '#ffffff' : '#0f172a') : '#4b5563';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(kmStr[d], dx + 6, 122);
    }

    drawNeedle(sCx, sCy, sR - 14, spStart + spSpan * sweepFrac(kmh / 160), powered ? '#ff5a26' : '#3a414d');

    // Indicador azul de Farol Alto (entre velocímetro e COMB)
    const highBeamLit = powered && !!G.headlights && !!G.highBeams;
    const hbX = 326, hbY = 26;
    ctx.save();
    ctx.fillStyle = highBeamLit ? 'rgba(37, 99, 235, 0.30)' : '#0d1218';
    ctx.beginPath();
    ctx.arc(hbX, hbY, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = highBeamLit ? '#3b82f6' : '#1f2937';
    ctx.beginPath();
    ctx.arc(hbX + 2, hbY, 6, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = highBeamLit ? '#93c5fd' : '#263140';
    ctx.lineWidth = 1.8;
    for (let r = -2; r <= 2; r++) {
      ctx.beginPath();
      ctx.moveTo(hbX - 10, hbY + r * 3.1);
      ctx.lineTo(hbX - 1, hbY + r * 3.1);
      ctx.stroke();
    }
    ctx.restore();

    // 4. Combustível (COMB)
    const fuel = G.fuel || 0;
    drawSubGauge(374, 82, 40, 'COMB', 'E', 'F', Math.round(fuel) + '%', fuel / 100, [
      [0, 0.16, '#ef4444'],
      [0.16, 1.0, '#4ade80']
    ], fuel < 15 ? '#ef4444' : '#4ade80');

    // 5. Marcha, Freio de mão (P) e Turbo / Voltagem
    ctx.fillStyle = powered ? '#0c1624' : '#090c11';
    ctx.fillRect(428, 16, 72, 64);
    ctx.strokeStyle = powered ? '#475569' : '#1e232b';
    ctx.lineWidth = 2;
    ctx.strokeRect(428, 16, 72, 64);
    if (powered) {
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 44px monospace';
      ctx.fillText(G.gear || 'N', 464, 50);
    } else {
      ctx.fillStyle = '#242a33';
      ctx.font = 'bold 40px monospace';
      ctx.fillText('-', 464, 50);
    }

    const pOn = powered && !!G.handbrake;
    ctx.fillStyle = pOn ? '#dc2626' : '#13171e';
    ctx.fillRect(428, 88, 72, 28);
    ctx.strokeStyle = pOn ? '#fca5a5' : '#232933';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(428, 88, 72, 28);
    ctx.fillStyle = pOn ? '#ffffff' : '#374151';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('(P)', 464, 102);

    const hasTurbo = !!(G.tuning && G.tuning.turboInstalled);
    if (powered && hasTurbo) {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(428, 123, 72, 25);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('TRB', 464, 136);
    } else {
      ctx.fillStyle = powered ? '#0e131b' : '#0a0d12';
      ctx.fillRect(428, 123, 72, 25);
      ctx.strokeStyle = powered ? '#334155' : '#1c2129';
      ctx.strokeRect(428, 123, 72, 25);
      if (powered) {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 13px monospace';
        ctx.fillText((G.ignition || 0) >= 2 ? '14.4V' : '12.5V', 464, 136);
      }
    }

    speedoTex.needsUpdate = true;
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
  G.ignitionKeyPivot = keyPivot;
  const keyCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 10), chromeMat);
  keyCylinder.rotation.x = Math.PI / 2;
  keyPivot.add(keyCylinder);
  const keyBlade = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.036, 0.026), darkMetal);
  keyBlade.position.set(0, 0.008, -0.025);
  keyPivot.add(keyBlade);
  const keyHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), new THREE.MeshBasicMaterial({ visible: false }));
  keyHitbox.userData = { action: 'ignition', label: 'Girar Chave (Ignição)' };
  keyPivot.add(keyHitbox);
  G.interactables.push(keyHitbox);

  const lightBtnMesh = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.024, 0.018), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  lightBtnMesh.position.set(0.62, 0.73, 0.45);
  const lightTrim = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.048, 0.008), chromeMat);
  lightTrim.position.set(0, 0, 0.009);
  lightBtnMesh.add(lightTrim);
  const lightBezel = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.040, 0.012), darkMetal);
  lightBezel.position.set(0, 0, 0.007);
  lightBtnMesh.add(lightBezel);
  const lightCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.014, 0.008, 12), chromeMat);
  lightCollar.rotation.x = Math.PI / 2;
  lightCollar.position.set(0, 0, -0.001);
  lightBtnMesh.add(lightCollar);
  const lightIcon = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.004, 0.003), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  lightIcon.position.set(0, 0.005, -0.0095);
  lightBtnMesh.add(lightIcon);
  sprung.add(lightBtnMesh);
  const lightHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.054, 0.050), new THREE.MeshBasicMaterial({ visible: false }));
  lightHitbox.position.set(0, 0, -0.002);
  lightHitbox.userData = { action: 'headlights', label: 'Interruptor Faróis' };
  lightBtnMesh.add(lightHitbox);
  G.interactables.push(lightHitbox);

  const shifterPivot = new THREE.Group();
  shifterPivot.position.set(0, 0.33, 0.26);
  sprung.add(shifterPivot);
  const shifterStick = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 0.25, 8), chromeMat);
  shifterStick.position.y = 0.125;
  shifterPivot.add(shifterStick);
  const shifterKnob = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), darkMetal);
  shifterKnob.position.y = 0.255;
  shifterPivot.add(shifterKnob);

  const hbBase = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.32), darkMetal);
  hbBase.position.set(0.04, 0.342, -0.02);
  sprung.add(hbBase);

  const hbBoot = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.050, 0.14), tireMat);
  hbBoot.position.set(0.04, 0.368, -0.07);
  sprung.add(hbBoot);

  const handbrakePivot = new THREE.Group();
  handbrakePivot.position.set(0.04, 0.392, -0.12);
  sprung.add(handbrakePivot);
  G.handbrakePivot = handbrakePivot;

  const hbArm = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.24, 12), chromeMat);
  hbArm.rotation.x = Math.PI / 2;
  hbArm.position.set(0, 0, 0.12);
  handbrakePivot.add(hbArm);

  const hbGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.019, 0.115, 12), tireMat);
  hbGrip.rotation.x = Math.PI / 2;
  hbGrip.position.set(0, 0, 0.21);
  handbrakePivot.add(hbGrip);

  const hbReleaseBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.026, 10), chromeMat);
  hbReleaseBtn.rotation.x = Math.PI / 2;
  hbReleaseBtn.position.set(0, 0, 0.275);
  handbrakePivot.add(hbReleaseBtn);

  handbrakePivot.rotation.x = G.handbrake ? -0.68 : 0.0;

  const handbrakeHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.30, 0.44),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  handbrakeHit.position.set(0.04, 0.44, 0.01);
  handbrakeHit.userData = {
    action: 'toggleHandbrake',
    label: 'Freio de Mão'
  };
  sprung.add(handbrakeHit);
  G.interactables.push(handbrakeHit);

  let lastHandbrakeToggleTime = 0;
  G.toggleHandbrake = function () {
    const now = performance.now();
    if (now - lastHandbrakeToggleTime < 220) return;
    lastHandbrakeToggleTime = now;

    G.handbrake = !G.handbrake;
    if (window.GameAudio && typeof window.GameAudio.playHandbrakeSound === 'function') {
      window.GameAudio.playHandbrakeSound(G.handbrake);
    }
    if (typeof G.updateCockpitGauges === 'function') {
      G.updateCockpitGauges();
    }
  };

  // ==================== BANCADA (Z = -44.68, X = 10.9..15.5) ====================
  // Tampo superior: Y = 0.96 | Prateleira inferior: Y = 0.36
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

  // Bloco do motor na ponta esquerda em cima da bancada (X = 11.45)
  const looseBlock = createDetailedEngineBlockMesh();
  looseBlock.position.set(benchX - 1.75, benchTopY - 0.04, benchZ);
  looseBlock.userData.defaultPos = [benchX - 1.75, benchTopY - 0.04, benchZ];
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
    'oilPan', 'head', 'valveCover', 'alternator', 'belt', 'carburetor', 'starter',
    'distributor', 'sparkPlug1', 'sparkPlug2', 'sparkPlug3', 'sparkPlug4', 'sparkWires'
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

  // Virabrequim em cima da bancada (X = 12.00)
  registerEngineSubPart(
    'crankshaft',
    'Virabrequim',
    [benchX - 1.20, benchTopY + 0.115, benchZ],
    createCrankshaftMesh,
    [0, -0.055, 0],
    [0.24, 0.12, 0.54],
    [
      ['crank_b1_l', -0.032, -0.025, -0.19, 'Parafuso Esq. Mancal Traseiro', '-y'],
      ['crank_b1_r',  0.032, -0.025, -0.19, 'Parafuso Dir. Mancal Traseiro', '-y'],
      ['crank_b2_l', -0.032, -0.025,  0.19, 'Parafuso Esq. Mancal Dianteiro', '-y'],
      ['crank_b2_r',  0.032, -0.025,  0.19, 'Parafuso Dir. Mancal Dianteiro', '-y']
    ],
    [
      { size: [0.24, 0.24, 0.12], offset: [0, 0, -0.25] },
      { size: [0.15, 0.15, 0.10], offset: [0, 0,  0.26] },
      { size: [0.14, 0.11, 0.44], offset: [0, -0.02, 0] }
    ]
  );

  // 4 Pistões em cima da bancada (X = 12.38 a 12.74)
  const pistonZs = [-0.15, -0.05, 0.05, 0.15];
  pistonZs.forEach((pz, idx) => {
    const pid = 'piston' + (idx + 1);
    const num = idx + 1;
    registerEngineSubPart(
      pid,
      'Pistão ' + num,
      [benchX - 0.82 + idx * 0.12, benchTopY + 0.086, benchZ + 0.08],
      createPistonMesh,
      [0, 0.045, pz],
      [0.085, 0.14, 0.085],
      [
        [pid + '_b1_l', -0.022, -0.082, 0, 'Parafuso Esq. Capa Biela Pistão ' + num, '-y'],
        [pid + '_b1_r',  0.022, -0.082, 0, 'Parafuso Dir. Capa Biela Pistão ' + num, '-y']
      ],
      [
        { size: [0.095, 0.17, 0.090], offset: [0, 0, 0] }
      ]
    );
  });

  // Cárter na prateleira inferior da bancada (X = 12.18)
  registerEngineSubPart(
    'oilPan',
    'Cárter',
    [benchX - 1.02, benchLowSurfaceY + 0.05, benchZ + 0.05],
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

  // Bujão de drenagem do óleo (laranja/latão) no fundo traseiro do cárter
  const drainPlugBolt = addBolt(
    G.mountedMeshes.oilPan,
    'oilPan',
    'oil_drain_plug',
    0,
    -0.046,
    -0.14,
    'Bujão de Drenagem do Óleo',
    '-y',
    0xea580c
  );
  G.drainPlugBolt = drainPlugBolt;

  // Jato de óleo escorrendo do bujão do cárter
  const oilStreamMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.014, 1.0, 10),
    new THREE.MeshBasicMaterial({ color: 0x1c1917 })
  );
  oilStreamMesh.visible = false;
  scene.add(oilStreamMesh);
  G.oilStreamMesh = oilStreamMesh;

  // Cabeçote em cima da bancada (X = 13.68)
  registerEngineSubPart(
    'head',
    'Cabeçote',
    [benchX + 0.48, benchTopY + 0.036, benchZ],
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

  // Tampa de válvulas em cima da bancada (X = 14.12)
  registerEngineSubPart(
    'valveCover',
    'Tampa de Válvulas',
    [benchX + 0.92, benchTopY + 0.028, benchZ],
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

  // ==================== SISTEMA DE IGNIÇÃO: DISTRIBUIDOR, VELAS E CABOS ====================
  function createDistributorMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.11, 12), castIron);
    g.add(body);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.045, 12),
      new THREE.MeshLambertMaterial({ color: 0xb45309 })
    );
    cap.position.y = 0.07;
    g.add(cap);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.022, 8), new THREE.MeshLambertMaterial({ color: 0x92400e }));
      tower.position.set(Math.cos(a) * 0.02, 0.096, Math.sin(a) * 0.02);
      g.add(tower);
    }
    const centerTower = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.010, 0.026, 8), new THREE.MeshLambertMaterial({ color: 0x1f2937 }));
    centerTower.position.y = 0.098;
    g.add(centerTower);
    return g;
  }

  function createSparkPlugMesh() {
    const g = new THREE.Group();
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.022, 8), darkMetal);
    thread.position.y = -0.014;
    g.add(thread);
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.014, 6), chromeMat);
    hex.position.y = 0.004;
    g.add(hex);
    const ceramic = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.010, 0.032, 10),
      new THREE.MeshLambertMaterial({ color: 0xf8fafc })
    );
    ceramic.position.y = 0.026;
    g.add(ceramic);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.012, 8), chromeMat);
    tip.position.y = 0.046;
    g.add(tip);
    return g;
  }

  function createSparkWiresMesh() {
    const g = new THREE.Group();
    const wireMat = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
    const bootMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
    const distPos = [-0.17, 0.145, -0.06];
    const plugZs = [-0.145, -0.048, 0.048, 0.145];
    plugZs.forEach((pz, idx) => {
      const a = (idx * Math.PI) / 2 + Math.PI / 4;
      const start = new THREE.Vector3(distPos[0] + Math.cos(a) * 0.02, distPos[1] + 0.098, distPos[2] + Math.sin(a) * 0.02);
      const mid = new THREE.Vector3(-0.22, 0.21 + idx * 0.006, (distPos[2] + pz) * 0.5);
      const end = new THREE.Vector3(-0.145, 0.155, pz);
      const curve = new THREE.CatmullRomCurve3([start, mid, end]);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0085, 8, false), wireMat);
      g.add(tube);
      const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.024, 8), bootMat);
      boot.position.copy(end);
      g.add(boot);
    });
    return g;
  }

  registerEngineSubPart(
    'distributor',
    'Distribuidor',
    [benchX - 2.35, benchTopY + 0.06, benchZ - 0.14],
    createDistributorMesh,
    [-0.17, 0.145, -0.06],
    [0.10, 0.14, 0.10],
    [
      ['dist_b1', 0, -0.04, 0.036, 'Parafuso de Fixação do Distribuidor', 'y']
    ]
  );

  const sparkPlugZs = [-0.145, -0.048, 0.048, 0.145];
  sparkPlugZs.forEach((pz, i) => {
    const idx = i + 1;
    registerEngineSubPart(
      'sparkPlug' + idx,
      'Vela de Ignição ' + idx,
      [benchX - 2.35 + i * 0.10, benchTopY + 0.025, benchZ + 0.16],
      createSparkPlugMesh,
      [-0.145, 0.145, pz],
      [0.06, 0.09, 0.06],
      [
        ['sp' + idx + '_b1', 0, -0.014, 0, 'Porca da Vela ' + idx, 'y']
      ],
      [
        { size: [0.075, 0.085, 0.075], offset: [0, 0.036, 0] }
      ]
    );
  });

  registerEngineSubPart(
    'sparkWires',
    'Cabos de Vela',
    [benchX - 2.45, benchTopY + 0.06, benchZ + 0.02],
    createSparkWiresMesh,
    [0, 0, 0],
    [0.16, 0.12, 0.34],
    []
  );
  if (G.looseMeshes && G.looseMeshes.sparkWires) {
    G.looseMeshes.sparkWires.children.forEach((child) => {
      if (!child.userData || child.userData.action !== 'pickupPart') {
        child.position.y -= 0.18;
      }
    });
  }

  // Alternador em cima da bancada (X = 14.92, Z = -44.80)
  registerEngineSubPart(
    'alternator',
    'Alternador',
    [benchX + 1.72, benchTopY + 0.072, benchZ - 0.12],
    createAlternatorMesh,
    [-0.22, 0.02, 0.14],
    [0.16, 0.16, 0.18],
    [
      ['alt_b1', 0.088, -0.048, 0.01, 'Parafuso da Base Lateral do Alternador', '+x']
    ]
  );

  // Correia do alternador em cima da bancada (X = 15.05, Z = -44.46)
  registerEngineSubPart(
    'belt',
    'Correia do Alternador',
    [benchX + 1.85, benchTopY + 0.014, benchZ + 0.22],
    createAlternatorBeltMesh,
    [0, 0, 0.275],
    [0.34, 0.22, 0.055],
    [],
    [
      { size: [0.22, 0.16, 0.07], offset: [-0.12, 0.02, 0] },
      { size: [0.16, 0.18, 0.07], offset: [0.0, -0.02, 0] }
    ]
  );

  // Carburador e filtro de ar em cima da bancada (X = 14.52)
  registerEngineSubPart(
    'carburetor',
    'Carburador e Filtro de Ar',
    [benchX + 1.32, benchTopY + 0.062, benchZ + 0.05],
    createCarburetorMesh,
    [0.215, 0.175, 0.02],
    [0.24, 0.16, 0.25],
    [
      ['carb_b1', -0.025, -0.026,  0.055, 'Parafuso Coletor Carburador 1', 'y'],
      ['carb_b2', -0.025, -0.026, -0.055, 'Parafuso Coletor Carburador 2', 'y']
    ]
  );

  // Motor de partida em cima da bancada (X = 15.25, Z = -44.78)
  registerEngineSubPart(
    'starter',
    'Motor de Partida (Arranque)',
    [benchX + 2.05, benchTopY + 0.050, benchZ - 0.10],
    createStarterMesh,
    [0.22, -0.02, -0.10],
    [0.14, 0.15, 0.26],
    [
      ['st_b1', 0.024,  0.028, -0.095, 'Parafuso Sup. Motor de Partida', '+x'],
      ['st_b2', 0.024, -0.024, -0.095, 'Parafuso Inf. Motor de Partida', '+x']
    ]
  );

  // Radiador na prateleira inferior da bancada (X = 11.55)
  const radGroup = createRadiatorMesh();
  radGroup.position.set(0, 0.48, 1.84);

  const hoseRadToHead = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 8), darkMetal);
  hoseRadToHead.rotation.x = Math.PI / 2;
  hoseRadToHead.position.set(0.14, 0.14, -0.18);
  radGroup.add(hoseRadToHead);

  const hoseRadBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), darkMetal);
  hoseRadBottom.rotation.x = Math.PI / 2;
  hoseRadBottom.position.set(-0.14, -0.13, -0.17);
  radGroup.add(hoseRadBottom);

  engineBay.add(radGroup);
  G.mountedMeshes.radiator = radGroup;

  registerRemovablePart('radiator', 'Radiador', [benchX - 1.65, benchLowSurfaceY + 0.165, benchZ + 0.12], engineBay, [0, 0.48, 1.84], [0.64, 0.34, 0.12]);
  addBolt(radGroup, 'radiator', 'rad_b1', -0.332,  0.105, 0.036, 'Parafuso Superior Esq. Suporte Radiador', '+z');
  addBolt(radGroup, 'radiator', 'rad_b2', -0.332, -0.105, 0.036, 'Parafuso Inferior Esq. Suporte Radiador', '+z');
  addBolt(radGroup, 'radiator', 'rad_b3',  0.332,  0.105, 0.036, 'Parafuso Superior Dir. Suporte Radiador', '+z');
  addBolt(radGroup, 'radiator', 'rad_b4',  0.332, -0.105, 0.036, 'Parafuso Inferior Dir. Suporte Radiador', '+z');
  makeDetachHit(radGroup, 'radiator', 'Radiador', [0.58, 0.32, 0.12], [0, 0, 0]);

  // Reservatório de água na prateleira inferior (X = 13.02)
  const tankGroup = new THREE.Group();
  tankGroup.position.set(-0.52, 0.56, 1.70);
  const tankShell = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), clearPlasticMat);
  tankShell.renderOrder = 3;
  tankGroup.add(tankShell);
  const tankLiquid = new THREE.Mesh(
    new THREE.BoxGeometry(0.124, 0.13, 0.124),
    new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.85 })
  );
  tankLiquid.position.y = -0.01;
  tankGroup.add(tankLiquid);
  G.coolantLiquidMesh = tankLiquid;
  const tankCap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10), new THREE.MeshBasicMaterial({ color: 0x0284c7 }));
  tankCap.position.y = 0.09;
  tankGroup.add(tankCap);
  const hoseTankToRad = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8), darkMetal);
  hoseTankToRad.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0.18, 0.05, 0.10).normalize()
  );
  hoseTankToRad.position.set(0.15, -0.005, 0.09);
  tankGroup.add(hoseTankToRad);
  engineBay.add(tankGroup);
  G.mountedMeshes.coolantTank = tankGroup;
  registerRemovablePart('coolantTank', 'Reservatório Água', [benchX - 0.18, benchLowSurfaceY + 0.082, benchZ + 0.12], engineBay, [-0.52, 0.56, 1.70], [0.16, 0.18, 0.16]);
  addBolt(tankGroup, 'coolantTank', 'tank_b1', 0, -0.08, 0, 'Parafuso Reservatório Água');
  makeDetachHit(tankGroup, 'coolantTank', 'Reservatório Água', [0.16, 0.18, 0.16]);
  const tankFillHit = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.12), new THREE.MeshBasicMaterial({ visible: false }));
  tankFillHit.position.y = 0.10;
  tankFillHit.userData = { action: 'fillCoolant', label: 'Colocar Água/Aditivo' };
  tankGroup.add(tankFillHit);
  G.interactables.push(tankFillHit);

  // Bateria na prateleira inferior (X = 12.66)
  const batGroup = createBatteryMesh();
  batGroup.position.set(0.52, 0.54, 1.70);
  engineBay.add(batGroup);
  G.mountedMeshes.battery = batGroup;

  registerRemovablePart('battery', 'Bateria', [benchX - 0.54, benchLowSurfaceY + 0.09, benchZ + 0.10], engineBay, [0.52, 0.54, 1.70], [0.26, 0.19, 0.19]);

  const plusClamp = new THREE.Group();
  plusClamp.position.set(-0.085, 0.104, -0.042);
  batGroup.add(plusClamp);
  const plusRingClamp = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.018, 12), new THREE.MeshLambertMaterial({ color: 0xdc2626 }));
  plusClamp.add(plusRingClamp);
  const plusEar = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.014, 0.028), new THREE.MeshLambertMaterial({ color: 0xdc2626 }));
  plusEar.position.z = -0.016;
  plusClamp.add(plusEar);

  const minusClamp = new THREE.Group();
  minusClamp.position.set(0.085, 0.104, -0.042);
  batGroup.add(minusClamp);
  const minusRingClamp = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.018, 12), chromeMat);
  minusClamp.add(minusRingClamp);
  const minusEar = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.014, 0.028), chromeMat);
  minusEar.position.z = -0.016;
  minusClamp.add(minusEar);

  const batBoltPlus = addBolt(batGroup, 'battery', 'bat_b1', -0.085, 0.114, -0.042, 'Terminal Positivo (+) da Bateria', 'y', 0xef4444);
  const batBoltMinus = addBolt(batGroup, 'battery', 'bat_b2',  0.085, 0.114, -0.042, 'Terminal Negativo (-) da Bateria', 'y', 0x94a3b8);

  makeDetachHit(batGroup, 'battery', 'Bateria', [0.26, 0.18, 0.18], [0, -0.01, 0]);

  function makeWireTube(pointsArr, mat, radius) {
    const vecs = pointsArr.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(vecs);
    return new THREE.Mesh(new THREE.TubeGeometry(curve, 24, Math.max(radius || 0.0095, 0.0095), 8, false), mat);
  }

  const wiringGroup = new THREE.Group();
  wiringGroup.visible = false;
  engineBay.add(wiringGroup);
  G.engineWiringGroup = wiringGroup;

  wiringGroup.add(makeWireTube([
    [0.435, 0.644, 1.658],
    [0.42,  0.645, 1.56],
    [0.34,  0.54,  1.24],
    [0.22,  0.535, 1.24]
  ], wireRedMat, 0.0085));

  wiringGroup.add(makeWireTube([
    [0.435, 0.644, 1.658],
    [0.39,  0.65,  1.45],
    [0.36,  0.65,  1.15],
    [0.12,  0.66,  0.92],
    [-0.18, 0.65,  0.96],
    [-0.24, 0.56,  1.38],
    [-0.22, 0.50,  1.46]
  ], wireRedMat, 0.0075));

  wiringGroup.add(makeWireTube([
    [0.435, 0.644, 1.658],
    [0.40,  0.655, 1.45],
    [0.36,  0.66,  1.05],
    [0.24,  0.67,  0.82]
  ], wireRedMat, 0.007));

  wiringGroup.add(makeWireTube([
    [0.24,  0.66,  0.82],
    [0.18,  0.66,  1.02],
    [0.20,  0.65,  1.28]
  ], wireYellowMat, 0.0055));

  wiringGroup.add(makeWireTube([
    [0.24,  0.66,  0.82],
    [0.05,  0.67,  0.86],
    [-0.14, 0.66,  1.06],
    [-0.22, 0.54,  1.42]
  ], wireBlueMat, 0.0055));

  wiringGroup.add(makeWireTube([
    [0.435, 0.644, 1.658],
    [0.40,  0.652, 1.82],
    [0.58,  0.62,  1.88],
    [0.62,  0.56,  1.98]
  ], wireRedMat, 0.006));

  wiringGroup.add(makeWireTube([
    [0.435, 0.644, 1.658],
    [0.34,  0.655, 1.86],
    [-0.58, 0.62,  1.92],
    [-0.62, 0.56,  1.98]
  ], wireRedMat, 0.006));

  G.isBatteryWired = function () {
    if (!G.assembly || !G.assembly.battery) return false;
    return (batBoltPlus.tightness >= 2) && (batBoltMinus.tightness >= 2);
  };

  // Reservatório de freio na prateleira inferior (X = 13.34)
  const brakeGroup = createBrakeMasterAndReservoirMesh(true);
  brakeGroup.position.set(0.38, 0.61, 0.87);
  engineBay.add(brakeGroup);
  G.mountedMeshes.brakeReservoir = brakeGroup;
  registerRemovablePart('brakeReservoir', 'Reservatório Freio', [benchX + 0.14, benchLowSurfaceY + 0.072, benchZ + 0.12], engineBay, [0.38, 0.61, 0.87], [0.12, 0.16, 0.18]);
  addBolt(brakeGroup, 'brakeReservoir', 'brake_b1', 0, -0.045, -0.062, 'Porca Cilindro Mestre Freio', '+z');
  makeDetachHit(brakeGroup, 'brakeReservoir', 'Reservatório Freio', [0.12, 0.16, 0.18]);
  const brakeFillHit = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.11), new THREE.MeshBasicMaterial({ visible: false }));
  brakeFillHit.position.y = 0.08;
  brakeFillHit.userData = { action: 'fillBrakeFluid', label: 'Colocar Fluido de Freio' };
  brakeGroup.add(brakeFillHit);
  G.interactables.push(brakeFillHit);

  // ==================== PORTAS, CAPÔ E PORTA-MALAS NO CHÃO ====================
  function createDoorAssembly(sideSign, partId, boltKeys, boltLabels, loosePos) {
    if (!G.parts[partId]) G.parts[partId] = { open: false, hingeOpen: false };

    const doorPivot = new THREE.Group();
    doorPivot.position.set(sideSign * 0.75, 0.36, 0.715);
    sprung.add(doorPivot);

    const doorPanel = makeBodyMesh(new THREE.BoxGeometry(0.06, 0.36, 0.94));
    doorPanel.position.set(0, 0.21, -0.47);
    doorPivot.add(doorPanel);

    const panelGroup = new THREE.Group();
    doorPivot.add(panelGroup);
    const doorTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.30, 0.86), leatherMat);
    doorTrim.position.set(-sideSign * 0.032, 0.21, -0.47);
    panelGroup.add(doorTrim);

    const winFrame = new THREE.Group();
    winFrame.position.set(0, 0.39, 0);
    winFrame.rotation.z = sideSign * 0.17;
    doorPivot.add(winFrame);

    const postF = makeBodyMesh(new THREE.BoxGeometry(0.035, 0.92, 0.045));
    postF.position.set(0, 0.44, -0.14);
    postF.rotation.x = -0.32;
    winFrame.add(postF);

    const postR = makeBodyMesh(new THREE.BoxGeometry(0.035, 0.88, 0.045));
    postR.position.set(0, 0.44, -0.92);
    winFrame.add(postR);

    const topBar = makeBodyMesh(new THREE.BoxGeometry(0.035, 0.04, 0.62));
    topBar.position.set(0, 0.88, -0.63);
    winFrame.add(topBar);

    winFrame.add(createSideGlass(-0.02, -0.91, -0.32, -0.91, 0.86));

    // Retrovisor externo (abre e fecha junto com a porta)
    const extMirrorGroup = new THREE.Group();
    extMirrorGroup.position.set(0, 0, 0);
    const extStem = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.045), darkMetal);
    extStem.position.set(sideSign * 0.045, 0, 0);
    extMirrorGroup.add(extStem);
    const extHousing = makeBodyMesh(new THREE.BoxGeometry(0.16, 0.10, 0.055));
    extHousing.position.set(sideSign * 0.12, 0.015, -0.012);
    extMirrorGroup.add(extHousing);
    const extGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.110, 0.062),
      new THREE.MeshBasicMaterial({ color: 0x94a3b8 })
    );
    extGlass.position.set(sideSign * 0.14, 0.60, -0.222);
    extGlass.rotation.y = Math.PI;
    extMirrorGroup.add(extGlass);
    doorPivot.add(extMirrorGroup);
    if (sideSign > 0) G.mirrorGlassL = extGlass;
    else G.mirrorGlassR = extGlass;
    if (!Array.isArray(G.vehicleMirrors)) G.vehicleMirrors = [];
    G.vehicleMirrors.push({
      id: sideSign > 0 ? 'barao76_left' : 'barao76_right',
      vehicle: 'car',
      group: G.carGroup,
      mesh: extGlass,
      slot: sideSign > 0 ? 'L' : 'R',
      targetLocal: [sideSign > 0 ? 2.2 : -2.2, 0.9, -12]
    });

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.025, 0.11), chromeMat);
    handle.position.set(sideSign * 0.04, 0.31, -0.78);
    doorPivot.add(handle);

    const doorHit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.58, 1.24), new THREE.MeshBasicMaterial({ visible: false }));
    doorHit.position.set(0, 0.24, -0.64);
    doorHit.userData = { action: partId, label: sideSign > 0 ? 'Abrir/Fechar Porta Esq.' : 'Abrir/Fechar Porta Dir.' };
    doorPivot.add(doorHit);
    G.interactables.push(doorHit);

    makeDetachHit(doorPivot, partId, sideSign > 0 ? 'Porta Esquerda' : 'Porta Direita', [0.14, 0.42, 0.45], [0, 0.24, -0.30]);

    const innerBoltAxis = sideSign > 0 ? '-x' : '+x';
    addBolt(doorPivot, partId, boltKeys[0], -sideSign * 0.04, 0.31, -0.05, boltLabels[0], innerBoltAxis);
    addBolt(doorPivot, partId, boltKeys[1], -sideSign * 0.04, 0.10, -0.05, boltLabels[1], innerBoltAxis);

    const panelId = sideSign > 0 ? 'doorPanelL' : 'doorPanelR';
    const panelLabel = sideSign > 0 ? 'Forro da Porta Esq.' : 'Forro da Porta Dir.';
    const panelLoosePos = sideSign > 0 ? [8.1, 0.04, -40.2] : [11.3, 0.04, -40.2];
    G.mountedMeshes[panelId] = panelGroup;
    registerRemovablePart(panelId, panelLabel, panelLoosePos, doorPivot, [-sideSign * 0.060, 0.225, -0.643], [0.04, 0.48, 1.18]);

    // 4 parafusos do forro (cabeça menor realista, área de toque grande)
    [
      [`${panelId}_b1`, 0.425, -0.13, 'Parafuso Sup. Diant.'],
      [`${panelId}_b2`, 0.012, -0.13, 'Parafuso Inf. Diant.'],
      [`${panelId}_b3`, 0.425, -1.12, 'Parafuso Sup. Tras.'],
      [`${panelId}_b4`, 0.012, -1.12, 'Parafuso Inf. Tras.']
    ].forEach(([bk, by, bz, bl]) => {
      const bObj = addBolt(panelGroup, panelId, bk, -sideSign * 0.072, by, bz, `${bl} (${panelLabel})`, innerBoltAxis, 0xcbd5e1);
      if (bObj && bObj.screwGroup) bObj.screwGroup.scale.setScalar(0.55);
    });

    // Área de remover o forro (só ativa quando todos os 4 parafusos estiverem soltos)
    const pDetach = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.44, 1.08),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    pDetach.position.set(-sideSign * 0.095, 0.225, -0.643);
    pDetach.userData = { action: 'detachPart', partId: panelId, label: 'Remover ' + panelLabel };
    pDetach.visible = false;
    panelGroup.add(pDetach);
    G.interactables.push(pDetach);
    if (!G.doorPanelDetachHits) G.doorPanelDetachHits = {};
    G.doorPanelDetachHits[panelId] = pDetach;

    G.parts[partId].pivot = doorPivot;
    G.mountedMeshes[partId] = doorPivot;

    registerRemovablePart(partId, sideSign > 0 ? 'Porta Esquerda' : 'Porta Direita', loosePos, sprung, [sideSign * 0.75, 0.56, 0.08], [0.14, 0.54, 1.26]);
  }

  createDoorAssembly(1, 'doorL', ['doorL_b1', 'doorL_b2'], ['Dobradiça Sup. Porta Esq.', 'Dobradiça Inf. Porta Esq.'], [8.8, 0.07, -39.2]);
  createDoorAssembly(-1, 'doorR', ['doorR_b1', 'doorR_b2'], ['Dobradiça Sup. Porta Dir.', 'Dobradiça Inf. Porta Dir.'], [10.2, 0.07, -39.2]);

  if (!G.parts.hood) G.parts.hood = { open: false, hingeOpen: false };
  if (typeof G.hoodUnlocked !== 'boolean') G.hoodUnlocked = false;

  // Puxador do capô realista debaixo da borda inferior esquerda do painel
  const hoodLatchGroup = new THREE.Group();
  hoodLatchGroup.position.set(0.60, 0.63, 0.56);
  sprung.add(hoodLatchGroup);

  const latchBracket = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.012, 0.092), darkMetal);
  latchBracket.position.set(0, -0.004, 0.006);
  hoodLatchGroup.add(latchBracket);

  [-0.030, 0.030].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.048, 0.064), darkMetal);
    ear.position.set(ex, -0.026, 0.008);
    hoodLatchGroup.add(ear);
  });
  [-0.024, 0.024].forEach((sx) => {
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.005, 8), chromeMat);
    screw.position.set(sx, -0.011, -0.024);
    hoodLatchGroup.add(screw);
  });
  const latchPin = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.072, 8), chromeMat);
  latchPin.rotation.z = Math.PI / 2;
  latchPin.position.set(0, -0.038, 0.008);
  hoodLatchGroup.add(latchPin);

  const hoodLatchLever = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.016, 0.074), darkMetal);
  hoodLatchLever.position.set(0, -0.038, -0.028);
  const leverGrip = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.024, 0.022), new THREE.MeshLambertMaterial({ color: 0xb91c1c }));
  leverGrip.position.set(0, -0.002, -0.036);
  hoodLatchLever.add(leverGrip);
  [-0.040, 0.040].forEach((cx) => {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 10), chromeMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(cx, -0.002, -0.036);
    hoodLatchLever.add(cap);
  });
  hoodLatchGroup.add(hoodLatchLever);
  G.hoodLatchLever = hoodLatchLever;

  const latchFerrule = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.018, 8), chromeMat);
  latchFerrule.rotation.x = Math.PI / 2;
  latchFerrule.position.set(0, -0.024, 0.048);
  hoodLatchGroup.add(latchFerrule);

  const latchCable = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.21, 8), darkMetal);
  latchCable.rotation.x = Math.PI / 2;
  latchCable.position.set(0, -0.024, 0.156);
  hoodLatchGroup.add(latchCable);

  const hoodLatchHit = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 0.14), new THREE.MeshBasicMaterial({ visible: false }));
  hoodLatchHit.position.set(0, -0.034, -0.04);
  hoodLatchHit.userData = { action: 'hoodLatch', label: 'Puxar Alavanca do Capô' };
  hoodLatchGroup.add(hoodLatchHit);
  G.interactables.push(hoodLatchHit);

  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(0, 0.917, 0.78);
  sprung.add(hoodPivot);
  const hoodMesh = makeBodyMesh(new THREE.BoxGeometry(1.30, 0.04, 1.20));
  hoodMesh.position.set(0, 0, 0.62);
  hoodPivot.add(hoodMesh);
  const hoodHit = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.14, 1.24), new THREE.MeshBasicMaterial({ visible: false }));
  hoodHit.position.set(0, 0.02, 0.64);
  hoodHit.userData = { action: 'hood', label: 'Abrir/Fechar Capô' };
  hoodPivot.add(hoodHit);
  G.interactables.push(hoodHit);
  addBolt(hoodPivot, 'hood', 'hood_b1',  0.52, -0.022, 0.06, 'Dobradiça Esq. Capô', '-y');
  addBolt(hoodPivot, 'hood', 'hood_b2', -0.52, -0.022, 0.06, 'Dobradiça Dir. Capô', '-y');
  makeDetachHit(hoodPivot, 'hood', 'Capô', [0.82, 0.18, 0.72], [0, 0.04, 0.68]);
  G.parts.hood.pivot = hoodPivot;
  G.mountedMeshes.hood = hoodPivot;
  registerRemovablePart('hood', 'Capô', [11.8, 0.065, -39.2], sprung, [0, 0.92, 1.42], [1.38, 0.12, 1.28]);

  if (!G.parts.trunk) G.parts.trunk = { open: false, hingeOpen: false };
  const trunkPivot = new THREE.Group();
  trunkPivot.position.set(0, 0.912, -1.36);
  sprung.add(trunkPivot);
  const trunkMesh = makeBodyMesh(new THREE.BoxGeometry(1.30, 0.04, 0.90));
  trunkMesh.position.set(0, 0, -0.45);
  trunkPivot.add(trunkMesh);
  const trunkHit = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.14, 0.66), new THREE.MeshBasicMaterial({ visible: false }));
  trunkHit.position.set(0, -0.02, -0.33);
  trunkHit.userData = { action: 'trunk', label: 'Abrir/Fechar Porta-Malas' };
  trunkPivot.add(trunkHit);
  G.interactables.push(trunkHit);
  addBolt(trunkPivot, 'trunk', 'trunk_b1',  0.50, -0.022, -0.06, 'Dobradiça Esq. Porta-Malas', '-y');
  addBolt(trunkPivot, 'trunk', 'trunk_b2', -0.50, -0.022, -0.06, 'Dobradiça Dir. Porta-Malas', '-y');
  makeDetachHit(trunkPivot, 'trunk', 'Porta-Malas', [0.84, 0.18, 0.44], [0, 0.02, -0.36]);
  G.parts.trunk.pivot = trunkPivot;
  G.mountedMeshes.trunk = trunkPivot;
  registerRemovablePart('trunk', 'Porta-Malas', [13.4, 0.065, -39.2], sprung, [0, 0.90, -1.68], [1.34, 0.12, 0.68]);

  // ==================== 4 RODAS NO CHÃO ====================
  const cornerDefs = [
    { corner: 'FL', wheelId: 'wheelFL', x:  0.665, z:  1.18,  jackX:  0.72, jackZ:  0.62, isFront: true,  label: 'Roda',  loose: [8.8, 0.125, -41.2] },
    { corner: 'FR', wheelId: 'wheelFR', x: -0.665, z:  1.18,  jackX: -0.72, jackZ:  0.62, isFront: true,  label: 'Roda',  loose: [10.2, 0.125, -41.2] },
    { corner: 'RL', wheelId: 'wheelRL', x:  0.665, z: -1.215, jackX:  0.72, jackZ: -0.62, isFront: false, label: 'Roda',  loose: [11.8, 0.125, -41.2] },
    { corner: 'RR', wheelId: 'wheelRR', x: -0.665, z: -1.215, jackX: -0.72, jackZ: -0.62, isFront: false, label: 'Roda',  loose: [13.4, 0.125, -41.2] }
  ];
  G.cornerDefs = cornerDefs;

  G.carWheels = [];
  cornerDefs.forEach((cd) => {
    const sign = cd.x > 0 ? 1 : -1;

    const hub = new THREE.Group();
    hub.position.set(cd.x - sign * 0.10, 0.30, cd.z);
    car.add(hub);
    const brakeDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.025, 14), chromeMat);
    brakeDisc.rotation.z = Math.PI / 2;
    hub.add(brakeDisc);
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.06), new THREE.MeshLambertMaterial({ color: 0xdc2626 }));
    caliper.position.set(0, 0.06, 0.08);
    hub.add(caliper);

    const steerPivot = new THREE.Group();
    steerPivot.position.set(cd.x, 0.30, cd.z);
    car.add(steerPivot);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    // Pneu com banda de rodagem e ombros arredondados
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.155, 24), tireMat);
    tire.rotation.z = Math.PI / 2;
    spinGroup.add(tire);

    const shoulderGeo = new THREE.TorusGeometry(0.222, 0.038, 10, 24);
    const shoulderOut = new THREE.Mesh(shoulderGeo, tireMat);
    shoulderOut.rotation.y = Math.PI / 2;
    shoulderOut.position.x = sign * 0.056;
    spinGroup.add(shoulderOut);

    const shoulderIn = new THREE.Mesh(shoulderGeo, tireMat);
    shoulderIn.rotation.y = Math.PI / 2;
    shoulderIn.position.x = -sign * 0.056;
    spinGroup.add(shoulderIn);

    // Aro externo com borda funda (offset)
    const rimOuterLip = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.015, 8, 22), chromeMat);
    rimOuterLip.rotation.y = Math.PI / 2;
    rimOuterLip.position.x = sign * 0.078;
    spinGroup.add(rimOuterLip);

    const rimBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.145, 20), darkMetal);
    rimBarrel.rotation.z = Math.PI / 2;
    spinGroup.add(rimBarrel);

    // 5 raios esportivos metálicos
    for (let s = 0; s < 5; s++) {
      const ang = (s * Math.PI * 2) / 5;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.028), chromeMat);
      spoke.position.set(sign * 0.068, Math.cos(ang) * 0.075, Math.sin(ang) * 0.075);
      spoke.rotation.x = ang;
      spinGroup.add(spoke);
    }

    // Cubo central (calota do centro)
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.172, 16), chromeMat);
    cap.rotation.z = Math.PI / 2;
    spinGroup.add(cap);
    const capCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.178, 12), darkMetal);
    capCenter.rotation.z = Math.PI / 2;
    spinGroup.add(capCenter);

    const lugAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
    lugAngles.forEach((ang, idx) => {
      const ly = Math.cos(ang) * 0.140;
      const lz = Math.sin(ang) * 0.140;
      addBolt(spinGroup, cd.wheelId, `${cd.wheelId}_b${idx + 1}`, sign * 0.078, ly, lz, `Porca ${idx + 1} (${cd.label})`, sign > 0 ? '+x' : '-x');
    });

    makeDetachHit(spinGroup, cd.wheelId, cd.label, [0.18, 0.30, 0.30]);
    G.mountedMeshes[cd.wheelId] = steerPivot;
    G.carWheels.push({ steerPivot, spinGroup, isFront: cd.isFront, baseY: 0.26, corner: cd.corner });

    registerRemovablePart(cd.wheelId, cd.label, cd.loose, car, [cd.x + sign * 0.14, 0.40, cd.z], [0.46, 0.68, 0.68]);
    if (G.ghostMeshes[cd.wheelId]) {
      G.ghostMeshes[cd.wheelId].material = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        side: THREE.DoubleSide
      });
    }

    const jx = typeof cd.jackX === 'number' ? cd.jackX : (cd.x + sign * 0.08);
    const jz = typeof cd.jackZ === 'number' ? cd.jackZ : (cd.z + (cd.isFront ? -0.34 : 0.34));
    const jackTarget = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.20, 0.36), ghostMat);
    jackTarget.position.set(jx, 0.12, jz);
    jackTarget.userData = {
      action: 'placeJack',
      corner: cd.corner,
      localX: jx,
      localZ: jz,
      label: 'Encaixar Macaco Jacaré'
    };
    car.add(jackTarget);
    G.interactables.push(jackTarget);
    G.jackSpots[cd.corner] = jackTarget;
  });

  // ==================== MACACO E GIRAFA ENCOSTADOS PERTO DA BANCADA ====================
  const jackGroup = new THREE.Group();
  jackGroup.position.set(7.20, 0.04, benchZ + 1.10);
  scene.add(jackGroup);
  G.jackMesh = jackGroup;

  const jackFrame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.52), new THREE.MeshLambertMaterial({ color: 0xdc2626 }));
  jackFrame.position.y = 0.035;
  jackGroup.add(jackFrame);
  [[-0.12, 0.20], [0.12, 0.20], [-0.12, -0.20], [0.12, -0.20]].forEach(([wx, wz]) => {
    const jw = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10), darkMetal);
    jw.rotation.z = Math.PI / 2;
    jw.position.set(wx, 0.015, wz);
    jackGroup.add(jw);
  });

  const jackArmPivot = new THREE.Group();
  jackArmPivot.position.set(0, 0.06, -0.10);
  jackGroup.add(jackArmPivot);
  G.jackArmPivot = jackArmPivot;
  const jackArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.30), chromeMat);
  jackArm.position.set(0, 0.01, 0.15);
  jackArmPivot.add(jackArm);
  const jackSaddle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 12), darkMetal);
  jackSaddle.position.set(0, 0.035, 0.29);
  jackArmPivot.add(jackSaddle);

  const jackHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.68, 8), chromeMat);
  jackHandle.position.set(0, 0.34, -0.26);
  jackHandle.rotation.x = -0.35;
  jackGroup.add(jackHandle);

  const jackBodyHit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.60), new THREE.MeshBasicMaterial({ visible: false }));
  jackBodyHit.position.y = 0.06;
  jackBodyHit.userData = { action: 'jackBody', label: 'Pegar / Soltar Macaco Jacaré' };
  jackGroup.add(jackBodyHit);
  G.interactables.push(jackBodyHit);

  const jackPumpHit = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.66, 0.22), new THREE.MeshBasicMaterial({ visible: false }));
  jackPumpHit.position.set(0, 0.36, -0.26);
  jackPumpHit.userData = { action: 'jackPump', label: 'Bombear Cabo do Macaco' };
  jackGroup.add(jackPumpHit);
  G.interactables.push(jackPumpHit);

  // Girafa afastada da bancada, livre para manobrar
  const hoistGroup = new THREE.Group();
  hoistGroup.position.set(8.50, 0.04, benchZ + 0.40);
  hoistGroup.rotation.y = -Math.PI / 2;
  scene.add(hoistGroup);
  G.hoistMesh = hoistGroup;

  const hoistRedMat = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
  const hoistYellowMat = new THREE.MeshLambertMaterial({ color: 0xeab308 });

  const rearBeam = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.075, 0.085), hoistRedMat);
  rearBeam.position.set(0, 0.065, -0.45);
  hoistGroup.add(rearBeam);

  [-0.42, 0.42].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 1.38), hoistRedMat);
    leg.position.set(lx, 0.065, 0.24);
    hoistGroup.add(leg);
  });

  [[-0.42, -0.45], [0.42, -0.45], [-0.42, 0.88], [0.42, 0.88]].forEach(([wx, wz]) => {
    const caster = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.035, 12), darkMetal);
    caster.rotation.z = Math.PI / 2;
    caster.position.set(wx, 0.042, wz);
    hoistGroup.add(caster);
  });

  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.36, 0.10), hoistRedMat);
  mast.position.set(0, 0.74, -0.45);
  hoistGroup.add(mast);

  [-0.24, 0.24].forEach((bx) => {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.62, 0.04), hoistRedMat);
    brace.position.set(bx, 0.30, -0.45);
    brace.rotation.z = bx > 0 ? 0.65 : -0.65;
    hoistGroup.add(brace);
  });

  const boomPivot = new THREE.Group();
  boomPivot.position.set(0, 1.38, -0.45);
  hoistGroup.add(boomPivot);
  G.hoistBoomPivot = boomPivot;

  const mainBoom = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1.15), hoistRedMat);
  mainBoom.position.set(0, 0, 0.55);
  boomPivot.add(mainBoom);

  const extBoom = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.55), hoistYellowMat);
  extBoom.position.set(0, 0, 1.25);
  boomPivot.add(extBoom);

  const chainGroup = new THREE.Group();
  chainGroup.position.set(0, -0.04, 1.48);
  boomPivot.add(chainGroup);
  G.hoistChainGroup = chainGroup;

  const chainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.34, 8), chromeMat);
  chainRod.position.y = -0.17;
  chainGroup.add(chainRod);

  const hookMesh = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.010, 8, 14, Math.PI * 1.4), hoistYellowMat);
  hookMesh.position.y = -0.35;
  chainGroup.add(hookMesh);

  const hydRam = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.58, 10), darkMetal);
  hydRam.position.set(0, 0.88, -0.22);
  hydRam.rotation.x = 0.52;
  hoistGroup.add(hydRam);

  const hoistPumpLever = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.52, 8), chromeMat);
  hoistPumpLever.position.set(0.11, 0.78, -0.48);
  hoistPumpLever.rotation.x = -0.35;
  hoistGroup.add(hoistPumpLever);

  const hoistBodyHit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 1.40), new THREE.MeshBasicMaterial({ visible: false }));
  hoistBodyHit.position.set(0, 0.16, 0.20);
  hoistBodyHit.userData = { action: 'hoistBody', label: 'Empurrar / Soltar Girafa Hidráulica' };
  hoistGroup.add(hoistBodyHit);
  G.interactables.push(hoistBodyHit);

  const hoistPumpHit = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.65, 0.28), new THREE.MeshBasicMaterial({ visible: false }));
  hoistPumpHit.position.set(0.11, 0.80, -0.48);
  hoistPumpHit.userData = { action: 'hoistPump', label: 'Bombear Girafa (Subir/Descer Braço)' };
  hoistGroup.add(hoistPumpHit);
  G.interactables.push(hoistPumpHit);

  const hoistHookHit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.32), new THREE.MeshBasicMaterial({ visible: false }));
  hoistHookHit.position.set(0, -0.22, 0);
  hoistHookHit.userData = { action: 'hoistHookEngine', label: 'Engatar / Soltar Motor no Gancho' };
  chainGroup.add(hoistHookHit);
  G.interactables.push(hoistHookHit);

  G.getHoistHookWorldPos = function () {
    hoistGroup.updateMatrixWorld(true);
    return new THREE.Vector3(0, -0.36, 0).applyMatrix4(chainGroup.matrixWorld);
  };

  G.pumpHoist = function () {
    const cur = G.hoistLift || 0;
    const next = cur < 0.25 ? 0.5 : (cur < 0.75 ? 1.0 : 0);
    G.hoistLift = next;
    if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
      window.GameAudio.playClick(next > 0 ? 520 : 320, 0.09);
    }
  };

  G.toggleHoistEngine = function () {
    const hookPos = G.getHoistHookWorldPos();
    if (G.hoistEngineAttached) {
      G.hoistEngineAttached = false;
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(380, 0.08);
      return;
    }

    if (G.assembly && G.assembly.block && G.mountedMeshes.block) {
      const anyBlockBolt = (G.bolts || []).some((b) => b.partId === 'block' && b.tightness > 0);
      if (anyBlockBolt) {
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(220, 0.08);
        return;
      }
      const bayWorld = new THREE.Vector3();
      G.mountedMeshes.block.getWorldPosition(bayWorld);
      const distBayXZ = Math.hypot(hookPos.x - bayWorld.x, hookPos.z - bayWorld.z);
      const diffBayY = Math.abs(hookPos.y - bayWorld.y);
      if (distBayXZ < 0.85 && diffBayY < 0.85) {
        G.assembly.block = false;
        G.hoistEngineAttached = true;
        G.blockFlipped = false;
        if (G.holdingItem === 'block') G.holdingItem = null;
        if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(680, 0.09);
        return;
      }
    }

    if (G.looseMeshes && G.looseMeshes.block && G.looseMeshes.block.visible) {
      const distLoose = hookPos.distanceTo(G.looseMeshes.block.position);
      const looseWorld = new THREE.Vector3();
      if (G.looseMeshes && G.looseMeshes.block) {
        G.looseMeshes.block.getWorldPosition(looseWorld);
      }
      const diffLooseY = Math.abs(hookPos.y - looseWorld.y);
      if (distLoose < 0.95 && diffLooseY < 0.72) {
        G.hoistEngineAttached = true;
        G.blockFlipped = false;
        if (G.holdingItem === 'block') G.holdingItem = null;
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') window.GameAudio.playClick(680, 0.09);
      } else if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(220, 0.08);
      }
    }
  };

  // ==================== MALETA DE FERRAMENTAS EM CIMA DA BANCADA ====================
  const toolboxGroup = new THREE.Group();
  toolboxGroup.position.set(benchX - 0.05, benchTopY + 0.07, benchZ);
  scene.add(toolboxGroup);
  G.toolboxMesh = toolboxGroup;
  toolboxGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.22), new THREE.MeshLambertMaterial({ color: 0xdc2626 })));
  const tbLidPivot = new THREE.Group();
  tbLidPivot.position.set(0, 0.07, -0.11);
  toolboxGroup.add(tbLidPivot);
  G.tbLidPivot = tbLidPivot;
  const tbLid = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.22), new THREE.MeshLambertMaterial({ color: 0xb91c1c }));
  tbLid.position.set(0, 0.02, 0.11);
  tbLidPivot.add(tbLid);
  const tbHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.025), chromeMat);
  tbHandle.position.set(0, 0.05, 0.11);
  tbLidPivot.add(tbHandle);

  const tbLiner = new THREE.Mesh(
    new THREE.BoxGeometry(0.39, 0.012, 0.19),
    new THREE.MeshLambertMaterial({ color: 0x0f172a })
  );
  tbLiner.position.set(0, 0.074, 0);
  toolboxGroup.add(tbLiner);

  const tbPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.31, 0.010, 0.085),
    new THREE.MeshLambertMaterial({ color: 0x1d4ed8 })
  );
  tbPad.position.set(0, 0.083, 0.015);
  toolboxGroup.add(tbPad);

  const tbPadSlot = new THREE.Mesh(
    new THREE.BoxGeometry(0.27, 0.004, 0.048),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  tbPadSlot.position.set(0, 0.089, 0.015);
  toolboxGroup.add(tbPadSlot);

  const tbWrench = new THREE.Group();
  tbWrench.position.set(0, 0.098, 0.015);

  const tbWrenchShaft = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.014, 0.022), chromeMat);
  tbWrench.add(tbWrenchShaft);

  const tbWrenchGrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.018, 0.028),
    new THREE.MeshLambertMaterial({ color: 0x16a34a })
  );
  tbWrenchGrip.position.set(-0.055, 0.001, 0);
  tbWrench.add(tbWrenchGrip);

  const tbWrenchHead = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 14), chromeMat);
  tbWrenchHead.position.set(0.105, 0.002, 0);
  tbWrench.add(tbWrenchHead);

  const tbWrenchSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.021, 10), darkMetal);
  tbWrenchSocket.position.set(0.105, 0.002, 0);
  tbWrench.add(tbWrenchSocket);

  toolboxGroup.add(tbWrench);
  G.tbWrenchMesh = tbWrench;

  const tbLidHit = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.24), new THREE.MeshBasicMaterial({ visible: false }));
  tbLidHit.position.set(0, 0.02, 0.11);
  tbLidHit.userData = { action: 'toolboxToggleLid', label: 'Abrir/Fechar Maleta' };
  tbLidPivot.add(tbLidHit);
  G.interactables.push(tbLidHit);

  const tbBodyHit = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.24), new THREE.MeshBasicMaterial({ visible: false }));
  tbBodyHit.userData = { action: 'toolboxPickup', label: 'Pegar / Soltar Maleta' };
  toolboxGroup.add(tbBodyHit);
  G.interactables.push(tbBodyHit);

  const tbWrenchHit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, 0.14), new THREE.MeshBasicMaterial({ visible: false }));
  tbWrenchHit.position.set(0, 0.09, 0.02);
  tbWrenchHit.userData = { action: 'toolboxTakeWrench', label: 'Pegar Chave Catraca' };
  toolboxGroup.add(tbWrenchHit);
  G.interactables.push(tbWrenchHit);
  G.tbWrenchHit = tbWrenchHit;

  const tbReturnHit = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.18), new THREE.MeshBasicMaterial({ visible: false }));
  tbReturnHit.position.set(0, 0.09, 0.02);
  tbReturnHit.userData = { action: 'toolboxReturnWrench', label: 'Guardar Chave na Maleta' };
  toolboxGroup.add(tbReturnHit);
  G.interactables.push(tbReturnHit);
  G.tbReturnHit = tbReturnHit;

  // ==================== RECIPIENTES DE FLUIDOS NA PRATELEIRA INFERIOR ====================
  function registerFluidBottleWithMesh(id, label, createMeshFn, pos) {
    const grp = new THREE.Group();
    grp.position.set(pos[0], pos[1], pos[2]);
    scene.add(grp);

    const meshObj = createMeshFn();
    grp.add(meshObj);

    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.22), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.14;
    hit.userData = { action: 'pickupFluid', fluidId: id, label: 'Pegar ' + label };
    grp.add(hit);
    G.interactables.push(hit);
    G.fluidMeshes[id] = grp;
  }

  registerFluidBottleWithMesh('jerrycan', 'Galão de Gasolina 20L', createJerrycanMesh, [benchX + 0.52, benchLowSurfaceY, benchZ + 0.10]);
  registerFluidBottleWithMesh('coolantBottle', 'Água / Aditivo Radiador', createCoolantBottleMesh, [benchX + 0.86, benchLowSurfaceY, benchZ + 0.10]);

  function createDwLabelTexture(bgHex, borderHex, textHex, title, subtitle) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 256);

    // Faixa superior escura com marca DW
    ctx.fillStyle = borderHex;
    ctx.fillRect(0, 0, 256, 74);

    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 246);

    // Marca DW
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 50px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DW', 128, 55);

    // Título principal
    ctx.fillStyle = textHex;
    ctx.font = '900 40px sans-serif';
    ctx.fillText(title, 128, 134);

    // Linha divisória
    ctx.fillStyle = borderHex;
    ctx.fillRect(36, 152, 184, 5);

    // Subtítulo
    ctx.fillStyle = textHex;
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(subtitle, 128, 192);

    // Rodapé estilo embalagem real
    ctx.fillStyle = textHex;
    ctx.globalAlpha = 0.72;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('QUALIDADE PREMIUM', 128, 228);
    ctx.globalAlpha = 1;

    return new THREE.CanvasTexture(c);
  }

  function createDwOilBottleMesh(kind) {
    const g = new THREE.Group();
    const isDiff = kind === 'diff';
    const bodyColor = isDiff ? 0x0f172a : 0x111827;
    const accentColor = isDiff ? 0x1d4ed8 : 0xeab308;
    const bodyMat = new THREE.MeshLambertMaterial({ color: bodyColor });

    // Corpo principal com base e ombro estilo frasco automotivo
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.205, 0.074), bodyMat);
    body.position.y = 0.1025;
    g.add(body);

    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.026, 0.064), bodyMat);
    shoulder.position.y = 0.215;
    g.add(shoulder);

    // Pescoço e tampa alinhados no mesmo eixo
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.04, 12), darkMetal);
    neck.position.set(0.024, 0.242, 0);
    g.add(neck);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.021, 0.021, 0.026, 12),
      new THREE.MeshLambertMaterial({ color: accentColor })
    );
    cap.position.set(0.024, 0.272, 0);
    g.add(cap);

    // Rótulo DW na frente e atrás
    const tex = isDiff
      ? createDwLabelTexture('#1d4ed8', '#1e3a8a', '#ffffff', '90W', 'DIFERENCIAL')
      : createDwLabelTexture('#eab308', '#1e293b', '#0f172a', 'MOTOR', '1 LITRO');
    if (tex) {
      const labelMat = new THREE.MeshBasicMaterial({ map: tex });
      const labelFront = new THREE.Mesh(new THREE.PlaneGeometry(0.092, 0.112), labelMat);
      labelFront.position.set(0, 0.105, 0.039);
      g.add(labelFront);

      const labelBack = new THREE.Mesh(new THREE.PlaneGeometry(0.092, 0.112), labelMat);
      labelBack.rotation.y = Math.PI;
      labelBack.position.set(0, 0.105, -0.039);
      g.add(labelBack);
    }
    return g;
  }

  for (let i = 1; i <= 4; i++) {
    registerFluidBottleWithMesh(
      'oilBottle' + i,
      `Óleo Motor 1L (${i}/4)`,
      () => createDwOilBottleMesh('motor'),
      [benchX + 1.24, benchLowSurfaceY, benchZ - 0.18 + (i - 1) * 0.13]
    );
  }

  registerFluidBottleWithMesh('brakeBottle', 'Fluido de Freio DOT 4', createBrakeBottleMesh, [benchX + 1.54, benchLowSurfaceY, benchZ + 0.10]);
  registerFluidBottleWithMesh('diffOilBottle', 'Óleo Diferencial 90W', () => createDwOilBottleMesh('diff'), [benchX + 1.78, benchLowSurfaceY, benchZ + 0.10]);
  registerFluidBottleWithMesh('oilDrainPan', 'Bacia Coletora de Óleo', createOilDrainPanMesh, [benchX - 2.12, benchLowSurfaceY, benchZ + 0.10]);

  // ==================== DIFERENCIAL TRASEIRO E EIXO CARDÃ ====================
  const diffGroup = new THREE.Group();
  diffGroup.position.set(0, 0.28, -1.38);
  const diffPumpkin = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), castIron);
  diffPumpkin.scale.set(1.05, 0.95, 1.0);
  diffGroup.add(diffPumpkin);
  const diffAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.38, 12), darkMetal);
  diffAxle.rotation.z = Math.PI / 2;
  diffGroup.add(diffAxle);
  const diffSnout = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.14, 12), castIron);
  diffSnout.rotation.x = Math.PI / 2;
  diffSnout.position.set(0, 0, 0.14);
  diffGroup.add(diffSnout);
  const diffFillPlug = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8), brassMat);
  diffFillPlug.rotation.x = Math.PI / 2;
  diffFillPlug.position.set(0.08, 0.04, 0.08);
  diffGroup.add(diffFillPlug);
  const diffFillHit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ visible: false }));
  diffFillHit.position.set(0.08, 0.04, 0.08);
  diffFillHit.userData = { action: 'fillDiffOil', label: 'Abastecer Óleo do Diferencial' };
  diffGroup.add(diffFillHit);
  G.interactables.push(diffFillHit);
  car.add(diffGroup);
  G.mountedMeshes.differential = diffGroup;
  registerRemovablePart('differential', 'Diferencial Traseiro', [11.1, 0.18, -43.2], car, [0, 0.28, -1.38], [1.42, 0.28, 0.30]);
  addBolt(diffGroup, 'differential', 'diff_b1',  0.42, 0.04, 0, 'Braçadeira Esq. Diferencial', 'y');
  addBolt(diffGroup, 'differential', 'diff_b2', -0.42, 0.04, 0, 'Braçadeira Dir. Diferencial', 'y');
  // Bujão de drenagem do óleo do diferencial (laranja/latão) no fundo da carcaça
  G.diffDrainPlugBolt = addBolt(
    diffGroup,
    'differential',
    'diff_drain_plug',
    0,
    -0.135,
    0,
    'Bujão de Drenagem do Diferencial',
    '-y',
    0xea580c
  );
  makeDetachHit(diffGroup, 'differential', 'Diferencial Traseiro', [0.34, 0.26, 0.30], [0, 0, 0]);

  // ==================== SEGUNDA ETIQUETA AZUL NO PARA-BRISA (DIF. 90W) ====================
  if (!G.diffStickerMesh && typeof document !== 'undefined') {
    const diffCanvas = document.createElement('canvas');
    diffCanvas.width = 256;
    diffCanvas.height = 128;
    const diffCtx = diffCanvas.getContext('2d');
    const diffTex = new THREE.CanvasTexture(diffCanvas);

    G.updateDiffOilSticker = function () {
      const hasDiffOil = (G.diffOil || 0) > 10;
      if ((typeof G.nextDiffOilChangeKm !== 'number' || Number.isNaN(G.nextDiffOilChangeKm)) && hasDiffOil) {
        const baseOdo = Number((G.odometer || 0).toFixed(1));
        G.diffOilChangeOdo = baseOdo;
        G.nextDiffOilChangeKm = Number((baseOdo + 1000).toFixed(1));
      }
      const hasDiffSticker = typeof G.nextDiffOilChangeKm === 'number' && !Number.isNaN(G.nextDiffOilChangeKm);
      // Usa G.diffStickerMesh (que recebe diffCtx/diffTex) e esconde a malha preta sem desenho
      if (G.diffStickerMesh) {
        G.diffStickerMesh.visible = hasDiffSticker;
      }
      if (typeof diffStickerMesh !== 'undefined' && diffStickerMesh && diffStickerMesh !== G.diffStickerMesh) {
        diffStickerMesh.visible = false;
      }
      if (!hasDiffSticker) return;

      const odo = typeof G.odometer === 'number' ? G.odometer : 0;
      const nextKm = G.nextDiffOilChangeKm;
      const isOverdue = odo >= nextKm;

      diffCtx.fillStyle = isOverdue ? '#b91c1c' : '#1d4ed8';
      diffCtx.fillRect(0, 0, 256, 128);
      diffCtx.strokeStyle = '#dbeafe';
      diffCtx.lineWidth = 6;
      diffCtx.strokeRect(5, 5, 246, 118);

      diffCtx.fillStyle = '#eff6ff';
      diffCtx.font = 'bold 26px sans-serif';
      diffCtx.textAlign = 'center';
      diffCtx.fillText('DIF. 90W', 128, 38);

      diffCtx.fillStyle = '#bfdbfe';
      diffCtx.font = '18px sans-serif';
      diffCtx.fillText(isOverdue ? 'TROCA VENCIDA!' : 'PRÓXIMA TROCA:', 128, 70);

      diffCtx.fillStyle = '#ffffff';
      diffCtx.font = 'bold 28px sans-serif';
      diffCtx.fillText(`${Math.round(nextKm).toLocaleString('pt-BR')} km`, 128, 106);

      diffTex.needsUpdate = true;
    };

    const diffStickerMat = new THREE.MeshBasicMaterial({
      map: diffTex,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -6
    });
    const diffSticker = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.075), diffStickerMat);
    diffSticker.position.set(0.365, 1.255, 0.418);
    diffSticker.rotation.set(-0.83, Math.PI + 0.12, 0);
    diffSticker.scale.setScalar(0.79);
    diffSticker.renderOrder = 4;
    if (typeof sprung !== 'undefined' && sprung) {
      sprung.add(diffSticker);
    } else {
      car.add(diffSticker);
    }
    G.diffStickerMesh = diffSticker;
    G.updateDiffOilSticker();
  }

  const driveshaftGroup = new THREE.Group();
  driveshaftGroup.position.set(0, 0.30, -0.32);
  const shaftTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.48, 14), forgedSteel);
  shaftTube.rotation.x = Math.PI / 2;
  driveshaftGroup.add(shaftTube);
  [0.72, -0.72].forEach((yz) => {
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.06), darkMetal);
    yoke.position.set(0, 0, yz);
    driveshaftGroup.add(yoke);
  });
  car.add(driveshaftGroup);
  G.mountedMeshes.driveshaft = driveshaftGroup;
  registerRemovablePart('driveshaft', 'Eixo Cardã', [11.65, 0.08, -43.2], car, [0, 0.30, -0.32], [0.16, 0.14, 1.50]);
  addBolt(driveshaftGroup, 'driveshaft', 'shaft_b1', 0, 0.035,  0.70, 'Cruzeta Dianteira Cardã', 'y');
  addBolt(driveshaftGroup, 'driveshaft', 'shaft_b2', 0, 0.035, -0.70, 'Cruzeta Traseira Cardã', 'y');
  makeDetachHit(driveshaftGroup, 'driveshaft', 'Eixo Cardã', [0.16, 0.14, 0.60], [0, 0, 0]);

  const rearDiffJackTarget = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.32), ghostMat);
  rearDiffJackTarget.position.set(0, 0.14, -1.38);
  rearDiffJackTarget.userData = {
    action: 'placeJack',
    corner: 'REAR',
    localX: 0,
    localZ: -1.38,
    label: 'Encaixar Macaco no Diferencial (Traseira)'
  };
  car.add(rearDiffJackTarget);
  G.interactables.push(rearDiffJackTarget);
  G.jackSpots.REAR = rearDiffJackTarget;

  G.syncBoltVisuals = function () {
    G.bolts.forEach((b) => {
      const partMounted = G.assembly[b.partId];
      const isBenchBolt = b.boltKey && b.boltKey.endsWith('_bench');
      const blockInCar = !!G.assembly.block;
      const isEngineSubPart = ENGINE_SUBPARTS.includes(b.partId);

      let visible = !!partMounted;
      if (isEngineSubPart) {
        visible = !!partMounted && (blockInCar ? !isBenchBolt : isBenchBolt);
        // O bujão de drenagem do óleo no cárter aparece mesmo com o motor fora do carro (no chão/bancada)
        if (b.boltKey === 'oil_drain_plug' || b.boltKey === 'oil_drain_plug_bench') {
          visible = !!partMounted;
        }
        // Parafusos da capa da biela dos pistões só aparecem e podem estar apertados depois que o virabrequim estiver montado
        if (b.partId && b.partId.startsWith('piston') && !G.assembly.crankshaft) {
          visible = false;
          b.tightness = 0;
        }
      }

      if (b.partId === 'battery') {
        visible = !!G.assembly.battery;
      }
      if (b.partId === 'doorPanelL') {
        visible = !!partMounted && !!G.assembly.doorL;
      } else if (b.partId === 'doorPanelR') {
        visible = !!partMounted && !!G.assembly.doorR;
      }

      b.screwGroup.parent.visible = visible;
      b.screwGroup.position.y = (3 - b.tightness) * 0.008;
      b.screwGroup.rotation.y = b.tightness * 1.1;
    });

    if (G.doorPanelDetachHits) {
      ['doorPanelL', 'doorPanelR'].forEach((pid) => {
        const hit = G.doorPanelDetachHits[pid];
        if (!hit) return;
        const doorId = pid === 'doorPanelL' ? 'doorL' : 'doorR';
        const anyTight = G.bolts.some((b) => b.partId === pid && b.tightness > 0);
        hit.visible = !!G.assembly[pid] && !!G.assembly[doorId] && !anyTight;
      });
    }

    const wired = typeof G.isBatteryWired === 'function' ? G.isBatteryWired() : false;
    const batPlaced = !!(G.assembly && G.assembly.battery);
    plusClamp.visible = batPlaced && (batBoltPlus.tightness >= 1);
    minusClamp.visible = batPlaced && (batBoltMinus.tightness >= 1);
    if (wiringGroup) {
      wiringGroup.visible = wired;
    }
  };

  G.syncAssemblyVisuals = function () {
    const blockInCar = !!G.assembly.block;

    Object.keys(G.assembly).forEach((pid) => {
      const mounted = G.assembly[pid];
      const isSub = ENGINE_SUBPARTS.includes(pid);

      if (isSub) {
        if (G.mountedMeshes[pid]) G.mountedMeshes[pid].visible = mounted && blockInCar;
        if (G.blockSubMeshes[pid]) G.blockSubMeshes[pid].visible = mounted && !blockInCar;
        if (G.blockSubGhosts[pid]) {
          const [gBlock, gBay] = G.blockSubGhosts[pid];
          gBlock.visible = !mounted && !blockInCar && (G.holdingItem === pid);
          gBay.visible = !mounted && blockInCar && (G.holdingItem === pid);
        }
      } else {
        if (G.mountedMeshes[pid]) G.mountedMeshes[pid].visible = mounted;
        if (G.ghostMeshes[pid]) {
          if (pid === 'block') {
            G.ghostMeshes[pid].visible = !mounted && (G.holdingItem === 'block' || !!G.hoistEngineAttached);
          } else if (pid.startsWith('wheel')) {
            G.ghostMeshes[pid].visible = !mounted && !!(G.holdingItem && G.holdingItem.startsWith('wheel'));
          } else if (pid === 'doorPanelL' || pid === 'doorPanelR') {
            const doorId = pid === 'doorPanelL' ? 'doorL' : 'doorR';
            G.ghostMeshes[pid].visible = !mounted && !!G.assembly[doorId] && (G.holdingItem === pid);
          } else {
            G.ghostMeshes[pid].visible = !mounted && (G.holdingItem === pid);
          }
        }
      }

      if (G.looseMeshes[pid]) G.looseMeshes[pid].visible = !mounted;
    });

    Object.keys(G.jackSpots).forEach((corner) => {
      G.jackSpots[corner].visible = (G.holdingItem === 'jack' && !G.jackCorner);
    });

    G.tbWrenchMesh.visible = (G.holdingItem !== 'wrench');
    G.tbWrenchHit.visible = (G.toolboxOpen && G.holdingItem !== 'wrench');
    G.tbReturnHit.visible = (G.toolboxOpen && G.holdingItem === 'wrench');

    G.syncBoltVisuals();
  };

  G.updateCarVisuals = function (dt) {
    const openDoorL = G.assembly.doorL
      ? (G.parts.doorL.open ? -1.05 : 0)
      : (G.parts.doorL.hingeOpen ? -1.05 : 0);
    G.parts.doorL.pivot.rotation.y += (openDoorL - G.parts.doorL.pivot.rotation.y) * Math.min(1, dt * 8);

    const openDoorR = G.assembly.doorR
      ? (G.parts.doorR.open ? 1.05 : 0)
      : (G.parts.doorR.hingeOpen ? 1.05 : 0);
    G.parts.doorR.pivot.rotation.y += (openDoorR - G.parts.doorR.pivot.rotation.y) * Math.min(1, dt * 8);

    const openHood = G.assembly.hood
      ? (G.parts.hood.open ? -0.92 : 0)
      : (G.parts.hood.hingeOpen ? -0.92 : 0);
    hoodPivot.rotation.x += (openHood - hoodPivot.rotation.x) * Math.min(1, dt * 7);

    const openTrunk = G.assembly.trunk
      ? (G.parts.trunk.open ? 0.95 : 0)
      : (G.parts.trunk.hingeOpen ? 0.95 : 0);
    trunkPivot.rotation.x += (openTrunk - trunkPivot.rotation.x) * Math.min(1, dt * 7);

    fuelDoorPivot.rotation.y += ((G.parts.fuelDoor.open ? -1.15 : 0) - fuelDoorPivot.rotation.y) * Math.min(1, dt * 9);

    if (G.tbLidPivot) {
      G.tbLidPivot.rotation.x += ((G.toolboxOpen ? -1.85 : 0) - G.tbLidPivot.rotation.x) * Math.min(1, dt * 10);
    }

    if (G.hoistBoomPivot) {
      const targetBoom = (G.hoistLift || 0) * 0.38;
      G.hoistBoomPivot.rotation.x += (targetBoom - G.hoistBoomPivot.rotation.x) * Math.min(1, dt * 6);
    }

    if (G.ignitionKeyPivot) {
      const targetKeyZ = (G.ignition || 0) * 0.55;
      G.ignitionKeyPivot.rotation.z += (targetKeyZ - G.ignitionKeyPivot.rotation.z) * Math.min(1, dt * 14);
    }

    if (G.handbrakePivot) {
      const targetHbX = G.handbrake ? -0.68 : 0.0;
      G.handbrakePivot.rotation.x += (targetHbX - G.handbrakePivot.rotation.x) * Math.min(1, dt * 14);
    }

    if (G.hoodLatchLever) {
      const targetLatchZ = G.hoodUnlocked ? -0.065 : -0.025;
      G.hoodLatchLever.position.z += (targetLatchZ - G.hoodLatchLever.position.z) * Math.min(1, dt * 14);
    }

    const lift = G.jackLift || 0;
    const corner = G.jackCorner;
    if (G.jackArmPivot) {
      G.jackArmPivot.rotation.x += ((corner ? lift * 0.55 : 0) - G.jackArmPivot.rotation.x) * Math.min(1, dt * 7);
    }

    const isRearAxle = corner === 'REAR' ? lift : 0;
    const isFL = corner === 'FL' ? lift : 0;
    const isFR = corner === 'FR' ? lift : 0;
    const isRL = (corner === 'RL' ? lift : 0) + isRearAxle;
    const isRR = (corner === 'RR' ? lift : 0) + isRearAxle;

    const targetBodyY = ((isFL + isFR + isRL + isRR) / 4) * 0.24;
    const targetBodyRoll = ((isFL + isRL) - (isFR + isRR)) * 0.055;
    const targetBodyPitch = ((isRL + isRR) - (isFL + isFR)) * 0.032;

    if (typeof G._jackBodyY !== 'number') G._jackBodyY = 0;
    if (typeof G._jackBodyRoll !== 'number') G._jackBodyRoll = 0;
    if (typeof G._jackBodyPitch !== 'number') G._jackBodyPitch = 0;
    G._jackBodyY += (targetBodyY - G._jackBodyY) * Math.min(1, dt * 6);
    G._jackBodyRoll += (targetBodyRoll - G._jackBodyRoll) * Math.min(1, dt * 6);
    G._jackBodyPitch += (targetBodyPitch - G._jackBodyPitch) * Math.min(1, dt * 6);

    sprung.position.y = G._jackBodyY + (G._suspOffsetY || 0);
    sprung.rotation.z = G._jackBodyRoll + (G._suspOffsetRoll || 0);
    sprung.rotation.x = G._jackBodyPitch + (G._suspOffsetPitch || 0);

    if (G.mountedMeshes.differential) {
      G.mountedMeshes.differential.position.y += ((0.28 + isRearAxle * 0.14) - G.mountedMeshes.differential.position.y) * Math.min(1, dt * 6);
    }

    G.carWheels.forEach((w) => {
      const wLift = w.corner === 'FL' ? isFL : (w.corner === 'FR' ? isFR : (w.corner === 'RL' ? isRL : isRR));
      const cLift = wLift * 0.14;
      const roadOff = (!corner && G.wheelSuspOffsets && typeof G.wheelSuspOffsets[w.corner] === 'number')
        ? G.wheelSuspOffsets[w.corner]
        : 0;
      const rate = corner ? Math.min(1, dt * 6) : Math.min(1, dt * 26);
      w.steerPivot.position.y += ((w.baseY + cLift + roadOff) - w.steerPivot.position.y) * rate;
    });

    const coolRatio = Math.max(0.02, (G.coolant || 0) / 100);
    G.coolantLiquidMesh.scale.y = coolRatio;
    G.coolantLiquidMesh.position.y = -0.075 + (0.13 * coolRatio) / 2;

    const brakeRatio = Math.max(0.02, (G.brakeFluid || 0) / 100);
    G.brakeLiquidMesh.scale.y = brakeRatio;
    G.brakeLiquidMesh.position.y = -0.020 + (0.08 * brakeRatio) / 2;

    if (G.lightStalkPivot) {
      const targetStalkY = G.highBeams ? -0.30 : 0.0;
      G.lightStalkPivot.rotation.y += (targetStalkY - G.lightStalkPivot.rotation.y) * Math.min(1, dt * 14);
    }

    const hasBatt = G.assembly.battery && (typeof G.isBatteryWired !== 'function' || G.isBatteryWired());
    const lightsOn = G.headlights && (G.ignition || 0) >= 1 && hasBatt;
    const highOn = lightsOn && !!G.highBeams;
    headBeam.intensity = lightsOn ? (highOn ? 4.6 : 2.4) : 0;
    headBeam.distance = highOn ? 78 : 38;
    headBeam.angle = highOn ? Math.PI / 3.2 : Math.PI / 4;
    headBeam.penumbra = highOn ? 0.35 : 0.45;
    headBeam.target.position.set(0, highOn ? 0.72 : 0.2, highOn ? 34 : 16);
    headlightMeshes.forEach((m) => m.color.setHex(lightsOn ? (highOn ? 0xfffbeb : 0xfef08a) : 0x94a3b8));
    tailLights.forEach((m) => m.color.setHex((G.input.brake || G.handbrake) ? 0xff1e1e : (lightsOn ? 0xdc2626 : 0x7f1d1d)));
    if (G._baraoHeadlightMats) {
      G._baraoHeadlightMats.forEach((m) => {
        if (m && m.emissive) {
          m.emissive.setHex(lightsOn ? (highOn ? 0xfffbeb : 0xfef08a) : 0x222018);
          m.emissiveIntensity = lightsOn ? (highOn ? 2.45 : 1.35) : 0.25;
        }
      });
    }
    if (G._baraoTailLightMats) {
      const braking = !!(G.input.brake || G.handbrake);
      G._baraoTailLightMats.forEach((m) => {
        if (m && m.emissive) {
          m.emissive.setHex(braking ? 0xff1e1e : (lightsOn ? 0xdc2626 : 0x160505));
          m.emissiveIntensity = braking ? 1.55 : (lightsOn ? 0.7 : 0.2);
        }
      });
    }

    if (G.steeringWheelMesh) {
      const targetWheelRot = -(G.steerAngle || 0) * ((Math.PI * 4) / 0.54);
      G.steeringWheelMesh.rotation.z += (targetWheelRot - G.steeringWheelMesh.rotation.z) * Math.min(1, dt * 14);
    }
    const gMap = { '1': [-0.14, 0.14], '2': [-0.14, -0.14], '3': [0, 0.14], '4': [0, -0.14], '5': [0.14, 0.14], 'R': [0.14, -0.14], 'N': [0, 0] };
    const gp = gMap[G.gear] || [0, 0];
    shifterPivot.rotation.z += (gp[0] - shifterPivot.rotation.z) * Math.min(1, dt * 15);
    shifterPivot.rotation.x += (gp[1] - shifterPivot.rotation.x) * Math.min(1, dt * 15);

    if (G._gaugeSweepActive) {
      G._gaugeSweepT = (G._gaugeSweepT || 0) + Math.min(0.05, Math.max(0, dt));
      if (G._gaugeSweepT >= 1.15) {
        G._gaugeSweepActive = false;
        G._gaugeSweepT = 0;
      }
    }
    if (G.updateCockpitGauges) G.updateCockpitGauges();
    if (G.updateOilSticker && !stickerMesh.visible && (G.engineOil || 0) > 10) {
      G.updateOilSticker();
    }
    if (G.updateDiffOilSticker && !(G.diffStickerMesh || diffStickerMesh).visible && (G.diffOil || 0) > 10) {
      G.updateDiffOilSticker();
    }
    if (G.coolantBottleLiquidMesh) {
      const cLvl = (G.fluidBottleLevels && typeof G.fluidBottleLevels.coolantBottle === 'number')
        ? G.fluidBottleLevels.coolantBottle
        : 100;
      G.coolantBottleLiquidMesh.visible = cLvl > 0;
      const frac = Math.max(0.05, cLvl / 100);
      G.coolantBottleLiquidMesh.scale.y = frac;
      G.coolantBottleLiquidMesh.position.y = 0.09 * frac;
    }
  };

  // ==================== ACOPLA O NOVO BARÃO 76 (barao.js) ====================
  if (typeof window.criarBarao76Novo === 'function') {
    const bGroup = window.criarBarao76Novo(THREE, scene, 0, 0, 0, { playable: true, cor: G.carColor });
    const bData = bGroup && bGroup.userData;
    if (bData && bData.mat) {
      G._baraoSetCor = bData.setCor;
      G._baraoHeadlightMats = bData.lentesFarol;
      G._baraoTailLightMats = bData.lanternas;
      if (fuelFlap) fuelFlap.material = bData.mat.lataria;

      const boltSet = new Set();
      const boltList = Array.isArray(G.bolts) ? G.bolts : (G.bolts && typeof G.bolts === 'object' ? Object.values(G.bolts) : []);
      boltList.forEach((b) => {
        if (!b) return;
        if (b.isObject3D) boltSet.add(b);
        else if (b.mesh && b.mesh.isObject3D) boltSet.add(b.mesh);
        else if (b.group && b.group.isObject3D) boltSet.add(b.group);
      });

      const isKeepInSubtree = (obj, stopAt, extraSet) => {
        let cur = obj;
        while (cur && cur !== stopAt) {
          if (extraSet && extraSet.has(cur)) return true;
          if (boltSet.has(cur)) return true;
          if (cur.userData && (cur.userData.action || cur.userData.boltKey)) return true;
          cur = cur.parent;
        }
        return false;
      };

      const hideVisualsInGroup = (grp, extraSet) => {
        if (!grp) return;
        grp.traverse((obj) => {
          if (obj.isMesh && !isKeepInSubtree(obj, grp, extraSet)) {
            obj.visible = false;
          }
        });
      };

      // Localiza o display ao vivo do painel principal (512x160) e oculta qualquer barra antiga (160x512)
      let speedoMesh = null;
      let podMesh = null;
      sprung.traverse((obj) => {
        if (!obj.isMesh || !obj.material || !obj.material.map || !obj.material.map.image) return;
        if (obj === stickerMesh || obj === diffStickerMesh || obj === G.diffStickerMesh || obj === frontPlate || obj === rearPlate) return;
        const img = obj.material.map.image;
        if (((img.width === 512 && img.height === 160) || (img.width === 256 && img.height === 128)) && !speedoMesh) speedoMesh = obj;
        if (img.width === 160 && img.height === 512 && !podMesh) podMesh = obj;
      });

      if (speedoMesh) {
        sprung.add(speedoMesh);
        speedoMesh.position.set(0.355, 0.892, 0.505);
        speedoMesh.rotation.set(0, Math.PI, 0);
        const gp = speedoMesh.geometry && speedoMesh.geometry.parameters;
        if (gp && gp.width && gp.height) {
          const s = Math.min(0.38 / gp.width, 0.119 / gp.height);
          speedoMesh.scale.set(s, s, 1);
        }
        if (bData.painelMesh) bData.painelMesh.visible = false;
      }

      if (podMesh) {
        podMesh.visible = false;
      }

      if (G.mirrorGlassCenter) {
        sprung.add(G.mirrorGlassCenter);
        G.mirrorGlassCenter.position.set(0, 1.23, 0.385);
        G.mirrorGlassCenter.rotation.set(0, Math.PI, 0);
        const gp = G.mirrorGlassCenter.geometry && G.mirrorGlassCenter.geometry.parameters;
        if (gp && gp.width && gp.height) {
          G.mirrorGlassCenter.scale.set(0.16 / gp.width, 0.036 / gp.height, 1);
        }
      }

      // Reposiciona alavancas/chave/interruptor e hitbox do banco no novo interior
      if (shifterPivot && shifterPivot.parent === sprung) shifterPivot.position.set(0, 0.43, 0.18);
      if (G.handbrakePivot && G.handbrakePivot.parent === sprung) G.handbrakePivot.position.set(0.05, 0.44, -0.12);
      if (G.ignitionKeyPivot && G.ignitionKeyPivot.parent === sprung) G.ignitionKeyPivot.position.set(0.27, 0.82, 0.46);
      if (lightBtnMesh && lightBtnMesh.parent === sprung) {
        lightBtnMesh.position.set(0.620, 0.775, 0.530);
        lightBtnMesh.rotation.set(-0.374, 0, 0);
      }
      if (hoodLatchGroup && hoodLatchGroup.parent === sprung) {
        hoodLatchGroup.position.set(0.59, 0.690, 0.615);
      }
      sprung.traverse((obj) => {
        if (obj.userData && (obj.userData.action === 'enterDriverSeat' || obj.userData.action === 'enterCar') && obj.parent === sprung) {
          obj.position.set(0.36, 0.62, -0.22);
        }
      });

      // Esconde malhas antigas da carroceria/interior mantendo motor, hitboxes, parafusos e peças interativas
      const keepRoots = new Set([
        engineBay, hoodPivot, trunkPivot, fuelDoorPivot, fuelNeck, fuelFillerHit,
        hoodLatchGroup, frontPlate, rearPlate, stickerMesh, diffStickerMesh,
        G.diffStickerMesh, headBeam, headBeam && headBeam.target,
        G.mountedMeshes.frontBumper, G.mountedMeshes.rearBumper,
        G.mountedMeshes.doorL, G.mountedMeshes.doorR,
        G.mountedMeshes.differential, G.mountedMeshes.driveshaft,
        G.ignitionKeyPivot, G.handbrakePivot, shifterPivot, G.mirrorGlassCenter,
        lightBtnMesh, speedoMesh, podMesh
      ].filter(Boolean));
      boltSet.forEach((b) => keepRoots.add(b));
      if (G.ghostMeshes) Object.values(G.ghostMeshes).forEach((gm) => gm && keepRoots.add(gm));

      sprung.children.forEach((child) => {
        if (keepRoots.has(child)) return;
        child.traverse((obj) => {
          if (obj.isMesh && !isKeepInSubtree(obj, sprung, keepRoots)) {
            obj.visible = false;
          }
        });
      });

      // Substitui o visual das peças soltas/na mão (portas, capô, tampa, para-choques e rodas) antes de reparentar
      if (typeof bData.clonarPeca === 'function' && G.looseMeshes) {
        ['doorL', 'doorR', 'hood', 'trunk', 'frontBumper', 'rearBumper', 'wheelFL', 'wheelFR', 'wheelRL', 'wheelRR'].forEach((pid) => {
          const lm = G.looseMeshes[pid];
          if (!lm) return;
          const clone = bData.clonarPeca(pid);
          if (!clone) return;
          let pickupHit = null;
          lm.children.slice().forEach((ch) => {
            if (ch.userData && ch.userData.action === 'pickupPart') pickupHit = ch;
            else lm.remove(ch);
          });
          if (pickupHit && typeof THREE.Box3 === 'function') {
            const box = new THREE.Box3().setFromObject(clone);
            if (!box.isEmpty()) {
              const sz = new THREE.Vector3();
              const ct = new THREE.Vector3();
              box.getSize(sz);
              box.getCenter(ct);
              if (pickupHit.geometry) pickupHit.geometry.dispose();
              pickupHit.geometry = new THREE.BoxGeometry(
                Math.max(0.28, sz.x + 0.08),
                Math.max(0.24, sz.y + 0.08),
                Math.max(0.28, sz.z + 0.08)
              );
              pickupHit.position.set(ct.x, ct.y, ct.z);
            }
          }
          lm.add(clone);
        });
      }

      // Troca a portinhola quadrada antiga pela tampa curva rente à lataria
      if (fuelDoorPivot && bData.portinhola && Array.isArray(bData.portinholaPos)) {
        if (fuelFlap) fuelFlap.visible = false;
        fuelDoorPivot.position.set(bData.portinholaPos[0], bData.portinholaPos[1], bData.portinholaPos[2]);
        bData.portinhola.position.set(0, 0, 0);
        bData.portinhola.rotation.set(0, 0, 0);
        fuelDoorPivot.add(bData.portinhola);
      }

      // Acopla portas, capô, porta-malas e para-choques nos pivôs interativos do car.js
      if (G.mountedMeshes.frontBumper && bData.parachoque_diant) {
        hideVisualsInGroup(G.mountedMeshes.frontBumper);
        bData.parachoque_diant.position.set(0, -0.445, -2.085);
        G.mountedMeshes.frontBumper.add(bData.parachoque_diant);
      }
      if (G.mountedMeshes.rearBumper && bData.parachoque_tras) {
        hideVisualsInGroup(G.mountedMeshes.rearBumper);
        bData.parachoque_tras.position.set(0, -0.455, 2.095);
        G.mountedMeshes.rearBumper.add(bData.parachoque_tras);
      }
      if (G.mountedMeshes.doorL && bData.portas && bData.portas[0]) {
        hideVisualsInGroup(G.mountedMeshes.doorL, new Set([G.mirrorGlassL].filter(Boolean)));
        bData.portas[0].position.set(0, -0.36, 0);
        G.mountedMeshes.doorL.add(bData.portas[0]);
        const fpL = bData.portas[0].getObjectByName('forro_porta_esq');
        if (fpL && G.mountedMeshes.doorPanelL) {
          fpL.position.set(0, -0.36, 0);
          G.mountedMeshes.doorPanelL.add(fpL);
        }
      }
      if (G.mountedMeshes.doorR && bData.portas && bData.portas[1]) {
        hideVisualsInGroup(G.mountedMeshes.doorR, new Set([G.mirrorGlassR].filter(Boolean)));
        bData.portas[1].position.set(0, -0.36, 0);
        G.mountedMeshes.doorR.add(bData.portas[1]);
        const fpR = bData.portas[1].getObjectByName('forro_porta_dir');
        if (fpR && G.mountedMeshes.doorPanelR) {
          fpR.position.set(0, -0.36, 0);
          G.mountedMeshes.doorPanelR.add(fpR);
        }
      }
      if (hoodPivot && bData.capo) {
        hideVisualsInGroup(hoodPivot);
        bData.capo.position.set(0, 0, 0);
        hoodPivot.add(bData.capo);
      }
      if (trunkPivot && bData.tampa) {
        hideVisualsInGroup(trunkPivot);
        bData.tampa.position.set(0, 0, 0);
        trunkPivot.add(bData.tampa);
      }

      // Acopla as 4 rodas clássicas (aro cromado + calota dog-dish) com raio 0.30
      const cornerIdx = { FL: 0, FR: 1, RL: 2, RR: 3 };
      if (Array.isArray(G.carWheels) && Array.isArray(bData.rodas)) {
        G.carWheels.forEach((w) => {
          const br = bData.rodas[cornerIdx[w.corner]];
          if (!br || !br.giro) return;
          const spinGrp = w.spinGroup || (w.steerPivot && w.steerPivot.children[0]);
          if (!spinGrp) return;
          hideVisualsInGroup(spinGrp);
          br.giro.position.set(0, 0, 0);
          br.giro.rotation.set(0, 0, 0);
          spinGrp.add(br.giro);
          w.baseY = 0.30;
          if (w.steerPivot) w.steerPivot.position.y = 0.30;
        });
      }

      // Adiciona o restante da carroceria/interior/vidros e troca a referência do volante
      sprung.add(bGroup);
      if (bData.volante) G.steeringWheelMesh = bData.volante;
      const stalkPivot = bGroup.getObjectByName('alavanca_luz');
      if (stalkPivot) {
        G.lightStalkPivot = stalkPivot;
        const stalkHit = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.075, 0.075),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        stalkHit.position.set(0.095, 0.046, 0);
        stalkHit.userData = { action: 'highBeams', label: 'Luz Alta (Alavanca)' };
        stalkPivot.add(stalkHit);
        G.interactables.push(stalkHit);
      }
    }
  }

  G.syncAssemblyVisuals();
};
