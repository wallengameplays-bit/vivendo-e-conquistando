window.buildWorld = function (scene) {
  const G = window.Game;
  G.colliders = [];
  G.fuelPumps = [];
  G.interactables = G.interactables || [];

  // Recuo da fazenda e garagem para abrir espaço de terreiro na frente e afastar da rodovia (Z de -7.2 a +7.2)
  const shedX = 7.2;
  const shedZ = -13.5;
  const shedW = 14.8;
  const shedD = 8.4;
  const hFront = 3.7; // Frente aberta (+Z)
  const hBack = 5.2;  // Fundo elevado (-Z)

  const benchX = 11.4;
  const benchZ = shedZ - shedD / 2 + 0.62; // Rente à parede do fundo do galpão
  const benchW = 4.8;
  const benchD = 1.05;
  const benchTopY = 0.96;

  function addBox(w, h, d, color, x, y, z, rx, ry, rz, cast, receive, collider) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (rx) mesh.rotation.x = rx;
    if (ry) mesh.rotation.y = ry;
    if (rz) mesh.rotation.z = rz;
    mesh.castShadow = !!cast;
    mesh.receiveShadow = receive !== false;
    scene.add(mesh);
    if (collider) {
      G.colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2
      });
    }
    return mesh;
  }

  // ==================== CURVA DE ALTURA CONTÍNUA COM SUBIDAS MAIORES E DESCIDAS LONGAS ====================
  G.getTerrainHeight = function (x, z) {
    if (x >= -120) return 0;
    if (x <= -4250) return 48.0;

    const span = -4250 - (-120);
    const t = Math.max(0, Math.min(1, (x - (-120)) / span));
    const baseClimb = 48.0 * (t * t * (3 - 2 * t));
    const waveEnv = Math.sin(t * Math.PI);

    // Ondas mais amplas e longas para subidas mais altas e descidas mais marcantes
    const mainSerra = Math.sin(t * Math.PI * 5.5) * 11.5 * waveEnv;
    const longSlope = Math.cos(t * Math.PI * 2.5 - 0.5) * 6.5 * waveEnv;
    const secondaryRoll = Math.sin(t * Math.PI * 13) * 2.2 * waveEnv;

    return baseClimb + mainSerra + longSlope + secondaryRoll;
  };

  // Altura exata da superfície de apoio para objetos soltos, rodas e macaco
  G.getSurfaceY = function (x, z, currentY) {
    const terrainY = G.getTerrainHeight ? G.getTerrainHeight(x, z) : 0;
    let bestY = terrainY;

    const onBenchX = Math.abs(x - benchX) <= benchW / 2 - 0.05;
    const onBenchZ = Math.abs(z - benchZ) <= benchD / 2 - 0.05;
    if (onBenchX && onBenchZ) {
      if (typeof currentY !== 'number' || currentY >= benchTopY - 0.25) {
        bestY = Math.max(bestY, benchTopY);
      }
    }

    const shedMinX = shedX - shedW / 2;
    const shedMaxX = shedX + shedW / 2;
    const shedMinZ = shedZ - shedD / 2;
    const shedMaxZ = shedZ + shedD / 2 + 1.2;
    if (x >= shedMinX && x <= shedMaxX && z >= shedMinZ && z <= shedMaxZ) {
      bestY = Math.max(bestY, 0.02);
    }

    return bestY;
  };

  // ==================== TERRENO E RODOVIA ONDULADA ====================
  const roadStartX = 45;
  const roadEndX = -4650;
  const stepX = 6;
  const numSteps = Math.floor((roadStartX - roadEndX) / stepX);

  function buildRibbon(zLeft, zRight, yOffset, color, isRoadSurface) {
    const positions = [];
    const normals = [];
    const indices = [];

    for (let i = 0; i <= numSteps; i++) {
      const x = roadStartX - i * stepX;
      const y = G.getTerrainHeight(x, 0) + yOffset;
      const yNext = G.getTerrainHeight(x - stepX, 0) + yOffset;
      const slope = (yNext - y) / (-stepX);
      const len = Math.hypot(slope, 1);
      const nx = -slope / len;
      const ny = 1 / len;

      positions.push(x, y, zLeft);
      positions.push(x, y, zRight);
      normals.push(nx, ny, 0, nx, ny, 0);

      if (i < numSteps) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);

    const mat = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    if (isRoadSurface) {
      mesh.userData = { devLabel: 'Rodovia Happy City' };
      G.interactables.push(mesh);
    }
    scene.add(mesh);
    return mesh;
  }

  buildRibbon(-360, -7.2, -0.04, 0x4ade80, false);
  buildRibbon(7.2, 360, -0.04, 0x4ade80, false);

  buildRibbon(-7.2, 7.2, 0.00, 0x475569, false);
  buildRibbon(-5.2, 5.2, 0.015, 0x334155, true);
  buildRibbon(-5.05, -4.85, 0.025, 0xf8fafc, false);
  buildRibbon(4.85, 5.05, 0.025, 0xf8fafc, false);
  buildRibbon(-0.14, 0.14, 0.025, 0xfacc15, false);

  // ==================== PROTEÇÃO CONTRA ÁRVORES DENTRO DE CONSTRUÇÕES / TERREIRO ====================
  function isBlockedForTree(x, z) {
    // Rodovia e acostamento
    if (z > -8.6 && z < 8.6) return true;
    // Área da garagem e pátio imediato
    if (x >= shedX - shedW / 2 - 1.2 && x <= shedX + shedW / 2 + 1.2 && z >= shedZ - shedD / 2 - 1.2 && z <= shedZ + shedD / 2 + 1.5) {
      return true;
    }
    // Área da casa da fazenda
    if (x >= -15.5 && x <= -1.5 && z >= -20.5 && z <= -11.5) return true;
    // Terreiro de terra na frente da casa e garagem
    if (x >= -16 && x <= 16 && z >= -13.5 && z <= -7.2) return true;
    return false;
  }

  // ==================== ÁRVORES (PINHEIROS E ARREDONDADAS) + MONTANHAS ====================
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b3e26 });
  const foliageDarkMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
  const foliageBrightMat = new THREE.MeshLambertMaterial({ color: 0x22c55e });
  const roundLeafA = new THREE.MeshLambertMaterial({ color: 0x16a34a });
  const roundLeafB = new THREE.MeshLambertMaterial({ color: 0x22c55e });

  function addPineTree(x, z, scale = 1, withCollider = true) {
    if (isBlockedForTree(x, z)) return;
    const baseY = G.getTerrainHeight(x, z);
    const tree = new THREE.Group();
    tree.position.set(x, baseY, z);
    tree.scale.setScalar(scale);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.8, 8), trunkMat);
    trunk.position.y = 0.9;
    trunk.castShadow = true;
    tree.add(trunk);

    const crown1 = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.2, 8), foliageDarkMat);
    crown1.position.y = 2.5;
    crown1.castShadow = true;
    tree.add(crown1);

    const crown2 = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.9, 8), foliageBrightMat);
    crown2.position.y = 3.7;
    crown2.castShadow = true;
    tree.add(crown2);

    scene.add(tree);
    if (withCollider) {
      G.colliders.push({
        minX: x - 0.35 * scale,
        maxX: x + 0.35 * scale,
        minZ: z - 0.35 * scale,
        maxZ: z + 0.35 * scale
      });
    }
  }

  function addRoundTree(x, z, scale = 1, withCollider = false) {
    if (isBlockedForTree(x, z)) return;
    const baseY = G.getTerrainHeight(x, z);
    const tree = new THREE.Group();
    tree.position.set(x, baseY, z);
    tree.scale.setScalar(scale);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 1.9, 8), trunkMat);
    trunk.position.y = 0.95;
    trunk.castShadow = true;
    tree.add(trunk);

    const mainCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), roundLeafA);
    mainCrown.position.set(0, 2.55, 0);
    mainCrown.scale.set(1.1, 0.92, 1.05);
    mainCrown.castShadow = true;
    tree.add(mainCrown);

    const sideCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), roundLeafB);
    sideCrown.position.set(0.55, 2.25, 0.35);
    sideCrown.scale.set(0.95, 0.85, 0.95);
    sideCrown.castShadow = true;
    tree.add(sideCrown);

    scene.add(tree);
    if (withCollider) {
      G.colliders.push({
        minX: x - 0.35 * scale,
        maxX: x + 0.35 * scale,
        minZ: z - 0.35 * scale,
        maxZ: z + 0.35 * scale
      });
    }
  }

  // Árvores nas laterais da fazenda e ao longo de toda a rodovia até perto da cidade
  addRoundTree(-18.5, -15.5, 1.15, true);
  addRoundTree(19.5, -16.0, 1.2, true);
  addPineTree(25.0, -14.5, 1.05, true);

  for (let tx = 26; tx >= -4220; tx -= 26) {
    const idx = Math.abs(Math.round(tx / 26));
    const zNorth = -11.5 - (idx % 3) * 3.5;
    const zSouth = 11.5 + ((idx + 1) % 3) * 3.5;
    const scN = 0.95 + (idx % 4) * 0.14;
    const scS = 0.95 + ((idx + 2) % 4) * 0.14;

    if (idx % 2 === 0) {
      addRoundTree(tx, zNorth, scN, false);
      addPineTree(tx - 10, zSouth, scS, false);
    } else {
      addPineTree(tx, zNorth, scN, false);
      addRoundTree(tx - 10, zSouth, scS, false);
    }
  }

  // Montanhas ao longo do trajeto da rodovia e no horizonte da serra
  const mtnDarkMat = new THREE.MeshLambertMaterial({ color: 0x2f6f4e });
  const mtnMidMat = new THREE.MeshLambertMaterial({ color: 0x3b8262 });
  const mtnRidgeMat = new THREE.MeshLambertMaterial({ color: 0x4d7c6f });

  function addMountain(x, z, radius, height, mat) {
    const baseY = G.getTerrainHeight(x, z);
    const mtn = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 7), mat);
    mtn.position.set(x, baseY + height * 0.36, z);
    mtn.rotation.y = (Math.abs(x) * 0.17) % (Math.PI * 2);
    scene.add(mtn);
  }

  for (let mx = -140; mx >= -4350; mx -= 190) {
    const mIdx = Math.abs(Math.round(mx / 190));
    addMountain(mx, -68 - (mIdx % 3) * 28, 52 + (mIdx % 3) * 14, 34 + (mIdx % 4) * 10, mIdx % 2 === 0 ? mtnDarkMat : mtnMidMat);
    addMountain(mx - 65, 72 + ((mIdx + 1) % 3) * 28, 56 + ((mIdx + 1) % 3) * 14, 36 + ((mIdx + 2) % 4) * 10, mIdx % 2 === 0 ? mtnMidMat : mtnRidgeMat);
  }

  // ==================== FAZENDA DO BARÃO 76 (RECUADA COM TERREIRO NA FRENTE) ====================
  // Terreiro amplo de terra na frente da casa e da garagem (entre Z = -18.5 e Z = -7.2)
  addBox(48, 0.04, 11.4, 0xd6a86c, 4, 0.005, -12.9, 0, 0, 0, false, true, false);

  // Casa da Fazenda recuada ao lado esquerdo do galpão
  addBox(10, 4.2, 8.5, 0xd9f99d, -8.5, 2.1, -15.2, 0, 0, 0, true, true, true);
  addBox(11.2, 0.35, 9.5, 0x78350f, -8.5, 4.35, -15.2, 0, 0, 0, true, true, false);
  addBox(10.8, 0.35, 9.2, 0xe2e8f0, -8.5, 0.18, -15.2, 0, 0, 0, false, true, false);

  // ==================== GALPÃO / GARAGEM COM TELHADO INCLINADO (UMA ÁGUA) ====================
  const wallColor = 0x4ade80;
  const woodColor = 0x78350f;
  const tileRed = 0xb91c1c;
  const tileHighlight = 0xdc2626;

  addBox(shedW, 0.04, shedD, 0xe2e8f0, shedX, 0.02, shedZ, 0, 0, 0, false, true, false);
  addBox(shedW, hBack, 0.28, wallColor, shedX, hBack / 2, shedZ - shedD / 2 + 0.14, 0, 0, 0, true, true, true);

  function buildSlopedSideWall(posX) {
    const shape = new THREE.Shape();
    const halfD = shedD / 2;
    shape.moveTo(-halfD, 0);
    shape.lineTo(halfD, 0);
    shape.lineTo(halfD, hBack);
    shape.lineTo(-halfD, hFront);
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, { depth: 0.28, bevelEnabled: false });
    const mesh = new THREE.Mesh(extrude, new THREE.MeshLambertMaterial({ color: wallColor }));
    mesh.rotation.y = Math.PI / 2;
    mesh.position.set(posX - 0.14, 0, shedZ);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    G.colliders.push({
      minX: posX - 0.22,
      maxX: posX + 0.22,
      minZ: shedZ - halfD,
      maxZ: shedZ + halfD
    });
  }
  buildSlopedSideWall(shedX - shedW / 2 + 0.14);
  buildSlopedSideWall(shedX + shedW / 2 - 0.14);

  const pillarXs = [shedX - 7.1, shedX - 2.3, shedX + 2.4, shedX + 7.1];
  for (let i = 0; i < pillarXs.length; i++) {
    addBox(0.32, hFront, 0.32, woodColor, pillarXs[i], hFront / 2, shedZ + shedD / 2 - 0.22, 0, 0, 0, true, true, true);
  }

  const roofGroup = new THREE.Group();
  const rise = hBack - hFront;
  const roofSlopeAngle = Math.atan2(rise, shedD);
  const roofLength = Math.hypot(shedD + 1.1, rise);
  const roofWidth = shedW + 1.0;

  roofGroup.position.set(shedX, (hFront + hBack) / 2 + 0.08, shedZ);
  roofGroup.rotation.x = roofSlopeAngle;

  const deckMesh = new THREE.Mesh(
    new THREE.BoxGeometry(roofWidth, 0.14, roofLength),
    new THREE.MeshLambertMaterial({ color: woodColor })
  );
  roofGroup.add(deckMesh);

  for (let r = -6; r <= 6; r++) {
    const rafter = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.16, roofLength - 0.1),
      new THREE.MeshLambertMaterial({ color: 0x5c2809 })
    );
    rafter.position.set(r * 1.18, -0.10, 0);
    roofGroup.add(rafter);
  }

  const tileGeo = new THREE.CylinderGeometry(0.16, 0.19, roofLength, 8, 1, false, 0, Math.PI);
  tileGeo.rotateX(Math.PI / 2);
  const tileMatA = new THREE.MeshLambertMaterial({ color: tileRed });
  const tileMatB = new THREE.MeshLambertMaterial({ color: tileHighlight });

  const cols = Math.floor(roofWidth / 0.32);
  for (let c = 0; c < cols; c++) {
    const tx = -roofWidth / 2 + 0.16 + c * 0.32;
    const tile = new THREE.Mesh(tileGeo, c % 2 === 0 ? tileMatA : tileMatB);
    tile.position.set(tx, 0.07, 0);
    roofGroup.add(tile);
  }

  const ridgeCap = new THREE.Mesh(
    new THREE.BoxGeometry(roofWidth + 0.08, 0.22, 0.32),
    new THREE.MeshLambertMaterial({ color: 0x991b1b })
  );
  ridgeCap.position.set(0, 0.16, -roofLength / 2 + 0.12);
  roofGroup.add(ridgeCap);

  scene.add(roofGroup);

  // Bancada de madeira encostada na parede do fundo do galpão
  addBox(benchW, 0.12, benchD, 0xc2410c, benchX, 0.90, benchZ, 0, 0, 0, true, true, true);
  addBox(0.16, 0.88, 0.16, 0x7c2d12, benchX - 2.2, 0.44, benchZ - 0.4, 0, 0, 0, true, true, false);
  addBox(0.16, 0.88, 0.16, 0x7c2d12, benchX + 2.2, 0.44, benchZ - 0.4, 0, 0, 0, true, true, false);
  addBox(0.16, 0.88, 0.16, 0x7c2d12, benchX - 2.2, 0.44, benchZ + 0.4, 0, 0, 0, true, true, false);
  addBox(0.16, 0.88, 0.16, 0x7c2d12, benchX + 2.2, 0.44, benchZ + 0.4, 0, 0, 0, true, true, false);
  addBox(4.5, 0.08, 0.85, 0x9a3412, benchX, 0.32, benchZ, 0, 0, 0, false, true, false);

  // ==================== MOTO RESERVA TITAN 99 (AZUL-ARROXEADA, JÁ MONTADA NA GARAGEM) ====================
  const motoGroup = new THREE.Group();
  const motoX = shedX + 4.8;
  const motoZ = shedZ + 1.4;
  motoGroup.position.set(motoX, 0.02, motoZ);
  motoGroup.rotation.y = -0.35;

  const titanBluePurple = new THREE.MeshLambertMaterial({ color: 0x3b28cc });
  const motoBlack = new THREE.MeshLambertMaterial({ color: 0x111827 });
  const motoChrome = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
  const motoSeatMat = new THREE.MeshLambertMaterial({ color: 0x1e1b4b });
  const motoHeadlampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  // Rodas finas aro 18 com pneus pretos e cubos/aros cromados
  [-0.66, 0.66].forEach((wz) => {
    const wPivot = new THREE.Group();
    wPivot.position.set(0, 0.31, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.09, 18), motoBlack);
    tire.rotation.z = Math.PI / 2;
    wPivot.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.095, 16), motoChrome);
    rim.rotation.z = Math.PI / 2;
    wPivot.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.11, 12), motoBlack);
    hub.rotation.z = Math.PI / 2;
    wPivot.add(hub);
    motoGroup.add(wPivot);
  });

  // Quadro, motor monocilíndrico e escapamento lateral cromado
  const frameBar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.24, 0.85), motoBlack);
  frameBar.position.set(0, 0.56, 0.02);
  frameBar.rotation.x = 0.25;
  motoGroup.add(frameBar);

  const engineCase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.26), new THREE.MeshLambertMaterial({ color: 0x64748b }));
  engineCase.position.set(0, 0.42, 0.10);
  motoGroup.add(engineCase);

  const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.92, 10), motoChrome);
  exhaustPipe.rotation.x = Math.PI / 2 - 0.08;
  exhaustPipe.position.set(-0.13, 0.36, -0.22);
  motoGroup.add(exhaustPipe);

  // Tanque quadradão clássico da Titan 99 em azul puxado para o roxo
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.46), titanBluePurple);
  tank.position.set(0, 0.76, 0.18);
  motoGroup.add(tank);

  const tankCap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), motoChrome);
  tankCap.position.set(0, 0.86, 0.22);
  motoGroup.add(tankCap);

  // Banco reto e rabeta quadrada azul-arroxeada + lanterna traseira
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.10, 0.52), motoSeatMat);
  seat.position.set(0, 0.72, -0.28);
  motoGroup.add(seat);

  const rearTail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.26), titanBluePurple);
  rearTail.position.set(0, 0.73, -0.60);
  motoGroup.add(rearTail);

  const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.04), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
  tailLamp.position.set(0, 0.74, -0.74);
  motoGroup.add(tailLamp);

  // Carenagem/farol quadrado frontal e guidão cromado
  const frontMask = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.14), titanBluePurple);
  frontMask.position.set(0, 0.88, 0.52);
  frontMask.rotation.x = -0.25;
  motoGroup.add(frontMask);

  const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.05), motoHeadlampMat);
  headlight.position.set(0, 0.89, 0.59);
  headlight.rotation.x = -0.25;
  motoGroup.add(headlight);

  const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.024, 0.024), motoChrome);
  handlebar.position.set(0, 0.96, 0.42);
  motoGroup.add(handlebar);

  // Hitbox para pilotar ou abastecer a Titan 99
  const motoHit = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.05, 1.55), new THREE.MeshBasicMaterial({ visible: false }));
  motoHit.position.set(0, 0.55, 0);
  motoHit.userData = {
    action: 'titanMoto',
    label: 'Titan 99 (Pilotar / Abastecer)'
  };
  motoGroup.add(motoHit);
  G.interactables.push(motoHit);

  scene.add(motoGroup);
  G.motoGroup = motoGroup;
  G.colliders.push({
    minX: motoX - 0.45,
    maxX: motoX + 0.45,
    minZ: motoZ - 0.85,
    maxZ: motoZ + 0.85
  });

  // ==================== PORTAL E CIDADE HAPPY CITY (48m DE ALTITUDE) ====================
  const cityY = 48.0;

  addBox(360, 0.12, 360, 0x4ade80, -4450, cityY - 0.04, 0, 0, 0, 0, false, true, false);
  addBox(340, 0.05, 16, 0x334155, -4450, cityY + 0.015, 0, 0, 0, 0, false, true, false);

  addBox(1.4, 7.2, 1.4, 0x9a3412, -4270, cityY + 3.6, -8.5, 0, 0, 0, true, true, true);
  addBox(1.4, 7.2, 1.4, 0x9a3412, -4270, cityY + 3.6, 8.5, 0, 0, 0, true, true, true);
  addBox(2.2, 2.2, 19.5, 0x15803d, -4270, cityY + 7.4, 0, 0, 0, 0, true, true, false);

  const signCv = document.createElement('canvas');
  signCv.width = 512;
  signCv.height = 128;
  const sCtx = signCv.getContext('2d');
  sCtx.fillStyle = '#14532d';
  sCtx.fillRect(0, 0, 512, 128);
  sCtx.strokeStyle = '#facc15';
  sCtx.lineWidth = 8;
  sCtx.strokeRect(6, 6, 500, 116);
  sCtx.fillStyle = '#facc15';
  sCtx.font = 'bold 54px sans-serif';
  sCtx.textAlign = 'center';
  sCtx.fillText('HAPPY CITY', 256, 82);
  const signMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(signCv) });
  const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.8), signMat);
  signPlane.position.set(-4268.8, cityY + 7.4, 0);
  signPlane.rotation.y = Math.PI / 2;
  scene.add(signPlane);

  // ==================== POSTO HAPPY CITY + BOMBAS DETALHADAS ====================
  const stX = -4340;
  const stZ = -18;

  addBox(34, 0.08, 22, 0xcbd5e1, stX, cityY + 0.03, stZ, 0, 0, 0, false, true, false);
  addBox(12, 4.6, 8, 0xa3a368, stX - 7, cityY + 2.3, stZ - 6, 0, 0, 0, true, true, true);
  addBox(13, 0.5, 9, 0x15803d, stX - 7, cityY + 4.85, stZ - 6, 0, 0, 0, true, true, false);
  addBox(16, 0.9, 10, 0x14532d, stX + 4, cityY + 5.6, stZ + 2, 0, 0, 0, true, true, false);
  addBox(16.4, 0.8, 10.4, 0xeab308, stX + 4, cityY + 6.45, stZ + 2, 0, 0, 0, true, true, false);
  addBox(0.7, 5.6, 0.7, 0x475569, stX - 2, cityY + 2.8, stZ + 2, 0, 0, 0, true, true, true);
  addBox(0.7, 5.6, 0.7, 0x475569, stX + 10, cityY + 2.8, stZ + 2, 0, 0, 0, true, true, true);

  function createFuelPump(id, label, pricePerLiter, accentColor, px, pz) {
    const pg = new THREE.Group();
    pg.position.set(px, cityY + 0.07, pz);
    pg.id = id;
    pg.label = label;
    pg.pricePerLiter = pricePerLiter;
    pg.litersDispensed = 0;
    pg.totalCost = 0;

    const metalTrim = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    const darkFrame = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const accentMat = new THREE.MeshLambertMaterial({ color: accentColor });

    // Ilha de proteção com faixa lateral
    const island = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 1.5), new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
    island.position.y = 0.08;
    pg.add(island);

    const islandStripe = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.05, 1.54), accentMat);
    islandStripe.position.y = 0.14;
    pg.add(islandStripe);

    // Base inferior, faixa decorativa e coluna lateral de suporte do bico
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.12, 0.64), accentMat);
    lowerBody.position.y = 0.72;
    pg.add(lowerBody);

    const midBand = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.10, 0.68), metalTrim);
    midBand.position.y = 1.24;
    pg.add(midBand);

    const sideHolsterColumn = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 0.34), darkFrame);
    sideHolsterColumn.position.set(0.54, 1.15, 0);
    pg.add(sideHolsterColumn);

    const holsterBracket = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 0.18), accentMat);
    holsterBracket.position.set(0.62, 1.25, 0);
    pg.add(holsterBracket);

    // Corpo superior do computador de abastecimento + moldura e botões físicos
    const upperBody = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.84, 0.68), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
    upperBody.position.y = 1.74;
    pg.add(upperBody);

    [-0.22, 0, 0.22].forEach((bx) => {
      const btn = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.05, 0.04), accentMat);
      btn.position.set(bx, 1.38, 0.35);
      pg.add(btn);
    });

    const capTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.28, 0.76), new THREE.MeshLambertMaterial({ color: 0xeab308 }));
    capTop.position.y = 2.30;
    pg.add(capTop);

    const scrCv = document.createElement('canvas');
    scrCv.width = 256;
    scrCv.height = 256;
    const scrCtx = scrCv.getContext('2d');
    const scrTex = new THREE.CanvasTexture(scrCv);
    const scrMat = new THREE.MeshBasicMaterial({ map: scrTex });

    pg.updatePumpScreen = function (liters, cost, active) {
      scrCtx.fillStyle = '#071324';
      scrCtx.fillRect(0, 0, 256, 256);
      scrCtx.strokeStyle = active ? '#4ade80' : '#38bdf8';
      scrCtx.lineWidth = 8;
      scrCtx.strokeRect(4, 4, 248, 248);

      scrCtx.fillStyle = '#facc15';
      scrCtx.font = 'bold 26px sans-serif';
      scrCtx.textAlign = 'center';
      scrCtx.fillText(label, 128, 42);

      scrCtx.fillStyle = '#ffffff';
      scrCtx.font = 'bold 40px monospace';
      scrCtx.fillText(`R$ ${cost.toFixed(2)}`, 128, 106);

      scrCtx.fillStyle = '#4ade80';
      scrCtx.font = 'bold 34px monospace';
      scrCtx.fillText(`${liters.toFixed(2)} L`, 128, 160);

      scrCtx.fillStyle = '#cbd5e1';
      scrCtx.font = '22px sans-serif';
      scrCtx.fillText(`R$ ${pricePerLiter.toFixed(2)} / L`, 128, 214);
      scrTex.needsUpdate = true;
    };
    pg.updatePumpScreen(0, 0, false);

    const scrFront = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.66), scrMat);
    scrFront.position.set(0, 1.76, 0.35);
    pg.add(scrFront);

    const scrBack = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.66), scrMat);
    scrBack.position.set(0, 1.76, -0.35);
    scrBack.rotation.y = Math.PI;
    pg.add(scrBack);

    // Bico de abastecimento detalhado com gatilho e proteção
    const nozzleGroup = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.14), accentMat);
    nozzleGroup.add(handle);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.04), darkFrame);
    guard.position.set(0, 0.04, 0.08);
    nozzleGroup.add(guard);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.26, 10), new THREE.MeshLambertMaterial({ color: 0xcbd5e1 }));
    spout.position.set(0, 0.14, 0.14);
    spout.rotation.x = 0.88;
    nozzleGroup.add(spout);

    pg.restPos = new THREE.Vector3(px + 0.64, cityY + 1.25, pz);
    nozzleGroup.position.copy(pg.restPos);
    scene.add(nozzleGroup);
    pg.nozzleGroup = nozzleGroup;

    const hoseMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1, 8),
      new THREE.MeshLambertMaterial({ color: 0x0f172a })
    );
    scene.add(hoseMesh);
    pg.hoseMesh = hoseMesh;

    pg.syncHose = function () {
      const anchor = new THREE.Vector3(px + 0.56, cityY + 0.62, pz);
      const tip = nozzleGroup.position.clone();
      const mid = anchor.clone().add(tip).multiplyScalar(0.5);
      hoseMesh.position.copy(mid);
      hoseMesh.scale.set(1, Math.max(0.1, anchor.distanceTo(tip)), 1);
      hoseMesh.lookAt(tip);
      hoseMesh.rotateX(Math.PI / 2);
    };
    pg.syncHose();

    pg.traverse((ch) => {
      if (ch.isMesh) {
        ch.userData = { action: 'pumpNozzle', pump: pg, label: `Pegar bico: ${label}` };
        G.interactables.push(ch);
      }
    });

    scene.add(pg);
    G.fuelPumps.push(pg);
    G.colliders.push({ minX: px - 1.25, maxX: px + 1.25, minZ: pz - 0.75, maxZ: pz + 0.75 });
  }

  createFuelPump('gasoline', 'GASOLINA', 6.45, 0x16a34a, stX + 2.5, stZ + 2);
  createFuelPump('diesel', 'DIESEL S10', 6.15, 0xdc2626, stX + 6.5, stZ + 2);

  // ==================== QUARTEIRÕES DE HAPPY CITY ====================
  const cityBuildings = [
    { name: 'Prédio Lote 01 (Norte)', x: -4390, z: -22, w: 14, h: 9, d: 12, color: 0x94a3b8 },
    { name: 'Prédio Lote 02 (Norte)', x: -4418, z: -22, w: 16, h: 12, d: 12, color: 0xcbd5e1 },
    { name: 'Prédio Lote 03 (Norte)', x: -4448, z: -22, w: 18, h: 8, d: 12, color: 0xfde047 },
    { name: 'Prédio Lote 04 (Norte)', x: -4480, z: -22, w: 15, h: 14, d: 12, color: 0x60a5fa },
    { name: 'Prédio Lote 05 (Sul)',   x: -4350, z: 22,  w: 16, h: 10, d: 12, color: 0xf87171 },
    { name: 'Prédio Lote 06 (Sul)',   x: -4382, z: 22,  w: 18, h: 8,  d: 12, color: 0x4ade80 },
    { name: 'Prédio Lote 07 (Sul)',   x: -4416, z: 22,  w: 15, h: 13, d: 12, color: 0xe2e8f0 },
    { name: 'Prédio Lote 08 (Sul)',   x: -4450, z: 22,  w: 20, h: 9,  d: 12, color: 0xfb923c },
    { name: 'Prédio Lote 09 (Sul)',   x: -4485, z: 22,  w: 16, h: 11, d: 12, color: 0xa78bfa }
  ];

  for (let b = 0; b < cityBuildings.length; b++) {
    const cb = cityBuildings[b];
    const bMesh = addBox(cb.w, cb.h, cb.d, cb.color, cb.x, cityY + cb.h / 2, cb.z, 0, 0, 0, true, true, true);
    bMesh.userData = {
      devLabel: `${cb.name} [X:${cb.x}, Z:${cb.z}, L:${cb.w}m]`
    };
    G.interactables.push(bMesh);
  }
};
