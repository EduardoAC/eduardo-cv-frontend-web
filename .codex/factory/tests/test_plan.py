import json
import sys
import tempfile
import unittest
import subprocess
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
import plan

class RoutingTests(unittest.TestCase):
    def names(self,*args,**kw): return [r['name'] for r in plan.plan(*args,**kw)['agents']]
    def test_validate_config_bindings(self): self.assertEqual(plan.validate(),[])
    def test_docs_no_review(self): self.assertEqual(self.names(['docs']),[])
    def test_route_release(self): self.assertEqual(self.names(['route'],release=True),['engineering_quality_reviewer','seo_release_reviewer'])
    def test_metadata(self): self.assertEqual(self.names(['metadata']),['editorial_content_reviewer','seo_release_reviewer'])
    def test_content(self): self.assertEqual(self.names(['content']),['editorial_content_reviewer','seo_release_reviewer'])
    def test_visual_only(self): self.assertEqual(self.names(['visual']),['design_style_reviewer'])
    def test_shared_style(self): self.assertEqual(self.names(['shared_style']),['design_style_reviewer','engineering_quality_reviewer'])
    def test_media_full(self): self.assertEqual(set(self.names(['media'])),set(plan.load()['full_review']))
    def test_full_page(self): self.assertEqual(set(self.names([],full_page=True)),set(plan.load()['full_review']))
    def test_release_never_drops_seo(self): self.assertIn('seo_release_reviewer',self.names(['visual'],release=True))
    def test_no_duplicate_agent(self): self.assertEqual(len(self.names(['media','route','content'],release=True)),4)
    def test_telemetry_selects_independent_reconciliation(self):
        result = plan.plan(['telemetry'])
        self.assertEqual(self.names(['telemetry']), ['engineering_quality_reviewer'])
        self.assertIn('native_usage_reconciliation', result['validation_plan']['minimum_checks'])
        self.assertIn('history_and_disclosure_invariance', result['validation_plan']['minimum_checks'])

    def test_optional(self): self.assertEqual(self.names(['docs'],scout=True,learning=True),['evidence_scout','factory_learning_reviewer'])
    def test_no_automatic_escalation(self): self.assertFalse(set(self.names(list(plan.load()['triggers']),full_page=True))&set(plan.load()['escalation_agents']))
    def test_unknown_fails(self):
        with self.assertRaises(ValueError): plan.plan(['unknown'])
    def test_skill_resolution(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d); subprocess.run(['git','init','-q',d],check=True)
            p=root/'.agents/skills/web-quality/SKILL.md'; p.parent.mkdir(parents=True); p.write_text('skill')
            subprocess.run(['git','-C',d,'add',str(p)],check=True)
            result=plan.resolve(root,['web-quality','missing'])
            self.assertEqual(result['web-quality']['status'],'FOUND'); self.assertTrue(result['web-quality']['paths'][0]['tracked']); self.assertEqual(result['missing']['status'],'NOT_FOUND_IN_KNOWN_PATHS')
    def test_ambiguous(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            for folder in ['.agents/skills','.codex/skills']:
                p=root/folder/'web-quality/SKILL.md'; p.parent.mkdir(parents=True); p.write_text('skill')
            self.assertEqual(plan.resolve(root,['web-quality'])['web-quality']['status'],'AMBIGUOUS')

    def test_material_design_selects_required_skills_without_extra_reviewers(self):
        result = plan.plan(['visual'])
        self.assertTrue(set(plan.load()['material_design_skills']) <= set(result['parent']['required_skills']))
        self.assertEqual(self.names(['visual']), ['design_style_reviewer'])
        self.assertIn('accepted_design_reference_and_conformance', result['validation_plan']['minimum_checks'])

    def test_design_evidence_controls(self):
        current = dict(accepted_reference_is_current=True, conformance_verified=True, regression_verified=True,
                       signature_required=True, signature_visible_in_themes=True, dense_pattern=False, contrast_verified=True)
        self.assertEqual(plan.design_evidence_findings(current), [])
        with tempfile.TemporaryDirectory() as directory:
            evidence = Path(directory) / 'evidence.json'
            evidence.write_text(json.dumps(current))
            result = subprocess.run([sys.executable, str(Path(plan.__file__)), '--design-evidence', str(evidence)],
                                    capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(json.loads(result.stdout)['status'], 'PASS')
        cases = (
            ({'accepted_reference_is_current': False}, 'provenance'),
            ({'accepted_reference_is_current': False, 'conformance_verified': False, 'pixel_identical': True}, 'equality'),
            ({'signature_visible_in_themes': False}, 'signature'),
            ({'dense_pattern': True, 'contrast_verified': False}, 'contrast'),
        )
        for delta, expected in cases:
            with self.subTest(delta=delta):
                self.assertTrue(any(expected in result for result in plan.design_evidence_findings({**current, **delta})))
        legacy = {**current, 'accepted_reference_is_current': False, 'conformance_verified': False,
                  'legacy_scope_is_protected': True, 'protected_legacy_exception': 'Retain approved existing surface.'}
        self.assertEqual(plan.design_evidence_findings(legacy), [])
        self.assertTrue(plan.design_evidence_findings({**legacy, 'legacy_scope_is_protected': False}))

if __name__=='__main__': unittest.main()
