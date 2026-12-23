import sys,collections
sys.path.insert(0,"scripts")
import stock_scan as s, yfinance as yf, pandas as pd, datetime as dt
print("P now",dt.datetime.now(dt.timezone.utc))
i=pd.to_datetime(["2026-12-21","2026-12-22"]); f=pd.DataFrame({"Low":[1,1.],"High":[2,2.],"Close":[1.5,float("nan")]},index=i)
assert s.fill_close(f,("2026-12-22",1.7))["Close"].iloc[-1]==1.7 and s.fill_close(f,("2026-12-21",1.7))["Close"].isna().iloc[-1] and s.fill_close(f,("2026-12-22",3))["Close"].isna().iloc[-1]
q=s.ask(("gt","intradayprice",3),("gt","intradaymarketcap",10_000_000_000),("gt","avgdailyvol3m",100_000))
sy=sorted(q)[:400]+["SPY","QQQ","IWM","XLK","GLD","BRK-B"]
df=yf.download(sy,period="5d",interval="1d",auto_adjust=False,group_by="ticker",progress=False)
raw={x:df[x]["Close"].iloc[-1] for x in sy}; print("P raw closes missing",sum(v!=v for v in raw.values()),"of",len(sy))
b=s.candles(sy); print("P last day",collections.Counter(x["d"][-1] for x in b.values()),"SPY",b["SPY"]["d"][-1],b["SPY"]["c"][-1])
C=s.closes(sy); bad=[(x,raw[x],C.get(x)) for x in sy if raw[x]==raw[x] and (x not in C or abs(C[x][1]/raw[x]-1)>.0005)]; print("P quote differs from a published close:",len(bad),bad[:8])
s.main()
