"""Generate a compact annual comparison without duplicating any source editions."""
import json


def years(catalogue, sizes, compatibility):
    edition = catalogue["editions"][-1]
    arcade = catalogue["libraries"].index("arcade")
    platforms = {edition["platforms"].index(name): name for name in ("Flash", "HTML5")}
    groups = {}
    for library, platform, _, year, count in edition["rows"]:
        if library != arcade or not year:
            continue
        row = groups.setdefault(year, {"Flash": 0, "HTML5": 0})
        if platform in platforms:
            row[platforms[platform]] += count

    # Choose the last observed desktop median, even where a later crawl
    # in the same year reports only a mobile sample.
    field = sizes["fields"].index("p50")
    pages = {}
    for date, (desktop, _) in sorted(sizes["rows"].items()):
        if desktop and desktop[field] is not None:
            pages[date[:4]] = {"date": date, "kb": desktop[field]}
    first = min(release[1] for family in compatibility["browsers"].values()
                for release in family["versions"])
    return {"edition": edition["date"], "games": groups, "pages": pages,
            "browserFirst": first[:7], "browserLast": compatibility["edition"][:7]}


def write_years(stage):
    def read(path):
        return json.loads((stage / path).read_text(encoding="utf-8"))

    summary = years(read("pluginera/data/catalogue.json"),
                    read("data.json")["metrics"]["bytesTotal"],
                    read("browserwars/data/compat.json"))
    (stage / "game-years.json").write_text(
        json.dumps(summary, separators=(",", ":"), sort_keys=True) + "\n", encoding="utf-8")
