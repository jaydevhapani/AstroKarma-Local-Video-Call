#!/usr/bin/env python3
"""End-to-end check of the 14 assignment scenarios on two connected devices.

  python3 scripts/e2e.py <host-serial> <client-serial> [--out DIR] [--only 5,10]

Both devices need the app installed, English system language and the same local network.
Clears the app's data on both. Wi-Fi of the client is switched off and on again.
"""
import argparse
import os
import sys
import time
import traceback

from device import APP, Device

PORT_HEX = "2253"  # 8787


def app_holds_camera(d):
    dump = d.sh("dumpsys media.camera")
    active = dump.partition("Active Camera Clients:")[2].partition("Allowed user IDs")[0]
    return APP in active


def app_records_audio(d):
    dump = d.sh("dumpsys audio").partition("RecordActivityMonitor")[2]
    live = [l for l in dump.splitlines() if l.strip().startswith("session:") and f"pack:{APP}" in l]
    return any("silenced:false" in l for l in live)


def in_call_audio_mode(d):
    return "MODE_IN_COMMUNICATION" in d.sh("dumpsys audio | grep '^ *mAudioModeOwner'")  # Not the history lines.


def service_running(d):
    return "CallService" in d.sh(f"dumpsys activity services {APP}")


def server_listening(d):
    rows = d.sh("cat /proc/net/tcp /proc/net/tcp6").splitlines()
    return any(len(r.split()) > 3 and r.split()[1].endswith(":" + PORT_HEX) and r.split()[3] == "0A" for r in rows)


def eventually(check, what, timeout=10):
    end = time.time() + timeout
    while time.time() < end:
        if check():
            return
        time.sleep(0.5)
    raise AssertionError(what)


class Suite:
    def __init__(self, host, client, out):
        self.h, self.c, self.out = host, client, out
        self.code = self.address = ""

    # --- helpers -------------------------------------------------------------------------------

    def shot(self, name):
        for d in (self.h, self.c):
            d.shot(os.path.join(self.out, f"{name}-{d.name}.png"))

    def onboard(self, d, name):
        d.sh(f"pm clear {APP}")
        for p in ("CAMERA", "RECORD_AUDIO", "POST_NOTIFICATIONS"):
            d.sh(f"pm grant {APP} android.permission.{p}")
        d.launch()
        d.type("name-input", name)
        d.tap("continue")
        d.tap("not-now")
        d.wait("screen-home")

    def open_room(self):
        self.h.tap("host-room")
        self.h.wait("Your room is open")
        self.code = self.h.wait("room-code")["text"]
        self.address = self.h.wait("room-address")["text"]

    def join(self):
        self.c.tap("join-room")
        self.c.tap("room-" + self.code)
        self.c.wait("screen-client-room")

    def in_room(self):
        """Client in the host's room, no call, whatever happened before."""
        for d in (self.h, self.c):
            d.launch()
        if self.h.find("screen-host-lobby") is None or self.c.find("screen-client-room") is None:
            for d in (self.h, self.c):
                d.sh(f"am force-stop {APP}")
                d.launch()
                d.wait("screen-home")
            self.open_room()
            self.join()
        self.h.wait("Guest connected")

    def call(self):
        self.in_room()
        self.c.tap("start-call")
        self.h.tap("accept")
        for d in (self.h, self.c):
            d.wait("screen-in-call")
            eventually(lambda: self.connected(d), f"{d.name}: call never connected", 20)

    def status(self, d):
        node = d.find("call-status")
        return node["text"] if node is not None else ""

    def connected(self, d):
        """A running timer, or the weak-network warning that replaces it for a while."""
        status = self.status(d)
        return status[:2].isdigit() or status == "Weak connection"

    def hang_up(self, d):
        d.tap("end-call")
        for other in (self.h, self.c):
            other.wait("screen-call-ended")
            other.tap("done")

    # --- scenarios -----------------------------------------------------------------------------

    def s01_host_starts_server(self):
        self.onboard(self.h, "Rohan")
        self.onboard(self.c, "Asha")
        self.open_room()
        assert server_listening(self.h), "nothing listens on port 8787"
        return f"room {self.code} at {self.address}"

    def s02_client_discovers_and_connects(self):
        self.c.tap("join-room")
        start = time.time()
        self.c.wait("room-" + self.code, 15)
        found = time.time() - start
        self.c.tap("room-" + self.code)
        self.c.wait("screen-client-room")
        self.h.wait("Asha is in your room")
        self.c.tap("leave-room")
        self.c.tap("confirm")
        self.h.wait("Asha left")
        # By typed address: wrong code first, then the right one.
        self.c.tap("join-room")
        self.c.tap("type-address")
        self.c.type("address-input", self.address)
        self.c.type("code-input", "AAAAAA")
        self.c.tap("join")
        self.c.wait("That code doesn’t match")
        self.c.tap("error-primary")
        self.c.tap("code-input")
        self.c.sh("input keyevent 123; for i in 1 2 3 4 5 6 7; do input keyevent 67; done")
        self.c.type("code-input", self.code.replace("-", ""))
        self.c.tap("join")
        self.c.wait("screen-client-room")
        return f"discovered in {found:.1f}s; by address: wrong code refused, right code joined"

    def s03_client_calls(self):
        self.in_room()
        self.c.tap("start-call")
        self.h.wait("screen-incoming")
        self.c.wait("screen-calling")
        assert not app_holds_camera(self.h), "host camera on before accepting"
        self.shot("03-ringing")
        self.c.tap("cancel-call")
        self.h.wait("screen-host-lobby")
        return "rings on host, host camera stays off, cancel works"

    def s04_accept_and_reject(self):
        self.in_room()
        self.c.tap("start-call")
        self.h.tap("decline")
        self.c.wait("Rohan declined")
        self.c.tap("error-primary")  # Call again
        self.h.tap("accept")
        for d in (self.h, self.c):
            d.wait("screen-in-call")
        self.hang_up(self.c)
        return "declined, then accepted"

    def s05_both_receive_audio_video(self):
        self.call()
        time.sleep(3)
        for d in (self.h, self.c):
            assert d.find("Your video") is not None, f"{d.name}: no local preview"
            assert app_holds_camera(d), f"{d.name}: camera not in use"
            a = d.adb("exec-out", "screencap", "-p", binary=True)
            assert len(a) > 20_000, f"{d.name}: empty picture"
        self.shot("05-in-call")
        return "live on both; picture needs a look at 05-in-call-*.png, sound needs ears"

    def s06_switch_camera(self):
        self.c.tap("switch-camera")
        time.sleep(4)
        self.shot("06-rear-camera")
        self.c.tap("switch-camera")
        time.sleep(3)
        assert self.connected(self.c)
        return "compare 06-rear-camera-host.png with 05-in-call-host.png"

    def s07_mute(self):
        self.c.tap("toggle-mic")
        self.c.wait("Unmute")
        self.h.wait("Asha is muted")
        self.c.tap("toggle-mic")
        self.h.gone("Asha is muted")
        return "muted and unmuted, shown on the other side"

    def s08_camera_off_and_on(self):
        self.c.tap("toggle-camera")
        self.c.wait("Your camera is off")
        self.h.wait("Asha’s camera is off")
        eventually(lambda: not app_holds_camera(self.c), "camera still held while off")
        self.shot("08-camera-off")
        self.c.tap("toggle-camera")
        self.h.gone("Asha’s camera is off")
        eventually(lambda: app_holds_camera(self.c), "camera did not come back")
        return "camera hardware released while off"

    def s09_either_side_ends(self):
        self.hang_up(self.h)
        self.call()
        self.hang_up(self.c)
        return "host ended one call, client the other"

    def s10_network_disconnects(self):
        self.call()
        self.c.sh("svc wifi disable")
        start = time.time()
        self.c.wait("Reconnecting…", 15)
        client = time.time() - start
        self.h.wait("Reconnecting…", 15)
        host = time.time() - start
        self.shot("10-reconnecting")
        return f"noticed by client after {client:.0f}s, host after {host:.0f}s"

    def s11_network_reconnects(self):
        start = time.time()
        self.c.sh("svc wifi enable")
        for d in (self.h, self.c):
            d.gone("Reconnecting…", 30)
            eventually(lambda: self.connected(d), f"{d.name}: not back in call")
        back = time.time() - start
        self.shot("11-recovered")
        # And when it does not come back:
        self.c.sh("svc wifi disable")
        try:
            self.c.wait("screen-error-RECONNECT_FAILED", 50)
            self.h.wait("screen-error-RECONNECT_FAILED", 30)
            for d in (self.h, self.c):
                eventually(lambda: not app_holds_camera(d), f"{d.name}: camera held after a lost call")
        finally:
            self.c.sh("svc wifi enable")
        self.h.tap("error-primary")
        self.h.wait("screen-host-lobby")
        time.sleep(8)
        self.c.tap("error-primary")  # Reconnect
        self.c.wait("screen-client-room", 30)
        return f"same call back {back:.0f}s after Wi-Fi; gave up cleanly after 30s; rejoined from the error screen"

    def s12_background_and_foreground(self):
        self.call()
        self.c.sh("input keyevent HOME")
        self.h.wait("Asha’s video is paused")
        eventually(lambda: not app_holds_camera(self.c), "camera held in background")
        assert service_running(self.c), "no foreground service in background"
        assert app_records_audio(self.c), "microphone stopped in background"
        time.sleep(15)
        self.c.launch()
        self.h.gone("Asha’s video is paused")
        self.c.wait("screen-in-call")
        eventually(lambda: app_holds_camera(self.c), "camera did not resume")
        self.hang_up(self.c)
        # An incoming call reaches the host in another app.
        self.h.sh("input keyevent HOME")
        self.c.tap("start-call")
        eventually(lambda: "Asha" in self.h.sh(f"dumpsys notification --noredact | grep -A40 'pkg={APP}'"), "no call notification")
        time.sleep(1)
        self.shot("12-incoming-notification")
        self.h.launch()
        self.h.tap("decline")
        self.c.tap("error-secondary")
        return "camera pauses, audio continues, both resume; incoming call notifies"

    def s13_permissions(self):
        for p in ("CAMERA", "RECORD_AUDIO"):
            self.c.sh(f"pm revoke {APP} android.permission.{p}")  # Android kills the app here.
            self.c.sh(f"pm clear-permission-flags {APP} android.permission.{p} user-set user-fixed")
        self.h.wait("Asha left", 40)
        self.c.launch()
        self.c.wait("screen-home")
        self.join()
        self.c.tap("start-call")
        self.c.tap("Don’t allow")
        self.c.tap("Don’t allow")
        self.c.wait("screen-error-PERMISSION_DENIED")
        self.shot("13-denied")
        self.c.tap("error-primary")
        self.c.tap("Don’t allow")
        self.c.tap("Don’t allow")
        self.c.wait("screen-error-PERMISSION_BLOCKED")
        self.shot("13-blocked")
        self.c.tap("error-primary")
        time.sleep(2)
        for p in ("CAMERA", "RECORD_AUDIO"):
            self.c.sh(f"pm grant {APP} android.permission.{p}")
        self.c.launch()
        self.h.wait("screen-incoming")  # Continues the call by itself.
        self.h.tap("accept")
        self.c.wait("screen-in-call")
        return "denied, blocked, then granted in Settings: call continued by itself"

    def s14_resources_released(self):
        self.hang_up(self.c)
        for d in (self.h, self.c):
            eventually(lambda: not app_holds_camera(d), f"{d.name}: camera still held")
            eventually(lambda: not app_records_audio(d), f"{d.name}: microphone still held")
            eventually(lambda: not in_call_audio_mode(d), f"{d.name}: audio still in call mode")
        self.h.tap("stop-hosting")
        self.h.tap("confirm")
        self.h.wait("screen-home")
        self.c.wait("Rohan closed the room")
        self.c.tap("error-secondary")
        for d in (self.h, self.c):
            eventually(lambda: not service_running(d), f"{d.name}: service still running")
        eventually(lambda: not server_listening(self.h), "port 8787 still open")
        return "camera, microphone, service, notification and port released"

    def x15_audio_interruption(self):
        """Emulators only: a phone call arrives during the video call."""
        if not self.c.serial.startswith("emulator"):
            return "skipped: call this phone from another one by hand"
        self.call()
        self.c.adb("emu", "gsm", "call", "5551234")
        try:
            self.c.wait("Audio paused", 15)
            self.shot("15-phone-call")
        finally:
            self.c.adb("emu", "gsm", "cancel", "5551234")
        self.c.gone("Audio paused", 20)
        self.hang_up(self.c)
        return "audio pauses for a phone call and returns"

    def x16_app_killed(self):
        self.call()
        self.c.sh(f"am force-stop {APP}")
        self.h.wait("Reconnecting…", 15)
        self.h.wait("screen-error-RECONNECT_FAILED", 45)
        self.h.tap("error-primary")
        self.h.wait("screen-host-lobby")
        self.c.launch()
        self.join()
        return "host recovers and the client can join again"

    def x17_ten_calls(self):
        self.in_room()
        pss = lambda d: int(next((l.split()[2] for l in d.sh(f"dumpsys meminfo {APP}").splitlines() if l.strip().startswith("TOTAL PSS")), 0))
        self.call(); self.hang_up(self.c)
        before = [pss(d) // 1024 for d in (self.h, self.c)]
        for i in range(10):
            self.call()
            self.hang_up(self.h if i % 2 else self.c)
        time.sleep(5)
        after = [pss(d) // 1024 for d in (self.h, self.c)]
        threads = [len(d.sh(f"ls /proc/$(pidof {APP})/task 2>/dev/null").split()) for d in (self.h, self.c)]
        assert all(a - b < 80 for a, b in zip(after, before)), f"memory grew {before} -> {after} MB"
        return f"memory MB {before} -> {after}, threads {threads}"


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("host")
    p.add_argument("client")
    p.add_argument("--out", default="e2e-results")
    p.add_argument("--only", help="comma-separated scenario numbers")
    args = p.parse_args()
    os.makedirs(args.out, exist_ok=True)
    suite = Suite(Device(args.host, "host"), Device(args.client, "client"), args.out)
    only = {int(n) for n in args.only.split(",")} if args.only else None
    failed = 0
    for name in sorted((n for n in dir(Suite) if n[0] in "sx" and n[1:3].isdigit()), key=lambda n: n[1:]):
        if only and int(name[1:3]) not in only:
            continue
        start = time.time()
        try:
            note = getattr(suite, name)()
            result = "PASS"
        except Exception as e:  # Report and carry on with the next scenario.
            note, result = str(e) or traceback.format_exc(), "FAIL"
            failed += 1
            suite.shot("fail-" + name)
        crashes = [d.name for d in (suite.h, suite.c) if d.crashes()]
        if crashes:
            result, note = "FAIL", f"app crashed on {crashes}; {note}"
            for d in (suite.h, suite.c):
                print(d.crashes()[:1500])
                d.adb("logcat", "-b", "crash", "-c")
        print(f"{result}  {name[1:3]} {name[4:].replace('_', ' ')} ({time.time() - start:.0f}s): {note}", flush=True)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
