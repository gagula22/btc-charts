"""The pages load assets/vendor/plotly-btc.min.js, a Plotly build with only five trace types. A chart of any other type would stay
empty, so this fails when a script names one, or when a page or boot.js loads a build that is not in the repo. Run: python3 tools/plotly_types_test.py"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IN_BUILD = {"scatter", "bar", "candlestick", "pie", "heatmap"}
OTHER = ("barpolar box carpet choropleth choroplethmap choroplethmapbox cone contour contourcarpet densitymap densitymapbox funnel funnelarea "
         "heatmapgl histogram histogram2d histogram2dcontour icicle image indicator isosurface mesh3d ohlc parcats parcoords pointcloud sankey "
         "scatter3d scattercarpet scattergeo scattergl scattermap scattermapbox scatterpolar scatterpolargl scattersmith scatterternary splom "
         "streamtube sunburst surface table treemap violin waterfall").split()
bad = []
for f in sorted(glob.glob(os.path.join(ROOT, "assets", "*.js"))):
    src = open(f, encoding="utf-8").read()
    bad += [f"{os.path.basename(f)}: trace type '{t}' is not in plotly-btc.min.js" for t in OTHER if re.search(r"\btype:\s*['\"]" + t + r"['\"]", src)]
head = open(os.path.join(ROOT, "assets/vendor/plotly-btc.min.js"), encoding="utf-8").read()
bad += [f"plotly-btc.min.js has no '{t}'" for t in IN_BUILD if f'moduleType:"trace",name:"{t}"' not in head]
for f in glob.glob(os.path.join(ROOT, "*.html")) + [os.path.join(ROOT, "assets/boot.js")]:
    bad += [f"{os.path.basename(f)} loads a missing file {v}" for v in re.findall(r"assets/vendor/[\w.-]+\.js", open(f, encoding="utf-8").read()) if not os.path.exists(os.path.join(ROOT, v))]
print("\n".join(bad) or "OK — plotly types")
sys.exit(1 if bad else 0)
