#!/usr/bin/env python3
"""Explicit impact -> review plan. Does not launch agents or edit repository."""
import argparse
import json
from pathlib import Path
import subprocess
import tomllib

FACTORY = Path(__file__).resolve().parents[1]

def load():
    return json.loads((FACTORY / 'routing.json').read_text())

def validation_plan(impacts, release=False, full_page=False, policy=None):
    """Minimum check categories; mandatory task contracts always add requirements."""
    p = policy or load()
    unknown = set(impacts) - p['triggers'].keys()
    if unknown:
        raise ValueError('Unknown impacts: ' + ', '.join(sorted(unknown)))
    v = p['validation']
    checks = set(v['base'])
    for impact in impacts:
        checks.update(v['by_impact'][impact])
    if release or full_page:
        checks.update(v['release'])
    if full_page:
        checks.update(v['full_page'])
    return {'profile': 'release' if release or full_page else 'scoped' if set(impacts)-{'docs'} else 'fast',
            'minimum_checks': sorted(checks),
            'mandatory_contract': 'Add all applicable existing task and CI gates; do not waive or infer PASS.',
            'execution': 'Resolve native commands; reuse only dependency-valid evidence; build only when required.'}

def plan(impacts, release=False, full_page=False, scout=False, learning=False, policy=None):
    p = policy or load()
    unknown = set(impacts) - p['triggers'].keys()
    if unknown:
        raise ValueError('Unknown impacts: ' + ', '.join(sorted(unknown)))
    selected = {role for tag in impacts for role in p['triggers'][tag]}
    if release or full_page:
        selected.update(p['release_required'])
    if full_page:
        selected.update(p['full_review'])
    if learning:
        selected.add('factory_learning_reviewer')
    ordered = (['evidence_scout'] if scout else []) + [r for r in p['order'] if r in selected]
    parent = p['parent']
    if full_page or set(impacts).intersection({'visual', 'shared_style'}):
        design_skills = p['material_design_skills']
        parent = {**parent, 'required_skills': list(dict.fromkeys(parent['required_skills'] + design_skills)),
                  'conditional_skills': [skill for skill in parent['conditional_skills'] if skill not in design_skills]}
    return {'impacts': sorted(set(impacts)), 'release': release or full_page,
            'full_page': full_page, 'parent': parent,
            'agents': [{'name': r, **p['agents'][r]} for r in ordered],
            'max_concurrent_children': 1,
            'validation_plan': validation_plan(impacts, release, full_page, p),
            'note': 'Existing task contract may require additional roles/gates; never drop them. Escalation is separate and finding-specific.'}

def learning_context(document, impacts, full=False):
    """Select tracked guidance by declared impact; retain unmatched and general text."""
    if full or not impacts:
        return document
    selected = set(impacts)
    known = load()['triggers'].keys()
    lines = []
    for line in document.splitlines(keepends=True):
        prefix = '<!-- impacts: '
        if prefix in line and line.startswith('| '):
            text, _, marker = line.partition(prefix)
            tags, _, suffix = marker.partition(' -->')
            if not suffix:
                lines.append(line)
                continue
            scope = set(tags.split())
            if not scope or selected & scope or scope - known:
                lines.append(text.rstrip() + suffix)
        else:
            lines.append(line)
    return ''.join(lines)


def design_evidence_findings(evidence):
    """Fail closed on the evidence requirements; reviewers still judge design."""
    findings = []
    current = evidence.get('accepted_reference_is_current') is True
    legacy_exception = evidence.get('protected_legacy_exception')
    protected = (isinstance(legacy_exception, str) and bool(legacy_exception.strip())
                 and evidence.get('legacy_scope_is_protected') is True)
    if not (current or protected):
        findings.append('Current accepted reference provenance is missing.')
    if evidence.get('conformance_verified') is not True and not protected:
        findings.append('Rendered conformance evidence is missing; baseline equality is insufficient.')
    if evidence.get('regression_verified') is not True:
        findings.append('Protected regression evidence is missing.')
    if evidence.get('signature_required') is True and evidence.get('signature_visible_in_themes') is not True:
        findings.append('The required visual signature is missing in at least one theme.')
    if evidence.get('dense_pattern') is not False or evidence.get('contrast_verified') is not True:
        findings.append('Reading-surface or contrast evidence failed.')
    return findings


def resolve(repo, names):
    repo = Path(repo).resolve()
    git = subprocess.run(['git','-C',str(repo),'ls-files','-z'],capture_output=True,text=True)
    tracked = set(git.stdout.split('\0')) if git.returncode == 0 else None
    candidates = sorted(p for d in ['.agents/skills','.codex/skills'] if (repo/d).is_dir() for p in (repo/d).rglob('SKILL.md') if p.is_file())
    out = {}
    for name in sorted(set(names)):
        hits = [p.relative_to(repo).as_posix() for p in candidates if p.parent.name == name]
        out[name] = {'status': 'FOUND' if len(hits)==1 else 'AMBIGUOUS' if hits else 'NOT_FOUND_IN_KNOWN_PATHS',
                     'paths': [{'path': h, 'tracked': h in tracked if tracked is not None else None} for h in hits]}
    return out

def validate():
    p = load(); errors=[]
    cfg=tomllib.loads((FACTORY.parent/'config.toml').read_text())
    if (cfg.get('model'),cfg.get('model_reasoning_effort')) != (p['parent']['model'],p['parent']['effort']): errors.append('Parent config mismatch')
    if cfg.get('agents',{}).get('max_concurrent_threads_per_session') != 1 or cfg.get('agents',{}).get('enabled') is not True: errors.append('Concurrency or enablement mismatch')
    for name,entry in p['agents'].items():
        path=FACTORY.parent/'agents'/(name.replace('_','-')+'.toml')
        if not path.is_file(): errors.append('Missing '+str(path)); continue
        a=tomllib.loads(path.read_text())
        if (a.get('name'),a.get('model'),a.get('model_reasoning_effort')) != (name,entry['model'],entry['effort']): errors.append('Agent config mismatch: '+name)
        for label,key in [('Required skills','required_skills'),('Conditional skills','conditional_skills')]:
            if label+': '+', '.join(entry[key])+'.' not in a.get('developer_instructions',''): errors.append('Skill binding mismatch: '+name+' '+key)
    for r in p['order']+p['release_required']+p['full_review']+p['optional_agents']+p['escalation_agents']+[r for rs in p['triggers'].values() for r in rs]:
        if r not in p['agents']: errors.append('Unknown role: '+r)
    for r in [r for rs in p['triggers'].values() for r in rs]+p['release_required']+p['full_review']:
        if r not in p['order']: errors.append('Unroutable role: '+r)
    if set(p['validation']['by_impact']) != set(p['triggers']): errors.append('Validation impact coverage mismatch')
    return errors

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--impact',nargs='+',default=[],choices=sorted(load()['triggers']))
    parser.add_argument('--release',action='store_true'); parser.add_argument('--full-page',action='store_true')
    parser.add_argument('--scout',action='store_true'); parser.add_argument('--learning',action='store_true')
    parser.add_argument('--resolve',type=Path); parser.add_argument('--validate',action='store_true')
    parser.add_argument('--design-evidence',type=Path)
    parser.add_argument('--compact', action='store_true', help='Keep the same plan fields with compact JSON.')
    parser.add_argument('--learning-context', action='store_true', help='Include the applicable tracked learning rows.')
    a=parser.parse_args()
    if a.design_evidence:
        findings = design_evidence_findings(json.loads(a.design_evidence.read_text()))
        print(json.dumps({'status': 'FAIL' if findings else 'PASS', 'findings': findings}, indent=2))
        return bool(findings)
    if a.validate:
        errors=validate(); print(json.dumps({'status':'FAIL' if errors else 'PASS','errors':errors},indent=2)); return bool(errors)
    if not (a.impact or a.release or a.full_page or a.scout or a.learning): parser.error('Specify impact or explicit review mode')
    out=plan(a.impact,a.release,a.full_page,a.scout,a.learning)
    if a.resolve:
        required=set(out['parent']['required_skills']); conditional=set(out['parent']['conditional_skills'])
        for r in out['agents']:
            required.update(r['required_skills']); conditional.update(r['conditional_skills'])
        out['required_skill_inventory']=resolve(a.resolve,required)
        out['conditional_skill_inventory']=resolve(a.resolve,conditional-required)
    if a.learning_context:
        document = (FACTORY / 'PROJECT-LEARNING.md').read_text()
        out['learning_context'] = learning_context(document, a.impact, full=a.release or a.full_page or a.learning)
    print(json.dumps(out, separators=(',', ':') if a.compact else None, indent=None if a.compact else 2))
    return 0

if __name__=='__main__': raise SystemExit(main())
