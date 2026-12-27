"""Exercise the published tool at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import tempfile
import sys, os, csv
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from build import build


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT.parents[1] / "dist", Path(temporary) / "webhistory")
        shared=Path(temporary)/"assets"
        shared.mkdir()
        (shared/"tool-metrics.js").write_text("// Offline browser test")
        example = Path(temporary) / "preset-fixture"
        example.mkdir()
        shutil.copytree(ROOT / "web", example / "web")
        shutil.copytree(ROOT / "examples/common-pages", example / "common-pages")
        for name in ("tool.json", "README.md"):
            shutil.copyfile(ROOT / name, example / name)
        build(example)
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
                for width in (1280,390,320):
                    page=browser.new_page(viewport={"width":width,"height":900})
                    errors=[]
                    page.on("pageerror",lambda err:errors.append(str(err)))
                    page.set_default_timeout(6000)
                    base=f"http://127.0.0.1:{server.server_port}/"
                    page.route('**/*', lambda r:r.continue_() if r.request.url.startswith((base,'blob:')) else r.abort())
                    page.goto(base+"webhistory/mailhistory/")
                    page.wait_for_selector("body[data-ready=true]")
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    page.screenshot(path=str(screenshots / f"{width}.png"),full_page=True)
                    assert '500' in page.inner_text('#summary')
                    page.click('#rollJump')
                    assert '#compare=yahoo-launch,hot-before&scene=roll' in page.url
                    page.reload()
                    page.wait_for_selector('body[data-ready=true]')
                    assert '8 of 24' in page.inner_text('#sheets')
                    assert '5 of 24' in page.inner_text('#sheets')
                    assert page.locator('.film .fits').count()==13
                    page.fill('#photo','0')
                    assert page.is_disabled('#apply')
                    page.fill('#photo','1500')
                    assert '0 of 24' in page.inner_text('#sheets')
                    page.click('#tryFile')
                    assert page.input_value('#file')=='1.5'
                    page.click('[data-photo="250"]')
                    page.click('#apply')
                    assert page.inner_text('#estimatea')=='8 messages'
                    page.click('#dsl')
                    assert page.inner_text('#valueb')=='10 MB'
                    page.click('#japan')
                    assert page.inner_text('#valueb')=='100 MB'
                    page.fill('#file','37')
                    assert page.locator('#limits .limit:last-child strong').inner_text()=='Over limit'
                    page.uncheck('#encoded')
                    assert page.locator('#limits .limit:last-child strong').inner_text()=='Below limit'
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    page.click('#shared')
                    page.fill('#reserve','7')
                    assert '8 GB' in page.inner_text('#valueb')
                    page.click('#reset')
                    page.fill('#size','0')
                    assert 'positive' in page.inner_text('#summary')
                    page.fill('#size','500')
                    assert '4 messages' in page.inner_text('#estimatea')
                    page.fill('#file','30')
                    assert page.locator('#limits .over').count()>0
                    page.fill('#query','no-results-here')
                    assert '0 of' in page.inner_text('#count')
                    page.fill('#query','Hotmail')
                    page.locator('#list button').first.click()
                    assert 'Hotmail' in page.inner_text('#titlea')

                    with page.expect_download() as out:
                        page.click("#csv")
                    assert len(list(csv.reader(out.value.path().open())))>1
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    page.goto(base+"webhistory/mailhistory/#compare=hot-before,gmail-launch&page=2015-03-15")
                    page.wait_for_selector('#pageExample')
                    assert page.input_value('#size')=='1276.416'
                    page.fill('#size','26.876')
                    assert page.is_hidden('#pageExample')
                    assert 'page=' not in page.url and '26.876' not in page.url
                    page.goto(base+"webhistory/mailhistory/?from=saved#compare=hot-before,gmail-launch&page=2017-01-01")
                    page.wait_for_selector("body[data-ready=true]")
                    assert page.input_value('#size')=='50'
                    assert page.is_hidden('#pageExample')
                    assert '?from=saved#compare=hot-before,gmail-launch' in page.url
                    assert not errors, errors
                    page.close()
                browser.close()
        finally:
            server.shutdown()
            server.server_close()

if __name__=="__main__":
    main()
