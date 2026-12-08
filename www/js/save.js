window.GameSave = (function () {
  const SAVE_KEY = 'vivendo_conquistando_save_v1';

  function hasSave() {
    try {
      return !!localStorage.getItem(SAVE_KEY);
    } catch (_) {
      return false;
    }
  }

  function clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (_) {}
  }

  function save() {
    const G = window.Game;
    if (!G || !G.carGroup) return;

    try {
      const data = {
        money: G.money,
        carColor: G.carColor,
        mode: G.mode,
        camMode: G.camMode,
        ignition: G.ignition,
        headlights: G.headlights,
        gear: G.gear,
        player: {
          x: G.player.x,
          y: G.player.y,
          z: G.player.z,
          yaw: G.player.yaw,
          pitch: G.player.pitch
        },
        car: {
          x: G.carGroup.position.x,
          y: G.carGroup.position.y,
          z: G.carGroup.position.z,
          rotY: G.carGroup.rotation.y
        },
        parts: {
          doorL: !!(G.parts.doorL && G.parts.doorL.open),
          doorR: !!(G.parts.doorR && G.parts.doorR.open),
          hood: !!(G.parts.hood && G.parts.hood.open),
          trunk: !!(G.parts.trunk && G.parts.trunk.open)
        }
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function load() {
    const G = window.Game;
    if (!G || !G.carGroup) return false;

    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);

      if (typeof data.money === 'number') G.money = data.money;
      if (typeof data.carColor === 'number') G.carColor = data.carColor;
      if (data.mode === 'walk' || data.mode === 'drive') G.mode = data.mode;
      if (typeof data.camMode === 'number') G.camMode = data.camMode;
      if (typeof data.ignition === 'number') {
        G.ignition = data.ignition;
        G.rpm = G.ignition === 2 ? 1000 : 0;
      }
      if (typeof data.headlights === 'boolean') G.headlights = data.headlights;
      if (typeof data.gear === 'string') G.gear = data.gear;

      if (data.player) {
        G.player.x = data.player.x ?? G.player.x;
        G.player.y = data.player.y ?? G.player.y;
        G.player.z = data.player.z ?? G.player.z;
        G.player.yaw = data.player.yaw ?? G.player.yaw;
        G.player.pitch = data.player.pitch ?? G.player.pitch;
      }

      if (data.car) {
        G.carGroup.position.set(
          data.car.x ?? G.carGroup.position.x,
          data.car.y ?? G.carGroup.position.y,
          data.car.z ?? G.carGroup.position.z
        );
        G.carGroup.rotation.y = data.car.rotY ?? G.carGroup.rotation.y;
      }

      if (data.parts) {
        ['doorL', 'doorR', 'hood', 'trunk'].forEach((k) => {
          if (G.parts[k] && typeof data.parts[k] === 'boolean') {
            G.parts[k].open = data.parts[k];
            G.parts[k].anim = data.parts[k] ? 1 : 0;
          }
        });
      }

      const moneyEl = document.getElementById('hud-money');
      if (moneyEl) moneyEl.textContent = G.money;
      return true;
    } catch (_) {
      return false;
    }
  }

  let autoSaveStarted = false;
  function initAutoSave() {
    if (autoSaveStarted) return;
    autoSaveStarted = true;
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') save();
    });
    window.addEventListener('pagehide', save);
    window.addEventListener('beforeunload', save);
    document.addEventListener('pause', save, false);
    setInterval(save, 5000);
  }

  return { save, load, hasSave, clearSave, initAutoSave };
})();
      
