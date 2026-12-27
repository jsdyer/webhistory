"""Exercise the historical edition on desktop and a small phone."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import subprocess
import sys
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
    assert '160,426' in page.inner_text('#v-totals')
    assert '48.9%' in page.inner_text('#v-plot')
    assert page.locator('#v-plot li').count()==17
    assert '85.1%' in page.inner_text('#v-outside')
    page.wait_for_function("document.getElementById('v-image').naturalWidth > 0")
    page.locator('#vancouver').screenshot(path=str(ROOT/'browser-checks'/f'vancouver-{viewport}.png'))
    for first,inside,percent in [('2019','5,338','14.9%'),('2018','15,672','43.8%'),('2017','35,754','100%')]:
        control = page.locator(f'#v-years [data-start="{first}"]')
        control.press('Enter')
        assert control.get_attribute('aria-pressed')=='true'
        assert page.inner_text('#v-count').startswith(inside+' of 35,754')
        assert page.inner_text('#v-percent')==percent
        assert page.locator('#v-image').is_visible()==(first=='2017')
        assert page.locator('#v-page.styled').is_visible()==(first!='2019')
        assert page.locator('#v-plot li').count()==17
        check()

    def export(selector, filename, value):
        with page.expect_download() as download:
            page.click(selector)
        assert filename in download.value.suggested_filename
        assert value in download.value.path().read_text()

    export('#v-csv','725731-all-dates.csv','2017-04-20,11033,35754,')
    page.click('#v-controls [data-set="years"]')
    assert '30,416 of 35,754' in page.inner_text('#v-plot')
    assert page.locator('#v-plot li').count()==3
    page.click('#v-controls [data-set="records"]')
    assert '160,426 records' in page.inner_text('#v-plot')
    assert page.locator('#v-plot li').count()==5
    assert 'warcinfo' in page.inner_text('#v-plot')
    page.click('#v-controls [data-set="ages"]')
    assert '20,082' in page.inner_text('#v-plot')
    export('#v-csv','all-ages.csv','366+,20082,35754,')
    page.select_option('#v-scope','sample')
    assert '61.2%' in page.inner_text('#v-plot')
    assert page.locator('#v-plot li').count()==15
    assert page.locator('[data-set="ages"]').is_hidden()
    export('#v-csv','file-01-dates.csv','2017-04-20,506,1458,')
    page.click('[data-set="years"]')
    assert '1,160 of 1,458' in page.inner_text('#v-plot')
    page.click('[data-set="records"]')
    assert '15,029 records' in page.inner_text('#v-plot')
    check()
    page.click('[data-view="timeline"]')
    assert '37,859' in page.inner_text('.vt-result') and '70.1%' in page.inner_text('.vt-result')
    page.click('.vt-option[data-value="1"]')
    assert '6,021' in page.inner_text('.vt-result') and '17:00' in page.inner_text('.vt-result')
    page.click('.vt-option[data-value="UTC"]')
    assert '01:00' in page.inner_text('.vt-result')
    page.locator('.vt-slider').press('Home')
    assert '4,337' in page.inner_text('.vt-result')
    page.click('.vt-peak')
    assert '6,021' in page.inner_text('.vt-result')
    export('.vt-csv','-hours.csv','2019-01-05T01:00:00Z,4 Jan 2019 17:00,6021')
    check()
    page.click('[data-view="files"]')
    assert '1,664' in page.inner_text('.vf-files .vf-result')
    assert page.get_attribute('#v-link','href').endswith('?view=files#vancouver')
    page.click('[data-vf-peer="2"]')
    assert '2,326' in page.inner_text('.vf-files .vf-result')
    page.click('[data-vf-direction="out"]')
    page.click('[data-vf-file="6"]')
    assert 'No matches' in page.inner_text('.vf-files .vf-result')
    export('.vf-csv','-file-pairs.csv','4,2,1664')
    page.click('[data-vf-mode="groups"]')
    assert '9,216 records' in page.inner_text('.vf-groups .vf-result')
    page.click('[data-vf-group="1"]')
    assert '121,704 records' in page.inner_text('.vf-groups .vf-result')
    check()
    page.click('[data-view="formats"]')
    assert '72.4%' in page.inner_text('.vb-detail')
    page.click('[data-rank="count"]')
    assert page.locator('.vb-format').first.get_attribute('data-format')=='html'
    page.click('[data-rank="mean"]')
    assert page.locator('.vb-format').first.get_attribute('data-format')=='video'
    page.click('[data-format="video"]')
    assert '13.8%' in page.inner_text('.vb-detail')
    export('.vb-heading .vb-csv','-formats.csv','video,32,1166646951,18253,8462451481')
    page.click('.vb-http summary')
    assert '2,465' in page.inner_text('.vb-http')
    page.click('.v-method summary')
    assert '2,901' in page.inner_text('#v-overlap')
    check()
    page.click('[data-view="replay"]')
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
    assert page.locator('#v-plot li').count()==17
    check()
    page.goto(url+'?view=files#vancouver',wait_until='load')
    page.wait_for_selector('#summary .values')
    page.wait_for_selector('.vf-files .vf-result')
    assert page.url.endswith('?view=files#vancouver')
    assert '1,664' in page.inner_text('.vf-files .vf-result')
    check()
    page.goto(url+'#metric=bytesTotal&from=2013-07-01&to=2026-11-01&kbps=128')
    page.wait_for_selector('#era-results a')
    assert '2 of 5' in page.inner_text('#era-results')
    assert '6 of 6' in page.inner_text('#era-results')
    page.select_option('#era-effect','filter')
    assert 'css=filter' in page.url
    page.click('#era-results a:first-child')
    page.wait_for_selector('#crawl-card')
    assert page.input_value('#month')=='2013-07'
    assert page.input_value('#track-effect')=='filter'
    assert '921.65 KB' in page.inner_text('#crawl-stats')
    assert '128 kb/s' in page.inner_text('#crawl-stats')
    assert page.locator('link[rel=canonical]').get_attribute('href')=='https://coolcode.ca/webhistory/browserwars/'
    assert page.locator('body').get_attribute('data-tool-id')=='browserwars'
    check()
    page.select_option('#year','2004')
    assert 'No desktop page size' in page.inner_text('#crawl-stats')
    page.select_option('#year','2013')
    page.click('#crawl-link')
    page.wait_for_selector('#era-results a')
    assert page.input_value('#from')=='2013-07-01'
    assert page.input_value('#speed')=='128'
    assert page.input_value('#era-effect')=='filter'
    check()
    page.click('#game-switch')
    assert page.input_value('#from')=='2017-12-15'
    assert page.input_value('#to')=='2018-12-15'
    assert '1,531 Flash' in page.inner_text('#game-counts')
    assert '1,573 HTML5' in page.inner_text('#game-counts')
    page.locator('#game-counts a').last.click()
    page.wait_for_selector('#same-pages')
    assert page.inner_text('#numA')=='1,091' and page.inner_text('#numB')=='1,573'
    assert '1,847.98 KB' in page.inner_text('#same-date')
    assert page.locator('link[rel=canonical]').get_attribute('href')=='https://coolcode.ca/webhistory/pluginera/'
    assert page.locator('body').get_attribute('data-tool-id')=='pluginera'
    check()
    page.click('#same-browsers')
    page.wait_for_selector('#games-link')
    assert page.input_value('#month')=='2018-12'
    assert '1,573 HTML5' in page.inner_text('#games-link')
    page.select_option('#year','2004')
    page.click('#games-link')
    page.wait_for_selector('#same-browsers')
    assert page.inner_text('#yearVal')=='2004'
    assert page.is_hidden('#same-pages') and 'No saved' in page.inner_text('#same-date')
    page.get_by_role('button',name='Flash & HTML5',exact=True).click()
    page.click('#same-pages')
    page.wait_for_selector('#game-counts a')
    assert page.input_value('#from')=='2017-12-15' and page.input_value('#to')=='2018-12-15'
    check()
    page.select_option('#to','2015-03-15')
    page.wait_for_selector('#mail-counts a[href$="page=2015-03-15"]')
    page.click('#mail-counts a[href$="page=2015-03-15"]')
    page.wait_for_selector('#pageExample')
    assert page.input_value('#size')=='1276.416'
    assert page.inner_text('#estimatea')=='1 message'
    assert page.inner_text('#estimateb')=='783 messages'
    assert page.locator('link[rel=canonical]').get_attribute('href')=='https://coolcode.ca/webhistory/mailhistory/'
    assert page.locator('body').get_attribute('data-tool-id')=='mailhistory'
    assert 'page=2015-03-15' in page.get_attribute('#perma','href')
    check()
    page.reload()
    page.wait_for_selector('#pageExample')
    page.click('#pageExample a')
    page.wait_for_selector('#mail-counts a')
    assert page.input_value('#to')=='2015-03-15'
    page.select_option('#to','2017-01-01')
    assert 'No desktop page size' in page.inner_text('#mail-counts')
    page.click('#v-directory')
    page.wait_for_function("document.getElementById('placeName')?.textContent==='Vancouver'")
    assert '2,603' in page.inner_text('#placeCounts')
    assert page.locator('link[rel=canonical]').get_attribute('href')=='https://coolcode.ca/webhistory/directorydays/'
    assert page.locator('body').get_attribute('data-tool-id')=='directorydays'
    check()
    page.click('a[href="../#vancouver"]')
    page.wait_for_selector('#v-plot li')
    assert page.url.endswith('#vancouver')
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
    if not os.getenv('CHECK_PRODUCTION'):
        for name in ('mailhistory','directorydays'):
            script=ROOT/'merged'/name/'tests/browser_smoke.py'
            subprocess.run([sys.executable,str(script)], cwd=ROOT, check=True)
