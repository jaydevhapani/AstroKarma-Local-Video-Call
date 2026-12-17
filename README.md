# LocalCall

One-to-one video calls between two Android phones on the same Wi-Fi or hotspot. No internet, no cloud, no account. One phone hosts a small signaling server inside the app; the other finds it and calls.

Built for the *Senior React Native Developer – Technical Assignment*.

| | |
|---|---|
| **UI** | React Native 0.89 (New Architecture), TypeScript (strict), Zustand, MMKV, React Navigation |
| **Native** | Kotlin: TurboModule, Fabric video view, WebSocket signaling server, NSD, WebRTC, foreground service |
| **Android** | 7.0 (API 24) and newer; `targetSdk` 36 |

![Home, host lobby, finding a room, incoming call](docs/images/screens.png)

## Try it

1. Install `LocalCall.apk` on two phones: `adb install LocalCall.apk`, or open the file on the phone.
2. Put both on the same Wi-Fi, or turn on a hotspot on one and join it with the other. Internet is not needed.
3. Phone A: **Host a room**. Phone B: **Join a room**, then pick phone A.
   If it isn't listed, tap **Type an address instead** and enter the address and code shown on phone A.
4. Phone B: **Start video call**. Phone A: **Accept**.

**New to the app? Read [How to use LocalCall](docs/USER_GUIDE.md)**: the idea behind rooms, each step on both phones, the call controls and what to do when something doesn't work.

Two emulators work as well as two phones (see [Testing](docs/TESTING.md)).

## Build it

Needs Node 22+, JDK 21 and the Android SDK (platform 37, NDK 28.2.13676358; Gradle downloads what is missing).

```sh
npm install
npm start            # Metro, in one terminal
npm run android      # debug build on the connected device
npm run build:apk    # release APK -> android/app/build/outputs/apk/release/
```

| Command | Checks |
|---|---|
| `npm run verify` | Type-check, lint, Jest and Kotlin JVM tests |
| `npm run test:device` | Two real WebRTC engines talking to each other on one device |
| `python3 scripts/e2e.py <host> <client>` | The assignment's 14 scenarios on two connected devices |

The release APK is signed with the debug key so that it installs without any setup. It is not meant for a store.

## How it works

```mermaid
flowchart LR
  subgraph A["Phone A – host"]
    UA["React Native UI<br/>Zustand mirror"] <-->|TurboModule| MA["CallManager<br/>(Kotlin)"]
    MA --- SA["WebSocket server<br/>:8787"]
    MA --- WA["WebRTC"]
  end
  subgraph B["Phone B – client"]
    UB["React Native UI<br/>Zustand mirror"] <-->|TurboModule| MB["CallManager<br/>(Kotlin)"]
    MB --- SB["WebSocket client"]
    MB --- WB["WebRTC"]
  end
  SA -. "NSD: _localcall._tcp" .-> SB
  SB <==>|"signaling (JSON)"| SA
  WB <==>|"audio + video (SRTP, host candidates only)"| WA
```

**Kotlin owns the session; React shows it.** A call has to survive a paused activity, a JavaScript reload and the screen being off, so no call logic lives in JavaScript. `CallManager` is one state machine on one thread. It publishes a complete snapshot on each change, Zustand stores it, and a pure function maps it to a screen. JavaScript cannot drift out of step, because it has nothing of its own to get wrong.

More detail:

- [How to use the app](docs/USER_GUIDE.md)
- [Architecture and signaling flow](docs/ARCHITECTURE.md)
- [Connection handling and lifecycle](docs/CONNECTION_AND_LIFECYCLE.md)
- [Testing: what was run, and the results](docs/TESTING.md)
- [Known limitations](docs/LIMITATIONS.md)

## Project layout

```
src/
  app/           App root, navigation, session-to-screen mapping
  features/      One folder per flow: onboarding, home, host, client, call, errors, settings
  components/    Shared UI: glass panel, buttons, text, icons
  hooks/         Discovery, call permissions, hardware back, clock
  store/         Zustand: session (mirror), connection, error, settings (saved with MMKV)
  native/        Codegen specs, typed commands, the single event bridge, video view
  theme/         Colours (light/dark), type scale, responsive sizing
android/app/src/main/java/com/localcall/
  call/          CallManager state machine and the interfaces it depends on
  signaling/     WebSocket server, client and message format
  discovery/     NSD advertising and browsing
  webrtc/        Camera, peer connection, video rendering
  audio/         Focus, routing, ringtone
  service/       Foreground service and notifications
  network/       Local address, Wi-Fi changes
  bridge/        TurboModule and Fabric view
```

## Native module

The methods follow the names in the brief: `startLocalServer`, `stopLocalServer`, `connectToHost`, `startVideoCall`, `acceptCall`, `rejectCall`, `switchCamera`, `toggleMicrophone`, `toggleCamera`, `endCall`. Added: `startDiscovery`, `stopDiscovery`, `leaveRoom`, `toggleSpeaker`, `setDefaultSpeaker`, `clearLastCall`, `copyToClipboard`, `attach`.

`connectToHost` also takes the room code and your name, so that a wrong address can't connect you to a stranger's room.

Events: `onSession` (full snapshot), `onCallError`, `onRooms`, `onNetwork`. The contract is [`NativeLocalCall.ts`](src/native/specs/NativeLocalCall.ts); Codegen generates the Kotlin base class from it.

## Dependencies

**Kotlin**

| Library | Why |
|---|---|
| `io.github.webrtc-sdk:android` 150.7871.10 | Google's WebRTC, prebuilt. Google no longer publishes binaries |
| `org.java-websocket:Java-WebSocket` 1.6.0 | Small WebSocket server *and* client; nothing to run outside the app |
| `androidx.core:core-ktx` | Call-style notification, service compatibility |

**React Native**

| Library | Why |
|---|---|
| `zustand` | State: small, no providers, works outside React (needed for native events) |
| `react-native-mmkv`, `react-native-nitro-modules` | Saves the settings; read synchronously, so no loading flash |
| `@react-navigation/native`, `native-stack`, `react-native-screens`, `react-native-safe-area-context` | Navigation |
| `react-native-svg` | Icons and background shapes |

No database: the app keeps a name, a few switches and the last three hosts. WatermelonDB would add a native dependency to store about ten values.

Fonts: Schibsted Grotesk and Spline Sans Mono, SIL Open Font License ([texts](docs/licenses)).
