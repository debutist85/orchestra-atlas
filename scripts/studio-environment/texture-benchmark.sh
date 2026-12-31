#!/bin/sh
set -eu
out=reports/3d/textures/experiment-4-textures
atlas=reports/3d/studio/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br
pins=reports/3d/benchmarks/stage-b1-model-benchmark/asset-identity.json
origin=http://127.0.0.1:4176
screen=brass/trombone,woodwinds/bassoon,strings/violin
full="$screen,brass/tuba,strings/contrabass"
heavy=brass/trombone,woodwinds/bassoon
mkdir -p "$out"

build() {
  policy=$1
  VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false VITE_TEXTURE_BENCHMARK_POLICY="$policy" \
    npm run build -- --mode texture-benchmark --manifest --outDir "/tmp/atlas-texture-$policy" > "$out/build-$policy.log" 2>&1
}

run_policy() (
  policy=$1
  shift
  ATLAS_STARTUP_AUDIO=silent-http node scripts/studio-environment/preview-brotli.mjs \
    "/tmp/atlas-texture-$policy" "$atlas" 128 > "$out/preview-$policy.log" 2>&1 &
  server=$!
  trap 'kill "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true' EXIT
  for attempt in 1 2 3 4 5; do
    if curl -fsS -o /dev/null "$origin" 2>/dev/null; then break; fi
    sleep 1
  done
  "$@"
)

trial() {
  name=$1
  shift
  node tests/composition-browser.mjs --model-performance --url="$origin" --renderer=hardware --build=production \
    --width=1200 --height=800 --dpr=1 --playback=paused --order=round --seed=271828 \
    --visual=off --retries=1 --timeout=30000 --lifecycle=on --startup=entry --sharedready=on --scenarios=A \
    --environment=offline --pins="$pins" --output="$out/$policy-$name" "$@" > "$out/$policy-$name.log" 2>&1
}

screening() { trial screen --targets="$screen" --mode=diagnostic --repetitions=3; }
primary() { trial primary --targets="$full" --repetitions=5; }
diagnostics() {
  trial responsiveness --targets="$screen" --mode=diagnostic --repetitions=3 || true
  trial decoded --targets="$heavy" --scenarios=D || true
  trial visual --targets="$screen" --mode=visual --motion=reduce || true
  trial mobile --targets=brass/trombone --mode=visual --width=390 --height=844 --dpr=2 --motion=reduce || true
  trial cpu --targets="$heavy" --mode=diagnostic --cpu=2 || true
  trial active --targets=brass/trombone --mode=diagnostic --playback=playing || true
}

case "$1" in
  screen) for variant in control fixed adaptive; do build "$variant"; run_policy "$variant" screening || true; done ;;
  primary) for variant in control "$2"; do run_policy "$variant" primary || true; done ;;
  functional)
    run_policy "$2" env ATLAS_FUNCTIONAL_BUILD="/tmp/atlas-texture-$2" ATLAS_FUNCTIONAL_OUTPUT="$out" \
      node scripts/studio-environment/adoption-functional.mjs "$origin" textures > "$out/functional.log" 2>&1 ;;
  companion) for variant in "$2" control; do run_policy "$variant" diagnostics || true; done ;;
esac
