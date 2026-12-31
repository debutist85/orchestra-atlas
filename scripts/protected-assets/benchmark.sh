#!/bin/sh
set -eu
out=reports/3d/publication/experiment-5.5-protected-delivery
atlas=reports/3d/studio/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br
origin=http://127.0.0.1:4176
mkdir -p "$out"

build() {
  for variant in a b c; do
    VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false VITE_ASSET_DELIVERY_VARIANT="$variant" VITE_ASSET_DELIVERY_ORIGIN="$origin" \
      npm run build -- --mode asset-delivery-benchmark --manifest --outDir "/tmp/atlas-protected-$variant" > "$out/build-$variant.log" 2>&1
  done
}

run_trial() (
  variant=$1
  label=$2
  shift 2
  ATLAS_ASSET_DELIVERY="$variant" ATLAS_ASSET_DELIVERY_MANIFEST="$out/envelope-$label.json" ATLAS_STARTUP_AUDIO=silent-http \
    node scripts/studio-environment/preview-brotli.mjs "/tmp/atlas-protected-$variant" "$atlas" 128 > "$out/preview-$variant-$label.log" 2>&1 &
  server=$!
  trap 'kill "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true' EXIT
  for attempt in 1 2 3 4 5; do
    if curl -fsS -o /dev/null "$origin" 2>/dev/null; then break; fi
    sleep 1
  done
  node tests/composition-browser.mjs --model-performance --url="$origin" --renderer=hardware --build=production \
    --targets=brass/horn --width=1200 --height=800 --dpr=1 --playback=paused --order=round \
    --visual=off --timeout=30000 --lifecycle=on --startup=entry --sharedready=on --scenarios=A \
    --environment=offline --disposal=on --mode=diagnostic --output="$out/$variant-$label" "$@" > "$out/$variant-$label.log" 2>&1
)

case "$1" in
  build) build ;;
  timing)
    for round in 1 2 3; do
      case "$round" in
        1) order="a b c" ;; 2) order="b c a" ;; 3) order="c a b" ;;
      esac
      for variant in $order; do
        run_trial "$variant" "ordinary-$round" --roundstart="$round" || true
        run_trial "$variant" "throttled-$round" --roundstart="$round" --latency=80 --download=1250000 --upload=312500 || true
      done
    done ;;
  reuse) for variant in a b c; do run_trial "$variant" reuse --mode=timing --scenarios=D || true; done ;;
  warm) run_trial a warm --mode=timing --scenarios=C ;;
  *) exit 2 ;;
esac
