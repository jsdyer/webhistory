# Web History

[Compare web pages across time](https://coolcode.ca/webhistory/). A fixed edition of HTTP Archive’s global web crawls makes the comparison independent of any particular current month's report.

<!-- coolcode:guide -->
Try the same page weight on a 53.2 kb/s modem and a faster connection. Open Slow Web to replay the transfer. Switch to JavaScript and select the 90th percentile, or explore when half of requests used HTTPS. Select two crawl dates and compare desktop with mobile. In Browser Wars, see which desktop browsers could tilt a guestbook button during those same months. Open Plugin Era to compare Flash and HTML5 arcade records by release year. Use Mail History to check whether a message the size of a typical web page would fit in a 2 MB inbox. In Directory Days, compare Vancouver’s 2015 website listings with its distinct hostnames. The sample of sites changes over time. Open Dot-com Ledger to see how much Amazon and eBay earned or lost per US$100 of revenue in 2000.
<!-- /coolcode:guide -->

## Browser Wars

[Try the guestbook quiz](https://coolcode.ca/webhistory/browserwars/#button=shadow&view=play) or [open the time machine in July 2013](https://coolcode.ca/webhistory/browserwars/#month=2013-07&view=history&feature=transform&prefix=0). The host uses the same MDN edition and support calculation as the [Browser Wars lab](merged/browserwars/README.md). Compare the two crawl months with the standard spelling of each CSS property. Each recorded desktop family contributes one release, the most recent by date as of month-end or the edition cutoff. Support does not measure browser usage or website adoption.

Choose a month to inspect the releases. In the time machine, Web History shows the final available desktop median in that calendar month, in KB, and transfer time at the selected speed. With no speed in the fragment, the estimate uses 53.2 kb/s. Months without a crawl show a coverage note. The return link compares the selected month with the latest crawl, or the first crawl if already viewing the latest. Both datasets stay in this browser. The month, effect and line rate pass between pages as URL fragments.

## Plugin Era

[Compare the 2017 and 2018 crawls](https://coolcode.ca/webhistory/#metric=bytesTotal&field=p50&from=2017-12-15&to=2018-12-15). In the December 2026 Flashpoint Archive edition, Flash led HTML5 by 156 arcade entries dated 2017. HTML5 led by 482 entries dated 2018. [Inspect the 2018 records](https://coolcode.ca/webhistory/pluginera/#a=Flash&b=HTML5&year=2018&library=arcade), choose another platform or publisher, or look at the [2007 changes between editions](https://coolcode.ca/webhistory/pluginera/#a=Flash&b=HTML5&year=2007&library=arcade&inspect=changes).

The Web History preview counts dated arcade entries across all publishers in the latest saved Flashpoint edition by their primary platform. The full release year applies even when the crawl and browser observations cover only part of that year. Entries can include ports with inherited dates. Archive counts cannot establish player numbers or market share. The browser link uses the last available month of the selected year. The page-size comparison uses the final desktop median observed in that year and the prior year if available. The first year links forward. Missing years stay empty.

## Mail History

[Put a March 2015 page in a 2004 inbox](https://coolcode.ca/webhistory/mailhistory/#compare=hot-before,gmail-launch&page=2015-03-15). At 1,246.5 KB, the median desktop page represents 1,276,416 bytes. A stored message of that size fits once in the 2 MB Hotmail allowance and 783 times in Gmail’s launch allowance of 1,000 MB. Change the message size or switch plans to try a different estimate.

Choose either chart date to repeat this experiment. The comparison always uses the median desktop **whole page** transfer size, rounded to the nearest byte. It uses 1,024 bytes per HTTP Archive KB and 1,000 per mail kB. We show a gap for dates without a desktop reading. This hypothetical storage comparison leaves out delivery restrictions, encoding and any difference between transferred and stored bytes. Mail History also has a separate attachment and encoding calculator.

## Directory Days

[Explore Vancouver in the March 2015 directory](https://coolcode.ca/webhistory/directorydays/#place=British_Columbia/Vancouver). DMOZ editors filed 2,603 listings for 2,542 distinct hostnames under this place. Compare .ca and .com, pick another place, or search for a hostname. The archive link on the same page opens the City of Vancouver’s January 2019 crawl. The directory covers multiple sites while the crawl covers the city’s web properties. These counts measure different things.

Directory Days keeps the [DMOZ contributors’ CC BY 3.0 attribution and Tranco credit](merged/directorydays/README.md#scope-and-credit). The hostname lookup loads one local data file on demand. It never visits the submitted address.

## Sources and methods

[HTTP Archive](https://httparchive.org/) publishes the [page weight](https://httparchive.org/reports/page-weight), [State of the Web](https://httparchive.org/reports/state-of-the-web), [images](https://httparchive.org/reports/state-of-images) and [progressive web app](https://httparchive.org/reports/progressive-web-apps) reports. See the [project’s reuse guidance](https://discuss.httparchive.org/t/what-are-the-rights-licensing-for-data-in-http-archive/1924). Adapted by CoolCode from public summaries. HTTP Archive has no affiliation with this tool.

The importer reads the public CDN time series at `https://cdn.httparchive.org/reports/{metric}.json` without a key. Archive date and client identify rows within each series. Each metric in `web/data.json` retains the source address, report, explanation, unit, column names and two arrays keyed by ISO date (desktop, mobile). Sizes are the report’s KB (1,024 bytes). Counts, shares and percentiles have different denominators. In particular a percentile for one resource cannot be added to another to reconstruct a page. HTTP/3 support differs from observed HTTP/2 use. Gaps and changed samples can move the curves. The simulated transfer assumes a sustained nominal line rate with no overhead. A Canadian visitor can enter their own line speed. There is no inference about Canadian page sizes.

Browser controls and calculations use the saved dataset. A link stores the selection in the URL fragment. Slow Web receives only the transfer settings when its link is followed. No clipboard access or storage is required. The standard CoolCode navigation and counter remain enabled.

## Expand or customize

Browser Wars is maintained under `merged/browserwars/` and keeps its original statistics ID, configuration, source edition and share fragments. The [original source](https://github.com/jsdyer/browserwars/tree/2de9447) retains its Git history. Follow the [MDN refresh steps](merged/browserwars/README.md#expand-or-customize) for its historical edition. Run its unit tests inside that folder, then run the host build below from the repository root. Preview both `/` and `/browserwars/`. Run `python3 merged/browserwars/tests/browser_smoke.py` after the parent build.

Plugin Era lives in `merged/pluginera/` with its own historical identifier. The [original source](https://github.com/jsdyer/pluginera/tree/ac515f768d7f3f56c63ba1cb42db1d026cdb3e04) retains its Git history. Follow the [Flashpoint import steps](merged/pluginera/README.md#expand-or-customize) in that directory. Run the two unit suites there, rebuild from the repository root and open `/pluginera/`. Run `python3 merged/pluginera/tests/browser_smoke.py` from the repository root. The parent build regenerates `game-years.json` from the three checked-in editions. Push changes together to Web History. One Pages workflow tests and publishes all sections. None of the editions needs a scheduled collector.

Maintain [Mail History](merged/mailhistory/README.md#expand-or-customize) and [Directory Days](merged/directorydays/README.md#expand-or-customize) in their respective folders in `merged/`. Their [original mail](https://github.com/jsdyer/mailhistory/tree/bd06b5eb28f6300b241b0e74cc1a360e9637fb58) and [directory](https://github.com/jsdyer/directorydays/tree/ba61bda6941a524c7a44a1a2de148787920cf907) revisions document the imported editions. Preserve `mailhistory` and `directorydays` as the only section counter IDs on those pages. The root Pages job runs both sections’ Python and Node suites through `tests/test_sections.py` and the browser checks through `tests/browser_smoke.py`. The root builder publishes both child builds under `/webhistory/` with their original file names. The site redirects older public paths to the matching sections. Test both the section and the root build, then push to Web History. No separate deploy or scheduled refresh is required.

Configure series in `scripts/import_reports.py` and connection speeds in `web/model.mjs`. The client derives menus and coverage from the edition. Review any new units or definitions first. For a new closed edition, set the cutoff and update the visible date range, metadata, tests and source documentation together. Run `python3 scripts/import_reports.py` for a new capture or pass a folder of saved report JSON files as the first argument to import them offline. Input files may be compressed. Only a complete validated edition replaces the previous file. There is no recurring download or new API credential.

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v` and `python3 scripts/build.py`. Preview with `python3 -m http.server -d dist`. Install the tests’ Playwright package and Chromium to run `python3 tests/browser_smoke.py`. Commit updated sources and the edition together to main. The Pages workflow tests and publishes the application. Run workflow on main republishes the checked-in edition without fetching the archive.

## Vancouver archive example

[Explore the January 2019 crawl](https://coolcode.ca/webhistory/#vancouver) of vancouver.ca and related sites. The City of Vancouver Archives supplied 15 WARC files from [Archive-It collection 8849](https://archive-it.org/collections/8849), job 725731, 2–5 January 2019 UTC. CoolCode publishes only aggregate figures from the crawl, with permission. The section is independent of the global HTTP Archive edition. Read [Jana Grazley’s account of the City’s archiving process](https://www.vancouverarchives.ca/2017/05/18/preserving-the-citys-website-with-archive-it/) and the [WARC specification](https://iipc.github.io/warc-specifications/specifications/warc-format/warc-1.1/#revisit).

The full report in `web/vancouver-crawl.json` covers 160,426 records across six seed groups. The first file in seed and segment order (group 1, segment 00000) matches the 15,029 records and 15 reference dates in the earlier `web/vancouver.json` example. It is already included in the full crawl. The comparison selector applies to the breakdown below the fictional replay, where the original two-field summary remains available.

- **Replay and dates.** The fictional *Harbour walks* page shows how 2019 text could rely on a stylesheet from 2018 and an image from 2017. Its year controls count the references to the selected years across all files. The number with pre-2019 reference dates rises from 1,160 of 1,458 in file 01 (79.6%) to 30,416 of 35,754 (85.1%) across the crawl. Two UTC dates, 20 and 21 April 2017, account for (11,033 + 6,447) / 35,754 = 48.9%. A date alone cannot establish whether the referenced content was available during replay.
- **[Crawl timeline](https://coolcode.ca/webhistory/?view=timeline#vancouver).** The 73 hourly bins cover 18,253 responses plus 35,754 revisits. For each interval length, compare all contiguous windows and show the first maximum. From 4 pm on 4 January to 4 am on 5 January, Vancouver time, the crawler logged 37,859 of 54,007 responses and revisits (70.1%). The separate daily totals cover every record type in UTC.
- **[File links](https://coolcode.ca/webhistory/?view=files#vancouver).** Of 5,338 revisits whose explicit target IDs matched records in this set, 2,732 cross files. File 04 points to file 02 in 1,664 cases. The diagram uses thickness to show relative counts within a selection. The CSV provides exact values including pairs with zero matches and matches within one file. An absent or unspecified target ID does not establish a broken page.
- **[Formats and sizes](https://coolcode.ca/webhistory/?view=formats#vancouver).** Compare the number of responses, the sum of their WARC block lengths and the mean block size. PDF accounts for 4,030 of 18,253 responses (22.1%) and 6,125,377,747 of 8,462,451,481 response block bytes (72.4%). The full compressed delivery, counting all record types, totals 7,128,315,372 bytes. Display sizes use decimal units. HTTP status codes describe saved responses.

The view links open each section at its default controls. There is no request to a local replay server. To review a new aggregate, compare the helper output below with the saved edition, retain any earlier summary, and run the tests, build and browser checks under **Expand or customize**. Check every denominator, age bin, visible finding, date, dataset description and public field before changing a historical edition.

### Reproducing the counts across the delivery

The offline helper in `scripts/vancouver_stats.py` runs with Python 3.10 or later, without installing packages or starting a replay server. Give it the original directory and the file count and total compressed bytes from a trusted delivery inventory. For example, in a shell with those variables set, run

```sh
python3 -I scripts/vancouver_stats.py "$ORIGINALS" --files "$FILE_COUNT" --bytes "$COMPRESSED_BYTES" --checksums "$MANIFEST" > summary.json
```

Omit `--checksums "$MANIFEST"` if there is no local sha256sum manifest. The helper reads only the selected directory and matches the original naming scheme for collection 8849, job 725731. It groups by seed and segment because each seed has its own numbering. It checks for gaps, duplicate files, bad framing and gzip errors. It verifies any supplied checksums and compares every segment 00000 with the published example. Check for exactly one match before interpreting the comparison. The offline report does not change the published edition.

Only aggregate JSON goes to standard output. File numbers are local ordinals in seed and segment order. The script keeps temporary matching keys in memory. It exports no filenames, seed IDs, URLs, response text, record IDs or digests. Never commit the original delivery or a local checksum manifest.

- Record days and reference dates are UTC. Age measures the difference in UTC calendar dates. Missing and invalid reference dates are counted separately.
- Hourly and scheme counts include responses and revisits. Distinct HTTP(S) targets use exact target URI bytes across those two types. A target may be an image or script. It need not represent a page.
- HTTP status and format are for response records only. Classification uses at most the initial 64 KiB of a block and fixed format groups. Unknown headers are counted explicitly. Block sizes include HTTP headers where present.
- Direct links match an explicit WARC-Refers-To ID to one WARC-Record-ID anywhere in the set. File pairs use source file then target file. The separate content comparison tests exact WARC-Payload-Digest header equality against response records. A same-file match takes precedence if both locations match. Neither measure verifies replay or identifies every dependency.

## Dot-com Ledger section

[Open Dot-com Ledger](https://coolcode.ca/webhistory/dotcomledger/) · [Source, inputs and refresh instructions](merged/dotcomledger/README.md) · [Original revision](https://github.com/jsdyer/dotcomledger/tree/00493c9fc5ab5bd8a035035690ab5f6a828bcf39)

Maintain this section in `merged/dotcomledger/`. The host build runs its offline build before publishing both tools together. Existing URLs under `/dotcomledger/` redirect to the same relative paths in the section. Keep its original counter ID, saved settings and data filenames so Web History can report the two sections separately and together. The archived repository holds earlier commits. This section has no scheduled collector.

```sh
(cd merged/dotcomledger && node --test tests/*.test.mjs && python3 -m unittest discover -s tests && python3 scripts/build.py && python3 tests/browser_smoke.py)
python3 scripts/build.py
```
