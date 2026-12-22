import os
import subprocess
import imageio_ffmpeg

ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()

jobs = [
    ("landscape_raw.mp4", "crane_landscape_1920x1080.mp4", 1920, 1080),
    ("portrait_raw.mp4",  "crane_portrait_1080x1620.mp4",  1080, 1620),
]

for src, dst, w, h in jobs:
    if not os.path.exists(src):
        print(f"Skipping {src} (file not found)")
        continue

    # Fits full gameplay cleanly inside WxH with a sleek blurred backdrop (zero cropping)
    vf = (
        f"split[bg][fg];"
        f"[bg]scale={w}:{h}:force_original_aspect_ratio=increase,"
        f"crop={w}:{h},boxblur=24:6[bg];"
        f"[fg]scale={w}:{h}:force_original_aspect_ratio=decrease[fg];"
        f"[bg][fg]overlay=(W-w)/2:(H-h)/2,fps=30,format=yuv420p"
    )

    cmd = [
        ffmpeg, "-y",
        "-i", src,
        "-vf", vf,
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "22",
        "-movflags", "+faststart",
        "-c:a", "aac",
        dst
    ]

    print(f"Converting {src} -> {dst} ({w}x{h})...")
    subprocess.run(cmd, check=True)
    print(f"Saved: {dst}\n")

print("Done! Upload crane_landscape_1920x1080.mp4 and crane_portrait_1080x1620.mp4 to CrazyGames.")