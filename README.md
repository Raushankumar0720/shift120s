# Shift — Get Unstuck in 120s

![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-121417?style=flat-square&logo=expo)
![React Native](https://img.shields.io/badge/React%20Native-0.88-6B8F7B?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/AI%20Proxy-Cloudflare%20Workers-F38020?style=flat-square&logo=cloudflare&logoColor=white)
![Offline First](https://img.shields.io/badge/Architecture-Offline--First-9B8FB8?style=flat-square)

> **One-line pitch:** A calm, offline-first mobile app that breaks task paralysis in seconds by pairing an instant **freeze-level input** and **5-second Breath Bridge** with a zero-guilt **Momentum Chain**.

---

## App Showcase

| Start in 1 Tap | Physiological Reset | One Tiny Physical Step | Late-Night Dark Mode |
| :---: | :---: | :---: | :---: |
| ![Home Screen Showcase](./docs/screenshots/store-1-home.png) | ![Breath Reset Showcase](./docs/screenshots/store-2-breath.png) | ![Focus Anchor Showcase](./docs/screenshots/store-3-anchor.png) | ![Dark Lavender Showcase](./docs/screenshots/store-4-dark.png) |
| **Zero-clutter Home** with 1-tap rescue & 3-slot Brain Offload Queue | **22s Physiological Sigh** with soft haptics to lower tension first | **100s Focus Anchor** with soundscapes, voice cues & step shrinking | **Low-glare Midnight Slate + Dusty Lavender** theme for night focus |

---

## 1. The Problem

Traditional to-do lists and productivity apps assume the user lacks **organization**. When someone is experiencing **task paralysis** (avoidance freeze, overwhelm, or burnout), the real blocker is **nervous-system friction**, not a missing calendar:

- **Long task lists amplify dread:** Seeing 25 overdue items triggers avoidance instead of action.
- **High-saturation UI signals urgency:** Bright red badges, streak guilt, and loud notifications spike stress and push users away.
- **Planning requires energy you don't have:** Asking a frozen user to "prioritize, tag, and schedule" stops them before they start.

---

## 2. The Solution

**Shift** replaces planning with an **input-first somatic-to-action loop** (`Dump → 5s Breath → 1 Tiny Step → Momentum Chain`):

1. **Calm Living Home (`HomeScreen`, `CalmHeroVisual`):** Opens directly to a serene, gently animated hero and a single prompt (*"What are you avoiding right now?"*), 4 tailored quick chips, and a 3-state **Freeze Level** selector (`Mild` / `Stuck` / `Frozen`).
2. **5-Second Breath Bridge (`BreathScreen`):** Fires the AI step request immediately while guiding **one 5.5-second physiological sigh** (`1.8s inhale → 0.85s top-up → 2.8s soft exhale`), turning wait time into calm nervous-system relief.
3. **Single-Step Momentum Chain (`AnchorScreen`, `AudioAnchor`):** Displays **one concrete physical micro-step under 12 words** at a time with a quiet count-up timer (`0:00`), 5-dot momentum chain, **Did it → Next step**, **Too big → Shrink**, and **Park for later** (plus optional **3-step checklist** mode).
4. **Quiet Ambient Audio (`AudioAnchor`):** Pairs your step with **Soft Rain** (default), **Brown Noise**, or **40Hz Focus Sound**, with robotic OS voice (`expo-speech`) muted by default (opt-in) and optional **10m / 25m Stay-in-Flow** sprints.
5. **3-Slot Brain Offload Queue (`HomeScreen`):** Lets users park up to **3** stuck tasks (hard-capped at 3 to prevent overwhelm) with automatic resume from their last micro-step.
6. **1-Tap Home-Screen Widget & Calm Launch (`ShiftPanicWidget`, `AnimatedSplashOverlay`):** Android home-screen widget launches directly into a rescue reset, greeted by a gentle 2.1s *Scattered to Settled* launch animation.
7. **Always-Available Safety Guard (`CrisisSupportModal`):** Local keyword interception halts task breakdown if crisis language is detected and connects users directly to verified 24/7 helplines (US/CA `988`, India `Tele-MANAS 14416`, UK `NHS 111 / Samaritans`, AU `Lifeline`, and global directories).

---

## 3. Our Approach

| Principle | How Shift Implements It |
| :--- | :--- |
| **Calm, Zero-Clutter UI** | Default **Warm Sand (`#F6F4EF`) + Muted Sage Green (`#6B8F7B`)** light theme and optional **Midnight Slate (`#121417`) + Dusty Lavender (`#9B8FB8`)** dark theme. No red badges, no streak shaming, `>= 48px` touch targets, `Lexend` rounded typography. |
| **Input-First + 5s Breath Bridge** | Lets the user dump what's stuck first, then calms the body during a 5.5s physiological sigh while AI prepares step one. |
| **Offline-First, Zero-Failure** | Every AI request falls back seamlessly to pure local heuristics (`src/core/offlineHeuristics.ts`) — users never see an API error or setup prompt. |
| **Zero-Config & Key-Safe** | End users never enter API keys. Live Gemini requests route through a Cloudflare Worker proxy (`backend/worker.ts`) where `GEMINI_API_KEY` stays server-side. |
| **Local-First Privacy** | Stats, Stuck Queue, theme preference, and friction insights stay on-device via Zustand + `AsyncStorage`. |

---

## 4. Architecture

Shift follows a clean **4-layer modular architecture** separating pure TypeScript domain logic from React Native UI and serverless AI:

```mermaid
flowchart TD
    UI["Screens & Components Layer\n(Home, Breath, Anchor, AudioAnchor, AnimatedSplashOverlay)"]
    Store["State Layer\n(Zustand: useShiftStore + ThemeContext)"]
    Services["Services Layer\n(gemini, voiceService, statsService, stuckQueueService, reminderService)"]
    Core["Pure Core Logic Layer — src/core/\n(stuckQueueLogic, breathingEngine, offlineHeuristics, crisisFilter)"]
    Proxy["Cloudflare Worker Proxy\n(backend/worker.ts — holds GEMINI_API_KEY)"]

    UI --> Store
    UI --> Services
    Store --> Services
    Services --> Core
    Services -->|"HTTPS POST (initial / smaller / next / checklist)"| Proxy
    Services -.->|"Instant silent fallback when offline"| Core
```

### Project Structure

```text
ShiftApp/
├── backend/
│   ├── worker.ts                  # Cloudflare Worker proxy (single-step + 3-step checklist)
│   └── wrangler.toml              # Wrangler deployment config (shift-gemini-proxy)
├── docs/
│   └── screenshots/               # Play Store-style showcase assets
├── src/
│   ├── core/                      # Pure TypeScript (zero React Native dependencies)
│   │   ├── types.ts               # Shared domain types
│   │   ├── stuckQueueLogic.ts     # 3-slot queue rules & weekly friction summary
│   │   ├── breathingEngine.ts     # Breath phase timing & cadence logic
│   │   ├── offlineHeuristics.ts   # Deterministic micro-step & 3-step offline engine
│   │   └── crisisFilter.ts        # Conservative local crisis keyword matcher
│   ├── store/
│   │   └── useShiftStore.ts       # Zustand store syncing queue, stats, and onboarding state
│   ├── services/
│   │   ├── gemini.ts              # Cloudflare Worker client + instant offline fallback
│   │   ├── voiceService.ts        # Zero-config on-device TTS with soft chunked pacing
│   │   ├── statsService.ts        # Local rescue stats & photo proof attachment
│   │   ├── stuckQueueService.ts   # AsyncStorage adapter for Stuck Queue & friction events
│   │   ├── subscriptionService.ts # Onboarding profile & 3-rescue/week free gate
│   │   ├── reminderService.ts     # Daily unblock ping & pinned shortcut notifications
│   │   └── analytics.ts           # Local funnel event telemetry
│   ├── theme/
│   │   └── ThemeContext.tsx       # Warm Sand + Sage (Light) & Midnight + Lavender (Dark)
│   ├── components/
│   │   ├── AnimatedSplashOverlay.tsx # 2.15s "Scattered to Settled" Reanimated launch
│   │   ├── CalmHeroVisual.tsx     # Breathing editorial hero illustration (Light & Dark)
│   │   ├── BreathCircle.tsx       # 60fps Reanimated breathing guide
│   │   ├── AudioAnchor.tsx        # Count-up Momentum Chain, soundscapes, Lock-In & Flow sprints
│   │   └── CrisisSupportModal.tsx # Verified 24/7 global helplines modal
│   └── screens/
│       ├── WelcomeOnboardingScreen.tsx
│       ├── OnboardingQuizScreen.tsx
│       ├── HomeScreen.tsx
│       ├── BreathScreen.tsx
│       ├── AnchorScreen.tsx
│       └── PaywallScreen.tsx
└── app.json                       # Expo SDK 58 config, splash, permissions & Android widget
```

---

## 5. Tech Stack

- **Framework:** React Native (`0.88.1`) + Expo (`~58.0.26`, TypeScript)
- **Animations:** `react-native-reanimated` (`^4.7.1`) for 60fps breathing & launch splash choreography
- **State:** `zustand` (`^4.5.2`) + `@react-native-async-storage/async-storage`
- **Audio & Haptics:** `expo-audio`, `expo-speech`, `expo-haptics`, `expo-notifications`, `expo-image-picker`
- **AI Backend:** Cloudflare Workers (`backend/worker.ts`) proxying Gemini (`GEMINI_API_KEY` stored as Worker secret)

---

## 6. Quick Start & Testing

### Prerequisites
- Node.js `>= 20`
- Expo Go (iOS / Android) or Android device with USB Debugging enabled

### Run Locally (Expo Go)
```powershell
git clone https://github.com/Raushankumar0720/shift120s.git
cd shift120s
npm install
npx expo start -c
```

**Android via USB (recommended on Windows — bypasses firewall & tunnel issues):**
```powershell
adb reverse tcp:8081 tcp:8081
npx expo start --localhost -c
```

**Web Preview:**
```powershell
npx expo start --web -c
```

### Build Standalone Android APK (EAS)
```powershell
npx eas-cli build -p android --profile preview
```

### Deploy the AI Worker Proxy
```powershell
cd backend
npx wrangler secret put GEMINI_API_KEY
npx wrangler deploy
```

Set `EXPO_PUBLIC_BACKEND_URL` in `.env` (and EAS `preview` environment) to your Worker URL.

---

## 7. Compliance & Non-Clinical Notice

> *Shift is designed for executive-function support, somatic grounding, and overcoming daily task inertia. It is a wellness and productivity tool—not a medical device—and does not diagnose, treat, cure, or prevent any medical or mental health condition.*

---

© 2026 Raushan Kumar. All rights reserved.
