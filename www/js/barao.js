// Barão WMC - modelo de teste (só código). Frente = +Z, rodas no chão em y=0.
// Uso: criarBarao(THREE, scene);
window.criarBarao = function (THREE, scene, x = -17.3, z = -15.1, graus = -32) {
  const M = (cor, rug = 0.7, met = 0.05) =>
    new THREE.MeshStandardMaterial({ color: cor, roughness: rug, metalness: met, flatShading: true });
  const verde = M(0x3f9e2f, 0.55), preto = M(0x1c1c1e, 0.9), pneu = M(0x26221f, 0.95),
        cromo = M(0xcfd2d6, 0.3, 0.35), couro = M(0xb9793f), teto = M(0xd8b98a),
        farol = M(0xf4f4ee, 0.2), laranja = M(0xe07b1a, 0.4), vermelho = M(0xb8231c, 0.4),
        motorM = M(0x77736d, 0.6, 0.2);

  const carro = new THREE.Group();
  carro.name = 'barao_wmc';
  const grupo = (nome, pai = carro) => { const g = new THREE.Group(); g.name = nome; pai.add(g); return g; };
  function malha(geo, mat, px, py, pz, pai = carro) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.castShadow = true;
    m.receiveShadow = false;
    pai.add(m);
    return m;
  }
  const caixa = (l, a, c, mat, px, py, pz, pai) => malha(new THREE.BoxGeometry(l, a, c), mat, px, py, pz, pai);
  function cil(r, alt, mat, px, py, pz, eixo, pai, lados = 12) {
    const m = malha(new THREE.CylinderGeometry(r, r, alt, lados), mat, px, py, pz, pai);
    if (eixo === 'x') m.rotation.z = Math.PI / 2;
    if (eixo === 'z') m.rotation.x = Math.PI / 2;
    return m;
  }
  // barra inclinada entre dois pontos (z,y)
  function barra(px, z1, y1, z2, y2, larg, esp, mat, pai) {
    const dz = z2 - z1, dy = y2 - y1;
    const m = caixa(larg, esp, Math.hypot(dz, dy), mat, px, (y1 + y2) / 2, (z1 + z2) / 2, pai);
    m.rotation.x = -Math.atan2(dy, dz);
    return m;
  }
  // chapa lateral com recorte de caixa de roda
  function lateral(lado, pts, pai) {
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    pts.slice(1).forEach(p => {
      if (p[0] === 'arco') s.absarc(p[1], 0.29, 0.36, Math.PI, 0, true);
      else s.lineTo(p[0], p[1]);
    });
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
    const m = malha(geo, verde, lado > 0 ? 0.78 : -0.73, 0, 0, pai);
    m.rotation.y = -Math.PI / 2;
    return m;
  }

  // ---------- carroceria ----------
  const portas = [];
  [1, -1].forEach(s => {
    const nomeLado = s > 0 ? 'esq' : 'dir';
    lateral(s, [[0.68, 0.29], [0.86, 0.29], ['arco', 1.22], [2.0, 0.34], [2.03, 0.80], [0.68, 0.93]], grupo('paralama_diant_' + nomeLado));
    lateral(s, [[-2.02, 0.42], [-1.75, 0.29], [-1.53, 0.29], ['arco', -1.17], [-0.62, 0.29], [-0.62, 0.93], [-2.02, 0.90]], grupo('lateral_tras_' + nomeLado));

    // porta com dobradiça na frente
    const porta = grupo('porta_' + nomeLado);
    porta.position.z = 0.67;
    const folha = grupo('folha', porta);
    folha.position.z = -0.67;
    lateral(s, [[-0.61, 0.30], [0.66, 0.30], [0.66, 0.92], [-0.61, 0.92]], folha);
    caixa(0.03, 0.55, 1.2, couro, s * 0.715, 0.62, 0.02, folha);
    caixa(0.025, 0.035, 0.16, cromo, s * 0.795, 0.79, -0.42, folha);
    caixa(0.12, 0.04, 0.04, cromo, s * 0.82, 0.96, 0.55, folha);
    caixa(0.09, 0.10, 0.13, cromo, s * 0.90, 1.00, 0.55, folha);
    portas.push(porta);

    [1.22, -1.17].forEach(zr => {
      const aro = malha(new THREE.TorusGeometry(0.375, 0.035, 4, 10, Math.PI), verde, s * 0.775, 0.29, zr);
      aro.rotation.y = Math.PI / 2;
    });
    // colunas
    barra(s * 0.70, 0.76, 0.92, 0.30, 1.35, 0.07, 0.08, verde);
    barra(s * 0.70, -0.62, 0.92, -0.58, 1.35, 0.07, 0.08, verde);
    barra(s * 0.70, -1.28, 0.93, -0.85, 1.35, 0.08, 0.20, verde);
    for (let i = 0; i < 6; i++)
      caixa(0.012, 0.018, 0.10, preto, s * 0.745, 1.04 + i * 0.035, -1.15 + i * 0.033);
  });

  caixa(1.48, 0.07, 1.20, verde, 0, 1.37, -0.28);            // teto
  caixa(1.36, 0.02, 1.10, teto, 0, 1.32, -0.28);             // forro
  caixa(1.46, 0.06, 0.07, verde, 0, 0.93, 0.76);             // base do para-brisa
  caixa(1.50, 0.62, 0.05, preto, 0, 0.60, 0.77);             // parede corta-fogo
  caixa(1.50, 0.05, 2.12, preto, 0, 0.30, -0.29);            // assoalho
  caixa(1.46, 0.60, 0.05, preto, 0, 0.61, -1.34);            // divisória do porta-malas
  caixa(1.46, 0.04, 0.38, couro, 0, 0.91, -1.16);            // tampão traseiro

  // capô e porta-malas (grupos com dobradiça)
  const capo = grupo('capo');
  capo.position.set(0, 0.94, 0.78);
  barra(0, 0, 0, 1.26, -0.12, 1.50, 0.05, verde, capo);
  const tampa = grupo('tampa_portamalas');
  tampa.position.set(0, 0.93, -1.35);
  barra(0, 0, 0, -0.67, -0.02, 1.50, 0.05, verde, tampa);

  // ---------- motor ----------
  const motor = grupo('motor');
  caixa(0.42, 0.30, 0.55, motorM, 0, 0.52, 1.35, motor);
  caixa(0.30, 0.08, 0.45, cromo, 0, 0.70, 1.35, motor);
  cil(0.17, 0.08, cromo, 0, 0.78, 1.28, 'y', motor, 14);
  cil(0.10, 0.08, motorM, 0.27, 0.55, 1.62, 'z', motor, 10);
  const bateria = grupo('bateria');
  caixa(0.26, 0.22, 0.20, farol, -0.50, 0.62, 1.02, bateria);
  caixa(0.27, 0.04, 0.21, preto, -0.50, 0.75, 1.02, bateria);
  caixa(0.85, 0.38, 0.07, preto, 0, 0.55, 1.86, grupo('radiador'));

  // ---------- frente ----------
  caixa(1.50, 0.44, 0.05, preto, 0, 0.58, 1.97);
  caixa(1.52, 0.07, 0.08, verde, 0, 0.79, 2.00);
  caixa(1.52, 0.14, 0.10, verde, 0, 0.32, 1.98);
  for (let i = 0; i < 4; i++) caixa(0.90, 0.022, 0.02, cromo, 0, 0.54 + i * 0.06, 2.005);
  [-0.60, 0.60].forEach(px => {
    cil(0.135, 0.05, preto, px, 0.63, 2.00, 'z');
    cil(0.105, 0.05, farol, px, 0.63, 2.025, 'z');
    caixa(0.18, 0.06, 0.04, laranja, px, 0.34, 2.05);
  });
  const paraD = grupo('parachoque_diant'), paraT = grupo('parachoque_tras');
  caixa(1.64, 0.10, 0.11, cromo, 0, 0.43, 2.09, paraD);
  caixa(1.64, 0.10, 0.11, cromo, 0, 0.45, -2.08, paraT);
  [-0.45, 0.45].forEach(px => {
    caixa(0.08, 0.19, 0.05, cromo, px, 0.43, 2.16, paraD);
    caixa(0.08, 0.19, 0.05, cromo, px, 0.45, -2.15, paraT);
  });

  // ---------- traseira ----------
  caixa(1.52, 0.55, 0.06, verde, 0, 0.625, -1.99);
  [-1, 1].forEach(s => {
    caixa(0.10, 0.12, 0.03, laranja, s * 0.66, 0.67, -2.03);
    caixa(0.18, 0.12, 0.03, vermelho, s * 0.52, 0.67, -2.03);
    caixa(0.08, 0.12, 0.03, farol, s * 0.39, 0.67, -2.03);
  });
  caixa(0.42, 0.14, 0.02, cromo, 0, 0.64, -2.025);
  const estepe = grupo('estepe');
  cil(0.27, 0.14, pneu, 0, 0.46, -1.68, 'y', estepe);
  cil(0.16, 0.15, cromo, 0, 0.47, -1.68, 'y', estepe);
  caixa(1.46, 0.04, 0.64, preto, 0, 0.37, -1.67);

  // ---------- letreiros ----------
  function placa(texto, l, a, px, py, pz, rotY, emblema, pai) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    if (emblema) {
      g.beginPath();
      [[4, 32], [46, 4], [210, 4], [252, 32], [210, 60], [46, 60]].forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
      g.closePath();
      g.fillStyle = '#111'; g.fill();
      g.lineWidth = 6; g.strokeStyle = '#ddd'; g.stroke();
    }
    g.fillStyle = '#eee';
    g.font = 'bold 40px Arial';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(texto, 128, 34);
    const m = malha(new THREE.PlaneGeometry(l, a),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true }), px, py, pz, pai);
    m.rotation.y = rotY;
  }
  placa('WMC', 0.24, 0.06, 0, 0.79, 2.047, 0, true);
  placa('B A R A O', 0.50, 0.125, 0, 0.81, -2.025, Math.PI);

  // ---------- interior ----------
  caixa(1.44, 0.22, 0.20, couro, 0, 0.80, 0.63);
  caixa(0.42, 0.10, 0.04, preto, 0.36, 0.92, 0.54);
  [0.36, -0.36].forEach(px => {
    const banco = grupo(px > 0 ? 'banco_motorista' : 'banco_passageiro');
    caixa(0.50, 0.14, 0.50, couro, px, 0.45, -0.20, banco);
    barra(px, -0.42, 0.48, -0.55, 1.02, 0.50, 0.12, couro, banco);
    caixa(0.26, 0.15, 0.09, couro, px, 1.12, -0.57, banco);
  });
  const traseiro = grupo('banco_traseiro');
  caixa(1.34, 0.16, 0.42, couro, 0, 0.47, -0.95, traseiro);
  barra(0, -1.14, 0.50, -1.27, 0.98, 1.34, 0.12, couro, traseiro);

  const volante = grupo('volante');
  volante.position.set(0.36, 0.88, 0.36);
  volante.rotation.x = 0.35;
  malha(new THREE.TorusGeometry(0.17, 0.022, 6, 16), couro, 0, 0, 0, volante);
  caixa(0.32, 0.03, 0.02, cromo, 0, 0, 0, volante);
  caixa(0.03, 0.16, 0.02, cromo, 0, -0.08, 0, volante);
  cil(0.02, 0.28, preto, 0, 0, 0.14, 'z', volante);
  cil(0.015, 0.25, cromo, 0, 0.47, 0.20, 'y');
  cil(0.035, 0.06, preto, 0, 0.61, 0.20, 'y');

  // ---------- rodas ----------
  const rodas = [];
  [[0.69, 1.22], [-0.69, 1.22], [0.69, -1.17], [-0.69, -1.17]].forEach(([px, pz], i) => {
    const suporte = grupo('roda_' + i);      // esterça (rotation.y)
    suporte.position.set(px, 0.29, pz);
    const giro = grupo('giro', suporte);     // gira (rotation.x)
    const s = Math.sign(px);
    cil(0.29, 0.18, pneu, 0, 0, 0, 'x', giro, 14);
    cil(0.19, 0.19, cromo, 0, 0, 0, 'x', giro, 12);
    cil(0.09, 0.22, cromo, 0, 0, 0, 'x', giro, 8);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      caixa(0.012, 0.03, 0.08, preto, s * 0.098, Math.sin(a) * 0.14, Math.cos(a) * 0.14, giro)
        .rotation.x = -a + Math.PI / 2;
    }
    rodas.push({ suporte, giro, dianteira: pz > 0 });
  });

  carro.userData = {
    rodas, portas, capo, tampa, volante,
    abrirCapo: v => { capo.rotation.x = v ? -0.9 : 0; },
    abrirPortaMalas: v => { tampa.rotation.x = v ? 1.0 : 0; }
  };
  carro.position.set(x, 0, z);
  carro.rotation.y = graus * Math.PI / 180;
  scene.add(carro);
  return carro;
};
