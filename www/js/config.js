window.Game = {
  version: 'v0.4.0 Alpha',
  money: 3000,
  fuelPricePerLiter: 6.45, // Preço médio da gasolina comum no Piauí (R$ 6,45/L)

  // Fluidos, tanque (45L) e hodômetro do Barão 76
  fuel: 50,          // % (50% = meio tanque -> 22.5L)
  jerrycanFuel: 100, // % do galão reserva vermelho na garagem (20L)
  coolant: 0,        // % do reservatório de arrefecimento
  engineOil: 0,      // % do cárter de óleo do motor
  brakeFluid: 0,     // % do reservatório de fluido de freio
  engineTemp: 28,    // °C
  oilPressure: 0,    // BAR
  odometer: 0,       // km rodados

  // Dinâmica da suspensão (molejo)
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
  }
};
