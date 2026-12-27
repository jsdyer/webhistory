"""Exercise the built site at its real project subpath without sending metrics."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def fits(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.evaluate("""[...document.querySelectorAll('.window,.readout,.pick,.section,.page')].every(el=>el.scrollWidth<=el.clientWidth+1)""")


def check(browser, url, width, screenshots):
    page = browser.new_page(viewport={"width": width, "height": 930}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.route("**/assets/*", lambda route: route.fulfill(status=200, body=""))
    page.set_default_timeout(30000)
    page.goto(url)
    page.wait_for_selector("#workspace")
    assert page.locator("#left .state").inner_text() == "Prefixed"
    assert page.locator("#right .state").inner_text() == "No support"
    assert page.locator("#left .sticker").evaluate("e=>e.style.borderRadius") == "25px"
    page.screenshot(path=screenshots / f"release-{width}.png", full_page=True)
    fits(page)
    page.locator("#prefix").uncheck()
    assert page.locator("#left .state").inner_text() == "Prefix off"
    assert page.locator("#left .sticker").evaluate("e=>e.style.borderRadius") == ""
    page.locator("#right .version").select_option("ie-9")
    assert page.locator("#right .state").inner_text() == "Standard"
    page.locator("#swap").click()
    assert "#left=ie-9&right=firefox-3&feature=border-radius&prefix=0" in page.url
    page.reload()
    page.wait_for_selector("#workspace")
    assert page.locator("#left .version").input_value() == "ie-9"
    page.locator("#examples button").nth(2).click()
    assert page.locator("#left .state").inner_text() == "No support"
    assert page.locator("#right code").inner_text().startswith("-ms-transform")
    page.locator("#left .family").select_option("opera")
    page.locator("#effect").select_option("border-radius")
    page.locator("button.race-line").first.click()
    assert page.locator("#right .version").input_value() == "firefox-1"
    page.locator(".property").last.click()
    assert page.locator("#effect").input_value() == page.locator(".property").last.locator("span").first.inner_text()
    assert page.locator("#verdict a").get_attribute("href").startswith("https://github.com/mdn/browser-compat-data/")
    with page.expect_download() as result:
        page.locator("#export").click()
    assert "browser-wars" in result.value.suggested_filename
    assert len(result.value.path().read_text().splitlines()) == 1 + 2 * page.locator(".property").count()
    fits(page)
    page.locator(".time-jump").click()
    page.locator("#opera-link").click()
    # The same-document navigation dispatches hashchange asynchronously.
    expect(page.locator("#month")).to_have_value("2013-07")
    assert page.locator("#track-effect").input_value() == "transform"
    assert page.locator("#left .state").inner_text() == "Standard"
    assert page.locator("#right .state").inner_text() == "Prefix off"
    assert "Opera 15" in page.locator("#movement").inner_text()
    page.reload()
    page.wait_for_selector("#workspace")
    assert page.locator("#history").bounding_box()["y"] < 100
    page.locator("#history").screenshot(path=screenshots / f"month-{width}.png")
    page.locator("#track-prefix").check()
    assert page.locator("#right .state").inner_text() == "Prefixed"
    page.locator("#later").click()
    assert page.locator("#month").input_value() == "2014-07"
    assert "Opera 23" in page.locator("#movement").inner_text()
    page.locator("#earlier").click()
    assert page.locator("#month").input_value() == "2013-07"
    page.locator("#track-effect").select_option("border-radius")
    page.locator("#landmarks button",has_text="Chrome 1").click()
    assert page.locator("#month").input_value() == "2008-12"
    assert "3 of 5" in page.locator("#snapshot-tally").inner_text()
    page.locator("[data-slot=chrome-left]").click()
    page.locator("[data-slot=ie-right]").click()
    assert page.locator("[data-slot=chrome-left]").get_attribute("aria-pressed") == "true"
    assert page.locator("#left .version").input_value() == "chrome-1"
    assert page.locator("#right .version").input_value() == "ie-7"
    with page.expect_download() as result:
        page.locator("#save-month").click()
    assert "2008-12" in result.value.suggested_filename
    assert len(result.value.path().read_text().splitlines()) == 1 + 5 * page.locator(".property").count()
    page.locator("#scrub").press("Home")
    assert page.locator("#month").input_value() == "1995-08"
    assert page.locator("#earlier").is_disabled()
    assert page.locator(".standing.later").count() == 5
    page.locator("#year").select_option("2011")
    page.locator("#month").select_option("2011-03")
    assert "5 of 5" in page.locator("#snapshot-tally").inner_text()
    page.locator("#scrub").press("End")
    assert page.locator("#later").is_disabled()
    assert page.locator(".standing.later").count() == 0
    assert "view=history" in page.url
    page.locator("#see-pair").click()
    assert "view=history" not in page.url
    assert page.locator("#effect").input_value() == "border-radius"
    assert page.locator("#left .version").input_value() == "chrome-1"
    fits(page)
    page.goto(url+"#button=shadow&view=play")
    expect(page.locator('#guess-left')).to_be_visible()
    assert page.is_hidden('#button-answer')
    page.press('#target','Enter')
    assert not page.locator('#target').evaluate('b=>b.style.textShadow')
    page.click('#target')
    assert page.locator('#target').evaluate('b=>b.style.textShadow')
    page.press('#guess-left','Enter')
    expect(page.locator('#button-result')).to_contain_text('Correct! Safari 1.1 only')
    assert 'October 2012' in page.inner_text('#button-finding')
    assert page.url.endswith('#button=shadow&view=answer')
    assert page.locator('#button-matches .has-all').count()==1
    assert 'v8.1.14/css/properties/text-shadow' in page.get_attribute('#button-sources a','href')
    fits(page)
    page.click('#button-again')
    page.click('#guess-right')
    assert '1 correct' in page.inner_text('#button-score')
    for result in ['neither','right','left','both','right']:
        page.click('#button-next')
        page.click('#guess-'+result)
        assert page.inner_text('#button-result').startswith('Correct!')
        fits(page)
    assert page.inner_text('#button-score')=='6 correct · 6/6'
    page.click('#button-next')
    assert '0 correct' in page.inner_text('#button-score')
    page.check('#effects input[value=transform]')
    page.check('#effects input[value=border-radius]')
    page.click('#guess-neither')
    assert 'September 2015' in page.inner_text('#button-finding')
    assert 'button=custom' in page.url
    page.reload()
    expect(page.locator('#button-finding')).to_contain_text('September 2015')
    page.check('#game-prefix')
    assert 'October 2012' in page.inner_text('#button-finding')
    page.click('#inspect-month')
    expect(page.locator('#month')).to_have_value('2012-10')
    assert page.is_hidden('#button-game')
    page.go_back()
    expect(page.locator('#button-result')).to_be_visible()
    page.click('#button-details')
    assert page.input_value('#left .version')=='safari-1.1'
    assert page.input_value('#right .version')=='ie-9'
    page.click('#use-versions')
    assert page.is_visible('#guess-left') and 'button=custom' in page.url
    page.goto(url+'#button=absent&view=answer')
    expect(page.locator('#button-warning')).to_be_visible()
    assert page.is_hidden('#button-answer')
    page.click('#button-surprise')
    assert page.input_value('#button-round')!='shadow'
    fits(page)
    assert not errors, errors
    page.close()


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(ROOT.parents[1] / "dist", Path(tmp) / "webhistory")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=tmp))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
                for width in [1280, 320, 390, 720]:
                    check(browser, f"http://127.0.0.1:{server.server_port}/webhistory/browserwars/", width, screenshots)
                    print(width, "passed", flush=True)
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
