// =========================================================================
// PROTÓTIPO VISUAL: CHEVETTE TUBARÃO 1976 (VITRINE DE TESTE NO TERREIRO)
// Arquivo 100% isolado - não altera o Barão 76 nem a física do jogo.
// Para remover depois: basta apagar a tag <script src="js/chevette_teste.js">
// no index.html.
// =========================================================================
(function () {
  const POS_X = 3.2;
  const POS_Z = -20.0;
  const COR_CHEVETTE = 0x15803d; // Verde clássico metálico (fácil de trocar depois)

  function buildChevetteTubarao76() {
    if (!window.THREE || !window.G || !window.G.scene) return false;
    if (window.G.chevetteTesteGroup) return true;

    const G = window.G;
    const car = new THREE.Group();
    car.name = 'ChevetteTubarao76_Teste';
    car.position.set(POS_X, 0, POS_Z);
    // Vira levemente em ângulo de vitrine para mostrar a frente "tubarão" e a lateral
    car.rotation.y = Math.PI * 0.18;

    // ==================== MATERIAIS REALISTAS ====================
    const paintMat = new THREE.MeshStandardMaterial({
      color: COR_CHEVETTE,
      metalness: 0.48,
      roughness: 0.24
    });

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      metalness: 0.92,
      roughness: 0.14
    });

    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.15,
      roughness: 0.78
    });

    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x16181d,
      metalness: 0.05,
      roughness: 0.92
    });

    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.85,
      roughness: 0.08,
      transparent: true,
      opacity: 0.76
    });

    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 0.35,
      roughness: 0.1,
      metalness: 0.2
    });

    const tailRedMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.35,
      roughness: 0.2
    });

    const amberMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.25,
      roughness: 0.25
    });

    const rimCenterMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37, // Miolo dourado clássico de época
      metalness: 0.82,
      roughness: 0.26
    });

    // ==================== 1. CORPO / LATERAL ARREDONDADA (PERFIL TUBARÃO) ====================
    // Eixo X do Shape = comprimento (traseira -2.05 até frente +2.05)
    // Eixo Y do Shape = altura em relação ao chão
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-1.98, 0.30);
    // Base inferior traseira até arco da roda traseira
    bodyShape.lineTo(-1.56, 0.30);
    bodyShape.absarc(-1.24, 0.30, 0.33, Math.PI, 0, true);
    // Embalo (entre-eixos)
    bodyShape.lineTo(0.89, 0.30);
    // Arco da roda dianteira
    bodyShape.absarc(1.22, 0.30, 0.33, Math.PI, 0, true);
    // Saia dianteira e bico "tubarão"
    bodyShape.lineTo(1.86, 0.31);
    bodyShape.quadraticCurveTo(2.04, 0.36, 2.02, 0.56);
    bodyShape.quadraticCurveTo(2.06, 0.68, 1.98, 0.74);
    // Capô comprido e levemente caído para a frente (marca do Chevette 76)
    bodyShape.bezierCurveTo(1.65, 0.79, 1.15, 0.82, 0.68, 0.84);
    // Linha de cintura traseira e tampa do porta-malas
    bodyShape.lineTo(-1.35, 0.82);
    bodyShape.quadraticCurveTo(-1.78, 0.80, -1.96, 0.74);
    // Painel traseiro inclinado
    bodyShape.quadraticCurveTo(-2.04, 0.56, -1.98, 0.30);

    const bodyWidth = 1.48;
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: bodyWidth,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.035,
      bevelSegments: 5,
      curveSegments: 24
    });
    bodyGeo.translate(0, 0, -bodyWidth / 2);
    bodyGeo.rotateY(Math.PI / 2); // Agora Z+ é a frente do carro

    const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    car.add(bodyMesh);

    // Friso lateral cromado acompanhando a linha de cintura
    [-0.785, 0.785].forEach((sideX) => {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 3.68), chromeMat);
      trim.position.set(sideX, 0.64, -0.02);
      car.add(trim);

      // Maçanetas cromadas
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.022, 0.12), chromeMat);
      handle.position.set(sideX, 0.72, -0.22);
      car.add(handle);

      // Saias/caixas de roda escuras (fundo interno)
      [1.22, -1.24].forEach((wz) => {
        const well = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 0.24, 18),
          darkTrimMat
        );
        well.rotation.z = Math.PI / 2;
        well.position.set(sideX > 0 ? 0.61 : -0.61, 0.30, wz);
        car.add(well);
      });
    });

    // ==================== 2. CABINE / TETO FASTBACK ARREDONDADO ====================
    const cabinShape = new THREE.Shape();
    cabinShape.moveTo(-1.38, 0.80);
    // Coluna C (traseira inclinada clássica do Chevette Tubarão)
    cabinShape.bezierCurveTo(-1.26, 0.96, -1.04, 1.24, -0.78, 1.27);
    // Teto levemente arqueado
    cabinShape.bezierCurveTo(-0.35, 1.30, 0.08, 1.30, 0.28, 1.26);
    // Coluna A (para-brisa inclinado)
    cabinShape.bezierCurveTo(0.46, 1.18, 0.62, 0.96, 0.72, 0.81);
    cabinShape.lineTo(-1.38, 0.80);

    const cabinWidth = 1.24;
    const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
      depth: cabinWidth,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.03,
      bevelSegments: 5,
      curveSegments: 20
    });
    cabinGeo.translate(0, 0, -cabinWidth / 2);
    cabinGeo.rotateY(Math.PI / 2);

    const cabinMesh = new THREE.Mesh(cabinGeo, paintMat);
    cabinMesh.castShadow = true;
    cabinMesh.receiveShadow = true;
    car.add(cabinMesh);

    // Vidros laterais (recortados por moldura escura + cromada)
    const winShape = new THREE.Shape();
    winShape.moveTo(-1.12, 0.86);
    winShape.bezierCurveTo(-1.02, 1.00, -0.88, 1.18, -0.68, 1.20);
    winShape.lineTo(0.20, 1.20);
    winShape.bezierCurveTo(0.36, 1.13, 0.50, 0.96, 0.58, 0.86);
    winShape.lineTo(-1.12, 0.86);

    const winGeo = new THREE.ExtrudeGeometry(winShape, {
      depth: 1.36,
      bevelEnabled: false,
      curveSegments: 16
    });
    winGeo.translate(0, 0, -0.68);
    winGeo.rotateY(Math.PI / 2);
    const sideWindows = new THREE.Mesh(winGeo, glassMat);
    car.add(sideWindows);

    // Coluna B (divisória das janelas laterais)
    [-0.685, 0.685].forEach((sideX) => {
      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.36, 0.045), darkTrimMat);
      bPillar.position.set(sideX, 1.03, -0.18);
      car.add(bPillar);

      // Retrovisor redondo cromado clássico
      const mirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 8), chromeMat);
      mirrorStem.rotation.z = sideX > 0 ? -Math.PI / 3 : Math.PI / 3;
      mirrorStem.position.set(sideX + (sideX > 0 ? 0.08 : -0.08), 0.89, 0.42);
      car.add(mirrorStem);

      const mirrorHead = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 16), chromeMat);
      mirrorHead.rotation.x = Math.PI / 2;
      mirrorHead.position.set(sideX + (sideX > 0 ? 0.13 : -0.13), 0.92, 0.42);
      car.add(mirrorHead);
    });

    // Para-brisa dianteiro
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.56), glassMat);
    windshield.position.set(0, 1.04, 0.51);
    windshield.rotation.x = -0.82;
    car.add(windshield);

    // Vidro traseiro (vigia)
    const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.60), glassMat);
    rearGlass.position.set(0, 1.04, -1.07);
    rearGlass.rotation.x = Math.PI + 0.92;
    car.add(rearGlass);

    // ==================== 3. FRENTE "TUBARÃO" 1976 ====================
    // Grade frontal bipartida (2 entradas pretas com aro cromado)
    [-0.31, 0.31].forEach((gx) => {
      const grilleBorder = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.15, 0.04), chromeMat);
      grilleBorder.position.set(gx, 0.58, 2.02);
      car.add(grilleBorder);

      const grilleInner = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.045), darkTrimMat);
      grilleInner.position.set(gx, 0.58, 2.025);
      car.add(grilleInner);

      // Barrinhas horizontais dentro da grade
      [-0.025, 0.025].forEach((gy) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.012, 0.05), chromeMat);
        bar.position.set(gx, 0.58 + gy, 2.03);
        car.add(bar);
      });
    });

    // Faróis redondos com aro cromado (bem característicos do Tubarão 76)
    [-0.56, 0.56].forEach((fx) => {
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.016, 12, 24), chromeMat);
      bezel.position.set(fx, 0.59, 2.03);
      car.add(bezel);

      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.03, 24), headlightMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(fx, 0.59, 2.02);
      car.add(lens);

      // Seta laranja logo abaixo do farol
      const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.045, 0.03), amberMat);
      blinker.position.set(fx, 0.44, 2.03);
      car.add(blinker);
    });

    // Para-choque dianteiro cromado fino com batentes pretos
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.075, 0.11), chromeMat);
    frontBumper.position.set(0, 0.37, 2.09);
    car.add(frontBumper);
    [-0.36, 0.36].forEach((bx) => {
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.05), rubberMat);
      guard.position.set(bx, 0.37, 2.15);
      car.add(guard);
    });

    // ==================== 4. TRASEIRA CLÁSSICA 1976 ====================
    [-0.50, 0.50].forEach((tx) => {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.035), chromeMat);
      bezel.position.set(tx, 0.60, -2.01);
      car.add(bezel);

      const redLens = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.04), tailRedMat);
      redLens.position.set(tx + (tx > 0 ? -0.04 : 0.04), 0.60, -2.015);
      car.add(redLens);

      const amberLens = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.04), amberMat);
      amberLens.position.set(tx + (tx > 0 ? 0.13 : -0.13), 0.60, -2.015);
      car.add(amberLens);
    });

    // Placa traseira
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.02), chromeMat);
    plate.position.set(0, 0.56, -2.01);
    car.add(plate);

    // Para-choque traseiro cromado
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.075, 0.11), chromeMat);
    rearBumper.position.set(0, 0.37, -2.08);
    car.add(rearBumper);

    // Ponteira de escapamento cromada
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 12), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-0.46, 0.25, -2.06);
    car.add(exhaust);

    // ==================== 5. RODÃO DE ÉPOCA (BORDA FUNDA + 10 RAIOS) ====================
    function createVintageWheel(isRightSide) {
      const w = new THREE.Group();

      // Pneu com ombros arredondados
      const tireMain = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.185, 28), rubberMat);
      tireMain.rotation.z = Math.PI / 2;
      tireMain.castShadow = true;
      w.add(tireMain);

      [-0.072, 0.072].forEach((ox) => {
        const shoulder = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.042, 10, 28), rubberMat);
        shoulder.rotation.y = Math.PI / 2;
        shoulder.position.x = ox;
        w.add(shoulder);
      });

      // Aro externo de borda funda cromado
      const lipSide = isRightSide ? 0.088 : -0.088;
      const outerLip = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.018, 12, 28), chromeMat);
      outerLip.rotation.y = Math.PI / 2;
      outerLip.position.x = lipSide;
      w.add(outerLip);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.186, 0.186, 0.175, 24, 1, true), chromeMat);
      barrel.rotation.z = Math.PI / 2;
      w.add(barrel);

      // Disco interno escuro (fundo da roda)
      const innerBacking = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.05, 20), darkTrimMat);
      innerBacking.rotation.z = Math.PI / 2;
      innerBacking.position.x = isRightSide ? 0.025 : -0.025;
      w.add(innerBacking);

      // 10 raios esportivos clássicos dourados
      const spokeX = isRightSide ? 0.068 : -0.068;
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI * 2) / 10;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.020, 0.175), rimCenterMat);
        spoke.position.set(spokeX, Math.cos(ang) * 0.088, Math.sin(ang) * 0.088);
        spoke.rotation.x = -ang;
        w.add(spoke);
      }

      // Calotinha central cromada
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.032, 16), chromeMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = isRightSide ? 0.082 : -0.082;
      w.add(cap);

      return w;
    }

    const wheelPositions = [
      { x:  0.72, y: 0.295, z:  1.22, right: true  },
      { x: -0.72, y: 0.295, z:  1.22, right: false },
      { x:  0.72, y: 0.295, z: -1.24, right: true  },
      { x: -0.72, y: 0.295, z: -1.24, right: false }
    ];

    wheelPositions.forEach((wp) => {
      const wheel = createVintageWheel(wp.right);
      wheel.position.set(wp.x, wp.y, wp.z);
      car.add(wheel);
    });

    // Assoalho/chassi escuro por baixo para não ver através
    const underbody = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 3.62), darkTrimMat);
    underbody.position.set(0, 0.27, -0.01);
    car.add(underbody);

    G.scene.add(car);
    G.chevetteTesteGroup = car;
    return true;
  }

  // Tenta criar assim que a cena 3D estiver pronta (funciona em qualquer ordem de carregamento)
  let tries = 0;
  const timer = setInterval(() => {
    tries++;
    if (buildChevetteTubarao76() || tries > 60) {
      clearInterval(timer);
    }
  }, 250);
})();
