window.GameCharacter = (function () {
  const DEFAULT_CONFIG = {
    gender: 'male',
    hairStyle: 'short',
    outfit: 'pants',
    skin: 0xf1c27d,
    hair: 0x3b2a1e,
    shirt: 0x3b82f6,
    pants: 0x334155,
    shoes: 0x6b4423
  };

  function getConfig() {
    const G = window.Game;
    if (!G) return Object.assign({}, DEFAULT_CONFIG);
    if (!G.characterConfig || typeof G.characterConfig !== 'object') {
      G.characterConfig = Object.assign({}, DEFAULT_CONFIG);
    }
    return G.characterConfig;
  }

  function makeMat(color) {
    return new THREE.MeshLambertMaterial({ color, flatShading: true });
  }

  function buildMesh(cfg) {
    const c = cfg || getConfig();
    const root = new THREE.Group();
    root.name = 'PlayerCharacterLowPoly';

    const skinMat = makeMat(c.skin);
    const hairMat = makeMat(c.hair);
    const shirtMat = makeMat(c.shirt);
    const pantsMat = makeMat(c.pants);
    const shoeMat = makeMat(c.shoes);
    const whiteMat = makeMat(0xf1f5f9);
    const darkMat = makeMat(0x1e293b);

    // Quadril / base do tronco
    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.22), pantsMat);
    hips.position.y = 0.88;
    root.add(hips);

    // Tronco (camiseta)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.24), shirtMat);
    torso.position.y = 1.18;
    root.add(torso);

    // Pescoço
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.14), skinMat);
    neck.position.y = 1.44;
    root.add(neck);

    // Cabeça
    const head = new THREE.Group();
    head.position.y = 1.62;
    root.add(head);

    const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.30, 0.28), skinMat);
    head.add(headBox);

    // Cabelo low-poly base + penteados trocáveis
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, 0.30), hairMat);
    hairTop.position.set(0, 0.14, -0.01);
    head.add(hairTop);

    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.08), hairMat);
    hairBack.position.set(0, 0.04, -0.12);
    head.add(hairBack);

    const hairLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.16), hairMat);
    hairLeft.position.set(-0.15, 0.06, -0.04);
    head.add(hairLeft);

    const hairRight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.16), hairMat);
    hairRight.position.set(0.15, 0.06, -0.04);
    head.add(hairRight);

    // Penteado: Topete (masculino)
    const hairQuiff = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.14), hairMat);
    hairQuiff.position.set(0, 0.20, 0.08);
    hairQuiff.rotation.x = -0.2;
    head.add(hairQuiff);

    // Penteado: Longo (feminino)
    const hairLongGroup = new THREE.Group();
    const longBack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.09), hairMat);
    longBack.position.set(0, -0.14, -0.12);
    hairLongGroup.add(longBack);
    [-0.155, 0.155].forEach((lx) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.30, 0.14), hairMat);
      side.position.set(lx, -0.08, -0.02);
      hairLongGroup.add(side);
    });
    head.add(hairLongGroup);

    // Penteado: Rabo de cavalo (feminino)
    const hairPonytail = new THREE.Group();
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.32, 0.11), hairMat);
    tail.position.set(0, -0.06, -0.20);
    tail.rotation.x = 0.28;
    hairPonytail.add(tail);
    head.add(hairPonytail);

    // Penteado: Coque (feminino)
    const hairBun = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.15), hairMat);
    hairBun.position.set(0, 0.12, -0.18);
    head.add(hairBun);

    // Olhos e sobrancelhas
    [-0.075, 0.075].forEach((ex) => {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.022, 0.02), hairMat);
      brow.position.set(ex, 0.05, 0.142);
      head.add(brow);

      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.042, 0.02), darkMat);
      eye.position.set(ex, 0.012, 0.142);
      head.add(eye);
    });

    // Nariz e sorriso discreto
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.04), skinMat);
    nose.position.set(0, -0.015, 0.15);
    head.add(nose);

    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.016, 0.02), darkMat);
    mouth.position.set(0, -0.085, 0.142);
    head.add(mouth);

    // Braços articulados
    function makeArm(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.28, 1.36, 0);

      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.20, 0.15), shirtMat);
      sleeve.position.y = -0.08;
      pivot.add(sleeve);

      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.11), skinMat);
      forearm.position.y = -0.32;
      pivot.add(forearm);

      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.10), skinMat);
      hand.position.y = -0.52;
      pivot.add(hand);

      // Relógio no pulso esquerdo
      if (side < 0) {
        const watch = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.04, 0.125), darkMat);
        watch.position.y = -0.44;
        pivot.add(watch);
      }

      root.add(pivot);
      return pivot;
    }

    const armL = makeArm(-1);
    const armR = makeArm(1);

    // Pernas articuladas com joelho (coxa + canela + tênis marrom c/ sola branca)
    function makeLeg(side) {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(side * 0.11, 0.84, 0);

      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.17), pantsMat);
      thigh.position.y = -0.17;
      hipPivot.add(thigh);

      // Bolso cargo lateral na coxa
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.11), pantsMat);
      pocket.position.set(side * 0.085, -0.22, 0);
      hipPivot.add(pocket);

      // Pivô do joelho
      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.34, 0);
      hipPivot.add(kneePivot);

      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.34, 0.16), pantsMat);
      shin.position.y = -0.17;
      kneePivot.add(shin);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.10, 0.25), shoeMat);
      shoe.position.set(0, -0.39, 0.045);
      kneePivot.add(shoe);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.03, 0.255), whiteMat);
      sole.position.set(0, -0.45, 0.045);
      kneePivot.add(sole);

      root.add(hipPivot);
      return { hip: hipPivot, knee: kneePivot };
    }

    const legLObj = makeLeg(-1);
    const legRObj = makeLeg(1);

    // Saia / Vestido opcional (usa a cor da camiseta no modo vestido)
    const dressSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.30, 0.26), shirtMat);
    dressSkirt.position.set(0, 0.78, 0);
    root.add(dressSkirt);

    root.userData = {
      hips,
      torso,
      head,
      armL,
      armR,
      legL: legLObj.hip,
      legR: legRObj.hip,
      kneeL: legLObj.knee,
      kneeR: legRObj.knee,
      hairQuiff,
      hairLongGroup,
      hairPonytail,
      hairBun,
      dressSkirt,
      mats: { skinMat, hairMat, shirtMat, pantsMat, shoeMat }
    };

    applyColors(root, c);
    return root;
  }

  function applyColors(mesh, cfg) {
    if (!mesh || !mesh.userData || !mesh.userData.mats) return;
    const c = cfg || getConfig();
    const u = mesh.userData;
    const m = u.mats;
    const isFemale = c.gender === 'female';
    const style = c.hairStyle || (isFemale ? 'long' : 'short');
    const outfit = c.outfit || 'pants';

    m.skinMat.color.setHex(Number(c.skin));
    m.hairMat.color.setHex(Number(c.hair));
    m.shirtMat.color.setHex(Number(c.shirt));
    m.pantsMat.color.setHex(Number(c.pants));
    m.shoeMat.color.setHex(Number(c.shoes));

    // Proporção leve para personagem feminina
    if (u.torso) u.torso.scale.set(isFemale ? 0.90 : 1, 1, isFemale ? 0.92 : 1);
    if (u.hips) u.hips.scale.set(isFemale ? 1.04 : 1, 1, 1);

    // Visibilidade dos penteados
    if (u.hairQuiff) u.hairQuiff.visible = (style === 'quiff');
    if (u.hairLongGroup) u.hairLongGroup.visible = (style === 'long');
    if (u.hairPonytail) u.hairPonytail.visible = (style === 'ponytail');
    if (u.hairBun) u.hairBun.visible = (style === 'bun');

    // Vestido
    if (u.dressSkirt) u.dressSkirt.visible = (outfit === 'dress');
  }

  function ensureInScene() {
    const G = window.Game;
    if (!G || !G.scene || typeof THREE === 'undefined') return null;
    if (!G.playerCharMesh) {
      G.playerCharMesh = buildMesh(getConfig());
      G.playerCharMesh.visible = false;
      G.scene.add(G.playerCharMesh);
    }
    return G.playerCharMesh;
  }

  let walkPhase = 0;

  function update(dt) {
    const G = window.Game;
    if (!G || !G.started) return;
    const mesh = ensureInScene();
    if (!mesh) return;

    const u = mesh.userData;
    const isDrivingCar = G.mode === 'drive' && G.activeVehicle !== 'moto';
    const isRidingMoto = G.mode === 'moto' || (G.mode === 'drive' && G.activeVehicle === 'moto');

    if (isDrivingCar && G.carGroup) {
      mesh.visible = (G.camMode !== 0);
      if (mesh.parent !== G.carGroup) G.carGroup.add(mesh);
      mesh.scale.set(0.76, 0.76, 0.76);
      // Um pouco mais para frente para as mãos tocarem no volante
      mesh.position.set(0.38, -0.06, -0.04);
      mesh.rotation.set(0, 0, 0);
      u.torso.rotation.x = 0.08;
      u.head.rotation.x = -0.05;
      // Pernas levemente estiradas alcançando acelerador, freio e embreagem
      u.legL.rotation.x = -1.18;
      u.legR.rotation.x = -1.18;
      if (u.kneeL) u.kneeL.rotation.x = 0.62;
      if (u.kneeR) u.kneeR.rotation.x = 0.62;
      u.armL.rotation.x = -1.15;
      u.armR.rotation.x = -1.15;
      return;
    }

    if (isRidingMoto && G.motoGroup) {
      mesh.visible = (G.camMode !== 0);
      if (mesh.parent !== G.motoGroup) G.motoGroup.add(mesh);
      mesh.scale.set(0.84, 0.84, 0.84);
      // Quadril elevado para sentar em cima do banco sem atravessar e apoiar os pés nos estribos
      mesh.position.set(0, 0.15, -0.48);
      // Tronco mais inclinado e acompanhando levemente a direção do guidão nas curvas
      const steerTurn = (G.motoSteer || 0) * 0.25;
      mesh.rotation.set(0.46, steerTurn, 0);
      u.torso.rotation.x = 0;
      // Cabeça compensada olhando reto para a estrada
      u.head.rotation.x = -0.42;
      // Animação da perna esquerda (lado do cavalete) e pés levantados apoiados exatamente no estribo
      const motoKmh = Math.abs(G.motoSpeed || 0) * 3.6;
      const legAlpha = Math.min(1, dt * 8.0);
      let targetLegRX = -1.54;
      let targetKneeRX = 1.66;
      let targetLegRZ = 0.16;
      if (motoKmh < 1.2) {
        // Moto parada: compensa a inclinação do tronco (0.46) para a perna ficar reta até o chão
        targetLegRX = -0.46;
        targetKneeRX = 0.02;
        targetLegRZ = 0.24;
      } else if (motoKmh < 4.5) {
        // Saindo/parando: movimento suave recolhendo ou descendo a perna
        targetLegRX = -0.78;
        targetKneeRX = 1.02;
        targetLegRZ = 0.22;
      }
      u.legR.rotation.x += (targetLegRX - u.legR.rotation.x) * legAlpha;
      u.legR.rotation.z += (targetLegRZ - u.legR.rotation.z) * legAlpha;
      if (u.kneeR) u.kneeR.rotation.x += (targetKneeRX - u.kneeR.rotation.x) * legAlpha;
      // Perna direita levantada e dobrada com o pé apoiado exatamente no estribo
      u.legL.rotation.x = -1.54;
      u.legL.rotation.z = -0.16;
      if (u.kneeL) u.kneeL.rotation.x = 1.66;
      // Braços levantados para as mãos tocarem certinho na manopla do guidão
      u.armL.rotation.x = -1.62;
      u.armR.rotation.x = -1.62;
      return;
    }

    // A pé: volta para a cena global
    if (mesh.parent !== G.scene) G.scene.add(mesh);
    mesh.scale.set(0.82, 0.82, 0.82);
    mesh.visible = !!G.thirdPerson;
    mesh.rotation.x = 0;
    u.torso.rotation.x = 0;
    u.head.rotation.x = 0;
    if (u.kneeL) u.kneeL.rotation.x = 0;
    if (u.kneeR) u.kneeR.rotation.x = 0;

    if (G.player) {
      const groundY = (G.player.y || 1.68) - 1.68;
      mesh.position.set(G.player.x || 0, groundY, G.player.z || 0);
      mesh.rotation.set(0, (G.player.yaw || 0) + Math.PI, 0);
    }

    const joyMag = Math.hypot((G.input && G.input.joyX) || 0, (G.input && G.input.joyY) || 0);
    const isRunning = !!(G.input && G.input.run);
    if (joyMag > 0.12) {
      walkPhase += dt * (isRunning ? 13.0 : 8.2) * Math.min(1.2, joyMag);
      const amp = isRunning ? 0.85 : 0.52;
      const kneeAmp = isRunning ? 0.95 : 0.58;
      u.legL.rotation.x = Math.sin(walkPhase) * amp;
      u.legR.rotation.x = -Math.sin(walkPhase) * amp;
      u.legL.rotation.z *= 0.75;
      u.legR.rotation.z *= 0.75;
      if (u.kneeL) u.kneeL.rotation.x = Math.max(0, -Math.sin(walkPhase)) * kneeAmp;
      if (u.kneeR) u.kneeR.rotation.x = Math.max(0, Math.sin(walkPhase)) * kneeAmp;
      u.armL.rotation.x = -Math.sin(walkPhase) * amp * 0.85;
      u.armR.rotation.x = Math.sin(walkPhase) * amp * 0.85;
    } else {
      u.legL.rotation.x *= 0.82;
      u.legR.rotation.x *= 0.82;
      u.legL.rotation.z *= 0.75;
      u.legR.rotation.z *= 0.75;
      if (u.kneeL) u.kneeL.rotation.x *= 0.75;
      if (u.kneeR) u.kneeR.rotation.x *= 0.75;
      u.armL.rotation.x *= 0.82;
      u.armR.rotation.x *= 0.82;
    }
  }

  // ==================== PREVIEW 3D INTERATIVO (CONFIGURAÇÕES) ====================
  let preview = null;

  function initPreview(canvas) {
    if (!canvas || typeof THREE === 'undefined') return;
    if (preview && preview.canvas === canvas) {
      preview.active = true;
      resizePreview();
      applyColors(preview.mesh, getConfig());
      if (!preview.rafId) loopPreview();
      return;
    }

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 20);
    camera.position.set(0, 1.15, 3.0);
    camera.lookAt(0, 0.92, 0);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 1.15);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffffff, 0.85);
    dir.position.set(2.2, 3.5, 2.8);
    scene.add(dir);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 0.05, 24),
      new THREE.MeshLambertMaterial({ color: 0x334155 })
    );
    floor.position.y = -0.025;
    scene.add(floor);

    const mesh = buildMesh(getConfig());
    mesh.position.set(0, 0, 0);
    scene.add(mesh);

    preview = {
      canvas,
      renderer,
      scene,
      camera,
      mesh,
      yaw: 0.35,
      dragging: false,
      lastX: 0,
      active: true,
      rafId: null
    };

    const onDown = (e) => {
      preview.dragging = true;
      preview.lastX = (e.touches && e.touches[0] ? e.touches[0].clientX : e.clientX) || 0;
    };
    const onMove = (e) => {
      if (!preview || !preview.dragging) return;
      const cx = (e.touches && e.touches[0] ? e.touches[0].clientX : e.clientX) || 0;
      const dx = cx - preview.lastX;
      preview.lastX = cx;
      preview.yaw += dx * 0.014;
    };
    const onUp = () => {
      if (preview) preview.dragging = false;
    };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    canvas.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);

    resizePreview();
    loopPreview();
  }

  function resizePreview() {
    if (!preview || !preview.canvas) return;
    const w = Math.max(120, preview.canvas.clientWidth || preview.canvas.parentElement.clientWidth || 260);
    const h = Math.max(180, preview.canvas.clientHeight || preview.canvas.parentElement.clientHeight || 320);
    preview.renderer.setSize(w, h, false);
    preview.camera.aspect = w / h;
    preview.camera.updateProjectionMatrix();
  }

  function loopPreview() {
    if (!preview || !preview.active) {
      if (preview) preview.rafId = null;
      return;
    }
    preview.mesh.rotation.y = preview.yaw;
    preview.renderer.render(preview.scene, preview.camera);
    preview.rafId = requestAnimationFrame(loopPreview);
  }

  function stopPreview() {
    if (!preview) return;
    preview.active = false;
    if (preview.rafId) {
      cancelAnimationFrame(preview.rafId);
      preview.rafId = null;
    }
  }

  function refreshColors() {
    const G = window.Game;
    const cfg = getConfig();
    if (G && G.playerCharMesh) applyColors(G.playerCharMesh, cfg);
    if (preview && preview.mesh) applyColors(preview.mesh, cfg);
  }

  return {
    DEFAULT_CONFIG,
    getConfig,
    buildMesh,
    applyColors,
    refreshColors,
    ensureInScene,
    update,
    initPreview,
    stopPreview
  };
})();
