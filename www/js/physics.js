window.updatePhysics = function (dt) {
  const G = window.Game;
  const car = G.carGroup;
  if (!car) return;

  // Configuração de cada marcha: [velocidade máxima (m/s), força de aceleração, multiplicador de giro]
  const gearSpecs = {
    '1': [7.8,  10.5, 830],   // ~28 km/h
    '2': [15.3,  7.6, 425],   // ~55 km/h
    '3': [23.6,  5.6, 275],   // ~85 km/h
    '4': [31.9,  4.2, 203],   // ~115 km/h
    '5': [40.3,  3.2, 161],   // ~145 km/h
    'R': [-6.9,  8.5, 920],   // ~25 km/h de ré
    'N': [0,     0,   0]
  };

  const running = G.ignition === 2;
  const spec = gearSpecs[G.gear] || gearSpecs['N'];
  let revLimiter = false;

  // 1. Cálculo de RPM e tração
  if (!running) {
    G.rpm = Math.max(0, G.rpm - 2600 * dt);
    G.speed *= Math.pow(0.25, dt);
  } else {
    if (G.gear === 'N') {
      const targetRpm = G.input.gas ? 6600 : 1000;
      G.rpm += (targetRpm - G.rpm) * Math.min(1, dt * (G.input.gas ? 7 : 5));
      if (G.rpm >= 6450) revLimiter = true;
      G.speed *= Math.pow(0.45, dt);
    } else if (G.gear === 'R') {
      if (G.input.gas && G.speed <= 1.5) {
        if (G.speed > spec[0]) {
          G.speed -= spec[1] * dt;
        } else {
          revLimiter = true;
        }
      } else {
        G.speed *= Math.pow(0.35, dt);
      }
      G.rpm = Math.max(1000, Math.min(6600, Math.abs(G.speed) * spec[2] + (G.input.gas ? 450 : 0)));
      if (G.rpm >= 6450) revLimiter = true;
    } else {
      // Marchas 1 a 5
      if (G.input.gas) {
        if (G.speed < spec[0]) {
          // Perde torque se engatar marcha alta muito devagar (ex: 4ª ou 5ª parado)
          const minSpeedForGear = (parseInt(G.gear, 10) - 1) * 4.2;
          const bogFactor = G.speed < minSpeedForGear ? 0.38 : 1.0;
          G.speed += spec[1] * bogFactor * dt;
        } else {
          revLimiter = true;
        }
      } else {
        // Freio motor suave
        G.speed *= Math.pow(0.55, dt);
      }
      G.rpm = Math.max(1000, Math.min(6600, Math.abs(G.speed) * spec[2] + (G.input.gas ? 420 : 0)));
      if (G.rpm >= 6450) revLimiter = true;
    }
  }

  // 2. Pedal de Freio
  if (G.input.brake) {
    if (Math.abs(G.speed) < 0.35) {
      G.speed = 0;
    } else {
      G.speed -= Math.sign(G.speed) * 18.0 * dt;
    }
  }

  if (Math.abs(G.speed) < 0.03 && !G.input.gas) G.speed = 0;

  // Atualiza áudio procedural do motor
  if (window.GameAudio) {
    window.GameAudio.updateEngine(G.rpm, running, revLimiter);
  }

  // 3. Direção e esterçamento
  const targetSteer = (G.input.left ? 0.44 : 0) + (G.input.right ? -0.44 : 0);
  G.steerAngle += (targetSteer - G.steerAngle) * Math.min(1, dt * 9);

  const prevX = car.position.x;
  const prevZ = car.position.z;
  const prevRot = car.rotation.y;

  if (Math.abs(G.speed) > 0.05) {
    const turnDir = G.speed >= 0 ? 1 : -1;
    const speedFactor = Math.min(1, Math.abs(G.speed) / 3.5);
    car.rotation.y += G.steerAngle * 2.15 * speedFactor * turnDir * dt;
  }

  car.position.x += Math.sin(car.rotation.y) * G.speed * dt;
  car.position.z += Math.cos(car.rotation.y) * G.speed * dt;

  // 4. Colisão multi-pontos (7 pontos ao redor do chassi do Sedã)
  const sin = Math.sin(car.rotation.y);
  const cos = Math.cos(car.rotation.y);
  const checkOffsets = [
    [0, 0],
    [0, 2.25], [0, -2.25],
    [0.85, 2.15], [-0.85, 2.15],
    [0.85, -2.15], [-0.85, -2.15]
  ];

  let collided = false;
  for (let i = 0; i < checkOffsets.length; i++) {
    const ox = checkOffsets[i][0];
    const oz = checkOffsets[i][1];
    const wx = car.position.x + ox * cos + oz * sin;
    const wz = car.position.z - ox * sin + oz * cos;

    for (let j = 0; j < G.colliders.length; j++) {
      const b = G.colliders[j];
      if (wx >= b.minX && wx <= b.maxX && wz >= b.minZ && wz <= b.maxZ) {
        collided = true;
        break;
      }
    }
    if (collided) break;
  }

  if (collided) {
    car.position.x = prevX;
    car.position.z = prevZ;
    car.rotation.y = prevRot;
    G.speed = -G.speed * 0.2;
  }
};
            
