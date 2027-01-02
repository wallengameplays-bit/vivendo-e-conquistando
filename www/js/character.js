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

  function makeMat(color, side) {
    return new THREE.MeshLambertMaterial({ color, side: side || THREE.FrontSide });
  }

  // ===== Geradores procedurais suaves (padrão Barão 76: grade, torno, tubo, normais suaves) =====
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cruz = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
  const norm = (v) => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const nova = () => ({ p: [], n: [] });
  const curva = (tab, v) => {
    if (v <= tab[0][0]) return tab[0][1];
    for (let i = 1; i < tab.length; i++) {
      if (v <= tab[i][0]) {
        const a = tab[i - 1], b = tab[i];
        return a[1] + (b[1] - a[1]) * (v - a[0]) / ((b[0] - a[0]) || 1);
      }
    }
    return tab[tab.length - 1][1];
  };

  function tri(g, a, b, c, na, nb, nc) {
    const f = na ? null : norm(cruz(sub(b, a), sub(c, a)));
    g.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    const fa = na || f, fb = nb || f, fc = nc || f;
    g.n.push(fa[0], fa[1], fa[2], fb[0], fb[1], fb[2], fc[0], fc[1], fc[2]);
  }

  function centroAnel(anel, seg) {
    let sx = 0, sy = 0, sz = 0;
    for (let k = 0; k < seg; k++) {
      sx += anel[k][0]; sy += anel[k][1]; sz += anel[k][2];
    }
    const d = seg || 1;
    return [sx / d, sy / d, sz / d];
  }

  // Superfície lisa; fechado=true elimina costura de normal entre primeiro e último ponto do anel
  function grade(linhas, flip = false, fechado = false) {
    const g = nova(), R = linhas.length, C = linhas[0].length;
    const seg = fechado ? C - 1 : C;
    const nr = linhas.map((l, i) => l.map((_, j) => {
      const i0 = Math.max(i - 1, 0), i1 = Math.min(i + 1, R - 1);
      const j0 = fechado ? (j === 0 ? seg - 1 : j - 1) : Math.max(j - 1, 0);
      const j1 = fechado ? (j === seg ? 1 : j + 1) : Math.min(j + 1, C - 1);
      const du = sub(linhas[i1][j], linhas[i0][j]);
      const dv = sub(linhas[i][j1], linhas[i][j0]);
      const cx = cruz(du, dv);
      if (Math.hypot(cx[0], cx[1], cx[2]) < 1e-6) {
        const ref = (i === R - 1) ? i0 : i1;
        return norm(sub(centroAnel(l, seg), centroAnel(linhas[ref], seg)));
      }
      const n = norm(cx);
      return flip ? [-n[0], -n[1], -n[2]] : n;
    }));
    for (let i = 0; i < R - 1; i++) {
      for (let j = 0; j < C - 1; j++) {
        const A = linhas[i][j], B = linhas[i + 1][j];
        const D = linhas[i][j + 1], E = linhas[i + 1][j + 1];
        if (!flip) {
          tri(g, A, B, E, nr[i][j], nr[i + 1][j], nr[i + 1][j + 1]);
          tri(g, A, E, D, nr[i][j], nr[i + 1][j + 1], nr[i][j + 1]);
        } else {
          tri(g, A, E, B, nr[i][j], nr[i + 1][j + 1], nr[i + 1][j]);
          tri(g, A, D, E, nr[i][j], nr[i][j + 1], nr[i + 1][j + 1]);
        }
      }
    }
    return g;
  }

  function leque(pontos, flip = false) {
    const g = nova(), c = [0, 0, 0];
    for (let i = 0; i < pontos.length; i++) {
      c[0] += pontos[i][0] / pontos.length;
      c[1] += pontos[i][1] / pontos.length;
      c[2] += pontos[i][2] / pontos.length;
    }
    for (let i = 0; i < pontos.length; i++) {
      const p = pontos[i], q = pontos[(i + 1) % pontos.length];
      if (!flip) tri(g, c, p, q); else tri(g, c, q, p);
    }
    return g;
  }

  function juntar(a, b) {
    for (let i = 0; i < b.p.length; i++) a.p.push(b.p[i]);
    for (let i = 0; i < b.n.length; i++) a.n.push(b.n[i]);
    return a;
  }

  function mover(g, dx, dy, dz) {
    for (let i = 0; i < g.p.length; i += 3) {
      g.p[i] += dx; g.p[i + 1] += dy; g.p[i + 2] += dz;
    }
    return g;
  }

  function escalaGeo(g, sx, sy, sz) {
    for (let i = 0; i < g.p.length; i += 3) {
      g.p[i] *= sx; g.p[i + 1] *= sy; g.p[i + 2] *= sz;
      const n = norm([g.n[i] / sx, g.n[i + 1] / sy, g.n[i + 2] / sz]);
      g.n[i] = n[0]; g.n[i + 1] = n[1]; g.n[i + 2] = n[2];
    }
    return g;
  }

  function rotX(g, ang) {
    const c = Math.cos(ang), s = Math.sin(ang);
    for (let i = 0; i < g.p.length; i += 3) {
      const y = g.p[i + 1], z = g.p[i + 2];
      g.p[i + 1] = y * c - z * s; g.p[i + 2] = y * s + z * c;
      const ny = g.n[i + 1], nz = g.n[i + 2];
      g.n[i + 1] = ny * c - nz * s; g.n[i + 2] = ny * s + nz * c;
    }
    return g;
  }

  function rotY(g, ang) {
    const c = Math.cos(ang), s = Math.sin(ang);
    for (let i = 0; i < g.p.length; i += 3) {
      const x = g.p[i], z = g.p[i + 2];
      g.p[i] = x * c + z * s; g.p[i + 2] = -x * s + z * c;
      const nx = g.n[i], nz = g.n[i + 2];
      g.n[i] = nx * c + nz * s; g.n[i + 2] = -nx * s + nz * c;
    }
    return g;
  }

  function rotZ(g, ang) {
    const c = Math.cos(ang), s = Math.sin(ang);
    for (let i = 0; i < g.p.length; i += 3) {
      const x = g.p[i], y = g.p[i + 1];
      g.p[i] = x * c - y * s; g.p[i + 1] = x * s + y * c;
      const nx = g.n[i], ny = g.n[i + 1];
      g.n[i] = nx * c - ny * s; g.n[i + 1] = nx * s + ny * c;
    }
    return g;
  }

  // Loft/torno vertical (anéis ordenados de baixo para cima -> flip=true aponta para fora)
  function loftFechado(aneis, flip = true, capBot = false, capTop = false) {
    const g = grade(aneis, flip, true);
    const seg = aneis[0].length - 1;
    if (capBot) juntar(g, leque(aneis[0].slice(0, seg), flip));
    if (capTop) juntar(g, leque(aneis[aneis.length - 1].slice(0, seg), !flip));
    return g;
  }

  // perfil: [[rx, rz, y, cz=0, cx=0], ...] de baixo para cima
  function tornoY(perfil, seg = 10, flip = true, capBot = false, capTop = false, modFn = null) {
    const aneis = perfil.map((it, ri) => {
      const rx = it[0], rz = it[1], y = it[2], cz = it[3] || 0, cx = it[4] || 0;
      const l = [];
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * Math.PI * 2;
        const sa = Math.sin(a), ca = Math.cos(a);
        const mod = modFn ? modFn(a, ca, sa, ri, y) : null;
        const px = cx + (rx + (mod ? mod[0] : 0)) * sa;
        const pz = cz + (rz + (mod ? mod[1] : 0)) * ca + (mod ? mod[2] : 0);
        const py = y + (mod ? mod[3] : 0);
        l.push([px, py, pz]);
      }
      return l;
    });
    return loftFechado(aneis, flip, capBot, capTop);
  }

  // Tubo suave com suporte a raio variável por ponto
  function tubo(pts, r, lados = 6, capStart = true, capEnd = true) {
    const aneis = pts.map((p, i) => {
      const t = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
      const u = norm(cruz(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
      const w = cruz(t, u);
      const ri = Array.isArray(r) ? r[i] : r;
      const anel = [];
      for (let k = 0; k <= lados; k++) {
        const a = (k / lados) * Math.PI * 2;
        const cs = Math.cos(a), sn = Math.sin(a);
        anel.push([
          p[0] + ri * (u[0] * cs + w[0] * sn),
          p[1] + ri * (u[1] * cs + w[1] * sn),
          p[2] + ri * (u[2] * cs + w[2] * sn)
        ]);
      }
      return anel;
    });
    const g = grade(aneis, true, true);
    if (capStart) juntar(g, leque(aneis[0].slice(0, lados), true));
    if (capEnd) juntar(g, leque(aneis[aneis.length - 1].slice(0, lados), false));
    return g;
  }

  // Anel fechado (elástico de cabelo / aro)
  function anelFechado(raio, esp, segR = 10, segT = 5) {
    const linhas = [];
    for (let i = 0; i <= segR; i++) {
      const a = (i / segR) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const l = [];
      for (let j = 0; j <= segT; j++) {
        const b = (j / segT) * Math.PI * 2;
        const cb = Math.cos(b), sb = Math.sin(b);
        const rr = raio + esp * cb;
        l.push([rr * sa, rr * ca, esp * sb]);
      }
      linhas.push(l);
    }
    return grade(linhas, false, true);
  }

  function makeSuperBox(w, h, d, seg = 8) {
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const ys = [-hh, -hh * 0.72, 0, hh * 0.72, hh];
    const rs = [0.76, 1.0, 1.03, 1.0, 0.76];
    const aneis = ys.map((y, idx) => {
      const l = [];
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * Math.PI * 2;
        const sa = Math.sin(a), ca = Math.cos(a);
        const sx = Math.sign(sa) * Math.pow(Math.abs(sa), 0.58);
        const sz = Math.sign(ca) * Math.pow(Math.abs(ca), 0.58);
        l.push([sx * hw * rs[idx], y, sz * hd * rs[idx]]);
      }
      return l;
    });
    return loftFechado(aneis, true, true, true);
  }

  function makeBatch(mats) {
    const baldes = new Map();
    function por(geo, matKey, alvo, cast = false) {
      let m = baldes.get(alvo);
      if (!m) { m = {}; baldes.set(alvo, m); }
      const bk = cast ? matKey + ':1' : matKey + ':0';
      const b = m[bk] || (m[bk] = nova());
      for (let i = 0; i < geo.p.length; i++) b.p.push(geo.p[i]);
      for (let i = 0; i < geo.n.length; i++) b.n.push(geo.n[i]);
    }
    function finalizar() {
      baldes.forEach((mapa, alvo) => {
        Object.keys(mapa).forEach((bk) => {
          const idx = bk.lastIndexOf(':');
          const matKey = bk.slice(0, idx);
          const cast = bk.slice(idx + 1) === '1';
          const d = mapa[bk];
          if (!d.p.length) return;
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
          geo.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3));
          const mesh = new THREE.Mesh(geo, mats[matKey]);
          mesh.castShadow = cast;
          alvo.add(mesh);
        });
      });
    }
    return { por, finalizar };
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
    const lipMat = makeMat(0xc47e6c);
    const beltMat = makeMat(0x231f1d);
    const metalMat = makeMat(0xcbd5e1);
    const innerMat = makeMat(0x111827);

    const mats = {
      skin: skinMat,
      hair: hairMat,
      shirt: shirtMat,
      pants: pantsMat,
      shoe: shoeMat,
      white: whiteMat,
      dark: darkMat,
      lip: lipMat,
      belt: beltMat,
      metal: metalMat,
      inner: innerMat
    };
    const B = makeBatch(mats);

    // ===== QUADRIL / PELVE E VESTIDO (pivô em y = 0.86) =====
    const hips = new THREE.Group();
    hips.position.set(0, 0.86, 0);
    root.add(hips);

    const malePantsHips = new THREE.Group();
    const femalePantsHips = new THREE.Group();
    hips.add(malePantsHips);
    hips.add(femalePantsHips);

    // Pelve masculina (calça vai até y = 0.088 = mundo 0.948; cinto por fora sem z-fighting)
    B.por(tornoY([
      [0.130, 0.090, -0.068, -0.003],
      [0.156, 0.112, -0.008, -0.008],
      [0.158, 0.114,  0.048, -0.006],
      [0.150, 0.108,  0.088, -0.003]
    ], 12, true, true, true, (a, ca, sa, ri) => {
      const glute = (ca < 0 && ri >= 1 && ri <= 2) ? 0.012 * (-ca) : 0;
      return [0, glute, 0, 0];
    }), 'pants', malePantsHips, true);
    B.por(tornoY([
      [0.150, 0.108, 0.050, -0.003],
      [0.162, 0.119, 0.052, -0.003],
      [0.164, 0.121, 0.069, -0.003],
      [0.162, 0.119, 0.086, -0.003],
      [0.150, 0.108, 0.088, -0.003]
    ], 12, true, false, false), 'belt', malePantsHips, false);
    B.por(mover(makeSuperBox(0.042, 0.036, 0.012, 6), 0, 0.069, 0.122), 'metal', malePantsHips, false);
    B.por(mover(makeSuperBox(0.012, 0.072, 0.008, 6), 0, 0.002, 0.112), 'inner', malePantsHips, false);
    [-0.092, 0.092].forEach((lx) => {
      B.por(mover(makeSuperBox(0.016, 0.042, 0.010, 6), lx, 0.069, 0.098), 'pants', malePantsHips, false);
    });

    // Pelve feminina (cintura fina, quadril marcado e cinto por fora até y = 0.092 = mundo 0.952)
    B.por(tornoY([
      [0.134, 0.094, -0.068, -0.003],
      [0.174, 0.126, -0.005, -0.014],
      [0.166, 0.118,  0.050, -0.010],
      [0.132, 0.096,  0.092, -0.003]
    ], 12, true, true, true, (a, ca, sa, ri) => {
      const glute = (ca < 0 && ri >= 1 && ri <= 2) ? 0.022 * (-ca) : 0;
      return [0, glute, 0, 0];
    }), 'pants', femalePantsHips, true);
    B.por(tornoY([
      [0.134, 0.098, 0.056, -0.003],
      [0.145, 0.107, 0.058, -0.003],
      [0.146, 0.108, 0.074, -0.003],
      [0.143, 0.106, 0.090, -0.003],
      [0.132, 0.096, 0.092, -0.003]
    ], 12, true, false, false), 'belt', femalePantsHips, false);
    B.por(mover(makeSuperBox(0.032, 0.030, 0.012, 6), 0, 0.074, 0.109), 'metal', femalePantsHips, false);

    // Saia / Vestido (evasê com pregas suaves, forro interno escuro e faixa limpa)
    const dressSkirt = new THREE.Group();
    const maleDress = new THREE.Group();
    const femaleDress = new THREE.Group();
    dressSkirt.add(maleDress);
    dressSkirt.add(femaleDress);
    hips.add(dressSkirt);

    function buildSkirt(alvo, wWaist, zWaist, wHip, zHip, wHem, zHem) {
      const pleatMod = (a, ca, sa, ri) => {
        const k = ri === 0 ? 1.0 : (ri === 1 ? 0.45 : 0);
        // Pregas apenas para fora (não afundam nas laterais do quadril)
        const w = (0.5 + 0.5 * Math.cos(a * 6)) * 0.012 * k;
        const back = ca < 0 && (ri === 1 || ri === 2) ? 0.014 * (-ca) * (1 - k * 0.35) : 0;
        return [w, w * 0.75 + back, 0, Math.sin(a * 6) * 0.004 * (ri === 0 ? 1 : 0)];
      };
      const perfilExt = [
        [wHem, zHem, -0.295, -0.006],
        [wHip * 1.12, zHip * 1.12, -0.115, -0.010],
        [wHip * 0.96, zHip * 0.97,  0.018, -0.010],
        [wWaist + 0.004, zWaist + 0.004, 0.064, -0.003],
        [wWaist, zWaist, 0.096, -0.003]
      ];
      B.por(tornoY(perfilExt, 16, true, false, true, pleatMod), 'shirt', alvo, true);
      const perfilInt = [
        [wHem - 0.006, zHem - 0.006, -0.295, -0.006],
        [wHip * 1.12 - 0.008, zHip * 1.12 - 0.008, -0.115, -0.010],
        [wHip * 0.96 - 0.010, zHip * 0.97 - 0.010,  0.018, -0.010]
      ];
      B.por(tornoY(perfilInt, 16, false, false, false, pleatMod), 'inner', alvo, false);
      // Faixa da cintura projetada para fora (sem intersecção com a saia nem com a blusa)
      B.por(tornoY([
        [wWaist + 0.002, zWaist + 0.002, 0.066, -0.003],
        [wWaist + 0.010, zWaist + 0.010, 0.068, -0.003],
        [wWaist + 0.011, zWaist + 0.011, 0.082, -0.003],
        [wWaist + 0.010, zWaist + 0.010, 0.094, -0.003],
        [wWaist + 0.002, zWaist + 0.002, 0.096, -0.003]
      ], 16, true, false, false), 'belt', alvo, false);
      B.por(tornoY([
        [wHip * 0.70, zHip * 0.66, -0.075, -0.004],
        [wHip * 0.80, zHip * 0.76,  0.020, -0.006]
      ], 10, true, true, false), 'inner', alvo, false);
    }

    buildSkirt(maleDress, 0.150, 0.108, 0.180, 0.130, 0.242, 0.180);
    buildSkirt(femaleDress, 0.132, 0.096, 0.184, 0.134, 0.256, 0.192);

    // ===== TRONCO E PESCOÇO (pivô na cintura y = 0.94; cabeça e braços são filhos de torso) =====
    const torso = new THREE.Group();
    torso.position.set(0, 0.94, 0);
    root.add(torso);

    const maleTorso = new THREE.Group();
    const femaleTorso = new THREE.Group();
    torso.add(maleTorso);
    torso.add(femaleTorso);

    // Tronco Masculino (base recolhida dentro da calça/cinto, sobe sem degrau no ombro)
    B.por(tornoY([
      [0.144, 0.102, 0.002, -0.003],
      [0.156, 0.114, 0.012, -0.003],
      [0.160, 0.116, 0.032, -0.003],
      [0.156, 0.112, 0.115, -0.003],
      [0.172, 0.118, 0.220, -0.003],
      [0.194, 0.126, 0.325, -0.004],
      [0.200, 0.110, 0.405, -0.006],
      [0.152, 0.092, 0.452, -0.004],
      [0.088, 0.072, 0.480,  0.000],
      [0.068, 0.064, 0.492,  0.004]
    ], 12, true, true, false, (a, ca, sa, ri) => {
      let f = 0, dy = 0;
      if (ri === 5 && ca > 0) f = 0.016 * ca * (0.85 + 0.15 * Math.abs(Math.sin(a * 2)));
      if (ri === 9 && ca > 0) dy = -0.018 * ca;
      return [0, f, 0, dy];
    }), 'shirt', maleTorso, true);
    B.por(tornoY([
      [0.072, 0.068, 0.485, 0.003],
      [0.068, 0.065, 0.502, 0.003],
      [0.058, 0.057, 0.502, 0.003]
    ], 12, true, false, false, (a, ca) => [0, 0, 0, ca > 0 ? -0.018 * ca : 0]), 'shirt', maleTorso, false);
    // Pescoço masculino curto e firme (encaixe natural na gola e no crânio)
    B.por(tornoY([
      [0.060, 0.058, 0.455, 0.002],
      [0.054, 0.053, 0.508, 0.006],
      [0.051, 0.050, 0.560, 0.010],
      [0.048, 0.048, 0.585, 0.012]
    ], 10, true, false, true), 'skin', maleTorso, true);

    // Tronco Feminino (cintura recolhida dentro da calça/saia, ombros arredondados)
    B.por(tornoY([
      [0.126, 0.090, 0.006, -0.003],
      [0.136, 0.098, 0.018, -0.003],
      [0.126, 0.094, 0.105, -0.003],
      [0.146, 0.106, 0.205, -0.002],
      [0.162, 0.122, 0.305, -0.002],
      [0.164, 0.100, 0.380, -0.004],
      [0.172, 0.092, 0.415, -0.006],
      [0.130, 0.078, 0.455, -0.004],
      [0.082, 0.068, 0.482,  0.002]
    ], 12, true, true, false, (a, ca, sa, ri) => {
      let f = 0, dy = 0;
      if (ri === 4 && ca > 0) f = 0.036 * Math.pow(ca, 1.35) * (0.90 + 0.12 * Math.sin(Math.abs(a) * 2.2));
      if (ri === 3 && ca > 0) f = 0.014 * Math.pow(ca, 1.2);
      if (ri === 8 && ca > 0) dy = -0.036 * ca;
      return [0, f, 0, dy];
    }), 'shirt', femaleTorso, true);
    B.por(tornoY([
      [0.086, 0.072, 0.476, 0.002],
      [0.080, 0.068, 0.492, 0.002],
      [0.070, 0.061, 0.492, 0.002]
    ], 12, true, false, false, (a, ca) => [0, 0, 0, ca > 0 ? -0.038 * ca : 0]), 'shirt', femaleTorso, false);
    // Colo e pescoço feminino proporcionais
    B.por(tornoY([
      [0.072, 0.062, 0.425, 0.000],
      [0.056, 0.052, 0.482, 0.004],
      [0.045, 0.046, 0.532, 0.008],
      [0.044, 0.045, 0.578, 0.010]
    ], 10, true, false, true), 'skin', femaleTorso, true);

    // ===== CABEÇA ESCULPIDA (filha de torso -> nunca desencaixa no Barão 76!) =====
    const head = new THREE.Group();
    head.position.set(0, 0.525, 0.006);
    torso.add(head);

    const FEMALE_HEAD_TAB = [
      [0.00, 0.006, 0.040, 0.048,  0.004],
      [0.10, 0.024, 0.056, 0.068,  0.018],
      [0.24, 0.058, 0.072, 0.086,  0.012],
      [0.39, 0.092, 0.083, 0.094,  0.006],
      [0.52, 0.123, 0.086, 0.098,  0.000],
      [0.64, 0.151, 0.088, 0.103, -0.002],
      [0.77, 0.184, 0.087, 0.104, -0.008],
      [0.89, 0.214, 0.075, 0.091, -0.012],
      [0.96, 0.233, 0.048, 0.058, -0.012],
      [1.00, 0.244, 0.004, 0.005, -0.010]
    ];

    // Crânio masculino com mandíbula e queixo mais firmes e largos
    const MALE_HEAD_TAB = [
      [0.00, 0.006, 0.046, 0.052,  0.006],
      [0.10, 0.022, 0.060, 0.069,  0.023],
      [0.23, 0.054, 0.079, 0.089,  0.014],
      [0.38, 0.090, 0.087, 0.096,  0.006],
      [0.52, 0.122, 0.088, 0.099,  0.000],
      [0.65, 0.154, 0.090, 0.104, -0.003],
      [0.78, 0.185, 0.088, 0.104, -0.008],
      [0.90, 0.214, 0.075, 0.089, -0.011],
      [0.96, 0.232, 0.049, 0.058, -0.011],
      [1.00, 0.242, 0.004, 0.005, -0.010]
    ];

    function makeHeadSampler(tab, isMale) {
      const col = (cIdx) => tab.map((r) => [r[0], r[cIdx]]);
      const tabY = col(1), tabRx = col(2), tabRz = col(3), tabCz = col(4);
      return function sample(v, a, extraOut = 0) {
        const y = curva(tabY, v);
        let rx = curva(tabRx, v);
        let rz = curva(tabRz, v);
        const cz = curva(tabCz, v);
        const d = Math.atan2(Math.sin(a), Math.cos(a));
        const ad = Math.abs(d);
        const ca = Math.cos(a), sa = Math.sin(a);

        // Queixo / ângulo da mandíbula
        if (v > 0.04 && v < 0.28 && ca > 0) {
          const chinK = Math.sin((v - 0.04) / 0.24 * Math.PI);
          rz += (isMale ? 0.008 : 0.006) * Math.exp(-d * d / (isMale ? 0.22 : 0.14)) * chinK;
        }
        if (isMale && v > 0.14 && v < 0.36) {
          const jawK = Math.sin((v - 0.14) / 0.22 * Math.PI);
          rx += 0.006 * Math.exp(-Math.pow((ad - 1.05) / 0.38, 2)) * jawK;
        }
        if (v > 0.28 && v < 0.50) {
          const kC = Math.sin((v - 0.28) / 0.22 * Math.PI);
          const cheek = Math.exp(-Math.pow((ad - 0.65) / 0.28, 2));
          rx += 0.003 * cheek * kC;
          rz += 0.004 * cheek * kC;
        }
        if (v > 0.45 && v < 0.60 && ca > 0) {
          const kE = Math.sin((v - 0.45) / 0.15 * Math.PI);
          const sock = Math.exp(-Math.pow((ad - 0.40) / 0.20, 2));
          rz -= (isMale ? 0.007 : 0.006) * sock * kE;
        }
        if (v > 0.58 && v < 0.72 && ca > 0) {
          const kB = Math.sin((v - 0.58) / 0.14 * Math.PI);
          rz += (isMale ? 0.005 : 0.003) * Math.exp(-d * d / 0.55) * kB;
        }
        if (v > 0.40 && v < 0.85 && ca < 0) {
          rz += 0.008 * Math.sin((v - 0.40) / 0.45 * Math.PI) * (-ca);
        }

        const px = rx * sa;
        const pz = cz + rz * ca;
        if (extraOut) {
          const rl = Math.hypot(px, pz - cz) || 1e-4;
          return [px + (px / rl) * extraOut, y, pz + ((pz - cz) / rl) * extraOut];
        }
        return [px, y, pz];
      };
    }

    const maleSample = makeHeadSampler(MALE_HEAD_TAB, true);
    const femaleSample = makeHeadSampler(FEMALE_HEAD_TAB, false);

    const maleHeadGroup = new THREE.Group();
    const femaleHeadGroup = new THREE.Group();
    head.add(maleHeadGroup);
    head.add(femaleHeadGroup);

    function buildHeadFeatures(alvo, tab, sample, isMale) {
      const headSeg = 14;
      const headRings = tab.map((r) => {
        const l = [];
        for (let k = 0; k <= headSeg; k++) {
          l.push(sample(r[0], (k / headSeg) * Math.PI * 2));
        }
        return l;
      });
      B.por(loftFechado(headRings, true, true, false), 'skin', alvo, true);

      // Nariz esculpido
      const nVs = [0.338, 0.376, 0.432, 0.495, 0.545];
      const nAs = [-0.18, -0.09, 0.0, 0.09, 0.18];
      const kN = isMale ? 1.12 : 1.0;
      const nProj = [
        [0.001, 0.006, 0.009 * kN, 0.006, 0.001],
        [0.003, 0.015, 0.025 * kN, 0.015, 0.003],
        [0.002, 0.012, 0.019 * kN, 0.012, 0.002],
        [0.001, 0.006, 0.010 * kN, 0.006, 0.001],
        [0.000, 0.002, 0.004 * kN, 0.002, 0.000]
      ];
      const noseGrid = nVs.map((vv, i) => nAs.map((aa, j) => {
        const p = sample(vv, aa);
        return [p[0], p[1], p[2] + nProj[i][j]];
      }));
      B.por(grade(noseGrid, true, false), 'skin', alvo, false);

      // Orelhas
      [-1, 1].forEach((side) => {
        const ear = escalaGeo(tornoY([
          [0.008, 0.011, -0.024, 0],
          [0.013, 0.017, -0.008, 0],
          [0.014, 0.019,  0.008, 0],
          [0.011, 0.015,  0.024, 0]
        ], 8, true, true, true), 0.88, 1.0, 1.0);
        rotY(ear, side * 0.24);
        rotX(ear, -0.14);
        mover(ear, side * (isMale ? 0.086 : 0.083), 0.118, -0.010);
        B.por(ear, 'skin', alvo, false);
      });

      // Olhos, sobrancelhas e cílios
      [-1, 1].forEach((side) => {
        const eyeA = side * (isMale ? 0.42 : 0.40);
        const eyeV = 0.518;
        const ew = isMale ? 0.165 : 0.14;
        const eh = isMale ? 0.038 : 0.036;

        const scRows = [-eh, 0.0, eh].map((dv) =>
          [-ew, -ew * 0.42, ew * 0.42, ew].map((da) => {
            const edge = (Math.abs(dv) > 0.02 && Math.abs(da) > ew * 0.7) ? -0.002 : 0;
            return sample(eyeV + dv * (1 - Math.abs(da) * 1.4), eyeA + da, 0.004 + edge);
          })
        );
        B.por(grade(scRows, true, false), 'white', alvo, false);

        const iw = isMale ? 0.080 : 0.072;
        const irRows = [-0.030, 0.0, 0.030].map((dv) =>
          [-iw, 0.0, iw].map((da) =>
            sample(eyeV + dv * (1 - Math.abs(da) * 1.6), eyeA + da, 0.0070)
          )
        );
        B.por(grade(irRows, true, false), 'dark', alvo, false);

        const lidAs = [-ew - 0.01, -ew * 0.35, ew * 0.35, ew + 0.01];
        const lidRows = [
          lidAs.map((da) => sample(eyeV + eh * 0.85 - Math.abs(da) * 0.06, eyeA + da, 0.0078)),
          lidAs.map((da) => sample(eyeV + eh * 1.25 - Math.abs(da) * 0.05, eyeA + da, 0.0072))
        ];
        B.por(grade(lidRows, true, false), 'dark', alvo, false);

        if (!isMale) {
          const lashAs = [-0.16, -0.04, 0.08, 0.18].map((d) => side * d);
          if (side < 0) lashAs.reverse();
          const lashRows = [
            lashAs.map((da) => sample(eyeV + 0.036 - Math.abs(da) * 0.04, eyeA + da, 0.0092)),
            lashAs.map((da) => sample(eyeV + 0.056 - Math.abs(da) * 0.02, eyeA + da, 0.0085))
          ];
          B.por(grade(lashRows, true, false), 'dark', alvo, false);
        }

        // Sobrancelhas (mais firmes e retas no homem)
        const brAs = [0.14, 0.28, 0.42, 0.55, 0.66].map((d) => side * d);
        if (side < 0) brAs.reverse();
        const brBot = brAs.map((aa) => {
          const t = (Math.abs(aa) - 0.14) / 0.52;
          const arch = isMale ? Math.sin(t * Math.PI) * 0.012 - t * 0.004 : Math.sin(t * Math.PI) * 0.022 - t * 0.010;
          return sample((isMale ? 0.588 : 0.598) + arch, aa, 0.0072);
        });
        const brTop = brAs.map((aa) => {
          const t = (Math.abs(aa) - 0.14) / 0.52;
          const arch = isMale ? Math.sin(t * Math.PI) * 0.012 - t * 0.004 : Math.sin(t * Math.PI) * 0.022 - t * 0.010;
          const thick = isMale ? 0.036 * (1 - t * 0.24) : 0.028 * (1 - t * 0.42);
          return sample((isMale ? 0.588 : 0.598) + arch + thick, aa, 0.0066);
        });
        B.por(grade([brBot, brTop], true, false), 'hair', alvo, false);
      });

      // Boca / lábios
      const mW = isMale ? 0.28 : 0.26;
      const mAs = [-mW, -mW * 0.54, 0.0, mW * 0.54, mW];
      const lipH = isMale ? 0.016 : 0.021;
      const lipGrid = [
        mAs.map((aa, j) => {
          const w = 1 - Math.abs(aa) / (mW + 0.02);
          return sample(0.236 - lipH + (j === 0 || j === 4 ? lipH * 0.72 : 0), aa, 0.003 + 0.004 * w);
        }),
        mAs.map((aa, j) => {
          const w = 1 - Math.abs(aa) / (mW + 0.02);
          return sample(0.236 + (j === 0 || j === 4 ? 0.006 : 0), aa, 0.003 + 0.006 * w);
        }),
        mAs.map((aa, j) => {
          const w = 1 - Math.abs(aa) / (mW + 0.02);
          const dip = j === 2 ? -0.003 : 0.003;
          return sample(0.236 + lipH + (j === 0 || j === 4 ? -lipH * 0.4 : dip), aa, 0.003 + 0.004 * w);
        })
      ];
      B.por(grade(lipGrid, true, false), 'lip', alvo, false);
      const mLine = [
        mAs.map((aa) => sample(0.233 + Math.pow(Math.abs(aa) / mW, 2) * 0.006, aa, 0.0082)),
        mAs.map((aa) => sample(0.240 + Math.pow(Math.abs(aa) / mW, 2) * 0.006, aa, 0.0082))
      ];
      B.por(grade(mLine, true, false), 'dark', alvo, false);
    }

    buildHeadFeatures(maleHeadGroup, MALE_HEAD_TAB, maleSample, true);
    buildHeadFeatures(femaleHeadGroup, FEMALE_HEAD_TAB, femaleSample, false);

    // ===== CABELOS BASE SEPARADOS (masculino mais rente/quadrado + feminino original) =====
    const maleHairCap = new THREE.Group();
    const femaleHairCap = new THREE.Group();
    head.add(maleHairCap);
    head.add(femaleHairCap);

    function buildHairCap(alvo, sample, minVFn, sideOffset, topOffset) {
      function hPt(v, a, extra = 0) {
        const p = sample(v, a);
        const rH = Math.hypot(p[0], p[2] + 0.010) || 1e-4;
        const kPole = Math.min(1, (1 - v) * 8);
        const kHeight = Math.min(1, Math.max(0.35, (v - 0.32) * 2.1));
        const off = (sideOffset * kHeight) + extra;
        const dx = (p[0] / rH) * off * kPole;
        const dz = ((p[2] + 0.010) / rH) * off * kPole;
        const dy = v > 0.72 ? (topOffset + extra * 0.55) * ((v - 0.72) / 0.28) : 0;
        return [p[0] + dx, p[1] + dy, p[2] + dz];
      }
      const hSeg = 14, hRows = 6;
      const hExt = [];
      for (let i = 0; i <= hRows; i++) {
        const t = i / hRows;
        const anel = [];
        for (let k = 0; k <= hSeg; k++) {
          const a = (k / hSeg) * Math.PI * 2;
          const mv = minVFn(a);
          const v = mv + (1 - mv) * t;
          const vol = 0.003 * Math.sin(t * Math.PI);
          anel.push(hPt(v, a, vol));
        }
        hExt.push(anel);
      }
      B.por(grade(hExt, true, true), 'hair', alvo, false);

      const rimIn = [], rimOut = [];
      for (let k = 0; k <= hSeg; k++) {
        const a = (k / hSeg) * Math.PI * 2;
        const mv = minVFn(a);
        const pIn = sample(mv, a);
        rimIn.push([pIn[0] * 0.96, pIn[1], pIn[2] * 0.96]);
        rimOut.push(hPt(mv, a, 0.001));
      }
      B.por(grade([rimIn, rimOut], true, true), 'hair', alvo, false);
    }

    // Masculino: têmporas retas, costeletas finas, laterais mais baixas
    buildHairCap(maleHairCap, maleSample, (a) => {
      const ad = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      return curva([
        [0.00, 0.692],
        [0.62, 0.688],
        [0.86, 0.608],
        [1.10, 0.458],
        [1.24, 0.435],
        [1.40, 0.562],
        [1.82, 0.548],
        [2.16, 0.340],
        [2.56, 0.245],
        [3.15, 0.228]
      ], ad);
    }, 0.007, 0.009);

    // Feminino: contorno suave original
    buildHairCap(femaleHairCap, femaleSample, (a) => {
      const ad = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      return curva([
        [0.00, 0.676],
        [0.50, 0.672],
        [0.82, 0.608],
        [1.12, 0.455],
        [1.30, 0.425],
        [1.46, 0.568],
        [1.82, 0.556],
        [2.12, 0.340],
        [2.50, 0.220],
        [3.15, 0.200]
      ], ad);
    }, 0.012, 0.014);

    // Penteado 1: Curto (masculino estruturado sem "bola" + feminino suave)
    const hairShort = new THREE.Group();
    const maleShortStyle = new THREE.Group();
    const femaleShortStyle = new THREE.Group();
    hairShort.add(maleShortStyle);
    hairShort.add(femaleShortStyle);
    head.add(hairShort);

    // Topo masculino mais largo e baixo, com franja reta/levemente penteada
    B.por(tornoY([
      [0.086, 0.094, 0.194, -0.004],
      [0.089, 0.100, 0.214, -0.002],
      [0.076, 0.086, 0.242, -0.002],
      [0.036, 0.046, 0.254, -0.002]
    ], 12, true, false, true, (a, ca, sa, ri) => {
      const front = (ca > 0.35 && ri >= 1 && ri <= 2) ? 0.010 * ca : 0;
      const flatSide = (Math.abs(sa) > 0.6 && ri === 2) ? 0.004 : 0;
      return [flatSide, front, 0, (ca > 0.4 && ri === 1) ? 0.005 * ca : 0];
    }), 'hair', maleShortStyle, false);
    const cropFringe = escalaGeo(makeSuperBox(0.128, 0.030, 0.048, 8), 1.0, 1.0, 1.0);
    rotX(cropFringe, -0.18);
    rotY(cropFringe, 0.08);
    mover(cropFringe, 0.002, 0.205, 0.078);
    B.por(cropFringe, 'hair', maleShortStyle, false);

    // Curto feminino
    const femShortWave = escalaGeo(tubo([
      [-0.068, 0.194, 0.072],
      [-0.028, 0.208, 0.094],
      [ 0.022, 0.214, 0.092],
      [ 0.066, 0.198, 0.074]
    ], [0.020, 0.028, 0.030, 0.020], 7, true, true), 1.0, 0.80, 1.0);
    B.por(femShortWave, 'hair', femaleShortStyle, false);

    // Penteado 2: Topete (onda masculina varrida para trás)
    const hairQuiff = new THREE.Group();
    head.add(hairQuiff);
    const quiffGeo = escalaGeo(tubo([
      [0, 0.184,  0.092],
      [0, 0.228,  0.104],
      [0, 0.258,  0.064],
      [0, 0.264,  0.012],
      [0, 0.250, -0.042],
      [0, 0.226, -0.076]
    ], [0.026, 0.036, 0.042, 0.040, 0.032, 0.018], 8, true, true), 1.68, 0.94, 1.0);
    B.por(quiffGeo, 'hair', hairQuiff, false);

    // Penteado 3: Longo (cortina espessa nas costas + mechas laterais)
    const hairLongGroup = new THREE.Group();
    head.add(hairLongGroup);
    B.por(tornoY([
      [0.130, 0.036, -0.175, -0.128],
      [0.124, 0.052, -0.065, -0.108],
      [0.114, 0.068,  0.040, -0.080],
      [0.106, 0.082,  0.135, -0.044],
      [0.082, 0.076,  0.198, -0.028]
    ], 12, true, true, true, (a, ca, sa, ri) => {
      const wave = ri <= 1 ? Math.cos(a * 5) * 0.008 : 0;
      const hem = ri === 0 ? Math.cos(a * 4) * 0.010 : 0;
      return [wave, wave * 0.5, 0, hem];
    }), 'hair', hairLongGroup, false);

    [-1, 1].forEach((side) => {
      const lock = tubo([
        [side * 0.092,  0.155, 0.012],
        [side * 0.102,  0.085, 0.036],
        [side * 0.098,  0.005, 0.046],
        [side * 0.102, -0.070, 0.036],
        [side * 0.108, -0.135, 0.018]
      ], [0.026, 0.025, 0.022, 0.018, 0.008], 6, true, true);
      B.por(lock, 'hair', hairLongGroup, false);
    });

    // Penteado 4: Rabo de cavalo
    const hairPonytail = new THREE.Group();
    head.add(hairPonytail);
    const tiePony = rotX(anelFechado(0.028, 0.009, 10, 5), 0.35);
    mover(tiePony, 0, 0.145, -0.118);
    B.por(tiePony, 'dark', hairPonytail, false);
    B.por(tubo([
      [0,  0.145, -0.112],
      [0,  0.158, -0.162],
      [0,  0.100, -0.206],
      [0,  0.010, -0.214],
      [0, -0.072, -0.194]
    ], [0.024, 0.038, 0.038, 0.026, 0.010], 7, true, true), 'hair', hairPonytail, false);

    // Penteado 5: Coque
    const hairBun = new THREE.Group();
    head.add(hairBun);
    const tieBun = rotX(anelFechado(0.038, 0.009, 10, 5), 0.55);
    mover(tieBun, 0, 0.180, -0.102);
    B.por(tieBun, 'dark', hairBun, false);
    const bunGeo = tornoY([
      [0.012, 0.012, -0.048, 0],
      [0.048, 0.044, -0.028, 0],
      [0.058, 0.054,  0.000, 0],
      [0.046, 0.042,  0.028, 0],
      [0.012, 0.012,  0.048, 0]
    ], 10, true, true, true);
    mover(bunGeo, 0, 0.196, -0.140);
    B.por(bunGeo, 'hair', hairBun, false);

    // ===== BRAÇOS ARTICULADOS (filhos de torso, ombro contínuo + cotovelo dobrável) =====
    function makeArmParts(upperAlvo, forearmAlvo, side, isFem) {
      const k = isFem ? 0.84 : 1.0;
      const sx = k, sz = isFem ? 0.86 : 1.0;
      const slYBot = isFem ? -0.155 : -0.165;

      // Manga curta com cúpula de deltoide arredondada (encaixa liso dentro do tronco)
      B.por(tornoY([
        [0.060 * sx, 0.062 * sz, slYBot, 0.000],
        [0.066 * sx, 0.068 * sz, -0.095, 0.000],
        [0.070 * sx, 0.072 * sz, -0.020, 0.000],
        [0.068 * sx, 0.070 * sz,  0.022, 0.000],
        [0.056 * sx, 0.058 * sz,  0.050, 0.000],
        [0.032 * sx, 0.034 * sz,  0.066, 0.000],
        [0.008 * sx, 0.008 * sz,  0.072, 0.000]
      ], 12, true, false, true), 'shirt', upperAlvo, true);
      B.por(tornoY([
        [0.058 * sx, 0.060 * sz, slYBot, 0.000],
        [0.046 * sx, 0.048 * sz, slYBot + 0.010, 0.000]
      ], 10, false, false, false), 'inner', upperAlvo, false);

      // Braço superior até o pivô do cotovelo (y = -0.248) com ponta arredondada
      B.por(tornoY([
        [0.022 * sx, 0.024 * sz, -0.282, 0.000],
        [0.040 * sx, 0.042 * sz, -0.268, 0.000],
        [0.045 * sx, 0.047 * sz, -0.248, 0.000],
        [0.048 * sx, 0.050 * sz, -0.200, 0.000],
        [0.052 * sx, 0.054 * sz, slYBot + 0.022, 0.000]
      ], 10, true, true, true), 'skin', upperAlvo, true);

      // Antebraço (pivô no cotovelo y = 0; cúpula no topo fecha frestas ao dobrar!)
      B.por(tornoY([
        [0.030 * sx, 0.034 * sz, -0.228, 0.018],
        [0.034 * sx, 0.037 * sz, -0.168, 0.015],
        [0.045 * sx, 0.047 * sz, -0.068, 0.010],
        [0.046 * sx, 0.048 * sz, -0.006, 0.002],
        [0.042 * sx, 0.044 * sz,  0.022, 0.000]
      ], 10, true, true, true), 'skin', forearmAlvo, true);

      // Mão modelada + polegar
      const hand = escalaGeo(tornoY([
        [0.016 * sx, 0.030 * sz, -0.328, 0.018],
        [0.022 * sx, 0.042 * sz, -0.292, 0.020],
        [0.024 * sx, 0.042 * sz, -0.252, 0.019],
        [0.022 * sx, 0.032 * sz, -0.224, 0.018]
      ], 8, true, true, true), 1.0, 1.0, 1.0);
      mover(hand, -side * 0.004, 0, 0);
      B.por(hand, 'skin', forearmAlvo, false);

      const thumb = tubo([
        [-side * 0.012 * sx, -0.244, 0.042 * sz],
        [-side * 0.016 * sx, -0.276, 0.058 * sz],
        [-side * 0.010 * sx, -0.300, 0.060 * sz]
      ], [0.012 * k, 0.010 * k, 0.008 * k], 5, true, true);
      B.por(thumb, 'skin', forearmAlvo, false);

      // Relógio no pulso esquerdo (side < 0)
      if (side < 0) {
        const wY = isFem ? -0.194 : -0.198;
        B.por(tornoY([
          [0.036 * sx, 0.040 * sz, wY - 0.014, 0.016],
          [0.037 * sx, 0.041 * sz, wY + 0.014, 0.016]
        ], 10, true, false, false), 'dark', forearmAlvo, false);
        const bezel = rotZ(tornoY([
          [0.014, 0.018, -0.005, 0],
          [0.014, 0.018,  0.006, 0]
        ], 8, true, true, true), Math.PI / 2);
        mover(bezel, -0.038 * sx, wY, 0.016);
        B.por(bezel, 'metal', forearmAlvo, false);
        const dial = rotZ(tornoY([
          [0.010, 0.014, 0.005, 0],
          [0.010, 0.014, 0.008, 0]
        ], 8, true, false, true), Math.PI / 2);
        mover(dial, -0.038 * sx, wY, 0.016);
        B.por(dial, 'white', forearmAlvo, false);
      }
    }

    function makeArm(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.188, 0.415, -0.006);
      const maleUpper = new THREE.Group();
      const femaleUpper = new THREE.Group();
      pivot.add(maleUpper, femaleUpper);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.248, 0);
      pivot.add(elbow);

      const maleForearm = new THREE.Group();
      const femaleForearm = new THREE.Group();
      elbow.add(maleForearm, femaleForearm);

      makeArmParts(maleUpper, maleForearm, side, false);
      makeArmParts(femaleUpper, femaleForearm, side, true);
      torso.add(pivot);
      return { pivot, elbow, maleUpper, femaleUpper, maleForearm, femaleForearm };
    }

    const armLObj = makeArm(-1);
    const armRObj = makeArm(1);

    // ===== PERNAS ARTICULADAS E TÊNIS (sola exatamente em y = 0.00) =====
    function buildShoe(alvo, sX, sY, sZ) {
      const shoeRing = (y, wHeel, wBall, zBack, zFront, pinch = 0) => {
        const seg = 10, l = [];
        for (let k = 0; k <= seg; k++) {
          const a = (k / seg) * Math.PI * 2;
          const sa = Math.sin(a), ca = Math.cos(a);
          const t = (ca + 1) * 0.5;
          const hw = (wHeel + (wBall - wHeel) * Math.sin(Math.pow(t, 0.72) * Math.PI * 0.78)) * sX;
          const zm = (zBack + zFront) * 0.5;
          const zr = (zFront - zBack) * 0.5;
          const z = (zm + zr * ca) * sZ;
          const x = hw * sa * (ca > 0.65 ? (1 - pinch * (ca - 0.65) * 2.1) : 1);
          l.push([x, -0.49 + (y + 0.49) * sY, z]);
        }
        return l;
      };
      B.por(loftFechado([
        shoeRing(-0.490, 0.044, 0.056, -0.072, 0.172, 0.36),
        shoeRing(-0.464, 0.046, 0.058, -0.074, 0.176, 0.38)
      ], true, true, true), 'white', alvo, false);
      B.por(loftFechado([
        shoeRing(-0.465, 0.044, 0.055, -0.068, 0.170, 0.40),
        shoeRing(-0.440, 0.045, 0.054, -0.068, 0.158, 0.44),
        shoeRing(-0.415, 0.044, 0.048, -0.064, 0.088, 0.32),
        shoeRing(-0.388, 0.044, 0.046, -0.056, 0.050, 0.18)
      ], true, false, true), 'shoe', alvo, true);
      B.por(mover(makeSuperBox(0.056 * sX, 0.014 * sY, 0.064 * sZ, 6), 0, -0.49 + 0.095 * sY, 0.025 * sZ), 'dark', alvo, false);
      [-0.01, 0.016].forEach((dz) => {
        B.por(mover(makeSuperBox(0.046 * sX, 0.008 * sY, 0.010 * sZ, 6), 0, -0.49 + 0.076 * sY + (-dz) * 0.25, (0.068 + dz) * sZ), 'white', alvo, false);
      });
    }

    function makeLeg(side) {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(side * 0.095, 0.86, 0);

      const malePantsUp = new THREE.Group();
      const femPantsUp = new THREE.Group();
      const maleSkinUp = new THREE.Group();
      const femSkinUp = new THREE.Group();
      hipPivot.add(malePantsUp, femPantsUp, maleSkinUp, femSkinUp);

      B.por(tornoY([
        [0.062, 0.064, -0.405, 0.000],
        [0.070, 0.074, -0.295, 0.004],
        [0.079, 0.083, -0.175, 0.006],
        [0.086, 0.090, -0.045, 0.002],
        [0.084, 0.088,  0.048, -0.004]
      ], 10, true, true, true), 'pants', malePantsUp, true);
      B.por(mover(makeSuperBox(0.022, 0.125, 0.092, 8), side * 0.081, -0.20, 0.004), 'pants', malePantsUp, false);
      B.por(mover(makeSuperBox(0.026, 0.028, 0.096, 8), side * 0.082, -0.145, 0.004), 'pants', malePantsUp, false);

      B.por(tornoY([
        [0.058, 0.062, -0.405, 0.000],
        [0.067, 0.072, -0.285, 0.004],
        [0.080, 0.086, -0.155, 0.006],
        [0.092, 0.096, -0.030, 0.000],
        [0.088, 0.092,  0.048, -0.004]
      ], 10, true, true, true), 'pants', femPantsUp, true);
      B.por(mover(makeSuperBox(0.018, 0.112, 0.084, 8), side * 0.079, -0.195, 0.004), 'pants', femPantsUp, false);
      B.por(mover(makeSuperBox(0.022, 0.024, 0.088, 8), side * 0.080, -0.144, 0.004), 'pants', femPantsUp, false);

      B.por(tornoY([
        [0.054, 0.056, -0.405, 0.000],
        [0.064, 0.067, -0.260, 0.004],
        [0.066, 0.069, -0.115, 0.002],
        [0.048, 0.050,  0.012, -0.004]
      ], 10, true, true, true), 'skin', maleSkinUp, true);

      B.por(tornoY([
        [0.052, 0.055, -0.405, 0.000],
        [0.066, 0.070, -0.220, 0.004],
        [0.062, 0.066, -0.105, 0.002],
        [0.046, 0.048,  0.012, -0.004]
      ], 10, true, true, true), 'skin', femSkinUp, true);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.37, 0);
      hipPivot.add(kneePivot);

      const malePantsLow = new THREE.Group();
      const femPantsLow = new THREE.Group();
      const maleSkinLow = new THREE.Group();
      const femSkinLow = new THREE.Group();
      const maleShoe = new THREE.Group();
      const femShoe = new THREE.Group();
      kneePivot.add(malePantsLow, femPantsLow, maleSkinLow, femSkinLow, maleShoe, femShoe);

      B.por(tornoY([
        [0.059, 0.062, -0.402,  0.000],
        [0.064, 0.068, -0.245, -0.006],
        [0.069, 0.073, -0.105, -0.009],
        [0.064, 0.066,  0.036,  0.000]
      ], 10, true, true, true), 'pants', malePantsLow, true);
      B.por(tornoY([
        [0.055, 0.058, -0.402, 0.000],
        [0.059, 0.062, -0.388, 0.000]
      ], 10, false, false, false), 'inner', malePantsLow, false);

      B.por(tornoY([
        [0.054, 0.057, -0.402,  0.000],
        [0.059, 0.063, -0.245, -0.006],
        [0.066, 0.070, -0.100, -0.010],
        [0.060, 0.063,  0.036,  0.000]
      ], 10, true, true, true), 'pants', femPantsLow, true);
      B.por(tornoY([
        [0.050, 0.053, -0.402, 0.000],
        [0.054, 0.057, -0.388, 0.000]
      ], 10, false, false, false), 'inner', femPantsLow, false);

      B.por(tornoY([
        [0.038, 0.042, -0.375,  0.000],
        [0.047, 0.052, -0.230, -0.006],
        [0.058, 0.064, -0.095, -0.012],
        [0.054, 0.057,  0.036,  0.000]
      ], 10, true, false, true), 'skin', maleSkinLow, true);
      B.por(tornoY([
        [0.039, 0.043, -0.425, 0.000],
        [0.042, 0.046, -0.362, 0.000]
      ], 10, true, false, true), 'white', maleSkinLow, false);

      B.por(tornoY([
        [0.035, 0.039, -0.375,  0.000],
        [0.045, 0.050, -0.225, -0.007],
        [0.056, 0.062, -0.092, -0.013],
        [0.051, 0.054,  0.036,  0.000]
      ], 10, true, false, true), 'skin', femSkinLow, true);
      B.por(tornoY([
        [0.036, 0.040, -0.425, 0.000],
        [0.039, 0.043, -0.362, 0.000]
      ], 10, true, false, true), 'white', femSkinLow, false);

      buildShoe(maleShoe, 1.0, 1.0, 1.0);
      buildShoe(femShoe, 0.90, 0.94, 0.92);

      root.add(hipPivot);
      return {
        hip: hipPivot,
        knee: kneePivot,
        malePantsUp, femPantsUp, maleSkinUp, femSkinUp,
        malePantsLow, femPantsLow, maleSkinLow, femSkinLow,
        maleShoe, femShoe
      };
    }

    const legLObj = makeLeg(-1);
    const legRObj = makeLeg(1);

    B.finalizar();

    // Postura natural relaxada inicial (já aparece pronta no preview)
    armLObj.pivot.rotation.z = -0.06;
    armRObj.pivot.rotation.z =  0.06;
    armLObj.elbow.rotation.x = -0.14;
    armRObj.elbow.rotation.x = -0.14;

    root.userData = {
      hips,
      torso,
      head,
      armL: armLObj.pivot,
      armR: armRObj.pivot,
      elbowL: armLObj.elbow,
      elbowR: armRObj.elbow,
      legL: legLObj.hip,
      legR: legRObj.hip,
      kneeL: legLObj.knee,
      kneeR: legRObj.knee,
      hairShort,
      hairQuiff,
      hairLongGroup,
      hairPonytail,
      hairBun,
      dressSkirt,
      variants: {
        malePantsHips, femalePantsHips,
        maleDress, femaleDress,
        maleTorso, femaleTorso,
        maleHeadGroup, femaleHeadGroup,
        maleHairCap, femaleHairCap,
        maleShortStyle, femaleShortStyle,
        armLObj, armRObj,
        legLObj, legRObj
      },
      mats: { skinMat, hairMat, shirtMat, pantsMat, shoeMat, lipMat }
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
    const isDress = (outfit === 'dress');

    const safeHex = (v, fb) => (isFinite(Number(v)) ? Number(v) : fb);
    const skinHex = safeHex(c.skin, DEFAULT_CONFIG.skin);

    m.skinMat.color.setHex(skinHex);
    m.hairMat.color.setHex(safeHex(c.hair, DEFAULT_CONFIG.hair));
    m.shirtMat.color.setHex(safeHex(c.shirt, DEFAULT_CONFIG.shirt));
    m.pantsMat.color.setHex(safeHex(c.pants, DEFAULT_CONFIG.pants));
    m.shoeMat.color.setHex(safeHex(c.shoes, DEFAULT_CONFIG.shoes));

    if (m.lipMat) {
      const sr = ((skinHex >> 16) & 255) / 255;
      const sg = ((skinHex >> 8) & 255) / 255;
      const sb = (skinHex & 255) / 255;
      if (isFemale) {
        m.lipMat.color.setRGB(Math.min(1, sr * 0.78 + 0.14), sg * 0.42 + 0.05, sb * 0.48 + 0.06);
      } else {
        m.lipMat.color.setRGB(sr * 0.78, sg * 0.60, sb * 0.56);
      }
    }

    if (u.torso) u.torso.scale.set(1, 1, 1);
    if (u.hips) u.hips.scale.set(1, 1, 1);
    if (u.head) {
      u.head.position.y = isFemale ? 0.520 : 0.525;
      u.head.scale.set(isFemale ? 0.95 : 1, isFemale ? 0.96 : 1, isFemale ? 0.95 : 1);
    }

    const v = u.variants;
    if (v) {
      v.maleTorso.visible = !isFemale;
      v.femaleTorso.visible = isFemale;
      v.maleHeadGroup.visible = !isFemale;
      v.femaleHeadGroup.visible = isFemale;
      v.maleHairCap.visible = !isFemale;
      v.femaleHairCap.visible = isFemale;
      v.maleShortStyle.visible = !isFemale;
      v.femaleShortStyle.visible = isFemale;

      v.malePantsHips.visible = (!isFemale && !isDress);
      v.femalePantsHips.visible = (isFemale && !isDress);
      v.maleDress.visible = (!isFemale && isDress);
      v.femaleDress.visible = (isFemale && isDress);

      v.armLObj.maleUpper.visible = !isFemale;
      v.armLObj.femaleUpper.visible = isFemale;
      v.armLObj.maleForearm.visible = !isFemale;
      v.armLObj.femaleForearm.visible = isFemale;
      v.armRObj.maleUpper.visible = !isFemale;
      v.armRObj.femaleUpper.visible = isFemale;
      v.armRObj.maleForearm.visible = !isFemale;
      v.armRObj.femaleForearm.visible = isFemale;
      v.armLObj.pivot.position.x = isFemale ? -0.162 : -0.188;
      v.armRObj.pivot.position.x = isFemale ?  0.162 :  0.188;

      [v.legLObj, v.legRObj].forEach((lg) => {
        lg.malePantsUp.visible = (!isFemale && !isDress);
        lg.femPantsUp.visible = (isFemale && !isDress);
        lg.maleSkinUp.visible = (!isFemale && isDress);
        lg.femSkinUp.visible = (isFemale && isDress);
        lg.malePantsLow.visible = (!isFemale && !isDress);
        lg.femPantsLow.visible = (isFemale && !isDress);
        lg.maleSkinLow.visible = (!isFemale && isDress);
        lg.femSkinLow.visible = (isFemale && isDress);
        lg.maleShoe.visible = !isFemale;
        lg.femShoe.visible = isFemale;
      });
    }

    if (u.hairShort) u.hairShort.visible = (style === 'short');
    if (u.hairQuiff) u.hairQuiff.visible = (style === 'quiff');
    if (u.hairLongGroup) u.hairLongGroup.visible = (style === 'long');
    if (u.hairPonytail) u.hairPonytail.visible = (style === 'ponytail');
    if (u.hairBun) u.hairBun.visible = (style === 'bun');
    if (u.dressSkirt) u.dressSkirt.visible = isDress;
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

  let _ikCache = null;
  let _cachedSteerPivot = null;
  let _cachedSteerParent = null;

  function getMotoIkCache() {
    if (!_ikCache) {
      _ikCache = {
        target: new THREE.Vector3(),
        toTarget: new THREE.Vector3(),
        handLocal: new THREE.Vector3(),
        u1: new THREE.Vector3(),
        u2: new THREE.Vector3(),
        u3: new THREE.Vector3(),
        w1: new THREE.Vector3(),
        w2: new THREE.Vector3(),
        w3: new THREE.Vector3(),
        p1: new THREE.Vector3(0, 0, -1),
        pole: new THREE.Vector3(),
        mLocal: new THREE.Matrix4(),
        mWorld: new THREE.Matrix4(),
        mRot: new THREE.Matrix4(),
        mChar: new THREE.Matrix4(),
        mCharInv: new THREE.Matrix4()
      };
    }
    return _ikCache;
  }

  function solveMotoArmIK(pivot, elbow, side, gxMoto, gyMoto, gzMoto) {
    if (!pivot) return;
    const c = getMotoIkCache();
    c.target.set(gxMoto, gyMoto, gzMoto).applyMatrix4(c.mCharInv);
    c.toTarget.subVectors(c.target, pivot.position);

    const dRaw = c.toTarget.length();
    if (dRaw < 0.001) return;

    const L1 = 0.248;
    const v2x = -side * 0.004;
    const v2y = -0.278;
    const v2z = 0.020;
    const L2 = Math.hypot(v2y, v2z);
    const phi0 = Math.atan2(v2z, -v2y);

    const d = Math.max(Math.abs(L2 - L1) + 0.015, Math.min(L1 + L2 - 0.004, dRaw));
    const cosPsi = Math.max(-1, Math.min(1, (d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2)));
    const psi = Math.acos(cosPsi);
    const elbowX = -Math.max(0, psi - phi0);
    if (elbow) elbow.rotation.set(elbowX, 0, 0);

    const sinE = Math.sin(elbowX);
    const cosE = Math.cos(elbowX);
    c.handLocal.set(v2x, -L1 + (v2y * cosE - v2z * sinE), v2y * sinE + v2z * cosE);

    c.u1.copy(c.handLocal).normalize();
    c.u2.copy(c.p1).addScaledVector(c.u1, -c.p1.dot(c.u1));
    if (c.u2.lengthSq() < 1e-6) c.u2.set(0, 1, 0);
    c.u2.normalize();
    c.u3.crossVectors(c.u1, c.u2).normalize();

    c.w1.copy(c.toTarget).divideScalar(dRaw);
    c.pole.set(side * 0.62, -0.78, -0.25).normalize();
    c.w2.copy(c.pole).addScaledVector(c.w1, -c.pole.dot(c.w1));
    if (c.w2.lengthSq() < 1e-6) c.w2.set(side, 0, 0);
    c.w2.normalize();
    c.w3.crossVectors(c.w1, c.w2).normalize();

    c.mLocal.makeBasis(c.u1, c.u2, c.u3).transpose();
    c.mWorld.makeBasis(c.w1, c.w2, c.w3);
    c.mRot.multiplyMatrices(c.mWorld, c.mLocal);
    pivot.quaternion.setFromRotationMatrix(c.mRot);
  }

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
      // Quadril apoiado no banco (sem afundar no assoalho)
      mesh.position.set(0.38, -0.03, -0.05);
      mesh.rotation.set(0, 0, 0);
      u.torso.rotation.order = 'XYZ';
      u.torso.rotation.set(0.08, 0, 0);
      u.head.rotation.set(-0.05, 0, 0);
      // Coxas quase horizontais no banco e joelhos flexionados sobre o assoalho/pedais
      u.legL.rotation.x = -1.52;
      u.legR.rotation.x = -1.52;
      u.legL.rotation.z = 0;
      u.legR.rotation.z = 0;
      if (u.kneeL) u.kneeL.rotation.x = 0.88;
      if (u.kneeR) u.kneeR.rotation.x = 0.88;
      // Braços com cotovelos dobrados alcançando o volante
      u.armL.rotation.set(-0.84, 0, -0.06);
      u.armR.rotation.set(-0.84, 0,  0.06);
      if (u.elbowL) u.elbowL.rotation.set(-0.66, 0, 0);
      if (u.elbowR) u.elbowR.rotation.set(-0.66, 0, 0);
      return;
    }

    if (isRidingMoto && G.motoGroup) {
      mesh.visible = (G.camMode !== 0);
      if (mesh.parent !== G.motoGroup) G.motoGroup.add(mesh);
      mesh.scale.set(0.84, 0.84, 0.84);
      mesh.position.set(0, 0.15, -0.48);
      const steerVal = G.motoSteer || 0;
      const steerTurn = steerVal * 0.25;
      mesh.rotation.set(0.46, steerTurn, 0);
      const torsoLeanX = 0.14 + Math.abs(steerVal) * 0.15;
      const torsoYawY = steerVal * 0.32;
      u.torso.rotation.order = 'YXZ';
      u.torso.rotation.set(torsoLeanX, torsoYawY, 0);
      u.head.rotation.set(-0.42 - torsoLeanX, -torsoYawY * 0.6, 0);
      const motoKmh = Math.abs(G.motoSpeed || 0) * 3.6;
      const legAlpha = Math.min(1, dt * 8.0);
      let targetLegRX = -1.54;
      let targetKneeRX = 1.66;
      let targetLegRZ = 0.16;
      if (motoKmh < 1.2) {
        targetLegRX = -0.46;
        targetKneeRX = 0.02;
        targetLegRZ = 0.24;
      } else if (motoKmh < 4.5) {
        targetLegRX = -0.78;
        targetKneeRX = 1.02;
        targetLegRZ = 0.22;
      }
      u.legR.rotation.x += (targetLegRX - u.legR.rotation.x) * legAlpha;
      u.legR.rotation.z += (targetLegRZ - u.legR.rotation.z) * legAlpha;
      if (u.kneeR) u.kneeR.rotation.x += (targetKneeRX - u.kneeR.rotation.x) * legAlpha;
      u.legL.rotation.x = -1.54;
      u.legL.rotation.z = -0.16;
      if (u.kneeL) u.kneeL.rotation.x = 1.66;

      // IK em tempo real: alinha as duas palmas exatamente sobre as manoplas da Motoca 99
      if (_cachedSteerParent !== G.motoGroup) {
        _cachedSteerParent = G.motoGroup;
        _cachedSteerPivot = G.motoGroup.getObjectByName('motoca_steer_pivot') || null;
      }
      const steerAng = _cachedSteerPivot ? _cachedSteerPivot.rotation.y : (steerVal * 0.55);
      const cosS = Math.cos(steerAng);
      const sinS = Math.sin(steerAng);
      const gripZLocal = -0.012;
      const gripY = 1.002;
      const gripHalfSpan = 0.29;

      const cIk = getMotoIkCache();
      mesh.updateMatrix();
      u.torso.updateMatrix();
      cIk.mChar.multiplyMatrices(mesh.matrix, u.torso.matrix);
      cIk.mCharInv.copy(cIk.mChar).invert();

      // armL fica em -X (manopla direita da moto) e armR fica em +X (manopla esquerda)
      solveMotoArmIK(
        u.armL, u.elbowL, -1,
        (-gripHalfSpan) * cosS + gripZLocal * sinS,
        gripY,
        0.43 - (-gripHalfSpan) * sinS + gripZLocal * cosS
      );
      solveMotoArmIK(
        u.armR, u.elbowR, 1,
        gripHalfSpan * cosS + gripZLocal * sinS,
        gripY,
        0.43 - gripHalfSpan * sinS + gripZLocal * cosS
      );
      return;
    }

    // A pé: volta para a cena global
    if (mesh.parent !== G.scene) G.scene.add(mesh);
    mesh.scale.set(0.82, 0.82, 0.82);
    mesh.visible = !!G.thirdPerson;
    mesh.rotation.x = 0;
    u.torso.rotation.order = 'XYZ';
    u.torso.rotation.y = 0;
    u.torso.rotation.z = 0;
    u.head.rotation.set(0, 0, 0);
    u.armL.rotation.y = 0;
    u.armR.rotation.y = 0;
    if (u.elbowL) { u.elbowL.rotation.y = 0; u.elbowL.rotation.z = 0; }
    if (u.elbowR) { u.elbowR.rotation.y = 0; u.elbowR.rotation.z = 0; }
    if (u.kneeL) u.kneeL.rotation.x = 0;
    if (u.kneeR) u.kneeR.rotation.x = 0;

    if (G.player) {
      // Altura dos olhos em player.js é groundY + 1.62 (antes estava subtraindo 1.68 e enterrando as solas)
      const groundY = (G.player.y || 1.62) - 1.62;
      mesh.position.set(G.player.x || 0, groundY, G.player.z || 0);
      mesh.rotation.set(0, (G.player.yaw || 0) + Math.PI, 0);
    }

    const joyMag = Math.hypot((G.input && G.input.joyX) || 0, (G.input && G.input.joyY) || 0);
    const isRunning = !!(G.input && G.input.run);
    if (joyMag > 0.12) {
      walkPhase += dt * (isRunning ? 13.0 : 8.2) * Math.min(1.2, joyMag);
      const amp = isRunning ? 0.85 : 0.52;
      const kneeAmp = isRunning ? 0.95 : 0.58;
      const sinP = Math.sin(walkPhase);
      u.torso.rotation.x = isRunning ? 0.08 : 0.02;
      u.legL.rotation.x = sinP * amp;
      u.legR.rotation.x = -sinP * amp;
      u.legL.rotation.z *= 0.75;
      u.legR.rotation.z *= 0.75;
      if (u.kneeL) u.kneeL.rotation.x = Math.max(0, -sinP) * kneeAmp;
      if (u.kneeR) u.kneeR.rotation.x = Math.max(0, sinP) * kneeAmp;
      u.armL.rotation.x = -sinP * amp * 0.85;
      u.armR.rotation.x = sinP * amp * 0.85;
      u.armL.rotation.z = -0.06;
      u.armR.rotation.z =  0.06;
      const baseBend = isRunning ? 0.88 : 0.24;
      const bendDyn = isRunning ? 0.36 : 0.26;
      if (u.elbowL) u.elbowL.rotation.x = -(baseBend + Math.max(0, sinP) * bendDyn);
      if (u.elbowR) u.elbowR.rotation.x = -(baseBend + Math.max(0, -sinP) * bendDyn);
    } else {
      u.torso.rotation.x *= 0.80;
      u.legL.rotation.x *= 0.82;
      u.legR.rotation.x *= 0.82;
      u.legL.rotation.z *= 0.75;
      u.legR.rotation.z *= 0.75;
      if (u.kneeL) u.kneeL.rotation.x *= 0.75;
      if (u.kneeR) u.kneeR.rotation.x *= 0.75;
      u.armL.rotation.x *= 0.82;
      u.armR.rotation.x *= 0.82;
      u.armL.rotation.z = -0.06;
      u.armR.rotation.z =  0.06;
      if (u.elbowL) u.elbowL.rotation.x += (-0.14 - u.elbowL.rotation.x) * 0.20;
      if (u.elbowR) u.elbowR.rotation.x += (-0.14 - u.elbowR.rotation.x) * 0.20;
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
