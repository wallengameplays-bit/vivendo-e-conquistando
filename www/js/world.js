window.buildWorld = function (scene) {
  const G = window.Game;
  G.colliders = [];

  function addSolidBox(w, h, d, x, y, z, mat, addCollider = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    if (addCollider) {
      G.colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2
      });
    }
    return mesh;
  }

  // Luzes
  const hemi = new THREE.HemisphereLight(0xfef9c3, 0x3f6212, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfffbeb, 0.75);
  sun.position.set(45, 75, 35);
  scene.add(sun);

  // Chão (grama + terreiro + rodovia)
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    new THREE.MeshLambertMaterial({ color: 0x4d7c0f })
  );
  grass.rotation.x = -Math.PI / 2;
  scene.add(grass);

  const yard = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 36),
    new THREE.MeshLambertMaterial({ color: 0xc28d59 })
  );
  yard.rotation.x = -Math.PI / 2;
  yard.position.set(-2, 0.02, -4);
  scene.add(yard);

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 11),
    new THREE.MeshLambertMaterial({ color: 0x334155 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.03, 22);
  scene.add(road);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  for (let rx = -240; rx <= 240; rx += 9) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 0.25), lineMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(rx, 0.04, 22);
    scene.add(dash);
  }

  // ==========================================
  // CASA DA FAZENDA COM VARANDA ENVOLVENTE (COLISÃO SÓLIDA)
  // ==========================================
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xfef3c7 });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0xb45309 });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
  const winMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8 });

  // Piso da varanda (sem colisão horizontal para você poder subir nela)
  addSolidBox(11, 0.35, 9, -13, 0.175, -6, woodMat, false);

  // Corpo principal da casa (com colisão sólida)
  addSolidBox(7.2, 3.2, 5.6, -13, 1.95, -6.2, wallMat, true);

  // Telhado
  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.3, 4), roofMat);
  roof.position.set(-13, 4.7, -6.1);
  roof.rotation.y = Math.PI / 4;
  scene.add(roof);

  // Porta e janelas visuais
  addSolidBox(1.1, 2.1, 0.12, -13, 1.4, -3.38, woodMat, false);
  addSolidBox(1.2, 1.0, 0.12, -15.0, 2.0, -3.38, winMat, false);
  addSolidBox(1.2, 1.0, 0.12, -11.0, 2.0, -3.38, winMat, false);

  // Pilares da varanda com colisão
  [[-18.1, -1.9], [-14.7, -1.9], [-11.3, -1.9], [-7.9, -1.9], [-18.1, -6.0], [-7.9, -6.0]].forEach(([px, pz]) => {
    addSolidBox(0.24, 3.1, 0.24, px, 1.85, pz, woodMat, true);
  });

  // ==========================================
  // GARAGEM COBERTA DE 4 VAGAS (PAREDES E COLUNAS COM COLISÃO)
  // ==========================================
  const concMat = new THREE.MeshLambertMaterial({ color: 0xd1fae5 });
  const slabMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });

  // Piso cimentado da garagem (sem bloquear movimento)
  addSolidBox(16.4, 0.08, 7.6, 7, 0.04, -6, slabMat, false);

  // Parede do fundo e paredes laterais da garagem (com colisão sólida!)
  addSolidBox(16.4, 3.6, 0.35, 7, 1.8, -9.8, concMat, true);
  addSolidBox(0.35, 3.6, 7.6, -1.1, 1.8, -6, concMat, true);
  addSolidBox(0.35, 3.6, 7.6, 15.1, 1.8, -6, concMat, true);

  // Cobertura da garagem (alta, sem bloquear o chão)
  addSolidBox(16.8, 0.25, 8.2, 7, 3.7, -6, roofMat, false);

  // Colunas frontais das 4 vagas (com colisão sólida!)
  [3.0, 7.0, 11.0].forEach((cx) => {
    addSolidBox(0.28, 3.6, 0.28, cx, 1.8, -2.35, woodMat, true);
  });

  // Faixas amarelas no chão das 4 vagas
  [1.0, 5.0, 9.0, 13.0].forEach((vx) => {
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 5.8), lineMat);
    lane.rotation.x = -Math.PI / 2;
    lane.position.set(vx, 0.09, -6.0);
    scene.add(lane);
  });

  // Bancada de ferramentas vermelha no fundo da garagem (com colisão sólida!)
  addSolidBox(2.4, 0.95, 0.75, 11.5, 0.48, -9.1, new THREE.MeshLambertMaterial({ color: 0xdc2626 }), true);

  // ==========================================
  // ÁRVORES COM COLISÃO NOS TRONCOS
  // ==========================================
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x713f12 });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
  const treeCoords = [
    [-25, -14], [-26, 6], [22, -12], [25, 4], [-6, -24], [14, -22],
    [-34, 35], [-10, 36], [16, 35], [38, 36], [-32, -28], [32, -26]
  ];
  treeCoords.forEach(([tx, tz]) => {
    // Tronco sólido com colisão
    addSolidBox(0.75, 3.4, 0.75, tx, 1.7, tz, trunkMat, true);

    // Copa da árvore
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 0), leafMat);
    crown.position.set(tx, 4.4, tz);
    scene.add(crown);
  });
};
      
