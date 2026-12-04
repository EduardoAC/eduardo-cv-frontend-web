#!/usr/bin/env python3
"""Supplemental fallback commit-subject check. Native repository policy wins."""
import argparse
import json
import re
from pathlib import Path

PATTERN = re.compile(r"^(feat|fix|refactor|perf|test|docs|build|ci|chore|style|revert)\(([a-z0-9][a-z0-9./_-]*)\)!?: (\S.*)$")
VAGUE = {"update", "updates", "changes", "fix", "fixes", "improvements", "wip", "fix stuff", "update files", "minor changes", "misc changes"}

def check(message):
    subject = message.splitlines()[0] if message.splitlines() else ""
    errors, warnings = [], []
    match = PATTERN.fullmatch(subject)
    if not match:
        errors.append("Expected type(scope): meaningful subject using the fallback convention")
    elif match.group(3).strip().rstrip('.').lower() in VAGUE:
        errors.append("Subject is too vague to identify the outcome")
    if len(subject) > 72:
        warnings.append("Prefer a concise subject (72 characters is advisory)")
    return {"status": "FAIL" if errors else "PASS", "subject": subject, "errors": errors, "warnings": warnings,
            "limit": "Syntax only; native repository rules, evidence and staged scope still required."}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--message')
    group.add_argument('--file', type=Path)
    args = parser.parse_args()
    result = check(args.message if args.message is not None else args.file.read_text())
    print(json.dumps(result, indent=2))
    return int(result['status'] == 'FAIL')

if __name__ == '__main__':
    raise SystemExit(main())
