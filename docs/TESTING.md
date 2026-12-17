# Testing

Last full run: 17 December 2026, release APK 1.0.0.

> **Run on two physical phones**: Motorola edge 70 pro (Android 17) as host, Samsung SM-M166P (Android 16) as client, connected through the Motorola's own hotspot, without a router. Sound, sideways orientation and headsets still need a person; see the list at the end.

## Summary

| Level | What it covers | Result |
|---|---|---|
| Type-check and lint | TypeScript strict, ESLint | clean |
| Jest | 67 tests: every screen flow with a fake native module, routing, error messages, formatting, listener cleanup | 67 pass |
| Kotlin JVM | 43 tests: two `CallManager`s over real WebSockets, including declines, timeouts, races, reconnecting, a full room, a killed guest app | 43 pass |
| WebRTC on a device (emulator) | 4 tests: two real engines with real camera, codecs and ICE. Only host candidates are used; ICE restart; camera on/off; camera released after each of 5 calls | 4 pass |
| End to end, two phones | 16 scenarios over a hotspot: the 14 below, the app killed, ten calls | 16 pass |
| End to end, emulators | 17 scenarios on one Wi-Fi: Android 16 host, Android 14 client. Run before the hotspot fix below | 17 pass |

![In a call, reconnecting, blocked permission, dark mode](images/call-and-errors.png)

## The 14 scenarios

Run by `scripts/e2e.py`, which taps through the real app on both devices and checks Android's own reports about camera, microphone, services and ports.

| # | Scenario | Emulators | Evidence | Two phones |
|---|---|---|---|---|
| 1 | Host starts the server | pass | Port 8787 listening | pass |
| 2 | Client discovers and connects | pass | Found in 0.4 s; also by typed address; wrong code refused | pass, found in 0.6 s |
| 3 | Client calls | pass | Host rings with its camera still off; cancel works | pass |
| 4 | Accept and reject | pass | | pass |
| 5 | Both get live audio and video | **video: pass; sound: not judged** | Screenshots of both sides | **video: pass; sound: not judged** |
| 6 | Switch camera | pass | The other side's picture changes | pass |
| 7 | Mute | pass (state only) | Shown on both sides; silence itself not heard | pass (state only) |
| 8 | Camera off and on | pass | Camera device closed while off | pass |
| 9 | Either side ends | pass | Once from each side | pass |
| 10 | Network disconnects | pass | Noticed after 1 s by the phone that lost Wi-Fi, after 8 s by the other | pass, noticed after 6 s and 12 s |
| 11 | Network reconnects | pass | Same call back 8 s after Wi-Fi. Without Wi-Fi, ended cleanly after 30 s, then rejoined | pass, same call back 6 s after Wi-Fi |
| 12 | Background and foreground | pass | Camera closes, microphone stays on, both resume; incoming call notifies | pass |
| 13 | Permissions denied, then granted | pass | Denied, blocked, granted in Settings: the call continued by itself | pass |
| 14 | Resources released | pass | Camera, microphone, audio mode, service and port all free | pass |

Also: a phone call arriving during the video call (pass), the client app killed during a call (pass), ten calls in a row (pass; memory went from about 100 to 130 MB and levelled off in a run of 30 calls).

On the two phones, 31 calls in a row all connected. Memory rose and fell without climbing: the host 313 MB after the first call, 372 at most, 355 at the end; the client 238, 279 and 260. Interruption by a real phone call has not been tried there.

Checked by eye: light and dark, landscape during a call, a 320 dp wide screen with 150 % text.

## Bugs found by testing, and fixed

- **Video never connected when the host phone was also the hotspot.** Joining worked, then the call failed. WebRTC only uses networks that Android reports to apps, and a phone's own hotspot is not one of them. Only the test on real phones could show this.
- A guest whose app was killed during a call was told "room is full" for up to 30 s. It now gets its seat back at once.
- White status bar icons disappeared on a bright picture.
- In landscape the call buttons touched each other and the shading at the top covered only part of the width.
- A long label was cut off in the call controls.

## Still needs real phones

1. **Sound**: hearing each other, echo, volume, earpiece and speaker, muting.
2. Video quality and smoothness from real cameras; heat and battery in a long call.
3. Orientation of the picture when a phone is turned sideways.
4. The two phones on an ordinary router. The hotspot fix leaves that path as it was, and it was tested on emulators only.
5. Bluetooth and wired headsets.
6. Battery restrictions of the particular manufacturers.
7. Android versions other than 14, 16 and 17. The app installs from Android 7.0.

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
