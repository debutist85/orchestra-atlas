#!/bin/sh
set -eu
out=${ATLAS_ADOPTION_OUTPUT:-reports/3d/startup/stage-2.3-adoption}
audio=${ATLAS_ADOPTION_AUDIO:-silent-http}
atlas=reports/3d/studio/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br
pins=reports/3d/benchmarks/stage-b1-model-benchmark/asset-identity.json
origin=http://127.0.0.1:4176
all_targets=$(node -p 'Object.keys(require("./reports/3d/benchmarks/stage-b1-model-benchmark/asset-identity.json").targets).join(",")')
companions=woodwinds/clarinet,brass/trombone
mkdir -p "$out"

build() {
  policy=$1
  shift
  VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false npm run build -- --manifest \
    --outDir "/tmp/atlas-adoption-$policy" "$@" > "$out/build-$policy.log" 2>&1
}

run_policy() (
  policy=$1
  shift
  ATLAS_STARTUP_AUDIO="$audio" node scripts/studio-environment/preview-brotli.mjs \
    "/tmp/atlas-adoption-$policy" "$atlas" 128 > "$out/preview-$policy.log" 2>&1 &
  server=$!
  trap 'kill "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true' EXIT
  for attempt in 1 2 3 4 5; do
    if curl --silent --fail --output /dev/null "$origin"; then break; fi
    sleep 1
  done
  "$@"
)

trial() {
  name=$1
  shift
  node tests/composition-browser.mjs --model-performance --url="$origin" --renderer=hardware --build=production \
    --width=1200 --height=800 --dpr=1 --playback=paused --order=round --seed=271828 \
    --visual=off --retries=1 --timeout=30000 --lifecycle=on --startup=entry --scenarios=A \
    --environment=offline --pins="$pins" --output="$out/$name" "$@" > "$out/$name.log" 2>&1
}

reference() {
  trial broad --targets="$all_targets" --repetitions=3 || true
  trial responsiveness --targets=brass/trombone,woodwinds/bassoon,brass/tuba,strings/contrabass,strings/violin,woodwinds/flute \
    --mode=diagnostic --repetitions=3 || true
  trial mobile --targets=woodwinds/clarinet --width=390 --height=844 --dpr=2 --motion=reduce --mode=visual || true
}

decoded() {
  trial decoded --targets=brass/trombone,woodwinds/bassoon,strings/violin --scenarios=D,alias
}

companions() {
  decoded || true
  trial active --targets=woodwinds/clarinet --playback=playing --mode=diagnostic || true
  if [ "$audio" = silent-http ]; then
    node scripts/studio-environment/adoption-functional.mjs "$origin" > "$out/functional.log" 2>&1 || true
  fi
}

comparison() {
  for network in ordinary throttled; do
    if [ "$network" = throttled ]; then set -- --latency=80 --download=1250000 --upload=312500; else set --; fi
    trial "$policy-$network" --startup=only --targets=woodwinds/clarinet --repetitions=3 "$@" || true
    trial "$policy-$network-immediate" --targets="$companions" "$@" || true
    trial "$policy-$network-delayed" --targets="$companions" --exploredelay=1800 "$@" || true
  done
}

case "${1:-baseline}" in
  baseline) build production; run_policy production reference ;;
  decoded) run_policy production decoded ;;
  faults) run_policy production node scripts/studio-environment/adoption-functional.mjs "$origin" ;;
  companion)
    run_policy production companions
    ;;
  comparisons)
    for policy in essential zero; do
      VITE_STARTUP_BENCHMARK_POLICY=$policy build "$policy" --mode startup-benchmark
      run_policy "$policy" comparison
    done
    run_policy production comparison ;;
esac
