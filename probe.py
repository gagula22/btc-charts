import urllib.request, json, time, collections
def g(u, raw=False):
    with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "btc-charts"}), timeout=40) as r:
        b = r.read(); return b.decode()[:1500] if raw else json.loads(b)
day=lambda t: time.strftime("%m-%d", time.gmtime(t))
def t(name, f):
    try: print("P", name, f())
    except Exception as e: print("P ERR", name, str(e)[:120])
for n in ("utxo-count","estimated-transaction-volume-usd","estimated-transaction-volume","output-volume"):
    t("BC "+n, lambda: [(day(x["x"]),x["y"]) for x in g(f"https://api.blockchain.info/charts/{n}?timespan=40days&sampled=false&format=json")["values"]][-40:])
t("BCstats", lambda: g("https://api.blockchain.info/stats", True))
cat=[]
try:
    c=g("https://community-api.coinmetrics.io/v4/catalog-v2/asset-metrics?assets=btc&page_size=1000")
    cat=[m["metric"] for m in c["data"][0]["metrics"]]
except Exception as e: print("P ERR cat", e)
print("P CMcat", len(cat), [m for m in cat if any(k in m for k in ("Tfr","UTXO","NVT","Vel"))])
for m in ("UTXOCnt","TxTfrValAdjUSD","TxTfrValUSD","TxTfrCnt"):
    t("CM "+m, lambda: [(r["time"][5:10], r[m]) for r in g(f"https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics={m}&frequency=1d&start_time=2026-11-15&page_size=100")["data"]])
t("bitcoin-data docs", lambda: [k for k in g("https://bitcoin-data.com/v3/api-docs")["paths"] if any(s in k.lower() for s in ("utxo","volume","transfer","nvt","tx"))][:80])
t("bitview search utxo", lambda: g("https://bitview.space/api/series/search?q=utxo_count&limit=40", True))
t("bitview search vol", lambda: g("https://bitview.space/api/series/search?q=transfer_volume&limit=60", True))
t("bitview openapi", lambda: [k for k in g("https://bitview.space/api.json")["paths"]][:120])
for s in ("utxo_count","utxo-count","transfer_volume_sum_24h_usd","sent_volume_usd"):
    t("bitview "+s, lambda: g(f"https://bitview.space/api/series/{s}/day1?start=-30", True))
# mempool blocks
tip=g("https://mempool.space/api/v1/blocks/tip/height") if 0 else int(g("https://mempool.space/api/blocks/tip/height"))
D=collections.defaultdict(lambda:[0,0,0,None,0]); h=tip; calls=0; err=0
while calls<310:
    try: b=g(f"https://mempool.space/api/v1/blocks/{h}")
    except Exception as e:
        err+=1; print("P ERR mp",h,str(e)[:80]); time.sleep(10)
        if err>8: break
        continue
    calls+=1
    if calls==1: print("P mpextras", json.dumps(b[0]["extras"])[:1500])
    for x in b:
        e=x["extras"]; d=D[day(x["timestamp"])]
        d[0]+=1; d[1]+=e.get("utxoSetChange") or 0; d[2]+=(e.get("totalOutputAmt") or 0)/1e8
        if d[3] is None: d[3]=e.get("utxoSetSize")
        d[4]+= e.get("utxoSetChange") is None
    h=b[-1]["height"]-1; time.sleep(0.35)
print("P mp calls",calls)
for k in sorted(D): print("P mp",k,D[k])
