# Connection handling and lifecycle

## Joining

- **Discovery** uses Android NSD (mDNS) with a multicast lock, because many phones drop multicast without one. The service name contains the room code and the host's name. If nothing appears within 15 s, the app says so and offers to type the address.
- **The address is always shown on the host**, so discovery is a convenience and not a requirement.
- **The room code is checked by the host.** It changes each time a room opens.
- **Wi-Fi without internet:** Android likes to send traffic over mobile data in that case, and a local address is unreachable from there. The client socket is therefore bound to the Wi-Fi network.
- **Port 8787 in use:** the system picks another one. Discovery and the address on screen carry the real port.

## Noticing a lost connection

A vanished Wi-Fi does not close a TCP socket; that can take minutes. So there are two independent signals:

| Signal | Detects |
|---|---|
| Ping every 3 s in both directions, 9 s without hearing anything | signaling is gone |
| WebRTC ICE state | media is gone |

A call counts as healthy only while **both** are up.

## Reconnecting

```mermaid
sequenceDiagram
  participant A as Host
  participant B as Client
  Note over A,B: Wi-Fi drops during a call
  A->>A: RECONNECTING, 30 s countdown
  B->>B: RECONNECTING, 30 s countdown
  loop after 0.5, 1, 2, 3, 3 … s, or at once when Wi-Fi returns
    B--xA: connect
  end
  B->>A: join {client: same, call: same}
  A->>B: joined {call: same}
  B->>A: offer (ICE restart)
  A->>B: answer
  Note over A,B: Same call, same timer
```

- The host recognises the guest by its client ID and keeps the seat free for the 30 s.
- If the host got a new address, the client finds the room again through discovery.
- Camera and microphone stay ready, so the picture returns at once.
- After 30 s both sides end the call and release everything. The host's room stays open; the client gets a **Reconnect** button.
- If only media fails while signaling works, the ICE restart alone repairs it.

## Ending

Either side can hang up in every phase, and both sides hanging up at the same moment is harmless. `finishCall()` is the only way a call ends, whatever the reason, so cleanup exists once.

## App lifecycle

| Event | What happens |
|---|---|
| **Goes to the background in a call** | The camera closes (Android does not allow it there), audio continues. The other side reads "video is paused" |
| **Returns** | The camera reopens, the picture resumes |
| **Back button in a call** | Leaves the app, not the call. The notification leads back |
| **Incoming call while in another app** | Ringtone and a call notification |
| **Rotation** | The activity is not recreated; the call is untouched |
| **JavaScript reload** | The native session continues; the UI attaches again |
| **Swiped away from Recents** | The other phone is told properly, then everything stops |
| **Process killed** | The other phone notices, waits 30 s, then recovers. The guest can rejoin immediately |

A foreground service runs while a room is open. Its type is `connectedDevice`, plus `microphone` during a call. It contains no logic: it keeps the process alive and shows the notification.

## Permissions

Android's dialog appears only after an explanation, and again when a call needs access. The other phone keeps ringing while the host decides.

| State | What the app does |
|---|---|
| Denied | Explains why, asks again |
| Denied permanently | Opens the app's page in Settings. On return the call continues by itself |
| Revoked in Settings | Android kills the app; the other phone recovers as above |

## Audio

- Audio focus is held during a call. When a phone call or another app takes it, the microphone and the remote sound pause and the screen says so. Both return with the focus.
- Headphones are preferred automatically; otherwise the speaker or the earpiece, as chosen in Settings.
- The ringtone respects silent mode.

## Releasing resources

`WebRtcEngine.release()` runs in a fixed order: camera, peer connection, tracks, sources, texture. Then audio mode, focus, route, service, NSD registration, multicast lock and socket are released.

Kept for the life of the process on purpose: the `PeerConnectionFactory` and the EGL context. They are expensive to create and are shared by all calls.

**Listeners.** There is exactly one JavaScript subscription per native event, in `eventBridge.ts`; connecting twice returns the same one. In Kotlin, each media listener is bound to a call ID, so a late callback from a finished call is ignored.
