"""Publish only original website paths and explicit additions to a fresh directory."""

from pathlib import Path
import os, re
import hashlib, subprocess, sys, json, shutil


sys.path.insert(0, str(Path("private").resolve()))
from center.character_config import read_config

read_config()


def git(*args):
    return subprocess.check_output(["git", *args])


def digest(data):
    return hashlib.sha256(data).hexdigest()


if not __debug__:
    raise RuntimeError("Verification requires Python assertions")
base = sys.argv[1]
out = Path(sys.argv[2])
expected = {
    name: h
    for h, name in (
        l.split("  ", 1) for l in Path("qa/base.sha").read_text().splitlines()
    )
}
assert set(expected) == set(
    git("ls-tree", "-r", "--name-only", base).decode().splitlines()
)
code = {
    "assets/js/" + n + ".js"
    for n in ["content-loader", "content-renderer", "portfolio"]
}
html = {"index.html", "game.html"}
new = (
    {
        "assets/experience/" + n
        for n in "sky.css orbit.js mini.js mini.svg lab.js signals.js".split()
    }
    | {"lab.html"}
    | {
        "assets/character/" + n
        for n in "mini-fasal.glb mini-fasal-low.glb three.js motion.js companion.js companion.css preferences.js place.js figure.js menu.js guide.js settings.json thoughts.json".split()
    }
)
public = {
    n for n in expected if not n.startswith(("docs/", "scripts/")) and n != "README.md"
} | new


def verify(name, data):
    if name in code:
        return
    if name in html:
        import re

        data = re.sub(b"<(?:script|link) data-new [^>]*>(?:</script>)?", b"", data)
        data = data.replace(
            b"try{document.documentElement.dataset.theme=localStorage.getItem('mf-theme')||'dark';}catch{document.documentElement.dataset.theme='dark'}",
            b"document.documentElement.dataset.theme=localStorage.getItem('mf-theme')||'dark';",
        )
    assert digest(data) == expected[name], name


for n, h in expected.items():
    assert digest(git("show", base + ":" + n)) == h, n
    assert not Path(n).is_symlink() and Path(n).is_file(), n
    verify(n, Path(n).read_bytes())
    verify(n, git("show", ":" + n))
for n in (
    set(
        git("ls-files", "--cached", "--others", "--exclude-standard")
        .decode()
        .splitlines()
    )
    - expected.keys()
    - new
):
    assert (
        n.startswith(
            ("qa/", "tools/character/", "private/", ".github/workflows/", "docs/")
        )
        or n == ".gitignore"
    ), n
out.mkdir(parents=True)
for n in public:
    assert Path(n).resolve() == Path(n).absolute(), n
    p = out / n
    p.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(n, p)
    if n in expected:
        verify(n, p.read_bytes())
(out / "fallback.json").write_text(
    json.dumps(
        {
            p.stem: json.loads(p.read_text())
            for p in sorted((out / "content").glob("*.json"))
        }
    )
)
path = out / "index.html"
snapshot = (out / "fallback.json").read_text()
profile = json.loads(snapshot)["profile"]["profileImage"].removeprefix(
    "/Muhammed-Fasal/"
)
assert profile in expected and re.fullmatch(r"[a-zA-Z0-9./_-]+", profile)
# The original img remains the no-source fallback.
image = re.search(r'<img id="hero-image" [^>]+>', path.read_text())[0]
picture = f'<picture data-original><source srcset="{profile}">' + image + "</picture>"
inline = (
    '<script data-new type="application/json" id="published">'
    + snapshot.replace("<", r"\u003c")
    + "</script>"
)
# A branch served directly by Pages can receive CMS updates independently
# of this builder. Keep the prerender, but read the published JSON at runtime.
if os.getenv("LIVE_CONTENT") == "1":
    inline = ""
path.write_text(
    path.read_text().replace(image, picture).replace("</head>", inline + "</head>")
)


def artifact():
    html = path.read_text().replace(picture, image)
    return (html.replace(inline, "") if inline else html).encode()


verify("index.html", artifact())
station = os.getenv("STATION")
if station:
    assert re.fullmatch(
        r"https://[a-zA-Z0-9.-]+|http://127[.]0[.]0[.]1:[0-9]+", station
    )
    flags = ""
    if os.getenv("CONTACT") == "1":
        flags += ' data-contact="yes"'
    if os.getenv("ANALYTICS") == "1":
        flags += ' data-analytics="yes"'
        vendor = Path(os.environ["VITALS_DIR"])
        for src, target in [
            ("dist/web-vitals.js", "vitals.js"),
            ("LICENSE", "LICENSE-vitals"),
        ]:
            shutil.copyfile(vendor / src, out / "assets/experience" / target)
    meta = f'<meta data-new name="station" content="{station}"{flags}>'
    path = out / "index.html"
    path.write_text(path.read_text().replace("</head>", meta + "</head>"))
    verify("index.html", artifact().replace(meta.encode(), b""))

# Pre-render the first viewport with the same renderer used at runtime.
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page()
    page.route("**/*", lambda route: route.abort())
    page.set_content('<div id="hero-content"></div><div class="nav-links"></div>')
    for script in ["asset-utils", "content-renderer"]:
        page.add_script_tag(path="assets/js/" + script + ".js")
    page.evaluate(
        "data=>{window.PortfolioContent=data;PortfolioRenderer.render(data)}",
        json.loads(snapshot),
    )
    hero = page.inner_html("#hero-content")
    links = page.inner_html(".nav-links")
    browser.close()
loading = re.search(
    '<div class="hero-content" id="hero-content">(.*?)</div>', path.read_text()
)[1]
ready = "<template data-new>" + loading + "</template>" + hero
nav = '<div class="nav-links" id="site-menu">'
path.write_text(
    path.read_text()
    .replace(loading, ready)
    .replace(nav, nav + links)
    .replace('<html lang="en"', '<html class="galaxy" lang="en"')
)
restored = (
    artifact()
    .decode()
    .replace(ready, loading)
    .replace(nav + links, nav)
    .replace('<html class="galaxy" lang="en"', '<html lang="en"')
)
verify("index.html", restored.replace(meta if station else "", "").encode())

files = {str(p.relative_to(out)) for p in out.rglob("*") if p.is_file()}
extras = {"fallback.json"}
if station and os.getenv("ANALYTICS") == "1":
    extras.update(["assets/experience/vitals.js", "assets/experience/LICENSE-vitals"])
assert files == public | extras
print(len(expected), "original paths checked,", len(files), "public files")
