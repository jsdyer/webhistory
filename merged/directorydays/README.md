# Directory Days

[Browse the directory](https://coolcode.ca/webhistory/directorydays/) · [Compare Canadian places](https://coolcode.ca/webhistory/directorydays/#places) · [Branch data](web/data/directory.json) · [Place data](web/data/localities.json)

<!-- coolcode:guide -->
In Canadian places, open Brantford. Its 2015 folder had 129 .ca listings and 128 .com listings. Switch to distinct hostnames and .com wins 125 to 99. Turn on the filter for places where the lead changes to find two more examples with at least 100 listings.
<!-- /coolcode:guide -->

Look up angelfire.com. Editors filed 23,347 of its links across 2,132 grouped branches. A shared hosting domain can represent thousands of individual pages. Pin Computers and switch to Video games to compare the share of distinct hosts that also appeared in a later top million.

## Canadian places

[Brantford](https://coolcode.ca/webhistory/directorydays/#place=Ontario/Brantford) had 276 listings on 242 distinct hostnames. The top repeat, granderie.ca, accounted for 13 listings. Pick that host to confirm that all 13 listings were in Brantford. Compare it with rcsd.ca in Regina, where 21 of its 24 DMOZ listings appeared. [Switch to the host ranking](https://coolcode.ca/webhistory/directorydays/#place=Ontario/Brantford&unit=hosts&flips=1) and compare with Sudbury, where the lead changes in the other direction. [Fredericton](https://coolcode.ca/webhistory/directorydays/#place=New_Brunswick/Fredericton) had the highest .ca share of the 75 folders with at least 100 listings, with 68 of 126 (54.0%).

The 22 March 2015 edition has 52,285 eligible placements under the 13 provincial and territorial Localities branches of Top/Regional/North_America/Canada. Of those, 52,259 fall in 2,471 named folders. We exclude the 26 filed above a place. These English-language folders include towns, cities and some regions. They reflect editors’ coverage, which varies by region and language. The suffix alone cannot establish where a site or its owner was based.

Each place includes its subfolders. A share divides the count ending in .ca or .com by **all** listings or **all** distinct normalized hostnames in that place. A host can count once in each of several places. Other endings stay in the denominator. We rank exact shares, then larger totals, then folder IDs. The switch filter requires opposite leads, excluding ties. The minimum always counts listings. Typing a name starts a search across all sizes. Export includes every filtered row in ranking order. Link to this view includes the selected folder and filters, including any search text, in the URL fragment.

The supplement reads raw paths before the branch rollup. In seven provinces, DMOZ filed places under an initial letter. The other six provinces or territories filed them directly under Localities. The original browser groups the latter by topic, so those 373 place cards open the parent Localities branch. Every card shows the full underlying path. The JSON rows give region, path below Localities, listings (total, .ca, .com), distinct hosts (total, .ca, .com), then optionally the most repeated hostname and its listing count. An alphabetical tie-break selects the first host.

## Scope and credit

The [DMOZ contributors’ 2015 RDF edition](https://archive.org/details/dmoz-rdf-20150327) is marked [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). DMOZ contributors created the directory. CoolCode grouped its categories, removed page addresses and descriptions, normalized hostnames, and calculated the comparisons. Source extraction uses the March 22 content dump, archived March 27. It counts placement elements inside Topic, including link1. ExternalPage descriptions are separate records, so their count need not match the placements.

For each eligible HTTP(S) listing, keep an ASCII hostname, lowercased, with the first www and trailing dot removed. Reject credentials, missing or malformed hosts, numeric addresses and unsupported schemes. Non-ASCII names use Python’s IDNA encoder. The input has 3,792,457 placement elements under Top, of which 3,789,421 map to 2,686,752 distinct hosts. A parent counts all descendant placements and deduplicates their hostnames across branches. Some categories have direct placements. The original grouping is condensed to three levels, with additional depth for Internet, Software, Video Games and Canada. For Canadian localities with an initial letter folder, the browser folds that level into the place name. Empty paths are omitted from browsing. Representative examples are selected by the smallest CRC32 values for a stable sample.

Comparison uses the [Tranco list N4ZGW](https://tranco-list.eu/list/N4ZGW), generated 23 December 2026. Credit to Victor Le Pochat, Tom Van Goethem, Samaneh Tajalizadehkhoob, Maciej Korczyński and Wouter Joosen, “Tranco: A Research-Oriented Top Sites Ranking Hardened Against Manipulation”, NDSS 2019. Only exact hostname membership is compared. Visitors should avoid interpreting the result as a survival rate. Domain ownership and content change, some addresses refer to shared hosting, and many active domains never make the ranking.

The branch file holds rows indexed by ID. Fields are path, original topics, placements, ranked placements, hosts, ranked hosts, placement counts for com, org, net, ca and all other endings, then up to eight example hosts. The numbered .bin assets are gzip-compressed JSON objects keyed by hostname, with placement count, grouped branch count, ranking match flag and up to 25 branch IDs in archive order. Bucket numbers use a polynomial mod 64. The browser requests one block for each lookup and never connects to the entered host. The explicit external link opens the Wayback Machine.

## Expand or customize

Start in `merged/directorydays/` in the Web History repo. Use recent Python 3, curl and Node 22+. Store source data outside this repository. The extractor downloads validated ranges of one WARC record, decompresses the outer and inner streams, and checks the release date and counts. See scripts/read_archive.py for offsets from the archive's CDX index. Reproduction uses the content file only.

```sh
python3 scripts/extract.py /tmp/dmoz-20150322
python3 scripts/catalogue.py /tmp/dmoz-20150322
python3 scripts/localities.py /tmp/dmoz-20150322
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
cd ../..
python3 scripts/build.py
python3 merged/directorydays/tests/browser_smoke.py
```

Edit `web/data/guide.json` for branch presets and example names. In `places`, set `examples` to region/place IDs from the data (omit the initial folder). The first is the default. Set `pageSize`, `minimums` and `defaultMinimum` there. Keep 1 as the all-sizes option and include the default threshold. For a place-only rebuild, the extractor’s cache and the existing matching directory.json are sufficient. Run `scripts/localities.py` with that cache path, then run the tests and build above. The script verifies source counts, province totals and distinct host totals before replacing the supplement.

For another release keep this edition intact, use a separate cache, recheck WARC offsets, input counts and case handling, then publish a separate version of the index with independent IDs. Test with a known host and missing host before committing source, data and documentation to main. Web History’s Pages job tests and publishes the combined offline build at `/webhistory/`. Check this section at `/webhistory/directorydays/`. Verify the live URL and refresh the CoolCode catalogue and guide. This fixed historical comparison has no scheduled collector.
