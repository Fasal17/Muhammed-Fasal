"""Use only a local staging artifact. CDP mode uses an attached Android browser's real viewport."""

import argparse
import shutil
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("engine", choices=["chromium", "firefox", "webkit", "android"])
options = parser.parse_args()
base = "http://127.0.0.1:8103/"
with sync_playwright() as pw:
    if options.engine == "android":
        browser = pw.chromium.connect_over_cdp("http://127.0.0.1:9311", timeout=10000)
        page = browser.contexts[0].new_page()
    else:
        kwargs = (
            {"executable_path": shutil.which("chromium")}
            if options.engine == "chromium"
            else {}
        )
        browser = getattr(pw, options.engine).launch(**kwargs)
        page = browser.new_page(
            viewport={"width": 390, "height": 844},
            has_touch=True,
            reduced_motion="reduce",
        )
    try:
        page.set_default_timeout(8000)
        page.route(
            "**/*",
            lambda r: r.continue_() if r.request.url.startswith(base) else r.abort(),
        )
        page.goto(base)
        page.wait_for_selector(".star")
        # Gecko can report zero maxTouchPoints under Playwright emulation.
        # Check the trusted event delivered to the page instead of inferring it.
        page.evaluate("""() => {
          window.qaInput = new Set()
          for (const event of ['touchstart', 'pointerdown', 'mousedown'])
            addEventListener(event, e => {
              if (e.isTrusted) qaInput.add(e.pointerType || event)
            }, {capture:true, once:true})
        }""")
        print(
            options.engine, browser.version, page.evaluate("[innerWidth,innerHeight]")
        )
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.locator(".quick button").tap()
        page.wait_for_selector("#site-menu.open")
        received = page.evaluate("Array.from(qaInput)")
        print("Input events", received)
        if not {"touchstart", "touch"}.intersection(received):
            assert options.engine == "firefox" and {"mouse", "mousedown"}.intersection(
                received
            )
            print("Firefox delivered a pointer only. No touch coverage claimed.")
        page.locator(".menu-toggle").tap()
        page.locator(".star").nth(1).tap()
        page.wait_for_selector("#project-dialog[open]")
        assert page.inner_text("#dialog-title") == "WebSafeScan"
        page.locator("#project-dialog .dialog-close").tap()
        page.wait_for_selector("#project-dialog[open]", state="hidden")
        page.wait_for_function("!location.search")
        page.locator(".guide").tap()
        page.wait_for_selector(".mf-actor")
        assert page.locator("header .guide").count() == 1
        assert page.locator(".effects,.mf-tools").count() == 0
        page.locator(".mf-actor").press("Enter")
        page.wait_for_selector(".mf-panel")
        page.locator(".mf-panel [data-do=hide]").tap()
        page.wait_for_selector(".mf-actor", state="detached")
        page.locator('.quick a[href="lab.html"]').tap()
        page.wait_for_selector("#block")
        page.locator("#block").tap()
        assert "Weather city → allowed" in page.inner_text("#cookie")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        print("Menu, case, close, lab and privacy interaction passed")
    finally:
        page.close()
