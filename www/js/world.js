window.GameWorld = function (G) {
  const scene = G.scene;

  const mat = (color, rough = 0.85, metal = 0.05) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

  const box = (w, h, d, material, x, y, z, rx = 0, ry = 0, rz = 0, shadow = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    if (shadow) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    scene.add(m);
    return m;
  };

  function makeSignTexture(lines, bg = '#15803d', border = '#facc15', textCol = '#ffffff') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = border;
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, 492, 236);
    ctx.fillStyle = textCol;
    ctx.textAlign = 'center';
    lines.forEach((l, i) => {
      ctx.font = l.font || 'bold 42px sans-serif';
      ctx.fillStyle = l.color || textCol;
      ctx.fillText(l.text, 256, l.y || (95 + i * 65));
    });
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  G.colliders = [];
  function addCollider(x, z, w, d) {
    G.colliders.push({ minX: x - w * 0.5, maxX: x + w * 0.5, minZ: z - d * 0.5, maxZ: z + d * 0.5 });
  }

  // Perfil altimetrico da rodovia (X vai da Fazenda +90 ate Happy City -620)
  // Fazenda: x >= -80 -> y = 0
  // Serra: x de -80 ate -250 -> sobe de 0 ate 48m
  // Portal + Cidade Happy City: x <= -250 -> y = 48m
  G.roadHeightAtX = function (x) {
    if (x >= -80) return 0;
    if (x <= -250) return 48;
    const t = (-80 - x) / 170;
    const smooth = t * t * (3 - 2 * t);
    return smooth * 48;
  };

  // Lombadas na rodovia (coordenadas X)
  G.speedBumps = [28, -42, -310, -455];

  G.getBumpOffsetAt = function (x, z) {
    if (z < 10.6 || z > 21.4) return 0;
    let h = 0;
    for (let i = 0; i < G.speedBumps.length; i++) {
      const dx = Math.abs(x - G.speedBumps[i]);
      const halfWidth = 1.35;
      if (dx < halfWidth) {
        const u = dx / halfWidth;
        h = Math.max(h, Math.cos(u * Math.PI * 0.5) * 0.16);
      }
    }
    return h;
  };

  G.getTerrainHeight = function (x, z) {
    return G.roadHeightAtX(x) + G.getBumpOffsetAt(x, z);
  };

  // ==================== 1. TERRENO BASE E ENCOSTAS DA SERRA ====================
  const grassMat = mat(0x529b36, 0.96, 0.0);
  const hillMat = mat(0x45862c, 0.95, 0.0);
  const rockMat = mat(0x64748b, 0.92, 0.04);
  const dirtMat = mat(0xc8a46e, 0.96, 0.0);
  const asphaltMat = mat(0x28303d, 0.88, 0.05);
  const sidewalkMat = mat(0xcbd5e1, 0.9, 0.02);
  const curbMat = mat(0x94a3b8, 0.88, 0.04);
  const lineYellow = mat(0xfacc15, 0.6, 0.05);
  const lineWhite = mat(0xf8fafc, 0.6, 0.05);

  // Planicie inferior (Fazenda e Posto) - termina antes da subida da serra
  const lowerGround = new THREE.Mesh(new THREE.PlaneGeometry(520, 900), grassMat);
  lowerGround.rotation.x = -Math.PI / 2;
  lowerGround.position.set(180, -0.02, 0);
  lowerGround.receiveShadow = true;
  scene.add(lowerGround);

  // Planalto superior (Happy City) - nivelado em y = 47.92 (abaixo do asfalto em y = 48.0)
  const upperGround = new THREE.Mesh(new THREE.PlaneGeometry(560, 900), grassMat);
  upperGround.rotation.x = -Math.PI / 2;
  upperGround.position.set(-530, 47.92, 0);
  upperGround.receiveShadow = true;
  scene.add(upperGround);

  // Patio de terra da fazenda: vai de z = -18 ate z = +10.5 (exatamente na borda do acostamento, sem invadir o asfalto!)
  const dirt = new THREE.Mesh(new THREE.PlaneGeometry(46, 28.5), dirtMat);
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.set(0, 0.005, -3.75);
  dirt.receiveShadow = true;
  scene.add(dirt);

  // ==================== 2. RODOVIA CONTINUA + ENCOSTAS LATERAIS ====================
  const roadSegments = 68;
  const xStart = 110;
  const xEnd = -620;
  const stepX = (xEnd - xStart) / roadSegments;

  for (let i = 0; i < roadSegments; i++) {
    const x0 = xStart + i * stepX;
    const x1 = x0 + stepX;
    const xm = (x0 + x1) * 0.5;
    const y0 = G.roadHeightAtX(x0);
    const y1 = G.roadHeightAtX(x1);
    const ym = (y0 + y1) * 0.5;
    const dx = x1 - x0; // negativo
    const dy = y1 - y0;
    const segLen = Math.hypot(dx, dy) + 0.18;
    // Em Three.js, rotation.z < 0 eleva o lado -X
    const slopeAngle = Math.atan2(-dy, -dx);

    // Pista de asfalto
    const road = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.24, 10.8), asphaltMat);
    road.position.set(xm, ym - 0.11, 16);
    road.rotation.z = slopeAngle;
    road.receiveShadow = true;
    scene.add(road);

    // Aterro sob o asfalto (topo sempre 0.22m abaixo da pista para NUNCA atravessar o asfalto)
    if (ym > 0.1) {
      const bankH = ym + 2.0;
      const bank = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.15, bankH, 11.4), hillMat);
      bank.position.set(xm, ym - 0.24 - bankH * 0.5, 16);
      bank.rotation.z = slopeAngle;
      scene.add(bank);
    }

    // Encostas laterais continuas acompanhando toda a altura da serra (preenchendo o vazio nas bordas)
    if (x0 < -65 && x1 > -265) {
      const sideH = Math.max(4, ym + 6);
      // Encosta lado esquerdo (z < 10.6)
      const leftSlope = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.2, sideH, 180), hillMat);
      leftSlope.position.set(xm, ym - 0.18 - sideH * 0.5, -79.4);
      leftSlope.rotation.z = slopeAngle;
      scene.add(leftSlope);

      // Encosta lado direito (z > 21.4)
      const rightSlope = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.2, sideH, 180), hillMat);
      rightSlope.position.set(xm, ym - 0.18 - sideH * 0.5, 111.4);
      rightSlope.rotation.z = slopeAngle;
      scene.add(rightSlope);
    }

    // Acostamentos brancos
    const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.03, 0.22), lineWhite);
    shoulderL.position.set(xm, ym + 0.015, 11.0);
    shoulderL.rotation.z = slopeAngle;
    scene.add(shoulderL);

    const shoulderR = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.03, 0.22), lineWhite);
    shoulderR.position.set(xm, ym + 0.015, 21.0);
    shoulderR.rotation.z = slopeAngle;
    scene.add(shoulderR);

    // Faixa dupla amarela central
    const centerA = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.03, 0.14), lineYellow);
    centerA.position.set(xm, ym + 0.015, 15.82);
    centerA.rotation.z = slopeAngle;
    scene.add(centerA);

    const centerB = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.03, 0.14), lineYellow);
    centerB.position.set(xm, ym + 0.015, 16.18);
    centerB.rotation.z = slopeAngle;
    scene.add(centerB);
  }

  // ==================== LOMBADAS ARREDONDADAS NA PISTA ====================
  G.speedBumps.forEach((bx) => {
    const by = G.roadHeightAtX(bx);
    const bumpGeo = new THREE.CylinderGeometry(1.35, 1.35, 10.4, 20, 1, false, 0, Math.PI);
    bumpGeo.rotateZ(Math.PI * 0.5);
    bumpGeo.rotateY(Math.PI * 0.5);
    bumpGeo.scale(1.0, 0.12, 1.0);
    const bumpMesh = new THREE.Mesh(bumpGeo, lineYellow);
    bumpMesh.position.set(bx, by + 0.005, 16);
    bumpMesh.receiveShadow = true;
    scene.add(bumpMesh);
  });

  // ==================== 3. PORTAL HAPPY CITY (NO TOPO DA SERRA) ====================
  const portalX = -250;
  const portalY = G.roadHeightAtX(portalX);
  const brickMat = mat(0x9a3412, 0.9, 0.05);
  const portalGreenMat = mat(0x16a34a, 0.4, 0.25);
  const pillarCapMat = mat(0xe2e8f0, 0.7, 0.1);

  box(3.4, 7.6, 3.2, brickMat, portalX, portalY + 3.8, 9.2);
  box(3.8, 0.5, 3.6, pillarCapMat, portalX, portalY + 7.75, 9.2);
  addCollider(portalX, 9.2, 3.4, 3.2);

  box(3.4, 7.6, 3.2, brickMat, portalX, portalY + 3.8, 22.8);
  box(3.8, 0.5, 3.6, pillarCapMat, portalX, portalY + 7.75, 22.8);
  addCollider(portalX, 22.8, 3.4, 3.2);

  box(3.0, 2.3, 17.2, brickMat, portalX, portalY + 7.2, 16);
  box(3.2, 1.9, 16.4, portalGreenMat, portalX, portalY + 7.2, 16);

  const portalTex = makeSignTexture(
    [
      { text: 'BEM-VINDO A', font: 'bold 28px sans-serif', color: '#fef08a', y: 86 },
      { text: 'HAPPY CITY', font: 'bold 64px sans-serif', color: '#ffffff', y: 168 }
    ],
    '#15803d',
    '#facc15'
  );
  const portalBoardMat = new THREE.MeshStandardMaterial({ map: portalTex, roughness: 0.4 });
  box(0.2, 1.65, 11.5, portalBoardMat, portalX + 1.62, portalY + 7.2, 16);
  box(0.2, 1.65, 11.5, portalBoardMat, portalX - 1.62, portalY + 7.2, 16);

  // ==================== 4. GARAGEM DA FAZENDA (SEM PAREDES INVISIVEIS NO PATIO) ====================
  const wallMat = mat(0x86efac, 0.9, 0.02);
  const woodMat = mat(0x78350f, 0.85, 0.05);
  const floorMat = mat(0xe2e8f0, 0.8, 0.05);
  const benchMat = mat(0xdc2626, 0.5, 0.35);

  box(20, 0.14, 12, floorMat, 0, 0.07, -11);
  box(20, 4.4, 0.35, wallMat, 0, 2.2, -16.8);
  addCollider(0, -16.8, 20, 0.6);

  box(0.35, 4.4, 12, wallMat, -9.8, 2.2, -11);
  addCollider(-9.8, -11, 0.6, 12);

  box(0.35, 4.4, 12, wallMat, 9.8, 2.2, -11);
  addCollider(9.8, -11, 0.6, 12);

  box(21.2, 0.25, 13.4, woodMat, 0, 4.5, -11, 0.04, 0, 0);

  [-9.6, -3.2, 3.2, 9.6].forEach((px) => {
    box(0.35, 4.4, 0.35, woodMat, px, 2.2, -5.2);
    addCollider(px, -5.2, 0.42, 0.42);
  });

  const bayLineMat = mat(0xfacc15, 0.5, 0.1);
  box(0.1, 0.02, 7.2, bayLineMat, -5.2, 0.15, -10.5);
  box(0.1, 0.02, 7.2, bayLineMat, -1.2, 0.15, -10.5);
  box(3.8, 0.02, 0.1, bayLineMat, -3.2, 0.15, -14.0);
  box(3.8, 0.02, 0.1, bayLineMat, -3.2, 0.15, -6.9);

  box(4.8, 1.0, 1.1, benchMat, 3.2, 0.64, -15.8);
  box(5.0, 0.1, 1.25, mat(0x334155, 0.4, 0.6), 3.2, 1.16, -15.8);
  addCollider(3.2, -15.8, 4.9, 1.2);

  // ==================== 5. POSTO DE COMBUSTIVEL (GASOLINA + DIESEL + TOTENS) ====================
  const gasX = 56;
  const gasZ = 34.5; // Recuado para a borda dianteira terminar exatamente em z = 21.5 (sem invadir o asfalto!)
  const stationFloor = mat(0xdbeafe, 0.85, 0.05);
  const canopyGreen = mat(0x15803d, 0.5, 0.25);
  const canopyYellow = mat(0xfacc15, 0.4, 0.3);

  // Piso de concreto (z de 21.5 ate 47.5)
  box(28, 0.14, 26, stationFloor, gasX, 0.07, gasZ);
  // Loja de conveniencia
  box(14, 3.8, 6.5, mat(0xfef3c7, 0.85), gasX, 1.9, gasZ + 8.5);
  box(14.6, 0.45, 7.1, canopyGreen, gasX, 4.0, gasZ + 8.5);
  addCollider(gasX, gasZ + 8.5, 14, 6.5);

  // Cobertura do posto
  box(22, 0.7, 11, canopyGreen, gasX, 5.2, gasZ - 2.0);
  box(22.4, 0.25, 11.4, canopyYellow, gasX, 5.65, gasZ - 2.0);
  [-7.5, 7.5].forEach((ox) => {
    [-5.5, 1.5].forEach((oz) => {
      box(0.55, 5.1, 0.55, mat(0x94a3b8, 0.5, 0.5), gasX + ox, 2.55, gasZ + oz);
      addCollider(gasX + ox, gasZ + oz, 0.65, 0.65);
    });
  });

  // Totem ALTO na entrada do posto
  const signTexHigh = makeSignTexture(
    [
      { text: 'POSTO HAPPY CITY', font: 'bold 34px sans-serif', color: '#fef08a', y: 78 },
      { text: 'GASOLINA  R$ 6,45', font: 'bold 38px sans-serif', color: '#ffffff', y: 145 },
      { text: 'DIESEL S10 R$ 6,15', font: 'bold 36px sans-serif', color: '#fde047', y: 205 }
    ],
    '#14532d',
    '#facc15'
  );
  const signHighMat = new THREE.MeshStandardMaterial({ map: signTexHigh, roughness: 0.4 });
  box(0.45, 6.8, 0.45, mat(0x1e293b, 0.5, 0.6), gasX - 12.2, 3.4, gasZ - 11.0);
  box(0.35, 2.2, 3.8, signHighMat, gasX - 12.2, 5.7, gasZ - 11.0);

  // Placa BAIXA de precos na altura da visao do carro / personagem
  const signTexLow = makeSignTexture(
    [
      { text: 'PRECOS / LITRO', font: 'bold 30px sans-serif', color: '#facc15', y: 68 },
      { text: 'GASOLINA: R$ 6,45', font: 'bold 40px sans-serif', color: '#4ade80', y: 138 },
      { text: 'DIESEL S10: R$ 6,15', font: 'bold 38px sans-serif', color: '#fde047', y: 205 }
    ],
    '#0f172a',
    '#22c55e'
  );
  const signLowMat = new THREE.MeshStandardMaterial({ map: signTexLow, roughness: 0.35 });
  box(0.14, 1.35, 0.14, mat(0x334155, 0.5, 0.6), gasX + 11.5, 0.68, gasZ - 11.3);
  box(0.14, 1.35, 0.14, mat(0x334155, 0.5, 0.6), gasX + 11.5, 0.68, gasZ - 9.3);
  box(0.24, 1.15, 2.3, signLowMat, gasX + 11.5, 1.25, gasZ - 10.3);

  // Construcao das 2 Bombas detalhadas (Bomba 1 = Gasolina, Bomba 2 = Diesel)
  G.fuelPumps = [];

  function buildFuelPump(px, pz, fuelType, label, pricePerLiter, bodyHex, accentHex) {
    const islandMat = mat(0x64748b, 0.85, 0.15);
    box(2.6, 0.24, 1.4, islandMat, px, 0.19, pz);
    addCollider(px, pz, 2.5, 1.3);

    const pumpGroup = new THREE.Group();
    pumpGroup.position.set(px, 0.31, pz);
    scene.add(pumpGroup);

    const addPart = (w, h, d, m, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      pumpGroup.add(mesh);
      return mesh;
    };

    // Base, colunas laterais, cabecote superior e painel central
    addPart(1.05, 0.18, 0.68, mat(0x1e293b, 0.6, 0.5), 0, 0.09, 0);
    addPart(0.92, 1.05, 0.56, mat(bodyHex, 0.45, 0.25), 0, 0.7, 0);
    addPart(0.14, 0.65, 0.6, mat(0x334155, 0.5, 0.6), -0.45, 1.5, 0);
    addPart(0.14, 0.65, 0.6, mat(0x334155, 0.5, 0.6), 0.45, 1.5, 0);
    addPart(1.12, 0.32, 0.68, mat(accentHex, 0.4, 0.3), 0, 1.92, 0);

    // Visor digital dinamico (CanvasTexture atualizavel)
    const dispCanvas = document.createElement('canvas');
    dispCanvas.width = 256;
    dispCanvas.height = 192;
    const dispCtx = dispCanvas.getContext('2d');
    const dispTex = new THREE.CanvasTexture(dispCanvas);

    function updatePumpScreen(liters = 0, total = 0, active = false) {
      dispCtx.fillStyle = '#090d16';
      dispCtx.fillRect(0, 0, 256, 192);
      dispCtx.strokeStyle = active ? '#22c55e' : '#475569';
      dispCtx.lineWidth = 8;
      dispCtx.strokeRect(4, 4, 248, 184);

      dispCtx.fillStyle = fuelType === 'gasoline' ? '#4ade80' : '#facc15';
      dispCtx.font = 'bold 26px sans-serif';
      dispCtx.textAlign = 'center';
      dispCtx.fillText(label, 128, 36);

      dispCtx.fillStyle = '#e2e8f0';
      dispCtx.font = 'bold 32px monospace';
      dispCtx.fillText(`R$ ${total.toFixed(2)}`, 128, 86);

      dispCtx.fillStyle = '#38bdf8';
      dispCtx.font = 'bold 28px monospace';
      dispCtx.fillText(`${liters.toFixed(2)} L`, 128, 130);

      dispCtx.fillStyle = '#94a3b8';
      dispCtx.font = 'bold 20px sans-serif';
      dispCtx.fillText(`R$ ${pricePerLiter.toFixed(2)} / L`, 128, 168);
      dispTex.needsUpdate = true;
    }
    updatePumpScreen(0, 0, false);

    const screenMat = new THREE.MeshStandardMaterial({
      map: dispTex,
      emissive: 0xffffff,
      emissiveMap: dispTex,
      emissiveIntensity: 0.45,
      roughness: 0.3
    });
    addPart(0.74, 0.56, 0.58, screenMat, 0, 1.48, 0);

    // Suporte lateral e bico/gatilho interativo
    addPart(0.14, 0.36, 0.24, mat(0x0f172a, 0.6, 0.5), 0.55, 1.15, 0);

    const nozzleGroup = new THREE.Group();
    nozzleGroup.position.set(px + 0.58, 1.46, pz);
    scene.add(nozzleGroup);

    const nozzleMat = mat(fuelType === 'gasoline' ? 0x22c55e : 0xfacc15, 0.35, 0.45);
    const spoutMat = mat(0xcbd5e1, 0.25, 0.85);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.14), nozzleMat);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.26), nozzleMat);
    body.position.set(0, 0.08, -0.05);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.26, 10), spoutMat);
    spout.rotation.x = Math.PI * 0.35;
    spout.position.set(0, 0.14, -0.22);
    nozzleGroup.add(grip, body, spout);

    // Mangueira conectando a base lateral da bomba ate o bico
    const hoseMat = mat(0x111827, 0.85, 0.1);
    const hoseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.0, 8), hoseMat);
    scene.add(hoseMesh);

    const anchorPos = new THREE.Vector3(px + 0.52, 0.95, pz);
    const restPos = new THREE.Vector3(px + 0.58, 1.46, pz);

    function syncHose() {
      const tipPos = nozzleGroup.position;
      const dist = anchorPos.distanceTo(tipPos);
      hoseMesh.position.copy(anchorPos).lerp(tipPos, 0.5);
      hoseMesh.position.y -= Math.min(0.28, dist * 0.18);
      hoseMesh.scale.set(1, Math.max(0.2, dist * 1.15), 1);
      hoseMesh.lookAt(tipPos);
      hoseMesh.rotateX(Math.PI * 0.5);
    }
    syncHose();

    const pumpObj = {
      id: `pump_${fuelType}`,
      fuelType,
      label,
      pricePerLiter,
      position: new THREE.Vector3(px, 0.31, pz),
      anchorPos,
      restPos,
      nozzleGroup,
      hoseMesh,
      syncHose,
      updatePumpScreen,
      litersDispensed: 0,
      totalCost: 0
    };
    G.fuelPumps.push(pumpObj);
    return pumpObj;
  }

  // Bomba 1 (esquerda): Gasolina Comum | Bomba 2 (direita): Diesel S10
  buildFuelPump(gasX - 3.6, gasZ - 2.0, 'gasoline', 'GASOLINA', 6.45, 0x16a34a, 0xfacc15);
  buildFuelPump(gasX + 3.6, gasZ - 2.0, 'diesel', 'DIESEL S10', 6.15, 0xca8a04, 0x1e293b);

  // ==================== 6. HAPPY CITY (CALCADAS, PREDIOS COM BASE E ENTRADAS DE RUAS) ====================
  const cityY = 48.0;
  const buildingColors = [0xfde68a, 0xbae6fd, 0xfecdd3, 0xd9f99d, 0xe9d5ff, 0xfed7aa, 0xcbd5e1];
  const windowMat = mat(0x1e293b, 0.25, 0.7);
  const doorMat = mat(0x475569, 0.5, 0.4);

  // Quarteiroes entre x = -270 e -565, deixando vaos de 13m para entradas de ruas transversais!
  const cityBlocks = [
    { xStart: -272, xEnd: -322 },
    // Entrada de Rua Transversal 1 em x = -322 ate -336 (14m de largura)
    { xStart: -336, xEnd: -392 },
    // Entrada de Rua Transversal 2 em x = -392 ate -406 (14m de largura)
    { xStart: -406, xEnd: -468 },
    // Entrada de Rua Transversal 3 em x = -468 ate -482 (14m de largura)
    { xStart: -482, xEnd: -555 }
  ];

  const crossStreetsX = [-329, -399, -475];

  // Desenhar entradas de ruas transversais asfaltadas dos dois lados da avenida
  crossStreetsX.forEach((sx) => {
    // Lado esquerdo (z de -42 ate 10.6)
    box(11.0, 0.2, 52.6, asphaltMat, sx, cityY - 0.09, -15.7);
    box(0.18, 0.03, 50.0, lineYellow, sx, cityY + 0.015, -15.7);
    // Lado direito (z de 21.4 ate 74)
    box(11.0, 0.2, 52.6, asphaltMat, sx, cityY - 0.09, 47.7);
    box(0.18, 0.03, 50.0, lineYellow, sx, cityY + 0.015, 47.7);
  });

  // Calcadas continuas nas quadras e predios apoiados firmemente sobre a calcada
  cityBlocks.forEach((blk, bIdx) => {
    const bw = Math.abs(blk.xEnd - blk.xStart);
    const bxm = (blk.xStart + blk.xEnd) * 0.5;

    // Calcada esquerda (z de -18 ate 10.6, topo em cityY + 0.14)
    box(bw, 0.22, 28.6, sidewalkMat, bxm, cityY + 0.03, -3.7);
    box(bw, 0.24, 0.35, curbMat, bxm, cityY + 0.04, 10.45);

    // Calcada direita (z de 21.4 ate 50.0, topo em cityY + 0.14)
    box(bw, 0.22, 28.6, sidewalkMat, bxm, cityY + 0.03, 35.7);
    box(bw, 0.24, 0.35, curbMat, bxm, cityY + 0.04, 21.55);

    // Predios dentro de cada quadra (base enterrada 0.2m na calcada para zero flutuacao!)
    let cursorX = blk.xStart - 6;
    let pCount = 0;
    while (cursorX > blk.xEnd + 6) {
      const pw = 10 + ((bIdx * 3 + pCount * 5) % 6);
      const pdL = 11 + ((pCount * 4) % 5);
      const phL = 8 + ((bIdx * 5 + pCount * 7) % 13);
      const colL = buildingColors[(bIdx + pCount) % buildingColors.length];

      // Predio lado esquerdo (frente voltada para a calcada em z = 5.5)
      const bzL = 5.5 - pdL * 0.5;
      box(pw, phL + 0.3, pdL, mat(colL, 0.82), cursorX, cityY + (phL - 0.3) * 0.5, bzL);
      // Rodape/fundacao de concreto + porta + janelas
      box(pw + 0.2, 0.55, pdL + 0.2, curbMat, cursorX, cityY + 0.25, bzL);
      box(1.4, 2.3, 0.2, doorMat, cursorX, cityY + 1.25, 5.55);
      for (let wy = 3.8; wy < phL - 1.5; wy += 3.0) {
        box(pw * 0.65, 1.1, 0.2, windowMat, cursorX, cityY + wy, 5.55);
      }
      addCollider(cursorX, bzL, pw, pdL);

      // Predio lado direito (frente voltada para a calcada em z = 26.5)
      const pdR = 11 + (((pCount + 2) * 3) % 5);
      const phR = 9 + ((bIdx * 4 + pCount * 6) % 14);
      const colR = buildingColors[(bIdx + pCount + 3) % buildingColors.length];
      const bzR = 26.5 + pdR * 0.5;
      box(pw, phR + 0.3, pdR, mat(colR, 0.82), cursorX, cityY + (phR - 0.3) * 0.5, bzR);
      box(pw + 0.2, 0.55, pdR + 0.2, curbMat, cursorX, cityY + 0.25, bzR);
      box(1.4, 2.3, 0.2, doorMat, cursorX, cityY + 1.25, 26.45);
      for (let wy = 3.8; wy < phR - 1.5; wy += 3.0) {
        box(pw * 0.65, 1.1, 0.2, windowMat, cursorX, cityY + wy, 26.45);
      }
      addCollider(cursorX, bzR, pw, pdR);

      cursorX -= pw + 3.2;
      pCount++;
    }
  });

  // ==================== 7. MATA DENSA, ARBUSTOS E MORROS ALEATORIOS ====================
  const trunkMat = mat(0x713f12, 0.9);
  const leafMats = [mat(0x15803d, 0.85), mat(0x166534, 0.85), mat(0x22c55e, 0.85)];

  function addTree(x, z, scale = 1.0, solid = true) {
    const ty = G.roadHeightAtX(x);
    const th = 2.6 * scale;
    const crownR = 1.75 * scale;
    const lMat = leafMats[Math.abs(Math.floor(x + z)) % leafMats.length];
    box(0.45 * scale, th, 0.45 * scale, trunkMat, x, ty + th * 0.5, z);
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(crownR, 0), lMat);
    crown.position.set(x, ty + th + crownR * 0.65, z);
    crown.castShadow = true;
    scene.add(crown);
    if (solid) addCollider(x, z, 0.5 * scale, 0.5 * scale);
  }

  function addHill(x, z, radius, height) {
    const hy = G.roadHeightAtX(x);
    const geo = new THREE.ConeGeometry(radius, height, 7);
    const hill = new THREE.Mesh(geo, height > 24 ? rockMat : hillMat);
    hill.position.set(x, hy + height * 0.42, z);
    hill.rotation.y = (x * 0.13) % Math.PI;
    scene.add(hill);
  }

  // Arvores principais ao redor da fazenda (mantendo o corredor do patio 100% livre!)
  const farmTrees = [
    [-16, -24, 1.1], [16, -24, 1.15], [-24, -4, 1.05], [24, -14, 1.1],
    [-26, 30, 1.2], [18, 32, 1.15], [34, -12, 1.0], [88, -10, 1.25], [92, 34, 1.2]
  ];
  farmTrees.forEach(([tx, tz, sc]) => addTree(tx, tz, sc, true));

  // Mata e morros ao longo da serra e dos dois lados da rodovia (deterministico para nao pesar)
  let seed = 42;
  function rand() {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  }

  // Morros e montanhas no horizonte e nas encostas da serra
  for (let i = 0; i < 34; i++) {
    const mx = 80 - rand() * 640;
    const side = rand() > 0.5 ? 1 : -1;
    const mz = 16 + side * (52 + rand() * 140);
    const rad = 18 + rand() * 28;
    const h = 14 + rand() * 32;
    addHill(mx, mz, rad, h);
  }

  // Arvores de mata nas margens da rodovia e na serra (mantendo distancia segura da pista e do posto)
  for (let i = 0; i < 115; i++) {
    const tx = 75 - rand() * 320;
    const side = rand() > 0.5 ? 1 : -1;
    const tz = 16 + side * (11.5 + rand() * 58);
    // Evitar area da garagem (-24..24, -20..12) e posto (38..74, 20..50)
    if (tx > -26 && tx < 26 && tz < 14) continue;
    if (tx > 36 && tx < 76 && tz > 19 && tz < 52) continue;
    addTree(tx, tz, 0.85 + rand() * 0.65, Math.abs(tz - 16) < 26);
  }

  // ==================== 8. PLACAS DE LIMITE DE VELOCIDADE ====================
  function addSpeedSign(x, z, limitText) {
    const sy = G.roadHeightAtX(x);
    box(0.14, 2.6, 0.14, mat(0x94a3b8, 0.5, 0.6), x, sy + 1.3, z);
    const tex = makeSignTexture(
      [
        { text: 'MAXIMA', font: 'bold 34px sans-serif', color: '#0f172a', y: 78 },
        { text: limitText, font: 'bold 78px sans-serif', color: '#dc2626', y: 175 }
      ],
      '#ffffff',
      '#dc2626'
    );
    const sMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 });
    box(0.12, 1.0, 1.0, sMat, x, sy + 2.55, z);
  }

  addSpeedSign(-15, 22.2, '60');
  addSpeedSign(-160, 22.2, '40');
  addSpeedSign(-262, 22.2, '40');
};
