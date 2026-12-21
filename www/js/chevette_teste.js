// =========================================================================
// PROTÓTIPO COMPLETO v2: CHEVETTE TUBARÃO 1976 (VITRINE DE TESTE)
// - Vão das portas 100% aberto (laterais divididas) e portas abrindo p/ fora
// - Teto e colunas A/C contínuos (sem vão)
// - Capô e porta-malas curvos acompanhando o perfil da lateral
// - Frente "Tubarão" real com faróis e grade alinhados sem z-fighting
// - Vidros das portas recortados acompanhando a inclinação do teto
// =========================================================================
(function () {
  const POS_X = 3.2;
  const POS_Z = -20.0;
  const COR_CHEVETTE = 0x15803d; // Verde clássico metálico

  const ATIVAR_CARROS_TESTE = false; // Mude para true quando quiser reativar os carros

  function buildChevetteTubarao76() {
    if (!ATIVAR_CARROS_TESTE) return true;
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
      metalness: 0.22,
      roughness: 0.08,
      transparent: true,
      opacity: 0.30,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 0.4,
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

    function extrudeSideProfile(shape, thickness) {
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.015,
        bevelSegments: 3,
        curveSegments: 22
      });
      geo.translate(0, 0, -thickness / 2);
      geo.rotateY(-Math.PI / 2); // +X do Shape aponta para +Z (frente do carro)
      return geo;
    }

    // ==================== 1. LATERAIS DIVIDIDAS (VÃO DA PORTA ABERTO) ====================
    // Para-lama traseiro (-1.98 até -0.26)
    const rearQuarterShape = new THREE.Shape();
    rearQuarterShape.moveTo(-1.98, 0.30);
    rearQuarterShape.lineTo(-1.56, 0.30);
    rearQuarterShape.absarc(-1.24, 0.30, 0.33, Math.PI, 0, true);
    rearQuarterShape.lineTo(-0.26, 0.30);
    rearQuarterShape.lineTo(-0.26, 0.825);
    rearQuarterShape.lineTo(-1.35, 0.82);
    rearQuarterShape.quadraticCurveTo(-1.78, 0.80, -1.96, 0.72);
    rearQuarterShape.quadraticCurveTo(-2.03, 0.54, -1.98, 0.30);
    const rearQuarterGeo = extrudeSideProfile(rearQuarterShape, 0.12);

    // Para-lama dianteiro (0.68 até +2.02)
    const frontFenderShape = new THREE.Shape();
    frontFenderShape.moveTo(0.68, 0.30);
    frontFenderShape.lineTo(0.89, 0.30);
    frontFenderShape.absarc(1.22, 0.30, 0.33, Math.PI, 0, true);
    frontFenderShape.lineTo(1.88, 0.31);
    frontFenderShape.quadraticCurveTo(2.04, 0.38, 2.02, 0.58);
    frontFenderShape.quadraticCurveTo(2.04, 0.68, 1.96, 0.73);
    frontFenderShape.bezierCurveTo(1.64, 0.79, 1.15, 0.82, 0.68, 0.835);
    frontFenderShape.lineTo(0.68, 0.30);
    const frontFenderGeo = extrudeSideProfile(frontFenderShape, 0.12);

    // Soleira baixa sob a porta (-0.26 até 0.68)
    const sillShape = new THREE.Shape();
    sillShape.moveTo(-0.26, 0.30);
    sillShape.lineTo(0.68, 0.30);
    sillShape.lineTo(0.68, 0.39);
    sillShape.lineTo(-0.26, 0.39);
    sillShape.closePath();
    const sillGeo = extrudeSideProfile(sillShape, 0.12);

    // Arco de teto + Colunas A e C contínuos (sem vão)
    const roofArchShape = new THREE.Shape();
    roofArchShape.moveTo(-1.35, 0.81);
    roofArchShape.quadraticCurveTo(-1.10, 1.18, -0.78, 1.28);
    roofArchShape.lineTo(0.28, 1.28);
    roofArchShape.quadraticCurveTo(0.56, 1.12, 0.70, 0.82);
    roofArchShape.lineTo(0.60, 0.82);
    roofArchShape.quadraticCurveTo(0.46, 1.07, 0.24, 1.21);
    roofArchShape.lineTo(-0.74, 1.21);
    roofArchShape.quadraticCurveTo(-1.00, 1.12, -1.20, 0.81);
    roofArchShape.closePath();
    const roofArchGeo = extrudeSideProfile(roofArchShape, 0.08);

    [-0.68, 0.68].forEach((sx) => {
      const rq = new THREE.Mesh(rearQuarterGeo, paintMat);
      rq.position.x = sx;
      rq.castShadow = true;
      rq.receiveShadow = true;
      car.add(rq);

      const ff = new THREE.Mesh(frontFenderGeo, paintMat);
      ff.position.x = sx;
      ff.castShadow = true;
      ff.receiveShadow = true;
      car.add(ff);

      const sill = new THREE.Mesh(sillGeo, paintMat);
      sill.position.x = sx;
      car.add(sill);

      // Colunas A/C e arco lateral do teto
      const arch = new THREE.Mesh(roofArchGeo, paintMat);
      arch.position.x = sx > 0 ? 0.62 : -0.62;
      car.add(arch);

      // Friso lateral cromado apenas nos para-lamas
      const trimRear = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 1.66), chromeMat);
      trimRear.position.set(sx > 0 ? 0.755 : -0.755, 0.64, -1.10);
      car.add(trimRear);

      const trimFront = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 1.26), chromeMat);
      trimFront.position.set(sx > 0 ? 0.755 : -0.755, 0.64, 1.32);
      car.add(trimFront);

      // Caixas de roda escuras
      [1.22, -1.24].forEach((wz) => {
        const well = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 18), darkTrimMat);
        well.rotation.z = Math.PI / 2;
        well.position.set(sx > 0 ? 0.56 : -0.56, 0.30, wz);
        car.add(well);
      });
    });

    // Teto central unindo perfeitamente os dois arcos laterais
    const roofPanelShape = new THREE.Shape();
    roofPanelShape.moveTo(-0.79, 1.22);
    roofPanelShape.lineTo(0.28, 1.22);
    roofPanelShape.lineTo(0.28, 1.295);
    roofPanelShape.lineTo(-0.79, 1.295);
    roofPanelShape.closePath();
    const roofPanelGeo = extrudeSideProfile(roofPanelShape, 1.24);
    const roofPanel = new THREE.Mesh(roofPanelGeo, paintMat);
    roofPanel.castShadow = true;
    car.add(roofPanel);

    // Assoalho, corta-fogo e painéis fechando frente/traseira
    const underbody = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.06, 3.86), carpetMat);
    underbody.position.set(0, 0.31, 0.0);
    car.add(underbody);

    const firewall = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.48, 0.06), darkTrimMat);
    firewall.position.set(0, 0.56, 0.68);
    car.add(firewall);

    const frontApron = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.36, 0.08), paintMat);
    frontApron.position.set(0, 0.49, 1.96);
    car.add(frontApron);

    const rearApron = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.40, 0.08), paintMat);
    rearApron.position.set(0, 0.51, -1.94);
    car.add(rearApron);

    // ==================== 2. CAPÔ CURVO ACOMPANHANDO A LATERAL + BIQUINHO ====================
    const hoodPivot = new THREE.Group();
    hoodPivot.position.set(0, 0.835, 0.68);
    car.add(hoodPivot);

    // Perfil lateral do capô em coordenadas locais (x = 0 na dobradiça -> x = 1.32 na frente)
    const hoodShape = new THREE.Shape();
    hoodShape.moveTo(0, 0);
    hoodShape.bezierCurveTo(0.47, -0.015, 0.96, -0.045, 1.29, -0.105);
    hoodShape.quadraticCurveTo(1.36, -0.125, 1.32, -0.155);
    hoodShape.lineTo(1.27, -0.145);
    hoodShape.bezierCurveTo(0.95, -0.085, 0.47, -0.055, 0, -0.04);
    hoodShape.closePath();

    const hoodGeo = extrudeSideProfile(hoodShape, 1.24);
    const hoodMesh = new THREE.Mesh(hoodGeo, paintMat);
    hoodMesh.castShadow = true;
    hoodPivot.add(hoodMesh);

    // Vinco central sutil do Tubarão 76 acompanhando a curvatura
    const centerCrease = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 1.24), paintMat);
    centerCrease.position.set(0, -0.042, 0.63);
    centerCrease.rotation.x = 0.082;
    hoodPivot.add(centerCrease);

    const hoodHit = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.14, 1.24), new THREE.MeshBasicMaterial({ visible: false }));
    hoodHit.position.set(0, -0.05, 0.64);
    hoodPivot.add(hoodHit);
    registerOpenable(hoodPivot, hoodHit, 'Abrir/Fechar Capô (Tubarão 76)', -0.95, 0);

    // ==================== 3. PORTA-MALAS CURVO ACOMPANHANDO A LATERAL ====================
    const trunkPivot = new THREE.Group();
    trunkPivot.position.set(0, 0.82, -1.26);
    car.add(trunkPivot);

    // Perfil local da tampa (x = 0 na dobradiça -> x = -0.70 na ponta traseira)
    const trunkShape = new THREE.Shape();
    trunkShape.moveTo(0, 0);
    trunkShape.lineTo(-0.09, -0.002);
    trunkShape.quadraticCurveTo(-0.52, -0.02, -0.70, -0.10);
    trunkShape.lineTo(-0.68, -0.13);
    trunkShape.quadraticCurveTo(-0.50, -0.055, -0.09, -0.038);
    trunkShape.lineTo(0, -0.035);
    trunkShape.closePath();

    const trunkGeo = extrudeSideProfile(trunkShape, 1.24);
    const trunkMesh = new THREE.Mesh(trunkGeo, paintMat);
    trunkMesh.castShadow = true;
    trunkPivot.add(trunkMesh);

    const trunkHit = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.14, 0.66), new THREE.MeshBasicMaterial({ visible: false }));
    trunkHit.position.set(0, -0.04, -0.34);
    trunkPivot.add(trunkHit);
    registerOpenable(trunkPivot, trunkHit, 'Abrir/Fechar Porta-Malas (Tubarão 76)', 0.95, 0);

    // ==================== 4. PARA-BRISA E VIGIA TRASEIRO ====================
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.56), glassMat);
    windshield.position.set(0, 1.045, 0.49);
    windshield.rotation.x = -0.74;
    car.add(windshield);

    const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.58), glassMat);
    rearGlass.position.set(0, 1.04, -1.03);
    rearGlass.rotation.x = 0.80;
    car.add(rearGlass);

    // ==================== 5. PORTAS (ABRINDO PARA FORA + VIDRO INCLINADO) ====================
    function createDoor(sideSign, label) {
      const pivot = new THREE.Group();
      pivot.position.set(sideSign * 0.70, 0.39, 0.68); // Dobradiça dianteira no vão exato
      car.add(pivot);

      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.94), paintMat);
      panel.position.set(0, 0.22, -0.47);
      pivot.add(panel);

      // Forro interno
      const card = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.38, 0.88), leatherMat);
      card.position.set(-sideSign * 0.03, 0.22, -0.47);
      pivot.add(card);

      // Friso lateral cromado na porta
      const doorTrim = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.92), chromeMat);
      doorTrim.position.set(sideSign * 0.035, 0.25, -0.47);
      pivot.add(doorTrim);

      // Vidro trapezoidal acompanhando a inclinação do para-brisa
      const winShape = new THREE.Shape();
      winShape.moveTo(-0.92, 0.44);
      winShape.lineTo(-0.02, 0.44);
      winShape.quadraticCurveTo(-0.16, 0.69, -0.34, 0.82);
      winShape.lineTo(-0.92, 0.82);
      winShape.closePath();

      const winGeo = new THREE.ExtrudeGeometry(winShape, { depth: 0.012, bevelEnabled: false });
      winGeo.translate(0, 0, -0.006);
      winGeo.rotateY(-Math.PI / 2);
      const winMesh = new THREE.Mesh(winGeo, glassMat);
      winMesh.position.set(0, 0, 0);
      pivot.add(winMesh);

      // Maçaneta cromada
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.022, 0.12), chromeMat);
      handle.position.set(sideSign * 0.035, 0.34, -0.78);
      pivot.add(handle);

      // Retrovisor redondo cromado
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 8), chromeMat);
      stem.rotation.z = sideSign > 0 ? -Math.PI / 3 : Math.PI / 3;
      stem.position.set(sideSign * 0.07, 0.49, -0.14);
      pivot.add(stem);

      const mirrorHead = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.024, 16), chromeMat);
      mirrorHead.rotation.x = Math.PI / 2;
      mirrorHead.position.set(sideSign * 0.11, 0.52, -0.14);
      pivot.add(mirrorHead);

      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.78, 0.92), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(0, 0.36, -0.47);
      pivot.add(hit);

      // Sinal corrigido para abrir SEMPRE para fora
      registerOpenable(pivot, hit, label, 0, sideSign > 0 ? -1.15 : 1.15);
    }

    createDoor(1, 'Abrir/Fechar Porta Esq. (Tubarão 76)');
    createDoor(-1, 'Abrir/Fechar Porta Dir. (Tubarão 76)');

    // ==================== 6. INTERIOR COMPLETO ====================
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.20, 0.34), leatherMat);
    dash.position.set(0, 0.77, 0.50);
    car.add(dash);

    const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.06), darkTrimMat);
    cluster.position.set(0.34, 0.80, 0.33);
    car.add(cluster);

    [0.24, 0.34, 0.44].forEach((dx) => {
      const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.015, 16), chromeMat);
      gauge.rotation.x = Math.PI / 2;
      gauge.position.set(dx, 0.80, 0.298);
      car.add(gauge);
    });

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

    const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.78), darkTrimMat);
    consoleBox.position.set(0, 0.41, 0.12);
    car.add(consoleBox);

    const shifter = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.24, 8), chromeMat);
    shifter.position.set(0, 0.58, 0.18);
    car.add(shifter);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 12), darkTrimMat);
    knob.position.set(0, 0.70, 0.18);
    car.add(knob);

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

    const rearCushion = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.12, 0.44), leatherMat);
    rearCushion.position.set(0, 0.44, -0.84);
    car.add(rearCushion);
    const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.44, 0.11), leatherMat);
    rearBack.position.set(0, 0.68, -1.04);
    rearBack.rotation.x = -0.18;
    car.add(rearBack);

    // ==================== 7. FRENTE "TUBARÃO" SEM AFUNDAR FAROL/GRADE ====================
    // Grade bipartida central mais limpa e para fora
    [-0.22, 0.22].forEach((gx) => {
      const grilleBorder = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.03), chromeMat);
      grilleBorder.position.set(gx, 0.55, 2.025);
      car.add(grilleBorder);

      const grilleInner = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.095, 0.036), darkTrimMat);
      grilleInner.position.set(gx, 0.55, 2.032);
      car.add(grilleInner);

      [-0.02, 0.02].forEach((gy) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.01, 0.04), chromeMat);
        bar.position.set(gx, 0.55 + gy, 2.036);
        car.add(bar);
      });
    });

    // Faróis redondos afastados da grade e destacados para fora
    [-0.56, 0.56].forEach((fx) => {
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.045, 24), darkTrimMat);
      housing.rotation.x = Math.PI / 2;
      housing.position.set(fx, 0.56, 2.025);
      car.add(housing);

      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.014, 12, 24), chromeMat);
      bezel.position.set(fx, 0.56, 2.052);
      car.add(bezel);

      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.096, 0.02, 24), headlightMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(fx, 0.56, 2.048);
      car.add(lens);

      const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.042, 0.035), amberMat);
      blinker.position.set(fx, 0.41, 2.045);
      car.add(blinker);
    });

    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.075, 0.11), chromeMat);
    frontBumper.position.set(0, 0.36, 2.11);
    car.add(frontBumper);
    [-0.36, 0.36].forEach((bx) => {
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.05), rubberMat);
      guard.position.set(bx, 0.36, 2.17);
      car.add(guard);
    });

    // ==================== 8. TRASEIRA CLÁSSICA 1976 ====================
    [-0.49, 0.49].forEach((tx) => {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.035), chromeMat);
      bezel.position.set(tx, 0.59, -1.995);
      car.add(bezel);

      const redLens = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.04), tailRedMat);
      redLens.position.set(tx + (tx > 0 ? -0.04 : 0.04), 0.59, -2.00);
      car.add(redLens);

      const amberLens = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.04), amberMat);
      amberLens.position.set(tx + (tx > 0 ? 0.13 : -0.13), 0.59, -2.00);
      car.add(amberLens);
    });

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.02), chromeMat);
    plate.position.set(0, 0.55, -1.99);
    car.add(plate);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.075, 0.11), chromeMat);
    rearBumper.position.set(0, 0.36, -2.06);
    car.add(rearBumper);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 12), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-0.46, 0.25, -2.04);
    car.add(exhaust);

    // ==================== 9. RODÃO DE ÉPOCA ====================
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

    // ==================== SEGUNDO CARRO: BARÃO 76 (TETO BAIXO) ====================
    // Clona o Barão 76 da garagem e coloca ao lado para comparar com o teto normal
    const sourceCar = G.carGroup || (G.parts && G.parts.car && G.parts.car.group) || null;
    if (sourceCar && !G.baraoTetoBaixoGroup) {
      const baraoClone = sourceCar.clone(true);
      baraoClone.name = 'Barao76_TetoBaixo_Teste';
      baraoClone.position.set(POS_X + 3.0, 0, POS_Z);
      baraoClone.rotation.y = Math.PI * 0.18;

      // Abaixa o teto (1.62 -> 1.40), encurta colunas (0.94 -> 0.72) e vidros
      const ROOF_DROP = 0.22;
      const NEW_SCALE_Y = (0.94 - ROOF_DROP) / 0.94; // ~0.766

      baraoClone.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry) return;
        const params = obj.geometry.parameters || {};
        const p = obj.position;

        // 1. Teto principal (y ~ 1.62, largura 1.16, prof 1.24)
        if (Math.abs(p.y - 1.62) < 0.04 && params.width && Math.abs(params.width - 1.16) < 0.05) {
          p.y -= ROOF_DROP;
        }
        // 2. As 6 colunas (altura 0.94, centro y ~ 1.18)
        else if (Math.abs(p.y - 1.18) < 0.04 && params.height && Math.abs(params.height - 0.94) < 0.05) {
          obj.scale.y *= NEW_SCALE_Y;
          p.y -= ROOF_DROP / 2;
        }
        // 3. Para-brisa e vigia traseiro (PlaneGeometry 1.26 x 0.94)
        else if (Math.abs(p.y - 1.18) < 0.04 && obj.geometry.type === 'PlaneGeometry' && Math.abs((params.height || 0) - 0.94) < 0.05) {
          obj.scale.y *= NEW_SCALE_Y;
          p.y -= ROOF_DROP / 2;
        }
        // 4. Aletas de ventilação da coluna C (y entre 1.00 e 1.25)
        else if (p.y >= 1.00 && p.y <= 1.26 && p.z < -0.80 && Math.abs(p.x) > 0.55) {
          p.y -= ROOF_DROP * 0.45;
        }
        // 5. Moldura superior das portas (topBar em y ~ 0.88 local)
        else if (Math.abs(p.y - 0.88) < 0.04 && params.depth && Math.abs(params.depth - 0.62) < 0.05) {
          p.y -= ROOF_DROP * 0.85;
        }
        // 6. Postes da janela da porta (postF 0.92 e postR 0.88)
        else if (Math.abs(p.y - 0.44) < 0.04 && params.height && params.height >= 0.84 && params.height <= 0.96) {
          obj.scale.y *= NEW_SCALE_Y;
          p.y -= ROOF_DROP * 0.42;
        }
      });

      G.scene.add(baraoClone);
      G.baraoTetoBaixoGroup = baraoClone;
    }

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
