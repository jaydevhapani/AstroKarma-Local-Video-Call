"""Minimal adb driver for end-to-end checks: finds views by testID and taps them."""
import base64
import functools
import glob
import os
import subprocess
import tempfile
import time

SDK = os.environ.get("ANDROID_HOME", os.path.expanduser("~/Library/Android/sdk"))
ADB = os.path.join(SDK, "platform-tools/adb")
APP = "com.localcall"


@functools.cache
def ui_dump_dex():
    """Compiles UiDump.java for the phone, once per run."""
    out = tempfile.mkdtemp(prefix="localcall-uidump-")
    android = sorted(glob.glob(f"{SDK}/platforms/android-*/android.jar"))[-1]
    d8 = sorted(glob.glob(f"{SDK}/build-tools/*/d8"))[-1]
    source = os.path.join(os.path.dirname(os.path.abspath(__file__)), "UiDump.java")
    subprocess.run(["javac", "-nowarn", "--release", "11", "-cp", android, "-d", out, source], check=True, stderr=subprocess.DEVNULL)
    subprocess.run([d8, "--min-api", "24", "--lib", android, "--output", out, f"{out}/UiDump.class"], check=True)
    return f"{out}/classes.dex"


class Device:
    def __init__(self, serial, name):
        self.serial, self.name = serial, name
        self.adb("push", ui_dump_dex(), "/data/local/tmp/uidump.dex")

    def adb(self, *args, binary=False):
        for _ in range(3):
            try:
                out = subprocess.run([ADB, "-s", self.serial, *args], capture_output=True, timeout=60).stdout
                return out if binary else out.decode(errors="replace")
            except subprocess.TimeoutExpired:
                print(f"  ({self.name}: adb did not answer, trying again)")
        raise AssertionError(f"{self.name}: adb does not answer")

    def sh(self, command):
        return self.adb("shell", command)

    def nodes(self):
        """The visible views as dicts: id, text, label, bounds."""
        decode = lambda s: "" if s == "-" else base64.b64decode(s).decode(errors="replace")
        for _ in range(10):
            out = self.sh("CLASSPATH=/data/local/tmp/uidump.dex:/system/framework/uiautomator.jar app_process /system/bin UiDump 2>/dev/null")
            rows = [line.split() for line in out.splitlines() if line.startswith("N ")]
            if rows and out.rstrip().endswith("END"):
                return [{"id": decode(r[1]), "text": decode(r[2]), "label": decode(r[3]),
                         "bounds": tuple(map(int, r[4].split(",")))} for r in rows]
            time.sleep(0.5)
        raise AssertionError(f"{self.name}: the screen could not be read")

    def find(self, key):
        """By testID, else by exact text or accessibility label. Phones differ in their apostrophes."""
        nodes = self.nodes()
        plain = lambda text: text.replace("’", "'")
        return next((n for n in nodes if n["id"] == key), None) or next(
            (n for n in nodes if plain(key) in (plain(n["text"]), plain(n["label"]))), None)

    def wait(self, key, timeout=20):
        end = time.time() + timeout
        while True:
            node = self.find(key)
            if node:
                return node
            if time.time() > end:
                raise AssertionError(f"{self.name}: '{key}' not shown after {timeout}s. On screen: {self.texts()}")

    def gone(self, key, timeout=15):
        end = time.time() + timeout
        while self.find(key):
            if time.time() > end:
                raise AssertionError(f"{self.name}: '{key}' still shown")

    def tap(self, key, timeout=20):
        bounds = self.wait(key, timeout)["bounds"]
        # Wait until it stops moving, e.g. while the keyboard closes.
        while (now := self.wait(key, timeout)["bounds"]) != bounds:
            bounds = now
        x1, y1, x2, y2 = bounds
        self.sh(f"input tap {(x1 + x2) // 2} {(y1 + y2) // 2}")
        time.sleep(0.5)

    def type(self, key, text):
        self.tap(key)
        self.sh(f"input text '{text}'")
        self.sh("input keyevent 111")  # Escape closes the keyboard.

    def texts(self):
        return [n["text"] or n["label"] for n in self.nodes() if n["text"] or n["label"]]

    def shot(self, path):
        with open(path, "wb") as f:
            f.write(self.adb("exec-out", "screencap", "-p", binary=True))

    def launch(self):
        self.sh(f"am start -W -n {APP}/.MainActivity")

    def crashes(self):
        log = self.adb("logcat", "-d", "-b", "crash")
        return log if APP in log else ""
