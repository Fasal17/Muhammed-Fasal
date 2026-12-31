from playwright.sync_api import sync_playwright
import sys, shutil, subprocess, tempfile

base = sys.argv[1]
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    b = pw.chromium.launch(executable_path=shutil.which("chromium"))
    p = b.new_page(viewport=dict(width=780, height=320))
    p.goto(base)
    states = [
        "idle",
        "blink",
        "wave",
        "walk",
        "point left",
        "point right",
        "curious",
        "thoughtful",
        "happy",
        "celebrate",
    ]
    p.set_content(
        '<body style="background:#070d1a;display:grid;grid-template-columns:repeat(5,1fr);color:#58e0b2;font:15px monospace;text-align:center">'
        + "".join(
            f'<div><img style="width:90px;transform:scaleX({-1 if "left" in s else 1})" src="{base}assets/experience/mini.svg#{s.split()[0]}"><p>{s}</p></div>'
            for s in states
        )
    )
    p.screenshot(path="docs/evidence/poses.png")
    p.set_viewport_size(dict(width=1440, height=960))
    p.goto(base)
    p.wait_for_selector(".guide")
    p.click(".guide")
    p.wait_for_selector(".dock img")
    for i in range(32):
        if i == 16:
            p.click(".theme-toggle")
        if i == 23:
            p.click(".guide")
        p.locator(".dock").screenshot(path=f"{tmp}/{i:02}.png")
        p.wait_for_timeout(40)
    subprocess.run(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-framerate",
            "10",
            "-i",
            tmp + "/%02d.png",
            "docs/evidence/mini.gif",
        ],
        check=True,
    )
