window.buildCar = function (scene) {
  const G = window.Game;
  G.interactables = [];

  const car = new THREE.Group();
  car.position.set(5, 0, -6);
  scene.add(car);
  G.carGroup = car;

  const bodyMat = new THREE.MeshLambertMaterial({ color: G.carColor });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const castIron = new THREE.MeshLambertMaterial({ color: 0x475569 });
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
  const chromeMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
  const leatherMat = new THREE.MeshLambertMaterial({ color: 0xc27849 });
  const glassMat = new THREE.MeshLambertMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  function createSideGlass(zBottomFront, zBottomRear, zTopFront, zTopRear, height) {
    const geom = new THREE.BufferGeometry();
    const vertices = new Float32Array([
      0, 0,      zBottomFront,
      0, 0,      zBottomRear,
      0, height, zTopRear,
      0, 0,      zBottomFront,
      0, height, zTopRear,
      0, height, zTopFront
    ]);
    geom.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geom.computeVertexNormals();
    const mesh = new THREE.Mesh(geom, glassMat);
    mesh.renderOrder = 2;
    return mesh;
  }

  // ==========================================
  // 1. CHASSI, ASSOALHO DA CABINE E PORTA-MALAS COM POÇO REBAIXADO DO ESTEPE
  // ==========================================
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.85), darkMetal);
  cabinFloor.position.set(0, 0.28, -0.10);
  car.add(cabinFloor);

  // Assoalho plano do porta-malas ao redor do vão do estepe (espaço livre para caixas)
  const trunkFloorFront = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.06, 0.22), darkMetal);
  trunkFloorFront.position.set(0, 0.42, -1.12);
  car.add(trunkFloorFront);

  const trunkFloorRear = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.06, 0.20), darkMetal);
  trunkFloorRear.position.set(0, 0.42, -1.86);
  car.add(trunkFloorRear);

  [-0.50, 0.50].forEach((tx) => {
    const trunkSideDeck = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.56), darkMetal);
    trunkSideDeck.position.set(tx, 0.42, -1.49);
    car.add(trunkSideDeck);
  });

  // Cuba rebaixada para baixo (poço do estepe em Y = 0.24)
  const wellBottom = new THREE.Mesh(new THREE.BoxGeometry(0.58, 
