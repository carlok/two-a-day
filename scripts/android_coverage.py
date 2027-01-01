#!/usr/bin/env python3
"""Reads JaCoCo's report and prints how much of the Android code the unit tests use, file by file."""
import glob, os, sys
import xml.etree.ElementTree as ET

found = glob.glob("app/build/reports/coverage/test/debug/*.xml") or glob.glob("app/build/reports/coverage/**/*.xml", recursive=True)
if not found:
    sys.exit("no coverage report")
rows = []
for source in ET.parse(found[0]).getroot().iter("sourcefile"):
    lines = next((c for c in source.findall("counter") if c.get("type") == "LINE"), None)
    if lines is not None:
        hit, missed = int(lines.get("covered")), int(lines.get("missed"))
        rows.append((source.get("name"), hit, hit + missed))
if not rows:
    sys.exit("the coverage report is empty")
table = ["| File | Lines |", "|---|---|"] + [f"| {n} | {h / t * 100:.0f}% ({h} of {t}) |" for n, h, t in sorted(rows)]
print("\n".join(table))
if os.environ.get("GITHUB_STEP_SUMMARY"):
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
        f.write("## Android unit tests\n\n" + "\n".join(table) + "\n\nThe activity and the picture sharing need a phone, so they are exercised on the emulator instead.\n")
