window.buildWorld = function (scene) {
  const G = window.Game;
  G.colliders = [];

  function addBox(w, h, d, color, x, y, z, solid) {
    const mat = new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);

    if (solid) {
      G.colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2
      });
    }
    return mesh;
  }

  // Função global de altitude da rodovia e terreno (4 km para esquerda + 2 km até o posto)
  // Fazenda: x >= -240 (y = 0)
  // Subida leve: x = -240 até -1500 (sobe para y = 14m)
  // Subida íngreme: x = -2200 até -3950 (sobe para y = 56m)
  // Topo do Portal HAPPY CITY: x = -4000 (y = 56m)
  // Descida para Happy City: x = -4050 até -5200 (desce para y = 12m)
  // Avenida Happy City & Posto de Combustível (2 km após o portal): x = -6000 (y = 12m)
  G.getTerrainHeight = function (x, z) {
    const inRoadCorridor = Math.abs(z - 16) < 22;
    let roadY = 0;

    if (x >= -240) {
      roadY = 0;
    } else if (x >= -1500) {
      const t = (-240 - x) / 1260;
      const s = t * t * (3 - 2 * t);
      roadY = s * 14;
    } else if (x >= -2200) {
      roadY = 14;
    } else if (x >= -3950) {
      const t = (-2200 - x) / 1750;
      const s = t * t * (3 - 2 * t);
      roadY = 14 + s * 42;
    } else if (x >= -4050) {
      roadY = 56;
    } else if (x >= -5200) {
      const t = (-4050 - x) / 1150;
      const s = t * t * (3 - 2 * t);
      roadY = 56 - s * 44;
    } else {
      roadY = 12;
    }

    // Lombadas suaves da estrada para testar o molejo da suspensão
    let bump = 0;
    if (Math.abs(z - 16) < 6.5) {
      if (Math.abs(x - (-45)) < 1.1) bump = 0.14 * Math.cos(((x + 45) / 1.1) * (Math.PI / 2));
      if (Math.abs(x - (-185)) < 1.1) bump = 0.14 * Math.cos(((x + 185) / 1.1) * (Math.PI / 2));
      if (Math.abs(x - (-5880)) < 1.1) bump = 0.14 * Math.cos(((x + 5880) / 1.1) * (Math.PI / 2));
    }

    if (inRoadCorridor) return roadY + bump;
    return roadY;
  };

  // Luzes
  const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x365314, 0.90);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfffbeb, 0.90);
  sun.position.set(45, 70, 30);
  scene.add(sun);

  // Chão da fazenda e extensão do vale até Happy City
  const groundMat = new THREE.MeshLambertMaterial({ color: 0x4d7c0f });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(7600, 1400), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(-3100, -0.02, 0);
  scene.add(ground);

  // Pátio de terra da fazenda
  const dirt = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 36),
    new THREE.MeshLambertMaterial({ color: 0xd6a868 })
  );
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.set(-3, 0.01, -4);
  scene.add(dirt);

  // ==========================================
  // 1. GARAGEM DE ALVENARIA + BANCADA DE FERRAMENTAS
  // ==========================================
  addBox(17.5, 0.16, 8.6, 0x94a3b8, 7, 0.0, -6, false);
  for (let gx = 1.5; gx <= 12.5; gx += 5.5) {
    addBox(0.14, 0.17, 7.2, 0xfacc15, gx, 0.01, -6, false);
  }
  addBox(17.5, 3.8, 0.35, 0xbbf7d0, 7, 1.9, -10.1, true);
  addBox(0.35, 3.8, 8.4, 0xbbf7d0, 15.6, 1.9, -6, true);
  addBox(0.35, 3.8, 8.4, 0xbbf7d0, -1.6, 1.9, -6, true);

  [1.5, 7.0, 12.5].forEach((px) => {
    addBox(0.30, 3.7, 0.30, 0x78350f, px, 1.85, -2.0, true);
  });

  const garageRoof = addBox(18.4, 0.25, 9.4, 0x7c2d12, 7, 3.9, -6, false);
  garageRoof.rotation.x = 0.08;

  // Bancada vermelha encostada no fundo da garagem
  addBox(2.5, 0.88, 0.85, 0xdc2626, 11.5, 0.52, -9.1, true);
  addBox(2.56, 0.07, 0.91, 0x334155, 11.5, 0.96, -9.1, false);
  addBox(0.65, 0.42, 0.48, 0xb91c1c, 9.8, 0.29, -9.1, true);

  // ==========================================
  // 2. CASA DA FAZENDA (COM VARANDA E PORTA ABERTA)
  // ==========================================
  addBox(11.6, 0.70, 9.6, 0x78716c, -13, 0.0, -6, false);
  addBox(3.4, 0.20, 0.9, 0x9ca3af, -13, 0.10, -0.9, false);

  addBox(10.6, 3.3, 0.35, 0xfef3c7, -13, 2.0, -10.1, true);
  addBox(0.35, 3.3, 6.2, 0xfef3c7, -18.1, 2.0, -7.1, true);
  addBox(0.35, 3.3, 6.2, 0xfef3c7, -7.9, 2.0, -7.1, true);

  addBox(4.3, 3.3, 0.35, 0xfef3c7, -15.8, 2.0, -4.1, true);
  addBox(4.3, 3.3, 0.35, 0xfef3c7, -10.2, 2.0, -4.1, true);
  addBox(1.5, 1.0, 0.35, 0xfef3c7, -13.0, 3.15, -4.1, true);

  const openHouseDoor = addBox(1.15, 2.25, 0.08, 0x78350f, -13.68, 1.48, -3.55, false);
  openHouseDoor.rotation.y = 1.38;

  [-17.9, -14.3, -11.7, -8.1].forEach((px) => {
    addBox(0.24, 3.1, 0.24, 0x78350f, px, 1.9, -1.6, true);
  });

  const roofL = addBox(12.4, 0.25, 5.8, 0xc2410c, -13, 4.15, -8.2, false);
  roofL.rotation.x = -0.24;
  const roofR = addBox(12.4, 0.25, 5.8, 0xc2410c, -13, 4.15, -3.4, false);
  roofR.rotation.x = 0.24;

  // Interior da casa
  addBox(1.5, 0.55, 2.1, 0x1d4ed8, -16.6, 0.62, -8.6, true);
  addBox(1.4, 0.22, 0.5, 0xffffff, -16.6, 0.96, -9.2, false);
  addBox(1.9, 0.82, 0.85, 0x92400e, -9.6, 0.76, -8.9, true);
  addBox(0.85, 1.85, 0.85, 0xe2e8f0, -8.7, 1.28, -5.6, true);
  addBox(2.2, 0.75, 1.0, 0xb45309, -13.2, 0.72, -7.2, true);
     // ==========================================
  // 3. RODOVIA 3D COM SUBIDAS, LOMBADAS, GUARD-RAILS E VEGETAÇÃO (ATÉ x = -6500m)
  // ==========================================
  const roadMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
  const shoulderMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const railMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  const grassSlopeMat = new THREE.MeshLambertMaterial({ color: 0x65a30d });

  // Gera segmentos contínuos da rodovia desde a fazenda (+320m) até Happy City (-6500m)
  const segLen = 25;
  for (let x0 = 325; x0 > -6500; x0 -= segLen) {
    const x1 = x0 - segLen;
    const xm = (x0 + x1) * 0.5;
    const y0 = G.getTerrainHeight(x0, 16);
    const y1 = G.getTerrainHeight(x1, 16);
    const ym = (y0 + y1) * 0.5;
    const slopeAngle = Math.atan2(y1 - y0, x1 - x0); // inclinação ao longo do eixo X
    const fullLen = Math.hypot(x1 - x0, y1 - y0) + 0.35;

    // Aterro/talude verde sob a estrada elevada para não flutuar no ar
    if (ym > 0.2) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(fullLen, ym + 1.0, 26), grassSlopeMat);
      bank.position.set(xm, (ym - 1.0) * 0.5, 16);
      scene.add(bank);
    }

    // Pista asfáltica inclinada
    const roadSeg = new THREE.Mesh(new THREE.BoxGeometry(fullLen, 0.24, 10.6), roadMat);
    roadSeg.position.set(xm, ym - 0.11, 16);
    roadSeg.rotation.z = slopeAngle;
    scene.add(roadSeg);

    // Acostamentos laterais
    const shSeg = new THREE.Mesh(new THREE.BoxGeometry(fullLen, 0.20, 14.2), shoulderMat);
    shSeg.position.set(xm, ym - 0.12, 16);
    shSeg.rotation.z = slopeAngle;
    scene.add(shSeg);

    // Faixa dupla amarela central
    [-0.14, 0.14].forEach((lz) => {
      const yLine = new THREE.Mesh(new THREE.BoxGeometry(fullLen * 0.85, 0.03, 0.12), lineMat);
      yLine.position.set(xm, ym + 0.02, 16 + lz);
      yLine.rotation.z = slopeAngle;
      scene.add(yLine);
    });

    // Faixas brancas laterais
    [-4.6, 4.6].forEach((wz) => {
      const wLine = new THREE.Mesh(new THREE.BoxGeometry(fullLen * 0.70, 0.03, 0.14), whiteLineMat);
      wLine.position.set(xm, ym + 0.02, 16 + wz);
      wLine.rotation.z = slopeAngle;
      scene.add(wLine);
    });

    // Guard-rails nos trechos de serra (x < -220)
    if (xm < -220 && xm > -5300) {
      [-6.8, 6.8].forEach((rz) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(fullLen, 0.24, 0.16), railMat);
        rail.position.set(xm, ym + 0.58, 16 + rz);
        rail.rotation.z = slopeAngle;
        scene.add(rail);
      });
    }
  }

  // Lombadas físicas visíveis na pista
  [-45, -185, -5880].forEach((bx) => {
    const by = G.getTerrainHeight(bx, 16);
    const bumpMesh = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 10.4), lineMat);
    bumpMesh.position.set(bx, by - 0.05, 16);
    scene.add(bumpMesh);
  });

  // ==========================================
  // 4. PORTAL DE ENTRADA "HAPPY CITY" NO TOPO DA SERRA (x = -4000m)
  // ==========================================
  (function buildHappyCityPortal() {
    const px = -4000;
    const pz = 16;
    const py = G.getTerrainHeight(px, pz);
    const portal = new THREE.Group();
    portal.position.set(px, py, pz);
    portal.rotation.y = Math.PI / 2; // De frente para quem vem da direita (+X -> -X)
    scene.add(portal);

    const brickMat = new THREE.MeshLambertMaterial({ color: 0xb4532a });
    const stoneTrimMat = new THREE.MeshLambertMaterial({ color: 0xd6c299 });
    const emeraldMat = new THREE.MeshLambertMaterial({ color: 0x22c55e });
    const roofTileMat = new THREE.MeshLambertMaterial({ color: 0x9a3412 });

    // Duas torres principais de tijolinhos + torres laterais com arco de passagem
    [-8.4, 8.4].forEach((sideX) => {
      const sign = sideX > 0 ? 1 : -1;
      // Base de pedra e coluna principal
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 2.4), stoneTrimMat);
      base.position.set(sideX, 0.7, 0);
      portal.add(base);

      const tower = new THREE.Mesh(new THREE.BoxGeometry(2.0, 9.6, 2.0), brickMat);
      tower.position.set(sideX, 5.4, 0);
      portal.add(tower);

      // Painel verde-esmeralda na torre
      const gem = new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.6, 2.12), emeraldMat);
      gem.position.set(sideX, 5.6, 0);
      portal.add(gem);

      // Cúpula superior da torre
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.45, 2.35), stoneTrimMat);
      cap.position.set(sideX, 10.3, 0);
      portal.add(cap);
      const cupola = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 1.5), brickMat);
      cupola.position.set(sideX, 11.1, 0);
      portal.add(cupola);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.1, 4), roofTileMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(sideX, 12.3, 0);
      portal.add(roof);

      // Coluna externa formando o arco lateral de pedestres
      const outerX = sideX + sign * 3.6;
      const outerCol = new THREE.Mesh(new THREE.BoxGeometry(1.6, 6.2, 1.8), brickMat);
      outerCol.position.set(outerX, 3.1, 0);
      portal.add(outerCol);
      const outerTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 2.1), stoneTrimMat);
      outerTop.position.set(outerX, 6.3, 0);
      portal.add(outerTop);
      const sideArchBeam = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.3, 1.6), brickMat);
      sideArchBeam.position.set(sideX + sign * 1.8, 5.4, 0);
      portal.add(sideArchBeam);

      // Colisor das bases das torres para o carro não atravessar os pilares
      const worldCenter = new THREE.Vector3(sideX, 0, 0).applyMatrix4(portal.matrixWorld);
      G.colliders.push({
        minX: worldCenter.x - 1.2,
        maxX: worldCenter.x + 1.2,
        minZ: worldCenter.z - 1.2,
        maxZ: worldCenter.z + 1.2
      });
    });

    // Arco principal verde-esmeralda e tijolinhos atravessando toda a pista
    const mainArch = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.85, 1.7), emeraldMat);
    mainArch.position.set(0, 7.6, 0);
    portal.add(mainArch);

    const archTopTrim = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.42, 1.9), brickMat);
    archTopTrim.position.set(0, 8.65, 0);
    portal.add(archTopTrim);

    // Letreiro colorido "HAPPY CITY" no topo do portal (frente e verso)
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 1024;
    signCanvas.height = 256;
    const sctx = signCanvas.getContext('2d');
    sctx.fillStyle = '#e7d5b5';
    sctx.fillRect(0, 0, 1024, 256);
    sctx.strokeStyle = '#92400e';
    sctx.lineWidth = 18;
    sctx.strokeRect(9, 9, 1006, 238);

    const letters = [
      ['H', '#22c55e'], ['A', '#ef4444'], ['P', '#eab308'], ['P', '#3b82f6'], ['Y', '#22c55e'],
      [' ', '#000000'],
      ['C', '#ef4444'], ['I', '#0284c7'], ['T', '#22c55e'], ['Y', '#f59e0b']
    ];
    sctx.font = '900 132px "Arial Black", Impact, sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    letters.forEach(([ch, col], idx) => {
      const lx = 110 + idx * 88;
      sctx.fillStyle = '#1e293b';
      sctx.fillText(ch, lx + 5, 138);
      sctx.fillStyle = col;
      sctx.fillText(ch, lx, 132);
    });

    const signTex = new THREE.CanvasTexture(signCanvas);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 2.5, 0.55),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signBoard.position.set(0, 10.3, 0);
    portal.add(signBoard);
  })();
           // ==========================================
  // 5. HAPPY CITY (VALE APÓS O PORTAL) + POSTO DE COMBUSTÍVEL A 2 KM DO PORTAL (x = -6000m)
  // ==========================================
  const cityColors = [0xfef3c7, 0xfed7aa, 0xbae6fd, 0xd9f99d, 0xfecdd3];
  for (let cx = -5250; cx >= -6350; cx -= 55) {
    // Não constrói prédio exatamente em cima da área do posto (-6000)
    if (Math.abs(cx - (-6000)) < 55) continue;
    const cy = G.getTerrainHeight(cx, 16);
    const hL = 5 + ((Math.abs(cx) * 7) % 9);
    const hR = 5 + ((Math.abs(cx) * 13) % 8);
    const colL = cityColors[Math.abs(cx) % cityColors.length];
    const colR = cityColors[(Math.abs(cx) + 2) % cityColors.length];

    addBox(16, hL, 12, colL, cx, cy + hL / 2, 34, true);
    addBox(16, hR, 12, colR, cx - 18, cy + hR / 2, -2, true);
  }

  // Posto de Combustível exatamente 2 km (2000m) após o Portal (-4000 - 2000 = -6000)
  (function buildGasStation() {
    const gx = -6000;
    const gz = 31;
    const gy = G.getTerrainHeight(gx, 16);

    // Pátio de concreto do posto conectado à rodovia
    addBox(36, 0.22, 22, 0xcbd5e1, gx, gy - 0.08, gz - 3, false);

    // Cobertura iluminada do posto (verde e branco)
    addBox(22, 0.75, 11, 0x16a34a, gx, gy + 5.2, gz, false);
    addBox(22.4, 0.25, 11.4, 0xfacc15, gx, gy + 5.65, gz, false);

    // 4 Pilares da cobertura
    [[-8.5, gz - 3.6], [8.5, gz - 3.6], [-8.5, gz + 3.6], [8.5, gz + 3.6]].forEach(([px, pz]) => {
      addBox(0.45, 5.2, 0.45, 0xf8fafc, gx + px, gy + 2.6, pz, true);
    });

    // Loja de conveniência ao fundo do posto
    addBox(16, 4.2, 6.5, 0xf8fafc, gx, gy + 2.1, gz + 9.2, true);
    addBox(16.4, 0.5, 6.9, 0x15803d, gx, gy + 4.3, gz + 9.2, false);

    // 2 Ilhas de bombas de combustível
    [-4.2, 4.2].forEach((bx, idx) => {
      addBox(2.2, 0.22, 1.2, 0x64748b, gx + bx, gy + 0.11, gz, true);
      const pump = addBox(0.85, 1.65, 0.55, 0x22c55e, gx + bx, gy + 1.0, gz, true);

      // Hitbox de abastecimento na bomba (para abastecer o carro ou o galão)
      const pumpHit = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 2.2, 3.6),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      pumpHit.position.set(gx + bx, gy + 1.1, gz);
      pumpHit.userData = {
        action: 'stationRefuel',
        pumpNum: idx + 1,
        label: 'Bomba ' + (idx + 1) + ' • Gasolina R$ 6,45/L'
      };
      scene.add(pumpHit);
      if (G.interactables) G.interactables.push(pumpHit);
    });

    // Totem luminoso na beira da pista mostrando o preço do Piauí (R$ 6,45/L)
    addBox(0.35, 6.2, 0.35, 0x1e293b, gx + 14.5, gy + 3.1, gz - 8.5, true);
    const priceCanvas = document.createElement('canvas');
    priceCanvas.width = 256;
    priceCanvas.height = 256;
    const pctx = priceCanvas.getContext('2d');
    pctx.fillStyle = '#052e16';
    pctx.fillRect(0, 0, 256, 256);
    pctx.strokeStyle = '#4ade80';
    pctx.lineWidth = 10;
    pctx.strokeRect(8, 8, 240, 240);
    pctx.fillStyle = '#facc15';
    pctx.font = 'bold 34px sans-serif';
    pctx.textAlign = 'center';
    pctx.fillText('POSTO HAPPY', 128, 56);
    pctx.fillStyle = '#ffffff';
    pctx.font = 'bold 26px sans-serif';
    pctx.fillText('GASOLINA', 128, 112);
    pctx.fillStyle = '#4ade80';
    pctx.font = 'bold 54px monospace';
    pctx.fillText('R$ 6,45', 128, 178);
    pctx.fillStyle = '#cbd5e1';
    pctx.font = 'bold 20px sans-serif';
    pctx.fillText('PREÇO PIAUÍ / L', 128, 224);

    const totemBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 2.2, 0.35),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(priceCanvas) })
    );
    totemBoard.position.set(gx + 14.5, gy + 5.2, gz - 8.5);
    scene.add(totemBoard);
  })();

  // ==========================================
  // 6. ÁRVORES E MONTANHAS AO LONGO DA FAZENDA E DA SERRA
  // ==========================================
  function createTree(tx, tz) {
    const ty = G.getTerrainHeight(tx, tz);
    addBox(0.55, 2.6, 0.55, 0x78350f, tx, ty + 1.3, tz, true);
    const leaves = new THREE.Mesh(
      new THREE.DodecahedronGeometry(2.1, 0),
      new THREE.MeshLambertMaterial({ color: 0x15803d })
    );
    leaves.position.set(tx, ty + 3.6, tz);
    scene.add(leaves);
  }

  [
    [-25, -16], [24, -14], [26, 4], [-26, 4],
    [18, 30], [-14, 32], [44, -10], [-42, -12],
    [-120, -4], [-320, -2], [-650, 34], [-1100, -4],
    [-1800, 34], [-2500, -4], [-3100, 34], [-3700, -4],
    [-4150, -4], [-4150, 36], [-4700, -4], [-5500, 36]
  ].forEach(([tx, tz]) => createTree(tx, tz));

  // Montanhas low-poly ao fundo perto de Happy City
  [
    [-3950, -85, 58, 70], [-4250, 105, 64, 80], [-3650, 95, 48, 65], [-4600, -95, 52, 75]
  ].forEach(([mx, mz, mh, mr]) => {
    const mtn = new THREE.Mesh(
      new THREE.ConeGeometry(mr, mh, 6),
      new THREE.MeshLambertMaterial({ color: 0x4d7c0f })
    );
    mtn.position.set(mx, mh * 0.5 - 2, mz);
    scene.add(mtn);
  });
};
        
