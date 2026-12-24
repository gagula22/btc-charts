import sys,json,zlib,base64
sys.path.insert(0,"scripts")
import new_highs as n
from concurrent.futures import ThreadPoolExecutor
on=n.binance_usdt(); C,_=n.coin_list(); u=[]
for c in C:
    s=c["sym"]
    if s in u or s in n.STABLE or s in n.WRAPPED or s not in on: continue
    u.append(s)
    if len(u)>=100: break
ev={e["sym"] for e in n.load(n.OUT,{}).get("events",[])}
u+=[s for s in ev if s not in u]
def k(s):
    for i in range(3):
        try: return [[int(x[0])//86400000]+[float("%.6g"%float(x[j])) for j in (1,2,3,4,7)] for x in n.get_json(f"{n.BIN}/api/v3/klines?symbol={s}USDT&interval=1d&limit=900")]
        except Exception as e: err=e
    return []
with ThreadPoolExecutor(6) as ex: K=dict(zip(u,ex.map(k,u)))
print("P",len(K),sum(map(len,K.values())))
b=base64.b64encode(zlib.compress(json.dumps(K,separators=(",",":")).encode(),9)).decode()
for i in range(0,len(b),8000): print("BLOB",b[i:i+8000])
