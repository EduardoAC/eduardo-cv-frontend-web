import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
import plan
import check_commit

class ValidationPlanTests(unittest.TestCase):
    def checks(self, tags, **kwargs):
        return set(plan.validation_plan(tags, **kwargs)['minimum_checks'])
    def test_docs_fast(self):
        result = plan.validation_plan(['docs'])
        self.assertEqual(result['profile'], 'fast')
        self.assertNotIn('export_identity', result['minimum_checks'])
    def test_route_cache(self):
        self.assertTrue({'export_identity','redirect_deep_links','delivery_cache_readiness','canonical_metadata_sitemap_robots'} <= self.checks(['route']))
    def test_metadata_export(self):
        self.assertIn('export_identity', self.checks(['metadata']))
    def test_privacy(self):
        self.assertIn('consent_and_privacy', self.checks(['privacy']))
    def test_visual(self):
        self.assertIn('visual_accessibility', self.checks(['visual']))
        self.assertNotIn('export_identity', self.checks(['visual']))
    def test_behavior(self):
        self.assertIn('outside_in_regression', self.checks(['behavior']))
    def test_release_not_downgraded(self):
        self.assertTrue({'mandatory_release_gates','independent_approval','delivery_cache_readiness','post_publication_plan'} <= self.checks(['docs'],release=True))
    def test_full_page(self):
        self.assertIn('full_applicable_seo_assessment', self.checks([],full_page=True))
    def test_union(self):
        self.assertEqual(self.checks(['route','visual']), self.checks(['route']) | self.checks(['visual']))
    def test_unknown_fails(self):
        with self.assertRaises(ValueError): self.checks(['unknown'])
    def test_all_impacts_mapped(self):
        p=plan.load()
        self.assertEqual(set(p['triggers']), set(p['validation']['by_impact']))
    def test_integrated_output(self):
        self.assertIn('validation_plan',plan.plan(['route'],release=True))

class CommitTests(unittest.TestCase):
    def test_good(self):
        self.assertEqual(check_commit.check('fix(seo): preserve legacy mentoring deep links')['status'],'PASS')
    def test_missing_scope(self):
        self.assertEqual(check_commit.check('fix: update stuff')['status'],'FAIL')
    def test_vague(self):
        self.assertEqual(check_commit.check('chore(factory): updates')['status'],'FAIL')
    def test_empty(self):
        self.assertEqual(check_commit.check('')['status'],'FAIL')
    def test_breaking(self):
        self.assertEqual(check_commit.check('feat(api)!: replace legacy response format\n\nBREAKING CHANGE: old response removed')['status'],'PASS')
    def test_long_advisory(self):
        result=check_commit.check('fix(seo): '+('meaningful detail '*8))
        self.assertEqual(result['status'],'PASS'); self.assertTrue(result['warnings'])
    def test_body(self):
        self.assertEqual(check_commit.check('test(factory): reject stale approval\n\nWhy and evidence.')['status'],'PASS')
    def test_unknown_type(self):
        self.assertEqual(check_commit.check('whatever(seo): add thing')['status'],'FAIL')
