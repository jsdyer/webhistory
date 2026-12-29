"""Check a static project subpath at phone, tablet and desktop widths."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import tempfile
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
START = "#company=amazon&vs=ebay&year=2000&metric=net"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(browser, home, width, shots):
    page = browser.new_page(viewport={"width": width, "height": 960}, locale="en-CA")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.route("**/assets/tool-metrics.js", lambda r: r.fulfill(content_type="application/javascript", body=""))
    page.set_default_timeout(15000)
    page.goto(home + START)
    page.wait_for_selector("#cards .value")
    assert page.locator("#cards .value").all_text_contents() == ["−$51.10", "+$11.19"]
    assert page.locator("#company").bounding_box()["y"] < 720
    assert page.locator("#cards a").first.get_attribute("href").startswith("https://www.sec.gov/")
    assert page.locator("#share").is_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.screenshot(path=shots / f"screen-{width}.png")
    page.select_option("#year", "2002")
    assert page.locator("#cards .minus").count() >= 1
    page.select_option("#metric", "operating")
    assert page.locator("#cards .value").first.inner_text().startswith("+")
    assert "year=2002&metric=operating" in page.url
    page.locator("#history button").filter(has_text="2001").click()
    assert page.locator("#year").input_value() == "2001"
    page.select_option("#vs", "webvan")
    assert page.locator("#year").input_value() == "2000"
    assert page.locator("#notice").is_visible()
    page.locator("#swap").click()
    assert page.locator("#company").input_value() == "webvan"
    page.locator("#ranking button").filter(has_text="Google").click()
    page.select_option("#year", "1999")
    assert page.locator("#vs").input_value() == "google"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.evaluate("Array.from(document.querySelectorAll('.sheet')).every(x=>x.scrollWidth<=x.clientWidth)")
    page.reload()
    page.wait_for_selector("#cards .value")
    assert page.locator("#company").input_value() == "webvan"
    assert page.locator("#year").input_value() == "1999"
    page.locator("#presets button").first.click()
    assert page.url.endswith(START)
    page.locator("#showAtlas").click()
    assert page.locator("#atlas").evaluate("e => e === document.activeElement")
    assert page.locator("#atlasTable button").count() == 87
    assert page.locator("#atlasTable tfoot td").last.inner_text() == "8/17"
    assert page.locator(".gridScroll").evaluate("e => e.scrollWidth <= e.clientWidth")
    page.locator("#atlas").screenshot(path=shots / f"atlas-{width}.png")
    page.select_option("#atlasFilter", "split")
    assert page.locator("#atlasTable .hit").count() == 6
    page.locator('#atlasTable button[aria-label^="CNET"][data-year="1999"]').click()
    assert page.locator("#company").input_value() == "cnet"
    assert page.locator("#year").input_value() == "1999"
    assert page.locator("#cards .value").first.inner_text() == "+$371.10"
    assert page.locator("#cards a").first.get_attribute("href").endswith("k2003.htm")
    page.select_option("#atlasMetric", "operating")
    assert page.locator("#metric").input_value() == "operating"
    assert page.locator("#cards .value").first.inner_text() == "−$54.42"
    page.select_option("#atlasFilter", "recovery")
    assert page.locator("#atlasTable .hit").count() == 9
    turn = page.locator('#atlasTable .hit[aria-label^="Amazon"]')
    assert turn.get_attribute("data-year") == "2002"
    turn.press("ArrowRight")
    page.keyboard.press("Enter")
    assert page.locator("#company").input_value() == "amazon"
    assert page.locator("#year").input_value() == "2003"
    page.select_option("#atlasFilter", "all")
    page.select_option("#company", "google")
    page.select_option("#vs", "realnetworks")
    page.select_option("#year", "1999")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.evaluate("Array.from(document.querySelectorAll('.sheet')).every(x=>x.scrollWidth<=x.clientWidth)")
    assert page.locator("#atlasMetric").input_value() == "operating"
    with page.expect_download() as event:
        page.locator("#download").click()
    assert "amazon" in event.value.path().read_text().lower()
    assert not errors, errors
    print("Passed", width)
    page.close()


def main():
    shots = ROOT / "browser-checks"
    shots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(ROOT / "dist", Path(tmp) / "dotcomledger")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=tmp))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
                for w in (1280, 390, 320, 800):
                    check(browser, f"http://127.0.0.1:{server.server_port}/dotcomledger/", w, shots)
                browser.close()
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
