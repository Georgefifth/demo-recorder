#!/usr/bin/env bash
set -euo pipefail

# demo-recorder — One-Command Full-Stack Installer
# Installs Node packages (Remotion, Three.js, GSAP, Motion, Playwright),
# Python environment (edge-tts, librosa, whisperx, manim), and Agent Skills.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

echo "=== [1/5] Checking System Prerequisites (Node.js, Python3, FFmpeg) ==="
node -v
python3 --version
if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "  ! ffmpeg not found. Install via: sudo apt-get update && sudo apt-get install -y ffmpeg"
fi

echo "=== [2/5] Installing Node.js Packages (Remotion, Playwright, Three.js, GSAP, Motion, Lottie) ==="
npm install --legacy-peer-deps

echo "=== [3/5] Installing Playwright Chromium Headless Browser ==="
npx playwright install chromium

echo "=== [4/5] Setting up Python Environment (edge-tts, librosa, soundfile, faster-whisper, whisperx) ==="
if command -v uv >/dev/null 2>&1; then
  uv venv --python python3 --system-site-packages .venv
  uv pip install --python .venv/bin/python edge-tts librosa soundfile faster-whisper whisperx || true
else
  python3 -m venv --system-site-packages .venv
  .venv/bin/pip install --upgrade pip
  .venv/bin/pip install edge-tts librosa soundfile faster-whisper whisperx || true
fi

# Ensure edge-tts is available on PATH
if ! command -v edge-tts >/dev/null 2>&1 && [ -x "$ROOT_DIR/.venv/bin/edge-tts" ]; then
  mkdir -p "$HOME/.local/bin"
  ln -sf "$ROOT_DIR/.venv/bin/edge-tts" "$HOME/.local/bin/edge-tts"
fi

echo "=== [5/5] Installing Agent Skills (demo-recorder, remotion-dev/skills, motion-design, hairline, anatomy) ==="
mkdir -p "$HOME/.config/opencode/skills/demo-recorder" "$HOME/.agents/skills/demo-recorder"
cp -f "$ROOT_DIR/skills/demo-recorder/SKILL.md" "$HOME/.config/opencode/skills/demo-recorder/SKILL.md"
cp -f "$ROOT_DIR/skills/demo-recorder/SKILL.md" "$HOME/.agents/skills/demo-recorder/SKILL.md"

npx -y skills@latest add remotion-dev/skills -g -y || true
npx -y skills@latest add LottieFiles/motion-design-skill -g -y || true
npx -y skills@latest add lucasmarkes/hairline -g -y || true
npx -y skills@latest add wheresryan22/anatomy -g -y || true
npx -y skills@latest add annnguyentt/anatomy-reveal-skill -g -y || true

echo ""
echo "✓ demo-recorder setup complete!"
echo "  - Validate storyboard: npm run validate"
echo "  - Render sample video: npm run render"
echo "  - Run smoke tests:     npm run smoke"
