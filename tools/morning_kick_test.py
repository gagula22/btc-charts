"""python3 tools/morning_kick_test.py -> "OK — morning kick"."""
import datetime as dt
import os
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import morning_kick as k  # noqa: E402


def at(day, h, m=0):
    return dt.datetime(2026, 12, day, h, m, tzinfo=k.TZ)


night, fresh = at(22, 0, 51).timestamp() * 1000, at(22, 5, 10).timestamp() * 1000
S, M = "stock-scan.yml", "morning-sheet.yml"
assert k.missing(at(22, 4, 50), night, "2026-12-21") == []
assert k.missing(at(22, 5, 5), night, "2026-12-21") == [S]
assert k.missing(at(22, 6, 20), night, "2026-12-21") == [S]                    # the mail waits for the scan
assert k.missing(at(22, 6, 20), fresh, "2026-12-21") == [M]
assert k.missing(at(22, 7, 5), night, "2026-12-21") == [S, M]                  # but not for ever
assert k.missing(at(22, 8), fresh, "2026-12-22") == []
assert k.missing(at(20, 6, 20), 0, None) == [M] and k.missing(at(21, 5, 30), 0, None) == []   # Sunday, Monday: no new trading day
K = "stock-market.yml"
assert k.missing(at(22, 8), fresh, "2026-12-22", "2026-12-21", "2026-12-18") == [K]
assert k.missing(at(22, 8), fresh, "2026-12-22", "2026-12-21", "2026-12-21") == []
assert k.missing(at(22, 5, 5), night, "2026-12-21", "2026-12-18", "2026-12-17") == [S]   # the scan first
part = lambda h, m=0, day=22, mailed="2026-12-21", market="2026-12-18": k.missing(at(day, h, m), fresh, mailed, "2026-12-21", market, True)  # noqa: E731
assert part(5, 30) == [S] and part(6, 20) == [S]                              # a partial report: scan again, the mail and the market part wait
assert part(7, 5) == [S, M, K] and part(13) == [M, K]                         # but not for ever
assert part(6, 20, 20) == [M] and part(8, 0, 22, "2026-12-22", "2026-12-21") == [S]
with tempfile.TemporaryDirectory() as t:
    got = [k.may_try(S, at(22, h, m), t) for h, m in ((5, 0), (5, 15), (5, 30), (6, 0), (6, 30), (7, 0), (7, 30))]
assert got == [True, False, True, True, True, True, False], got
print("OK — morning kick")
