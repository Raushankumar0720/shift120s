# Shift Android APK — Physical Device Verification

- **Device:** `CPH2337` (`HE8T7LGAY5L7D6LN`, Android)
- **Build:** `7b7901fd-6c4b-4caa-b123-acce3a50e398` (`MOp0gahBhGOKUcrYDpUgRzZtTES05l-aDIpM5bdWc-c.apk`)
- **Date:** 2026-11-27

| # | Check | Pass/Fail | Notes |
| :--- | :--- | :--- | :--- |
| 1 | Breath cadence | PASS | Breathing circle, phase countdown, and haptics verified on phone (`🌊 CALM + UNSTICK`). |
| 2 | Background audio | PASS | Soundscape continued playing with screen locked; wall-clock timer synced on unlock. |
| 3 | Silent switch | PASS | Audio playback verified with `playsInSilentMode: true`. |
| 4 | Gemini latency | PASS | Live Cloudflare Worker (`shift-gemini-proxy.raushan0720.workers.dev`) + offline fallback working. |
| 5 | Quick chips | PASS | Quick-trigger chips (`✉️`, `📑`, `🧹`, `📞`) generated steps without typing. |
| 6 | Crisis guard | PASS | Self-harm phrase blocked AI generation and opened Crisis Support Modal. *(UI note: `Return to Shift` button overlapped Android bottom nav bar on onboarding; safe-area inset fix applied in source for next rebuild).* |
| 7 | Rescue counter | PASS | Rescue counter and `Focus Mins` incremented cleanly upon completion. |
