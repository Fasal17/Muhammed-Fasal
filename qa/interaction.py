import sys, shutil
from playwright.sync_api import sync_playwright

base = sys.argv[1]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for js in [False, True]:
        p = b.new_page(
            java_script_enabled=js,
            has_touch=True,
            viewport={"width": 390, "height": 844},
        )
        p.route(
            "**/*",
            lambda r: r.continue_() if r.request.url.startswith(base) else r.abort(),
        )
        p.set_default_timeout(4000)
        p.goto(base)
        assert "Muhammed" in p.inner_text("h1")
        if not js:
            assert p.locator(".hero-actions a").count() == 2
            continue
        p.wait_for_selector(".star")
        for link in p.locator('a[href^="#"]').all():
            assert p.locator(link.get_attribute("href")).count() == 1
        for section in p.locator("main section").all():
            assert section.is_visible()
        with p.expect_download() as dl:
            p.locator("[download]").click()
        assert dl.value.suggested_filename == "muhammed-fasal-resume.pdf"
        p.locator(".guide").tap()
        p.wait_for_selector(".mf-actor")
        for i in range(10):
            p.touchscreen.tap(2 + i, 200)
        p.set_viewport_size(dict(width=844, height=390))
        p.locator(".star").nth(1).tap()
        p.wait_for_selector("dialog[open]")
        assert p.inner_text("#dialog-title") == "WebSafeScan"
        assert not p.locator(".mf-actor").is_visible()
        p.reload()
        p.wait_for_selector("dialog[open]")
        p.go_back()
        p.wait_for_selector("dialog[open]", state="hidden")
        p.wait_for_selector(".guide[aria-pressed=true]")
        p.locator(".guide").evaluate(
            "b=>b.scrollIntoView({behavior:'instant',block:'center'})"
        )
        p.locator(".guide").tap()
        p.wait_for_selector(".mf-actor", state="detached")
        p.set_viewport_size(dict(width=320, height=640))
        p.evaluate(
            "document.documentElement.style.fontSize='125%';document.querySelector('.project-card h3').textContent='LongTitle'.repeat(25)"
        )
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        p.click(".quick button")
        assert p.is_visible("#site-menu a")
        p.keyboard.press("Escape")
        assert not p.is_visible("#site-menu a")
        print(
            "Anchors, sections, PDF, touch, dialog history, rotation, text scaling, menu passed"
        )
