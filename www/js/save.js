window.GameSave = (function () {
  const LEGACY_SAVE_KEY = 'vivendo_e_conquistando_save_v1';
  const SLOT_PREFIX = 'vivendo_e_conquistando_save_slot_';
  const ACTIVE_SLOT_KEY = 'vivendo_e_conquistando_active_slot';
  const MAX_SLOTS = 3;

  function getSlotKey(slot) {
    const s = Number(slot);
    if (s >= 1 && s <= MAX_SLOTS) return SLOT_PREFIX + s;
    return SLOT_PREFIX + getActiveSlot();
  }

  function getActiveSlot() {
    try {
      const s = Number(localStorage.getItem(ACTIVE_SLOT_KEY));
      if (s >= 1 && s <= MAX_SLOTS) return s;
    } catch (e) {}
    return 1;
  }

  function setActiveSlot(slot) {
    const s = Number(slot);
    if (s >= 1 && s <= MAX_SLOTS) {
      try {
        localStorage.setItem(ACTIVE_SLOT_KEY, String(s));
      } catch (e) {}
      return s;
    }
    return getActiveSlot();
  }

  function migrateLegacySave() {
    try {
      const legacy = localStorage.getItem(LEGACY_SAVE_KEY);
      if (legacy && !localStorage.getItem(SLOT_PREFIX + '1')) {
        localStorage.setItem(SLOT_PREFIX + '1', legacy);
        setActiveSlot(1);
        return true;
      }
    } catch (e) {}
    return false;
  }

  function hasSlotSave(slot) {
    migrateLegacySave();
    try {
      return !!localStorage.getItem(getSlotKey(slot));
    } catch (e) {
      return false;
    }
  }

  function hasSave() {
    migrateLegacySave();
    for (let i = 1; i <= MAX_SLOTS; i++) {
      if (hasSlotSave(i)) return true;
    }
    return false;
  }

  function clearSlot(slot) {
    try {
      localStorage.removeItem(getSlotKey(slot));
      if (Number(slot) === 1) localStorage.removeItem(LEGACY_SAVE_KEY);
    } catch (e) {}
  }

  function clearSave(slot) {
    clearSlot(slot || getActiveSlot());
  }

  function getSlotSummary(slot) {
    migrateLegacySave();
    try {
      const raw = localStorage.getItem(getSlotKey(slot));
      if (!raw) return { slot, empty: true };
      const data = JSON.parse(raw);
      return {
        slot,
        empty: false,
        money: typeof data.money === 'number' ? data.money : 0,
        playerLevel: typeof data.playerLevel === 'number' ? data.playerLevel : (typeof data.level === 'number' ? data.level : 1),
        savedAt: data.savedAt || null,
        mode: data.mode || 'walk',
        carPlated: !!data.carPlated
      };
    } catch (e) {
      return { slot, empty: true };
    }
  }

  function getAllSlots() {
    migrateLegacySave();
    const list = [];
    for (let i = 1; i <= MAX_SLOTS; i++) {
      list.push(getSlotSummary(i));
    }
    return list;
  }

  function getSlotRawJson(slot) {
    migrateLegacySave();
    const s = slot ? Number(slot) : getActiveSlot();
    try {
      return localStorage.getItem(getSlotKey(s)) || null;
    } catch (e) {
      return null;
    }
  }

  function exportSlotToFile(slot) {
    const raw = getSlotRawJson(slot);
    if (!raw) return false;
    const s = slot ? Number(slot) : getActiveSlot();
    try {
      const blob = new Blob([raw], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vivendo_save_slot${s}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    } catch (e) {
      return false;
    }
  }

  function importSlotFromJson(slot, jsonText) {
    try {
      const s = Number(slot);
      if (!(s >= 1 && s <= MAX_SLOTS)) return false;
      const parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== 'object') return false;
      localStorage.setItem(getSlotKey(s), JSON.stringify(parsed));
      setActiveSlot(s);
      return true;
    } catch (e) {
      return false;
    }
  }

  function save(slotOverride) {
    const G = window.Game;
    if (!G || !G.started) return false;
    const targetSlot = slotOverride ? setActiveSlot(slotOverride) : getActiveSlot();
    try {
      const loosePositions = {};
      if (G.looseMeshes) {
        Object.keys(G.looseMeshes).forEach((k) => {
          if (k === 'engineBlock') return;
          const m = G.looseMeshes[k];
          if (m) {
            loosePositions[k] = [
              Number(m.position.x.toFixed(3)),
              Number(m.position.y.toFixed(3)),
              Number(m.position.z.toFixed(3))
            ];
          }
        });
      }

      const fluidPositions = {};
      if (G.fluidMeshes) {
        Object.keys(G.fluidMeshes).forEach((k) => {
          const m = G.fluidMeshes[k];
          if (m) {
            fluidPositions[k] = [
              Number(m.position.x.toFixed(3)),
              Number(m.position.y.toFixed(3)),
              Number(m.position.z.toFixed(3))
            ];
          }
        });
      }

      const boltsState = {};
      if (G.bolts) {
        G.bolts.forEach((b) => {
          boltsState[b.boltKey] = b.tightness;
        });
      }

      const partsOpenState = {};
      if (G.parts) {
        Object.keys(G.parts).forEach((k) => {
          partsOpenState[k] = {
            open: !!G.parts[k].open,
            hingeOpen: !!G.parts[k].hingeOpen
          };
        });
      }

      const currentMode = G.mode === 'moto' ? 'moto' : (G.mode === 'drive' ? 'drive' : 'walk');
      const activeVehicle = currentMode === 'moto' ? 'moto' : (currentMode === 'drive' ? (G.activeVehicle || 'car') : null);

      const data = {
        v: 3,
        savedAt: Date.now(),
        carColor: G.carColor,
        money: G.money,
        playerLevel: typeof G.playerLevel === 'number' ? G.playerLevel : 1,
        gameHour: typeof G.gameHour === 'number' ? G.gameHour : 8,
        gameDay: typeof G.gameDay === 'number' ? G.gameDay : 1,
        gameMonth: typeof G.gameMonth === 'number' ? G.gameMonth : 1,
        gameSeason: typeof G.gameSeason === 'number' ? G.gameSeason : 0,
        sleep: typeof G.sleep === 'number' ? Number(G.sleep.toFixed(2)) : 0,
        sleepDangerTimer: typeof G.sleepDangerTimer === 'number' ? Number(G.sleepDangerTimer.toFixed(2)) : 0,
        hunger: typeof G.hunger === 'number' ? Number(G.hunger.toFixed(2)) : 0,
        hungerDangerTimer: typeof G.hungerDangerTimer === 'number' ? Number(G.hungerDangerTimer.toFixed(2)) : 0,
        lastHungerTotalHours: typeof G.lastHungerTotalHours === 'number' ? Number(G.lastHungerTotalHours.toFixed(4)) : (((G.gameDay || 1) - 1) * 24 + (typeof G.gameHour === 'number' ? G.gameHour : 8)),
        fridgePlugged: typeof G.fridgePlugged === 'boolean' ? G.fridgePlugged : true,
        fridgeSpoiled: !!G.fridgeSpoiled,
        fridgeUnpluggedSinceTotalHours: typeof G.fridgeUnpluggedSinceTotalHours === 'number' ? Number(G.fridgeUnpluggedSinceTotalHours.toFixed(4)) : null,
        fridgeStock: G.fridgeStock ? {
          burger: typeof G.fridgeStock.burger === 'number' ? G.fridgeStock.burger : 0,
          hotdog: typeof G.fridgeStock.hotdog === 'number' ? G.fridgeStock.hotdog : 0,
          mealPlate: typeof G.fridgeStock.mealPlate === 'number' ? G.fridgeStock.mealPlate : 0
        } : { burger: 2, hotdog: 2, mealPlate: 3 },
        stimulantTolerance: typeof G.stimulantTolerance === 'number' ? G.stimulantTolerance : 0,
        stimulantLastDay: typeof G.stimulantLastDay === 'number' ? G.stimulantLastDay : 1,
        coffeeCupsLeft: typeof G.coffeeCupsLeft === 'number' ? G.coffeeCupsLeft : 20,
        coffeeLastDay: typeof G.coffeeLastDay === 'number' ? G.coffeeLastDay : (typeof G.gameDay === 'number' ? G.gameDay : 1),
        carPlateText: G.carPlateText || null,
        carPlated: !!G.carPlated,
        vehiclesDoc: G.vehiclesDoc || null,
        cargo: G.cargo ? {
          trunk: Array.isArray(G.cargo.trunk) ? G.cargo.trunk.slice() : [],
          roofRack: Array.isArray(G.cargo.roofRack) ? G.cargo.roofRack.slice() : []
        } : { trunk: [], roofRack: [] },
        mode: currentMode,
        activeVehicle,
        player: G.player ? {
          x: Number(G.player.x.toFixed(3)),
          y: Number(G.player.y.toFixed(3)),
          z: Number(G.player.z.toFixed(3)),
          yaw: Number(G.player.yaw.toFixed(4)),
          pitch: Number(G.player.pitch.toFixed(4))
        } : null,
        car: G.carGroup ? {
          x: Number(G.carGroup.position.x.toFixed(3)),
          y: Number(G.carGroup.position.y.toFixed(3)),
          z: Number(G.carGroup.position.z.toFixed(3)),
          rotY: Number(G.carGroup.rotation.y.toFixed(4))
        } : null,
        moto: G.motoGroup ? {
          x: Number(G.motoGroup.position.x.toFixed(3)),
          y: Number(G.motoGroup.position.y.toFixed(3)),
          z: Number(G.motoGroup.position.z.toFixed(3)),
          rotY: Number(G.motoGroup.rotation.y.toFixed(4))
        } : null,
        motoFuel: typeof G.motoFuel === 'number' ? G.motoFuel : 100,
        motoOdometer: typeof G.motoOdometer === 'number' ? Number(G.motoOdometer.toFixed(3)) : 0,
        motoIgnition: G.motoIgnition !== false,
        assembly: Object.assign({}, G.assembly),
        bolts: boltsState,
        partsOpen: partsOpenState,
        loosePositions,
        fluidPositions,
        toolboxPos: G.toolboxMesh ? [
          Number(G.toolboxMesh.position.x.toFixed(3)),
          Number(G.toolboxMesh.position.y.toFixed(3)),
          Number(G.toolboxMesh.position.z.toFixed(3))
        ] : null,
        toolboxOpen: !!G.toolboxOpen,
        jackPos: G.jackMesh ? [
          Number(G.jackMesh.position.x.toFixed(3)),
          Number(G.jackMesh.position.y.toFixed(3)),
          Number(G.jackMesh.position.z.toFixed(3))
        ] : null,
        jackCorner: G.jackCorner || null,
        jackLift: G.jackLift || 0,
        hoistPos: G.hoistMesh ? [
          Number(G.hoistMesh.position.x.toFixed(3)),
          Number(G.hoistMesh.position.y.toFixed(3)),
          Number(G.hoistMesh.position.z.toFixed(3))
        ] : null,
        hoistRotY: G.hoistMesh ? Number(G.hoistMesh.rotation.y.toFixed(4)) : 0,
        hoistLift: G.hoistLift || 0,
        hoistEngineAttached: !!G.hoistEngineAttached,
        blockFlipped: !!G.blockFlipped,
        pitGrates: Array.isArray(G.pitGrates) ? G.pitGrates.slice(0, 4) : [false, false, false, false],
        pitGrateSlots: G.pitGrateMeshes ? G.pitGrateMeshes.map((gm) => ({
          placedSlot: (gm && typeof gm.userData.placedSlot === 'number') ? gm.userData.placedSlot : -1,
          pitPos: (gm && Array.isArray(gm.userData.pitPos)) ? gm.userData.pitPos.slice(0, 3) : null
        })) : null,
        characterConfig: G.characterConfig ? Object.assign({}, G.characterConfig) : null,
        fluids: {
          fuel: G.fuel,
          jerrycanFuel: G.jerrycanFuel,
          coolant: G.coolant,
          engineOil: G.engineOil,
          battery: typeof G.battery === 'number' ? G.battery : 12.6,
          oilBottleLevels: Object.assign({}, G.oilBottleLevels || { oilBottle1: 100, oilBottle2: 100, oilBottle3: 100, oilBottle4: 100 }),
          fluidBottleLevels: Object.assign({}, G.fluidBottleLevels || { diffOilBottle: 100, brakeBottle: 100, coolantBottle: 100 }),
          oilChangeOdo: typeof G.oilChangeOdo === 'number' ? G.oilChangeOdo : null,
          nextOilChangeKm: typeof G.nextOilChangeKm === 'number' ? G.nextOilChangeKm : null,
          diffOilChangeOdo: typeof G.diffOilChangeOdo === 'number' ? G.diffOilChangeOdo : null,
          nextDiffOilChangeKm: typeof G.nextDiffOilChangeKm === 'number' ? G.nextDiffOilChangeKm : null,
          brakeFluid: G.brakeFluid,
          diffOil: typeof G.diffOil === 'number' ? G.diffOil : 0,
          odometer: G.odometer,
          engineTemp: G.engineTemp,
          ignition: G.ignition,
          gear: G.gear,
          batteryCharge: typeof G.batteryCharge === 'number' ? Number(G.batteryCharge.toFixed(2)) : 100,
          partWear: G.partWear ? Object.assign({}, G.partWear) : null
        }
      };

      localStorage.setItem(getSlotKey(targetSlot), JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  function load(slotOverride) {
    migrateLegacySave();
    const G = window.Game;
    if (!G) return false;
    const targetSlot = slotOverride ? setActiveSlot(slotOverride) : getActiveSlot();
    try {
      const raw = localStorage.getItem(getSlotKey(targetSlot));
      if (!raw) return false;
      const data = JSON.parse(raw);
      G.playerLevel = typeof data.playerLevel === 'number' ? data.playerLevel : (typeof data.level === 'number' ? data.level : 1);

      if (typeof data.carColor === 'number') {
        G.carColor = data.carColor;
        if (typeof G.setCarColor === 'function') G.setCarColor(data.carColor);
      }
      if (typeof data.money === 'number') G.money = data.money;
      if (typeof data.gameHour === 'number') G.gameHour = data.gameHour;
      if (typeof data.gameDay === 'number') G.gameDay = data.gameDay;
      if (typeof data.coffeeCupsLeft === 'number') G.coffeeCupsLeft = data.coffeeCupsLeft;
      if (typeof data.coffeeLastDay === 'number') G.coffeeLastDay = data.coffeeLastDay;
      if (typeof data.gameMonth === 'number') G.gameMonth = data.gameMonth;
      if (typeof data.gameSeason === 'number') G.gameSeason = data.gameSeason;
      if (typeof data.sleep === 'number') G.sleep = data.sleep;
      if (typeof data.sleepDangerTimer === 'number') G.sleepDangerTimer = data.sleepDangerTimer;
      if (typeof data.hunger === 'number') G.hunger = data.hunger;
      if (typeof data.hungerDangerTimer === 'number') G.hungerDangerTimer = data.hungerDangerTimer;
      if (typeof data.lastHungerTotalHours === 'number') G.lastHungerTotalHours = data.lastHungerTotalHours;
      if (typeof data.fridgePlugged === 'boolean') {
        G.fridgePlugged = data.fridgePlugged;
        if (typeof window.setFridgePlugged === 'function') window.setFridgePlugged(data.fridgePlugged);
      }
      if (typeof data.fridgeSpoiled === 'boolean') G.fridgeSpoiled = data.fridgeSpoiled;
      if (typeof data.fridgeUnpluggedSinceTotalHours === 'number') G.fridgeUnpluggedSinceTotalHours = data.fridgeUnpluggedSinceTotalHours;
      if (data.fridgeStock && typeof data.fridgeStock === 'object') {
        G.fridgeStock = {
          burger: typeof data.fridgeStock.burger === 'number' ? data.fridgeStock.burger : 0,
          hotdog: typeof data.fridgeStock.hotdog === 'number' ? data.fridgeStock.hotdog : 0,
          mealPlate: typeof data.fridgeStock.mealPlate === 'number' ? data.fridgeStock.mealPlate : 0
        };
        if (typeof window.syncFridgeFoods3D === 'function') window.syncFridgeFoods3D();
      }
      if (typeof data.stimulantTolerance === 'number') G.stimulantTolerance = data.stimulantTolerance;
      if (typeof data.stimulantLastDay === 'number') G.stimulantLastDay = data.stimulantLastDay;
      if (typeof data.carPlateText === 'string' && data.carPlateText) G.carPlateText = data.carPlateText;
      if (typeof data.carPlated === 'boolean') G.carPlated = data.carPlated;
      if (data.vehiclesDoc && typeof data.vehiclesDoc === 'object') {
        G.vehiclesDoc = Object.assign({}, G.vehiclesDoc || {}, data.vehiclesDoc);
      }
      if (data.cargo && typeof data.cargo === 'object') {
        G.cargo = {
          trunk: Array.isArray(data.cargo.trunk) ? data.cargo.trunk.slice() : [],
          roofRack: Array.isArray(data.cargo.roofRack) ? data.cargo.roofRack.slice() : []
        };
      }
      if (data.characterConfig && typeof data.characterConfig === 'object') {
        G.characterConfig = Object.assign({}, data.characterConfig);
        if (window.GameCharacter && typeof window.GameCharacter.refreshColors === 'function') {
          window.GameCharacter.refreshColors();
        }
      }
      if (data.car && G.carGroup) {
        G.carGroup.position.set(data.car.x, data.car.y, data.car.z);
        G.carGroup.rotation.y = data.car.rotY || 0;
      }

      if (data.moto && G.motoGroup) {
        G.motoGroup.position.set(data.moto.x, data.moto.y, data.moto.z);
        G.motoGroup.rotation.y = data.moto.rotY || 0;
        G.motoGroup.rotation.x = 0;
        G.motoGroup.rotation.z = 0;
      }
      if (typeof data.motoFuel === 'number') {
        G.motoFuel = data.motoFuel;
      }
      if (typeof data.motoOdometer === 'number') {
        G.motoOdometer = data.motoOdometer;
      }
      G.motoIgnition = data.motoIgnition !== false;
      G.motoWheelie = 0;
      G.motoWheelieHold = 0;
      G.motoSpeed = 0;

      if (data.player && G.player) {
        G.player.x = data.player.x;
        G.player.y = data.player.y;
        G.player.z = data.player.z;
        G.player.yaw = data.player.yaw || 0;
        G.player.pitch = data.player.pitch || 0;
      }

      if (data.assembly && G.assembly) {
        Object.keys(G.assembly).forEach((k) => {
          if (Object.prototype.hasOwnProperty.call(data.assembly, k)) {
            G.assembly[k] = !!data.assembly[k];
          }
        });
      }

      if (data.bolts && G.bolts) {
        G.bolts.forEach((b) => {
          const baseKey = String(b.boltKey || '').replace(/_bench$/, '');
          if (typeof data.bolts[b.boltKey] === 'number') {
            b.tightness = data.bolts[b.boltKey];
          } else if (typeof data.bolts[baseKey] === 'number') {
            b.tightness = data.bolts[baseKey];
          } else if ((b.boltKey === 'bat_plus' || b.boltKey === 'bat_minus') && typeof data.bolts.bat_b1 === 'number') {
            b.tightness = data.bolts.bat_b1;
          } else if ((b.boltKey === 'rad_b3' || b.boltKey === 'rad_b4') && typeof data.bolts.rad_b1 === 'number') {
            b.tightness = data.bolts.rad_b1;
          } else if (b.partId && G.assembly && G.assembly[b.partId]) {
            b.tightness = 3;
          }
        });
      }

      // Garante que para-choques parafusados não caiam ao carregar o save (após restaurar assembly/bolts)
      if (G.assembly) {
        const savedAsm = (data.assembly && typeof data.assembly === 'object') ? data.assembly : {};
        ['frontBumper', 'rearBumper', 'doorPanelL', 'doorPanelR'].forEach((pid) => {
          const boltsForPart = Array.isArray(G.bolts) ? G.bolts.filter((b) => b.partId === pid) : [];
          const allTight = boltsForPart.length > 0 && boltsForPart.every((b) => b.tightness >= 3);
          if (savedAsm[pid] === undefined || (savedAsm[pid] !== false && allTight)) {
            G.assembly[pid] = true;
            boltsForPart.forEach((b) => { b.tightness = 3; });
          }
        });
      }

      if (data.partsOpen && G.parts) {
        Object.keys(data.partsOpen).forEach((k) => {
          if (G.parts[k]) {
            G.parts[k].open = !!data.partsOpen[k].open;
            G.parts[k].hingeOpen = !!data.partsOpen[k].hingeOpen;
            G.parts[k].anim = G.parts[k].open ? 1 : 0;
          }
        });
      }

      if (data.loosePositions && G.looseMeshes) {
        Object.keys(data.loosePositions).forEach((k) => {
          const p = data.loosePositions[k];
          if (G.looseMeshes[k] && Array.isArray(p) && p[2] > -45.0) {
            G.looseMeshes[k].position.set(p[0], p[1], p[2]);
          }
        });
      }

      if (data.fluidPositions && G.fluidMeshes) {
        Object.keys(data.fluidPositions).forEach((k) => {
          const p = data.fluidPositions[k];
          if (G.fluidMeshes[k] && Array.isArray(p) && p[2] > -45.0) {
            G.fluidMeshes[k].position.set(p[0], p[1], p[2]);
          }
        });
      }

      if (Array.isArray(data.toolboxPos) && G.toolboxMesh) {
        G.toolboxMesh.position.set(data.toolboxPos[0], data.toolboxPos[1], data.toolboxPos[2]);
      }
      G.toolboxOpen = !!data.toolboxOpen;

      if (Array.isArray(data.jackPos) && G.jackMesh) {
        G.jackMesh.position.set(data.jackPos[0], data.jackPos[1], data.jackPos[2]);
      }
      G.jackCorner = data.jackCorner || null;
      G.jackLift = data.jackLift || 0;

      if (Array.isArray(data.hoistPos) && G.hoistMesh) {
        G.hoistMesh.position.set(data.hoistPos[0], data.hoistPos[1], data.hoistPos[2]);
      }
      if (typeof data.hoistRotY === 'number' && G.hoistMesh) {
        G.hoistMesh.rotation.y = data.hoistRotY;
      }
      G.hoistLift = data.hoistLift || 0;
      G.hoistEngineAttached = !!data.hoistEngineAttached;
      G.blockFlipped = !!data.blockFlipped;

      if (Array.isArray(data.pitGrates) && data.pitGrates.length === 4) {
        G.pitGrates = data.pitGrates.map((v) => !!v);
      }
      if (Array.isArray(data.pitGrateSlots) && G.pitGrateMeshes) {
        data.pitGrateSlots.forEach((info, idx) => {
          const gm = G.pitGrateMeshes[idx];
          if (!gm || !info) return;
          gm.userData.placedSlot = typeof info.placedSlot === 'number' ? info.placedSlot : -1;
          if (Array.isArray(info.pitPos) && info.pitPos.length === 3) {
            gm.userData.pitPos = info.pitPos.slice(0, 3);
          }
          if (gm.userData.placedSlot >= 0 && G.pitGrates && G.pitGrates[gm.userData.placedSlot] && Array.isArray(gm.userData.pitPos)) {
            gm.position.set(gm.userData.pitPos[0], gm.userData.pitPos[1], gm.userData.pitPos[2]);
          }
        });
      }
      if (typeof G.syncPitGrates === 'function') G.syncPitGrates();

      if (data.fluids) {
        const f = data.fluids;
        if (typeof f.fuel === 'number') G.fuel = f.fuel;
        if (typeof f.jerrycanFuel === 'number') G.jerrycanFuel = f.jerrycanFuel;
        if (typeof f.coolant === 'number') G.coolant = f.coolant;
        if (typeof f.engineOil === 'number') G.engineOil = f.engineOil;
        G.battery = typeof f.battery === 'number' ? f.battery : 12.6;
        if (f.oilBottleLevels && typeof f.oilBottleLevels === 'object') {
          G.oilBottleLevels = Object.assign({ oilBottle1: 100, oilBottle2: 100, oilBottle3: 100, oilBottle4: 100 }, f.oilBottleLevels);
        }
        if (f.fluidBottleLevels && typeof f.fluidBottleLevels === 'object') {
          G.fluidBottleLevels = Object.assign({ diffOilBottle: 100, brakeBottle: 100, coolantBottle: 100 }, f.fluidBottleLevels);
        }
        G.oilChangeOdo = typeof f.oilChangeOdo === 'number' ? f.oilChangeOdo : null;
        G.nextOilChangeKm = typeof f.nextOilChangeKm === 'number' ? f.nextOilChangeKm : null;
        G.diffOilChangeOdo = typeof f.diffOilChangeOdo === 'number' ? f.diffOilChangeOdo : null;
        G.nextDiffOilChangeKm = typeof f.nextDiffOilChangeKm === 'number' ? f.nextDiffOilChangeKm : null;
        if (typeof f.brakeFluid === 'number') G.brakeFluid = f.brakeFluid;
        if (typeof f.diffOil === 'number') {
          G.diffOil = f.diffOil;
        } else if (G.assembly && G.assembly.differential) {
          G.diffOil = 100;
        }
        if (typeof f.odometer === 'number') G.odometer = f.odometer;
        if (typeof f.batteryCharge === 'number') G.batteryCharge = f.batteryCharge;
        if (f.partWear && typeof f.partWear === 'object') {
          G.partWear = Object.assign({}, f.partWear);
        }
        if (typeof f.engineTemp === 'number') G.engineTemp = f.engineTemp;
        if (typeof f.ignition === 'number') G.ignition = f.ignition;
        if (typeof f.gear === 'string') G.gear = f.gear;
      } else {
        G.battery = 12.6;
      }

      G.holdingItem = null;
      G.heldPump = null;
      G.isRefueling = false;

      if (data.mode === 'moto' || data.activeVehicle === 'moto') {
        G.mode = 'moto';
        G.activeVehicle = 'moto';
        G.camMode = 4;
        G.extCamDist = 2.4;
        if (window.GameMoto && typeof window.GameMoto.ensureTitanDashboard === 'function') {
          window.GameMoto.ensureTitanDashboard();
        }
      } else if (data.mode === 'drive' || data.activeVehicle === 'car') {
        G.mode = 'drive';
        G.activeVehicle = 'car';
      } else {
        G.mode = 'walk';
        G.activeVehicle = null;
      }

      if (G.syncAssemblyVisuals) G.syncAssemblyVisuals();
      if (typeof G.syncCargoVisuals === 'function') {
        G.syncCargoVisuals();
        setTimeout(() => {
          if (typeof G.syncCargoVisuals === 'function') G.syncCargoVisuals();
        }, 700);
      }
      if (typeof G.updateOilSticker === 'function') G.updateOilSticker();
      if (typeof G.updateDiffOilSticker === 'function') G.updateDiffOilSticker();
      return true;
    } catch (e) {
      return false;
    }
  }

  let autoSaveTimer = null;
  function initAutoScan() {
    if (autoSaveTimer) return;
    autoSaveTimer = setInterval(() => {
      if (window.Game && window.Game.started) {
        save();
      }
    }, 6000);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && window.Game && window.Game.started) {
        save();
      }
    });

    window.addEventListener('beforeunload', () => {
      if (window.Game && window.Game.started) {
        save();
      }
    });

    window.addEventListener('pagehide', () => {
      if (window.Game && window.Game.started) {
        save();
      }
    });
  }

  return {
    MAX_SLOTS,
    getActiveSlot,
    setActiveSlot,
    hasSlotSave,
    hasSave,
    clearSlot,
    clearSave,
    getSlotSummary,
    getAllSlots,
    getSlotRawJson,
    exportSlotToFile,
    importSlotFromJson,
    save,
    load,
    initAutoSave: initAutoScan
  };
})();
