window.buildWorld = function (scene) {
  const G = window.Game;
  G.colliders = [];
  G.fuelPumps = [];
  G.interactables = G.interactables || [];
  G.houseOpenables = [];

  // Casa e garagem ao fundo (Z ≈ -41.5), mantendo terreiro amplo na frente
  const dz = -28;
  const shedX = 9.5;
  const shedZ = -13.5 + dz; // -41.5
  const shedW = 13.6;
  const shedD = 7.6;
  const hFront = 3.6;
  const hBack = 5.0;

  const benchX = 12.8;
  const benchZ = shedZ - shedD / 2 + 0.62;
  const benchW = 5.6;
  const benchD = 1.05;
  const benchTopY = 0.96;

  // Casa com varanda ao redor: área interna baseada na planta real (9.6m x 14.5m)
  const houseX = -10.2;
  const houseZ = -41.2;
  const houseW = 9.6;
  const houseD = 14.5;
  const verandaW = 3.2;
  const wallH = 3.75;
  const wallT = 0.24;
  const floorY = 0.26;

  // Coordenadas do Posto Happy City
  const cityY = 48.0;
  const stX = -4340;
  const stZ = -18;

  // Coordenadas do Quebra-mola na entrada de Happy City
  const bumpX = -4242.5;
  const bumpHalfLen = 0.95;
  const bumpHeight = 0.17;

  // Coordenadas de Wall City (portal no topo a +2000m e cidade descendo para o vale)
  const wallCityPortalX = 2000;
  const wallBumpX = 1972.5;
  const wallCityBaseY = 18.0;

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

  function registerOpenable(pivot, hitMesh, openRotY, openRotX, label, extraUpdater, kind) {
    const resolvedKind = kind || (/janela|vitrô/i.test(label || '') ? 'window' : 'door');
    const entry = {
      pivot,
      baseRotY: pivot.rotation.y || 0,
      baseRotX: pivot.rotation.x || 0,
      open: false,
      anim: 0,
      openRotY: openRotY || 0,
      openRotX: openRotX || 0,
      label,
      kind: resolvedKind,
      extraUpdater: extraUpdater || null
    };
    hitMesh.userData = {
      action: 'toggleHouseOpenable',
      openable: entry,
      label
    };
    G.interactables.push(hitMesh);
    G.houseOpenables.push(entry);
    return entry;
  }

  // ==================== CURVA DE ALTURA CONTÍNUA ====================
  G.getTerrainHeight = function (x, z) {
    if (x >= -120 && x <= 140) return 0;
    if (x > 140) {
      // Sobe do vale (Y=0) até o cume do Portal Wall City em X=2000 (Y=42m)
      if (x <= 1965) {
        const tUp = (x - 140) / (1965 - 140);
        const climbPeak = 42.0 * (tUp * tUp * (3 - 2 * tUp));
        const envUp = Math.sin(tUp * Math.PI);
        const valleyRoll = Math.sin(tUp * Math.PI * 3.5) * 5.0 * envUp;
        return climbPeak + valleyRoll;
      }
      // Platô plano no topo para o quebra-mola e o Portal (X=1965 até X=2025)
      if (x <= 2025) return 42.0;
      // Descida panorâmica após o portal até o vale plano de Wall City (X=2025 até X=2420)
      if (x < 2420) {
        const tDown = (x - 2025) / (2420 - 2025);
        const smoothDown = tDown * tDown * (3 - 2 * tDown);
        return 42.0 - (42.0 - wallCityBaseY) * smoothDown;
      }
      // Vale plano povoado de Wall City (X >= 2420)
      return wallCityBaseY;
    }
    if (x <= -4250) return 48.0;

    const span = -4250 - (-120);
    const t = Math.max(0, Math.min(1, (x - (-120)) / span));
    const baseClimb = 48.0 * (t * t * (3 - 2 * t));
    const waveEnv = Math.sin(t * Math.PI);

    const mainSerra = Math.sin(t * Math.PI * 5.5) * 11.5 * waveEnv;
    const longSlope = Math.cos(t * Math.PI * 2.5 - 0.5) * 6.5 * waveEnv;
    const secondaryRoll = Math.sin(t * Math.PI * 13) * 2.2 * waveEnv;

    return baseClimb + mainSerra + longSlope + secondaryRoll;
  };

  G.getSurfaceY = function (x, z, currentY) {
    const terrainY = G.getTerrainHeight ? G.getTerrainHeight(x, z) : 0;
    let bestY = terrainY;

    if (z >= -7.2 && z <= 7.2 && x <= 3050 && x >= -4650) {
      bestY = Math.max(bestY, terrainY + (Math.abs(z) <= 5.2 ? 0.055 : 0.04));
    }

    if (Math.abs(z) <= 6.2 && (Math.abs(x - bumpX) <= bumpHalfLen || Math.abs(x - wallBumpX) <= bumpHalfLen)) {
      const activeBumpX = Math.abs(x - bumpX) <= bumpHalfLen ? bumpX : wallBumpX;
      const roadBaseY = terrainY + 0.055;
      const norm = (x - activeBumpX) / bumpHalfLen;
      const profile = Math.cos(norm * (Math.PI / 2));
      bestY = Math.max(bestY, roadBaseY + bumpHeight * Math.max(0, profile));
    }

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
      // Vala de oficina alinhada na vaga do Barão 76 (X = 5.2, Z = -40.8)
      const pitCenterX = 5.2;
      const pitHalfW = 0.62;
      const pitMinZ = -43.35;
      const pitMaxZ = -38.15;
      const stairMaxZ = -36.55;
      const pitFloorY = -1.35;
      const isCarQuery = typeof currentY === 'object' && currentY !== null && currentY.isVehicle;

      if (!isCarQuery && Math.abs(x - pitCenterX) <= pitHalfW && z >= pitMinZ && z <= stairMaxZ) {
        // Verifica se existe grelha colocada nesse quarto da vala (incluindo a escada)
        const fullPitLen = stairMaxZ - pitMinZ;
        const grateIdx = Math.max(0, Math.min(3, Math.floor(((z - pitMinZ) / fullPitLen) * 4)));
        if (G.pitGrates && G.pitGrates[grateIdx]) {
          return 0.04;
        }
        if (z <= pitMaxZ) {
          return pitFloorY;
        }
        // Rampa/escada frontal de acesso à vala (Z de -38.15 até -36.55)
        const tStep = (z - pitMaxZ) / (stairMaxZ - pitMaxZ);
        const rawStepY = pitFloorY + tStep * (0.04 - pitFloorY);
        const quantStep = Math.round(rawStepY / 0.23) * 0.23;
        return Math.min(0.04, Math.max(pitFloorY, quantStep));
      }
      bestY = Math.max(bestY, 0.04);
    }

    const hMinX = houseX - houseW / 2 - verandaW;
    const hMaxX = houseX + houseW / 2 + verandaW;
    const hMinZ = houseZ - houseD / 2 - verandaW;
    const hMaxZ = houseZ + houseD / 2 + verandaW;
    if (x >= hMinX && x <= hMaxX && z >= hMinZ && z <= hMaxZ) {
      bestY = Math.max(bestY, floorY);
    }

    if (x >= stX - 17.0 && x <= stX + 17.0 && z >= -29.2 && z <= -7.2) {
      bestY = Math.max(bestY, cityY + 0.045);
    }

    // Superfície do DETRAN (estacionamento, calçada e rampa central)
    if (G.detranGroup && G.detranGroup.position) {
      const dx = G.detranGroup.position.x;
      const dz = G.detranGroup.position.z;
      const lx = x - dx;
      const lz = z - dz;
      const baseY = G.detranGroup.position.y || 0;
      if (lx >= -13.0 && lx <= 13.0 && lz >= -23.0 && lz <= -18.0) {
        if (Math.abs(lx) <= 4.0) {
          bestY = Math.max(bestY, baseY + 0.08); // Rampa central rebaixada
        } else {
          bestY = Math.max(bestY, baseY + 0.22); // Calçada elevada
        }
      } else if (lx >= -13.0 && lx <= 13.0 && lz > -18.0 && lz <= -6.0) {
        bestY = Math.max(bestY, baseY + 0.085); // Pátio / estacionamento
      }
    }

    return bestY;
  };

  G.getCarGroundY = function (x, z, currentY) {
    return G.getSurfaceY(x, z, { isVehicle: true, y: currentY });
  };

  // ==================== TERRENO E RODOVIA ONDULADA ====================
  const roadStartX = 3050;
  const roadEndX = -4650;
  const stepX = 2;

  function buildRibbonSegment(segStartX, segEndX, zLeft, zRight, yOffset, color, roadDevLabel) {
    const segSteps = Math.max(1, Math.floor((segStartX - segEndX) / stepX));
    const positions = [];
    const normals = [];
    const indices = [];

    for (let i = 0; i <= segSteps; i++) {
      const x = segStartX - i * stepX;
      const y = G.getTerrainHeight(x, 0) + yOffset;
      const yNext = G.getTerrainHeight(x - stepX, 0) + yOffset;
      const slope = (yNext - y) / (-stepX);
      const len = Math.hypot(slope, 1);
      const nx = -slope / len;
      const ny = 1 / len;

      positions.push(x, y, zLeft);
      positions.push(x, y, zRight);
      normals.push(nx, ny, 0, nx, ny, 0);

      if (i < segSteps) {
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
    if (roadDevLabel) {
      mesh.userData = { devLabel: roadDevLabel };
      G.interactables.push(mesh);
    }
    scene.add(mesh);
    return mesh;
  }

  function buildRibbon(zLeft, zRight, yOffset, color, isRoadSurface) {
    if (!isRoadSurface) {
      return buildRibbonSegment(roadStartX, roadEndX, zLeft, zRight, yOffset, color, null);
    }
    buildRibbonSegment(roadStartX, wallCityPortalX, zLeft, zRight, yOffset, color, 'Rodovia Wall City');
    buildRibbonSegment(wallCityPortalX, -4270, zLeft, zRight, yOffset, color, 'Rodovia Principal');
    buildRibbonSegment(-4270, roadEndX, zLeft, zRight, yOffset, color, 'Rodovia Happy City');
  }

  // Terreno verde ao redor do fosso (recortado na abertura da vala em X: 4.58..5.82, Z: -43.35..-36.55)
  buildRibbon(-360, -43.35, -0.02, 0x4ade80, false);
  buildRibbon(-36.55, -7.2, -0.02, 0x4ade80, false);
  {
    const grassPitMat = new THREE.MeshLambertMaterial({ color: 0x4ade80, side: THREE.DoubleSide });
    const gLeft = new THREE.Mesh(new THREE.PlaneGeometry(4.58 - (-120), 6.8), grassPitMat);
    gLeft.rotation.x = -Math.PI / 2;
    gLeft.position.set((-120 + 4.58) / 2, -0.02, -39.95);
    gLeft.receiveShadow = true;
    scene.add(gLeft);

    const gRight = new THREE.Mesh(new THREE.PlaneGeometry(140 - 5.82, 6.8), grassPitMat);
    gRight.rotation.x = -Math.PI / 2;
    gRight.position.set((5.82 + 140) / 2, -0.02, -39.95);
    gRight.receiveShadow = true;
    scene.add(gRight);
  }
  buildRibbon(7.2, 360, -0.02, 0x4ade80, false);

  buildRibbon(-7.2, 7.2, 0.04, 0x475569, false);
  buildRibbon(-5.2, 5.2, 0.055, 0x334155, true);
  buildRibbon(-5.05, -4.85, 0.07, 0xf8fafc, false);
  buildRibbon(4.85, 5.05, 0.07, 0xf8fafc, false);
  buildRibbon(-0.14, 0.14, 0.07, 0xfacc15, false);

  // ==================== SISTEMA AUTOMÁTICO DE POSTES E REDE ELÉTRICA ====================
  G.streetLightBulbs = [];
  G.streetLightPoints = [];

  const poleMat = new THREE.MeshLambertMaterial({ color: 0x64748b });      // Concreto cinza
  const poleBaseMat = new THREE.MeshLambertMaterial({ color: 0x475569 });  // Base do poste
  const crossArmMat = new THREE.MeshLambertMaterial({ color: 0x334155 });  // Cruzeta
  const insulatorMat = new THREE.MeshLambertMaterial({ color: 0x1e293b }); // Isoladores
  const lampHeadMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });  // Luminária metálica
  const lampGlowOffMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1 });
  const lampGlowOnMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const wireMat = new THREE.LineBasicMaterial({ color: 0x111827 });        // Fios escuros

  function createSingleStreetLight(px, pz, rotY, addPointLight) {
    const baseY = G.getTerrainHeight(px, pz);
    const poleGroup = new THREE.Group();
    poleGroup.position.set(px, baseY, pz);
    poleGroup.rotation.y = rotY;

    // Base de concreto reforçada
    const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.4, 8), poleBaseMat);
    footing.position.y = 0.2;
    poleGroup.add(footing);

    // Poste principal de concreto (7.6m de altura)
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 7.6, 8), poleMat);
    shaft.position.y = 3.8;
    shaft.castShadow = true;
    poleGroup.add(shaft);

    // Cruzeta no topo (perpendicular ao braço da luminária, acompanhando a rua)
    const crossArmY = 7.35;
    const crossArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 2.2), crossArmMat);
    crossArm.position.set(0, crossArmY, 0);
    poleGroup.add(crossArm);

    // Mãos francesas (suportes diagonais em V abaixo da cruzeta)
    const braceGeo = new THREE.BoxGeometry(0.05, 0.05, 0.92);
    const braceL = new THREE.Mesh(braceGeo, crossArmMat);
    braceL.position.set(0, crossArmY - 0.34, -0.34);
    braceL.rotation.x = Math.PI / 4;
    poleGroup.add(braceL);

    const braceR = new THREE.Mesh(braceGeo, crossArmMat);
    braceR.position.set(0, crossArmY - 0.34, 0.34);
    braceR.rotation.x = -Math.PI / 4;
    poleGroup.add(braceR);

    // 3 Isoladores de porcelana em cima da cruzeta
    const insulatorOffsetsZ = [-0.95, 0, 0.95];
    insulatorOffsetsZ.forEach((iz) => {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.22, 6), insulatorMat);
      ins.position.set(0, crossArmY + 0.18, iz);
      poleGroup.add(ins);
    });

    // Braço inclinado da luminária (apontado para +Z local, que é o centro da rua)
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 2.75, 6), crossArmMat);
    arm.position.set(0, 5.85, 1.02);
    arm.rotation.x = 0.88;
    poleGroup.add(arm);

    // Ponta curvada para frente segurando a luminária
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.72, 6), crossArmMat);
    tip.position.set(0, 6.68, 2.28);
    tip.rotation.x = 1.42;
    poleGroup.add(tip);

    // Luminária oval estilo rede pública
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.62), lampHeadMat);
    head.position.set(0, 6.72, 2.55);
    poleGroup.add(head);

    // Lâmpada (acende à noite)
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.44), lampGlowOffMat);
    bulb.position.set(0, 6.62, 2.55);
    poleGroup.add(bulb);
    G.streetLightBulbs.push(bulb);

    // Luz real otimizada (1 a cada 2 postes para não pesar no FPS)
    if (addPointLight) {
      const pLight = new THREE.PointLight(0xfef3c7, 0, 28);
      pLight.position.set(0, 6.1, 2.55);
      pLight.visible = false;
      poleGroup.add(pLight);
      G.streetLightPoints.push(pLight);
    }

    scene.add(poleGroup);

    G.colliders.push({
      minX: px - 0.24,
      maxX: px + 0.24,
      minZ: pz - 0.24,
      maxZ: pz + 0.24
    });

    // Retorna os pontos de conexão dos fios no mundo (para ligar até o próximo poste)
    const worldY = baseY + crossArmY + 0.22;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const toWorld = (lx, ly, lz) => new THREE.Vector3(
      px + lx * cosR + lz * sinR,
      ly,
      pz - lx * sinR + lz * cosR
    );

    return {
      topWires: insulatorOffsetsZ.map((iz) => toWorld(0, worldY, iz)),
      lowWire: toWorld(0, baseY + 5.1, 0)
    };
  }

  // Cria um fio com leve barriga natural (catenária) entre dois pontos
  function connectWire(pA, pB, sag) {
    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(6));
    scene.add(new THREE.Line(geo, wireMat));
  }

  G.addStreetLights = function (x1, z1, x2, z2, opts = {}) {
    const spacing = opts.spacing || 28;
    const offset = opts.offset || 7.8;
    const mode = opts.mode || 'left';
    const realLightEvery = opts.realLightEvery || 2;

    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 1) return;

    const dirX = dx / len;
    const dirZ = dz / len;
    const perpX = -dirZ;
    const perpZ = dirX;

    let prevLeft = null;
    let prevRight = null;

    const steps = Math.floor(len / spacing);
    for (let i = 0; i <= steps; i++) {
      const dist = i * spacing;
      const cx = x1 + dirX * dist;
      const cz = z1 + dirZ * dist;
      const isNearHouseYard = (cx >= -28 && cx <= 28);
      const useRealLight = (i % realLightEvery === 0);

      if (mode === 'both' || mode === 'left') {
        const lx = cx + perpX * offset;
        const lz = cz + perpZ * offset;
        if (!(isNearHouseYard && lz < 0)) {
          const rotY = Math.atan2(-perpX, -perpZ);
          const cur = createSingleStreetLight(lx, lz, rotY, useRealLight);
          if (prevLeft) {
            for (let w = 0; w < 3; w++) connectWire(prevLeft.topWires[w], cur.topWires[w], 0.55);
            connectWire(prevLeft.lowWire, cur.lowWire, 0.72);
          }
          prevLeft = cur;
        } else {
          prevLeft = null;
        }
      }

      if (mode === 'both' || mode === 'right') {
        const rx = cx - perpX * offset;
        const rz = cz - perpZ * offset;
        if (!(isNearHouseYard && rz < 0)) {
          const rotY = Math.atan2(perpX, perpZ);
          const cur = createSingleStreetLight(rx, rz, rotY, useRealLight);
          if (prevRight) {
            for (let w = 0; w < 3; w++) connectWire(prevRight.topWires[w], cur.topWires[w], 0.55);
            connectWire(prevRight.lowWire, cur.lowWire, 0.72);
          }
          prevRight = cur;
        } else {
          prevRight = null;
        }
      }
    }
  };

  let _streetLightsLastNight = null;
  function syncAllStreetLights() {
    const h = (typeof G.gameHour === 'number') ? ((G.gameHour % 24) + 24) % 24 : 12;
    const isNight = (h >= 17.5 || h < 6.0);
    if (isNight === _streetLightsLastNight) return;
    _streetLightsLastNight = isNight;
    const mat = isNight ? lampGlowOnMat : lampGlowOffMat;
    G.streetLightBulbs.forEach((b) => { b.material = mat; });
    G.streetLightPoints.forEach((l) => {
      l.intensity = isNight ? 1.45 : 0;
      l.visible = isNight;
    });
  }
  setInterval(syncAllStreetLights, 500);
  syncAllStreetLights();

  // Happy City e Wall City com postes + fios ligando um no outro
  G.addStreetLights(-4270, 0, -4600, 0, { spacing: 28, offset: 7.8, mode: 'left', realLightEvery: 2 });
  G.addStreetLights(2440, 0, 3000, 0, { spacing: 28, offset: 7.8, mode: 'left', realLightEvery: 2 });

  // ==================== QUEBRA-MOLA + PLACAS ====================
  function buildSpeedBumpAndSigns() {
    const roadBaseY = G.getTerrainHeight(bumpX, 0) + 0.055;
    const roadWidth = 10.3;

    const bumpGroup = new THREE.Group();
    bumpGroup.position.set(bumpX, roadBaseY, 0);

    const bumpGeo = new THREE.CylinderGeometry(bumpHalfLen, bumpHalfLen, roadWidth, 20, 1, false, 0, Math.PI);
    bumpGeo.rotateZ(Math.PI / 2);
    bumpGeo.rotateY(Math.PI / 2);
    bumpGeo.scale(1, bumpHeight / bumpHalfLen, 1);

    const bumpMesh = new THREE.Mesh(bumpGeo, new THREE.MeshLambertMaterial({ color: 0x334155 }));
    bumpMesh.receiveShadow = true;
    bumpMesh.castShadow = false;
    bumpGroup.add(bumpMesh);

    const stripeCv = document.createElement('canvas');
    stripeCv.width = 512;
    stripeCv.height = 128;
    const stCtx = stripeCv.getContext('2d');
    stCtx.fillStyle = '#334155';
    stCtx.fillRect(0, 0, stripeCv.width, stripeCv.height);
    stCtx.fillStyle = '#facc15';
    for (let sx = -128; sx < stripeCv.width + 128; sx += 44) {
      stCtx.beginPath();
      stCtx.moveTo(sx, 0);
      stCtx.lineTo(sx + 22, 0);
      stCtx.lineTo(sx + 54, stripeCv.height);
      stCtx.lineTo(sx + 32, stripeCv.height);
      stCtx.closePath();
      stCtx.fill();
    }

    const stripeTex = new THREE.CanvasTexture(stripeCv);
    const stripeGeo = new THREE.CylinderGeometry(bumpHalfLen + 0.006, bumpHalfLen + 0.006, roadWidth - 0.12, 20, 1, true, 0, Math.PI);
    stripeGeo.rotateZ(Math.PI / 2);
    stripeGeo.rotateY(Math.PI / 2);
    stripeGeo.scale(1, bumpHeight / bumpHalfLen, 1);

    const stripeMesh = new THREE.Mesh(stripeGeo, new THREE.MeshLambertMaterial({ map: stripeTex, side: THREE.DoubleSide }));
    bumpGroup.add(stripeMesh);
    scene.add(bumpGroup);

    function createBumpSign(signX, signZ, rotY, mode) {
      const groundY = G.getTerrainHeight(signX, signZ);
      const signGroup = new THREE.Group();
      signGroup.position.set(signX, groundY, signZ);
      signGroup.rotation.y = rotY;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 3.25, 10), new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
      post.position.y = 1.625;
      post.castShadow = true;
      signGroup.add(post);

      const footing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.42), new THREE.MeshLambertMaterial({ color: 0x64748b }));
      footing.position.y = 0.11;
      signGroup.add(footing);

      const cv = document.createElement('canvas');
      cv.width = 512;
      cv.height = 512;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 26;
      ctx.strokeRect(24, 24, 464, 464);

      ctx.save();
      ctx.translate(256, 256);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#0f172a';

      if (mode === 'arrowLeft') {
        ctx.fillRect(-195, -24, 390, 32);
        ctx.beginPath();
        ctx.arc(0, -24, 96, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.translate(-12, 92);
        ctx.rotate(-Math.PI / 6);
        ctx.beginPath();
        ctx.moveTo(-88, 0);
        ctx.lineTo(-22, -40);
        ctx.lineTo(-22, -16);
        ctx.lineTo(78, -16);
        ctx.lineTo(78, 16);
        ctx.lineTo(-22, 16);
        ctx.lineTo(-22, 40);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillRect(-195, 16, 390, 28);
        ctx.beginPath();
        ctx.arc(0, 16, 98, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();

        ctx.font = '900 58px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('100m', 0, 58);
      }
      ctx.restore();

      const signTex = new THREE.CanvasTexture(cv);
      const plateSize = 1.25;
      const plateGroup = new THREE.Group();
      plateGroup.position.set(0, 2.75, 0.08);
      plateGroup.rotation.z = Math.PI / 4;

      const plateBack = new THREE.Mesh(new THREE.BoxGeometry(plateSize + 0.04, plateSize + 0.04, 0.04), new THREE.MeshLambertMaterial({ color: 0x334155 }));
      plateBack.castShadow = true;
      plateGroup.add(plateBack);

      const plateFront = new THREE.Mesh(new THREE.PlaneGeometry(plateSize, plateSize), new THREE.MeshBasicMaterial({ map: signTex }));
      plateFront.position.z = 0.022;
      plateGroup.add(plateFront);

      signGroup.add(plateGroup);
      scene.add(signGroup);

      G.colliders.push({
        minX: signX - 0.16,
        maxX: signX + 0.16,
        minZ: signZ - 0.16,
        maxZ: signZ + 0.16
      });
    }

    createBumpSign(bumpX + 100, -6.7, Math.PI / 2, '100m');
    createBumpSign(bumpX - 100, 6.7, -Math.PI / 2, '100m');
    createBumpSign(bumpX, -6.7, Math.PI / 2, 'arrowLeft');
    createBumpSign(bumpX, 6.7, -Math.PI / 2, 'arrowLeft');

    // Quebra-mola e placas da entrada de Wall City (+1972.5m)
    const wallBumpBaseY = G.getTerrainHeight(wallBumpX, 0) + 0.055;
    const wallBumpGroup = bumpGroup.clone();
    wallBumpGroup.position.set(wallBumpX, wallBumpBaseY, 0);
    scene.add(wallBumpGroup);

    createBumpSign(wallBumpX + 100, -6.7, Math.PI / 2, '100m');
    createBumpSign(wallBumpX - 100, 6.7, -Math.PI / 2, '100m');
    createBumpSign(wallBumpX, -6.7, Math.PI / 2, 'arrowLeft');
    createBumpSign(wallBumpX, 6.7, -Math.PI / 2, 'arrowLeft');
  }

  buildSpeedBumpAndSigns();

  // ==================== ÁRVORES E MONTANHAS ====================
  function isBlockedForTree(x, z) {
    if (z > -8.6 && z < 8.6) return true;
    if (x >= shedX - shedW / 2 - 2.0 && x <= shedX + shedW / 2 + 2.0 && z >= shedZ - shedD / 2 - 2.0 && z <= -7.2) {
      return true;
    }
    if (
      x >= houseX - houseW / 2 - verandaW - 2.0 &&
      x <= houseX + houseW / 2 + verandaW + 2.0 &&
      z >= houseZ - houseD / 2 - verandaW - 2.0 &&
      z <= -7.2
    ) {
      return true;
    }
    if (x >= -28 && x <= 28 && z >= -54 && z <= -7.2) return true;
    return false;
  }

  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b3e26 });
  const foliageDarkMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
  const foliageBrightMat = new THREE.MeshLambertMaterial({ color: 0x22c55e });
  const roundLeafA = new THREE.MeshLambertMaterial({ color: 0x16a34a });
  const roundLeafB = new THREE.MeshLambertMaterial({ color: 0x22c55e });

  function addPineTree(x, z, scale = 1, withCollider = false) {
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

  addRoundTree(-26.5, -45.5, 1.15, false);
  addRoundTree(25.5, -45.5, 1.2, false);
  addPineTree(28.5, -43.5, 1.05, false);

  for (let tx = 1940; tx >= -4220; tx -= 26) {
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

  for (let mx = 2950; mx >= -4350; mx -= 190) {
    if (mx > -140 && mx < 180) continue;
    const mIdx = Math.abs(Math.round(mx / 190));
    addMountain(mx, -78 - (mIdx % 3) * 28, 52 + (mIdx % 3) * 14, 34 + (mIdx % 4) * 10, mIdx % 2 === 0 ? mtnDarkMat : mtnMidMat);
    addMountain(mx - 65, 72 + ((mIdx + 1) % 3) * 28, 56 + ((mIdx + 1) % 3) * 14, 36 + ((mIdx + 2) % 4) * 10, mIdx % 2 === 0 ? mtnMidMat : mtnRidgeMat);
  }

  // ==================== TERREIRO AMPLIADO (RENTE À PAREDE EXTERNA DO FOSSO) ====================
  {
    const pitOuterMinX = 4.40;
    const pitOuterMaxX = 6.00;
    const pitOuterMinZ = -43.53;
    const pitOuterMaxZ = -36.50;

    const yardMinX = -28;
    const yardMaxX = 30;
    const yardMinZ = -51;
    const yardMaxZ = -7;
    const yardY = 0.005;

    // Faixa esquerda do terreiro (encostada por fora da parede esquerda do fosso)
    addBox(pitOuterMinX - yardMinX, 0.04, yardMaxZ - yardMinZ, 0xd6a86c, (yardMinX + pitOuterMinX) / 2, yardY, (yardMinZ + yardMaxZ) / 2, 0, 0, 0, false, true, false);
    // Faixa direita do terreiro (encostada por fora da parede direita do fosso)
    addBox(yardMaxX - pitOuterMaxX, 0.04, yardMaxZ - yardMinZ, 0xd6a86c, (pitOuterMaxX + yardMaxX) / 2, yardY, (yardMinZ + yardMaxZ) / 2, 0, 0, 0, false, true, false);
    // Faixa traseira (encostada por fora da parede traseira do fosso)
    addBox(pitOuterMaxX - pitOuterMinX, 0.04, pitOuterMinZ - yardMinZ, 0xd6a86c, (pitOuterMinX + pitOuterMaxX) / 2, yardY, (yardMinZ + pitOuterMinZ) / 2, 0, 0, 0, false, true, false);
    // Faixa frontal (logo após o último degrau da escada)
    addBox(pitOuterMaxX - pitOuterMinX, 0.04, yardMaxZ - pitOuterMaxZ, 0xd6a86c, (pitOuterMinX + pitOuterMaxX) / 2, yardY, (pitOuterMaxZ + yardMaxZ) / 2, 0, 0, 0, false, true, false);
  }

  // ==================== CASA PRINCIPAL (9.6m x 14.5m + VARANDA AO REDOR) ====================
  const creamWall = 0xe8dec8;
  const innerWall = 0xf4ede0;
  const woodDark = 0x6b3e26;
  const woodMid = 0x8b5a2b;
  const modernFrameColor = 0x1e293b;
  const glassColor = 0xbae6fd;

  const totalW = houseW + verandaW * 2;
  const totalD = houseD + verandaW * 2;

  addBox(totalW, floorY, totalD, 0xd6b892, houseX, floorY / 2, houseZ, 0, 0, 0, true, true, false);
  addBox(houseW, 0.04, houseD, 0xf5efe2, houseX, floorY + 0.02, houseZ, 0, 0, 0, false, true, false);

  const xL = houseX - houseW / 2;
  const xR = houseX + houseW / 2;
  const zF = houseZ + houseD / 2;
  const zB = houseZ - houseD / 2;
  const wyMid = floorY + wallH / 2;

  const frontDoorX = xL + 3.00;
  const frontDoorW = 1.35;
  const stepsCenterX = frontDoorX + frontDoorW / 2;

  addBox(2.25, 0.13, 0.45, 0xcbd5e1, stepsCenterX, 0.065, houseZ + totalD / 2 + 0.22, 0, 0, 0, true, true, false);
  addBox(2.45, 0.13, 0.45, 0xe2e8f0, stepsCenterX, 0.195, houseZ + totalD / 2 + 0.08, 0, 0, 0, true, true, false);
  for (let p = 0; p < 4; p++) {
    addBox(1.15, 0.04, 0.85, 0xcbd5e1, stepsCenterX, 0.02, houseZ + totalD / 2 + 1.0 + p * 1.25, 0, 0, 0, false, true, false);
  }

  const minPX = houseX - totalW / 2 + 0.2;
  const maxPX = houseX + totalW / 2 - 0.2;
  const minPZ = houseZ - totalD / 2 + 0.2;
  const maxPZ = houseZ + totalD / 2 - 0.2;

  const frontColLeftX = stepsCenterX - 1.48;
  const frontColRightX = stepsCenterX + 1.48;

  const perimeterPosts = [
    [minPX, maxPZ],
    [frontColLeftX, maxPZ],
    [frontColRightX, maxPZ],
    [maxPX, maxPZ],
    [minPX, minPZ],
    [houseX - 2.6, minPZ],
    [houseX + 2.6, minPZ],
    [maxPX, minPZ],
    [minPX, houseZ - 3.4],
    [minPX, houseZ + 3.4],
    [maxPX, houseZ - 3.4],
    [maxPX, houseZ + 3.4]
  ];

  const postH = 2.48;
  perimeterPosts.forEach(([px, pz]) => {
    addBox(0.22, postH, 0.22, woodDark, px, floorY + postH / 2, pz, 0, 0, 0, true, true, true);
  });

  const frontPostZ = maxPZ;
  const beamY = floorY + 2.28;
  const leftRailLen = Math.max(0.5, frontColLeftX - minPX);
  const rightRailLen = Math.max(0.5, maxPX - frontColRightX);

  addBox(leftRailLen, 0.14, 0.16, woodMid, minPX + leftRailLen / 2, beamY, frontPostZ, 0, 0, 0, true, true, false);
  addBox(rightRailLen, 0.14, 0.16, woodMid, frontColRightX + rightRailLen / 2, beamY, frontPostZ, 0, 0, 0, true, true, false);

  const railY = floorY + 0.48;
  const railTopY = railY + 0.42;
  addBox(leftRailLen, 0.07, 0.10, woodMid, minPX + leftRailLen / 2, railTopY, frontPostZ, 0, 0, 0, true, false, true);
  addBox(rightRailLen, 0.07, 0.10, woodMid, frontColRightX + rightRailLen / 2, railTopY, frontPostZ, 0, 0, 0, true, false, true);

  addBox(totalW - 0.4, 0.07, 0.10, woodMid, houseX, railTopY, minPZ, 0, 0, 0, true, false, true);
  addBox(0.10, 0.07, totalD - 0.4, woodMid, minPX, railTopY, houseZ, 0, 0, 0, true, false, true);
  addBox(0.10, 0.07, totalD - 0.4, woodMid, maxPX, railTopY, houseZ, 0, 0, 0, true, false, true);

  for (let b = -6; b <= 6; b++) {
    const bx = houseX + b * 1.05;
    if (bx < frontColLeftX - 0.15 || bx > frontColRightX + 0.15) {
      addBox(0.05, 0.82, 0.05, woodMid, bx, railY, frontPostZ, 0, 0, 0, false, false, false);
    }
    addBox(0.05, 0.82, 0.05, woodMid, bx, railY, minPZ, 0, 0, 0, false, false, false);
  }
  for (let s = -9; s <= 9; s++) {
    addBox(0.05, 0.82, 0.05, woodMid, minPX, railY, houseZ + s * 1.02, 0, 0, 0, false, false, false);
    addBox(0.05, 0.82, 0.05, woodMid, maxPX, railY, houseZ + s * 1.02, 0, 0, 0, false, false, false);
  }

  // ==================== PAREDES EXTERNAS ====================
  const winW = 1.45;

  addBox(0.35, wallH, wallT, creamWall, xL + 0.175, wyMid, zF, 0, 0, 0, true, true, true);
  addBox(winW, 1.05, wallT, creamWall, xL + 0.35 + winW / 2, floorY + 0.525, zF, 0, 0, 0, true, true, true);
  addBox(winW, wallH - 2.05, wallT, creamWall, xL + 0.35 + winW / 2, floorY + 2.05 + (wallH - 2.05) / 2, zF, 0, 0, 0, true, true, false);
  addBox(1.20, wallH, wallT, creamWall, xL + 2.40, wyMid, zF, 0, 0, 0, true, true, true);
  addBox(frontDoorW + 0.06, wallH - 2.15, wallT, creamWall, frontDoorX + frontDoorW / 2, floorY + 2.15 + (wallH - 2.15) / 2, zF, 0, 0, 0, true, true, false);
  addBox(1.90, wallH, wallT, creamWall, xL + 5.30, wyMid, zF, 0, 0, 0, true, true, true);
  addBox(winW, 1.05, wallT, creamWall, xL + 6.25 + winW / 2, floorY + 0.525, zF, 0, 0, 0, true, true, true);
  addBox(winW, wallH - 2.05, wallT, creamWall, xL + 6.25 + winW / 2, floorY + 2.05 + (wallH - 2.05) / 2, zF, 0, 0, 0, true, true, false);
  addBox(1.90, wallH, wallT, creamWall, xL + 8.65, wyMid, zF, 0, 0, 0, true, true, true);

  addBox(0.40, wallH, wallT, creamWall, xL + 0.20, wyMid, zB, 0, 0, 0, true, true, true);
  addBox(0.45, 1.75, wallT, creamWall, xL + 0.625, floorY + 0.875, zB, 0, 0, 0, true, true, true);
  addBox(0.45, wallH - 2.20, wallT, creamWall, xL + 0.625, floorY + 2.20 + (wallH - 2.20) / 2, zB, 0, 0, 0, true, true, false);
  addBox(1.30, wallH, wallT, creamWall, xL + 1.50, wyMid, zB, 0, 0, 0, true, true, true);
  addBox(0.90, wallH - 2.15, wallT, creamWall, xL + 2.575, floorY + 2.15 + (wallH - 2.15) / 2, zB, 0, 0, 0, true, true, false);
  addBox(2.00, wallH, wallT, creamWall, xL + 4.00, wyMid, zB, 0, 0, 0, true, true, true);
  addBox(winW, 1.05, wallT, creamWall, xL + 5.00 + winW / 2, floorY + 0.525, zB, 0, 0, 0, true, true, true);
  addBox(winW, wallH - 2.05, wallT, creamWall, xL + 5.00 + winW / 2, floorY + 2.05 + (wallH - 2.05) / 2, zB, 0, 0, 0, true, true, false);
  addBox(3.15, wallH, wallT, creamWall, xL + 8.025, wyMid, zB, 0, 0, 0, true, true, true);

  addBox(wallT, wallH, 5.35, creamWall, xL, wyMid, zF - 2.675, 0, 0, 0, true, true, true);
  addBox(wallT, 1.05, winW, creamWall, xL, floorY + 0.525, zF - 5.35 - winW / 2, 0, 0, 0, true, true, true);
  addBox(wallT, wallH - 2.05, winW, creamWall, xL, floorY + 2.05 + (wallH - 2.05) / 2, zF - 5.35 - winW / 2, 0, 0, 0, true, true, false);
  addBox(wallT, wallH, 7.70, creamWall, xL, wyMid, zF - 10.65, 0, 0, 0, true, true, true);

  addBox(wallT, wallH, 7.60, creamWall, xR, wyMid, zF - 3.80, 0, 0, 0, true, true, true);
  addBox(wallT, 1.05, winW, creamWall, xR, floorY + 0.525, zF - 7.60 - winW / 2, 0, 0, 0, true, true, true);
  addBox(wallT, wallH - 2.05, winW, creamWall, xR, floorY + 2.05 + (wallH - 2.05) / 2, zF - 7.60 - winW / 2, 0, 0, 0, true, true, false);
  addBox(wallT, wallH, 5.45, creamWall, xR, wyMid, zF - 11.775, 0, 0, 0, true, true, true);

  // ==================== DIVISÓRIAS INTERNAS ====================
  const xRightRooms = xR - 4.10;
  const zKitchenWall = zB + 4.00;
  const zSuiteFrontWall = zF - 4.20;
  const zQVisFrontWall = zF - 6.20;

  addBox(0.16, wallH, 4.00, innerWall, xL + 1.20, wyMid, zB + 2.00, 0, 0, 0, true, false, true);
  addBox(0.25, wallH, 0.16, innerWall, xL + 0.125, wyMid, zKitchenWall, 0, 0, 0, true, false, true);
  addBox(0.75, wallH - 2.10, 0.16, innerWall, xL + 0.625, floorY + 2.10 + (wallH - 2.10) / 2, zKitchenWall, 0, 0, 0, true, false, false);
  addBox(0.25, wallH, 0.16, innerWall, xL + 1.125, wyMid, zKitchenWall, 0, 0, 0, true, false, true);

  addBox(0.50, wallH, 0.16, innerWall, xL + 1.45, wyMid, zKitchenWall, 0, 0, 0, true, false, true);
  addBox(1.65, wallH - 2.10, 0.16, innerWall, xL + 2.525, floorY + 2.10 + (wallH - 2.10) / 2, zKitchenWall, 0, 0, 0, true, false, false);
  addBox(6.25, wallH, 0.16, innerWall, xL + 6.475, wyMid, zKitchenWall, 0, 0, 0, true, false, true);

  addBox(0.16, wallH, 4.20, innerWall, xRightRooms, wyMid, zF - 2.10, 0, 0, 0, true, false, true);

  addBox(0.35, wallH, 0.16, innerWall, xRightRooms + 0.175, wyMid, zSuiteFrontWall, 0, 0, 0, true, false, true);
  addBox(0.85, wallH - 2.10, 0.16, innerWall, xRightRooms + 0.775, floorY + 2.10 + (wallH - 2.10) / 2, zSuiteFrontWall, 0, 0, 0, true, false, false);
  addBox(1.95, wallH, 0.16, innerWall, xRightRooms + 2.175, wyMid, zSuiteFrontWall, 0, 0, 0, true, false, true);
  addBox(0.75, wallH - 2.10, 0.16, innerWall, xR - 0.575, floorY + 2.10 + (wallH - 2.10) / 2, zSuiteFrontWall, 0, 0, 0, true, false, false);
  addBox(0.20, wallH, 0.16, innerWall, xR - 0.10, wyMid, zSuiteFrontWall, 0, 0, 0, true, false, true);

  addBox(0.16, wallH, 2.00, innerWall, xR - 2.50, wyMid, zF - 5.20, 0, 0, 0, true, false, true);

  addBox(0.35, wallH, 0.16, innerWall, xRightRooms + 0.175, wyMid, zQVisFrontWall, 0, 0, 0, true, false, true);
  addBox(0.85, wallH - 2.10, 0.16, innerWall, xRightRooms + 0.775, floorY + 2.10 + (wallH - 2.10) / 2, zQVisFrontWall, 0, 0, 0, true, false, false);
  addBox(2.90, wallH, 0.16, innerWall, xRightRooms + 2.65, wyMid, zQVisFrontWall, 0, 0, 0, true, false, true);

  const qVisSideLen = zQVisFrontWall - zKitchenWall;
  if (qVisSideLen > 0.05) {
    addBox(0.16, wallH, qVisSideLen, innerWall, xRightRooms, wyMid, zKitchenWall + qVisSideLen / 2, 0, 0, 0, true, false, true);
  }

  // ==================== PORTAS E JANELAS MODERNAS DE VIDRO DE CORRER ====================
  function makePivotGlassDoor(x, y, z, w, h, label) {
    const pivotOffset = 0.24;
    const piv = new THREE.Group();
    piv.position.set(x + pivotOffset, y, z);
    scene.add(piv);

    const frameMat = new THREE.MeshLambertMaterial({ color: woodDark });
    const glassMat = new THREE.MeshLambertMaterial({
      color: glassColor,
      transparent: true,
      opacity: 0.46
    });

    const centerOffX = w / 2 - pivotOffset;

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.065), frameMat);
    topRail.position.set(centerOffX, h - 0.08, 0);
    topRail.castShadow = true;
    piv.add(topRail);

    const botRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, 0.065), frameMat);
    botRail.position.set(centerOffX, 0.09, 0);
    botRail.castShadow = true;
    piv.add(botRail);

    const leftStile = new THREE.Mesh(new THREE.BoxGeometry(0.18, h - 0.34, 0.065), frameMat);
    leftStile.position.set(-pivotOffset + 0.09, h / 2, 0);
    leftStile.castShadow = true;
    piv.add(leftStile);

    const rightWoodPanelW = 0.62;
    const rightWoodPanel = new THREE.Mesh(new THREE.BoxGeometry(rightWoodPanelW, h - 0.34, 0.065), frameMat);
    rightWoodPanel.position.set(w - pivotOffset - rightWoodPanelW / 2, h / 2, 0);
    rightWoodPanel.castShadow = true;
    piv.add(rightWoodPanel);

    const glassW = w - 0.18 - rightWoodPanelW;
    const glassPane = new THREE.Mesh(new THREE.BoxGeometry(glassW, h - 0.34, 0.022), glassMat);
    glassPane.position.set(-pivotOffset + 0.18 + glassW / 2, h / 2, 0);
    piv.add(glassPane);

    const barMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    [-0.045, 0.045].forEach((oz) => {
      const pullBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.85, 0.032), barMat);
      pullBar.position.set(w - pivotOffset - 0.14, h * 0.48, oz);
      piv.add(pullBar);
    });

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.16, h + 0.1, 0.28),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(centerOffX, h / 2, 0);
    piv.add(hit);

    registerOpenable(piv, hit, -1.32, 0, label, null, 'door');
  }

  function makeSwingDoor(x, y, z, w, h, rotYBase, openDeltaY, label) {
    const piv = new THREE.Group();
    piv.position.set(x, y, z);
    piv.rotation.y = rotYBase;
    scene.add(piv);

    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, 0.06),
      new THREE.MeshLambertMaterial({ color: woodDark })
    );
    leaf.position.set(w / 2, h / 2, 0);
    leaf.castShadow = true;
    piv.add(leaf);

    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.14, 0.09),
      new THREE.MeshLambertMaterial({ color: 0xe2e8f0 })
    );
    handle.position.set(w - 0.10, h * 0.45, 0.04);
    piv.add(handle);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.15, h + 0.1, 0.24),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(w / 2, h / 2, 0);
    piv.add(hit);

    registerOpenable(piv, hit, openDeltaY, 0, label, null, 'door');
  }

  function makeModernSlidingGlassWindow(x, y, z, w, h, rotYBase, label) {
    const winRoot = new THREE.Group();
    winRoot.position.set(x, y, z);
    winRoot.rotation.y = rotYBase;
    scene.add(winRoot);

    const frameMat = new THREE.MeshLambertMaterial({ color: modernFrameColor });
    const glassMat = new THREE.MeshLambertMaterial({
      color: glassColor,
      transparent: true,
      opacity: 0.44
    });
    const handleMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });

    const frameT = 0.042;
    const frameD = 0.11;

    const topTrack = new THREE.Mesh(new THREE.BoxGeometry(w, frameT, frameD), frameMat);
    topTrack.position.set(w / 2, h - frameT / 2, 0);
    winRoot.add(topTrack);

    const botTrack = new THREE.Mesh(new THREE.BoxGeometry(w, frameT, frameD), frameMat);
    botTrack.position.set(w / 2, frameT / 2, 0);
    winRoot.add(botTrack);

    const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, frameD), frameMat);
    leftJamb.position.set(frameT / 2, h / 2, 0);
    winRoot.add(leftJamb);

    const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(frameT, h, frameD), frameMat);
    rightJamb.position.set(w - frameT / 2, h / 2, 0);
    winRoot.add(rightJamb);

    const sashW = w / 2 + 0.01;
    const sashH = h - frameT * 2;
    const stT = 0.032;

    function buildGlassSash(zOffset, withHandle) {
      const sash = new THREE.Group();
      sash.position.set(0, frameT, zOffset);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(sashW, stT, 0.028), frameMat);
      topBar.position.set(sashW / 2, sashH - stT / 2, 0);
      sash.add(topBar);

      const botBar = new THREE.Mesh(new THREE.BoxGeometry(sashW, stT, 0.028), frameMat);
      botBar.position.set(sashW / 2, stT / 2, 0);
      sash.add(botBar);

      const lBar = new THREE.Mesh(new THREE.BoxGeometry(stT, sashH, 0.028), frameMat);
      lBar.position.set(stT / 2, sashH / 2, 0);
      sash.add(lBar);

      const rBar = new THREE.Mesh(new THREE.BoxGeometry(stT, sashH, 0.028), frameMat);
      rBar.position.set(sashW - stT / 2, sashH / 2, 0);
      sash.add(rBar);

      const pane = new THREE.Mesh(
        new THREE.BoxGeometry(sashW - stT * 2, sashH - stT * 2, 0.014),
        glassMat
      );
      pane.position.set(sashW / 2, sashH / 2, 0);
      sash.add(pane);

      if (withHandle) {
        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.14, 0.044), handleMat);
        latch.position.set(sashW - stT - 0.02, sashH * 0.48, 0);
        sash.add(latch);
      }

      return sash;
    }

    const fixedSash = buildGlassSash(-0.022, false);
    fixedSash.position.x = 0;
    winRoot.add(fixedSash);

    const slidingSash = buildGlassSash(0.022, true);
    const closedSlideX = w - sashW;
    const openSlideX = 0.03;
    slidingSash.position.x = closedSlideX;
    winRoot.add(slidingSash);

    const dummyPivot = new THREE.Group();
    winRoot.add(dummyPivot);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.14, h + 0.12, 0.24),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(w / 2, h / 2, 0);
    winRoot.add(hit);

    registerOpenable(dummyPivot, hit, 0, 0, label, (animVal) => {
      slidingSash.position.x = closedSlideX + (openSlideX - closedSlideX) * animVal;
    }, 'window');
  }

  function makeVitroBasculante(x, y, z, w, h, label) {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    scene.add(root);

    const frameMat = new THREE.MeshLambertMaterial({ color: modernFrameColor });
    const glassMat = new THREE.MeshLambertMaterial({ color: glassColor, transparent: true, opacity: 0.52 });

    const piv = new THREE.Group();
    piv.position.set(w / 2, h / 2, 0);
    root.add(piv);

    const sash = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.035), frameMat);
    piv.add(sash);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w - 0.07, h - 0.07, 0.018), glassMat);
    piv.add(pane);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.26),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(w / 2, h / 2, 0);
    root.add(hit);

    registerOpenable(piv, hit, 0, -0.75, label, null, 'window');
  }

  makePivotGlassDoor(frontDoorX, floorY, zF, frontDoorW, 2.15, 'Abrir/Fechar Porta Pivotante');
  makeSwingDoor(xL + 2.15, floorY, zB, 0.85, 2.10, 0, 1.35, 'Abrir/Fechar Porta da Cozinha');
  makeSwingDoor(xL + 0.25, floorY, zKitchenWall, 0.72, 2.10, 0, -1.35, 'Abrir/Fechar Porta Banheiro Social');
  makeSwingDoor(xRightRooms + 0.35, floorY, zSuiteFrontWall, 0.85, 2.10, 0, -1.35, 'Abrir/Fechar Porta da Suíte');
  makeSwingDoor(xR - 0.95, floorY, zSuiteFrontWall, 0.72, 2.10, 0, -1.35, 'Abrir/Fechar Porta Banheiro da Suíte');
  makeSwingDoor(xRightRooms + 0.35, floorY, zQVisFrontWall, 0.85, 2.10, 0, 1.35, 'Abrir/Fechar Porta Quarto de Visitas');

  makeModernSlidingGlassWindow(xL + 0.35, floorY + 1.05, zF, winW, 1.00, 0, 'Abrir/Fechar Janela da Sala');
  makeModernSlidingGlassWindow(xL + 6.25, floorY + 1.05, zF, winW, 1.00, 0, 'Abrir/Fechar Janela da Suíte');
  makeModernSlidingGlassWindow(xL, floorY + 1.05, zF - 5.35, winW, 1.00, Math.PI / 2, 'Abrir/Fechar Janela Sala de Jantar');
  makeModernSlidingGlassWindow(xR, floorY + 1.05, zF - 7.60, winW, 1.00, Math.PI / 2, 'Abrir/Fechar Janela Quarto de Visitas');
  makeModernSlidingGlassWindow(xL + 5.00, floorY + 1.05, zB, winW, 1.00, 0, 'Abrir/Fechar Janela da Cozinha');
  makeVitroBasculante(xL + 0.40, floorY + 1.75, zB, 0.45, 0.45, 'Abrir/Fechar Vitrô Banheiro Social');

  // ==================== MOBILIÁRIO COMPLETO DOS CÔMODOS ====================
  const sofaMat = 0x57534e;
  const tableWood = 0x7c2d12;
  const applianceWhite = 0xf8fafc;
  const stoveDark = 0x1e293b;
  const bedSheet = 0xe2e8f0;
  const ceramicWhite = 0xf1f5f9;

  addBox(0.85, 0.45, 2.10, sofaMat, xL + 0.55, floorY + 0.225, zF - 2.35, 0, 0, 0, true, false, true);
  addBox(0.22, 0.45, 2.10, sofaMat, xL + 0.22, floorY + 0.65, zF - 2.35, 0, 0, 0, true, false, false);
  addBox(0.65, 0.35, 1.05, tableWood, xL + 1.65, floorY + 0.175, zF - 2.35, 0, 0, 0, true, false, true);
  addBox(1.10, 0.48, 0.42, woodDark, xL + 2.40, floorY + 0.24, zF - 0.32, 0, 0, 0, true, false, true);
  addBox(0.95, 0.62, 0.06, stoveDark, xL + 2.40, floorY + 0.90, zF - 0.28, 0, 0, 0, false, false, false);

  addBox(1.10, 0.76, 2.10, tableWood, xL + 1.75, floorY + 0.38, zF - 6.10, 0, 0, 0, true, false, true);
  [-0.65, 0, 0.65].forEach((oz) => {
    addBox(0.42, 0.46, 0.42, woodMid, xL + 1.00, floorY + 0.23, zF - 6.10 + oz, 0, 0, 0, false, false, false);
    addBox(0.42, 0.46, 0.42, woodMid, xL + 2.50, floorY + 0.23, zF - 6.10 + oz, 0, 0, 0, false, false, false);
  });

  addBox(0.45, 0.45, 0.62, ceramicWhite, xL + 0.40, floorY + 0.225, zB + 1.65, 0, 0, 0, false, false, true);
  addBox(0.50, 0.82, 0.45, ceramicWhite, xL + 0.42, floorY + 0.41, zB + 2.55, 0, 0, 0, false, false, true);
  addBox(1.00, 0.08, 0.95, 0xcbd5e1, xL + 0.60, floorY + 0.04, zB + 0.55, 0, 0, 0, false, true, false);

  addBox(2.40, 0.88, 0.65, woodMid, xL + 5.70, floorY + 0.44, zB + 0.45, 0, 0, 0, true, false, true);
  addBox(0.85, 0.05, 0.52, 0x94a3b8, xL + 5.70, floorY + 0.90, zB + 0.45, 0, 0, 0, false, false, false);
  addBox(0.65, 0.88, 0.64, stoveDark, xL + 7.35, floorY + 0.44, zB + 0.45, 0, 0, 0, true, false, true);
  addBox(0.58, 0.04, 0.58, applianceWhite, xL + 7.35, floorY + 0.89, zB + 0.45, 0, 0, 0, false, false, false);
  [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]].forEach(([bx, bz]) => {
    addBox(0.11, 0.03, 0.11, 0x0f172a, xL + 7.35 + bx, floorY + 0.92, zB + 0.45 + bz, 0, 0, 0, false, false, false);
  });
  // ==================== GELADEIRA BRANCA 3D OCA COM 2 PORTAS INTERATIVAS ====================
  const fridgeX = xR - 1.15;
  const fridgeZ = zB + 0.55;
  const fridgeGroup = new THREE.Group();
  fridgeGroup.position.set(fridgeX, floorY, fridgeZ);

  const fWhiteMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  const fInnerMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
  const fShelfMat = new THREE.MeshLambertMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55 });
  const fDoorMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const fSealMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
  const fChromeMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });

  // Pés niveladores
  [[-0.36, -0.28], [0.36, -0.28], [-0.36, 0.28], [0.36, 0.28]].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.08), fSealMat);
    foot.position.set(fx, 0.02, fz);
    fridgeGroup.add(foot);
  });

  // Estrutura oca (fundo, laterais, base, topo e divisória)
  const addFPart = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    fridgeGroup.add(m);
    return m;
  };
  addFPart(0.90, 1.94, 0.06, fWhiteMat, 0, 1.01, -0.34);     // Parede traseira
  addFPart(0.06, 1.94, 0.74, fWhiteMat, -0.42, 1.01, 0);     // Lateral esquerda
  addFPart(0.06, 1.94, 0.74, fWhiteMat, 0.42, 1.01, 0);      // Lateral direita
  addFPart(0.90, 0.06, 0.74, fWhiteMat, 0, 0.07, 0);         // Base inferior
  addFPart(0.90, 0.06, 0.74, fWhiteMat, 0, 1.95, 0);         // Teto superior
  addFPart(0.78, 0.06, 0.68, fInnerMat, 0, 1.38, 0.0);       // Divisória Freezer / Geladeira

  // Luz interna da geladeira (acende quando a porta de baixo abre)
  const fridgeInnerLight = new THREE.PointLight(0xe0f2fe, 0, 2.2);
  fridgeInnerLight.position.set(0, 1.25, 0.05);
  fridgeGroup.add(fridgeInnerLight);

  // Prateleiras internas
  [0.46, 0.80, 1.12].forEach((sy) => {
    addFPart(0.76, 0.02, 0.56, fShelfMat, 0, sy, -0.02);
  });

  // Pivô da porta superior (Freezer)
  const freezerPivot = new THREE.Group();
  freezerPivot.position.set(0.42, 1.66, 0.37);
  const fDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.54, 0.05), fDoorMat);
  fDoorMesh.position.set(-0.42, 0, 0.025);
  fDoorMesh.castShadow = true;
  freezerPivot.add(fDoorMesh);
  const fHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.06), fChromeMat);
  fHandle.position.set(-0.76, 0, 0.075);
  freezerPivot.add(fHandle);
  fridgeGroup.add(freezerPivot);

  // Pivô da porta inferior (Geladeira)
  const lowerPivot = new THREE.Group();
  lowerPivot.position.set(0.42, 0.72, 0.37);
  const lDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.26, 0.05), fDoorMat);
  lDoorMesh.position.set(-0.42, 0, 0.025);
  lDoorMesh.castShadow = true;
  lowerPivot.add(lDoorMesh);
  const lHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.50, 0.06), fChromeMat);
  lHandle.position.set(-0.76, 0.28, 0.075);
  lowerPivot.add(lHandle);

  // Suportes internos na porta da geladeira (para garrafas de água e latinhas de refrigerante)
  const fRackMat = new THREE.MeshLambertMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72 });
  function addDoorRack(parentPivot, yLocal, width, depth) {
    const rackBase = new THREE.Mesh(new THREE.BoxGeometry(width, 0.022, depth), fRackMat);
    rackBase.position.set(-0.42, yLocal, -depth / 2);
    parentPivot.add(rackBase);

    const rackFront = new THREE.Mesh(new THREE.BoxGeometry(width, 0.075, 0.018), fRackMat);
    rackFront.position.set(-0.42, yLocal + 0.038, -depth + 0.009);
    parentPivot.add(rackFront);

    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.075, depth), fRackMat);
    sideL.position.set(-0.42 - width / 2 + 0.009, yLocal + 0.038, -depth / 2);
    parentPivot.add(sideL);

    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.075, depth), fRackMat);
    sideR.position.set(-0.42 + width / 2 - 0.009, yLocal + 0.038, -depth / 2);
    parentPivot.add(sideR);
  }
  // 3 suportes na porta da geladeira (prateleira superior, meio e garrafeira inferior)
  addDoorRack(lowerPivot, 0.34, 0.72, 0.13);
  addDoorRack(lowerPivot, -0.02, 0.72, 0.14);
  addDoorRack(lowerPivot, -0.40, 0.72, 0.16);
  // 1 suporte na porta do freezer
  addDoorRack(freezerPivot, -0.14, 0.72, 0.12);

  fridgeGroup.add(lowerPivot);

  // Borracha de vedação preta ao redor das portas (tapa a fresta para não ver o interior fechado)
  const gasketMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  // Vedação do freezer
  const fGasketTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.025, 0.03), gasketMat);
  fGasketTop.position.set(-0.42, 0.258, -0.008);
  freezerPivot.add(fGasketTop);
  const fGasketBot = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.025, 0.03), gasketMat);
  fGasketBot.position.set(-0.42, -0.258, -0.008);
  freezerPivot.add(fGasketBot);
  const fGasketL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.54, 0.03), gasketMat);
  fGasketL.position.set(-0.828, 0, -0.008);
  freezerPivot.add(fGasketL);
  const fGasketR = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.54, 0.03), gasketMat);
  fGasketR.position.set(-0.012, 0, -0.008);
  freezerPivot.add(fGasketR);

  // Vedação da geladeira inferior
  const lGasketTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.025, 0.03), gasketMat);
  lGasketTop.position.set(-0.42, 0.618, -0.008);
  lowerPivot.add(lGasketTop);
  const lGasketBot = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.025, 0.03), gasketMat);
  lGasketBot.position.set(-0.42, -0.618, -0.008);
  lowerPivot.add(lGasketBot);
  const lGasketL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.26, 0.03), gasketMat);
  lGasketL.position.set(-0.828, 0, -0.008);
  lowerPivot.add(lGasketL);
  const lGasketR = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.26, 0.03), gasketMat);
  lGasketR.position.set(-0.012, 0, -0.008);
  lowerPivot.add(lGasketR);

  // LED indicador de energia no topo (verde = ligada na tomada / vermelho = desligada)
  const fridgeLedMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const fridgeLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.02, 0.02),
    fridgeLedMat
  );
  fridgeLed.position.set(0.32, 1.94, 0.39);
  fridgeGroup.add(fridgeLed);

  // Construtor de malha 3D dos alimentos (usado nas prateleiras e na mão)
  function buildFoodMesh(kind) {
    const g = new THREE.Group();
    if (kind === 'burger') {
      const bunBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.08, 0.03, 12), new THREE.MeshLambertMaterial({ color: 0xd97706 }));
      bunBottom.position.y = 0.015;
      const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.025, 12), new THREE.MeshLambertMaterial({ color: 0x5c2809 }));
      patty.position.y = 0.04;
      const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.01, 0.14), new THREE.MeshLambertMaterial({ color: 0xfacc15 }));
      cheese.position.y = 0.055;
      const bunTop = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.045, 12), new THREE.MeshLambertMaterial({ color: 0xea580c }));
      bunTop.position.y = 0.08;
      g.add(bunBottom, patty, cheese, bunTop);
    } else if (kind === 'hotdog') {
      // Pão arredondado (cilindro + pontas esféricas)
      const breadMat = new THREE.MeshLambertMaterial({ color: 0xd97706 });
      const breadMid = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 12), breadMat);
      breadMid.rotation.z = Math.PI / 2;
      breadMid.scale.set(1, 1, 1.15);
      breadMid.position.y = 0.03;
      const breadCapL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), breadMat);
      breadCapL.scale.set(1, 1, 1.15);
      breadCapL.position.set(-0.07, 0.03, 0);
      const breadCapR = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), breadMat);
      breadCapR.scale.set(1, 1, 1.15);
      breadCapR.position.set(0.07, 0.03, 0);

      // Salsicha com pontas arredondadas
      const sausageMat = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
      const sMid = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.18, 12), sausageMat);
      sMid.rotation.z = Math.PI / 2;
      sMid.position.y = 0.056;
      const sCapL = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), sausageMat);
      sCapL.position.set(-0.09, 0.056, 0);
      const sCapR = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), sausageMat);
      sCapR.position.set(0.09, 0.056, 0);

      g.add(breadMid, breadCapL, breadCapR, sMid, sCapL, sCapR);
    } else {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.02, 16), new THREE.MeshLambertMaterial({ color: 0xffffff }));
      plate.position.y = 0.01;
      const rice = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.025, 10), new THREE.MeshLambertMaterial({ color: 0xf8fafc }));
      rice.position.set(-0.03, 0.025, 0.02);
      const beans = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.022, 10), new THREE.MeshLambertMaterial({ color: 0x451a03 }));
      beans.position.set(0.03, 0.024, 0.02);
      const meat = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.028, 0.055), new THREE.MeshLambertMaterial({ color: 0x7c2d12 }));
      meat.position.set(0, 0.028, -0.03);
      g.add(plate, rice, beans, meat);
    }
    return g;
  }

  // Alimentos 3D nas prateleiras
  const fridgeFoods3D = [];
  function createFood3D(kind, x, y, z) {
    const g = buildFoodMesh(kind);
    g.position.set(x, y, z);
    fridgeGroup.add(g);
    fridgeFoods3D.push({ kind, mesh: g });
    return g;
  }

  // Prateleira de cima: 2 hambúrgueres + 2 cachorros-quentes
  createFood3D('burger', -0.22, 1.13, -0.04);
  createFood3D('burger', 0.02, 1.13, -0.04);
  createFood3D('hotdog', 0.22, 1.13, 0.06);
  createFood3D('hotdog', 0.22, 1.13, -0.10);

  // Prateleira do meio: 3 pratos de arroz, feijão e carne
  createFood3D('mealPlate', -0.22, 0.81, -0.02);
  createFood3D('mealPlate', 0.0, 0.81, -0.02);
  createFood3D('mealPlate', 0.22, 0.81, -0.02);

  scene.add(fridgeGroup);

  // ==================== SEGURAR ALIMENTO NA MÃO + COMER + DEVOLVER ====================
  let heldFoodMesh = null;
  let heldFoodKind = null;
  let isEatingAnim = false;

  window.clearFoodHand = function () {
    if (heldFoodMesh && heldFoodMesh.parent) {
      heldFoodMesh.parent.remove(heldFoodMesh);
    }
    heldFoodMesh = null;
    heldFoodKind = null;
    const bar = document.getElementById('food-hand-actions');
    if (bar) bar.style.display = 'none';
  };

  window.returnFoodToFridge = function () {
    if (isEatingAnim || !heldFoodKind) return;
    window.clearFoodHand();
    if (typeof window.syncFridgeFoods3D === 'function') window.syncFridgeFoods3D();
    if (typeof showNotification === 'function') {
      showNotification('↩️ Alimento devolvido para a geladeira.');
    }
  };

  window.holdFoodInHand = function (kind) {
    const Gref = window.Game;
    if (!Gref || !Gref.camera) return;
    window.clearFoodHand();

    const mesh = buildFoodMesh(kind);
    mesh.position.set(0.24, -0.22, -0.45);
    mesh.rotation.set(0.15, -0.35, 0);
    Gref.camera.add(mesh);
    if (!Gref.camera.parent) scene.add(Gref.camera);

    heldFoodMesh = mesh;
    heldFoodKind = kind;

    let bar = document.getElementById('food-hand-actions');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'food-hand-actions';
      bar.style.cssText = 'position:fixed;bottom:184px;left:50%;transform:translateX(-50%);z-index:45;display:flex;gap:8px;';
      bar.innerHTML =
        '<button id="btn-eat-hand-food" type="button" style="padding:10px 18px;border-radius:999px;border:1px solid rgba(34,197,94,0.9);background:rgba(20,83,45,0.95);color:#fff;font-weight:800;font-size:14px;box-shadow:0 6px 18px rgba(0,0,0,0.45);">😋 Comer</button>' +
        '<button id="btn-return-hand-food" type="button" style="padding:10px 16px;border-radius:999px;border:1px solid rgba(148,163,184,0.85);background:rgba(15,23,42,0.95);color:#f8fafc;font-weight:700;font-size:14px;box-shadow:0 6px 18px rgba(0,0,0,0.45);">↩️ Devolver</button>';
      document.body.appendChild(bar);
      document.getElementById('btn-eat-hand-food').onclick = () => window.playEatingAnimation();
      document.getElementById('btn-return-hand-food').onclick = () => window.returnFoodToFridge();
    }
    bar.style.display = 'flex';
  };

  window.playEatingAnimation = function () {
    if (isEatingAnim || !heldFoodMesh || !heldFoodKind) return;
    isEatingAnim = true;

    const kind = heldFoodKind;
    const mesh = heldFoodMesh;
    const basePos = { x: 0.24, y: -0.22, z: -0.45 };
    const startTime = performance.now();
    const duration = 2100; // 3 mordidas (~0.7s cada)
    const bar = document.getElementById('food-hand-actions');
    if (bar) bar.style.display = 'none';

    function stepEat(now) {
      const t = Math.min(1, (now - startTime) / duration);
      // 3 ciclos de levar à boca e mastigar
      const biteWave = Math.sin(t * Math.PI * 6);
      const lift = Math.max(0, biteWave);

      mesh.position.set(
        basePos.x * (1 - lift * 0.72),
        basePos.y + lift * 0.14,
        basePos.z + lift * 0.18
      );
      mesh.rotation.set(0.15 + lift * 0.45, -0.35, lift * 0.18);

      // Diminui o alimento a cada mordida
      const shrink = Math.max(0.18, 1 - t * 0.85);
      mesh.scale.set(shrink, shrink, shrink);

      if (t < 1) {
        requestAnimationFrame(stepEat);
      } else {
        isEatingAnim = false;
        window.clearFoodHand();
        if (typeof window.eatFood === 'function') {
          window.eatFood(kind);
        }
        if (typeof window.syncFridgeFoods3D === 'function') {
          window.syncFridgeFoods3D();
        }
      }
    }
    requestAnimationFrame(stepEat);
  };

  // Sincroniza visibilidade dos alimentos 3D com o estoque
  window.syncFridgeFoods3D = function () {
    const stock = (window.Game && window.Game.fridgeStock) || { burger: 2, hotdog: 2, mealPlate: 3 };
    const seen = { burger: 0, hotdog: 0, mealPlate: 0 };
    fridgeFoods3D.forEach((f) => {
      seen[f.kind] = (seen[f.kind] || 0) + 1;
      f.mesh.visible = seen[f.kind] <= (stock[f.kind] || 0);
    });
  };

  // Guarda alimentos comprados no mercado (ou do futuro inventário) dentro da geladeira
  window.storeFoodInFridge = function (kind, qty) {
    const Gref = window.Game;
    if (!Gref) return false;
    const amount = Math.max(1, qty || 1);
    if (!Gref.fridgeStock) {
      Gref.fridgeStock = { burger: 0, hotdog: 0, mealPlate: 0 };
    }
    Gref.fridgeStock[kind] = (Gref.fridgeStock[kind] || 0) + amount;
    if (typeof window.syncFridgeFoods3D === 'function') window.syncFridgeFoods3D();
    if (typeof window.saveGame === 'function') window.saveGame();
    if (typeof showNotification === 'function') {
      const names = { burger: 'Hambúrguer', hotdog: 'Cachorro-quente', mealPlate: 'Prato de Arroz, Feijão e Carne' };
      showNotification(`🧊 ${amount}x ${names[kind] || kind} guardado na geladeira!`);
    }
    return true;
  };

  // Colisor físico da geladeira
  G.colliders.push({
    minX: fridgeX - 0.48,
    maxX: fridgeX + 0.48,
    minZ: fridgeZ - 0.42,
    maxZ: fridgeZ + 0.44
  });

  // Registra no sistema de energia da casa
  window.HOUSE_POWER_DEVICES = window.HOUSE_POWER_DEVICES || [];
  const fridgePowerDevice = {
    id: 'kitchen_fridge',
    name: 'Geladeira',
    on: true,
    powerWatts: 180
  };
  window.HOUSE_POWER_DEVICES.push(fridgePowerDevice);

  // ==================== SISTEMA DE TOMADA E FIO MALEÁVEL ====================
  window.HOUSE_OUTLETS = window.HOUSE_OUTLETS || [];
  const outletPos = new THREE.Vector3(fridgeX + 0.62, floorY + 0.45, zB + 0.14);
  const outletGroup = new THREE.Group();
  outletGroup.position.copy(outletPos);
  const oPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.10, 0.14, 0.03),
    new THREE.MeshLambertMaterial({ color: 0xf8fafc })
  );
  outletGroup.add(oPlate);
  const oHoleMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  [-0.02, 0.02].forEach((hx) => {
    const hole = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.015, 0.034), oHoleMat);
    hole.position.set(hx, 0, 0.002);
    outletGroup.add(hole);
  });
  scene.add(outletGroup);
  window.HOUSE_OUTLETS.push({ id: 'kitchen_outlet_1', pos: outletPos.clone(), occupiedBy: 'kitchen_fridge' });

  // Origem do fio atrás da geladeira
  const cordOrigin = new THREE.Vector3(fridgeX + 0.36, floorY + 0.32, fridgeZ - 0.36);
  const plugMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.055, 0.07),
    new THREE.MeshLambertMaterial({ color: 0x0f172a })
  );
  plugMesh.position.copy(outletPos).add(new THREE.Vector3(0, 0, 0.04));
  scene.add(plugMesh);

  let cordMesh = null;
  const cordMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
  function updateFridgeCord() {
    const pStart = cordOrigin.clone();
    const pEnd = plugMesh.position.clone();
    const mid = pStart.clone().lerp(pEnd, 0.5);
    mid.y = Math.max(floorY + 0.04, mid.y - 0.22); // Efeito maleável caído
    mid.z -= 0.06;
    const curve = new THREE.CatmullRomCurve3([pStart, mid, pEnd]);
    if (cordMesh) {
      scene.remove(cordMesh);
      cordMesh.geometry.dispose();
    }
    cordMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.012, 6, false), cordMat);
    scene.add(cordMesh);
  }
  updateFridgeCord();

  let holdingFridgePlug = false;
  window.setFridgePlugged = function (plugged) {
    G.fridgePlugged = !!plugged;
    fridgePowerDevice.on = G.fridgePlugged;
    fridgeLedMat.color.setHex(G.fridgePlugged ? 0x22c55e : 0xef4444);

    if (G.fridgePlugged) {
      plugMesh.position.copy(outletPos).add(new THREE.Vector3(0, 0, 0.04));
      G.fridgeUnpluggedSinceTotalHours = null;
      fridgeInnerLight.intensity = fridgeState.lowerAngle > 0.15 ? 1.6 : 0;
    } else {
      plugMesh.position.copy(cordOrigin).add(new THREE.Vector3(0.22, -0.22, 0.06));
      if (typeof G.fridgeUnpluggedSinceTotalHours !== 'number') {
        G.fridgeUnpluggedSinceTotalHours = ((G.gameDay || 1) - 1) * 24 + (typeof G.gameHour === 'number' ? G.gameHour : 8);
      }
      fridgeInnerLight.intensity = 0;
    }
    updateFridgeCord();
    if (typeof window.saveGame === 'function') window.saveGame();
  };

  // Aplica estado inicial salvo
  if (typeof G.fridgePlugged !== 'boolean') G.fridgePlugged = true;
  fridgePowerDevice.on = G.fridgePlugged;
  fridgeLedMat.color.setHex(G.fridgePlugged ? 0x22c55e : 0xef4444);
  if (!G.fridgePlugged) {
    plugMesh.position.copy(cordOrigin).add(new THREE.Vector3(0.22, -0.22, 0.06));
    updateFridgeCord();
  }

  // Botão para plugar/desplugar somente quando a MIRA estiver na tomada ou no plugue
  const plugRaycaster = (typeof THREE.Raycaster === 'function') ? new THREE.Raycaster() : null;
  if (!window._fridgePlugTimer) {
    window._fridgePlugTimer = setInterval(() => {
      const Gref = window.Game;
      let pBtn = document.getElementById('btn-fridge-plug');
      if (!Gref || !Gref.started || !Gref.player || !Gref.camera || Gref.isSleeping || Gref.isDead || Gref.inCar || Gref.inMoto) {
        if (pBtn) pBtn.style.display = 'none';
        return;
      }

      const dOutlet = Math.hypot(Gref.player.x - outletPos.x, Gref.player.z - outletPos.z);
      if (dOutlet > 2.8) {
        if (pBtn) pBtn.style.display = 'none';
        return;
      }

      // Mantém o plugue seguindo a mira enquanto o jogador segura ele
      if (holdingFridgePlug) {
        const aimDir = new THREE.Vector3(0, 0, -1).applyQuaternion(Gref.camera.quaternion);
        plugMesh.position.copy(Gref.camera.position).add(aimDir.multiplyScalar(0.95));
        updateFridgeCord();
      }

      if (!pBtn) {
        pBtn = document.createElement('button');
        pBtn.id = 'btn-fridge-plug';
        pBtn.type = 'button';
        pBtn.style.cssText = 'position:fixed;bottom:176px;left:50%;transform:translateX(-50%);z-index:42;padding:8px 14px;border-radius:999px;border:1px solid rgba(250,204,21,0.85);background:rgba(15,23,42,0.92);color:#fef08a;font-weight:700;font-size:12px;';
        pBtn.onclick = () => {
          if (holdingFridgePlug) {
            holdingFridgePlug = false;
            window.setFridgePlugged(true);
            if (typeof showNotification === 'function') showNotification('🔌 Geladeira ligada na tomada!');
          } else if (Gref.fridgePlugged) {
            window.setFridgePlugged(false);
            if (typeof showNotification === 'function') showNotification('⚠️ Geladeira fora da tomada!');
          } else {
            holdingFridgePlug = true;
            if (typeof showNotification === 'function') showNotification('🔌 Segurando o plugue! Mire na tomada para ligar.');
          }
        };
        document.body.appendChild(pBtn);
      }

      let aimedAtOutlet = false;
      let aimedAtPlug = false;
      if (plugRaycaster) {
        plugRaycaster.setFromCamera(new THREE.Vector2(0, 0), Gref.camera);
        plugRaycaster.far = 3.0;
        const hitOutlet = plugRaycaster.intersectObject(outletGroup, true);
        aimedAtOutlet = hitOutlet && hitOutlet.length > 0;
        if (!holdingFridgePlug) {
          const hitPlug = plugRaycaster.intersectObject(plugMesh, true);
          aimedAtPlug = hitPlug && hitPlug.length > 0;
        }
      }

      if (holdingFridgePlug) {
        if (aimedAtOutlet) {
          pBtn.textContent = '🔌 Plugar na Tomada';
          pBtn.style.display = 'block';
        } else {
          pBtn.style.display = 'none';
        }
      } else if (Gref.fridgePlugged) {
        if (aimedAtOutlet || aimedAtPlug) {
          pBtn.textContent = '🔌 Desplugar Tomada';
          pBtn.style.display = 'block';
        } else {
          pBtn.style.display = 'none';
        }
      } else {
        if (aimedAtPlug || aimedAtOutlet) {
          pBtn.textContent = '🔌 Pegar Plugue';
          pBtn.style.display = 'block';
        } else {
          pBtn.style.display = 'none';
        }
      }
    }, 100);
  }

  // Estado independente das duas portas com animação suave
  const fridgeState = { freezerOpen: false, lowerOpen: false, freezerAngle: 0, lowerAngle: 0 };
  let fridgeAnimRunning = false;

  function animateFridgeDoors() {
    const fTarget = fridgeState.freezerOpen ? 1.65 : 0;
    const lTarget = fridgeState.lowerOpen ? 1.65 : 0;

    fridgeState.freezerAngle += (fTarget - fridgeState.freezerAngle) * 0.14;
    fridgeState.lowerAngle += (lTarget - fridgeState.lowerAngle) * 0.14;

    if (Math.abs(fTarget - fridgeState.freezerAngle) < 0.005) fridgeState.freezerAngle = fTarget;
    if (Math.abs(lTarget - fridgeState.lowerAngle) < 0.005) fridgeState.lowerAngle = lTarget;

    freezerPivot.rotation.y = fridgeState.freezerAngle;
    lowerPivot.rotation.y = fridgeState.lowerAngle;
    fridgeInnerLight.intensity = (G.fridgePlugged && fridgeState.lowerAngle > 0.15) ? 1.6 : 0;

    if (fridgeState.freezerAngle !== fTarget || fridgeState.lowerAngle !== lTarget) {
      requestAnimationFrame(animateFridgeDoors);
    } else {
      fridgeAnimRunning = false;
    }
  }

  window.toggleFridgeDoor = function (which) {
    if (which === 'freezer') {
      fridgeState.freezerOpen = !fridgeState.freezerOpen;
    } else {
      fridgeState.lowerOpen = !fridgeState.lowerOpen;
    }
    if (!fridgeAnimRunning) {
      fridgeAnimRunning = true;
      requestAnimationFrame(animateFridgeDoors);
    }
    if (typeof window.syncFridgeFoods3D === 'function') window.syncFridgeFoods3D();
  };

  window.HOUSE_FRIDGES = [{ x: fridgeX, y: floorY + 1.0, z: fridgeZ, radius: 2.8 }];

  // Controles separados pela MIRA (Raycast)
  const fridgeRaycaster = (typeof THREE.Raycaster === 'function') ? new THREE.Raycaster() : null;
  if (!window._fridgeInteractTimer) {
    window._fridgeInteractTimer = setInterval(() => {
      const Gref = window.Game;
      let bar = document.getElementById('fridge-door-bar');
      if (!Gref || !Gref.started || !Gref.player || !Gref.camera || Gref.isSleeping || Gref.isDead || Gref.inCar || Gref.inMoto) {
        if (bar) bar.style.display = 'none';
        return;
      }

      const dFridge = Math.hypot(Gref.player.x - fridgeX, Gref.player.z - fridgeZ);
      if (dFridge > 2.8) {
        if (bar) bar.style.display = 'none';
        return;
      }

      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'fridge-door-bar';
        bar.style.cssText = 'position:fixed;bottom:128px;left:50%;transform:translateX(-50%);z-index:40;display:flex;gap:8px;';
        bar.innerHTML =
          '<button id="btn-toggle-freezer" type="button" style="display:none;padding:8px 14px;border-radius:999px;border:1px solid rgba(56,189,248,0.85);background:rgba(15,23,42,0.92);color:#fff;font-weight:700;font-size:12px;">❄️ Freezer</button>' +
          '<button id="btn-toggle-lower" type="button" style="display:none;padding:8px 14px;border-radius:999px;border:1px solid rgba(56,189,248,0.85);background:rgba(15,23,42,0.92);color:#fff;font-weight:700;font-size:12px;">🧊 Geladeira</button>' +
          '<button id="btn-fridge-eat" type="button" style="display:none;padding:8px 14px;border-radius:999px;border:1px solid rgba(34,197,94,0.85);background:rgba(20,83,45,0.92);color:#fff;font-weight:700;font-size:12px;">🍔 Pegar</button>';
        document.body.appendChild(bar);
        document.getElementById('btn-toggle-freezer').onclick = () => window.toggleFridgeDoor('freezer');
        document.getElementById('btn-toggle-lower').onclick = () => window.toggleFridgeDoor('lower');
        document.getElementById('btn-fridge-eat').onclick = () => {
          if (typeof window.openFridgeModal === 'function') window.openFridgeModal();
        };
      }

      let aimTarget = null; // 'freezer' | 'lower'
      if (fridgeRaycaster) {
        fridgeRaycaster.setFromCamera(new THREE.Vector2(0, 0), Gref.camera);
        fridgeRaycaster.far = 3.0;
        const hits = fridgeRaycaster.intersectObject(fridgeGroup, true);
        if (hits && hits.length > 0) {
          const hitY = hits[0].point.y - floorY;
          aimTarget = hitY >= 1.38 ? 'freezer' : 'lower';
        }
      }

      const btnFreezer = document.getElementById('btn-toggle-freezer');
      const btnLower = document.getElementById('btn-toggle-lower');
      const btnEat = document.getElementById('btn-fridge-eat');

      if (aimTarget === 'freezer') {
        bar.style.display = 'flex';
        btnFreezer.style.display = 'block';
        btnLower.style.display = 'none';
        btnEat.style.display = 'none';
      } else if (aimTarget === 'lower') {
        bar.style.display = 'flex';
        btnFreezer.style.display = 'none';
        btnLower.style.display = 'block';
        btnEat.style.display = fridgeState.lowerOpen ? 'block' : 'none';
      } else {
        bar.style.display = 'none';
      }

      if (typeof window.syncFridgeFoods3D === 'function') window.syncFridgeFoods3D();
    }, 100);
  }
  addBox(1.55, 0.76, 0.90, tableWood, xL + 5.80, floorY + 0.38, zB + 2.45, 0, 0, 0, true, false, true);

  // ==================== TEXTURA CANVAS: COLCHA PRETA COM RAIOS VERDES ====================
  function createLightningQuiltTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Fundo preto com leve textura de tecido
    ctx.fillStyle = '#070a10';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 512; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    function drawBolt(startX, startY, endY, spread, colorGlow, colorCore, mainWidth) {
      let x = startX;
      let y = startY;
      const pts = [{ x, y }];
      while (y < endY) {
        y += 18 + Math.random() * 24;
        x += (Math.random() - 0.5) * spread;
        pts.push({ x, y });
      }

      ctx.save();
      ctx.strokeStyle = colorGlow;
      ctx.lineWidth = mainWidth * 3.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = '#22c55e';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      ctx.strokeStyle = colorCore;
      ctx.lineWidth = mainWidth;
      ctx.shadowBlur = 6;
      ctx.stroke();
      ctx.restore();

      for (let i = 2; i < pts.length - 1; i++) {
        if (Math.random() < 0.45) {
          let bx = pts[i].x;
          let by = pts[i].y;
          ctx.save();
          ctx.strokeStyle = colorGlow;
          ctx.lineWidth = Math.max(1.2, mainWidth * 1.1);
          ctx.shadowColor = '#22c55e';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          const steps = 2 + Math.floor(Math.random() * 3);
          const dir = Math.random() < 0.5 ? -1 : 1;
          for (let s = 0; s < steps; s++) {
            bx += dir * (12 + Math.random() * 20);
            by += 16 + Math.random() * 18;
            ctx.lineTo(bx, by);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    const starts = [70, 165, 255, 345, 435];
    starts.forEach((sx) => {
      drawBolt(sx + (Math.random() - 0.5) * 20, 0, 512, 42, 'rgba(34,197,94,0.85)', '#bbf7d0', 2.4);
    });
    for (let i = 0; i < 4; i++) {
      drawBolt(Math.random() * 512, 0, 480, 55, 'rgba(16,185,129,0.55)', '#86efac', 1.4);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }
  const lightningQuiltTex = createLightningQuiltTexture();

  // ==================== CAMAS BOX PRETO E VERDE + CRIADO-MUDO + ABAJUR + LEDS ====================
  window.BED_LAMP_GROUPS = [];
  window.BED_INTERACT_MESHES = [];
  function buildLuxuryBed(cx, cz, headZ, w, len, headDir, sideNightstandX) {
    const baseMat = 0x111827;      // base cama box preta
    const sheetBlack = 0x0f172a;   // lençol preto
    const quiltBlack = 0x090d16;   // colcha preta
    const greenAccent = 0x22c55e;  // detalhes verdes
    const pillowMat = 0xe2e8f0;    // travesseiros
    const footMat = 0x334155;

    // Pés da cama box (6 pés curtos)
    [-w / 2 + 0.12, w / 2 - 0.12].forEach((ox) => {
      [-len / 2 + 0.14, 0, len / 2 - 0.14].forEach((oz) => {
        addBox(0.08, 0.08, 0.08, footMat, cx + ox, floorY + 0.04, cz + oz, 0, 0, 0, false, false, false);
      });
    });

    // Base box + colchão + lençol preto
    addBox(w, 0.24, len, baseMat, cx, floorY + 0.20, cz, 0, 0, 0, true, false, true);
    addBox(w - 0.04, 0.18, len - 0.04, sheetBlack, cx, floorY + 0.41, cz, 0, 0, 0, false, false, true);

    // Colcha preta com textura Canvas de raios verdes cobrindo 70% da cama
    const quiltLen = len * 0.68;
    const quiltZ = cz + (headDir * -1) * (len * 0.16);
    const quiltGeo = new THREE.BoxGeometry(w + 0.03, 0.05, quiltLen);
    const quiltMat = new THREE.MeshLambertMaterial({ map: lightningQuiltTex });
    const quiltMesh = new THREE.Mesh(quiltGeo, quiltMat);
    quiltMesh.position.set(cx, floorY + 0.51, quiltZ);
    quiltMesh.receiveShadow = true;
    scene.add(quiltMesh);
    addBox(w + 0.045, 0.055, 0.10, greenAccent, cx, floorY + 0.512, quiltZ + headDir * (quiltLen / 2 - 0.12), 0, 0, 0, false, false, false);
    addBox(w + 0.045, 0.055, 0.08, greenAccent, cx, floorY + 0.512, quiltZ - headDir * (quiltLen / 2 - 0.16), 0, 0, 0, false, false, false);
    addBox(0.06, 0.055, quiltLen, greenAccent, cx - w / 2 + 0.08, floorY + 0.512, quiltZ, 0, 0, 0, false, false, false);
    addBox(0.06, 0.055, quiltLen, greenAccent, cx + w / 2 - 0.08, floorY + 0.512, quiltZ, 0, 0, 0, false, false, false);

    // Cabeceira estofada/madeira
    addBox(w + 0.08, 0.92, 0.12, woodDark, cx, floorY + 0.52, headZ, 0, 0, 0, true, false, false);
    addBox(w - 0.06, 0.72, 0.04, 0x1e293b, cx, floorY + 0.58, headZ - headDir * 0.07, 0, 0, 0, false, false, false);

    // Dois travesseiros realistas
    const pillowZ = headZ - headDir * 0.36;
    const pOff = w * 0.25;
    addBox(w * 0.38, 0.11, 0.38, pillowMat, cx - pOff, floorY + 0.54, pillowZ, headDir * 0.12, 0, 0, false, false, false);
    addBox(w * 0.38, 0.11, 0.38, pillowMat, cx + pOff, floorY + 0.54, pillowZ, headDir * 0.12, 0, 0, false, false, false);
    // Fronha/detalhe verde sutil na ponta dos travesseiros
    addBox(w * 0.39, 0.115, 0.05, greenAccent, cx - pOff, floorY + 0.54, pillowZ - headDir * 0.17, headDir * 0.12, 0, 0, false, false, false);
    addBox(w * 0.39, 0.115, 0.05, greenAccent, cx + pOff, floorY + 0.54, pillowZ - headDir * 0.17, headDir * 0.12, 0, 0, false, false, false);

    // Criado-mudo de madeira detalhado (no lado com espaço)
    const nsX = sideNightstandX;
    const nsZ = headZ - headDir * 0.32;
    addBox(0.46, 0.48, 0.42, woodMid, nsX, floorY + 0.26, nsZ, 0, 0, 0, true, false, true);
    addBox(0.50, 0.04, 0.46, woodDark, nsX, floorY + 0.52, nsZ, 0, 0, 0, false, false, true);
    addBox(0.38, 0.14, 0.02, woodDark, nsX, floorY + 0.38, nsZ - headDir * 0.21, 0, 0, 0, false, false, false);
    addBox(0.10, 0.025, 0.03, 0x94a3b8, nsX, floorY + 0.38, nsZ - headDir * 0.225, 0, 0, 0, false, false, false);
    addBox(0.38, 0.14, 0.02, woodDark, nsX, floorY + 0.19, nsZ - headDir * 0.21, 0, 0, 0, false, false, false);
    addBox(0.10, 0.025, 0.03, 0x94a3b8, nsX, floorY + 0.19, nsZ - headDir * 0.225, 0, 0, 0, false, false, false);

    // Abajur em cima do criado-mudo
    const lampBaseY = floorY + 0.54;
    addBox(0.14, 0.03, 0.14, 0x1e293b, nsX, lampBaseY + 0.015, nsZ, 0, 0, 0, false, false, false);
    addBox(0.035, 0.20, 0.035, 0x94a3b8, nsX, lampBaseY + 0.13, nsZ, 0, 0, 0, false, false, false);
    const shadeMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.16, 16), shadeMat);
    shade.position.set(nsX, lampBaseY + 0.28, nsZ);
    scene.add(shade);

    // Luz amarela do abajur (começa apagada)
    const lampLight = new THREE.PointLight(0xffd27a, 0, 7.5, 1.6);
    lampLight.position.set(nsX, lampBaseY + 0.30, nsZ);
    scene.add(lampLight);

    // LEDs VERDES: atrás da cabeceira (3 lados) + embaixo da cama inteira
    const ledGroup = new THREE.Group();
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const ledZBack = headZ + headDir * 0.075;

    // 3 lados da cabeceira (topo, esquerda, direita)
    const topLed = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.03, 0.03), ledMat);
    topLed.position.set(cx, floorY + 0.99, ledZBack);
    ledGroup.add(topLed);

    const leftHeadLed = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.92, 0.03), ledMat);
    leftHeadLed.position.set(cx - (w + 0.12) / 2, floorY + 0.53, ledZBack);
    ledGroup.add(leftHeadLed);

    const rightHeadLed = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.92, 0.03), ledMat);
    rightHeadLed.position.set(cx + (w + 0.12) / 2, floorY + 0.53, ledZBack);
    ledGroup.add(rightHeadLed);

    // Contorno inteiro embaixo da cama
    const uY = floorY + 0.085;
    const uFront = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.025, 0.025), ledMat);
    uFront.position.set(cx, uY, cz - headDir * (len / 2 - 0.02));
    ledGroup.add(uFront);

    const uBack = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.025, 0.025), ledMat);
    uBack.position.set(cx, uY, cz + headDir * (len / 2 - 0.02));
    ledGroup.add(uBack);

    const uLeft = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, len + 0.02), ledMat);
    uLeft.position.set(cx - w / 2, uY, cz);
    ledGroup.add(uLeft);

    const uRight = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, len + 0.02), ledMat);
    uRight.position.set(cx + w / 2, uY, cz);
    ledGroup.add(uRight);

    const greenGlowLight = new THREE.PointLight(0x22c55e, 0, 5.5, 1.8);
    greenGlowLight.position.set(cx, floorY + 0.22, cz);
    ledGroup.add(greenGlowLight);

    ledGroup.visible = false;
    scene.add(ledGroup);

    const lampIdx = window.BED_LAMP_GROUPS.length;
    window.BED_LAMP_GROUPS.push({
      id: 'bed_lamp_' + lampIdx,
      name: 'Abajur + LEDs da Cama',
      on: false,
      powerWatts: 25, // 15W abajur + 10W fita LED (pré-configurado para conta de luz)
      x: nsX,
      z: nsZ,
      radius: 3.4,
      lampLight,
      shadeMat,
      ledGroup,
      greenGlowLight
    });

    // Hitbox invisível para mira da cama (mostrar apenas botão Dormir)
    const bedHit = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.1, 0.72, len + 0.1),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    bedHit.position.set(cx, floorY + 0.36, cz);
    bedHit.userData = { interactType: 'bed', bedIndex: lampIdx };
    scene.add(bedHit);
    window.BED_INTERACT_MESHES.push(bedHit);

    // Hitbox invisível para mira do abajur (mostrar apenas botão Abajur / LED)
    const lampHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.62, 0.46),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    lampHit.position.set(nsX, lampBaseY + 0.24, nsZ);
    lampHit.userData = { interactType: 'lamp', lampIndex: lampIdx };
    scene.add(lampHit);
    window.BED_INTERACT_MESHES.push(lampHit);
  }

  window.toggleNearestBedLamp = function (px, pz) {
    const list = window.BED_LAMP_GROUPS || [];
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < list.length; i++) {
      const d = Math.hypot(px - list[i].x, pz - list[i].z);
      if (d < bestDist) {
        bestDist = d;
        best = list[i];
      }
    }
    if (!best) return false;
    best.on = !best.on;
    best.lampLight.intensity = best.on ? 2.2 : 0;
    best.shadeMat.color.setHex(best.on ? 0xffe08a : 0x9ca3af);
    best.ledGroup.visible = best.on;
    best.greenGlowLight.intensity = best.on ? 1.8 : 0;
    return best.on;
  };

  // Cama principal
  buildLuxuryBed(xR - 1.25, zF - 1.35, zF - 0.28, 1.65, 2.05, 1, xR - 2.38);
  addBox(0.58, 2.00, 1.75, woodMid, xRightRooms + 0.42, floorY + 1.00, zF - 1.15, 0, 0, 0, true, false, true);

  addBox(0.45, 0.45, 0.62, ceramicWhite, xR - 2.05, floorY + 0.225, zF - 4.70, 0, 0, 0, false, false, true);
  addBox(0.65, 0.82, 0.45, ceramicWhite, xR - 1.35, floorY + 0.41, zF - 5.85, 0, 0, 0, false, false, true);

  // Segunda cama
  buildLuxuryBed(xR - 1.35, zKitchenWall + 1.15, zKitchenWall + 0.18, 1.45, 1.95, -1, xR - 2.38);

  // Registra as duas camas para interação de dormir em qualquer nível de sono
  window.HOUSE_BEDS = [
    { x: xR - 1.25, y: floorY + 0.5, z: zF - 1.35, radius: 3.4 },
    { x: xR - 1.35, y: floorY + 0.5, z: zKitchenWall + 1.15, radius: 3.4 }
  ];
  addBox(0.52, 1.10, 1.20, woodMid, xR - 3.45, floorY + 0.55, zKitchenWall + 0.85, 0, 0, 0, true, false, true);

  // ==================== TELHADO DETALHADO DA CASA E DA VARANDA ====================
  const houseDeckMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
  const houseRafterMat = new THREE.MeshLambertMaterial({ color: 0x5c2809 });
  const houseTileMatA = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
  const houseTileMatB = new THREE.MeshLambertMaterial({ color: 0xdc2626 });

  function buildTiledRoofPanel(spanAcross, slopeLength, posX, posY, posZ, rotX, rotZ) {
    const panelGroup = new THREE.Group();
    panelGroup.position.set(posX, posY, posZ);
    panelGroup.rotation.set(rotX, 0, rotZ);

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(spanAcross, 0.12, slopeLength),
      houseDeckMat
    );
    deck.castShadow = true;
    deck.receiveShadow = true;
    panelGroup.add(deck);

    const rafterStep = 1.12;
    const rafterCount = Math.floor((spanAcross - 0.4) / rafterStep);
    const startRafterX = -((rafterCount * rafterStep) / 2);
    for (let r = 0; r <= rafterCount; r++) {
      const rafter = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.15, slopeLength - 0.08),
        houseRafterMat
      );
      rafter.position.set(startRafterX + r * rafterStep, -0.09, 0);
      panelGroup.add(rafter);
    }

    const tileStep = 0.34;
    const tileCols = Math.floor(spanAcross / tileStep);
    const firstTileX = -((tileCols - 1) * tileStep) / 2;
    const tGeo = new THREE.CylinderGeometry(0.16, 0.19, slopeLength, 8, 1, false, 0, Math.PI);
    tGeo.rotateX(Math.PI / 2);

    for (let c = 0; c < tileCols; c++) {
      const tile = new THREE.Mesh(tGeo, c % 2 === 0 ? houseTileMatA : houseTileMatB);
      tile.position.set(firstTileX + c * tileStep, 0.06, 0);
      tile.castShadow = false;
      tile.receiveShadow = true;
      panelGroup.add(tile);
    }

    scene.add(panelGroup);
    return panelGroup;
  }

  const mainRise = 1.95;
  const ridgeY = floorY + wallH + mainRise;
  const mainRun = houseW / 2 + 0.55;
  const slopeLen = Math.hypot(mainRun, mainRise);
  const slopeAng = Math.atan2(mainRise, mainRun);
  const mainMidY = floorY + wallH + mainRise / 2;
  const mainOffsetX = mainRun / 2;

  const leftMainRoof = buildTiledRoofPanel(houseD + 0.9, slopeLen, houseX - mainOffsetX, mainMidY, houseZ, 0, 0);
  leftMainRoof.rotation.set(0, -Math.PI / 2, 0);
  leftMainRoof.rotateX(slopeAng);

  const rightMainRoof = buildTiledRoofPanel(houseD + 0.9, slopeLen, houseX + mainOffsetX, mainMidY, houseZ, 0, 0);
  rightMainRoof.rotation.set(0, Math.PI / 2, 0);
  rightMainRoof.rotateX(slopeAng);

  addBox(0.36, 0.24, houseD + 0.96, 0x991b1b, houseX, ridgeY + 0.08, houseZ, 0, 0, 0, true, true, false);

  [-houseD / 2, houseD / 2].forEach((gz) => {
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-houseW / 2, 0);
    gableShape.lineTo(houseW / 2, 0);
    gableShape.lineTo(0, mainRise);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.24, bevelEnabled: false });
    const gableMesh = new THREE.Mesh(gableGeo, new THREE.MeshLambertMaterial({ color: creamWall }));
    gableMesh.position.set(houseX, floorY + wallH, houseZ + gz - 0.12);
    scene.add(gableMesh);
  });

  const vWallY = floorY + 3.22;
  const vDrop = 0.56;
  const vRun = verandaW + 0.55;
  const vSlopeLen = Math.hypot(vRun, vDrop);
  const vAng = Math.atan2(vDrop, vRun);
  const vMidY = vWallY - vDrop / 2;
  const vDistZ = houseD / 2 + vRun / 2 - 0.08;
  const vDistX = houseW / 2 + vRun / 2 - 0.08;

  buildTiledRoofPanel(totalW + 0.9, vSlopeLen, houseX, vMidY, houseZ + vDistZ, vAng, 0);
  buildTiledRoofPanel(totalW + 0.9, vSlopeLen, houseX, vMidY, houseZ - vDistZ, -vAng, 0);

  const vLeftPanel = buildTiledRoofPanel(totalD + 0.9, vSlopeLen, houseX - vDistX, vMidY, houseZ, 0, 0);
  vLeftPanel.rotation.set(0, -Math.PI / 2, 0);
  vLeftPanel.rotateX(vAng);

  const vRightPanel = buildTiledRoofPanel(totalD + 0.9, vSlopeLen, houseX + vDistX, vMidY, houseZ, 0, 0);
  vRightPanel.rotation.set(0, Math.PI / 2, 0);
  vRightPanel.rotateX(vAng);

  addBox(houseW + 0.24, 0.14, 0.16, 0x78350f, houseX, vWallY + 0.05, zF + 0.06, 0, 0, 0, true, false, false);
  addBox(houseW + 0.24, 0.14, 0.16, 0x78350f, houseX, vWallY + 0.05, zB - 0.06, 0, 0, 0, true, false, false);
  addBox(0.16, 0.14, houseD + 0.24, 0x78350f, xL - 0.06, vWallY + 0.05, houseZ, 0, 0, 0, true, false, false);
  addBox(0.16, 0.14, houseD + 0.24, 0x78350f, xR + 0.06, vWallY + 0.05, houseZ, 0, 0, 0, true, false, false);

  // ==================== GALPÃO / GARAGEM ====================
  const wallColor = 0x4ade80;
  const woodColor = 0x78350f;
  const tileRed = 0xb91c1c;
  const tileHighlight = 0xdc2626;

  // Piso do galpão recortado ao redor da vala de manutenção (X = 5.2, Z = -40.8)
  const pitX = 5.2;
  const pitW = 1.24;
  const pitMinZ = -43.35;
  const pitMaxZ = -38.15;
  const pitFloorY = -1.35;
  const shedLeftX = shedX - shedW / 2;
  const shedRightX = shedX + shedW / 2;
  const shedFrontZ = shedZ + shedD / 2;
  const shedBackZ = shedZ - shedD / 2;

  const pitWallThick = 0.18;
  const pitOuterW = pitW + pitWallThick * 2;
  const pitOuterMinZ = pitMinZ - pitWallThick;

  const leftSlabW = (pitX - pitOuterW / 2) - shedLeftX;
  const rightSlabW = shedRightX - (pitX + pitOuterW / 2);
  const backSlabD = pitOuterMinZ - shedBackZ;

  addBox(leftSlabW, 0.04, shedD, 0x64748b, shedLeftX + leftSlabW / 2, 0.02, shedZ, 0, 0, 0, false, true, false);
  addBox(rightSlabW, 0.04, shedD, 0x64748b, pitX + pitOuterW / 2 + rightSlabW / 2, 0.02, shedZ, 0, 0, 0, false, true, false);
  addBox(pitOuterW, 0.04, backSlabD, 0x64748b, pitX, 0.02, shedBackZ + backSlabD / 2, 0, 0, 0, false, true, false);

  // Estrutura 3D da Vala de Oficina (piso, paredes sem Z-fighting, borda amarela e escada frontal)
  const pitLen = pitMaxZ - pitMinZ;
  const pitMidZ = (pitMinZ + pitMaxZ) / 2;
  const pitWallH = Math.abs(pitFloorY) + 0.025;
  const pitWallY = pitFloorY + pitWallH / 2;

  addBox(pitW + 0.36, 0.12, pitLen + 1.85, 0x334155, pitX, pitFloorY - 0.06, pitMidZ + 0.72, 0, 0, 0, false, true, false);
  addBox(0.18, pitWallH, pitLen + 1.65, 0x475569, pitX - pitW / 2 - 0.09, pitWallY, pitMidZ + 0.78, 0, 0, 0, false, true, false);
  addBox(0.18, pitWallH, pitLen + 1.65, 0x475569, pitX + pitW / 2 + 0.09, pitWallY, pitMidZ + 0.78, 0, 0, 0, false, true, false);
  addBox(pitW + 0.36, pitWallH, 0.18, 0x475569, pitX, pitWallY, pitMinZ - 0.09, 0, 0, 0, false, true, false);

  // Faixas amarelas de segurança nas bordas da vala
  addBox(0.14, 0.05, pitLen, 0xfacc15, pitX - pitW / 2 - 0.07, 0.03, pitMidZ, 0, 0, 0, false, true, false);
  addBox(0.14, 0.05, pitLen, 0xfacc15, pitX + pitW / 2 + 0.07, 0.03, pitMidZ, 0, 0, 0, false, true, false);
  addBox(pitW + 0.28, 0.05, 0.14, 0xfacc15, pitX, 0.03, pitMinZ - 0.07, 0, 0, 0, false, true, false);

  // Degraus da escada da vala (descendo na frente do carro)
  const numSteps = 6;
  for (let st = 0; st < numSteps; st++) {
    const frac = (st + 0.5) / numSteps;
    const stepY = pitFloorY + frac * (0.02 - pitFloorY);
    const stepZ = pitMaxZ + frac * 1.55;
    addBox(pitW - 0.04, 0.10, 0.28, 0x64748b, pitX, stepY, stepZ, 0, 0, 0, true, true, false);
    addBox(pitW - 0.06, 0.02, 0.05, 0xfacc15, pitX, stepY + 0.055, stepZ + 0.11, 0, 0, 0, false, false, false);
  }

  // ==================== 4 GRELHAS MODULARES (COBRE A VALA INTEIRA + ESCADA) ====================
  if (!Array.isArray(G.pitGrates) || G.pitGrates.length !== 4) {
    G.pitGrates = [false, false, false, false];
  }
  G.pitGrateMeshes = [];
  G.pitGrateGhosts = [];
  const fullPitEndZ = -36.55;
  const fullPitLen = fullPitEndZ - pitMinZ;
  const grateStepZ = fullPitLen / 4;
  const grateLen = grateStepZ - 0.03;
  const grateMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
  const grateBarMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
  const grateGhostMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.36,
    wireframe: false
  });

  for (let gi = 0; gi < 4; gi++) {
    const gGroup = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(pitW + 0.14, 0.045, grateLen), grateMat);
    gGroup.add(frame);
    for (let bi = -3; bi <= 3; bi++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(pitW + 0.06, 0.052, 0.04), grateBarMat);
      bar.position.z = bi * (grateLen / 7.5);
      gGroup.add(bar);
    }

    const yardGratePos = [8.4 + gi * 1.65, 0.03, -34.2];
    const pitGrateZ = pitMinZ + (gi + 0.5) * grateStepZ;
    const gId = 'pitGrate' + gi;

    gGroup.userData = {
      action: 'pickupPitGrate',
      grateIndex: gi,
      partId: gId,
      placedSlot: -1,
      yardPos: yardGratePos,
      pitPos: [pitX, 0.028, pitGrateZ],
      label: `Grelha da Vala ${gi + 1}/4`
    };
    const pos = G.pitGrates[gi] ? gGroup.userData.pitPos : yardGratePos;
    gGroup.position.set(pos[0], pos[1], pos[2]);
    scene.add(gGroup);
    G.pitGrateMeshes.push(gGroup);
    if (G.looseMeshes) G.looseMeshes[gId] = gGroup;
    G.interactables.push(frame);
    frame.userData = gGroup.userData;

    // Fantasma de encaixe sequencial (fundo -> escada)
    const ghost = new THREE.Mesh(new THREE.BoxGeometry(pitW + 0.14, 0.05, grateLen), grateGhostMat);
    ghost.position.set(pitX, 0.032, pitGrateZ);
    ghost.visible = false;
    ghost.userData = {
      action: 'placePitGrate',
      slotIndex: gi,
      label: `Encaixar Grelha ${gi + 1}/4`
    };
    scene.add(ghost);
    G.pitGrateGhosts.push(ghost);
    G.interactables.push(ghost);
  }

  G.syncPitGrates = function () {
    if (!G.pitGrateMeshes) return;
    const holdingGrate = typeof G.holdingItem === 'string' && G.holdingItem.startsWith('pitGrate');
    const heldIdx = holdingGrate ? parseInt(G.holdingItem.replace('pitGrate', ''), 10) : -1;
    const nextFreeSlot = G.pitGrates.findIndex((placed) => !placed);
    G.pitGrateMeshes.forEach((gm, idx) => {
      gm.visible = true;
      if (idx === heldIdx && G.player) {
        const yaw = G.player.yaw || 0;
        const hx = G.player.x - Math.sin(yaw) * 1.15;
        const hz = G.player.z - Math.cos(yaw) * 1.15;
        const hy = Math.max(0.25, (G.player.y || 1.62) - 0.55);
        gm.position.set(hx, hy, hz);
        gm.rotation.set(0.18, yaw, 0);
      } else if (typeof gm.userData.placedSlot === 'number' && gm.userData.placedSlot >= 0 && G.pitGrates && G.pitGrates[gm.userData.placedSlot]) {
        const p = gm.userData.pitPos;
        gm.position.set(p[0], p[1], p[2]);
        gm.rotation.set(0, 0, 0);
      } else {
        gm.rotation.set(0, 0, 0);
        // Física de queda: desce suavemente até encostar no chão se não estiver na mão nem encaixada
        const groundY = (typeof G.getSurfaceY === 'function')
          ? G.getSurfaceY(gm.position.x, gm.position.z, gm.position.y)
          : 0.0;
        const targetY = groundY + 0.025;
        if (gm.position.y > targetY + 0.01) {
          gm.position.y = Math.max(targetY, gm.position.y - 0.24);
        } else if (gm.position.y < targetY - 0.01) {
          gm.position.y = targetY;
        }
      }
    });
    if (G.pitGrateGhosts) {
      G.pitGrateGhosts.forEach((gh, idx) => {
        gh.visible = holdingGrate && idx === nextFreeSlot;
      });
    }
  };
  setInterval(() => {
    if (typeof G.syncPitGrates === 'function') G.syncPitGrates();
  }, 150);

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
      minX: posX - 0.18,
      maxX: posX + 0.18,
      minZ: shedZ - shedD / 2,
      maxZ: shedZ + shedD / 2
    });
  }
  buildSlopedSideWall(shedX - shedW / 2 + 0.14);
  buildSlopedSideWall(shedX + shedW / 2 - 0.14);

  const pillarXs = [shedX - 6.5, shedX - 2.1, shedX + 2.2, shedX + 6.5];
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
    rafter.position.set(r * 1.08, -0.10, 0);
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

  // Bancada de madeira
  addBox(benchW, 0.12, benchD, 0xc2410c, benchX, 0.90, benchZ, 0, 0, 0, true, true, true);
  addBox(0.16, 0.88, 0.16, 0x7c2d12, benchX - 2.6, 0.44, benchZ - 0.4, 0, 0, 0, true, true, false);
  addBox(0.16, 0.88, 0.16, 0x7c2d12, benchX + 2.6, 0.44, benchZ - 0.4, 0, 0, 0, true, true, false);
  addBox(0.16, 0.88, 0.16, 0x7c2d12, benchX - 2.6, 0.44, benchZ + 0.4, 0, 0, 0, true, true, false);
  addBox(0.16, 0.88, 0.16, 0x7c2d12, benchX + 2.6, 0.44, benchZ + 0.4, 0, 0, 0, true, true, false);
  addBox(5.3, 0.08, 0.85, 0x9a3412, benchX, 0.32, benchZ, 0, 0, 0, false, true, false);

  // ==================== MOTOCA 99 (COM TANQUE INTERAGÍVEL E HITBOX AJUSTADO) ====================
  const motoGroup = new THREE.Group();
  const motoX = shedX + 4.4;
  const motoZ = shedZ + 1.3;
  motoGroup.position.set(motoX, 0.04, motoZ);
  motoGroup.rotation.y = -0.35;

  const motocaBluePurple = new THREE.MeshLambertMaterial({ color: 0x3b28cc });
  const motoBlack = new THREE.MeshLambertMaterial({ color: 0x111827 });
  const motoAlloyMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
  const motoAlloyDark = new THREE.MeshLambertMaterial({ color: 0x334155 });
  const motoChrome = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  const motoSeatMat = new THREE.MeshLambertMaterial({ color: 0x1e1b4b });
  const motoHeadlampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  function buildAlloyMotoWheel(isFront) {
    const wPivot = new THREE.Group();
    wPivot.name = isFront ? 'motoca_wheel_front' : 'motoca_wheel_rear';

    // Pneu vazado (sem miolo fechado, para enxergar através da roda)
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.058, 14, 32), motoBlack);
    tire.rotation.y = Math.PI / 2;
    tire.scale.set(1, 1, 0.88);
    wPivot.add(tire);

    // Aro externo prateado do rodão de liga leve
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.017, 10, 32), motoAlloyMat);
    outerRim.rotation.y = Math.PI / 2;
    wPivot.add(outerRim);

    // Borda interna do aro (cilindro aberto nas pontas)
    const innerLip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.212, 0.212, 0.068, 28, 1, true),
      new THREE.MeshLambertMaterial({ color: 0x6b7280, side: THREE.DoubleSide })
    );
    innerLip.rotation.z = Math.PI / 2;
    wPivot.add(innerLip);

    // 5 raios duplos estilo rodão "pé de galinha" vazado
    const spokeCount = 5;
    for (let s = 0; s < spokeCount; s++) {
      const ang = (s / spokeCount) * Math.PI * 2;
      const spokeHolder = new THREE.Group();
      spokeHolder.rotation.x = ang;

      const spokeA = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.162, 0.015), motoAlloyMat);
      spokeA.position.set(0, 0.125, -0.012);
      spokeA.rotation.x = 0.20;
      spokeHolder.add(spokeA);

      const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.162, 0.015), motoAlloyMat);
      spokeB.position.set(0, 0.125, 0.012);
      spokeB.rotation.x = -0.20;
      spokeHolder.add(spokeB);

      wPivot.add(spokeHolder);
    }

    // Cubo central e eixo cromado
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.095, 16), motoAlloyDark);
    hub.rotation.z = Math.PI / 2;
    wPivot.add(hub);

    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.135, 12), motoChrome);
    axle.rotation.z = Math.PI / 2;
    wPivot.add(axle);

    if (isFront) {
      // Disco de freio vazado (anel cromado)
      const brakeRing = new THREE.Mesh(
        new THREE.RingGeometry(0.068, 0.122, 24),
        new THREE.MeshLambertMaterial({ color: 0xd1d5db, side: THREE.DoubleSide })
      );
      brakeRing.rotation.y = Math.PI / 2;
      brakeRing.position.x = 0.052;
      wPivot.add(brakeRing);
    } else {
      // Coroa traseira vazada
      const sprocketRing = new THREE.Mesh(
        new THREE.RingGeometry(0.055, 0.102, 22),
        new THREE.MeshLambertMaterial({ color: 0x9ca3af, side: THREE.DoubleSide })
      );
      sprocketRing.rotation.y = Math.PI / 2;
      sprocketRing.position.x = -0.052;
      wPivot.add(sprocketRing);
    }

    return wPivot;
  }

  const rearWheel = buildAlloyMotoWheel(false);
  rearWheel.position.set(0, 0.33, -0.66);
  motoGroup.add(rearWheel);

  // Pivô de esterçamento dianteiro (roda, garfo, mesas e paralama giram juntos na curva)
  const steerPivot = new THREE.Group();
  steerPivot.name = 'motoca_steer_pivot';
  steerPivot.position.set(0, 0, 0.43);
  motoGroup.add(steerPivot);

  const frontWheel = buildAlloyMotoWheel(true);
  frontWheel.position.set(0, 0.33, 0.66 - 0.43);
  steerPivot.add(frontWheel);

  const motoAlumMat = new THREE.MeshLambertMaterial({ color: 0x9ca3af });
  const motoDarkAlumMat = new THREE.MeshLambertMaterial({ color: 0x4b5563 });
  const motoSignalMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  // ==================== GARFO DIANTEIRO, MESAS E PARALAMA ====================
  [-0.082, 0.082].forEach((fx) => {
    const forkLower = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.34, 10), motoAlumMat);
    forkLower.position.set(fx, 0.45, 0.61 - 0.43);
    forkLower.rotation.x = -0.30;
    steerPivot.add(forkLower);

    const forkTube = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.52, 10), motoChrome);
    forkTube.position.set(fx, 0.72, 0.52 - 0.43);
    forkTube.rotation.x = -0.30;
    steerPivot.add(forkTube);
  });

  // Mesas superior e inferior do guidão
  [0.82, 0.93].forEach((my, i) => {
    const triple = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.024, 0.075), motoBlack);
    triple.position.set(0, my, (i === 0 ? 0.47 : 0.43) - 0.43);
    triple.rotation.x = -0.30;
    steerPivot.add(triple);
  });

  // Paralama dianteiro roxo bem curto estilo Titan 99
  const frontFender = new THREE.Mesh(
    new THREE.TorusGeometry(0.345, 0.036, 8, 14, Math.PI * 0.28),
    motocaBluePurple
  );
  frontFender.rotation.y = Math.PI / 2;
  frontFender.rotation.z = Math.PI * 0.36;
  frontFender.scale.set(1, 1, 1.15);
  frontFender.position.set(0, 0.35, 0.66 - 0.43);
  steerPivot.add(frontFender);

  // ==================== BALANÇA TRASEIRA E AMORTECEDORES ====================
  [-0.085, 0.085].forEach((sx) => {
    const swingArm = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.042, 0.58), motoAlumMat);
    swingArm.position.set(sx, 0.34, -0.34);
    motoGroup.add(swingArm);

    // Amortecedor traseiro inclinado para frente (base na balança, topo próximo à lateral/banco)
    const shockPivot = new THREE.Group();
    shockPivot.position.set(sx * 1.18, 0.52, -0.49);
    shockPivot.rotation.x = 0.46;
    const shockRod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.38, 8), motoChrome);
    shockPivot.add(shockRod);
    for (let r = -3; r <= 3; r++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.0055, 6, 12), motoBlack);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = r * 0.032 - 0.02;
      shockPivot.add(coil);
    }
    motoGroup.add(shockPivot);
  });

  // ==================== CHASSI TUBULAR ====================
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.72, 8), motoBlack);
  spine.rotation.x = Math.PI / 2 - 0.12;
  spine.position.set(0, 0.66, 0.16);
  motoGroup.add(spine);

  [-0.06, 0.06].forEach((cx) => {
    const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.54, 8), motoAlumMat);
    downTube.position.set(cx, 0.46, 0.31);
    downTube.rotation.x = 0.48;
    motoGroup.add(downTube);

    const cradleBot = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.40, 8), motoAlumMat);
    cradleBot.rotation.x = Math.PI / 2;
    cradleBot.position.set(cx, 0.25, 0.04);
    motoGroup.add(cradleBot);
  });

  // ==================== MOTOR ALETADO TITAN 125 ====================
  const engineCore = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.17, 0.28), motoAlumMat);
  engineCore.position.set(0, 0.37, 0.02);
  motoGroup.add(engineCore);

  // Tampas laterais (embreagem e estator)
  [-0.105, 0.105].forEach((ex) => {
    const sideCover = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.045, 14), motoDarkAlumMat);
    sideCover.rotation.z = Math.PI / 2;
    sideCover.position.set(ex, 0.36, 0.01);
    motoGroup.add(sideCover);
  });

  // Cilindro com aletas de refrigeração
  const cylGroup = new THREE.Group();
  cylGroup.position.set(0, 0.50, 0.09);
  cylGroup.rotation.x = 0.18;
  const cylBody = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.19, 12), motoAlumMat);
  cylGroup.add(cylBody);
  for (let f = -3; f <= 4; f++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.008, 0.155), motoDarkAlumMat);
    fin.position.y = f * 0.022;
    cylGroup.add(fin);
  }
  const headCap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.045, 0.14), motoAlumMat);
  headCap.position.y = 0.115;
  cylGroup.add(headCap);
  motoGroup.add(cylGroup);

  // Pedaleiras e pedal de câmbio/freio
  [-0.16, 0.16].forEach((px) => {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.11, 8), motoBlack);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(px, 0.28, -0.06);
    motoGroup.add(peg);
  });

  // Pezinho (descanso lateral) com pivô no estribo para recolher ao andar
  const kickstandPivot = new THREE.Group();
  kickstandPivot.name = 'motoca_kickstand_pivot';
  kickstandPivot.position.set(0.115, 0.28, -0.05);
  const kickstand = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.008, 0.30, 8), motoBlack);
  kickstand.position.set(0.055, -0.14, 0.0);
  kickstand.rotation.z = 0.36; // inclinado para fora da moto
  kickstandPivot.add(kickstand);
  motoGroup.add(kickstandPivot);

  // ==================== ESCAPAMENTO CROMADO (RETO E EMENDADO) ====================
  const exhaustCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.04, 0.49, 0.18),
    new THREE.Vector3(-0.115, 0.34, 0.22),
    new THREE.Vector3(-0.145, 0.31, 0.02),
    new THREE.Vector3(-0.155, 0.33, -0.16),
    new THREE.Vector3(-0.155, 0.33, -0.32)
  ]);
  const exhaustHeader = new THREE.Mesh(new THREE.TubeGeometry(exhaustCurve, 20, 0.019, 10, false), motoChrome);
  motoGroup.add(exhaustHeader);

  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.56, 12), motoChrome);
  muffler.rotation.x = Math.PI / 2;
  muffler.position.set(-0.155, 0.33, -0.50);
  motoGroup.add(muffler);

  const mufflerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.045, 0.34), motoAlumMat);
  mufflerGuard.rotation.x = 0;
  mufflerGuard.position.set(-0.195, 0.34, -0.50);
  motoGroup.add(mufflerGuard);

  // ==================== TANQUE RETANGULAR AFUNILADO (ESTILO TITAN 99) ====================
  const tankShape = new THREE.Shape();
  // Perfil lateral retangular mais baixo/estreito com cantos suavizados e topo levemente afunilado
  tankShape.moveTo(-0.23, -0.06);
  tankShape.lineTo(0.21, -0.06);
  tankShape.quadraticCurveTo(0.24, -0.06, 0.24, -0.02);
  tankShape.lineTo(0.23, 0.06);
  tankShape.quadraticCurveTo(0.22, 0.095, 0.16, 0.095);
  tankShape.lineTo(-0.18, 0.07);
  tankShape.quadraticCurveTo(-0.24, 0.065, -0.24, 0.02);
  tankShape.lineTo(-0.24, -0.03);
  tankShape.quadraticCurveTo(-0.24, -0.06, -0.23, -0.06);

  const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 2
  });
  tankGeo.center();
  const tank = new THREE.Mesh(tankGeo, motocaBluePurple);
  tank.rotation.y = Math.PI / 2;
  tank.position.set(0, 0.785, 0.17);
  tank.userData = { action: 'refuelMoto', label: 'Abastecer Tanque da Motoca 99' };
  motoGroup.add(tank);
  G.interactables.push(tank);

  const tankCap = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.020, 12), motoChrome);
  tankCap.position.set(0, 0.875, 0.22);
  tankCap.userData = { action: 'refuelMoto', label: 'Abastecer Tanque da Motoca 99' };
  motoGroup.add(tankCap);
  G.interactables.push(tankCap);

  // Tampas laterais roxas abaixo do banco
  [-0.115, 0.115].forEach((tx) => {
    const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.14, 0.24), motocaBluePurple);
    sidePanel.position.set(tx, 0.62, -0.14);
    sidePanel.rotation.x = 0.22;
    motoGroup.add(sidePanel);
  });

  // ==================== BANCO ANATÔMICO, RABETA E ALÇA DO GARUPA ====================
  // Perfil lateral curvo estilo banco de moto CG Titan 99
  const seatShape = new THREE.Shape();
  seatShape.moveTo(-0.30, -0.02);
  seatShape.lineTo(0.26, -0.02);
  seatShape.quadraticCurveTo(0.30, -0.01, 0.30, 0.04);
  seatShape.lineTo(0.28, 0.075);
  seatShape.quadraticCurveTo(0.18, 0.085, 0.04, 0.065);
  seatShape.quadraticCurveTo(-0.10, 0.045, -0.26, 0.095);
  seatShape.quadraticCurveTo(-0.31, 0.085, -0.31, 0.02);
  seatShape.lineTo(-0.30, -0.02);

  const seatGeo = new THREE.ExtrudeGeometry(seatShape, {
    depth: 0.19,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.018,
    bevelSegments: 3
  });
  seatGeo.center();
  const motoSeatBlackMat = new THREE.MeshLambertMaterial({ color: 0x18181b });
  const seatMesh = new THREE.Mesh(seatGeo, motoSeatBlackMat);
  seatMesh.rotation.y = Math.PI / 2;
  seatMesh.position.set(0, 0.745, -0.32);
  motoGroup.add(seatMesh);

  // Rabeta roxa mais alta e afastada do pneu traseiro
  const rearTail = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.075, 0.27), motocaBluePurple);
  rearTail.position.set(0, 0.785, -0.60);
  rearTail.rotation.x = 0.22;
  motoGroup.add(rearTail);

  // Alça cromada do garupa acompanhando a rabeta
  [-0.115, 0.115].forEach((gx) => {
    const grabSide = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.26, 8), motoAlumMat);
    grabSide.rotation.x = Math.PI / 2 - 0.20;
    grabSide.position.set(gx, 0.845, -0.61);
    motoGroup.add(grabSide);
  });
  const grabBack = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.23, 8), motoAlumMat);
  grabBack.rotation.z = Math.PI / 2;
  grabBack.position.set(0, 0.865, -0.735);
  motoGroup.add(grabBack);

  // Lanterna traseira acima do pneu
  const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.052, 0.04), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
  tailLamp.position.set(0, 0.785, -0.745);
  motoGroup.add(tailLamp);

  // Setas traseiras laranja
  [-0.135, 0.135].forEach((bx) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.055, 6), motoBlack);
    stem.rotation.z = Math.PI / 2;
    stem.position.set(bx * 0.80, 0.785, -0.73);
    motoGroup.add(stem);

    const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.025, 0.025), motoSignalMat);
    blinker.position.set(bx, 0.785, -0.73);
    motoGroup.add(blinker);
  });

  // Paralama traseiro mais curto e inclinado para fora da roda
  const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.18, 0.025), motoBlack);
  rearFender.position.set(0, 0.695, -0.81);
  rearFender.rotation.x = 0.58;
  motoGroup.add(rearFender);

  // ==================== FAROL QUADRADINHO, SETAS, GUIDÃO E RETROVISORES ====================
  const frontMask = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.13), motocaBluePurple);
  frontMask.position.set(0, 0.90, 0.52 - 0.43);
  frontMask.rotation.x = -0.22;
  steerPivot.add(frontMask);

  const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.045), motoHeadlampMat);
  headlight.position.set(0, 0.905, 0.585 - 0.43);
  headlight.rotation.x = -0.22;
  steerPivot.add(headlight);

  // Setas dianteiras laranja
  [-0.14, 0.14].forEach((bx) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), motoBlack);
    stem.rotation.z = Math.PI / 2;
    stem.position.set(bx * 0.85, 0.90, 0.49 - 0.43);
    steerPivot.add(stem);

    const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.028, 0.028), motoSignalMat);
    blinker.position.set(bx, 0.90, 0.49 - 0.43);
    steerPivot.add(blinker);
  });

  // Guidão com manoplas e manetes girando junto no pivô dianteiro
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.68, 10), motoChrome);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.00, 0.42 - 0.43);
  steerPivot.add(handlebar);

  [-0.30, 0.30].forEach((gx) => {
    const side = gx > 0 ? 1 : -1;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 10), motoBlack);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(gx, 1.00, 0.42 - 0.43);
    steerPivot.add(grip);

    // Manicoto (suporte preto preso no guidão)
    const perch = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.034), motoBlack);
    perch.position.set(side * 0.225, 1.00, 0.428 - 0.43);
    steerPivot.add(perch);

    // Parafuso pivô da manete
    const pivotBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.042, 8), motoAlumMat);
    pivotBolt.position.set(side * 0.23, 1.00, 0.448 - 0.43);
    steerPivot.add(pivotBolt);

    // Haste realista da manete (freio / embreagem) com leve curvatura
    const leverGroup = new THREE.Group();
    leverGroup.position.set(side * 0.23, 1.00, 0.452 - 0.43);
    leverGroup.rotation.y = side * -0.18;

    const leverBlade = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.012, 0.010), motoChrome);
    leverBlade.position.set(side * 0.055, 0, 0);
    leverGroup.add(leverBlade);

    // Bolinha na ponta da manete
    const leverBall = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), motoChrome);
    leverBall.position.set(side * 0.115, 0, 0);
    leverGroup.add(leverBall);

    steerPivot.add(leverGroup);
  });

  // Hitbox da moto reduzido ao banco/chassi para não cobrir o tanque
  const motoHit = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.92), new THREE.MeshBasicMaterial({ visible: false }));
  motoHit.position.set(0, 0.52, -0.22);
  motoHit.userData = {
    action: 'titanMoto',
    label: 'Montar na Motoca 99'
  };
  motoGroup.add(motoHit);
  G.interactables.push(motoHit);

  scene.add(motoGroup);
  G.motoGroup = motoGroup;
  G.motoCollider = { minX: motoX - 0.30, maxX: motoX + 0.30, minZ: motoZ - 0.68, maxZ: motoZ + 0.68 };
  G.colliders.push(G.motoCollider);

  // ==================== PORTAL E CIDADE HAPPY CITY ====================
  function buildHappyCityPortal(px, py, pz) {
    const portalGroup = new THREE.Group();
    portalGroup.position.set(px, py, pz);
    portalGroup.rotation.y = Math.PI / 2;

    const matConcreto = new THREE.MeshLambertMaterial({ color: 0xd9d4c7 });
    const matPedra = new THREE.MeshLambertMaterial({ color: 0x6e7378 });
    const matMadeira = new THREE.MeshLambertMaterial({ color: 0x7a3e1d });
    const matVerde = new THREE.MeshLambertMaterial({ color: 0x16803c });
    const matVerdeEscuro = new THREE.MeshLambertMaterial({ color: 0x0b4f24 });
    const matOuro = new THREE.MeshLambertMaterial({ color: 0xf2c94c });
    const matTelha = new THREE.MeshLambertMaterial({ color: 0xb84325 });
    const matFoliagem = new THREE.MeshLambertMaterial({ color: 0x27ae60 });
    const matLuz = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });

    function pBox(w, h, d, mat, lx, ly, lz, rx = 0, ry = 0, rz = 0) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(lx, ly, lz);
      mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      portalGroup.add(mesh);
      return mesh;
    }

    const lados = [-8.8, 8.8];
    lados.forEach((lx) => {
      pBox(2.6, 1.4, 2.6, matPedra, lx, 0.7, 0);
      pBox(2.2, 0.35, 2.2, matVerdeEscuro, lx, 1.55, 0);
      pBox(1.7, 6.2, 1.7, matConcreto, lx, 4.8, 0);
      pBox(1.82, 5.6, 0.35, matMadeira, lx, 4.8, 0);
      pBox(0.35, 5.6, 1.82, matMadeira, lx, 4.8, 0);
      pBox(2.2, 0.4, 2.2, matVerdeEscuro, lx, 8.0, 0);
      pBox(2.4, 0.25, 2.4, matOuro, lx, 8.3, 0);

      const topoPilar = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.3, 4), matTelha);
      topoPilar.position.set(lx, 9.05, 0);
      topoPilar.rotation.y = Math.PI / 4;
      topoPilar.castShadow = true;
      portalGroup.add(topoPilar);

      const dirInterna = lx < 0 ? 1.85 : -1.85;
      pBox(1.2, 0.65, 2.2, matMadeira, lx + dirInterna, 0.32, 0);
      [-0.6, 0, 0.6].forEach((oz, idx) => {
        const arbusto = new THREE.Mesh(new THREE.DodecahedronGeometry(idx === 1 ? 0.55 : 0.45, 0), matFoliagem);
        arbusto.position.set(lx + dirInterna, 0.85, oz);
        portalGroup.add(arbusto);
      });

      [-1.05, 1.05].forEach((fz) => {
        pBox(0.18, 0.18, 0.45, matVerdeEscuro, lx, 5.6, fz);
        const globo = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), matLuz);
        globo.position.set(lx, 5.85, fz + (fz > 0 ? 0.12 : -0.12));
        portalGroup.add(globo);
      });
    });

    pBox(20.0, 0.5, 1.6, matMadeira, 0, 7.6, 0);
    pBox(19.4, 2.2, 1.35, matVerde, 0, 8.95, 0);
    pBox(19.7, 0.2, 1.5, matOuro, 0, 10.1, 0);
    pBox(19.7, 0.2, 1.5, matOuro, 0, 7.85, 0);

    [-7.1, 7.1].forEach((bx) => {
      const rotZ = bx < 0 ? Math.PI / 4 : -Math.PI / 4;
      pBox(0.32, 2.2, 0.35, matMadeira, bx, 6.9, 0.45, 0, 0, rotZ);
      pBox(0.32, 2.2, 0.35, matMadeira, bx, 6.9, -0.45, 0, 0, rotZ);
    });

    pBox(20.8, 0.25, 1.8, matTelha, 0, 10.65, 0.72, 0.42, 0, 0);
    pBox(20.8, 0.25, 1.8, matTelha, 0, 10.65, -0.72, -0.42, 0, 0);
    pBox(21.0, 0.28, 0.42, matOuro, 0, 11.05, 0);

    function criarTexturaPlaca(subtitulo, titulo) {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0b4f24';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#f2c94c';
      ctx.lineWidth = 12;
      ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);
      ctx.lineWidth = 4;
      ctx.strokeRect(34, 34, canvas.width - 68, canvas.height - 68);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(subtitulo, canvas.width / 2, 78);
      ctx.fillStyle = '#f2c94c';
      ctx.font = '900 88px sans-serif';
      ctx.fillText(titulo, canvas.width / 2, 162);
      const tex = new THREE.CanvasTexture(canvas);
      tex.needsUpdate = true;
      return new THREE.MeshBasicMaterial({ map: tex });
    }

    const placaEntrada = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 1.75), criarTexturaPlaca('BEM-VINDO A', 'HAPPY CITY'));
    placaEntrada.position.set(0, 8.95, 0.71);
    portalGroup.add(placaEntrada);

    const placaSaida = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 1.75), criarTexturaPlaca('OBRIGADO PELA VISITA • VOLTE SEMPRE', 'HAPPY CITY'));
    placaSaida.position.set(0, 8.95, -0.71);
    placaSaida.rotation.y = Math.PI;
    portalGroup.add(placaSaida);

    const luzPortal = new THREE.PointLight(0xffeaa7, 0, 28);
    luzPortal.position.set(0, 7.2, 0);
    luzPortal.visible = false;
    luzPortal.userData._onIntensity = 1.2;
    portalGroup.add(luzPortal);
    if (!Array.isArray(G._cityNightLights)) G._cityNightLights = [];
    G._cityNightLights.push(luzPortal);

    scene.add(portalGroup);

    G.colliders.push({ minX: px - 1.35, maxX: px + 1.35, minZ: pz - 10.1, maxZ: pz - 6.35 });
    G.colliders.push({ minX: px - 1.35, maxX: px + 1.35, minZ: pz + 6.35, maxZ: pz + 10.1 });
  }

  buildHappyCityPortal(-4270, cityY, 0);

  // ==================== POSTO BOM PREÇO ====================
  addBox(34, 0.05, 22, 0xcbd5e1, stX, cityY + 0.02, -18.2, 0, 0, 0, false, true, false);
  addBox(12, 4.6, 8, 0xa3a368, stX - 7, cityY + 2.3, stZ - 6, 0, 0, 0, true, true, true);
  addBox(13, 0.5, 9, 0x15803d, stX - 7, cityY + 4.85, stZ - 6, 0, 0, 0, true, true, false);

  addBox(16, 0.9, 10, 0x14532d, stX + 4, cityY + 5.6, stZ + 2, 0, 0, 0, true, true, false);
  addBox(16.4, 0.8, 10.4, 0xeab308, stX + 4, cityY + 6.45, stZ + 2, 0, 0, 0, true, true, false);
  addBox(16.2, 0.12, 10.2, 0xfacc15, stX + 4, cityY + 5.14, stZ + 2, 0, 0, 0, false, false, false);

  const colPositions = [stX - 2, stX + 10];
  const colZ = stZ + 2;
  const colMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
  const colRingMat = new THREE.MeshLambertMaterial({ color: 0xeab308 });
  const colBaseMat = new THREE.MeshLambertMaterial({ color: 0x334155 });

  colPositions.forEach((cx) => {
    const colGroup = new THREE.Group();
    colGroup.position.set(cx, cityY + 0.045, colZ);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.54, 5.12, 28), colMat);
    shaft.position.y = 2.56;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    colGroup.add(shaft);

    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.68, 0.34, 28), colBaseMat);
    baseRing.position.y = 0.17;
    baseRing.castShadow = true;
    colGroup.add(baseRing);

    const topBand = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.18, 28), colRingMat);
    topBand.position.y = 4.98;
    colGroup.add(topBand);

    const midBand = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 28), colRingMat);
    midBand.position.y = 0.38;
    colGroup.add(midBand);

    scene.add(colGroup);

    G.colliders.push({ minX: cx - 0.58, maxX: cx + 0.58, minZ: colZ - 0.58, maxZ: colZ + 0.58 });
  });

  function buildGasStationTotem(tx, tz) {
    const baseY = G.getTerrainHeight(tx, tz);
    const totemGroup = new THREE.Group();
    totemGroup.position.set(tx, baseY, tz);
    totemGroup.rotation.y = Math.PI / 2;

    const greenBodyMat = new THREE.MeshLambertMaterial({ color: 0x052e16 });
    const greenTrimMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
    const goldTrimMat = new THREE.MeshLambertMaterial({ color: 0xeab308 });
    const darkBaseMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const lightCapMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.34, 1.15), darkBaseMat);
    plinth.position.y = 0.17;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    totemGroup.add(plinth);

    const plinthGold = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.10, 1.02), goldTrimMat);
    plinthGold.position.y = 0.39;
    totemGroup.add(plinthGold);

    [-1.08, 1.08].forEach((lx) => {
      const sidePillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 5.45, 16), greenTrimMat);
      sidePillar.position.set(lx, 3.12, 0);
      sidePillar.castShadow = true;
      totemGroup.add(sidePillar);

      const ringBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.14, 16), goldTrimMat);
      ringBottom.position.set(lx, 0.52, 0);
      totemGroup.add(ringBottom);

      const ringTop = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.14, 16), goldTrimMat);
      ringTop.position.set(lx, 5.75, 0);
      totemGroup.add(ringTop);
    });

    const coreBody = new THREE.Mesh(new THREE.BoxGeometry(2.05, 5.20, 0.44), greenBodyMat);
    coreBody.position.y = 3.05;
    coreBody.castShadow = true;
    coreBody.receiveShadow = true;
    totemGroup.add(coreBody);

    const capGold = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.26, 0.68), goldTrimMat);
    capGold.position.y = 5.78;
    capGold.castShadow = true;
    totemGroup.add(capGold);

    const capGreen = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.28, 0.56), greenTrimMat);
    capGreen.position.y = 6.04;
    capGreen.castShadow = true;
    totemGroup.add(capGreen);

    const crownStrip = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.10, 0.62), lightCapMat);
    crownStrip.position.y = 5.62;
    totemGroup.add(crownStrip);

    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 1024;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#052e16';
    ctx.fillRect(0, 0, 512, 1024);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 14;
    ctx.strokeRect(16, 16, 480, 992);
    ctx.lineWidth = 4;
    ctx.strokeRect(30, 30, 452, 964);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(36, 36, 440, 290);
    ctx.fillStyle = '#052e16';
    ctx.font = '900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POSTO', 256, 92);
    ctx.fillStyle = '#14532d';
    ctx.fillRect(66, 132, 380, 165);
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 74px sans-serif';
    ctx.fillText('BOM', 256, 184);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 68px sans-serif';
    ctx.fillText('PREÇO', 256, 254);

    function drawFuelPriceBox(topY, fuelName, priceText, badgeColor, digitColor) {
      ctx.fillStyle = '#091526';
      ctx.fillRect(44, topY, 424, 265);
      ctx.strokeStyle = badgeColor;
      ctx.lineWidth = 6;
      ctx.strokeRect(44, topY, 424, 265);
      ctx.fillStyle = badgeColor;
      ctx.fillRect(44, topY, 424, 68);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 38px sans-serif';
      ctx.fillText(fuelName, 256, topY + 36);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('R$', 68, topY + 148);
      ctx.fillStyle = digitColor;
      ctx.font = '900 104px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(priceText, 276, topY + 165);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('PREÇO POR LITRO', 256, topY + 236);
    }

    drawFuelPriceBox(358, 'GASOLINA COMUM', '6,45', '#16a34a', '#4ade80');
    drawFuelPriceBox(650, 'DIESEL S10', '6,15', '#dc2626', '#facc15');

    ctx.fillStyle = '#eab308';
    ctx.fillRect(36, 938, 440, 50);
    ctx.fillStyle = '#052e16';
    ctx.font = '900 26px sans-serif';
    ctx.fillText('ABERTO 24 HORAS • CONVENIÊNCIA', 256, 964);

    const totemTex = new THREE.CanvasTexture(cv);
    totemTex.needsUpdate = true;
    const faceMat = new THREE.MeshBasicMaterial({ map: totemTex });

    const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 5.06), faceMat);
    frontFace.position.set(0, 3.05, 0.224);
    totemGroup.add(frontFace);

    const backFace = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 5.06), faceMat);
    backFace.position.set(0, 3.05, -0.224);
    backFace.rotation.y = Math.PI;
    totemGroup.add(backFace);

    if (!Array.isArray(G._cityNightLights)) G._cityNightLights = [];
    const glowFront = new THREE.PointLight(0xfef08a, 0, 12);
    glowFront.position.set(0, 4.2, 1.1);
    glowFront.visible = false;
    glowFront.userData._onIntensity = 0.8;
    totemGroup.add(glowFront);
    G._cityNightLights.push(glowFront);

    const glowBack = new THREE.PointLight(0xfef08a, 0, 12);
    glowBack.position.set(0, 4.2, -1.1);
    glowBack.visible = false;
    glowBack.userData._onIntensity = 0.8;
    totemGroup.add(glowBack);
    G._cityNightLights.push(glowBack);

    scene.add(totemGroup);

    G.colliders.push({ minX: tx - 0.55, maxX: tx + 0.55, minZ: tz - 1.32, maxZ: tz + 1.32 });
  }

  buildGasStationTotem(-4314.0, -9.6);

  function build3DMarqueeSign(text, maxWidth, letterHeight, depth, mainColor, rimColor) {
    const GLYPHS = {
      'P': ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
      'O': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
      'S': ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
      'T': ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
      'B': ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
      'M': ['10001', '11011', '10101', '10001', '10001', '10001', '10001'],
      'R': ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
      'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
      'Ç': ['01110', '10001', '10000', '10000', '10001', '01110', '00100'],
      ' ': ['000', '000', '000', '000', '000', '000', '000']
    };

    const signGroup = new THREE.Group();
    const chars = text.toUpperCase().split('');
    const rows = 7;

    let totalCols = 0;
    chars.forEach((ch, idx) => {
      const g = GLYPHS[ch] || GLYPHS[' '];
      totalCols += g[0].length;
      if (idx < chars.length - 1) totalCols += 1;
    });

    const cellSize = Math.min(letterHeight / rows, maxWidth / totalCols);
    const totalW = totalCols * cellSize;
    const totalH = rows * cellSize;

    const backBoard = new THREE.Mesh(
      new THREE.BoxGeometry(totalW + cellSize * 2.2, totalH + cellSize * 1.8, depth * 0.45),
      new THREE.MeshLambertMaterial({ color: rimColor })
    );
    backBoard.position.z = depth * 0.225;
    signGroup.add(backBoard);

    const frontMat = new THREE.MeshLambertMaterial({ color: mainColor, emissive: 0x000000, emissiveIntensity: 0 });
    signGroup.userData.frontMat = frontMat;
    const sideShadowMat = new THREE.MeshLambertMaterial({ color: 0xb45309 });
    const pixelGeo = new THREE.BoxGeometry(cellSize * 1.02, cellSize * 1.02, depth);
    const baseGeo = new THREE.BoxGeometry(cellSize * 1.08, cellSize * 1.08, depth * 0.65);

    let cursorCol = 0;
    const startX = -totalW / 2;
    const startY = totalH / 2;
    const baseOffsets = [];
    const frontOffsets = [];

    chars.forEach((ch) => {
      const g = GLYPHS[ch] || GLYPHS[' '];
      const colsCount = g[0].length;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < colsCount; c++) {
          if (g[r][c] === '1') {
            const px = startX + (cursorCol + c + 0.5) * cellSize;
            const py = startY - (r + 0.5) * cellSize;
            baseOffsets.push([px, py, depth * 0.52]);
            frontOffsets.push([px, py, depth * 0.78]);
          }
        }
      }
      cursorCol += colsCount + 1;
    });

    const mergeVoxels = (geo, offsets) => {
      if (!offsets.length) return null;
      const src = geo.index ? geo.toNonIndexed() : geo;
      const pos = src.getAttribute('position');
      const norm = src.getAttribute('normal');
      const vCount = pos.count;
      const positions = new Float32Array(vCount * offsets.length * 3);
      const normals = new Float32Array(vCount * offsets.length * 3);
      for (let i = 0; i < offsets.length; i++) {
        const [ox, oy, oz] = offsets[i];
        const base = i * vCount * 3;
        for (let v = 0; v < vCount; v++) {
          const di = base + v * 3;
          positions[di] = pos.getX(v) + ox;
          positions[di + 1] = pos.getY(v) + oy;
          positions[di + 2] = pos.getZ(v) + oz;
          if (norm) {
            normals[di] = norm.getX(v);
            normals[di + 1] = norm.getY(v);
            normals[di + 2] = norm.getZ(v);
          }
        }
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      if (norm) merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      if (src !== geo) src.dispose();
      return merged;
    };

    const mergedBaseGeo = mergeVoxels(baseGeo, baseOffsets);
    if (mergedBaseGeo) {
      const baseMesh = new THREE.Mesh(mergedBaseGeo, sideShadowMat);
      baseMesh.castShadow = false;
      signGroup.add(baseMesh);
    }
    const mergedFrontGeo = mergeVoxels(pixelGeo, frontOffsets);
    if (mergedFrontGeo) {
      const frontMesh = new THREE.Mesh(mergedFrontGeo, frontMat);
      frontMesh.castShadow = false;
      signGroup.add(frontMesh);
    }
    baseGeo.dispose();
    pixelGeo.dispose();

    return signGroup;
  }

  const frontSign3D = build3DMarqueeSign('POSTO BOM PREÇO', 14.2, 0.72, 0.22, 0xfef08a, 0x052e16);
  frontSign3D.position.set(stX + 4, cityY + 5.62, stZ + 2 + 5.01);
  scene.add(frontSign3D);

  const eastSign3D = build3DMarqueeSign('POSTO BOM PREÇO', 9.2, 0.66, 0.22, 0xfef08a, 0x052e16);
  eastSign3D.position.set(stX + 4 + 8.01, cityY + 5.62, stZ + 2);
  eastSign3D.rotation.y = Math.PI / 2;
  scene.add(eastSign3D);

  const westSign3D = build3DMarqueeSign('POSTO BOM PREÇO', 9.2, 0.66, 0.22, 0xfef08a, 0x052e16);
  westSign3D.position.set(stX + 4 - 8.01, cityY + 5.62, stZ + 2);
  westSign3D.rotation.y = -Math.PI / 2;
  scene.add(westSign3D);

  // ==================== ILUMINAÇÃO AUTOMÁTICA DO POSTO BOM PREÇO ====================
  (function setupGasStationLighting() {
    const ceilingLampMats = [];
    const canopyLights = [];
    const lampGeo = new THREE.BoxGeometry(2.2, 0.12, 0.72);

    // 6 lâmpadas retangulares embutidas no teto (forro) da cobertura
    [-4.2, 0, 4.2].forEach((ox) => {
      [-2.2, 2.2].forEach((oz) => {
        const lMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1 });
        const lamp = new THREE.Mesh(lampGeo, lMat);
        lamp.position.set(stX + 4 + ox, cityY + 5.04, stZ + 2 + oz);
        scene.add(lamp);
        ceilingLampMats.push(lMat);
      });
    });

    // 2 luzes principais embaixo da cobertura para iluminar bombas e carro sem pesar no FPS
    [-3.2, 3.2].forEach((ox) => {
      const pLight = new THREE.PointLight(0xfffbeb, 0, 22);
      pLight.position.set(stX + 4 + ox, cityY + 4.75, stZ + 2);
      pLight.visible = false;
      scene.add(pLight);
      canopyLights.push(pLight);
    });

    const stationSigns = [frontSign3D, eastSign3D, westSign3D];
    let lastGasNight = null;

    function syncGasStationLights() {
      const h = (typeof G.gameHour === 'number') ? ((G.gameHour % 24) + 24) % 24 : 12;
      const isNight = (h >= 17.5 || h < 6.0);
      if (isNight === lastGasNight) return;
      lastGasNight = isNight;

      // Lâmpadas do forro e iluminação sobre as bombas
      ceilingLampMats.forEach((m) => { m.color.setHex(isNight ? 0xffffff : 0x94a3b8); });
      canopyLights.forEach((l) => {
        l.intensity = isNight ? 1.65 : 0;
        l.visible = isNight;
      });
      if (Array.isArray(G._cityNightLights)) {
        G._cityNightLights.forEach((l) => {
          const onInt = (l.userData && typeof l.userData._onIntensity === 'number') ? l.userData._onIntensity : 1.0;
          l.intensity = isNight ? onInt : 0;
          l.visible = isNight;
        });
      }

      // Letreiros "POSTO BOM PREÇO" acesos à noite
      stationSigns.forEach((s) => {
        const fm = s && s.userData && s.userData.frontMat;
        if (fm) {
          fm.emissive.setHex(isNight ? 0xfacc15 : 0x000000);
          fm.emissiveIntensity = isNight ? 1.15 : 0;
        }
      });
    }

    setInterval(syncGasStationLights, 500);
    syncGasStationLights();
  })();

  function createFuelPump(id, label, pricePerLiter, accentColor, px, pz) {
    const pg = new THREE.Group();
    pg.position.set(px, cityY + 0.045, pz);
    pg.id = id;
    pg.label = label;
    pg.pricePerLiter = pricePerLiter;
    pg.litersDispensed = 0;
    pg.totalCost = 0;

    const metalTrim = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    const darkFrame = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const accentMat = new THREE.MeshLambertMaterial({ color: accentColor });

    const island = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 1.5), new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
    island.position.y = 0.08;
    pg.add(island);

    const islandStripe = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.05, 1.54), accentMat);
    islandStripe.position.y = 0.14;
    pg.add(islandStripe);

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

    pg.restPos = new THREE.Vector3(px + 0.64, cityY + 1.22, pz);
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
      const anchor = new THREE.Vector3(px + 0.56, cityY + 0.59, pz);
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
    { name: 'Prédio Lote 08 (Sul)',   x: -4450, z: 22,  w: 20, h: 9,  d: 12, color: 0xfb923c }
  ];

  for (let b = 0; b < cityBuildings.length; b++) {
    const cb = cityBuildings[b];
    const bMesh = addBox(cb.w, cb.h, cb.d, cb.color, cb.x, cityY + cb.h / 2, cb.z, 0, 0, 0, true, true, true);
    bMesh.userData = {
      devLabel: `${cb.name} [X:${cb.x}, Z:${cb.z}, L:${cb.w}m]`
    };
    G.interactables.push(bMesh);
  }

  // ==================== PRÉDIO DO DETRAN + ESTACIONAMENTO (10 VAGAS) ====================
  (function buildDetran() {
    const dx = -4485;
    const dz = 30;
    const detranGroup = new THREE.Group();
    detranGroup.position.set(dx, cityY, dz);

    const wallMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
    const plinthMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const blueMat = new THREE.MeshLambertMaterial({ color: 0x1d4ed8 });
    const darkBlueMat = new THREE.MeshLambertMaterial({ color: 0x1e3a8a });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const deskMat = new THREE.MeshLambertMaterial({ color: 0x92400e });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.65 });

    // Piso interno
    const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.2, 12), new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }));
    floor.position.set(0, 0.1, 0);
    floor.receiveShadow = true;
    detranGroup.add(floor);

    // Paredes (fundo, esquerda, direita, teto)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 6.2, 0.4), wallMat);
    backWall.position.set(0, 3.1, 5.8);
    detranGroup.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.2, 12), wallMat);
    leftWall.position.set(-7.8, 3.1, 0);
    detranGroup.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.2, 12), wallMat);
    rightWall.position.set(7.8, 3.1, 0);
    detranGroup.add(rightWall);

    // Frente com vão central para as portas (z = -5.8)
    const frontL = new THREE.Mesh(new THREE.BoxGeometry(6.0, 6.2, 0.4), wallMat);
    frontL.position.set(-5.0, 3.1, -5.8);
    detranGroup.add(frontL);

    const frontR = new THREE.Mesh(new THREE.BoxGeometry(6.0, 6.2, 0.4), wallMat);
    frontR.position.set(5.0, 3.1, -5.8);
    detranGroup.add(frontR);

    const frontTop = new THREE.Mesh(new THREE.BoxGeometry(4.0, 3.0, 0.4), wallMat);
    frontTop.position.set(0, 4.7, -5.8);
    detranGroup.add(frontTop);

    // Faixa azul e teto
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(16.6, 1.4, 12.6), blueMat);
    fascia.position.set(0, 6.4, 0);
    detranGroup.add(fascia);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.3, 12.2), roofMat);
    roof.position.set(0, 7.1, 0);
    detranGroup.add(roof);

    // Letreiro DETRAN
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sCtx = signCanvas.getContext('2d');
    sCtx.fillStyle = '#1e3a8a';
    sCtx.fillRect(0, 0, 512, 128);
    sCtx.strokeStyle = '#facc15';
    sCtx.lineWidth = 8;
    sCtx.strokeRect(8, 8, 496, 112);
    sCtx.fillStyle = '#ffffff';
    sCtx.font = 'bold 72px sans-serif';
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.fillText('DETRAN', 256, 66);
    const signTex = new THREE.CanvasTexture(signCanvas);
    const signPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.6),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signPlane.position.set(0, 6.4, -6.35);
    signPlane.rotation.y = Math.PI;
    detranGroup.add(signPlane);

    // Portas duplas que abrem ao tocar
    const doorPivotL = new THREE.Group();
    doorPivotL.position.set(-2.0, 0.2, -5.8);
    const doorMeshL = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.0, 0.14), glassMat);
    doorMeshL.position.set(1.0, 1.5, 0);
    doorMeshL.userData = { action: 'toggleDetranDoor', label: 'Abrir/Fechar Porta do DETRAN' };
    G.interactables.push(doorMeshL);
    doorPivotL.add(doorMeshL);
    detranGroup.add(doorPivotL);

    const doorPivotR = new THREE.Group();
    doorPivotR.position.set(2.0, 0.2, -5.8);
    const doorMeshR = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.0, 0.14), glassMat);
    doorMeshR.position.set(-1.0, 1.5, 0);
    doorMeshR.userData = { action: 'toggleDetranDoor', label: 'Abrir/Fechar Porta do DETRAN' };
    G.interactables.push(doorMeshR);
    doorPivotR.add(doorMeshR);
    detranGroup.add(doorPivotR);

    G.detranDoors = { open: false, pivotL: doorPivotL, pivotR: doorPivotR };

    // Balcão de atendimento lá dentro (mais baixo)
    const desk = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.90, 1.1), deskMat);
    desk.position.set(0, 0.60, 2.2);
    desk.userData = { action: 'openDetranModal', label: 'Atendimento DETRAN — Emplacar Veículo', devLabel: 'Balcão DETRAN' };
    G.interactables.push(desk);
    detranGroup.add(desk);

    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.12, 1.3), darkBlueMat);
    deskTop.position.set(0, 1.08, 2.2);
    deskTop.userData = { action: 'openDetranModal', label: 'Atendimento DETRAN — Emplacar Veículo' };
    G.interactables.push(deskTop);
    detranGroup.add(deskTop);

    // Atendente 3D Laura atrás do balcão (reutiliza modelo feminino de character.js)
    const attendant = new THREE.Group();
    attendant.position.set(0, 0.2, 3.25);

    function makeLauraHairStrand(pts, rStart, rEnd, mat) {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
      const segs = 10;
      const rads = 6;
      const geo = new THREE.TubeGeometry(curve, segs, 1, rads, false);
      const pos = geo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const center = curve.getPointAt(t);
        const rad = rStart * (1 - t) + rEnd * t;
        for (let j = 0; j <= rads; j++) {
          const idx = i * (rads + 1) + j;
          v.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(rad).add(center);
          pos.setXYZ(idx, v.x, v.y, v.z);
        }
      }
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, mat);
    }

    function makeLauraBadgeTex() {
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 356;
      const ctx = cv.getContext('2d');

      // Fundo do cartão plástico
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 256, 356);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, 250, 350);

      // Furo do prendedor
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(98, 10, 60, 12);

      // Faixa superior DETRAN
      const hdr = ctx.createLinearGradient(0, 28, 0, 96);
      hdr.addColorStop(0, '#1d4ed8');
      hdr.addColorStop(1, '#1e40af');
      ctx.fillStyle = hdr;
      ctx.fillRect(6, 28, 244, 68);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(6, 92, 244, 6);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DETRAN', 128, 62);

      // Moldura da foto 3x4 da Laura
      ctx.fillStyle = '#dbeafe';
      ctx.fillRect(58, 112, 140, 132);
      ctx.save();
      ctx.beginPath();
      ctx.rect(58, 112, 140, 132);
      ctx.clip();

      // Cabelo traseiro castanho + reflexos loiros
      ctx.fillStyle = '#5a3820';
      ctx.beginPath();
      ctx.ellipse(128, 178, 42, 52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(88, 175, 80, 74);

      // Ombros e gola da blusa azul
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.ellipse(128, 248, 56, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.moveTo(106, 222);
      ctx.lineTo(128, 244);
      ctx.lineTo(150, 222);
      ctx.closePath();
      ctx.fill();

      // Pescoço e rosto
      ctx.fillStyle = '#dfa866';
      ctx.fillRect(114, 198, 28, 30);
      ctx.fillStyle = '#f1c27d';
      ctx.beginPath();
      ctx.ellipse(128, 174, 28, 34, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bochechas suaves
      ctx.fillStyle = 'rgba(220, 110, 110, 0.22)';
      ctx.beginPath();
      ctx.arc(110, 184, 7, 0, Math.PI * 2);
      ctx.arc(146, 184, 7, 0, Math.PI * 2);
      ctx.fill();

      // Olhos, sobrancelhas, nariz e sorriso
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(116, 172, 6, 4.5, 0, 0, Math.PI * 2);
      ctx.ellipse(140, 172, 6, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(116, 172, 3, 0, Math.PI * 2);
      ctx.arc(140, 172, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(117.2, 170.8, 1.1, 0, Math.PI * 2);
      ctx.arc(141.2, 170.8, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#472a18';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(108, 163); ctx.quadraticCurveTo(116, 159, 123, 162);
      ctx.moveTo(133, 162); ctx.quadraticCurveTo(140, 159, 148, 163);
      ctx.stroke();
      ctx.strokeStyle = '#c88c4b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(128, 175); ctx.lineTo(126, 184); ctx.lineTo(130, 185);
      ctx.stroke();
      ctx.strokeStyle = '#b45353';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(128, 190, 8, 0.2, Math.PI - 0.2);
      ctx.stroke();

      // Cabelo castanho frontal + mechas loiras emoldurando o rosto
      ctx.fillStyle = '#5a3820';
      ctx.beginPath();
      ctx.ellipse(128, 146, 33, 20, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(96, 148);
      ctx.quadraticCurveTo(92, 195, 98, 240);
      ctx.lineTo(106, 240);
      ctx.quadraticCurveTo(101, 190, 107, 152);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(160, 148);
      ctx.quadraticCurveTo(164, 195, 158, 240);
      ctx.lineTo(150, 240);
      ctx.quadraticCurveTo(155, 190, 149, 152);
      ctx.closePath();
      ctx.fill();

      // Mechas loiras visíveis na foto
      ctx.strokeStyle = '#e5c176';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(105, 146); ctx.quadraticCurveTo(97, 188, 102, 232);
      ctx.moveTo(151, 146); ctx.quadraticCurveTo(159, 188, 154, 232);
      ctx.stroke();
      ctx.strokeStyle = '#eed496';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(109, 144); ctx.quadraticCurveTo(102, 178, 105, 214);
      ctx.moveTo(147, 144); ctx.quadraticCurveTo(154, 178, 151, 214);
      ctx.stroke();

      ctx.restore();
      ctx.strokeStyle = '#1e3a8a';
      ctx.lineWidth = 4;
      ctx.strokeRect(58, 112, 140, 132);

      // Nome e cargo
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 42px sans-serif';
      ctx.fillText('LAURA', 128, 276);

      ctx.fillStyle = '#1d4ed8';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText('ATENDENTE', 128, 305);

      // Mini código de barras
      const bars = [4, 2, 5, 2, 3, 6, 2, 4, 2, 3, 5, 2, 2, 4, 3, 6, 2, 3, 4];
      let bx = 56;
      ctx.fillStyle = '#1e293b';
      for (let i = 0; i < bars.length; i++) {
        if (i % 2 === 0) ctx.fillRect(bx, 322, bars[i] * 2.1, 20);
        bx += bars[i] * 2.1 + 3.2;
        if (bx > 198) break;
      }

      return new THREE.CanvasTexture(cv);
    }

    let lauraBuilt = false;
    function tryBuildLaura() {
      if (lauraBuilt || !window.GameCharacter || typeof window.GameCharacter.buildMesh !== 'function') return;
      lauraBuilt = true;

      const laura = window.GameCharacter.buildMesh({
        gender: 'female',
        hairStyle: 'long',
        outfit: 'pants',
        skin: 0xf1c27d,
        hair: 0x5a3820,
        shirt: 0x2563eb,
        pants: 0x1e293b,
        shoes: 0x111827
      });
      laura.name = 'DetranAttendantLaura';
      laura.scale.set(1.02, 1.02, 1.02);
      // Vira para -Z (de frente para o balcão e para o jogador)
      laura.rotation.y = Math.PI;
      attendant.add(laura);

      const u = laura.userData || {};

      // Postura acolhedora atrás do balcão (sem atravessar o tampo)
      if (u.armL) u.armL.rotation.set(-0.22, 0, -0.08);
      if (u.elbowL) u.elbowL.rotation.set(-0.48, 0, 0);
      if (u.armR) u.armR.rotation.set(-0.18, 0, 0.08);
      if (u.elbowR) u.elbowR.rotation.set(-0.34, 0, 0);
      if (u.head) u.head.rotation.x = 0.02;

      // Mechas loiras esculpidas no cabelo longo castanho
      if (u.head) {
        const blondeMat = new THREE.MeshLambertMaterial({ color: 0xe2be74 });
        const honeyMat = new THREE.MeshLambertMaterial({ color: 0xd1a85c });
        [-1, 1].forEach((side) => {
          // Mechas frontais emoldurando o rosto
          u.head.add(makeLauraHairStrand([
            [side * 0.066, 0.212, 0.056],
            [side * 0.094, 0.162, 0.036],
            [side * 0.106, 0.088, 0.057],
            [side * 0.102, 0.006, 0.064],
            [side * 0.104, -0.068, 0.051],
            [side * 0.109, -0.128, 0.026]
          ], 0.011, 0.0035, blondeMat));

          u.head.add(makeLauraHairStrand([
            [side * 0.084, 0.194, 0.024],
            [side * 0.108, 0.126, 0.020],
            [side * 0.112, 0.042, 0.024],
            [side * 0.114, -0.048, 0.014],
            [side * 0.116, -0.122, -0.002]
          ], 0.009, 0.003, honeyMat));

          // Mechas laterais atrás
          u.head.add(makeLauraHairStrand([
            [side * 0.052, 0.205, -0.072],
            [side * 0.078, 0.112, -0.126],
            [side * 0.086, -0.012, -0.146],
            [side * 0.092, -0.155, -0.148]
          ], 0.012, 0.004, honeyMat));
        });
        // Mecha central suave na parte de trás
        u.head.add(makeLauraHairStrand([
          [0.006, 0.208, -0.092],
          [0.012, 0.102, -0.148],
          [0.004, -0.025, -0.162],
          [-0.006, -0.158, -0.156]
        ], 0.013, 0.004, blondeMat));
      }

      // Cordão + prendedor metálico + crachá com foto e nome LAURA
      if (u.torso) {
        const lanyardMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
        const metalMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
        const cardBodyMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
        const badgeTex = makeLauraBadgeTex();

        [-1, 1].forEach((side) => {
          const strapCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.008, 0.496, -0.068),
            new THREE.Vector3(side * 0.072, 0.492, -0.022),
            new THREE.Vector3(side * 0.076, 0.466, 0.076),
            new THREE.Vector3(side * 0.048, 0.398, 0.104),
            new THREE.Vector3(side * 0.010, 0.356, 0.162)
          ]);
          const strap = new THREE.Mesh(
            new THREE.TubeGeometry(strapCurve, 12, 0.0065, 5, false),
            lanyardMat
          );
          u.torso.add(strap);
        });

        const clip = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.016, 0.010), metalMat);
        clip.position.set(0, 0.354, 0.163);
        u.torso.add(clip);

        const badgeGroup = new THREE.Group();
        badgeGroup.position.set(0, 0.285, 0.166);
        badgeGroup.rotation.x = -0.07;

        const cardBody = new THREE.Mesh(new THREE.BoxGeometry(0.100, 0.138, 0.007), cardBodyMat);
        badgeGroup.add(cardBody);

        const cardFace = new THREE.Mesh(
          new THREE.PlaneGeometry(0.096, 0.134),
          new THREE.MeshBasicMaterial({ map: badgeTex })
        );
        cardFace.position.z = 0.004;
        badgeGroup.add(cardFace);

        u.torso.add(badgeGroup);
      }
    }

    tryBuildLaura();
    if (!lauraBuilt) setTimeout(tryBuildLaura, 0);

    const aHit = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.9, 0.8), new THREE.MeshBasicMaterial({ visible: false }));
    aHit.position.set(0, 1.0, 0);
    aHit.userData = { action: 'openDetranModal', label: 'Falar com Laura (Atendente do DETRAN)' };
    attendant.add(aHit);
    G.interactables.push(aHit);

    detranGroup.add(attendant);

    // Plaquinha ABERTO (verde) / FECHADO (vermelho) na porta de vidro do DETRAN
    function makeOpenSignTex(isOpen) {
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 128;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = isOpen ? '#15803d' : '#b91c1c';
      ctx.fillRect(0, 0, 256, 128);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, 240, 112);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isOpen ? 'ABERTO' : 'FECHADO', 128, 66);
      return new THREE.CanvasTexture(cv);
    }

    const openSignTex = makeOpenSignTex(true);
    const closedSignTex = makeOpenSignTex(false);
    const detranStatusSign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.48),
      new THREE.MeshBasicMaterial({ map: openSignTex, side: THREE.DoubleSide })
    );
    detranStatusSign.position.set(1.0, 1.85, -0.09); // presa no vidro da porta esquerda
    detranStatusSign.rotation.y = Math.PI; // vira a frente do texto para fora (evita ficar espelhado)
    doorPivotL.add(detranStatusSign);

    // Expediente do DETRAN: Atendente e portas funcionam somente das 08:00 às 18:00
    function syncDetranHours() {
      const h = (typeof G.gameHour === 'number') ? ((G.gameHour % 24) + 24) % 24 : 12;
      const isOpen = (h >= 8.0 && h < 18.0);
      G.detranIsOpen = isOpen;
      attendant.visible = isOpen;
      aHit.visible = false;
      detranStatusSign.material.map = isOpen ? openSignTex : closedSignTex;
      detranStatusSign.material.needsUpdate = true;

      // Se fechou e as portas estavam abertas, fecha automaticamente
      if (!isOpen && G.detranDoors && G.detranDoors.open) {
        G.detranDoors.open = false;
        G.detranDoors.pivotL.rotation.y = 0;
        G.detranDoors.pivotR.rotation.y = 0;
      }
    }
    setInterval(syncDetranHours, 500);
    syncDetranHours();

    // Rodapé cinza escuro dividido nas laterais (deixando o vão da porta totalmente livre)
    const plinthFrontL = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.75, 0.55), plinthMat);
    plinthFrontL.position.set(-5.05, 0.375, -5.82);
    detranGroup.add(plinthFrontL);

    const plinthFrontR = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.75, 0.55), plinthMat);
    plinthFrontR.position.set(5.05, 0.375, -5.82);
    detranGroup.add(plinthFrontR);

    const plinthBack = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.75, 0.55), plinthMat);
    plinthBack.position.set(0, 0.375, 5.82);
    detranGroup.add(plinthBack);

    const plinthSideL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 12.2), plinthMat);
    plinthSideL.position.set(-7.82, 0.375, 0);
    detranGroup.add(plinthSideL);

    const plinthSideR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 12.2), plinthMat);
    plinthSideR.position.set(7.82, 0.375, 0);
    detranGroup.add(plinthSideR);

    // 4 pilares de concreto terminando exatamente por baixo da faixa azul (y = 5.7)
    [-7.8, -2.2, 2.2, 7.8].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.7, 0.65), plinthMat);
      pillar.position.set(px, 2.85, -6.02);
      detranGroup.add(pillar);
    });

    // Cadeiras de espera: 3 fileiras x 3 cadeiras, viradas para a atendente (+Z) e com pés no chão
    const chairMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const legMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    [-0.9, -2.0, -3.1].forEach((cz) => {
      [3.8, 4.9, 6.0].forEach((cx) => {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.6), chairMat);
        seat.position.set(cx, 0.55, cz);
        detranGroup.add(seat);

        const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.58, 0.08), chairMat);
        back.position.set(cx, 0.85, cz - 0.26);
        detranGroup.add(back);

        // 4 pés apoiados no piso (y = 0.20 até 0.52)
        [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]].forEach(([lx, lz]) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.06), legMat);
          leg.position.set(cx + lx, 0.37, cz + lz);
          detranGroup.add(leg);
        });
      });
    });

    // Calçada frontal alinhada exatamente na borda do acostamento (Z mundo = 7.0 / Z local = -23.0)
    const swMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
    const curbMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });

    // Lado esquerdo da calçada + meio-fio
    const swL = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.22, 5.0), swMat);
    swL.position.set(-8.5, 0.11, -20.5);
    swL.receiveShadow = true;
    detranGroup.add(swL);
    const curbL = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.26, 0.30), curbMat);
    curbL.position.set(-8.5, 0.13, -22.85);
    detranGroup.add(curbL);

    // Lado direito da calçada + meio-fio
    const swR = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.22, 5.0), swMat);
    swR.position.set(8.5, 0.11, -20.5);
    swR.receiveShadow = true;
    detranGroup.add(swR);
    const curbR = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.26, 0.30), curbMat);
    curbR.position.set(8.5, 0.13, -22.85);
    detranGroup.add(curbR);

    // Centro rebaixado rente à guia (rampa de acesso para o carro entrar no estacionamento)
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.08, 5.0), swMat);
    ramp.position.set(0, 0.04, -20.5);
    ramp.receiveShadow = true;
    detranGroup.add(ramp);

    // Estacionamento asfaltado na frente com 10 vagas (mesma largura da calçada: 26m)
    const lot = new THREE.Mesh(
      new THREE.BoxGeometry(26, 0.08, 12),
      new THREE.MeshLambertMaterial({ color: 0x374151 })
    );
    lot.position.set(0, 0.04, -12.0);
    lot.receiveShadow = true;
    detranGroup.add(lot);

    const lineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (let i = 0; i <= 5; i++) {
      const lx = -10 + i * 4.0;
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 4.6), lineMat);
      line.position.set(lx, 0.09, -9.2);
      detranGroup.add(line);

      const line2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 4.6), lineMat);
      line2.position.set(lx, 0.09, -15.2);
      detranGroup.add(line2);
    }

    // Arborização: pés de coco (coqueiros) low-poly
    function addCoconutTree(tx, tz) {
      const tree = new THREE.Group();
      tree.position.set(tx, 0.2, tz);
      const trunkMat = new THREE.MeshLambertMaterial({ color: 0x8d6e63 });
      const leafMat = new THREE.MeshLambertMaterial({ color: 0x16a34a });
      const cocoMat = new THREE.MeshLambertMaterial({ color: 0x6b4423 });

      let curX = 0;
      let curY = 0;
      for (let s = 0; s < 5; s++) {
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - s * 0.015, 0.20 - s * 0.015, 0.95, 7), trunkMat);
        curX += 0.06;
        curY += 0.85;
        seg.position.set(curX, curY, 0);
        seg.rotation.z = -0.09;
        tree.add(seg);
      }

      const topY = curY + 0.45;
      for (let f = 0; f < 6; f++) {
        const ang = (f / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 1.85), leafMat);
        frond.position.set(curX + Math.sin(ang) * 0.78, topY - 0.12, Math.cos(ang) * 0.78);
        frond.rotation.y = ang;
        frond.rotation.x = 0.35;
        tree.add(frond);
      }

      for (let c = 0; c < 3; c++) {
        const ang = (c / 3) * Math.PI * 2;
        const coco = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 7), cocoMat);
        coco.position.set(curX + Math.sin(ang) * 0.18, topY - 0.25, Math.cos(ang) * 0.18);
        tree.add(coco);
      }

      detranGroup.add(tree);
    }

    addCoconutTree(-11.2, -19.4);
    addCoconutTree(11.2, -19.4);
    addCoconutTree(-10.2, -3.5);
    addCoconutTree(10.2, -3.5);

    // Vasos retangulares de cimento (cor da parede) com Pingo de Ouro podado quadrado/arredondado
    function createRoundedHedgeGeo(w, h, d, r) {
      const shape = new THREE.Shape();
      const hw = w / 2;
      const hd = d / 2;
      const cr = Math.min(r, hw * 0.45, hd * 0.45);
      shape.moveTo(-hw + cr, -hd);
      shape.lineTo(hw - cr, -hd);
      shape.quadraticCurveTo(hw, -hd, hw, -hd + cr);
      shape.lineTo(hw, hd - cr);
      shape.quadraticCurveTo(hw, hd, hw - cr, hd);
      shape.lineTo(-hw + cr, hd);
      shape.quadraticCurveTo(-hw, hd, -hw, hd - cr);
      shape.lineTo(-hw, -hd + cr);
      shape.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: h,
        bevelEnabled: true,
        bevelThickness: 0.14,
        bevelSize: 0.10,
        bevelSegments: 2
      });
      geo.rotateX(-Math.PI / 2);
      return geo;
    }

    function addPlanterPingoDeOuro(centerX, centerZ, lengthX, depthZ) {
      const pGroup = new THREE.Group();
      pGroup.position.set(centerX, 0, centerZ);

      // Vaso retangular de cimento na cor da parede (sobreposto na parte verde)
      const boxH = 0.56;
      const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(lengthX, boxH, depthZ), wallMat);
      boxMesh.position.y = boxH / 2;
      boxMesh.castShadow = true;
      boxMesh.receiveShadow = true;
      pGroup.add(boxMesh);

      // Borda/acabamento superior do vaso
      const rimMesh = new THREE.Mesh(new THREE.BoxGeometry(lengthX + 0.12, 0.08, depthZ + 0.12), plinthMat);
      rimMesh.position.y = boxH + 0.02;
      pGroup.add(rimMesh);

      // Terra escura dentro da jardineira
      const soilMesh = new THREE.Mesh(
        new THREE.BoxGeometry(lengthX - 0.18, 0.04, depthZ - 0.18),
        new THREE.MeshLambertMaterial({ color: 0x4b3621 })
      );
      soilMesh.position.y = boxH + 0.045;
      pGroup.add(soilMesh);

      // --- [OPCIONAL] BARRA DE LED INTERNA DOS VASOS (acende ao anoitecer / apaga ao amanhecer) ---
      // Para desativar facilmente se não gostar, basta mudar true para false abaixo:
      const ENABLE_PLANTER_LEDS = true;
      if (ENABLE_PLANTER_LEDS) {
        const ledGroup = new THREE.Group();
        ledGroup.name = 'planterLedStrip';
        const ledY = boxH + 0.072; // logo acima da terra, por debaixo do Pingo de Ouro
        const ledThick = 0.032;
        const ledH = 0.022;
        const innerW = lengthX - 0.22;
        const innerD = depthZ - 0.22;

        // Cor verde-neon (ou troque para 0xfef08a se preferir branco-quente/amarelo)
        const ledMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
        const ledBars = [];

        const frontBar = new THREE.Mesh(new THREE.BoxGeometry(innerW, ledH, ledThick), ledMat);
        frontBar.position.set(0, ledY, innerD / 2);
        const backBar = new THREE.Mesh(new THREE.BoxGeometry(innerW, ledH, ledThick), ledMat);
        backBar.position.set(0, ledY, -innerD / 2);
        const leftBar = new THREE.Mesh(new THREE.BoxGeometry(ledThick, ledH, innerD), ledMat);
        leftBar.position.set(-innerW / 2, ledY, 0);
        const rightBar = new THREE.Mesh(new THREE.BoxGeometry(ledThick, ledH, innerD), ledMat);
        rightBar.position.set(innerW / 2, ledY, 0);

        ledBars.push(frontBar, backBar, leftBar, rightBar);
        ledBars.forEach((bar) => ledGroup.add(bar));

        // Luz suave de preenchimento iluminando os galhos e folhas de baixo para cima
        const ledLights = [];
        [-innerW * 0.28, innerW * 0.28].forEach((lx) => {
          const pLight = new THREE.PointLight(0x86efac, 0, 3.8);
          pLight.position.set(lx, ledY + 0.14, 0);
          pLight.visible = false;
          ledGroup.add(pLight);
          ledLights.push(pLight);
        });

        ledGroup.visible = false;
        pGroup.add(ledGroup);

        let lastLedNight = null;
        const syncPlanterLed = () => {
          const h = (typeof G.gameHour === 'number') ? ((G.gameHour % 24) + 24) % 24 : 12;
          const isNight = (h >= 17.5 || h < 6.0);
          if (isNight === lastLedNight) return;
          lastLedNight = isNight;
          ledGroup.visible = isNight;
          ledBars.forEach((b) => { b.visible = isNight; });
          ledLights.forEach((l) => {
            l.intensity = isNight ? 0.95 : 0;
            l.visible = isNight;
          });
        };

        setInterval(syncPlanterLed, 500);
        syncPlanterLed();
      }
      // --- FIM BARRA DE LED INTERNA ---

      // Textura procedural de folhas de Pingo de Ouro (camadas de sombra, verde-limão e pontas douradas)
      const leafCv = document.createElement('canvas');
      leafCv.width = 256;
      leafCv.height = 256;
      const lCtx = leafCv.getContext('2d');
      lCtx.fillStyle = '#3f6212'; // fundo escuro para dar profundidade entre as folhas
      lCtx.fillRect(0, 0, 256, 256);

      const leafPalette = ['#4d7c0f', '#65a30d', '#84cc16', '#a3e635', '#bef264', '#d9f99d'];
      for (let lf = 0; lf < 520; lf++) {
        const lx = Math.random() * 256;
        const ly = Math.random() * 256;
        const rx = 5 + Math.random() * 7;
        const ry = 3 + Math.random() * 4;
        const rot = Math.random() * Math.PI * 2;
        lCtx.save();
        lCtx.translate(lx, ly);
        lCtx.rotate(rot);
        lCtx.fillStyle = leafPalette[Math.floor(Math.random() * leafPalette.length)];
        lCtx.beginPath();
        lCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        lCtx.fill();
        lCtx.restore();
      }
      const leafTex = new THREE.CanvasTexture(leafCv);
      leafTex.wrapS = THREE.RepeatWrapping;
      leafTex.wrapT = THREE.RepeatWrapping;
      leafTex.repeat.set(2, 1.5);

      const bushMatMain = new THREE.MeshLambertMaterial({ map: leafTex, color: 0xf7fee7 });
      const bushMatDark = new THREE.MeshLambertMaterial({ map: leafTex, color: 0xd9f99d });
      const branchMat = new THREE.MeshLambertMaterial({ color: 0x5c3a21 });
      const tuftMats = [
        new THREE.MeshLambertMaterial({ color: 0x84cc16 }),
        new THREE.MeshLambertMaterial({ color: 0xa3e635 }),
        new THREE.MeshLambertMaterial({ color: 0xbef264 }),
        new THREE.MeshLambertMaterial({ color: 0x65a30d })
      ];

      // 4 moitas de Pingo de Ouro podadas em formato quadrado arredondado, com galhos e tufos de folhas
      const count = 4;
      const gap = 0.16;
      const usableW = lengthX - 0.44;
      const bushW = (usableW - gap * (count - 1)) / count;
      const bushD = Math.min(0.76, depthZ - 0.24);
      const bushH = 0.56;
      const startX = -usableW / 2 + bushW / 2;
      const bushGeo = createRoundedHedgeGeo(bushW, bushH, bushD, 0.18);
      const tuftGeo = new THREE.DodecahedronGeometry(0.11, 0);

      const branchGeo = new THREE.CylinderGeometry(0.018, 0.028, 0.24, 6);
      const branchMatrices = [];
      const tuftBuckets = tuftMats.map(() => []);
      const dummy = new THREE.Object3D();

      const makeMergedGeo = (baseGeo, matrices) => {
        const src = baseGeo.index ? baseGeo.toNonIndexed() : baseGeo;
        const posAttr = src.getAttribute('position');
        const normAttr = src.getAttribute('normal');
        const vCount = posAttr.count;
        const total = vCount * matrices.length;
        const positions = new Float32Array(total * 3);
        const normals = new Float32Array(total * 3);
        const tmpPos = new THREE.Vector3();
        const tmpNorm = new THREE.Vector3();
        const normMat = new THREE.Matrix3();
        for (let m = 0; m < matrices.length; m++) {
          const mat = matrices[m];
          normMat.getNormalMatrix(mat);
          const off = m * vCount * 3;
          for (let v = 0; v < vCount; v++) {
            tmpPos.fromBufferAttribute(posAttr, v).applyMatrix4(mat);
            const idx = off + v * 3;
            positions[idx] = tmpPos.x;
            positions[idx + 1] = tmpPos.y;
            positions[idx + 2] = tmpPos.z;
            if (normAttr) {
              tmpNorm.fromBufferAttribute(normAttr, v).applyMatrix3(normMat).normalize();
              normals[idx] = tmpNorm.x;
              normals[idx + 1] = tmpNorm.y;
              normals[idx + 2] = tmpNorm.z;
            }
          }
        }
        const merged = new THREE.BufferGeometry();
        merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        if (normAttr) merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
        if (src !== baseGeo) src.dispose();
        return merged;
      };

      for (let i = 0; i < count; i++) {
        const bx = startX + i * (bushW + gap);
        const moita = new THREE.Group();
        moita.position.set(bx, boxH + 0.05, 0);

        // Galhos lenhosos mesclados em uma única malha por jardineira
        for (let b = 0; b < 5; b++) {
          const ang = (b / 5) * Math.PI * 2 + i * 0.7;
          dummy.position.set(bx + Math.cos(ang) * 0.14, boxH + 0.05 + 0.10, Math.sin(ang) * 0.12);
          dummy.rotation.set(Math.sin(ang) * 0.35, 0, Math.cos(ang) * 0.35);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          branchMatrices.push(dummy.matrix.clone());
        }

        // Corpo podado do Pingo de Ouro (elevado levemente para mostrar os galhos na base)
        const core = new THREE.Mesh(bushGeo, i % 2 === 0 ? bushMatMain : bushMatDark);
        core.position.y = 0.12;
        core.castShadow = true;
        core.receiveShadow = true;
        moita.add(core);

        // Tufos de folhas mesclados por cor (4 malhas em vez de 80 por jardineira)
        for (let t = 0; t < 20; t++) {
          const side = t % 5;
          let tx, ty, tz;
          if (side === 0) {
            tx = (Math.random() - 0.5) * (bushW * 0.88);
            ty = 0.12 + bushH + 0.08;
            tz = (Math.random() - 0.5) * (bushD * 0.85);
          } else if (side === 1) {
            tx = (Math.random() - 0.5) * (bushW * 0.88);
            ty = 0.16 + Math.random() * bushH;
            tz = bushD * 0.5 + 0.05;
          } else if (side === 2) {
            tx = (Math.random() - 0.5) * (bushW * 0.88);
            ty = 0.16 + Math.random() * bushH;
            tz = -bushD * 0.5 - 0.05;
          } else {
            const sgn = side === 3 ? 1 : -1;
            tx = sgn * (bushW * 0.5 + 0.05);
            ty = 0.16 + Math.random() * bushH;
            tz = (Math.random() - 0.5) * (bushD * 0.78);
          }
          const sc = 0.75 + Math.random() * 0.55;
          dummy.position.set(bx + tx, boxH + 0.05 + ty, tz);
          dummy.scale.set(sc, sc * 0.75, sc);
          dummy.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
          dummy.updateMatrix();
          tuftBuckets[(t + i) % tuftMats.length].push(dummy.matrix.clone());
        }

        pGroup.add(moita);
      }

      if (branchMatrices.length > 0) {
        pGroup.add(new THREE.Mesh(makeMergedGeo(branchGeo, branchMatrices), branchMat));
      }
      branchGeo.dispose();
      tuftBuckets.forEach((mats, bi) => {
        if (mats.length > 0) {
          pGroup.add(new THREE.Mesh(makeMergedGeo(tuftGeo, mats), tuftMats[bi]));
        }
      });
      tuftGeo.dispose();

      detranGroup.add(pGroup);

      // Colisão da jardineira no mundo
      G.colliders.push({
        minX: dx + centerX - lengthX / 2,
        maxX: dx + centerX + lengthX / 2,
        minZ: dz + centerZ - depthZ / 2,
        maxZ: dz + centerZ + depthZ / 2
      });
    }

    // Da face externa da coluna (±8.125) até o final do estacionamento (±13.0) = 4.875m
    // Posicionado na parte verde (Z local = -5.42, logo atrás do estacionamento que termina em -6.0)
    addPlanterPingoDeOuro(-10.5625, -5.42, 4.875, 1.12);
    addPlanterPingoDeOuro(10.5625, -5.42, 4.875, 1.12);

    // Vasos redondos afunilados (~1m) com Pinheiro (~1,5m) em frente às 2 colunas centrais da entrada (total ~2,5m)
    function addColumnPinePlanter(centerX, centerZ) {
      const group = new THREE.Group();
      // Apoiado sobre o piso do estacionamento (y = 0.08)
      group.position.set(centerX, 0.08, centerZ);

      // Vaso redondo afunilado (base estreita, boca larga) com 1,0m de altura
      const potH = 1.0;
      const potBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.26, potH, 16),
        wallMat
      );
      potBody.position.y = potH / 2;
      potBody.castShadow = true;
      potBody.receiveShadow = true;
      group.add(potBody);

      // Borda superior do vaso
      const potRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.43, 0.10, 16),
        plinthMat
      );
      potRim.position.y = potH - 0.035;
      group.add(potRim);

      // Terra escura dentro da boca do vaso (levemente acima da borda para evitar conflito visual)
      const potSoil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.40, 0.40, 0.04, 16),
        new THREE.MeshLambertMaterial({ color: 0x4b3621 })
      );
      potSoil.position.y = potH + 0.025;
      group.add(potSoil);

      // Tronco do pinheiro
      const pineTrunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.075, 0.42, 8),
        new THREE.MeshLambertMaterial({ color: 0x5c3a21 })
      );
      pineTrunk.position.y = potH + 0.18;
      group.add(pineTrunk);

      // Copa do pinheiro (5 camadas estilo árvore de Natal, indo de 1.18m até ~2.52m no topo)
      const pineTiers = [
        { r: 0.48, h: 0.48, y: potH + 0.44, c: 0x14532d },
        { r: 0.40, h: 0.46, y: potH + 0.68, c: 0x166534 },
        { r: 0.32, h: 0.44, y: potH + 0.90, c: 0x15803d },
        { r: 0.23, h: 0.40, y: potH + 1.12, c: 0x16a34a },
        { r: 0.14, h: 0.36, y: potH + 1.32, c: 0x22c55e }
      ];

      pineTiers.forEach((tier) => {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(tier.r, tier.h, 12),
          new THREE.MeshLambertMaterial({ color: tier.c })
        );
        cone.position.y = tier.y;
        cone.castShadow = true;
        cone.receiveShadow = true;
        group.add(cone);
      });

      detranGroup.add(group);

      // Colisão do vaso no mundo
      G.colliders.push({
        minX: dx + centerX - 0.46,
        maxX: dx + centerX + 0.46,
        minZ: dz + centerZ - 0.46,
        maxZ: dz + centerZ + 0.46
      });
    }

    // Colunas centrais ficam em x = -2.2 e x = 2.2 (z local = -6.02); vasos posicionados logo à frente em z = -6.92
    addColumnPinePlanter(-2.2, -6.92);
    addColumnPinePlanter(2.2, -6.92);

    // ==================== LUMINÁRIAS DE PAREDE (3 EM CADA PAREDE FRONTAL) ====================
    (function buildDetranWallSconces() {
      const sconceWhiteMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
      const glowParts = [];
      const beamParts = [];
      const pointLights = [];

      // Textura da frente com cortes inclinados iluminados (desenho vazado)
      function makeSlitMaterial(slitCount) {
        const cv = document.createElement('canvas');
        cv.width = 128;
        cv.height = 128;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        const step = slitCount === 2 ? 34 : 26;
        const startX = slitCount === 2 ? 36 : 26;
        for (let i = 0; i < slitCount; i++) {
          const sx = startX + i * step;
          ctx.beginPath();
          ctx.moveTo(sx - 10, 96);
          ctx.lineTo(sx + 18, 32);
          ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(cv);
        return new THREE.MeshBasicMaterial({ map: tex });
      }

      const slitMat2 = makeSlitMaterial(2);
      const slitMat3 = makeSlitMaterial(3);

      const beamGeo = new THREE.ConeGeometry(0.42, 1.35, 12, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false
      });

      function addSconce(lx, ly, lz, slitCount) {
        const sGroup = new THREE.Group();
        sGroup.position.set(lx, ly, lz);

        // Corpo quadrado branco da luminária
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.16), sconceWhiteMat);
        body.castShadow = true;
        sGroup.add(body);

        // Frente com os cortes inclinados que acendem
        const frontSlit = new THREE.Mesh(
          new THREE.PlaneGeometry(0.30, 0.34),
          slitCount === 2 ? slitMat2 : slitMat3
        );
        frontSlit.position.z = -0.082;
        frontSlit.rotation.y = Math.PI;
        sGroup.add(frontSlit);
        glowParts.push(frontSlit);

        // Foco de luz para CIMA
        const upBeam = new THREE.Mesh(beamGeo, beamMat);
        upBeam.position.set(0, 0.85, -0.02);
        upBeam.rotation.x = Math.PI; // abre para cima
        sGroup.add(upBeam);
        beamParts.push(upBeam);

        // Foco de luz para BAIXO
        const downBeam = new THREE.Mesh(beamGeo, beamMat);
        downBeam.position.set(0, -0.85, -0.02);
        sGroup.add(downBeam);
        beamParts.push(downBeam);

        // Luz suave na parede (apenas 1 PointLight central por luminária para manter FPS leve)
        const pLight = new THREE.PointLight(0xffe4a0, 0, 6.5);
        pLight.position.set(0, 0, -0.35);
        pLight.visible = false;
        sGroup.add(pLight);
        pointLights.push(pLight);

        detranGroup.add(sGroup);
      }

      // 3 luminárias na parede frontal esquerda e 3 na direita
      const wallY = 2.65;
      const wallZ = -6.22;
      [-6.8, -5.0, -3.2].forEach((x, idx) => addSconce(x, wallY, wallZ, idx % 2 === 0 ? 3 : 2));
      [3.2, 5.0, 6.8].forEach((x, idx) => addSconce(x, wallY, wallZ, idx % 2 === 0 ? 2 : 3));

      // Liga ao anoitecer (17h30) e apaga ao amanhecer (6h)
      let lastSconceNight = null;
      function syncDetranSconces() {
        const h = (typeof G.gameHour === 'number') ? ((G.gameHour % 24) + 24) % 24 : 12;
        const isNight = (h >= 17.5 || h < 6.0);
        if (isNight === lastSconceNight) return;
        lastSconceNight = isNight;
        beamParts.forEach((b) => { b.visible = isNight; });
        pointLights.forEach((l) => {
          l.intensity = isNight ? 1.15 : 0;
          l.visible = isNight;
        });
        glowParts.forEach((g) => {
          if (g.material && g.material.color) {
            g.material.color.setHex(isNight ? 0xffffff : 0x94a3b8);
          }
        });
      }

      setInterval(syncDetranSconces, 500);
      syncDetranSconces();
    })();

    // ==================== CANTINHO DO CAFÉ (INTERIOR DO DETRAN) ====================
    (function buildCoffeeCorner() {
      const ccGroup = new THREE.Group();
      // Mais encostado na parede (-4492.04) sem atravessar e elevado (+0.22) para não afundar no piso
      const ccWorldX = -4492.04;
      const ccWorldZ = 26.45;
      const ccWorldY = ((typeof G.getSurfaceY === 'function') ? G.getSurfaceY(ccWorldX, ccWorldZ) : 47.92) + 0.22;
      ccGroup.position.set(ccWorldX, ccWorldY, ccWorldZ);
      ccGroup.rotation.y = Math.PI / 2;

      // Estado diário da garrafa de café e do sono do personagem (preparado para o sistema de sono)
      try {
        const savedCoffee = JSON.parse(localStorage.getItem('vivendo_coffee_daily') || 'null');
        const curDayInit = (typeof G.gameDay === 'number') ? G.gameDay : 1;
        if (savedCoffee && typeof savedCoffee.day === 'number' && savedCoffee.day === curDayInit && typeof savedCoffee.left === 'number') {
          G.coffeeLastDay = savedCoffee.day;
          G.coffeeCupsLeft = Math.max(0, Math.min(20, savedCoffee.left));
        }
      } catch (e) {}
      if (typeof G.coffeeCupsLeft !== 'number') G.coffeeCupsLeft = 20;
      if (typeof G.coffeeLastDay !== 'number') G.coffeeLastDay = (typeof G.gameDay === 'number') ? G.gameDay : 1;
      if (typeof G.playerSleep !== 'number') G.playerSleep = (typeof G.sleep === 'number') ? G.sleep : 0;

      // Textura procedural de mármore branco com veios cinza
      const marbleCv = document.createElement('canvas');
      marbleCv.width = 256;
      marbleCv.height = 128;
      const mCtx = marbleCv.getContext('2d');
      mCtx.fillStyle = '#f8fafc';
      mCtx.fillRect(0, 0, 256, 128);
      mCtx.strokeStyle = 'rgba(100,116,139,0.28)';
      mCtx.lineWidth = 2;
      for (let v = 0; v < 14; v++) {
        mCtx.beginPath();
        let vx = Math.random() * 256;
        let vy = Math.random() * 128;
        mCtx.moveTo(vx, vy);
        for (let s = 0; s < 6; s++) {
          vx += (Math.random() - 0.35) * 44;
          vy += (Math.random() - 0.45) * 24;
          mCtx.lineTo(vx, vy);
        }
        mCtx.stroke();
      }
      const marbleTex = new THREE.CanvasTexture(marbleCv);
      const whiteWoodMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
      const handleMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
      const marbleMat = new THREE.MeshLambertMaterial({ map: marbleTex });

      // Armário branco (2.0m x 0.88m x 0.62m)
      const cabW = 2.0, cabH = 0.88, cabD = 0.62;
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(cabW, cabH, cabD), whiteWoodMat);
      cabinet.position.y = cabH / 2;
      cabinet.castShadow = true;
      cabinet.receiveShadow = true;
      ccGroup.add(cabinet);

      // Divisórias frontais: 2 portas à esquerda + 3 gavetas à direita
      const seamMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
      // Portas
      [-0.68, -0.22].forEach((px) => {
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.03), seamMat);
        door.position.set(px, 0.44, cabD / 2 + 0.005);
        ccGroup.add(door);
      });
      // Puxadores das portas
      [-0.52, -0.38].forEach((hx) => {
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 8), handleMat);
        knob.rotation.x = Math.PI / 2;
        knob.position.set(hx, 0.52, cabD / 2 + 0.03);
        ccGroup.add(knob);
      });
      // 3 gavetas à direita
      [0.20, 0.44, 0.68].forEach((gy) => {
        const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.20, 0.03), seamMat);
        drawer.position.set(0.46, gy, cabD / 2 + 0.005);
        ccGroup.add(drawer);
        const pull = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.035), handleMat);
        pull.position.set(0.46, gy, cabD / 2 + 0.03);
        ccGroup.add(pull);
      });

      // Tampo de mármore
      const counterTop = new THREE.Mesh(new THREE.BoxGeometry(cabW + 0.08, 0.06, cabD + 0.08), marbleMat);
      counterTop.position.y = cabH + 0.03;
      counterTop.castShadow = true;
      counterTop.receiveShadow = true;
      ccGroup.add(counterTop);
      const topY = cabH + 0.06;

      // Quadro decorado "Cantinho do Café" com seta apontando para baixo
      const signCv = document.createElement('canvas');
      signCv.width = 512;
      signCv.height = 256;
      const sCtx = signCv.getContext('2d');
      sCtx.fillStyle = '#3b2416';
      sCtx.fillRect(0, 0, 512, 256);
      sCtx.strokeStyle = '#fbbf24';
      sCtx.lineWidth = 10;
      sCtx.strokeRect(14, 14, 484, 228);
      sCtx.fillStyle = '#fef3c7';
      sCtx.font = 'bold 48px sans-serif';
      sCtx.textAlign = 'center';
      sCtx.fillText('☕ Cantinho do Café', 256, 98);
      sCtx.fillStyle = '#fbbf24';
      sCtx.font = 'bold 78px sans-serif';
      sCtx.fillText('↓', 256, 198);
      const signTex = new THREE.CanvasTexture(signCv);
      const signMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.55, 0.78, 0.05),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      // Recuado para encostar diretamente na parede em vez de ficar flutuando sobre o balcão
      signMesh.position.set(0, 1.98, -cabD / 2 - 0.14);
      ccGroup.add(signMesh);

      // Garrafa térmica de pressão (modelo bomba que aperta em cima e sai café pelo bico da frente)
      const thermos = new THREE.Group();
      thermos.position.set(-0.28, topY, 0.02);

      const tBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.125, 0.36, 16),
        new THREE.MeshLambertMaterial({ color: 0x1e293b })
      );
      tBody.position.y = 0.18;
      tBody.userData = { action: 'coffeeThermos', label: 'Garrafa de Café (20 copos/dia)' };
      thermos.add(tBody);

      // Base plástica da garrafa
      const tBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.128, 0.132, 0.04, 16),
        new THREE.MeshLambertMaterial({ color: 0x0f172a })
      );
      tBase.position.y = 0.02;
      thermos.add(tBase);

      // Cabeça / tampa superior com extensão para o bico
      const tTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.112, 0.112, 0.08, 16),
        new THREE.MeshLambertMaterial({ color: 0x0f172a })
      );
      tTop.position.y = 0.40;
      tTop.userData = { action: 'coffeeThermos', label: 'Garrafa de Café (20 copos/dia)' };
      thermos.add(tTop);

      // Pescoço frontal do bico dosador
      const tSpoutArm = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.055, 0.15),
        new THREE.MeshLambertMaterial({ color: 0x0f172a })
      );
      tSpoutArm.position.set(0, 0.39, 0.13);
      thermos.add(tSpoutArm);

      // Biquinho por onde o café desce
      const tSpoutTip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.014, 0.06, 10),
        new THREE.MeshLambertMaterial({ color: 0x334155 })
      );
      tSpoutTip.position.set(0, 0.345, 0.195);
      thermos.add(tSpoutTip);

      // Botão de pressão no topo (afunda na animação de servir)
      const tPumpBtn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.072, 0.045, 14),
        new THREE.MeshLambertMaterial({ color: 0x475569 })
      );
      tPumpBtn.position.y = 0.46;
      tPumpBtn.userData = { action: 'coffeeThermos', label: 'Garrafa de Café (20 copos/dia)' };
      thermos.add(tPumpBtn);

      // Alça superior/traseira
      const tHandle = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.20, 0.06),
        new THREE.MeshLambertMaterial({ color: 0x334155 })
      );
      tHandle.position.set(0, 0.24, -0.135);
      thermos.add(tHandle);

      // Fio de café saindo exatamente do bico da garrafa até o copo
      const spoutStream = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.011, 0.22, 10),
        new THREE.MeshBasicMaterial({ color: 0x451a03 })
      );
      spoutStream.position.set(0, 0.21, 0.195);
      spoutStream.visible = false;
      thermos.add(spoutStream);

      if (Array.isArray(G.interactables)) {
        G.interactables.push(tBody, tTop, tPumpBtn);
      }
      ccGroup.add(thermos);

      // Centro / dispensador de copinhos descartáveis (interativo)
      const disp = new THREE.Group();
      disp.position.set(0.14, topY, 0.04);
      const dTube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.34, 14),
        new THREE.MeshLambertMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.85 })
      );
      dTube.position.y = 0.17;
      dTube.userData = { action: 'coffeeCupDispenser', label: 'Pegar Copinho Descartável' };
      disp.add(dTube);
      const dBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.04, 14),
        new THREE.MeshLambertMaterial({ color: 0x475569 })
      );
      dBase.position.y = 0.02;
      dBase.userData = { action: 'coffeeCupDispenser', label: 'Pegar Copinho Descartável' };
      disp.add(dBase);
      if (Array.isArray(G.interactables)) {
        G.interactables.push(dTube, dBase);
      }
      ccGroup.add(disp);

      // Decoração: pratinhos, xícara e jarrinho de flor
      const plateMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      [-0.72, -0.66].forEach((px, idx) => {
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.08, 0.018, 14), plateMat);
        plate.position.set(px, topY + 0.01 + idx * 0.02, -0.06);
        ccGroup.add(plate);
      });
      // Xícara realista (oca, com alcinha e hitbox maior para facilitar o toque)
      const mugGroup = new THREE.Group();
      mugGroup.position.set(-0.62, topY, 0.14);

      const mugOuterMat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
      const mugInnerMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide });

      const mugWall = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.040, 0.085, 16, 1, true), mugOuterMat);
      mugWall.position.y = 0.0425;
      mugGroup.add(mugWall);

      const mugInner = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.036, 0.080, 16, 1, true), mugInnerMat);
      mugInner.position.y = 0.044;
      mugGroup.add(mugInner);

      const mugBottom = new THREE.Mesh(new THREE.CircleGeometry(0.040, 16), mugInnerMat);
      mugBottom.rotation.x = -Math.PI / 2;
      mugBottom.position.y = 0.008;
      mugGroup.add(mugBottom);

      const mugRim = new THREE.Mesh(new THREE.TorusGeometry(0.0455, 0.004, 8, 18), plateMat);
      mugRim.rotation.x = Math.PI / 2;
      mugRim.position.y = 0.085;
      mugGroup.add(mugRim);

      // Alcinha (asa) da xícara
      const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 8, 14, Math.PI * 1.15), plateMat);
      mugHandle.position.set(0.044, 0.045, 0);
      mugHandle.rotation.z = -Math.PI * 0.55;
      mugGroup.add(mugHandle);

      // Hitbox invisível maior para tocar fácil no celular
      const mugHit = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.16, 0.18),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      mugHit.position.y = 0.06;
      mugHit.userData = { action: 'coffeeMugDispenser', label: 'Pegar Xícara de Café (-25% sono • Anúncio)' };
      mugGroup.add(mugHit);

      if (Array.isArray(G.interactables)) {
        G.interactables.push(mugHit);
      }
      ccGroup.add(mugGroup);

      // Jarrinho de flor à direita
      const vase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.05, 0.18, 12),
        new THREE.MeshLambertMaterial({ color: 0x94a3b8 })
      );
      vase.position.set(0.68, topY + 0.09, -0.04);
      ccGroup.add(vase);
      const flowerColors = [0xf43f5e, 0xfbbf24, 0xfb7185];
      flowerColors.forEach((fc, idx) => {
        const ang = (idx / 3) * Math.PI * 2;
        const fl = new THREE.Mesh(
          new THREE.SphereGeometry(0.045, 8, 8),
          new THREE.MeshLambertMaterial({ color: fc })
        );
        fl.position.set(0.68 + Math.cos(ang) * 0.04, topY + 0.24, -0.04 + Math.sin(ang) * 0.04);
        ccGroup.add(fl);
      });

      // Toast e botão rápido de beber café
      function showCoffeeMsg(msg) {
        let el = document.getElementById('coffee-toast');
        if (!el) {
          el = document.createElement('div');
          el.id = 'coffee-toast';
          el.style.cssText = 'position:fixed;top:76px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.9);color:#fef3c7;padding:8px 16px;border-radius:10px;border:1px solid #fbbf24;font-size:13px;font-weight:700;z-index:1200;pointer-events:none;';
          document.body.appendChild(el);
        }
        el.textContent = msg;
        el.style.display = 'block';
        clearTimeout(el._t);
        el._t = setTimeout(() => { el.style.display = 'none'; }, 2800);
      }

      // Copinho 3D preso na câmera (primeira pessoa) com animação de encher e beber
      const handCup = new THREE.Group();
      handCup.visible = false;
      handCup.position.set(0.24, -0.22, -0.44);
      handCup.rotation.set(0.18, -0.25, 0.04);

      const cupOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.036, 0.125, 16, 1, true),
        new THREE.MeshLambertMaterial({ color: 0xf8fafc, side: THREE.DoubleSide })
      );
      handCup.add(cupOuter);

      const cupBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 0.01, 16),
        new THREE.MeshLambertMaterial({ color: 0xe2e8f0 })
      );
      cupBase.position.y = -0.06;
      handCup.add(cupBase);

      const cupRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.052, 0.0045, 8, 18),
        new THREE.MeshLambertMaterial({ color: 0xffffff })
      );
      cupRim.rotation.x = Math.PI / 2;
      cupRim.position.y = 0.062;
      handCup.add(cupRim);

      const coffeeLiquid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.047, 0.036, 0.10, 14),
        new THREE.MeshLambertMaterial({ color: 0x3b1f0e })
      );
      coffeeLiquid.position.y = -0.055;
      coffeeLiquid.scale.y = 0.001;
      coffeeLiquid.visible = false;
      handCup.add(coffeeLiquid);

      const pourStream = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.011, 0.36, 10),
        new THREE.MeshBasicMaterial({ color: 0x451a03 })
      );
      pourStream.position.set(0, 0.21, 0);
      pourStream.visible = false;
      handCup.add(pourStream);

      // Alcinha da xícara (visível apenas quando G.coffeeContainer === 'mug')
      const handCupHandle = new THREE.Mesh(
        new THREE.TorusGeometry(0.028, 0.0065, 8, 14, Math.PI * 1.15),
        new THREE.MeshLambertMaterial({ color: 0xffffff })
      );
      handCupHandle.position.set(0.048, 0.0, 0);
      handCupHandle.rotation.z = -Math.PI * 0.55;
      handCupHandle.visible = false;
      handCup.add(handCupHandle);

      function setHandCupStyle(isMug) {
        if (isMug) {
          handCup.scale.set(1.06, 0.72, 1.06);
          handCupHandle.visible = true;
        } else {
          handCup.scale.set(1, 1, 1);
          handCupHandle.visible = false;
        }
      }

      let handAttached = false;
      let coffeeBusy = false;

      function attachHandCup() {
        if (!handAttached && G.camera) {
          // Obrigatório no Three.js: a câmera precisa estar na scene para renderizar filhos (o copo 3D)
          if (!G.camera.parent && typeof scene !== 'undefined') {
            scene.add(G.camera);
          }
          G.camera.add(handCup);
          handAttached = true;
        }
      }

      function animateCoffeeFill(onDone) {
        attachHandCup();
        coffeeBusy = true;
        handCup.visible = true;
        coffeeLiquid.visible = true;
        pourStream.visible = false;

        // Coloca o copo no espaço do mundo para ir exatamente até debaixo do bico da garrafa
        ccGroup.updateMatrixWorld(true);
        const startWorldPos = new THREE.Vector3();
        handCup.getWorldPosition(startWorldPos);

        const targetLocal = new THREE.Vector3(0, 0.068, 0.195); // debaixo do bico da garrafa
        const targetWorldPos = targetLocal.clone().applyMatrix4(thermos.matrixWorld);

        scene.add(handCup);
        handCup.position.copy(startWorldPos);
        handCup.rotation.set(0, 0, 0);

        const t0 = performance.now();
        const dur = 2100;

        function step(now) {
          const p = Math.min(1, (now - t0) / dur);

          if (p < 0.25) {
            // Fase 1: estende a mão levando o copinho até debaixo do bico
            const k = Math.sin((p / 0.25) * (Math.PI / 2));
            handCup.position.lerpVectors(startWorldPos, targetWorldPos, k);
            spoutStream.visible = false;
            tPumpBtn.position.y = 0.46;
          } else if (p < 0.78) {
            // Fase 2: bomba pressiona no topo e café sai do bico enchendo o copo
            const f = (p - 0.25) / 0.53;
            handCup.position.copy(targetWorldPos);
            spoutStream.visible = true;
            // 2 apertadas suaves no botão da garrafa
            tPumpBtn.position.y = 0.46 - Math.abs(Math.sin(f * Math.PI * 2)) * 0.028;
            coffeeLiquid.scale.y = Math.max(0.001, f);
            coffeeLiquid.position.y = -0.055 + f * 0.05;
          } else {
            // Fase 3: para de sair café e o copo cheio volta para a mão do jogador
            const b = (p - 0.78) / 0.22;
            const k = Math.sin(b * (Math.PI / 2));
            spoutStream.visible = false;
            tPumpBtn.position.y = 0.46;
            const camHandWorld = new THREE.Vector3(0.24, -0.22, -0.44).applyMatrix4(G.camera.matrixWorld);
            handCup.position.lerpVectors(targetWorldPos, camHandWorld, k);
          }

          if (p < 1) {
            requestAnimationFrame(step);
          } else {
            spoutStream.visible = false;
            tPumpBtn.position.y = 0.46;
            G.camera.add(handCup);
            handCup.position.set(0.24, -0.22, -0.44);
            handCup.rotation.set(0.18, -0.25, 0.04);
            coffeeBusy = false;
            if (onDone) onDone();
          }
        }
        requestAnimationFrame(step);
      }

      function animateCoffeeDrink(onDone) {
        attachHandCup();
        coffeeBusy = true;
        handCup.visible = true;
        coffeeLiquid.visible = true;
        const t0 = performance.now();
        const dur = 1350;

        function step(now) {
          const p = Math.min(1, (now - t0) / dur);
          // Fase 1: sobe e emborca em direção à câmera / Fase 2: retorna
          const tilt = p < 0.72 ? Math.sin((p / 0.72) * (Math.PI / 2)) : Math.cos(((p - 0.72) / 0.28) * (Math.PI / 2));
          handCup.position.set(
            0.24 * (1 - tilt * 0.85),
            -0.22 + tilt * 0.14,
            -0.44 + tilt * 0.16
          );
          handCup.rotation.set(
            0.18 + tilt * 1.18,
            -0.25 * (1 - tilt),
            0.04
          );
          const left = Math.max(0.001, 1 - Math.max(0, (p - 0.15) / 0.65));
          coffeeLiquid.scale.y = left;
          coffeeLiquid.position.y = -0.055 + left * 0.05;

          if (p < 1) {
            requestAnimationFrame(step);
          } else {
            handCup.visible = false;
            coffeeLiquid.visible = false;
            handCup.position.set(0.24, -0.22, -0.44);
            handCup.rotation.set(0.18, -0.25, 0.04);
            coffeeBusy = false;
            if (onDone) onDone();
          }
        }
        requestAnimationFrame(step);
      }

      // Copo de café colocado no mundo ou dentro do carro (porta-malas / assoalho)
      let placedCupMesh = null;
      let placedCupInCar = false;

      function createPlacedCupCopy() {
        const g = new THREE.Group();
        const outer = new THREE.Mesh(
          new THREE.CylinderGeometry(0.052, 0.036, 0.125, 16, 1, true),
          new THREE.MeshLambertMaterial({ color: 0xf8fafc, side: THREE.DoubleSide })
        );
        g.add(outer);
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.036, 0.01, 16),
          new THREE.MeshLambertMaterial({ color: 0xe2e8f0 })
        );
        base.position.y = -0.06;
        g.add(base);
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(0.052, 0.0045, 8, 18),
          new THREE.MeshLambertMaterial({ color: 0xffffff })
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.062;
        g.add(rim);
        const liq = new THREE.Mesh(
          new THREE.CylinderGeometry(0.047, 0.036, 0.10, 14),
          new THREE.MeshLambertMaterial({ color: 0x3b1f0e })
        );
        liq.position.y = -0.005;
        g.add(liq);

        // Permite mirar e pegar o copo de volta
        outer.userData = { action: 'pickupCoffeeCup', label: 'Pegar Copo de Café' };
        base.userData = { action: 'pickupCoffeeCup', label: 'Pegar Copo de Café' };
        liq.userData = { action: 'pickupCoffeeCup', label: 'Pegar Copo de Café' };
        if (Array.isArray(G.interactables)) {
          G.interactables.push(outer, base, liq);
        }
        return g;
      }

      function placeCoffeeCup() {
        if (G.holdingItem !== 'coffeeCupFull' && G.holdingItem !== 'coffeeCupEmpty') return;
        if (G.coffeeContainer === 'mug') {
          if (mugGroup) mugGroup.visible = true;
          handCup.visible = false;
          coffeeLiquid.visible = false;
          pourStream.visible = false;
          G.holdingItem = null;
          G.coffeeContainer = 'cup';
          syncDrinkButton();
          showCoffeeMsg('☕ Xícara devolvida ao balcão do Cantinho do Café.');
          return;
        }
        if (G.holdingItem !== 'coffeeCupFull') return;
        if (!placedCupMesh) placedCupMesh = createPlacedCupCopy();

        // Agora o botão "Soltar" sempre apoia o copo no chão na sua frente.
        // Para guardar dentro do carro, use o modal do Porta-Malas (300 L).
        const carObj = G.carGroup || G.carMesh || G.carObj || G.car;
        const putInCar = false;

        if (putInCar && carObj) {
          // Coloca dentro do carro (se porta-malas estiver aberto, vai na área traseira; senão no assoalho)
          carObj.add(placedCupMesh);
          placedCupMesh.position.set(0.32, 0.42, -0.95);
          placedCupInCar = true;
          showCoffeeMsg('🚗 Café guardado no carro! Você pode levar pra casa.');
        } else {
          // Solta exatamente onde a mira aponta (em cima do balcão ou no chão)
          scene.add(placedCupMesh);
          let placed = false;
          if (G.camera && typeof THREE.Raycaster === 'function') {
            const rc = new THREE.Raycaster();
            rc.setFromCamera(new THREE.Vector2(0, 0), G.camera);
            rc.far = 2.6;
            const hits = rc.intersectObjects(scene.children, true);
            for (let i = 0; i < hits.length; i++) {
              const h = hits[i];
              if (!h.object || !h.object.visible) continue;
              if (h.object === placedCupMesh || h.object.parent === placedCupMesh) continue;
              if (h.object === handCup || h.object.parent === handCup) continue;
              if (h.face && h.face.normal) {
                const nWorld = h.face.normal.clone().transformDirection(h.object.matrixWorld);
                if (nWorld.y > 0.55) {
                  placedCupMesh.position.set(h.point.x, h.point.y + 0.065, h.point.z);
                  placed = true;
                  break;
                }
              }
            }
          }
          if (!placed) {
            const dir = new THREE.Vector3(0, 0, -1);
            if (G.camera) dir.applyQuaternion(G.camera.quaternion);
            dir.y = 0;
            dir.normalize();
            const basePos = G.camera ? G.camera.position.clone() : new THREE.Vector3(0, 1, 0);
            const tx = basePos.x + dir.x * 0.9;
            const tz = basePos.z + dir.z * 0.9;
            const ty = ((typeof G.getSurfaceY === 'function') ? G.getSurfaceY(tx, tz) : (basePos.y - 1.5)) + 0.065;
            placedCupMesh.position.set(tx, ty, tz);
          }
          placedCupInCar = false;
          showCoffeeMsg('☕ Copo apoiado! Mire nele para pegar de volta.');
        }

        placedCupMesh.visible = true;
        handCup.visible = false;
        G.holdingItem = null;
        syncDrinkButton();

        // Salva a posição do copinho para continuar lá ao sair e entrar de novo
        try {
          localStorage.setItem('vivendo_placed_coffee', JSON.stringify({
            inCar: placedCupInCar,
            x: placedCupMesh.position.x,
            y: placedCupMesh.position.y,
            z: placedCupMesh.position.z
          }));
        } catch (e) {}
      }

      // Restaura o copinho salvo caso o jogador tenha deixado ele no chão ou no carro
      try {
        const savedCupRaw = localStorage.getItem('vivendo_placed_coffee');
        if (savedCupRaw) {
          const sc = JSON.parse(savedCupRaw);
          if (sc && typeof sc.x === 'number') {
            setTimeout(() => {
              if (!placedCupMesh) placedCupMesh = createPlacedCupCopy();
              const carObj = G.carGroup || G.carMesh || G.carObj || G.car;
              if (sc.inCar && carObj) {
                carObj.add(placedCupMesh);
                placedCupMesh.position.set(sc.x, sc.y, sc.z);
                placedCupInCar = true;
              } else {
                scene.add(placedCupMesh);
                placedCupMesh.position.set(sc.x, sc.y, sc.z);
                placedCupInCar = false;
              }
              placedCupMesh.visible = true;
            }, 600);
          }
        }
      } catch (e) {}

      G.clearCoffeeHand = function () {
        handCup.visible = false;
        coffeeLiquid.visible = false;
        pourStream.visible = false;
        coffeeBusy = false;
        if (typeof syncDrinkButton === 'function') syncDrinkButton();
      };

      G.showCoffeeHand = function () {
        attachHandCup();
        handCup.visible = true;
        coffeeLiquid.visible = true;
        coffeeLiquid.scale.y = 1;
        coffeeLiquid.position.y = -0.005;
        pourStream.visible = false;
        coffeeBusy = false;
        if (typeof syncDrinkButton === 'function') syncDrinkButton();
      };

      G.getCoffeeTrunkMesh = function () {
        if (!placedCupMesh) placedCupMesh = createPlacedCupCopy();
        return placedCupMesh;
      };

      G.pickupCoffeeCup = function () {
        if (!placedCupMesh || !placedCupMesh.visible) return;
        placedCupMesh.visible = false;
        if (placedCupMesh.parent) placedCupMesh.parent.remove(placedCupMesh);
        attachHandCup();
        G.holdingItem = 'coffeeCupFull';
        handCup.visible = true;
        coffeeLiquid.visible = true;
        coffeeLiquid.scale.y = 1;
        coffeeLiquid.position.y = -0.005;
        try { localStorage.removeItem('vivendo_placed_coffee'); } catch (e) {}
        showCoffeeMsg('☕ Você pegou seu café de volta!');
        syncDrinkButton();
      };

      function syncDrinkButton() {
        let wrap = document.getElementById('coffee-action-wrap');
        if (G.holdingItem === 'coffeeCupFull') {
          if (!wrap) {
            wrap = document.createElement('div');
            wrap.id = 'coffee-action-wrap';
            wrap.style.cssText = 'position:fixed;left:50%;bottom:118px;transform:translateX(-50%);display:flex;gap:8px;z-index:1100;';

            const btnDrink = document.createElement('button');
            btnDrink.id = 'btn-drink-coffee';
            btnDrink.type = 'button';
            btnDrink.style.cssText = 'padding:10px 16px;border-radius:12px;border:2px solid #fbbf24;background:#451a03;color:#fef3c7;font-size:13px;font-weight:800;cursor:pointer;';
            btnDrink.textContent = '☕ Beber';
            btnDrink.addEventListener('click', (e) => {
              e.stopPropagation();
              if (coffeeBusy) return;
              const isMug = G.coffeeContainer === 'mug';
              const usedToday = 20 - (typeof G.coffeeCupsLeft === 'number' ? G.coffeeCupsLeft : 20);
              const needsAd = isMug || usedToday > 5;

              const executeDrink = () => {
                wrap.style.display = 'none';
                animateCoffeeDrink(() => {
                  G.holdingItem = null;
                  if (typeof window.drinkStimulant === 'function') {
                    window.drinkStimulant(isMug ? 'coffeeMug' : 'coffee');
                    G.playerSleep = G.sleep || 0;
                  } else {
                    const drop = isMug ? 25 : 3;
                    G.playerSleep = Math.max(0, (G.playerSleep || 0) - drop);
                    G.sleep = G.playerSleep;
                    showCoffeeMsg(`☕ Você bebeu o café! Sono -${drop}%`);
                  }
                  if (isMug && mugGroup) mugGroup.visible = true;
                  G.coffeeContainer = 'cup';
                  if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
                    window.GameAudio.playClick(640, 0.08);
                  }
                });
              };

              if (needsAd) {
                const msg = isMug
                  ? 'Assistir a um anúncio para beber a xícara de café e reduzir 25% do sono?'
                  : 'Você já usou seus 5 copinhos grátis de hoje! Assistir a um anúncio para beber mais café (-3% sono)?';
                if (!confirm(msg)) {
                  return;
                }
                if (navigator && navigator.onLine === false) {
                  showCoffeeMsg('📡 Sem internet! Conecte-se para assistir ao anúncio e beber.');
                  return;
                }
                // Verificação real: só bebe se o anúncio chamar onReward (concluído até o fim)
                if (typeof window.showRewardedAd === 'function') {
                  window.showRewardedAd(
                    'coffee',
                    () => executeDrink(),
                    (reason) => {
                      showCoffeeMsg(reason || '❌ Anúncio não concluído ou indisponível. Tente novamente.');
                    }
                  );
                } else {
                  showCoffeeMsg('📺 Anúncio indisponível no momento (aguardando AdMob na Play Store).');
                }
                return;
              }

              executeDrink();
            });

            const btnPlace = document.createElement('button');
            btnPlace.id = 'btn-place-coffee';
            btnPlace.type = 'button';
            btnPlace.style.cssText = 'padding:10px 16px;border-radius:12px;border:2px solid #38bdf8;background:#0f172a;color:#e0f2fe;font-size:13px;font-weight:800;cursor:pointer;';
            btnPlace.textContent = '📦 Soltar';
            btnPlace.addEventListener('click', (e) => {
              e.stopPropagation();
              if (coffeeBusy) return;
              placeCoffeeCup();
            });

            wrap.appendChild(btnDrink);
            wrap.appendChild(btnPlace);
            document.body.appendChild(wrap);
          }
          wrap.style.display = 'flex';
        } else if (wrap) {
          wrap.style.display = 'none';
        }
      }

      // Expõe ação global para ser chamada pelo toque na mira
      G.handleCoffeeAction = function (action) {
        if (coffeeBusy) return true;
        const curDay = Math.floor((G.gameHour || 0) / 24);
        if (curDay !== G.coffeeLastDay) {
          G.coffeeLastDay = curDay;
          G.coffeeCupsLeft = 20;
          try { localStorage.setItem('vivendo_coffee_daily', JSON.stringify({ day: G.coffeeLastDay, left: G.coffeeCupsLeft })); } catch (e) {}
        }
        if (action === 'coffeeCupDispenser') {
          attachHandCup();
          G.holdingItem = 'coffeeCupEmpty';
          G.coffeeContainer = 'cup';
          setHandCupStyle(false);
          handCup.visible = true;
          coffeeLiquid.visible = false;
          pourStream.visible = false;
          const usedToday = 20 - (typeof G.coffeeCupsLeft === 'number' ? G.coffeeCupsLeft : 20);
          if (usedToday >= 5) {
            showCoffeeMsg('🥤 Copinho na mão! Do 6º copo em diante, assista a um anúncio para beber.');
          } else {
            showCoffeeMsg(`🥤 Copinho descartável na mão! (${usedToday + 1}/5 grátis hoje). Toque na garrafa.`);
          }
          syncDrinkButton();
          return true;
        }
        if (action === 'coffeeMugDispenser') {
          if (mugGroup) mugGroup.visible = false;
          attachHandCup();
          G.holdingItem = 'coffeeCupEmpty';
          G.coffeeContainer = 'mug';
          setHandCupStyle(true);
          handCup.visible = true;
          coffeeLiquid.visible = false;
          pourStream.visible = false;
          showCoffeeMsg('☕ Xícara na mão! (-25% de sono com anúncio). Toque na garrafa para encher.');
          syncDrinkButton();
          return true;
        }
        if (action === 'coffeeThermos') {
          if (G.holdingItem !== 'coffeeCupEmpty') {
            showCoffeeMsg('Pegue primeiro um copinho descartável ao lado!');
            return true;
          }
          if (G.coffeeCupsLeft <= 0) {
            showCoffeeMsg('☕ Acabou o café! A garrafa só será reposta amanhã.');
            return true;
          }
          G.coffeeCupsLeft--;
          try { localStorage.setItem('vivendo_coffee_daily', JSON.stringify({ day: G.coffeeLastDay, left: G.coffeeCupsLeft })); } catch (e) {}
          showCoffeeMsg(`☕ Enchendo o copo... (${G.coffeeCupsLeft}/20 restantes hoje)`);
          animateCoffeeFill(() => {
            G.holdingItem = 'coffeeCupFull';
            syncDrinkButton();
          });
          return true;
        }
        return false;
      };

      scene.add(ccGroup);

      // Colisão do armário no mundo
      G.colliders.push({
        minX: ccWorldX - cabD / 2,
        maxX: ccWorldX + cabD / 2,
        minZ: ccWorldZ - cabW / 2,
        maxZ: ccWorldZ + cabW / 2
      });
    })();

    scene.add(detranGroup);
    G.detranGroup = detranGroup;

    // Colisões nas paredes laterais, fundo, frente (esquerda/direita da porta), balcão e porta de vidro
    G.colliders.push({ minX: dx - 8.1, maxX: dx - 7.5, minZ: dz - 6.1, maxZ: dz + 6.1 });
    G.colliders.push({ minX: dx + 7.5, maxX: dx + 8.1, minZ: dz - 6.1, maxZ: dz + 6.1 });
    G.colliders.push({ minX: dx - 8.1, maxX: dx + 8.1, minZ: dz + 5.5, maxZ: dz + 6.1 });
    G.colliders.push({ minX: dx - 8.1, maxX: dx - 2.0, minZ: dz - 6.1, maxZ: dz - 5.5 });
    G.colliders.push({ minX: dx + 2.0, maxX: dx + 8.1, minZ: dz - 6.1, maxZ: dz - 5.5 });
    G.colliders.push({ minX: dx - 3.3, maxX: dx + 3.3, minZ: dz + 1.5, maxZ: dz + 2.9 });

    G.detranDoorCollider = { minX: dx - 2.0, maxX: dx + 2.0, minZ: dz - 6.0, maxZ: dz - 5.6 };
    G.colliders.push(G.detranDoorCollider);
  })();

  // ==================== PORTAL E CIDADE WALL CITY (2 KM / +2000M) ====================
  function buildWallCityPortal(px, py, pz) {
    const portalGroup = new THREE.Group();
    portalGroup.position.set(px, py, pz);
    portalGroup.rotation.y = -Math.PI / 2;

    const matPedra = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const matConcreto = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    const matAzulEscuro = new THREE.MeshLambertMaterial({ color: 0x1e3a8a });
    const matAzulVivo = new THREE.MeshLambertMaterial({ color: 0x2563eb });
    const matOuro = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
    const matLuz = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });

    function wBox(w, h, d, mat, lx, ly, lz) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(lx, ly, lz);
      m.castShadow = true;
      m.receiveShadow = true;
      portalGroup.add(m);
      return m;
    }

    [-8.8, 8.8].forEach((lx) => {
      wBox(2.8, 1.8, 2.8, matPedra, lx, 0.9, 0);
      wBox(2.3, 0.4, 2.3, matAzulEscuro, lx, 2.0, 0);
      wBox(1.8, 6.2, 1.8, matConcreto, lx, 5.3, 0);
      wBox(2.0, 5.4, 0.4, matAzulVivo, lx, 5.3, 0);
      wBox(2.3, 0.45, 2.3, matAzulEscuro, lx, 8.6, 0);
      wBox(2.5, 0.25, 2.5, matOuro, lx, 8.95, 0);

      const lanterna = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), matLuz);
      lanterna.position.set(lx, 9.45, 0);
      portalGroup.add(lanterna);
    });

    wBox(20.4, 0.6, 1.8, matAzulEscuro, 0, 8.1, 0);
    wBox(19.8, 2.4, 1.5, matAzulVivo, 0, 9.5, 0);
    wBox(20.2, 0.25, 1.7, matOuro, 0, 10.8, 0);
    wBox(20.2, 0.25, 1.7, matOuro, 0, 8.4, 0);

    function criarPlacaWallCity(subtitulo, titulo) {
      const cv = document.createElement('canvas');
      cv.width = 1024;
      cv.height = 256;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 12;
      ctx.strokeRect(18, 18, cv.width - 36, cv.height - 36);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(subtitulo, cv.width / 2, 76);
      ctx.fillStyle = '#facc15';
      ctx.font = '900 90px sans-serif';
      ctx.fillText(titulo, cv.width / 2, 164);
      const tex = new THREE.CanvasTexture(cv);
      tex.needsUpdate = true;
      return new THREE.MeshBasicMaterial({ map: tex });
    }

    const placaEntrada = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 1.85), criarPlacaWallCity('BEM-VINDO A • 2 KM', 'WALL CITY'));
    placaEntrada.position.set(0, 9.5, 0.78);
    portalGroup.add(placaEntrada);

    const placaSaida = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 1.85), criarPlacaWallCity('OBRIGADO PELA VISITA • VOLTE SEMPRE', 'WALL CITY'));
    placaSaida.position.set(0, 9.5, -0.78);
    placaSaida.rotation.y = Math.PI;
    portalGroup.add(placaSaida);

    scene.add(portalGroup);

    G.colliders.push({ minX: px - 1.4, maxX: px + 1.4, minZ: pz - 10.2, maxZ: pz - 6.3 });
    G.colliders.push({ minX: px - 1.4, maxX: px + 1.4, minZ: pz + 6.3, maxZ: pz + 10.2 });
  }

  const wallCityPortalY = G.getTerrainHeight(wallCityPortalX, 0);
  buildWallCityPortal(wallCityPortalX, wallCityPortalY, 0);

  // Árvores acompanhando a descida após o portal até o início do povoamento (X=2040 até X=2430)
  for (let dtx = 2045; dtx <= 2430; dtx += 28) {
    const dIdx = Math.round(dtx / 28);
    addRoundTree(dtx, -12.5 - (dIdx % 3) * 3.0, 1.05, false);
    addPineTree(dtx + 12, 12.5 + ((dIdx + 1) % 3) * 3.0, 1.1, false);
  }

  // Prédios começam somente lá embaixo no vale plano (X >= 2460), após a descida do portal
  const wallCityBuildings = [
    { name: 'Wall City Lote 01 (Norte)', x: 2475, z: -22, w: 16, h: 11, d: 12, color: 0x3b82f6 },
    { name: 'Wall City Lote 02 (Norte)', x: 2510, z: -22, w: 18, h: 15, d: 12, color: 0xe2e8f0 },
    { name: 'Wall City Lote 03 (Norte)', x: 2546, z: -22, w: 15, h: 9,  d: 12, color: 0xfacc15 },
    { name: 'Wall City Lote 04 (Norte)', x: 2582, z: -22, w: 17, h: 13, d: 12, color: 0x60a5fa },
    { name: 'Wall City Lote 05 (Sul)',   x: 2475, z: 22,  w: 17, h: 10, d: 12, color: 0x94a3b8 },
    { name: 'Wall City Lote 06 (Sul)',   x: 2512, z: 22,  w: 16, h: 14, d: 12, color: 0x60a5fa },
    { name: 'Wall City Lote 07 (Sul)',   x: 2548, z: 22,  w: 19, h: 12, d: 12, color: 0xf8fafc },
    { name: 'Wall City Lote 08 (Sul)',   x: 2584, z: 22,  w: 16, h: 11, d: 12, color: 0xfb923c }
  ];

  for (let w = 0; w < wallCityBuildings.length; w++) {
    const wb = wallCityBuildings[w];
    const wMesh = addBox(wb.w, wb.h, wb.d, wb.color, wb.x, wallCityBaseY + wb.h / 2, wb.z, 0, 0, 0, true, true, true);
    wMesh.userData = {
      devLabel: `${wb.name} [X:${wb.x}, Z:${wb.z}, L:${wb.w}m]`
    };
    G.interactables.push(wMesh);
  }
};
