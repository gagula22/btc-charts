import json, collections, statistics as st, datetime as d
from wy_break import *
K=json.load(open('/tmp/K.json'));K.pop('SPCXB',0)
D=lambda x:str(d.date(1970,1,1)+d.timedelta(x))
al=[]
for s,k in K.items():
    last=-99
    for i in range(125,len(k)-1):
        if k[i][2]<=max(x[2] for x in k[i-30:i]) or i-last<5: continue
        last=i; n=name(k,i,now=min(len(k)-1,i+40)); al.append((s,i,n))
json.dump([(s,i,{**n,'r':n['r']}) for s,i,n in al],open('/tmp/al.json','w'))
base=[(k[i+10][4]/k[i][4]-1) for k in K.values() for i in range(125,len(k)-11)]
print('base 10d med %.1f%% neg %.0f%%'%(100*st.median(base),100*st.mean(x<0 for x in base)),collections.Counter(n['t'] for _,_,n in al))
for t in('ut','utad','uta','false'):
  for S in('ok','cancel','open'):
    v=[(s,i,n) for s,i,n in al if n['t']==t and n['state']==S]
    f=[]
    for s,i,n in v:
        k=K[s]; a=n['at'] or n['back']
        if a+10<len(k): f.append(k[a+10][4]/k[a][4]-1)
    dd=len({D(K[s][i][0])[:7] for s,i,n in v})
    if f: print(t,S,len(v),'months',dd,'10d after: med %.1f%% neg %.0f%%'%(100*st.median(f),100*st.mean(x<0 for x in f)),'days to decide',st.median((n['at'] or n['back'])-n['back'] for *_,n in v))
nr=[(s,i,n) for s,i,n in al if n['t']=='none'];print('none: no range',sum(n['r'] is None for *_,n in nr),'inside bigger range',sum(n['r'] is not None for *_,n in nr))
fb=[n['t'] for s,i,n in al if K[s][i][4]<=max(x[2] for x in K[s][i-30:i])];print('old rule "suspected UT":',len(fb),collections.Counter(fb))
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
import random;random.seed(4)
fig,ax=plt.subplots(5,3,figsize=(21,27));
for row,t in enumerate(('ut','utad','uta','sos','false')):
    v=[x for x in al if x[2]['t']==t and x[1]+35<len(K[x[0]])]
    for a,(s,i,n) in zip(ax[row],random.sample(v,3)):
        k=K[s];r=n['r'];lo=max(0,r['a']-60);
        for j in range(lo,min(len(k),i+35)):
            x=k[j];c='g' if x[4]>=x[1] else 'r';a.plot([j,j],[x[3],x[2]],c=c,lw=.7);a.plot([j,j],[x[1],x[4]],c=c,lw=2.6)
        a.hlines([r['hi'],r['lo']],r['a'],i+5,colors='b');a.axvline(i,c='orange',ls=':');a.set_title(f"{t} {n.get('state','')} {s} {D(k[i][0])} L{r['L']} {n['ctx']}")
plt.tight_layout();plt.savefig('/tmp/ut.png',dpi=55)
