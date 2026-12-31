"""Exercise raw dynamic loading without hosting the checkout."""

from playwright.sync_api import sync_playwright
import shutil, sys

base = sys.argv[1]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for fail_backup in [False, True]:
        p = b.new_page()

        def serve(route):
            url = route.request.url
            if url == base:
                return route.fulfill(path="index.html", content_type="text/html")
            if (
                not url.startswith(base)
                or "/content/about.json" in url
                or (fail_backup and url.endswith("/fallback.json"))
            ):
                return route.abort()
            route.continue_()

        p.route("**/*", serve)
        p.goto(base)
        p.wait_for_selector(".content-ready")
        assert p.locator(".project-card").count() == 6
        assert p.get_by_text("Some content unavailable · Retry").count() == int(
            fail_backup
        )
        if not fail_backup:
            assert p.locator("#about h2").inner_text()
        p.click(".theme-toggle")
        p.close()
    print("Dynamic loading with partial failure, fallback and retry passed")
