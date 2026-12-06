window.buildCar = function (scene) {
  const G = window.Game;
  G.interactables = [];

  const car = new THREE.Group();
  // Inicia estacionado na Vaga 2 da garagem (X = +5, Z = -6), virado para a rodovia (+Z)
  car.position.set(5, 0, -6);
  scene.add(car);
  G.carGroup = car;

  // Materiais principais
  const bodyMat = new THREE.MeshLambertMaterial({ color: G.carColor });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const chromeMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
  const leatherMat = new THREE.MeshLambertMaterial({ color: 0xb4693e });
  const glassMat = new THREE.MeshLambertMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  // ==========================================
  // 1. CHASSI, ASSOALHO E CARROCERIA ARREDONDADA
  // ==========================================
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.12, 4.35), darkMetal);
  floor.position.set(0, 0.32, 0);
  car.add(floor);

  // Saia lateral inferior
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.34, 4.42), bodyMat);
  lowerBody.position.set(0, 0.52, 0);
  car.add(lowerBody);

  // Para-lamas dianteiros arredondados (+Z = frente)
  [-0.78, 0.78].forEach((fx) => {
    const fenderF = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 1.48), bodyMat);
    fenderF.position.set(fx, 0.68, 1.48);
    car.add(fenderF);

    const fenderR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 1.48), bodyMat);
    fenderR.position.set(fx, 0.68, -1.48);
    car.add(fenderR);
  });

  // Frente estilo tubarão + grade e faróis redondos
  const frontNose = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.36, 0.18), bodyMat);
  frontNose.position.set(0, 0.64, 2.22);
  car.add(frontNose);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.24, 0.06), darkMetal);
  grille.position.set(0, 0.64, 2.30);
  car.add(grille);

  // Faróis dianteiros + feixe de luz real
  const headlightMeshes = [];
  [-0.64, 0.64].forEach((hx) => {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 14), chromeMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(hx, 0.66, 2.29);
    car.add(rim);

    const lensMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 14), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(hx, 0.66, 2.30);
    car.add(lens);
    headlightMeshes.push(lensMat);
  });

  // Luz SpotLight para iluminar a pista quando os faróis ligarem
  const headBeam = new THREE.SpotLight(0xfef9c3, 0, 38, Math.PI / 4, 0.45, 1.1);
  headBeam.position.set(0, 0.72, 2.35);
  headBeam.target.position.set(0, 0.2, 16);
  car.add(headBeam);
  car.add(headBeam.target);

  // Para-choques cromados dianteiro e traseiro
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.13, 0.16), chromeMat);
  bumperF.position.set(0, 0.42, 2.34);
  car.add(bumperF);

  const bumperR = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.13, 0.16), chromeMat);
  bumperR.position.set(0, 0.42, -2.34);
  car.add(bumperR);

  // Painel traseiro e lanternas
  const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.36, 0.16), bodyMat);
  rearPanel.position.set(0, 0.64, -2.22);
  car.add(rearPanel);

  const tailLights = [];
  [-0.64, 0.64].forEach((tx) => {
    const tMat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.06), tMat);
    tail.position.set(tx, 0.67, -2.29);
    car.add(tail);
    tailLights.push(tMat);
  });

  // ==========================================
  // 2. TETO ARREDONDADO, COLUNAS E VIDROS
  // ==========================================
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 1.56), bodyMat);
  roof.position.set(0, 1.38, -0.18);
  car.add(roof);

  // Colunas A, B e C
  const pillarSpecs = [
    [-0.74, 1.11, 0.66, -0.36, 0],
    [ 0.74, 1.11, 0.66, -0.36, 0],
    [-0.76, 1.11, -0.22, 0, 0],
    [ 0.76, 1.11, -0.22, 0, 0],
    [-0.74, 1.11, -1.04, 0.38, 0],
    [ 0.74, 1.11, -1.04, 0.38, 0]
  ];
  pillarSpecs.forEach(([px, py, pz, rx]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.58, 0.08), bodyMat);
    p.position.set(px, py, pz);
    p.rotation.x = rx;
    car.add(p);
  });

  // Para-brisa e vidro traseiro
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.60), glassMat);
  windshield.position.set(0, 1.11, 0.67);
  windshield.rotation.x = -0.36;
  windshield.renderOrder = 2;
  car.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.60), glassMat);
  rearGlass.position.set(0, 1.11, -1.05);
  rearGlass.rotation.x = Math.PI + 0.38;
  rearGlass.renderOrder = 2;
  car.add(rearGlass);

  // Laterais traseiras (forro caramelo interno + lata externa)
  [-0.84, 0.84].forEach((sx) => {
    const quarterExt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.66), bodyMat);
    quarterExt.position.set(sx, 0.68, -0.58);
    car.add(quarterExt);

    const quarterTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.30, 0.62), leatherMat);
    quarterTrim.position.set(sx > 0 ? sx - 0.04 : sx + 0.04, 0.68, -0.58);
    car.add(quarterTrim);
  });

  // ==========================================
  // 3. INTERIOR (MÃO ESQUERDA +X), BANCOS, PAINEL, IGNIÇÃO E FARÓIS
  // ==========================================
  // Bancos dianteiros e traseiro em couro caramelo
  [-0.42, 0.42].forEach((bx) => {
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.52), leatherMat);
    seatBase.position.set(bx, 0.46, -0.05);
    car.add(seatBase);

    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.56, 0.13), leatherMat);
    seatBack.position.set(bx, 0.76, -0.28);
    seatBack.rotation.x = -0.14;
    car.add(seatBack);
  });

  const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.16, 0.52), leatherMat);
  rearSeat.position.set(0, 0.46, -0.68);
  car.add(rearSeat);

  const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.54, 0.14), leatherMat);
  rearBack.position.set(0, 0.76, -0.90);
  car.add(rearBack);

  // Painel frontal
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.24, 0.36), darkMetal);
  dash.position.set(0, 0.80, 0.62);
  car.add(dash);

  // Mostradores iluminados no lado esquerdo (+X = 0.42)
  const clusterMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.04), clusterMat);
  cluster.position.set(0.42, 0.84, 0.43);
  car.add(cluster);

  // Coluna e volante no lado esquerdo (+X = 0.42)
  const steerPivot = new THREE.Group();
  steerPivot.position.set(0.42, 0.84, 0.34);
  steerPivot.rotation.x = -0.45;
  car.add(steerPivot);

  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 20), darkMetal);
  steerPivot.add(wheelRim);
  const wheelSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.02), chromeMat);
  steerPivot.add(wheelSpoke);

  // Pedais no lado esquerdo (+X)
  [0.54, 0.42, 0.30].forEach((px) => {
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.03), chromeMat);
    pedal.position.set(px, 0.44, 0.68);
    car.add(pedal);
  });

  // CHAVE DE IGNIÇÃO INTERATIVA (3 cliques: OFF -> ACC -> START -> OFF)
  const keyPivot = new THREE.Group();
  keyPivot.position.set(0.26, 0.76, 0.43);
  car.add(keyPivot);

  const keyCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 10), chromeMat);
  keyCylinder.rotation.x = Math.PI / 2;
  keyPivot.add(keyCylinder);

  const keyBlade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.045, 0.04), chromeMat);
  keyBlade.position.set(0, -0.015, -0.025);
  keyPivot.add(keyBlade);

  const keyHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.14, 0.14),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  keyHitbox.userData = { action: 'ignition', label: 'Girar Chave (Ignição)' };
  keyPivot.add(keyHitbox);
  G.interactables.push(keyHitbox);

  // BOTÃO FÍSICO DE FARÓIS NO PAINEL
  const lightBtnMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.06, 0.05),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  lightBtnMesh.position.set(0.66, 0.83, 0.43);
  car.add(lightBtnMesh);

  const lightHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.15, 0.15),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  lightHitbox.userData = { action: 'headlights', label: 'Interruptor Faróis' };
  lightBtnMesh.add(lightHitbox);
  G.interactables.push(lightHitbox);

  // Alavanca de câmbio 3D no console central
  const shifterPivot = new THREE.Group();
  shifterPivot.position.set(0, 0.44, 0.25);
  car.add(shifterPivot);

  const shifterStick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.26, 8), chromeMat);
  shifterStick.position.y = 0.13;
  shifterPivot.add(shifterStick);

  const shifterKnob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), darkMetal);
  shifterKnob.position.y = 0.26;
  shifterPivot.add(shifterKnob);

  // ==========================================
  // 4. MOTOR 4 CILINDROS E ESTEPE (SOB CAPÔ E PORTA-MALAS)
  // ==========================================
  const engineBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.34, 0.56),
    new THREE.MeshLambertMaterial({ color: 0x2563eb })
  );
  engineBlock.position.set(0, 0.54, 1.48);
  car.add(engineBlock);

  const airFilter = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.09, 14), darkMetal);
  airFilter.position.set(0, 0.74, 1.46);
  car.add(airFilter);

  const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 14), darkMetal);
  spareTire.position.set(0, 0.50, -1.62);
  car.add(spareTire);

  // ==========================================
  // 5. PEÇAS ARTICULADAS (PORTAS PARA FORA, CAPÔ E PORTA-MALAS)
  // ==========================================
  function buildDoor(isLeft) {
    const sign = isLeft ? 1 : -1;
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.86, 0.68, 0.66); // Dobradiça na frente
    car.add(pivot);

    // Chapa externa
    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.90), bodyMat);
    outer.position.set(0, 0, -0.45);
    pivot.add(outer);

    // Forro interno caramelo + apoio de braço
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.32, 0.86), leatherMat);
    inner.position.set(-sign * 0.04, 0, -0.45);
    pivot.add(inner);

    const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.34), leatherMat);
    armrest.position.set(-sign * 0.06, 0.04, -0.45);
    pivot.add(armrest);

    // Vidro da porta
    const dGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.48), glassMat);
    dGlass.position.set(0, 0.42, -0.45);
    dGlass.rotation.y = Math.PI / 2;
    dGlass.renderOrder = 2;
    pivot.add(dGlass);

    // Retrovisor externo
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.07), chromeMat);
    mirror.position.set(sign * 0.09, 0.24, -0.14);
    pivot.add(mirror);

    // Hitbox de interação
    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.85, 0.92),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(0, 0.22, -0.45);
    hit.userData = {
      action: isLeft ? 'doorL' : 'doorR',
      label: isLeft ? 'Abrir/Fechar Porta Esq.' : 'Abrir/Fechar Porta Dir.'
    };
    pivot.add(hit);
    G.interactables.push(hit);

    return pivot;
  }

  G.parts.doorL.pivot = buildDoor(true);
  G.parts.doorR.pivot = buildDoor(false);

  // Capô articulado (dobradiça perto do para-brisa Z = 0.76)
  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(0, 0.84, 0.76);
  car.add(hoodPivot);

  const hoodMesh = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.05, 1.46), bodyMat);
  hoodMesh.position.set(0, 0, 0.73);
  hoodPivot.add(hoodMesh);

  const hoodHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.24, 1.48),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hoodHit.position.set(0, 0.05, 0.73);
  hoodHit.userData = { action: 'hood', label: 'Abrir/Fechar Capô' };
  hoodPivot.add(hoodHit);
  G.interactables.push(hoodHit);
  G.parts.hood.pivot = hoodPivot;

  // Porta-malas articulado (dobradiça perto do vidro traseiro Z = -1.16)
  const trunkPivot = new THREE.Group();
  trunkPivot.position.set(0, 0.84, -1.16);
  car.add(trunkPivot);

  const trunkMesh = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.05, 1.04), bodyMat);
  trunkMesh.position.set(0, 0, -0.52);
  trunkPivot.add(trunkMesh);

  const trunkHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.24, 1.06),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  trunkHit.position.set(0, 0.05, -0.52);
  trunkHit.userData = { action: 'trunk', label: 'Abrir/Fechar Porta-Malas' };
  trunkPivot.add(trunkHit);
  G.interactables.push(trunkHit);
  G.parts.trunk.pivot = trunkPivot;

  // ==========================================
  // 6. QUATRO RODAS
  // ==========================================
  const wheels = [];
  const wheelCoords = [
    [ 0.82, 0.34,  1.42, true],
    [-0.82, 0.34,  1.42, true],
    [ 0.82, 0.34, -1.42, false],
    [-0.82, 0.34, -1.42, false]
  ];
  wheelCoords.forEach(([wx, wy, wz, isFront]) => {
    const wPivot = new THREE.Group();
    wPivot.position.set(wx, wy, wz);
    car.add(wPivot);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.21, 16), darkMetal);
    tire.rotation.z = Math.PI / 2;
    wPivot.add(tire);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 12), chromeMat);
    hub.rotation.z = Math.PI / 2;
    wPivot.add(hub);

    wheels.push({ pivot: wPivot, tire, isFront });
  });

  // ==========================================
  // 7. FUNÇÕES DE ATUALIZAÇÃO VISUAL DO CARRO
  // ==========================================
  G.updateCarVisuals = function (dt) {
    // Animação suave de portas (para fora!), capô e porta-malas
    ['doorL', 'doorR', 'hood', 'trunk'].forEach((k) => {
      const p = G.parts[k];
      const target = p.open ? 1 : 0;
      p.anim += (target - p.anim) * Math.min(1, dt * 8);
    });
    G.parts.doorL.pivot.rotation.y = -1.12 * G.parts.doorL.anim; // Porta esquerda abre para fora
    G.parts.doorR.pivot.rotation.y =  1.12 * G.parts.doorR.anim; // Porta direita abre para fora
    G.parts.hood.pivot.rotation.x  = -0.82 * G.parts.hood.anim;
    G.parts.trunk.pivot.rotation.x =  0.85 * G.parts.trunk.anim;

    // Rotação da chave e iluminação do painel
    keyPivot.rotation.z = -G.ignition * 0.55;
    clusterMat.color.setHex(G.ignition >= 1 ? 0x38bdf8 : 0x0f172a);

    // Faróis e lanternas
    const on = G.headlights && G.ignition >= 1;
    headBeam.intensity = on ? 2.4 : 0;
    headlightMeshes.forEach((m) => m.color.setHex(on ? 0xfef08a : 0x94a3b8));
    tailLights.forEach((m) => m.color.setHex(on ? 0xef4444 : 0x7f1d1d));
    lightBtnMesh.material.color.setHex(G.headlights ? 0x22c55e : 0xef4444);

    // Volante e giro das rodas
    steerPivot.rotation.z = -G.steerAngle * 6.5;
    wheels.forEach((w) => {
      if (w.isFront) w.pivot.rotation.y = G.steerAngle;
      w.tire.rotation.x += G.speed * dt * 2.9;
    });

    // Inclinação da alavanca de câmbio 3D
    const gearPos = {
      '1': [0.06, 0.25], '2': [0.06, -0.25],
      '3': [0, 0.25],    '4': [0, -0.25],
      '5': [-0.06, 0.25],'R': [-0.06, -0.25],
      'N': [0, 0]
    }[G.gear] || [0, 0];
    shifterPivot.rotation.z = gearPos[0];
    shifterPivot.rotation.x = gearPos[1];
  };
};
                        
