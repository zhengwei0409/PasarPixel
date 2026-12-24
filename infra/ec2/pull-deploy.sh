#!/usr/bin/env bash
set -euo pipefail

# Run as root from the systemd unit. Git operations use the repository owner.
cd /home/ubuntu/PasarPixel
umask 077
state_dir=/var/lib/pasarpixel-deploy
install -d -m 700 "$state_dir"
exec 9>"$state_dir/pull.lock"
flock -n 9 || exit 0

state_file="$state_dir/deployed-sha"
cleanup_day="$state_dir/cleanup-day"
today=$(date -u +%F)

clean_images() {
  [[ -f "$state_file" ]] || return 0
  /usr/local/sbin/pasarpixel-clean-images --apply || return 1
  printf '%s\n' "$today" >"$cleanup_day"
}

# Use the existing five-minute timer for a daily sweep, even if GitHub is offline.
if [[ ! -f "$cleanup_day" || $(<"$cleanup_day") != "$today" ]]; then
  clean_images || echo 'Daily image cleanup deferred' >&2
fi

repo_git=(runuser -u ubuntu -- git)
if [[ -n $("${repo_git[@]}" status --porcelain --untracked-files=no) ]]; then
  echo 'Deployment checkout has tracked changes' >&2
  exit 1
fi

"${repo_git[@]}" fetch --no-tags origin refs/heads/main
sha=$("${repo_git[@]}" rev-parse FETCH_HEAD)
[[ "$sha" =~ ^[0-9a-f]{40}$ ]]
if [[ -f "$state_file" && $(<"$state_file") == "$sha" ]]; then
  exit 0
fi

workflow_url='https://api.github.com/repos/zhengwei0409/PasarPixel/actions/workflows/deploy-ec2.yml/runs'
ready=$(curl --fail --silent --show-error --max-time 20 --get \
  --data-urlencode 'branch=main' --data-urlencode 'status=success' \
  --data-urlencode "head_sha=$sha" --data-urlencode 'per_page=10' "$workflow_url" |
  python3 -c '
import json, sys

sha = sys.argv[1]
runs = json.load(sys.stdin)["workflow_runs"]
print(any(run["head_sha"] == sha and run["head_branch"] == "main"
          and run["conclusion"] == "success"
          and run["event"] in ("push", "workflow_dispatch")
          for run in runs))
' "$sha")

if [[ "$ready" != True ]]; then
  echo "Waiting for a successful GitHub Actions run for ${sha}"
  exit 0
fi

# Leave room for the complete pull while the live containers are running.
available=$(df -B1 --output=avail / | tail -1)
if (( available < 5 * 1024 * 1024 * 1024 )); then
  echo 'Deployment paused: less than 5 GiB free on /' >&2
  exit 1
fi

"${repo_git[@]}" checkout --detach "$sha"
bash infra/ec2/deploy.sh "$sha"
printf '%s\n' "$sha" >"$state_file.tmp"
mv -f "$state_file.tmp" "$state_file"
clean_images || echo "Release deployed. Image cleanup deferred." >&2
