"""Use the built site on loopback. Never send visits to the production counter."""
import csv
import os
from pathlib import Path
import tempfile, shutil
import threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright,expect

class Server(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=temp.name,**kwargs)
    def log_message(self,*args):
        pass

temp = tempfile.TemporaryDirectory()
host = Path(temp.name) / 'webhistory'
root = Path(__file__).resolve().parents[3]
shutil.copytree(root / 'dist', host)
server=ThreadingHTTPServer(('127.0.0.1',0),Server)
threading.Thread(target=server.serve_forever,daemon=True).start()
Path('browser-checks').mkdir(exist_ok=True)
origin='http://127.0.0.1:%d/webhistory/' % server.server_port
base=origin+'pluginera/'
with sync_playwright() as pl:
    browser=pl.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    for width in (1280,750,390,320):
        page=browser.new_page(viewport={'width':width,'height':950},accept_downloads=True,locale='en-CA')
        page.set_default_timeout(30000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin) else r.abort())
        page.goto(base+'#a=Flash&b=HTML5&year=2018&library=arcade')
        page.wait_for_selector('#draw svg')
        def fits():
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        def val(key,text):
            expect(page.locator('#'+key)).to_have_text(text)
        fits()
        val('numA','1,091');val('numB','1,573')
        page.screenshot(path=f'browser-checks/desk-{width}.png',full_page=True)
        page.click('#last button')
        val('numA','1,531');val('numB','1,375')
        page.click('#cross')
        val('yearVal','2018')
        page.locator('#year').press('ArrowLeft')
        val('yearVal','2017')
        page.click('#next')
        val('yearVal','2018')
        page.click('#prev')
        val('yearVal','2017')
        page.click('#next')
        page.select_option('#edition','2024-03-20')
        val('numA','997');val('numB','1,337')
        page.select_option('#edition','2026-12-20')
        page.select_option('#by','publisher')
        page.select_option('#scope','Flash')
        page.select_option('#a','Disney')
        page.select_option('#b','Nickelodeon')
        page.select_option('#library','theatre')
        fits()
        page.select_option('#library','arcade')
        page.get_by_role('button',name='Newgrounds & Kongregate',exact=True).click()
        val('numA','497');val('numB','464')
        page.select_option('#target','b')
        page.locator('#ranks button').first.click()
        expect(page.locator('#b')).not_to_have_value(page.input_value('#a'))
        page.click('#allExamples')
        assert page.locator('#examples article:visible').count()>8
        page.locator('#examples button').filter(has_text='Bloons TD 5').click()
        val('yearVal','2011')
        page.click('#coverage button')
        val('yearVal','2011')
        page.click('#sheet summary')
        assert page.locator('#numbers tr.selected').count()==1
        with page.expect_download() as saved:
            page.click('#download')
        with saved.value.path().open() as f:
            rows=list(csv.reader(f))
        assert rows[0][-2:]==['Flash','HTML5']
        assert rows[-1][-2:]==['140100','28842']
        page.goto(base+'#a=Shockwave&b=Java&year=2000')
        val('numA','434');val('numB','98')
        page.locator('#draw svg').click(position={'x':60,'y':100})
        expect(page.locator('#yearVal')).not_to_have_text('2000')
        fits()
        page.goto(base+'#a=Flash&b=HTML5&year=2007&library=arcade&inspect=changes')
        val('audit-year','2007')
        expect(page.locator('#changes article').first).to_contain_text('3,266 → 3,965')
        expect(page.locator('#changes article').first).to_contain_text('+473')
        page.locator('#ledger').screenshot(path=f'browser-checks/ledger-{width}.png')
        page.click('#forward')
        val('yearVal','2008')
        page.click('#rewind')
        with page.expect_download() as saved:
            page.click('#traceCSV')
        with saved.value.path().open() as f:
            assert next(csv.DictReader(f))['dated']=='473'
        fits()
        assert not errors,errors
        page.close()
    browser.close()
server.shutdown()
server.server_close()
temp.cleanup()
