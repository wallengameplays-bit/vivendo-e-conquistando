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
    m.castShadow = m.receiveShadow = true;
    pai.add(m);
    return m;
  }
  const caixa = (l, a, c, mat, px, py, pz, pai) => malha(new THREE.BoxGeometry(l, a, c), mat, px, py, pz, pai);
  function cil(r, alt, mat, px, py, pz, eixo, pai, lados = 12) {
    const m = malha(new THREE.CylinderGeometry(r, r, alt, lados), mat, px, py, pz, pai);
    if (eixo === 'x') m.rotation.z =
