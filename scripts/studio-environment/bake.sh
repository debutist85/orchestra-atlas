#!/bin/sh
set -eu
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4178 --strictPort > /tmp/atlas-studio-bake-vite.log 2>&1 &
server=$!
cleanup() {
  kill "$server" 2>/dev/null || true
  if [ "${1:-}" = --formats ]; then
    rm -f reports/3d/studio/experiment-2-studio/format-gzip.bin reports/3d/studio/experiment-2-studio/format-deflate.bin reports/3d/studio/experiment-2-studio/format-brotli.bin
  fi
}
trap 'cleanup "$@"' EXIT
if [ "${1:-}" = --formats ]; then
  root=reports/3d/studio/experiment-2-studio
  cp "$root/studio-r186.rgba16f.gz" "$root/format-gzip.bin"
  cp "$root/studio-r186.rgba16f.deflate" "$root/format-deflate.bin"
  cp "$root/studio-r186.rgba16f.br" "$root/format-brotli.bin"
fi
for n in 1 2 3 4 5; do
  if curl -fsS -o /dev/null http://127.0.0.1:4178/scripts/studio-environment/generate.html 2>/dev/null; then break; fi
  sleep 1
done
node scripts/studio-environment/generate.mjs "$@"
