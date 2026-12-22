import urllib.request, json, time, base64, zlib
def g(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "btc-charts"}), timeout=60) as r: return json.loads(r.read())
out={}
L=["p2pkh","p2sh","p2wpkh","p2wsh","p2tr","p2pk65","lth","sth"]
S=[x+"_transfer_volume_usd" for x in L]+["transfer_volume_usd","transfer_volume_in_profit_usd","transfer_volume_in_loss_usd","transfer_volume_sum_24h_usd"]
full=g("https://bitview.space/api/series/search?q=transfer_volume_sum_24h_usd&limit=500"); print("P",len(full),full[:150])
S+= [x for x in full if x.endswith("transfer_volume_sum_24h_usd")][:120]
for s in dict.fromkeys(S):
    try: j=g(f"https://bitview.space/api/series/{s}/day1?start=-900"); out[s]=[j["start"],[round(v) if v else 0 for v in j["data"]]]
    except Exception as e: print("P ERR",s,str(e)[:60])
    time.sleep(.3)
print("P got",len(out))
b=base64.b64encode(zlib.compress(json.dumps(out).encode(),9)).decode()
for i in range(0,len(b),4000): print("BLOB",b[i:i+4000])
