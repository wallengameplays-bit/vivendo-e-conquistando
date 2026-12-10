<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>Vivendo e Conquistando — v0.4.2 Alpha</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      touch-action: manipulation;
    }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #f8fafc;
    }
    #game-canvas {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      display: block;
      z-index: 1;
      touch-action: none;
    }
    .hidden {
      display: none !important;
    }

    /* TELA INICIAL */
    .overlay {
      position: fixed;
      inset: 0;
      z-index: 50;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: 20px 16px 26px;
      background: radial-gradient(circle at center, rgba(15, 23, 42, 0.25) 0%, rgba(15, 23, 42, 0.72) 100%);
      pointer-events: auto;
    }
    .title-wrap {
      text-align: center;
      margin-top: 6px;
    }
    .title-wrap h1 {
      font-size: clamp(24px, 4.8vw, 42px);
      font-weight: 900;
      letter-spacing: 2px;
      background: linear-gradient(90deg, #4ade80 0%, #facc15 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.85));
    }
    .subtitle {
      display: inline-block;
      margin-top: 6px;
      padding: 5px 16px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.82);
      border: 1px solid rgba(255, 255, 255, 0.14);
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 1.2px;
      color: #e2e8f0;
    }
    .color-panel {
      background: rgba(15, 23, 42, 0.86);
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 18px;
      padding: 14px 20px;
      text-align: center;
      backdrop-filter: blur(8px);
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.55);
      max-width: 94vw;
    }
    .panel-label {
      display: block;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 1px;
      color: #cbd5e1;
      margin-bottom: 10px;
    }
    .swatches {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 14px;
    }
    .swatch {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.35);
      cursor: pointer;
      transition: transform 0.15s, box-shadow 0.15s;
    }
    .swatch.active {
      transform: scale(1.16);
      border: 3px solid #ffffff;
      box-shadow: 0 0 12px rgba(74, 222, 128, 0.9);
    }
    .start-buttons {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .btn {
      border: none;
      border-radius: 12px;
      padding: 10px 18px;
      font-size: 14px;
      font-weight: 800;
      color: #ffffff;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
    }
    .btn:active { transform: scale(0.96); }
    .btn-green { background: #16a34a; }
    .btn-blue { background: #0284c7; }
    .btn-orange { background: #d97706; }
    .btn-red { background: #dc2626; }

    /* HUD PRINCIPAL */
    #hud {
      position: fixed;
      inset: 0;
      z-index: 20;
      pointer-events: none;
    }
    .hud-top-left {
      position: fixed;
      top: 12px;
      left: 12px;
      pointer-events: none;
    }
    .status-pill {
      background: rgba(15, 23, 42, 0.80);
      border: 1px solid rgba(255, 255, 255, 0.15);
      border-radius: 14px;
      padding: 7px 14px;
      backdrop-filter: blur(6px);
    }
    .status-pill strong {
      display: block;
      font-size: 13px;
      color: #4ade80;
      letter-spacing: 0.5px;
    }
    .status-pill span {
      font-size: 12px;
      color: #e2e8f0;
    }

    /* GPS DE MAPEAMENTO (DEV MODE) */
    #dev-gps-hud {
      position: fixed;
      top: 62px;
      left: 12px;
      z-index: 40;
      background: rgba(15, 23, 42, 0.82);
      border: 1px solid rgba(74, 222, 128, 0.55);
      color: #e2e8f0;
      font-family: monospace;
      font-size: 11px;
      line-height: 1.35;
      padding: 6px 10px;
      border-radius: 8px;
      pointer-events: none;
      backdrop-filter: blur(4px);
    }
    #dev-gps-hud b { color: #4ade80; }
    #dev-gps-hud .target-line { color: #facc15; margin-top: 2px; }

    /* BARRA DE TELEMETRIA */
    .telemetry-bar {
      position: fixed;
      top: 12px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(15, 23, 42, 0.82);
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 14px;
      padding: 6px 14px;
      text-align: center;
      backdrop-filter: blur(6px);
      pointer-events: none;
    }
    .telem-main {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      font-size: 13px;
      font-weight: 800;
    }
    .gear-badge {
      background: #eab308;
      color: #0f172a;
      padding: 1px 8px;
      border-radius: 6px;
      font-weight: 900;
    }
    #telem-rpm {
      color: #94a3b8;
      font-weight: 600;
      font-size: 12px;
    }
    .telem-sub {
      display: flex;
      gap: 10px;
      margin-top: 4px;
      font-size: 11px;
      color: #cbd5e1;
    }
    .telem-sub b { color: #f8fafc; }

    /* BOTÕES TOPO DIREITO */
    .hud-top-right {
      position: fixed;
      top: 12px;
      right: 12px;
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 6px;
      max-width: 44vw;
      pointer-events: auto;
    }
    .hud-btn {
      background: rgba(30, 41, 59, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.18);
      color: #f8fafc;
      border-radius: 11px;
      padding: 8px 12px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      backdrop-filter: blur(6px);
    }
    .hud-btn:active { transform: scale(0.95); }
    .hud-btn.btn-danger {
      background: rgba(220, 38, 38, 0.9);
      border-color: rgba(248, 113, 113, 0.45);
    }

    /* MIRA CENTRAL E BALÃO DE DICA */
    #crosshair {
      position: fixed;
      top: 50%;
      left: 50%;
      width: 8px;
      height: 8px;
      transform: translate(-50%, -50%);
      border-radius: 50%;
      background: #ffffff;
      border: 2px solid #0f172a;
      pointer-events: none;
    }
    .aim-hint {
      position: fixed;
      top: 56%;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(15, 23, 42, 0.88);
      border: 1px solid #facc15;
      color: #fef08a;
      padding: 6px 14px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      white-space: nowrap;
      pointer-events: none;
    }

    /* JOYSTICK A PÉ */
    .joy-zone {
      position: fixed;
      bottom: 24px;
      left: 24px;
      width: 116px;
      height: 116px;
      border-radius: 50%;
      background: rgba(148, 163, 184, 0.28);
      border: 2px solid rgba(255, 255, 255, 0.32);
      pointer-events: auto;
      touch-action: none;
    }
    .joy-stick {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 46px;
      height: 46px;
      margin: -23px 0 0 -23px;
      border-radius: 50%;
      background: #22c55e;
      border: 3px solid #ffffff;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
    }

    /* CONTROLES DE DIREÇÃO (VOLANTE, CÂMBIO E PEDAIS) */
    .steer-group {
      position: fixed;
      bottom: 18px;
      left: 18px;
      display: flex;
      gap: 10px;
      pointer-events: auto;
    }
    .pedal-group {
      position: fixed;
      bottom: 18px;
      right: 18px;
      display: flex;
      gap: 10px;
      pointer-events: auto;
    }
    .ctrl-btn {
      width: 68px;
      height: 76px;
      border-radius: 16px;
      background: rgba(15, 23, 42, 0.62);
      border: 1.5px solid rgba(255, 255, 255, 0.25);
      color: #ffffff;
      font-size: 16px;
      font-weight: 800;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      touch-action: none;
    }
    .ctrl-btn span { font-size: 11px; letter-spacing: 0.6px; }
    .ctrl-btn.pressed, .ctrl-btn:active {
      background: rgba(34, 197, 94, 0.78);
      border-color: #ffffff;
    }

    /* BOTÃO DE GRAU DA MOTOCA 99 */
    .grau-btn {
      position: fixed;
      bottom: 106px;
      right: 18px;
      width: 146px;
      height: 54px;
      border-radius: 16px;
      background: rgba(234, 88, 12, 0.86);
      border: 1.5px solid rgba(254, 215, 170, 0.75);
      color: #ffffff;
      font-size: 15px;
      font-weight: 900;
      letter-spacing: 1px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45);
      pointer-events: auto;
      touch-action: none;
      transition: transform 0.1s, background 0.1s;
    }
    .grau-btn.pressed, .grau-btn:active {
      background: rgba(34, 197, 94, 0.92);
      border-color: #ffffff;
      transform: scale(0.96);
    }

    /* CÂMBIO H-SHIFTER */
    .h-shifter {
      position: fixed;
      bottom: 104px;
      right: 18px;
      width: 146px;
      height: 112px;
      background: rgba(15, 23, 42, 0.66);
      border: 1.5px solid rgba(255, 255, 255, 0.22);
      border-radius: 16px;
      pointer-events: auto;
      touch-action: none;
    }
    .gear-slot {
      position: absolute;
      width: 30px;
      height: 30px;
      transform: translate(-50%, -50%);
      border-radius: 50%;
      border: 1.5px solid rgba(255, 255, 255, 0.28);
      background: rgba(30, 41, 59, 0.85);
      color: #e2e8f0;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
    }
    .gear-slot.active {
      background: #16a34a;
      border-color: #ffffff;
      color: #ffffff;
      box-shadow: 0 0 10px rgba(74, 222, 128, 0.8);
    }

    /* MODAL MALETA */
    .modal {
      position: fixed;
      inset: 0;
      z-index: 60;
      background: rgba(15, 23, 42, 0.75);
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: auto;
    }
    .modal-card {
      background: #1e293b;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 18px;
      padding: 20px;
      width: 290px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      text-align: center;
    }
    .modal-card h3 {
      font-size: 16px;
      margin-bottom: 4px;
    }
  </style>
</head>
<body>
  <canvas id="game-canvas"></canvas>

  <!-- TELA INICIAL -->
  <div id="start-screen" class="overlay">
    <div id="version-badge" style="position:fixed;top:14px;right:16px;background:rgba(15,23,42,0.82);border:1px solid rgba(74,222,128,0.45);color:#4ade80;font-weight:700;font-size:12px;padding:5px 12px;border-radius:999px;">v0.4.2 Alpha</div>

    <div class="title-wrap">
      <h1>VIVENDO E CONQUISTANDO</h1>
      <p class="subtitle">BARÃO 76 • ESCOLHA A COR E INICIE</p>
    </div>

    <div class="color-panel">
      <span class="panel-label">COR DO BARÃO 76 (NOVO JOGO)</span>
      <div id="color-swatches" class="swatches">
        <button class="swatch active" data-color="0x22c55e" style="background:#22c55e" title="Verde Clássico"></button>
        <button class="swatch" data-color="0x15803d" style="background:#15803d" title="Verde Musgo"></button>
        <button class="swatch" data-color="0x1e293b" style="background:#1e293b" title="Preto Fosco"></button>
        <button class="swatch" data-color="0xf8fafc" style="background:#f8fafc" title="Branco Pérola"></button>
        <button class="swatch" data-color="0xdc2626" style="background:#dc2626" title="Vermelho Esportivo"></button>
        <button class="swatch" data-color="0x0284c7" style="background:#0284c7" title="Azul Pacífico"></button>
        <button class="swatch" data-color="0xeab308" style="background:#eab308" title="Amarelo Ouro"></button>
        <button class="swatch" data-color="0x94a3b8" style="background:#94a3b8" title="Prata Metálico"></button>
        <button class="swatch" data-color="0xd6c7b2" style="background:#d6c7b2" title="Bege Antigo"></button>
      </div>

      <div class="start-buttons">
        <button id="btn-continue" class="btn btn-green hidden">▶ Continuar</button>
        <button id="btn-new-game" class="btn btn-blue">✨ Novo Jogo</button>
        <button id="btn-quick-start" class="btn btn-orange">🚗 Iniciar Montado</button>
        <button id="btn-exit-app" class="btn btn-red">Sair</button>
      </div>
    </div>
  </div>

  <!-- HUD PRINCIPAL -->
  <div id="hud" class="hidden">
    <div class="hud-top-left">
      <div class="status-pill">
        <strong id="hud-title">BARÃO 76</strong>
        <span id="hud-location">Fazenda • R$ 500,00</span>
      </div>
    </div>

    <!-- GPS DE MAPEAMENTO (DEV MODE) -->
    <div id="dev-gps-hud">
      <div><b>GPS:</b> <span id="dev-coords">X: 0.0 | Y: 0.0 | Z: 0.0</span> • <span id="dev-yaw">0°</span></div>
      <div class="target-line" id="dev-target">Mira: Nenhum objeto</div>
    </div>

    <!-- PAINEL TELEMETRIA CARRO -->
    <div id="car-telemetry" class="telemetry-bar hidden">
      <div class="telem-main">
        <span id="telem-speed">0 km/h</span>
        <span id="telem-gear" class="gear-badge">N</span>
        <span id="telem-rpm">900 RPM</span>
      </div>
      <div class="telem-sub">
        <span>⛽ <b id="telem-fuel">100%</b></span>
        <span>🌡️ <b id="telem-temp">90°C</b></span>
        <span>🛢️ <b id="telem-oil">2.0b</b></span>
        <span>🔋 <b id="telem-batt">14.1V</b></span>
        <span>🛣️ <b id="telem-odo">0.0 km</b></span>
      </div>
    </div>

    <div class="hud-top-right">
      <button id="btn-cam" class="hud-btn hidden">📷 Interna</button>
      <button id="btn-ignition" class="hud-btn hidden">🔑 OFF</button>
      <button id="btn-lights" class="hud-btn hidden">💡 OFF</button>
      <button id="btn-zoom" class="hud-btn">🔍 Zoom</button>
      <button id="btn-drop" class="hud-btn hidden">✋ Soltar</button>
      <button id="btn-ratchet-dir" class="hud-btn hidden">🔧 Apertar</button>
      <button id="btn-sound" class="hud-btn">🔊</button>
      <button id="btn-menu" class="hud-btn btn-danger">Sair</button>
    </div>

    <!-- MIRA CENTRAL -->
    <div id="crosshair"></div>
    <div id="aim-hint" class="aim-hint hidden"></div>

    <!-- CONTROLES A PÉ -->
    <div id="walk-controls">
      <div id="joy-zone" class="joy-zone">
        <div id="joy-stick" class="joy-stick"></div>
      </div>
    </div>

    <!-- CONTROLES DIRIGINDO -->
    <div id="drive-controls" class="hidden">
      <div class="steer-group">
        <button id="btn-left" class="ctrl-btn">◀<br><span>ESQ</span></button>
        <button id="btn-right" class="ctrl-btn">▶<br><span>DIR</span></button>
      </div>

      <!-- CÂMBIO H-SHIFTER 5 MARCHAS + RÉ (APENAS CARRO) -->
      <div id="h-shifter" class="h-shifter">
        <button class="gear-slot" data-gear="1" style="left:18%;top:22%">1</button>
        <button class="gear-slot" data-gear="3" style="left:50%;top:22%">3</button>
        <button class="gear-slot" data-gear="5" style="left:82%;top:22%">5</button>
        <button class="gear-slot active" data-gear="N" style="left:50%;top:50%">N</button>
        <button class="gear-slot" data-gear="2" style="left:18%;top:78%">2</button>
        <button class="gear-slot" data-gear="4" style="left:50%;top:78%">4</button>
        <button class="gear-slot" data-gear="R" style="left:82%;top:78%;color:#f87171">R</button>
      </div>

      <!-- BOTÃO GRAU (APENAS MOTOCA 99 EM BAIXA VELOCIDADE) -->
      <button id="btn-grau" class="grau-btn hidden">🏍️ GRAU</button>

      <div class="pedal-group">
        <button id="btn-brake" class="ctrl-btn">■<br><span>FREIO</span></button>
        <button id="btn-gas" class="ctrl-btn">▲<br><span>GÁS</span></button>
      </div>
    </div>

    <!-- MODAL MALETA DE FERRAMENTAS -->
    <div id="toolbox-modal" class="modal hidden">
      <div class="modal-card">
        <h3>🧰 Maleta de Ferramentas</h3>
        <button id="pick-wrench" class="btn btn-green">🔧 Chave Catraca (Parafusos)</button>
        <button id="pick-toolbox-carry" class="btn btn-blue">📦 Carregar Maleta</button>
        <button id="close-toolbox" class="btn btn-red">Fechar</button>
      </div>
    </div>
  </div>

  <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
  <script src="js/state.js"></script>
  <script src="js/audio.js"></script>
  <script src="js/world.js"></script>
  <script src="js/car.js"></script>
  <script src="js/physics.js"></script>
  <script src="js/player.js"></script>
  <script src="js/main.js"></script>
</body>
</html>
