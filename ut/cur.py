import json,datetime as d
from wy_break import *
K=json.load(open('/tmp/K.json'))
ev=json.load(open('/home/claude/btc-charts/data/newhighs.json'))['events'];seen={}
for e in ev: seen.setdefault((e['day'],e['sym']),[]).append(e)
def cur():
    for (day,s),es in sorted(seen.items(),reverse=True):
        dn=(d.date.fromisoformat(day)-d.date(1970,1,1)).days;k=K[s];i=next((j for j,x in enumerate(k) if x[0]==dn),None)
        yield day,s,es,k,i,(name(k,i,now=max(i,len(k)-2)) if i and i>61 else None)
if __name__=='__main__':
    for day,s,es,k,i,n in cur():
        if not n: print(day,s,'short');continue
        r=n['r'];ch=k[i-1][4]/k[i-31][4]-1
        print(day,s,es[0].get('close_state'),n['t'],n.get('state'),n.get('ctx'),r and (r['L'],round(r['hi'],7),round(r['lo'],7),len(r['up']),len(r['dn'])),'back',n.get('back') and n['back']-i,'30d chg %.0f%%'%(100*ch),'rv',round(n.get('rv',0),2),'last',k[-1][4])
