# Web History

[Compare web pages across time](https://coolcode.ca/webhistory/). A fixed edition of HTTP Archive’s global web crawls makes the comparison independent of any particular current month's report.

<!-- coolcode:guide -->
Try the same page weight on a 53.2 kb/s modem and a faster connection. Open Slow Web to replay the transfer. Switch to JavaScript and select the 90th percentile, or explore when half of requests used HTTPS. Select two crawl dates and compare desktop with mobile. The sample of sites changes over time.
<!-- /coolcode:guide -->

## Sources and methods

[HTTP Archive](https://httparchive.org/) publishes the [page weight](https://httparchive.org/reports/page-weight), [State of the Web](https://httparchive.org/reports/state-of-the-web), [images](https://httparchive.org/reports/state-of-images) and [progressive web app](https://httparchive.org/reports/progressive-web-apps) reports. See the [project’s reuse guidance](https://discuss.httparchive.org/t/what-are-the-rights-licensing-for-data-in-http-archive/1924). Adapted by CoolCode from public summaries. HTTP Archive has no affiliation with this tool.

The importer reads the public CDN time series at `https://cdn.httparchive.org/reports/{metric}.json` without a key. Archive date and client identify rows within each series. Each metric in `web/data.json` retains the source address, report, explanation, unit, column names and two arrays keyed by ISO date (desktop, mobile). Sizes are the report’s KB (1,024 bytes). Counts, shares and percentiles have different denominators. In particular a percentile for one resource cannot be added to another to reconstruct a page. HTTP/3 support differs from observed HTTP/2 use. Gaps and changed samples can move the curves. The simulated transfer assumes a sustained nominal line rate with no overhead. A Canadian visitor can enter their own line speed. There is no inference about Canadian page sizes.

Browser controls and calculations use the saved dataset. A link stores the selection in the URL fragment. Slow Web receives only the transfer settings when its link is followed. No clipboard access or storage is required. The standard CoolCode navigation and counter remain enabled.

## Expand or customize

Configure series in `scripts/import_reports.py` and connection speeds in `web/model.mjs`. The client derives menus and coverage from the edition. Review any new units or definitions first. For a new closed edition, set the cutoff and update the visible date range, metadata, tests and source documentation together. Run `python3 scripts/import_reports.py` for a new capture or pass a folder of saved report JSON files as the first argument to import them offline. Input files may be compressed. Only a complete validated edition replaces the previous file. There is no recurring download or new API credential.

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v` and `python3 scripts/build.py`. Preview with `python3 -m http.server -d dist`. Install the tests’ Playwright package and Chromium to run `python3 tests/browser_smoke.py`. Commit updated sources and the edition together to main. The Pages workflow tests and publishes the application. Run workflow on main republishes the checked-in edition without fetching the archive.

## Vancouver archive example

[Follow the older captures](https://coolcode.ca/webhistory/#vancouver) in a single file from the City of Vancouver Archives, [Archive-It collection 8849](https://archive-it.org/collections/8849), job 725731, 2–5 January 2019, segment 00000. The archive provided permission to show aggregate crawl metadata. The static example is independent of the global HTTP Archive importer.

The record view groups by WARC-Type. The other view groups revisit records by the calendar year in WARC-Refers-To-Date. The pre-2019 share is the sum of the 2017 and 2018 counts divided by the total number of revisits. A reference can point outside the segment. Do not interpret it as a broken page. To reproduce the example, tally only these two fields for the named segment and compare the result with `web/vancouver.json`. Keep original pages, URLs, headers and payloads out of the repository.
