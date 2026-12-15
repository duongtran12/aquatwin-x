#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
revision=$(basename "$PWD")
test -s backend/app/main.py && test -s deploy/pilot/pilot.py || exit 1
name=$1; data=$2; port=$3
test -s "$data/members.db"
export AQUATWIN_ADMIN_DIGEST=$(cat admin.sha)
export VAPID_PUBLIC=$(cat vapid.pub)
docker run --pull never --name "$name" -d --user 10001:10001 --restart unless-stopped --read-only --cap-drop ALL --security-opt no-new-privileges --tmpfs /tmp:size=96m,mode=1777 --cpus 0.60 --memory 640m --memory-swap 640m --pids-limit 96 --log-opt max-size=4m --log-opt max-file=2 \
 -e OPENBLAS_NUM_THREADS=1 -e OMP_NUM_THREADS=1 -e MPLCONFIGDIR=/tmp/mpl -e AQUATWIN_BUILD_COMMIT="$revision" \
 -e AQUATWIN_ACCESS_FILE=/app/data/ltown-keys.json -e AQUATWIN_ORIGIN=https://aquatwinx.vanhoang.online -e AQUATWIN_CORS_ORIGINS=https://aquatwinx.vanhoang.online \
 -e AQUATWIN_ADMIN_DIGEST -e VAPID_PUBLIC -e VAPID_FILE=/run/vapid/private.pem \
 -e AQUATWIN_GEMINI_ENABLED=1 -e AQUATWIN_GEMINI_FILE=/run/secrets/gemini -p "127.0.0.1:$port:8000" \
 -v "$data:/app/data" -v "$PWD/backend/app:/app/backend/app:ro" -v "$PWD/simulation/ltown:/app/simulation/ltown:ro" -v "$PWD/deploy/pilot/pilot.py:/app/pilot.py:ro" -v "$PWD/vapid:/run/vapid:ro" \
 -v /run/aquatwin-private:/run/secrets:ro aquatwin-pilot-deps:pl09 python -m uvicorn pilot:app --host 0.0.0.0 --port 8000 --no-access-log
