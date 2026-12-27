# Mail History

[Open Mail History](https://coolcode.ca/webhistory/mailhistory/) · [Compare 2004 inboxes](https://coolcode.ca/webhistory/mailhistory/#compare=hot-before,gmail-launch) · [Explore the 2013 shared limit](https://coolcode.ca/webhistory/mailhistory/#compare=gmail-ten,gmail-pool)

<!-- coolcode:guide -->
Compare the 2 MB implied by Microsoft's free Hotmail upgrade announcement with Gmail's 1,000 MB preview in 2004. Change the assumed size of a message to see how many whole messages each empty inbox could hold. The shared Gmail pool also lets you reserve space for files and photos.

Use the attachment checker separately. A mailbox quota describes stored mail, while a provider can set different limits for sending an attachment or receiving an entire message. Each dated entry links to the provider's original announcement.
<!-- /coolcode:guide -->

## Try a message the size of a web page

[Load the March 15, 2015 comparison](https://coolcode.ca/webhistory/mailhistory/#compare=hot-before,gmail-launch&page=2015-03-15). The optional `page` date selects the desktop whole-page median from Web History’s saved data. A KB there contains 1,024 bytes. The stored message field here uses 1,000-byte kB. Editing that size removes the date from the link. This example compares storage only. See the separate attachment calculation below to test an upload.

## Send a roll of holiday photos

[Rewind to Yahoo! Mail and pre-upgrade Hotmail](https://coolcode.ca/webhistory/mailhistory/#compare=yahoo-launch,hot-before&scene=roll). With 250 kB scans, one per message, and 2 kB of text and headers, each email takes an estimated 344,106 bytes. Eight fit under the 1997 Yahoo allowance and five fit under the old Hotmail allowance. Change the size, count the frames and take that message back to the inbox calculator. You can also try its photo in the single-file checker.

[Compare the primary and additional DSL accounts](https://coolcode.ca/webhistory/mailhistory/#compare=sbc-main,sbc-family) or [inspect the 2004 Yahoo! Japan upgrade](https://coolcode.ca/webhistory/mailhistory/#compare=jp-free-before,jp-free). The archive contains 30 mailbox records and nine file or message thresholds from 1997 through 2021.

## Sources and method

- [Yahoo’s October 1997 launch](https://www.newmediawire.com/news/yahoo-expands-community-services-with-free-e-mail-3062567) describes a 3 MB inbox based on RocketMail.
- [SBC and Yahoo’s September 2002 DSL announcement](https://www.newmediawire.com/news/sbc-and-yahoo-unveil-sbc-yahoo-dsl-internet-service-built-for-broadband-3067984) lists a 25 MB primary account and ten separate 10 MB sub-accounts. Both releases are preserved by NewMediaWire.
- [Yahoo! Japan’s October 2004 release](https://www.lycorp.co.jp/news/archive/Y/ja/ja20041014_A.pdf) gives the previous and new sizes for free, premium and broadband customers and an attachment increase from 2.2 MB to 10 MB. These figures apply to Japan. The original PDF is in Japanese.


[Dated data](web/quotas.json) keeps mailbox allowances and attachment or message limits separate. Each record carries its provider source URL. The effective rollout may have varied by market and account. Free, paid and institutional accounts are labelled individually. For storage, 1 GB equals 1,000 MB and 1 MB equals 1,000 kB. Whole messages equal the floor of available kB divided by each message’s assumed stored size.

The file comparison uses decimal MB except where Fastmail explicitly gives MiB. For one file, the [MIME Base64 model](https://www.rfc-editor.org/rfc/rfc2045.html#section-6.8) calculates four characters per three bytes rounded up in blocks, then adds two bytes between lines of 76 characters. A configurable allowance covers text, headers, boundaries and any trailing line break. The photo model assumes each email is stored in this form. Real servers may account for bytes differently. Attachment thresholds use the raw file size. Only the whole-message threshold uses the optional encoding estimate. Passing a size test does not guarantee delivery.

## Expand or customize

Edit `web/quotas.json` and add a record with a stable unique id, the fields shown by the nearest comparable entry, an ISO date and a primary HTTPS source. Change the two default ids in `pair` to adjust the starting comparison. The roll example uses the number of frames, initial photo size and additional kB in the same file’s `roll` object. Keep 1 to 100 frames to keep the sheet readable. Filters and menus read all records. For a new release, preserve the old edition in Git, update the edition field, visible dates and examples, and reconcile the coverage assertions in `tests/test_edition.py`. This is a hand-reviewed reference with no scheduled refresh.

No searches or calculator entries are uploaded. Page fragments contain public plan ids and optionally a photo example or HTTP Archive date. Custom input values stay in the tab. The shared CoolCode navigation, visit counter and issue link use the site template. Opening an external reference contacts the publisher.

Using Python 3.12+ and Node 24+, run these section checks inside `merged/mailhistory/`.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
```

Return to the Web History repository root and run `python3 scripts/build.py` and `python3 -m http.server 8000 --directory dist`. Preview at http://localhost:8000/mailhistory/. The test-only Playwright setup uses `python3 -m pip install -r tests/browser-requirements.txt`, `python3 -m playwright install chromium` and `python3 merged/mailhistory/tests/browser_smoke.py` from the Web History root. Set CHROMIUM_PATH to use an installed browser. The browser test provides a local stand-in for the shared site asset. The application needs no API key. Publish through the single Web History Pages workflow by pushing the reviewed changes to main.
