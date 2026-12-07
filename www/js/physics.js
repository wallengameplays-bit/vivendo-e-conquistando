window.updatePhysics = function (dt) {
  const G = window.Game;
  const car = G.carGroup;
  if (!car) return;

  const gearSpecs = {
    '1': [7.8,  10.5, 830],
    '2': [15.3,  7.6, 425],
    '3': [23.6,  5.6, 275],
    '4': [31.9,  4.2, 203],
    '5': [40.3,  3.2, 161],
    'R': [-6.9,  8.5, 920],
    'N': [0,     0,   0]
  };

  const running = G.ignition === 2;
  const spec = gearSpecs[G.gear] || gearSpecs['N'];
  let revLimiter = false;

  // 1. Cálculo de RPM, tração e inércia realista ao soltar o acelerador
  if (!running) {
    G.rpm = Math.max(0, G.rpm - 2600 * dt);
    const coastFactor = G.gear === 'N' ? 0.94 : 0.87;
    G.speed *= Math.pow(coastFactor, dt);
  } else {
    if (G.gear === 'N') {
      const targetRpm = G.input.gas ? 6600 : 1000;
      G.rpm += (targetRpm - G.rpm) * Math.min(1, dt * (G.input.gas ? 7 : 5));
      if (G.rpm >= 6450) revLimiter = true;
      // Em ponto morto o carro embala solto bem devagar
      G.speed *= Math.pow(0.95, dt);
    } else if (G.gear === 'R') {
      if (G.input.gas && G.speed <= 1.5) {
        if (G.speed > spec[0]) {
          G.speed -= spec[1] * dt;
        } else {
          revLimiter = true;
        }
      } else {
        G.speed *= Math.pow(0.86, dt);
      }
      G.rpm = Math.max(1000, Math.min(6600, Math.abs(G.speed) * spec[2] + (G.input.gas ? 450 : 0)));
      if (G.rpm >= 6450) revLimiter = true;
    } else {
      if (G.input.gas) {
        if (G.speed < spec[0]) {
          const minSpeedForGear = (parseInt(G.gear, 10) - 1) * 4.2;
          const bogFactor = G.speed < minSpeedForGear ? 0.38 : 1.0;
          G.speed += spec[1] * bogFactor * dt;
        } else {
          revLimiter = true;
        }
      } else {
        // Desaceleração bem suave (inércia + freio motor leve) ao soltar o gás
        G.speed *= Math.pow(0.88, dt);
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

  // 4. Colisão multi-pontos
  const sin = Math.sin(car.rotation.y);
  const cos = Math.cos(car.rotation.y);
  const checkOffsets = [
    [0, 0],
    [0, 2.05], [0, -2.00],
    [0.82, 1.95], [-0.82, 1.95],
    [0.82, -1.90], [-0.82, -1.90]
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
