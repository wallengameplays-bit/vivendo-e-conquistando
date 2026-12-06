window.buildCar = function (scene) {
  const G = window.Game;
  G.interactables = [];

  const car = new THREE.Group();
  car.position.set(5, 0, -6);
  scene.add(car);
  G.carGroup = car;

  const bodyMat = new THREE.MeshLambertMaterial({ color: G.carColor });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const chromeMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
  const leatherMat = new THREE.MeshLambertMaterial({ color: 0xb4693e });
  const glassMat = new THREE.MeshLambertMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  // ==========================================
  // 1. CHASSI E ASSOALHO BAIXO (SEM BLOQUEAR O INTERIOR)
  // ==========================================
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 1.95), darkMetal);
  cabinFloor.position.set(0, 0.34, -0.15);
  car.add(cabinFloor);

  // Assoalho do porta-malas e longarinas dianteiras
  const trunkFloor = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.07, 1.15), darkMetal);
  trunkFloor.position.set(0, 0.38, -1.65);
  car.add(trunkFloor);

  [-0.45, 0.45].forEach((lx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.45), darkMetal);
    rail.position.set(lx, 0.36, 1.50);
    car.add(rail);
  });

  // Paredes corta-fogo finas (separam motor | cabine | porta-malas)
  const firewallFront = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.44, 0.06), darkMetal);
  firewallFront.position.set(0, 0.56, 0.80);
  car.add(firewallFront);

  const firewallRear = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.44, 0.06), darkMetal);
  firewallRear.position.set(0, 0.56, -1.08);
  car.add(firewallRear);

  // Caixas de ar (soleiras) apenas nas bordas externas
  [-0.84, 0.84].forEach((sx) => {
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 4.25), bodyMat);
    rocker.position.set(sx, 0.40, 0);
    car.add(rocker);
  });

  // ==========================================
  // 2. PARA-LAMAS ARREDONDADOS E FRENTE TUBARÃO INCLINADA
  // ==========================================
  [-0.79, 0.79].forEach((fx) => {
    // Parte superior dos para-lamas com leve caimento frontal
    const fenderTopF = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 1.48), bodyMat);
    fenderTopF.position.set(fx, 0.77, 1.50);
    fenderTopF.rotation.x = 0.04;
    car.add(fenderTopF);

    // Colunas dos para-lamas dianteiros e traseiros (deixando o vão das rodas aberto)
    const fFront = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, 0.38), bodyMat);
    fFront.position.set(fx, 0.58, 2.04);
    car.add(fFront);

    const fBack = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, 0.34), bodyMat);
    fBack.position.set(fx, 0.58, 0.92);
    car.add(fBack);

    const fenderTopR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 1.18), bodyMat);
    fenderTopR.position.set(fx, 0.77, -1.66);
    fenderTopR.rotation.x = -0.03;
    car.add(fenderTopR);

    const rFront = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, 0.28), bodyMat);
    rFront.position.set(fx, 0.58, -1.04);
    car.add(rFront);

    const rBack = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.34, 0.38), bodyMat);
    rBack.position.set(fx, 0.58, -2.04);
    car.add(rBack);
  });

  // Nariz inclinado estilo "Tubarão" + grade e faróis redondos
  const frontNose = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.34, 0.16), bodyMat);
  frontNose.position.set(0, 0.62, 2.23);
  frontNose.rotation.x = 0.18;
  car.add(frontNose);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.21, 0.06), darkMetal);
  grille.position.set(0, 0.63, 2.30);
  grille.rotation.x = 0.18;
  car.add(grille);

  const headlightMeshes = [];
  [-0.64, 0.64].forEach((hx) => {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.08, 16), chromeMat);
    rim.rotation.x = Math.PI / 2 + 0.15;
    rim.position.set(hx, 0.65, 2.29);
    car.add(rim);

    const lensMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.09, 16), lensMat);
    lens.rotation.x = Math.PI / 2 + 0.15;
    lens.position.set(hx, 0.65, 2.30);
    car.add(lens);
    headlightMeshes.push(lensMat);
  });

  const headBeam = new THREE.SpotLight(0xfef9c3, 0, 38, Math.PI / 4, 0.45, 1.1);
  headBeam.position.set(0, 0.72, 2.35);
  headBeam.target.position.set(0, 0.2, 16);
  car.add(headBeam);
  car.add(headBeam.target);

  // Para-choques cromados com pontas envolventes
  function buildBumper(zPos, dir) {
    const grp = new THREE.Group();
    grp.position.set(0, 0.42, zPos);
    const center = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.11, 0.12), chromeMat);
    grp.add(center);
    [-0.88, 0.88].forEach((bx) => {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.11, 0.24), chromeMat);
      tip.position.set(bx, 0, -dir * 0.08);
      grp.add(tip);
    });
    car.add(grp);
  }
  buildBumper(2.34, 1);
  buildBumper(-2.34, -1);

  // Painel traseiro e lanternas
  const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.34, 0.14), bodyMat);
  rearPanel.position.set(0, 0.63, -2.23);
  rearPanel.rotation.x = -0.10;
  car.add(rearPanel);

  const tailLights = [];
  [-0.64, 0.64].forEach((tx) => {
    const tMat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.06), tMat);
    tail.position.set(tx, 0.66, -2.29);
    car.add(tail);
    tailLights.push(tMat);
  });

  // ==========================================
  // 3. TETO SUAVIZADO, COLUNAS INCLINADAS E VIDROS
  // ==========================================
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.07, 1.48), bodyMat);
  roof.position.set(0, 1.35, -0.16);
  car.add(roof);

  // Bordas arredondadas do teto
  [-0.71, 0.71].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.48, 8), bodyMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(rx, 1.34, -0.16);
    car.add(rail);
  });

  const pillarSpecs = [
    [-0.72, 1.09, 0.66, -0.44, -0.06],
    [ 0.72, 1.09, 0.66, -0.44,  0.06],
    [-0.75, 1.09, -0.22, 0,    -0.05],
    [ 0.75, 1.09, -0.22, 0,     0.05],
    [-0.72, 1.09, -1.02, 0.46, -0.06],
    [ 0.72, 1.09, -1.02, 0.46,  0.06]
  ];
  pillarSpecs.forEach(([px, py, pz, rx, rz]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.07), bodyMat);
    p.position.set(px, py, pz);
    p.rotation.set(rx, 0, rz);
    car.add(p);
  });

  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.40, 0.62), glassMat);
  windshield.position.set(0, 1.09, 0.67);
  windshield.rotation.x = -0.44;
  windshield.renderOrder = 2;
  car.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.40, 0.62), glassMat);
  rearGlass.position.set(0, 1.09, -1.03);
  rearGlass.rotation.x = Math.PI + 0.46;
  rearGlass.renderOrder = 2;
  car.add(rearGlass);

  // Laterais traseiras (lata externa + forro interno caramelo)
  [-0.84, 0.84].forEach((sx) => {
    const quarterExt = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.66), bodyMat);
    quarterExt.position.set(sx, 0.66, -0.58);
    car.add(quarterExt);

    const quarterTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.30, 0.62), leatherMat);
    quarterTrim.position.set(sx > 0 ? sx - 0.04 : sx + 0.04, 0.66, -0.58);
    car.add(quarterTrim);
  });

  // ==========================================
  // 4. INTERIOR (MÃO ESQUERDA +X), BANCOS, PAINEL E COMANDOS
  // ==========================================
  [-0.42, 0.42].forEach((bx) => {
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.13, 0.50), leatherMat);
    seatBase.position.set(bx, 0.45, -0.05);
    car.add(seatBase);

    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.54, 0.12), leatherMat);
    seatBack.position.set(bx, 0.74, -0.28);
    seatBack.rotation.x = -0.16;
    car.add(seatBack);
  });

  const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.15, 0.50), leatherMat);
  rearSeat.position.set(0, 0.45, -0.68);
  car.add(rearSeat);

  const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.52, 0.13), leatherMat);
  rearBack.position.set(0, 0.74, -0.90);
  car.add(rearBack);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.22, 0.34), darkMetal);
  dash.position.set(0, 0.78, 0.62);
  car.add(dash);

  const clusterMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.04), clusterMat);
  cluster.position.set(0.42, 0.82, 0.44);
  car.add(cluster);

  const steerPivot = new THREE.Group();
  steerPivot.position.set(0.42, 0.82, 0.35);
  steerPivot.rotation.x = -0.45;
  car.add(steerPivot);

  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.02, 8, 20), darkMetal);
  steerPivot.add(wheelRim);
  const wheelSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.028, 0.02), chromeMat);
  steerPivot.add(wheelSpoke);

  [0.54, 0.42, 0.30].forEach((px) => {
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.10, 0.03), chromeMat);
    pedal.position.set(px, 0.43, 0.68);
    car.add(pedal);
  });

  // Chave de ignição (3 cliques)
  const keyPivot = new THREE.Group();
  keyPivot.position.set(0.26, 0.74, 0.44);
  car.add(keyPivot);

  const keyCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 10), chromeMat);
  keyCylinder.rotation.x = Math.PI / 2;
  keyPivot.add(keyCylinder);

  const keyBlade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.042, 0.04), chromeMat);
  keyBlade.position.set(0, -0.014, -0.024);
  keyPivot.add(keyBlade);

  const keyHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.14, 0.14),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  keyHitbox.userData = { action: 'ignition', label: 'Girar Chave (Ignição)' };
  keyPivot.add(keyHitbox);
  G.interactables.push(keyHitbox);

  // Botão físico dos faróis no painel
  const lightBtnMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.055, 0.045),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  lightBtnMesh.position.set(0.66, 0.81, 0.44);
  car.add(lightBtnMesh);

  const lightHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.15, 0.15),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  lightHitbox.userData = { action: 'headlights', label: 'Interruptor Faróis' };
  lightBtnMesh.add(lightHitbox);
  G.interactables.push(lightHitbox);

  // Alavanca de câmbio 3D
  const shifterPivot = new THREE.Group();
  shifterPivot.position.set(0, 0.39, 0.25);
  car.add(shifterPivot);

  const shifterStick = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 0.26, 8), chromeMat);
  shifterStick.position.y = 0.13;
  shifterPivot.add(shifterStick);

  const shifterKnob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 10), darkMetal);
  shifterKnob.position.y = 0.26;
  shifterPivot.add(shifterKnob);

  // ==========================================
  // 5. MOTOR 4 CILINDROS E ESTEPE (TOTALMENTE VISÍVEIS)
  // ==========================================
  const engineBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.34, 0.56),
    new THREE.MeshLambertMaterial({ color: 0x2563eb })
  );
  engineBlock.position.set(0, 0.54, 1.48);
  car.add(engineBlock);

  const valveCover = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.50), chromeMat);
  valveCover.position.set(0, 0.74, 1.48);
  car.add(valveCover);

  const airFilter = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 14), darkMetal);
  airFilter.position.set(0, 0.81, 1.44);
  car.add(airFilter);

  const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.07), darkMetal);
  radiator.position.set(0, 0.55, 2.02);
  car.add(radiator);

  const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.15, 16), darkMetal);
  spareTire.position.set(0, 0.49, -1.65);
  car.add(spareTire);

  // ==========================================
  // 6. PEÇAS ARTICULADAS (PORTAS PARA FORA, CAPÔ E PORTA-MALAS)
  // ==========================================
  function buildDoor(isLeft) {
    const sign = isLeft ? 1 : -1;
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.84, 0.66, 0.66);
    car.add(pivot);

    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.90), bodyMat);
    outer.position.set(0, 0, -0.45);
    pivot.add(outer);

    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.30, 0.86), leatherMat);
    inner.position.set(-sign * 0.035, 0, -0.45);
    pivot.add(inner);

    const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.32), leatherMat);
    armrest.position.set(-sign * 0.055, 0.04, -0.45);
    pivot.add(armrest);

    const dGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.46), glassMat);
    dGlass.position.set(0, 0.40, -0.45);
    dGlass.rotation.y = Math.PI / 2;
    dGlass.renderOrder = 2;
    pivot.add(dGlass);

    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.06), chromeMat);
    mirror.position.set(sign * 0.09, 0.23, -0.14);
    pivot.add(mirror);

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

  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(0, 0.85, 0.78);
  car.add(hoodPivot);

  const hoodMesh = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.045, 1.46), bodyMat);
  hoodMesh.position.set(0, -0.02, 0.73);
  hoodMesh.rotation.x = 0.04;
  hoodPivot.add(hoodMesh);

  const hoodHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.24, 1.48),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hoodHit.position.set(0, 0.04, 0.73);
  hoodHit.userData = { action: 'hood', label: 'Abrir/Fechar Capô' };
  hoodPivot.add(hoodHit);
  G.interactables.push(hoodHit);
  G.parts.hood.pivot = hoodPivot;

  const trunkPivot = new THREE.Group();
  trunkPivot.position.set(0, 0.85, -1.14);
  car.add(trunkPivot);

  const trunkMesh = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.045, 1.08), bodyMat);
  trunkMesh.position.set(0, -0.015, -0.54);
  trunkMesh.rotation.x = -0.03;
  trunkPivot.add(trunkMesh);

  const trunkHit = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.24, 1.10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  trunkHit.position.set(0, 0.04, -0.54);
  trunkHit.userData = { action: 'trunk', label: 'Abrir/Fechar Porta-Malas' };
  trunkPivot.add(trunkHit);
  G.interactables.push(trunkHit);
  G.parts.trunk.pivot = trunkPivot;

  // ==========================================
  // 7. QUATRO RODAS
  // ==========================================
  const wheels = [];
  const wheelCoords = [
    [ 0.80, 0.34,  1.45, true],
    [-0.80, 0.34,  1.45, true],
    [ 0.80, 0.34, -1.52, false],
    [-0.80, 0.34, -1.52, false]
  ];
  wheelCoords.forEach(([wx, wy, wz, isFront]) => {
    const wPivot = new THREE.Group();
    wPivot.position.set(wx, wy, wz);
    car.add(wPivot);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.20, 18), darkMetal);
    tire.rotation.z = Math.PI / 2;
    wPivot.add(tire);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.21, 14), chromeMat);
    hub.rotation.z = Math.PI / 2;
    wPivot.add(hub);

    wheels.push({ pivot: wPivot, tire, isFront });
  });

  // ==========================================
  // 8. ATUALIZAÇÃO VISUAL DO CARRO
  // ==========================================
  G.updateCarVisuals = function (dt) {
    ['doorL', 'doorR', 'hood', 'trunk'].forEach((k) => {
      const p = G.parts[k];
      const target = p.open ? 1 : 0;
      p.anim += (target - p.anim) * Math.min(1, dt * 8);
    });
    G.parts.doorL.pivot.rotation.y = -1.12 * G.parts.doorL.anim;
    G.parts.doorR.pivot.rotation.y =  1.12 * G.parts.doorR.anim;
    G.parts.hood.pivot.rotation.x  = -0.82 * G.parts.hood.anim;
    G.parts.trunk.pivot.rotation.x =  0.85 * G.parts.trunk.anim;

    keyPivot.rotation.z = -G.ignition * 0.55;
    clusterMat.color.setHex(G.ignition >= 1 ? 0x38bdf8 : 0x0f172a);

    const on = G.headlights && G.ignition >= 1;
    headBeam.intensity = on ? 2.4 : 0;
    headlightMeshes.forEach((m) => m.color.setHex(on ? 0xfef08a : 0x94a3b8));
    tailLights.forEach((m) => m.color.setHex(on ? 0xef4444 : 0x7f1d1d));
    lightBtnMesh.material.color.setHex(G.headlights ? 0x22c55e : 0xef4444);

    steerPivot.rotation.z = -G.steerAngle * 6.5;
    wheels.forEach((w) => {
      if (w.isFront) w.pivot.rotation.y = G.steerAngle;
      w.tire.rotation.x += G.speed * dt * 2.9;
    });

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
      
