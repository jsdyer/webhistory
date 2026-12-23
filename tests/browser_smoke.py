"""Exercise the historical edition on desktop and a small phone."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser,url,viewport):
    page = browser.new_page(viewport={'width':viewport,'height':920})
    errors=[]
    page.set_default_timeout(60000)
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.route('**/*', lambda r:r.continue_() if r.request.url.startswith((url,'blob:')) else r.abort())
    page.goto(url,wait_until='domcontentloaded')
    page.wait_for_selector('#summary .values')
    def check():
        assert not errors,errors
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"),page.url
    check()
    assert '2,956.68' in page.inner_text('#summary')
    assert '53.2' in page.get_attribute('#race a','href')
    page.screenshot(path=str(ROOT/'browser-checks'/f'{viewport}.png'))
    page.click('button[data-key="bytesJs"]')
    page.select_option('#field','p90')
    page.select_option('#from','2016-01-01')
    page.click('#prev')
    page.fill('#speed','128')
    assert 'my-line=128' in page.get_attribute('#race a','href')
    original=page.url
    page.reload(wait_until='domcontentloaded')
    page.wait_for_selector('#summary .values')
    assert page.url==original and page.input_value('#field')=='p90'
    page.click('button[data-key="pctHttps"]')
    assert '2017' in page.inner_text('#milestones')
    assert page.locator('#transfer').is_hidden()
    page.select_option('#metric','h3')
    page.fill('#target','99')
    assert 'Not reached' in page.inner_text('#milestones')
    page.click('#graph',position={'x':105,'y':74})
    assert page.input_value('#to')!='2026-11-01'
    page.click('a[href="#vancouver"]')
    page.wait_for_selector('#v-plot li')
    assert '61.2%' in page.inner_text('#v-plot')
    assert page.locator('#v-plot li').count()==15
    assert '79.6%' in page.inner_text('#v-outside')
    assert page.locator('#v-image').evaluate('el => el.complete && el.naturalWidth > 0')
    page.locator('#vancouver').screenshot(path=str(ROOT/'browser-checks'/f'vancouver-{viewport}.png'))
    for first,inside,percent in [('2019','298','20.4%'),('2018','856','58.7%'),('2017','1,458','100%')]:
        control = page.locator(f'#v-years [data-start="{first}"]')
        control.press('Enter')
        assert control.get_attribute('aria-pressed')=='true'
        assert page.inner_text('#v-count').startswith(inside+' of 1,458')
        assert page.inner_text('#v-percent')==percent
        assert page.locator('#v-image').is_visible()==(first=='2017')
        assert page.locator('#v-page.styled').is_visible()==(first!='2019')
        assert page.locator('#v-plot li').count()==15
        check()
    with page.expect_download() as download:
        page.click('#v-csv')
    assert '725731-00000-dates.csv' in download.value.suggested_filename
    assert '2017-04-20,506,1458,' in download.value.path().read_text()
    page.click('#v-controls [data-set="years"]')
    assert '1,160 of 1,458' in page.inner_text('#v-plot')
    assert page.locator('#v-plot li').count()==3
    page.click('#v-controls [data-set="records"]')
    assert '15,029 records' in page.inner_text('#v-plot')
    assert page.locator('#v-plot li').count()==5
    assert 'warcinfo' in page.inner_text('#v-plot')
    assert page.locator('#v-csv').get_attribute('download').endswith('-records.csv')
    check()
    page.click('#source-nav')
    page.wait_for_selector('#rows button')
    page.click('#rows button')
    check()
    with page.expect_download() as download:
        page.click('#csv')
    assert 'h3-percent' in download.value.suggested_filename
    page.click('button[data-key="bytesTotal"]')
    page.click('#full')
    assert 'No reading' in page.inner_text('#summary')
    check()
    # Enter exactly as a reader following the public link, including the async chart above it.
    page.goto(url+'#vancouver',wait_until='domcontentloaded')
    page.reload(wait_until='load')
    page.wait_for_selector('#summary .values')
    page.wait_for_selector('#v-plot li')
    assert page.url.endswith('#vancouver')
    assert 0 <= page.locator('#vancouver').bounding_box()['y'] < 120
    assert page.locator('#v-plot li').count()==15
    check()
    print('Passed',url,viewport,flush=True)
    page.close()


def main():
    (ROOT/'browser-checks').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temp:
        shutil.copytree(ROOT/'dist',Path(temp)/'webhistory')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=temp))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                config={}
                if os.getenv("LOCAL_CHROMIUM"):
                    config['executable_path']=os.getenv('LOCAL_CHROMIUM')
                if os.getenv('CHECK_PRODUCTION'):
                    config['args']=['--ignore-certificate-errors']
                    if os.getenv('HTTPS_PROXY'):
                        config['proxy']={'server':os.getenv('HTTPS_PROXY')}
                browser=p.chromium.launch(**config)
                url='https://coolcode.ca/webhistory/' if os.getenv('CHECK_PRODUCTION') else f'http://127.0.0.1:{server.server_port}/webhistory/'
                for width in [1240,320]:
                    exercise(browser,url,width)
                browser.close()
        finally:
            server.shutdown()
            server.server_close()


if __name__=='__main__':
    main()
