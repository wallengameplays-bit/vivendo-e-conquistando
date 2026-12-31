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
