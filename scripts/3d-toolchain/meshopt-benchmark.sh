#!/bin/sh
set -eu
out=${ATLAS_MESHOPT_OUTPUT:-reports/3d/meshopt/experiment-5.1-meshopt}
atlas=reports/3d/studio/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br
origin=http://127.0.0.1:4176
mkdir -p "$out"

build() {
  policy=$1
  VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false VITE_MESHOPT_BENCHMARK="$policy" \
    npm run build -- --mode meshopt-benchmark --manifest --outDir "/tmp/atlas-meshopt-$policy" > "$out/build-$policy.log" 2>&1
}

run() (
  policy=$1
  block=$2
  shift 2
  pin=$policy
  case "$pin" in exact-cold|exact-worker) pin=exact ;; esac
  ATLAS_STARTUP_AUDIO=silent-http ATLAS_MESHOPT_LOCAL=1 node scripts/studio-environment/preview-brotli.mjs \
    "/tmp/atlas-meshopt-$policy" "$atlas" 128 > "$out/preview-$policy.log" 2>&1 &
  server=$!
  trap 'kill "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true' EXIT
  for attempt in 1 2 3 4 5; do
    if curl -fsS -o /dev/null "$origin" 2>/dev/null; then break; fi
    sleep 1
  done
  node tests/composition-browser.mjs --model-performance --url="$origin" --renderer=hardware --build=production \
    --width=1200 --height=800 --dpr=1 --playback=paused --order=round --seed=271828 \
    --visual=off --retries=1 --timeout=30000 --lifecycle=on --startup=entry --sharedready=on --scenarios=A \
    --environment=offline --pins="$out/pins-$pin.json" --targets=woodwinds/flute --output="$out/$policy-$block" "$@" > "$out/$policy-$block.log" 2>&1
)

resume_trial() {
  policy=$1
  block=$2
  shift 2
  trial_file="$out/$policy-$block/trials.json"
  if [ -f "$trial_file" ] && node -e 'const t=require("./"+process.argv[1]).trials;
    process.exit(t.some(row=>row.outcome==="ready"&&!row.failure)?0:1)' "$trial_file"; then
    return
  fi
  run "$policy" "$block" "$@"
}

case "$1" in
  build) shift; for policy in "$@"; do build "$policy"; done ;;
  screen)
    node scripts/3d-toolchain/meshopt-fixture.mjs pins
    for policy in original exact quantized; do build "$policy"; run "$policy" screen --repetitions=3; done ;;
  primary)
    selected=$2
    for round in 1 2 3 4 5; do
      if [ "$((round % 2))" -eq 1 ]; then order="original $selected"; else order="$selected original"; fi
      for policy in $order; do
        resume_trial "$policy" "ordinary-$round" --roundstart="$round"
      done
      for policy in $order; do
        resume_trial "$policy" "throttled-$round" --roundstart="$round" --latency=80 --download=1250000 --upload=312500
      done
    done ;;
  readiness)
    for policy in original exact exact-worker; do
      run "$policy" readiness --mode=diagnostic --repetitions=2
      run "$policy" readiness-cpu --mode=diagnostic --cpu=2
    done ;;
  companion)
    for policy in original "$2"; do
      run "$policy" responsiveness --mode=diagnostic --repetitions=3 || true
      run "$policy" cpu --mode=diagnostic --cpu=2 || true
      run "$policy" decoded --scenarios=D || true
      run "$policy" visual --mode=visual --motion=reduce || true
      run "$policy" portrait --mode=visual --width=390 --height=844 --dpr=2 --motion=reduce || true
    done
    build exact-cold
    run exact-cold decoder-cold ;;
esac
