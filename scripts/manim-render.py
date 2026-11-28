#!/home/yap/tools/demo-recorder/.venv/bin/python
"""
15. Manim Technical Diagram & Formula Renderer (https://github.com/ManimCommunity/manim)
Renders mathematical formulas, signal waveforms, and algorithmic animations into
public/footage/manim_<name>.mp4 for embedding inside Remotion scenes.

Usage:
  .venv/bin/python scripts/manim-render.py --out public/footage/manim_demo.mp4
"""

import argparse
import shutil
import subprocess
import tempfile
from pathlib import Path

DEFAULT_MANIM_SCRIPT = """from manim import *
import numpy as np

class TechnicalFormulaScene(Scene):
    def construct(self):
        self.camera.background_color = "#060B14"
        axes = Axes(
            x_range=[0, 8, 1],
            y_range=[-1.5, 1.5, 0.5],
            x_length=9,
            y_length=4.2,
            axis_config={"color": "#64748B"},
        )
        curve = axes.plot(
            lambda x: np.exp(-0.45 * x) * np.cos(3.2 * x),
            color="#38BDF8",
            stroke_width=5,
        )
        target_line = DashedLine(
            axes.c2p(0, 0), axes.c2p(8, 0), color="#34D399", stroke_width=3
        )
        title = Text("CLOSED-LOOP DAMPED RESPONSE", font="Monospace", font_size=26, color="#5EEAD4")
        title.to_edge(UP, buff=0.5)

        self.play(FadeIn(title, shift=DOWN * 0.2), Create(axes), run_time=0.8)
        self.play(Create(target_line), Create(curve), run_time=1.8)
        self.wait(0.6)
"""


def main():
    parser = argparse.ArgumentParser(description="Render Manim animation into public/footage/.")
    parser.add_argument("--script", default="", help="Optional path to custom Manim .py file")
    parser.add_argument("--scene", default="TechnicalFormulaScene", help="Manim Scene class name")
    parser.add_argument("--out", default="public/footage/manim_formula.mp4", help="Output MP4 path")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    manim_bin = root / ".venv" / "bin" / "manim"
    out_path = (root / args.out).resolve() if not Path(args.out).is_absolute() else Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="manim-render-") as tmpdir:
        tmp = Path(tmpdir)
        script_file = Path(args.script).resolve() if args.script else (tmp / "scene.py")
        if not args.script:
            script_file.write_text(DEFAULT_MANIM_SCRIPT, encoding="utf-8")

        cmd = [
            str(manim_bin),
            "render",
            "-qm",
            "--fps",
            "30",
            "--format",
            "mp4",
            "--media_dir",
            str(tmp / "media"),
            str(script_file),
            args.scene,
        ]
        subprocess.run(cmd, check=True)
        mp4s = list((tmp / "media").rglob(f"{args.scene}.mp4"))
        if not mp4s:
            raise RuntimeError("Manim did not produce expected MP4 output")

        # Re-encode with -g 15 for fast Remotion OffthreadVideo seeking
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-loglevel",
                "error",
                "-i",
                str(mp4s[0]),
                "-g",
                "15",
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                str(out_path),
            ],
            check=True,
        )
        print(f"  ✓ [manim] Rendered {args.scene} -> {out_path}")


if __name__ == "__main__":
    main()
