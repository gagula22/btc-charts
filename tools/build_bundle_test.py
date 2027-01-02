#!/usr/bin/env python3
"""
Checks scripts/build_bundle.py on a copy of the real data files:
  python3 tools/build_bundle_test.py
Same numbers (read with Python and, as the site will, with JavaScript), a later update, corrected old values, and every failure
that may happen in the middle of an update. The regular data files must never change.
"""
import contextlib
import hashlib
import io
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import build_bundle as b  # noqa: E402

JS = r"""
const fs=require('fs'),d=process.argv[1],rd=(f)=>JSON.parse(fs.readFileSync(d+'/'+f,'utf8'));
const dec=([t,v])=>{const o=[t[0]];for(let i=1;i<t.length;i+=2)for(let n=t[i+1];n>0;n--)o.push(o[o.length-1]+t[i]);return v.map((x,i)=>Array.isArray(x)?[o[i],...x]:[o[i],x]);};
const r=rd('bundle/recent.json'),h=rd('bundle/'+r.history);let n=0,bad=[];
if(r.history!=='history-'+h.id+'.json')bad.push('id');
for(const k in r.s){const [keep,t,v]=r.s[k],a=(keep?dec(h.s[k]).slice(0,keep):[]).concat(v.length?dec([t,v]):[]),s=rd(k+'.json').series;
 if(JSON.stringify(a)!==JSON.stringify(s))bad.push(k);n+=s.length;}
console.log(JSON.stringify({n,bad}));
"""
NOW = datetime(2027, 1, 2, 3, tzinfo=timezone.utc)
fails = 0


def check(name, ok, note=""):
    global fails
    fails += not ok
    print(("ok    " if ok else "FAIL  ") + name + (f"  {note}" if note else ""))


def same(d):
    r = json.loads(subprocess.run(["node", "-e", JS, d], capture_output=True, text=True, check=True).stdout)
    return not r["bad"], f"{r['n']} points" + (f", different: {r['bad'][:5]}" if r["bad"] else "")


def state(d, sub=""):
    p = os.path.join(d, sub)
    return {n: hashlib.sha256(open(os.path.join(p, n), "rb").read()).hexdigest() for n in sorted(os.listdir(p)) if os.path.isfile(os.path.join(p, n))}


def edit(d, key, fn):
    p = os.path.join(d, key + ".json")
    j = json.load(open(p))
    fn(j["series"])
    json.dump(j, open(p, "w"))


def quiet_main(d):
    """main() on the copy, without its messages."""
    old, b.DATA = b.build.__defaults__, d
    b.build.__defaults__ = (d, NOW)
    try:
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            return b.main()
    finally:
        b.build.__defaults__ = old


with tempfile.TemporaryDirectory() as tmp:
    d = os.path.join(tmp, "data")
    os.makedirs(d)
    for k in b.keys():
        if os.path.exists(os.path.join(ROOT, "data", k + ".json")):
            shutil.copy(os.path.join(ROOT, "data", k + ".json"), d)
    before = state(d)
    r = b.build(d, NOW)
    check("all series packed", r["series"] + len(r["separate"]) == len(before), f"{r['series']} packed, {len(r['separate'])} separate")
    check("same numbers in JavaScript", *same(d))
    check("the regular files did not change", state(d) == before)

    hist = [n for n in state(d, "bundle") if n.startswith("history")]
    edit(d, "price", lambda s: s.append([s[-1][0] + 86400, 12345.678901234567]))
    edit(d, "mvrv", lambda s: s.__setitem__(-5, [s[-5][0], 1.0000000000000002]))
    edit(d, "gold", lambda s: s.__setitem__(-120, [s[-120][0], 99]))
    edit(d, "fed_funds", lambda s: s.__setitem__(-1, [s[-1][0], float(s[-1][1])]))
    edit(d, "dxy", lambda s: s.pop())
    r = b.build(d, NOW + timedelta(minutes=15))
    check("next update: new, corrected and removed points", *same(d))
    check("next update: history file reused", not r["new_history"] and [n for n in state(d, "bundle") if n.startswith("history")] == hist)

    edit(d, "spx", lambda s: s.__setitem__(3, [s[3][0], 7]))
    r = b.build(d, NOW)
    check("correction far back: that series is left to its own file", "spx" in r["separate"] and same(d)[0])
    r = b.build(d, NOW + timedelta(days=8))
    check("a week later a new history file takes it back", r["new_history"] and "spx" not in r["separate"] and same(d)[0])
    b.build(d, NOW + timedelta(days=31))
    r = b.build(d, NOW + timedelta(days=65))
    names = [n for n in state(d, "bundle") if n.startswith("history")]
    check("new month: new history file, only one older kept", same(d)[0] and len(names) <= 2, str(len(names)))

    b.build(d, NOW)
    good = state(d, "bundle")
    src = state(d)
    real_dumps, real_replace = b.dumps, os.replace

    def full_disk(o):
        raise OSError("No space left on device")
    b.dumps = full_disk
    rc = quiet_main(d)
    b.dumps = real_dumps
    check("disk full: reported, previous bundle and regular files untouched", rc == 1 and state(d, "bundle") == good and state(d) == src)

    edit(d, "price", lambda s: s.append([s[-1][0] + 86400, 5]))
    src = state(d)
    real_encode = b.encode
    b.encode = lambda rows: real_encode([[p[0], p[1] + 1] if i == 0 else p for i, p in enumerate(rows)])
    rc = quiet_main(d)
    b.encode = real_encode
    check("wrong number in the bundle: not published", rc == 1 and state(d, "bundle") == good and state(d) == src)
    check("no temporary files left", os.listdir(tmp) == ["data"])

    def dies(a, c):
        raise KeyboardInterrupt
    os.replace = dies
    try:
        b.build(d, NOW)
    except KeyboardInterrupt:
        pass
    os.replace = real_replace
    check("stopped just before publishing: previous bundle whole", state(d, "bundle") == good)

    p = os.path.join(d, "mvrv.json")
    whole = open(p).read()
    open(p, "w").write(whole[:len(whole) // 2])
    r = b.build(d, NOW)
    check("a half-written regular file: only that series is left out", r["separate"][-1] == "mvrv" and r["series"] > 80)
    open(p, "w").write(whole)

    for name in (json.load(open(os.path.join(d, "bundle", "recent.json")))["history"], "recent.json"):
        f = os.path.join(d, "bundle", name)
        text = open(f).read()
        open(f, "w").write(text[:random.randrange(10, len(text) - 10)])
        b.build(d, NOW)
        check(f"damaged {name.split('-')[0]} file: repaired by the next update", *same(d))

sys.exit(1 if fails else 0)
