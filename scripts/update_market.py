"""Fetch the latest S&P 500 close and write it to market.json for Santa Rally 3D.

Usage: python scripts/update_market.py santa-rally/market.json
If the data source fails, the script exits with an error and the old file is kept.
"""
import csv
import io
import json
import sys
import urllib.request

OUT = sys.argv[1] if len(sys.argv) > 1 else "market.json"
SYMBOL = "^spx"  # S&P 500 on Stooq
URL = f"https://stooq.com/q/d/l/?s={SYMBOL}&i=d"

req = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0 (santa-rally updater)"})
with urllib.request.urlopen(req, timeout=30) as r:
    text = r.read().decode("utf-8", "replace")

rows = [row for row in csv.DictReader(io.StringIO(text)) if row.get("Close") not in (None, "", "N/D")]
if len(rows) < 2:
    sys.exit("Not enough data from the source; keeping the old market.json")

last, prev = rows[-1], rows[-2]
close = round(float(last["Close"]), 2)
prev_close = float(prev["Close"])
data = {
    "symbol": "S&P 500",
    "close": close,
    "chg": round((close / prev_close - 1) * 100, 2),
    "date": last["Date"],
}

with open(OUT, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2)
    f.write("\n")
print(data)
