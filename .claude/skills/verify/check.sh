#!/usr/bin/env bash
# Fast checks for btc-charts. Usage: check.sh [--site]. Exit 0 = all passed.
cd "$(git rev-parse --show-toplevel)" || exit 1
export PYTHONDONTWRITEBYTECODE=1
fail=0
log=$(mktemp)
trap 'rm -f "$log"' EXIT
run() { # name, command...
  local name=$1; shift
  if "$@" >"$log" 2>&1; then echo "ok    $name"; else echo "FAIL  $name"; tail -n 15 "$log"; fail=1; fi
}
js_syntax() { local r=0 f; for f in assets/*.js; do node --check "$f" || r=1; done; return $r; }
# only real errors: unused imports already exist in the repo and are harmless
py_lint() {
  python3 -m pyflakes --version >/dev/null 2>&1 || { echo "pyflakes is missing: pip install pyflakes"; return 1; }
  ! python3 -m pyflakes scripts/*.py 2>&1 | grep -E "undefined name|syntax|referenced before"
}
# a changed asset must get a new ?v= in every page that loads it
versions() {
  local base r=0 f n p old new
  base=$(git merge-base HEAD origin/main 2>/dev/null) || { echo "no origin/main to compare with"; return 1; }
  for f in $(git diff --name-only --diff-filter=M "$base" -- 'assets/*.js' 'assets/*.css'); do
    n=$(basename "$f")
    for p in *.html; do
      new=$(grep -oE "assets/${n//./\\.}\?v=[0-9]+" "$p" | head -1)
      old=$(git show "$base:$p" 2>/dev/null | grep -oE "assets/${n//./\\.}\?v=[0-9]+" | head -1)
      if [ -n "$new" ] && [ "$new" = "$old" ]; then echo "$p still loads the old $new"; r=1; fi
    done
  done
  return $r
}
run "JS syntax" js_syntax
run "Python errors" py_lint
run "?v= of changed files" versions
run "snapshot engine" node tools/snapshot-smoketest.js
for t in tools/*_test.py; do run "$(basename "$t")" python3 "$t"; done
if [ "$1" = "--site" ]; then run "every BTC chart in a browser" python3 scripts/site_check.py BTC; tail -n 2 "$log"; fi
if [ $fail -eq 0 ]; then echo "OK — all checks passed"; else echo "FAILED — see above"; fi
exit $fail
