import sys,collections
sys.path.insert(0,"scripts")
import stock_scan as s, yfinance as yf, datetime as dt
print("P now",dt.datetime.now(dt.timezone.utc))
q=s.ask(("gt","intradayprice",3),("gt","intradaymarketcap",20_000_000_000),("gt","avgdailyvol3m",100_000))
sy=sorted(q)[:200]+["SPY","QQQ","IWM","XLK","GLD"]
b=s.candles(sy)
c=collections.Counter(x["d"][-1] for x in b.values()); print("P last day",c, "SPY",b["SPY"]["d"][-2:])
df=yf.download(["AAPL","CSCO","SPY"],period="5d",interval="1d",auto_adjust=False,group_by="ticker",progress=False); print("\n".join("P "+l for l in df.to_string().split("\n")))
print("P keys",{k:v for k,v in q["CSCO"].items() if "regular" in k or "Day" in k})
n=0
top=max(c)
for x in sy[:200]:
    if x in b and b[x]["d"][-1]==top:
        a=b[x];y=q[x]; d=[y.get("regularMarketOpen"),y.get("regularMarketDayHigh"),y.get("regularMarketDayLow"),y.get("regularMarketPrice"),y.get("regularMarketVolume")]
        e=[a[k][-1] for k in "ohlcv"]
        if None in d or any(abs(m/w-1)>.0005 for m,w in zip(d[:4],e[:4])) or abs(d[4]/e[4]-1)>.02:
            n+=1
            if n<12: print("P diff",x,d,e)
print("P differ",n)
