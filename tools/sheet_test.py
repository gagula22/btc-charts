"""Tests of the morning strip logic: python3 tools/sheet_test.py -> "OK — sheet"."""
import copy
import datetime as dt
import os
import sys
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import morning_mail  # noqa: E402
import sheet_fetch as sf  # noqa: E402


def cell(v="", cb=0):
    return {"v": v, "cb": cb}


def ms(day, hour):
    return int(dt.datetime(2026, 12, day, hour, 30, tzinfo=ZoneInfo("Asia/Jerusalem")).timestamp() * 1000)


head = [cell(""), cell(""), cell("Symbol"), cell("% Change"), cell("Time Added")]
grid = {"cells": [head, [cell(), cell(), cell("21/12/2026"), cell(), cell()], [cell(), cell(), cell("הודעה"), cell(), cell()],
                  [cell("FALSE", 1), cell("L"), cell("MRK"), cell("0.04%"), cell("21/12/26 20:25")]]}
doc = {"grid": grid}
assert sf.report(doc, ms(21, 23)) is False and doc["count"] == 1 and "fresh" not in doc  # night run: baseline only
g2 = copy.deepcopy(grid)
g2["cells"][3][3] = cell("3.00%")
g2["cells"][1][2] = cell("22/12/2026")
doc["grid"] = g2
assert sf.report(doc, ms(22, 6)) is True and doc["fresh"] is False  # prices and dates are not an update
assert sf.report(doc, ms(22, 7)) is True  # not mailed yet: retry
doc["mailed_day"] = doc["rep_day"]
assert sf.report(doc, ms(22, 8)) is False
g3 = copy.deepcopy(g2)
g3["cells"].append([cell("FALSE", 1), cell("S"), cell("META"), cell(), cell("22/12/26 20:00")])
doc["grid"] = g3
assert sf.report(doc, ms(23, 6)) is True and doc["fresh"] is True and doc["count"] == 2
assert "אין עדכון היום" in morning_mail.message({"fresh": False}, "u", False)[1]
assert "![" in morning_mail.message({"fresh": True}, "u", False)[1]
assert "אין מניות" in morning_mail.message({"empty": True}, "u", False)[1]
import stock_mail  # noqa: E402
import stock_scan  # noqa: E402

row = {"sym": "AAA", "tv": "NYSE:AAA", "sector": "Energy", "rs": {"say": "strong"}, "entry": 10.0, "stop": 9.0, "score": 5, "tests": {"bars": False, "half": True}}
rep = {"ts": 1_000_000, "date": "2026-12-21", "pass": [], "watch": [row]}
txt = "\n".join(stock_mail.section(rep, dt.datetime.fromtimestamp(2000, dt.timezone.utc)))
assert "21.12.26" in txt and "אין היום מניה" in txt and "אורך הנסיגה" in txt and "אין דוח חדש" not in txt
rep["pass"] = [row]
txt = "\n".join(stock_mail.section(rep, dt.datetime.fromtimestamp(200_000, dt.timezone.utc)))
assert "| 10.00 | 9.00 | 13.00 | 10.50 |" in txt and "אין דוח חדש" in txt
il = lambda d, h, m=0: dt.datetime(2026, 12, d, h, m, tzinfo=dt.timezone(dt.timedelta(hours=2)))  # noqa: E731
was = {"ts": il(29, 5, 10).timestamp() * 1000, "date": "2026-12-28", "pass": [], "watch": []}
assert not stock_mail.old(was, il(29, 6, 20)) and stock_mail.old(was, il(30, 6, 20))      # yesterday's report is said to be yesterday's
assert not stock_mail.old({"ts": il(26, 5, 10).timestamp() * 1000}, il(27, 6, 20))         # Sunday: Saturday's report is the newest there can be
txt = "\n".join(stock_mail.section({**was, "partial": {"none": 300, "of": 985, "why": "blocked"}}, il(29, 7, 5)))
assert "הדוח הזה חלקי" in txt and "300" in txt and "אין דוח חדש" not in txt
assert set(stock_mail.MISS) == set(stock_scan.TESTS)
assert "מניות אחרי סינון" in morning_mail.message({"fresh": False}, "u", False)[1]  # sent also when the sheet has no update
print("OK — sheet")
