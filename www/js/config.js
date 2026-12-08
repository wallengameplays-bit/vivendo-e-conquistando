window.Game = {
  money: 500,
  fuel: 85,

  mode: 'walk',
  camMode: 0,
  camNames: ['Interna', 'Externa 360°', 'Frente 3/4', 'Lateral', 'Traseira'],
  zoomed: false,

  ignition: 0,
  headlights: false,
  gear: 'N',
  rpm: 0,
  speed: 0,
  steerAngle: 0,
  carColor: 0x35b543,

  // Macaco e ferramentas
  jackLift: 0,      // 0 = baixado, 1 = levantado
  jackPlaced: false,
  holdingItem: null, // null | 'wrench' | 'toolbox' | 'jack' | id da peça
  hasWrench: false,

  parts: {
    doorL: { open: false, anim: 0, pivot: null },
    doorR: { open: false, anim: 0, pivot: null },
    hood:  { open: false, anim: 0, pivot: null },
    trunk: { open: false, anim: 0, pivot: null }
  },

  // Estado de montagem de cada peça (true = montada no carro)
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
