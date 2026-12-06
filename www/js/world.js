window.buildWorld = function (scene) {
  const G = window.Game;
  G.colliders = [];

  function addBoxCollider(cx, cz, w, d) {
    G.colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2
    });
  }

  // Luzes do ambiente
  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3f6212, 0.9);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfffbeb, 0.95);
  sun.position.set(35, 60, 40);
  scene.add(sun);

  // Gramado da fazenda
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(500, 500),
    new THREE.MeshLambertMaterial({ color: 0x4d7c0f })
  );
  grass.rotation.x = -Math.PI / 2;
  scene.add(grass);

  // Rodovia asfaltada (Z = +18, paralela ao eixo X)
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(500, 10),
    new THREE.MeshLambertMaterial({ color: 0x334155 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.02, 18);
  scene.add(road);

  // Faixas da rodovia
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  for (let x = -220; x <= 220; x += 8) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.25), stripeMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(x, 0.03, 18);
    scene.add(stripe);
  }

  // Pátio de terra batida ligando casa e garagem até a rodovia
  const dirt = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 22),
    new THREE.MeshLambertMaterial({ color: 0x926c44 })
  );
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.set(-3, 0.015, 3);
  scene.add(dirt);

  // ==========================================
  // 1. CASA DA FAZENDA COM VARANDA NOS 4 LADOS (X = -13, Z = -6)
  // ==========================================
  const houseGroup = new THREE.Group();
  houseGroup.position.set(-13, 0, -6);
  scene.add(houseGroup);

  // Base elevada da varanda (11m x 9m)
  const porchDeck = new THREE.Mesh(
    new THREE.BoxGeometry(11, 0.35, 9),
    new THREE.MeshLambertMaterial({ color: 0x78350f })
  );
  porchDeck.position.y = 0.175;
  houseGroup.add(porchDeck);

  // Degraus frontais
  const steps = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.2, 0.9),
    new THREE.MeshLambertMaterial({ color: 0x92400e })
  );
  steps.position.set(0, 0.1, 4.8);
  houseGroup.add(steps);

  // Corpo central da casa (7m x 5.2m) - sólido
  const houseBody = new THREE.Mesh(
    new THREE.BoxGeometry(7, 3.1, 5.2),
    new THREE.MeshLambertMaterial({ color: 0xfef3c7 })
  );
  houseBody.position.y = 1.9;
  houseGroup.add(houseBody);
  addBoxCollider(-13, -6, 7.2, 5.4);

  // Porta frontal e janelas da casa
  const doorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 2.1, 0.15),
    new THREE.MeshLambertMaterial({ color: 0x78350f })
  );
  doorMesh.position.set(0, 1.4, 2.62);
  houseGroup.add(doorMesh);

  const winMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8 });
  [-2.1, 2.1].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 0.15), winMat);
    win.position.set(wx, 1.85, 2.62);
    houseGroup.add(win);
  });

  // Pilares da varanda nos 4 lados
  const postMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
  const postCoords = [
    [-5.1, -4.1], [0, -4.1], [5.1, -4.1],
    [-5.1, 0],               [5.1, 0],
    [-5.1, 4.1],  [-1.5, 4.1], [1.5, 4.1], [5.1, 4.1]
  ];
  postCoords.forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.9, 0.22), postMat);
    post.position.set(px, 1.8, pz);
    houseGroup.add(post);
    addBoxCollider(-13 + px, -6 + pz, 0.35, 0.35);
  });

  // Telhado de 4 águas cobrindo casa e varanda
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(8.2, 2.4, 4),
    new THREE.MeshLambertMaterial({ color: 0xb45309 })
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 4.55;
  houseGroup.add(roof);

  // ==========================================
  // 2. GARAGEM DE 4 VAGAS AO LADO DA CASA (X = +7, Z = -6)
  // ==========================================
  const garageGroup = new THREE.Group();
  garageGroup.position.set(7, 0, -6);
  scene.add(garageGroup);

  // Piso de concreto (16m largura x 7.5m profundidade)
  const garageFloor = new THREE.Mesh(
    new THREE.BoxGeometry(16.4, 0.08, 7.6),
    new THREE.MeshLambertMaterial({ color: 0x94a3b8 })
  );
  garageFloor.position.y = 0.04;
  garageGroup.add(garageFloor);

  // Faixas amarelas dividindo as 4 vagas
  [-4, 0, 4].forEach((lx) => {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 6.8), stripeMat);
    line.position.set(lx, 0.09, 0);
    garageGroup.add(line);
  });

  const wallMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });

  // Parede do fundo (Z = -3.7)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(16.4, 3.6, 0.3), wallMat);
  backWall.position.set(0, 1.8, -3.7);
  garageGroup.add(backWall);
  addBoxCollider(7, -9.7, 16.6, 0.5);

  // Paredes laterais esquerda e direita
  [-8.05, 8.05].forEach((wx) => {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.6, 7.6), wallMat);
    sideWall.position.set(wx, 1.8, 0);
    garageGroup.add(sideWall);
    addBoxCollider(7 + wx, -6, 0.5, 7.6);
  });

  // Colunas frontais entre as baias (deixando 4 aberturas amplas de 3.7m cada)
  [-8.05, -4, 0, 4, 8.05].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.6, 0.28), postMat);
    col.position.set(cx, 1.8, 3.65);
    garageGroup.add(col);
    addBoxCollider(7 + cx, -2.35, 0.38, 0.38);
  });

  // Telhado da garagem
  const garageRoof = new THREE.Mesh(
    new THREE.BoxGeometry(17.0, 0.28, 8.2),
    new THREE.MeshLambertMaterial({ color: 0x9a3412 })
  );
  garageRoof.position.set(0, 3.72, 0);
  garageRoof.rotation.x = 0.05;
  garageGroup.add(garageRoof);

  // Bancada de ferramentas no fundo da garagem
  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.9, 0.8),
    new THREE.MeshLambertMaterial({ color: 0xb91c1c })
  );
  bench.position.set(-5.8, 0.45, -3.1);
  garageGroup.add(bench);
  addBoxCollider(1.2, -9.1, 3.3, 0.9);

  // Árvores ao redor da fazenda
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
  const trees = [
    [-24, -12], [-22, 6], [22, -10], [24, 5], [-16, 28], [14, 29], [34, 27]
  ];
  trees.forEach(([tx, tz]) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 2.5, 6), trunkMat);
    trunk.position.set(tx, 1.25, tz);
    scene.add(trunk);

    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 0), leafMat);
    crown.position.set(tx, 3.6, tz);
    scene.add(crown);

    addBoxCollider(tx, tz, 1.1, 1.1);
  });
};
