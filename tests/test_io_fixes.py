"""Loopback-only regressions for upload priority and monitor retirement."""
import json
import socket
import tempfile
import threading
import time
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from test_plugin import plugin


class MonitorIOTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.host = "127.0.0.1"
        self.server = plugin.LoopbackServer((self.host, 0), plugin.MonitorHandler)
        self.addCleanup(self.server.server_close)
        self.server.configure(lambda: {"printers": [{"host": self.host}]}, self.root)

    def test_expired_upload_does_not_consume_retry_finish(self):
        with patch.object(plugin.time, "monotonic", return_value=time.monotonic() - plugin.UPLOAD_TIMEOUT - 1):
            self.server.begin_upload("plate.gcode")
        self.server.begin_upload("plate.gcode")
        self.assertTrue(self.server.upload_active())
        self.server.finish_upload("plate.gcode")
        self.assertFalse(self.server.upload_active())

    def test_two_live_uploads_with_the_same_name_both_have_to_finish(self):
        self.server.begin_upload("plate.gcode")
        self.server.begin_upload("plate.gcode")
        self.server.finish_upload("plate.gcode")
        self.assertTrue(self.server.upload_active())
        self.server.finish_upload("plate.gcode")
        self.assertFalse(self.server.upload_active())

    def test_upload_interrupts_blocked_preview_before_returning(self):
        interrupted = threading.Event()

        def request_preview():
            try:
                with self.server.printer_io(self.host):
                    plugin.read_preview(self.host, b"/user/test.gcode")
            except plugin.UploadInProgress:
                interrupted.set()

        client, printer = socket.socketpair()
        with client, printer, patch.object(plugin.socket, "create_connection", return_value=client):
            printer.settimeout(3)
            worker = threading.Thread(target=request_preview)
            worker.start()
            self.assertIn(b"M662", printer.recv(1024))
            self.server.begin_upload("plate.gcode")
            self.assertEqual(self.server.active_printer_io, 0)
            self.assertFalse(self.server.read_sockets)
            self.assertEqual(printer.recv(1), b"")
            worker.join(timeout=2)
            self.assertTrue(interrupted.is_set())
            self.server.finish_upload("plate.gcode")

    def test_late_poll_does_not_overwrite_new_instance_history(self):
        ready = threading.Event()
        release = threading.Event()
        path = self.root / "flashforge-127.0.0.1-history.json"

        def status(name):
            return dict(file=name, state="PRINTING", elapsed=5, layer=1, active=True,
                        complete=False, info={"serial": "demo"}, temperatures={}, cameraUrl="")

        def late_read(include_details):
            ready.set()
            release.wait(5)
            return status("old.gcode")

        old = plugin.PrinterMonitor(SimpleNamespace(configure=lambda *a: None, status=late_read), path)
        self.server.monitors[self.host] = old
        worker = threading.Thread(target=self.server.serve_forever, args=(0.02,))
        worker.start()
        try:
            self.assertTrue(ready.wait(2))
        finally:
            self.server.shutdown()
            self.server.server_close()
            worker.join(timeout=2)
        try:
            new = plugin.PrinterMonitor(SimpleNamespace(status=lambda **kwargs: status("new.gcode")), path)
            new.sample(int(time.time()))
        finally:
            release.set()
            old.poll_worker.join(timeout=2)
        self.assertFalse(old.poll_worker.is_alive())
        self.assertEqual(json.loads(path.read_text(encoding="utf-8"))[0]["file"], "new.gcode")
