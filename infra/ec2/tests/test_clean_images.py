import importlib.util
import subprocess
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("cleanup", Path(__file__).parents[1] / "clean-images.py")
cleanup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cleanup)

PREFIX = "ghcr.io/zhengwei0409/pasarpixel-"
OLD = PREFIX + "client:" + "c" * 40


class CleanupTests(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.images = [
            PREFIX + "client:" + "a" * 40 + " current",
            PREFIX + "main-api:" + "a" * 40 + " protected",
            PREFIX + "auth-service:" + "d" * 40 + " stopped",
            PREFIX + "client:latest other",
            "postgres:16-alpine postgres",
            "other/" + OLD + " unrelated",
            OLD + " unused",
        ]

    def docker(self, *args):
        self.calls.append(args)
        if args[0] == "ps":
            return ["one", "two"]
        if args[0] == "inspect":
            return ["current", "stopped"]
        if args[:2] == ("image", "ls"):
            return self.images
        return []

    def run_cleanup(self, apply=True):
        with patch.object(cleanup, "docker", self.docker):
            cleanup.clean("a" * 40, apply)

    def test_only_unused_release_removed_after_registry_check(self):
        self.run_cleanup()
        self.assertEqual(self.calls[3:], [
            ("manifest", "inspect", OLD), ("image", "rm", "--no-prune", OLD),
        ])

    def test_dry_run_never_deletes(self):
        self.run_cleanup(False)
        self.assertEqual(len(self.calls), 3)

    def test_registry_unavailable(self):
        original = self.docker
        def offline(*args):
            if args[0] == "manifest":
                raise subprocess.CalledProcessError(1, args)
            return original(*args)
        self.docker = offline
        self.run_cleanup()
        self.assertEqual(len(self.calls), 3)

    def test_invalid_history_stops_cleanup(self):
        with self.assertRaises(ValueError):
            cleanup.clean("bad", True)
