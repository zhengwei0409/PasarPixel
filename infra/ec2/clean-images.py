#!/usr/bin/env python3
"""Remove recoverable PasarPixel release tags while holding the deployment lock."""
import argparse
import fcntl
import re
import subprocess
from pathlib import Path

STATE = Path("/var/lib/pasarpixel-deploy")
RELEASE = re.compile(
    r"ghcr\.io/zhengwei0409/pasarpixel-"
    r"(?:auth-service|main-api|notification-service|blockchain-service|client):([0-9a-f]{40})"
)


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True, timeout=60).splitlines()


def clean(current, apply):
    if not re.fullmatch("[0-9a-f]{40}", current):
        raise ValueError("Missing or invalid release history")
    containers = docker("ps", "-aq")
    if not containers:
        raise RuntimeError("No containers found, skipping cleanup")
    # Include stopped containers and aliases pointing to the same image.
    used = set(docker("inspect", "--format", "{{.Image}}", *containers))
    images = docker("image", "ls", "--no-trunc", "--format", "{{.Repository}}:{{.Tag}} {{.ID}}")
    removed = 0
    for line in images:
        ref, image_id = line.split()
        match = RELEASE.fullmatch(ref)
        if not match or match[1] == current or image_id in used:
            continue
        if not apply:
            print("Candidate", ref)
            continue
        try:
            docker("manifest", "inspect", ref)
            docker("image", "rm", "--no-prune", ref)
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            print("Skipped", ref)
            continue
        print("Removed", ref)
        removed += 1
    print(f"Removed {removed} release tags")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    with open("/var/lock/pasarpixel-deploy.lock", "a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        current = (STATE / "deployed-sha").read_text().strip()
        clean(current, args.apply)


if __name__ == "__main__":
    main()
