window.GameSave = (function () {
  const SAVE_KEY = 'vivendo_conquistando_save_v2';

  function hasSave() {
    try { return !!localStorage.getItem(SAVE_KEY); } catch (_) { return false; }
  }

  function clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
  }

  function save() {
    const G = window.Game;
    if (!G || !G.carGroup) return;

    try {
      const boltStates = {};
      if (G.bolts) {
        G.bolts.forEach((b) => { boltStates[b.boltKey] = b.tightness; });
      }
      const loosePositions = {};
      if (G.looseMeshes) {
        Object.keys(G.looseMeshes).forEach((id) => {
          const m = G.looseMeshes[id];
          if (m) loosePositions[id] = [m.position.x, m.position.y, m.position.z];
        });
      }

      const data = {
        money: G.money,
        carColor: G.carColor,
        mode: G.mode,
        camMode: G.camMode,
        ignition: G.ignition,
        headlights: G.headlights,
        gear: G.gear,
        assembly: Object.assign({}, G.assembly),
        bolts: boltStates,
        loosePositions,
        jackCorner: G.jackCorner,
        jackLift: G.jackLift,
        jackPos: G.jackMesh ? [G.jackMesh.position.x, G.jackMesh.position.y, G.jackMesh.position.z, G.jackMesh.rotation.y] : null,
        toolboxOpen: !!G.toolboxOpen,
        toolboxPos: G.toolboxMesh ? [G.toolboxMesh.position.x, G.toolboxMesh.position.y, G.toolboxMesh.position.z] : null,
        holdingItem: G.holdingItem,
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
          trunk: !!(G.parts.trunk && G.parts.trunk.open),
          hoodHinge: !!(G.parts.hood && G.parts.hood.hingeOpen),
          trunkHinge: !!(G.parts.trunk && G.parts.trunk.hingeOpen)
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

      if (data.assembly && G.assembly) {
        Object.keys(data.assembly).forEach((k) => { G.assembly[k] = !!data.assembly[k]; });
      }
      if (data.bolts && G.bolts) {
        G.bolts.forEach((b) => {
          if (typeof data.bolts[b.boltKey] === 'number') b.tightness = data.bolts[b.boltKey];
        });
      }
      if (data.loosePositions && G.looseMeshes) {
        Object.keys(data.loosePositions).forEach((id) => {
          const p = data.loosePositions[id];
          if (G.looseMeshes[id] && Array.isArray(p)) {
            G.looseMeshes[id].position.set(p[0], p[1], p[2]);
          }
        });
      }

      G.jackCorner = data.jackCorner || null;
      G.jackLift = typeof data.jackLift === 'number' ? data.jackLift : 0;
      if (data.jackPos && G.jackMesh) {
        G.jackMesh.position.set(data.jackPos[0], data.jackPos[1], data.jackPos[2]);
        G.jackMesh.rotation.y = data.jackPos[3] || 0;
      }

      G.toolboxOpen = !!data.toolboxOpen;
      if (data.toolboxPos && G.toolboxMesh) {
        G.toolboxMesh.position.set(data.toolboxPos[0], data.toolboxPos[1], data.toolboxPos[2]);
      }
      G.holdingItem = data.holdingItem || null;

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
        if (G.parts.hood) G.parts.hood.hingeOpen = !!data.parts.hoodHinge;
        if (G.parts.trunk) G.parts.trunk.hingeOpen = !!data.parts.trunkHinge;
      }

      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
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
          
