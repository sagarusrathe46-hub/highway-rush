// game.js — Highway Rush 2D Canvas Car Racing Engine + Steering Logic
((globalScope) => {
  "use strict";

  const CANVAS_W = 420;
  const CANVAS_H = 720;
  const ROAD_LEFT = 54;
  const ROAD_WIDTH = 312;
  const LANE_COUNT = 3;
  const LANE_WIDTH = ROAD_WIDTH / LANE_COUNT;
  const STORAGE_BEST_KEY = "highway_rush_best_v1";

  function laneCenter(laneIndex) {
    const clamped = Math.max(0, Math.min(LANE_COUNT - 1, laneIndex));
    return ROAD_LEFT + LANE_WIDTH * (clamped + 0.5);
  }

  function nearestLane(x) {
    const raw = Math.floor((x - ROAD_LEFT) / LANE_WIDTH);
    return Math.max(0, Math.min(LANE_COUNT - 1, raw));
  }

  function createSteeringState() {
    return {
      lane: 1,
      x: laneCenter(1),
      targetX: laneCenter(1),
      tilt: 0,
      steering: false,
    };
  }

  function applySteerCommand(state, cmd) {
    if (cmd === "LEFT") {
      state.lane = Math.max(0, state.lane - 1);
      state.targetX = laneCenter(state.lane);
      state.steering = true;
    } else if (cmd === "RIGHT") {
      state.lane = Math.min(LANE_COUNT - 1, state.lane + 1);
      state.targetX = laneCenter(state.lane);
      state.steering = true;
    } else if (cmd === "STOP") {
      // Stop lateral steering immediately and keep the car in its current lane
      state.targetX = state.x;
      state.lane = nearestLane(state.x);
      state.steering = false;
      state.tilt = 0;
    }
    return state;
  }

  function stepSteering(state, dt) {
    const diff = state.targetX - state.x;
    if (Math.abs(diff) < 0.75) {
      state.x = state.targetX;
      state.steering = false;
      state.tilt *= Math.exp(-18 * dt);
      if (Math.abs(state.tilt) < 0.005) state.tilt = 0;
      return state;
    }
    const factor = 1 - Math.exp(-13 * dt);
    const step = diff * factor;
    state.x += step;
    state.steering = true;
    const desiredTilt = Math.max(-0.24, Math.min(0.24, diff * 0.0045));
    state.tilt += (desiredTilt - state.tilt) * Math.min(1, 16 * dt);
    return state;
  }

  const logicApi = {
    CANVAS_W,
    CANVAS_H,
    LANE_COUNT,
    laneCenter,
    nearestLane,
    createSteeringState,
    applySteerCommand,
    stepSteering,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = logicApi;
    return;
  }

  globalScope.HighwayLogic = logicApi;

  // Browser runtime initialization
  const canvas = document.getElementById("game-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const SFX = window.HighwaySound;

  const ui = {
    score: document.getElementById("hud-score"),
    speed: document.getElementById("hud-speed"),
    best: document.getElementById("hud-best"),
    btnSound: document.getElementById("btn-sound"),
    btnPause: document.getElementById("btn-pause"),
    btnMic: document.getElementById("btn-mic"),
    micBtnText: document.getElementById("mic-btn-text"),
    voiceListening: document.getElementById("voice-listening"),
    voiceLastCmd: document.getElementById("voice-last-cmd"),
    voiceStatusMsg: document.getElementById("voice-status-msg"),
    overlayStart: document.getElementById("overlay-start"),
    overlayPause: document.getElementById("overlay-pause"),
    overlayGameOver: document.getElementById("overlay-gameover"),
    btnStart: document.getElementById("btn-start"),
    btnResume: document.getElementById("btn-resume"),
    btnRestartPause: document.getElementById("btn-restart-pause"),
    btnRestart: document.getElementById("btn-restart"),
    finalScore: document.getElementById("final-score"),
    finalCoins: document.getElementById("final-coins"),
    finalBest: document.getElementById("final-best"),
    btnLeft: document.getElementById("btn-left"),
    btnStop: document.getElementById("btn-stop"),
    btnRight: document.getElementById("btn-right"),
  };

  const TRAFFIC_TYPES = [
    { w: 46, h: 82, color: "#ef4444", roof: "#991b1b", speedMul: 0.56 },
    { w: 48, h: 86, color: "#f59e0b", roof: "#b45309", speedMul: 0.62 },
    { w: 46, h: 80, color: "#a855f7", roof: "#6b21a8", speedMul: 0.68 },
    { w: 54, h: 108, color: "#10b981", roof: "#047857", speedMul: 0.48 },
    { w: 46, h: 82, color: "#eab308", roof: "#a16207", speedMul: 0.65 },
  ];

  let bestScore = Number(localStorage.getItem(STORAGE_BEST_KEY) || 0);
  ui.best.textContent = String(bestScore);

  const game = {
    mode: "start", // start | running | paused | gameover
    player: {
      ...createSteeringState(),
      y: CANVAS_H - 132,
      w: 46,
      h: 84,
    },
    speed: 310, // px/sec
    roadOffset: 0,
    score: 0,
    coins: 0,
    spawnTimer: 0.7,
    coinTimer: 1.4,
    enemies: [],
    pickups: [],
    popups: [],
    sparks: [],
    shakeTime: 0,
    lastFrame: 0,
    cmdFlash: "",
    cmdFlashTimer: 0,
  };

  function resetGame() {
    const steer = createSteeringState();
    game.player.lane = steer.lane;
    game.player.x = steer.x;
    game.player.targetX = steer.targetX;
    game.player.tilt = 0;
    game.player.steering = false;
    game.speed = 320;
    game.roadOffset = 0;
    game.score = 0;
    game.coins = 0;
    game.spawnTimer = 0.6;
    game.coinTimer = 1.2;
    game.enemies = [];
    game.pickups = [];
    game.popups = [];
    game.sparks = [];
    game.shakeTime = 0;
    game.cmdFlash = "";
    game.cmdFlashTimer = 0;
    updateHud();
  }

  function showOverlays() {
    ui.overlayStart.classList.toggle("hidden", game.mode !== "start");
    ui.overlayPause.classList.toggle("hidden", game.mode !== "paused");
    ui.overlayGameOver.classList.toggle("hidden", game.mode !== "gameover");
    ui.btnPause.textContent = game.mode === "paused" ? "▶" : "⏸";
  }

  function startGame() {
    resetGame();
    game.mode = "running";
    showOverlays();
    SFX.resume();
  }

  function pauseGame() {
    if (game.mode !== "running") return;
    game.mode = "paused";
    showOverlays();
    SFX.pause();
  }

  function resumeGame() {
    if (game.mode !== "paused") return;
    game.mode = "running";
    game.lastFrame = performance.now();
    showOverlays();
    SFX.resume();
  }

  function triggerGameOver() {
    game.mode = "gameover";
    game.shakeTime = 0.35;
    SFX.crash();
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 220;
      game.sparks.push({
        x: game.player.x,
        y: game.player.y - 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        color: i % 2 === 0 ? "#fb923c" : "#fde047",
      });
    }
    const finalScore = Math.floor(game.score);
    if (finalScore > bestScore) {
      bestScore = finalScore;
      try {
        localStorage.setItem(STORAGE_BEST_KEY, String(bestScore));
      } catch (_err) {
        // Ignore storage quota errors
      }
    }
    ui.finalScore.textContent = String(finalScore);
    ui.finalCoins.textContent = String(game.coins);
    ui.finalBest.textContent = String(bestScore);
    ui.best.textContent = String(bestScore);
    showOverlays();
  }

  function handleCommand(cmd, source = "input") {
    if (source === "voice") {
      ui.voiceLastCmd.textContent = cmd;
      game.cmdFlash = cmd;
      game.cmdFlashTimer = 0.9;
      SFX.voiceAck();
    }

    if (cmd === "PAUSE") {
      pauseGame();
      return;
    }
    if (cmd === "RESUME") {
      if (game.mode === "paused") {
        resumeGame();
      } else if (game.mode === "start" || game.mode === "gameover") {
        startGame();
      }
      return;
    }

    if (game.mode !== "running") return;

    if (cmd === "LEFT" || cmd === "RIGHT" || cmd === "STOP") {
      const prevTarget = game.player.targetX;
      applySteerCommand(game.player, cmd);
      if (cmd !== "STOP" && game.player.targetX !== prevTarget) {
        SFX.steer();
      }
    }
  }

  function spawnEnemy() {
    // Pick a lane that won't create an impassable 3-lane wall near the top
    const blockedTop = new Set();
    for (const e of game.enemies) {
      if (e.y < 190) blockedTop.add(e.lane);
    }
    const candidateLanes = [];
    for (let l = 0; l < LANE_COUNT; l++) {
      if (!blockedTop.has(l)) candidateLanes.push(l);
    }
    if (candidateLanes.length <= 1) return; // Always leave at least 1 lane open

    const lane = candidateLanes[Math.floor(Math.random() * candidateLanes.length)];
    const type = TRAFFIC_TYPES[Math.floor(Math.random() * TRAFFIC_TYPES.length)];
    game.enemies.push({
      lane,
      x: laneCenter(lane),
      y: -type.h,
      w: type.w,
      h: type.h,
      color: type.color,
      roof: type.roof,
      speedMul: type.speedMul,
    });
  }

  function spawnCoin() {
    const lane = Math.floor(Math.random() * LANE_COUNT);
    const x = laneCenter(lane);
    // Avoid overlapping a newly spawned enemy at the top
    const crowded = game.enemies.some((e) => e.lane === lane && e.y < 120);
    if (crowded) return;
    game.pickups.push({
      lane,
      x,
      y: -30,
      r: 14,
      spin: 0,
    });
  }

  function boxesOverlap(a, b, pad = 6) {
    return (
      Math.abs(a.x - b.x) < (a.w + b.w) * 0.5 - pad &&
      Math.abs(a.y - b.y) < (a.h + b.h) * 0.5 - pad
    );
  }

  function updateHud() {
    ui.score.textContent = String(Math.floor(game.score));
    const kmh = game.mode === "running" ? Math.round(game.speed * 0.36) : 0;
    ui.speed.textContent = `${kmh} km/h`;
    if (Math.floor(game.score) > bestScore) {
      ui.best.textContent = String(Math.floor(game.score));
    }
  }

  function update(dt) {
    if (game.shakeTime > 0) {
      game.shakeTime = Math.max(0, game.shakeTime - dt);
    }
    if (game.cmdFlashTimer > 0) {
      game.cmdFlashTimer = Math.max(0, game.cmdFlashTimer - dt);
    }

    for (let i = game.sparks.length - 1; i >= 0; i--) {
      const s = game.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) game.sparks.splice(i, 1);
    }

    if (game.mode !== "running") return;

    // Smooth speed progression
    game.speed = Math.min(720, game.speed + 11 * dt);
    game.roadOffset = (game.roadOffset + game.speed * dt) % 64;
    game.score += game.speed * dt * 0.045;

    stepSteering(game.player, dt);

    // Spawn enemies
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) {
      spawnEnemy();
      const baseInterval = Math.max(0.46, 1.18 - (game.speed - 320) * 0.0014);
      game.spawnTimer = baseInterval * (0.85 + Math.random() * 0.35);
    }

    // Spawn coins
    game.coinTimer -= dt;
    if (game.coinTimer <= 0) {
      spawnCoin();
      game.coinTimer = 1.2 + Math.random() * 1.1;
    }

    // Update enemies
    for (let i = game.enemies.length - 1; i >= 0; i--) {
      const e = game.enemies[i];
      e.y += game.speed * e.speedMul * dt;
      if (boxesOverlap(game.player, e, 7)) {
        triggerGameOver();
        return;
      }
      if (e.y > CANVAS_H + e.h) {
        game.enemies.splice(i, 1);
      }
    }

    // Update coins
    for (let i = game.pickups.length - 1; i >= 0; i--) {
      const c = game.pickups[i];
      c.y += game.speed * 0.72 * dt;
      c.spin += dt * 7;
      const dx = game.player.x - c.x;
      const dy = game.player.y - c.y;
      if (Math.hypot(dx, dy) < 34) {
        game.coins += 1;
        game.score += 25;
        SFX.coin();
        game.popups.push({ x: c.x, y: c.y, text: "+25", life: 0.7 });
        game.pickups.splice(i, 1);
        continue;
      }
      if (c.y > CANVAS_H + 40) {
        game.pickups.splice(i, 1);
      }
    }

    // Update score popups
    for (let i = game.popups.length - 1; i >= 0; i--) {
      const p = game.popups[i];
      p.y -= 55 * dt;
      p.life -= dt;
      if (p.life <= 0) game.popups.splice(i, 1);
    }

    updateHud();
  }

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function drawCar(x, y, w, h, bodyColor, roofColor, tilt, isPlayer) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    drawRoundedRect(-w / 2 + 4, -h / 2 + 6, w, h, 12);

    // Wheels
    ctx.fillStyle = "#090d16";
    ctx.fillRect(-w / 2 - 3, -h / 2 + 12, 5, 18);
    ctx.fillRect(w / 2 - 2, -h / 2 + 12, 5, 18);
    ctx.fillRect(-w / 2 - 3, h / 2 - 30, 5, 18);
    ctx.fillRect(w / 2 - 2, h / 2 - 30, 5, 18);

    // Body
    ctx.fillStyle = bodyColor;
    drawRoundedRect(-w / 2, -h / 2, w, h, 12);

    // Racing stripe for player
    if (isPlayer) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      ctx.fillRect(-4, -h / 2 + 4, 8, h - 8);
    }

    // Cabin / Windshield
    ctx.fillStyle = "#0f172a";
    drawRoundedRect(-w / 2 + 7, -h / 2 + 18, w - 14, h - 36, 7);
    ctx.fillStyle = roofColor;
    drawRoundedRect(-w / 2 + 10, -h / 2 + 27, w - 20, h - 54, 5);

    // Headlights / Taillights
    if (isPlayer) {
      // Headlight beams
      const grad = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 - 75);
      grad.addColorStop(0, "rgba(224, 242, 254, 0.34)");
      grad.addColorStop(1, "rgba(224, 242, 254, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 5, -h / 2);
      ctx.lineTo(-w / 2 - 14, -h / 2 - 75);
      ctx.lineTo(w / 2 + 14, -h / 2 - 75);
      ctx.lineTo(w / 2 - 5, -h / 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#fef08a";
      ctx.fillRect(-w / 2 + 6, -h / 2 + 1, 9, 5);
      ctx.fillRect(w / 2 - 15, -h / 2 + 1, 9, 5);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(-w / 2 + 6, h / 2 - 5, 10, 4);
      ctx.fillRect(w / 2 - 16, h / 2 - 5, 10, 4);
    } else {
      ctx.fillStyle = "#fecaca";
      ctx.fillRect(-w / 2 + 6, h / 2 - 5, 9, 4);
      ctx.fillRect(w / 2 - 15, h / 2 - 5, 9, 4);
    }

    ctx.restore();
  }

  function render() {
    ctx.save();
    if (game.shakeTime > 0) {
      const mag = game.shakeTime * 22;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // Grass shoulders
    ctx.fillStyle = "#14532d";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Shoulder texture stripes
    ctx.fillStyle = "#166534";
    for (let y = -64 + game.roadOffset; y < CANVAS_H + 64; y += 64) {
      ctx.fillRect(0, y, ROAD_LEFT, 32);
      ctx.fillRect(ROAD_LEFT + ROAD_WIDTH, y, CANVAS_W - (ROAD_LEFT + ROAD_WIDTH), 32);
    }

    // Rumble strips
    for (let y = -64 + game.roadOffset; y < CANVAS_H + 64; y += 32) {
      const isRed = Math.floor((y - game.roadOffset) / 32) % 2 === 0;
      ctx.fillStyle = isRed ? "#ef4444" : "#f8fafc";
      ctx.fillRect(ROAD_LEFT - 10, y, 10, 32);
      ctx.fillRect(ROAD_LEFT + ROAD_WIDTH, y, 10, 32);
    }

    // Asphalt highway
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(ROAD_LEFT, 0, ROAD_WIDTH, CANVAS_H);

    // Subtle target lane guide highlight
    if (game.mode === "running") {
      const laneX = ROAD_LEFT + game.player.lane * LANE_WIDTH;
      ctx.fillStyle = "rgba(56, 189, 248, 0.06)";
      ctx.fillRect(laneX, 0, LANE_WIDTH, CANVAS_H);
    }

    // Dashed lane dividers
    ctx.fillStyle = "rgba(248, 250, 252, 0.72)";
    for (let l = 1; l < LANE_COUNT; l++) {
      const lx = ROAD_LEFT + l * LANE_WIDTH - 3;
      for (let y = -64 + game.roadOffset; y < CANVAS_H + 64; y += 64) {
        ctx.fillRect(lx, y, 6, 34);
      }
    }

    // Coins
    for (const c of game.pickups) {
      const scaleX = Math.max(0.25, Math.abs(Math.cos(c.spin)));
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(scaleX, 1);
      ctx.beginPath();
      ctx.arc(0, 0, c.r, 0, Math.PI * 2);
      ctx.fillStyle = "#facc15";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#fef08a";
      ctx.stroke();
      ctx.restore();
    }

    // Traffic cars
    for (const e of game.enemies) {
      drawCar(e.x, e.y, e.w, e.h, e.color, e.roof, 0, false);
    }

    // Player car
    drawCar(
      game.player.x,
      game.player.y,
      game.player.w,
      game.player.h,
      "#0ea5e9",
      "#0369a1",
      game.player.tilt,
      true
    );

    // Sparks
    for (const s of game.sparks) {
      ctx.globalAlpha = Math.max(0, s.life * 1.4);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Score popups
    ctx.font = "800 18px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    for (const p of game.popups) {
      ctx.globalAlpha = Math.min(1, p.life * 1.8);
      ctx.fillStyle = "#fde047";
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;

    // Brief on-canvas voice command feedback pill
    if (game.cmdFlashTimer > 0 && game.cmdFlash) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, game.cmdFlashTimer * 1.6);
      ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
      drawRoundedRect(CANVAS_W / 2 - 72, 18, 144, 34, 17);
      ctx.fillStyle = "#38bdf8";
      ctx.font = "800 15px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`🎤 ${game.cmdFlash}`, CANVAS_W / 2, 40);
      ctx.restore();
    }

    ctx.restore();
  }

  function loop(now) {
    if (!game.lastFrame) game.lastFrame = now;
    const dt = Math.min(0.05, (now - game.lastFrame) / 1000);
    game.lastFrame = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Voice controller wiring
  const voice = window.HighwayVoice.createVoiceController({
    onCommand(cmd) {
      handleCommand(cmd, "voice");
    },
    onStateChange({ enabled, listening, error }) {
      ui.btnMic.classList.toggle("active", enabled && !error);
      ui.btnMic.classList.toggle("error", Boolean(error));
      ui.btnMic.setAttribute("aria-pressed", String(enabled));
      ui.micBtnText.textContent = enabled ? "Voice: ON" : "Voice: OFF";
      ui.voiceListening.classList.toggle("hidden", !listening);
    },
    onStatus(msg, level) {
      ui.voiceStatusMsg.textContent = msg;
      ui.voiceStatusMsg.classList.remove("error", "ok");
      if (level === "error") ui.voiceStatusMsg.classList.add("error");
      if (level === "ok") ui.voiceStatusMsg.classList.add("ok");
    },
  });

  if (!voice.isSupported()) {
    ui.voiceStatusMsg.textContent =
      "Voice recognition unavailable here — touch & keyboard controls active.";
  }

  // Button listeners
  ui.btnMic.addEventListener("click", () => voice.toggle());
  ui.btnStart.addEventListener("click", startGame);
  ui.btnResume.addEventListener("click", resumeGame);
  ui.btnRestartPause.addEventListener("click", startGame);
  ui.btnRestart.addEventListener("click", startGame);

  ui.btnPause.addEventListener("click", () => {
    if (game.mode === "running") pauseGame();
    else if (game.mode === "paused") resumeGame();
  });

  ui.btnSound.addEventListener("click", () => {
    const next = !SFX.isEnabled();
    SFX.setEnabled(next);
    ui.btnSound.textContent = next ? "🔊" : "🔇";
    ui.btnSound.setAttribute("aria-pressed", String(next));
  });

  function bindSteerButton(btn, cmd) {
    const trigger = (e) => {
      e.preventDefault();
      btn.classList.add("pressed");
      handleCommand(cmd, "touch");
    };
    const release = () => btn.classList.remove("pressed");
    btn.addEventListener("pointerdown", trigger);
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointerleave", release);
    btn.addEventListener("pointercancel", release);
  }

  bindSteerButton(ui.btnLeft, "LEFT");
  bindSteerButton(ui.btnStop, "STOP");
  bindSteerButton(ui.btnRight, "RIGHT");

  // Keyboard controls
  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      e.preventDefault();
      handleCommand("LEFT", "keyboard");
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      e.preventDefault();
      handleCommand("RIGHT", "keyboard");
    } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
      e.preventDefault();
      handleCommand("STOP", "keyboard");
    } else if (e.key === "p" || e.key === "P" || e.key === "Escape") {
      if (game.mode === "running") pauseGame();
      else if (game.mode === "paused") resumeGame();
    } else if (e.key === " " || e.key === "Enter") {
      if (game.mode === "start" || game.mode === "gameover") {
        e.preventDefault();
        startGame();
      } else if (game.mode === "paused") {
        e.preventDefault();
        resumeGame();
      }
    }
  });

  // Expose minimal debug/test hooks on window
  window.HighwayGame = {
    start: startGame,
    pause: pauseGame,
    resume: resumeGame,
    command: handleCommand,
    getState: () => ({
      mode: game.mode,
      lane: game.player.lane,
      x: game.player.x,
      targetX: game.player.targetX,
      score: Math.floor(game.score),
    }),
  };

  showOverlays();
  requestAnimationFrame(loop);
})(typeof window !== "undefined" ? window : globalThis);
