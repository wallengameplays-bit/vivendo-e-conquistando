import * as THREE from 'three';

export function criarChevetteTubarao() {
  const carro = new THREE.Group();
  carro.name = 'ChevetteTubarao';

  // Materiais com flatShading para manter o estilo geométrico puro
  const matVerde = new THREE.MeshStandardMaterial({
    color: 0x35b543,
    roughness: 0.45,
    metalness: 0.1,
    flatShading: true,
  });
  const matPreto = new THREE.MeshStandardMaterial({
    color: 0x1c1c1c,
    roughness: 0.8,
    flatShading: true,
  });
  const matCromado = new THREE.MeshStandardMaterial({
    color: 0xd9dfe6,
    roughness: 0.25,
    metalness: 0.75,
    flatShading: true,
  });
  const matVidro = new THREE.MeshStandardMaterial({
    color: 0x88ccee,
    transparent: true,
    opacity: 0.35,
    roughness: 0.1,
    side: THREE.DoubleSide,
  });
  const matFarol = new THREE.MeshStandardMaterial({
    color: 0xf4f7fa,
    emissive: 0x333322,
    flatShading: true,
  });
  const matSeta = new THREE.MeshStandardMaterial({
    color: 0xe66c15,
    emissive: 0x441a00,
    flatShading: true,
  });
  const matLanterna = new THREE.MeshStandardMaterial({
    color: 0xcc1b1b,
    emissive: 0x330000,
    flatShading: true,
  });
  const matInterior = new THREE.MeshStandardMaterial({
    color: 0x9c6635, // Interior caramelo
    roughness: 0.7,
    flatShading: true,
  });

  // --- 1. CHASSI E BASE DA CARROCERIA ---
  const assoalho = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.16, 3.85), matPreto);
  assoalho.position.set(0, 0.36, 0);
  carro.add(assoalho);

  // Laterais inferiores (entre eixos e caixas de roda)
  const corpoCentral = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.48, 3.75), matVerde);
  corpoCentral.position.set(0, 0.64, 0);
  carro.add(corpoCentral);

  // Frente "Tubarão" inclinada para frente (z positivo = frente)
  const frenteInclinada = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.44, 0.32), matVerde);
  frenteInclinada.position.set(0, 0.63, 1.92);
  frenteInclinada.rotation.x = 0.22; // Inclinação característica de tubarão
  carro.add(frenteInclinada);

  // --- 2. GRADE DIANTEIRA, FARÓIS E PARA-CHOQUE ---
  const gradeFundo = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.26, 0.06), matPreto);
  gradeFundo.position.set(0, 0.63, 2.07);
  gradeFundo.rotation.x = 0.22;
  carro.add(gradeFundo);

  // 4 Barras horizontais da grade
  for (let i = 0; i < 4; i++) {
    const barra = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.022, 0.04), matCromado);
    barra.position.set(0, 0.54 + i * 0.055, 2.08 + i * 0.012);
    barra.rotation.x = 0.22;
    carro.add(barra);
  }

  // Faróis redondos dentro de molduras quadradas
  [-0.62, 0.62].forEach((xPos) => {
    const moldura = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.08), matPreto);
    moldura.position.set(xPos, 0.64, 2.07);
    moldura.rotation.x = 0.22;
    carro.add(moldura);

    const lente = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12), matFarol);
    lente.rotation.x = Math.PI / 2 + 0.22;
    lente.position.set(xPos, 0.64, 2.10);
    carro.add(lente);
  });

  // Para-choque dianteiro + batentes + setas laranja
  const parachoqueDiant = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.11, 0.14), matCromado);
  parachoqueDiant.position.set(0, 0.44, 2.14);
  carro.add(parachoqueDiant);

  [-0.42, 0.42].forEach((xPos) => {
    const batente = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.16), matCromado);
    batente.position.set(xPos, 0.45, 2.16);
    carro.add(batente);
  });

  [-0.62, 0.62].forEach((xPos) => {
    const seta = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.06, 0.06), matSeta);
    seta.position.set(xPos, 0.35, 2.05);
    carro.add(seta);
  });

  // Para-choque traseiro e lanternas
  const parachoqueTras = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.11, 0.14), matCromado);
  parachoqueTras.position.set(0, 0.45, -1.96);
  carro.add(parachoqueTras);

  [-0.60, 0.60].forEach((xPos) => {
    const lanterna = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.06), matLanterna);
    lanterna.position.set(xPos, 0.66, -1.90);
    carro.add(lanterna);
  });

  // --- 3. CABINE TRAPEZOIDAL, TETO E COLUNAS ---
  // Teto
  const teto = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 1.48), matVerde);
  teto.position.set(0, 1.42, -0.18);
  carro.add(teto);

  // Colunas A (dianteiras inclinadas)
  [-0.68, 0.68].forEach((xPos) => {
    const colunaA = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.08), matVerde);
    colunaA.position.set(xPos, 1.14, 0.72);
    colunaA.rotation.x = -0.48;
    colunaA.rotation.z = xPos > 0 ? 0.18 : -0.18;
    carro.add(colunaA);

    // Coluna B (central)
    const colunaB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.09), matVerde);
    colunaB.position.set(xPos * 1.04, 1.14, -0.25);
    colunaB.rotation.z = xPos > 0 ? 0.16 : -0.16;
    carro.add(colunaB);

    // Coluna C (traseira larga com aletas pretas)
    const colunaC = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.62, 0.24), matVerde);
    colunaC.position.set(xPos * 1.02, 1.13, -1.04);
    colunaC.rotation.x = 0.45;
    colunaC.rotation.z = xPos > 0 ? 0.16 : -0.16;
    carro.add(colunaC);

    // Aletas de ventilação na coluna C
    for (let j = 0; j < 5; j++) {
      const aleta = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.12), matPreto);
      aleta.position.set(xPos * 1.08, 1.02 + j * 0.055, -1.05 + j * 0.025);
      aleta.rotation.z = xPos > 0 ? 0.16 : -0.16;
      carro.add(aleta);
    }
  });

  // Para-brisa e vigia traseiro
  const parabrisa = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.58), matVidro);
  parabrisa.position.set(0, 1.14, 0.72);
  parabrisa.rotation.x = -0.48;
  carro.add(parabrisa);

  const vidroTraseiro = new THREE.Mesh(new THREE.PlaneGeometry(1.30, 0.58), matVidro);
  vidroTraseiro.position.set(0, 1.14, -1.06);
  vidroTraseiro.rotation.x = 0.48;
  carro.add(vidroTraseiro);

  // --- 4. INTERIOR SIMPLES (BANCOS E VOLANTE) ---
  const bancoMot = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.55, 0.48), matInterior);
  bancoMot.position.set(0.38, 0.74, 0.05);
  carro.add(bancoMot);

  const bancoPass = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.55, 0.48), matInterior);
  bancoPass.position.set(-0.38, 0.74, 0.05);
  carro.add(bancoPass);

  const bancoTras = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.52, 0.52), matInterior);
  bancoTras.position.set(0, 0.74, -0.68);
  carro.add(bancoTras);

  const volante = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 16), matPreto);
  volante.position.set(0.38, 0.96, 0.48);
  volante.rotation.x = -0.45;
  carro.add(volante);

  // --- 5. CAPÔ ARTICULADO (PIVÔ PERTO DO PARA-BRISA) ---
  const pivoCapo = new THREE.Group();
  pivoCapo.name = 'Capo';
  pivoCapo.position.set(0, 0.88, 0.88);
  const folhaCapo = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.05, 1.06), matVerde);
  folhaCapo.position.set(0, 0, 0.52);
  pivoCapo.add(folhaCapo);
  // Emblema WMC na ponta do capô
  const emblema = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.05), matCromado);
  emblema.position.set(0, -0.04, 1.05);
  pivoCapo.add(emblema);
  carro.add(pivoCapo);

  // --- 6. PORTA-MALAS ARTICULADO (PIVÔ PERTO DO VIDRO TRASEIRO) ---
  const pivoPortaMalas = new THREE.Group();
  pivoPortaMalas.name = 'PortaMalas';
  pivoPortaMalas.position.set(0, 0.88, -1.24);
  const tampaMalas = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.05, 0.64), matVerde);
  tampaMalas.position.set(0, 0, -0.32);
  pivoPortaMalas.add(tampaMalas);
  carro.add(pivoPortaMalas);

  // --- 7. PORTAS ARTICULADAS (PIVÔ NAS DOBRADIÇAS DIANTEIRAS) ---
  function criarPorta(lado) {
    // lado: 1 = esquerda (motorista), -1 = direita (passageiro)
    const pivoPorta = new THREE.Group();
    pivoPorta.name = lado === 1 ? 'PortaEsquerda' : 'PortaDireita';
    pivoPorta.position.set(lado * 0.86, 0.64, 0.72);

    const painel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 0.96), matVerde);
    painel.position.set(0, 0, -0.48);
    pivoPorta.add(painel);

    const macaneta = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.14), matCromado);
    macaneta.position.set(lado * 0.04, 0.14, -0.82);
    pivoPorta.add(macaneta);

    const retrovisor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.08), matCromado);
    retrovisor.position.set(lado * 0.10, 0.28, -0.14);
    pivoPorta.add(retrovisor);

    return pivoPorta;
  }

  const portaEsq = criarPorta(1);
  const portaDir = criarPorta(-1);
  carro.add(portaEsq, portaDir);

  // --- 8. RODAS COM CALOTAS CROMADAS E ARCOS DE PARA-LAMA ---
  const posicoesRodas = [
    { nome: 'RodaDE', x: 0.84, y: 0.34, z: 1.32, dianteira: true },
    { nome: 'RodaDD', x: -0.84, y: 0.34, z: 1.32, dianteira: true },
    { nome: 'RodaTE', x: 0.84, y: 0.34, z: -1.24, dianteira: false },
    { nome: 'RodaTD', x: -0.84, y: 0.34, z: -1.24, dianteira: false },
  ];

  const rodas = [];

  posicoesRodas.forEach((cfg) => {
    // Arco de para-lama na carroceria
    const arco = new THREE.Mesh(
      new THREE.TorusGeometry(0.39, 0.055, 6, 10, Math.PI),
      matVerde
    );
    arco.rotation.y = Math.PI / 2;
    arco.position.set(cfg.x > 0 ? 0.85 : -0.85, 0.38, cfg.z);
    carro.add(arco);

    // Grupo da roda para girar e esterçar
    const grupoRoda = new THREE.Group();
    grupoRoda.name = cfg.nome;
    grupoRoda.position.set(cfg.x, cfg.y, cfg.z);

    const pneu = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.33, 0.22, 14),
      matPreto
    );
    pneu.rotation.z = Math.PI / 2;
    grupoRoda.add(pneu);

    const aro = new THREE.Mesh(
      new THREE.CylinderGeometry(0.20, 0.20, 0.23, 12),
      matCromado
    );
    aro.rotation.z = Math.PI / 2;
    grupoRoda.add(aro);

    const calotaCentral = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.25, 10),
      matCromado
    );
    calotaCentral.rotation.z = Math.PI / 2;
    grupoRoda.add(calotaCentral);

    carro.add(grupoRoda);
    rodas.push({ grupo: grupoRoda, dianteira: cfg.dianteira });
  });

  // Retorna o carro e as referências prontas para animar no loop do jogo
  return {
    mesh: carro,
    partes: {
      capo: pivoCapo,
      portaMalas: pivoPortaMalas,
      portaEsquerda: portaEsq,
      portaDireita: portaDir,
      rodas,
    },
  };
    }
                                   
