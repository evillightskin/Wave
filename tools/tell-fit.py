#!/usr/bin/env python3
# tell-fit.py <name> <result.json>  — prints what tools/phone-fit.js found, one line per place that has a problem
import json, sys
name, path = sys.argv[1], sys.argv[2]
try: r = json.load(open(path))
except Exception as e: print(f'== fit {name}: no result ({e})'); sys.exit(0)
base = r; r = r.get('fit') or r
if 'themes' not in r: print(f'== fit {name}: not run. build {base.get("build")} errs {base.get("errs")} {base.get("fitError") or ""} timeout={base.get("timeout")} crash={base.get("crash")}'); sys.exit(0)
print(f'== fit {name}: {r.get("vw")}x{r.get("vh")} insets(top,right,bottom,left) {r.get("insets")} | problems {r.get("total")} | page after a push: {(r.get("root") or {}).get("moved")} (straight after: {(r.get("root") or {}).get("atOnce")}, app top {(r.get("root") or {}).get("appTopAtOnce")}→{(r.get("root") or {}).get("appTop")}) doc {(r.get("root") or {}).get("doc")} | layout: {r.get("layout")} | scroll bars: {r.get("bars")} | done {r.get("done")} in {round((r.get("ms") or 0) / 1000)}s {r.get("crash") or ""} {r.get("notes") or ""} | page errors: {base.get("errs")}')
for sec in ['start'] + list(r.get('themes', {})):
    d = r.get('start') if sec == 'start' else r['themes'][sec]
    if not d: continue
    print('  ', sec + ':', ' '.join(f"{k}({v['n']})" for k, v in d.items()))
    for k, v in d.items():
        for q in v['p']: print('      PROBLEM', sec, k, '|', q)
        if v.get('more'): print('      … and', v['more'], 'more in', k)
