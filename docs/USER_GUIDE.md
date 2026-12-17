# How to use LocalCall

## The idea

A normal video call app needs internet and a company's server to connect two people. LocalCall needs neither. Both phones are on the same Wi-Fi or hotspot, and one of them does the server's job.

- **Host**: opens a *room*. This phone runs a small server inside the app.
- **Guest**: finds the room, joins it and makes the call.
- **Room code**: six characters, such as `BTH-KGD`, that show you picked the right phone. A new room gets a new code.

Joining a room and calling are two separate steps. After joining, the phones are connected but no camera is on. Video starts only when the guest calls and the host accepts. It then goes straight from phone to phone.

## What you need

- Two Android phones (Android 7.0 or newer) with LocalCall installed
- The same Wi-Fi for both, or a hotspot on one phone that the other joins. It doesn't have to have internet.

## First start

1. Type the name the other person should see.
2. Tap **Continue** and allow the camera, microphone and notifications. With **Not now**, the app asks again when you call.

## Make a call

![Home, host lobby, finding a room, incoming call](images/screens.png)

| | Phone A (host) | Phone B (guest) |
|---|---|---|
| 1 | Tap **Host a room**. The room code and address appear. | |
| 2 | | Tap **Join a room**. Phone A shows up in the list. |
| 3 | | Check that the code matches phone A, then tap the room. |
| 4 | Shows that the guest is in your room. | Tap **Start video call**. |
| 5 | Tap **Accept** or **Decline**. | Shows your own camera while it rings. |
| 6 | You can see and hear each other. | You can see and hear each other. |

**The room isn't in the list?** On phone B tap **Type an address instead**, then enter the address and room code shown on phone A.

Only the guest can start a call. An unanswered call stops after 45 seconds.

## During a call

| Button | What it does |
|---|---|
| **Mute** | Turns your microphone off or on. The other person sees that you are muted. |
| **Camera** | Turns your camera off or on. While it is off, the other person sees your initial instead. |
| **Flip** | Switches between the front and back camera. |
| **Speaker** | Switches between the loudspeaker and the earpiece. |
| **End** | Ends the call for both. |

After a call both phones are still in the room, so the guest can tap **Call again**. To finish, the guest taps **Leave room** or the host taps **Stop hosting**.

## What happens when…

| Situation | What LocalCall does |
|---|---|
| You switch to another app | Your video pauses and the sound continues. A notification brings you back. |
| Wi-Fi drops | Shows **Reconnecting…** and continues the same call if the network returns within 30 seconds. Otherwise the call ends. |
| A phone call comes in | Pauses the audio, and brings it back when the phone call ends. |
| Camera or microphone access is blocked | Shows the steps to turn it on in Android's settings, then continues with the call. |
| A third phone tries to join | Tells it that the room is full. A room holds two people. |

![In a call, reconnecting, blocked permission, dark mode](images/call-and-errors.png)

## If something doesn't work

| Problem | Try this |
|---|---|
| No rooms found | Check that phone A shows **Your room is open** and that both phones are on the same Wi-Fi. Then type the address instead. |
| Can't reach that phone | Check the address on phone A. Turn off any VPN. |
| The code doesn't match | Codes change each time a room opens. Use the one on phone A now. |
| Video can't connect | The Wi-Fi blocks traffic between phones, as guest and office networks often do. Use a hotspot on one phone and open a new room. |

## Settings

The button at the top right of the home screen opens them: your name, light or dark appearance, solid panels instead of glass, and whether calls start on speaker.

## Read next

[Architecture and signaling flow](ARCHITECTURE.md) explains how this works inside the app. [Known limitations](LIMITATIONS.md) lists what it doesn't do.
