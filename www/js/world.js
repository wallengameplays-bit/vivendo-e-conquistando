window.buildWorld = function (scene) {
  const G = window.Game;
  G.colliders = [];
  G.fuelPumps = [];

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

  // ==================== CURVA DE ALTURA CONTÍNUA E SUAVE DA ESTRADA (ZERO DEGRAUS) ====================
  // Fazenda plana (X > -120) -> Serra ondulada suave (-120 a -4250) -> Planalto Happy City (X < -4250)
  G.getTerrainHeight = function (x, z) {
    if (x >= -120) return 0;
    if (x <= -4250) return 42.0;

    const span = -4250 - (-120); // -4130m
    const t = Math.max(0, Math.min(1, (x - (-120)) / span)); // 0 na fazenda -> 1 em Happy City

    // Subida principal em S suave (smoothstep) de 0m até 42m
    const baseClimb = 42.0 * (t * t * (3 - 2 * t));

    // Envelope que zera as ondulações nas extremidades (fazenda e entrada da cidade)
    const waveEnv = Math.sin(t * Math.PI);
    const hills =
      Math.sin(t * Math.PI * 10) * 3.8 * waveEnv +
      Math.sin(t * Math.PI * 22) * 1.4 * waveEnv;

    return baseClimb + hills;
  };

  // ==================== TERRENO E RODOVIA ONDULADA EM MALHA CONTÍNUA ====================
  const roadStartX = 40;
  const roadEndX = -4650;
  const stepX = 6; // A cada 6 metros um segmento perfeitamente soldado ao anterior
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

  // Gramado infinito acompanhando toda a extensão e ondulação da pista
  buildRibbon(-360, -7.2, -0.04, 0x4ade80, false);
  buildRibbon(7.2, 360, -0.04, 0x4ade80, false);

  // Acostamento + Asfalto + Faixas contínuas soldadas na pista
  buildRibbon(-7.2, 7.2, 0.00, 0x475569, false);   // Acostamento cinza
  buildRibbon(-5.2, 5.2, 0.015, 0x334155, true);   // Pista asfáltica
  buildRibbon(-5.05, -4.85, 0.025, 0xf8fafc, false); // Faixa branca esquerda
  buildRibbon(4.85, 5.05, 0.025, 0xf8fafc, false);   // Faixa branca direita
  buildRibbon(-0.14, 0.14, 0.025, 0xfacc15, false);  // Faixa central amarela

  // ==================== FAZENDA DO BARÃO 76 ====================
  // Pátio de areia batida ao redor do galpão e da casa
  addBox(46, 0.06, 38, 0xfef3c7, 0, 0.01, -18, 0, 0, 0, false, true, false);

  // Casa da Fazenda
  addBox(10, 4.2, 8.5, 0xd9f99d, -12, 2.1, -16, 0, 0, 0, true, true, true);
  addBox(11.2, 0.35, 9.5, 0x78350f, -12, 4.35, -16, 0, 0, 0, true, true, false);
  addBox(10.8, 0.35, 9.2, 0xe2e8f0, -12, 0.18, -16, 0, 0, 0, false, true, false);

  // ==================== GALPÃO / GARAGEM COM TELHADO INCLINADO (UMA ÁGUA) EM TELHA CERÂMICA ====================
  const shedX = 2.0;
  const shedZ = -21.0;
  const shedW = 13.0;
  const shedD = 8.4;
  const hFront = 3.7; // Frente aberta voltada para o pátio (+Z)
  const hBack = 5.1;  // Fundo elevado (+1.4m de caimento de uma água!)
  const wallColor = 0x4ade80;
  const woodColor = 0x78350f;
  const tileRed = 0xb91c1c;
  const tileHighlight = 0xdc2626;

  // Piso de concreto da oficina
  addBox(shedW, 0.14, shedD, 0xe2e8f0, shedX, 0.07, shedZ, 0, 0, 0, false, true, false);

  // Parede do fundo (elevada até hBack = 5.1m)
  addBox(shedW, hBack, 0.28, wallColor, shedX, hBack / 2, shedZ - shedD / 2 + 0.14, 0, 0, 0, true, true, true);

  // Paredes laterais trapezoidais (acompanhando exatamente a inclinação do telhado de uma água!)
  function buildSlopedSideWall(posX) {
    const shape = new THREE.Shape();
    const halfD = shedD / 2;
    shape.moveTo(-halfD, 0);
    shape.lineTo(halfD, 0);
    shape.lineTo(halfD, hFront);
    shape.lineTo(-halfD, hBack);
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, { depth: 0.28, bevelEnabled: false });
    const mesh = new THREE.Mesh(extrude, new THREE.MeshLambertMaterial({ color: wallColor }));
    // Rotaciona para alinhar Z com profundidade e X com espessura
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

  // 4 Pilares frontais de madeira
  const pillarXs = [shedX - 6.2, shedX - 2.1, shedX + 2.1, shedX + 6.2];
  for (let i = 0; i < pillarXs.length; i++) {
    addBox(0.32, hFront, 0.32, woodColor, pillarXs[i], hFront / 2, shedZ + shedD / 2 - 0.22, 0, 0, 0, true, true, true);
  }

  // Telhado inclinado de uma água com telhas de cerâmica vermelha onduladas
  const roofGroup = new THREE.Group();
  const rise = hBack - hFront;
  const roofSlopeAngle = Math.atan2(rise, shedD);
  const roofLength = Math.hypot(shedD + 1.1, rise);
  const roofWidth = shedW + 1.0;

  roofGroup.position.set(shedX, (hFront + hBack) / 2 + 0.08, shedZ);
  roofGroup.rotation.x = roofSlopeAngle; // Mais alto no fundo (-Z), caimento para frente (+Z)

  // Forro/madeiramento inferior e caibros
  const deckMesh = new THREE.Mesh(
    new THREE.BoxGeometry(roofWidth, 0.14, roofLength),
    new THREE.MeshLambertMaterial({ color: woodColor })
  );
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  roofGroup.add(deckMesh);

  for (let r = -5; r <= 5; r++) {
    const rafter = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.16, roofLength - 0.1),
      new THREE.MeshLambertMaterial({ color: 0x5c2809 })
    );
    rafter.position.set(r * 1.25, -0.10, 0);
    roofGroup.add(rafter);
  }

  // Fileiras de telhas cerâmicas vermelhas (efeito colonial ondulado)
  const tileGeo = new THREE.CylinderGeometry(0.16, 0.19, roofLength, 8, 1, false, 0, Math.PI);
  tileGeo.rotateX(Math.PI / 2);
  const tileMatA = new THREE.MeshLambertMaterial({ color: tileRed });
  const tileMatB = new THREE.MeshLambertMaterial({ color: tileHighlight });

  const cols = Math.floor(roofWidth / 0.32);
  for (let c = 0; c < cols; c++) {
    const tx = -roofWidth / 2 + 0.16 + c * 0.32;
    const tile = new THREE.Mesh(tileGeo, c % 2 === 0 ? tileMatA : tileMatB);
    tile.position.set(tx, 0.07, 0);
    tile.castShadow = true;
    tile.receiveShadow = true;
    roofGroup.add(tile);
  }

  // Cumeeira / rufo cerâmico na borda elevada traseira
  const ridgeCap = new THREE.Mesh(
    new THREE.BoxGeometry(roofWidth + 0.08, 0.22, 0.32),
    new THREE.MeshLambertMaterial({ color: 0x991b1b })
  );
  ridgeCap.position.set(0, 0.16, -roofLength / 2 + 0.12);
  roofGroup.add(ridgeCap);

  scene.add(roofGroup);

  // ==================== BANCADA DE FERRAMENTAS E RECIPIENTES DETALHADOS ====================
  const benchX = 4.6;
  const benchZ = -23.6;
  addBox(4.8, 0.12, 1.05, 0xc2410c, benchX, 0.92, benchZ, 0, 0, 0, true, true, true);
  addBox(0.16, 0.90, 0.16, 0x7c2d12, benchX - 2.2, 0.45, benchZ - 0.4, 0, 0, 0, true, true, false);
  addBox(0.16, 0.90, 0.16, 0x7c2d12, benchX + 2.2, 0.45, benchZ - 0.4, 0, 0, 0, true, true, false);
  addBox(0.16, 0.90, 0.16, 0x7c2d12, benchX - 2.2, 0.45, benchZ + 0.4, 0, 0, 0, true, true, false);
  addBox(0.16, 0.90, 0.16, 0x7c2d12, benchX + 2.2, 0.45, benchZ + 0.4, 0, 0, 0, true, true, false);
  addBox(4.5, 0.08, 0.85, 0x9a3412, benchX, 0.34, benchZ, 0, 0, 0, false, true, false);

  // Helper para criar textura de rótulo nítida via Canvas
  function makeLabelTexture(bgHex, stripeHex, titleText, subText) {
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
    const tex = new THREE.CanvasTexture(cv);
    return new THREE.MeshBasicMaterial({ map: tex });
  }

  function registerInteractableGroup(group, userData) {
    group.traverse((child) => {
      if (child.isMesh) {
        child.userData = userData;
        G.interactables.push(child);
      }
    });
  }

  G.fluidMeshes = {};

  // 1. GALÃO DE ADITIVO / ARREFECIMENTO (VERDE — garrafa cilíndrica com ombro cônico e rótulo)
  const coolantGroup = new THREE.Group();
  const cBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.088, 0.22, 16),
    new THREE.MeshLambertMaterial({ color: 0x16a34a })
  );
  cBody.position.y = 0.11;
  coolantGroup.add(cBody);

  const cShoulder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.085, 0.065, 16),
    new THREE.MeshLambertMaterial({ color: 0x16a34a })
  );
  cShoulder.position.y = 0.252;
  coolantGroup.add(cShoulder);

  const cCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.034, 0.032, 14),
    new THREE.MeshLambertMaterial({ color: 0xfacc15 })
  );
  cCap.position.y = 0.298;
  coolantGroup.add(cCap);

  const cLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.087, 0.087, 0.11, 16, 1, true, -0.9, 1.8),
    makeLabelTexture('#f8fafc', '#15803d', 'ADITIVO', 'RADIADOR')
  );
  cLabel.position.y = 0.115;
  coolantGroup.add(cLabel);

  coolantGroup.position.set(benchX - 0.55, 0.98, benchZ);
  scene.add(coolantGroup);
  G.fluidMeshes.coolantBottle = coolantGroup;
  registerInteractableGroup(coolantGroup, { action: 'pickupFluid', fluid: 'coolantBottle', label: 'Pegar Aditivo do Radiador' });

  // 2. FRASCO DE ÓLEO DO MOTOR 1L (AMARELO — corpo anatômico chanfrado + alça lateral vazada + bico no canto)
  const oilGroup = new THREE.Group();
  const oilMat = new THREE.MeshLambertMaterial({ color: 0xeab308 });
  const oBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.17, 0.085), oilMat);
  oBase.position.y = 0.085;
  oilGroup.add(oBase);

  // Ombro inclinado em direção ao bico esquerdo
  const oTop = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.082), oilMat);
  oTop.position.set(-0.02, 0.20, 0);
  oTop.rotation.z = -0.25;
  oilGroup.add(oTop);

  // Alça lateral (coluna externa + barra superior criando vão real)
  const oHandleSide = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.11, 0.035), oilMat);
  oHandleSide.position.set(0.068, 0.175, 0);
  oilGroup.add(oHandleSide);
  const oHandleTop = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.022, 0.035), oilMat);
  oHandleTop.position.set(0.045, 0.225, 0);
  oilGroup.add(oHandleTop);

  // Gargalo e tampa vermelha no canto
  const oNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.03, 12), oilMat);
  oNeck.position.set(-0.042, 0.245, 0);
  oilGroup.add(oNeck);
  const oCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.024, 12),
    new THREE.MeshLambertMaterial({ color: 0xdc2626 })
  );
  oCap.position.set(-0.042, 0.268, 0);
  oilGroup.add(oCap);

  // Rótulo frontal 20W50
  const oLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.11, 0.12),
    makeLabelTexture('#fef08a', '#dc2626', 'ÓLEO', '20W-50')
  );
  oLabel.position.set(-0.005, 0.09, 0.044);
  oilGroup.add(oLabel);

  oilGroup.position.set(benchX + 0.05, 0.98, benchZ);
  scene.add(oilGroup);
  G.fluidMeshes.oilBottle = oilGroup;
  registerInteractableGroup(oilGroup, { action: 'pickupFluid', fluid: 'oilBottle', label: 'Pegar Óleo do Motor 20W50' });

  // 3. FRASCO DE FLUIDO DE FREIO DOT-4 (AZUL — frasco compacto com ombro cônico e tampa lacrada)
  const brakeGroup = new THREE.Group();
  const brakeMat = new THREE.MeshLambertMaterial({ color: 0x0284c7 });
  const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.06, 0.145, 14), brakeMat);
  bBody.position.y = 0.0725;
  brakeGroup.add(bBody);

  const bShoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.058, 0.045, 14), brakeMat);
  bShoulder.position.y = 0.165;
  brakeGroup.add(bShoulder);

  const bCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.028, 12),
    new THREE.MeshLambertMaterial({ color: 0xf8fafc })
  );
  bCap.position.y = 0.198;
  brakeGroup.add(bCap);

  const bLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.060, 0.060, 0.085, 14, 1, true, -0.9, 1.8),
    makeLabelTexture('#ffffff', '#0369a1', 'DOT 4', 'FREIO')
  );
  bLabel.position.y = 0.075;
  brakeGroup.add(bLabel);

  brakeGroup.position.set(benchX + 0.65, 0.98, benchZ);
  scene.add(brakeGroup);
  G.fluidMeshes.brakeBottle = brakeGroup;
  registerInteractableGroup(brakeGroup, { action: 'pickupFluid', fluid: 'brakeBottle', label: 'Pegar Fluido de Freio DOT-4' });

  // 4. GALÃO DE COMBUSTÍVEL JERRYCAN 20L (VERMELHO — alça superior vazada, vincos em X, bico dosador e tampa)
  const jerryGroup = new THREE.Group();
  const jerryRed = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
  const jerryDarkRed = new THREE.MeshLambertMaterial({ color: 0x991b1b });

  // Corpo principal achatado
  const jBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.18), jerryRed);
  jBody.position.y = 0.17;
  jBody.castShadow = true;
  jerryGroup.add(jBody);

  // Alça superior vazada (3 pilares verticais + travessa superior)
  const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.08, 0.14), jerryRed);
  h1.position.set(-0.11, 0.37, 0);
  jerryGroup.add(h1);
  const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.14), jerryRed);
  h2.position.set(0.0, 0.37, 0);
  jerryGroup.add(h2);
  const h3 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.08, 0.14), jerryRed);
  h3.position.set(0.11, 0.37, 0);
  jerryGroup.add(h3);
  const hTop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.032, 0.15), jerryRed);
  hTop.position.set(0, 0.415, 0);
  jerryGroup.add(hTop);

  // Vincos de reforço em X nas duas faces laterais
  for (let side = -1; side <= 1; side += 2) {
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.015), jerryDarkRed);
    bar1.position.set(0, 0.17, side * 0.092);
    bar1.rotation.z = 0.68;
    jerryGroup.add(bar1);

    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.015), jerryDarkRed);
    bar2.position.set(0, 0.17, side * 0.092);
    bar2.rotation.z = -0.68;
    jerryGroup.add(bar2);
  }

  // Bocal inclinado frontal + Tampa amarela com trava
  const jNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.06, 12), jerryRed);
  jNeck.position.set(0.145, 0.355, 0);
  jNeck.rotation.z = -0.55;
  jerryGroup.add(jNeck);

  const jCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.028, 12),
    new THREE.MeshLambertMaterial({ color: 0xfacc15 })
  );
  jCap.position.set(0.165, 0.382, 0);
  jCap.rotation.z = -0.55;
  jerryGroup.add(jCap);

  // Bico dosador preto acoplado na lateral do galão
  const jSpout = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.022, 0.24, 10),
    new THREE.MeshLambertMaterial({ color: 0x1e293b })
  );
  jSpout.position.set(-0.185, 0.22, 0);
  jSpout.rotation.z = 0.15;
  jerryGroup.add(jSpout);

  jerryGroup.position.set(-3.2, 0.0, -18.5);
  scene.add(jerryGroup);
  G.fluidMeshes.jerrycan = jerryGroup;
  registerInteractableGroup(jerryGroup, { action: 'pickupFluid', fluid: 'jerrycan', label: 'Pegar Galão de Combustível (20L)' });

  // ==================== PORTAL E CIDADE HAPPY CITY (PLANO DE 42m DE ALTITUDE) ====================
  const cityY = 42.0;

  // Planalto da cidade
  addBox(360, 0.12, 360, 0x4ade80, -4450, cityY - 0.04, 0, 0, 0, 0, false, true, false);
  // Avenida principal da cidade
  addBox(340, 0.05, 16, 0x334155, -4450, cityY + 0.015, 0, 0, 0, 0, false, true, false);

  // Portal "HAPPY CITY"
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

  // ==================== POSTO HAPPY CITY ====================
  const stX = -4340;
  const stZ = -18;

  // Pátio de concreto do posto
  addBox(34, 0.08, 22, 0xcbd5e1, stX, cityY + 0.03, stZ, 0, 0, 0, false, true, false);
  // Loja de conveniência do posto
  addBox(12, 4.6, 8, 0xa3a368, stX - 7, cityY + 2.3, stZ - 6, 0, 0, 0, true, true, true);
  addBox(13, 0.5, 9, 0x15803d, stX - 7, cityY + 4.85, stZ - 6, 0, 0, 0, true, true, false);
  // Cobertura das bombas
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

    // Ilha e gabinete da bomba
    const island = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 1.4), new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
    island.position.y = 0.08;
    pg.add(island);

    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.68), new THREE.MeshLambertMaterial({ color: accentColor }));
    lowerBody.position.y = 0.72;
    pg.add(lowerBody);

    const upperBody = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.85, 0.72), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
    upperBody.position.y = 1.72;
    pg.add(upperBody);

    const capTop = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.32, 0.78), new THREE.MeshLambertMaterial({ color: 0xeab308 }));
    capTop.position.y = 2.30;
    pg.add(capTop);

    // Visor digital frente e verso
    const scrCv = document.createElement('canvas');
    scrCv.width = 256;
    scrCv.height = 256;
    const scrCtx = scrCv.getContext('2d');
    const scrTex = new THREE.CanvasTexture(scrCv);
    const scrMat = new THREE.MeshBasicMaterial({ map: scrTex });

    pg.updatePumpScreen = function (liters, cost, active) {
      scrCtx.fillStyle = '#0f172a';
      scrCtx.fillRect(0, 0, 256, 256);
      scrCtx.strokeStyle = active ? '#4ade80' : '#475569';
      scrCtx.lineWidth = 8;
      scrCtx.strokeRect(4, 4, 248, 248);

      scrCtx.fillStyle = '#4ade80';
      scrCtx.font = 'bold 26px sans-serif';
      scrCtx.textAlign = 'center';
      scrCtx.fillText(label, 128, 44);

      scrCtx.fillStyle = '#ffffff';
      scrCtx.font = 'bold 42px monospace';
      scrCtx.fillText(`R$ ${cost.toFixed(2)}`, 128, 108);

      scrCtx.fillStyle = '#38bdf8';
      scrCtx.font = 'bold 34px monospace';
      scrCtx.fillText(`${liters.toFixed(2)} L`, 128, 162);

      scrCtx.fillStyle = '#cbd5e1';
      scrCtx.font = '22px sans-serif';
      scrCtx.fillText(`R$ ${pricePerLiter.toFixed(2)} / L`, 128, 215);
      scrTex.needsUpdate = true;
    };
    pg.updatePumpScreen(0, 0, false);

    const scrFront = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.68), scrMat);
    scrFront.position.set(0, 1.72, 0.37);
    pg.add(scrFront);

    const scrBack = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.68), scrMat);
    scrBack.position.set(0, 1.72, -0.37);
    scrBack.rotation.y = Math.PI;
    pg.add(scrBack);

    // Bico e mangueira
    const nozzleGroup = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.14), new THREE.MeshLambertMaterial({ color: accentColor }));
    nozzleGroup.add(handle);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 10), new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
    spout.position.set(0, 0.14, 0.12);
    spout.rotation.x = 0.85;
    nozzleGroup.add(spout);

    pg.restPos = new THREE.Vector3(px + 0.56, cityY + 1.25, pz);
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
      const anchor = new THREE.Vector3(px + 0.52, cityY + 0.65, pz);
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

  // ==================== QUARTEIRÕES DE HAPPY CITY (IDENTIFICADOS PARA O GPS) ====================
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
