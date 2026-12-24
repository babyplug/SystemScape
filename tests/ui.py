"""Optional browser checks. Run with python tests/ui.py and Playwright Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = (Path(__file__).resolve().parents[1] / "index.html").as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    for width, height in [(1366, 900), (390, 844), (320, 680)]:
        page = browser.new_page(viewport={"width": width, "height": height})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        loc = page.locator
        def check_layout():
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert "NaN" not in loc("body").inner_text()
        check_layout()
        if os.getenv("SCREENSHOTS"):
            page.screenshot(path=f"/tmp/scape-{width}.png", full_page=True)
        assert loc("#moved").inner_text() == "27"
        assert loc("#stayed").inner_text() == "93"
        assert "66.7%" in loc("#metrics").inner_text()
        assert loc("#keys tr").count() == 120
        loc("#filter").select_option("moved")
        assert loc("#keys tr").count() == 27
        loc("#filter").select_option("same")
        assert loc("#keys tr").count() == 93
        loc('[data-node="D"]').click()
        assert loc("#moved").inner_text() == "27"
        loc("#add").click()
        assert loc("#moved").inner_text() == "27"
        loc("#copies").select_option("16")
        assert "0.0%" in loc("#metrics .metric").last.inner_text()
        assert loc("#ring title").count() == 64
        loc("#seed").fill("123")
        loc("#count").fill("0")
        loc("#inputs button").click()
        assert loc("#moved").inner_text() == "0"
        check_layout()
        for node in "CBA":
            loc(f'[data-node="{node}"]').click()
        assert loc('[data-node="D"]').is_disabled()
        for _ in range(7):
            loc("#add").click()
        assert loc("#add").is_disabled()
        loc("#count").fill("1000")
        loc("#inputs button").click()
        loc("#filter").select_option("all")
        assert loc("#keys tr").count() == 1000
        check_layout()
        loc("#reset").click()
        assert loc("#moved").inner_text() == "27"
        assert loc("#seed").input_value() == "480"
        assert not errors, errors
        page.close()
        print(f"Chromium {browser.version} {width}x{height} passed")
    browser.close()
