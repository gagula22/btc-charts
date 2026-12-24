import json,datetime as d
from wy_break import *
from cur import cur,K
al=json.load(open('/tmp/al.json'))
B=lambda x:f'<bdi dir="ltr">{x}</bdi>'
dt=lambda x:B((d.date(1970,1,1)+d.timedelta(x)).strftime('%d.%m.%y'))
def px(v): return B('$'+(f'{v:,.0f}' if v>=1000 else f'{v:.2f}' if v>=10 else f'{v:.3g}' if v>=.001 else f'{v:.8f}'.rstrip('0')))
def svg(k,a,b,r,i,label,mid=False,at=None,lab2=''):
    W,H=560,250;s=k[a:b];hi=max(x[2] for x in s);lo=min(x[3] for x in s);p=(hi-lo)*.14;hi+=p;lo-=p*.4
    X=lambda j:10+(j-a+.5)*(W-20)/(b-a);Y=lambda v:8+(hi-v)/(hi-lo)*(H-16);w=max(1.2,(W-20)/(b-a)*.62);o=[]
    if r:
        x0,x1=X(r['a']),X(b-1);o.append(f'<rect x="{x0:.1f}" y="{Y(r["hi"]):.1f}" width="{x1-x0:.1f}" height="{Y(r["lo"])-Y(r["hi"]):.1f}" fill="#2563eb" opacity=".07"/>')
        for v in(r['hi'],r['lo']): o.append(f'<line x1="{x0:.1f}" x2="{x1:.1f}" y1="{Y(v):.1f}" y2="{Y(v):.1f}" stroke="#2563eb" stroke-width="1.4"/>')
        if mid: v=(r['hi']+r['lo'])/2;o.append(f'<line x1="{x0:.1f}" x2="{x1:.1f}" y1="{Y(v):.1f}" y2="{Y(v):.1f}" stroke="#2563eb" stroke-dasharray="4 4"/>')
    for j in range(a,b):
        x=k[j];c='#15803d' if x[4]>=x[1] else '#c62828';t,q=sorted((Y(x[1]),Y(x[4])))
        o.append(f'<path d="M{X(j):.1f} {Y(x[2]):.1f}V{Y(x[3]):.1f}" stroke="{c}"/><rect x="{X(j)-w/2:.1f}" y="{t:.1f}" width="{w:.1f}" height="{max(1,q-t):.1f}" fill="{c}"/>')
    def tag(j,y,t,col,up):
        x=min(max(X(j),34),W-34);yy=y-9 if up else y+19
        return f'<text x="{x:.1f}" y="{yy:.1f}" text-anchor="middle" font-size="14" font-weight="700" fill="{col}">{t}</text>'
    o.append(tag(i,Y(k[i][2]),label,'#b45309',True))
    if at: o.append(tag(at,Y(k[at][3]),lab2,'#7c3aed',False))
    return f'<svg viewBox="0 0 {W} {H}" role="img" dir="ltr">{"".join(o)}</svg>'
def pick(s,day,t):
    dn=(d.date.fromisoformat(day)-d.date(1970,1,1)).days
    return next(x for x in al if x[0]==s and K[s][x[1]][0]==dn and x[2]['t']==t)
def card(s,day,t,title,txt,lab,mid,l2,tail=45):
    _,i,n=pick(s,day,t);k=K[s];r=n['r']
    return f'<div class="card"><h3>{title}</h3>{svg(k,max(0,r["a"]-50),min(len(k),i+tail),r,i,lab,mid,n.get("at"),l2)}<p>{txt(k,i,n,r)}</p></div>'
C=[card('ETH','2025-06-10','ut','UT · אתריום, '+B('10.06.25'),lambda k,i,n,r:f'לפני הטווח הייתה עלייה. המחיר עבר את ראש הטווח ({px(r["hi"])}), חזר ונסגר מתחתיו, ולאחר מכן נסגר מתחת לאמצע הטווח. בהמשך הוא דווקא עלה: UT הוא בדיקה של ראש הטווח, לא סימן סופי לירידה.','UT',True,'אישור'),
card('BTC','2025-10-06','utad','UTAD · ביטקוין, '+B('06.10.25'),lambda k,i,n,r:f'טווח של {r["L"]} יום אחרי עלייה, שבו ראש הטווח ({px(r["hi"])}) כבר נבדק כמה פעמים. הפריצה נכשלה, והאישור הגיע רק {n["at"]-i} ימים אחר כך, כשהמחיר נסגר מתחת לתחתית הטווח ({px(r["lo"])}).','UTAD',False,'אישור'),
card('BNB','2026-05-30','uta','UTA · ‏BNB, '+B('30.05.26'),lambda k,i,n,r:f'לפני הטווח הייתה ירידה חדה. המחיר עבר את ראש הטווח ({px(r["hi"])}), לא החזיק מעליו, וחזר אל תוך הטווח ומתחת לאמצע שלו.','UTA',True,'אישור'),
card('BTC','2026-08-19','sos','SOS · ביטקוין, '+B('19.08.26'),lambda k,i,n,r:f'המחיר נסגר מעל ראש הטווח ({px(r["hi"])}) בנפח של פי {B("%.1f"%n["rv"])} מהרגיל, ונשאר מעליו. זו פריצה אמיתית ולא פריצת שווא.','SOS',False,'')]
rows='';seen=set()
OLD={'failed':'⚠️ חזר מתחת (חשד ל-UT)','held':'✅ נסגר מעל השיא',None:'ממתין לסגירה'}
for day,s,es,k,i,n in cur():
    old=max(e['old'] for e in es if e.get('old')) if any(e.get('old') for e in es) else None;st=es[0].get('close_state')
    if day=='2026-12-24': continue
    if day<'2026-12-17': continue
    t=n['t'];r=n['r'];hold=st=='held'
    if t=='none':
        ch=(k[i-1][4]/k[i-61][4]-1)*100
        new=('<b class="g">לא אירוע וויקוף</b>',('נסגר מעל השיא הקודם' if hold else 'נגע בשיא ונסגר מתחתיו')+', אבל לפני כן לא היה טווח מסחר ברור. ' + (f'ב-60 הימים שלפני כן המחיר ירד {B("%.0f%%"%-ch)}.' if ch<-15 else f'ב-60 הימים שלפני כן המחיר עלה {B("%.0f%%"%ch)}.' if ch>15 else 'ראש או תחתית הטווח לא נבדקו פעמיים.'))
    elif n.get('state')=='cancel':
        new=('<b class="ok">הפריצה הצליחה: לא UT</b>',f'ביום עצמו זו הייתה פריצת שווא מתוך טווח של {r["L"]} יום. ב-{dt(k[n["at"]][0])} המחיר נסגר מעל השיא של אותו יום ({px(n["top"])}), ולכן הסימון בוטל.')
    else:
        new=('<b class="w">פריצת שווא, הסוג עוד לא ברור</b>',f'המחיר עבר את ראש הטווח ({px(r["hi"])}) ונסגר מתחתיו. המגמה שלפני הטווח לא חד-משמעית, ולכן אי אפשר לומר אם זה UT או UTA. סגירה מתחת ל-{px(n["mid"])} תאשר את הכישלון. סגירה מעל {px(n["top"])} תבטל אותו.')
    lo=i-70 if t=='none' else max(0,r['a']-25)
    rows+=f'<tr><td>{dt(k[i][0])}</td><td><b>{s}</b></td><td class="old">{OLD[st]}</td><td>{new[0]}<div class="why">{new[1]}</div><details><summary>הצג גרף יומי</summary><div class="mini">{svg(k,max(0,lo),len(k),r if t!="none" else None,i,"השיא")}</div></details></td></tr>'
D='''<table><thead><tr><th>המושג</th><th>מה היה לפני הטווח</th><th>מה קורה ביום השיא</th><th>מתי זה מאושר</th><th>מתי זה מתבטל</th></tr></thead><tbody>
<tr><td><b>UT</b><br>Upthrust<br><small>פריצת שווא בשלב B של חלוקה</small></td><td>עלייה</td><td>המחיר עובר את ראש הטווח, ונסגר בחזרה מתחתיו באותו יום או עד 3 ימים אחריו. הטווח עוד צעיר: פחות מ-40 יום, או פחות מ-3 בדיקות של ראש הטווח, או שהמוכרים עוד לא הראו כוח</td><td>סגירה יומית מתחת לאמצע הטווח</td><td>סגירה יומית מעל השיא של הפריצה</td></tr>
<tr><td><b>UTAD</b><br>Upthrust After Distribution<br><small>פריצת השווא האחרונה, שלב C של חלוקה</small></td><td>עלייה</td><td>אותה פריצת שווא, אבל בטווח בשל, וכל שלושת התנאים מתקיימים: לפחות 40 יום, לפחות 3 בדיקות של ראש הטווח, וירידה לתחתית הטווח במחצית השנייה שלו</td><td>סגירה יומית <b>מתחת לתחתית הטווח</b>. עד אז כתוב "מועמד ל-UTAD"</td><td>סגירה יומית מעל השיא של הפריצה</td></tr>
<tr><td><b>UTA</b><br>Upthrust Action<br><small>פריצת שווא בשלב B של צבירה</small></td><td>ירידה</td><td>המחיר עובר את ראש הטווח, ונסגר בחזרה מתחתיו באותו יום או עד 3 ימים אחריו</td><td>סגירה יומית מתחת לאמצע הטווח</td><td>סגירה יומית מעל השיא של הפריצה</td></tr>
<tr><td><b>SOS</b><br>Sign of Strength<br><small>פריצה אמיתית</small></td><td>לא משנה</td><td>סגירה מעל ראש הטווח, בחצי העליון של הנר, ובנפח של פי 1.5 לפחות מהממוצע של 20 יום</td><td>המחיר נשאר מעל ראש הטווח 3 ימים</td><td>סגירה מתחת לראש הטווח בתוך 3 ימים: זו כבר פריצת שווא</td></tr>
<tr><td><b>לא אירוע וויקוף</b></td><td>לא היה טווח מסחר</td><td>המחיר נגע בשיא, אבל לפני כן לא היה דשדוש של 30 יום לפחות, שבו גם הראש וגם התחתית נבדקו פעמיים או יותר</td><td colspan="2">בלי טווח אין UT, אין UTAD ואין UTA</td></tr></tbody></table>'''
html=f'''<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>דוגמה: מושגי וויקוף בטבלת השיאים</title><style>
body{{margin:0;background:#fff;color:#1c2430;font:16px/1.6 "Noto Sans Hebrew",Heebo,Arial,sans-serif}}main{{max-width:1180px;margin:auto;padding:18px}}.top{{background:#fff7d6;border-bottom:1px solid #e5cf73;padding:10px 18px;text-align:center}}
h1{{font-size:25px;margin:8px 0}}h2{{font-size:20px;margin:30px 0 8px}}h3{{margin:0 0 6px;font-size:16px}}.wrap{{overflow-x:auto}}table{{border-collapse:collapse;width:100%;min-width:760px}}th,td{{border:1px solid #cfd5dd;padding:9px 11px;text-align:right;vertical-align:top}}th{{background:#f4efe4}}
small,.why{{color:#54606e;font-size:14px}}.old{{color:#8a5a00;white-space:nowrap}}.g{{color:#4b5563}}.ok{{color:#15803d}}.w{{color:#b45309}}summary{{cursor:pointer;color:#1d4ed8;font-size:14px;padding:4px 0}}.mini{{max-width:560px}}svg{{width:100%;height:auto;background:#fff;border:1px solid #dde2e8;border-radius:6px}}
.cards{{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,430px),1fr));gap:16px}}.card{{border:1px solid #cfd5dd;border-radius:10px;padding:12px}}.card p{{margin:8px 0 0;font-size:15px}}.box{{background:#f6f8fb;border:1px solid #d5dce5;border-radius:10px;padding:12px 16px}}</style>
<div class="top">דוגמה בלבד · נתונים אמיתיים מבינאנס, {B("24.12.26")} · האתר החי לא השתנה</div><main>
<h1>טבלת השיאים: שם מדויק לכל אירוע, לפי וויקוף</h1>
<p>UT, ‏UTAD ו-UTA נראים אותו דבר ביום עצמו: המחיר עובר את ראש הטווח ונסגר בחזרה מתחתיו. מה שמבדיל ביניהם הוא <b>מה היה לפני הטווח</b> ו<b>כמה הטווח בשל</b>.</p>
<h2>1. הטבלה של 7 הימים האחרונים: היום מול ההצעה</h2><div class="wrap"><table><thead><tr><th>יום</th><th>מטבע</th><th>מה כתוב היום באתר</th><th>מה יהיה כתוב לפי ההצעה</th></tr></thead><tbody>{rows}</tbody></table></div>
<h2>2. הקריטריונים של כל מושג</h2><div class="wrap">{D}</div>
<p class="why">אם המגמה שלפני הטווח לא ברורה, ייכתב "פריצת שווא, הסוג עוד לא ברור" ולא ננחש. אם הסגירה מעל הטווח הייתה בנפח נמוך, ייכתב "פריצה בלי אישור של נפח".</p>
<h2>3. איך זה נראה במציאות</h2><p class="why">הקווים הכחולים הם ראש הטווח ותחתיתו. קו מקווקו הוא אמצע הטווח.</p><div class="cards">{"".join(C)}</div>
<h2>4. מה הראתה הבדיקה על העבר</h2><div class="box"><p>בדקתי 100 מטבעות, כ-2.5 שנים של נרות יומיים:</p><ul>
<li>הכלל של היום היה מסמן "חשד ל-UT" ב-{B(850)} מקרים. רק ב-{B(149)} מהם, כ-{B("18%")}, הייתה באמת פריצת שווא מתוך טווח מסחר.</li>
<li>מתוך {B(281)} פריצות שווא שזוהו לפי הקריטריונים החדשים, {B(174)}, כ-{B("62%")}, התבטלו: המחיר נסגר אחר כך מעל השיא של הפריצה. לכן ביום הראשון ייכתב תמיד "מועמד", ולא מסקנה.</li>
<li><b>השם לא מנבא את הכיוון.</b> גם אחרי אירוע מאושר לא נמצא יתרון עקבי לירידה. ב-UTAD היו רק {B(15)} מקרים, מעט מדי למסקנה. הסימון מתאר מה קרה, והוא לא איתות למסחר.</li></ul></div>
<p class="why">לא ייעוץ השקעות.</p></main></html>'''
open('/home/claude/ut/wyckoff-highs-example.html','w').write(html)
