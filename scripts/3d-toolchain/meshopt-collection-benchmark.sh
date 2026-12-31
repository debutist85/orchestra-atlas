#!/bin/sh
set -eu
out=reports/3d/meshopt/experiment-5.3-meshopt
atlas=reports/3d/studio/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br
origin=http://127.0.0.1:4176
representatives=brass/horn,percussion/unpitched-percussion,woodwinds/bassoon
all=$(node -p 'require("./reports/3d/meshopt/experiment-5.3-meshopt/collection.json").assets.filter(a=>a.derivative).map(a=>a.target).join(",")')
build() {
  policy=$1
  VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false VITE_MESHOPT_BENCHMARK="collection-$policy" \
    npm run build -- --mode meshopt-benchmark --manifest --outDir "/tmp/atlas-collection-$policy" > "$out/build-$policy.log" 2>&1
}
start_policy() (
  policy=$1
  shift
  ATLAS_STARTUP_AUDIO=silent-http ATLAS_MESHOPT_COLLECTION=1 node scripts/studio-environment/preview-brotli.mjs \
    "/tmp/atlas-collection-$policy" "$atlas" 128 > "$out/preview-$policy.log" 2>&1 &
  server=$!
  trap 'kill "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true' EXIT
  for attempt in 1 2 3 4 5; do
    if curl -fsS -o /dev/null "$origin" 2>/dev/null; then break; fi
    sleep 1
  done
  "$@"
)
trial() {
  block=$1
  shift
  node tests/composition-browser.mjs --model-performance --url="$origin" --renderer=hardware --build=production \
    --width=1200 --height=800 --dpr=1 --playback=paused --order=round --seed=271828 \
    --visual=off --retries=1 --timeout=30000 --lifecycle=on --startup=entry --sharedready=on --scenarios=A \
    --environment=offline --pins="$out/pins-$policy.json" --disposal=on --output="$out/$policy-$block" "$@" > "$out/$policy-$block.log" 2>&1
}
visual() { trial visual --targets="$all" --mode=visual --motion=reduce; }
portrait() { trial portrait --targets="$representatives" --mode=visual --width=390 --height=844 --dpr=2 --motion=reduce; }
performance() { trial "throttled-$1" --targets="$representatives" --mode=diagnostic --roundstart="$1" --latency=80 --download=1250000 --upload=312500; }
mixed() {
  trial mixed-switch --targets=woodwinds/bassoon --scenarios=B
  trial mixed-reuse --targets=strings/violin --scenarios=D,alias
}
interaction() {
  ATLAS_MESHOPT_SMOKE_ROUTE=/brass/horn ATLAS_MESHOPT_SMOKE_HOTSPOT=Valves \
    ATLAS_MESHOPT_SMOKE_POLICY="$policy" ATLAS_FUNCTIONAL_BUILD="/tmp/atlas-collection-$policy" \
    ATLAS_FUNCTIONAL_OUTPUT="$out" node scripts/studio-environment/adoption-functional.mjs "$origin" meshopt > "$out/$policy-interaction.log" 2>&1
}
case "$1" in
  build) for variant in original all mixed; do build "$variant"; done ;;
  visual) for variant in original all; do start_policy "$variant" visual || true; start_policy "$variant" portrait || true; done ;;
  performance)
    for round in 1 2 3; do
      if [ "$((round % 2))" -eq 1 ]; then order="original all"; else order="all original"; fi
      for variant in $order; do start_policy "$variant" performance "$round" || true; done
    done ;;
  mixed) start_policy mixed mixed ;;
  interaction) for variant in original all; do start_policy "$variant" interaction || true; done ;;
esac
