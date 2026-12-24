import json,datetime as d
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
al=json.load(open('/tmp/al.json'));K=json.load(open('/tmp/K.json'))
D=lambda x:str(d.date(1970,1,1)+d.timedelta(x))
P=[]
for t,S,m in(('utad','ok',4),('ut','ok',8),('uta','ok',8),('sos',None,4)):
    v=[x for x in al if x[2]['t']==t and x[2].get('state')==S and x[1]+35<len(K[x[0]])]
    big=['BTC','ETH','SOL','BNB','XRP','DOGE','ADA','LINK','LTC','AVAX','TRX','AAVE','UNI','DOT','SUI','HBAR','XLM','BCH','NEAR']
    v.sort(key=lambda x:(big.index(x[0]) if x[0] in big else 99)); P+=v[:m]
fig,ax=plt.subplots(6,4,figsize=(26,32));json.dump(P,open('/tmp/P.json','w'))
for q,(a,(s,i,n)) in enumerate(zip(ax.flat,P)):
    k=K[s];r=n['r']
    for j in range(max(0,r['a']-60),min(len(k),i+45)):
        x=k[j];c='g' if x[4]>=x[1] else 'r';a.plot([j,j],[x[3],x[2]],c=c,lw=.7);a.plot([j,j],[x[1],x[4]],c=c,lw=2.6)
    a.hlines([r['hi'],r['lo']],r['a'],i+45,colors='b');a.axvline(i,c='orange',ls=':');a.set_title(f"#{q} {n['t']} {s} {D(k[i][0])} L{r['L']} {n['ctx']} at+{(n.get('at') or i)-i}")
plt.tight_layout();plt.savefig('/tmp/p.png',dpi=50)
