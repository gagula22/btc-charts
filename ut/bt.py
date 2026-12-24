import json, collections, statistics as st
from wy_break import *
K=json.load(open('/tmp/K.json'));K.pop('SPCXB',0)
res=collections.defaultdict(list); al=[]
for s,k in K.items():
    last=-99
    for i in range(125,len(k)-31):
        if k[i][2]<=max(x[2] for x in k[i-30:i]): continue
        if i-last<5: continue
        last=i
        n=name(k,i,now=i+3)
        b=n.get("back") or i+3 if n["t"]!="none" else i
        # price path 30 days after the moment of naming: which comes first, below the middle / above the top
        o=None
        if n["t"] not in("none",):
            r=n["r"]; top=max(x[2] for x in k[i:b+1]); mid=(r["hi"]+r["lo"])/2
            for j in range(b+1,b+31):
                if j>=len(k): break
                if k[j][4]>top:o="up";break
                if k[j][4]<mid:o="down";break
        f=lambda d:k[min(b+d,len(k)-1)][4]/k[b][4]-1
        res[n["t"]].append((o,f(10),f(30),k[i][0]))
# base: any day closing just under a 30-day high's range? use all days
base=[(k[i+10][4]/k[i][4]-1,k[i+30][4]/k[i][4]-1) for k in K.values() for i in range(125,len(k)-31)]
print('all days',len(base),'10d med %.1f%% 30d med %.1f%%'%(100*st.median(x[0] for x in base),100*st.median(x[1] for x in base)))
for t,v in res.items():
    c=collections.Counter(x[0] for x in v)
    print(t,len(v),dict(c),'10d med %.1f%% neg %.0f%% | 30d med %.1f%% neg %.0f%%'%(100*st.median(x[1] for x in v),100*st.mean(x[1]<0 for x in v),100*st.median(x[2] for x in v),100*st.mean(x[2]<0 for x in v)))
