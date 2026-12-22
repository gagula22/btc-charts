import urllib.request, json, time, base64, zlib
def g(u, raw=False):
    with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "btc-charts"}), timeout=60) as r:
        b = r.read(); return b.decode() if raw else json.loads(b)
out={}
for s in ("utxo_count","transfer_volume_sum_24h","transfer_volume_sum_24h_usd","date","nvt","tx_volume_sum_24h","sent_volume_sum_24h"):
    try:
        j=g(f"https://bitview.space/api/series/{s}/day1"); out[s]=j; print("P",s,j["start"],j["end"],j["data"][:2],j["data"][-3:])
    except Exception as e: print("P ERR",s,str(e)[:100])
for q in ("volume","nvt","velocity","change_output","entity"):
    try: print("P S",q,g(f"https://bitview.space/api/series/search?q={q}&limit=60",True)[:1500])
    except Exception as e: print("P ERR",q,e)
for n in ("utxo-count","estimated-transaction-volume-usd","estimated-transaction-volume"):
    try: print("P BC",n,[(time.strftime("%m-%d",time.gmtime(x["x"])),x["y"]) for x in g(f"https://api.blockchain.info/charts/{n}?timespan=30days&sampled=false&format=json")["values"]][-3:])
    except Exception as e: print("P ERR BC",n,e)
b=base64.b64encode(zlib.compress(json.dumps(out).encode(),9)).decode()
for i in range(0,len(b),4000): print("BLOB",b[i:i+4000])
