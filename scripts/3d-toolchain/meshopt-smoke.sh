#!/bin/sh
set -eu
policy=$1
out=reports/3d/meshopt/experiment-5.1-meshopt
atlas=reports/3d/studio/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br
ATLAS_STARTUP_AUDIO=silent-http ATLAS_MESHOPT_LOCAL=1 node scripts/studio-environment/preview-brotli.mjs \
  "/tmp/atlas-meshopt-$policy" "$atlas" 128 > "$out/$policy-smoke-preview.log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true' EXIT
for attempt in 1 2 3 4 5; do
  if curl -fsS -o /dev/null http://127.0.0.1:4176/ 2>/dev/null; then break; fi
  sleep 1
done
ATLAS_MESHOPT_SMOKE_POLICY="$policy" ATLAS_FUNCTIONAL_BUILD="/tmp/atlas-meshopt-$policy" \
  ATLAS_FUNCTIONAL_OUTPUT="$out" node scripts/studio-environment/adoption-functional.mjs http://127.0.0.1:4176 meshopt > "$out/$policy-functional.log" 2>&1
