**[This section now runs in Web History](https://coolcode.ca/webhistory/dotcomledger/).** Run the commands below from `merged/dotcomledger/`. Publish through the [host build](../../README.md). The original address remains a permanent shortcut.

# Dot-com Ledger

[Open the comparison](https://coolcode.ca/dotcomledger/) · [Read the source data](web/data/ledger.json)

Compare 18 early web companies across 87 annual records from 1999 through 2003. Follow a pair over time, rank companies by margin in one year or spot a turnaround across the whole collection. Download the underlying records with their original filing links as CSV.

<!-- coolcode:guide -->
CNET earned $371.10 per US$100 of revenue in 1999 despite an operating loss of $54.42 per $100. Choose All companies and filter for opposite results to find five more cases. CNET’s filing explains the gains on Snap.com and Vignette.
<!-- /coolcode:guide -->

## Try these comparisons

- [Amazon and eBay in 2000](https://coolcode.ca/dotcomledger/#company=amazon&vs=ebay&year=2000&metric=net) compares a retailer with a marketplace.
- [Netflix and Webvan](https://coolcode.ca/dotcomledger/#company=netflix&vs=webvan&year=2000&metric=operating) compares two delivery businesses. Webvan’s coverage ends with 2000. A missing year has no value in the table.
- [Google and Yahoo! in 2001](https://coolcode.ca/dotcomledger/#company=google&vs=yahoo&year=2001&metric=net) shows how quickly the direction of the two margins changed.
- [CNET and RealNetworks in 1999](https://coolcode.ca/dotcomledger/#company=cnet&vs=realnetworks&year=1999&metric=net) both show a net profit. Switch to operating income and both show losses.
- [Ask Jeeves and Google in 2003](https://coolcode.ca/dotcomledger/#company=askjeeves&vs=google&year=2003&metric=operating) trade places when you switch between operating and net margins.

## Find a turnaround

Select **All companies** below the comparison. The profit table shows signed dollars per US$100 of revenue or just the signs on narrow screens. A dot is a missing record. Choose a cell to open the comparison and inspect the original SEC filing. With a keyboard, Tab moves between companies, the arrow keys move between recorded years, and Enter opens the result.

- **Loss to profit** and **Profit to loss** check consecutive calendar years for a strict sign change on the selected measure. A missing year or a zero breaks the sequence.
- **Net and operating disagree** finds a profit on one measure and a loss on the other in the same year. Six records meet this test. Changing the measure changes the displayed numbers while keeping those same six matches.
- Gold outlines mark the matching years. Other years for those companies stay visible. The last row shows profitable companies divided by companies with a record for the year among the displayed rows. For example, eight of 17 companies reported a net profit in 2003. Webvan has no data for that year.
- Choosing a cell makes that company the new base. The previous base stays as its peer if available. If neither of the current companies can form a pair with the new base that year, the first eligible peer in the source data fills in. Shared links preserve the resulting pair, year and measure. The table filter stays in the current tab.

## Data and interpretation

This fixed historical selection was reviewed December 24, 2026. Each company-year row points to a source key with its direct SEC archive URL and table name in [ledger.json](web/data/ledger.json). The links in the results take you to the cited filings. These are nominal consolidated annual figures in thousands of US dollars for years ended December 31.

- Amazon, CNET, DoubleClick, EarthLink, eBay, Monster Worldwide, Netflix, Overstock, Priceline and RealNetworks use the selected financial data in their 2003 Forms 10-K. We take total sales or revenues as labelled by each issuer. Monster’s figures cover the entire company, including its advertising businesses.
- Yahoo! uses the 2001 Form 10-K for 1999 and 2000, then the 2003 Form 10-K for 2001–2003. Both provide the consolidated operating result.
- Akamai, Ask Jeeves, InfoSpace, iVillage and VeriSign also use 2001 filings for 1999–2000 and 2003 filings for 2001–2003. The earlier Ask Jeeves and VeriSign figures come from selected financial data. The others come from consolidated statements of operations. Ask Jeeves later moved Jeeves Solutions to discontinued operations, so the revenue basis changes across this boundary.
- The signed net result includes discontinued operations where reported, even when the revenue figure covers only continuing operations. For instance, iVillage’s 1999 net loss was $93.001 million including discontinued operations, before its preferred dividend. The company reported a smaller $82.130 million loss from continuing operations alone.
- Google uses the selected consolidated figures in its 2004 IPO prospectus. Only full annual columns are included.
- Webvan uses the 2000 Form 10-K for 1999 and 2000. Its first year of sales included a partial year of trading. The full filing is in text format.

The figures preserve the cited reports’ presentation. Later filings may restate amounts. Each comparison uses reported income or loss from operations or consolidated net income or loss before preferred shareholder allocations. Dividing that signed result by revenue and multiplying by 100 gives the dollars earned or lost per US$100 of reported revenue. For Amazon in 2000, −1,411,273 ÷ 2,761,983 × 100 gives −51.10 after rounding. Differences use unrounded margins. Each pair and the annual list have separate shared linear scales centred at zero.

A marketplace may record fees and a retailer the entire selling price. Revenue definitions, one-time charges and acquisitions matter. Extreme ratios can reflect a small denominator. This is a selected history, with no claim of industry-wide coverage. The ledger excludes stock prices, investment returns and cash flow.

## Privacy

Calculations and CSV generation run locally. There are no saved preferences or third-party data requests on load. The URL fragment contains only company IDs, a year and a measure. The shared CoolCode header supports site navigation and aggregate visit counts. Opening a filing contacts the SEC.

## Expand or customize

Edit [web/data/ledger.json](web/data/ledger.json). Add a source under `sources` with a descriptive label and direct HTTPS URL under the SEC EDGAR data archive. Add a company with a unique lowercase ID, name, business model, context note and sorted years. For each record transcribe `year`, strictly positive `revenue`, signed `operating` and `net` in whole US$ thousands and the source key. Check each sign, unit, year column and label against the original filing. Verify at least one other issuer covers each year. Preserve prior records and history in Git. Retain the old source when introducing a later edition.

Set a starting pair in the first entry of `presets`. Additional examples use a label, company ID, comparison ID in `vs`, shared year and `net` or `operating` metric. Controls and counts follow the records automatically. Update `reviewed` only after a source review. If coverage changes, revise this README, the catalogue copy in `tool.json` and relevant tests. There is no scheduled collection or network refresh.

Use Python 3.12+ and Node 24+. Run the following from the project root.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m http.server 8000 --directory dist
```

Preview at http://localhost:8000/. For browser tests, install `python3 -m pip install -r tests/browser-requirements.txt`, run `python3 -m playwright install chromium`, then `python3 tests/browser_smoke.py`. Set `CHROMIUM_PATH` for an existing binary.

Push reviewed changes to main to run the checks and publish the static build through GitHub Pages. Pull requests run checks without publishing. Follow the [CoolCode lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) for catalogue and operational registration.
