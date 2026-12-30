# Highway Rush — Voice-Controlled 2D Car Racing PWA

**Highway Rush** is a lightweight, offline-capable 2D HTML5 Canvas car racing game with continuous Web Speech API voice controls, touch/keyboard fallbacks, and full Progressive Web App (PWA) installability.

## Features

- **Voice Control (Web Speech API)**: Say `"LEFT"`, `"RIGHT"`, `"STOP"`, `"PAUSE"`, or `"RESUME"` continuously after enabling the microphone button.
- **Smooth Lane Steering**: Single voice commands glide the car smoothly into the target lane and stop automatically once centered.
- **Graceful Fallbacks**: Microphone permission is requested only when you tap **Voice: OFF → ON**. If denied or unsupported, touch buttons and keyboard controls (`←`/`→`, `A`/`D`, `S`/`↓`, `P`/`Space`) work seamlessly.
- **Installable PWA**: Includes `manifest.webmanifest`, `service-worker.js`, `192×192` & `512×512` icons, standalone display mode, install button, and offline badge.
- **Offline Gameplay**: Precaches all HTML, CSS, JS, and icon assets so the game launches and plays without internet after the first load.

## Project Structure

```text
highway-rush/
├── index.html
├── manifest.webmanifest
├── service-worker.js
├── vercel.json
├── css/style.css
├── js/
│   ├── sound.js
│   ├── voice.js
│   ├── game.js
│   └── pwa.js
├── icons/
│   ├── icon-192.png
│   ├── icon-512.png
│   └── icon-maskable-512.png
└── tests/test-logic.mjs
```

## Run Locally

```bash
cd highway-rush
npx serve .
# or with Python:
python3 -m http.server 8080
```

Open `http://localhost:8080` in Chrome or Edge. (Browsers treat `localhost` and HTTPS origins as secure contexts for both Service Workers and the Web Speech API.)

## Run Unit Tests

```bash
node tests/test-logic.mjs
```

## Deploy to Vercel (Step-by-Step)

### Option A: Deploy via GitHub (Recommended)

1. **Initialize Git and push to GitHub**:
   ```bash
   cd highway-rush
   git init
   git add .
   git commit -m "Initial Highway Rush voice-controlled racing PWA"
   git branch -M main
   git remote add origin https://github.com/<your-username>/highway-rush.git
   git push -u origin main
   ```
2. **Import into Vercel**:
   - Go to [vercel.com/new](https://vercel.com/new) and sign in with GitHub.
   - Click **Import** next to your `highway-rush` repository.
   - **Framework Preset**: `Other` (static site).
   - **Root Directory**: `./` (or `highway-rush` if you pushed the parent folder).
   - **Build Command**: leave empty (none required).
   - **Output Directory**: leave empty (`.`).
3. Click **Deploy**. Vercel automatically serves the site over **HTTPS**, which is required for microphone access and PWA installation on mobile devices.

### Option B: Deploy via Vercel CLI

```bash
npm i -g vercel
cd highway-rush
vercel --prod
```

## Testing Checklist After Deployment

1. Open the deployed `https://<your-app>.vercel.app` URL on desktop Chrome and Android Chrome.
2. Tap **START RACE**, tap **Voice: OFF** to grant microphone permission, and say `"LEFT"`, `"RIGHT"`, `"STOP"`, `"PAUSE"`, `"RESUME"`.
3. Deny microphone permission in a private tab to confirm the error banner appears without crashing and touch/keyboard controls remain responsive.
4. Click **Install** (or browser's *Add to Home Screen*) to verify standalone PWA installation.
5. Enable Airplane Mode / DevTools Offline mode and reload to confirm the **OFFLINE** badge appears and the game still launches and plays.
