"""Regressions for P0/P1 competitive-audit engineering fixes."""
import io
import json
import tempfile
import threading
import time
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from test_plugin import plugin


class BedHeatingTests(unittest.TestCase):
    def test_bed_control_capability_and_payload_isolation(self):
        c5 = plugin.bed_control({"pid": "0029", "status": "ready"}, "READY")
        self.assertEqual(c5["family"], "creator")
        self.assertEqual(c5["maxTemp"], 110)
        self.assertTrue(c5["canHeat"])
        self.assertTrue(c5["canOff"])

        self.assertEqual(
            plugin.bed_temperature_payload(60, "creator"),
            {"cmd": "temperatureCtl_cmd", "args": {"platform": 60, "nozzles": [-200, -200, -200, -200], "chamber": -200}},
        )
        self.assertEqual(
            plugin.bed_temperature_payload(0, "creator"),
            {"cmd": "temperatureCtl_cmd", "args": {"platform": -100, "nozzles": [-200, -200, -200, -200], "chamber": -200}},
        )
        self.assertEqual(
            plugin.bed_temperature_payload(55, "ad5x"),
            {"cmd": "temperatureCtl_cmd", "args": {"platform": 55, "rightNozzle": -200, "leftNozzle": -200, "chamber": -200}},
        )
        for bad_family, bad_temp in (("5m", 101), ("ad5x", 101), ("creator", 111), ("5m", 25), ("creator", -10), ("creator", 60.5)):
            with self.subTest(family=bad_family, temp=bad_temp):
                with self.assertRaises(ValueError):
                    plugin.bed_temperature_payload(bad_temp, bad_family)

        err_ctrl = plugin.bed_control({"pid": "0026", "status": "ready", "errorCode": "E0012"}, "READY")
        self.assertFalse(err_ctrl["canHeat"])
        self.assertTrue(err_ctrl["canOff"])
        self.assertEqual(err_ctrl["reason"], "error")

        busy_ctrl = plugin.bed_control({"pid": "0026", "status": "printing"}, "PRINTING")
        self.assertFalse(busy_ctrl["canHeat"])
        self.assertFalse(busy_ctrl["canOff"])
        self.assertIsNone(plugin.bed_control({"model": "Adventurer 3"}, "READY", "Adventurer 3"))

    def test_tcp_bed_heat_sends_m140_only_and_confirms_or_flags_unconfirmed(self):
        sent = []
        bed_target = [0]
        ignore_m140 = [False]

        def fake_command(sock, code, deadline=None):
            sent.append(code)
            if code == "M601 S1":
                return "Control Success."
            if code == "M119":
                return "MachineStatus: READY\r\nMoveMode: READY\r\n"
            if code.startswith("M140 S"):
                if not ignore_m140[0]:
                    bed_target[0] = int(code[6:])
                return "ok\r\n"
            if code == "M105":
                return f"T0:25/0 B:24/{bed_target[0]}\r\nok\r\n"
            return "ok\r\n"

        with patch.object(plugin.socket, "create_connection") as conn, \
             patch.object(plugin, "command", side_effect=fake_command), \
             patch.object(plugin.time, "sleep"):
            conn.return_value.__enter__.return_value = MagicMock()
            res = plugin.tcp_manual_move("127.0.0.1", "bed60", (220, 220, 220), "Adventurer 5M")
            self.assertEqual(str(res), "Printer confirmed the bed target.")
            self.assertEqual(res.outcome, "confirmed")
            self.assertIn("M140 S60", sent)
            self.assertFalse(any(c.startswith("M104") for c in sent))

            sent.clear()
            off = plugin.tcp_manual_move("127.0.0.1", "bed0", (220, 220, 220), "Adventurer 5M")
            self.assertEqual(off.outcome, "confirmed")
            self.assertIn("M140 S0", sent)

            ignore_m140[0] = True
            sent.clear()
            unconf = plugin.tcp_manual_move("127.0.0.1", "bed70", (220, 220, 220), "Adventurer 5M")
            self.assertEqual(unconf.outcome, "unconfirmed")

    def test_http_creator_bed_heat_checks_serial_and_target_readback(self):
        service = plugin.FlashForgeService()
        stopping = threading.Event()
        service._server = SimpleNamespace(
            upload_active=lambda: False,
            stopping=stopping,
        )
        monitor = SimpleNamespace(
            state_lock=threading.Lock(),
            next_due=99.0,
            latest={"bedTarget": 0, "temperatures": {"nozzle": 25, "nozzleTarget": 0, "bed": 24, "bedTarget": 0}},
            adapter=SimpleNamespace(status=lambda include_details=True: {
                "state": "READY",
                "info": {"serial": "SN-C5-001", "model": "Creator 5 Pro"},
                "bedControl": plugin.bed_control({"pid": "0029", "status": "ready"}, "READY"),
            }),
        )
        entry = {"host": "127.0.0.1", "code": "abc", "serial": "SN-C5-001"}
        calls = []

        def fake_api(host, serial, code, path, fields=None):
            calls.append((path, fields))
            return {"code": 0}

        with patch.object(plugin, "printer_api", side_effect=fake_api), \
             patch.object(plugin, "read_http_detail", return_value={
                 "pid": "0029", "status": "ready", "platTargetTemp": 65,
                 "nozzleTargetTemps": [200, 0, 0, 0], "chamberTargetTemp": 40}), \
             patch.object(stopping, "wait", return_value=False):
            result = service.set_bed_temperature(monitor, entry, 65, expected_serial="SN-C5-001")
        self.assertEqual(result.outcome, "confirmed")
        self.assertEqual(monitor.latest["bedTarget"], 65.0)
        self.assertEqual(calls[0][1]["payload"]["args"]["nozzles"], [-200, -200, -200, -200])

        with self.assertRaisesRegex(ValueError, "selected printer changed"):
            service.set_bed_temperature(monitor, entry, 65, expected_serial="SN-OTHER")

    def test_tcp_http_conflict_and_missing_http_block_bed_control(self):
        for http_state in ("printing", "paused"):
            with self.subTest(http_state=http_state):
                ctrl = plugin.bed_control({"model": "Adventurer 5M", "status": http_state}, "READY", "Adventurer 5M")
                self.assertFalse(ctrl["canHeat"])
                self.assertFalse(ctrl["canOff"])
                self.assertEqual(ctrl["reason"], "conflict")
        missing = plugin.bed_control({}, "READY", "Adventurer 5M")
        self.assertFalse(missing["canHeat"])
        self.assertFalse(missing["canOff"])
        self.assertEqual(missing["reason"], "no_http")
        after_cancel = plugin.bed_control({"model": "Adventurer 5M", "status": "cancelled"}, "CANCELLED", "Adventurer 5M",
                                           tcp_idle_after_cancel=True)
        self.assertTrue(after_cancel["canHeat"])
        self.assertTrue(after_cancel["canOff"])

    def test_http_bed_heat_flags_side_effect_on_neighbor_heater(self):
        service = plugin.FlashForgeService()
        stopping = threading.Event()
        service._server = SimpleNamespace(upload_active=lambda: False, stopping=stopping)
        monitor = SimpleNamespace(
            state_lock=threading.Lock(),
            next_due=99.0,
            latest={"bedTarget": 0, "temperatures": {"nozzle": 25, "nozzleTarget": 0, "bed": 24, "bedTarget": 0}},
            adapter=SimpleNamespace(status=lambda include_details=True: {
                "state": "READY",
                "info": {"serial": "SN-C5-001", "model": "Creator 5 Pro"},
                "bedControl": plugin.bed_control({"pid": "0029", "status": "ready"}, "READY"),
            }),
        )
        entry = {"host": "127.0.0.1", "code": "abc", "serial": "SN-C5-001"}
        ready = dict(pid="0029", status="ready", platTargetTemp=0, nozzleTargetTemps=[0]*4, chamberTargetTemp=0)
        for change in ({"status": "printing"}, {"status": "paused"}, {"errorCode": "E001"},
                       {"serialNumber": "OTHER"}, {"pid": "0026"}, {"nozzleTargetTemps": [0]*3},
                       {"chamberTargetTemp": None}, {"status": ""}):
            with self.subTest(before=change), patch.object(plugin, "printer_api") as api, \
                 patch.object(plugin, "read_http_detail", return_value={**ready, **change}):
                with self.assertRaises(ValueError):
                    service.set_bed_temperature(monitor, entry, 65, expected_serial="SN-C5-001")
                api.assert_not_called()

        for change in ({"nozzleTargetTemps": [0, 0, 0, 200]}, {"chamberTargetTemp": 50},
                       {"nozzleTargetTemps": [0]*3}, {"chamberTargetTemp": None}, {"status": "printing"},
                       {"serialNumber": "OTHER"}, {"pid": "0026"}, {"errorCode": "E001"},
                       plugin.PrinterAPIError("Missing detail")):
            after = {**ready, "platTargetTemp": 65, **change} if isinstance(change, dict) else change
            with self.subTest(after=change), patch.object(plugin, "printer_api") as api, \
                 patch.object(plugin, "read_http_detail", side_effect=[ready, after]):
                res = service.set_bed_temperature(monitor, entry, 65, expected_serial="SN-C5-001")
                self.assertEqual(res.outcome, "unconfirmed")
                api.assert_called_once()
                self.assertEqual(monitor.latest["bedTarget"], 0)
                if isinstance(change, dict) and (change.get("chamberTargetTemp") or 200 in change.get("nozzleTargetTemps", [])):
                    self.assertIn("another heater", str(res))

    def test_tcp_bed_heat_blocks_when_serial_unavailable(self):
        service = plugin.FlashForgeService()
        service._server = SimpleNamespace(upload_active=lambda: False, stopping=threading.Event())
        monitor = SimpleNamespace(
            adapter=SimpleNamespace(status=lambda include_details=True: {
                "state": "READY",
                "info": {"serial": "", "model": "Adventurer 5M"},
                "bedControl": plugin.bed_control({"model": "Adventurer 5M", "status": "ready"}, "READY", "Adventurer 5M"),
            }),
        )
        with self.assertRaisesRegex(ValueError, "serial number unavailable"):
            service.set_bed_temperature(monitor, {"host": "127.0.0.1", "code": "c", "serial": ""}, 60)


class CleanupAndGatingTests(unittest.TestCase):
    def test_m602_failure_preserves_original_error_and_flags_success_cleanup(self):
        def action_and_close_fail(sock, code, deadline=None):
            if code == "M601 S1":
                return "Control Success."
            if code == "M119":
                return "MachineStatus: PRINTING\r\nMoveMode: MOVING\r\n"
            if code == "M602":
                raise TimeoutError("m602 lost")
            return "ok\r\n"

        with patch.object(plugin.socket, "create_connection") as conn, \
             patch.object(plugin, "command", side_effect=action_and_close_fail):
            conn.return_value.__enter__.return_value = MagicMock()
            with self.assertRaises(plugin.ManualAxesBusy) as ctx:
                plugin.tcp_manual_move("127.0.0.1", "x+1", (220, 220, 220), "Adventurer 5M")
        self.assertTrue(getattr(ctx.exception, "cleanup_failed", False))

        def ok_then_close_fail(sock, code, deadline=None):
            if code == "M601 S1":
                return "Control Success."
            if code == "M119":
                return "MachineStatus: READY\r\nMoveMode: READY\r\n"
            if code == "M602":
                raise TimeoutError("m602 lost")
            if code == "M105":
                return "T0:25/0 B:24/60\r\nok\r\n"
            return "ok\r\n"

        with patch.object(plugin.socket, "create_connection") as conn, \
             patch.object(plugin, "command", side_effect=ok_then_close_fail):
            conn.return_value.__enter__.return_value = MagicMock()
            with self.assertRaisesRegex(TimeoutError, "M602"):
                plugin.tcp_manual_move("127.0.0.1", "bed60", (220, 220, 220), "Adventurer 5M")

    def test_start_stored_file_preserves_m23_error_when_m602_fails(self):
        service = plugin.FlashForgeService()
        service._server = SimpleNamespace(upload_active=lambda: False, stopping=threading.Event())
        file_id = "a" * 32
        monitor = SimpleNamespace(
            files={file_id: ("part.gx", b"/user/part.gx")},
            print_request_until=0,
            next_due=99.0,
            adapter=SimpleNamespace(
                status=lambda include_details=True: {"state": "READY", "active": False, "info": {"model": "Adventurer 3", "serial": "SN3"}},
                files=lambda: {file_id: ("part.gx", b"/user/part.gx")},
            ),
        )
        entry = {"host": "127.0.0.1", "code": "", "serial": "SN3"}

        def fake_cmd(sock, code, *args):
            if code == "M601 S1":
                return "Control Success."
            if code == "M119":
                return "MachineStatus: READY\r\n"
            if code == "M602":
                raise OSError("close failed")
            return "ok\r\n"

        with patch.object(plugin.socket, "create_connection") as conn, \
             patch.object(plugin, "command", side_effect=fake_cmd), \
             patch.object(plugin, "command_reply", return_value=(b"Error: not found", b"")):
            conn.return_value.__enter__.return_value = MagicMock()
            with self.assertRaisesRegex(ValueError, "rejected the selected file") as ctx:
                service.start_stored_file(monitor, entry, file_id, "0", "")
        self.assertTrue(getattr(ctx.exception, "cleanup_failed", False))

    def test_start_stored_file_detects_negative_m602_reply_after_m23(self):
        service = plugin.FlashForgeService()
        service._server = SimpleNamespace(upload_active=lambda: False, stopping=threading.Event())
        file_id = "a" * 32
        monitor = SimpleNamespace(
            files={file_id: ("part.gx", b"/user/part.gx")},
            print_request_until=0,
            next_due=99.0,
            adapter=SimpleNamespace(
                status=lambda include_details=True: {"state": "READY", "active": False, "info": {"model": "Adventurer 3", "serial": "SN3"}},
                files=lambda: {file_id: ("part.gx", b"/user/part.gx")},
            ),
        )
        entry = {"host": "127.0.0.1", "code": "", "serial": "SN3"}

        def fake_cmd(sock, code, *args):
            if code == "M601 S1":
                return "Control Success."
            if code == "M119":
                return "MachineStatus: READY\r\n"
            if code == "M602":
                return "Error: release failed"
            return "ok\r\n"

        with patch.object(plugin.socket, "create_connection") as conn, \
             patch.object(plugin, "command", side_effect=fake_cmd), \
             patch.object(plugin, "command_reply", return_value=(b"ok\r\n", b"")):
            conn.return_value.__enter__.return_value = MagicMock()
            with self.assertRaisesRegex(ValueError, "M602") as ctx:
                service.start_stored_file(monitor, entry, file_id, "0", "")
        self.assertTrue(getattr(ctx.exception, "cleanup_failed", False))
        self.assertTrue(getattr(ctx.exception, "command_sent", False))

    def test_http_action_preserves_cleanup_failed_and_rejects_json_array(self):
        import urllib.error
        import urllib.request
        with tempfile.TemporaryDirectory() as folder:
            with plugin.LoopbackServer(("127.0.0.1", 0), plugin.MonitorHandler) as server:
                port = server.server_address[1]
                server.configure(lambda: {"printers": [{"host": "127.0.0.1"}]}, Path(folder))
                thread = threading.Thread(target=server.serve_forever, args=(0.02,), daemon=True)
                thread.start()
                saved_port = plugin.WEB_PORT
                plugin.WEB_PORT = port
                try:
                    def post(body):
                        req = urllib.request.Request(
                            f"http://127.0.0.1:{port}/127.0.0.1/action",
                            data=json.dumps(body).encode("utf-8"),
                            headers={
                                "Host": f"127.0.0.1:{port}",
                                "Origin": f"http://127.0.0.1:{port}",
                                "Content-Type": "application/json",
                                "X-FlashForge-Tab-Action": "action",
                            },
                            method="POST",
                        )
                        try:
                            with urllib.request.urlopen(req, timeout=3) as resp:
                                return resp.status, json.loads(resp.read())
                        except urllib.error.HTTPError as err:
                            return err.code, json.loads(err.read())

                    code, payload = post(["bad"])
                    self.assertEqual(code, 400)
                    self.assertIn("error", payload)

                    busy = plugin.ManualAxesBusy("Printer must be idle.")
                    busy.cleanup_failed = True
                    server.act = MagicMock(side_effect=busy)
                    code, payload = post({"action": "manual/x+1"})
                    self.assertEqual(code, 409)
                    self.assertEqual(payload["code"], "axes_busy")
                    self.assertTrue(payload["cleanupFailed"])
                    self.assertIn("M602", payload["error"])

                    sent_err = ValueError("Print requested. Failed to release printer control (M602).")
                    sent_err.cleanup_failed = True
                    sent_err.command_sent = True
                    server.act = MagicMock(side_effect=sent_err)
                    code, payload = post({"action": "bed/60"})
                    self.assertEqual(payload["outcome"], "unconfirmed")
                    self.assertTrue(payload["cleanupFailed"])
                finally:
                    plugin.WEB_PORT = saved_port
                    server.shutdown()

    def test_ad5x_blocks_move_when_axis_position_unavailable(self):
        service = plugin.FlashForgeService()
        stopping = threading.Event()
        monitor = SimpleNamespace(
            state_lock=threading.Lock(),
            calibration=None,
            calibration_deadline=0,
            bind_manual_printer=lambda s: None,
            manual_controls_view=lambda c, s: c,
            settled_homing_position=lambda s, for_home=False: None,
            adapter=SimpleNamespace(
                configure=lambda *a: None,
                status=lambda include_details=True: {
                    "state": "READY",
                    "info": {"serial": "SN-AD5X", "model": "AD5X", "volume": [220, 220, 220]},
                    "manual": plugin.manual_controls(
                        {"pid": "0026", "model": "AD5X", "firmwareVersion": "v1.1.6", "status": "ready", "moveCtrl": 1},
                        "READY",
                    ),
                },
            ),
        )
        service._server = SimpleNamespace(
            monitors={"127.0.0.1": monitor},
            printers=lambda: [{"host": "127.0.0.1", "code": "code", "serial": "SN-AD5X"}],
            printer_io=lambda host: _null_ctx(),
            upload_active=lambda: False,
            stopping=stopping,
        )
        with patch.object(plugin, "ad5x_axis_position", return_value=None), \
             patch.object(plugin, "printer_api") as api:
            with self.assertRaises(plugin.ManualPositionUnavailable):
                service.act("127.0.0.1", "manual/x+1")
            api.assert_not_called()

    def test_pause_rejects_stale_observed_job(self):
        service = plugin.FlashForgeService()
        token = "b" * 32
        monitor = SimpleNamespace(
            state_lock=threading.Lock(),
            latest={"active": True, "file": "bench.3mf", "state": "PRINTING", "jobToken": token,
                    "observedAt": time.time() - plugin.MAX_READING_AGE - 5, "info": {"serial": "SN1"}},
            adapter=SimpleNamespace(configure=lambda *a: None, http_only=False),
        )
        service._server = SimpleNamespace(
            monitors={"127.0.0.1": monitor},
            printers=lambda: [{"host": "127.0.0.1", "code": "c", "serial": "SN1"}],
            printer_io=lambda host: _null_ctx(),
        )
        with self.assertRaisesRegex(ValueError, "Readings are delayed"):
            service.act("127.0.0.1", "pause", expected_job=token)


class StaleLayerAndBackoffTests(unittest.TestCase):
    def test_guard_stale_layer_suppresses_carryover_without_breaking_pause_resume(self):
        prev = {"active": True, "file": "old.3mf", "state": "PRINTING", "layer": 42, "percent": 60,
                "elapsed": 1200, "info": {"serial": "S1"}}
        new_job = {"active": True, "file": "new.3mf", "state": "PRINTING", "layer": 42, "layerTotal": 80,
                   "percent": 0, "elapsed": 0, "info": {"serial": "S1"}}
        poll1 = plugin.guard_stale_layer(new_job, prev)
        self.assertIsNone(poll1["layer"])
        poll2 = plugin.guard_stale_layer(new_job, poll1)
        self.assertIsNone(poll2["layer"])
        poll3 = plugin.guard_stale_layer(new_job, poll2)
        self.assertIsNone(poll3["layer"])

        tcp_stale = {"active": True, "file": "new.3mf", "state": "PRINTING", "transport": "TCP", "layer": 42, "layerTotal": 80,
                     "percent": 52, "elapsed": None, "info": {"serial": "S1"}}
        tcp_guarded = {**prev, "elapsed": None}
        for _ in range(3):
            tcp_guarded = plugin.guard_stale_layer(tcp_stale, tcp_guarded)
            self.assertIsNone(tcp_guarded["layer"])
            self.assertIsNone(tcp_guarded["percent"])
        for progress in ({"elapsed": 12}, {"layer": 2, "percent": 2}, {"layer": 43, "percent": 54}):
            changed = {**tcp_stale, **progress}
            self.assertEqual(plugin.guard_stale_layer(changed, tcp_guarded), changed)
        http = {**tcp_stale, "transport": "HTTP"}
        self.assertEqual(plugin.guard_stale_layer(http, prev), http)

        heating = {"active": True, "file": "new.3mf", "state": "HEATING", "layer": 12, "layerTotal": 80,
                   "percent": 0, "elapsed": 0, "info": {"serial": "S1"}}
        self.assertIsNone(plugin.guard_stale_layer(heating, None)["layer"])

        layer_one = {"active": True, "file": "new.3mf", "state": "PRINTING", "layer": 1, "layerTotal": 80,
                     "percent": 0, "elapsed": 0, "info": {"serial": "S1"}}
        self.assertEqual(plugin.guard_stale_layer(layer_one, prev)["layer"], 1)

        paused = {**prev, "state": "PAUSED"}
        resumed = {**prev, "state": "PRINTING"}
        self.assertEqual(plugin.guard_stale_layer(resumed, paused)["layer"], 42)

    def test_poll_backoff_progression_and_reset_on_success(self):
        self.assertEqual([plugin.poll_backoff_interval(n, 5) for n in (0, 1, 2, 3, 4, 5)],
                         [5, 10, 20, 40, 60, 60])
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "history.json"
            adapter = SimpleNamespace(status=MagicMock(side_effect=ConnectionRefusedError("refused")))
            monitor = plugin.PrinterMonitor(adapter, path)
            monitor.sample(100)
            monitor.sample(105)
            self.assertEqual(monitor.consecutive_failures, 2)
            self.assertEqual(monitor.error_kind, "unreachable")

            adapter.status.side_effect = None
            adapter.status.return_value = {
                "state": "READY", "active": False, "complete": False, "file": "",
                "elapsed": None, "layer": None,
                "temperatures": {}, "cameraUrl": "", "info": {"serial": "S1"},
            }
            for base, scheduled, expected in ((5, 60, 5), (15, 60, 15), (5, 1, 1), (5, 0, 0)):
                monitor.consecutive_failures = 4
                monitor.base_poll_interval = base
                monitor.next_due = 100 + scheduled
                with patch.object(plugin.time, "monotonic", return_value=100):
                    monitor.sample(110)
                self.assertEqual(monitor.next_due, 100 + expected)
                self.assertEqual(monitor.consecutive_failures, 0)
                self.assertEqual(monitor.error_kind, "")

    def test_fleet_payload_distinguishes_identical_names_with_serial_suffix(self):
        with tempfile.TemporaryDirectory() as folder:
            with plugin.LoopbackServer(("127.0.0.1", 0), plugin.MonitorHandler) as server:
                config = {"printers": [
                    {"host": "127.0.0.1", "name": "Adventurer 5M", "serial": "SN-ALPHA-111111"},
                    {"host": "127.0.0.2", "name": "Adventurer 5M", "serial": "SN-BETA-222222"},
                ]}
                server.configure(lambda: config, Path(folder))
                fleet = server.fleet_payload("127.0.0.1")
                self.assertEqual([item["serialSuffix"] for item in fleet], ["111111", "222222"])


class NotificationContractTests(unittest.TestCase):
    def test_notify_deduplicates_burst_respects_unload_and_absorbs_ui_error(self):
        service = plugin.FlashForgeService()
        ui = SimpleNamespace(
            NotificationLevel=SimpleNamespace(RegularNotificationLevel="reg", WarningNotificationLevel="warn"),
            push_notification=MagicMock(side_effect=RuntimeError("window closed")),
        )
        monitor = SimpleNamespace(
            state_lock=threading.Lock(),
            name="Printer A",
            adapter=SimpleNamespace(host="127.0.0.1"),
            latest={"state": "COMPLETED", "file": "part.3mf"},
        )
        with patch.object(plugin.orca, "host", SimpleNamespace(ui=ui)):
            service.notify(monitor)
            # Duplicate burst within 10s should not invoke push_notification again.
            monitor.last_state = None
            service.notify(monitor)
            self.assertEqual(ui.push_notification.call_count, 1)

            service.on_unload()
            monitor.last_state = None
            monitor.latest = {"state": "CANCELLED", "file": "part.3mf"}
            service.notify(monitor)
            self.assertEqual(ui.push_notification.call_count, 1)


class TranslationCoverageTests(unittest.TestCase):
    def test_composite_m602_and_server_errors_translate_cleanly_in_russian(self):
        composite = plugin.translate_error("ru", "Printer must be idle. Control release (M602) also failed.")
        self.assertNotIn("Control release", composite)
        self.assertNotIn("Printer must be idle", composite)
        self.assertIn("M602", composite)

        delayed = plugin.translate_error("ru", "Readings are delayed. Refresh printer status and try again.")
        self.assertNotIn("Readings are delayed", delayed)

        bounds = plugin.translate_error("ru", "Bed temperature must be 0 or between 30 and 100 °C.")
        self.assertIn("30", bounds)
        self.assertIn("100", bounds)
        self.assertNotIn("Bed temperature", bounds)


class _null_ctx:
    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


if __name__ == "__main__":
    unittest.main()
