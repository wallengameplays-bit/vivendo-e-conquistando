window.GameMoto = (function () {
  const G = window.Game;
  let dashState = null;

  function ensureState() {
    if (!G) return;
    if (typeof G.motoFuel !== 'number') G.motoFuel = 100;
    if (typeof G.motoOdometer !== 'number') G.motoOdometer = 0;
    if (typeof G.motoWheelieAngle !== 'number') G.motoWheelieAngle = 0;
    if (typeof G.motoWheelieHold !== 'number') G.motoWheelieHold = 0;
    if (typeof G.motoRpm !== 'number') G.motoRpm = 1150;
  }

  // ==================== PAINEL ANALÓGICO ESTILO TITAN 99 NO GUIDÃO ====================
  function ensureTitanDashboard() {
    if (!G || !G.motoGroup || typeof THREE === 'undefined') return;
    if (dashState && dashState.parent === G.motoGroup) return;

    const existing = G.motoGroup.getObjectByName('titan99_dashboard');
    if (existing) G.motoGroup.remove(existing);

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;

    const dashGroup = new THREE.Group();
    dashGroup.name = 'titan99_dashboard';
    // Posicionado logo à frente da mesa superior do guidão, virado para o piloto
    dashGroup.position.set(0, 1.03, 0.34);
    dashGroup.rotation.x = -0.62;
    dashGroup.rotation.y = Math.PI;

    // Carcaça preta fosca estilo CG Titan 99
    const housingMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.125, 0.045), housingMat);
    dashGroup.add(housing);

    // Moldura cromada/cinza ao redor do visor
    const bezelMat = new THREE.MeshLambertMaterial({ color: 0x374151 });
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.228, 0.114, 0.008), bezelMat);
    bezel.position.z = 0.023;
    dashGroup.add(bezel);

    // Visor iluminado com velocímetro, odômetro e combustível
    const faceMat = new THREE.MeshBasicMaterial({ map: texture });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.216, 0.104), faceMat);
    face.position.z = 0.028;
    dashGroup.add(face);

    G.motoGroup.add(dashGroup);
    dashState = {
      parent: G.motoGroup,
      group: dashGroup,
      canvas,
      ctx,
      texture,
      lastDraw: 0
    };
  }

  function drawTitanDashboard(speedKmh, fuelPct, odoKm, isNeutral) {
    if (!dashState) return;
    const now = performance.now();
    if (now - dashState.lastDraw < 65) return;
    dashState.lastDraw = now;

    const { ctx, canvas, texture } = dashState;
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    // Fundo escuro painel Titan 99
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, w, h);

    // --- MOSTRADOR ESQUERDO: VELOCÍMETRO (0 a 140 km/h) ---
    const cx1 = 155;
    const cy1 = 132;
    const r1 = 104;

    ctx.beginPath();
    ctx.arc(cx1, cy1, r1, 0, Math.PI * 2);
    ctx.fillStyle = '#111827';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#64748b';
    ctx.stroke();

    // Escala de velocidade (135° até 405°)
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
      ctx.strokeStyle = v >= 100 ? '#ef4444' : '#f8fafc';
      ctx.stroke();

      const tx = cx1 + Math.cos(ang) * (r1 - 28);
      const ty = cy1 + Math.sin(ang) * (r1 - 28);
      ctx.fillStyle = v >= 100 ? '#fca5a5' : '#f8fafc';
      ctx.fillText(String(v), tx, ty);
    }

    // Marcação HONDA / TITAN 99 e Odômetro mecânico dentro do velocímetro
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('TITAN 99', cx1, cy1 - 34);
    ctx.fillText('km/h', cx1, cy1 + 58);

    // Caixinha do Odômetro total (0000.0)
    const odoStr = Math.min(9999.9, Math.max(0, odoKm)).toFixed(1).padStart(6, '0');
    ctx.fillStyle = '#020617';
    ctx.fillRect(cx1 - 44, cy1 + 18, 88, 22);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx1 - 44, cy1 + 18, 88, 22);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(odoStr, cx1, cy1 + 30);

    // Ponteiro laranja do velocímetro
    const clampedSpd = Math.min(140, Math.max(0, speedKmh));
    const needleAng = startAng + (clampedSpd / 140) * (endAng - startAng);
    ctx.beginPath();
    ctx.moveTo(cx1 - Math.cos(needleAng) * 14, cy1 - Math.sin(needleAng) * 14);
    ctx.lineTo(cx1 + Math.cos(needleAng) * (r1 - 14), cy1 + Math.sin(needleAng) * (r1 - 14));
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f97316';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx1, cy1, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#334155';
    ctx.fill();

    // --- MOSTRADOR DIREITO: COMBUSTÍVEL + LUZES ESPIA (N / FAROL) ---
    const cx2 = 375;
    const cy2 = 152;
    const r2 = 76;

    ctx.beginPath();
    ctx.arc(cx2, cy2, r2, 0, Math.PI * 2);
    ctx.fillStyle = '#111827';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#64748b';
    ctx.stroke();

    // Arco E -> F
    const fStart = Math.PI * 1.15;
    const fEnd = Math.PI * 1.85;
    ctx.beginPath();
    ctx.arc(cx2, cy2, r2 - 14, fStart, fEnd);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();

    // Reserva em vermelho
    ctx.beginPath();
    ctx.arc(cx2, cy2, r2 - 14, fStart, fStart + (fEnd - fStart) * 0.22);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ef4444';
    ctx.stroke();

    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = '#ef4444';
    ctx.fillText('E', cx2 - 44, cy2 - 14);
    ctx.fillStyle = '#4ade80';
    ctx.fillText('F', cx2 + 44, cy2 - 14);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('⛽ ' + Math.round(fuelPct) + '%', cx2, cy2 + 28);

    // Ponteiro de combustível
    const fuelNorm = Math.min(1, Math.max(0, fuelPct / 100));
    const fAng = fStart + fuelNorm * (fEnd - fStart);
    ctx.beginPath();
    ctx.moveTo(cx2, cy2 + 6);
    ctx.lineTo(cx2 + Math.cos(fAng) * (r2 - 16), cy2 + Math.sin(fAng) * (r2 - 16));
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#f97316';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx2, cy2 + 6, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#334155';
    ctx.fill();

    // Luzes espia superiores (Neutro Verde e Farol Azul)
    ctx.fillStyle = isNeutral ? '#22c55e' : '#14532d';
    ctx.fillRect(318, 22, 46, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('N', 341, 38);

    ctx.fillStyle = '#2563eb';
    ctx.fillRect(384, 22, 46, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('≡D', 407, 38);

    texture.needsUpdate = true;
  }

  function update(dt) {
    if (!G || !G.motoGroup) return;
    ensureState();
    ensureTitanDashboard();

    const ridingMoto = G.mode === 'drive' && G.activeVehicle === 'moto';
    const speedKmh = Math.abs(G.motoSpeed || 0) * 3.6;

    // Atualiza painel 3D da Titan 99 no guidão
    drawTitanDashboard(speedKmh, G.motoFuel, G.motoOdometer, Math.abs(G.motoSpeed || 0) < 0.25);

    if (!ridingMoto) {
      G.motoWheelieHold = 0;
      return;
    }

    // Odômetro e combustível próprios da Motoca 99
    const distMeters = Math.abs(G.motoSpeed || 0) * dt;
    if (distMeters > 0) {
      G.motoOdometer += distMeters / 1000;
      if (G.motoFuel > 0) {
        G.motoFuel = Math.max(0, G.motoFuel - (distMeters / 1000) * 0.65);
      }
    }

    // Botão GRAU some automaticamente acima de 80 km/h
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

    const speedKmh = Math.round(Math.abs(G.motoSpeed || 0) * 3.6);
    if (speedEl) speedEl.textContent = speedKmh + ' km/h';
    if (gearEl) gearEl.textContent = 'M';
    if (rpmEl) rpmEl.textContent = Math.round(G.motoRpm || (1150 + speedKmh * 65)) + ' RPM';

    // Na moto mostra APENAS Combustível e Odômetro próprios da Motoca 99
    if (fuelEl) {
      if (fuelEl.parentElement) fuelEl.parentElement.classList.remove('hidden');
      fuelEl.textContent = Math.round(G.motoFuel) + '%';
    }
    if (odoEl) {
      if (odoEl.parentElement) odoEl.parentElement.classList.remove('hidden');
      odoEl.textContent = (G.motoOdometer || 0).toFixed(1) + ' km';
    }
    [tempEl, oilEl, battEl].forEach((el) => {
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
    update,
    syncTelemetry,
    restoreCarTelemetry
  };
})();
