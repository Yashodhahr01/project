# EyeBlink – Eye Blink to Text Conversation Using Morse Code

An assistive communication web application that detects intentional eye blinks in real time using MediaPipe Face Landmarker, translates short and long blinks into International Morse Code, decodes characters into sentences, and speaks completed messages aloud using the Web Speech API.

## Project Structure

- `index.html` — Application shell and Google Fonts (`Plus Jakarta Sans`, `IBM Plex Mono`)
- `public/mediapipe/wasm/` — Local MediaPipe Vision WASM runtime assets
- `src/App.tsx` — Main 5-page application shell (`Home`, `How It Works`, `Morse Dictionary`, `Live Translator`, `About`) and `localStorage` persistence
- `src/data/morse.ts` — International Morse Code dictionary (`A–Z`, `0–9`, punctuation), prefix lookup, and quick assistive phrases
- `src/utils/audio.ts` — Web Audio API dot/dash beep generator and Web Speech API (`speakAloud`, `pauseSpeech`, `resumeSpeech`, `stopSpeech`)
- `src/components/LandingPage.tsx` — Hero section, illustration, and core feature highlights
- `src/components/EyeSensorViewport.tsx` — Browser MediaDevices webcam capture, MediaPipe Face Landmarker EAR & blendshape detection, optical Eye-ROI fallback, Touch/Key Switch pad, and Demo player
- `src/components/SignalOscilloscope.tsx` — Real-time Eye Aspect Ratio (EAR) & openness waveform chart
- `src/components/CommunicatorWorkspace.tsx` — Live Translation Dashboard (calibration controls, Morse buffer, sentence composer, TTS controls, quick phrases, and conversation history)
- `src/components/MorseGuideView.tsx` — Searchable Morse Code Dictionary with interactive audio playback
- `src/components/HowItWorksPage.tsx` — Interactive 7-step workflow diagram
- `src/components/AboutPage.tsx` — Project overview, objectives, tech stack, applications, and deployment notes

## Key Dependencies

- `react`, `react-dom`
- `@mediapipe/tasks-vision` (MediaPipe Face Landmarker)
- `lucide-react`
- `tailwindcss`, `@tailwindcss/vite`
- `vite`

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in Google Chrome and grant webcam permission when prompted.

## Build & Deploy to Vercel

```bash
npm run build
npx vercel --prod
```

Configure Vercel with:
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
