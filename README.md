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

The example page, *Harbour walks*, is fictional. Its HTML (2019), stylesheet (2018) and illustration (2017) show what it could look like to replay content from several years. The buttons change only this illustration and the count of revisits whose reference year falls inside the chosen window. The example makes no network request to a replay server. The dates do not establish that the referenced records are available or that any page is broken.

The figures below the example always cover the full segment. Group by `WARC-Type` for all 15,029 records. For the 1,458 revisits, group `WARC-Refers-To-Date` by UTC date or year. For example, 506 point to 20 April 2017 and 386 to 11 July 2018. Together these two dates account for 892 / 1,458 (61.2%). To count pre-2019 references add 602 from 2017 and 558 from 2018, then divide by 1,458 (79.6%). CSV exports contain the selected grouping, count, denominator and percentage. A page or file may appear in multiple records.

To reproduce these figures, tally only those two fields for the named segment and compare the result with `web/vancouver.json`. Keep original pages, URLs, headers and payloads out of the repository. Read [Jana Grazley’s account of the City’s archiving process](https://www.vancouverarchives.ca/2017/05/18/preserving-the-citys-website-with-archive-it/) and the [WARC specification](https://iipc.github.io/warc-specifications/specifications/warc-format/warc-1.1/#warc-refers-to-date).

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
