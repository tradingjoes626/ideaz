# Trading Joes — portfolio

Static site, hosted on Cloudflare Pages (no build step).

- `index.html` — portfolio home
- `santa-rally/` — Santa Rally 3D game; `market.json` holds the Santa Index baseline
- `.github/workflows/update-market.yml` + `scripts/update_market.py` — refresh `market.json` with the latest S&P 500 close every US trading day

To add a project: make a new folder with its own `index.html`, then add a card to the Work section of `index.html`.
