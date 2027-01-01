// Barão WMC v3 - arredondado e otimizado (só código). Frente = +Z, chão em y=0.
// Uso: criarBarao(THREE, scene);
window.criarBarao = function (THREE, scene, x = -17.3, z = -15.1, graus = -32) {
  // Materiais leves em FrontSide — mais FPS no celular e brilho real sem envMap
  const lam = (cor, side = THREE.FrontSide) =>
    new THREE.MeshLambertMaterial({ color: cor, side });
  const pho = (cor, spec = 0x555555, shin = 45, em = 0x000000, side = THREE.FrontSide) =>
    new THREE.MeshPhongMaterial({ color: cor, specular: spec, shininess: shin, emissive: em, side });
  const mat = {
    verde: pho(0x2f8f34, 0x8fd68a, 58),
    preto: lam(0x1b1c1f),
    pneu: lam(0x1f1e20),
    cromo: pho(0xdce1e8, 0xffffff, 95, 0x111316),
    couro: lam(0xb47238),
    farol: pho(0xf6f6ec, 0xffffff, 110, 0x26261d),
    borracha: lam(0x34363a),
    laranja: pho(0xe87b12, 0xffd199, 60, 0x1f0d00),
    vermelho: pho(0xc6201a, 0xffa090, 60, 0x1d0302),
    motor: lam(0x726e68),
    vidro: new THREE.MeshPhongMaterial({
      color: 0x7fb4b8, specular: 0xffffff, shininess: 110,
      transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide
    })
  };

  // ===== geradores de geometria =====
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const nova = () => ({ p: [], n: [] });
  function tri(g, a, b, c, na, nb, nc) {
    const f = na ? null : norm(cruz(sub(b, a), sub(c, a)));
    g.p.push(...a, ...b, ...c);
    g.n.push(...(na || f), ...(nb || f), ...(nc || f));
  }
  // superfície lisa a partir de linhas de pontos (flip garante normais para fora)
  function grade(linhas, flip = false) {
    const g = nova(), R = linhas.length, C = linhas[0].length;
    const nr = linhas.map((l, i) => l.map((_, j) => {
      const du = sub(linhas[Math.min(i + 1, R - 1)][j], linhas[Math.max(i - 1, 0)][j]);
      const dv = sub(linhas[i][Math.min(j + 1, C - 1)], linhas[i][Math.max(j - 1, 0)]);
      const n = norm(cruz(du, dv));
      return flip ? [-n[0], -n[1], -n[2]] : n;
    }));
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) {
      const A = linhas[i][j], B = linhas[i + 1][j], D = linhas[i][j + 1], E = linhas[i + 1][j + 1];
      if (!flip) {
        tri(g, A, B, E, nr[i][j], nr[i + 1][j], nr[i + 1][j + 1]);
        tri(g, A, E, D, nr[i][j], nr[i + 1][j + 1], nr[i][j + 1]);
      } else {
        tri(g, A, E, B, nr[i][j], nr[i + 1][j + 1], nr[i + 1][j]);
        tri(g, A, D, E, nr[i][j], nr[i][j + 1], nr[i + 1][j + 1]);
      }
    }
    return g;
  }
  function leque(pontos, flip = false) {
    const g = nova(), c = [0, 0, 0];
    pontos.forEach(p => p.forEach((v, k) => c[k] += v / pontos.length));
    pontos.forEach((p, i) => {
      const q = pontos[(i + 1) % pontos.length];
      if (!flip) tri(g, c, p, q); else tri(g, c, q, p);
    });
    return g;
  }
  function caixa(w, h, d) {
    const g = nova(), a = w / 2, b = h / 2, c = d / 2;
    const v = i => [i & 1 ? a : -a, i & 2 ? b : -b, i & 4 ? c : -c];
    [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]].forEach(f => {
      tri(g, v(f[0]), v(f[1]), v(f[2])); tri(g, v(f[0]), v(f[2]), v(f[3]));
    });
    return g;
  }
  // tubo redondo passando pelos pontos (normais para fora)
  function tubo(pts, r, lados = 5) {
    const aneis = pts.map((p, i) => {
      const t = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
      const u = norm(cruz(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), w = cruz(t, u);
      const anel = [];
      for (let k = 0; k <= lados; k++) {
        const a = k / lados * Math.PI * 2;
        anel.push([0, 1, 2].map(e => p[e] + r * (u[e] * Math.cos(a) + w[e] * Math.sin(a))));
      }
      return anel;
    });
    const g = grade(aneis, true);
    [aneis[0], aneis[aneis.length - 1]].forEach((a, idx) => {
      const tampa = leque(a.slice(0, lados), idx === 0);
      g.p.push(...tampa.p); g.n.push(...tampa.n);
    });
    return g;
  }
  // sólido de revolução no eixo X; perfil = [raio, x]
  function torno(perfil, seg = 14, flip = false) {
    const linhas = perfil.map(([r, px]) => {
      const l = [];
      for (let k = 0; k <= seg; k++) {
        const a = k / seg * Math.PI * 2;
        l.push([px, r * Math.cos(a), r * Math.sin(a)]);
      }
      return l;
    });
    return grade(linhas, flip);
  }

  // ===== junta as peças por material (poucos desenhos = menos travamento) =====
  const carro = new THREE.Group();
  carro.name = 'barao_wmc';
  const baldes = new Map();
  function grupo(nome, pai = carro, pos) {
    const g = new THREE.Group();
    g.name = nome;
    if (pos) g.position.set(pos[0], pos[1], pos[2]);
    g.userData.origem = pos || [0, 0, 0];
    pai.add(g);
    return g;
  }
  const bico = (y, v) => v > 1.75 ? v + Math.min((v - 1.75) / 0.3, 1) * (y - 0.55) * 0.20 : v;
  // coordenadas sempre no espaço do carro; "giro" inclina em torno de X; usarBico=false evita distorcer grade/faróis
  function por(geo, cor, alvo = carro, pos = [0, 0, 0], giro = 0, usarBico = true) {
    if (!baldes.has(alvo)) baldes.set(alvo, {});
    const b = baldes.get(alvo)[cor] || (baldes.get(alvo)[cor] = nova());
    const o = alvo.userData.origem || [0, 0, 0], c = Math.cos(giro), s = Math.sin(giro);
    for (let i = 0; i < geo.p.length; i += 3) {
      const [px, py, pz] = [geo.p[i], geo.p[i + 1], geo.p[i + 2]];
      const [nx, ny, nz] = [geo.n[i], geo.n[i + 1], geo.n[i + 2]];
      const wy = py * c - pz * s + pos[1], wz = py * s + pz * c + pos[2];
      b.p.push(px + pos[0] - o[0], wy - o[1], (usarBico ? bico(wy, wz) : wz) - o[2]);
      b.n.push(nx, ny * c - nz * s, ny * s + nz * c);
    }
  }

  // ===== formato da carroceria =====
  const curva = (tab, v) => {
    if (v <= tab[0][0]) return tab[0][1];
    for (let i = 1; i < tab.length; i++) if (v <= tab[i][0]) {
      const [a, b] = [tab[i - 1], tab[i]];
      return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]);
    }
    return tab[tab.length - 1][1];
  };
  const cintura = v => curva([[-2.05, 0.83], [-1.95, 0.89], [-1.35, 0.92], [0.78, 0.92], [1.5, 0.86], [1.85, 0.80], [2.05, 0.72]], v);
  const meia = v => curva([[-2.05, 0.66], [-1.98, 0.73], [-1.8, 0.775], [-1.0, 0.79], [1.3, 0.785], [1.75, 0.765], [1.95, 0.73], [2.05, 0.66]], v);
  const perfil = y => curva([[0.28, 0.93], [0.40, 0.985], [0.55, 1], [0.70, 0.985], [0.73, 0.97], [0.76, 0.985], [1.0, 0.945]], y);
  const EIXOS = [1.24, -1.20], RAIO = 0.365, CY = 0.32;
  const base = v => {
    let y = curva([[-2.05, 0.46], [-1.75, 0.29], [1.7, 0.29], [2.05, 0.40]], v);
    EIXOS.forEach(e => { const d = v - e; if (Math.abs(d) < RAIO) y = Math.max(y, CY + Math.sqrt(RAIO * RAIO - d * d)); });
    return y;
  };
  const passos = (z0, z1) => {
    const s = new Set([z0, z1]);
    for (let v = z0; v < z1; v += 0.20) s.add(v);
    EIXOS.forEach(e => [-1, -0.94, -0.8, -0.55, 0, 0.55, 0.8, 0.94, 1].forEach(k => {
      const v = e + k * RAIO; if (v > z0 && v < z1) s.add(v);
    }));
    return [...s].sort((a, b) => a - b);
  };
  function lado(s, z0, z1, alvo) {
    por(grade(passos(z0, z1).map(v => {
      const lo = base(v), hi = cintura(v);
      const ys = [lo, ...[0.42, 0.58, 0.72, 0.75].map(y => Math.min(Math.max(y, lo), hi)), hi];
      const linha = ys.map(y => [s * meia(v) * perfil(y), y, v]);
      const bx = meia(v) * perfil(hi);
      linha.push([s * (bx - 0.015), hi + 0.025, v], [s * (bx - 0.05), hi + 0.038, v]);
      return linha;
    }), s > 0), 'verde', alvo);
  }
  function topo(z0, z1, alvo, comForro = false) {
    const us = [-1, -0.88, -0.60, -0.3, 0, 0.3, 0.60, 0.88, 1];
    const linhas = [], linhasF = [];
    for (let i = 0; i <= 6; i++) {
      const v = z0 + (z1 - z0) * i / 6, w = meia(v) * perfil(cintura(v)) - 0.05;
      linhas.push(us.map(u => [u * w, cintura(v) + 0.038 + 0.04 * (1 - u * u) + (Math.abs(u) === 0.60 ? 0.008 : 0), v]));
      if (comForro) linhasF.push(us.map(u => [u * (w - 0.01), cintura(v) + 0.020 + 0.038 * (1 - u * u), v]));
    }
    por(grade(linhas, false), 'verde', alvo);
    if (comForro) por(grade(linhasF, true), 'preto', alvo);
  }

  // ===== laterais, portas, capô, porta-malas =====
  const portas = [];
  const friso = (s, z0, z1, alvo) =>
    por(tubo([[s * (meia(z0) * 0.97 + 0.008), 0.73, z0], [s * (meia(z1) * 0.97 + 0.008), 0.73, z1]], 0.006, 4), 'cromo', alvo);
  [1, -1].forEach(s => {
    const n = s > 0 ? 'esq' : 'dir';
    const pl = grupo('paralama_diant_' + n);
    lado(s, 0.70, 2.05, pl);
    friso(s, 0.72, 1.96, pl);
    const lt = grupo('lateral_tras_' + n);
    lado(s, -2.05, -0.62, lt);
    friso(s, -1.94, -0.64, lt);
    const porta = grupo('porta_' + n, carro, [s * 0.76, 0, 0.69]);
    lado(s, -0.61, 0.69, porta);
    friso(s, -0.60, 0.68, porta);
    por(caixa(0.03, 0.52, 1.18), 'couro', porta, [s * 0.70, 0.62, 0.04]);
    por(caixa(0.032, 0.024, 0.14), 'cromo', porta, [s * 0.785, 0.81, -0.39]);
    // retrovisor externo clássico
    por(tubo([[s * 0.755, 0.95, 0.54], [s * 0.86, 0.99, 0.54]], 0.011, 5), 'cromo', porta);
    por(caixa(0.115, 0.072, 0.036), 'cromo', porta, [s * 0.89, 1.01, 0.53]);
    por(caixa(0.098, 0.056, 0.008), 'borracha', porta, [s * 0.89, 1.01, 0.510]);
    portas.push(porta);

    EIXOS.forEach(e => {
      const aneis = [[0, 0.004], [0.008, 0.038], [0.048, 0.034], [0.09, -0.004]].map(([dr, sai]) => {
        const l = [];
        for (let i = 0; i <= 14; i++) {
          const a = -0.05 + i / 14 * (Math.PI + 0.1), r = RAIO + dr;
          const y = CY + Math.sin(a) * r, v = e + Math.cos(a) * r;
          l.push([s * (meia(v) * perfil(y) + sai), y, v]);
        }
        return l;
      });
      por(grade(aneis, s > 0), 'verde');
      por(caixa(0.03, 0.44, 0.78), 'preto', carro, [s * 0.50, 0.50, e]);
      por(caixa(0.26, 0.03, 0.78), 'preto', carro, [s * 0.62, 0.71, e]);
    });
    por(caixa(0.02, 0.05, 1.70), 'preto', carro, [s * 0.74, 0.31, 0.02]);

    // colunas A/B/teto e coluna C fechada com forro interno e aletas encaixadas
    por(tubo([[s * 0.71, 0.95, 0.80], [s * 0.675, 1.17, 0.56], [s * 0.63, 1.34, 0.34]], 0.032, 6), 'verde');
    por(tubo([[s * 0.735, 0.95, -0.62], [s * 0.645, 1.35, -0.57]], 0.032, 6), 'verde');
    por(tubo([[s * 0.63, 1.34, 0.34], [s * 0.645, 1.375, 0], [s * 0.645, 1.365, -0.55], [s * 0.625, 1.31, -0.90]], 0.033, 6), 'verde');
    por(grade([
      [[s * 0.735, 0.93, -1.40], [s * 0.68, 1.13, -1.15], [s * 0.625, 1.31, -0.90]],
      [[s * 0.74, 0.93, -1.00], [s * 0.695, 1.14, -0.84], [s * 0.64, 1.34, -0.66]]
    ], s > 0), 'verde');
    por(grade([
      [[s * 0.71, 0.93, -1.39], [s * 0.655, 1.13, -1.14], [s * 0.60, 1.30, -0.89]],
      [[s * 0.715, 0.93, -1.00], [s * 0.67, 1.14, -0.84], [s * 0.615, 1.33, -0.66]]
    ], !(s > 0)), 'preto');
    for (let i = 0; i < 5; i++) {
      const t = (i + 1) / 6;
      const x1 = s * (0.735 + (0.625 - 0.735) * t + 0.009);
      const y1 = 0.94 + (1.30 - 0.94) * t;
      const zA = -1.35 + (-0.93 - (-1.35)) * t;
      const zB = -1.06 + (-0.72 - (-1.06)) * t;
      por(tubo([[x1, y1, zA], [x1, y1, zB]], 0.007, 4), 'preto');
    }
  });

  // molduras discretas e vidros (sem tubos pretos nos vãos que causavam tremulação)
  const linha = (pts, r, cor, alvo) => por(tubo([...pts, pts[0]], r, 4), cor, alvo);
  [1, -1].forEach((s, i) => {
    linha([[s * 0.735, 0.97, 0.65], [s * 0.658, 1.305, 0.31], [s * 0.662, 1.33, -0.51], [s * 0.732, 0.97, -0.56]], 0.011, 'borracha', portas[i]);
    por(grade([
      [[s * 0.725, 0.965, 0.65], [s * 0.655, 1.30, 0.31]],
      [[s * 0.728, 0.965, -0.56], [s * 0.66, 1.325, -0.51]]
    ]), 'vidro', portas[i]);
    linha([[s * 0.732, 0.97, -0.66], [s * 0.662, 1.325, -0.62], [s * 0.642, 1.325, -0.67], [s * 0.735, 0.97, -1.00]], 0.011, 'borracha');
    por(grade([
      [[s * 0.728, 0.965, -0.66], [s * 0.66, 1.325, -0.62]],
      [[s * 0.735, 0.965, -1.00], [s * 0.64, 1.325, -0.67]]
    ]), 'vidro');
  });
  // para-brisa e vigia traseiro em vidro translúcido
  por(grade([
    [[-0.70, 0.955, 0.79], [0, 0.96, 0.84], [0.70, 0.955, 0.79]],
    [[-0.62, 1.34, 0.34], [0, 1.355, 0.385], [0.62, 1.34, 0.34]]
  ]), 'vidro');
  por(grade([
    [[-0.70, 0.945, -1.39], [0, 0.95, -1.43], [0.70, 0.945, -1.39]],
    [[-0.615, 1.31, -0.90], [0, 1.32, -0.93], [0.615, 1.31, -0.90]]
  ]), 'vidro');

  // limpadores e entrada de ar
  [0.34, -0.22].forEach(px => por(tubo([[px + 0.14, 0.985, 0.83], [px - 0.24, 1.045, 0.75]], 0.008, 4), 'preto'));
  for (let i = 0; i < 7; i++) por(caixa(0.08, 0.008, 0.03), 'preto', carro, [-0.36 + i * 0.12, 1.000, 0.88]);
  // antena, escapamento e retrovisor interno
  por(tubo([[-0.73, 0.94, 0.95], [-0.73, 1.44, 0.72]], 0.006, 4), 'cromo');
  por(tubo([[-0.48, 0.27, -1.75], [-0.48, 0.27, -2.14]], 0.028, 6), 'borracha');
  por(caixa(0.18, 0.045, 0.025), 'preto', carro, [0, 1.27, 0.35]);

  // teto abaulado + forro interno escuro
  const zt = [[-0.90, 1.31], [-0.68, 1.365], [-0.32, 1.388], [0.05, 1.388], [0.34, 1.34]];
  const tetoLinhas = zt.map(([v, y]) => [-1, -0.82, -0.45, 0, 0.45, 0.82, 1].map(u =>
    [u * (v < -0.7 || v > 0.2 ? 0.635 : 0.655), y + 0.062 * (1 - u * u * Math.abs(u)), v]));
  por(grade(tetoLinhas, false), 'verde');
  const tetoForro = zt.map(([v, y]) => [-0.95, -0.45, 0, 0.45, 0.95].map(u =>
    [u * (v < -0.7 || v > 0.2 ? 0.61 : 0.63), y - 0.015 + 0.058 * (1 - u * u * Math.abs(u)), v]));
  por(grade(tetoForro, true), 'preto');
  [[0.95, 0.80], [1.34, 0.34], [1.31, -0.90], [0.95, -1.40]].forEach(([y, v], i) => {
    const w = i === 0 || i === 3 ? 0.70 : 0.625;
    por(tubo([[-w, y, v], [0, y + 0.015, v + (i < 2 ? 0.028 : -0.022)], [w, y, v]], 0.016, 4), 'borracha');
  });

  const capo = grupo('capo', carro, [0, 0.96, 0.78]);
  topo(0.78, 2.05, capo, true);
  const tampa = grupo('tampa_portamalas', carro, [0, 0.96, -1.40]);
  topo(-2.05, -1.40, tampa, true);

  // fechamento da frente e da traseira
  [2.05, -2.05].forEach(v => {
    const w = meia(v), h = cintura(v), lo = base(v);
    por(leque([
      [-w * 0.93, lo, v], [w * 0.93, lo, v], [w * perfil(0.55), 0.55, v], [w * perfil(h), h, v],
      ...[1, 0.88, 0.60, 0.3, 0, -0.3, -0.60, -0.88, -1].map(u => [u * (w * perfil(h) - 0.05), h + 0.038 + 0.04 * (1 - u * u), v]),
      [-w * perfil(h), h, v], [-w * perfil(0.55), 0.55, v]
    ], v < 0), 'verde');
  });

  // ===== frente (sem distorção de bico; peças alinhadas à inclinação 0.197 rad) =====
  const incl = 0.197;
  por(caixa(1.30, 0.22, 0.025), 'preto', carro, [0, 0.61, 2.072], incl, false);
  [0.555, 0.61, 0.665].forEach(y => por(caixa(0.76, 0.014, 0.014), 'cromo', carro, [0, y, 2.088 + (y - 0.61) * 0.20], incl, false));
  por(caixa(1.32, 0.014, 0.018), 'cromo', carro, [0, 0.718, 2.106], incl, false);
  por(caixa(1.32, 0.014, 0.018), 'cromo', carro, [0, 0.502, 2.063], incl, false);
  [-0.65, 0.65].forEach(px => por(caixa(0.016, 0.22, 0.018), 'cromo', carro, [px, 0.61, 2.084], incl, false));
  // saia inferior preta apoiando as setas laranjas abaixo do para-choque
  por(caixa(1.32, 0.09, 0.08), 'preto', carro, [0, 0.36, 2.00], 0, false);
  const disco = (r, px, y, v, cor, alvo, fundo = 0.02) => {
    const g = torno([[0, fundo], [r * 0.65, fundo * 0.82], [r, 0]], 12, false);
    const girado = nova();
    for (let i = 0; i < g.p.length; i += 3) {      // rotação +Y pura (sem reflexão): X -> +Z
      girado.p.push(-g.p[i + 2], g.p[i + 1], g.p[i]);
      girado.n.push(-g.n[i + 2], g.n[i + 1], g.n[i]);
    }
    por(girado, cor, alvo, [px, y, v], incl, false);
  };
  [-0.50, 0.50].forEach(px => {
    disco(0.115, px, 0.61, 2.084, 'preto', carro, 0.012);
    disco(0.102, px, 0.61, 2.090, 'cromo', carro, 0.016);
    disco(0.086, px, 0.61, 2.098, 'farol', carro, 0.018);
    por(caixa(0.17, 0.048, 0.036), 'laranja', carro, [px * 1.04, 0.36, 2.055], 0, false);
  });
  const paraD = grupo('parachoque_diant'), paraT = grupo('parachoque_tras');
  [[paraD, 1, 0.465], [paraT, -1, 0.46]].forEach(([g, k, y]) => {
    por(tubo([[-0.81, y, k * 1.94], [-0.77, y, k * 2.07], [-0.67, y, k * 2.12], [0, y, k * 2.155],
              [0.67, y, k * 2.12], [0.77, y, k * 2.07], [0.81, y, k * 1.94]], 0.048, 6), 'cromo', g, [0, 0, 0], 0, false);
    [-0.36, 0.36].forEach(px => {
      por(caixa(0.055, 0.14, 0.045), 'cromo', g, [px, y + 0.005, k * 2.175], 0, false);
      por(caixa(0.048, 0.11, 0.025), 'borracha', g, [px, y + 0.005, k * 2.20], 0, false);
    });
  });

  // ===== traseira =====
  [-1, 1].forEach(s => {
    [['laranja', 0.63, 0.10], ['vermelho', 0.49, 0.18], ['farol', 0.36, 0.08]].forEach(([cor, px, w]) =>
      por(caixa(w, 0.12, 0.03), cor, carro, [s * px, 0.67, -2.065]));
    por(tubo([[s * 0.32, 0.74, -2.068], [s * 0.68, 0.74, -2.068], [s * 0.68, 0.60, -2.068], [s * 0.32, 0.60, -2.068], [s * 0.32, 0.74, -2.068]], 0.009, 4), 'cromo');
  });
  por(caixa(0.40, 0.14, 0.022), 'cromo', carro, [0, 0.64, -2.062]);

  // ===== interior (painel reto clássico e bancos esculpidos leves) =====
  por(caixa(1.44, 0.03, 2.20), 'preto', carro, [0, 0.31, -0.30]);
  por(caixa(1.48, 0.62, 0.03), 'preto', carro, [0, 0.62, 0.80]);
  por(caixa(1.44, 0.60, 0.03), 'preto', carro, [0, 0.62, -1.37]);
  por(caixa(1.44, 0.03, 0.34), 'couro', carro, [0, 0.93, -1.20]);
  por(caixa(1.38, 0.11, 0.28), 'preto', carro, [0, 0.90, 0.66]);
  por(caixa(1.36, 0.16, 0.22), 'couro', carro, [0, 0.78, 0.69]);
  por(caixa(0.38, 0.11, 0.12), 'preto', carro, [0.36, 0.94, 0.59]);
  [0.28, 0.44].forEach(px => por(caixa(0.09, 0.08, 0.01), 'farol', carro, [px, 0.94, 0.525]));
  [0.36, -0.36].forEach(px => {
    const banco = grupo(px > 0 ? 'banco_motorista' : 'banco_passageiro');
    por(caixa(0.36, 0.08, 0.34), 'preto', banco, [px, 0.35, -0.18]);
    por(caixa(0.46, 0.10, 0.46), 'couro', banco, [px, 0.43, -0.18]);
    por(tubo([[px - 0.23, 0.43, 0.05], [px + 0.23, 0.43, 0.05]], 0.052, 6), 'couro', banco);
    por(caixa(0.44, 0.54, 0.10), 'couro', banco, [px, 0.72, -0.44], -0.20);
    [-0.06, 0.06].forEach(dx => por(caixa(0.018, 0.10, 0.018), 'cromo', banco, [px + dx, 1.00, -0.50]));
    por(caixa(0.20, 0.12, 0.085), 'couro', banco, [px, 1.09, -0.51], -0.15);
  });
  const traseiro = grupo('banco_traseiro');
  por(caixa(1.22, 0.13, 0.44), 'couro', traseiro, [0, 0.43, -0.88]);
  por(tubo([[-0.61, 0.43, -0.66], [0.61, 0.43, -0.66]], 0.064, 6), 'couro', traseiro);
  por(caixa(1.22, 0.48, 0.11), 'couro', traseiro, [0, 0.72, -1.21], -0.20);

  const volante = grupo('volante', carro, [0.36, 0.89, 0.42]);
  const aroV = [];
  for (let i = 0; i <= 12; i++) {
    const a = i / 12 * Math.PI * 2;
    aroV.push([0.36 + Math.cos(a) * 0.165, 0.89 + Math.sin(a) * 0.16, 0.42 + Math.sin(a) * 0.05]);
  }
  por(tubo(aroV, 0.016, 5), 'preto', volante);
  por(tubo([[0.20, 0.89, 0.42], [0.52, 0.89, 0.42]], 0.012, 4), 'cromo', volante);
  por(tubo([[0.36, 0.89, 0.42], [0.36, 0.73, 0.37]], 0.012, 4), 'cromo', volante);
  por(tubo([[0.36, 0.89, 0.42], [0.36, 0.84, 0.66]], 0.022, 5), 'preto', volante);
  por(tubo([[0, 0.34, 0.25], [0, 0.62, 0.18]], 0.013, 4), 'cromo');
  por(tubo([[0, 0.60, 0.185], [0, 0.66, 0.17]], 0.030, 6), 'preto');

  // ===== motor e porta-malas (ficam ocultos enquanto fechados) =====
  const motor = grupo('motor'), bateria = grupo('bateria'), radiador = grupo('radiador'), estepe = grupo('estepe');
  por(caixa(0.40, 0.28, 0.52), 'motor', motor, [0, 0.52, 1.38]);
  por(caixa(0.28, 0.08, 0.44), 'cromo', motor, [0, 0.70, 1.38]);
  por(tubo([[0, 0.76, 1.30], [0, 0.83, 1.30]], 0.17, 12), 'cromo', motor);
  por(caixa(0.26, 0.22, 0.20), 'farol', bateria, [-0.48, 0.62, 1.00]);
  por(caixa(0.27, 0.04, 0.21), 'preto', bateria, [-0.48, 0.75, 1.00]);
  por(caixa(0.80, 0.36, 0.07), 'preto', radiador, [0, 0.55, 1.86]);
  por(caixa(1.42, 0.03, 0.64), 'preto', carro, [0, 0.42, -1.70]);
  por(torno([[0.14, -0.07], [0.25, -0.07], [0.28, -0.03], [0.28, 0.03], [0.25, 0.07], [0.14, 0.07]]), 'pneu', estepe, [0, 0.50, -1.70]);
  const dentro = [motor, bateria, radiador, estepe];

  // ===== rodas (uma geometria de cada, normais para fora e perfil mais cheio) =====
  const pneu = torno([[0.20, -0.09], [0.28, -0.095], [0.315, -0.06], [0.32, 0], [0.315, 0.06], [0.28, 0.095], [0.20, 0.09]], 14, true);
  const rodas = [], molde = {};
  [[1, 1.24], [-1, 1.24], [1, -1.20], [-1, -1.20]].forEach(([s, e], i) => {
    const suporte = grupo('roda_' + i, carro, [s * 0.675, CY, e]);  // esterça (rotation.y)
    const giro = grupo('giro', suporte);                            // gira (rotation.x)
    giro.userData.origem = [s * 0.675, CY, e];
    const p = [s * 0.675, CY, e];
    por(pneu, 'pneu', giro, p);
    const k = molde[s] || (molde[s] = {
      fundo: torno([[0.20, s * 0.04], [0, s * 0.04]], 10, s > 0),
      aro: torno([[0.205, s * 0.06], [0.195, s * 0.094], [0.165, s * 0.082], [0.135, s * 0.065]], 14, s > 0),
      calota: torno([[0.135, s * 0.065], [0.105, s * 0.10], [0.055, s * 0.114], [0, s * 0.118]], 12, s > 0)
    });
    por(k.fundo, 'preto', giro, p);
    por(k.aro, 'cromo', giro, p);
    por(k.calota, 'cromo', giro, p);
    for (let j = 0; j < 6; j++) {
      const a = j * Math.PI / 3 + 0.2;
      por(caixa(0.014, 0.022, 0.056), 'preto', giro, [p[0] + s * 0.086, p[1] + Math.sin(a) * 0.158, p[2] + Math.cos(a) * 0.158], Math.PI / 2 - a);
    }
    rodas.push({ suporte, giro, dianteira: e > 0 });
  });

  // ===== cria as malhas =====
  const comSombra = ['verde', 'pneu'];
  baldes.forEach((cores, alvo) => {
    Object.keys(cores).forEach(cor => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(cores[cor].p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(cores[cor].n, 3));
      const m = new THREE.Mesh(geo, mat[cor]);
      m.castShadow = comSombra.includes(cor);
      if (cor === 'vidro') m.renderOrder = 2;
      alvo.add(m);
    });
  });
  dentro.forEach(g => g.visible = false);

  // ===== letreiros =====
  function placa(texto, w, h, pos, rotY, emblema, alvo = carro, rotX = 0) {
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
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rotX, rotY, 0);
    alvo.add(m);
  }
  placa('WMC', 0.24, 0.065, [0, 0.755, 2.104], 0, true, carro, -0.19);
  placa('B A R Ã O', 0.48, 0.12, [0, 0.80, -2.062], Math.PI);

  carro.userData = {
    rodas, portas, capo, tampa, volante,
    abrirCapo: v => {
      capo.rotation.x = v ? -0.9 : 0;
      [motor, bateria, radiador].forEach(g => g.visible = v);
    },
    abrirPortaMalas: v => { tampa.rotation.x = v ? 1.0 : 0; estepe.visible = v; }
  };
  carro.position.set(x, 0, z);
  carro.rotation.y = graus * Math.PI / 180;
  scene.add(carro);
  return carro;
};

// Barão 76 (Chevette Tubarão) - versão otimizada 100% em código, FrontSide + texturas procedurais
// Uso: criarBarao76Novo(THREE, scene, x, z, graus);
window.criarBarao76Novo = function (THREE, scene, x = -17.3, z = -15.1, graus = -32, opts = null) {
  const isPlayable = !!(opts && opts.playable);
  const lam = (cor, side = THREE.FrontSide, em = 0x000000) =>
    new THREE.MeshLambertMaterial({ color: cor, emissive: em, side });
  const pho = (cor, spec = 0x555555, shin = 50, em = 0x000000, side = THREE.FrontSide) =>
    new THREE.MeshPhongMaterial({ color: cor, specular: spec, shininess: shin, emissive: em, side });

  const mat = {
    lataria: pho(0x1d7033, 0xa2e6aa, 72, 0x031107),
    preto: lam(0x181a1d),
    grafite: lam(0x2b2f36),
    borracha: lam(0x292b2f),
    pneu: lam(0x1c1d1f),
    cromo: pho(0xe4e8ee, 0xffffff, 120, 0x16191e),
    aco: lam(0xb0b7c0),
    couro: lam(0xc68e54),
    couroEsc: lam(0xa26c3b),
    costura: lam(0x452a15),
    laranja: lam(0xe87b12, THREE.FrontSide, 0x240f00),
    vermelho: lam(0xc21e1a, THREE.FrontSide, 0x220404),
    farol: lam(0xf5f4e8, THREE.FrontSide, 0x2b2a1e),
    motor: lam(0x6d7278),
    tampaValv: lam(0x1e5c9e),
    espelho: lam(0xbfd3df, THREE.FrontSide, 0x202b33),
    vidro: new THREE.MeshLambertMaterial({
      color: 0x699fb0,
      transparent: true, opacity: 0.32, depthWrite: false, side: THREE.FrontSide
    })
  };

  // ===== texturas procedurais leves (canvas) =====
  function mkCanvas(w, h, fn) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 2;
    return t;
  }
  const texFarol = mkCanvas(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
    gr.addColorStop(0, '#fffef4');
    gr.addColorStop(0.32, '#f2efd8');
    gr.addColorStop(0.76, '#c9cfd6');
    gr.addColorStop(1, '#7a828c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 2;
    for (let i = 10; i < w; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); }
    g.strokeStyle = 'rgba(90,98,110,0.35)'; g.lineWidth = 3;
    [24, 42, 56].forEach(r => { g.beginPath(); g.arc(w / 2, h / 2, r, 0, Math.PI * 2); g.stroke(); });
  });
  function texLanterna(espelhar) {
    return mkCanvas(256, 64, (g, w, h) => {
      g.fillStyle = '#18191b'; g.fillRect(0, 0, w, h);
      const draw = (x0, ww, cor) => { g.fillStyle = cor; g.fillRect(x0, 5, ww, h - 10); };
      if (!espelhar) {
        draw(5, 68, '#eb7f12'); draw(77, 118, '#c81c18'); draw(199, 52, '#ebecf0');
      } else {
        draw(5, 52, '#ebecf0'); draw(61, 118, '#c81c18'); draw(183, 68, '#eb7f12');
      }
      g.fillStyle = 'rgba(255,255,255,0.20)';
      for (let y = 9; y < h - 8; y += 6) g.fillRect(5, y, w - 10, 2);
      g.fillStyle = 'rgba(255,255,255,0.26)';
      g.fillRect(5, 6, w - 10, 6);
      g.fillStyle = 'rgba(0,0,0,0.38)';
      g.fillRect(0, h - 10, w, 5);
    });
  }
  const texPainel = mkCanvas(256, 80, (g, w, h) => {
    g.fillStyle = '#1e2024'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2d3138'; g.fillRect(6, 6, w - 12, h - 12);
    const dial = (cx, cy, r, ang) => {
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fillStyle = '#0d0f12'; g.fill();
      g.lineWidth = 3; g.strokeStyle = '#c8cdd4'; g.stroke();
      g.strokeStyle = '#dfe4ea'; g.lineWidth = 2;
      for (let k = -2.2; k <= 2.2; k += 0.55) {
        g.beginPath();
        g.moveTo(cx + Math.sin(k) * (r - 8), cy - Math.cos(k) * (r - 8));
        g.lineTo(cx + Math.sin(k) * (r - 3), cy - Math.cos(k) * (r - 3));
        g.stroke();
      }
      g.strokeStyle = '#ff5a26'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(cx, cy);
      g.lineTo(cx + Math.sin(ang) * (r - 7), cy - Math.cos(ang) * (r - 7));
      g.stroke();
    };
    dial(62, 42, 26, -1.1);
    dial(130, 42, 22, 0.35);
    g.fillStyle = '#22c55e'; g.fillRect(172, 22, 10, 6);
    g.fillStyle = '#ef4444'; g.fillRect(188, 22, 10, 6);
    g.fillStyle = '#111317'; g.fillRect(168, 38, 72, 24);
    g.fillStyle = '#d4d8de'; g.fillRect(176, 48, 56, 4);
  });
  function texSelo(texto, fundo, borda, corTxt, hexagono = false) {
    return mkCanvas(256, 64, (g, w, h) => {
      if (hexagono) {
        g.beginPath();
        [[8, 32], [44, 6], [212, 6], [248, 32], [212, 58], [44, 58]].forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
        g.closePath();
        g.fillStyle = fundo; g.fill();
        g.lineWidth = 6; g.strokeStyle = borda; g.stroke();
      } else {
        g.fillStyle = fundo; g.fillRect(0, 0, w, h);
        if (borda) { g.lineWidth = 5; g.strokeStyle = borda; g.strokeRect(3, 3, w - 6, h - 6); }
      }
      g.fillStyle = corTxt;
      g.font = 'bold 34px Arial';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(texto, w / 2, h / 2 + 2);
    });
  }

  // ===== geradores de geometria com normais rigorosamente para fora =====
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const nova = () => ({ p: [], n: [] });
  function tri(g, a, b, c, na, nb, nc) {
    const f = na ? null : norm(cruz(sub(b, a), sub(c, a)));
    g.p.push(...a, ...b, ...c);
    g.n.push(...(na || f), ...(nb || f), ...(nc || f));
  }
  function grade(linhas, flip = false) {
    const g = nova(), R = linhas.length, C = linhas[0].length;
    const nr = linhas.map((l, i) => l.map((_, j) => {
      const du = sub(linhas[Math.min(i + 1, R - 1)][j], linhas[Math.max(i - 1, 0)][j]);
      const dv = sub(linhas[i][Math.min(j + 1, C - 1)], linhas[i][Math.max(j - 1, 0)]);
      const n = norm(cruz(du, dv));
      return flip ? [-n[0], -n[1], -n[2]] : n;
    }));
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) {
      const A = linhas[i][j], B = linhas[i + 1][j], D = linhas[i][j + 1], E = linhas[i + 1][j + 1];
      if (!flip) {
        tri(g, A, B, E, nr[i][j], nr[i + 1][j], nr[i + 1][j + 1]);
        tri(g, A, E, D, nr[i][j], nr[i + 1][j + 1], nr[i][j + 1]);
      } else {
        tri(g, A, E, B, nr[i][j], nr[i + 1][j + 1], nr[i + 1][j]);
        tri(g, A, D, E, nr[i][j], nr[i][j + 1], nr[i + 1][j + 1]);
      }
    }
    return g;
  }
  function leque(pontos, flip = false) {
    const g = nova(), c = [0, 0, 0];
    pontos.forEach(p => p.forEach((v, k) => c[k] += v / pontos.length));
    pontos.forEach((p, i) => {
      const q = pontos[(i + 1) % pontos.length];
      if (!flip) tri(g, c, p, q); else tri(g, c, q, p);
    });
    return g;
  }
  function caixa(w, h, d) {
    const g = nova(), a = w / 2, b = h / 2, c = d / 2;
    const v = i => [i & 1 ? a : -a, i & 2 ? b : -b, i & 4 ? c : -c];
    [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]].forEach(f => {
      tri(g, v(f[0]), v(f[1]), v(f[2])); tri(g, v(f[0]), v(f[2]), v(f[3]));
    });
    return g;
  }
  function tubo(pts, r, lados = 6) {
    const aneis = pts.map((p, i) => {
      const t = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
      const u = norm(cruz(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), w = cruz(t, u);
      const anel = [];
      for (let k = 0; k <= lados; k++) {
        const a = k / lados * Math.PI * 2;
        anel.push([0, 1, 2].map(e => p[e] + r * (u[e] * Math.cos(a) + w[e] * Math.sin(a))));
      }
      return anel;
    });
    const g = grade(aneis, true);
    [aneis[0], aneis[aneis.length - 1]].forEach((a, idx) => {
      const tampa = leque(a.slice(0, lados), idx === 0);
      g.p.push(...tampa.p); g.n.push(...tampa.n);
    });
    return g;
  }
  function torno(perfil, seg = 16, flip = false) {
    const linhas = perfil.map(([r, px]) => {
      const l = [];
      for (let k = 0; k <= seg; k++) {
        const a = k / seg * Math.PI * 2;
        l.push([px, r * Math.cos(a), r * Math.sin(a)]);
      }
      return l;
    });
    return grade(linhas, flip);
  }
  function rotYParaZ(g) {
    const out = nova();
    for (let i = 0; i < g.p.length; i += 3) {
      out.p.push(-g.p[i + 2], g.p[i + 1], g.p[i]);
      out.n.push(-g.n[i + 2], g.n[i + 1], g.n[i]);
    }
    return out;
  }

  // ===== batching por grupo e material (poucos draw calls) =====
  const carro = new THREE.Group();
  carro.name = 'barao_76_novo';
  const baldes = new Map();
  function grupo(nome, pai = carro, pos) {
    const g = new THREE.Group();
    g.name = nome;
    if (pos) g.position.set(pos[0], pos[1], pos[2]);
    g.userData.origem = pos || [0, 0, 0];
    pai.add(g);
    return g;
  }
  function por(geo, cor, alvo = carro, pos = [0, 0, 0], rotX = 0) {
    if (!baldes.has(alvo)) baldes.set(alvo, {});
    const b = baldes.get(alvo)[cor] || (baldes.get(alvo)[cor] = nova());
    const o = alvo.userData.origem || [0, 0, 0];
    const cx = Math.cos(rotX), sx = Math.sin(rotX);
    for (let i = 0; i < geo.p.length; i += 3) {
      const px = geo.p[i], py = geo.p[i + 1], pz = geo.p[i + 2];
      const nx = geo.n[i], ny = geo.n[i + 1], nz = geo.n[i + 2];
      const wy = py * cx - pz * sx + pos[1];
      const wz = py * sx + pz * cx + pos[2];
      b.p.push(px + pos[0] - o[0], wy - o[1], wz - o[2]);
      b.n.push(nx, ny * cx - nz * sx, ny * sx + nz * cx);
    }
  }

  // ===== proporções clássicas do Chevette Tubarão 1976 =====
  const curva = (tab, v) => {
    if (v <= tab[0][0]) return tab[0][1];
    for (let i = 1; i < tab.length; i++) if (v <= tab[i][0]) {
      const [a, b] = [tab[i - 1], tab[i]];
      return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]);
    }
    return tab[tab.length - 1][1];
  };
  const cintura = v => curva([
    [-2.02, 0.80], [-1.92, 0.85], [-1.36, 0.88], [-0.58, 0.89],
    [0.72, 0.885], [1.18, 0.855], [1.68, 0.79], [1.96, 0.735], [2.04, 0.71]
  ], v);
  const meia = v => curva([
    [-2.02, 0.69], [-1.92, 0.745], [-1.62, 0.775], [-0.95, 0.785],
    [0.0, 0.78], [1.12, 0.78], [1.62, 0.76], [1.88, 0.735], [2.04, 0.695]
  ], v);
  const perfil = y => curva([
    [0.26, 0.90], [0.38, 0.965], [0.54, 0.995], [0.68, 1.0],
    [0.72, 0.992], [0.80, 0.978], [0.89, 0.945]
  ], y);
  // inclinação autêntica de "tubarão" no bico dianteiro e fechamento traseiro
  const zFrente = y => curva([[0.29, 1.93], [0.44, 1.96], [0.50, 1.98], [0.62, 2.01], [0.71, 2.04], [0.74, 2.048]], y);
  const zTraseira = y => curva([[0.34, -1.93], [0.46, -1.98], [0.62, -2.02], [0.80, -2.00], [0.84, -1.98]], y);
  const EIXOS = [1.18, -1.215], RA = 0.345, CY = 0.30;
  const base = v => {
    let y = curva([[-2.02, 0.34], [-1.72, 0.26], [1.72, 0.26], [2.04, 0.29]], v);
    EIXOS.forEach(e => {
      const d = v - e;
      if (Math.abs(d) < RA) y = Math.max(y, CY + Math.sqrt(RA * RA - d * d));
    });
    return y;
  };
  const passos = (z0, z1) => {
    const s = [z0, z1];
    for (let v = z0; v < z1; v += 0.22) s.push(v);
    [-1.92, -1.80, -1.66, -1.52, -1.36].forEach(v => {
      if (v > z0 && v < z1) s.push(v);
    });
    EIXOS.forEach(e => [-1, -0.94, -0.8, -0.55, -0.28, 0, 0.28, 0.55, 0.8, 0.94, 1].forEach(k => {
      const v = e + k * RA;
      if (v > z0 && v < z1) s.push(v);
    }));
    const ord = s.sort((a, b) => a - b);
    const out = [ord[0]];
    for (let i = 1; i < ord.length; i++) {
      if (ord[i] - out[out.length - 1] > 0.002) out.push(ord[i]);
    }
    if (out[out.length - 1] < z1) out[out.length - 1] = z1;
    return out;
  };

  const ptLat = (s, v, y, ehDiant = false, ehTras = false, offX = 0) => {
    const tF = ehDiant ? Math.max(0, (v - 1.66) / (2.04 - 1.66)) : 0;
    const tT = ehTras ? Math.max(0, (-1.66 - v) / 0.36) : 0;
    const z = v + tF * (zFrente(y) - 2.04) + tT * (zTraseira(y) + 2.02);
    return [s * (meia(v) * perfil(y) + offX), y, z];
  };
  function lado(s, z0, z1, alvo, ehDiant = false, ehTras = false) {
    por(grade(passos(z0, z1).map(v => {
      const lo = base(v), hi = cintura(v);
      const ys = [lo, ...[0.39, 0.54, 0.68, 0.72, 0.80].map(y => Math.min(Math.max(y, lo), hi)), hi];
      const linha = ys.map(y => ptLat(s, v, y, ehDiant, ehTras, 0));
      const pHi = ptLat(s, v, hi, ehDiant, ehTras, 0);
      const bx = meia(v) * perfil(hi);
      linha.push([s * (bx - 0.012), hi + 0.020, pHi[2]], [s * (bx - 0.036), hi + 0.032, pHi[2]]);
      return linha;
    }), s > 0), 'lataria', alvo);
  }
  function ladoInterno(s, z0, z1, alvo, cor = 'grafite', ehDiant = false, ehTras = false, off = -0.014) {
    por(grade(passos(z0, z1).map(v => {
      const lo = base(v), hi = cintura(v);
      const ys = [lo, ...[0.39, 0.54, 0.68, 0.72, 0.80].map(y => Math.min(Math.max(y, lo), hi)), hi];
      const linha = ys.map(y => ptLat(s, v, y, ehDiant, ehTras, off));
      const pHi = ptLat(s, v, hi, ehDiant, ehTras, off);
      const bx = meia(v) * perfil(hi) + off;
      linha.push([s * (bx - 0.012), hi + 0.010, pHi[2]], [s * (bx - 0.036), hi + 0.020, pHi[2]]);
      return linha;
    }), !(s > 0)), cor, alvo);
  }

  // ===== painéis frontal e traseiro (com face interna para não ficar transparente no cofre/porta-malas) =====
  const ysF = [0.29, 0.37, 0.44, 0.50, 0.61, 0.71, 0.735];
  const usP = [-1, -0.65, -0.25, 0, 0.25, 0.65, 1];
  por(grade(ysF.map(y => usP.map(u => [u * meia(2.04) * perfil(y), y, zFrente(y)])), true), 'lataria');
  por(grade(ysF.map(y => usP.map(u => [u * (meia(2.04) * perfil(y) - 0.010), y, zFrente(y) - 0.018])), false), 'grafite');
  por(caixa(1.36, 0.04, 0.06), 'grafite', carro, [0, 0.72, 2.01]);
  const ysT = [0.34, 0.46, 0.58, 0.68, 0.80, 0.825];
  por(grade(ysT.map(y => usP.map(u => [u * meia(-2.02) * perfil(y), y, zTraseira(y)])), false), 'lataria');
  por(grade(ysT.map(y => usP.map(u => [u * (meia(-2.02) * perfil(y) - 0.010), y, zTraseira(y) + 0.018])), true), 'grafite');

  // ===== laterais, portas com fresta rebaixada, frisos cromados e retrovisores =====
  const portas = [];
  const frisoLat = (s, z0, z1, alvo) => {
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const v = z0 + (z1 - z0) * i / 4;
      pts.push([s * (meia(v) * perfil(0.70) + 0.008), 0.70, v]);
    }
    por(tubo(pts, 0.007, 4), 'cromo', alvo);
  };
  let portinhola = null;
  let portinholaPos = null;
  [1, -1].forEach(s => {
    const n = s > 0 ? 'esq' : 'dir';
    const pl = grupo('paralama_diant_' + n);
    lado(s, 0.73, 2.04, pl, true, false);
    ladoInterno(s, 0.73, 2.04, pl, 'grafite', true, false, -0.014);
    frisoLat(s, 0.75, 1.94, pl);

    const lt = grupo('lateral_tras_' + n);
    if (s > 0 && isPlayable) {
      // vão real da portinhola do tanque logo abaixo do friso cromado (sem atravessar a caixa de roda)
      const FZ0 = -1.79, FZ1 = -1.66, FY0 = 0.562, FY1 = 0.682, FDEPTH = 0.068;
      const faixaLat = (z0, z1, getYs, cor, off, flip, comTopo) => {
        por(grade(passos(z0, z1).map(v => {
          const lo = base(v), hi = cintura(v);
          const linha = getYs(lo, hi).map(y => ptLat(1, v, y, false, true, off));
          if (comTopo) {
            const pHi = ptLat(1, v, hi, false, true, off);
            const bx = meia(v) * perfil(hi) + off;
            linha.push([bx - 0.012, hi + (off < 0 ? 0.010 : 0.020), pHi[2]], [bx - 0.036, hi + (off < 0 ? 0.020 : 0.032), pHi[2]]);
          }
          return linha;
        }), flip), cor, lt);
      };
      const ysFull = (lo, hi) => [lo, ...[0.39, 0.54, FY0, FY1, 0.72, 0.80].map(y => Math.min(Math.max(y, lo), hi)), hi];
      const ysBot = (lo) => [lo, 0.39, 0.54, FY0];
      const ysTop = (_, hi) => [FY1, 0.72, 0.80, hi];
      faixaLat(-2.02, FZ0, ysFull, 'lataria', 0, true, true);
      faixaLat(FZ1, -0.59, ysFull, 'lataria', 0, true, true);
      faixaLat(FZ0, FZ1, ysBot, 'lataria', 0, true, false);
      faixaLat(FZ0, FZ1, ysTop, 'lataria', 0, true, true);
      faixaLat(-2.02, FZ0, ysFull, 'preto', -0.014, false, true);
      faixaLat(FZ1, -0.59, ysFull, 'preto', -0.014, false, true);
      faixaLat(FZ0, FZ1, ysBot, 'preto', -0.014, false, false);
      faixaLat(FZ0, FZ1, ysTop, 'preto', -0.014, false, true);

      // nicho/cavidade interna escura do bocal
      const vsC = [FZ0, (FZ0 + FZ1) * 0.5, FZ1];
      const ysC = [FY0, (FY0 + FY1) * 0.5, FY1];
      por(grade(vsC.map(v => ysC.map(y => ptLat(1, v, y, false, true, -FDEPTH))), true), 'preto', lt);
      por(grade(vsC.map(v => [ptLat(1, v, FY1, false, true, 0), ptLat(1, v, FY1, false, true, -FDEPTH)]), false), 'preto', lt);
      por(grade(vsC.map(v => [ptLat(1, v, FY0, false, true, 0), ptLat(1, v, FY0, false, true, -FDEPTH)]), true), 'preto', lt);
      por(grade(ysC.map(y => [ptLat(1, FZ0, y, false, true, 0), ptLat(1, FZ0, y, false, true, -FDEPTH)]), false), 'preto', lt);
      por(grade(ysC.map(y => [ptLat(1, FZ1, y, false, true, 0), ptLat(1, FZ1, y, false, true, -FDEPTH)]), true), 'preto', lt);

      // portinhola curva rente à carroceria, articulada na borda dianteira (FZ1)
      portinholaPos = ptLat(1, FZ1, (FY0 + FY1) * 0.5, false, true, 0);
      portinhola = grupo('portinhola_tanque', carro, portinholaPos);
      const vsP = [FZ0 + 0.004, (FZ0 + FZ1) * 0.5, FZ1 - 0.004];
      const ysP = [FY0 + 0.004, (FY0 + FY1) * 0.5, FY1 - 0.004];
      por(grade(vsP.map(v => ysP.map(y => ptLat(1, v, y, false, true, 0.002))), true), 'lataria', portinhola);
      por(grade(vsP.map(v => ysP.map(y => ptLat(1, v, y, false, true, -0.006))), false), 'preto', portinhola);
      por(grade(vsP.map(v => [ptLat(1, v, ysP[2], false, true, 0.002), ptLat(1, v, ysP[2], false, true, -0.006)]), true), 'preto', portinhola);
      por(grade(vsP.map(v => [ptLat(1, v, ysP[0], false, true, 0.002), ptLat(1, v, ysP[0], false, true, -0.006)]), false), 'preto', portinhola);
      por(grade(ysP.map(y => [ptLat(1, vsP[0], y, false, true, 0.002), ptLat(1, vsP[0], y, false, true, -0.006)]), true), 'preto', portinhola);
      por(grade(ysP.map(y => [ptLat(1, vsP[2], y, false, true, 0.002), ptLat(1, vsP[2], y, false, true, -0.006)]), false), 'preto', portinhola);
      const pNotch = ptLat(1, FZ0 + 0.016, (FY0 + FY1) * 0.5, false, true, 0.003);
      por(caixa(0.005, 0.030, 0.008), 'preto', portinhola, pNotch);
    } else {
      lado(s, -2.02, -0.59, lt, false, true);
      ladoInterno(s, -2.02, -0.59, lt, 'preto', false, true, -0.014);
    }
    // forro interno da lateral traseira (recuado da lataria e acompanhando a nova caixa de roda arqueada)
    por(caixa(0.022, 0.214, 0.74), 'couro', lt, [s * 0.688, 0.751, -0.97]);
    por(caixa(0.022, 0.38, 0.29), 'couro', lt, [s * 0.688, 0.51, -0.735]);
    por(caixa(0.030, 0.038, 0.74), 'couroEsc', lt, [s * 0.694, 0.858, -0.97]);
    frisoLat(s, -1.94, -0.61, lt);

    // fresta curva e sem espessura (remove os blocos quadrados nos vãos sem deixar brecha)
    const fresta = (z0, z1) => {
      por(grade([z0, z1].map(v => {
        const lo = base(v), hi = cintura(v);
        return [lo, ...[0.39, 0.54, 0.68, 0.72, 0.80].map(y => Math.min(Math.max(y, lo), hi)), hi]
          .map(y => ptLat(s, v, y, false, false, -0.016));
      }), s > 0), 'preto', carro);
    };
    fresta(0.708, 0.735);
    fresta(-0.595, -0.564);
    por(caixa(0.03, 0.045, 1.64), 'preto', carro, [s * 0.68, 0.27, 0.02]);

    const porta = grupo('porta_' + n, carro, [s * 0.75, 0, 0.715]);
    lado(s, -0.568, 0.712, porta);
    // lado interno pintado + bordas curvas acompanhando o perfil (sem cantos quadrados saltando)
    ladoInterno(s, -0.568, 0.712, porta, 'lataria', false, false, -0.014);
    const fechaBordaPorta = (zp, ehFrente) => {
      const lo = base(zp), hi = cintura(zp);
      const ysB = [lo, ...[0.39, 0.54, 0.68, 0.72, 0.80].map(y => Math.min(Math.max(y, lo), hi)), hi];
      por(grade([
        ysB.map(y => ptLat(s, zp, y, false, false, 0)),
        ysB.map(y => ptLat(s, zp, y, false, false, -0.018))
      ], ehFrente ? s > 0 : s < 0), 'lataria', porta);
    };
    fechaBordaPorta(0.712, true);
    fechaBordaPorta(-0.568, false);
    por(caixa(0.022, 0.016, 1.27), 'preto', porta, [s * 0.688, 0.272, 0.072]);
    frisoLat(s, -0.56, 0.70, porta);
    // chapa interna da porta (estruturas, aberturas de serviço, pino da trava e vão do futuro alto-falante)
    por(caixa(0.012, 0.48, 0.09), 'lataria', porta, [s * 0.709, 0.57, 0.615]);
    por(caixa(0.012, 0.48, 0.09), 'lataria', porta, [s * 0.709, 0.57, -0.475]);
    por(caixa(0.012, 0.075, 1.06), 'lataria', porta, [s * 0.709, 0.78, 0.072]);
    por(caixa(0.012, 0.065, 1.06), 'lataria', porta, [s * 0.709, 0.36, 0.072]);
    por(caixa(0.010, 0.36, 0.075), 'lataria', porta, [s * 0.709, 0.57, 0.09]);
    // recortes escuros de acesso mecânico
    por(caixa(0.008, 0.24, 0.36), 'preto', porta, [s * 0.714, 0.56, -0.14]);
    por(caixa(0.008, 0.16, 0.11), 'preto', porta, [s * 0.714, 0.60, -0.39]);
    por(caixa(0.008, 0.14, 0.20), 'preto', porta, [s * 0.714, 0.66, 0.28]);
    // trilho da máquina do vidro e tirante da fechadura
    por(tubo([[s * 0.710, 0.39, -0.02], [s * 0.710, 0.73, -0.26]], 0.005, 4), 'aco', porta);
    por(tubo([[s * 0.710, 0.39, -0.24], [s * 0.710, 0.71, -0.04]], 0.005, 4), 'aco', porta);
    por(tubo([[s * 0.709, 0.665, 0.22], [s * 0.709, 0.665, -0.42]], 0.0035, 4), 'aco', porta);
    // furação circular do alto-falante (canto dianteiro inferior) + chicote preparado
    const spkHole = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.006, 14), mat.preto);
    spkHole.rotation.z = Math.PI / 2;
    spkHole.position.set(-s * 0.036, 0.475, -0.260);
    porta.add(spkHole);
    const spkRingPts = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      spkRingPts.push([s * 0.707, 0.475 + Math.sin(a) * 0.072, 0.455 + Math.cos(a) * 0.072]);
    }
    por(tubo(spkRingPts, 0.005, 5), 'aco', porta);
    por(tubo([[s * 0.706, 0.495, 0.525], [s * 0.705, 0.525, 0.555], [s * 0.706, 0.545, 0.535]], 0.0024, 4), 'vermelho', porta);
    por(tubo([[s * 0.706, 0.490, 0.528], [s * 0.705, 0.518, 0.560], [s * 0.706, 0.540, 0.540]], 0.0024, 4), 'grafite', porta);
    // buchas dos 4 parafusos do forro e pino da trava da porta
    [[0.785, 0.585], [0.372, 0.585], [0.785, -0.405], [0.372, -0.405]].forEach(([by, bz]) => {
      por(caixa(0.008, 0.022, 0.022), 'grafite', porta, [s * 0.704, by, bz]);
    });
    por(tubo([[s * 0.704, 0.850, -0.44], [s * 0.704, 0.910, -0.44]], 0.004, 5), 'aco', porta);
    por(tubo([[s * 0.704, 0.892, -0.44], [s * 0.704, 0.918, -0.44]], 0.007, 6), 'preto', porta);

    // forro interno removível em grupo próprio (separado da lataria para encaixar/retirar)
    const forro = new THREE.Group();
    forro.name = s > 0 ? 'forro_porta_esq' : 'forro_porta_dir';
    forro.userData.origem = [s * 0.75, 0, 0.715];
    porta.add(forro);

    // placa principal, faixa inferior e faixa superior + bolha vinílica junto ao vidro
    por(caixa(0.018, 0.51, 1.20), 'couro', forro, [s * 0.692, 0.585, 0.072]);
    por(caixa(0.020, 0.076, 1.19), 'couroEsc', forro, [s * 0.688, 0.372, 0.072]);
    por(caixa(0.020, 0.110, 1.19), 'couroEsc', forro, [s * 0.688, 0.780, 0.072]);
    por(caixa(0.028, 0.044, 1.21), 'preto', forro, [s * 0.693, 0.858, 0.072]);
    por(tubo([[s * 0.679, 0.876, -0.525], [s * 0.679, 0.876, 0.665]], 0.010, 5), 'couroEsc', forro);
    // frisos horizontais cromados e costuras verticais clássicas
    por(tubo([[s * 0.677, 0.725, -0.520], [s * 0.677, 0.725, 0.665]], 0.005, 5), 'cromo', forro);
    por(tubo([[s * 0.677, 0.410, -0.520], [s * 0.677, 0.410, 0.665]], 0.004, 4), 'cromo', forro);
    [-0.34, -0.14, 0.06, 0.26, 0.46].forEach((pz) => {
      por(caixa(0.005, 0.295, 0.010), 'costura', forro, [s * 0.680, 0.568, pz]);
    });
    // puxador / apoio de braço anatômico com filete cromado
    por(caixa(0.056, 0.036, 0.34), 'couroEsc', forro, [s * 0.654, 0.568, 0.07]);
    por(caixa(0.046, 0.016, 0.22), 'preto', forro, [s * 0.658, 0.544, 0.07]);
    por(caixa(0.044, 0.056, 0.048), 'couroEsc', forro, [s * 0.666, 0.538, 0.21]);
    por(caixa(0.044, 0.056, 0.048), 'couroEsc', forro, [s * 0.666, 0.538, -0.07]);
    por(tubo([[s * 0.625, 0.570, -0.09], [s * 0.625, 0.570, 0.23]], 0.0045, 4), 'cromo', forro);
    // concha da maçaneta interna + gatilho cromado
    por(caixa(0.014, 0.052, 0.115), 'preto', forro, [s * 0.678, 0.665, 0.21]);
    por(caixa(0.010, 0.038, 0.096), 'grafite', forro, [s * 0.675, 0.665, 0.21]);
    por(caixa(0.012, 0.018, 0.076), 'cromo', forro, [s * 0.669, 0.665, 0.20]);
    // manivela do vidro
    por(caixa(0.014, 0.034, 0.034), 'preto', forro, [s * 0.677, 0.635, 0.39]);
    por(tubo([[s * 0.671, 0.635, 0.39], [s * 0.666, 0.592, 0.445]], 0.006, 5), 'cromo', forro);
    por(tubo([[s * 0.666, 0.592, 0.445], [s * 0.640, 0.592, 0.445]], 0.011, 6), 'preto', forro);
    // porta-trecos inferior discreto (mantendo área frontal livre para futuro alto-falante)
    por(caixa(0.016, 0.092, 0.48), 'couroEsc', forro, [s * 0.670, 0.415, -0.08]);
    por(caixa(0.014, 0.014, 0.45), 'preto', forro, [s * 0.676, 0.462, -0.08]);
    por(caixa(0.018, 0.014, 0.48), 'couroEsc', forro, [s * 0.676, 0.372, -0.08]);
    por(caixa(0.018, 0.090, 0.014), 'couroEsc', forro, [s * 0.676, 0.415, -0.315]);
    por(caixa(0.018, 0.090, 0.014), 'couroEsc', forro, [s * 0.676, 0.415, 0.155]);
    // maçaneta cromada externa
    por(caixa(0.012, 0.040, 0.145), 'preto', porta, [s * 0.768, 0.785, -0.39]);
    por(caixa(0.026, 0.020, 0.125), 'cromo', porta, [s * 0.782, 0.785, -0.39]);
    // retrovisor externo clássico arredondado (base na porta, haste articulada, carcaça abaulada e aro recuado)
    por(caixa(0.010, 0.044, 0.056), 'borracha', porta, [s * 0.739, 0.903, 0.545]);
    por(caixa(0.012, 0.034, 0.044), 'cromo', porta, [s * 0.745, 0.903, 0.545]);
    por(tubo([
      [s * 0.744, 0.904, 0.545],
      [s * 0.790, 0.928, 0.541],
      [s * 0.835, 0.953, 0.532]
    ], 0.0105, 6), 'cromo', porta);
    por(tubo([[s * 0.822, 0.946, 0.535], [s * 0.840, 0.956, 0.530]], 0.014, 6), 'preto', porta);

    const mirCx = s * 0.890, mirCy = 0.960;
    const mirHw = 0.072, mirHh = 0.044;
    const mirAnel = (escX, escY, pz) => {
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.22);
        const sy = Math.sign(sa) * Math.pow(Math.abs(sa), 0.22);
        const topo = sa > 0 ? 0.0015 * (s * ca) : 0;
        pts.push([mirCx + sx * mirHw * escX, mirCy + (sy * mirHh + topo) * escY, pz]);
      }
      return pts;
    };
    const mirCasca = [
      mirAnel(1.00, 1.00, 0.494),
      mirAnel(1.02, 1.02, 0.508),
      mirAnel(0.99, 0.98, 0.526),
      mirAnel(0.86, 0.84, 0.544),
      mirAnel(0.58, 0.56, 0.556),
      mirAnel(0.18, 0.18, 0.562),
      mirAnel(0.01, 0.01, 0.563)
    ];
    por(grade(mirCasca, true), 'cromo', porta);
    por(grade([mirAnel(1.00, 1.00, 0.494), mirAnel(0.93, 0.92, 0.497)], false), 'cromo', porta);
    por(grade([mirAnel(0.93, 0.92, 0.497), mirAnel(0.90, 0.89, 0.5015)], false), 'borracha', porta);
    por(leque(mirAnel(0.90, 0.89, 0.5015).slice(0, -1), true), 'borracha', porta);
    por(caixa(0.110, 0.062, 0.002), 'espelho', porta, [mirCx, mirCy, 0.500]);
    portas.push(porta);

    // caixas de roda fechadas e abas de para-lama arredondadas
    EIXOS.forEach(e => {
      const aneis = [[0, -0.042], [0.006, 0.026], [0.042, 0.018], [0.072, -0.002]].map(([dr, sai]) => {
        const l = [];
        for (let i = 0; i <= 12; i++) {
          const a = -0.05 + i / 12 * (Math.PI + 0.1), r = RA + dr;
          const y = CY + Math.sin(a) * r, v = e + Math.cos(a) * r;
          l.push([s * (meia(v) * perfil(y) + sai), y, v]);
        }
        return l;
      });
      por(grade(aneis, s > 0), 'lataria');
      if (e > 0) {
        por(caixa(0.03, 0.42, 0.78), 'grafite', carro, [s * 0.49, 0.48, e]);
        por(caixa(0.28, 0.03, 0.78), 'grafite', carro, [s * 0.61, 0.68, e]);
      } else {
        // caixa de roda traseira compacta, arredondada e forrada no interior (preto por fora, couroEsc por dentro)
        const rArch = Math.min(RA - 0.008, 0.338);
        const xIn = 0.542;
        const nSeg = 10;
        const segLen = (Math.PI * rArch) / nSeg + 0.014;
        const discPts = [];
        for (let i = 0; i <= nSeg; i++) {
          const a = (i / nSeg) * Math.PI;
          discPts.push([s * xIn, CY + Math.sin(a) * rArch, e + Math.cos(a) * rArch]);
        }
        const discOut = discPts.map(([px, py, pz]) => [px + s * 0.014, py, pz]);
        por(leque(discPts, s < 0), 'couroEsc', carro);
        por(leque(discOut, s > 0), 'preto', carro);
        if (CY > 0.28) {
          por(caixa(0.014, CY - 0.28, rArch * 2), 'preto', carro, [s * (xIn + 0.007), (CY + 0.28) * 0.5, e]);
        }
        for (let i = 0; i < nSeg; i++) {
          const a = ((i + 0.5) / nSeg) * Math.PI;
          const ay = CY + Math.sin(a) * rArch;
          const az = e + Math.cos(a) * rArch;
          const xO = Math.max(xIn + 0.04, meia(az) * perfil(ay) - 0.010);
          por(caixa(xO - xIn, 0.016, segLen), 'preto', carro, [s * ((xIn + xO) * 0.5), ay, az], Math.PI / 2 - a);
          if (az >= -1.36) {
            const rCov = rArch + 0.010;
            const ayC = CY + Math.sin(a) * rCov;
            const azC = e + Math.cos(a) * rCov;
            const xOC = Math.max(xIn + 0.03, xO - 0.012);
            por(caixa(xOC - xIn, 0.005, segLen), 'couroEsc', carro, [s * ((xIn + xOC) * 0.5), ayC, azC], Math.PI / 2 - a);
          }
        }
        // fecha o triângulo acima da rampa frontal da caixa de roda com forro caramelo
        const ysCover = [];
        for (let i = 6; i >= 0; i--) {
          const a = (i / 6) * (Math.PI * 0.5);
          const az = e + Math.cos(a) * rArch;
          const ay = Math.min(0.652, CY + Math.sin(a) * (rArch + 0.008));
          ysCover.push([[s * 0.677, ay, az], [s * 0.677, 0.652, az]]);
        }
        por(grade(ysCover, s < 0), 'couro', carro);
      }
    });

    // curvas compartilhadas do teto e coluna A (vedação exata sem brechas)
    const yTetoBorda = v => curva([[-0.84, 1.268], [-0.56, 1.318], [-0.18, 1.337], [0.16, 1.322], [0.34, 1.294]], v);
    const xTetoBorda = v => curva([[-0.84, 0.608], [-0.56, 0.628], [-0.18, 0.632], [0.16, 0.628], [0.34, 0.610]], v);
    const pA = t => {
      const k0 = (1 - t) * (1 - 2 * t), k1 = 4 * t * (1 - t), k2 = t * (2 * t - 1);
      return [
        s * (k0 * 0.695 + k1 * 0.655 + k2 * 0.605),
        k0 * 0.916 + k1 * 1.125 + k2 * 1.295,
        k0 * 0.78 + k1 * 0.54 + k2 * 0.34
      ];
    };
    const vsTeto = [0.34, 0.16, -0.18, -0.56, -0.84];

    // colunas A, B, fechamento da base da coluna A, arco do teto, calha e coluna C
    por(tubo([0, 0.25, 0.5, 0.75, 1].map(pA), 0.029, 6), 'lataria');
    const gTras = [[s * 0.714, 0.916, 0.708], [s * 0.684, 1.015, 0.648], [s * 0.665, 1.105, 0.558]];
    const gFrente = [pA(0), pA(0.22), pA(0.45)];
    por(grade([gTras, gFrente], s > 0), 'lataria');
    por(grade([
      gTras.map(p => [p[0] - s * 0.018, p[1], p[2]]),
      gFrente.map(p => [p[0] - s * 0.018, p[1], p[2]])
    ], !(s > 0)), 'preto');
    por(tubo([[s * 0.72, 0.918, -0.578], [s * 0.626, 1.315, -0.538]], 0.026, 6), 'lataria');
    por(tubo(vsTeto.map(v => [s * xTetoBorda(v), yTetoBorda(v) - 0.004, v]), 0.030, 6), 'lataria');
    // calha de chuva cromada acompanhando exatamente o arco do teto
    por(tubo(vsTeto.map(v => [s * (xTetoBorda(v) + 0.024), yTetoBorda(v) + 0.002, v]), 0.008, 4), 'cromo');
    // coluna C larga sólida + forro escuro interno
    por(grade([
      [[s * 0.72, 0.90, -1.36], [s * 0.665, 1.10, -1.10], [s * 0.60, 1.268, -0.84]],
      [[s * 0.725, 0.90, -0.96], [s * 0.675, 1.11, -0.81], [s * 0.62, 1.298, -0.65]]
    ], s > 0), 'lataria');
    por(grade([
      [[s * 0.695, 0.90, -1.35], [s * 0.64, 1.10, -1.09], [s * 0.578, 1.258, -0.83]],
      [[s * 0.70, 0.90, -0.96], [s * 0.65, 1.11, -0.81], [s * 0.595, 1.288, -0.65]]
    ], !(s > 0)), 'preto');
    for (let i = 0; i < 4; i++) {
      const t = (i + 1) / 5;
      const x1 = s * (0.72 + (0.60 - 0.72) * t + 0.011);
      const y1 = 0.92 + (1.25 - 0.92) * t;
      const zA = -1.29 + (-0.90 - (-1.29)) * t;
      const zB = -1.04 + (-0.72 - (-1.04)) * t;
      por(tubo([[x1, y1, zA], [x1, y1, zB]], 0.007, 4), 'preto');
    }

    // vidros da porta e lateral traseiro vedando na coluna A, arco do teto, colunas B e C
    const pPortaF = t => {
      const k0 = (1 - t) * (1 - 2 * t), k1 = 4 * t * (1 - t), k2 = t * (2 * t - 1);
      return [
        s * (k0 * 0.710 + k1 * 0.662 + k2 * 0.610),
        k0 * 0.918 + k1 * 1.116 + k2 * (yTetoBorda(0.326) - 0.020),
        k0 * 0.708 + k1 * 0.518 + k2 * 0.326
      ];
    };
    const pVidroPorta = (u, t) => {
      const f = pPortaF(t);
      const r = [
        s * (0.714 + (0.628 - 0.714) * t),
        0.922 + (yTetoBorda(-0.528) - 0.020 - 0.922) * t,
        -0.560 + (-0.528 - (-0.560)) * t
      ];
      const z = f[2] + (r[2] - f[2]) * u;
      const yB = cintura(z) + 0.032;
      const yT = yTetoBorda(z) - 0.020;
      const xB = meia(z) * perfil(cintura(z)) - 0.024;
      const xT = xTetoBorda(z) - 0.002;
      const bulge = 0.012 * Math.sin(t * Math.PI) * Math.sin(u * Math.PI);
      return [s * (xB + (xT - xB) * t + bulge), yB + (yT - yB) * t, z];
    };
    const usVP = [0, 0.25, 0.5, 0.75, 1];
    const tsVP = [0, 0.33, 0.67, 1];
    const portaAlvo = portas[portas.length - 1];
    por(grade(usVP.map(u => tsVP.map(t => pVidroPorta(u, t)))), 'vidro', portaAlvo);
    por(tubo(usVP.map(u => pVidroPorta(u, 0)), 0.011, 4), 'borracha', portaAlvo);
    por(tubo(usVP.map(u => pVidroPorta(u, 1)), 0.011, 4), 'borracha', portaAlvo);
    por(tubo(tsVP.map(t => pVidroPorta(0, t)), 0.011, 4), 'borracha', portaAlvo);
    por(tubo(tsVP.map(t => pVidroPorta(1, t)), 0.011, 4), 'borracha', portaAlvo);
    por(tubo(tsVP.map(t => pVidroPorta(0.20 - 0.06 * t, t)), 0.007, 4), 'cromo', portaAlvo);

    const pVidroTras = (u, t) => {
      const zF = -0.605 + (-0.562 - (-0.605)) * t;
      const zR = -0.970 + (-0.665 - (-0.970)) * t;
      const z = zF + (zR - zF) * u;
      const yB = cintura(z) + 0.032;
      const yT = yTetoBorda(z) - 0.020;
      const xB = meia(z) * perfil(cintura(z)) - 0.024;
      const xT = xTetoBorda(z) - 0.002;
      const bulge = 0.008 * Math.sin(t * Math.PI);
      return [s * (xB + (xT - xB) * t + bulge), yB + (yT - yB) * t, z];
    };
    const usVT = [0, 0.5, 1];
    const tsVT = [0, 0.5, 1];
    por(grade(usVT.map(u => tsVT.map(t => pVidroTras(u, t)))), 'vidro');
    por(tubo(usVT.map(u => pVidroTras(u, 0)), 0.011, 4), 'borracha');
    por(tubo(usVT.map(u => pVidroTras(u, 1)), 0.011, 4), 'borracha');
    por(tubo(tsVT.map(t => pVidroTras(0, t)), 0.011, 4), 'borracha');
    por(tubo(tsVT.map(t => pVidroTras(1, t)), 0.011, 4), 'borracha');
  });

  // ===== teto, para-brisa e vigia traseiro com curvatura dupla, capô com vinco central e porta-malas =====
  const arcoTeto = u => 0.052 * (1 - u * u * Math.abs(u));
  const arcoZ = (u, bow) => bow * (1 - u * u);
  const usTeto = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
  const zTeto = (v, u) => {
    const t = (v + 0.84) / 1.18;
    return v + (-0.032 + 0.068 * t) * (1 - u * u);
  };
  const zt = [[-0.84, 1.27], [-0.56, 1.32], [-0.18, 1.34], [0.16, 1.325], [0.34, 1.295]];
  por(grade(zt.map(([v, y]) => usTeto.map(u =>
    [u * (v < -0.65 || v > 0.22 ? 0.61 : 0.63), y + arcoTeto(u), zTeto(v, u)])), false), 'lataria');
  por(grade(zt.map(([v, y]) => [-0.94, -0.5, 0, 0.5, 0.94].map(u =>
    [u * (v < -0.65 || v > 0.22 ? 0.585 : 0.605), y - 0.014 + 0.048 * (1 - u * u * Math.abs(u)), zTeto(v, u)])), true), 'preto');

  // para-brisa e vigia traseiro acompanhando exatamente o arco do teto, colunas e capô/tampa
  const pParaBrisa = (u, t, dz = 0) => {
    const b = [u * 0.695, 0.916 + 0.036 * (1 - u * u), 0.78 + arcoZ(u, 0.038)];
    const tp = [u * 0.605, 1.295 + arcoTeto(u), 0.34 + arcoZ(u, 0.036)];
    const m = [u * 0.655, 1.125 + 0.036 * (1 - u * u), 0.54 + arcoZ(u, 0.044)];
    const k0 = (1 - t) * (1 - 2 * t), k1 = 4 * t * (1 - t), k2 = t * (2 * t - 1);
    return [
      k0 * b[0] + k1 * m[0] + k2 * tp[0],
      k0 * b[1] + k1 * m[1] + k2 * tp[1],
      k0 * b[2] + k1 * m[2] + k2 * tp[2] + dz
    ];
  };
  const pVigia = (u, t, dz = 0) => {
    const b = [u * 0.695, 0.910 + 0.028 * (1 - u * u), -1.35 - arcoZ(u, 0.036)];
    const tp = [u * 0.595, 1.270 + arcoTeto(u), -0.84 - arcoZ(u, 0.032)];
    const m = [u * 0.652, 1.100 + 0.040 * (1 - u * u), -1.095 - arcoZ(u, 0.040)];
    const k0 = (1 - t) * (1 - 2 * t), k1 = 4 * t * (1 - t), k2 = t * (2 * t - 1);
    return [
      k0 * b[0] + k1 * m[0] + k2 * tp[0],
      k0 * b[1] + k1 * m[1] + k2 * tp[1],
      k0 * b[2] + k1 * m[2] + k2 * tp[2] + dz
    ];
  };
  const tsV = [0, 0.33, 0.67, 1];
  por(grade(tsV.map(t => usTeto.map(u => pParaBrisa(u, t))), true), 'vidro');
  por(grade(tsV.map(t => usTeto.map(u => pVigia(u, t))), false), 'vidro');

  // borrachas e frisos cromados nos 4 lados seguindo a curvatura do vidro
  [[pParaBrisa, 0.015], [pVigia, -0.015]].forEach(([fn, dz]) => {
    [0, 1].forEach(t => {
      por(tubo(usTeto.map(u => fn(u, t)), 0.015, 4), 'borracha');
      por(tubo(usTeto.slice(1, -1).map(u => fn(u, t, dz)), 0.005, 4), 'cromo');
    });
    [-1, 1].forEach(u => {
      por(tubo(tsV.map(t => fn(u, t)), 0.013, 4), 'borracha');
      por(tubo([0.1, 0.5, 0.9].map(t => fn(u * 0.985, t, dz)), 0.005, 4), 'cromo');
    });
  });

  // limpadores colados na curvatura do para-brisa, entrada de ar, antena, retrovisor interno e quebra-sol
  [[0.66, 0.12], [0.02, -0.52]].forEach(([u0, u1]) =>
    por(tubo([pParaBrisa(u0, 0.05, 0.012), pParaBrisa((u0 + u1) * 0.5, 0.14, 0.012), pParaBrisa(u1, 0.24, 0.012)], 0.007, 4), 'preto'));
  for (let i = 0; i < 7; i++) por(caixa(0.08, 0.008, 0.028), 'preto', carro, [-0.36 + i * 0.12, 0.928, 0.85]);
  por(tubo([[-0.71, 0.91, 0.96], [-0.71, 1.40, 0.74]], 0.005, 4), 'cromo');
  por(caixa(0.18, 0.044, 0.024), 'preto', carro, [0, 1.23, 0.40]);
  [-0.30, 0.30].forEach(px => por(caixa(0.32, 0.022, 0.11), 'preto', carro, [px, 1.27, 0.24], 0.12));
  // tampa de combustível cromada no lado direito (no jogável usa a portinhola móvel do car.js)
  if (!isPlayable) {
    por(rotYParaZ(torno([[0.046, 0], [0.046, 0.012], [0, 0.014]], 10, true)), 'cromo', carro, [-0.77, 0.73, -1.52]);
  }

  // capô com vinco central clássico e lábio dobrado sobre a grade
  const capo = grupo('capo', carro, [0, 0.917, 0.78]);
  const usT = [-1, -0.84, -0.52, -0.22, 0, 0.22, 0.52, 0.84, 1];
  const linCapo = [], linCapoF = [];
  for (let i = 0; i <= 6; i++) {
    const v = 0.78 + (2.04 - 0.78) * i / 6, w = meia(v) * perfil(cintura(v)) - 0.036;
    linCapo.push(usT.map(u => {
      const bul = Math.abs(u) < 0.24 ? 0.014 * (1 - Math.abs(u) / 0.24) : 0;
      return [u * w, cintura(v) + 0.032 + 0.034 * (1 - u * u) + bul, v];
    }));
    linCapoF.push(usT.map(u => [u * (w - 0.012), cintura(v) + 0.016 + 0.032 * (1 - u * u), v]));
  }
  linCapo.push(usT.map(u => [u * (meia(2.04) * perfil(0.71) - 0.036), 0.716 + 0.014 * (1 - u * u), 2.048]));
  por(grade(linCapo, false), 'lataria', capo);
  por(grade(linCapoF, true), 'preto', capo);

  // tampa do porta-malas (mesmo perfil Z/Y/X da carroceria + dobra traseira vedando a brecha)
  const tampa = grupo('tampa_portamalas', carro, [0, 0.912, -1.36]);
  const vsTampa = [-2.02, -1.92, -1.80, -1.66, -1.52, -1.36];
  const linTampa = [], linTampaF = [];
  const wRear = meia(-2.02) * perfil(cintura(-2.02)) - 0.036;
  const zRear = ptLat(1, -2.02, cintura(-2.02), false, true, 0)[2];
  linTampa.push(usT.map(u => [u * wRear, 0.822, zRear]));
  vsTampa.forEach(v => {
    const hi = cintura(v);
    const w = meia(v) * perfil(hi) - 0.036;
    const zLid = ptLat(1, v, hi, false, true, 0)[2];
    linTampa.push(usT.map(u => [u * w, hi + 0.032 + 0.028 * (1 - u * u), zLid]));
    linTampaF.push(usT.map(u => [u * (w - 0.012), hi + 0.016 + 0.026 * (1 - u * u), zLid + 0.008]));
  });
  por(grade(linTampa, false), 'lataria', tampa);
  por(grade(linTampaF, true), 'preto', tampa);

  // ===== frente tubarão (grade cromada frisada, faróis redondos texturizados, saia e setas) =====
  const inclF = 0.266;
  por(caixa(1.30, 0.20, 0.024), 'preto', carro, [0, 0.612, 2.016], inclF);
  [0.545, 0.585, 0.625, 0.665].forEach(y =>
    por(caixa(0.74, 0.010, 0.016), 'cromo', carro, [0, y, zFrente(y) + 0.014], inclF));
  por(caixa(0.016, 0.19, 0.018), 'cromo', carro, [0, 0.612, 2.025], inclF);
  // moldura cromada ao redor da grade/faróis
  por(caixa(1.32, 0.014, 0.020), 'cromo', carro, [0, 0.712, zFrente(0.712) + 0.015], inclF);
  por(caixa(1.32, 0.014, 0.020), 'cromo', carro, [0, 0.512, zFrente(0.512) + 0.015], inclF);
  [-0.655, 0.655].forEach(px => por(caixa(0.016, 0.208, 0.020), 'cromo', carro, [px, 0.612, 2.024], inclF));
  [-0.37, 0.37].forEach(px => por(caixa(0.014, 0.196, 0.020), 'cromo', carro, [px, 0.612, 2.024], inclF));

  // faróis redondos autênticos com lente raiada
  const lentesFarol = [];
  [-0.51, 0.51].forEach(px => {
    por(rotYParaZ(torno([[0.104, 0], [0.104, 0.022], [0.090, 0.026], [0.088, 0.016]], 16, true)), 'cromo', carro, [px, 0.612, 2.012], inclF);
    const lenteMat = new THREE.MeshPhongMaterial({ map: texFarol, specular: 0xffffff, shininess: 130, emissive: 0x222018 });
    const lente = new THREE.Mesh(new THREE.CircleGeometry(0.088, 16), lenteMat);
    lente.position.set(px, 0.612, 2.036);
    lente.rotation.x = inclF;
    carro.add(lente);
    lentesFarol.push(lenteMat);
  });

  // saia frontal escura, entrada de ar inferior e setas laranjas visíveis
  por(caixa(1.28, 0.11, 0.06), 'grafite', carro, [0, 0.345, 1.94]);
  por(caixa(0.54, 0.055, 0.03), 'preto', carro, [0, 0.34, 1.97]);
  [-0.48, 0.48].forEach(px => {
    por(caixa(0.185, 0.056, 0.024), 'cromo', carro, [px, 0.355, 1.966]);
    por(caixa(0.165, 0.040, 0.026), 'laranja', carro, [px, 0.355, 1.974]);
  });

  // para-choques lâmina cromados com pontas envolventes e batentes de borracha
  const paraD = grupo('parachoque_diant'), paraT = grupo('parachoque_tras');
  [[paraD, 1, 0.445, 2.085, 1.88], [paraT, -1, 0.455, -2.095, -1.87]].forEach(([g, k, y, zC, zL]) => {
    por(tubo([
      [-0.81, y, zL], [-0.77, y, zC - k * 0.06], [-0.67, y, zC - k * 0.02],
      [0, y, zC], [0.67, y, zC - k * 0.02], [0.77, y, zC - k * 0.06], [0.81, y, zL]
    ], 0.042, 6), 'cromo', g);
    [-0.36, 0.36].forEach(px => {
      por(caixa(0.054, 0.125, 0.042), 'cromo', g, [px, y + 0.008, zC + k * 0.030]);
      por(caixa(0.044, 0.098, 0.024), 'borracha', g, [px, y + 0.008, zC + k * 0.054]);
    });
  });

  // ===== traseira clássica (painel grafite, lanternas texturizadas e escapamento) =====
  por(caixa(1.32, 0.165, 0.022), 'grafite', carro, [0, 0.65, -2.022]);
  por(caixa(1.34, 0.012, 0.024), 'cromo', carro, [0, 0.735, -2.028]);
  por(caixa(1.34, 0.012, 0.024), 'cromo', carro, [0, 0.565, -2.028]);
  const lanternas = [];
  [1, -1].forEach(s => {
    const lantMat = new THREE.MeshPhongMaterial({ map: texLanterna(s < 0), specular: 0xffffff, shininess: 90, emissive: 0x160505 });
    const lant = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.115), lantMat);
    lant.position.set(s * 0.46, 0.65, -2.036);
    lant.rotation.y = Math.PI;
    carro.add(lant);
    lanternas.push(lantMat);
  });
  // escapamento com ponteira cromada
  por(tubo([[-0.44, 0.25, -1.70], [-0.44, 0.25, -2.11]], 0.026, 8), 'cromo');
  const furoEsc = new THREE.Mesh(new THREE.CircleGeometry(0.021, 8), mat.preto);
  furoEsc.position.set(-0.44, 0.25, -2.112);
  furoEsc.rotation.y = Math.PI;
  carro.add(furoEsc);
  // miolo de chave do porta-malas (fixo na carroceria, não sobe com a tampa)
  por(rotYParaZ(torno([[0.018, 0], [0.018, 0.010], [0, 0.010]], 8, false)), 'cromo', carro, [0, 0.78, -2.016]);

  // ===== interior caramelo clássico + painel texturizado =====
  // assoalho e divisória traseira ajustados à nova caixa de roda arqueada
  por(caixa(1.42, 0.03, 1.66), 'preto', carro, [0, 0.29, -0.07]);
  por(caixa(1.10, 0.03, 0.54), 'preto', carro, [0, 0.29, -1.13]);
  por(caixa(1.42, 0.64, 0.03), 'grafite', carro, [0, 0.60, 0.77]);
  por(caixa(1.48, 0.29, 0.03), 'grafite', carro, [0, 0.705, 0.77]);
  por(caixa(1.10, 0.38, 0.03), 'preto', carro, [0, 0.49, -1.34]);
  por(caixa(1.38, 0.18, 0.03), 'preto', carro, [0, 0.77, -1.34]);
  por(caixa(1.40, 0.03, 0.22), 'couroEsc', carro, [0, 0.885, -1.25]);
  // túnel de transmissão, console e alavanca de câmbio / freio de mão (no jogável o car.js anima as alavancas)
  por(caixa(0.22, 0.14, 1.56), 'preto', carro, [0, 0.36, -0.10]);
  if (!isPlayable) {
    por(tubo([[0, 0.43, 0.20], [0, 0.64, 0.12]], 0.011, 5), 'cromo');
    por(tubo([[0, 0.62, 0.128], [0, 0.675, 0.115]], 0.026, 8), 'preto');
    por(tubo([[0.05, 0.43, -0.10], [0.05, 0.50, -0.30]], 0.011, 4), 'preto');
  }
  // pedaleira realista (embreagem, freio e acelerador inclinados com hastes e frisos)
  por(caixa(0.30, 0.018, 0.022), 'grafite', carro, [0.355, 0.684, 0.672]);
  por(tubo([[0.22, 0.676, 0.672], [0.49, 0.676, 0.672]], 0.007, 6), 'aco', carro);
  [
    { px: 0.47, py: 0.435, pz: 0.605, w: 0.056, h: 0.070, ang: 0.52, zTop: 0.672, ribs: [-0.019, 0, 0.019] },
    { px: 0.36, py: 0.435, pz: 0.600, w: 0.068, h: 0.066, ang: 0.52, zTop: 0.672, ribs: [-0.018, 0, 0.018] },
    { px: 0.25, py: 0.422, pz: 0.638, w: 0.042, h: 0.118, ang: 0.58, zTop: 0.684, ribs: [-0.036, -0.012, 0.012, 0.036] }
  ].forEach((p, idx) => {
    por(tubo([
      [p.px, 0.676, p.zTop],
      [p.px, 0.558, (p.zTop + p.pz) * 0.5 + 0.012],
      [p.px, p.py + 0.012 * Math.cos(p.ang), p.pz + 0.012 * Math.sin(p.ang) + 0.010]
    ], 0.0065, 6), 'aco', carro);
    const pg = grupo('pedal_' + idx, carro, [p.px, p.py, p.pz]);
    pg.rotation.x = p.ang;
    por(caixa(p.w + 0.006, p.h + 0.006, 0.006), 'cromo', pg, [p.px, p.py, p.pz + 0.004]);
    por(caixa(p.w, p.h, 0.012), 'preto', pg, [p.px, p.py, p.pz - 0.001]);
    p.ribs.forEach((ry) => {
      por(caixa(p.w - 0.008, 0.006, 0.005), 'grafite', pg, [p.px, p.py + ry, p.pz - 0.008]);
    });
  });
  // painel de instrumentos clássico esculpido (recuado apenas atrás da capela para não cortar os relógios)
  const xsDash = [-0.672, -0.52, -0.26, 0, 0.132, 0.145, 0.565, 0.578, 0.672];
  const padPerf = [[0.916, 0.785], [0.934, 0.670], [0.928, 0.535], [0.912, 0.505], [0.892, 0.497], [0.822, 0.515], [0.805, 0.545]];
  const padPerfRec = [[0.916, 0.785], [0.934, 0.670], [0.928, 0.535], [0.912, 0.545], [0.892, 0.545], [0.822, 0.545], [0.805, 0.545]];
  por(grade(xsDash.map(px => (px > 0.14 && px < 0.57 ? padPerfRec : padPerf).map(([y, z]) => [px, y, z])), false), 'preto');
  const padCap = [...padPerf, [0.805, 0.785]];
  por(leque(padCap.map(([y, z]) => [0.672, y, z]), true), 'preto');
  por(leque(padCap.map(([y, z]) => [-0.672, y, z]), false), 'preto');

  const fasPerf = [[0.818, 0.524], [0.762, 0.546], [0.706, 0.568], [0.692, 0.600], [0.692, 0.775]];
  por(grade(xsDash.map(px => fasPerf.map(([y, z]) => [px, y, z])), false), 'couroEsc');
  por(leque(fasPerf.map(([y, z]) => [0.672, y, z]), true), 'couroEsc');
  por(leque(fasPerf.map(([y, z]) => [-0.672, y, z]), false), 'couroEsc');

  // capela arredondada dos instrumentos do motorista
  const arcoCap = [
    [0.578, 0.818, 0.510],
    [0.578, 0.892, 0.494],
    [0.570, 0.952, 0.476],
    [0.538, 0.973, 0.466],
    [0.456, 0.980, 0.462],
    [0.355, 0.982, 0.460],
    [0.254, 0.980, 0.462],
    [0.172, 0.973, 0.466],
    [0.140, 0.952, 0.476],
    [0.132, 0.892, 0.494],
    [0.132, 0.818, 0.510]
  ];
  por(grade([
    arcoCap.map(([px, py]) => [px, py, 0.585]),
    arcoCap.map(([px, py, pz]) => [px, py, pz])
  ], false), 'preto');
  const cxCap = 0.355, cyCap = 0.875;
  por(grade([
    arcoCap.map(([px, py]) => {
      const dx = px - cxCap, dy = py - cyCap, len = Math.hypot(dx, dy) || 1;
      return [px - dx / len * 0.010, py - dy / len * 0.010, 0.520];
    }),
    arcoCap.map(([px, py, pz]) => {
      const dx = px - cxCap, dy = py - cyCap, len = Math.hypot(dx, dy) || 1;
      return [px - dx / len * 0.010, py - dy / len * 0.010, pz];
    })
  ], true), 'grafite');
  por(tubo(arcoCap, 0.0085, 5), 'preto');
  por(tubo(arcoCap.slice(1, -1).map(([px, py, pz]) => [px, py + 0.003, pz - 0.007]), 0.0035, 4), 'cromo');
  por(caixa(0.432, 0.150, 0.016), 'grafite', carro, [0.355, 0.894, 0.520]);
  por(caixa(0.440, 0.016, 0.068), 'preto', carro, [0.355, 0.818, 0.514]);

  // friso cromado horizontal, saída desembaçador superior e capa da coluna de direção
  por(tubo([[-0.655, 0.818, 0.514], [0.118, 0.818, 0.514]], 0.0045, 4), 'cromo');
  por(tubo([[0.590, 0.818, 0.514], [0.655, 0.818, 0.514]], 0.0045, 4), 'cromo');
  por(caixa(1.04, 0.008, 0.026), 'grafite', carro, [0, 0.931, 0.725]);
  por(caixa(0.108, 0.076, 0.15), 'preto', carro, [0.36, 0.798, 0.535], 0.28);

  // difusores de ar com moldura cromada e aletas
  const incSup = -0.25, incInf = -0.374;
  const addVent = (vx, vw) => {
    por(caixa(vw + 0.012, 0.048, 0.014), 'cromo', carro, [vx, 0.862, 0.506], incSup);
    por(caixa(vw, 0.038, 0.018), 'grafite', carro, [vx, 0.862, 0.504], incSup);
    [-0.009, 0.009].forEach(dy => por(caixa(vw - 0.006, 0.005, 0.010), 'preto', carro, [vx, 0.862 + dy, 0.497 - dy * 0.25], incSup));
  };
  addVent(0.620, 0.068);
  addVent(-0.025, 0.092);
  addVent(-0.145, 0.092);
  addVent(-0.585, 0.088);

  // porta-luvas com fresta e trava cromada
  por(caixa(0.382, 0.098, 0.012), 'preto', carro, [-0.44, 0.762, 0.542], incInf);
  por(caixa(0.366, 0.086, 0.016), 'couro', carro, [-0.44, 0.762, 0.538], incInf);
  por(caixa(0.036, 0.016, 0.018), 'cromo', carro, [-0.44, 0.790, 0.520], incInf);

  // vão vazio 1-DIN para encaixe futuro do rádio (moldura, gaiola metálica e chicote solto) + comandos de ar e alerta
  por(caixa(0.264, 0.032, 0.018), 'preto', carro, [-0.07, 0.731, 0.550], incInf);
  por(caixa(0.264, 0.012, 0.018), 'preto', carro, [-0.07, 0.803, 0.522], incInf);
  por(caixa(0.036, 0.056, 0.018), 'preto', carro, [0.044, 0.773, 0.534], incInf);
  por(caixa(0.036, 0.056, 0.018), 'preto', carro, [-0.184, 0.773, 0.534], incInf);
  por(caixa(0.266, 0.006, 0.020), 'cromo', carro, [-0.07, 0.808, 0.522], incInf);
  por(caixa(0.266, 0.006, 0.020), 'cromo', carro, [-0.07, 0.716, 0.558], incInf);

  // fundo escuro rebaixado do buraco 1-DIN
  const radioHoleBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.192, 0.050),
    new THREE.MeshBasicMaterial({ color: 0x050608, side: THREE.DoubleSide })
  );
  radioHoleBg.position.set(-0.07, 0.772, 0.536);
  radioHoleBg.rotation.x = incInf;
  carro.add(radioHoleBg);

  // gaiola metálica interna e travas do encaixe
  por(caixa(0.190, 0.003, 0.014), 'aco', carro, [-0.07, 0.796, 0.523], incInf);
  por(caixa(0.190, 0.003, 0.014), 'aco', carro, [-0.07, 0.748, 0.542], incInf);
  por(caixa(0.003, 0.050, 0.014), 'aco', carro, [0.024, 0.772, 0.533], incInf);
  por(caixa(0.003, 0.050, 0.014), 'aco', carro, [-0.164, 0.772, 0.533], incInf);
  por(caixa(0.006, 0.016, 0.008), 'aco', carro, [-0.157, 0.772, 0.530], incInf);
  por(caixa(0.006, 0.016, 0.008), 'aco', carro, [0.017, 0.772, 0.530], incInf);

  // chicote solto e plugue ISO dentro do vão
  por(tubo([[-0.142, 0.780, 0.529], [-0.128, 0.770, 0.527], [-0.108, 0.764, 0.529]], 0.0022, 4), 'vermelho');
  por(tubo([[-0.146, 0.774, 0.531], [-0.130, 0.764, 0.529], [-0.108, 0.760, 0.530]], 0.0022, 4), 'laranja');
  por(tubo([[-0.138, 0.784, 0.529], [-0.122, 0.774, 0.527], [-0.108, 0.766, 0.529]], 0.0022, 4), 'grafite');
  por(caixa(0.018, 0.013, 0.014), 'grafite', carro, [-0.100, 0.762, 0.530], incInf);
  por(caixa(0.003, 0.010, 0.010), 'aco', carro, [-0.091, 0.762, 0.530], incInf);

  // comandos de ventilação e botão de alerta
  por(caixa(0.120, 0.008, 0.016), 'grafite', carro, [-0.07, 0.731, 0.548], incInf);
  por(caixa(0.014, 0.016, 0.022), 'laranja', carro, [-0.098, 0.731, 0.545], incInf);
  por(caixa(0.014, 0.016, 0.022), 'cromo', carro, [-0.042, 0.731, 0.545], incInf);
  por(caixa(0.022, 0.022, 0.020), 'vermelho', carro, [0.10, 0.785, 0.526], incInf);

  const painelMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 0.119),
    new THREE.MeshBasicMaterial({ map: texPainel })
  );
  painelMesh.position.set(0.355, 0.892, 0.505);
  painelMesh.rotation.y = Math.PI;
  carro.add(painelMesh);

  // bancos dianteiros e traseiro no estilo gominho clássico do Barão 76 atual
  [0.36, -0.36].forEach(px => {
    const banco = grupo(px > 0 ? 'banco_motorista' : 'banco_passageiro');
    [-0.16, 0.16].forEach(dx => por(caixa(0.030, 0.055, 0.42), 'preto', banco, [px + dx, 0.318, -0.17]));
    por(caixa(0.38, 0.040, 0.34), 'preto', banco, [px, 0.355, -0.17]);
    // assento com gominhos horizontais, costura escura e abas laterais
    por(caixa(0.33, 0.088, 0.44), 'costura', banco, [px, 0.422, -0.16]);
    for (let k = 0; k < 4; k++) {
      por(caixa(0.32, 0.024, 0.098), 'couro', banco, [px, 0.472, -0.325 + k * 0.110]);
    }
    [-0.195, 0.195].forEach(dx => por(caixa(0.072, 0.118, 0.455), 'couroEsc', banco, [px + dx, 0.438, -0.16]));
    por(tubo([[px - 0.228, 0.436, 0.06], [px + 0.228, 0.436, 0.06]], 0.044, 6), 'couro', banco);
    por(caixa(0.024, 0.046, 0.046), 'preto', banco, [px + (px > 0 ? 0.238 : -0.238), 0.455, -0.38]);
    // encosto inclinado com 5 gominhos horizontais, costura escura, abas e traseira lisa
    por(caixa(0.33, 0.50, 0.088), 'costura', banco, [px, 0.72, -0.43], -0.20);
    por(caixa(0.455, 0.51, 0.024), 'couroEsc', banco, [px, 0.711, -0.473], -0.20);
    [-0.198, -0.099, 0, 0.099, 0.198].forEach(ly => {
      por(caixa(0.32, 0.088, 0.024), 'couro', banco, [px, 0.730 + ly * 0.980, -0.383 - ly * 0.199], -0.20);
    });
    [-0.195, 0.195].forEach(dx => por(caixa(0.072, 0.52, 0.112), 'couroEsc', banco, [px + dx, 0.723, -0.416], -0.20));
    [-0.06, 0.06].forEach(dx => por(caixa(0.014, 0.10, 0.014), 'cromo', banco, [px + dx, 1.005, -0.492], -0.20));
    por(caixa(0.22, 0.115, 0.088), 'couro', banco, [px, 1.085, -0.506], -0.15);
  });
  const traseiro = grupo('banco_traseiro');
  por(caixa(0.98, 0.102, 0.42), 'costura', traseiro, [0, 0.415, -0.84]);
  [-0.51, 0.51].forEach(dx => por(caixa(0.05, 0.125, 0.44), 'couroEsc', traseiro, [dx, 0.425, -0.84]));
  for (let k = 0; k < 4; k++) {
    por(caixa(0.97, 0.024, 0.094), 'couro', traseiro, [0, 0.472, -1.005 + k * 0.106]);
  }
  por(tubo([[-0.535, 0.425, -0.625], [0.535, 0.425, -0.625]], 0.054, 6), 'couro', traseiro);
  por(caixa(0.98, 0.44, 0.090), 'costura', traseiro, [0, 0.69, -1.11], -0.20);
  por(caixa(1.06, 0.45, 0.024), 'couroEsc', traseiro, [0, 0.681, -1.153], -0.20);
  [-0.51, 0.51].forEach(dx => por(caixa(0.05, 0.45, 0.110), 'couroEsc', traseiro, [dx, 0.693, -1.096], -0.20));
  [-0.158, -0.053, 0.053, 0.158].forEach(ly => {
    por(caixa(0.97, 0.094, 0.024), 'couro', traseiro, [0, 0.700 + ly * 0.980, -1.063 - ly * 0.199], -0.20);
  });
  [-0.29, 0.29].forEach(hx => {
    [-0.055, 0.055].forEach(dx => por(caixa(0.014, 0.09, 0.014), 'cromo', traseiro, [hx + dx, 0.935, -1.160], -0.18));
    por(caixa(0.22, 0.10, 0.070), 'couro', traseiro, [hx, 1.005, -1.170], -0.14);
  });

  // volante clássico 3 raios inclinado sobre a coluna
  por(tubo([[0.36, 0.78, 0.68], [0.36, 0.85, 0.43]], 0.024, 6), 'preto');
  const colVol = grupo('volante_coluna', carro, [0.36, 0.865, 0.31]);
  colVol.rotation.x = 0.28;
  // coluna de direção fixa ligada ao painel + alavancas de seta e limpador
  const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.29, 10), mat.preto);
  colShaft.rotation.x = Math.PI / 2;
  colShaft.position.set(0, 0, 0.16);
  colVol.add(colShaft);
  const colNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.068, 12), mat.preto);
  colNeck.rotation.x = Math.PI / 2;
  colNeck.position.set(0, 0, 0.052);
  colVol.add(colNeck);
  const alavancaLuzPivot = new THREE.Group();
  alavancaLuzPivot.name = 'alavanca_luz';
  alavancaLuzPivot.position.set(0.028, 0.014, 0.056);
  const setaS = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.007, 0.132, 8), mat.preto);
  setaS.rotation.z = -(Math.PI / 2 - 0.44);
  setaS.position.set(0.060, 0.028, 0);
  alavancaLuzPivot.add(setaS);
  const setaRing = new THREE.Mesh(new THREE.CylinderGeometry(0.0096, 0.0096, 0.005, 10), mat.cromo);
  setaRing.rotation.z = -(Math.PI / 2 - 0.44);
  setaRing.position.set(0.112, 0.053, 0);
  alavancaLuzPivot.add(setaRing);
  const setaTip = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.0085, 0.032, 10), mat.preto);
  setaTip.rotation.z = -(Math.PI / 2 - 0.44);
  setaTip.position.set(0.130, 0.061, 0);
  alavancaLuzPivot.add(setaTip);
  const setaCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.003, 10), mat.grafite);
  setaCap.rotation.z = -(Math.PI / 2 - 0.44);
  setaCap.position.set(0.145, 0.068, 0);
  alavancaLuzPivot.add(setaCap);
  colVol.add(alavancaLuzPivot);
  const limpS = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.006, 0.080, 6), mat.preto);
  limpS.rotation.z = Math.PI / 2 - 0.24;
  limpS.position.set(-0.065, 0.012, 0.056);
  colVol.add(limpS);
  const volante = new THREE.Group();
  volante.name = 'volante';
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.016, 8, 22), mat.preto);
  volante.add(aro);
  const cuboV = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 10), mat.preto);
  cuboV.rotation.x = Math.PI / 2;
  volante.add(cuboV);
  [[-0.082, 0.01, Math.PI / 2 - 0.12], [0.082, 0.01, Math.PI / 2 + 0.12], [0, -0.08, 0]].forEach(([sx, sy, rz]) => {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.145, 0.010), mat.cromo);
    sp.position.set(sx, sy, 0);
    sp.rotation.z = rz;
    volante.add(sp);
  });
  colVol.add(volante);

  // ===== cofre do motor e porta-malas (ocultos enquanto fechados) =====
  const motor = grupo('motor'), bateria = grupo('bateria'), radiador = grupo('radiador'), estepe = grupo('estepe');
  por(caixa(0.38, 0.28, 0.54), 'motor', motor, [0, 0.49, 1.32]);
  por(caixa(0.22, 0.09, 0.48), 'tampaValv', motor, [0, 0.67, 1.32]);
  por(tubo([[0, 0.72, 1.24], [0, 0.79, 1.24]], 0.155, 12), 'preto', motor);
  por(caixa(0.26, 0.22, 0.20), 'farol', bateria, [-0.46, 0.58, 1.00]);
  por(caixa(0.27, 0.04, 0.21), 'preto', bateria, [-0.46, 0.71, 1.00]);
  por(caixa(0.76, 0.34, 0.07), 'preto', radiador, [0, 0.52, 1.82]);
  por(tubo([[0.05, 0.66, 1.56], [0.05, 0.63, 1.80]], 0.024, 6), 'borracha', motor);
  por(caixa(1.10, 0.03, 0.26), 'preto', carro, [0, 0.39, -1.47]);
  por(caixa(1.32, 0.03, 0.39), 'preto', carro, [0, 0.39, -1.795]);
  por(torno([[0.12, -0.07], [0.24, -0.07], [0.28, -0.025], [0.28, 0.025], [0.24, 0.07], [0.12, 0.07]], 14, true), 'pneu', estepe, [0, 0.475, -1.68]);
  const dentro = [motor, bateria, radiador, estepe];

  // ===== rodas clássicas: pneu radial + roda aço + aro cromado + calota dog-dish =====
  const pneuGeo = torno([
    [0.185, -0.092], [0.26, -0.096], [0.292, -0.068], [0.30, 0],
    [0.292, 0.068], [0.26, 0.096], [0.185, 0.092]
  ], 14, true);
  const rodas = [], molde = {};
  [[1, 1.18], [-1, 1.18], [1, -1.215], [-1, -1.215]].forEach(([s, e], i) => {
    const suporte = grupo('roda_' + i, carro, [s * 0.665, CY, e]);
    const giro = grupo('giro', suporte);
    giro.userData.origem = [s * 0.665, CY, e];
    const p = [s * 0.665, CY, e];
    por(pneuGeo, 'pneu', giro, p);
    const k = molde[s] || (molde[s] = {
      fundo: torno([[0.188, s * 0.03], [0, s * 0.03]], 12, s > 0),
      aroCromo: torno([[0.194, s * 0.068], [0.184, s * 0.096], [0.168, s * 0.092], [0.162, s * 0.068]], 16, s > 0),
      miolo: torno([[0.162, s * 0.068], [0.132, s * 0.064], [0.120, s * 0.072]], 14, s > 0),
      calota: torno([[0.120, s * 0.072], [0.094, s * 0.104], [0.052, s * 0.114], [0, s * 0.118]], 14, s > 0)
    });
    por(k.fundo, 'preto', giro, p);
    por(k.aroCromo, 'cromo', giro, p);
    por(k.miolo, 'aco', giro, p);
    por(k.calota, 'cromo', giro, p);
    for (let j = 0; j < 6; j++) {
      const a = j * Math.PI / 3;
      por(caixa(0.015, 0.022, 0.044), 'preto', giro,
        [p[0] + s * 0.072, p[1] + Math.sin(a) * 0.146, p[2] + Math.cos(a) * 0.146], Math.PI / 2 - a);
    }
    rodas.push({ suporte, giro, dianteira: e > 0 });
  });

  // ===== materialização das malhas =====
  const comSombra = ['lataria'];
  baldes.forEach((cores, alvo) => {
    Object.keys(cores).forEach(cor => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(cores[cor].p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(cores[cor].n, 3));
      const m = new THREE.Mesh(geo, mat[cor]);
      m.castShadow = comSombra.includes(cor);
      if (cor === 'vidro') m.renderOrder = 2;
      alvo.add(m);
    });
  });
  dentro.forEach(g => g.visible = false);

  // ===== emblemas e plaquinha =====
  function addSelo(tex, w, h, pos, rotY, rotX = 0, alvo = carro) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rotX, rotY, 0);
    alvo.add(m);
  }
  addSelo(texSelo('WMC', '#141619', '#dfe4ea', '#eef2f6', true), 0.20, 0.048, [0, -0.162, 1.269], 0, -0.15, capo);
  addSelo(texSelo('BARÃO 76', '#1c2026', '#d8dde5', '#f1f5f9', false), 0.34, 0.088, [0, 0.65, -2.037], Math.PI);

  const aplicarCor = hex => {
    if (typeof hex !== 'number' || Number.isNaN(hex)) return;
    mat.lataria.color.setHex(hex);
    if (mat.lataria.specular) mat.lataria.specular.setHex(0xffffff).lerp(mat.lataria.color, 0.35);
    if (mat.lataria.emissive) mat.lataria.emissive.setHex(hex).multiplyScalar(0.06);
  };
  if (opts && typeof opts.cor === 'number') {
    aplicarCor(opts.cor);
  }
  const clonarPeca = (partId) => {
    const mapa = {
      doorL: { src: portas[0], rotZ: Math.PI / 2, floorY: 0.07 },
      doorR: { src: portas[1], rotZ: -Math.PI / 2, floorY: 0.07 },
      hood: { src: capo, rotZ: 0, floorY: 0.065 },
      trunk: { src: tampa, rotZ: 0, floorY: 0.065 },
      frontBumper: { src: paraD, rotZ: 0, floorY: 0.065 },
      rearBumper: { src: paraT, rotZ: 0, floorY: 0.065 },
      wheelFL: { src: rodas[0] && rodas[0].giro, rotZ: Math.PI / 2, floorY: 0.125 },
      wheelFR: { src: rodas[0] && rodas[0].giro, rotZ: Math.PI / 2, floorY: 0.125 },
      wheelRL: { src: rodas[0] && rodas[0].giro, rotZ: Math.PI / 2, floorY: 0.125 },
      wheelRR: { src: rodas[0] && rodas[0].giro, rotZ: Math.PI / 2, floorY: 0.125 }
    };
    const cfg = mapa[partId];
    if (!cfg || !cfg.src) return null;
    const holder = new THREE.Group();
    const inner = cfg.src.clone(true);
    inner.position.set(0, 0, 0);
    inner.rotation.set(0, 0, cfg.rotZ);
    inner.scale.set(1, 1, 1);
    holder.add(inner);
    holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(holder);
    if (!box.isEmpty()) {
      const cx = (box.min.x + box.max.x) * 0.5;
      const cz = (box.min.z + box.max.z) * 0.5;
      inner.position.set(-cx, -box.min.y - cfg.floorY, -cz);
    }
    return holder;
  };
  carro.userData = {
    rodas, portas, capo, tampa, volante,
    portinhola,
    portinholaPos,
    parachoque_diant: paraD,
    parachoque_tras: paraT,
    lentesFarol,
    lanternas,
    painelMesh,
    mat,
    clonarPeca,
    abrirCapo: v => { capo.rotation.x = v ? -0.88 : 0; if (!isPlayable) [motor, bateria, radiador].forEach(g => g.visible = v); },
    abrirPortaMalas: v => { tampa.rotation.x = v ? 0.95 : 0; if (!isPlayable) estepe.visible = v; },
    abrirPorta: (i, v) => { if (portas[i]) portas[i].rotation.y = v ? (i === 0 ? -1.0 : 1.0) : 0; },
    setCor: aplicarCor
  };
  if (!isPlayable) {
    carro.position.set(x, 0, z);
    carro.rotation.y = graus * Math.PI / 180;
    scene.add(carro);
  }
  return carro;
};
