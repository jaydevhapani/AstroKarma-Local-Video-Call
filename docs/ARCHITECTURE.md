# Architecture

## Layers

```mermaid
flowchart TB
  subgraph JS["JavaScript"]
    S["Screens (features/)"] --> C["localCall.ts<br/>typed commands"]
    R["sessionRoute()<br/>session → screen"] --> S
    Z["Zustand stores<br/>read-only mirror"] --> R & S
    E["eventBridge.ts<br/>one subscription per event"] --> Z
  end
  subgraph K["Kotlin"]
    M["LocalCallModule<br/>(TurboModule)"] --> CM["CallManager<br/>state machine"]
    CM -->|"snapshot"| M
    CM --> P["Ports.kt interfaces"]
    P --- SS["SignalingServer / Client"] & WE["WebRtcEngine"] & AP["AndroidPlatform<br/>address, NSD, permissions"]
    CM -->|observer| CE["CallEffects<br/>service, audio, notifications"]
    WE --> VH["VideoHub"] --> VV["VideoView (Fabric)"]
  end
  C --> M
  M --> E
```

## Decisions

**The state machine is in Kotlin.** The system can pause or recreate the activity, and JavaScript can be reloaded, while a call is running. `AppContainer` belongs to the process, so the call outlives all of that. When JavaScript (re)attaches, it receives the current snapshot and shows the right screen.

**Snapshots, not deltas.** Every change sends the whole session: role, phase, peer, microphone, camera and so on. A missed or repeated event cannot leave the UI wrong.

**One thread, no locks.** Socket, WebRTC and Android callbacks are posted to one scheduler before they touch the session. A command that makes no sense in the current phase is ignored, which makes double taps and crossed messages harmless. Slow camera and WebRTC work has its own thread.

**`CallManager` knows no Android classes.** It talks to the interfaces in `Ports.kt`. That is why its tests run on a plain JVM in seconds, with two instances connected by real WebSockets.

**Navigation follows the session.** `sessionRoute(session, error)` is a pure function returning the screen to show. No screen navigates by itself after a native command, so there is no "accepted, but still on the ringing screen".

**Video never crosses the bridge.** Frames go from WebRTC to a `TextureView` in native code. JavaScript only says where the view is. A `TextureView` was chosen over a `SurfaceView` because the small preview needs rounded corners and must sit above the other video.

**Glass without a live blur.** Android has no cheap "blur what is behind me". Each panel redraws its own piece of the simple background, blurred, at its own position (Android 12 and newer). Over video the panels are only tinted: a blur there would cost battery in every frame. *Reduce transparency* in Settings makes the panels solid.

## States

```mermaid
stateDiagram-v2
  [*] --> IDLE
  IDLE --> HOST_STARTING: startLocalServer
  HOST_STARTING --> HOST_WAITING: server listening
  HOST_WAITING --> IN_ROOM: guest joins
  IDLE --> JOINING: connectToHost
  JOINING --> IN_ROOM: joined
  JOINING --> IDLE: rejected / 8 s timeout
  IN_ROOM --> OUTGOING: client calls
  IN_ROOM --> INCOMING: host is called
  OUTGOING --> CONNECTING_MEDIA: accepted
  INCOMING --> CONNECTING_MEDIA: accept
  OUTGOING --> IN_ROOM: declined / cancelled / 45 s
  INCOMING --> IN_ROOM: declined / cancelled
  CONNECTING_MEDIA --> IN_CALL: ICE connected
  CONNECTING_MEDIA --> IN_ROOM: 15 s without media
  IN_CALL --> RECONNECTING: signaling or media lost
  RECONNECTING --> IN_CALL: both back
  RECONNECTING --> IN_ROOM: hung up or gave up, peer still reachable
  RECONNECTING --> HOST_WAITING: host gave up, guest gone
  RECONNECTING --> IDLE: client gave up (30 s)
  IN_CALL --> IN_ROOM: either side ends
```

A client that loses the connection while in the room but not in a call also goes to `RECONNECTING`, and returns to `IN_ROOM`.

## Signaling flow

```mermaid
sequenceDiagram
  participant A as Host (phone A)
  participant B as Client (phone B)
  A->>A: start WebSocket server on 8787
  A-->>B: NSD: "K7M-2QX|Rohan" _localcall._tcp
  B->>A: WebSocket connect
  B->>A: join {version, room, name, client}
  A->>B: joined {name, room}
  loop every 3 s, both ways
    A->>B: ping
    B->>A: ping
  end
  B->>A: call_request {call}
  Note over A: Rings. Camera is still off.
  A->>B: call_accept
  B->>A: offer (SDP)
  A->>B: answer (SDP)
  par trickle ICE, host candidates only
    B->>A: ice
    A->>B: ice
  end
  A<<->>B: audio and video, directly (SRTP)
  B->>A: media_state {mic, camera, paused}
  A->>B: media_state {mic, camera, paused}
  A->>B: call_end
  Note over A,B: Still in the room. Client can call again.
```

### Messages

One JSON object per WebSocket frame. `t` is the type.

| `t` | From | Fields |
|---|---|---|
| `join` | client | `v`, `room`, `name`, `client`, `call` (set when rejoining during a call) |
| `joined` | host | `name`, `room`, `call` (set when the call continues) |
| `join_rejected` | host | `reason`: `ROOM_MISMATCH`, `ROOM_FULL`, `VERSION_MISMATCH` |
| `call_request`, `call_cancel` | client | `call` |
| `call_accept`, `call_reject` | host | `call` |
| `offer`, `answer` | client, host | `call`, `sdp` |
| `ice` | both | `call`, `mid`, `index`, `candidate` |
| `restart_request` | host | `call`. Asks the client for an ICE restart |
| `media_state` | both | `call`, `mic`, `camera`, `paused` |
| `call_end` | both | `call`, `reason` |
| `leave`, `room_closed`, `ping` | client, host, both | |

Every call has its own ID. A message from an earlier call doesn't match and is dropped.

Only the client makes offers, so both sides can never offer at the same time ("glare"). When the host notices a media problem it sends `restart_request`.

## ICE without servers

There is no STUN or TURN server, so WebRTC gathers only **host candidates**: the phones' own addresses on the local network. That is enough when the two phones can reach each other directly. Mobile-data addresses are excluded, so a call can't leave the local network. What this rules out is listed in [Known limitations](LIMITATIONS.md).

**When the phone itself is the hotspot**, WebRTC would find no address at all: it only uses networks that Android reports to apps, and a phone's own hotspot isn't one. In that case `WebRtcEngine` switches off WebRTC's network monitor, so it reads the interface list instead, and offers only the candidates whose address belongs to a local interface (`LocalNetwork.hotspotAddresses`). Mobile data is still never offered.
