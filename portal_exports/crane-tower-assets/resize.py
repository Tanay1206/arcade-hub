from PIL import Image, ImageOps

targets = [
    ("landscape_raw.png", "crane_landscape_1920x1080.png", (1920, 1080)),
    ("portrait_raw.png",  "crane_portrait_800x1200.png",   (800, 1200)),
    ("square_raw.png",    "crane_square_800x800.png",      (800, 800)),
]

for src, dst, size in targets:
    img = Image.open(src).convert("RGB")
    fitted = ImageOps.fit(img, size, method=Image.Resampling.LANCZOS)
    fitted.save(dst, quality=95)
    print(f"Saved {dst} -> {fitted.size}")