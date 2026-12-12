import tempfile
import threading
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

from test_plugin import plugin


class StoredFileIdentityTests(unittest.TestCase):
    def test_ambiguous_or_unaddressable_file_never_starts(self):
        root = ("Part.gcode", b"/user/Part.gcode")
        nested = ("Part.gcode", b"/user/sub/Part.gcode")
        service = plugin.FlashForgeService()
        entry = {"host": "127.0.0.1", "serial": "S1", "code": "fixture"}
        for model in ("Adventurer 3", "Adventurer 4", "Adventurer 5M"):
            for catalog, selected in (({"a": root, "b": nested}, "a"),
                                      ({"a": root, "b": nested}, "b"),
                                      ({"b": nested}, "b")):
                with self.subTest(model=model, catalog=catalog, selected=selected):
                    adapter = Mock()
                    adapter.status.return_value = {"state": "IDLE", "active": False,
                                                   "info": {"model": model, "serial": "S1"}}
                    adapter.files.return_value = catalog
                    # The other file could have arrived after the selection.
                    monitor = SimpleNamespace(adapter=adapter, files={selected: catalog[selected]})
                    with patch.object(plugin, "printer_api") as api, patch.object(plugin.socket, "create_connection") as tcp:
                        with self.assertRaisesRegex(ValueError, "cannot be identified"):
                            service.start_stored_file(monitor, entry, selected, "0", "")
                        api.assert_not_called()
                        tcp.assert_not_called()

    def test_supported_catalog_paths_and_case_collisions(self):
        files = {"a": ("A.3mf", b"/user/A.3mf"), "b": ("b.3mf", b"/b.3mf"),
                 "c": ("C.3mf", "C.3mf"), "d": ("PART.3mf", b"/user/PART.3mf"),
                 "e": ("part.3mf", b"/user/sub/part.3mf")}
        self.assertEqual(plugin.printable_file_ids(files, "3"), {"a"})
        self.assertEqual(plugin.printable_file_ids(files, "5m"), {"a", "b", "c"})


class ManualTelemetryTests(unittest.TestCase):
    def test_ad5x_needs_recognized_firmware_before_manual_motion(self):
        detail = {"model": "AD5X", "status": "ready", "moveCtrl": 1, "extrudeCtrl": 1, "rightTemp": 200}
        for version in (None, "", 116, "unknown", "1.1", "1.1.5", "AD5X-unknown-2.0.0"):
            with self.subTest(version=version):
                controls = plugin.manual_controls(dict(detail, firmwareVersion=version), "READY")
                self.assertEqual(controls["groups"], ["calibration"])
                for key in ("home", "x+1", "e+10", "clear"):
                    with self.assertRaises(ValueError):
                        plugin.manual_payload(key, controls)
        for version in ("1.1.6", "AD5X-1.1.6-1.1.1-3.0.7", "1.2.0"):
            with self.subTest(version=version):
                controls = plugin.manual_controls(dict(detail, firmwareVersion=version), "READY")
                self.assertTrue({"home", "x+1", "e+10"}.issubset(controls["allowed"]))

    def test_5m_numeric_and_string_errors_block_the_same_commands(self):
        for code in (1, "1", " E42 ", None, "", "  ", 0, "0"):
            with self.subTest(code=code):
                controls = plugin.manual_controls({"status": "ready", "errorCode": code},
                                                  "READY", "Adventurer 5M", nozzle=200)
                expected = code in (None, "", "  ", 0, "0")
                for key in ("home", "x-1", "e+10", "release", "heat200", "level"):
                    self.assertEqual(key in controls["allowed"], expected)
                self.assertIn("heat0", controls["allowed"])


class HistoryAndCompletionTests(unittest.TestCase):
    def test_estimate_stays_with_its_job_and_survives_reload(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "history.json"
            history = plugin.PrintHistory(path)
            sample = dict(file="Clip.3mf", active=True, state="PRINTING", complete=False, elapsed=4, layer=1)
            history.observe(sample, 1000)
            history.observe(dict(sample, filament=17.25), 1002)
            history = plugin.PrintHistory(path)
            self.assertEqual(history.jobs[0]["filament"], 17.25)
            history.observe(dict(sample, state="PAUSED", filament=None), 1004)
            history.observe(dict(sample, active=False, state="COMPLETED", complete=True), 1010)
            history.observe(dict(sample, file="Next.3mf"), 1012)
            saved = plugin.PrintHistory(path).jobs
            self.assertNotIn("filament", saved[0])
            self.assertEqual(saved[1]["filament"], 17.25)
            self.assertEqual(saved[1]["result"], "complete")

    def test_bad_optional_weight_keeps_legacy_history_readable(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "history.json"
            path.write_text('[{"started":5,"result":"complete","filament":"invalid"},'
                            '{"started":0,"result":"unknown"}]', encoding="utf-8")
            history = plugin.PrintHistory(path)
            self.assertTrue(history.writable)
            self.assertEqual(len(history.jobs), 2)
            self.assertTrue(all("filament" not in job for job in history.jobs))
            for value in (True, -3, 0, float("nan"), float("inf")):
                self.assertFalse(plugin.PrintHistory.valid_estimate(value))

    def test_disconnected_history_keeps_last_measured_duration_after_restart(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "flashforge-127.0.0.1-history.json"
            history = plugin.PrintHistory(path)
            job = dict(file="A", state="PRINTING", elapsed=300, layer=5, active=True, complete=False)
            history.observe(job, 1000)
            history.connection_lost(1005)
            history = plugin.PrintHistory(path)
            server = object.__new__(plugin.LoopbackServer)
            server.configure(lambda: {"printers": [{"host": "127.0.0.1"}]}, Path(folder))
            with patch.object(plugin.time, "time", return_value=87405):
                data = server.history_payload()
            row = data["printers"][0]["jobs"][0]
            self.assertEqual(row["events"][-1][1], "Connection lost")
            self.assertEqual((row["elapsed"], data["printers"][0]["stats"]["seconds"], data["stats"]["seconds"]),
                             (300, 300, 300))
            history.observe(dict(job, state="READY", active=False, elapsed=None), 87410)
            self.assertEqual(plugin.history_stats(history.jobs, 87410)["seconds"], 300)

    def test_busy_completion_and_following_completed_report_notify_once_per_run(self):
        service = plugin.FlashForgeService()
        monitor = SimpleNamespace(state_lock=threading.Lock(), name="5M")
        ui = Mock()
        with patch.object(plugin.orca, "host", SimpleNamespace(ui=ui)):
            for start, finish in ((0, ["BUSY", "BUSY", "READY"]),
                                  (1, ["BUSY", "COMPLETED", "FINISHED", "READY"]),
                                  (2, ["COMPLETED", "READY"])):
                for state in ["PRINTING", *finish, "READY"]:
                    monitor.latest = dict(state=state, file="A", complete=state in {"BUSY", "COMPLETED", "FINISHED"})
                    service.notify(monitor)
                self.assertEqual(ui.push_notification.call_count, start + 1)
