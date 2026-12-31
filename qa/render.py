from playwright.sync_api import sync_playwright
from pathlib import Path
import json, sys, shutil

base, phase = sys.argv[1:]
out = Path("docs/evidence")
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for w, h in [(1440, 960), (390, 844)]:
        p = b.new_page(viewport=dict(width=w, height=h), reduced_motion="reduce")
        p.route(
            "**/*",
            lambda r: r.continue_() if r.request.url.startswith(base) else r.abort(),
        )
        p.goto(base)
        p.wait_for_selector(".content-ready")
        p.wait_for_timeout(500)
        p.screenshot(path=out / f"{phase}-{w}.png")
        if w != 1440:
            continue

        def capture(selector):
            return p.locator(
                selector
            ).evaluate("""e=>{
    const c=e.cloneNode(true); c.querySelectorAll('[data-new],script,style').forEach(n=>n.remove());
    return [c.textContent.trim(), [...c.querySelectorAll('a,button,img,meta,link,section,h1,h2,h3')].map(n=>[n.tagName,n.textContent,...['id','aria-label','href','src','download','alt','content','title','hidden'].map(a=>n.getAttribute(a)?.replace(location.origin,'')??null)])]}""")

        data = [capture("html")]
        if phase != "before":
            # The only approved accessible-name addition is the visible monogram.
            assert (
                p.locator(".brand").get_attribute("aria-label")
                == "MF — Muhammed Fasal, home"
            )
        for el in p.locator(".project-card .case-study,.certificate").all():
            el.click()
            p.wait_for_selector("dialog[open]")
            data.append(capture("dialog[open]"))
            p.keyboard.press("Escape")
            p.wait_for_timeout(150)
        for f in p.locator(".filter").all():
            f.click()
            data.append(p.locator(".project-card:visible h3").all_text_contents())
        for url in p.locator("img[src],a[download]").evaluate_all(
            "els=>els.map(n=>n.src||n.href).filter(Boolean)"
        ):
            if url.startswith(base):
                assert p.request.get(url).ok, url
        p.goto(base + "game.html")
        data.append(capture("body"))
        file = Path("/tmp/render.json")
        if phase == "before":
            file.write_text(json.dumps(data))
        else:
            expected = json.loads(file.read_text())
            brands = [row for row in expected[0][1] if row[:2] == ["A", "MF"]]
            assert len(brands) == 1 and brands[0][3] == "Muhammed Fasal, home"
            brands[0][3] = "MF — " + brands[0][3]
            for i, (x, y) in enumerate(zip(expected, data, strict=True)):
                assert x == y, (i, str(x)[:100], str(y)[:100])
        print(phase, len(data), "snapshots")
