import os
import re
import shutil
import zipfile

GAMES = ["2048", "crane-tower", "floppy-bird"]
SHARED_FILES = ["platform.js", "sound.js", "fx.js", "profile.js"]
OUT_DIR = "portal_exports"
ITCH_ZIP_DIR = os.path.join(OUT_DIR, "zips-for-itch")

PORTAL_SDK_TAG = '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>'

PORTAL_CSS = """
  <style id="portal-fit">
    html, body {
      height: 100%;
      margin: 0;
      padding: 6px !important;
      overflow: hidden;
    }
    .shell {
      height: 100%;
      max-height: 100%;
      gap: 6px !important;
      justify-content: space-between;
    }
    .solo-lb-wrap, .leaderboard, .player-row, .ap-lb-badge, #share-btn {
      display: none !important;
    }
    .coach-banner {
      padding: 6px 10px !important;
      font-size: 12px !important;
    }
    .arena, .stage-wrap, .board-wrap {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    #tower-canvas, #bird-canvas {
      max-height: 100% !important;
      max-width: 100% !important;
      width: auto !important;
      height: 100% !important;
      object-fit: contain;
    }
    .drop-pad {
      min-height: 50px !important;
      padding: 8px !important;
    }
    .primary-btn {
      padding: 9px 16px !important;
    }
  </style>
"""

os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(ITCH_ZIP_DIR, exist_ok=True)

for game in GAMES:
    src_dir = os.path.join("games", game)
    stage_dir = os.path.join(OUT_DIR, f"{game}-standalone")

    if not os.path.exists(src_dir):
        print(f"Skipping {game}: folder not found at {src_dir}")
        continue

    if os.path.exists(stage_dir):
        shutil.rmtree(stage_dir)
    shutil.copytree(src_dir, stage_dir)

    shared_dest = os.path.join(stage_dir, "shared")
    os.makedirs(shared_dest, exist_ok=True)
    for sf in SHARED_FILES:
        src_sf = os.path.join("shared", sf)
        if os.path.exists(src_sf):
            shutil.copy2(src_sf, os.path.join(shared_dest, sf))

    # Disable ArcadePulse username popup inside portal builds
    profile_path = os.path.join(shared_dest, "profile.js")
    if os.path.exists(profile_path):
        with open(profile_path, "r", encoding="utf-8") as f:
            prof = f.read()
        prof = prof.replace(
            "function showUsernameModal(onDone) {",
            "function showUsernameModal(onDone) { return;"
        )
        with open(profile_path, "w", encoding="utf-8") as f:
            f.write(prof)

    # Clean index.html for portal QA checks
    html_path = os.path.join(stage_dir, "index.html")
    with open(html_path, "r", encoding="utf-8") as f:
        html = f.read()

    html = html.replace("../../shared/", "./shared/")
    html = re.sub(r'<script[^>]*_vercel/insights[^>]*></script>\s*', '', html)
    html = re.sub(r'<script[^>]*leaderboard\.js[^>]*></script>\s*', '', html)
    html = re.sub(r'<link[^>]*favicon\.svg[^>]*>\s*', '', html)

    # Keep hidden #hub-link span so game.js never crashes on null
    html = re.sub(
        r'<a[^>]*id="hub-link"[^>]*>.*?</a>',
        '<span id="hub-link" style="display:none"></span>',
        html
    )

    html = html.replace("</head>", f"{PORTAL_CSS}\n</head>")
    html = html.replace(
        '<script src="./shared/platform.js"></script>',
        f'{PORTAL_SDK_TAG}\n  <script src="./shared/platform.js"></script>'
    )

    with open(html_path, "w", encoding="utf-8") as f:
        f.write(html)

    # Build ZIP separately for itch.io / sites that require ZIP uploads
    zip_path = os.path.join(ITCH_ZIP_DIR, f"{game}-itch.zip")
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for root, _, files in os.walk(stage_dir):
            for file in files:
                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, stage_dir)
                zf.write(full_path, rel_path)

    print(f"CrazyGames folder ready : {stage_dir}")
    print(f"itch.io ZIP ready       : {zip_path}\n")

print("Done!")
print("-> CrazyGames: click 'Select folder' and pick portal_exports\\<game>-standalone")
print("-> itch.io   : upload portal_exports\\zips-for-itch\\<game>-itch.zip")