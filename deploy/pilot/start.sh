#!/bin/sh
# Run on the pilot host after provisioning /srv/aquatwin-x and loading the image.
# Does not replace a running deployment or generate new credentials.
set -eu
cd /srv/aquatwin-x
test -s data/members.db && test -s data/ltown-keys.json && test -s data/ltown-examples.db || exit 1
test -f pilot.py
install -d -o 10001 -g 10001 -m 700 /run/aquatwin-private
docker run \
    --pull never \
    --name aquatwin-pilot -d \
    --user 10001:10001 \
    --restart unless-stopped \
    --read-only \
    --cap-drop ALL \
    --security-opt no-new-privileges \
    --tmpfs /tmp:size=96m,mode=1777 \
    --cpus 0.6 \
    --memory 640m \
    --memory-swap 640m \
    --pids-limit 96 \
    --log-opt max-size=4m \
    --log-opt max-file=2 \
    -e OPENBLAS_NUM_THREADS=1 \
    -e OMP_NUM_THREADS=1 \
    -e MPLCONFIGDIR=/tmp/mpl \
    -e AQUATWIN_BUILD_COMMIT=f75a68fa9e1041bbf0a5e91ac99560a55fe32f82 \
    -e AQUATWIN_ACCESS_FILE=/app/data/ltown-keys.json \
    -e AQUATWIN_CORS_ORIGINS=https://aquatwinx.vanhoang.online \
    -e AQUATWIN_GEMINI_ENABLED=1 \
    -e AQUATWIN_GEMINI_FILE=/run/secrets/gemini -p 127.0.0.1:18261:8000 \
    -v /srv/aquatwin-x/data:/app/data \
    -v /srv/aquatwin-x/pilot.py:/app/pilot.py:ro \
    -v /run/aquatwin-private:/run/secrets:ro aquatwin-ltown-runtime:f75a68fa9e1041bbf0a5e91ac99560a55fe32f82 python -m uvicorn pilot:app --host 0.0.0.0 --port 8000 \
    --no-access-log
