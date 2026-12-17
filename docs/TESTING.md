# Testing

Last full run: 17 December 2026, release APK 1.0.0.

> **Not yet run on physical phones.** Everything below ran on emulators, with emulated cameras. The list of what that leaves open is at the end, next to a column for the two-phone results.

## Summary

| Level | What it covers | Result |
|---|---|---|
| Type-check and lint | TypeScript strict, ESLint | clean |
| Jest | 67 tests: every screen flow with a fake native module, routing, error messages, formatting, listener cleanup | 67 pass |
| Kotlin JVM | 43 tests: two `CallManager`s over real WebSockets, including declines, timeouts, races, reconnecting, a full room, a killed guest app | 43 pass |
| WebRTC on a device | 4 tests: two real engines with real camera, codecs and ICE. Only host candidates are used; ICE restart; camera on/off; camera released after each of 5 calls | 4 pass |
| End to end | 17 scenarios, two emulators on one Wi-Fi: Android 16 host, Android 14 client | 17 pass |

![In a call, reconnecting, blocked permission, dark mode](images/call-and-errors.png)

## The 14 scenarios

Run by `scripts/e2e.py`, which taps through the real app on both devices and checks Android's own reports about camera, microphone, services and ports.

| # | Scenario | Emulators | Evidence | Two phones |
|---|---|---|---|---|
| 1 | Host starts the server | pass | Port 8787 listening | |
| 2 | Client discovers and connects | pass | Found in 0.4 s; also by typed address; wrong code refused | |
| 3 | Client calls | pass | Host rings with its camera still off; cancel works | |
| 4 | Accept and reject | pass | | |
| 5 | Both get live audio and video | **video: pass; sound: not judged** | Screenshots of both sides | |
| 6 | Switch camera | pass | The other side's picture changes | |
| 7 | Mute | pass (state only) | Shown on both sides; silence itself not heard | |
| 8 | Camera off and on | pass | Camera device closed while off | |
| 9 | Either side ends | pass | Once from each side | |
| 10 | Network disconnects | pass | Noticed after 1 s by the phone that lost Wi-Fi, after 8 s by the other | |
| 11 | Network reconnects | pass | Same call back 8 s after Wi-Fi. Without Wi-Fi, ended cleanly after 30 s, then rejoined | |
| 12 | Background and foreground | pass | Camera closes, microphone stays on, both resume; incoming call notifies | |
| 13 | Permissions denied, then granted | pass | Denied, blocked, granted in Settings: the call continued by itself | |
| 14 | Resources released | pass | Camera, microphone, audio mode, service and port all free | |

Also: a phone call arriving during the video call (pass), the client app killed during a call (pass), ten calls in a row (pass; memory went from about 100 to 130 MB and levelled off in a run of 30 calls).

Checked by eye: light and dark, landscape during a call, a 320 dp wide screen with 150 % text.

## Bugs found by testing, and fixed

- A guest whose app was killed during a call was told "room is full" for up to 30 s. It now gets its seat back at once.
- White status bar icons disappeared on a bright picture.
- In landscape the call buttons touched each other and the shading at the top covered only part of the width.
- A long label was cut off in the call controls.

## Still needs real phones

1. **Sound**: hearing each other, echo, volume, earpiece and speaker, muting.
2. Video quality and smoothness from real cameras; heat and battery in a long call.
3. Orientation of the picture when a phone is turned sideways.
4. One phone's **hotspot** instead of a router.
5. Bluetooth and wired headsets.
6. Battery restrictions of the particular manufacturers.
7. Android versions other than 14 and 16. The app installs from Android 7.0.

## Running it yourself

```sh
npm run verify                                   # no device needed
npm run test:device                              # one device or emulator
adb devices                                      # shows the serials
python3 scripts/e2e.py <host> <client> --out e2e-results
```

`e2e.py` clears LocalCall's data on both devices and switches the client's Wi-Fi off and on, so connect the phones by **USB**, not by wireless debugging. The system language must be English.

Two emulators share a Wi-Fi when started like this:

```sh
emulator -avd First  -port 5580 -wifi-server-port 9801
emulator -avd Second -port 5582 -wifi-client-port 9801
```
