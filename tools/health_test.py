"""tools/health_test.py — offline test: when does a data problem send Moshe an e-mail (scripts/check_health.py), and the ETF that changed its symbol."""
import json
import os
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import check_health as h  # noqa: E402
import fetch_data as f  # noqa: E402

sent = []
h.gh = lambda m, p, b=None: sent.append((m, p, b)) or {"number": 1}
T, H = 1_800_000_000, 3600


def run(hours, keys, st):
    """The keys are broken in every check of 15 minutes, for so many hours."""
    for i in range(int(hours * 4) + 1):
        out = {"stale": [{"key": k, "src": "x", "why": "y"} for k in keys], "alert": st}
        h.alert(out, T + i * 900)
    return st


run(200, ["arkb", "utxo", "tx_volume_usd"], {"issue": 47, "sig": ["utxo"]})
assert not sent, "a few stuck sources stay silent"
st = {}
for i in range(300):  # sources that fail and recover all the time, as on 19-21.12
    h.alert({"stale": [{"key": f"s{k}"} for k in range(40) if (k + i) % 9], "alert": st}, T + i * 900)
assert not sent, "failures that recover stay silent"
wide = [f"s{k}" for k in range(25)]
run(23, wide, {})
assert not sent
run(160, wide, {})
assert len(sent) == 1 and sent[0][1] == "/issues" and "25" in sent[0][2]["body"], "one e-mail in a week"
sent.clear()
run(5, ["_run"], {})
assert not sent
run(7, ["_run"], {})
assert len(sent) == 1
sent.clear()
run(30, ["bubbles_stocks"], {})
assert len(sent) == 1

f.DATA = tempfile.mkdtemp()
cut = f.RENAMED["TBIT"]
json.dump({"series": [[cut - 86400, 1.0], [cut, 2.0]]}, open(os.path.join(f.DATA, "arkb.json"), "w"))
assert f.after_rename("arkb", "TBIT", [[cut, 9.0], [cut + 86400, 3.0]]) == [[cut - 86400, 1.0], [cut, 2.0], [cut + 86400, 3.0]]
assert f.after_rename("ibit", "IBIT", [[1, 1.0]]) == [[1, 1.0]]
print("OK — health")
