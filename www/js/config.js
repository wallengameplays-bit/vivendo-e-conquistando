window.Game = {
  // Economia e progresso (base para trabalhos e loja)
  money: 500,
  fuel: 85, // % do tanque

  // Modo de jogo: 'walk' (a pé) ou 'drive' (dirigindo)
  mode: 'walk',
  camMode: 0, // 0: Interna, 1: Externa 360°, 2: Frente 3/4, 3: Lateral, 4: Traseira
  camNames: ['Interna', 'Externa 360°', 'Frente 3/4', 'Lateral', 'Traseira'],

  // Estado mecânico do Sedã Clássico 76
  ignition: 0, // 0: OFF, 1: ACC (painel aceso), 2: START (motor ligado)
  headlights: false,
  gear: 'N', // 'R', 'N', '1', '2', '3', '4', '5'
  rpm: 0,
  speed: 0, // m/s
  steerAngle: 0,
  carColor: '#1b4332',

  // Peças articuladas (0 = fechada, 1 = aberta)
  parts: {
    doorL: { open: false, anim: 0, pivot: null },
    doorR: { open: false, anim: 0, pivot: null },
    hood:  { open: false, anim: 0, pivot: null },
    trunk: { open: false, anim: 0, pivot: null }
  },

  // Controles de entrada
  input: {
    gas: false,
    brake: false,
    left: false,
    right: false,
    joyX: 0,
    joyY: 0
  },

  // Referências 3D e colisores
  scene: null,
  camera: null,
  renderer: null,
  carGroup: null,
  colliders: [],
  interactables: [],

  // Posição do jogador a pé (inicia na varanda frontal da casa)
  player: {
    x: -13,
    y: 1.95,
    z: -0.2,
    yaw: -0.55,
    pitch: -0.05
  }
};
