from playwright.sync_api import sync_playwright
from pathlib import Path
import sys, shutil

with sync_playwright() as pw:
    base = sys.argv[1]
    b = pw.chromium.launch(executable_path=shutil.which("chromium"))
    p = b.new_page(reduced_motion="reduce")
    p.set_default_timeout(3500)
    p.route(
        "**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort()
    )
    p.on("pageerror", lambda e: print("ERROR", str(e)))
    for url in ["", "lab.html", "game.html"]:
        p.goto(base + url)
        if not url:
            p.wait_for_selector(".star")
        for w in [320, 360, 390, 430, 768, 1024, 1440, 844]:
            p.set_viewport_size(dict(width=w, height=390 if w == 844 else 844))
            p.wait_for_timeout(100)
            overflow = p.evaluate("document.documentElement.scrollWidth-innerWidth")
            print(url, w, overflow)
            assert overflow == 0, (url, w, overflow)
        if not url:
            p.locator(".guide").click()
            p.wait_for_selector(".mf-actor")
            p.locator(".guide").click()
            p.locator(".star").first.focus()
            p.keyboard.press("Enter")
            p.wait_for_selector("dialog[open]")
            p.keyboard.press("Escape")
            p.wait_for_timeout(250)
            assert p.locator(".star").first.evaluate("b=>document.activeElement===b")
            p.locator(".theme-toggle").click()
            for theme in range(2):
                if Path("/tmp/qa/node_modules/axe-core/axe.min.js").exists():
                    p.add_script_tag(path="/tmp/qa/node_modules/axe-core/axe.min.js")
                    p.wait_for_timeout(500)
                    issues = p.evaluate(
                        "async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.length,v.nodes[0].target])"
                    )
                    print("axe", p.locator("html").get_attribute("data-theme"), issues)
                    assert not issues, issues
                p.locator(".theme-toggle").click()
            p.evaluate(
                "PortfolioRenderer.render(PortfolioContent);PortfolioRenderer.render(PortfolioContent)"
            )
            assert p.locator(".project-card").count() == 6
        if url == "lab.html":
            p.click("#block")
            assert "allowed" in p.inner_text("#cookie")
            p.select_option("#role", index=2)
            assert "Invoices" in p.inner_text("#summary")
            p.click("summary")
            p.fill("form input", "invalid")
            p.press("form input", "Enter")
            assert "Unknown" in p.inner_text("#answer")
        if url == "game.html":
            p.evaluate("localStorage.setItem('bestScoreV2','12')")
            p.reload()
            p.click("#start-quiz-btn")
            for i in range(60):
                if p.is_visible("#result-section"):
                    break
                p.locator("#answer-buttons button").first.click()
                p.click("#next-btn")
            assert (
                p.is_visible("#result-section")
                and int(p.evaluate("localStorage.bestScoreV2")) >= 12
            )
            print("quiz", i)
    p.route("**/content/profile.json*", lambda r: r.abort())
    p.add_init_script(
        "Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})"
    )
    p.goto(base)
    p.wait_for_selector(".star")
    assert "Muhammed" in p.inner_text("h1")
