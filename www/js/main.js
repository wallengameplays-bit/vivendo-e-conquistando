(function () {
  const G = window.Game;
  let renderer, raycaster;
  let lastTime = performance.now();
  let lastHudSync = 0;
  let lastTapTime = 0;
  let menuOrbitAngle = 0.65;

  if (typeof G.money !== 'number') G.money = 3000;
  if (typeof G.carColor !== 'number') G.carColor = 0x22c55e;
  if (!G.gear) G.gear = 'N';
  if (typeof G.devGpsEnabled !== 'boolean') G.devGpsEnabled = false;
  if (typeof G.mirrorsEnabled !== 'boolean') G.mirrorsEnabled = true;
  if (typeof G.motoHeadlights !== 'boolean') G.motoHeadlights = false;
  if (typeof G.highBeams !== 'boolean') G.highBeams = false;
  if (typeof G.gameDay !== 'number') G.gameDay = 1;
  if (typeof G.gameMonth !== 'number') G.gameMonth = 1;
  if (typeof G.gameSeason !== 'number') G.gameSeason = 0;
  if (typeof G.sleep !== 'number') G.sleep = 0;
  if (typeof G.sleepDangerTimer !== 'number') G.sleepDangerTimer = 0;
  if (typeof G.stimulantTolerance !== 'number') G.stimulantTolerance = 0;
  if (typeof G.stimulantLastDay !== 'number') G.stimulantLastDay = 1;
  if (typeof G.hasAlarmClock !== 'boolean') G.hasAlarmClock = false;
  if (typeof G.alarmHour !== 'number') G.alarmHour = 7;
  if (typeof G.isSleeping !== 'boolean') G.isSleeping = false;
  if (typeof G.hunger !== 'number') G.hunger = 0;
  if (typeof G.hungerDangerTimer !== 'number') G.hungerDangerTimer = 0;
  if (typeof G.fridgePlugged !== 'boolean') G.fridgePlugged = true;
  if (typeof G.fridgeSpoiled !== 'boolean') G.fridgeSpoiled = false;
  if (typeof G.fridgeUnpluggedSinceTotalHours === 'undefined') G.fridgeUnpluggedSinceTotalHours = null;
  if (typeof G.isDead !== 'boolean') G.isDead = false;
  if (typeof G.thirst !== 'number') G.thirst = 0;
  if (typeof G.urine !== 'number') G.urine = 0;
  if (typeof G.lastHungerTotalHours !== 'number') {
    G.lastHungerTotalHours = ((G.gameDay || 1) - 1) * 24 + (typeof G.gameHour === 'number' ? G.gameHour : 8);
  }
  if (!G.fridgeStock) {
    G.fridgeStock = {
      burger: 2,
      hotdog: 2,
      mealPlate: 3
    };
  }

  // ==================== SISTEMA PRÉ-CONFIGURADO DE ENERGIA (kWh / CONTA DE LUZ) ====================
  if (typeof G.energyKwh !== 'number') G.energyKwh = 0;
  if (typeof G.energyRatePerKwh !== 'number') G.energyRatePerKwh = 0.85; // R$ por kWh
  if (typeof G.activePowerWatts !== 'number') G.activePowerWatts = 0;

  window.getTotalActiveWatts = function () {
    let total = 0;
    const lamps = window.BED_LAMP_GROUPS || [];
    for (let i = 0; i < lamps.length; i++) {
      if (lamps[i].on) total += (lamps[i].powerWatts || 25);
    }
    const extraDevices = window.HOUSE_POWER_DEVICES || [];
    for (let i = 0; i < extraDevices.length; i++) {
      if (extraDevices[i].on) total += (extraDevices[i].powerWatts || 0);
    }
    G.activePowerWatts = total;
    return total;
  };

  window.updateEnergyConsumption = function (dtHours) {
    const watts = window.getTotalActiveWatts();
    if (watts > 0 && dtHours > 0) {
      G.energyKwh += (watts / 1000) * dtHours;
    }
  };

  // Botões flutuantes automáticos ao chegar perto de qualquer cama (Dormir + Abajur/LEDs)
  (function setupBedInteractButton() {
    let wrap = document.getElementById('bed-interact-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'bed-interact-wrap';
      wrap.style.cssText = [
        'position:fixed',
        'left:50%',
        'bottom:128px',
        'transform:translateX(-50%)',
        'display:none',
        'gap:10px',
        'align-items:center',
        'z-index:9990',
        'pointer-events:auto'
      ].join(';');
      document.body.appendChild(wrap);
    }

    let btn = document.getElementById('btn-bed-sleep');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'btn-bed-sleep';
      btn.type = 'button';
      btn.textContent = '😴 Dormir';
      btn.style.cssText = [
        'padding:10px 18px',
        'border-radius:999px',
        'border:1px solid rgba(56,189,248,0.8)',
        'background:rgba(15,23,42,0.92)',
        'color:#f8fafc',
        'font-weight:700',
        'font-size:14px',
        'box-shadow:0 6px 18px rgba(0,0,0,0.45)',
        'backdrop-filter:blur(6px)'
      ].join(';');
      wrap.appendChild(btn);
    }

    let lampBtn = document.getElementById('btn-bed-lamp');
    if (!lampBtn) {
      lampBtn = document.createElement('button');
      lampBtn.id = 'btn-bed-lamp';
      lampBtn.type = 'button';
      lampBtn.textContent = '💡 Abajur / LED';
      lampBtn.style.cssText = [
        'padding:10px 16px',
        'border-radius:999px',
        'border:1px solid rgba(34,197,94,0.85)',
        'background:rgba(15,23,42,0.92)',
        'color:#4ade80',
        'font-weight:700',
        'font-size:13px',
        'box-shadow:0 6px 18px rgba(0,0,0,0.45)',
        'backdrop-filter:blur(6px)'
      ].join(';');
      wrap.appendChild(lampBtn);
    }

    function getPlayerXZ() {
      if (G && G.player && typeof G.player.x === 'number' && typeof G.player.z === 'number') {
        return { x: G.player.x, z: G.player.z };
      }
      if (G && G.camera && G.camera.position) {
        return { x: G.camera.position.x, z: G.camera.position.z };
      }
      return null;
    }

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof window.sleepOnBed === 'function') {
        window.sleepOnBed();
      }
    });

    lampBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const pos = getPlayerXZ();
      if (pos && typeof window.toggleNearestBedLamp === 'function') {
        const isOn = window.toggleNearestBedLamp(pos.x, pos.z);
        lampBtn.textContent = isOn ? '💚 LED Ligado' : '💡 Abajur / LED';
        if (typeof showNotification === 'function') {
          showNotification(isOn ? '💡 Abajur e LEDs verdes acesos!' : '🌑 Abajur e LEDs apagados.');
        }
      }
    });

    const bedRaycaster = (typeof THREE !== 'undefined') ? new THREE.Raycaster() : null;
    const centerNDC = (typeof THREE !== 'undefined') ? new THREE.Vector2(0, 0) : null;

    setInterval(() => {
      const targets = window.BED_INTERACT_MESHES;
      const inVehicle = !!(G.inCar || G.inMoto || G.driving);
      if (!targets || !targets.length || G.isSleeping || inVehicle || !G.camera || !bedRaycaster) {
        wrap.style.display = 'none';
        return;
      }

      bedRaycaster.setFromCamera(centerNDC, G.camera);
      bedRaycaster.far = 3.8;
      const hits = bedRaycaster.intersectObjects(targets, false);

      if (!hits.length) {
        wrap.style.display = 'none';
        return;
      }

      const hitType = hits[0].object && hits[0].object.userData ? hits[0].object.userData.interactType : null;
      if (hitType === 'bed') {
        btn.style.display = 'inline-block';
        lampBtn.style.display = 'none';
        wrap.style.display = 'flex';
      } else if (hitType === 'lamp') {
        btn.style.display = 'none';
        lampBtn.style.display = 'inline-block';
        wrap.style.display = 'flex';
      } else {
        wrap.style.display = 'none';
      }
    }, 120);
  })();

  // ==================== SISTEMA DE SONO, CALENDÁRIO E ESTIMULANTES ====================
  window.onNewGameDay = function (day) {
    if (typeof G.stimulantLastDay !== 'number') G.stimulantLastDay = day;
    if (day - G.stimulantLastDay >= 7 && G.stimulantTolerance > 0) {
      G.stimulantTolerance = 0;
      if (typeof showNotification === 'function') {
        showNotification('☕ Seu corpo descansou! Efeito do café/energético restaurado.');
      }
    }
  };

  window.resetAllSurvivalBars = function () {
    G.sleep = 0;
    G.sleepDangerTimer = 0;
    G.hunger = 0;
    G.hungerDangerTimer = 0;
    G.thirst = 0;
    G.urine = 0;
    G.isDead = false;
    G.lastHungerTotalHours = ((G.gameDay || 1) - 1) * 24 + (typeof G.gameHour === 'number' ? G.gameHour : 8);

    // Reseta também todas as futuras barrinhas visuais do HUD
    ['sleep', 'hunger', 'thirst', 'urine'].forEach((k) => {
      const c = document.getElementById('surv-' + k);
      const p = document.getElementById('surv-' + k + '-pct');
      if (c) {
        c.style.setProperty('--pct', '0');
        c.classList.remove('danger');
      }
      if (p) p.textContent = '0%';
    });
  };

  window.deleteCurrentSaveAuto = function () {
    try {
      const slot = G.currentSaveSlot || localStorage.getItem('vivendo_active_slot') || '1';
      localStorage.removeItem('vivendo_save_slot_' + slot);
      localStorage.removeItem('vivendo_save_' + slot);
      localStorage.removeItem('vivendo_save');
      localStorage.removeItem('vivendo_placed_coffee');
    } catch (e) {}
  };

  // Defina como true somente quando publicar na Play Store com Google Play Billing ativo e validado
  if (typeof G.PLAY_STORE_BILLING_READY !== 'boolean') G.PLAY_STORE_BILLING_READY = false;

  // Hook pronto para integrar com Google Play Billing na Play Store
  window.purchaseResurrection = function (onSuccess, onCancel) {
    const billingReady = G.PLAY_STORE_BILLING_READY === true;
    const hasNativeBilling = (
      typeof window.GooglePlayBilling !== 'undefined' &&
      typeof window.GooglePlayBilling.buy === 'function'
    );

    if (!billingReady || !hasNativeBilling) {
      if (typeof showNotification === 'function') {
        showNotification('🔒 Disponível em breve na Play Store.');
      }
      if (typeof onCancel === 'function') onCancel('unavailable');
      return;
    }

    let handled = false;
    window.GooglePlayBilling.buy('resurrect_save_3brl', (paid) => {
      if (handled) return;
      handled = true;
      // Só ressuscita mediante confirmação real (booleano estrito true) da compra
      if (paid === true && typeof onSuccess === 'function') {
        onSuccess();
      } else {
        if (typeof showNotification === 'function') {
          showNotification('Pagamento não confirmado. Seu save não foi restaurado.');
        }
        if (typeof onCancel === 'function') onCancel('cancelled');
      }
    });
  };

  window.showDeathDecisionScreen = function () {
    let dec = document.getElementById('death-decision-modal');
    if (!dec) {
      dec = document.createElement('div');
      dec.id = 'death-decision-modal';
      dec.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(2,6,23,0.92);display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(6px);';
      dec.innerHTML =
        '<div style="background:#0f172a;border:1px solid #334155;border-radius:16px;padding:24px;max-width:360px;width:100%;text-align:center;color:#f8fafc;box-shadow:0 20px 50px rgba(0,0,0,0.65);display:flex;flex-direction:column;gap:14px;">' +
        '<h2 style="margin:0;font-size:20px;font-weight:800;">Você quer realmente perder o seu save?</h2>' +
        '<p style="margin:0;font-size:13px;color:#94a3b8;">Se desistir sem backup, seu progresso atual será excluído automaticamente.</p>' +
        '<button id="btn-resurrect-paid" type="button" style="width:100%;padding:13px;border:none;border-radius:10px;background:#16a34a;color:#fff;font-weight:800;font-size:15px;cursor:pointer;box-shadow:0 4px 14px rgba(22,163,74,0.45);">Ressuscitar R$ 3,00</button>' +
        '<div id="resurrect-status-msg" style="display:none;font-size:12px;font-weight:700;color:#fbbf24;background:rgba(120,53,15,0.35);border:1px solid rgba(251,191,36,0.45);border-radius:8px;padding:8px 10px;line-height:1.35;"></div>' +
        '<button id="btn-giveup-save" type="button" style="width:100%;padding:12px;border:1px solid #475569;border-radius:10px;background:#000000;color:#ffffff;font-weight:700;font-size:14px;cursor:pointer;">Desistir do save</button>' +
        '</div>';
      document.body.appendChild(dec);

      document.getElementById('btn-resurrect-paid').onclick = () => {
        window.purchaseResurrection(() => {
          dec.style.display = 'none';
          const dead = document.getElementById('death-wasted-overlay');
          if (dead) dead.style.display = 'none';
          window.resetAllSurvivalBars();
          if (typeof window.saveGame === 'function') window.saveGame();
          if (typeof showNotification === 'function') {
            showNotification('✨ Você ressuscitou com todas as barrinhas resetadas!');
          }
        }, (reason) => {
          const msgEl = dec.querySelector('#resurrect-status-msg');
          if (msgEl) {
            msgEl.textContent = reason === 'unavailable'
              ? 'Disponível em breve na Play Store.'
              : 'Pagamento não confirmado. Seu save não foi restaurado.';
            msgEl.style.display = 'block';
          }
        });
      };

      document.getElementById('btn-giveup-save').onclick = () => {
        dec.style.display = 'none';
        const dead = document.getElementById('death-wasted-overlay');
        if (dead) dead.style.display = 'none';
        window.deleteCurrentSaveAuto();
        window.resetAllSurvivalBars();
        if (typeof window.returnToStartMenu === 'function') {
          window.returnToStartMenu();
        } else {
          window.location.reload();
        }
      };
    }

    const resBtn = document.getElementById('btn-resurrect-paid');
    if (resBtn) {
      const billingActive = G.PLAY_STORE_BILLING_READY === true && typeof window.GooglePlayBilling !== 'undefined' && typeof window.GooglePlayBilling.buy === 'function';
      resBtn.style.opacity = billingActive ? '1' : '0.78';
    }
    const statusReset = document.getElementById('resurrect-status-msg');
    if (statusReset) statusReset.style.display = 'none';
    dec.style.display = 'flex';
  };

  window.triggerPlayerDeath = function (reasonText) {
    if (G.isDead) return;
    G.isDead = true;

    let banner = document.getElementById('hunger-alert-banner');
    if (banner) banner.classList.add('hidden');

    let dead = document.getElementById('death-wasted-overlay');
    if (!dead) {
      dead = document.createElement('div');
      dead.id = 'death-wasted-overlay';
      dead.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,0.58);backdrop-filter:grayscale(100%) contrast(1.05);-webkit-backdrop-filter:grayscale(100%) contrast(1.05);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;';
      dead.innerHTML =
        '<button id="close-death-x" type="button" style="position:absolute;top:18px;right:18px;width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,0.35);background:rgba(15,23,42,0.85);color:#ffffff;font-size:20px;font-weight:900;cursor:pointer;">✕</button>' +
        '<div style="background:rgba(0,0,0,0.62);width:100%;padding:26px 10px;text-align:center;box-shadow:0 0 40px rgba(0,0,0,0.6);">' +
        '<div style="font-family:Impact,Arial Black,sans-serif;font-size:clamp(46px,11vw,88px);font-weight:900;letter-spacing:4px;color:#dc2626;text-transform:uppercase;text-shadow:0 4px 18px rgba(0,0,0,0.95);line-height:1;">SE LASCOU</div>' +
        '<div id="death-reason-txt" style="margin-top:10px;color:#e2e8f0;font-size:14px;font-weight:600;letter-spacing:0.5px;"></div>' +
        '</div>';
      document.body.appendChild(dead);

      document.getElementById('close-death-x').onclick = () => {
        dead.style.display = 'none';
        window.showDeathDecisionScreen();
      };
    }

    const rEl = document.getElementById('death-reason-txt');
    if (rEl) rEl.textContent = reasonText || 'Você morreu de fome.';
    dead.style.display = 'flex';
  };

  window.updateHungerSystem = function (dtSec) {
    if (!G.started || G.isDead) return;

    const currentDay = G.gameDay || 1;
    const currentHour = typeof G.gameHour === 'number' ? G.gameHour : 8;
    const totalHoursNow = (currentDay - 1) * 24 + currentHour;

    // Evita salto de fome ao iniciar/carregar o jogo (só começa a contar a partir do frame atual)
    if (typeof G.lastHungerTotalHours !== 'number' || !isFinite(G.lastHungerTotalHours) || totalHoursNow < G.lastHungerTotalHours) {
      G.lastHungerTotalHours = totalHoursNow;
      return;
    }

    const deltaGameHours = totalHoursNow - G.lastHungerTotalHours;
    G.lastHungerTotalHours = totalHoursNow;

    // Verifica se a geladeira ficou desligada por 2 dias (48h de jogo)
    if (!G.fridgePlugged && !G.fridgeSpoiled) {
      if (typeof G.fridgeUnpluggedSinceTotalHours !== 'number') {
        G.fridgeUnpluggedSinceTotalHours = totalHoursNow;
      } else if (totalHoursNow - G.fridgeUnpluggedSinceTotalHours >= 48) {
        G.fridgeSpoiled = true;
        if (typeof showNotification === 'function') {
          showNotification('🤢 A comida da geladeira estragou após 2 dias desligada!');
        }
      }
    }

    // Ignora saltos irreais (> 2h em um único frame)
    if (deltaGameHours > 0 && deltaGameHours <= 2) {
      const hungerPerGameHour = 100 / 14;
      G.hunger = Math.max(0, Math.min(100, (G.hunger || 0) + deltaGameHours * hungerPerGameHour));
    }

    const circleEl = document.getElementById('surv-hunger');
    const pctEl = document.getElementById('surv-hunger-pct');
    if (circleEl) {
      circleEl.classList.remove('hidden');
      circleEl.style.setProperty('--pct', String(Math.round(G.hunger)));
      circleEl.classList.toggle('danger', G.hunger >= 85);
    }
    if (pctEl) pctEl.textContent = Math.round(G.hunger) + '%';

    // Quando chegar a 100%, o player tem 15 minutos REAIS (900s) para comer antes de morrer
    let banner = document.getElementById('hunger-alert-banner');
    if (G.hunger >= 100) {
      G.hungerDangerTimer = (G.hungerDangerTimer || 0) + dtSec;
      const remain = Math.max(0, 900 - G.hungerDangerTimer);

      if (!banner) {
        banner = document.createElement('div');
        banner.id = 'hunger-alert-banner';
        banner.style.cssText = 'position:fixed;bottom:96px;left:50%;transform:translateX(-50%);background:rgba(127,29,29,0.92);border:1px solid rgba(248,113,113,0.75);color:#fef2f2;font-size:11px;font-weight:700;padding:4px 12px;border-radius:999px;z-index:26;pointer-events:none;white-space:nowrap;backdrop-filter:blur(4px);';
        document.body.appendChild(banner);
      }

      const m = String(Math.floor(remain / 60)).padStart(2, '0');
      const s = String(Math.floor(remain % 60)).padStart(2, '0');
      banner.textContent = `🍔 Fome extrema! Coma alguma coisa • ${m}:${s}`;
      banner.classList.remove('hidden');

      if (remain <= 0) {
        window.triggerPlayerDeath('Você não se alimentou a tempo.');
      }
    } else {
      G.hungerDangerTimer = 0;
      if (banner) banner.classList.add('hidden');
    }
  };

  window.eatFood = function (foodKey) {
    if (G.fridgeSpoiled) {
      if (typeof showNotification === 'function') {
        showNotification('🤢 A comida estragou! A geladeira ficou desligada por 2 dias.');
      }
      return false;
    }
    if (!G.fridgeStock || (G.fridgeStock[foodKey] || 0) <= 0) {
      if (typeof showNotification === 'function') {
        showNotification('🍽️ Esse alimento acabou na geladeira!');
      }
      return false;
    }

    const foods = {
      burger: { name: 'Hambúrguer', relief: 32, icon: '🍔' },
      hotdog: { name: 'Cachorro-quente', relief: 28, icon: '🌭' },
      mealPlate: { name: 'Prato de Arroz, Feijão e Carne', relief: 45, icon: '🍛' }
    };

    const item = foods[foodKey];
    if (!item) return false;

    G.fridgeStock[foodKey] -= 1;
    G.hunger = Math.max(0, (G.hunger || 0) - item.relief);

    const circleEl = document.getElementById('surv-hunger');
    const pctEl = document.getElementById('surv-hunger-pct');
    if (circleEl) {
      circleEl.style.setProperty('--pct', String(Math.round(G.hunger)));
      circleEl.classList.toggle('danger', G.hunger >= 85);
    }
    if (pctEl) pctEl.textContent = Math.round(G.hunger) + '%';

    if (typeof showNotification === 'function') {
      showNotification(`${item.icon} Você comeu ${item.name}! Fome -${item.relief}%`);
    }
    if (typeof window.saveGame === 'function') window.saveGame();
    if (typeof window.renderFridgeModal === 'function') window.renderFridgeModal();
    return true;
  };

  window.openFridgeModal = function () {
    let modal = document.getElementById('fridge-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'fridge-modal';
      modal.className = 'modal';
      modal.innerHTML =
        '<div class="modal-card" style="max-width:360px;width:90vw;text-align:left;padding:16px;display:flex;flex-direction:column;gap:10px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<h3 style="margin:0;">🧊 Geladeira</h3>' +
        '<button id="close-fridge-x" class="btn" style="padding:4px 10px;background:#dc2626;">✕</button>' +
        '</div>' +
        '<div id="fridge-hunger-info" style="font-size:12px;color:#fbbf24;font-weight:700;"></div>' +
        '<div id="fridge-items-list" style="display:flex;flex-direction:column;gap:8px;"></div>' +
        '</div>';
      document.body.appendChild(modal);
      document.getElementById('close-fridge-x').onclick = () => modal.classList.add('hidden');
    }
    modal.classList.remove('hidden');
    window.renderFridgeModal();
  };

  window.renderFridgeModal = function () {
    const info = document.getElementById('fridge-hunger-info');
    const list = document.getElementById('fridge-items-list');
    if (!list) return;
    if (info) info.textContent = `Fome atual: ${Math.round(G.hunger || 0)}%`;

    const stock = G.fridgeStock || { burger: 0, hotdog: 0, mealPlate: 0 };
    const entries = [
      { key: 'burger', icon: '🍔', name: 'Hambúrguer', relief: 32, qty: stock.burger || 0 },
      { key: 'hotdog', icon: '🌭', name: 'Cachorro-quente', relief: 28, qty: stock.hotdog || 0 },
      { key: 'mealPlate', icon: '🍛', name: 'Prato de Arroz, Feijão e Carne', relief: 45, qty: stock.mealPlate || 0 }
    ];

    list.innerHTML = entries.map((it) => `
      <div style="display:flex;justify-content:space-between;align-items:center;background:rgba(15,23,42,0.85);border:1px solid #334155;border-radius:8px;padding:8px 10px;">
        <div>
          <div style="font-size:13px;font-weight:700;color:#f8fafc;">${it.icon} ${it.name}</div>
          <div style="font-size:11px;color:#94a3b8;">Saciedade: -${it.relief}% fome • Restam: ${it.qty}</div>
        </div>
        <button class="btn ${it.qty > 0 ? 'btn-green' : ''}" data-eat-food="${it.key}" ${it.qty <= 0 ? 'disabled style="opacity:0.45;padding:6px 10px;font-size:12px;"' : 'style="padding:6px 10px;font-size:12px;"'}>Pegar</button>
      </div>
    `).join('');

    list.querySelectorAll('[data-eat-food]').forEach((btn) => {
      btn.onclick = () => {
        const key = btn.getAttribute('data-eat-food');
        const modal = document.getElementById('fridge-modal');
        if (modal) modal.classList.add('hidden');
        if (typeof window.holdFoodInHand === 'function') {
          window.holdFoodInHand(key);
        } else {
          window.eatFood(key);
        }
      };
    });
  };

  window.updateSleepSystem = function (dtSec) {
    if (!G.started) return;
    // Sobe ~100% a cada 16h de jogo (~80 min reais)
    const sleepRatePerSec = (100 / (16 * 3600)) * 12;
    G.sleep = Math.max(0, Math.min(100, (G.sleep || 0) + sleepRatePerSec * dtSec));

    const circleEl = document.getElementById('surv-sleep');
    const pctEl = document.getElementById('surv-sleep-pct');
    const blinkEl = document.getElementById('sleep-blink-overlay');
    const bannerEl = document.getElementById('sleep-alert-banner');
    const timerEl = document.getElementById('sleep-timer-txt');

    if (circleEl) {
      circleEl.style.setProperty('--pct', String(Math.round(G.sleep)));
      circleEl.classList.toggle('danger', G.sleep >= 85);
    }
    if (pctEl) pctEl.textContent = Math.round(G.sleep) + '%';

    if (G.sleep >= 100) {
      G.sleepDangerTimer = (G.sleepDangerTimer || 0) + dtSec;
      const remain = Math.max(0, 600 - G.sleepDangerTimer);
      if (bannerEl) bannerEl.classList.remove('hidden');
      if (timerEl) {
        const m = String(Math.floor(remain / 60)).padStart(2, '0');
        const s = String(Math.floor(remain % 60)).padStart(2, '0');
        timerEl.textContent = m + ':' + s;
      }
      if (blinkEl) {
        const wave = Math.sin(performance.now() * 0.0028);
        blinkEl.style.opacity = wave > 0.55 ? '0.88' : '0';
      }
      if (remain <= 0) {
        G.sleepDangerTimer = 0;
        G.sleep = 25;
        G.gameHour = ((G.gameHour || 0) + 6) % 24;
        if (blinkEl) blinkEl.style.opacity = '0';
        if (bannerEl) bannerEl.classList.add('hidden');
        if (typeof showNotification === 'function') {
          showNotification('💤 Você desmaiou de sono e acordou 6h depois!');
        }
      }
    } else {
      G.sleepDangerTimer = 0;
      if (blinkEl) blinkEl.style.opacity = '0';
      if (bannerEl) bannerEl.classList.add('hidden');
    }
  };

  window.sleepOnBed = function (hours) {
    if (G.isSleeping) return;
    G.isSleeping = true;

    const currentHour = typeof G.gameHour === 'number' ? G.gameHour : 8;
    const sleepBefore = typeof G.sleep === 'number' ? G.sleep : 0;
    const hasAlarm = !!G.hasAlarmClock;

    // Aviso imediato caso não tenha despertador
    if (!hasAlarm && typeof showNotification === 'function') {
      showNotification('⏰ Você está sem despertador! Dormindo até descansar.');
    }

    // Guarda posição e ângulo completos da câmera antes de deitar
    const savedX = (G.player && typeof G.player.x === 'number') ? G.player.x : 0;
    const savedY = (G.player && typeof G.player.y === 'number') ? G.player.y : 1.62;
    const savedZ = (G.player && typeof G.player.z === 'number') ? G.player.z : 0;
    const savedPitch = (G.player && typeof G.player.pitch === 'number') ? G.player.pitch : 0;

    // Encontra a cama mais próxima para a câmera realmente subir e deitar em cima dela
    let targetBedX = savedX;
    let targetBedZ = savedZ;
    let targetBedY = Math.max(0.68, savedY - 0.92);
    if (window.HOUSE_BEDS && window.HOUSE_BEDS.length) {
      let bestBed = window.HOUSE_BEDS[0];
      let bestDist = Infinity;
      for (let i = 0; i < window.HOUSE_BEDS.length; i++) {
        const b = window.HOUSE_BEDS[i];
        const d = Math.hypot(savedX - b.x, savedZ - b.z);
        if (d < bestDist) {
          bestDist = d;
          bestBed = b;
        }
      }
      targetBedX = bestBed.x;
      targetBedZ = bestBed.z;
      targetBedY = (typeof bestBed.y === 'number' ? bestBed.y : 0.5) + 0.38;
    }

    // Remove pálpebras retas antigas se existirem
    const oldTop = document.getElementById('sleep-lid-top');
    const oldBot = document.getElementById('sleep-lid-bot');
    if (oldTop) oldTop.remove();
    if (oldBot) oldBot.remove();

    // Cria ou reutiliza máscara SVG em formato de OLHO + texto central
    let eyeWrap = document.getElementById('sleep-eye-overlay');
    let overlay = document.getElementById('sleep-fade-overlay');

    if (!eyeWrap) {
      eyeWrap = document.createElement('div');
      eyeWrap.id = 'sleep-eye-overlay';
      eyeWrap.style.cssText = 'position:fixed;inset:0;z-index:99998;pointer-events:none;';
      eyeWrap.innerHTML =
        '<svg id="sleep-eye-svg" viewBox="0 0 100 100" preserveAspectRatio="none" style="width:100%;height:100%;display:block;">' +
        '<defs>' +
        '<mask id="sleep-eye-mask">' +
        '<rect x="0" y="0" width="100" height="100" fill="white" />' +
        '<ellipse id="sleep-eye-hole" cx="50" cy="50" rx="85" ry="95" fill="black" />' +
        '</mask>' +
        '</defs>' +
        '<rect x="0" y="0" width="100" height="100" fill="#000" mask="url(#sleep-eye-mask)" />' +
        '</svg>';
      document.body.appendChild(eyeWrap);
    }

    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'sleep-fade-overlay';
      overlay.style.cssText = 'position:fixed;inset:0;background:transparent;opacity:0;pointer-events:none;transition:opacity 0.6s ease;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#e2e8f0;font-family:sans-serif;font-size:20px;text-align:center;padding:20px;';
      document.body.appendChild(overlay);
    }

    const eyeHole = document.getElementById('sleep-eye-hole');
    function setEyeOpen(openFactor) {
      if (!eyeHole) return;
      const o = Math.max(0, Math.min(1, openFactor));
      // Formato amendoado de olho: fecha verticalmente (ry) rápido e estreita horizontalmente (rx) no final
      const ry = (o * o) * 95;
      const rx = o <= 0 ? 0 : 48 + o * 37;
      eyeHole.setAttribute('rx', rx.toFixed(2));
      eyeHole.setAttribute('ry', ry.toFixed(2));
    }
    setEyeOpen(1);

    overlay.innerHTML = hasAlarm
      ? '<div>😴 Deitando para dormir...</div><div style="font-size:14px;opacity:0.75;margin-top:8px;">Despertador ajustado para ' + String(Math.floor(G.alarmHour)).padStart(2, '0') + ':' + String(Math.round((G.alarmHour % 1) * 60)).padStart(2, '0') + '</div>'
      : '<div>😴 Deitando para dormir...</div><div style="font-size:14px;opacity:0.75;margin-top:8px;">Fechando os olhos...</div>';

    // Animação lenta de subir e deitar na cama (2.2s): move X/Z para o centro da cama, abaixa Y e inclina
    const lieStart = performance.now();
    const lieDur = 2200;
    const targetPitch = 0.58;

    function animateLieDown(now) {
      const t = Math.min(1, (now - lieStart) / lieDur);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

      if (G.player) {
        G.player.x = savedX + (targetBedX - savedX) * ease;
        G.player.z = savedZ + (targetBedZ - savedZ) * ease;
        G.player.y = savedY + (targetBedY - savedY) * ease;
        G.player.pitch = savedPitch + (targetPitch - savedPitch) * ease;
      }

      // Só começa a fechar o olho depois de 30% do movimento de deitar, para dar para ver bem a animação
      if (t >= 0.30) {
        const closeT = (t - 0.30) / 0.70;
        setEyeOpen(1 - closeT);
      } else {
        setEyeOpen(1);
      }

      if (t >= 0.72) {
        overlay.style.pointerEvents = 'auto';
        overlay.style.opacity = '1';
      }

      if (t < 1 && G.isSleeping) {
        requestAnimationFrame(animateLieDown);
      } else {
        setEyeOpen(0);
      }
    }
    requestAnimationFrame(animateLieDown);

    setTimeout(() => {
      let wakeHour;
      let sleptHours;
      let newDay = G.gameDay || 1;

      if (hasAlarm || typeof hours === 'number') {
        if (hasAlarm) {
          wakeHour = G.alarmHour;
          if (currentHour >= wakeHour) {
            sleptHours = (24 - currentHour) + wakeHour;
            newDay += 1;
          } else {
            sleptHours = wakeHour - currentHour;
          }
        } else {
          sleptHours = hours;
          const next = currentHour + sleptHours;
          if (next >= 24) {
            newDay += Math.floor(next / 24);
            wakeHour = next % 24;
          } else {
            wakeHour = next;
          }
        }
      } else {
        if (sleepBefore >= 95) {
          // Sono cheio/quase cheio sem despertador: acorda aleatoriamente entre 09:00 e 10:00
          wakeHour = 9 + Math.random();
          if (currentHour >= 0 && currentHour < 6.5) {
            sleptHours = wakeHour - currentHour;
          } else {
            sleptHours = (24 - currentHour) + wakeHour;
            newDay += 1;
          }
        } else {
          // Sono proporcional ao cansaço (ex: 100% -> 8h, 39% -> ~3,1h, mínimo 1h)
          sleptHours = Math.max(1, (sleepBefore / 100) * 8);
          const next = currentHour + sleptHours;
          if (next >= 24) {
            newDay += Math.floor(next / 24);
            wakeHour = next % 24;
          } else {
            wakeHour = next;
          }
        }
      }

      const dayChanged = newDay !== (G.gameDay || 1);
      G.gameDay = newDay;
      G.gameHour = wakeHour;

      if (dayChanged && typeof window.onNewGameDay === 'function') {
        window.onNewGameDay(G.gameDay);
      }

      // Agora sempre desconta o sono corretamente:
      if (hasAlarm) {
        // Com despertador: desconta ~14% por hora dormida, nunca aumenta o sono
        const recovered = sleptHours * 14.3;
        G.sleep = Math.max(0, Math.round(sleepBefore - recovered));
      } else {
        // Sem despertador: dormiu até descansar -> zera o sono
        G.sleep = 0;
      }
      G.sleepDangerTimer = 0;
      // Dormindo a fome avança mais devagar (~3.2% por hora dormida)
      G.hunger = Math.max(0, Math.min(100, (G.hunger || 0) + sleptHours * 3.2));
      G.lastHungerTotalHours = (G.gameDay - 1) * 24 + G.gameHour;

      if (typeof window.saveGame === 'function') window.saveGame();

      const hh = String(Math.floor(wakeHour)).padStart(2, '0');
      const mm = String(Math.floor((wakeHour % 1) * 60)).padStart(2, '0');
      const sleptStr = sleptHours.toFixed(1).replace('.', ',');

      overlay.innerHTML = `<div>🌅 ${hh}:${mm}</div><div style="font-size:14px;opacity:0.8;margin-top:8px;">Você dormiu ${sleptStr}h${G.sleep > 0 ? ` • Sono restante: ${G.sleep}%` : ' • Descansado!'}</div>`;

      setTimeout(() => {
        overlay.style.opacity = '0';

        // Animação suave de abrir o olho e levantar da cama (1.8s)
        const wakeStart = performance.now();
        const wakeDur = 1800;
        function animateGetUp(now) {
          const t = Math.min(1, (now - wakeStart) / wakeDur);
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

          setEyeOpen(ease);

          if (G.player) {
            G.player.x = targetBedX + (savedX - targetBedX) * ease;
            G.player.z = targetBedZ + (savedZ - targetBedZ) * ease;
            G.player.y = targetBedY + (savedY - targetBedY) * ease;
            G.player.pitch = targetPitch + (savedPitch - targetPitch) * ease;
          }
          if (t < 1) {
            requestAnimationFrame(animateGetUp);
          } else {
            setEyeOpen(1);
          }
        }
        requestAnimationFrame(animateGetUp);

        setTimeout(() => {
          overlay.style.pointerEvents = 'none';
          G.isSleeping = false;
          if (typeof showNotification === 'function') {
            if (G.sleep > 0) {
              showNotification(`⏰ Acordou às ${hh}:${mm} (${sleptStr}h dormidas). Sono restante: ${G.sleep}%.`);
            } else {
              showNotification(`😴 Você dormiu ${sleptStr}h e acordou às ${hh}:${mm} descansado!`);
            }
          }
        }, 1850);
      }, 1100);
    }, 2400);
  };

  window.drinkStimulant = function (type) {
    const base = type === 'energy' ? 40 : (type === 'coffeeMug' ? 25 : 3);
    const tol = G.stimulantTolerance || 0;
    const factor = type === 'energy' ? Math.max(0.25, 1 - tol * 0.2) : 1;
    const relief = Math.round(base * factor);
    G.sleep = Math.max(0, (G.sleep || 0) - relief);
    G.sleepDangerTimer = 0;
    G.stimulantTolerance = Math.min(4, tol + 1);
    G.stimulantLastDay = G.gameDay || 1;

    // Valor calórico realista: cafezinho tira só um tantinho de fome
    const hungerRelief = type === 'energy' ? 6 : (type === 'coffeeMug' ? 2 : 1);
    G.hunger = Math.max(0, (G.hunger || 0) - hungerRelief);
    if (G.hunger < 100) G.hungerDangerTimer = 0;

    const hCircle = document.getElementById('surv-hunger');
    const hPct = document.getElementById('surv-hunger-pct');
    if (hCircle) {
      hCircle.style.setProperty('--pct', String(Math.round(G.hunger)));
      hCircle.classList.toggle('danger', G.hunger >= 85);
    }
    if (hPct) hPct.textContent = Math.round(G.hunger) + '%';

    if (typeof showNotification === 'function') {
      const label = type === 'energy' ? '⚡ Energético' : (type === 'coffeeMug' ? '☕ Xícara de Café' : '☕ Café');
      showNotification(`${label}! Sono -${relief}% • Fome -${hungerRelief}%`);
    }
  };

  // ==================== CONTROLES DE TOQUE NA TELA ====================
  const touchState = {
    lookId: null,
    lookLastX: 0,
    lookLastY: 0,
    lookStartX: 0,
    lookStartY: 0,
    lookStartTime: 0,
    lookMoved: false,
    pinchDist: 0,
    joyId: null,
    joyCenterX: 0,
    joyCenterY: 0
  };

  function setupTouchControls(canvas) {
    const joyZone = document.getElementById('joy-zone');
    const joyStick = document.getElementById('joy-stick');
    const maxRadius = 40;

    if (joyZone && joyStick) {
      joyZone.addEventListener('touchstart', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (touchState.joyId !== null) return;
        const t = e.changedTouches[0];
        const rect = joyZone.getBoundingClientRect();
        touchState.joyId = t.identifier;
        touchState.joyCenterX = rect.left + rect.width / 2;
        touchState.joyCenterY = rect.top + rect.height / 2;
        updateJoystick(t.clientX, t.clientY);
      }, { passive: false });

      joyZone.addEventListener('touchmove', (e) => {
        e.preventDefault();
        e.stopPropagation();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === touchState.joyId) {
            updateJoystick(t.clientX, t.clientY);
            break;
          }
        }
      }, { passive: false });

      const endJoystick = (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === touchState.joyId) {
            touchState.joyId = null;
            G.input.joyX = 0;
            G.input.joyY = 0;
            joyStick.style.transform = 'translate(0px, 0px)';
            break;
          }
        }
      };
      joyZone.addEventListener('touchend', endJoystick, { passive: false });
      joyZone.addEventListener('touchcancel', endJoystick, { passive: false });
    }

    function updateJoystick(cx, cy) {
      let dx = cx - touchState.joyCenterX;
      let dy = cy - touchState.joyCenterY;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
      G.input.joyX = dx / maxRadius;
      G.input.joyY = dy / maxRadius;
    }

    canvas.addEventListener('touchstart', (e) => {
      if (!G.started) return;
      e.preventDefault();

      if (window.GameAudio && typeof window.GameAudio.init === 'function') {
        window.GameAudio.init();
      }

      if (e.touches.length === 2 && G.mode === 'drive' && G.camMode === 1) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        touchState.pinchDist = Math.hypot(dx, dy);
        touchState.lookMoved = true;
        return;
      }

      if (touchState.lookId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        touchState.lookId = t.identifier;
        touchState.lookLastX = t.clientX;
        touchState.lookLastY = t.clientY;
        touchState.lookStartX = t.clientX;
        touchState.lookStartY = t.clientY;
        touchState.lookStartTime = performance.now();
        touchState.lookMoved = false;
        G.isLookingCam = true;
        G.lastCamTouchTime = performance.now();

        // Segurar 5s para retirar grelha encaixada na vala
        if (G.currentTarget && G.currentTarget.action === 'pickupPitGrate' && typeof G.currentTarget.grateIndex === 'number') {
          const gi = G.currentTarget.grateIndex;
          const gm = G.pitGrateMeshes && G.pitGrateMeshes[gi];
          const placedSlot = (gm && typeof gm.userData.placedSlot === 'number') ? gm.userData.placedSlot : (G.pitGrates && G.pitGrates[gi] ? gi : -1);
          if (placedSlot >= 0 && G.pitGrates && G.pitGrates[placedSlot]) {
            if (G._grateHoldTimer) clearTimeout(G._grateHoldTimer);
            G._grateHoldTimer = setTimeout(() => {
              if (!G.isLookingCam || G.holdingItem) return;
              G.pitGrates[placedSlot] = false;
              if (gm) gm.userData.placedSlot = undefined;
              G.holdingItem = 'pitGrate' + gi;
              if (typeof G.syncPitGrates === 'function') G.syncPitGrates();
              if (window.GameAudio) window.GameAudio.playClick(620, 0.1);
            }, 5000);
          }
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      if (!G.started) return;
      e.preventDefault();

      if (e.touches.length === 2 && G.mode === 'drive' && G.camMode === 1) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (touchState.pinchDist > 0) {
          const delta = (touchState.pinchDist - dist) * 0.015;
          G.extCamDist = Math.max(3.6, Math.min(13.5, (G.extCamDist || 6.8) + delta));
        }
        touchState.pinchDist = dist;
        return;
      }

      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === touchState.lookId) {
          const dx = t.clientX - touchState.lookLastX;
          const dy = t.clientY - touchState.lookLastY;
          touchState.lookLastX = t.clientX;
          touchState.lookLastY = t.clientY;

          if (Math.hypot(t.clientX - touchState.lookStartX, t.clientY - touchState.lookStartY) > 12) {
            touchState.lookMoved = true;
          }

          const sens = 0.0042;
          // Em 3ª pessoa a pé: deslizar no meio da tela gira apenas a câmera em órbita livre
          const isCenterOrbit = G.mode === 'walk' && G.thirdPerson && touchState.lookStartX < window.innerWidth * 0.72;
          if (isCenterOrbit) {
            G.camOrbitYaw = (G.camOrbitYaw || 0) - dx * sens;
            G.camOrbitPitch = Math.max(-1.35, Math.min(1.35, (G.camOrbitPitch || 0) - dy * sens));
          } else {
            const invHoriz = (G.mode === 'drive' && (G.camMode === 1 || G.camMode === 4)) ? -1 : 1;
            G.player.yaw -= dx * sens * invHoriz;
            G.player.pitch = Math.max(-1.25, Math.min(1.25, (G.player.pitch || 0) - dy * sens));
          }
          G.lastCamTouchTime = performance.now();
          break;
        }
      }
    }, { passive: false });

    const endLook = (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === touchState.lookId) {
          const elapsed = performance.now() - touchState.lookStartTime;
          if (!touchState.lookMoved && elapsed < 360) {
            handleWorldTap();
          }
          touchState.lookId = null;
          touchState.pinchDist = 0;
          G.isLookingCam = false;
          if (G._grateHoldTimer) {
            clearTimeout(G._grateHoldTimer);
            G._grateHoldTimer = null;
          }
          G.lastCamTouchTime = performance.now();
          break;
        }
      }
    };
    canvas.addEventListener('touchend', endLook, { passive: false });
    canvas.addEventListener('touchcancel', endLook, { passive: false });

    canvas.addEventListener('click', () => {
      if (!G.started) return;
      if (performance.now() - lastTapTime < 450) return;
      handleWorldTap();
    });

    // ==================== BOTÕES DISCRETOS: AGACHAR E PULAR ====================
    if (!document.getElementById('walk-action-btns')) {
      const wrap = document.createElement('div');
      wrap.id = 'walk-action-btns';
      wrap.style.cssText = 'position:fixed;right:18px;bottom:28px;display:flex;flex-direction:column;gap:10px;z-index:900;user-select:none;-webkit-user-select:none;touch-action:none;';

      const btnStyle = 'width:52px;height:52px;border-radius:50%;border:1.5px solid rgba(255,255,255,0.45);background:rgba(15,23,42,0.52);color:#f8fafc;font-size:11px;font-weight:700;display:flex;flex-direction:column;align-items:center;justify-content:center;backdrop-filter:blur(4px);line-height:1.05;';

      const crouchBtn = document.createElement('button');
      crouchBtn.id = 'btn-crouch';
      crouchBtn.type = 'button';
      crouchBtn.style.cssText = btnStyle;
      crouchBtn.innerHTML = '<span style="font-size:16px">⤓</span><span>AGACH.</span>';

      const jumpBtn = document.createElement('button');
      jumpBtn.id = 'btn-jump';
      jumpBtn.type = 'button';
      jumpBtn.style.cssText = btnStyle;
      jumpBtn.innerHTML = '<span style="font-size:16px">⤒</span><span>PULAR</span>';

      const toggleCrouch = (e) => {
        e.preventDefault();
        e.stopPropagation();
        G.player.crouching = !G.player.crouching;
        crouchBtn.style.background = G.player.crouching
          ? 'rgba(34,197,94,0.68)'
          : 'rgba(15,23,42,0.52)';
        crouchBtn.style.borderColor = G.player.crouching
          ? 'rgba(134,239,172,0.95)'
          : 'rgba(255,255,255,0.45)';
      };
      crouchBtn.addEventListener('touchstart', toggleCrouch, { passive: false });
      crouchBtn.addEventListener('click', toggleCrouch);

      const triggerJump = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (G.mode !== 'walk') return;
        G.player.crouching = false;
        crouchBtn.style.background = 'rgba(15,23,42,0.52)';
        crouchBtn.style.borderColor = 'rgba(255,255,255,0.45)';
        if (G.player.onGround !== false) {
          G.player.velY = 4.9;
          G.player.onGround = false;
        }
      };
      jumpBtn.addEventListener('touchstart', triggerJump, { passive: false });
      jumpBtn.addEventListener('click', triggerJump);

      const flipBlockBtn = document.createElement('button');
      flipBlockBtn.id = 'btn-flip-block';
      flipBlockBtn.type = 'button';
      flipBlockBtn.style.cssText = btnStyle + 'display:none;background:rgba(234,88,12,0.78);border-color:rgba(253,186,116,0.95);';
      flipBlockBtn.innerHTML = '<span style="font-size:16px">↻</span><span>VIRAR</span>';

      const triggerFlipBlock = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (G.hoistEngineAttached || (G.assembly && G.assembly.block)) return;
        G.blockFlipped = !G.blockFlipped;
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(G.blockFlipped ? 520 : 380, 0.08);
        }
      };
      flipBlockBtn.addEventListener('touchstart', triggerFlipBlock, { passive: false });
      flipBlockBtn.addEventListener('click', triggerFlipBlock);

      // Botão que aparece ao tocar em uma grelha encaixada (segure 5s para remover)
      const rmGrateBtn = document.createElement('button');
      rmGrateBtn.id = 'btn-remove-grate';
      rmGrateBtn.type = 'button';
      rmGrateBtn.style.cssText = 'position:fixed;left:50%;bottom:118px;transform:translateX(-50%);padding:10px 18px;border-radius:14px;border:2px solid rgba(252,165,165,0.95);background:rgba(185,28,28,0.88);color:#fff;font-size:13px;font-weight:800;z-index:950;display:none;user-select:none;-webkit-user-select:none;touch-action:none;box-shadow:0 4px 12px rgba(0,0,0,0.4);';
      rmGrateBtn.textContent = 'SEGURE 5s PARA REMOVER';
      document.body.appendChild(rmGrateBtn);

      let rmInterval = null;
      let rmStart = 0;

      const stopRmHold = (e) => {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        if (rmInterval) { clearInterval(rmInterval); rmInterval = null; }
        rmGrateBtn.textContent = 'SEGURE 5s PARA REMOVER';
        rmGrateBtn.style.background = 'rgba(185,28,28,0.88)';
      };

      const startRmHold = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!G._pendingRemoveGrate || G.holdingItem) return;
        rmStart = performance.now();
        rmGrateBtn.style.background = 'rgba(234,88,12,0.95)';
        if (rmInterval) clearInterval(rmInterval);
        rmInterval = setInterval(() => {
          const left = Math.max(0, 5 - (performance.now() - rmStart) / 1000);
          rmGrateBtn.textContent = `REMOVENDO... ${Math.ceil(left)}s`;
          if (left <= 0) {
            clearInterval(rmInterval);
            rmInterval = null;
            const info = G._pendingRemoveGrate;
            G._pendingRemoveGrate = null;
            rmGrateBtn.style.display = 'none';
            if (info && G.pitGrates && G.pitGrateMeshes && G.pitGrateMeshes[info.idx]) {
              G.pitGrates[info.slot] = false;
              G.pitGrateMeshes[info.idx].userData.placedSlot = -1;
              G.holdingItem = 'pitGrate' + info.idx;
              if (typeof G.syncPitGrates === 'function') G.syncPitGrates();
              if (window.GameAudio) window.GameAudio.playClick(620, 0.1);
            }
          }
        }, 100);
      };

      rmGrateBtn.addEventListener('touchstart', startRmHold, { passive: false });
      rmGrateBtn.addEventListener('touchend', stopRmHold, { passive: false });
      rmGrateBtn.addEventListener('touchcancel', stopRmHold, { passive: false });
      rmGrateBtn.addEventListener('mousedown', startRmHold);
      rmGrateBtn.addEventListener('mouseup', stopRmHold);
      rmGrateBtn.addEventListener('mouseleave', stopRmHold);

      G.showGrateRemoveBtn = function () {
        rmGrateBtn.textContent = 'SEGURE 5s PARA REMOVER';
        rmGrateBtn.style.background = 'rgba(185,28,28,0.88)';
        rmGrateBtn.style.display = 'block';
        if (G._hideRmBtnTimer) clearTimeout(G._hideRmBtnTimer);
        G._hideRmBtnTimer = setTimeout(() => {
          if (!rmInterval) {
            rmGrateBtn.style.display = 'none';
            G._pendingRemoveGrate = null;
          }
        }, 8000);
      };

      wrap.appendChild(flipBlockBtn);
      wrap.appendChild(crouchBtn);
      wrap.appendChild(jumpBtn);
      document.body.appendChild(wrap);

      setInterval(() => {
        const isWalk = G.started && G.mode === 'walk';
        wrap.style.display = isWalk ? 'flex' : 'none';
        if (isWalk) {
          const blockLoose = !G.hoistEngineAttached && !(G.assembly && G.assembly.block);
          const holdingBlock = G.holdingItem === 'block';
          let nearBlock = false;
          if (blockLoose && !holdingBlock && G.looseMeshes && G.looseMeshes.block && G.player) {
            const bm = G.looseMeshes.block;
            nearBlock = Math.hypot(G.player.x - bm.position.x, G.player.z - bm.position.z) < 2.2;
          }
          flipBlockBtn.style.display = (blockLoose && (holdingBlock || nearBlock)) ? 'flex' : 'none';
          flipBlockBtn.style.background = G.blockFlipped
            ? 'rgba(34,197,94,0.78)'
            : 'rgba(234,88,12,0.78)';
        }
      }, 150);
    }
  }

  // ==================== IGNIÇÃO E SOM DE PARTIDA REALISTA ====================
  let ignitionFeedbackMsg = null;
  let ignitionFeedbackUntil = 0;

  G.getIgnitionFeedback = function () {
    if (ignitionFeedbackMsg && performance.now() < ignitionFeedbackUntil) {
      return ignitionFeedbackMsg;
    }
    return null;
  };

  G.cycleIgnition = function () {
    if (window.GameAudio && typeof window.GameAudio.init === 'function') {
      window.GameAudio.init();
    }

    const cur = G.ignition || 0;
    if (cur === 0) {
      const hasBatt = !!(G.assembly && G.assembly.battery && (typeof G.isBatteryWired !== 'function' || G.isBatteryWired()));
      if (!hasBatt) {
        ignitionFeedbackMsg = '⚠️ Sem energia! Verifique a bateria e aperte os polos.';
        ignitionFeedbackUntil = performance.now() + 2600;
        if (window.GameAudio) window.GameAudio.playClick(220, 0.08);
        return;
      }
      G.ignition = 1;
      if (window.GameAudio) window.GameAudio.playClick(540, 0.08);
      return;
    }

    if (cur === 1) {
      const hasBatt = !!(G.assembly && G.assembly.battery && (typeof G.isBatteryWired !== 'function' || G.isBatteryWired()));
      const hasStarter = !!(G.assembly && G.assembly.starter);
      if (hasBatt && hasStarter && window.GameAudio && typeof window.GameAudio.playStarter === 'function') {
        window.GameAudio.playStarter();
      } else if (window.GameAudio) {
        window.GameAudio.playClick(200, 0.08);
      }

      const canStart = typeof G.canEngineStart === 'function' ? G.canEngineStart() : true;
      if (canStart) {
        G.ignition = 2;
        ignitionFeedbackMsg = null;
      } else {
        G.ignition = 1;
        const reason = typeof G.getStartFailureReason === 'function' ? G.getStartFailureReason() : 'Falha na partida!';
        ignitionFeedbackMsg = '⚠️ ' + reason;
        ignitionFeedbackUntil = performance.now() + 3200;
      }
      return;
    }

    G.ignition = 0;
    ignitionFeedbackMsg = null;
    if (window.GameAudio) window.GameAudio.playClick(340, 0.08);
  };

  // ==================== INTERAÇÃO AO TOCAR NA MIRA ====================
  function handleWorldTap() {
    const now = performance.now();
    if (now - lastTapTime < 280) return;
    lastTapTime = now;

    if (typeof G.handleCenterTap === 'function') {
      G.handleCenterTap();
      return;
    }

    let t = G.currentTarget;
    if (!t && G.holdingItem && G.holdingItem.startsWith('wheel') && G.ghostMeshes && G.camera) {
      const wheelIds = ['wheelFL', 'wheelFR', 'wheelRL', 'wheelRR'];
      const camPos = G.camera.position;
      const camDir = new THREE.Vector3();
      G.camera.getWorldDirection(camDir);
      const wp = new THREE.Vector3();
      let bestGhost = null;
      let bestDist = 3.2;

      for (let i = 0; i < wheelIds.length; i++) {
        const wid = wheelIds[i];
        const gm = G.ghostMeshes[wid];
        if (!gm || !gm.visible) continue;
        gm.getWorldPosition(wp);
        const toGhost = wp.clone().sub(camPos);
        const dist = toGhost.length();
        if (dist < bestDist && toGhost.normalize().dot(camDir) > 0.86) {
          bestDist = dist;
          bestGhost = gm.userData;
        }
      }
      if (bestGhost) {
        t = bestGhost;
      }
    }

    if (!t) {
      if (G.holdingItem && G.holdingItem.startsWith('wheel')) {
        return;
      }
      if (G.holdingItem || G.heldPump) {
        if (G.heldPump) {
          G.isRefueling = false;
          G.refuelingTarget = null;
          G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
          G.heldPump.nozzleGroup.rotation.set(0, 0, 0);
          G.heldPump.syncHose();
          G.heldPump.updatePumpScreen(G.heldPump.litersDispensed || 0, G.heldPump.totalCost || 0, false);
          G.heldPump = null;
        }
        G.holdingItem = null;
        G.isRefueling = false;
        G.refuelingTarget = null;
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(300, 0.06);
        }
        if (typeof G.syncAssemblyVisuals === 'function') G.syncAssemblyVisuals();
      }
      return;
    }

    if (t.action === 'toggleMotoIgnition' && window.GameMoto && typeof window.GameMoto.toggleMotoIgnition === 'function') {
      window.GameMoto.toggleMotoIgnition();
      return;
    }

    if (t.action === 'pumpNozzle' && t.pump) {
      if (G.heldPump && G.heldPump.id === t.pump.id) {
        G.isRefueling = false;
        G.refuelingTarget = null;
        G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
        G.heldPump.nozzleGroup.rotation.set(0, 0, 0);
        G.heldPump.syncHose();
        G.heldPump.updatePumpScreen(G.heldPump.litersDispensed || 0, G.heldPump.totalCost || 0, false);
        G.heldPump = null;
      } else {
        if (G.heldPump) {
          G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
          G.heldPump.nozzleGroup.rotation.set(0, 0, 0);
          G.heldPump.syncHose();
          G.heldPump.updatePumpScreen(G.heldPump.litersDispensed || 0, G.heldPump.totalCost || 0, false);
        }
        G.holdingItem = null;
        if (typeof G.syncAssemblyVisuals === 'function') G.syncAssemblyVisuals();
        G.isRefueling = false;
        G.refuelingTarget = null;
        G.heldPump = t.pump;
        t.pump.litersDispensed = 0;
        t.pump.totalCost = 0;
        t.pump.updatePumpScreen(0, 0, false);
      }
      return;
    }

    if (t.action === 'refuelMoto') {
      if (G.heldPump) {
        G.isRefueling = !G.isRefueling;
        G.refuelingTarget = G.isRefueling ? 'moto' : null;
        G.heldPump.updatePumpScreen(G.heldPump.litersDispensed || 0, G.heldPump.totalCost || 0, G.isRefueling);
      } else if (G.holdingItem === 'jerrycan') {
        G.isRefueling = !G.isRefueling;
        G.refuelingTarget = G.isRefueling ? 'moto' : null;
      }
      return;
    }

    if (t.action === 'refuelCar') {
      if (!G.parts || !G.parts.fuelDoor || !G.parts.fuelDoor.open) return;
      if (G.heldPump) {
        G.isRefueling = !G.isRefueling;
        G.refuelingTarget = G.isRefueling ? 'car' : null;
        G.heldPump.updatePumpScreen(G.heldPump.litersDispensed || 0, G.heldPump.totalCost || 0, G.isRefueling);
      } else if (G.holdingItem === 'jerrycan') {
        G.isRefueling = !G.isRefueling;
        G.refuelingTarget = G.isRefueling ? 'car' : null;
      }
      return;
    }

    if (t.action === 'toggleFuelDoor' || t.action === 'fuelDoor') {
      if (G.parts && G.parts.fuelDoor) {
        G.parts.fuelDoor.open = !G.parts.fuelDoor.open;
        if (!G.parts.fuelDoor.open) {
          G.isRefueling = false;
          G.refuelingTarget = null;
        }
        if (window.GameAudio && typeof window.GameAudio.playDoorSound === 'function') {
          window.GameAudio.playDoorSound(G.parts.fuelDoor.open);
        }
      }
      return;
    }

    if (t.action === 'hoodLatch') {
      G.hoodUnlocked = !G.hoodUnlocked;
      if (window.GameAudio) {
        if (typeof window.GameAudio.playHoodLatchSound === 'function') {
          window.GameAudio.playHoodLatchSound();
        } else {
          window.GameAudio.playClick(G.hoodUnlocked ? 520 : 300, 0.08);
        }
      }
      return;
    }

    if (G.parts && G.parts[t.action]) {
      const pObj = G.parts[t.action];
      const isAttached = !G.assembly || G.assembly[t.action] !== false;

      if (t.action === 'hood' && isAttached) {
        if (!pObj.open && !G.hoodUnlocked) {
          if (window.GameAudio) window.GameAudio.playClick(180, 0.07);
          return;
        }
        pObj.open = !pObj.open;
        if (window.GameAudio && typeof window.GameAudio.playHoodSound === 'function') {
          window.GameAudio.playHoodSound(pObj.open);
        }
        if (!pObj.open) {
          G.hoodUnlocked = false;
        }
      } else if (isAttached) {
        pObj.open = !pObj.open;
      } else {
        pObj.hingeOpen = !pObj.hingeOpen;
      }

      if (window.GameAudio && typeof window.GameAudio.playDoorSound === 'function') {
        window.GameAudio.playDoorSound(isAttached ? pObj.open : pObj.hingeOpen);
      }
      return;
    }

    if (t.action === 'toggleDetranDoor') {
      if (G.detranIsOpen === false) {
        if (typeof showNotification === 'function') {
          showNotification('🔒 DETRAN fechado! Horário: 08:00 às 18:00.');
        }
        return;
      }
      if (window.GameDetran && typeof window.GameDetran.toggleDoor === 'function') {
        window.GameDetran.toggleDoor();
      }
      if (window.GameAudio && typeof window.GameAudio.playDoorSound === 'function') {
        window.GameAudio.playDoorSound(!!(G.detranDoors && G.detranDoors.open));
      }
      return;
    }

    if (t.action === 'openDetranModal') {
      if (window.GameDetran && typeof window.GameDetran.openModal === 'function') {
        window.GameDetran.openModal();
      }
      return;
    }

    if (t.action === 'openCargoModal') {
      const storageId = t.storageId || 'trunk';
      const trunkOpen = (G.parts && G.parts.trunk && G.parts.trunk.open) || (G.assembly && G.assembly.trunk === false);
      if (storageId === 'trunk' && !trunkOpen) {
        if (window.GameAudio) window.GameAudio.playClick(180, 0.06);
        return;
      }
      if (typeof G.openCargoModal === 'function') {
        G.openCargoModal(storageId);
      }
      return;
    }

    // Se a mira visual estiver mostrando "Abrir Porta-Malas (300 L)", abre o modal mesmo se outro objeto (como ghost de Encaixar) estiver em G.currentTarget
    const aimHintEl = document.getElementById('aim-hint');
    if (aimHintEl && !aimHintEl.classList.contains('hidden') && aimHintEl.textContent && aimHintEl.textContent.includes('300 L')) {
      const trunkOpenNow = (G.parts && G.parts.trunk && G.parts.trunk.open) || (G.assembly && G.assembly.trunk === false);
      if (trunkOpenNow && typeof G.openCargoModal === 'function') {
        G.openCargoModal('trunk');
        return;
      }
    }

    if ((t.action === 'coffeeCupDispenser' || t.action === 'coffeeMugDispenser' || t.action === 'coffeeThermos') && typeof G.handleCoffeeAction === 'function') {
      G.handleCoffeeAction(t.action);
      return;
    }

    if (t.action === 'pickupCoffeeCup' && typeof G.pickupCoffeeCup === 'function') {
      G.pickupCoffeeCup();
      return;
    }

    if (t.action === 'toggleHouseOpenable' && t.openable) {
      t.openable.open = !t.openable.open;
      if (window.GameAudio && typeof window.GameAudio.playDoorSound === 'function') {
        window.GameAudio.playDoorSound(t.openable.open);
      }
      return;
    }

    if (t.action === 'toolboxPickup' || t.action === 'openToolbox') {
      const modal = document.getElementById('toolbox-modal');
      if (modal) modal.classList.remove('hidden');
      return;
    }
    if (t.action === 'toolboxToggleLid') {
      G.toolboxOpen = !G.toolboxOpen;
      if (window.GameAudio) window.GameAudio.playClick(460, 0.08);
      if (typeof G.syncAssemblyVisuals === 'function') G.syncAssemblyVisuals();
      return;
    }
    if (t.action === 'toolboxTakeWrench') {
      G.holdingItem = 'wrench';
      if (window.GameAudio) window.GameAudio.playClick(620, 0.07);
      if (typeof G.syncAssemblyVisuals === 'function') G.syncAssemblyVisuals();
      return;
    }
    if (t.action === 'toolboxReturnWrench') {
      G.holdingItem = null;
      if (window.GameAudio) window.GameAudio.playClick(420, 0.07);
      if (typeof G.syncAssemblyVisuals === 'function') G.syncAssemblyVisuals();
      return;
    }

    if (t.action === 'bolt' && G.holdingItem === 'wrench') {
      const tighten = G.ratchetTighten !== false;
      if (tighten && t.tightness < 3) {
        t.tightness++;
        if (window.GameAudio) window.GameAudio.playClick(740, 0.06);
      } else if (!tighten && t.tightness > 0) {
        t.tightness--;
        if (window.GameAudio) window.GameAudio.playClick(520, 0.06);
      }
      if (typeof G.syncAssemblyVisuals === 'function') G.syncAssemblyVisuals();
      return;
    }

    if (t.action === 'pickupPart' && t.partId) {
      G.holdingItem = t.partId;
      if (window.GameAudio) window.GameAudio.playClick(410, 0.06);
      if (typeof G.syncAssemblyVisuals === 'function') G.syncAssemblyVisuals();
      return;
    }
    if (t.action === 'pickupFluid' && t.fluidId) {
      G.holdingItem = t.fluidId;
      if (window.GameAudio) window.GameAudio.playClick(410, 0.06);
      return;
    }
    if (t.action === 'placePitGrate' && typeof t.slotIndex === 'number') {
      if (typeof G.holdingItem === 'string' && G.holdingItem.startsWith('pitGrate')) {
        const heldIdx = parseInt(G.holdingItem.replace('pitGrate', ''), 10);
        if (!Array.isArray(G.pitGrates)) G.pitGrates = [false, false, false, false];
        if (!G.pitGrates[t.slotIndex] && G.pitGrateMeshes && G.pitGrateMeshes[heldIdx]) {
          // Troca o índice visual se necessário para manter a posição exata do slot
          G.pitGrates[t.slotIndex] = true;
          const slotPos = G.pitGrateGhosts[t.slotIndex].position;
          G.pitGrateMeshes[heldIdx].position.set(slotPos.x, 0.028, slotPos.z);
          G.pitGrateMeshes[heldIdx].userData.pitPos = [slotPos.x, 0.028, slotPos.z];
          G.pitGrateMeshes[heldIdx].userData.placedSlot = t.slotIndex;
          G.holdingItem = null;
          if (typeof G.syncPitGrates === 'function') G.syncPitGrates();
          if (window.GameAudio) window.GameAudio.playClick(540, 0.08);
        }
      }
      return;
    }

    if (t.action === 'pickupPitGrate' && typeof t.grateIndex === 'number') {
      if (!Array.isArray(G.pitGrates)) G.pitGrates = [false, false, false, false];
      const gm = G.pitGrateMeshes && G.pitGrateMeshes[t.grateIndex];
      const placedSlot = (gm && typeof gm.userData.placedSlot === 'number') ? gm.userData.placedSlot : -1;
      if (placedSlot >= 0 && G.pitGrates[placedSlot]) {
        // Mostra botão na tela: segurar 5 segundos para remover a grelha encaixada
        G._pendingRemoveGrate = { idx: t.grateIndex, slot: placedSlot };
        if (typeof G.showGrateRemoveBtn === 'function') {
          G.showGrateRemoveBtn(t.grateIndex, placedSlot);
        }
        if (window.GameAudio) window.GameAudio.playClick(320, 0.06);
        return;
      }
      // Solta no chão: 1 toque pega na mão para levar ou guardar onde quiser
      if (!G.holdingItem) {
        G.holdingItem = 'pitGrate' + t.grateIndex;
        if (typeof G.syncPitGrates === 'function') G.syncPitGrates();
        if (window.GameAudio) window.GameAudio.playClick(460, 0.07);
      }
      return;
    }

    if (t.action === 'installPart' && t.partId && (G.holdingItem || (t.partId === 'block' && G.hoistEngineAttached))) {
      const matches = t.partId === 'block'
        ? !!G.hoistEngineAttached
        : (t.partId.startsWith('wheel')
            ? (G.holdingItem && G.holdingItem.startsWith('wheel'))
            : (t.partId === G.holdingItem));
      if (matches && G.assembly) {
        if (t.partId.startsWith('wheel')) {
          const wheelCornerMap = { wheelFL: 'FL', wheelFR: 'FR', wheelRL: 'RL', wheelRR: 'RR' };
          const neededCorner = wheelCornerMap[t.partId];
          const liftedByCorner = G.jackCorner === neededCorner && (G.jackLift || 0) > 0.5;
          const liftedByRearDiff = (neededCorner === 'RL' || neededCorner === 'RR') && G.jackCorner === 'REAR' && (G.jackLift || 0) > 0.5;
          if (!liftedByCorner && !liftedByRearDiff) {
            if (window.GameAudio) window.GameAudio.playClick(220, 0.08);
            return;
          }
          const heldWheelId = G.holdingItem;
          if (heldWheelId !== t.partId && G.looseMeshes && G.looseMeshes[heldWheelId] && G.looseMeshes[t.partId]) {
            const tempMesh = G.looseMeshes[t.partId];
            G.looseMeshes[t.partId] = G.looseMeshes[heldWheelId];
            G.looseMeshes[heldWheelId] = tempMesh;
            G.looseMeshes[t.partId].traverse((c) => {
              if (c.userData && c.userData.partId) c.userData.partId = t.partId;
            });
            G.looseMeshes[heldWheelId].traverse((c) => {
              if (c.userData && c.userData.partId) c.userData.partId = heldWheelId;
            });
          }
        }
        G.assembly[t.partId] = true;
        if (t.partId === 'block') {
          G.hoistEngineAttached = false;
          // Preserva o aperto dos parafusos da bancada (_bench) ao instalar o bloco no cofre
          if (Array.isArray(G.bolts)) {
            const benchTightness = {};
            G.bolts.forEach((b) => {
              if (b.boltKey && b.boltKey.endsWith('_bench')) {
                const baseKey = b.boltKey.replace(/_bench$/, '');
                benchTightness[baseKey] = b.tightness;
              }
            });
            G.bolts.forEach((b) => {
              if (b.boltKey && !b.boltKey.endsWith('_bench') && typeof benchTightness[b.boltKey] === 'number') {
                b.tightness = benchTightness[b.boltKey];
              }
            });
          }
        }
        G.holdingItem = null;
        if (window.GameAudio) window.GameAudio.playClick(580, 0.08);
        if (typeof G.syncAssemblyVisuals === 'function') G.syncAssemblyVisuals();
      }
      return;
    }
    if (t.action === 'detachPart' && t.partId && G.assembly) {
      const blockInCar = !!(G.assembly && G.assembly.block);
      const isChassisPart = (t.partId === 'differential' || t.partId === 'driveshaft' || t.partId === 'frontBumper' || t.partId === 'rearBumper' || t.partId === 'doorPanelL' || t.partId === 'doorPanelR' || t.partId.startsWith('wheel'));
      const anyTight = (G.bolts || []).some((b) => {
        if (b.partId !== t.partId || b.tightness <= 0) return false;
        const isBenchBolt = b.boltKey && b.boltKey.endsWith('_bench');
        return (blockInCar || isChassisPart) ? !isBenchBolt : isBenchBolt;
      });
      const reason = typeof G.getDetachBlockReason === 'function' ? G.getDetachBlockReason(t.partId) : null;
      if (!anyTight && !reason) {
        G.assembly[t.partId] = false;
        G.holdingItem = t.partId;
        if (window.GameAudio) window.GameAudio.playClick(360, 0.08);
        if (typeof G.syncAssemblyVisuals === 'function') G.syncAssemblyVisuals();
      }
      return;
    }

    if (t.action === 'fillCoolant' && G.holdingItem === 'coolantBottle') {
      if (!G.fluidBottleLevels) G.fluidBottleLevels = {};
      const lvl = typeof G.fluidBottleLevels.coolantBottle === 'number' ? G.fluidBottleLevels.coolantBottle : 100;
      if (lvl <= 0) {
        if (window.GameAudio) window.GameAudio.playClick(220, 0.08);
        return;
      }
      if ((G.coolant || 0) < 100) {
        const add = Math.min(25, lvl, 100 - (G.coolant || 0));
        G.coolant = Math.min(100, (G.coolant || 0) + add);
        G.fluidBottleLevels.coolantBottle = Math.max(0, lvl - add);
        if (window.GameAudio) window.GameAudio.playClick(320, 0.09);
      }
      return;
    }
    if (t.action === 'fillEngineOil' && G.holdingItem && G.holdingItem.startsWith('oilBottle')) {
      if (!G.oilBottleLevels) G.oilBottleLevels = {};
      const lvl = typeof G.oilBottleLevels[G.holdingItem] === 'number' ? G.oilBottleLevels[G.holdingItem] : 100;
      if (lvl <= 0) {
        if (window.GameAudio) window.GameAudio.playClick(220, 0.08);
        return;
      }
      if ((G.engineOil || 0) < 100) {
        const add = Math.min(25, 100 - (G.engineOil || 0));
        G.engineOil = Math.min(100, (G.engineOil || 0) + add);
        G.oilBottleLevels[G.holdingItem] = 0;
        if (window.GameAudio) window.GameAudio.playClick(300, 0.09);
        if (typeof G.updateOilSticker === 'function') G.updateOilSticker();
      }
      return;
    }
    if (t.action === 'fillBrakeFluid' && G.holdingItem === 'brakeBottle') {
      if (!G.fluidBottleLevels) G.fluidBottleLevels = {};
      const lvl = typeof G.fluidBottleLevels.brakeBottle === 'number' ? G.fluidBottleLevels.brakeBottle : 100;
      if (lvl <= 0) {
        if (window.GameAudio) window.GameAudio.playClick(220, 0.08);
        return;
      }
      if ((G.brakeFluid || 0) < 100) {
        const add = Math.min(25, lvl, 100 - (G.brakeFluid || 0));
        G.brakeFluid = Math.min(100, (G.brakeFluid || 0) + add);
        G.fluidBottleLevels.brakeBottle = Math.max(0, lvl - add);
        if (window.GameAudio) window.GameAudio.playClick(330, 0.09);
      }
      return;
    }
    if (t.action === 'fillDiffOil' && G.holdingItem === 'diffOilBottle') {
      if (!G.fluidBottleLevels) G.fluidBottleLevels = {};
      const lvl = typeof G.fluidBottleLevels.diffOilBottle === 'number' ? G.fluidBottleLevels.diffOilBottle : 100;
      if (lvl <= 0) {
        if (window.GameAudio) window.GameAudio.playClick(220, 0.08);
        return;
      }
      if ((G.diffOil || 0) < 100) {
        const add = Math.min(25, lvl, 100 - (G.diffOil || 0));
        G.diffOil = Math.min(100, (G.diffOil || 0) + add);
        G.fluidBottleLevels.diffOilBottle = Math.max(0, lvl - add);
        if (window.GameAudio) window.GameAudio.playClick(290, 0.09);
        if (typeof G.updateDiffOilSticker === 'function') G.updateDiffOilSticker();
      }
      return;
    }
    if (t.action === 'drainMotoOil' && window.GameMoto && typeof window.GameMoto.drainMotoOil === 'function') {
      window.GameMoto.drainMotoOil();
      if (window.GameAudio) window.GameAudio.playClick(360, 0.08);
      return;
    }
    if (t.action === 'fillMotoOil' && window.GameMoto && typeof window.GameMoto.fillMotoOil === 'function') {
      window.GameMoto.fillMotoOil();
      if (window.GameAudio) window.GameAudio.playClick(300, 0.09);
      return;
    }

    if (t.action === 'jackBody') {
      if (G.jackCorner) {
        if ((G.jackLift || 0) <= 0.5) {
          G.jackCorner = null;
          G.jackDetachCooldown = performance.now() + 900;
        }
      } else {
        G.holdingItem = 'jack';
      }
      return;
    }
    if (t.action === 'placeJack' && G.holdingItem === 'jack') {
      G.jackCorner = t.corner;
      G.jackLift = 0;
      G.holdingItem = null;
      if (typeof G.syncAssemblyVisuals === 'function') G.syncAssemblyVisuals();
      return;
    }
    if (t.action === 'jackPump' && G.jackCorner) {
      G.jackLift = (G.jackLift || 0) > 0.5 ? 0 : 1;
      if (window.GameAudio) window.GameAudio.playClick(280, 0.09);
      return;
    }
    if (t.action === 'hoistBody') {
      G.holdingItem = G.holdingItem === 'hoist' ? null : 'hoist';
      return;
    }
    if (t.action === 'hoistPump') {
      if (typeof G.pumpHoist === 'function') G.pumpHoist();
      else G.hoistLift = (G.hoistLift || 0) > 0.5 ? 0 : 1;
      return;
    }
    if (t.action === 'hoistHookEngine') {
      if (typeof G.toggleHoistEngine === 'function') G.toggleHoistEngine();
      else G.hoistEngineAttached = !G.hoistEngineAttached;
      return;
    }

    if (t.action === 'toggleHandbrake') {
      if (typeof G.toggleHandbrake === 'function') G.toggleHandbrake();
      else G.handbrake = !G.handbrake;
      return;
    }
    if (t.action === 'ignition') {
      G.cycleIgnition();
      return;
    }
    if (t.action === 'headlights') {
      const isMotoNow = G.mode === 'moto' || (G.mode === 'drive' && G.activeVehicle === 'moto');
      if (isMotoNow) G.motoHeadlights = !G.motoHeadlights;
      else {
        G.headlights = !G.headlights;
        if (!G.headlights) G.highBeams = false;
      }
      if (window.GameAudio) window.GameAudio.playClick(600, 0.06);
      return;
    }
    if (t.action === 'highBeams') {
      if (!G.headlights) {
        if (window.GameAudio) window.GameAudio.playClick(260, 0.05);
        return;
      }
      G.highBeams = !G.highBeams;
      if (window.GameAudio) window.GameAudio.playClick(G.highBeams ? 760 : 520, 0.06);
      if (typeof G.updateCockpitGauges === 'function') G.updateCockpitGauges();
      return;
    }
    if (t.action === 'exitCar' && typeof G.exitVehicle === 'function') {
      G.exitVehicle();
      return;
    }
    if (t.action === 'enterDriverSeat' && typeof G.enterCar === 'function') {
      G.enterCar();
      return;
    }
    if (t.action === 'titanMoto' && typeof G.enterMoto === 'function') {
      G.enterMoto();
    }
  }

  // ==================== ANIMAÇÃO DAS PORTAS E JANELAS DA CASA ====================
  function updateHouseOpenables(dt) {
    const list = G.houseOpenables;
    if (!list || list.length === 0) return;
    const speed = 1 - Math.exp(-9 * dt);
    for (let i = 0; i < list.length; i++) {
      const entry = list[i];
      if (!entry || !entry.pivot) continue;
      const target = entry.open ? 1 : 0;
      if (Math.abs(entry.anim - target) > 0.0005) {
        entry.anim += (target - entry.anim) * speed;
      } else {
        entry.anim = target;
      }
      entry.pivot.rotation.y = (entry.baseRotY || 0) + (entry.openRotY || 0) * entry.anim;
      entry.pivot.rotation.x = (entry.baseRotX || 0) + (entry.openRotX || 0) * entry.anim;
      if (typeof entry.extraUpdater === 'function') {
        entry.extraUpdater(entry.anim);
      }
    }
  }

  // ==================== CÂMERA DE VITRINE DO BARÃO 76 NO MENU INICIAL ====================
  function ensureMenuTurntable() {
    if (!G.scene || !G.carGroup) return null;
    if (G._menuTurntable && G._menuTurntable.group) return G._menuTurntable;

    const group = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(3.15, 3.35, 0.18, 48);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.65
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = 0.09;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    const ringGeo = new THREE.TorusGeometry(3.12, 0.045, 12, 64);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.4
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = 0.18;
    group.add(ringMesh);

    const stripeGeo = new THREE.RingGeometry(1.8, 1.92, 48);
    const stripeMat = new THREE.MeshBasicMaterial({
      color: 0x334155,
      side: THREE.DoubleSide
    });
    const stripeMesh = new THREE.Mesh(stripeGeo, stripeMat);
    stripeMesh.rotation.x = -Math.PI / 2;
    stripeMesh.position.y = 0.185;
    group.add(stripeMesh);

    G.scene.add(group);
    G._menuTurntable = {
      group,
      saved: false,
      origPos: new THREE.Vector3(),
      origRotY: 0,
      angle: 0.65
    };
    return G._menuTurntable;
  }

  function exitMenuTurntable() {
    const tt = G._menuTurntable;
    if (!tt) return;
    if (tt.group) tt.group.visible = false;
    if (tt.saved && G.carGroup) {
      G.carGroup.position.copy(tt.origPos);
      G.carGroup.rotation.y = tt.origRotY;
      tt.saved = false;
    }
  }

  function updateStartMenuCamera(dt) {
    if (!G.camera || !G.carGroup) return;
    const tt = ensureMenuTurntable();
    if (!tt) return;

    if (!tt.saved) {
      tt.origPos.copy(G.carGroup.position);
      tt.origRotY = G.carGroup.rotation.y;
      tt.saved = true;
      tt.group.position.set(tt.origPos.x, tt.origPos.y, tt.origPos.z);
    }

    tt.group.visible = true;
    tt.angle += dt * 0.42;

    G.carGroup.position.set(tt.origPos.x, tt.origPos.y + 0.18, tt.origPos.z);
    G.carGroup.rotation.y = tt.angle;
    tt.group.rotation.y = tt.angle;

    const cx = tt.origPos.x;
    const cy = tt.origPos.y;
    const cz = tt.origPos.z;
    G.camera.position.set(cx + 0.25, cy + 1.95, cz + 5.7);
    G.camera.up.set(0, 1, 0);
    G.camera.lookAt(cx, cy + 0.62, cz);

    if (G.sunLight) {
      G.sunLight.position.set(cx + 12, 28, cz + 18);
      G.sunLight.target.position.set(cx, cy + 0.5, cz);
      G.sunLight.target.updateMatrixWorld();
    }
  }

  // ==================== TELA INICIAL E MENU ====================
  function showGameHUD() {
    const startScreen = document.getElementById('start-screen');
    const hud = document.getElementById('hud');
    if (startScreen) startScreen.classList.add('hidden');
    if (hud) hud.classList.remove('hidden');
  }

  function returnToStartMenu() {
    if (window.GameSave && G.started) {
      window.GameSave.save();
    }
    G.started = false;
    location.reload();
    return;
    G.isRefueling = false;
    G.refuelingTarget = null;
    G.input.gas = false;
    G.input.brake = false;
    G.input.left = false;
    G.input.right = false;
    G.input.wheelie = false;
    G.input.grau = false;
    G.input.joyX = 0;
    G.input.joyY = 0;

    const dotsMenu = document.getElementById('dev-dots-menu');
    if (dotsMenu) dotsMenu.classList.add('hidden');

    const startScreen = document.getElementById('start-screen');
    const hud = document.getElementById('hud');
    const btnContinue = document.getElementById('btn-continue');
    if (hud) hud.classList.add('hidden');
    if (startScreen) startScreen.classList.remove('hidden');
    if (btnContinue && window.GameSave) {
      btnContinue.classList.toggle('hidden', !window.GameSave.hasSave());
    }
  }

  function applyDisassembledNewGameState() {
    const dz = -28;
    const carX = 5.2;
    const carZ = -12.8 + dz; // -40.8

    G.mode = 'walk';
    G.activeVehicle = null;
    G.holdingItem = null;
    G.heldPump = null;
    G.isRefueling = false;
    G.refuelingTarget = null;
    G.gear = 'N';
    G.speed = 0;
    G.rpm = 0;
    G.ignition = 0;
    G.headlights = false;
    G.highBeams = false;
    G.handbrake = true;
    G.jackCorner = null;
    G.jackLift = 0;
    G.hoistEngineAttached = false;
    G.hoistLift = 0;
    G.money = 3000;
    G.fuel = 15;
    G.coolant = 0;
    G.engineOil = 0;
    G.brakeFluid = 0;
    G.battery = 12.6;

    if (G.carGroup) {
      G.carGroup.position.set(carX, 0, carZ);
      G.carGroup.rotation.set(0, 0, 0);
    }

    if (G.player) {
      G.player.x = carX - 1.9;
      G.player.y = 1.68;
      G.player.z = carZ + 2.6;
      G.player.yaw = -0.55;
      G.player.pitch = -0.10;
    }

    if (G.assembly) {
      Object.keys(G.assembly).forEach((k) => {
        G.assembly[k] = (k === 'frontBumper' || k === 'rearBumper' || k === 'doorPanelL' || k === 'doorPanelR');
      });
    }
    if (G.bolts) {
      G.bolts.forEach((b) => {
        b.tightness = (b.partId === 'frontBumper' || b.partId === 'rearBumper' || b.partId === 'doorPanelL' || b.partId === 'doorPanelR') ? 3 : 0;
      });
    }
    if (G.looseMeshes) {
      Object.keys(G.looseMeshes).forEach((pid) => {
        const m = G.looseMeshes[pid];
        if (m && Array.isArray(m.userData.defaultPos)) {
          m.position.set(m.userData.defaultPos[0], m.userData.defaultPos[1], m.userData.defaultPos[2]);
          m.rotation.set(0, 0, 0);
        }
      });
    }
  }

  function startNewGame(assembled) {
    const chosenColor = G.carColor;
    exitMenuTurntable();
    if (typeof G.resetWorldAndCar === 'function') {
      G.resetWorldAndCar(assembled);
    }

    G.carColor = chosenColor;
    G.valveCoverColor = chosenColor;
    if (typeof G.setCarColor === 'function') {
      G.setCarColor(chosenColor);
    }

    if (!assembled) {
      applyDisassembledNewGameState();
    } else {
      G.mode = 'walk';
      G.activeVehicle = null;
      G.holdingItem = null;
      G.heldPump = null;
      G.isRefueling = false;
      G.refuelingTarget = null;
      G.gear = 'N';
      if (G.assembly) {
        Object.keys(G.assembly).forEach((k) => { G.assembly[k] = true; });
      }
      if (G.bolts) {
        G.bolts.forEach((b) => { b.tightness = 3; });
      }
      G.money = 3000;
      G.fuel = 100;
      G.coolant = 100;
      G.engineOil = 100;
      G.diffOil = 100;
      G.brakeFluid = 100;
      G.battery = 12.6;
      G.jerrycanFuel = 100;
      G.oilBottleLevels = {
        oilBottle1: 0,
        oilBottle2: 0,
        oilBottle3: 0,
        oilBottle4: 0
      };
      G.fluidBottleLevels = {
        coolantBottle: 0,
        brakeBottle: 0,
        diffOilBottle: 0
      };
    }

    if (typeof G.syncAssemblyVisuals === 'function') {
      G.syncAssemblyVisuals();
    }

    G.motoFuel = 100;
    G.motoOdometer = 0;
    G.motoWheelie = 0;
    G.motoWheelieAngle = 0;
    G.motoWheelieHold = 0;
    G.motoSpeed = 0;
    G.motoIgnition = true;

    G.started = true;
    showGameHUD();
    if (window.GameSave) window.GameSave.save();
  }

  function bindInstantTap(el, handler) {
    if (!el) return;
    let lastTouchAt = 0;
    let lastCallAt = 0;
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      lastTouchAt = now;
      G._lastTouchTapAt = now;
      if (now - lastCallAt < 250) return;
      lastCallAt = now;
      handler(e);
    }, { passive: false });
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const now = performance.now();
      if (now - lastTouchAt < 500 || now - (G._lastTouchTapAt || 0) < 350) return;
      if (now - lastCallAt < 250) return;
      lastCallAt = now;
      handler(e);
    });
  }

  function setupStartMenu() {
    const swatches = document.querySelectorAll('#color-swatches .swatch');
    swatches.forEach((btn) => {
      const selectSwatch = () => {
        swatches.forEach((s) => s.classList.remove('active'));
        btn.classList.add('active');
        const hex = Number(btn.getAttribute('data-color'));
        if (!Number.isNaN(hex)) {
          G.carColor = hex;
          G.valveCoverColor = hex;
          if (typeof G.setCarColor === 'function') {
            G.setCarColor(hex);
          }
        }
      };
      bindInstantTap(btn, selectSwatch);
    });

    function loadFromSlot(slot) {
      exitMenuTurntable();
      if (!window.GameSave || !window.GameSave.load(slot)) return false;
      if (typeof G.setCarColor === 'function' && typeof G.carColor === 'number') {
        G.setCarColor(G.carColor);
      }
      if (typeof G.updateCarPlateVisual === 'function') {
        G.updateCarPlateVisual(G.carPlateText || 'ABC1D23', !!G.carPlated);
      }
      // Desbuga o personagem se ele tiver salvo dentro do Cantinho do Café
      if (G.player && Math.abs(G.player.x - (-4492.2)) < 1.2 && Math.abs(G.player.z - 24.8) < 1.5) {
        G.player.x = -4490.2;
        G.player.z = 23.2;
      }
      G.started = true;
      showGameHUD();
      return true;
    }

    const slotsModal = document.getElementById('save-slots-modal');
    const slotsTitle = document.getElementById('save-slots-title');
    const slotsSubtitle = document.getElementById('save-slots-subtitle');
    const slotsList = document.getElementById('save-slots-list');
    const slotsMsg = document.getElementById('save-slots-msg');
    const closeSlotsX = document.getElementById('close-save-slots-x');
    const importInput = document.getElementById('save-import-file');
    const backupBox = document.getElementById('save-backup-box');
    const backupTitle = document.getElementById('save-backup-title');
    const backupText = document.getElementById('save-backup-text');
    const backupAction = document.getElementById('save-backup-action');
    const backupFileBtn = document.getElementById('save-backup-file-btn');
    const backupClose = document.getElementById('save-backup-close');
    let backupMode = 'export';
    let pendingImportSlot = 1;
    let currentModalMode = 'continue'; // 'continue' | 'new' | 'quick'

    if (closeSlotsX && slotsModal) {
      closeSlotsX.addEventListener('click', () => {
        if (backupBox) backupBox.classList.add('hidden');
        slotsModal.classList.add('hidden');
      });
    }
    if (backupClose && backupBox) {
      backupClose.addEventListener('click', () => backupBox.classList.add('hidden'));
    }
    if (backupFileBtn && importInput) {
      backupFileBtn.addEventListener('click', () => importInput.click());
    }
    if (backupAction && backupText) {
      backupAction.addEventListener('click', () => {
        if (backupMode === 'export') {
          backupText.select();
          backupText.setSelectionRange(0, backupText.value.length);
          const done = () => {
            if (slotsMsg) {
              slotsMsg.style.color = '#4ade80';
              slotsMsg.textContent = '✅ Código copiado! Cole no WhatsApp ou Bloco de Notas.';
            }
          };
          if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(backupText.value).then(done).catch(() => {
              document.execCommand('copy');
              done();
            });
          } else {
            document.execCommand('copy');
            done();
          }
        } else {
          const ok = window.GameSave.importSlotFromJson(pendingImportSlot, backupText.value.trim());
          if (slotsMsg) {
            slotsMsg.style.color = ok ? '#4ade80' : '#f87171';
            slotsMsg.textContent = ok
              ? `✅ Save restaurado no Slot ${pendingImportSlot}!`
              : '❌ Código de backup inválido.';
          }
          if (ok) {
            if (backupBox) backupBox.classList.add('hidden');
            const bc = document.getElementById('btn-continue');
            if (bc && window.GameSave.hasSave()) bc.classList.remove('hidden');
            renderSaveSlotsModal(currentModalMode);
          }
        }
      });
    }

    if (importInput) {
      importInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file || !window.GameSave) return;
        const reader = new FileReader();
        reader.onload = () => {
          const ok = window.GameSave.importSlotFromJson(pendingImportSlot, String(reader.result || ''));
          if (slotsMsg) {
            slotsMsg.style.color = ok ? '#4ade80' : '#f87171';
            slotsMsg.textContent = ok
              ? `✅ Backup importado para o Slot ${pendingImportSlot}!`
              : '❌ Arquivo de save inválido.';
          }
          const bc = document.getElementById('btn-continue');
          if (bc && window.GameSave.hasSave()) bc.classList.remove('hidden');
          renderSaveSlotsModal(currentModalMode);
        };
        reader.readAsText(file);
        importInput.value = '';
      });
    }

    function renderSaveSlotsModal(mode) {
      currentModalMode = mode;
      if (!slotsModal || !slotsList || !window.GameSave) return;
      if (slotsMsg) slotsMsg.textContent = '';

      const _t = (k, fb) => (window.GameI18n && window.GameI18n.t) ? window.GameI18n.t(k) : fb;
      if (mode === 'continue') {
        if (slotsTitle) slotsTitle.textContent = _t('slots_continue_title', '▶ Continuar — Memory Card');
        if (slotsSubtitle) slotsSubtitle.textContent = _t('slots_continue_sub', 'Escolha o save que deseja jogar ou faça backup:');
      } else {
        const titleKey = mode === 'quick' ? 'slots_quick_title' : 'slots_new_title';
        const fbLabel = mode === 'quick' ? 'Iniciar Montado' : 'Novo Jogo';
        if (slotsTitle) slotsTitle.textContent = _t(titleKey, `✨ ${fbLabel} — Escolha o Slot`);
        if (slotsSubtitle) slotsSubtitle.textContent = _t('slots_new_sub', 'Escolha um slot vazio ou sobreponha um save antigo:');
      }

      const slots = window.GameSave.getAllSlots();
      slotsList.innerHTML = '';

      slots.forEach((info) => {
        const card = document.createElement('div');
        card.style.cssText = 'background:#1e293b;border:1px solid ' + (info.empty ? '#334155' : '#22c55e') + ';border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;';

        const top = document.createElement('div');
        top.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';

        const infoDiv = document.createElement('div');
        if (info.empty) {
          infoDiv.innerHTML = `<div style="font-size:13px;font-weight:800;color:#94a3b8;">Slot ${info.slot} — Vazio</div><div style="font-size:11px;color:#64748b;">Disponível para novo save</div>`;
        } else {
          const moneyStr = Number(info.money || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          const dateStr = info.savedAt ? new Date(info.savedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
          infoDiv.innerHTML = `<div style="font-size:13px;font-weight:800;color:#4ade80;">Slot ${info.slot} • Nível ${info.playerLevel}</div><div style="font-size:12px;color:#f8fafc;">💰 R$ ${moneyStr}</div>` + (dateStr ? `<div style="font-size:10px;color:#94a3b8;">Salvo: ${dateStr}</div>` : '');
        }
        top.appendChild(infoDiv);

        const actions = document.createElement('div');
        actions.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';

        if (mode === 'continue') {
          if (!info.empty) {
            const playBtn = document.createElement('button');
            playBtn.type = 'button';
            playBtn.className = 'btn btn-green';
            playBtn.style.cssText = 'padding:6px 12px;font-size:12px;';
            playBtn.textContent = '▶ Jogar';
            playBtn.addEventListener('click', () => {
              slotsModal.classList.add('hidden');
              loadFromSlot(info.slot);
            });
            actions.appendChild(playBtn);

            const expBtn = document.createElement('button');
            expBtn.type = 'button';
            expBtn.className = 'btn';
            expBtn.style.cssText = 'padding:6px 10px;font-size:11px;background:#0284c7;';
            expBtn.textContent = '💾 Exportar';
            expBtn.addEventListener('click', () => {
              const raw = window.GameSave.getSlotRawJson ? window.GameSave.getSlotRawJson(info.slot) : null;
              window.GameSave.exportSlotToFile(info.slot);
              if (backupBox && backupText && raw) {
                backupMode = 'export';
                backupTitle.textContent = `💾 Backup do Slot ${info.slot} (Copie e guarde)`;
                backupText.value = raw;
                backupText.readOnly = true;
                backupAction.textContent = '📋 Copiar Código';
                if (backupFileBtn) backupFileBtn.classList.add('hidden');
                backupBox.classList.remove('hidden');
              }
              if (slotsMsg) {
                slotsMsg.style.color = raw ? '#4ade80' : '#f87171';
                slotsMsg.textContent = raw
                  ? '✅ Backup gerado abaixo! Toque em "Copiar Código".'
                  : '❌ Não foi possível exportar este slot.';
              }
            });
            actions.appendChild(expBtn);
          }

          const impBtn = document.createElement('button');
          impBtn.type = 'button';
          impBtn.className = 'btn';
          impBtn.style.cssText = 'padding:6px 10px;font-size:11px;background:#475569;';
          impBtn.textContent = '📂 Importar';
          impBtn.addEventListener('click', () => {
            pendingImportSlot = info.slot;
            if (backupBox && backupText) {
              backupMode = 'import';
              backupTitle.textContent = `📂 Importar para o Slot ${info.slot}`;
              backupText.value = '';
              backupText.readOnly = false;
              backupAction.textContent = '✅ Restaurar Save';
              if (backupFileBtn) backupFileBtn.classList.remove('hidden');
              backupBox.classList.remove('hidden');
            } else if (importInput) {
              importInput.click();
            }
          });
          actions.appendChild(impBtn);

          if (!info.empty) {
            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn btn-red';
            delBtn.style.cssText = 'padding:6px 10px;font-size:12px;';
            delBtn.title = `Apagar Slot ${info.slot}`;
            delBtn.textContent = '🗑️';
            delBtn.addEventListener('click', () => {
              const ok = window.confirm(`Tem certeza que deseja apagar o save do Slot ${info.slot}?`);
              if (!ok) return;
              window.GameSave.clearSlot(info.slot);
              if (backupBox) backupBox.classList.add('hidden');
              if (slotsMsg) {
                slotsMsg.style.color = '#f87171';
                slotsMsg.textContent = `🗑️ Slot ${info.slot} apagado! Agora está livre.`;
              }
              const bc = document.getElementById('btn-continue');
              if (bc) bc.classList.toggle('hidden', !window.GameSave.hasSave());
              renderSaveSlotsModal(currentModalMode);
            });
            actions.appendChild(delBtn);
          }
        } else {
          const isQuick = mode === 'quick';
          const startBtn = document.createElement('button');
          startBtn.type = 'button';
          startBtn.className = info.empty ? 'btn btn-blue' : 'btn btn-orange';
          startBtn.style.cssText = 'padding:6px 12px;font-size:12px;';
          startBtn.textContent = info.empty ? '✨ Criar Novo Save' : '🔄 Sobrepor Save';
          startBtn.addEventListener('click', () => {
            window.GameSave.clearSlot(info.slot);
            window.GameSave.setActiveSlot(info.slot);
            slotsModal.classList.add('hidden');
            startNewGame(isQuick);
          });
          actions.appendChild(startBtn);
        }

        card.appendChild(top);
        card.appendChild(actions);
        slotsList.appendChild(card);
      });

      slotsModal.classList.remove('hidden');
    }

    const btnContinue = document.getElementById('btn-continue');
    if (btnContinue) {
      if (window.GameSave && window.GameSave.hasSave()) {
        btnContinue.classList.remove('hidden');
      }
      btnContinue.addEventListener('click', () => {
        renderSaveSlotsModal('continue');
      });
    }

    const btnNew = document.getElementById('btn-new-game');
    if (btnNew) {
      btnNew.addEventListener('click', () => {
        if (window.GameSave && window.GameSave.hasSave()) {
          renderSaveSlotsModal('new');
        } else {
          if (window.GameSave) window.GameSave.setActiveSlot(1);
          startNewGame(false);
        }
      });
    }

    const btnQuick = document.getElementById('btn-quick-start');
    if (btnQuick) {
      btnQuick.addEventListener('click', () => {
        if (window.GameSave && window.GameSave.hasSave()) {
          renderSaveSlotsModal('quick');
        } else {
          if (window.GameSave) window.GameSave.setActiveSlot(1);
          startNewGame(true);
        }
      });
    }

    const btnExitApp = document.getElementById('btn-exit-app');
    if (btnExitApp) {
      btnExitApp.addEventListener('click', () => {
        if (navigator.app && typeof navigator.app.exitApp === 'function') {
          navigator.app.exitApp();
        } else {
          window.close();
        }
      });
    }
  }

  // ==================== BOTÕES DO HUD E DIREÇÃO (MULTITOUCH) ====================
  function bindHoldButton(id, onDown, onUp) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.add('pressed');
      onDown();
    }, { passive: false });
    el.addEventListener('touchend', (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.remove('pressed');
      onUp();
    }, { passive: false });
    el.addEventListener('touchcancel', () => {
      el.classList.remove('pressed');
      onUp();
    }, { passive: false });
    el.addEventListener('mousedown', (e) => {
      e.preventDefault();
      el.classList.add('pressed');
      onDown();
    });
    el.addEventListener('mouseup', (e) => {
      e.preventDefault();
      el.classList.remove('pressed');
      onUp();
    });
    el.addEventListener('mouseleave', () => {
      el.classList.remove('pressed');
      onUp();
    });
  }

  function syncDevGpsUI() {
    const gpsHud = document.getElementById('dev-gps-hud');
    const badge = document.getElementById('dev-gps-state-badge');
    const enabled = !!G.devGpsEnabled;
    if (gpsHud) gpsHud.classList.toggle('hidden', !enabled);
    if (badge) {
      badge.textContent = enabled ? 'ON' : 'OFF';
      badge.style.color = enabled ? '#4ade80' : '#94a3b8';
    }
  }

  function setupHUDButtons() {
    bindHoldButton('btn-left', () => { G.input.left = true; }, () => { G.input.left = false; });
    bindHoldButton('btn-right', () => { G.input.right = true; }, () => { G.input.right = false; });
    bindHoldButton('btn-gas', () => { G.input.gas = true; }, () => { G.input.gas = false; });
    bindHoldButton('btn-brake', () => { G.input.brake = true; }, () => { G.input.brake = false; });
    bindHoldButton('btn-run', () => { G.input.run = true; }, () => { G.input.run = false; });

    bindHoldButton(
      'btn-grau',
      () => {
        G.input.wheelie = true;
        G.input.grau = true;
      },
      () => {
        G.input.wheelie = false;
        G.input.grau = false;
      }
    );

    // Menu três pontinhos abaixo do dinheiro para ativar/desativar o GPS desenvolvedor
    const btnDevDots = document.getElementById('btn-dev-dots');
    const devDotsMenu = document.getElementById('dev-dots-menu');
    const btnToggleDevGps = document.getElementById('btn-toggle-dev-gps');

    syncDevGpsUI();

    bindInstantTap(btnDevDots, () => {
      if (devDotsMenu) {
        devDotsMenu.classList.toggle('hidden');
      }
    });

    bindInstantTap(btnToggleDevGps, () => {
      G.devGpsEnabled = !G.devGpsEnabled;
      syncDevGpsUI();
      if (devDotsMenu) devDotsMenu.classList.add('hidden');
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(G.devGpsEnabled ? 640 : 380, 0.06);
      }
    });

    bindInstantTap(document.getElementById('btn-exit-moto'), () => {
      const now = performance.now();
      if (now - (G._lastExitMotoTapAt || 0) < 500) return;
      G._lastExitMotoTapAt = now;
      if (now - (G._lastCamSwitchAt || 0) < 500) return;
      if (typeof G.exitVehicle === 'function') {
        G.exitVehicle();
      }
    });

    const gearSlots = document.querySelectorAll('#h-shifter .gear-slot');
    gearSlots.forEach((slot) => {
      bindInstantTap(slot, () => {
        const raw = (slot.getAttribute('data-gear') || slot.textContent || 'N').trim().toUpperCase();
        G.gear = ['1', '2', '3', '4', '5', 'R', 'N'].includes(raw) ? raw : 'N';
        gearSlots.forEach((s) => s.classList.remove('active'));
        slot.classList.add('active');
        if (window.GameAudio && typeof window.GameAudio.playGearShift === 'function') {
          window.GameAudio.playGearShift();
        }
      });
    });

    bindInstantTap(document.getElementById('btn-cam'), () => {
      G._lastCamSwitchAt = performance.now();
      const isMotoCam = G.mode === 'moto' || G.activeVehicle === 'moto';
      const cycle = isMotoCam ? [4, 1, 0] : [0, 4, 1, 2, 3];
      const nextIdx = (cycle.indexOf(G.camMode) + 1) % cycle.length;
      G.camMode = cycle[nextIdx];
      G.player.yaw = 0;
      G.player.pitch = 0;
    });

    bindInstantTap(document.getElementById('btn-ignition'), () => {
      G.cycleIgnition();
    });

    bindInstantTap(document.getElementById('btn-lights'), () => {
      const isMotoNow = G.mode === 'moto' || (G.mode === 'drive' && G.activeVehicle === 'moto');
      if (isMotoNow) G.motoHeadlights = !G.motoHeadlights;
      else {
        G.headlights = !G.headlights;
        if (!G.headlights) G.highBeams = false;
      }
      if (window.GameAudio) window.GameAudio.playClick(600, 0.06);
    });

    const settingsModal = document.getElementById('settings-modal');
    const devDotsMenuEl = document.getElementById('dev-dots-menu');

    function syncCharSwatchesUI() {
      if (!window.GameCharacter) return;
      const cfg = window.GameCharacter.getConfig();
      const gender = cfg.gender || 'male';
      const hairStyle = cfg.hairStyle || (gender === 'female' ? 'long' : 'short');
      const outfit = cfg.outfit || 'pants';

      document.querySelectorAll('#settings-modal [data-char-gender]').forEach((b) => {
        b.style.background = b.getAttribute('data-char-gender') === gender ? '#0284c7' : '#334155';
      });
      document.querySelectorAll('#settings-modal [data-char-hair]').forEach((b) => {
        b.style.background = b.getAttribute('data-char-hair') === hairStyle ? '#16a34a' : '#334155';
      });
      document.querySelectorAll('#settings-modal [data-char-outfit]').forEach((b) => {
        b.style.background = b.getAttribute('data-char-outfit') === outfit ? '#d97706' : '#334155';
      });
      document.querySelectorAll('#settings-modal .swatches[data-char-part]').forEach((group) => {
        const part = group.getAttribute('data-char-part');
        const currentVal = Number(cfg[part]);
        group.querySelectorAll('.swatch').forEach((btn) => {
          const btnVal = Number(btn.getAttribute('data-color'));
          btn.classList.toggle('active', btnVal === currentVal);
        });
      });
    }

    bindInstantTap(document.getElementById('btn-open-settings'), () => {
      if (devDotsMenuEl) devDotsMenuEl.classList.add('hidden');
      syncCharSwatchesUI();
      if (settingsModal) settingsModal.classList.remove('hidden');
      const prevCanvas = document.getElementById('char-preview-canvas');
      if (prevCanvas && window.GameCharacter && typeof window.GameCharacter.initPreview === 'function') {
        requestAnimationFrame(() => window.GameCharacter.initPreview(prevCanvas));
      }
    });

    function closeSettingsModal() {
      if (window.GameCharacter && typeof window.GameCharacter.stopPreview === 'function') {
        window.GameCharacter.stopPreview();
      }
      if (settingsModal) settingsModal.classList.add('hidden');
      if (typeof window.saveGame === 'function') window.saveGame();
    }

    bindInstantTap(document.getElementById('close-settings'), closeSettingsModal);
    bindInstantTap(document.getElementById('close-settings-x'), closeSettingsModal);

    // Botão para ligar/desligar a função espelho dos retrovisores (economiza FPS no celular)
    if (settingsModal && !document.getElementById('btn-toggle-mirrors')) {
      const mirrorRow = document.createElement('div');
      mirrorRow.style.cssText = 'margin:10px 0;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.75);border:1px solid #334155;display:flex;align-items:center;justify-content:space-between;gap:8px;';
      const mirrorLbl = document.createElement('span');
      mirrorLbl.style.cssText = 'font-size:12px;font-weight:700;color:#e2e8f0;';
      mirrorLbl.textContent = '🪞 Espelhos retrovisores (3D)';
      const mirrorBtn = document.createElement('button');
      mirrorBtn.id = 'btn-toggle-mirrors';
      mirrorBtn.type = 'button';
      mirrorBtn.className = 'btn';
      mirrorBtn.style.cssText = 'padding:6px 12px;border-radius:8px;font-size:12px;font-weight:800;color:#fff;border:none;cursor:pointer;';
      const syncMirrorBtn = () => {
        const on = G.mirrorsEnabled !== false;
        mirrorBtn.textContent = on ? 'ON' : 'OFF (Leve)';
        mirrorBtn.style.background = on ? '#16a34a' : '#475569';
      };
      syncMirrorBtn();
      bindInstantTap(mirrorBtn, () => {
        G.mirrorsEnabled = (G.mirrorsEnabled === false);
        syncMirrorBtn();
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(G.mirrorsEnabled ? 640 : 360, 0.06);
        }
      });
      mirrorRow.appendChild(mirrorLbl);
      mirrorRow.appendChild(mirrorBtn);
      const modalBody = document.getElementById('tab-char-content') || settingsModal;
      modalBody.appendChild(mirrorRow);
    }

    // Abas: Personagem / Calculadora
    const tabCharBtn = document.getElementById('tab-char-btn');
    const tabCalcBtn = document.getElementById('tab-calc-btn');
    const tabCharContent = document.getElementById('tab-char-content');
    const tabCalcContent = document.getElementById('tab-calc-content');

    function switchSettingsTab(tab) {
      const isCalc = tab === 'calc';
      if (tabCharContent) tabCharContent.classList.toggle('hidden', isCalc);
      if (tabCalcContent) tabCalcContent.classList.toggle('hidden', !isCalc);
      if (tabCharBtn) tabCharBtn.style.background = isCalc ? '#334155' : '#0284c7';
      if (tabCalcBtn) tabCalcBtn.style.background = isCalc ? '#0284c7' : '#334155';
    }
    bindInstantTap(tabCharBtn, () => switchSettingsTab('char'));
    bindInstantTap(tabCalcBtn, () => switchSettingsTab('calc'));

    // Calculadora + desbloqueio secreto do Modo Administrador
    const calcDisplay = document.getElementById('calc-display');
    const adminSecBox = document.getElementById('admin-sec-box');
    const adminSecInput = document.getElementById('admin-sec-input');
    const adminSecMsg = document.getElementById('admin-sec-msg');
    const adminPanel = document.getElementById('admin-panel');
    let calcExpr = '';

    document.querySelectorAll('#calc-keys [data-calc]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = btn.getAttribute('data-calc');
        if (key === 'C') {
          calcExpr = '';
          if (calcDisplay) calcDisplay.textContent = '0';
          return;
        }
        if (key === '=') {
          if (calcExpr.trim() === '704907') {
            calcExpr = '';
            if (calcDisplay) calcDisplay.textContent = '🔒 ADMIN?';
            if (adminSecBox) adminSecBox.classList.remove('hidden');
            if (adminSecMsg) adminSecMsg.textContent = '';
            if (adminSecInput) adminSecInput.value = '';
            return;
          }
          try {
            const safe = calcExpr.replace(/[^0-9+\-*/.]/g, '');
            const res = safe ? Function('"use strict";return (' + safe + ')')() : 0;
            calcExpr = String(Number.isFinite(res) ? res : 0);
            if (calcDisplay) calcDisplay.textContent = calcExpr;
          } catch (_) {
            calcExpr = '';
            if (calcDisplay) calcDisplay.textContent = 'Erro';
          }
          return;
        }
        calcExpr += key;
        if (calcDisplay) calcDisplay.textContent = calcExpr;
      });
    });

    bindInstantTap(document.getElementById('admin-sec-cancel'), () => {
      if (adminSecBox) adminSecBox.classList.add('hidden');
      if (calcDisplay) calcDisplay.textContent = '0';
    });

    bindInstantTap(document.getElementById('admin-sec-submit'), () => {
      const ans = (adminSecInput ? adminSecInput.value : '').toLowerCase().replace(/\s+/g, '');
      if (ans === '70x7=490') {
        G.adminUnlocked = true;
        if (adminSecBox) adminSecBox.classList.add('hidden');
        if (adminPanel) adminPanel.classList.remove('hidden');
        if (calcDisplay) calcDisplay.textContent = '✅ ADMIN';
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(740, 0.08);
        }
      } else {
        if (adminSecMsg) adminSecMsg.textContent = 'Resposta incorreta!';
      }
    });

    // Animação visual garantida no toque para todos os botões de Configurações / Admin
    document.querySelectorAll('#settings-modal .btn').forEach((btn) => {
      const triggerPress = () => {
        btn.classList.add('btn-pressed');
        clearTimeout(btn._pressTimer);
        btn._pressTimer = setTimeout(() => btn.classList.remove('btn-pressed'), 140);
      };
      btn.addEventListener('touchstart', triggerPress, { passive: true });
      btn.addEventListener('pointerdown', triggerPress);
    });

    // Ações do Modo Administrador
    bindInstantTap(document.getElementById('adm-money-add1k'), () => { G.money = (G.money || 0) + 1000; });
    bindInstantTap(document.getElementById('adm-money-add10k'), () => { G.money = (G.money || 0) + 10000; });
    bindInstantTap(document.getElementById('adm-money-zero'), () => { G.money = 0; });

    bindInstantTap(document.getElementById('adm-car-fuel-10'), () => { G.fuel = 10; });
    bindInstantTap(document.getElementById('adm-car-fuel-50'), () => { G.fuel = 50; });
    bindInstantTap(document.getElementById('adm-car-fuel-100'), () => { G.fuel = 100; });

    bindInstantTap(document.getElementById('adm-moto-fuel-10'), () => { G.motoFuel = 10; });
    bindInstantTap(document.getElementById('adm-moto-fuel-50'), () => { G.motoFuel = 50; });
    bindInstantTap(document.getElementById('adm-moto-fuel-100'), () => { G.motoFuel = 100; });

    bindInstantTap(document.getElementById('adm-level-set'), () => {
      const el = document.getElementById('adm-level-input');
      G.playerLevel = Math.max(1, parseInt(el ? el.value : '1', 10) || 1);
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(620, 0.06);
      }
    });

    document.querySelectorAll('#settings-modal [data-char-gender]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!window.GameCharacter) return;
        const g = btn.getAttribute('data-char-gender');
        const cfg = window.GameCharacter.getConfig();
        cfg.gender = g;
        cfg.hairStyle = g === 'female' ? 'long' : 'short';
        cfg.outfit = g === 'female' ? 'dress' : 'pants';
        window.GameCharacter.refreshColors();
        syncCharSwatchesUI();
      });
    });

    document.querySelectorAll('#settings-modal [data-char-hair]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!window.GameCharacter) return;
        const cfg = window.GameCharacter.getConfig();
        cfg.hairStyle = btn.getAttribute('data-char-hair');
        window.GameCharacter.refreshColors();
        syncCharSwatchesUI();
      });
    });

    document.querySelectorAll('#settings-modal [data-char-outfit]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!window.GameCharacter) return;
        const cfg = window.GameCharacter.getConfig();
        cfg.outfit = btn.getAttribute('data-char-outfit');
        window.GameCharacter.refreshColors();
        syncCharSwatchesUI();
      });
    });

    document.querySelectorAll('#settings-modal .swatches[data-char-part] .swatch').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!window.GameCharacter) return;
        const part = btn.parentElement.getAttribute('data-char-part');
        const colorVal = Number(btn.getAttribute('data-color'));
        const cfg = window.GameCharacter.getConfig();
        cfg[part] = colorVal;
        window.GameCharacter.refreshColors();
        syncCharSwatchesUI();
        if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
          window.GameAudio.playClick(580, 0.05);
        }
      });
    });

    // ==================== DETRAN: PORTAS + MODAL DE EMPLACAMENTO ====================
    const detranModal = document.getElementById('detran-modal');
    const detranStatus = document.getElementById('detran-status');
    const detranMsg = document.getElementById('detran-msg');
    const detranInput = document.getElementById('detran-custom-input');

    // Registro universal de documentação (Barão 76, Motoca 99 e futuros veículos da loja)
    if (!G.vehiclesDoc || typeof G.vehiclesDoc !== 'object') G.vehiclesDoc = {};
    const ensureVehicleDoc = (id, defaults) => {
      if (!G.vehiclesDoc[id]) {
        G.vehiclesDoc[id] = Object.assign({
          id,
          name: id,
          type: 'car', // 'car' | 'moto'
          plated: false,
          plateText: '',
          owner: 'Wallen',
          isUsed: false,
          transferFee: defaults && defaults.type === 'moto' ? 195 : 290
        }, defaults || {});
      }
      return G.vehiclesDoc[id];
    };
    G.registerVehicleDoc = ensureVehicleDoc;

    // Garante Barão 76 e Motoca 99 no registro (mantendo compatibilidade com saves antigos)
    ensureVehicleDoc('barao76', {
      name: 'Barão 76',
      type: 'car',
      plated: !!G.carPlated,
      plateText: G.carPlateText || '',
      owner: 'Wallen',
      isUsed: false,
      transferFee: 290
    });
    ensureVehicleDoc('motoca99', {
      name: 'Motoca 99',
      type: 'moto',
      plated: false,
      plateText: '',
      owner: 'Wallen',
      isUsed: false,
      transferFee: 195
    });

    // Sincroniza campos legados do Barão 76
    const syncLegacyCar = () => {
      const b = G.vehiclesDoc.barao76;
      if (b) {
        G.carPlated = !!b.plated;
        G.carPlateText = b.plateText || '';
      }
    };

    let selectedDetranVeh = 'barao76';
    const ensureDetranExtraUI = () => {
      if (!detranModal) return;
      // Garante rolagem e altura máxima para não cortar no modo paisagem (celular)
      detranModal.style.overflowY = 'auto';
      detranModal.style.padding = '10px';
      detranModal.style.boxSizing = 'border-box';
      detranModal.style.webkitOverflowScrolling = 'touch';
      const innerCard = detranModal.firstElementChild;
      if (innerCard) {
        innerCard.style.maxHeight = '92vh';
        innerCard.style.overflowY = 'auto';
        innerCard.style.webkitOverflowScrolling = 'touch';
        innerCard.style.padding = '14px 16px';
        innerCard.style.margin = 'auto';
        innerCard.style.boxSizing = 'border-box';
      }
      if (document.getElementById('detran-vehicle-select')) return;
      const anchor = detranStatus || detranModal.firstElementChild;
      if (!anchor || !anchor.parentNode) return;

      const wrap = document.createElement('div');
      wrap.style.cssText = 'margin:8px 0;display:flex;flex-direction:column;gap:6px;';

      const sel = document.createElement('select');
      sel.id = 'detran-vehicle-select';
      sel.style.cssText = 'width:100%;padding:8px 10px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid #334155;font-weight:700;font-size:13px;';
      sel.addEventListener('change', () => {
        selectedDetranVeh = sel.value;
        syncDetranUI();
      });
      wrap.appendChild(sel);

      const transferBtn = document.createElement('button');
      transferBtn.id = 'detran-btn-transfer';
      transferBtn.type = 'button';
      transferBtn.className = 'btn hidden';
      transferBtn.style.cssText = 'width:100%;padding:10px;border-radius:8px;background:#ea580c;color:#fff;font-weight:800;border:none;cursor:pointer;font-size:13px;';
      wrap.appendChild(transferBtn);

      anchor.parentNode.insertBefore(wrap, anchor);

      bindInstantTap(transferBtn, () => {
        const doc = G.vehiclesDoc[selectedDetranVeh];
        if (!doc || !doc.plated || doc.owner === 'Wallen') return;
        const fee = typeof doc.transferFee === 'number' ? doc.transferFee : (doc.type === 'moto' ? 195 : 290);
        if ((G.money || 0) < fee) {
          if (detranMsg) { detranMsg.style.color = '#f87171'; detranMsg.textContent = `Dinheiro insuficiente (Taxa DETRAN-PI: R$ ${fee.toFixed(2).replace('.', ',')})!`; }
          return;
        }
        G.money -= fee;
        doc.owner = 'Wallen';
        doc.isUsed = false;
        syncDetranUI();
        if (detranMsg) { detranMsg.style.color = '#4ade80'; detranMsg.textContent = `✅ ${doc.name} transferido para o seu nome! Taxa: R$ ${fee.toFixed(2).replace('.', ',')}`; }
        if (typeof window.saveGame === 'function') window.saveGame();
      });
    };

    function syncDetranUI() {
      ensureDetranExtraUI();
      const sel = document.getElementById('detran-vehicle-select');
      const keys = Object.keys(G.vehiclesDoc);
      if (sel) {
        const cur = selectedDetranVeh;
        sel.innerHTML = '';
        keys.forEach((k) => {
          const d = G.vehiclesDoc[k];
          const opt = document.createElement('option');
          opt.value = k;
          const badge = !d.plated ? 'Sem placa' : (d.owner !== 'Wallen' ? `Usado • ${d.plateText}` : `OK • ${d.plateText}`);
          opt.textContent = `${d.type === 'moto' ? '🏍️' : '🚗'} ${d.name} (${badge})`;
          sel.appendChild(opt);
        });
        if (G.vehiclesDoc[cur]) sel.value = cur;
        else selectedDetranVeh = sel.value = keys[0];
      }

      const doc = G.vehiclesDoc[selectedDetranVeh] || G.vehiclesDoc.barao76;
      const transferBtn = document.getElementById('detran-btn-transfer');
      if (detranStatus && doc) {
        if (!doc.plated) {
          detranStatus.textContent = `${doc.name}: Sem placa (sujeito a blitz!)`;
        } else if (doc.owner !== 'Wallen') {
          const fee = typeof doc.transferFee === 'number' ? doc.transferFee : (doc.type === 'moto' ? 195 : 290);
          detranStatus.textContent = `${doc.name}: Placa ${doc.plateText} • Dono: ${doc.owner} (Transf. R$ ${fee},00)`;
        } else {
          detranStatus.textContent = `${doc.name}: Emplacado (${doc.plateText}) • Dono: Wallen`;
        }
      }
      if (transferBtn && doc) {
        const needsTransfer = doc.plated && doc.owner !== 'Wallen';
        transferBtn.classList.toggle('hidden', !needsTransfer);
        if (needsTransfer) {
          const fee = typeof doc.transferFee === 'number' ? doc.transferFee : (doc.type === 'moto' ? 195 : 290);
          transferBtn.textContent = `📄 Transferir p/ meu nome (DETRAN-PI: R$ ${fee.toFixed(2).replace('.', ',')})`;
        }
      }

      syncLegacyCar();
      if (typeof G.updateCarPlateVisual === 'function' && G.vehiclesDoc.barao76) {
        G.updateCarPlateVisual(G.vehiclesDoc.barao76.plateText || 'ABC1D23', !!G.vehiclesDoc.barao76.plated);
      }
      if (typeof G.updateMotoPlateVisual === 'function' && G.vehiclesDoc.motoca99) {
        G.updateMotoPlateVisual(G.vehiclesDoc.motoca99.plateText || 'ABC1D23', !!G.vehiclesDoc.motoca99.plated);
      }
    }

    function generateRandomPlate() {
      const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const N = '0123456789';
      const r = (s) => s[Math.floor(Math.random() * s.length)];
      return r(L) + r(L) + r(L) + r(N) + r(L) + r(N) + r(N);
    }

    window.GameDetran = {
      toggleDoor() {
        if (!G.detranDoors) return;
        G.detranDoors.open = !G.detranDoors.open;
        const targetL = G.detranDoors.open ? -Math.PI / 2 : 0;
        const targetR = G.detranDoors.open ? Math.PI / 2 : 0;

        if (G.detranDoorCollider && G.colliders) {
          const idx = G.colliders.indexOf(G.detranDoorCollider);
          if (G.detranDoors.open && idx !== -1) {
            G.colliders.splice(idx, 1);
          } else if (!G.detranDoors.open && idx === -1) {
            G.colliders.push(G.detranDoorCollider);
          }
        }

        if (G.detranDoors._animId) cancelAnimationFrame(G.detranDoors._animId);
        const step = () => {
          const dL = targetL - G.detranDoors.pivotL.rotation.y;
          const dR = targetR - G.detranDoors.pivotR.rotation.y;
          if (Math.abs(dL) < 0.01 && Math.abs(dR) < 0.01) {
            G.detranDoors.pivotL.rotation.y = targetL;
            G.detranDoors.pivotR.rotation.y = targetR;
            G.detranDoors._animId = null;
            return;
          }
          G.detranDoors.pivotL.rotation.y += dL * 0.14;
          G.detranDoors.pivotR.rotation.y += dR * 0.14;
          G.detranDoors._animId = requestAnimationFrame(step);
        };
        G.detranDoors._animId = requestAnimationFrame(step);
      },
      openModal() {
        syncDetranUI();
        let hour = (typeof G.gameHour === 'number') ? G.gameHour : null;
        if (hour === null) {
          const clk = document.getElementById('hud-clock');
          if (clk && /^\d{1,2}:/.test(clk.textContent)) {
            hour = parseInt(clk.textContent.split(':')[0], 10);
          } else {
            hour = 8;
          }
        }
        const greetEl = document.getElementById('detran-greeting');

        if (hour >= 17) {
          if (greetEl) {
            greetEl.textContent = '🔒 DETRAN fechado! Atendimento até às 17h.';
          }
          if (detranMsg) detranMsg.textContent = 'Volte amanhã a partir das 8h para emplacar.';
          if (detranModal) detranModal.classList.remove('hidden');
          return;
        }

        const isMorning = hour < 12;
        const saudacao = isMorning ? 'Bom dia' : 'Boa tarde';
        const audioPath = isMorning ? 'audio/bom_dia.mp3' : 'audio/boa_tarde.mp3';

        if (greetEl) {
          greetEl.textContent = `👩‍💼 Laura: ${saudacao}! Em que posso ajudar?`;
        }

        try {
          if (G._detranAudio) {
            G._detranAudio.pause();
            G._detranAudio.currentTime = 0;
          }
          G._detranAudio = new Audio(audioPath);
          G._detranAudio.volume = 1.0;
          G._detranAudio.play().catch(() => {});
        } catch (_) {}

        if (detranMsg) detranMsg.textContent = '';
        G._detranOpenedAt = performance.now();
        if (detranModal) detranModal.classList.remove('hidden');
      }
    };

    bindInstantTap(document.getElementById('close-detran-x'), () => {
      if (detranModal) detranModal.classList.add('hidden');
    });

    bindInstantTap(document.getElementById('detran-btn-common'), () => {
      if (performance.now() - (G._detranOpenedAt || 0) < 450) return;
      const doc = G.vehiclesDoc[selectedDetranVeh] || G.vehiclesDoc.barao76;
      if (!doc) return;
      if (doc.plated) {
        if (detranMsg) { detranMsg.style.color = '#fbbf24'; detranMsg.textContent = `⚠️ ${doc.name} já está emplacado (${doc.plateText})!`; }
        return;
      }
      if ((G.money || 0) < 520) {
        if (detranMsg) { detranMsg.style.color = '#f87171'; detranMsg.textContent = 'Dinheiro insuficiente (precisa R$ 520,00)!'; }
        return;
      }
      if (!confirm(`Confirmar emplacamento comum do veículo "${doc.name}" por R$ 520,00?`)) {
        return;
      }
      G.money -= 520;
      doc.plated = true;
      doc.plateText = generateRandomPlate();
      doc.owner = 'Wallen';
      syncDetranUI();
      if (detranMsg) { detranMsg.style.color = '#4ade80'; detranMsg.textContent = `✅ ${doc.name} emplacado! Placa: ${doc.plateText}`; }
      if (typeof window.saveGame === 'function') window.saveGame();
    });

    bindInstantTap(document.getElementById('detran-btn-custom'), () => {
      if (performance.now() - (G._detranOpenedAt || 0) < 450) return;
      const doc = G.vehiclesDoc[selectedDetranVeh] || G.vehiclesDoc.barao76;
      if (!doc) return;
      if (doc.plated) {
        if (detranMsg) { detranMsg.style.color = '#fbbf24'; detranMsg.textContent = `⚠️ ${doc.name} já está emplacado (${doc.plateText})!`; }
        return;
      }
      const txt = (detranInput ? detranInput.value : '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
      if (txt.length < 3) {
        if (detranMsg) { detranMsg.style.color = '#f87171'; detranMsg.textContent = 'Digite pelo menos 3 letras/números!'; }
        return;
      }
      if ((G.money || 0) < 10520) {
        if (detranMsg) { detranMsg.style.color = '#f87171'; detranMsg.textContent = 'Dinheiro insuficiente (precisa R$ 10.520,00)!'; }
        return;
      }
      if (!confirm(`Confirmar emplacamento personalizado "${txt}" no veículo "${doc.name}" por R$ 10.520,00?`)) {
        return;
      }
      G.money -= 10520;
      doc.plated = true;
      doc.plateText = txt;
      doc.owner = 'Wallen';
      syncDetranUI();
      if (detranMsg) { detranMsg.style.color = '#4ade80'; detranMsg.textContent = `✅ Placa personalizada aplicada em ${doc.name}: ${txt}`; }
      if (typeof window.saveGame === 'function') window.saveGame();
    });

    bindInstantTap(document.getElementById('detran-btn-iap'), () => {
      if (detranMsg) {
        detranMsg.style.color = '#fbbf24';
        detranMsg.textContent = '💎 Compra de R$ 2,00 (Google Play) pronta para ativar na publicação!';
      }
    });

    // Restaura placas 3D se já estiver emplacado no save
    syncDetranUI();

    bindInstantTap(document.getElementById('btn-third-person'), () => {
      G.thirdPerson = !G.thirdPerson;
      const btnTp = document.getElementById('btn-third-person');
      if (btnTp) {
        btnTp.textContent = G.thirdPerson ? '👁️ 3ª Pess.' : '👁️ 1ª Pess.';
      }
      if (window.GameAudio && typeof window.GameAudio.playClick === 'function') {
        window.GameAudio.playClick(G.thirdPerson ? 560 : 420, 0.05);
      }
    });

    bindInstantTap(document.getElementById('btn-zoom'), () => {
      if (!G.camera) return;
      G.isZoomed = !G.isZoomed;
      G.camera.fov = G.isZoomed ? 36 : 62;
      G.camera.updateProjectionMatrix();
    });

    bindInstantTap(document.getElementById('btn-drop'), () => {
      if (G.heldPump) {
        G.isRefueling = false;
        G.refuelingTarget = null;
        G.heldPump.nozzleGroup.position.copy(G.heldPump.restPos);
        G.heldPump.nozzleGroup.rotation.set(0, 0, 0);
        G.heldPump.syncHose();
        G.heldPump.updatePumpScreen(G.heldPump.litersDispensed || 0, G.heldPump.totalCost || 0, false);
        G.heldPump = null;
      }
      if (G.holdingItem && G.player && G.camera && typeof THREE !== 'undefined') {
        const dropId = G.holdingItem;
        const dropMesh = (dropId === 'toolbox')
          ? G.toolboxMesh
          : ((G.fluidMeshes && G.fluidMeshes[dropId]) || (G.looseMeshes && G.looseMeshes[dropId]) || null);

        if (dropMesh) {
          // 1º toque na mãozinha: ativa o modo fantasma móvel para escolher o lugar
          if (!G.placingItem || G.placingItem.id !== dropId) {
            if (G.placingGhost && G.scene) {
              G.scene.remove(G.placingGhost);
              G.placingGhost = null;
            }
            const ghost = dropMesh.clone(true);
            ghost.visible = true;
            ghost.traverse((child) => {
              if (child.isMesh) {
                child.material = new THREE.MeshBasicMaterial({
                  color: 0x22c55e,
                  transparent: true,
                  opacity: 0.48,
                  depthWrite: false
                });
                child.userData = Object.assign({}, child.userData, { isGhost: true, ignorePlaceRay: true });
              }
            });
            ghost.userData = { isGhost: true, ignorePlaceRay: true };
            if (G.scene) G.scene.add(ghost);
            G.placingGhost = ghost;
            G.placingItem = { id: dropId, mesh: dropMesh, x: dropMesh.position.x, y: dropMesh.position.y, z: dropMesh.position.z };
            if (window.GameAudio) window.GameAudio.playClick(520, 0.06);
            return;
          }

          // 2º toque na mãozinha: confirma e posiciona o item real onde o fantasma está
          const px = G.placingItem.x;
          const py = G.placingItem.y;
          const pz = G.placingItem.z;
          dropMesh.position.set(px, py, pz);
          dropMesh.userData = dropMesh.userData || {};
          dropMesh.userData.customPlacedY = py;
          if (G.placingGhost && G.scene) {
            G.scene.remove(G.placingGhost);
          }
          G.placingGhost = null;
          G.placingItem = null;
          if (window.GameAudio) window.GameAudio.playClick(640, 0.07);
        }
      }
      G.holdingItem = null;
      if (typeof G.syncAssemblyVisuals === 'function') G.syncAssemblyVisuals();
      G.isRefueling = false;
      G.refuelingTarget = null;
    });

    const btnRatchet = document.getElementById('btn-ratchet-dir');
    bindInstantTap(btnRatchet, () => {
      G.ratchetTighten = (G.ratchetTighten === false);
      if (btnRatchet) {
        btnRatchet.textContent = G.ratchetTighten ? '🔧 Apertar' : '🔧 Folgar';
      }
    });

    const btnSound = document.getElementById('btn-sound');
    bindInstantTap(btnSound, () => {
      if (window.GameAudio && typeof window.GameAudio.toggleMute === 'function') {
        G.audioMuted = window.GameAudio.toggleMute();
      } else {
        G.audioMuted = !G.audioMuted;
      }
      if (btnSound) {
        btnSound.textContent = G.audioMuted ? '🔇' : '🔊';
      }
    });

    const btnMenu = document.getElementById('btn-menu');
    if (btnMenu) {
      btnMenu.addEventListener('click', (e) => {
        e.stopPropagation();
        location.reload();
      });
    }

    const pickWrench = document.getElementById('pick-wrench');
    if (pickWrench) {
      pickWrench.addEventListener('click', () => {
        G.holdingItem = 'wrench';
        const modal = document.getElementById('toolbox-modal');
        if (modal) modal.classList.add('hidden');
      });
    }

    const pickToolbox = document.getElementById('pick-toolbox-carry');
    if (pickToolbox) {
      pickToolbox.addEventListener('click', () => {
        G.holdingItem = 'toolbox';
        const modal = document.getElementById('toolbox-modal');
        if (modal) modal.classList.add('hidden');
      });
    }

    const closeToolbox = document.getElementById('close-toolbox');
    if (closeToolbox) {
      closeToolbox.addEventListener('click', () => {
        const modal = document.getElementById('toolbox-modal');
        if (modal) modal.classList.add('hidden');
      });
    }

    // ==================== SISTEMA UNIVERSAL DE CARGA (PORTA-MALAS 300 L / FUTURO RACK) ====================
    (function setupCargoSystem() {
      const CARGO_DEFS = {
        trunk: { title: '🧳 Porta-Malas — Barão 76', capacity: 300 },
        roofRack: { title: '📦 Rack de Teto — Barão 76', capacity: 250 }
      };
      const ITEM_VOLUMES = {
        toolbox: { label: 'Maleta', vol: 25 },
        jerrycan: { label: 'Galão Gas.', vol: 20 },
        jack: { label: 'Macaco', vol: 20 },
        coolantBottle: { label: 'Aditivo', vol: 5 },
        oilBottle1: { label: 'Óleo 1L', vol: 5 },
        oilBottle2: { label: 'Óleo 1L', vol: 5 },
        oilBottle3: { label: 'Óleo 1L', vol: 5 },
        oilBottle4: { label: 'Óleo 1L', vol: 5 },
        brakeBottle: { label: 'Fluido Freio', vol: 5 },
        diffOilBottle: { label: 'Óleo Dif.', vol: 5 },
        oilDrainPan: { label: 'Bacia Óleo', vol: 15 },
        coffeeCupFull: { label: 'Copo de Café', vol: 2 },
        waterBottle: { label: 'Garrafa de Água', vol: 3 },
        flashlight: { label: 'Lanterna', vol: 4 },
        portableJack: { label: 'Macaco Portátil', vol: 10 },
        spareWheel: { label: 'Estepe', vol: 40 },
        wheelFL: { label: 'Roda', vol: 40 },
        wheelFR: { label: 'Roda', vol: 40 },
        wheelRL: { label: 'Roda', vol: 40 },
        wheelRR: { label: 'Roda', vol: 40 },
        battery: { label: 'Bateria', vol: 20 },
        radiator: { label: 'Radiador', vol: 25 },
        alternator: { label: 'Alternador', vol: 15 },
        starter: { label: 'Motor Part.', vol: 15 },
        carburetor: { label: 'Carburador', vol: 10 },
        head: { label: 'Cabeçote', vol: 30 },
        block: { label: 'Bloco Motor', vol: 80 }
      };
      function getItemInfo(id) {
        if (ITEM_VOLUMES[id]) return ITEM_VOLUMES[id];
        if (id && id.startsWith('pitGrate')) return { label: 'Grelha', vol: 25 };
        return { label: id, vol: 15 };
      }
      // Registro universal de ganchos para itens com mão 3D própria ou botões especiais na tela
      if (!G.cargoItemHooks) G.cargoItemHooks = {};
      if (!G.cargoItemHooks.coffeeCupFull) {
        G.cargoItemHooks.coffeeCupFull = {
          onStore: () => {
            const coffeeWrap = document.getElementById('coffee-action-wrap');
            if (coffeeWrap) coffeeWrap.style.display = 'none';
            if (G.coffeeCupMesh) G.coffeeCupMesh.visible = false;
            if (typeof G.clearCoffeeHand === 'function') G.clearCoffeeHand();
          },
          onRetrieve: () => {
            if (typeof G.showCoffeeHand === 'function') G.showCoffeeHand();
          }
        };
      }

      function getMeshForItem(id) {
        if (id === 'coffeeCupFull' && typeof G.getCoffeeTrunkMesh === 'function') return G.getCoffeeTrunkMesh();
        if (id === 'toolbox') return G.toolboxMesh;
        if (id === 'jack') return G.jackMesh;
        if (id === 'hoist') return G.hoistMesh;
        if (G.fluidMeshes && G.fluidMeshes[id]) return G.fluidMeshes[id];
        if (G.looseMeshes && G.looseMeshes[id]) return G.looseMeshes[id];
        return null;
      }
      function ensureCargo() {
        if (!G.cargo) G.cargo = { trunk: [], roofRack: [] };
        if (!Array.isArray(G.cargo.trunk)) G.cargo.trunk = [];
        if (!Array.isArray(G.cargo.roofRack)) G.cargo.roofRack = [];
      }
      function calcUsedLiters(storageId) {
        ensureCargo();
        return G.cargo[storageId].reduce((sum, id) => sum + getItemInfo(id).vol, 0);
      }

      const cargoModal = document.getElementById('cargo-modal');
      const cargoTitle = document.getElementById('cargo-title');
      const cargoCapText = document.getElementById('cargo-capacity-text');
      const cargoCapBar = document.getElementById('cargo-capacity-bar');
      const cargoStoreBtn = document.getElementById('cargo-store-btn');
      const cargoGrid = document.getElementById('cargo-grid');
      const cargoMsg = document.getElementById('cargo-msg');
      const closeCargoX = document.getElementById('close-cargo-x');
      let activeStorageId = 'trunk';

      function renderCargoModal() {
        ensureCargo();
        const def = CARGO_DEFS[activeStorageId] || CARGO_DEFS.trunk;
        const items = G.cargo[activeStorageId];
        const used = calcUsedLiters(activeStorageId);
        const pct = Math.min(100, Math.round((used / def.capacity) * 100));

        if (cargoTitle) cargoTitle.textContent = def.title;
        if (cargoCapText) cargoCapText.textContent = `Ocupado: ${used} / ${def.capacity} L`;
        if (cargoCapBar) {
          cargoCapBar.style.width = pct + '%';
          cargoCapBar.style.background = pct >= 90 ? '#ef4444' : (pct >= 70 ? '#eab308' : '#22c55e');
        }
        if (cargoStoreBtn) {
          if (G.holdingItem && G.holdingItem !== 'wrench') {
            const info = getItemInfo(G.holdingItem);
            cargoStoreBtn.textContent = `📥 Guardar ${info.label} (${info.vol} L)`;
            cargoStoreBtn.disabled = false;
            cargoStoreBtn.style.opacity = '1';
          } else {
            cargoStoreBtn.textContent = '📥 Segure um item para guardar';
            cargoStoreBtn.disabled = true;
            cargoStoreBtn.style.opacity = '0.55';
          }
        }
        if (cargoGrid) {
          cargoGrid.innerHTML = '';
          if (items.length === 0) {
            cargoGrid.innerHTML = '<div style="grid-column:1/-1;font-size:11px;color:#94a3b8;text-align:center;padding:12px;">Vazio</div>';
          } else {
            items.forEach((id, idx) => {
              const info = getItemInfo(id);
              const cell = document.createElement('button');
              cell.type = 'button';
              cell.className = 'btn';
              cell.style.cssText = 'padding:8px 4px;font-size:11px;background:#1e293b;border:1px solid #475569;border-radius:8px;display:flex;flex-direction:column;align-items:center;gap:2px;';
              cell.innerHTML = `<span style="color:#f8fafc;font-weight:700;">${info.label}</span><span style="color:#4ade80;font-size:10px;">${info.vol} L</span>`;
              cell.addEventListener('click', (e) => {
                e.stopPropagation();
                if (G.holdingItem) {
                  if (cargoMsg) cargoMsg.textContent = '⚠️ Solte o item da mão antes de retirar outro.';
                  return;
                }
                items.splice(idx, 1);
                G.holdingItem = id;
                const mesh = getMeshForItem(id);
                if (mesh) {
                  if (mesh.userData && mesh.userData._origScale) {
                    mesh.scale.copy(mesh.userData._origScale);
                  } else {
                    mesh.scale.set(1, 1, 1);
                  }
                  if (id === 'coffeeCupFull') {
                    mesh.visible = false;
                    if (mesh.parent) mesh.parent.remove(mesh);
                  } else if (G.scene && mesh.parent !== G.scene) {
                    G.scene.add(mesh);
                  }
                }
                const retrieveHook = G.cargoItemHooks && G.cargoItemHooks[id];
                if (retrieveHook && typeof retrieveHook.onRetrieve === 'function') {
                  retrieveHook.onRetrieve();
                }
                if (cargoMsg) cargoMsg.textContent = `✅ ${info.label} retirado!`;
                if (window.GameAudio) window.GameAudio.playClick(520, 0.06);
                renderCargoModal();
              });
              cargoGrid.appendChild(cell);
            });
          }
        }
      }

      if (cargoStoreBtn) {
        cargoStoreBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          ensureCargo();
          const held = G.holdingItem;
          if (!held || held === 'wrench') return;
          const def = CARGO_DEFS[activeStorageId] || CARGO_DEFS.trunk;
          const info = getItemInfo(held);
          const used = calcUsedLiters(activeStorageId);
          if (used + info.vol > def.capacity) {
            if (cargoMsg) cargoMsg.textContent = `❌ Sem espaço! Faltam ${(used + info.vol) - def.capacity} L.`;
            if (window.GameAudio) window.GameAudio.playClick(200, 0.08);
            return;
          }
          G.cargo[activeStorageId].push(held);
          const mesh = getMeshForItem(held);
          // Prende o objeto dentro do porta-malas para nunca atravessar o chão
          if (typeof G.syncCargoVisuals === 'function') {
            G.syncCargoVisuals();
          }
          G.holdingItem = null;
          const storeHook = G.cargoItemHooks && G.cargoItemHooks[held];
          if (storeHook && typeof storeHook.onStore === 'function') {
            storeHook.onStore();
          }
          if (cargoMsg) cargoMsg.textContent = `✅ ${info.label} guardado (${info.vol} L)!`;
          if (window.GameAudio) window.GameAudio.playClick(640, 0.06);
          renderCargoModal();
        });
      }

      if (closeCargoX && cargoModal) {
        closeCargoX.addEventListener('click', (e) => {
          e.stopPropagation();
          cargoModal.classList.add('hidden');
        });
      }

      G.syncCargoVisuals = function () {
        ensureCargo();
        if (!G.carGroup) return;
        // Auto-organização real: apoia a BASE exata de cada item sobre o assoalho do porta-malas
        const floorY = 0.415;
        const startX = -0.34;
        const startZ = -1.48;
        const maxPerRow = 3;
        const spacingX = 0.34;
        const spacingZ = -0.24;

        G.cargo.trunk.forEach((id, slotIdx) => {
          const mesh = getMeshForItem(id);
          if (!mesh) return;
          const col = slotIdx % maxPerRow;
          const row = Math.floor(slotIdx / maxPerRow) % 2;
          const layer = Math.floor(slotIdx / (maxPerRow * 2));

          if (!mesh.userData) mesh.userData = {};
          if (!mesh.userData._origScale) {
            mesh.userData._origScale = mesh.scale.clone();
          }
          const isBottle = id.includes('Bottle');
          const trunkScale = id === 'coffeeCupFull' ? 0.80 : (id === 'jerrycan' ? 0.42 : (isBottle ? 0.55 : 0.65));
          mesh.scale.set(
            mesh.userData._origScale.x * trunkScale,
            mesh.userData._origScale.y * trunkScale,
            mesh.userData._origScale.z * trunkScale
          );

          G.carGroup.add(mesh);
          mesh.visible = true;
          mesh.rotation.set(0, 0, 0);
          mesh.position.set(0, 0, 0);
          mesh.updateMatrixWorld(true);

          // Calcula a distância da base real do objeto até o pivô dele
          let bottomOffset = 0;
          try {
            const box = new THREE.Box3().setFromObject(mesh);
            const carWorldPos = new THREE.Vector3();
            G.carGroup.getWorldPosition(carWorldPos);
            if (isFinite(box.min.y)) {
              bottomOffset = (carWorldPos.y - box.min.y);
            }
          } catch (e) {}

          const posX = startX + col * spacingX;
          const posZ = startZ + row * spacingZ;
          const posY = floorY + layer * 0.24 + bottomOffset;
          mesh.position.set(posX, posY, posZ);
        });
      };

      G.openCargoModal = function (storageId) {
        activeStorageId = storageId || 'trunk';
        if (cargoMsg) cargoMsg.textContent = '';
        renderCargoModal();
        if (cargoModal) cargoModal.classList.remove('hidden');
      };
    })();
  }

  // ==================== ATUALIZAÇÃO DO HUD ====================
  function syncHUD(now) {
    if (now - lastHudSync < 75) return;
    lastHudSync = now;

    const isMoto = G.mode === 'moto' || (G.mode === 'drive' && G.activeVehicle === 'moto');
    const isDriving = G.mode === 'drive' || isMoto;

    const driveControls = document.getElementById('drive-controls');
    const walkControls = document.getElementById('walk-controls');
    const crosshair = document.getElementById('crosshair');
    if (driveControls && walkControls) {
      driveControls.classList.toggle('hidden', !isDriving);
      walkControls.classList.toggle('hidden', isDriving);
    }
    if (crosshair) {
      crosshair.classList.toggle('hidden', isDriving && (G.camMode !== 0 || isMoto));
    }

    const btnExitMoto = document.getElementById('btn-exit-moto');
    if (btnExitMoto) {
      btnExitMoto.classList.toggle('hidden', !isMoto);
    }

    const hShifter = document.getElementById('h-shifter');
    const btnGrau = document.getElementById('btn-grau');
    if (hShifter) {
      hShifter.classList.toggle('hidden', isMoto);
      const curGearStr = String(G.gear || 'N').trim().toUpperCase();
      hShifter.querySelectorAll('.gear-slot').forEach((slot) => {
        const sg = (slot.getAttribute('data-gear') || slot.textContent || 'N').trim().toUpperCase();
        slot.classList.toggle('active', sg === curGearStr);
      });
    }
    if (btnGrau) {
      const motoKmh = Math.abs(G.motoSpeed || 0) * 3.6;
      btnGrau.classList.toggle('hidden', !isMoto || motoKmh > 80);
    }

    const btnCam = document.getElementById('btn-cam');
    const btnIgn = document.getElementById('btn-ignition');
    const btnLights = document.getElementById('btn-lights');
    if (btnCam) {
      btnCam.classList.toggle('hidden', !isDriving);
      const camNames = { 0: '📷 Interna', 1: '📷 Órbita', 2: '📷 Capô', 3: '📷 Lateral', 4: '📷 Seguindo' };
      btnCam.textContent = camNames[G.camMode] || '📷 Câmera';
    }
    if (btnIgn) {
      btnIgn.classList.toggle('hidden', !isDriving || isMoto);
      const ign = G.ignition || 0;
      btnIgn.textContent = ign === 0 ? '🔑 OFF' : (ign === 1 ? '🔑 ACC' : '🔑 ON');
    }
    if (btnLights) {
      const hideLights = !isDriving || (isMoto && G.camMode !== 4 && G.camMode !== 0);
      btnLights.classList.toggle('hidden', hideLights);
      btnLights.style.display = hideLights ? 'none' : '';
      btnLights.textContent = (isMoto ? G.motoHeadlights : G.headlights) ? '💡 ON' : '💡 OFF';
    }

    const btnDrop = document.getElementById('btn-drop');
    if (btnDrop) {
      btnDrop.classList.toggle('hidden', !G.holdingItem && !G.heldPump);
    }

    const btnRatchet = document.getElementById('btn-ratchet-dir');
    if (btnRatchet) {
      btnRatchet.classList.toggle('hidden', G.holdingItem !== 'wrench');
    }

    const hudTitle = document.getElementById('hud-title');
    const hudLocation = document.getElementById('hud-location');
    if (hudTitle && hudLocation) {
      const moneyStr = (typeof G.money === 'number' ? G.money : 3000).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      if (isDriving) {
        if (isMoto && G.camMode !== 0 && typeof G.motoNextOilKm === 'number') {
          const motoOdo = typeof G.motoOdometer === 'number' ? G.motoOdometer : 0;
          const oilOverdue = motoOdo >= G.motoNextOilKm;
          const tag = oilOverdue ? '⚠️ ÓLEO' : `Óleo ${Math.round(G.motoNextOilKm)} km`;
          hudTitle.textContent = `MOTOCA 99 • ${tag}`;
        } else {
          hudTitle.textContent = isMoto ? 'MOTOCA 99' : 'BARÃO 76';
        }
      } else {
        hudTitle.textContent = 'VIVENDO E CONQUISTANDO';
      }
      hudLocation.textContent = `Dinheiro • R$ ${moneyStr}`;
    }

    syncDevGpsUI();

    const telemBar = document.getElementById('car-telemetry');
    if (telemBar) {
      const showTelem = isDriving && G.camMode !== 0;
      telemBar.classList.toggle('hidden', !showTelem);
      if (showTelem) {
        if (isMoto && window.GameMoto && typeof window.GameMoto.syncTelemetry === 'function') {
          window.GameMoto.syncTelemetry();
        } else {
          if (window.GameMoto && typeof window.GameMoto.restoreCarTelemetry === 'function') {
            window.GameMoto.restoreCarTelemetry();
          }
          const kmh = Math.round(Math.abs(G.speed || 0) * 3.6);
          const spdEl = document.getElementById('telem-speed');
          const gearEl = document.getElementById('telem-gear');
          const rpmEl = document.getElementById('telem-rpm');
          const fuelEl = document.getElementById('telem-fuel');
          const tempEl = document.getElementById('telem-temp');
          const oilEl = document.getElementById('telem-oil');
          const battEl = document.getElementById('telem-batt');
          const odoEl = document.getElementById('telem-odo');

          if (spdEl) spdEl.textContent = `${kmh} km/h`;
          if (gearEl) gearEl.textContent = String(G.gear || 'N');
          if (rpmEl) rpmEl.textContent = `${Math.round(G.rpm || 0)} RPM`;
          if (fuelEl) fuelEl.textContent = `${Math.round(G.fuel ?? 0)}%`;
          if (tempEl) tempEl.textContent = `${Math.round(G.engineTemp || 85)}°C`;
          if (oilEl) oilEl.textContent = `${((G.engineOil || 0) > 10 ? 2.0 : 0.0).toFixed(1)}b`;
          if (battEl) battEl.textContent = `${(typeof G.battery === 'number' ? G.battery : 12.6).toFixed(1)}V`;
          if (odoEl) odoEl.textContent = `${(G.odometer || 0).toFixed(1)} km`;
        }
      }
    }
  }

  // ==================== LOOP DE ABASTECIMENTO E ENCAIXE DO BICO ====================
  function updateRefueling(dt) {
    if (!G.isRefueling) return;

    const targetIsMoto = G.refuelingTarget === 'moto';

    if (G.heldPump) {
      const pump = G.heldPump;

      if (targetIsMoto && G.motoGroup && pump.nozzleGroup) {
        G.motoGroup.updateMatrixWorld(true);
        // Ordem YXZ alinha primeiro com a moto e depois desce a ponta prateada reta no tanque
        const motoTankWorld = new THREE.Vector3(0, 1.06, 0.14).applyMatrix4(G.motoGroup.matrixWorld);
        pump.nozzleGroup.position.copy(motoTankWorld);
        pump.nozzleGroup.rotation.order = 'YXZ';
        pump.nozzleGroup.rotation.set(2.26, G.motoGroup.rotation.y, 0);
        if (typeof pump.syncHose === 'function') pump.syncHose();
      } else if (G.carGroup && pump.nozzleGroup) {
        const fillerWorld = new THREE.Vector3(0.75, 0.622, -1.725).applyMatrix4(G.carGroup.matrixWorld);
        pump.nozzleGroup.position.copy(fillerWorld);
        pump.nozzleGroup.rotation.set(0, G.carGroup.rotation.y - Math.PI / 2, 0.42);
        if (typeof pump.syncHose === 'function') pump.syncHose();
      }

      const currentFuel = targetIsMoto ? (typeof G.motoFuel === 'number' ? G.motoFuel : 100) : (G.fuel || 0);
      const tankCapacityLiters = targetIsMoto ? 12 : 45;
      const litersPerSec = targetIsMoto ? 1.8 : 2.6;

      if (currentFuel >= 100) {
        if (targetIsMoto) G.motoFuel = 100;
        else G.fuel = 100;
        G.isRefueling = false;
        G.refuelingTarget = null;
        pump.updatePumpScreen(pump.litersDispensed || 0, pump.totalCost || 0, false);
        return;
      }

      if ((G.money || 0) <= 0.01) {
        G.money = 0;
        G.isRefueling = false;
        G.refuelingTarget = null;
        pump.updatePumpScreen(pump.litersDispensed || 0, pump.totalCost || 0, false);
        return;
      }

      let litersStep = litersPerSec * dt;
      const remainingLiters = ((100 - currentFuel) / 100) * tankCapacityLiters;
      if (litersStep > remainingLiters) litersStep = remainingLiters;

      let costStep = litersStep * pump.pricePerLiter;
      if (costStep > G.money) {
        costStep = G.money;
        litersStep = costStep / pump.pricePerLiter;
      }

      const nextFuel = Math.min(100, currentFuel + (litersStep / tankCapacityLiters) * 100);
      G.money = Math.max(0, (G.money || 0) - costStep);
      if (targetIsMoto) G.motoFuel = nextFuel;
      else G.fuel = nextFuel;

      pump.litersDispensed = (pump.litersDispensed || 0) + litersStep;
      pump.totalCost = (pump.totalCost || 0) + costStep;

      pump.updatePumpScreen(pump.litersDispensed, pump.totalCost, true);

      if (nextFuel >= 99.99 || G.money <= 0.01) {
        G.isRefueling = false;
        G.refuelingTarget = null;
        pump.updatePumpScreen(pump.litersDispensed, pump.totalCost, false);
      }
      return;
    }

    if (G.holdingItem === 'jerrycan') {
      const currentFuel = targetIsMoto ? (typeof G.motoFuel === 'number' ? G.motoFuel : 100) : (G.fuel || 0);
      if (currentFuel >= 100 || (G.jerrycanFuel || 0) <= 0) {
        G.isRefueling = false;
        G.refuelingTarget = null;
        return;
      }
      const pourPct = Math.min(14 * dt, 100 - currentFuel, G.jerrycanFuel || 0);
      const nextFuel = Math.min(100, currentFuel + pourPct);
      if (targetIsMoto) G.motoFuel = nextFuel;
      else G.fuel = nextFuel;
      G.jerrycanFuel = Math.max(0, (G.jerrycanFuel || 0) - pourPct);
      if (nextFuel >= 99.99 || G.jerrycanFuel <= 0.01) {
        G.isRefueling = false;
        G.refuelingTarget = null;
      }
    }
  }

  // ==================== INICIALIZAÇÃO DO MOTOR 3D ====================
  function init() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas || typeof THREE === 'undefined') return;

    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 2 : 1.75));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    G._isMobile = isMobile;
    G._shadowDirty = true;
    G._shadowLastTime = null;
    G._shadowLastX = null;
    G._shadowLastZ = null;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb);
    scene.fog = new THREE.Fog(0x87ceeb, 110, 460);

    const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.16, 480);
    raycaster = new THREE.Raycaster();

    G.scene = scene;
    G.camera = camera;
    G.renderer = renderer;

    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x3f6212, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 0.95);
    sunLight.position.set(45, 85, 35);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.bias = -0.0012;
    sunLight.shadow.normalBias = 0.045;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 220;
    const d = 30;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    scene.add(sunLight);
    G.sunLight = sunLight;

    if (typeof window.buildWorld === 'function') window.buildWorld(scene);
    if (typeof window.buildCar === 'function') window.buildCar(scene);

    setupStartMenu();
    setupTouchControls(canvas);
    setupHUDButtons();

    if (window.GameSave) {
      window.GameSave.initAutoSave();
    }

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    requestAnimationFrame(animate);
  }

  // ==================== LOOP PRINCIPAL ====================
  function animate(now) {
    requestAnimationFrame(animate);

    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    let wantShadowUpdate = !!G._shadowDirty;

    if (G.started) {
      if (G._menuTurntable && G._menuTurntable.saved) {
        exitMenuTurntable();
      }
      const isMoto = G.mode === 'moto' || (G.mode === 'drive' && G.activeVehicle === 'moto');
      const activeVeh = isMoto ? G.motoGroup : G.carGroup;
      if (G.sunLight && (activeVeh || G.player)) {
        const refX = (G.mode === 'drive' || isMoto) && activeVeh ? activeVeh.position.x : G.player.x;
        const refZ = (G.mode === 'drive' || isMoto) && activeVeh ? activeVeh.position.z : G.player.z;
        const hasLast = typeof G._shadowLastX === 'number' && typeof G._shadowLastZ === 'number';
        const moved = hasLast ? Math.hypot(refX - G._shadowLastX, refZ - G._shadowLastZ) : Infinity;
        const elapsed = typeof G._shadowLastTime === 'number' ? (now - G._shadowLastTime) : Infinity;
        const isDriving = G.mode === 'drive' || isMoto;
        const minInterval = G._isMobile ? (isDriving ? 130 : 95) : 32;
        const moveThresh = isDriving ? 0.7 : 0.35;
        const idleRefresh = G._isMobile ? 340 : 140;
        if (wantShadowUpdate || !hasLast || (moved >= moveThresh && elapsed >= minInterval) || elapsed >= idleRefresh) {
          G.sunLight.position.set(refX + 45, 85, refZ + 35);
          G.sunLight.target.position.set(refX, 0, refZ);
          G.sunLight.target.updateMatrixWorld();
          G._shadowLastX = refX;
          G._shadowLastZ = refZ;
          G._shadowLastTime = now;
          wantShadowUpdate = true;
        }
      }

      if (typeof window.updateCarPhysics === 'function') {
        window.updateCarPhysics(dt);
      }
      if (window.GameMoto && typeof window.GameMoto.update === 'function') {
        window.GameMoto.update(dt);
      }
      if (typeof window.updatePlayerAndCamera === 'function') {
        window.updatePlayerAndCamera(dt, raycaster);
      }
      if (window.GameCharacter && typeof window.GameCharacter.update === 'function') {
        window.GameCharacter.update(dt);
      }
      updateHouseOpenables(dt);
      updateRefueling(dt);
      if (window.GameAudio && typeof window.GameAudio.updateEngineSound === 'function') {
        window.GameAudio.updateEngineSound();
      }
      syncHUD(now);
    } else {
      updateStartMenuCamera(dt);
      const elapsedMenu = typeof G._shadowLastTime === 'number' ? (now - G._shadowLastTime) : Infinity;
      if (wantShadowUpdate || elapsedMenu >= (G._isMobile ? 75 : 32)) {
        G._shadowLastTime = now;
        wantShadowUpdate = true;
      }
    }

    if (renderer && G.scene && G.camera) {
      // Se os retrovisores estiverem desligados nas configurações, restaura o vidro leve
      // Sistema universal de retrovisores 3D (Barão 76, Motoca 99 e futuros veículos)
      const currentVeh = (G.mode === 'moto' || (G.mode === 'drive' && G.activeVehicle === 'moto'))
        ? 'moto'
        : (G.mode === 'drive' ? (G.activeVehicle || 'car') : null);
      const vehMirrors = Array.isArray(G.vehicleMirrors) ? G.vehicleMirrors : [];
      const activeMirrors = (G.mirrorsEnabled !== false && G.started && currentVeh && G.camMode === 0)
        ? vehMirrors.filter(m => m && m.mesh && m.group && m.vehicle === currentVeh)
        : [];

      if (G._mirrorSys && G._mirrorSys.activeVeh !== (activeMirrors.length ? currentVeh : null)) {
        vehMirrors.forEach((m) => {
          if (m && m.mesh && m.mesh.material && m.mesh.material.map !== null) {
            m.mesh.material.map = null;
            m.mesh.material.color.setHex(0x94a3b8);
            m.mesh.material.needsUpdate = true;
          }
        });
        G._mirrorSys.activeVeh = null;
      }

      if (activeMirrors.length > 0) {
        if (!G._mirrorSys) {
          const isMob = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
          const mkRT = (w, h) => {
            const rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
            rt.texture.wrapS = THREE.RepeatWrapping;
            rt.texture.repeat.x = -1;
            rt.texture.offset.x = 1;
            return rt;
          };
          G._mirrorSys = {
            rtL: mkRT(isMob ? 120 : 160, isMob ? 72 : 96),
            rtR: mkRT(isMob ? 120 : 160, isMob ? 72 : 96),
            rtC: mkRT(isMob ? 168 : 224, isMob ? 48 : 64),
            camL: new THREE.PerspectiveCamera(50, 160 / 96, 0.25, isMob ? 95 : 180),
            camR: new THREE.PerspectiveCamera(50, 160 / 96, 0.25, isMob ? 95 : 180),
            camC: new THREE.PerspectiveCamera(44, 224 / 64, 0.3, isMob ? 115 : 200),
            wp: new THREE.Vector3(),
            tp: new THREE.Vector3(),
            activeVeh: null,
            isMob,
            tick: 0,
            rr: 0
          };
        }
        const ms = G._mirrorSys;
        const justActivated = ms.activeVeh !== currentVeh;
        if (justActivated) {
          activeMirrors.forEach((m) => {
            const rt = m.slot === 'L' ? ms.rtL : (m.slot === 'R' ? ms.rtR : ms.rtC);
            if (m.mesh && m.mesh.material) {
              m.mesh.material.map = rt.texture;
              m.mesh.material.color.setHex(0xffffff);
              m.mesh.material.needsUpdate = true;
            }
          });
          ms.activeVeh = currentVeh;
          ms.tick = 0;
          ms.rr = 0;
        }

        const doMirrorRender = justActivated || !ms.isMob || (ms.tick % 2 === 0);
        ms.tick = (ms.tick + 1) % 6000;

        if (doMirrorRender) {
          const listToRender = justActivated
            ? activeMirrors
            : [activeMirrors[ms.rr % activeMirrors.length]];
          ms.rr = (ms.rr + 1) % activeMirrors.length;

          const oldTarget = renderer.getRenderTarget();
          const prevShadowAuto = renderer.shadowMap.autoUpdate;
          renderer.shadowMap.autoUpdate = false;
          renderer.shadowMap.needsUpdate = false;

          let lastGroup = null;
          listToRender.forEach((m) => {
            if (m.group !== lastGroup) {
              m.group.updateMatrixWorld(true);
              lastGroup = m.group;
            }
            const rt = m.slot === 'L' ? ms.rtL : (m.slot === 'R' ? ms.rtR : ms.rtC);
            const cam = m.slot === 'L' ? ms.camL : (m.slot === 'R' ? ms.camR : ms.camC);
            m.mesh.getWorldPosition(ms.wp);
            const t = m.targetLocal || [0, 1.0, -14];
            ms.tp.set(t[0], t[1], t[2]).applyMatrix4(m.group.matrixWorld);
            cam.position.copy(ms.wp);
            cam.lookAt(ms.tp);
            renderer.setRenderTarget(rt);
            renderer.render(G.scene, cam);
          });

          renderer.setRenderTarget(oldTarget);
          renderer.shadowMap.autoUpdate = prevShadowAuto;
        }
      }

      if (wantShadowUpdate && renderer.shadowMap.enabled) {
        renderer.shadowMap.needsUpdate = true;
        G._shadowDirty = false;
      }
      // [TEMP-DBG] Medidor de tremidinha (remover depois)
      try {
        const tDbg = performance.now();
        let d = G._tremorDbg;
        if (!d) {
          const el = document.createElement('div');
          el.id = 'tremor-dbg';
          el.style.cssText = 'position:fixed;left:8px;top:64px;z-index:99999;background:rgba(0,0,0,.78);color:#4ade80;font:10px/1.35 monospace;padding:5px 7px;border-radius:6px;pointer-events:none;white-space:pre;';
          document.body.appendChild(el);
          const glCtx = renderer.getContext();
          const attrs = glCtx && glCtx.getContextAttributes ? glCtx.getContextAttributes() : null;
          d = G._tremorDbg = {
            el, lastT: tDbg, shd: 0, rsz: 0,
            camM: 0, carM: 0, sprM: 0,
            pCam: null, pCar: null, pSpr: null,
            aa: attrs ? attrs.antialias : '?'
          };
          window.addEventListener('resize', () => { d.rsz++; });
        }
        const readObj = (o) => o ? [o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w] : null;
        const maxDiff = (a, b) => {
          if (!a || !b) return 0;
          let m = 0;
          for (let i = 0; i < 7; i++) { const v = Math.abs(a[i] - b[i]); if (v > m) m = v; }
          return m;
        };
        const cCam = readObj(G.camera);
        const cCar = readObj(G.carGroup);
        const cSpr = readObj(G.carSprungGroup);
        d.camM = Math.max(d.camM, maxDiff(cCam, d.pCam));
        d.carM = Math.max(d.carM, maxDiff(cCar, d.pCar));
        d.sprM = Math.max(d.sprM, maxDiff(cSpr, d.pSpr));
        d.pCam = cCam; d.pCar = cCar; d.pSpr = cSpr;
        if (wantShadowUpdate) d.shd++;
        if (tDbg - d.lastT >= 300) {
          const cv = renderer.domElement;
          d.el.textContent =
            `camD:${d.camM.toFixed(6)} carD:${d.carM.toFixed(6)}\n` +
            `sprD:${d.sprM.toFixed(6)} ign:${G.ignition || 0} eng:${G.engineOn ? 1 : 0}\n` +
            `shd:${d.shd} rsz:${d.rsz} aa:${d.aa} dpr:${renderer.getPixelRatio()}\n` +
            `buf:${cv.width}x${cv.height} spd:${(G.speed || 0).toFixed(4)}`;
          d.camM = 0; d.carM = 0; d.sprM = 0; d.shd = 0; d.lastT = tDbg;
        }
      } catch (_e) {}
      renderer.render(G.scene, G.camera);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();