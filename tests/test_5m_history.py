"""Replay anonymised 5M observations without a network or a user profile."""
import tempfile
import unittest
from pathlib import Path

from test_plugin import plugin


class History5M(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "history.json"
        self.history = plugin.PrintHistory(self.path)
        self.previous = None

    def poll(self, at, duration, layer, name="part.3mf", serial="unit1",
             state="BUILDING_FROM_SD", transport="TCP + HTTP"):
        sample = dict(file=name, state=state, active=state in plugin.ACTIVE_JOB,
                      complete=state == "COMPLETED", info={"serial": serial},
                      elapsed=duration, layer=layer, layerTotal=171,
                      percent=round(100 * layer / 171), transport=transport)
        self.previous = plugin.guard_stale_layer(sample, self.previous)
        self.history.observe(self.previous, 1000 + at)

    def test_preheat_and_temporary_layer_spikes_do_not_multiply_jobs(self):
        self.poll(0, None, 0)
        run = self.history.jobs[0]["run"]
        for at in range(5, 490, 5):
            self.poll(at, None, 0)
        self.poll(491, 1, 171)
        self.poll(496, 6, 0)
        self.poll(537, 47, 4)
        self.poll(542, 52, 1)
        self.poll(640, 150, 2)
        self.poll(730, 240, 2)
        self.poll(746, 256, 4)
        self.poll(751, 261, 5)
        self.history.save(1751)
        self.history = plugin.PrintHistory(self.path)
        previous = self.previous
        self.poll(756, 266, 3)
        self.assertFalse(plugin.same_observed_job(previous, self.previous))
        self.assertEqual(len(self.history.jobs), 1)
        self.assertEqual(self.history.jobs[0]["result"], "active")
        self.assertEqual(self.history.jobs[0]["layer"], 3)
        self.poll(800, 310, 171, state="COMPLETED")
        saved = plugin.PrintHistory(self.path).jobs
        self.assertEqual([(j["run"], j["started"], j["result"]) for j in saved],
                         [(run, 1000, "complete")])
        self.assertEqual(plugin.history_stats(saved, 1800)["seconds"], 310)

    def test_observed_tcp_and_http_sequence(self):
        for at, duration, layer in [(0, 240, 2), (5, 245, 2), (10, 251, 2),
                                    (15, 256, 4), (20, 261, 5), (25, 266, 3)]:
            self.poll(at, duration, layer)
        self.assertEqual([j["result"] for j in self.history.jobs], ["active"])

    def test_startup_final_layer_without_previous_observation(self):
        self.poll(0, 1, 171)
        self.poll(5, 5, 1)
        self.assertEqual(len(self.history.jobs), 1)

    def test_distinct_or_uncertain_runs_stay_separate(self):
        for number, (interval, elapsed, extras) in enumerate([
                (5, 1, {}), (5, None, {}), (5, 700, {}), (5, 266, {"serial": "unit2"}),
                (5, 266, {"name": "other.3mf"}), (5, 266, {"transport": "HTTP"}),
                (250, 511, {}), (5, 266, {"serial": ""})]):
            with self.subTest(interval=interval, elapsed=elapsed, extras=extras):
                self.history = plugin.PrintHistory(self.path.with_name(f"run-{number}.json"))
                self.previous = None
                self.poll(0, 261, 5)
                self.poll(interval, elapsed, 1, **extras)
                self.assertEqual([j["result"] for j in self.history.jobs], ["active", "unknown"])
