window.Game = {
  version: 'v0.4.3 Alpha',
  money: 3000,
  fuelPricePerLiter: 6.45, // Preço médio da gasolina comum no Piauí (R$ 6,45/L)

  // Fluidos, bateria, tanque (45L) e hodômetro do Barão 76
  fuel: 50,          // % (50% = meio tanque -> 22.5L)
  jerrycanFuel: 100, // % do galão reserva vermelho na garagem (20L)
  coolant: 0,        // % do reservatório de arrefecimento
  engineOil: 0,      // % do cárter de óleo do motor
  brakeFluid: 0,     // % do reservatório de fluido de freio
  diffOil: 0,        // % do óleo lubrificante do diferencial traseiro
  battery: 12.6,     // Tensão da bateria (V)
  engineTemp: 28,    // °C
  oilPressure: 0,    // BAR
  odometer: 0,       // km rodados

  // Upgrades de performance (Loja de Autopeças)
  turboInstalled: false, // false = motor original aspirado (~160 km/h) | true = kit turbina (~215 km/h)

  // Dinâmica da suspensão (molejo realista calibrado)
  suspPitch: 0,
  suspPitchVel: 0,
  suspRoll: 0,
  suspRollVel: 0,
  suspBounce: 0,
  suspBounceVel: 0,

  mode: 'walk',
  camMode: 0,
  camNames: ['Interna', 'Externa 360°', 'Frente 3/4', 'Lateral', 'Traseira'],
  zoomed: false,
  extCamDist: 6.8,

  ignition: 0,
  headlights: false,
  gear: 'N',
  rpm: 0,
  speed: 0,
  steerAngle: 0,
  carColor: 0x35b543,

  jackCorner: null,
  jackLift: 0,
  holdingItem: null,
  ratchetTighten: true,
  toolboxOpen: false,

  parts: {
    doorL: { open: false, anim: 0, pivot: null, hingeOpen: false },
    doorR: { open: false, anim: 0, pivot: null, hingeOpen: false },
    hood:  { open: false, anim: 0, pivot: null, hingeOpen: false },
    trunk: { open: false, anim: 0, pivot: null, hingeOpen: false },
    fuelDoor: { open: false, anim: 0, pivot: null }
  },

  assembly: {},
  bolts: [],

  input: {
    gas: false,
    brake: false,
    left: false,
    right: false,
    joyX: 0,
    joyY: 0
  },

  scene: null,
  camera: null,
  renderer: null,
  carGroup: null,
  carSprungGroup: null,
  colliders: [],
  interactables: [],

  player: {
    x: -13,
    y: 1.95,
    z: -0.2,
    yaw: -0.55,
    pitch: -0.05
  },

  // Diagnóstico completo para partida do Barão 76
  getStartFailureReason: function () {
    const G = window.Game;
    const a = G.assembly || {};

    const requiredParts = [
      ['block', 'Bloco do Motor não está no cofre!'],
      ['crankshaft', 'Virabrequim não está montado!'],
      ['piston1', 'Pistão 1 não está montado!'],
      ['piston2', 'Pistão 2 não está montado!'],
      ['piston3', 'Pistão 3 não está montado!'],
      ['piston4', 'Pistão 4 não está montado!'],
      ['oilPan', 'Cárter não está montado!'],
      ['head', 'Cabeçote não está montado!'],
      ['valveCover', 'Tampa de Válvulas não está montada!'],
      ['alternator', 'Alternador não está montado!'],
      ['belt', 'Correia do Alternador não está montada!'],
      ['carburetor', 'Carburador não está montado!'],
      ['starter', 'Motor de Partida não está montado!'],
      ['radiator', 'Radiador não está montado!'],
      ['coolantTank', 'Reservatório de Água não está montado!'],
      ['battery', 'Bateria não está instalada!'],
      ['brakeReservoir', 'Reservatório de Freio não está montado!']
    ];

    for (let i = 0; i < requiredParts.length; i++) {
      const [id, msg] = requiredParts[i];
      if (!a[id]) return msg;
    }

    if (typeof G.isBatteryWired === 'function' && !G.isBatteryWired()) {
      return 'Aperte os terminais (+) e (-) da bateria!';
    }

    const engineAndBayIds = requiredParts.map((p) => p[0]);
    if (Array.isArray(G.bolts)) {
      const looseBolt = G.bolts.find((b) => {
        if (!engineAndBayIds.includes(b.partId)) return false;
        const isBench = b.boltKey && b.boltKey.endsWith('_bench');
        if (isBench) return false;
        return (b.tightness || 0) < 2;
      });
      if (looseBolt) {
        return `Parafuso solto: ${looseBolt.label || looseBolt.partId}!`;
      }
    }

    if ((G.battery || 0) <= 10.2) return 'Bateria descarregada!';
    if ((G.fuel || 0) <= 0.5) return 'Sem combustível no tanque!';
    if ((G.engineOil || 0) <= 5) return 'Sem óleo no motor!';
    if ((G.coolant || 0) <= 5) return 'Sem água/aditivo no radiador!';

    return null;
  },

  getDrivetrainBlockReason: function () {
    const G = window.Game;
    const a = G.assembly || {};
    if (!a.differential) return 'Diferencial traseiro não está montado!';
    if (!a.driveshaft) return 'Eixo cardã não está montado!';
    if (Array.isArray(G.bolts)) {
      const looseDrive = G.bolts.find((b) => {
        if (b.partId !== 'differential' && b.partId !== 'driveshaft') return false;
        if (b.boltKey && b.boltKey.endsWith('_bench')) return false;
        return (b.tightness || 0) < 2;
      });
      if (looseDrive) return `Parafuso solto: ${looseDrive.label || looseDrive.partId}!`;
    }
    if ((G.diffOil || 0) <= 10) return 'Sem óleo no diferencial traseiro!';
    return null;
  },

  canEngineStart: function () {
    return window.Game.getStartFailureReason() === null;
  }
};