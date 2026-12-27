window.GameMoto = (function () {
  const G = window.Game;
  let dashState = null;
  let keyHitMesh = null;
  let seatHitMesh = null;
  let tankHitMesh = null;
  let keyVisualGroup = null;

  function ensureState() {
    if (!G) return;
    if (typeof G.motoFuel !== 'number') G.motoFuel = 100;
    if (typeof G.motoOdometer !== 'number') G.motoOdometer = 0;
    if (typeof G.motoWheelieAngle !== 'number') G.motoWheelieAngle = 0;
    if (typeof G.motoWheelieHold !== 'number') G.motoWheelieHold = 0;
    if (typeof G.motoRpm !== 'number') G.motoRpm = 1150;
    if (typeof G.motoIgnition !== 'boolean') G.motoIgnition = true;
  }

  function registerInteractable(mesh, userData) {
    if (!mesh || !G) return;
    mesh.userData = Object.assign({}, mesh.userData || {}, userData);
    if (Array.isArray(G.interactables) && !G.interactables.includes(mesh)) {
      G.interactables.push(mesh);
    }
  }

  // ==================== PAINEL TITAN 99 + CHAVE 3D + ZONAS DE BANCO E TANQUE ====================
  function ensureTitanDashboard() {
    if (!G || !G.motoGroup || typeof THREE === 'undefined') return;
    const dashParentCheck = G.motoGroup.getObjectByName('motoca_steer_pivot') || G.motoGroup;
    if (dashState && dashState.parent === dashParentCheck && dashState.group && dashState.group.parent === dashParentCheck) {
      syncMotoKeyVisual();
      return;
    }

    const dashParent = G.motoGroup.getObjectByName('motoca_steer_pivot') || G.motoGroup;
    const existingDash = dashParent.getObjectByName('titan99_dashboard') || G.motoGroup.getObjectByName('titan99_dashboard');
    if (existingDash && existingDash.parent) existingDash.parent.remove(existingDash);
    const existingKey = G.motoGroup.getObjectByName('titan99_ignition_key');
    if (existingKey) G.motoGroup.remove(existingKey);
    const existingSeatZone = G.motoGroup.getObjectByName('titan99_seat_zone');
    if (existingSeatZone) G.motoGroup.remove(existingSeatZone);
    const existingTankZone = G.motoGroup.getObjectByName('titan99_tank_zone');
    if (existingTankZone) G.motoGroup.remove(existingTankZone);

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;

    const dashGroup = new THREE.Group();
    dashGroup.name = 'titan99_dashboard';
    // Preso direto no pivô do guidão (motoca_steer_pivot em z: 0.43) mantendo a inclinação para o piloto
    dashGroup.position.set(0, 1.03, dashParent === G.motoGroup ? 0.42 : -0.01);
    dashGroup.rotation.x = 0.42;
    dashGroup.rotation.y = 0;

    // Suporte metálico ligando o painel ao guidão
    const bracketMat = new THREE.MeshLambertMaterial({ color: 0x1f2937 });
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.05), bracketMat);
    bracket.position.set(0, -0.055, 0.01);
    dashGroup.add(bracket);

    // Carcaça preta fosca estilo CG Titan 99
    const housingMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.125, 0.045), housingMat);
    dashGroup.add(housing);

    // Moldura cinza ao redor do visor
    const bezelMat = new THREE.MeshLambertMaterial({ color: 0x374151 });
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.228, 0.114, 0.008), bezelMat);
    bezel.position.z = -0.023;
    dashGroup.add(bezel);

    // Visor iluminado voltado para -Z (em direção ao piloto)
    const faceMat = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.216, 0.104), faceMat);
    face.rotation.y = Math.PI;
    face.position.z = -0.028;
    dashGroup.add(face);

    dashParent.add(dashGroup);
    dashState = {
      parent: dashParent,
      group: dashGroup,
      canvas,
      ctx,
      texture,
      lastDraw: 0
    };

    // Chave de ignição 3D logo abaixo do painel, na mesa do guidão
    keyVisualGroup = new THREE.Group();
    keyVisualGroup.name = 'titan99_ignition_key';
    keyVisualGroup.position.set(0, 0.96, 0.36);

    const lockCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.03, 14),
      new THREE.MeshLambertMaterial({ color: 0x1f2937 })
    );
    keyVisualGroup.add(lockCyl);

    const keyPivot = new THREE.Group();
    keyPivot.name = 'titan99_key_pivot';
    keyPivot.position.y = 0.015;

    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.028, 0.014),
      new THREE.MeshLambertMaterial({ color: 0xd1d5db })
    );
    blade.position.y = 0.014;
    keyPivot.add(blade);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.022, 0.012),
      new THREE.MeshLambertMaterial({ color: 0x111827 })
    );
    head.position.y = 0.034;
    keyPivot.add(head);

    keyVisualGroup.add(keyPivot);
    G.motoGroup.add(keyVisualGroup);

    

    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    // Hitbox da chave de ignição alinhada com a nova posição
    keyHitMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), hitMat);
    keyHitMesh.position.set(0, 0.98, 0.36);
    registerInteractable(keyHitMesh, {
      action: 'toggleMotoIgnition',
      label: 'Chave da Motoca 99',
      devLabel: 'Chave Motoca 99'
    });
    G.motoGroup.add(keyHitMesh);

    // Hitbox exclusiva do BANCO para montar na moto
    seatHitMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.68), hitMat);
    seatHitMesh.position.set(0, 0.84, -0.26);
    registerInteractable(seatHitMesh, {
      action: 'titanMoto',
      label: 'Montar na Motoca 99',
      devLabel: 'Banco Motoca 99'
    });
    G.motoGroup.add(seatHitMesh);

    // Hitbox do TANQUE para abastecer a moto
    tankHitMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.42), hitMat);
    tankHitMesh.position.set(0, 0.90, 0.12);
    registerInteractable(tankHitMesh, {
      action: 'refuelMoto',
      label: 'Tanque da Motoca 99',
      devLabel: 'Tanque Motoca 99'
    });
    G.motoGroup.add(tankHitMesh);

    // Bujão de enchimento de óleo (em pé na parte de cima do lado do escapamento)
    const oilFillCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.020, 0.020, 0.028, 12),
      new THREE.MeshLambertMaterial({ color: 0xf59e0b })
    );
    oilFillCap.rotation.set(0, 0, 0);
    oilFillCap.position.set(-0.115, 0.445, -0.04);
    registerInteractable(oilFillCap, {
      action: 'fillMotoOil',
      label: 'Completar Óleo da Motoca 99',
      devLabel: 'Bujão Óleo Motoca 99'
    });
    G.motoGroup.add(oilFillCap);

    // Parafuso de dreno realista (sextavado + arruela) no canto inferior esquerdo do motor
    const drainBoltGroup = new THREE.Group();
    drainBoltGroup.name = 'motoca_drain_bolt';
    drainBoltGroup.position.set(0.112, 0.295, 0.135);

    const drainWasher = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.006, 12),
      new THREE.MeshLambertMaterial({ color: 0x9ca3af })
    );
    drainWasher.rotation.z = Math.PI / 2;
    drainBoltGroup.add(drainWasher);

    const drainHexHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.022, 6),
      new THREE.MeshLambertMaterial({ color: 0xea580c })
    );
    drainHexHead.rotation.z = Math.PI / 2;
    drainHexHead.position.x = 0.014;
    drainBoltGroup.add(drainHexHead);

    G.motoGroup.add(drainBoltGroup);

    // Hitbox invisível maior para não conflitar com a hitbox do banco da moto
    const drainHitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.12, 0.12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    drainHitMesh.position.set(0.135, 0.295, 0.135);
    registerInteractable(drainHitMesh, {
      action: 'drainMotoOil',
      label: 'Drenar Óleo da Motoca 99',
      devLabel: 'Dreno Óleo Motoca 99'
    });
    G.motoGroup.add(drainHitMesh);

    // Retrovisores 3D realistas da Motoca 99 (presos no pivô do guidão motoca_steer_pivot)
    const mirrorsParent = G.motoGroup.getObjectByName('motoca_steer_pivot') || G.motoGroup;
    const oldMirrors = mirrorsParent.getObjectByName('titan99_mirrors') || G.motoGroup.getObjectByName('titan99_mirrors');
    if (oldMirrors && oldMirrors.parent) oldMirrors.parent.remove(oldMirrors);
    const motoMirrorsGroup = new THREE.Group();
    motoMirrorsGroup.name = 'titan99_mirrors';
    const mStemMat = new THREE.MeshLambertMaterial({ color: 0x1f2937 });
    const mHouseMat = new THREE.MeshLambertMaterial({ color: 0x111827 });

    if (!Array.isArray(G.vehicleMirrors)) G.vehicleMirrors = [];
    G.vehicleMirrors = G.vehicleMirrors.filter(m => m.id !== 'motoca99_left' && m.id !== 'motoca99_right');

    [1, -1].forEach((sideSign) => {
      const mGroup = new THREE.Group();
      // Base emendada diretamente no manicoto do guidão (compensando motoca_steer_pivot em z: 0.43)
      mGroup.position.set(sideSign * 0.225, 1.00, mirrorsParent === G.motoGroup ? 0.42 : -0.01);

      // Porca/rosca de fixação na base do retrovisor
      const baseNut = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.026, 6), mStemMat);
      baseNut.position.set(0, 0.018, 0);
      mGroup.add(baseNut);

      // Haste inclinada subindo do guidão até a carcaça do espelho
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.20, 6), mStemMat);
      stem.position.set(sideSign * 0.052, 0.11, -0.004);
      stem.rotation.z = sideSign * -0.50;
      mGroup.add(stem);

      const house = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.082, 0.022), mHouseMat);
      house.position.set(sideSign * 0.115, 0.195, -0.01);
      mGroup.add(house);

      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(0.112, 0.064),
        new THREE.MeshBasicMaterial({ color: 0x94a3b8 })
      );
      glass.rotation.y = Math.PI;
      glass.position.set(sideSign * 0.115, 0.195, -0.022);
      mGroup.add(glass);

      motoMirrorsGroup.add(mGroup);

      G.vehicleMirrors.push({
        id: sideSign > 0 ? 'motoca99_left' : 'motoca99_right',
        vehicle: 'moto',
        group: G.motoGroup,
        mesh: glass,
        slot: sideSign > 0 ? 'L' : 'R',
        targetLocal: [sideSign * 1.6, 1.15, -14]
      });
    });
    mirrorsParent.add(motoMirrorsGroup);

    // Placa Mercosul 3D traseira da Motoca 99 (aparece após emplacar no DETRAN)
    const oldMotoPlate = G.motoGroup.getObjectByName('motoca99_plate');
    if (oldMotoPlate) G.motoGroup.remove(oldMotoPlate);

    const mpCanvas = document.createElement('canvas');
    mpCanvas.width = 256;
    mpCanvas.height = 224;
    const mpCtx = mpCanvas.getContext('2d');
    const mpTex = new THREE.CanvasTexture(mpCanvas);
    const mpMat = new THREE.MeshBasicMaterial({ map: mpTex, side: THREE.DoubleSide });

    const motoPlateMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.012), mpMat);
    motoPlateMesh.name = 'motoca99_plate';
    // Encaixada na face externa do suporte traseiro, sem atravessar a rabeta
    motoPlateMesh.position.set(0, 0.69, -0.875);
    motoPlateMesh.rotation.x = 0.42;
    motoPlateMesh.rotation.y = Math.PI;
    motoPlateMesh.visible = false;
    G.motoGroup.add(motoPlateMesh);

    G.updateMotoPlateVisual = function (text, visible) {
      const show = !!visible;
      motoPlateMesh.visible = show;
      if (!show) return;
      const clean = String(text || 'ABC1D23').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
      const topLine = clean.slice(0, 3);
      const botLine = clean.slice(3, 7);
      mpCtx.fillStyle = '#f8fafc';
      mpCtx.fillRect(0, 0, 256, 224);
      mpCtx.fillStyle = '#1d4ed8';
      mpCtx.fillRect(0, 0, 256, 44);
      mpCtx.fillStyle = '#ffffff';
      mpCtx.font = 'bold 26px sans-serif';
      mpCtx.textAlign = 'center';
      mpCtx.fillText('BRASIL', 128, 32);
      mpCtx.fillStyle = '#0f172a';
      mpCtx.font = 'bold 76px monospace';
      mpCtx.fillText(topLine, 128, 122);
      mpCtx.fillText(botLine, 128, 196);
      mpCtx.strokeStyle = '#0f172a';
      mpCtx.lineWidth = 8;
      mpCtx.strokeRect(4, 4, 248, 216);
      mpTex.needsUpdate = true;
    };

    if (G.vehiclesDoc && G.vehiclesDoc.motoca99) {
      G.updateMotoPlateVisual(G.vehiclesDoc.motoca99.plateText, G.vehiclesDoc.motoca99.plated);
    }

    // Jato de óleo escorrendo do bujão de dreno da moto
    const motoOilStream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.011, 0.28, 8),
      new THREE.MeshBasicMaterial({ color: 0x1c1917 })
    );
    motoOilStream.name = 'motoca_oil_stream';
    motoOilStream.position.set(0.112, 0.155, 0.135);
    motoOilStream.visible = false;
    G.motoGroup.add(motoOilStream);

    if (typeof G.motoOil !== 'number') G.motoOil = 100;
    if (typeof G.motoOilDraining !== 'boolean') G.motoOilDraining = false;
    if (typeof G.motoNextOilKm !== 'number') {
      G.motoNextOilKm = Math.floor((G.motoOdometer || 0) / 1000) * 1000 + 1000;
    }

    syncMotoKeyVisual();
  }

  function drainMotoOil() {
    if (!G || !G.motoGroup) return;
    if ((G.motoOil || 0) <= 0) {
      G.motoOilDraining = false;
      return;
    }
    G.motoOilDraining = !G.motoOilDraining;
  }

  function fillMotoOil() {
    if (!G || !G.motoGroup) return;
    G.motoOilDraining = false;
    G.motoOil = 100;
    const baseOdo = Number((G.motoOdometer || 0).toFixed(1));
    G.motoNextOilKm = Number((baseOdo + 1000).toFixed(1));
  }

  function syncMotoKeyVisual() {
    if (!keyVisualGroup) return;
    const pivot = keyVisualGroup.getObjectByName('titan99_key_pivot');
    if (!pivot) return;
    pivot.rotation.y = (G && G.motoIgnition !== false) ? 0.55 : -0.45;
  }

  function toggleMotoIgnition() {
    ensureState();
    const turningOn = !G.motoIgnition;
    G.motoIgnition = turningOn;
    syncMotoKeyVisual();

    if (window.GameAudio && typeof window.GameAudio.init === 'function') {
      window.GameAudio.init();
    }
    if (turningOn) {
      if ((G.motoFuel || 0) > 0 && window.GameAudio && typeof window.GameAudio.playStarter === 'function') {
        window.GameAudio.playStarter();
      } else if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(560, 0.08);
      }
    } else {
      G.motoSpeed = 0;
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(260, 0.09);
      }
    }
    return G.motoIgnition;
  }

  function drawTitanDashboard(speedKmh, fuelPct, odoKm, isNeutral) {
    if (!dashState) return;
    const now = performance.now();
    if (now - dashState.lastDraw < 65) return;
    dashState.lastDraw = now;

    const { ctx, canvas, texture } = dashState;
    const w = canvas.width;
    const h = canvas.height;
    const powered = !!(G && G.motoIgnition !== false);

    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = powered ? '#0b1120' : '#05070d';
    ctx.fillRect(0, 0, w, h);

    // --- MOSTRADOR ESQUERDO: VELOCÍMETRO (0 a 140 km/h) ---
    const cx1 = 155;
    const cy1 = 132;
    const r1 = 104;

    ctx.beginPath();
    ctx.arc(cx1, cy1, r1, 0, Math.PI * 2);
    ctx.fillStyle = powered ? '#111827' : '#090d16';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = powered ? '#64748b' : '#27303f';
    ctx.stroke();

    const startAng = Math.PI * 0.78;
    const endAng = Math.PI * 2.22;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let v = 0; v <= 140; v += 20) {
      const t = v / 140;
      const ang = startAng + t * (endAng - startAng);
      const x1 = cx1 + Math.cos(ang) * (r1 - 12);
      const y1 = cy1 + Math.sin(ang) * (r1 - 12);
      const x2 = cx1 + Math.cos(ang) * (r1 - 4);
      const y2 = cy1 + Math.sin(ang) * (r1 - 4);

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = powered ? (v >= 100 ? '#ef4444' : '#f8fafc') : '#334155';
      ctx.stroke();

      const tx = cx1 + Math.cos(ang) * (r1 - 28);
      const ty = cy1 + Math.sin(ang) * (r1 - 28);
      ctx.fillStyle = powered ? (v >= 100 ? '#fca5a5' : '#f8fafc') : '#475569';
      ctx.fillText(String(v), tx, ty);
    }

    ctx.fillStyle = powered ? '#94a3b8' : '#334155';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('TITAN 99', cx1, cy1 - 34);
    ctx.fillText('km/h', cx1, cy1 + 58);

    const odoStr = Math.min(9999.9, Math.max(0, odoKm)).toFixed(1).padStart(6, '0');
    ctx.fillStyle = '#020617';
    ctx.fillRect(cx1 - 44, cy1 + 18, 88, 22);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx1 - 44, cy1 + 18, 88, 22);
    ctx.fillStyle = powered ? '#facc15' : '#475569';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(odoStr, cx1, cy1 + 30);

    const clampedSpd = powered ? Math.min(140, Math.max(0, speedKmh)) : 0;
    const needleAng = startAng + (clampedSpd / 140) * (endAng - startAng);
    ctx.beginPath();
    ctx.moveTo(cx1 - Math.cos(needleAng) * 14, cy1 - Math.sin(needleAng) * 14);
    ctx.lineTo(cx1 + Math.cos(needleAng) * (r1 - 14), cy1 + Math.sin(needleAng) * (r1 - 14));
    ctx.lineWidth = 4;
    ctx.strokeStyle = powered ? '#f97316' : '#7c2d12';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx1, cy1, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#334155';
    ctx.fill();

    // --- MOSTRADOR DIREITO: COMBUSTÍVEL + LUZES ESPIA ---
    const cx2 = 375;
    const cy2 = 152;
    const r2 = 76;

    ctx.beginPath();
    ctx.arc(cx2, cy2, r2, 0, Math.PI * 2);
    ctx.fillStyle = powered ? '#111827' : '#090d16';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = powered ? '#64748b' : '#27303f';
    ctx.stroke();

    const fStart = Math.PI * 1.15;
    const fEnd = Math.PI * 1.85;
    ctx.beginPath();
    ctx.arc(cx2, cy2, r2 - 14, fStart, fEnd);
    ctx.lineWidth = 5;
    ctx.strokeStyle = powered ? '#cbd5e1' : '#334155';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx2, cy2, r2 - 14, fStart, fStart + (fEnd - fStart) * 0.22);
    ctx.lineWidth = 6;
    ctx.strokeStyle = powered ? '#ef4444' : '#7f1d1d';
    ctx.stroke();

    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = powered ? '#ef4444' : '#7f1d1d';
    ctx.fillText('E', cx2 - 44, cy2 - 14);
    ctx.fillStyle = powered ? '#4ade80' : '#14532d';
    ctx.fillText('F', cx2 + 44, cy2 - 14);
    ctx.fillStyle = powered ? '#cbd5e1' : '#475569';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('⛽ ' + Math.round(fuelPct) + '%', cx2, cy2 + 28);

    const fuelNorm = powered ? Math.min(1, Math.max(0, fuelPct / 100)) : 0;
    const fAng = fStart + fuelNorm * (fEnd - fStart);
    ctx.beginPath();
    ctx.moveTo(cx2, cy2 + 6);
    ctx.lineTo(cx2 + Math.cos(fAng) * (r2 - 16), cy2 + Math.sin(fAng) * (r2 - 16));
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = powered ? '#f97316' : '#7c2d12';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx2, cy2 + 6, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#334155';
    ctx.fill();

    ctx.fillStyle = powered && isNeutral ? '#22c55e' : '#14532d';
    ctx.fillRect(318, 22, 46, 30);
    ctx.fillStyle = powered ? '#ffffff' : '#64748b';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('N', 341, 38);

    const hlOn = powered && !!G.motoHeadlights;
    ctx.fillStyle = hlOn ? '#3b82f6' : (powered ? '#1e3a8a' : '#0f172a');
    ctx.fillRect(384, 22, 46, 30);
    ctx.fillStyle = hlOn ? '#ffffff' : '#64748b';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('≡D', 407, 38);

    texture.needsUpdate = true;
  }

  function update(dt) {
    if (!G || !G.motoGroup) return;
    ensureState();
    ensureTitanDashboard();
    syncMotoKeyVisual();

    const ridingMoto = G.mode === 'moto' || (G.mode === 'drive' && G.activeVehicle === 'moto');
    const speedKmh = Math.abs(G.motoSpeed || 0) * 3.6;

    // Pezinho recolhe ao montar na moto e desce somente quando o piloto desce
    const kickPivot = G.motoGroup.getObjectByName('motoca_kickstand_pivot');
    if (kickPivot) {
      const targetRotX = ridingMoto ? 1.48 : 0.0;
      kickPivot.rotation.x += (targetRotX - kickPivot.rotation.x) * Math.min(1, dt * 8);
    }

    // Sistema de dreno de óleo com detecção da bacia coletora (oilDrainPan)
    const oilStream = G.motoGroup.getObjectByName('motoca_oil_stream');
    if (G.motoOilDraining && (G.motoOil || 0) > 0) {
      G.motoOil = Math.max(0, (G.motoOil || 0) - dt * 28);
      if (oilStream) oilStream.visible = true;

      const panMesh = G.fluidMeshes && G.fluidMeshes.oilDrainPan;
      if (panMesh && typeof THREE !== 'undefined') {
        G.motoGroup.updateMatrixWorld(true);
        const drainWorld = new THREE.Vector3(0.112, 0.295, 0.135).applyMatrix4(G.motoGroup.matrixWorld);
        const distToPan = Math.hypot(panMesh.position.x - drainWorld.x, panMesh.position.z - drainWorld.z);
        if (distToPan < 0.75 && G.usedOilPanLiquidMesh) {
          G.usedOilPanLiquidMesh.visible = true;
          G.usedOilPanFull = true;
        }
      }

      if (G.motoOil <= 0) {
        G.motoOilDraining = false;
        if (oilStream) oilStream.visible = false;
      }
    } else if (oilStream) {
      oilStream.visible = false;
    }

    drawTitanDashboard(speedKmh, G.motoFuel, G.motoOdometer, Math.abs(G.motoSpeed || 0) < 0.25);

    // Farol 3D funcional da Motoca 99
    if (typeof THREE !== 'undefined') {
      let motoBeam = G.motoGroup.getObjectByName('motoca_headlight_beam');
      if (!motoBeam) {
        motoBeam = new THREE.SpotLight(0xfffbeb, 0, 32, Math.PI / 5.5, 0.55, 1.2);
        motoBeam.name = 'motoca_headlight_beam';
        motoBeam.position.set(0, 0.88, 0.72);
        const beamTarget = new THREE.Object3D();
        beamTarget.name = 'motoca_headlight_target';
        beamTarget.position.set(0, 0.15, 10.5);
        G.motoGroup.add(beamTarget);
        motoBeam.target = beamTarget;
        G.motoGroup.add(motoBeam);
      }
      const beamOn = !!G.motoHeadlights && G.motoIgnition !== false;
      motoBeam.intensity = beamOn ? 3.2 : 0;
      motoBeam.visible = beamOn;
    }

    if (!ridingMoto) {
      G.motoWheelieHold = 0;
      return;
    }

    const distMeters = Math.abs(G.motoSpeed || 0) * dt;
    if (distMeters > 0) {
      G.motoOdometer += distMeters / 1000;
      if (G.motoFuel > 0) {
        G.motoFuel = Math.max(0, G.motoFuel - (distMeters / 1000) * 0.65);
      }
    }

    const grauAllowed = speedKmh <= 80;
    const grauBtn = document.getElementById('btn-grau');
    if (grauBtn) {
      grauBtn.classList.toggle('hidden', !grauAllowed);
    }
    if (!grauAllowed && G.input) {
      G.input.wheelie = false;
      G.input.grau = false;
    }
  }

  function syncTelemetry() {
    if (!G) return;
    ensureState();

    const speedEl = document.getElementById('telem-speed');
    const gearEl = document.getElementById('telem-gear');
    const rpmEl = document.getElementById('telem-rpm');
    const fuelEl = document.getElementById('telem-fuel');
    const tempEl = document.getElementById('telem-temp');
    const oilEl = document.getElementById('telem-oil');
    const battEl = document.getElementById('telem-batt');
    const odoEl = document.getElementById('telem-odo');

    const powered = G.motoIgnition !== false && (G.motoFuel || 0) > 0;
    const speedKmh = Math.round(Math.abs(G.motoSpeed || 0) * 3.6);
    if (speedEl) speedEl.textContent = speedKmh + ' km/h';
    if (gearEl) gearEl.textContent = powered ? 'M' : 'OFF';
    if (rpmEl) rpmEl.textContent = (powered ? Math.round(G.motoRpm || (1150 + speedKmh * 65)) : 0) + ' RPM';

    if (fuelEl) {
      if (fuelEl.parentElement) fuelEl.parentElement.classList.remove('hidden');
      fuelEl.textContent = Math.round(G.motoFuel) + '%';
    }
    if (odoEl) {
      if (odoEl.parentElement) odoEl.parentElement.classList.remove('hidden');
      odoEl.textContent = (G.motoOdometer || 0).toFixed(1) + ' km';
    }
    if (oilEl) {
      if (oilEl.parentElement) oilEl.parentElement.classList.remove('hidden');
      const mOil = typeof G.motoOil === 'number' ? Math.round(G.motoOil) : 100;
      oilEl.textContent = mOil <= 15 ? `⚠️ ${mOil}%` : `${mOil}%`;
    }
    [tempEl, battEl].forEach((el) => {
      if (el && el.parentElement) el.parentElement.classList.add('hidden');
    });
  }

  function restoreCarTelemetry() {
    ['telem-temp', 'telem-oil', 'telem-batt'].forEach((id) => {
      const el = document.getElementById(id);
      if (el && el.parentElement) el.parentElement.classList.remove('hidden');
    });
  }

  return {
    ensureTitanDashboard,
    toggleMotoIgnition,
    syncMotoKeyVisual,
    drainMotoOil,
    fillMotoOil,
    update,
    syncTelemetry,
    restoreCarTelemetry
  };
})();
