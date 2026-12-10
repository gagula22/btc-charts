# בדיקות מקומיות לעמוד flow.html (נפח וזרימה + פוטפרינט)

נתוני Binance מוחלפים במוקים (mock_base.py), כך שהבדיקה רצה גם בלי רשת.

1. מתיקיית הריפו: `python3 -m http.server 8765 &`
2. `python3 tools/flow-tests/t13.py` — חלונית הריפוד של הפוטפרינט, הסבר הכותרות, והמסקנה בלי אינדיקטורים (מכבה את כל הכלים דרך localStorage 'flow-cfg-v1').
3. `python3 tools/flow-tests/t14.py` — תגיות פתיחה/סגירה בסולם + צילום מסך ל-/tmp/fp3.png.

צריך playwright: `pip install playwright && python -m playwright install chromium`.
4. `python3 tools/flow-tests/t15.py` — ששת האינדיקטורים (flowind.js): כרטיס לכל אחד והמסקנה הסופית. צילום ל-/tmp/fi1.png.
