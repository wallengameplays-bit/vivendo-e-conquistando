// Barão WMC v3 - arredondado e otimizado (só código). Frente = +Z, chão em y=0.
// Uso: criarBarao(THREE, scene);
window.criarBarao = function (THREE, scene, x = -17.3, z = -15.1, graus = -32) {
  const M = (cor, rug, met = 0.05) =>
    new THREE.MeshStandardMaterial({ color: cor, roughness: rug, metalness: met, side: THREE.DoubleSide });
  const mat = {
    verde: M(0x3f9e2f, 0.45, 0.1), preto: M(0x18181a, 0.85), pneu: M(0x222020, 0.95),
    cromo: M(0xd4d7db, 0.3, 0.3), couro: M(0xb9793f, 0.75), farol: M(0xf4f4ea, 0.2),
    borracha: M(0x55565a, 0.8), laranja: M(0xe07b1a, 0.4), vermelho: M(0xb8231c, 0.4), motor: M(0x77736d, 0.6, 0.2)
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
  // superfície lisa a partir de linhas de pontos
  function grade(linhas) {
    const g = nova(), R = linhas.length, C = linhas[0].length;
    const nr = linhas.map((l, i) => l.map((_, j) => {
      const du = sub(linhas[Math.min(i + 1, R - 1)][j], linhas[Math.max(i - 1, 0)][j]);
      const dv = sub(linhas[i][Math.min(j + 1, C - 1)], linhas[i][Math.max(j - 1, 0)]);
      return norm(cruz(du, dv));
    }));
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) {
      const A = linhas[i][j], B = linhas[i + 1][j], D = linhas[i][j + 1], E = linhas[i + 1][j + 1];
      tri(g, A, B, E, nr[i][j], nr[i + 1][j], nr[i + 1][j + 1]);
      tri(g, A, E, D, nr[i][j], nr[i + 1][j + 1], nr[i][j + 1]);
    }
    return g;
  }
  function leque(pontos) {
    const g = nova(), c = [0, 0, 0];
    pontos.forEach(p => p.forEach((v, k) => c[k] += v / pontos.length));
    pontos.forEach((p, i) => tri(g, c, p, pontos[(i + 1) % pontos.length]));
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
  // tubo redondo passando pelos pontos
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
    const g = grade(aneis);
    [aneis[0], aneis[aneis.length - 1]].forEach(a => {
      const tampa = leque(a.slice(0, lados));
      g.p.push(...tampa.p); g.n.push(...tampa.n);
    });
    return g;
  }
  // sólido de revolução no eixo X; perfil = [raio, x]
  function torno(perfil, seg = 16) {
    const linhas = perfil.map(([r, px]) => {
      const l = [];
      for (let k = 0; k <= seg; k++) {
        const a = k / seg * Math.PI * 2;
        l.push([px, r * Math.cos(a), r * Math.sin(a)]);
      }
      return l;
    });
    return grade(linhas);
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
  const bico = (y, v) => v > 1.75 ? v + Math.min((v - 1.75) / 0.3, 1) * (y - 0.55) * 0.22 : v;
  // coordenadas sempre no espaço do carro; "giro" inclina em torno de X
  function por(geo, cor, alvo = carro, pos = [0, 0, 0], giro = 0) {
    if (!baldes.has(alvo)) baldes.set(alvo, {});
    const b = baldes.get(alvo)[cor] || (baldes.get(alvo)[cor] = nova());
    const o = alvo.userData.origem || [0, 0, 0], c = Math.cos(giro), s = Math.sin(giro);
    for (let i = 0; i < geo.p.length; i += 3) {
      const [px, py, pz] = [geo.p[i], geo.p[i + 1], geo.p[i + 2]];
      const [nx, ny, nz] = [geo.n[i], geo.n[i + 1], geo.n[i + 2]];
      const wy = py * c - pz * s + pos[1], wz = py * s + pz * c + pos[2];
      b.p.push(px + pos[0] - o[0], wy - o[1], bico(wy, wz) - o[2]);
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
  const EIXOS = [1.24, -1.20], RAIO = 0.38, CY = 0.31;
  const base = v => {
    let y = curva([[-2.05, 0.46], [-1.75, 0.29], [1.7, 0.29], [2.05, 0.40]], v);
    EIXOS.forEach(e => { const d = v - e; if (Math.abs(d) < RAIO) y = Math.max(y, CY + Math.sqrt(RAIO * RAIO - d * d)); });
    return y;
  };
  const passos = (z0, z1) => {
    const s = new Set([z0, z1]);
    for (let v = z0; v < z1; v += 0.16) s.add(v);
    EIXOS.forEach(e => [-1, -0.97, -0.88, -0.7, -0.45, 0, 0.45, 0.7, 0.88, 0.97, 1].forEach(k => {
      const v = e + k * RAIO; if (v > z0 && v < z1) s.add(v);
    }));
    return [...s].sort((a, b) => a - b);
  };
  function lado(s, z0, z1, alvo) {
    por(grade(passos(z0, z1).map(v => {
      const lo = base(v), hi = cintura(v);
      const ys = [lo, ...[0.4, 0.55, 0.70, 0.73, 0.76].map(y => Math.min(Math.max(y, lo), hi)), hi];
      const linha = ys.map(y => [s * meia(v) * perfil(y), y, v]);
      // ombro arredondado
      const bx = meia(v) * perfil(hi);
      linha.push([s * (bx - 0.015), hi + 0.025, v], [s * (bx - 0.05), hi + 0.038, v]);
      return linha;
    })), 'verde', alvo);
  }
  function topo(z0, z1, alvo) {
    const us = [-1, -0.9, -0.62, -0.58, -0.3, 0, 0.3, 0.58, 0.62, 0.9, 1];
    const linhas = [];
    for (let i = 0; i <= 8; i++) {
      const v = z0 + (z1 - z0) * i / 8, w = meia(v) * perfil(cintura(v)) - 0.05;
      linhas.push(us.map(u => [u * w, cintura(v) + 0.038 + 0.04 * (1 - u * u) + (Math.abs(u) === 0.58 ? 0.008 : 0), v]));
    }
    por(grade(linhas), 'verde', alvo);
  }

  // ===== laterais, portas, capô, porta-malas =====
  const portas = [];
  [1, -1].forEach(s => {
    const n = s > 0 ? 'esq' : 'dir';
    lado(s, 0.70, 2.05, grupo('paralama_diant_' + n));
    lado(s, -2.05, -0.62, grupo('lateral_tras_' + n));
    const porta = grupo('porta_' + n, carro, [s * 0.76, 0, 0.69]);
    lado(s, -0.61, 0.69, porta);
    por(caixa(0.03, 0.52, 1.18), 'couro', porta, [s * 0.70, 0.62, 0.04]);
    por(tubo([[s * 0.79, 0.80, -0.48], [s * 0.79, 0.80, -0.32]], 0.018), 'cromo', porta);
    por(tubo([[s * 0.76, 0.95, 0.56], [s * 0.87, 1.00, 0.55]], 0.016), 'cromo', porta);
    por(tubo([[s * 0.87, 1.02, 0.59], [s * 0.89, 1.02, 0.55], [s * 0.89, 1.02, 0.50]], 0.05, 8), 'cromo', porta);
    portas.push(porta);

    EIXOS.forEach(e => {
      const aneis = [[0, 0.004], [0.008, 0.038], [0.05, 0.034], [0.095, -0.004]].map(([dr, sai]) => {
        const l = [];
        for (let i = 0; i <= 18; i++) {
          const a = -0.05 + i / 18 * (Math.PI + 0.1), r = RAIO + dr;
          const y = CY + Math.sin(a) * r, v = e + Math.cos(a) * r;
          l.push([s * (meia(v) * perfil(y) + sai), y, v]);
        }
        return l;
      });
      por(grade(aneis), 'verde');
      por(caixa(0.04, 0.42, 0.80), 'preto', carro, [s * 0.50, 0.50, e]);
    });
    por(caixa(0.02, 0.05, 1.70), 'preto', carro, [s * 0.74, 0.31, 0.02]);

    // colunas, teto e borrachas
    por(tubo([[s * 0.71, 0.95, 0.80], [s * 0.675, 1.17, 0.56], [s * 0.63, 1.34, 0.34]], 0.032), 'verde');
    por(tubo([[s * 0.735, 0.95, -0.62], [s * 0.645, 1.36, -0.56]], 0.033), 'verde');
    por(tubo([[s * 0.63, 1.34, 0.34], [s * 0.645, 1.375, 0], [s * 0.645, 1.37, -0.55], [s * 0.625, 1.31, -0.90]], 0.034), 'verde');
    por(grade([
      [[s * 0.735, 0.94, -1.40], [s * 0.68, 1.14, -1.14], [s * 0.625, 1.31, -0.90]],
      [[s * 0.74, 0.94, -1.02], [s * 0.70, 1.15, -0.85], [s * 0.64, 1.36, -0.66]]
    ]), 'verde');
    for (let i = 0; i < 5; i++)
      por(tubo([[s * (0.728 - i * 0.011), 1.02 + i * 0.045, -1.22 + i * 0.045], [s * (0.730 - i * 0.011), 1.02 + i * 0.045, -1.11 + i * 0.045]], 0.008, 4), 'preto');
  });

  // molduras das janelas e vãos das portas/tampas
  const linha = (pts, r, cor, alvo) => por(tubo([...pts, pts[0]], r, 4), cor, alvo);
  [1, -1].forEach((s, i) => {
    linha([[s * 0.745, 0.975, 0.66], [s * 0.66, 1.31, 0.31], [s * 0.668, 1.335, -0.50], [s * 0.738, 0.975, -0.56]], 0.014, 'borracha', portas[i]);
    linha([[s * 0.738, 0.975, -0.68], [s * 0.668, 1.33, -0.63], [s * 0.66, 1.30, -0.84], [s * 0.735, 0.975, -1.12]], 0.014, 'borracha');
    const risco = (y, v) => [s * (meia(v) * perfil(y) + 0.002), y, v];
    [0.69, -0.615].forEach(v => por(tubo([0.33, 0.55, 0.73, 0.92].map(y => risco(y, v)), 0.006, 4), 'preto'));
    por(tubo([risco(0.33, 0.69), risco(0.33, 0.03), risco(0.33, -0.615)], 0.006, 4), 'preto');
    por(tubo([0.80, 1.2, 1.55, 1.85, 2.03].map(v => [s * (meia(v) * perfil(cintura(v)) - 0.05), cintura(v) + 0.045, v]), 0.005, 4), 'preto');
  });
  // limpadores e entrada de ar
  [0.34, -0.22].forEach(px => por(tubo([[px + 0.14, 0.985, 0.83], [px - 0.24, 1.045, 0.75]], 0.009, 4), 'preto'));
  for (let i = 0; i < 9; i++) por(caixa(0.07, 0.008, 0.03), 'preto', carro, [-0.40 + i * 0.1, 1.000, 0.88]);
  // antena, escapamento e retrovisor interno
  por(tubo([[-0.73, 0.94, 0.95], [-0.73, 1.45, 0.72]], 0.006, 4), 'cromo');
  por(tubo([[-0.48, 0.27, -1.75], [-0.48, 0.27, -2.14]], 0.03, 8), 'borracha');
  por(tubo([[-0.11, 1.26, 0.36], [0.11, 1.26, 0.36]], 0.03, 6), 'preto');

  // teto abaulado
  const zt = [[-0.90, 1.31], [-0.72, 1.36], [-0.4, 1.385], [0.0, 1.39], [0.22, 1.375], [0.34, 1.34]];
  const tetoLinhas = zt.map(([v, y]) => [-1, -0.92, -0.65, -0.33, 0, 0.33, 0.65, 0.92, 1].map(u =>
    [u * (v < -0.7 || v > 0.2 ? 0.635 : 0.655), y + 0.065 * (1 - Math.pow(Math.abs(u), 3)), v]));
  por(grade(tetoLinhas), 'verde');
  [[0.95, 0.80], [1.34, 0.34], [1.31, -0.90], [0.95, -1.40]].forEach(([y, v], i) => {
    const w = i === 0 || i === 3 ? 0.71 : 0.625;
    por(tubo([[-w, y, v], [0, y + 0.015, v + (i < 2 ? 0.02 : -0.02)], [w, y, v]], 0.02, 5), 'preto');
  });

  const capo = grupo('capo', carro, [0, 0.96, 0.78]);
  topo(0.78, 2.05, capo);
  const tampa = grupo('tampa_portamalas', carro, [0, 0.96, -1.40]);
  topo(-2.05, -1.40, tampa);

  // fechamento da frente e da traseira
  [2.05, -2.05].forEach(v => {
    const w = meia(v), h = cintura(v), lo = base(v);
    por(leque([
      [-w * 0.93, lo, v], [w * 0.93, lo, v], [w * perfil(0.55), 0.55, v], [w * perfil(h), h, v],
      ...[1, 0.9, 0.62, 0.3, 0, -0.3, -0.62, -0.9, -1].map(u => [u * (w * perfil(h) - 0.05), h + 0.038 + 0.04 * (1 - u * u), v]),
      [-w * perfil(h), h, v], [-w * perfil(0.55), 0.55, v]
    ]), 'verde');
  });

  // ===== frente =====
  por(caixa(1.26, 0.23, 0.02), 'preto', carro, [0, 0.60, 2.057]);
  [0.53, 0.58, 0.63, 0.68].forEach(y => por(tubo([[-0.38, y, 2.072], [0, y, 2.085], [0.38, y, 2.072]], 0.008, 4), 'cromo'));
  const disco = (r, px, y, v, cor, alvo, fundo = 0.03) => {
    const g = torno([[0, fundo], [r * 0.6, fundo * 0.85], [r, 0]], 14);
    const girado = nova();
    for (let i = 0; i < g.p.length; i += 3) {      // vira o eixo X para +Z
      girado.p.push(g.p[i + 2], g.p[i + 1], g.p[i]);
      girado.n.push(g.n[i + 2], g.n[i + 1], g.n[i]);
    }
    por(girado, cor, alvo, [px, y, v]);
  };
  [-0.50, 0.50].forEach(px => {
    disco(0.125, px, 0.605, 2.07, 'preto', carro, 0.012);
    disco(0.10, px, 0.605, 2.08, 'cromo', carro, 0.02);
    disco(0.083, px, 0.605, 2.088, 'farol');
    por(caixa(0.17, 0.05, 0.03), 'laranja', carro, [px, 0.33, 2.085]);
  });
  const paraD = grupo('parachoque_diant'), paraT = grupo('parachoque_tras');
  [[paraD, 1, 0.43], [paraT, -1, 0.46]].forEach(([g, k, y]) => {
    por(tubo([[-0.82, y, k * 1.94], [-0.78, y, k * 2.07], [-0.68, y, k * 2.12], [0, y, k * 2.15],
              [0.68, y, k * 2.12], [0.78, y, k * 2.07], [0.82, y, k * 1.94]], 0.055, 8), 'cromo', g);
    [-0.42, 0.42].forEach(px => por(tubo([[px, y - 0.08, k * 2.18], [px, y + 0.09, k * 2.19]], 0.032), 'cromo', g));
  });

  // ===== traseira =====
  [-1, 1].forEach(s => {
    [['laranja', 0.63, 0.10], ['vermelho', 0.49, 0.18], ['farol', 0.36, 0.08]].forEach(([cor, px, w]) =>
      por(caixa(w, 0.12, 0.03), cor, carro, [s * px, 0.67, -2.065]));
    por(tubo([[s * 0.32, 0.74, -2.07], [s * 0.68, 0.74, -2.07], [s * 0.68, 0.60, -2.07], [s * 0.32, 0.60, -2.07], [s * 0.32, 0.74, -2.07]], 0.01, 4), 'cromo');
  });
  por(caixa(0.40, 0.14, 0.02), 'cromo', carro, [0, 0.64, -2.062]);

  // ===== interior =====
  por(caixa(1.44, 0.03, 2.20), 'preto', carro, [0, 0.31, -0.30]);
  por(caixa(1.48, 0.62, 0.03), 'preto', carro, [0, 0.62, 0.80]);
  por(caixa(1.44, 0.60, 0.03), 'preto', carro, [0, 0.62, -1.37]);
  por(caixa(1.44, 0.03, 0.34), 'couro', carro, [0, 0.93, -1.20]);
  por(tubo([[-0.68, 0.86, 0.66], [0.68, 0.86, 0.66]], 0.10, 8), 'couro');
  por(caixa(0.40, 0.09, 0.03), 'preto', carro, [0.36, 0.95, 0.56]);
  const almofada = (px, y, v, w, r, cor, alvo) => por(tubo([[px - w / 2, y, v], [px + w / 2, y, v]], r, 8), cor, alvo);
  [0.36, -0.36].forEach(px => {
    const banco = grupo(px > 0 ? 'banco_motorista' : 'banco_passageiro');
    [-0.34, -0.18, -0.02].forEach(v => almofada(px, 0.45, v, 0.46, 0.09, 'couro', banco));
    [[0.58, -0.43], [0.72, -0.46], [0.86, -0.49], [0.98, -0.52]].forEach(([y, v]) => almofada(px, y, v, 0.44, 0.08, 'couro', banco));
    almofada(px, 1.13, -0.55, 0.18, 0.07, 'couro', banco);
  });
  const traseiro = grupo('banco_traseiro');
  [[0.47, -0.82], [0.47, -0.98], [0.62, -1.17], [0.77, -1.21], [0.90, -1.25]].forEach(([y, v]) => almofada(0, y, v, 1.18, 0.09, 'couro', traseiro));

  const volante = grupo('volante', carro, [0.36, 0.89, 0.42]);
  const aroV = [];
  for (let i = 0; i <= 16; i++) {
    const a = i / 16 * Math.PI * 2;
    aroV.push([0.36 + Math.cos(a) * 0.17, 0.89 + Math.sin(a) * 0.16, 0.42 + Math.sin(a) * 0.06]);
  }
  por(tubo(aroV, 0.022), 'couro', volante);
  por(tubo([[0.20, 0.89, 0.42], [0.52, 0.89, 0.42]], 0.015, 5), 'cromo', volante);
  por(tubo([[0.36, 0.89, 0.42], [0.36, 0.73, 0.36]], 0.015, 5), 'cromo', volante);
  por(tubo([[0.36, 0.89, 0.42], [0.36, 0.84, 0.68]], 0.025), 'preto', volante);
  por(tubo([[0, 0.34, 0.25], [0, 0.62, 0.18]], 0.015, 5), 'cromo');
  por(tubo([[0, 0.60, 0.185], [0, 0.66, 0.17]], 0.035, 8), 'preto');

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

  // ===== rodas (uma geometria de cada, reaproveitada nas quatro) =====
  const pneu = torno([[0.20, -0.095], [0.275, -0.10], [0.305, -0.065], [0.31, 0], [0.305, 0.065], [0.275, 0.10], [0.20, 0.095]], 18);
  const rodas = [], molde = {};
  [[1, 1.24], [-1, 1.24], [1, -1.20], [-1, -1.20]].forEach(([s, e], i) => {
    const suporte = grupo('roda_' + i, carro, [s * 0.69, CY, e]);   // esterça (rotation.y)
    const giro = grupo('giro', suporte);                            // gira (rotation.x)
    giro.userData.origem = [s * 0.69, CY, e];
    const p = [s * 0.69, CY, e];
    por(pneu, 'pneu', giro, p);
    const k = molde[s] || (molde[s] = {
      aro: torno([[0.205, s * 0.07], [0.19, s * 0.10], [0.165, s * 0.085], [0.13, s * 0.07]], 18),
      calota: torno([[0.13, s * 0.07], [0.10, s * 0.105], [0.05, s * 0.12], [0, s * 0.123]], 14)
    });
    por(k.aro, 'cromo', giro, p);
    por(k.calota, 'cromo', giro, p);
    for (let j = 0; j < 4; j++) {
      const a = j * Math.PI / 2 + 0.4;
      por(caixa(0.012, 0.028, 0.07), 'preto', giro, [p[0] + s * 0.092, p[1] + Math.sin(a) * 0.15, p[2] + Math.cos(a) * 0.15], Math.PI / 2 - a);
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
      alvo.add(m);
    });
  });
  dentro.forEach(g => g.visible = false);

  // ===== letreiros =====
  function placa(texto, w, h, pos, rotY, emblema, alvo = carro) {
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
    m.rotation.y = rotY;
    alvo.add(m);
  }
  placa('WMC', 0.24, 0.065, [0, 0.755, 2.114], 0, true);
  placa('B A R A O', 0.48, 0.12, [0, 0.80, -2.068], Math.PI);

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
