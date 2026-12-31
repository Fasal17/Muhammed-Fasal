"""Run against a staged public artifact, with no requests to third parties."""

import json
from math import pi, isclose
from pathlib import Path
import shutil
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1]
screens = "--record" in sys.argv
evidence = Path("docs/character")
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--enable-unsafe-swiftshader"]
    )

    def page(width=1440, height=960, **opts):
        p = browser.new_page(viewport=dict(width=width, height=height), **opts)
        p.set_default_timeout(8000)
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.route(
            "**/*",
            lambda r: r.continue_() if r.request.url.startswith(base) else r.abort(),
        )
        p.goto(base)
        p.wait_for_selector(".star")
        assert not p.evaluate(
            "performance.getEntriesByType('resource').some(r=>r.name.includes('/character/'))"
        )
        return p

    def enable(p):
        assert p.evaluate("MiniFasal.show()")
        p.wait_for_function("MiniFasal.stats().frames>0")
        p.wait_for_timeout(180)

    def stats():
        return p.evaluate("MiniFasal.stats()")

    def wait(action):
        p.wait_for_function("s=>MiniFasal.stats().state===s", arg=action)

    def shot(file):
        if screens:
            p.screenshot(path=evidence / (file + ".png"))

    def axe():
        path = Path("/tmp/qa/node_modules/axe-core/axe.min.js")
        if path.exists():
            p.add_script_tag(path=str(path))
            issues = p.evaluate(
                """async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])"""
            )
            assert not issues, issues

    p = page()
    cdp = p.context.new_cdp_session(p)

    def heap():
        cdp.send("HeapProfiler.collectGarbage")
        return round(cdp.send("Runtime.getHeapUsage")["usedSize"] / 1e6, 2)

    memory = [heap()]
    enable(p)
    assert stats()["triangles"] == 28344
    print("Desktop", stats())
    shot("desktop")
    p.mouse.move(1100, 600)
    for api in [
        "setEmotion('invalid')",
        "setQuality('ultra')",
        "lookAt(NaN,0)",
        "playAnimation('__proto__')",
        "setOutfit('invalid')",
        "pointAt(null)",
        "say({})",
    ]:
        assert p.evaluate("MiniFasal." + api) is False, api
    for action, y in [("walk", 725), ("run", 492)]:
        assert p.evaluate(f"MiniFasal.{action}To(20,{y})"), stats()
        wait(action)
        p.wait_for_function("MiniFasal.stats().state.startsWith('point')")
    actor = p.locator(".mf-actor")
    p.wait_for_timeout(1450)
    before = actor.bounding_box()
    p.mouse.move(before["x"] + 40, before["y"] + 60)
    p.mouse.down()
    p.mouse.move(52, 750, steps=5)
    wait("drag")
    p.mouse.up()
    wait("land")
    assert actor.bounding_box()["y"] > before["y"]
    p.wait_for_timeout(850)
    for _ in range(5):
        actor.click()
    wait("dance")
    p.wait_for_timeout(2500)
    actor.focus()
    p.keyboard.press("Enter")
    p.wait_for_selector(".mf-panel")
    p.fill("[name=query]", "WebSafeScan")
    p.keyboard.press("Enter")
    assert "WebSafeScan" in p.inner_text(".mf-panel output")
    p.fill("[name=query]", "<unknown-123>")
    p.keyboard.press("Enter")
    assert (
        p.inner_text(".mf-panel output")
        == json.loads(Path("assets/character/settings.json").read_text())["unknown"]
    )
    axe()
    p.click("[data-do=tour]")
    p.click("[data-tour=next]")
    assert "About" in p.inner_text(".mf-panel output")
    p.click("[data-tour=pause]")
    p.click("[data-tour=next]")
    assert "About" in p.inner_text(".mf-panel output")
    p.click("[data-tour=pause]")
    for _ in range(10):
        p.click("[data-tour=next]")
    assert "Tour complete" in p.inner_text(".mf-panel output")
    p.keyboard.press("Escape")
    p.click(".theme-toggle")
    assert p.locator("html").get_attribute("data-theme") == "light"
    p.evaluate("MiniFasal.open()")
    axe()
    p.click("[data-do=pause]")
    frame = stats()["frames"]
    p.wait_for_timeout(350)
    assert stats()["frames"] == frame
    p.click("[data-do=pause]")
    p.click("[data-do=min]")
    assert actor.get_attribute("data-state") == "mini"
    actor.click()
    p.evaluate('MiniFasal.setOutfit("developer")')
    p.wait_for_timeout(300)
    assert stats()["calls"] > 1
    memory.append(heap())
    for _ in range(3):
        p.evaluate("MiniFasal.destroy()")
        assert not p.locator(".mf-host,.mf-tools,.mf-slot").count()
        enable(p)
        assert p.input_value(".mf-fields [name=outfit]") == "developer"
        memory.append(heap())
    p.evaluate("MiniFasal.destroy()")
    memory.append(heap())
    print("JS heap MB before, enabled, three restarts and destroyed", memory)
    p.close()

    p = page(390, 844, has_touch=True, device_scale_factor=2)
    enable(p)
    print("Mobile", stats())
    assert stats()["triangles"] == 12406
    shot("mobile")
    p.tap(".mf-actor")
    wait("jump")
    p.evaluate("MiniFasal.open()")
    shot("controls")
    p.tap("[data-do=close]")
    p.wait_for_timeout(250)
    client = p.context.new_cdp_session(p)
    rect = p.locator(".mf-actor").bounding_box()
    x, y = rect["x"] + 23, rect["y"] + 44
    for kind, v in [
        ("touchStart", 0),
        ("touchMove", 12),
        ("touchMove", 37),
        ("touchEnd", 0),
    ]:
        client.send(
            "Input.dispatchTouchEvent",
            {
                "type": kind,
                "touchPoints": []
                if kind == "touchEnd"
                else [dict(x=x + (v if x < 195 else -v), y=y + v)],
            },
        )
        if v:
            wait("drag")
    wait("land")
    p.evaluate("MiniFasal.resetPosition()")
    p.evaluate(
        """()=>{window.ext=document.querySelector('.mf-actor canvas').getContext('webgl2').getExtension('WEBGL_lose_context');ext.loseContext()}"""
    )
    p.wait_for_function("MiniFasal.stats().quality==='fallback'")
    p.wait_for_timeout(220)
    p.evaluate("ext.restoreContext()")
    p.wait_for_function("MiniFasal.stats().quality==='low'")
    for w in [
        320,
        360,
        375,
        390,
        412,
        430,
        480,
        768,
        820,
        1024,
        1280,
        1366,
        1440,
        1920,
        2560,
    ]:
        p.set_viewport_size(dict(width=w, height=844))
        p.wait_for_timeout(180)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), w
        assert p.evaluate("""()=>{const a=document.querySelector('.mf-actor'),r=a.getBoundingClientRect()
        return r.width>=44 && r.height>=44 && r.x>=0 && r.right<=innerWidth && (!MiniFasal.stats().position || (r.bottom<=innerHeight && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===a))}"""), (
            w
        )
    p.close()

    def scroll(dy):
        return p.evaluate(
            """dy=>new Promise((resolve,reject)=>{
            const timeout=setTimeout(()=>reject(Error("Scroll event not observed")),3000);
            addEventListener("scroll",()=>{
              clearTimeout(timeout);
              const actor=document.querySelector('.mf-actor');
              const rect=actor.getBoundingClientRect();
              const hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
              resolve({...MiniFasal.stats(), y:scrollY, visible:actor.contains(hit),
                  inHeader:!!actor.closest('header')})
            },{once:true});
            scrollBy({top:dy,behavior:'instant'})
        })""",
            dy,
        )

    # Scroll the real document. Compare travel per pixel, independent of FPS.
    for width, height in [(1440, 960), (390, 844)]:
        p = page(width, height)
        p.click("header .guide")
        p.wait_for_function("MiniFasal.stats().frames>0")
        p.wait_for_timeout(350)

        slow = scroll(2)
        fast = scroll(230)
        reverse = scroll(-180)
        for sample in [slow, fast, reverse]:
            assert sample["visible"] and sample["inHeader"] == (width == 390), sample
        assert slow["state"] == "walk" and fast["state"] == "run", (slow, fast)
        assert fast["scrollDirection"] == 1 and reverse["scrollDirection"] == -1
        assert isclose(fast["scrollPhase"], pi * fast["y"] / (height * 0.1))
        assert isclose(
            reverse["scrollPhase"] - fast["scrollPhase"], pi * 180 / (height * 0.1)
        )
        p.wait_for_function("MiniFasal.stats().scrollPhase===null")
        assert stats()["state"] not in ("walk", "run")
        p.evaluate("MiniFasal.pause()")
        assert scroll(90)["scrollPhase"] is None
        p.evaluate("MiniFasal.resume()")
        p.wait_for_timeout(300)
        p.click("header .guide")
        assert not p.locator(".mf-actor").count()
        p.close()

    p = page(reduced_motion="reduce")
    enable(p)
    frames = stats()["frames"]
    p.wait_for_timeout(450)
    assert stats()["frames"] == frames
    assert p.evaluate("MiniFasal.walkTo(50,500)") is False
    assert scroll(250)["scrollPhase"] is None
    p.close()

    p = page()
    p.route("**/mini-fasal.glb", lambda r: r.abort())
    enable(p)
    assert stats()["quality"] == "low"
    p.close()
    p = page()
    p.evaluate("HTMLCanvasElement.prototype.getContext=()=>null")
    assert p.evaluate("MiniFasal.show()")
    p.wait_for_selector(".mf-fallback")
    assert stats()["quality"] == "fallback"
    p.close()
    p = page()
    p.clock.install()
    enable(p)
    p.clock.fast_forward(123000)
    wait("sleep")
    p.mouse.move(50, 200)
    wait("wake")
    p.close()
    assert not errors, errors
    print("Character checks passed")
