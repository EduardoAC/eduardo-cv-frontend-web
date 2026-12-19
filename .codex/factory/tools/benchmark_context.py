#!/usr/bin/env python3
"""Replay the planning inputs against an isolated pre-change checkout and this candidate."""
import argparse
import json
from pathlib import Path
import statistics
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[3]
LEARNING = '.codex/factory/PROJECT-LEARNING.md'
PLAN = '.codex/factory/tools/plan.py'
CATALOGUE = 'docs/software-factory/benchmarks/evolution-catalogue.json'


def run_plan(root, impacts, *flags):
    return subprocess.check_output([sys.executable, str(root / PLAN), '--impact', *impacts, *flags])


def benchmark(baseline):
    cases = json.loads((ROOT / CATALOGUE).read_text())['cases']
    full = (baseline / LEARNING).read_bytes()
    results = []
    for case in cases:
        impacts = case['impacts']
        before = run_plan(baseline, impacts)
        pretty = run_plan(ROOT, impacts)
        compact = run_plan(ROOT, impacts, '--compact')
        selective = run_plan(ROOT, impacts, '--learning-context')
        combined = run_plan(ROOT, impacts, '--learning-context', '--compact')
        selected = json.loads(selective)['learning_context']
        original = {**json.loads(before), 'learning_context': full.decode()}
        baseline_packet = (json.dumps(original, indent=2) + '\n').encode()
        compact_only = (json.dumps(original, separators=(',', ':')) + '\n').encode()
        if json.loads(selective) != json.loads(combined):
            raise ValueError('Combined packet changed fields in ' + case['id'])
        if json.loads(before) != json.loads(pretty) or json.loads(before) != json.loads(compact):
            raise ValueError('Routing changes in ' + case['id'])
        baseline_lines = full.decode().splitlines()
        selected_lines = set(selected.splitlines())
        for line in baseline_lines:
            if not line.startswith('| ') and line not in selected_lines:
                raise ValueError('Missing general learning instruction in ' + case['id'])
        if 'visual' in impacts and 'Theme contrast' not in selected:
            raise ValueError('Missing theme guidance')
        if case['id'] == 'historical-retrieval' and 'CDN stale semantic content' not in selected:
            raise ValueError('Missing cache guidance')
        results.append({
            'case': case['id'], 'baseline': len(baseline_packet),
            'selectiveLearning': len(selective),
            'compactPlan': len(compact_only),
            'combined': len(combined),
        })
    summary = {}
    for key in ['selectiveLearning', 'compactPlan', 'combined']:
        saved = [row['baseline'] - row[key] for row in results]
        summary[key] = {'min': min(saved), 'median': statistics.median(saved), 'max': max(saved)}
    return {'version': 1, 'metric': 'utf8_bytes_removed', 'sampleSize': len(results),
            'repetitionsPerCase': 1, 'summary': summary, 'cases': results}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('baseline', type=Path)
    print(json.dumps(benchmark(parser.parse_args().baseline), indent=2))


if __name__ == '__main__':
    main()
