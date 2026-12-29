"""Exercise the packaged monitor in WebKitGTK with the local Creator 5 Pro fixture."""
import json
import subprocess
import sys
import time
from http.client import HTTPConnection
from pathlib import Path

from test_plugin import free_port


def wait_for(check, description):
    deadline = time.monotonic() + 15
    while time.monotonic() < deadline:
        if check():
            return
        time.sleep(0.1)
    raise AssertionError(f"Timed out waiting for {description}")


def run(port, panel):
    # WebKitWebDriver's W3C endpoint. No browser extension or external page.
    def request(method, path, data=None):
        conn = HTTPConnection("127.0.0.1", port, timeout=20)
        try:
            conn.request(method, path, json.dumps(data) if data is not None else None,
                         {"Content-Type": "application/json"})
            response = conn.getresponse()
            value = json.loads(response.read())["value"]
            if response.status != 200:
                raise RuntimeError(f"{path}: {value}")
            return value
        finally:
            conn.close()

    def ready():
        try:
            return request("GET", "/status")["ready"]
        except ConnectionRefusedError:
            return False

    wait_for(ready, "WebKitWebDriver")
    session = request("POST", "/session", {"capabilities": {"alwaysMatch": {"browserName": "MiniBrowser"}}})
    root = "/session/" + session["sessionId"]

    def js(script):
        return request("POST", root + "/execute/sync", {"script": script, "args": []})

    def expect(expression):
        wait_for(lambda: js("return Boolean(" + expression + ")"), expression)

    try:
        request("POST", root + "/url", {"url": panel})
        expect("document.querySelector('#devicePicker option:checked')?.textContent === 'Creator 5 Pro'")
        expect("document.querySelector('#jobPanel progress')?.getClientRects().length")
        js("document.querySelector('#cameraOpen').click()")
        expect("document.querySelector('#cameraSettings[open] #cameraUrl:disabled')")
        js("document.querySelector('#cameraStart').click()")
        expect("document.querySelector('#cameraImage:not([hidden])')?.naturalWidth > 0")
        js("document.querySelector('#cameraSettingsClose').click()")
        expect("document.querySelector('#cameraImage').getClientRects().length")
        js("document.querySelector('#settingsButton').click()")
        expect("document.querySelector('#settingsDialog[open]')")
        print("PASS: WebKitGTK loaded telemetry, decoded the local camera and opened settings.")
    finally:
        request("DELETE", root)


if __name__ == "__main__":
    port = free_port()
    simulator = Path(__file__).with_name("camera_simulator.py")
    with subprocess.Popen([sys.executable, "-B", str(simulator)], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, text=True) as fixture:
        panel = json.loads(fixture.stdout.readline())["panel"]
        with subprocess.Popen(["WebKitWebDriver", f"--port={port}"]) as driver:
            try:
                run(port, panel)
            finally:
                driver.terminate()
