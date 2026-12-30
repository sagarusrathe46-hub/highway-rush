// sound.js — Lightweight Web Audio API sound effects (zero external assets, offline-safe)
(() => {
  "use strict";

  let ctx = null;
  let enabled = true;

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = "sine", gainVal = 0.08, endFreq = null) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  window.HighwaySound = {
    isEnabled: () => enabled,
    setEnabled(val) {
      enabled = Boolean(val);
    },
    steer() {
      tone(320, 0.09, "triangle", 0.06, 480);
    },
    coin() {
      tone(740, 0.08, "sine", 0.07, 1180);
    },
    voiceAck() {
      tone(520, 0.07, "sine", 0.05, 680);
    },
    pause() {
      tone(420, 0.1, "square", 0.04, 280);
    },
    resume() {
      tone(280, 0.1, "square", 0.04, 460);
    },
    crash() {
      tone(150, 0.28, "sawtooth", 0.11, 45);
      setTimeout(() => tone(95, 0.22, "square", 0.08, 35), 60);
    },
  };
})();
