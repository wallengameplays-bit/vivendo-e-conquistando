window.buildWorld = function (scene) {
  const G = window.Game;

  const matCache = new Map();
  const mat = (color, rough = 0.88, metal = 0.05) => {
    const key = `${color}_${rough}_${metal}`;
    if (!matCache.has(key)) {
      matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
    }
    return matCache.get(key);
  };

  const geoCache = new Map();
  const getBoxGeo = (w, h, d) => {
    const key = `${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`;
    if (!geoCache.has(key)) {
      geoCache.set(key, new THREE.BoxGeometry(w, h, d));
    }
    return geoCache.get(key);
  };

  const box = (w, h, d, material, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(getBoxGeo(w, h, d), material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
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

  const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x3f6212, 0.92);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfffbeb, 1.1);
  sun.position.set(60, 140, 45);
  scene.add(sun);

  // ==================== TRACADO CURVO E ONDULACOES DA RODOVIA ====================
  G.roadCenterZ = function (x) {
    if (x >= -140 || x <= -3940) return 16;
    const t = (-140 - x) / 3800;
    const env = Math.sin(t * Math.PI);
    const wave = Math.sin(t * Math.PI * 3.0) * 34 + Math.sin(t * Math.PI * 1.0) * 22;
    return 16 + env * wave;
  };

  G.roadHeightAtX = function (x) {
    if (x >= -120) return 0;
    if (x <= -3960) return 56;
    if (x > -920) {
      const t = (-120 - x) / 800;
      const env = Math.sin(t * Math.PI);
      return env * (2.6 + Math.sin(t * Math.PI * 3.0) * 1.6);
    }
    const t = (-920 - x) / 3040;
    const smooth = t * t * (3 - 2 * t);
    return smooth * 56;
  };

  G.speedBumps = [-45, -520, -3985, -4320, -5830];

  G.getBumpOffsetAt = function (x, z) {
    const cz = G.roadCenterZ(x);
    if (Math.abs(z - cz) > 5.4) return 0;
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
    if (x >= -2.0 && x <= 16.0 && z >= -11.75 && z <= -1.25) {
      return 0.08;
    }
    if (x >= -18.5 && x <= -7.5 && z >= -10.5 && z <= -1.5) {
      return 0.35;
    }
    // Piso do Posto Happy City elevado 18cm acima do asfalto para evitar z-fighting a 6000m
    if (x >= -6016 && x <= -5984 && z >= 21.45 && z <= 47.55) {
      return 56.18;
    }
    return G.roadHeightAtX(x) + G.getBumpOffsetAt(x, z);
  };

  // ==================== 1. TERRENOS BASE ====================
  const grassMat = mat(0x529b36, 0.96, 0.0);
  const hillMat = mat(0x45862c, 0.95, 0.0);
  const rockMat = mat(0x64748b, 0.92, 0.04);
  const dirtMat = mat(0xc8a46e, 0.96, 0.0);
  const asphaltMat = mat(0x28303d, 0.88, 0.05);
  const sidewalkMat = mat(0xcbd5e1, 0.9, 0.02);
  const curbMat = mat(0x94a3b8, 0.88, 0.04);
  const lineYellow = mat(0xfacc15, 0.6, 0.05);
  const lineWhite = mat(0xf8fafc, 0.6, 0.05);

  const lowerGround = new THREE.Mesh(new THREE.PlaneGeometry(1180, 1100), grassMat);
  lowerGround.rotation.x = -Math.PI / 2;
  lowerGround.position.set(-450, -0.05, 0);
  scene.add(lowerGround);

  const upperGround = new THREE.Mesh(new THREE.PlaneGeometry(2900, 1100), grassMat);
  upperGround.rotation.x = -Math.PI / 2;
  upperGround.position.set(-5410, 55.82, 0);
  scene.add(upperGround);

  const dirt = new THREE.Mesh(new THREE.PlaneGeometry(54, 28.5), dirtMat);
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.set(0, 0.005, -3.75);
  scene.add(dirt);

  // ==================== 2. RODOVIA CURVA E ONDULADA (OTIMIZADA PARA MOBILE) ====================
  const roadSegments = 115;
  const xStart = 120;
  const xEnd = -6500;
  const stepX = (xEnd - xStart) / roadSegments;

  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);

  for (let i = 0; i < roadSegments; i++) {
    const x0 = xStart + i * stepX;
    const x1 = x0 + stepX;
    const xm = (x0 + x1) * 0.5;

    const y0 = G.roadHeightAtX(x0);
    const y1 = G.roadHeightAtX(x1);
    const ym = (y0 + y1) * 0.5;

    const z0 = G.roadCenterZ(x0);
    const z1 = G.roadCenterZ(x1);
    const zm = (z0 + z1) * 0.5;

    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const horizLen = Math.hypot(dx, dz);
    const segLen = Math.hypot(horizLen, dy) + 0.65;

    const yawAngle = Math.atan2(dz, dx);
    const slopeAngle = Math.atan2(-dy, horizLen);

    const segGroup = new THREE.Group();
    segGroup.position.set(xm, ym, zm);
    segGroup.rotation.order = 'YXZ';
    segGroup.rotation.y = -yawAngle;
    segGroup.rotation.z = slopeAngle;
    scene.add(segGroup);

    const addScaledBox = (w, h, d, m, lx, ly, lz) => {
      const mesh = new THREE.Mesh(unitBoxGeo, m);
      mesh.scale.set(w, h, d);
      mesh.position.set(lx, ly, lz);
      segGroup.add(mesh);
      return mesh;
    };

    addScaledBox(segLen, 0.24, 10.8, asphaltMat, 0, -0.11, 0);

    if (ym > 0.04) {
      const bankH = ym + 2.5;
      addScaledBox(segLen + 0.25, bankH, 11.6, hillMat, 0, -0.25 - bankH * 0.5, 0);
    }

    if (x0 < -110 && x1 > -3990) {
      const sideH = Math.max(8, ym + 10);
      addScaledBox(segLen + 0.8, sideH, 240, hillMat, 0, -0.16 - sideH * 0.5, -125.4);
      addScaledBox(segLen + 0.8, sideH, 240, hillMat, 0, -0.16 - sideH * 0.5, 125.4);
    }

    addScaledBox(segLen, 0.03, 0.22, lineWhite, 0, 0.015, -5.0);
    addScaledBox(segLen, 0.03, 0.22, lineWhite, 0, 0.015, 5.0);
    addScaledBox(segLen, 0.03, 0.26, lineYellow, 0, 0.015, 0);
  }

  // ==================== LOMBADAS ARREDONDADAS NA PISTA ====================
  const sharedBumpGeo = new THREE.CylinderGeometry(1.45, 1.45, 10.4, 16, 1, false, 0, Math.PI);
  sharedBumpGeo.rotateZ(Math.PI * 0.5);
  sharedBumpGeo.rotateY(Math.PI * 0.5);
  sharedBumpGeo.scale(1.0, 0.12, 1.0);

  G.speedBumps.forEach((bx) => {
    const by = G.roadHeightAtX(bx);
    const bz = G.roadCenterZ(bx);
    const bumpMesh = new THREE.Mesh(sharedBumpGeo, lineYellow);
    bumpMesh.position.set(bx, by + 0.005, bz);
    scene.add(bumpMesh);
  });

  // ==================== 3. GARAGEM, BANCADA DE MADEIRA ENCOSTADA E CASA ====================
  const wallMat = mat(0x86efac, 0.9, 0.02);
  const woodMat = mat(0x78350f, 0.85, 0.05);
  const plankMat = mat(0x92400e, 0.72, 0.06);
  const plankDarkMat = mat(0x6b2c0a, 0.78, 0.05);
  const floorMat = mat(0xe2e8f0, 0.8, 0.05);

  box(18, 0.08, 10.5, floorMat, 7, 0.04, -6.5);
  box(18, 4.4, 0.35, wallMat, 7, 2.2, -11.6);
  addCollider(7, -11.6, 18, 0.55);

  box(0.35, 4.4, 10.5, wallMat, -1.8, 2.2, -6.5);
  addCollider(-1.8, -6.5, 0.55, 10.5);

  box(0.35, 4.4, 10.5, wallMat, 15.8, 2.2, -6.5);
  addCollider(15.8, -6.5, 0.55, 10.5);

  box(19.2, 0.25, 11.8, woodMat, 7, 4.5, -6.5, 0.04, 0, 0);

  [-1.6, 4.2, 10.0, 15.6].forEach((px) => {
    box(0.35, 4.4, 0.35, woodMat, px, 2.2, -1.4);
    addCollider(px, -1.4, 0.40, 0.40);
  });

  const wbX = 11.8;
  const wbZ = -10.82;
  const wbLen = 7.6;
  const wbDepth = 1.18;

  [-3.55, 0, 3.55].forEach((ox) => {
    [-0.46, 0.46].forEach((oz) => {
      box(0.14, 0.82, 0.14, plankDarkMat, wbX + ox, 0.49, wbZ + oz);
    });
  });

  box(wbLen - 0.15, 0.06, wbDepth - 0.14, plankDarkMat, wbX, 0.30, wbZ);
  box(wbLen - 0.10, 0.22, wbDepth - 0.12, woodMat, wbX, 0.77, wbZ);

  [-0.38, 0, 0.38].forEach((oz, idx) => {
    box(wbLen, 0.08, 0.36, idx === 1 ? woodMat : plankMat, wbX, 0.92, wbZ + oz);
  });
  box(wbLen, 0.11, 0.05, plankDarkMat, wbX, 0.905, wbZ + wbDepth * 0.5);
  addCollider(wbX, wbZ, wbLen, wbDepth);

  box(11, 0.35, 9, floorMat, -13, 0.175, -6);
  box(9.5, 3.6, 7.5, mat(0xfef3c7, 0.9), -13, 2.15, -6.6);
  box(10.6, 1.4, 8.6, woodMat, -13, 4.5, -6.6);
  addCollider(-13, -6.6, 9.6, 7.6);

  // ==================== 4. PORTAL HAPPY CITY (x = -3960) ====================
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

  // ==================== 5. HAPPY CITY (CALCADAS E PREDIOS OTIMIZADOS) ====================
  const cityY = 56.0;
  const buildingColors = [0xfde68a, 0xbae6fd, 0xfecdd3, 0xd9f99d, 0xe9d5ff, 0xfed7aa, 0xcbd5e1];
  const windowMat = mat(0x1e293b, 0.25, 0.7);
  const doorMat = mat(0x475569, 0.5, 0.4);

  const cityBlocks = [];
  const crossStreetsX = [];
  for (let bx = -4010; bx > -5760; bx -= 210) {
    cityBlocks.push({ xStart: bx, xEnd: bx - 194 });
    crossStreetsX.push(bx - 202);
  }

  crossStreetsX.forEach((sx) => {
    box(13.0, 0.2, 62.0, asphaltMat, sx, cityY - 0.09, -20.4);
    box(0.18, 0.03, 58.0, lineYellow, sx, cityY + 0.015, -20.4);
    box(13.0, 0.2, 62.0, asphaltMat, sx, cityY - 0.09, 52.4);
    box(0.18, 0.03, 58.0, lineYellow, sx, cityY + 0.015, 52.4);
  });

  cityBlocks.forEach((blk, bIdx) => {
    const bw = Math.abs(blk.xEnd - blk.xStart);
    const bxm = (blk.xStart + blk.xEnd) * 0.5;

    box(bw, 0.22, 32.6, sidewalkMat, bxm, cityY + 0.03, -5.7);
    box(bw, 0.24, 0.35, curbMat, bxm, cityY + 0.04, 10.45);

    box(bw, 0.22, 32.6, sidewalkMat, bxm, cityY + 0.03, 37.7);
    box(bw, 0.24, 0.35, curbMat, bxm, cityY + 0.04, 21.55);

    let cursorX = blk.xStart - 10;
    let pCount = 0;
    while (cursorX > blk.xEnd + 10) {
      const pw = 16 + ((bIdx * 3 + pCount * 5) % 8);
      const pdL = 13 + ((pCount * 4) % 6);
      const phL = 10 + ((bIdx * 5 + pCount * 7) % 14);
      const colL = buildingColors[(bIdx + pCount) % buildingColors.length];

      const bzL = 5.2 - pdL * 0.5;
      box(pw, phL + 0.4, pdL, mat(colL, 0.82), cursorX, cityY + (phL - 0.2) * 0.5, bzL);
      box(1.6, 2.4, 0.2, doorMat, cursorX, cityY + 1.3, 5.25);
      for (let wy = 4.5; wy < phL - 1.5; wy += 4.2) {
        box(pw * 0.65, 1.2, 0.2, windowMat, cursorX, cityY + wy, 5.25);
      }
      addCollider(cursorX, bzL, pw, pdL);

      const pdR = 13 + (((pCount + 2) * 3) % 6);
      const phR = 11 + ((bIdx * 4 + pCount * 6) % 15);
      const colR = buildingColors[(bIdx + pCount + 3) % buildingColors.length];
      const bzR = 26.8 + pdR * 0.5;
      box(pw, phR + 0.4, pdR, mat(colR, 0.82), cursorX, cityY + (phR - 0.2) * 0.5, bzR);
      box(1.6, 2.4, 0.2, doorMat, cursorX, cityY + 1.3, 26.75);
      for (let wy = 4.5; wy < phR - 1.5; wy += 4.2) {
        box(pw * 0.65, 1.2, 0.2, windowMat, cursorX, cityY + wy, 26.75);
      }
      addCollider(cursorX, bzR, pw, pdR);

      cursorX -= pw + 10.5;
      pCount++;
    }
  });

  // ==================== 6. POSTO HAPPY CITY (PISO SEM Z-FIGHTING + BOMBAS INTERATIVAS) ====================
  const gasX = -6000;
  const gasY = 56.18; // Piso do posto 18cm acima do asfalto para evitar flicker/z-fighting a 6000m
  const gasZ = 34.5;
  const stationFloor = mat(0xdbeafe, 0.85, 0.05);
  const canopyGreen = mat(0x15803d, 0.5, 0.25);
  const canopyYellow = mat(0xfacc15, 0.4, 0.3);

  // Laje grossa do posto (de 55.90 ate 56.18) com rampa suave na entrada (z = 21.4)
  box(32, 0.28, 26.1, stationFloor, gasX, 56.04, gasZ);
  box(32, 0.18, 1.4, curbMat, gasX, 56.06, 21.3, 0.14, 0, 0);

  // Loja de conveniencia
  box(16, 4.0, 6.8, mat(0xfef3c7, 0.85), gasX, gasY + 2.0, gasZ + 8.6);
  box(16.6, 0.45, 7.4, canopyGreen, gasX, gasY + 4.2, gasZ + 8.6);
  addCollider(gasX, gasZ + 8.6, 16, 6.8);

  // Cobertura sustentada apenas por 3 COLUNAS CENTRAIS alinhadas na linha das bombas
  box(26, 0.75, 12.0, canopyGreen, gasX, gasY + 5.35, gasZ - 2.0);
  box(26.4, 0.25, 12.4, canopyYellow, gasX, gasY + 5.80, gasZ - 2.0);
  [-8.5, 0, 8.5].forEach((ox) => {
    box(0.62, 5.2, 0.62, mat(0x94a3b8, 0.5, 0.5), gasX + ox, gasY + 2.6, gasZ - 2.0);
    addCollider(gasX + ox, gasZ - 2.0, 0.72, 0.72);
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

  G.fuelPumps = [];

  function buildFuelPump(px, pz, fuelType, label, pricePerLiter, bodyHex, accentHex) {
    box(2.8, 0.18, 1.5, mat(0x64748b, 0.85, 0.15), px, gasY + 0.09, pz);
    addCollider(px, pz, 1.4, 0.9);

    const pumpGroup = new THREE.Group();
    pumpGroup.position.set(px, gasY + 0.18, pz);
    scene.add(pumpGroup);

    const addPart = (w, h, d, m, x, y, z) => {
      const mesh = new THREE.Mesh(getBoxGeo(w, h, d), m);
      mesh.position.set(x, y, z);
      pumpGroup.add(mesh);
      return mesh;
    };

    addPart(1.08, 0.18, 0.70, mat(0x1e293b, 0.6, 0.5), 0, 0.09, 0);
    addPart(0.94, 1.08, 0.58, mat(bodyHex, 0.45, 0.25), 0, 0.72, 0);
    addPart(0.14, 0.68, 0.62, mat(0x334155, 0.5, 0.6), -0.46, 1.52, 0);
    addPart(0.14, 0.68, 0.62, mat(0x334155, 0.5, 0.6), 0.46, 1.52, 0);
    addPart(1.16, 0.34, 0.72, mat(accentHex, 0.4, 0.3), 0, 1.96, 0);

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
    addPart(0.16, 0.36, 0.24, mat(0x0f172a, 0.6, 0.5), 0.56, 1.15, 0);

    const nozzleGroup = new THREE.Group();
    const restPos = new THREE.Vector3(px + 0.64, gasY + 1.35, pz);
    const anchorPos = new THREE.Vector3(px + 0.54, gasY + 0.83, pz);
    nozzleGroup.position.copy(restPos);
    scene.add(nozzleGroup);

    const nozzleMat = mat(fuelType === 'gasoline' ? 0x22c55e : 0xfacc15, 0.35, 0.45);
    const spoutMat = mat(0xcbd5e1, 0.25, 0.85);
    const grip = new THREE.Mesh(getBoxGeo(0.14, 0.28, 0.18), nozzleMat);
    const body = new THREE.Mesh(getBoxGeo(0.16, 0.16, 0.32), nozzleMat);
    body.position.set(0, 0.08, -0.05);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.32, 8), spoutMat);
    spout.rotation.x = Math.PI * 0.35;
    spout.position.set(0, 0.14, -0.24);
    nozzleGroup.add(grip, body, spout);

    const pumpObj = {
      id: `pump_${fuelType}`,
      fuelType,
      label,
      pricePerLiter,
      position: new THREE.Vector3(px, gasY + 0.18, pz),
      anchorPos,
      restPos,
      nozzleGroup,
      hoseMesh: null,
      syncHose: null,
      updatePumpScreen,
      litersDispensed: 0,
      totalCost: 0
    };

    const targetData = {
      action: 'pumpNozzle',
      pump: pumpObj,
      label: `Pegar bico: ${label} (R$ ${pricePerLiter.toFixed(2)}/L)`
    };

    // Registra TODAS as pecas visiveis da bomba e do bico para pegar de primeira!
    pumpGroup.children.forEach((child) => {
      child.userData = targetData;
      G.interactables.push(child);
    });
    nozzleGroup.children.forEach((child) => {
      child.userData = targetData;
      G.interactables.push(child);
    });

    const hoseMat = mat(0x111827, 0.85, 0.1);
    const hoseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.0, 6), hoseMat);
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

  buildFuelPump(gasX + 4.2, gasZ - 2.0, 'gasoline', 'GASOLINA', 6.45, 0x16a34a, 0xfacc15);
  buildFuelPump(gasX - 4.2, gasZ - 2.0, 'diesel', 'DIESEL S10', 6.15, 0xca8a04, 0x1e293b);

  // ==================== 7. MATA E MORROS COM GEOMETRIA COMPARTILHADA ====================
  const trunkMat = mat(0x713f12, 0.9);
  const leafMats = [mat(0x15803d, 0.85), mat(0x166534, 0.85), mat(0x22c55e, 0.85)];
  const sharedTrunkGeo = new THREE.BoxGeometry(0.45, 2.6, 0.45);
  const sharedCrownGeo = new THREE.DodecahedronGeometry(1.8, 0);
  const sharedHillGeo = new THREE.ConeGeometry(1, 1, 6);

  function addTree(x, z, scale = 1.0, solid = true) {
    const ty = G.roadHeightAtX(x);
    const lMat = leafMats[Math.abs(Math.floor(x + z)) % leafMats.length];

    const trunk = new THREE.Mesh(sharedTrunkGeo, trunkMat);
    trunk.scale.set(scale, scale, scale);
    trunk.position.set(x, ty + 1.3 * scale, z);
    scene.add(trunk);

    const crown = new THREE.Mesh(sharedCrownGeo, lMat);
    crown.scale.set(scale, scale, scale);
    crown.position.set(x, ty + 3.77 * scale, z);
    scene.add(crown);

    if (solid) addCollider(x, z, 0.45 * scale, 0.45 * scale);
  }

  function addHill(x, z, radius, height) {
    const hy = G.roadHeightAtX(x);
    const hill = new THREE.Mesh(sharedHillGeo, height > 28 ? rockMat : hillMat);
    hill.scale.set(radius, height, radius);
    hill.position.set(x, hy + height * 0.42, z);
    hill.rotation.y = (x * 0.13) % Math.PI;
    scene.add(hill);
  }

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

  for (let i = 0; i < 45; i++) {
    const mx = 60 - rand() * 6200;
    const side = rand() > 0.5 ? 1 : -1;
    const cz = G.roadCenterZ(mx);
    const mz = cz + side * (64 + rand() * 170);
    const rad = 22 + rand() * 34;
    const h = 18 + rand() * 38;
    addHill(mx, mz, rad, h);
  }

  for (let i = 0; i < 140; i++) {
    const tx = 50 - rand() * 4000;
    const side = rand() > 0.5 ? 1 : -1;
    const cz = G.roadCenterZ(tx);
    const tz = cz + side * (12.5 + rand() * 72);
    if (tx > -28 && tx < 28 && tz < 14) continue;
    addTree(tx, tz, 0.9 + rand() * 0.7, Math.abs(tz - cz) < 26);
  }
};
