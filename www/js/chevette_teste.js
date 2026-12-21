// =========================================================================
// PROTÓTIPO COMPLETO: CHEVETTE TUBARÃO 1976 (VITRINE DE TESTE NO TERREIRO)
// Arquivo 100% isolado - não altera o Barão 76 nem a física do jogo.
// Portas, capô e porta-malas abrem ao tocar na mira (via sistema nativo).
// =========================================================================
(function () {
  const POS_X = 3.2;
  const POS_Z = -20.0;
  const COR_CHEVETTE = 0x15803d; // Verde clássico metálico (fácil de trocar depois)

  function buildChevetteTubarao76() {
    const G = window.G || window.Game;
    if (!window.THREE || !G || !G.scene) return false;
    if (G.chevetteTesteGroup) return true;

    const car = new THREE.Group();
    car.name = 'ChevetteTubarao76_Teste';
    car.position.set(POS_X, 0, POS_Z);
    car.rotation.y = Math.PI * 0.18;

    if (!Array.isArray(G.houseOpenables)) G.houseOpenables = [];

    // ==================== MATERIAIS REALISTAS ====================
    const paintMat = new THREE.MeshStandardMaterial({
      color: COR_CHEVETTE,
      metalness: 0.45,
      roughness: 0.24
    });

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      metalness: 0.92,
      roughness: 0.14
    });

    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.12,
      roughness: 0.80
    });

    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      metalness: 0.08,
      roughness: 0.72
    });

    const carpetMat = new THREE.MeshStandardMaterial({
      color: 0x0b0f17,
      metalness: 0.02,
      roughness: 0.95
    });

    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x16181d,
      metalness: 0.05,
      roughness: 0.92
    });

    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbfdbfe,
      metalness: 0.25,
      roughness: 0.08,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false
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
      color: 0xd4af37,
      metalness: 0.82,
      roughness: 0.26
    });

    function registerOpenable(pivot, hitMesh, label, openRotX, openRotY) {
      const openable = {
        pivot,
        open: false,
        anim: 0,
        baseRotX: pivot.rotation.x,
        baseRotY: pivot.rotation.y,
        openRotX: openRotX || 0,
        openRotY: openRotY || 0
      };
      G.houseOpenables.push(openable);
      hitMesh.userData = {
        action: 'toggleHouseOpenable',
        openable,
        label
      };
      if (Array.isArray(G.interactables)) {
        G.interactables.push(hitMesh);
      }
    }

    // ==================== 1. CORPO / LATERAIS (EIXO Z+ = FRENTE) ====================
    const bodyWidth = 1.48;
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-1.98, 0.30);
    bodyShape.lineTo(-1.56, 0.30);
    bodyShape.absarc(-1.24, 0.30, 0.33, Math.PI, 0, true);
    bodyShape.lineTo(0.89, 0.30);
    bodyShape.absarc(1.22, 0.30, 0.33, Math.PI, 0, true);
    bodyShape.lineTo(1.86, 0.31);
    bodyShape.quadraticCurveTo(2.04, 0.36, 2.02, 0.56);
    bodyShape.quadraticCurveTo(2.06, 0.68, 1.98, 0.74);
    bodyShape.bezierCurveTo(1.65, 0.79, 1.15, 0.82, 0.68, 0.84);
    bodyShape.lineTo(-1.35, 0.82);
    bodyShape.quadraticCurveTo(-1.78, 0.80, -1.96, 0.74);
    bodyShape.quadraticCurveTo(-2.04, 0.56, -1.98, 0.30);

    // Rotação -PI/2 coloca X+ (frente do Shape) apontando exatamente para Z+
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 4,
      curveSegments: 24
    });
    bodyGeo.translate(0, 0, -0.07);
    bodyGeo.rotateY(-Math.PI / 2);

    // Laterais esquerda e direita (deixando o interior totalmente oco)
    [-0.67, 0.67].forEach((sideX) => {
      const sidePanel = new THREE.Mesh(bodyGeo, paintMat);
      sidePanel.position.x = sideX;
      sidePanel.castShadow = true;
      sidePanel.receiveShadow = true;
      car.add(sidePanel);

      // Friso lateral cromado
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 3.68), chromeMat);
      trim.position.set(sideX > 0 ? 0.77 : -0.77, 0.64, -0.02);
      car.add(trim);

      // Caixas de roda escuras
      [1.22, -1.24].forEach((wz) => {
        const well = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 18), darkTrimMat);
        well.rotation.z = Math.PI / 2;
        well.position.set(sideX > 0 ? 0.58 : -0.58, 0.30, wz);
        car.add(well);
      });
    });

    // Assoalho, parede corta-fogo e painel frontal/traseiro
    const underbody = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.06, 3.86), carpetMat);
    underbody.position.set(0, 0.31, 0.0);
    car.add(underbody);

    const firewall = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.48, 0.06), darkTrimMat);
    firewall.position.set(0, 0.56, 0.72);
    car.add(firewall);

    const frontApron = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.36, 0.08), paintMat);
    frontApron.position.set(0, 0.50, 1.98);
    car.add(frontApron);

    const rearApron = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.40, 0.08), paintMat);
    rearApron.position.set(0, 0.52, -1.97);
    car.add(rearApron);

    // ==================== 2. CAPÔ ABRINDO COM VINCO E BIQUINHO "TUBARÃO" ====================
    const hoodPivot = new THREE.Group();
    hoodPivot.position.set(0, 0.83, 0.72); // Dobradiça próxima ao para-brisa
    car.add(hoodPivot);

    const hoodBase = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.035, 1.28), paintMat);
    hoodBase.position.set(0, -0.02, 0.64);
    hoodBase.rotation.x = 0.065;
    hoodBase.castShadow = true;
    hoodPivot.add(hoodBase);

    // Vinco central elevado puxando em um leve "biquinho" para frente
    const ridgeShape = new THREE.Shape();
    ridgeShape.moveTo(-0.18, 0);
    ridgeShape.lineTo(0, 0.038);
    ridgeShape.lineTo(0.18, 0);
    ridgeShape.closePath();

    const ridgeGeo = new THREE.ExtrudeGeometry(ridgeShape, {
      depth: 1.32,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.01,
      bevelSegments: 2
    });
    const hoodRidge = new THREE.Mesh(ridgeGeo, paintMat);
    hoodRidge.position.set(0, -0.005, 0.0);
    hoodRidge.rotation.x = 0.065;
    hoodPivot.add(hoodRidge);

    // Bico frontal central ("pico" característico do Tubarão 76 sobre a grade)
    const nosePeak = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.14, 4), paintMat);
    nosePeak.rotation.x = Math.PI / 2;
    nosePeak.rotation.z = Math.PI / 4;
    nosePeak.position.set(0, -0.06, 1.31);
    nosePeak.scale.set(1.2, 1.0, 0.48);
    hoodPivot.add(nosePeak);

    const hoodHit = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.12, 1.22), new THREE.MeshBasicMaterial({ visible: false }));
    hoodHit.position.set(0, 0.0, 0.64);
    hoodPivot.add(hoodHit);
    registerOpenable(hoodPivot, hoodHit, 'Abrir/Fechar Capô (Tubarão 76)', -0.95, 0);

    // ==================== 3. PORTA-MALAS ABRINDO ====================
    const trunkPivot = new THREE.Group();
    trunkPivot.position.set(0, 0.81, -1.28);
    car.add(trunkPivot);

    const trunkLid = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.035, 0.68), paintMat);
    trunkLid.position.set(0, -0.01, -0.34);
    trunkLid.rotation.x = -0.06;
    trunkLid.castShadow = true;
    trunkPivot.add(trunkLid);

    const trunkHit = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.12, 0.66), new THREE.MeshBasicMaterial({ visible: false }));
    trunkHit.position.set(0, 0.0, -0.34);
    trunkPivot.add(trunkHit);
    registerOpenable(trunkPivot, trunkHit, 'Abrir/Fechar Porta-Malas (Tubarão 76)', 0.95, 0);

    // ==================== 4. TETO E COLUNAS (INTERIOR VISÍVEL) ====================
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.055, 1.18), paintMat);
    roof.position.set(0, 1.27, -0.22);
    roof.castShadow = true;
    car.add(roof);

    // Colunas A (dianteiras inclinadas), B (centrais) e C (traseiras estilo fastback)
    [-0.60, 0.60].forEach((px) => {
      const colA = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.56, 0.055), paintMat);
      colA.position.set(px, 1.05, 0.50);
      colA.rotation.x = -0.68;
      car.add(colA);

      const colB = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.44, 0.05), darkTrimMat);
      colB.position.set(px, 1.05, -0.24);
      car.add(colB);

      const colC = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.12), paintMat);
      colC.position.set(px, 1.04, -1.04);
      colC.rotation.x = 0.80;
      car.add(colC);
    });

    // Para-brisa dianteiro transparente
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.56), glassMat);
    windshield.position.set(0, 1.05, 0.51);
    windshield.rotation.x = -0.68;
    car.add(windshield);

    // Vidro traseiro (vigia) transparente
    const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.60), glassMat);
    rearGlass.position.set(0, 1.04, -1.05);
    rearGlass.rotation.x = 0.80;
    car.add(rearGlass);

    // ==================== 5. PORTAS ESQUERDA E DIREITA ABRINDO ====================
    function createDoor(sideSign, label) {
      const pivot = new THREE.Group();
      pivot.position.set(sideSign * 0.74, 0.55, 0.68); // Dobradiça dianteira
      car.add(pivot);

      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.92), paintMat);
      panel.position.set(0, 0.08, -0.46);
      pivot.add(panel);

      // Forro interno da porta
      const card = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.36, 0.86), leatherMat);
      card.position.set(-sideSign * 0.03, 0.08, -0.46);
      pivot.add(card);

      // Vidro da porta transparente
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.36), glassMat);
      glass.rotation.y = Math.PI / 2;
      glass.position.set(0, 0.46, -0.46);
      pivot.add(glass);

      // Maçaneta cromada
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.022, 0.12), chromeMat);
      handle.position.set(sideSign * 0.035, 0.17, -0.78);
      pivot.add(handle);

      // Retrovisor redondo cromado no lugar certo (porta dianteira)
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 8), chromeMat);
      stem.rotation.z = sideSign > 0 ? -Math.PI / 3 : Math.PI / 3;
      stem.position.set(sideSign * 0.07, 0.32, -0.14);
      pivot.add(stem);

      const mirrorHead = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.024, 16), chromeMat);
      mirrorHead.rotation.x = Math.PI / 2;
      mirrorHead.position.set(sideSign * 0.11, 0.35, -0.14);
      pivot.add(mirrorHead);

      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.90), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(0, 0.22, -0.46);
      pivot.add(hit);
      registerOpenable(pivot, hit, label, 0, sideSign > 0 ? 1.15 : -1.15);
    }

    createDoor(1, 'Abrir/Fechar Porta Esq. (Tubarão 76)');
    createDoor(-1, 'Abrir/Fechar Porta Dir. (Tubarão 76)');

    // ==================== 6. INTERIOR COMPLETO E REALISTA ====================
    // Painel clássico
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.20, 0.34), leatherMat);
    dash.position.set(0, 0.77, 0.50);
    car.add(dash);

    // Moldura de instrumentos (lado do motorista: esquerda / X+)
    const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.06), darkTrimMat);
    cluster.position.set(0.34, 0.80, 0.33);
    car.add(cluster);

    [0.24, 0.34, 0.44].forEach((dx) => {
      const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.015, 16), chromeMat);
      gauge.rotation.x = Math.PI / 2;
      gauge.position.set(dx, 0.80, 0.298);
      car.add(gauge);
    });

    // Coluna e volante clássico de 3 raios
    const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.26, 10), darkTrimMat);
    steerCol.rotation.x = Math.PI / 2 - 0.32;
    steerCol.position.set(0.34, 0.77, 0.22);
    car.add(steerCol);

    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.016, 10, 24), darkTrimMat);
    wheelRim.position.set(0.34, 0.81, 0.11);
    wheelRim.rotation.x = -0.32;
    car.add(wheelRim);

    const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.025, 12), chromeMat);
    wheelHub.rotation.x = Math.PI / 2 - 0.32;
    wheelHub.position.set(0.34, 0.81, 0.11);
    car.add(wheelHub);

    // Console central e alavanca de câmbio
    const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.78), darkTrimMat);
    consoleBox.position.set(0, 0.41, 0.12);
    car.add(consoleBox);

    const shifter = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.24, 8), chromeMat);
    shifter.position.set(0, 0.58, 0.18);
    car.add(shifter);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 12), darkTrimMat);
    knob.position.set(0, 0.70, 0.18);
    car.add(knob);

    // Bancos dianteiros (motorista e passageiro)
    function createSeat(sx) {
      const s = new THREE.Group();
      s.position.set(sx, 0.36, -0.10);

      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.46), leatherMat);
      cushion.position.set(0, 0.08, 0.06);
      s.add(cushion);

      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.10), leatherMat);
      backrest.position.set(0, 0.34, -0.15);
      backrest.rotation.x = -0.20;
      s.add(backrest);

      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.08), leatherMat);
      headrest.position.set(0, 0.65, -0.21);
      s.add(headrest);

      car.add(s);
    }
    createSeat(0.34);
    createSeat(-0.34);

    // Banco traseiro
    const rearCushion = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.12, 0.44), leatherMat);
    rearCushion.position.set(0, 0.44, -0.84);
    car.add(rearCushion);
    const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.44, 0.11), leatherMat);
    rearBack.position.set(0, 0.68, -1.04);
    rearBack.rotation.x = -0.18;
    car.add(rearBack);

    // ==================== 7. FRENTE "TUBARÃO" 1976 (Z+) ====================
    [-0.31, 0.31].forEach((gx) => {
      const grilleBorder = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.04), chromeMat);
      grilleBorder.position.set(gx, 0.56, 2.02);
      car.add(grilleBorder);

      const grilleInner = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.10, 0.045), darkTrimMat);
      grilleInner.position.set(gx, 0.56, 2.025);
      car.add(grilleInner);

      [-0.022, 0.022].forEach((gy) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.011, 0.05), chromeMat);
        bar.position.set(gx, 0.56 + gy, 2.03);
        car.add(bar);
      });
    });

    [-0.56, 0.56].forEach((fx) => {
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.016, 12, 24), chromeMat);
      bezel.position.set(fx, 0.58, 2.03);
      car.add(bezel);

      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.03, 24), headlightMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(fx, 0.58, 2.02);
      car.add(lens);

      const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.045, 0.03), amberMat);
      blinker.position.set(fx, 0.43, 2.03);
      car.add(blinker);
    });

    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.075, 0.11), chromeMat);
    frontBumper.position.set(0, 0.36, 2.09);
    car.add(frontBumper);
    [-0.36, 0.36].forEach((bx) => {
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.05), rubberMat);
      guard.position.set(bx, 0.36, 2.15);
      car.add(guard);
    });

    // ==================== 8. TRASEIRA CLÁSSICA 1976 (Z-) ====================
    [-0.50, 0.50].forEach((tx) => {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.035), chromeMat);
      bezel.position.set(tx, 0.59, -2.01);
      car.add(bezel);

      const redLens = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.04), tailRedMat);
      redLens.position.set(tx + (tx > 0 ? -0.04 : 0.04), 0.59, -2.015);
      car.add(redLens);

      const amberLens = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.04), amberMat);
      amberLens.position.set(tx + (tx > 0 ? 0.13 : -0.13), 0.59, -2.015);
      car.add(amberLens);
    });

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.02), chromeMat);
    plate.position.set(0, 0.55, -2.01);
    car.add(plate);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.075, 0.11), chromeMat);
    rearBumper.position.set(0, 0.36, -2.08);
    car.add(rearBumper);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 12), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-0.46, 0.25, -2.06);
    car.add(exhaust);

    // ==================== 9. RODÃO DE ÉPOCA (BORDA FUNDA + 10 RAIOS) ====================
    function createVintageWheel(isRightSide) {
      const w = new THREE.Group();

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

      const lipSide = isRightSide ? 0.088 : -0.088;
      const outerLip = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.018, 12, 28), chromeMat);
      outerLip.rotation.y = Math.PI / 2;
      outerLip.position.x = lipSide;
      w.add(outerLip);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.186, 0.186, 0.175, 24, 1, true), chromeMat);
      barrel.rotation.z = Math.PI / 2;
      w.add(barrel);

      const innerBacking = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.05, 20), darkTrimMat);
      innerBacking.rotation.z = Math.PI / 2;
      innerBacking.position.x = isRightSide ? 0.025 : -0.025;
      w.add(innerBacking);

      const spokeX = isRightSide ? 0.068 : -0.068;
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI * 2) / 10;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.020, 0.175), rimCenterMat);
        spoke.position.set(spokeX, Math.cos(ang) * 0.088, Math.sin(ang) * 0.088);
        spoke.rotation.x = -ang;
        w.add(spoke);
      }

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.032, 16), chromeMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = isRightSide ? 0.082 : -0.082;
      w.add(cap);

      return w;
    }

    [
      { x:  0.72, y: 0.295, z:  1.22, right: true  },
      { x: -0.72, y: 0.295, z:  1.22, right: false },
      { x:  0.72, y: 0.295, z: -1.24, right: true  },
      { x: -0.72, y: 0.295, z: -1.24, right: false }
    ].forEach((wp) => {
      const wheel = createVintageWheel(wp.right);
      wheel.position.set(wp.x, wp.y, wp.z);
      car.add(wheel);
    });

    G.scene.add(car);
    G.chevetteTesteGroup = car;
    return true;
  }

  let tries = 0;
  const timer = setInterval(() => {
    tries++;
    if (buildChevetteTubarao76() || tries > 60) {
      clearInterval(timer);
    }
  }, 250);
})();
