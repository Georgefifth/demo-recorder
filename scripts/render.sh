#!/usr/bin/env bash
set -euo pipefail

# Technical Presentation Render Pipeline (Stage 7)
# Usage:
#   ./scripts/render.sh                                    # Full presentation -> output/final/presentation.mp4
#   ./scripts/render.sh --scene=exploded_view              # Single-scene preview -> output/preview/exploded_view.mp4
#   ./scripts/render.sh --storyboard=planning/storyboard.json --out=output/final/demo.mp4

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

STORYBOARD="planning/storyboard.json"
SCENE_ID=""
OUT_FILE=""
SKIP_VOICE=0

for arg in "$@"; do
  case "$arg" in
    --storyboard=*) STORYBOARD="${arg#*=}" ;;
    --scene=*)      SCENE_ID="${arg#*=}" ;;
    --out=*)        OUT_FILE="${arg#*=}" ;;
    --skip-voice)   SKIP_VOICE=1 ;;
  esac
done

echo "=== [1/4] Validating Facts, Storyboard & Assets ==="
npx tsx scripts/validate-facts.ts "--storyboard=$STORYBOARD"

if [ "$SKIP_VOICE" -eq 0 ]; then
  echo "=== [2/4] Generating Voice & Synchronized Captions ==="
  python3 scripts/generate-voice.py --storyboard "$STORYBOARD"
  python3 scripts/generate-captions.py --storyboard "$STORYBOARD"
fi

mkdir -p output/preview output/final

PROPS_FILE="$(mktemp /tmp/remotion-props-XXXXXX.json)"
trap 'rm -f "$PROPS_FILE"' EXIT

node -e '
  const fs = require("fs");
  const sb = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  const sceneId = process.argv[2] || undefined;
  fs.writeFileSync(process.argv[3], JSON.stringify({ storyboard: sb, targetSceneId: sceneId }));
' "$STORYBOARD" "$SCENE_ID" "$PROPS_FILE"

if [ -n "$SCENE_ID" ]; then
  TARGET_OUT="${OUT_FILE:-output/preview/${SCENE_ID}.mp4}"
  echo "=== [3/4] Rendering Scene Preview '$SCENE_ID' -> $TARGET_OUT ==="
else
  TARGET_OUT="${OUT_FILE:-output/final/presentation.mp4}"
  echo "=== [3/4] Rendering Full Technical Presentation -> $TARGET_OUT ==="
fi

npx remotion render src/index.ts TechnicalPresentation "$TARGET_OUT" \
  --props="$PROPS_FILE" \
  --codec=h264 \
  --pixel-format=yuv420p \
  --concurrency=4 \
  --log=error

echo "=== [4/4] Verifying Render Output ==="
ffprobe -v error -show_entries format=duration,size \
  -show_entries stream=codec_name,width,height,r_frame_rate \
  -of default=noprint_wrappers=1 "$TARGET_OUT"
echo "✓ Render complete: $TARGET_OUT"
