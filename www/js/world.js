window.buildWorld = function (scene) {
  const G = window.Game;

  const mat = (color, rough = 0.88, metal = 0.05) =>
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
  if (!G.interactables) G.interactables = [];

  function addCollider(x, z, w, d) {
    G.colliders.push({
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5
    });
  }

  // Iluminacao do mundo
  const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x3f6212, 0.9);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfffbeb, 1.1);
  sun.position.set(60, 140, 45);
  scene.add(sun);

  // ==================== PERFIL ALTIMETRICO DO MAPA ====================
  // Fazenda: x >= -240 -> y = 0
  // Serra Happy City: x de -240 ate -3960 -> sobe de 0 ate 56m
  // Portal + Cidade Happy City + Posto (-6000): x <= -3960 -> y = 56m
  G.roadHeightAtX = function (x) {
    if (x >= -240) return 0;
    if (x <= -3960) return 56;
    const t = (-240 - x) / 3720;
    const smooth = t * t * (3 - 2 * t);
    return smooth * 56;
  };

  // Lombadas distribuídas na fazenda, serra e entrada da cidade
  G.speedBumps = [-45, -185, -3985, -4280, -5830];

  G.getBumpOffsetAt = function (x, z) {
    if (z < 10.6 || z > 21.4) return 0;
    let h = 0;
    for (let i = 0; i < G.speedBumps.length; i++) {
      const dx = Math.abs(x - G.speedBumps[i]);
      const halfWidth = 1.45;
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

  // ==================== 1. TERRENOS BASE (FAZENDA E PLATÔ DA CIDADE) ====================
  const grassMat = mat(0x529b36, 0.96, 0.0);
  const hillMat = mat(0x45862c, 0.95, 0.0);
  const rockMat = mat(0x64748b, 0.92, 0.04);
  const dirtMat = mat(0xc8a46e, 0.96, 0.0);
  const asphaltMat = mat(0x28303d, 0.88, 0.05);
  const sidewalkMat = mat(0xcbd5e1, 0.9, 0.02);
  const curbMat = mat(0x94a3b8, 0.88, 0.04);
  const lineYellow = mat(0xfacc15, 0.6, 0.05);
  const lineWhite = mat(0xf8fafc, 0.6, 0.05);

  // Planicie inferior (Fazenda): termina antes da subida em x = -240
  const lowerGround = new THREE.Mesh(new THREE.PlaneGeometry(700, 900), grassMat);
  lowerGround.rotation.x = -Math.PI / 2;
  lowerGround.position.set(110, -0.03, 0);
  scene.add(lowerGround);

  // Planalto superior (Happy City + Posto em -6000): nivelado em y = 55.90 (abaixo do asfalto em y = 56.0)
  const upperGround = new THREE.Mesh(new THREE.PlaneGeometry(2900, 900), grassMat);
  upperGround.rotation.x = -Math.PI / 2;
  upperGround.position.set(-5410, 55.90, 0);
  scene.add(upperGround);

  // Patio de terra da fazenda: vai de z = -18 ate z = +10.5 (exatamente na borda do acostamento, sem invadir o asfalto!)
  const dirt = new THREE.Mesh(new THREE.PlaneGeometry(54, 28.5), dirtMat);
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.set(0, 0.005, -3.75);
  scene.add(dirt);

  // ==================== 2. RODOVIA CONTÍNUA + ENCOSTAS DA SERRA ====================
  const roadSegments = 160;
  const xStart = 120;
  const xEnd = -6500;
  const stepX = (xEnd - xStart) / roadSegments;

  for (let i = 0; i < roadSegments; i++) {
    const x0 = xStart + i * stepX;
    const x1 = x0 + stepX;
    const xm = (x0 + x1) * 0.5;
    const y0 = G.roadHeightAtX(x0);
    const y1 = G.roadHeightAtX(x1);
    const ym = (y0 + y1) * 0.5;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const segLen = Math.hypot(dx, dy) + 0.35;
    // Sinal correto para subir em -X sem degraus
    const slopeAngle = Math.atan2(-dy, -dx);

    // Pista de asfalto
    const road = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.24, 10.8), asphaltMat);
    road.position.set(xm, ym - 0.11, 16);
    road.rotation.z = slopeAngle;
    scene.add(road);

    // Aterro sob a pista (sempre abaixo da base do asfalto para NUNCA atravessar)
    if (ym > 0.05) {
      const bankH = ym + 2.0;
      const bank = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.2, bankH, 11.4), hillMat);
      bank.position.set(xm, ym - 0.25 - bankH * 0.5, 16);
      bank.rotation.z = slopeAngle;
      scene.add(bank);
    }

    // Encostas laterais continuas preenchendo as bordas de toda a serra (sem buraco nas laterais)
    if (x0 < -220 && x1 > -3990) {
      const sideH = Math.max(6, ym + 8);
      const leftSlope = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.4, sideH, 220), hillMat);
      leftSlope.position.set(xm, ym - 0.16 - sideH * 0.5, -99.4);
      leftSlope.rotation.z = slopeAngle;
      scene.add(leftSlope);

      const rightSlope = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.4, sideH, 220), hillMat);
      rightSlope.position.set(xm, ym - 0.16 - sideH * 0.5, 131.4);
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
    const bumpGeo = new THREE.CylinderGeometry(1.45, 1.45, 10.4, 20, 1, false, 0, Math.PI);
    bumpGeo.rotateZ(Math.PI * 0.5);
    bumpGeo.rotateY(Math.PI * 0.5);
    bumpGeo.scale(1.0, 0.12, 1.0);
    const bumpMesh = new THREE.Mesh(bumpGeo, lineYellow);
    bumpMesh.position.set(bx, by + 0.005, 16);
    scene.add(bumpMesh);
  });

  // ==================== 3. GARAGEM E CASA DA FAZENDA (CORREDOR LIVRE) ====================
  const wallMat = mat(0x86efac, 0.9, 0.02);
  const woodMat = mat(0x78350f, 0.85, 0.05);
  const floorMat = mat(0xe2e8f0, 0.8, 0.05);
  const benchMat = mat(0xdc2626, 0.5, 0.35);

  // Galpao da garagem (x de -2 ate +16, z de -11.5 ate -1.5)
  box(18, 0.16, 10.5, floorMat, 7, 0.08, -6.5);
  box(18, 4.4, 0.35, wallMat, 7, 2.2, -11.6);
  addCollider(7, -11.6, 18, 0.55);

  box(0.35, 4.4, 10.5, wallMat, -1.8, 2.2, -6.5);
  addCollider(-1.8, -6.5, 0.55, 10.5);

  box(0.35, 4.4, 10.5, wallMat, 15.8, 2.2, -6.5);
  addCollider(15.8, -6.5, 0.55, 10.5);

  box(19.2, 0.25, 11.8, woodMat, 7, 4.5, -6.5, 0.04, 0, 0);

  // Pilares frontais da garagem (apenas nas colunas reais, pátio 100% livre na frente!)
  [-1.6, 4.2, 10.0, 15.6].forEach((px) => {
    box(0.35, 4.4, 0.35, woodMat, px, 2.2, -1.4);
    addCollider(px, -1.4, 0.40, 0.40);
  });

  // Bancada de ferramentas no fundo
  box(5.2, 0.92, 1.05, benchMat, 11.5, 0.52, -9.1);
  box(5.4, 0.08, 1.15, mat(0x334155, 0.4, 0.6), 11.5, 0.96, -9.1);
  addCollider(11.5, -9.1, 5.3, 1.1);

  // Casa da fazenda ao lado (x de -18.5 ate -7.5, z de -10.5 ate -1.5)
  box(11, 0.35, 9, floorMat, -13, 0.175, -6);
  box(9.5, 3.6, 7.5, mat(0xfef3c7, 0.9), -13, 2.15, -6.6);
  box(10.6, 1.4, 8.6, woodMat, -13, 4.5, -6.6);
  addCollider(-13, -6.6, 9.6, 7.6);

  // ==================== 4. PORTAL HAPPY CITY (NO TOPO DA SERRA x = -3960) ====================
  const portalX = -3960;
  const portalY = 56.0;
  const brickMat = mat(0x9a3412, 0.9, 0.05);
  const portalGreenMat = mat(0x16a34a, 0.4, 0.25);
  const pillarCapMat = mat(0xe2e8f0, 0.7, 0.1);

  box(3.6, 7.8, 3.2, brickMat, portalX, portalY + 3.9, 9.1);
  box(4.0, 0.5, 3.6, pillarCapMat, portalX, portalY + 7.95, 9.1);
  addCollider(portalX, 9.1, 3.6, 3.2);

  box(3.6, 7.8, 3.2, brickMat, portalX, portalY + 3.9, 22.9);
  box(4.0, 0.5, 3.6, pillarCapMat, portalX, portalY + 7.95, 22.9);
  addCollider(portalX, 22.9, 3.6, 3.2);

  box(3.0, 2.3, 17.4, brickMat, portalX, portalY + 7.3, 16);
  box(3.2, 1.9, 16.6, portalGreenMat, portalX, portalY + 7.3, 16);

  const portalTex = makeSignTexture(
    [
      { text: 'BEM-VINDO A', font: 'bold 28px sans-serif', color: '#fef08a', y: 86 },
      { text: 'HAPPY CITY', font: 'bold 64px sans-serif', color: '#ffffff', y: 168 }
    ],
    '#15803d',
    '#facc15'
  );
  const portalBoardMat = new THREE.MeshStandardMaterial({ map: portalTex, roughness: 0.4 });
  box(0.2, 1.65, 11.5, portalBoardMat, portalX + 1.62, portalY + 7.3, 16);
  box(0.2, 1.65, 11.5, portalBoardMat, portalX - 1.62, portalY + 7.3, 16);

  // ==================== 5. HAPPY CITY (CALÇADAS, PRÉDIOS COM BASE E ENTRADAS DE RUAS) ====================
  const cityY = 56.0;
  const buildingColors = [0xfde68a, 0xbae6fd, 0xfecdd3, 0xd9f99d, 0xe9d5ff, 0xfed7aa, 0xcbd5e1];
  const windowMat = mat(0x1e293b, 0.25, 0.7);
  const doorMat = mat(0x475569, 0.5, 0.4);

  // Quarteiroes entre x = -4010 e -5780 com entradas de ruas transversais a cada 180m
  const cityBlocks = [];
  const crossStreetsX = [];
  for (let bx = -4010; bx > -5760; bx -= 210) {
    cityBlocks.push({ xStart: bx, xEnd: bx - 194 });
    crossStreetsX.push(bx - 202);
  }

  // Entradas de ruas transversais asfaltadas dos dois lados da avenida
  crossStreetsX.forEach((sx) => {
    box(13.0, 0.2, 62.0, asphaltMat, sx, cityY - 0.09, -20.4);
    box(0.18, 0.03, 58.0, lineYellow, sx, cityY + 0.015, -20.4);
    box(13.0, 0.2, 62.0, asphaltMat, sx, cityY - 0.09, 52.4);
    box(0.18, 0.03, 58.0, lineYellow, sx, cityY + 0.015, 52.4);
  });

  // Calcadas continuas com meio-fio e predios assentados firmemente (zero flutuacao!)
  cityBlocks.forEach((blk, bIdx) => {
    const bw = Math.abs(blk.xEnd - blk.xStart);
    const bxm = (blk.xStart + blk.xEnd) * 0.5;

    // Calcada esquerda (z de -22 ate 10.6)
    box(bw, 0.22, 32.6, sidewalkMat, bxm, cityY + 0.03, -5.7);
    box(bw, 0.24, 0.35, curbMat, bxm, cityY + 0.04, 10.45);

    // Calcada direita (z de 21.4 ate 54.0)
    box(bw, 0.22, 32.6, sidewalkMat, bxm, cityY + 0.03, 37.7);
    box(bw, 0.24, 0.35, curbMat, bxm, cityY + 0.04, 21.55);

    let cursorX = blk.xStart - 10;
    let pCount = 0;
    while (cursorX > blk.xEnd + 10) {
      const pw = 14 + ((bIdx * 3 + pCount * 5) % 8);
      const pdL = 13 + ((pCount * 4) % 6);
      const phL = 10 + ((bIdx * 5 + pCount * 7) % 16);
      const colL = buildingColors[(bIdx + pCount) % buildingColors.length];

      const bzL = 5.2 - pdL * 0.5;
      box(pw, phL + 0.4, pdL, mat(colL, 0.82), cursorX, cityY + (phL - 0.2) * 0.5, bzL);
      box(pw + 0.25, 0.6, pdL + 0.25, curbMat, cursorX, cityY + 0.25, bzL);
      box(1.6, 2.4, 0.2, doorMat, cursorX, cityY + 1.3, 5.25);
      for (let wy = 4.2; wy < phL - 1.5; wy += 3.4) {
        box(pw * 0.68, 1.2, 0.2, windowMat, cursorX, cityY + wy, 5.25);
      }
      addCollider(cursorX, bzL, pw, pdL);

      const pdR = 13 + (((pCount + 2) * 3) % 6);
      const phR = 11 + ((bIdx * 4 + pCount * 6) % 17);
      const colR = buildingColors[(bIdx + pCount + 3) % buildingColors.length];
      const bzR = 26.8 + pdR * 0.5;
      box(pw, phR + 0.4, pdR, mat(colR, 0.82), cursorX, cityY + (phR - 0.2) * 0.5, bzR);
      box(pw + 0.25, 0.6, pdR + 0.25, curbMat, cursorX, cityY + 0.25, bzR);
      box(1.6, 2.4, 0.2, doorMat, cursorX, cityY + 1.3, 26.75);
      for (let wy = 4.2; wy < phR - 1.5; wy += 3.4) {
        box(pw * 0.68, 1.2, 0.2, windowMat, cursorX, cityY + wy, 26.75);
      }
      addCollider(cursorX, bzR, pw, pdR);

      cursorX -= pw + 8.5;
      pCount++;
    }
  });

  // ==================== 6. POSTO HAPPY CITY (x = -6000, y = 56.0) ====================
  const gasX = -6000;
  const gasY = 56.0;
  const gasZ = 34.5; // Borda dianteira termina exatamente em z = 21.5 (sem atravessar o asfalto!)
  const stationFloor = mat(0xdbeafe, 0.85, 0.05);
  const canopyGreen = mat(0x15803d, 0.5, 0.25);
  const canopyYellow = mat(0xfacc15, 0.4, 0.3);

  // Piso de concreto (z de 21.5 ate 47.5)
  box(32, 0.16, 26, stationFloor, gasX, gasY + 0.08, gasZ);

  // Loja de conveniencia
  box(16, 4.0, 6.8, mat(0xfef3c7, 0.85), gasX, gasY + 2.0, gasZ + 8.6);
  box(16.6, 0.45, 7.4, canopyGreen, gasX, gasY + 4.2, gasZ + 8.6);
  addCollider(gasX, gasZ + 8.6, 16, 6.8);

  // Cobertura do posto
  box(24, 0.75, 11.5, canopyGreen, gasX, gasY + 5.3, gasZ - 2.0);
  box(24.4, 0.25, 11.9, canopyYellow, gasX, gasY + 5.75, gasZ - 2.0);
  [-8.0, 8.0].forEach((ox) => {
    [-5.5, 1.5].forEach((oz) => {
      box(0.55, 5.2, 0.55, mat(0x94a3b8, 0.5, 0.5), gasX + ox, gasY + 2.6, gasZ + oz);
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
  box(0.45, 6.8, 0.45, mat(0x1e293b, 0.5, 0.6), gasX + 13.5, gasY + 3.4, gasZ - 11.0);
  box(0.35, 2.2, 3.8, signHighMat, gasX + 13.5, gasY + 5.7, gasZ - 11.0);

  // Placa BAIXA na altura da visao do carro e do personagem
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
  box(0.14, 1.35, 0.14, mat(0x334155, 0.5, 0.6), gasX - 13.2, gasY + 0.68, gasZ - 11.3);
  box(0.14, 1.35, 0.14, mat(0x334155, 0.5, 0.6), gasX - 13.2, gasY + 0.68, gasZ - 9.3);
  box(0.24, 1.15, 2.3, signLowMat, gasX - 13.2, gasY + 1.25, gasZ - 10.3);

  // Bombas de Combustivel Detalhadas (Bomba 1: Gasolina | Bomba 2: Diesel S10)
  G.fuelPumps = [];

  function buildFuelPump(px, pz, fuelType, label, pricePerLiter, bodyHex, accentHex) {
    box(2.8, 0.24, 1.5, mat(0x64748b, 0.85, 0.15), px, gasY + 0.22, pz);
    addCollider(px, pz, 2.6, 1.4);

    const pumpGroup = new THREE.Group();
    pumpGroup.position.set(px, gasY + 0.34, pz);
    scene.add(pumpGroup);

    const addPart = (w, h, d, m, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      pumpGroup.add(mesh);
      return mesh;
    };

    addPart(1.08, 0.18, 0.70, mat(0x1e293b, 0.6, 0.5), 0, 0.09, 0);
    addPart(0.94, 1.08, 0.58, mat(bodyHex, 0.45, 0.25), 0, 0.72, 0);
    addPart(0.14, 0.68, 0.62, mat(0x334155, 0.5, 0.6), -0.46, 1.52, 0);
    addPart(0.14, 0.68, 0.62, mat(0x334155, 0.5, 0.6), 0.46, 1.52, 0);
    addPart(1.16, 0.34, 0.72, mat(accentHex, 0.4, 0.3), 0, 1.96, 0);

    // Visor digital iluminado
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
    addPart(0.76, 0.58, 0.60, screenMat, 0, 1.50, 0);

    // Suporte lateral e bico/gatilho
    addPart(0.14, 0.36, 0.24, mat(0x0f172a, 0.6, 0.5), 0.56, 1.15, 0);

    const nozzleGroup = new THREE.Group();
    const restPos = new THREE.Vector3(px + 0.59, gasY + 1.48, pz);
    const anchorPos = new THREE.Vector3(px + 0.53, gasY + 0.96, pz);
    nozzleGroup.position.copy(restPos);
    scene.add(nozzleGroup);

    const nozzleMat = mat(fuelType === 'gasoline' ? 0x22c55e : 0xfacc15, 0.35, 0.45);
    const spoutMat = mat(0xcbd5e1, 0.25, 0.85);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.15), nozzleMat);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.28), nozzleMat);
    body.position.set(0, 0.08, -0.05);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.28, 10), spoutMat);
    spout.rotation.x = Math.PI * 0.35;
    spout.position.set(0, 0.14, -0.22);

    // Caixa invisivel maior para facilitar mirar e tocar no bico pelo celular
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.52, 0.52),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    nozzleGroup.add(grip, body, spout, hitBox);

    const pumpObj = {
      id: `pump_${fuelType}`,
      fuelType,
      label,
      pricePerLiter,
      position: new THREE.Vector3(px, gasY + 0.34, pz),
      anchorPos,
      restPos,
      nozzleGroup,
      hoseMesh: null,
      syncHose: null,
      updatePumpScreen,
      litersDispensed: 0,
      totalCost: 0
    };

    // Registrar bico em G.interactables (usado pelo player.js!)
    nozzleGroup.children.forEach((child) => {
      child.userData = {
        action: 'pumpNozzle',
        pump: pumpObj,
        label: `Pegar bico: ${label} (R$ ${pricePerLiter.toFixed(2)}/L)`
      };
      G.interactables.push(child);
    });

    // Mangueira conectando a bomba ao bico
    const hoseMat = mat(0x111827, 0.85, 0.1);
    const hoseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 8), hoseMat);
    scene.add(hoseMesh);
    pumpObj.hoseMesh = hoseMesh;

    pumpObj.syncHose = function () {
      const tipPos = nozzleGroup.position;
      const dist = anchorPos.distanceTo(tipPos);
      hoseMesh.position.copy(anchorPos).lerp(tipPos, 0.5);
      hoseMesh.position.y -= Math.min(0.28, dist * 0.18);
      hoseMesh.scale.set(1, Math.max(0.2, dist * 1.15), 1);
      hoseMesh.lookAt(tipPos);
      hoseMesh.rotateX(Math.PI * 0.5);
    };
    pumpObj.syncHose();

    G.fuelPumps.push(pumpObj);
    return pumpObj;
  }

  buildFuelPump(gasX + 4.0, gasZ - 2.0, 'gasoline', 'GASOLINA', 6.45, 0x16a34a, 0xfacc15);
  buildFuelPump(gasX - 4.0, gasZ - 2.0, 'diesel', 'DIESEL S10', 6.15, 0xca8a04, 0x1e293b);

  // ==================== 7. MATA DENSA, ARBUSTOS E MORROS ALEATORIOS ====================
  const trunkMat = mat(0x713f12, 0.9);
  const leafMats = [mat(0x15803d, 0.85), mat(0x166534, 0.85), mat(0x22c55e, 0.85)];

  function addTree(x, z, scale = 1.0, solid = true) {
    const ty = G.roadHeightAtX(x);
    const th = 2.6 * scale;
    const crownR = 1.8 * scale;
    const lMat = leafMats[Math.abs(Math.floor(x + z)) % leafMats.length];
    box(0.45 * scale, th, 0.45 * scale, trunkMat, x, ty + th * 0.5, z);
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(crownR, 0), lMat);
    crown.position.set(x, ty + th + crownR * 0.65, z);
    scene.add(crown);
    if (solid) addCollider(x, z, 0.45 * scale, 0.45 * scale);
  }

  function addHill(x, z, radius, height) {
    const hy = G.roadHeightAtX(x);
    const geo = new THREE.ConeGeometry(radius, height, 7);
    const hill = new THREE.Mesh(geo, height > 28 ? rockMat : hillMat);
    hill.position.set(x, hy + height * 0.42, z);
    hill.rotation.y = (x * 0.13) % Math.PI;
    scene.add(hill);
  }

  // Arvores principais da fazenda (mantendo o corredor do patio 100% livre!)
  const farmTrees = [
    [-22, -22, 1.15], [22, -22, 1.15], [-26, 2, 1.05], [25, -12, 1.1],
    [-26, 30, 1.2], [22, 32, 1.15], [40, -12, 1.05], [75, -12, 1.25], [78, 32, 1.2]
  ];
  farmTrees.forEach(([tx, tz, sc]) => addTree(tx, tz, sc, true));

  let seed = 77;
  function rand() {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  }

  // Morros e montanhas ao longo de toda a serra e horizonte
  for (let i = 0; i < 65; i++) {
    const mx = 60 - rand() * 6200;
    const side = rand() > 0.5 ? 1 : -1;
    const mz = 16 + side * (62 + rand() * 170);
    const rad = 22 + rand() * 34;
    const h = 18 + rand() * 38;
    addHill(mx, mz, rad, h);
  }

  // Mata nas margens da rodovia e na serra (sem nunca bloquear pista, garagem ou posto)
  for (let i = 0; i < 240; i++) {
    const tx = 50 - rand() * 4000;
    const side = rand() > 0.5 ? 1 : -1;
    const tz = 16 + side * (12.5 + rand() * 72);
    if (tx > -28 && tx < 28 && tz < 14) continue;
    addTree(tx, tz, 0.9 + rand() * 0.7, Math.abs(tz - 16) < 26);
  }
};
