import subprocess
import tempfile
import unittest
from pathlib import Path


class PullTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        source = (Path(__file__).parents[1] / "pull-deploy.sh").read_text()
        source = source.replace("/home/ubuntu/PasarPixel", str(self.root))
        source = source.replace("/var/lib/pasarpixel-deploy", str(self.root))
        source = source.replace("/usr/local/sbin/pasarpixel-clean-images", "cleanup")
        self.script = self.root / "pull.sh"
        self.script.write_text("""
flock() { true; }
runuser() { if [[ "$*" == *rev-parse* ]]; then printf '%040d' 3; fi; }
curl() { printf '{"workflow_runs":[{"head_sha":"%040d","head_branch":"main","conclusion":"success","event":"push"}]}' 3; }
df() { echo "$FREE"; }
cleanup() { cat deployed-sha >> checked; }
bash() { touch attempted; return "$RESULT"; }
""" + source)
        self.live = self.root / "deployed-sha"
        self.live.write_text(f"{2:040d}\n")

    def pull(self, free=6, result=0):
        return subprocess.run(["bash", str(self.script)], env={
            "FREE": str(free * 1024**3), "RESULT": str(result),
        }, capture_output=True).returncode

    def test_new_release_updates_current_and_daily_sweep_runs_once(self):
        self.assertEqual(self.pull(), 0)
        self.assertEqual(self.pull(), 0)
        self.assertEqual((self.root / "checked").read_text().splitlines(),
                         [f"{i:040d}" for i in [2, 3]])

    def test_low_disk_space_stops_before_pull(self):
        self.assertNotEqual(self.pull(free=4), 0)
        self.assertFalse((self.root / "attempted").exists())

    def test_failed_deploy_preserves_history(self):
        self.assertNotEqual(self.pull(result=1), 0)
        self.assertTrue((self.root / "attempted").exists())
        self.assertEqual(self.live.read_text().strip(), f"{2:040d}")
