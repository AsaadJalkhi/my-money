#!/usr/bin/env python3
"""Runs the ledger tests on a Mac with no extra installs.
Bundles MyMoney/core/*.ts (written as plain JS) + tests.js and executes them with the built-in
JavaScript engine (osascript), using the system sqlite3 as a real SQLite backend.
Usage: python3 tests/run.py"""
import os, re, subprocess, sys, tempfile

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = []
for name in ["money", "db", "ledger", "capture", "insights"]:
    src = open(os.path.join(root, "MyMoney", "core", name + ".ts")).read()
    src = re.sub(r"^import .*$", "", src, flags=re.M)
    src = re.sub(r"^export \{.*\}$", "", src, flags=re.M)
    src = re.sub(r"^export ", "", src, flags=re.M)
    out.append("// ---- " + name + "\n" + src)
out.append(open(os.path.join(root, "tests", "tests.js")).read())
tmp = tempfile.mkdtemp()
bundle = os.path.join(tmp, "bundle.js")
open(bundle, "w").write("var TMP=" + repr(tmp) + ";\n" + "\n".join(out))
r = subprocess.run(["osascript", "-l", "JavaScript", bundle], capture_output=True, text=True)
print(r.stderr.strip() or r.stdout.strip())
sys.exit(1 if ("FAIL" in r.stderr or r.returncode or "ALL PASSED" not in r.stderr) else 0)
