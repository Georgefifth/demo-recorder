#!/usr/bin/env python3
"""
07. Blender Headless 3D Turntable & Exploded Assembly Renderer
Uses /home/yap/.local/bin/blender (Blender 4.2 LTS) in background mode (-b) to render
3D mechanical assemblies, exploded views, or GLB/OBJ/STL models into public/footage/.

Usage:
  python3 scripts/blender-render.py --out public/footage/blender_exploded.mp4 --frames 60
"""

import argparse
import subprocess
import tempfile
from pathlib import Path

BLENDER_PYTHON_SCRIPT = """import bpy
import math
import sys

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out_dir = argv[0] if len(argv) > 0 else "/tmp/blender_frames"
total_frames = int(argv[1]) if len(argv) > 1 else 45

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.frame_start = 1
scene.frame_end = total_frames
scene.render.fps = 30
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = out_dir + "/frame_"

# Use EEVEE Next / Workbench for fast headless rendering without GPU display requirement
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'OBJECT'
scene.world = bpy.data.worlds.new("World")
scene.world.color = (0.025, 0.045, 0.085)

# Create 4-layer mechanical assembly stack that explodes and rotates
colors = [
    (0.22, 0.74, 0.97, 1.0),
    (0.37, 0.92, 0.83, 1.0),
    (0.83, 0.68, 0.21, 1.0),
    (0.45, 0.52, 0.64, 1.0),
]

parts = []
for i in range(4):
    if i in (0, 3):
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1.35 - i * 0.1, depth=0.32)
    else:
        bpy.ops.mesh.primitive_cube_add(size=1.9)
        bpy.context.active_object.scale = (1.1, 1.1, 0.22)
    obj = bpy.context.active_object
    obj.name = f"Layer_{i+1}"
    obj.color = colors[i]
    parts.append(obj)

# Animate explosion + turntable rotation across frames
root = bpy.data.objects.new("RigRoot", None)
scene.collection.objects.link(root)
for p in parts:
    p.parent = root

for f in range(1, total_frames + 1):
    scene.frame_set(f)
    t = (f - 1) / max(1, total_frames - 1)
    explode = math.sin(t * math.pi) * 0.85
    for idx, p in enumerate(parts):
        base_z = (1.5 - idx) * (0.38 + explode)
        p.location = (0, 0, base_z)
        p.keyframe_insert(data_path="location", index=-1)
    root.rotation_euler = (0.35, 0.0, t * math.pi * 1.2)
    root.keyframe_insert(data_path="rotation_euler", index=-1)

# Camera
cam_data = bpy.data.cameras.new("Camera")
cam = bpy.data.objects.new("Camera", cam_data)
scene.collection.objects.link(cam)
cam.location = (0.0, -6.2, 2.4)
cam.rotation_euler = (1.22, 0.0, 0.0)
scene.camera = cam

bpy.ops.render.render(animation=True)
"""


def main():
    parser = argparse.ArgumentParser(description="Render 3D exploded assembly via headless Blender.")
    parser.add_argument("--frames", type=int, default=45, help="Number of frames to render")
    parser.add_argument("--out", default="public/footage/blender_exploded.mp4", help="Output MP4 path")
    args = parser.parse_args()

    blender_bin = "/home/yap/.local/bin/blender"
    out_path = Path(args.out).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="blender-render-") as tmpdir:
        tmp = Path(tmpdir)
        py_file = tmp / "render_job.py"
        py_file.write_text(BLENDER_PYTHON_SCRIPT, encoding="utf-8")

        subprocess.run(
            [
                blender_bin,
                "-b",
                "-noaudio",
                "-P",
                str(py_file),
                "--",
                str(tmp),
                str(args.frames),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-loglevel",
                "error",
                "-framerate",
                "30",
                "-i",
                str(tmp / "frame_%04d.png"),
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
        print(f"  ✓ [blender] Rendered {args.frames} 3D frames -> {out_path}")


if __name__ == "__main__":
    main()
