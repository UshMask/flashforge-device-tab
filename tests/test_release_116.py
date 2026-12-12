"""Reproduce the 1.16 review scenarios using only in-memory samples and temporary files."""
import json
import tempfile
import threading
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

from test_plugin import plugin


class ObservationTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / "history.json"
        self.history = plugin.PrintHistory(self.path)

    def sample(self, time, duration, state="PRINTING", layer=10, serial="unit1", name="Part"):
        self.history.observe(dict(state=state, active=state in plugin.ACTIVE_JOB, complete=state == "COMPLETED",
                                  elapsed=duration, layer=layer, file=name, info={"serial": serial}), time)

    def check_totals(self, results, total):
        saved = plugin.PrintHistory(self.path).jobs
        self.assertEqual([j["result"] for j in saved], results)
        self.assertEqual(plugin.history_stats(saved, 1550)["seconds"], total)
        self.assertNotIn("unit1", self.path.read_text())

    def test_idle_flicker_has_one_duration_even_after_reload(self):
        self.sample(1000, 100)
        run = self.history.jobs[0]['run']
        self.sample(1005, None, "IDLE", name="")
        self.history = plugin.PrintHistory(self.path)
        self.sample(1010, 110)
        self.sample(1020, 120, "COMPLETED")
        self.assertEqual(self.history.jobs[0]['run'], run)
        self.check_totals(["complete"], 120)

    def test_gap_during_pause_preserves_run_and_timeline(self):
        self.sample(1000, 100)
        self.sample(1005, 105, "PAUSED")
        self.history.connection_lost(1010)
        self.history = plugin.PrintHistory(self.path)
        self.sample(1400, 105, "PAUSED")
        self.sample(1405, 110)
        self.sample(1415, 120, "COMPLETED")
        self.check_totals(["complete"], 120)
        self.assertEqual([e[1] for e in self.history.jobs[0]["events"]], [
            "Printing started", "Print paused", "Connection lost", "Connection restored",
            "Print resumed", "Print completed"])

    def test_unobserved_end_is_not_assumed_successful(self):
        self.sample(1000, 100)
        self.history.connection_lost(1010)
        self.sample(1400, None, "READY")
        self.check_totals(["unknown"], 100)
        self.assertIsNone(plugin.history_stats(self.history.jobs, 1550)["successRate"])

    def test_same_file_second_run_is_distinct(self):
        self.sample(1000, 100)
        self.sample(1020, 120, "COMPLETED")
        self.sample(1200, 5, layer=1)
        self.sample(1315, 120, "COMPLETED")
        self.check_totals(["complete", "complete"], 240)
        self.assertNotEqual(*[j["run"] for j in self.history.jobs])

    def test_never_join_different_printers_after_a_flicker(self):
        self.sample(1000, 100)
        self.sample(1005, None, "IDLE")
        self.sample(1010, 110, serial="unit2")
        self.check_totals(["active", "unknown"], 210)

    def test_idle_followed_by_lower_layer_is_a_new_run(self):
        self.sample(1000, 100)
        self.sample(1005, None, "READY")
        self.sample(1010, 110, layer=1)
        self.check_totals(["active", "unknown"], 210)

    def test_long_gap_with_and_without_clock(self):
        self.sample(1000, 100)
        self.history.connection_lost(1010)
        self.sample(1400, 500)
        self.sample(1500, 600, "COMPLETED")
        self.sample(1600, None)
        self.history.connection_lost(1610)
        self.sample(2000, None)
        self.sample(2100, None, "COMPLETED")
        self.check_totals(["complete", "unknown", "complete"], 600)
        self.assertIsNone(self.history.jobs[0]["elapsed"])


class FeatureTests(unittest.TestCase):
    def test_first_layer_requires_a_live_transition_in_one_job(self):
        m = SimpleNamespace()
        prefs = {"firstLayer": True}
        def layer(n, token="run"):
            return plugin.FlashForgeService.reminder(m, dict(state="PRINTING", file="A", active=True,
                                                             layer=n, jobToken=token), prefs)
        self.assertFalse(layer(2))
        self.assertFalse(layer(1))
        self.assertTrue(layer(2))
        self.assertFalse(layer(2))
        self.assertFalse(layer(1))
        self.assertFalse(layer(2, "another"))
        self.assertFalse(layer(1))
        plugin.FlashForgeService.reminder(m, None, prefs)
        self.assertFalse(layer(2))

    def test_one_pause_reminder_per_continuous_pause(self):
        m = SimpleNamespace()
        with patch.object(plugin.time, "monotonic", side_effect=range(0, 361, 30)):
            reports = [plugin.FlashForgeService.reminder(
                m, dict(state="PAUSED", file="A", active=True, layer=44), {"paused": True}) for _ in range(13)]
        self.assertEqual([i for i, r in enumerate(reports) if r], [10])

    def test_pause_clock_begins_at_first_paused_observation(self):
        m = SimpleNamespace()
        with patch.object(plugin.time, "monotonic", side_effect=range(0, 361, 30)):
            reports = [plugin.FlashForgeService.reminder(
                m, dict(state="PAUSED" if i else "PRINTING", file="A", active=True, layer=44),
                {"paused": True}) for i in range(13)]
        self.assertEqual([i for i, r in enumerate(reports) if r], [11])

    def test_reminder_opens_observed_printer_without_retargeting_and_rejects_reuse(self):
        service = plugin.FlashForgeService()
        service.active_placement = "device"
        service._stopping = threading.Event()
        host = "127.0.0.2"
        data = dict(info=dict(serial="A"), state="ATTENTION", file="Part")
        monitor = SimpleNamespace(state_lock=threading.Lock(), name="5M", latest=data,
                                  adapter=SimpleNamespace(host=host), notifications={"attention": True})
        service._server = SimpleNamespace(state_lock=threading.Lock(), monitors={host: monitor},
                                          printers=lambda: [{"host":host}], language_for=lambda: "en")
        service.profile_info = lambda: dict(token="current", host="127.0.0.1")
        service.check_view = Mock()
        service.switch_view = Mock()
        ui = Mock()
        with patch.object(plugin.orca, "host", SimpleNamespace(ui=ui)):
            service.notify(monitor)
            service.notify(monitor)
            ui.push_notification.assert_called_once()
            click = ui.push_notification.call_args.args[-1]
            self.assertTrue(click())
            self.assertIn(plugin.monitor_url("127.0.0.1")+"?printer="+host,ui.create_window.call_args.args[0])
            data["info"]["serial"]="B"
            self.assertFalse(click())
            ui.create_window.assert_called_once()
            service.switch_view.assert_not_called()

    def test_report_redacts_connection_and_honours_model(self):
        data = {"info": {"name": "PRIVATE", "serial": "S123", "model": "Adventurer 5M",
                         "firmware": "v5.2.0"}, "cameraUrl": "http://private.local/"}
        report = plugin.capability_report(data, {"code": "SECRET", "host": "127.0.0.2"}, None)
        self.assertEqual(report["firmware"], "5.2.0")
        self.assertEqual(report["capabilities"]["Time left"], "Not reported")
        self.assertEqual(plugin.capability_report(data, {}, None)["capabilities"]["Time left"], "CheckCode")
        self.assertEqual(report["capabilities"]["Chamber light"], "Not supported")
        self.assertNotRegex(json.dumps(report), "PRIVATE|private.local|S123|SECRET|127.0.0.2")
        self.assertEqual(plugin.error_description("Adventurer 5M", "E0012"), "Home X")
        self.assertEqual(plugin.error_description("Creator 5 Pro", 169), "Printer model mismatch")
        self.assertEqual(plugin.error_description("AD5X", 169), "")

    def test_archive_immutable_and_bounded(self):
        with tempfile.TemporaryDirectory() as folder:
            media = plugin.HistoryMedia(Path(folder))
            first = "a"*32 + "-model"
            second = "b"*32 + "-model"
            image = plugin.PNG_HEADER + b'image' + plugin.PNG_END
            media.store(first, image)
            media.store(first, image + b'other' + plugin.PNG_END)
            self.assertEqual(media.read(first), image)
            self.assertIsNone(media.read("../" + first))
            with patch.object(plugin, "HISTORY_IMAGE_BUDGET", len(image)):
                media.store(second, image)
                self.assertEqual(len(media.entries()), 1)

    def test_completion_photo_is_opt_in_and_never_uses_an_external_stream(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(plugin, "read_snapshot") as snapshot:
            server = object.__new__(plugin.LoopbackServer)
            server.configure(lambda: {}, Path(folder))
            run = "a"*32
            m = SimpleNamespace(state_lock=threading.Lock(), latest={"observedAt":100},
                                history_snapshot=[dict(run=run, ended=100, file="A", result="complete")],
                                camera_url="http://127.0.0.1:8080/stream")
            entry = {"host":"127.0.0.1"}
            server.save_job_images(entry,m)
            server.notifications["capture"] = True
            m.camera_url = "http://127.0.0.2:8080/stream"
            server.save_job_images(entry,m)
            snapshot.assert_not_called()
            m.camera_url = "http://127.0.0.1:8080/stream"
            snapshot.return_value = b"\xff\xd8\xffabc\xff\xd9"
            server.save_job_images(entry,m)
            server.save_job_images(entry,m)
            snapshot.assert_called_once()
            self.assertEqual(server.media.read(run+"-camera"), snapshot.return_value)

    def test_media_fetch_yields_to_native_upload(self):
        with tempfile.TemporaryDirectory() as folder:
            server = object.__new__(plugin.LoopbackServer)
            server.configure(lambda: {}, Path(folder))
            server.begin_upload("native")
            adapter = Mock()
            m = SimpleNamespace(state_lock=threading.Lock(), latest={"active":True}, adapter=adapter,
                                history_snapshot=[dict(run="a"*32, file="A", result="active")],camera_url="")
            server.save_job_images({"host":"127.0.0.1"},m)
            adapter.files.assert_not_called()
            server.finish_upload("native")
            adapter.files.return_value={"id":("A",b"/user/A")}
            adapter.preview.return_value=plugin.PNG_HEADER+b"test"+plugin.PNG_END
            server.save_job_images({"host":"127.0.0.1"},m)
            adapter.preview.assert_called_once_with(b"/user/A")
            self.assertEqual(server.media.read("a"*32+"-model"),adapter.preview.return_value)
