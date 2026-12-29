import tempfile
import threading
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from test_plugin import plugin


class TimeLapseTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.server = object.__new__(plugin.LoopbackServer)
        self.server.configure(lambda: {}, Path(tmp.name))
        self.media = self.server.media
        self.run = "d"*32
        self.frame = (Path(__file__).parent/"camera-frame.jpg").read_bytes()
        self.packet = len(self.frame).to_bytes(4,"big") + self.frame
        self.entry = {"host":"127.0.0.1"}
        self.data = dict(info=dict(serial="test",model="Flashforge Adventurer 5M"),
                         state="BUILDING_FROM_SD", active=True, file="A")
        self.job = dict(run=self.run, result="active", file="A",device=plugin.history_identity(self.data))
        self.m = SimpleNamespace(state_lock=threading.Lock(), latest=self.data,
                                 history_snapshot=[self.job], camera_url="http://127.0.0.1:8080/?action=stream")
        self.server.notifications["archive"] = False

    def sample(self):
        self.server.save_job_images(self.entry,self.m)

    def test_explicit_opt_in_and_throttle(self):
        with patch.object(plugin,"read_snapshot",return_value=self.frame) as shot:
            self.sample()
            shot.assert_not_called()
            self.server.notifications["timelapse"] = True
            self.sample()
            self.sample()
            shot.assert_called_once_with(self.m.camera_url)
            self.assertEqual(self.media.clip(self.run),self.packet)
            self.m.clip_due = (self.run,0)
            self.sample()
            self.assertEqual(self.media.clip(self.run),self.packet*2)
            self.server.notifications["timelapse"] = False
            self.m.clip_due = (self.run,0)
            self.sample()
            self.assertEqual(shot.call_count,2)
            self.media.describe([dict(jobs=[self.job])])
            self.assertTrue(self.job["timelapse"])
            self.media.discard_run(self.run)
            self.assertIsNone(self.media.clip(self.run))

    def test_no_external_camera_or_wrong_printer_or_paused_recording(self):
        self.server.notifications["timelapse"] = True
        with patch.object(plugin,"read_snapshot") as shot:
            for change in (dict(state="PAUSED"),dict(managedCamera=True),dict(file="B"),
                           dict(active=False),dict(info=dict(serial="other",model="AD5M"))):
                self.m.latest = dict(self.data,**change)
                self.sample()
            self.m.latest = self.data
            self.m.camera_url = "http://127.0.0.2:8080/?action=stream"
            self.sample()
            shot.assert_not_called()

    def test_budgets_and_isolation(self):
        other = "e"*32
        self.media.append_frame("../"+self.run,self.frame)
        self.media.append_frame(self.run,b"not a jpeg")
        self.assertIsNone(self.media.clip(self.run))
        self.media.store(self.run+"-model",self.frame)
        with patch.object(plugin,"CLIP_LIMIT",len(self.packet)), patch.object(plugin,"CLIP_BUDGET",len(self.packet)):
            self.assertTrue(self.media.append_frame(self.run,self.frame))
            self.assertFalse(self.media.append_frame(self.run,self.frame))
            self.assertIsNone(self.media.clip("../"+self.run))
            self.assertTrue(self.media.append_frame(other,self.frame))
            self.assertIsNone(self.media.clip(self.run))
            self.assertEqual(self.media.clip(other),self.packet)
            self.assertEqual(self.media.read(self.run+"-model"),self.frame)
