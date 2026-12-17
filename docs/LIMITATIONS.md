# Known limitations

## Network

- **Same network only.** Without STUN and TURN, phones connect by their local addresses. Different networks can't work, by design.
- **Client isolation.** Guest, hotel, office and some campus networks block traffic between devices. The app then can't reach the host, or reports that video can't connect, and suggests a hotspot. An app can't work around this.
- **VPNs** can capture local traffic. Turn the VPN off if joining fails.
- **Discovery depends on multicast.** Some routers and hotspots filter it. Joining by address still works.
- **IPv4 only** for discovery and typed addresses.

## Security

- **Audio and video are encrypted** (DTLS-SRTP, always on in WebRTC).
- **Signaling is not.** It is a plain WebSocket, and the room code is a check against mix-ups, not a password: it is visible in discovery. Someone on the same network could see names and call setup, join an empty room, or tamper with signaling to intercept a call. Fine for a trusted home network. A product would pair phones, for example by QR code carrying a key, and authenticate the signaling with it.

## Product

- Two people per room. Only the client can call, as the brief describes it.
- The room exists while the host's app runs. There is no push: without a server, a closed app can't be reached.
- Some manufacturers stop background apps aggressively. The foreground service prevents this on stock Android; on others, battery optimisation may need to be switched off for LocalCall.
- Bluetooth headsets are used when Android offers them as a communication device. There is no picker for choosing between several.
- No picture-in-picture window, screen sharing, recording or chat.

## Build

- **`targetSdk` is 36, not 37.** Android 17 adds a runtime permission for local network access to apps that target it. Supporting it properly means another permission step in onboarding; 36 is current and avoids a half-finished one.
- The APK is signed with the debug key and contains 32- and 64-bit ARM code only, so it doesn't run on x86 emulators.
