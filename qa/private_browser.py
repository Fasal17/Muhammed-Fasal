"""Temporary database, loopback service, real MFA, no external access."""

import shutil, os, tempfile, secrets, sys, subprocess, time
from pathlib import Path
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as tmp:
    os.environ.update(
        MF_DB=tmp + "/isolated.sqlite3",
        DJANGO_SECRET_KEY=secrets.token_hex(40),
        DJANGO_SETTINGS_MODULE="center.settings",
        OWNER="qa",
        PRODUCTION="0",
        CONTACT="1",
        ANALYTICS="1",
        PUBLIC_ORIGIN="http://127.0.0.1:8104",
    )
    sys.path.insert(0, str(Path("private").resolve()))
    import django

    django.setup()
    from django.core.management import call_command
    from django.contrib.auth import get_user_model
    from django_otp.plugins.otp_totp.models import TOTPDevice
    from django_otp.oath import totp

    call_command("migrate", verbosity=0)
    password = secrets.token_urlsafe()
    user = get_user_model().objects.create_superuser("qa", password=password)
    device = TOTPDevice.objects.create(user=user)
    server = subprocess.Popen(
        [
            sys.executable,
            "private/manage.py",
            "runserver",
            "127.0.0.1:8121",
            "--noreload",
        ]
    )
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b = pw.chromium.launch(
                executable_path=shutil.which("chromium"),
                args=["--enable-unsafe-swiftshader"],
            )
            p = b.new_page()
            p.set_default_timeout(4000)
            p.route(
                "**/*",
                lambda r: (
                    r.continue_()
                    if r.request.url.startswith("http://127.0.0.1:")
                    else r.abort()
                ),
            )
            if os.getenv("TEST_SIGNALS"):
                p.goto("http://127.0.0.1:8104/")
                p.click("#contact-content summary")
                p.fill("[name=email]", "qa@example.org")
                p.fill("[name=message]", "Isolated contact check")
                p.click("#contact-content form button")
                p.wait_for_selector("text=Inquiry saved.")
                p.click("text=Share anonymous")
                p.wait_for_timeout(300)
                with p.expect_response("**/receive/events/") as response:
                    p.locator(".star").first.click()
                assert response.value.ok
                p.keyboard.press("Escape")
                p.wait_for_function(
                    "!location.search && !document.querySelector('dialog[open]')"
                )
            p.goto("http://127.0.0.1:8121/")
            assert (
                "text/javascript"
                not in p.request.get(
                    "http://127.0.0.1:8121/Character/assets/figure.js"
                ).headers["content-type"]
            )
            p.fill("[name=password]", password)
            p.fill("[name=otp]", str(totp(device.bin_key)).zfill(6))
            p.click("button")
            p.wait_for_selector("nav")
            if not os.getenv("TEST_SIGNALS"):
                p.click('nav a[href="/Character/"]')
                p.wait_for_function(
                    "document.querySelector('#clip').length===6", timeout=12000
                )
                p.select_option("#face", "excited")
                p.select_option("#clip", "Dance")
                p.click("#play")
                p.wait_for_timeout(400)
                p.screenshot(path="docs/character/center.png")
                p.click("#device")
                p.wait_for_function(
                    "document.querySelector('#preview.mobile canvas').width>0"
                )
                p.fill("#field-name", "QA Guide")
                p.click("button[value=save]")
                p.wait_for_selector("text=PRIVATE REVISION 1")
                assert (
                    p.request.get(
                        "http://127.0.0.1:8121/Character/?export=settings"
                    ).json()["name"]
                    == "QA Guide"
                )
                p.set_viewport_size(dict(width=320, height=740))
                assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
                p.click('a[href="/"]')
            p.click('nav a[href="/Edit/"]')
            p.fill("textarea", "Private QA proposal")
            p.click("button[value=save]")
            p.wait_for_selector("[value=discard]")
            for w in [320, 360, 390, 430, 768, 1024, 1440]:
                p.set_viewport_size(dict(width=w, height=844))
                assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), w
            p.click("[value=logout]")
            p.wait_for_selector("[name=otp]")
        if os.getenv("TEST_SIGNALS"):
            from center.models import Metric, Inquiry

            assert Inquiry.objects.filter(email="qa@example.org").count() == 1
            assert Metric.objects.filter(event="submission", count=1).exists()
            assert Metric.objects.filter(event="project/hospital", count=1).exists()
            print("Inquiry and opted-in project open persisted once")
    finally:
        server.terminate()
        server.wait()
