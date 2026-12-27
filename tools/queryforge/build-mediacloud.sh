#!/usr/bin/env bash
# Refresh the Media Cloud source-country lookup from the exploration
# pipeline in ../mediacloud_explorer (a separate project: it holds the
# Media Cloud API key, the multi-hour raw export, and the venv needed to
# talk to the API — none of which belongs in this repo).
#
# Unlike build-gdelt.sh, this does not hit a network API itself — it just
# re-runs the already-fetched-and-cached local pipeline and copies the
# result here. Re-fetching from Media Cloud's API (hours, rate-limited)
# is a separate, manual step documented in that project's AGENTS.md.
#
# Pipeline (in order, all in ../mediacloud_explorer/scripts/):
#   export_all_sources.py           1.05M sources, global sweep (slow, API)
#   export_national_collections.py  sources per "<Country> - National" (API)
#   build_classified_outlets.py     drops uncurated noise, tags country
#   build_gdelt_shape_iso2.py       reshapes to domain,countrycode,cnt,
#                                    ISO 3166-1 alpha-2, written into THIS repo
#
# Usage:  ./build-mediacloud.sh    (run from the queryforge directory)

set -euo pipefail

SRC_DIR="../mediacloud_explorer"
OUT_CSV="data/mediacloud-news-outlets-by-country.csv"
OUT_COUNTS="data/mediacloud-country-counts.json"

if [ ! -f "$SRC_DIR/mediacloud-news-outlets-by-country.csv" ]; then
  echo "Not found: $SRC_DIR/mediacloud-news-outlets-by-country.csv"
  echo "Run the pipeline there first:"
  echo "  cd $SRC_DIR"
  echo "  ./mcvenv/bin/python scripts/build_gdelt_shape_iso2.py"
  exit 1
fi

mkdir -p data
cp "$SRC_DIR/mediacloud-news-outlets-by-country.csv" "$OUT_CSV"
cp "$SRC_DIR/mediacloud-country-counts.json" "$OUT_COUNTS"

# Three Libyan sites come filed under Liberia (LR). Put them right and count again.
python3 - "$OUT_CSV" "$OUT_COUNTS" <<'PY'
import collections, csv, json, sys

out, counts = sys.argv[1:]
RIGHT = {'libyaherald.com': 'LY', 'libyaobserver.ly': 'LY', 'libyatimes.net': 'LY'}
with open(out, newline='', encoding='utf-8') as f:
    rows = list(csv.reader(f))
for r in rows[1:]:
    r[1] = RIGHT.get(r[0], r[1])
with open(out, 'w', newline='', encoding='utf-8') as f:
    csv.writer(f).writerows(rows)
with open(counts, 'w', encoding='utf-8') as f:
    json.dump(dict(sorted(collections.Counter(r[1] for r in rows[1:]).items())), f, indent=0)
PY

echo "copied $(( $(wc -l < "$OUT_CSV") - 1 )) domains -> $OUT_CSV"
echo "copied country totals -> $OUT_COUNTS"
