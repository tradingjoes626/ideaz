"""Fetch the latest S&P 500 close and write it to market.json for Santa Rally 3D.

Usage: python scripts/update_market.py santa-rally/market.json
Tries Yahoo Finance first, then Stooq. If both fail, it exits with an error and the old file is kept.
"""
import csv
import datetime as dt
import io
import json
import sys
import urllib.request

OUT = sys.argv[1] if len(sys.argv) > 1 else "market.json"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) santa-rally-updater"}


def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")


def from_yahoo():
    raw = get("https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?range=10d&interval=1d")
    res = json.loads(raw)["chart"]["result"][0]
    off = res["meta"].get("gmtoffset", 0)
    pts = [(t, c) for t, c in zip(res["timestamp"], res["indicators"]["quote"][0]["close"]) if c is not None]
    if len(pts) < 2:
        raise ValueError("Yahoo returned too few closes")
    (t1, c1), (_, c0) = pts[-1], pts[-2]
    day = dt.datetime.fromtimestamp(t1 + off, dt.timezone.utc).date().isoformat()
    return c1, c0, day


def from_stooq():
    text = get("https://stooq.com/q/d/l/?s=%5Espx&i=d")
    rows = [r for r in csv.DictReader(io.StringIO(text)) if r.get("Close") not in (None, "", "N/D")]
    if len(rows) < 2:
        raise ValueError("Stooq returned no usable data: " + text[:80].replace("\n", " "))
    return float(rows[-1]["Close"]), float(rows[-2]["Close"]), rows[-1]["Date"]


for source in (from_yahoo, from_stooq):
    try:
        close, prev, day = source()
        break
    except Exception as e:  # try the next source
        print(f"{source.__name__} failed: {e}")
else:
    sys.exit("All data sources failed; keeping the old market.json")

data = {"symbol": "S&P 500", "close": round(close, 2), "chg": round((close / prev - 1) * 100, 2), "date": day}
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2)
    f.write("\n")
print("Updated:", data)
