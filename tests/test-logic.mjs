import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

const { parseVoiceCommand } = require(path.join(root, "js/voice.js"));
const {
  laneCenter,
  createSteeringState,
  applySteerCommand,
  stepSteering,
} = require(path.join(root, "js/game.js"));

// 1. Voice command recognition tests
assert.equal(parseVoiceCommand("left"), "LEFT");
assert.equal(parseVoiceCommand("RIGHT!"), "RIGHT");
assert.equal(parseVoiceCommand("go left"), "LEFT");
assert.equal(parseVoiceCommand("turn right"), "RIGHT");
assert.equal(parseVoiceCommand("stop"), "STOP");
assert.equal(parseVoiceCommand("pause"), "PAUSE");
assert.equal(parseVoiceCommand("resume"), "RESUME");
assert.equal(parseVoiceCommand("left right"), "RIGHT"); // latest word wins
assert.equal(parseVoiceCommand("hello how are you"), null);
// Long unrelated background conversation (> 5 words) should be ignored
assert.equal(
  parseVoiceCommand("hey did you turn left at the store earlier today"),
  null
);
assert.equal(parseVoiceCommand(""), null);

// 2. Smooth lane steering & STOP behavior tests
const car = createSteeringState();
assert.equal(car.lane, 1);
assert.equal(car.x, laneCenter(1));

applySteerCommand(car, "LEFT");
assert.equal(car.lane, 0);
assert.equal(car.targetX, laneCenter(0));

// Step halfway -> should move smoothly toward lane 0
stepSteering(car, 0.05);
assert.ok(car.x < laneCenter(1) && car.x > laneCenter(0), "car should glide smoothly left");

// STOP mid-glide -> stops steering immediately
const xBeforeStop = car.x;
applySteerCommand(car, "STOP");
stepSteering(car, 0.1);
assert.equal(car.x, xBeforeStop, "STOP should halt lateral movement immediately");
assert.equal(car.steering, false);

// Single RIGHT command reaches lane center and stops automatically
car.lane = 1;
car.x = laneCenter(1);
applySteerCommand(car, "RIGHT");
for (let i = 0; i < 60; i++) stepSteering(car, 1 / 60);
assert.equal(car.x, laneCenter(2));
assert.equal(car.steering, false);
assert.equal(car.tilt, 0);

// Clamps at outer lanes
applySteerCommand(car, "RIGHT");
assert.equal(car.lane, 2);

// 3. PWA manifest, service worker, icons, and Vercel config checks
const manifest = JSON.parse(
  fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8")
);
assert.equal(manifest.name, "Highway Rush");
assert.equal(manifest.short_name, "Highway Rush");
assert.equal(manifest.display, "standalone");
assert.equal(manifest.start_url, "/");
assert.ok(manifest.icons.some((i) => i.sizes === "192x192"));
assert.ok(manifest.icons.some((i) => i.sizes === "512x512"));

for (const icon of manifest.icons) {
  const iconPath = path.join(root, icon.src.replace(/^\//, ""));
  assert.ok(fs.existsSync(iconPath), `Missing icon file: ${icon.src}`);
  assert.ok(fs.statSync(iconPath).size > 500, `Icon too small: ${icon.src}`);
}

const sw = fs.readFileSync(path.join(root, "service-worker.js"), "utf8");
for (const asset of [
  "/index.html",
  "/css/style.css",
  "/js/sound.js",
  "/js/voice.js",
  "/js/game.js",
  "/js/pwa.js",
  "/manifest.webmanifest",
]) {
  assert.ok(sw.includes(asset), `Service worker missing precache asset: ${asset}`);
}

// Ensure no hardcoded localhost URLs in app files
for (const rel of [
  "index.html",
  "manifest.webmanifest",
  "service-worker.js",
  "vercel.json",
  "css/style.css",
  "js/sound.js",
  "js/voice.js",
  "js/game.js",
  "js/pwa.js",
]) {
  const txt = fs.readFileSync(path.join(root, rel), "utf8");
  assert.ok(!/localhost|127\.0\.0\.1/.test(txt), `Hardcoded localhost found in ${rel}`);
}

const vercelCfg = JSON.parse(
  fs.readFileSync(path.join(root, "vercel.json"), "utf8")
);
assert.ok(Array.isArray(vercelCfg.headers) && vercelCfg.headers.length >= 2);

console.log("ALL TESTS PASSED: voice parsing, smooth steering, PWA assets, offline cache list, and Vercel config verified.");
