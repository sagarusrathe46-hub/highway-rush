// voice.js — Continuous Web Speech API voice controller for Highway Rush
((globalScope) => {
  "use strict";

  const COMMAND_WORDS = {
    left: "LEFT",
    right: "RIGHT",
    stop: "STOP",
    hold: "STOP",
    stay: "STOP",
    pause: "PAUSE",
    resume: "RESUME",
    continue: "RESUME",
  };

  /**
   * Parses a speech transcript into one of:
   * "LEFT" | "RIGHT" | "STOP" | "PAUSE" | "RESUME" | null
   *
   * Ignores long background conversations (> 5 words) to avoid false triggers.
   */
  function parseVoiceCommand(transcript) {
    if (typeof transcript !== "string") return null;
    const cleaned = transcript
      .toLowerCase()
      .replace(/[^a-z\s]/g, " ")
      .trim();
    if (!cleaned) return null;

    const tokens = cleaned.split(/\s+/);
    if (tokens.length > 5) return null;

    // Scan from newest word backwards so latest command wins
    for (let i = tokens.length - 1; i >= 0; i--) {
      const cmd = COMMAND_WORDS[tokens[i]];
      if (cmd) return cmd;
    }
    return null;
  }

  function createVoiceController(options = {}) {
    const onCommand = options.onCommand || (() => {});
    const onStateChange = options.onStateChange || (() => {});
    const onStatus = options.onStatus || (() => {});

    const SpeechRecognitionCtor =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;

    let recognition = null;
    let enabled = false;
    let listening = false;
    let restartTimer = null;
    let lastResultIndex = -1;
    let lastCmd = null;
    let lastCmdAt = 0;

    function isSupported() {
      return Boolean(SpeechRecognitionCtor);
    }

    function clearRestartTimer() {
      if (restartTimer !== null) {
        clearTimeout(restartTimer);
        restartTimer = null;
      }
    }

    function emitState(error = false) {
      onStateChange({ enabled, listening, supported: isSupported(), error });
    }

    function scheduleRestart(delayMs = 220) {
      clearRestartTimer();
      if (!enabled) return;
      restartTimer = setTimeout(() => {
        restartTimer = null;
        if (!enabled || !recognition) return;
        try {
          recognition.start();
        } catch (_err) {
          // Recognition may already be starting; ignore InvalidStateError
        }
      }, delayMs);
    }

    function initRecognition() {
      if (recognition || !SpeechRecognitionCtor) return;
      recognition = new SpeechRecognitionCtor();
      recognition.lang = "en-US";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        listening = true;
        emitState(false);
        onStatus("Listening… Say LEFT, RIGHT, STOP, PAUSE, RESUME", "ok");
      };

      recognition.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0] ? result[0].transcript : "";
          const cmd = parseVoiceCommand(transcript);
          if (!cmd) continue;

          const now = Date.now();
          // Skip duplicate firing of the same command inside the same speech result
          if (i === lastResultIndex && cmd === lastCmd) continue;
          // Short debounce across back-to-back segments for identical command
          if (cmd === lastCmd && now - lastCmdAt < 350) continue;

          lastResultIndex = i;
          lastCmd = cmd;
          lastCmdAt = now;
          onCommand(cmd, transcript.trim());
        }
      };

      recognition.onerror = (event) => {
        const err = event && event.error ? event.error : "unknown";
        if (err === "not-allowed" || err === "service-not-allowed") {
          enabled = false;
          listening = false;
          clearRestartTimer();
          emitState(true);
          onStatus(
            "Microphone permission denied. Use touch buttons or keyboard controls.",
            "error"
          );
          return;
        }
        if (err === "audio-capture") {
          enabled = false;
          listening = false;
          clearRestartTimer();
          emitState(true);
          onStatus(
            "No microphone detected. Use touch buttons or keyboard controls.",
            "error"
          );
          return;
        }
        if (err === "network") {
          listening = false;
          emitState(false);
          onStatus(
            "Voice recognition needs internet in this browser. Touch & keyboard still work offline.",
            "error"
          );
          scheduleRestart(1800);
          return;
        }
        // Transient errors like "no-speech" or "aborted" recover via onend
      };

      recognition.onend = () => {
        listening = false;
        emitState(false);
        if (enabled) {
          scheduleRestart(220);
        }
      };
    }

    function enable() {
      if (!isSupported()) {
        emitState(true);
        onStatus(
          "Voice control is not supported in this browser. Use touch buttons or keyboard.",
          "error"
        );
        return false;
      }
      if (enabled) return true;

      initRecognition();
      enabled = true;
      lastResultIndex = -1;
      emitState(false);
      onStatus("Requesting microphone access…", "info");

      try {
        recognition.start();
      } catch (_err) {
        scheduleRestart(200);
      }
      return true;
    }

    function disable() {
      enabled = false;
      listening = false;
      clearRestartTimer();
      if (recognition) {
        try {
          recognition.stop();
        } catch (_err) {
          // Ignore if already stopped
        }
      }
      emitState(false);
      onStatus("Voice control OFF. Say LEFT, RIGHT, STOP, PAUSE, RESUME when enabled.", "info");
    }

    function toggle() {
      if (enabled) {
        disable();
      } else {
        enable();
      }
      return enabled;
    }

    return {
      isSupported,
      isEnabled: () => enabled,
      isListening: () => listening,
      enable,
      disable,
      toggle,
    };
  }

  const api = { parseVoiceCommand, createVoiceController };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    globalScope.HighwayVoice = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
