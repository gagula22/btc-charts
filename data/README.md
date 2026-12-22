This folder is filled automatically by GitHub Actions. Do not edit by hand.

- Most files: `scripts/fetch_data.py` and the scripts around it, every 15 minutes (`update-data.yml`).
- `stockscan.json`, `stocksectors.json`: `stock-scan.yml`, Tuesday to Saturday before dawn (Israel). Format: HANDOFF.md §15.
- `morning/`: the Google-sheet copy and the picture of the morning e-mail (`morning-sheet.yml`). `config.json` holds the web-app address and is the only file here edited by hand.
- `alerts/`, `paper/`: the crypto e-mails, the engine's track record and the paper-trading bot.
- `stocks-meta.json`: name, sector, industry and country of ~1,000 stocks (Nasdaq, 17.12.26). Read only, used by `scripts/fetch_bubbles.py`; do not delete.
- `stockmarket.json`, `stockabove.json`, `stockcards.json`: `stock-market.yml`, after the daily stock scan. Format: HANDOFF.md §15.5.
